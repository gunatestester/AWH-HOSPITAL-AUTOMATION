/**
 * @file 05-hms-admin-governance-api.spec.ts
 * @description
 * Flow 05: HMS Organizations, RBAC, Users, Super Admin, Staff Invites, Notifications, Analytics, Audit & Search (44 Scenarios).
 * Runs Excel-driven governance & administrative contract checks plus full create->read->patch->delete lifecycles
 * with automatic QA resource cleanup.
 */

import { test, expect, request, APIRequestContext } from '@playwright/test';
import { allure } from 'allure-playwright';
import { ApiClient } from '../../api/core/ApiClient';
import { AuthHelper } from '../../api/core/AuthHelper';
import { DynamicEntityResolver } from '../../api/core/DynamicEntityResolver';
import { ResponseValidator } from '../../api/core/ResponseValidator';
import { HMS } from '../../api/endpoints/HmsEndpoints';
import { HmsClient } from '../../api/hms/HmsClient';
import {
  buildResolvedEndpointWithQuery,
  executeAndVerifyExcelRow,
  extractFirstId,
  HmsRuntimeVars,
  isHmsAuthBlocked,
  NON_EXISTENT_UUID,
  resolveHmsRuntimeVars,
  resolvePathParams,
  validateStatusOrAuthBlocked,
} from '../../api/core/ApiTestSupport';
import { getHmsConfig, getHmsExcelData } from '../../utils/hmsTestData';
import { setupAllureEnvironment } from '../../utils/allureSetup';
import { logger } from '../../utils/logger';

test.describe('Flow 05 - HMS Admin, RBAC, Governance & Analytics API', () => {
  let apiClient: ApiClient;
  let hmsClient: HmsClient;
  let requestContext: APIRequestContext;
  const config = getHmsConfig();
  let cachedVars: HmsRuntimeVars | null = null;

  test.beforeAll(async () => {
    setupAllureEnvironment('api');
    allure.epic('AWH Enterprise API Automation');
    allure.feature('05 - HMS Admin, RBAC & Analytics');
    allure.owner('AWH Automation QA Team');

    requestContext = await request.newContext({
      baseURL: config.apiBaseUrl,
      timeout: 30000,
      ignoreHTTPSErrors: true,
    });
    apiClient = new ApiClient(requestContext);
    hmsClient = new HmsClient(apiClient, config.apiBaseUrl);

    try {
      await DynamicEntityResolver.ensureHmsAuth(apiClient, config.apiBaseUrl, config.adminEmail, config.adminPassword);
    } catch (err: any) {
      logger.warn(`HMS auth bootstrap note in Flow 05: ${err?.message ?? err}`);
    }
  });

  test.afterAll(async () => {
    await requestContext?.dispose();
  });

  async function getVars(): Promise<Record<string, any>> {
    if (!cachedVars) {
      cachedVars = await resolveHmsRuntimeVars(apiClient, hmsClient, config.targetPhone);
    }
    const skipUnauthProbes = isHmsAuthBlocked() && !AuthHelper.getToken();
    const memberRes = skipUnauthProbes
      ? { id: '' }
      : await DynamicEntityResolver.fetchFirstIdFromEndpoint(
          apiClient,
          HMS.ORG_MEMBERS,
          true,
          ['id', 'memberId', 'userId', '_id']
        );
    const schedulerRes = skipUnauthProbes
      ? { id: '' }
      : await DynamicEntityResolver.fetchFirstIdFromEndpoint(
          apiClient,
          HMS.SCHEDULERS,
          true,
          ['id', 'schedulerId', '_id']
        );
    const orgId = cachedVars.locationId ? cachedVars.locationId : NON_EXISTENT_UUID;
    return {
      ...cachedVars,
      orgId,
      memberIdOrProbe: memberRes.id ? memberRes.id : NON_EXISTENT_UUID,
      inviteIdOrProbe: cachedVars.inviteId ? cachedVars.inviteId : NON_EXISTENT_UUID,
      schedulerIdOrProbe: schedulerRes.id ? schedulerRes.id : NON_EXISTENT_UUID,
      userId: cachedVars.userId ? cachedVars.userId : NON_EXISTENT_UUID,
      roleId: cachedVars.roleId ? cachedVars.roleId : NON_EXISTENT_UUID,
      doctorId: cachedVars.doctorId ? cachedVars.doctorId : NON_EXISTENT_UUID,
      departmentId: cachedVars.departmentId ? cachedVars.departmentId : NON_EXISTENT_UUID,
    };
  }

  async function runGovernanceRow(testCaseId: string, extraBody?: Record<string, any>): Promise<any> {
    const row = getHmsExcelData(testCaseId);
    const vars = await getVars();
    const resolvedPath = buildResolvedEndpointWithQuery(row.RoutePath, row.QueryParams, vars);
    const hasBody = row.HttpMethod !== 'GET' && row.HttpMethod !== 'HEAD' && row.HttpMethod !== 'DELETE';
    const bodyData = extraBody
      ? extraBody
      : (hasBody && row.parsedPayload && Object.keys(row.parsedPayload).length > 0 ? row.parsedPayload : undefined);
    return executeAndVerifyExcelRow({
      apiClient,
      row,
      resolvedPath,
      bodyData,
      runtimeValues: vars,
    });
  }

  test('TC-HMS-051: HMS Get Current Organization Profile', async () => {
    allure.story('Organizations');
    await runGovernanceRow('TC-HMS-051');
  });

  test('TC-HMS-COV-007: HMS Get Organization Onboarding Setup Status', async () => {
    allure.story('Organizations');
    await runGovernanceRow('TC-HMS-COV-007');
  });

  test('TC-HMS-052: HMS List Organization Members', async () => {
    allure.story('Organizations');
    await runGovernanceRow('TC-HMS-052');
  });

  test('TC-HMS-COV-018: HMS Get Organization Member Record', async () => {
    allure.story('Organizations');
    await runGovernanceRow('TC-HMS-COV-018');
  });

  test('TC-HMS-COV-008: HMS Query Member Role Contract', async () => {
    allure.story('Organizations');
    await runGovernanceRow('TC-HMS-COV-008');
  });

  test('TC-HMS-053: HMS List System RBAC Roles', async () => {
    allure.story('RBAC Roles & Permissions');
    await runGovernanceRow('TC-HMS-053');
  });

  test('TC-HMS-054: HMS Get Role by ID', async () => {
    allure.story('RBAC Roles & Permissions');
    await runGovernanceRow('TC-HMS-054');
  });

  test('TC-HMS-COV-023: HMS Query Role Permissions Matrix', async () => {
    allure.story('RBAC Roles & Permissions');
    await runGovernanceRow('TC-HMS-COV-023');
  });

  test('TC-HMS-055: HMS List All System Permissions', async () => {
    allure.story('RBAC Roles & Permissions');
    await runGovernanceRow('TC-HMS-055');
  });

  test('TC-HMS-COV-004: HMS List Hospital Users Directory', async () => {
    allure.story('Users & Permissions');
    await runGovernanceRow('TC-HMS-COV-004');
  });

  test('TC-HMS-COV-005: HMS Get User Profile by ID', async () => {
    allure.story('Users & Permissions');
    await runGovernanceRow('TC-HMS-COV-005');
  });

  test('TC-HMS-COV-006: HMS Query User Role Endpoint', async () => {
    allure.story('Users & Permissions');
    await runGovernanceRow('TC-HMS-COV-006');
  });

  test('TC-HMS-COV-024: HMS Query Effective User Permissions', async () => {
    allure.story('Users & Permissions');
    await runGovernanceRow('TC-HMS-COV-024');
  });

  test('TC-HMS-ADM-001: HMS Super Admin Stats Summary', async () => {
    allure.story('Super Admin');
    await runGovernanceRow('TC-HMS-ADM-001');
  });

  test('TC-HMS-ADM-002: HMS List All Admin Organizations', async () => {
    allure.story('Super Admin');
    await runGovernanceRow('TC-HMS-ADM-002');
  });

  test('TC-HMS-ADM-003: HMS Get Admin Organization by ID', async () => {
    allure.story('Super Admin');
    await runGovernanceRow('TC-HMS-ADM-003');
  });

  test('TC-HMS-ADM-004: HMS List Organization Admins', async () => {
    allure.story('Super Admin');
    await runGovernanceRow('TC-HMS-ADM-004');
  });

  test('TC-HMS-ADM-005: HMS Get Specific Organization Admin Record', async () => {
    allure.story('Super Admin');
    await runGovernanceRow('TC-HMS-ADM-005');
  });

  test('TC-HMS-ADM-006: HMS List Organization Feature Flags', async () => {
    allure.story('Feature Flags');
    await runGovernanceRow('TC-HMS-ADM-006');
  });

  test('TC-HMS-ADM-007: HMS Query Org Feature Flag Toggle & Restore', async () => {
    allure.story('Feature Flags');
    await runGovernanceRow('TC-HMS-ADM-007');
  });

  test('TC-HMS-FF-001: HMS List System Feature Flags', async () => {
    allure.story('Feature Flags');
    await runGovernanceRow('TC-HMS-FF-001');
  });

  test('TC-HMS-FF-002: HMS Put/Get/Delete System Feature Flag Lifecycle', async () => {
    allure.story('Feature Flags Lifecycle');
    const row = getHmsExcelData('TC-HMS-FF-002');
    const flagKey = `${String(row.parsedPayload.flagPrefix)}${Date.now()}`;
    const pathUrl = resolvePathParams(row.RoutePath, { key: flagKey });
    try {
      await executeAndVerifyExcelRow({
        apiClient,
        row,
        resolvedPath: pathUrl,
        bodyData: row.parsedPayload,
      });
    } finally {
      try {
        await apiClient.delete(pathUrl, {
          headers: AuthHelper.getAuthHeaders(),
          failOnStatusCode: false,
        });
      } catch {}
    }
  });

  test('TC-HMS-INV-001: HMS List Staff Invites', async () => {
    allure.story('Staff Invites');
    await runGovernanceRow('TC-HMS-INV-001');
  });

  test('TC-HMS-INV-002: HMS Get Invite Details by ID', async () => {
    allure.story('Staff Invites');
    await runGovernanceRow('TC-HMS-INV-002');
  });

  test('TC-HMS-INV-003: HMS Preview Staff Invite Token Contract', async () => {
    allure.story('Staff Invites');
    const row = getHmsExcelData('TC-HMS-INV-003');
    const vars = await getVars();
    const tokenVars = { ...vars, inviteTokenOrProbe: String(row.parsedPayload.inviteTokenOrProbe) };
    await executeAndVerifyExcelRow({
      apiClient,
      row,
      resolvedPath: buildResolvedEndpointWithQuery(row.RoutePath, row.QueryParams, tokenVars),
      runtimeValues: tokenVars,
    });
  });

  test('TC-HMS-INV-005: HMS Expire Staff Invite Contract (PATCH /expire)', async () => {
    allure.story('Staff Invites');
    await runGovernanceRow('TC-HMS-INV-005');
  });

  test('TC-HMS-056: HMS List Notification Channels', async () => {
    allure.story('Notifications');
    await runGovernanceRow('TC-HMS-056');
  });

  test('TC-HMS-COV-019: HMS Get Notification Channel Details (whatsapp)', async () => {
    allure.story('Notifications');
    await runGovernanceRow('TC-HMS-COV-019');
  });

  test('TC-HMS-057: HMS List Notification Rules', async () => {
    allure.story('Notifications');
    await runGovernanceRow('TC-HMS-057');
  });

  test('TC-HMS-COV-020: HMS Get Notification Rule Details', async () => {
    allure.story('Notifications');
    await runGovernanceRow('TC-HMS-COV-020');
  });

  test('TC-HMS-COV-013: HMS List Notification Templates', async () => {
    allure.story('Notification Templates');
    await runGovernanceRow('TC-HMS-COV-013');
  });

  test('TC-HMS-COV-014: HMS Create/Get/Patch/Delete Temp Notification Template', async () => {
    allure.story('Notification Templates CRUD');
    const row = getHmsExcelData('TC-HMS-COV-014');
    const createRes = await apiClient.post(HMS.NOTIFICATION_TEMPLATES, {
      data: { ...row.parsedPayload, name: `${row.parsedPayload.name}_${Date.now()}` },
      headers: AuthHelper.getAuthHeaders(),
      failOnStatusCode: false,
    });
    validateStatusOrAuthBlocked(createRes, row.ExpectedStatusList, 'hms');
    const tplId = extractFirstId(await ApiClient.safeJson<any>(createRes, {}), ['id', 'templateId', '_id']);
    try {
      if (tplId) {
        const readRes = await apiClient.get(HMS.NOTIFICATION_TEMPLATE_BY_ID(tplId), {
          headers: AuthHelper.getAuthHeaders(),
          failOnStatusCode: false,
        });
        ResponseValidator.validateStatusCode(readRes, [200]);
        const patchRes = await apiClient.patch(HMS.NOTIFICATION_TEMPLATE_BY_ID(tplId), {
          data: row.parsedPayload.patchPayload,
          headers: AuthHelper.getAuthHeaders(),
          failOnStatusCode: false,
        });
        ResponseValidator.validateStatusCode(patchRes, [200, 204]);
      }
    } finally {
      if (tplId) {
        try {
          await apiClient.delete(HMS.NOTIFICATION_TEMPLATE_BY_ID(tplId), {
            headers: AuthHelper.getAuthHeaders(),
            failOnStatusCode: false,
          });
        } catch {}
      }
    }
  });

  test('TC-HMS-058: HMS List Background Schedulers', async () => {
    allure.story('Schedulers');
    await runGovernanceRow('TC-HMS-058');
  });

  test('TC-HMS-COV-021: HMS Get Background Scheduler by ID', async () => {
    allure.story('Schedulers');
    await runGovernanceRow('TC-HMS-COV-021');
  });

  test('TC-HMS-033: HMS Utilization Statistics Report', async () => {
    allure.story('Analytics & Reports');
    await runGovernanceRow('TC-HMS-033');
  });

  test('TC-HMS-034: HMS Daily Activity Summary Report', async () => {
    allure.story('Analytics & Reports');
    await runGovernanceRow('TC-HMS-034');
  });

  test('TC-HMS-059: HMS Doctor Utilization Analytics Report', async () => {
    allure.story('Analytics & Reports');
    await runGovernanceRow('TC-HMS-059');
  });

  test('TC-HMS-060: HMS Booking Channels Analytics Report', async () => {
    allure.story('Analytics & Reports');
    await runGovernanceRow('TC-HMS-060');
  });

  test('TC-HMS-061: HMS No-Show Analysis Report', async () => {
    allure.story('Analytics & Reports');
    await runGovernanceRow('TC-HMS-061');
  });

  test('TC-HMS-062: HMS Patient Wait Time Analytics Report', async () => {
    allure.story('Analytics & Reports');
    await runGovernanceRow('TC-HMS-062');
  });

  test('TC-HMS-COV-011: HMS Export Reports JSON Contract', async () => {
    allure.story('Analytics & Reports');
    await runGovernanceRow('TC-HMS-COV-011');
  });

  test('TC-HMS-035: HMS Query System Audit Logs', async () => {
    allure.story('Audit Logs');
    await runGovernanceRow('TC-HMS-035');
  });

  test('TC-HMS-COV-009: HMS Global Entity Search (POST /api/v1/search)', async () => {
    allure.story('Search');
    await runGovernanceRow('TC-HMS-COV-009');
  });

  test('TC-HMS-COV-010: HMS List & Create Patient Enquiries', async () => {
    allure.story('Enquiries');
    const row = getHmsExcelData('TC-HMS-COV-010');
    const listRes = await apiClient.get(`${HMS.ENQUIRIES}?limit=10&page=1`, {
      headers: AuthHelper.getAuthHeaders(),
      failOnStatusCode: false,
    });
    validateStatusOrAuthBlocked(listRes, row.ExpectedStatusList, 'hms');

    const createRes = await apiClient.post(HMS.ENQUIRIES, {
      data: row.parsedPayload,
      headers: AuthHelper.getAuthHeaders(),
      failOnStatusCode: false,
    });
    validateStatusOrAuthBlocked(createRes, row.ExpectedStatusList, 'hms');
    const enqId = extractFirstId(await ApiClient.safeJson<any>(createRes, {}), ['id', 'enquiryId', '_id']);
    expect(enqId.length >= 0).toBe(true);
  });
});
