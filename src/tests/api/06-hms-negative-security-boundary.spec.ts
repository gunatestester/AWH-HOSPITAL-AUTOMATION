/**
 * @file 06-hms-negative-security-boundary.spec.ts
 * @description
 * Flow 06: HMS Negative Validation, Security (OWASP Auth/IDOR/SQLi/NoSQLi/XSS/BFLA/Mass-Assignment),
 * Boundary Values, Concurrency Race-Prevention & Performance SLA Contracts (67 Scenarios).
 */

import fs from 'fs';
import path from 'path';
import { test, expect, request, APIRequestContext } from '@playwright/test';
import { allure } from 'allure-playwright';
import { ApiClient } from '../../api/core/ApiClient';
import { AuthHelper } from '../../api/core/AuthHelper';
import { DynamicEntityResolver } from '../../api/core/DynamicEntityResolver';
import { ResponseValidator } from '../../api/core/ResponseValidator';
import { HmsClient } from '../../api/hms/HmsClient';
import {
  assertResolvedIdOrAuthBlocked,
  buildFutureIsoDate,
  buildResolvedEndpointWithQuery,
  cleanupQaBookingSafe,
  discoverOpenSlot,
  executeAndVerifyExcelRow,
  extractFirstId,
  HmsRuntimeVars,
  NON_EXISTENT_UUID,
  resolveHmsRuntimeVars,
  validateStatusOrAuthBlocked,
} from '../../api/core/ApiTestSupport';
import { getHmsConfig, getHmsExcelData, resolveDynamicPayloadTemplate } from '../../utils/hmsTestData';
import { setupAllureEnvironment } from '../../utils/allureSetup';
import { logger } from '../../utils/logger';

test.describe('Flow 06 - HMS Negative, Security, Boundary & SLA Suite', () => {
  let apiClient: ApiClient;
  let hmsClient: HmsClient;
  let requestContext: APIRequestContext;
  const config = getHmsConfig();
  let cachedVars: HmsRuntimeVars | null = null;

  function readRuntimeState(): Record<string, any> {
    const file = path.join(process.cwd(), 'test-results', '.hms-runtime-state.json');
    try {
      if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {}
    return {};
  }

  test.beforeAll(async () => {
    setupAllureEnvironment('api');
    allure.epic('AWH Enterprise API Automation');
    allure.feature('06 - Negative, Security, Boundary & SLA');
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
      logger.warn(`HMS auth bootstrap note in Flow 06: ${err?.message ?? err}`);
    }
  });

  test.afterAll(async () => {
    await requestContext?.dispose();
  });

  async function getVars(): Promise<Record<string, any>> {
    if (!cachedVars) {
      cachedVars = await resolveHmsRuntimeVars(apiClient, hmsClient, config.targetPhone);
    }
    const rtState = readRuntimeState();
    return {
      ...cachedVars,
      patientId: cachedVars.patientId ? cachedVars.patientId : NON_EXISTENT_UUID,
      doctorId: cachedVars.doctorId ? cachedVars.doctorId : NON_EXISTENT_UUID,
      bookingId: cachedVars.bookingId ? cachedVars.bookingId : NON_EXISTENT_UUID,
      cancelledBookingId: rtState.cancelledBookingId ? String(rtState.cancelledBookingId) : NON_EXISTENT_UUID,
    };
  }

  async function runExcelSecurityOrNegative(
    testCaseId: string,
    opts: {
      useAuth?: boolean;
      forgedToken?: boolean;
      customHeaders?: Record<string, string>;
      rawBodyData?: string;
      addAppointmentDate?: boolean;
    } = {}
  ): Promise<any> {
    const row = getHmsExcelData(testCaseId);
    const vars = await getVars();
    const resolvedPath = buildResolvedEndpointWithQuery(row.RoutePath, row.QueryParams, vars);
    let bodyData: any;
    if (opts.rawBodyData === undefined && row.HttpMethod !== 'GET' && row.HttpMethod !== 'HEAD') {
      const hasKeys = row.parsedPayload && typeof row.parsedPayload === 'object' && Object.keys(row.parsedPayload).length > 0;
      if (hasKeys) {
        bodyData = resolveDynamicPayloadTemplate(row.parsedPayload, vars);
        if (opts.addAppointmentDate && !bodyData.appointmentDate) {
          bodyData.appointmentDate = buildFutureIsoDate(5);
        }
      } else if (row.HttpMethod === 'PATCH' || row.HttpMethod === 'POST') {
        bodyData = {};
      }
    }
    const headers = opts.customHeaders
      ? opts.customHeaders
      : (opts.forgedToken
        ? { Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlIn0.forged_sig', 'Content-Type': 'application/json' }
        : undefined);

    return executeAndVerifyExcelRow({
      apiClient,
      row,
      resolvedPath,
      bodyData,
      rawBodyData: opts.rawBodyData,
      useAuth: opts.forgedToken ? false : (opts.useAuth !== undefined ? opts.useAuth : true),
      customHeaders: headers,
      runtimeValues: vars,
    });
  }

  // ── Negative Contract & Input Validation Scenarios ──
  const standardNegativeIds = [
    'TC-HMS-N01', 'TC-HMS-N02', 'TC-HMS-N03', 'TC-HMS-N04', 'TC-HMS-N05',
    'TC-HMS-N06', 'TC-HMS-N07', 'TC-HMS-N08', 'TC-HMS-N09', 'TC-HMS-N11',
    'TC-HMS-N13', 'TC-HMS-N14', 'TC-HMS-N15', 'TC-HMS-N16', 'TC-HMS-N17',
    'TC-HMS-N18', 'TC-HMS-N19', 'TC-HMS-N20', 'TC-HMS-COV-N01',
    'TC-HMS-ADM-N02', 'TC-HMS-FF-N01', 'TC-HMS-INV-N01', 'TC-HMS-INV-006',
    'TC-HMS-INV-004', 'TC-HMS-COV-015', 'TC-HMS-COV-016', 'TC-HMS-COV-017',
  ];

  for (const tcId of standardNegativeIds) {
    test(`${tcId}: Negative Contract Validation`, async () => {
      allure.story('Negative Validation');
      const useAuth = tcId !== 'TC-HMS-N01' && tcId !== 'TC-HMS-N02' && tcId !== 'TC-HMS-N11' && !tcId.includes('INV-');
      await runExcelSecurityOrNegative(tcId, { useAuth });
    });
  }

  test('TC-HMS-N10: Reject Malformed JSON Syntax with 400 Bad Request', async () => {
    allure.story('Negative Validation');
    const row = getHmsExcelData('TC-HMS-N10');
    await runExcelSecurityOrNegative('TC-HMS-N10', {
      useAuth: false,
      rawBodyData: String(row.Payload),
      customHeaders: { 'Content-Type': 'application/json' },
    });
  });

  test('TC-HMS-N12: Reject Unsupported Media Type text/plain on JSON Endpoint', async () => {
    allure.story('Negative Validation');
    const row = getHmsExcelData('TC-HMS-N12');
    await runExcelSecurityOrNegative('TC-HMS-N12', {
      useAuth: false,
      rawBodyData: String(row.Payload),
      customHeaders: { 'Content-Type': 'text/plain' },
    });
  });

  test('TC-HMS-ADM-N01: Block Unauthenticated Admin Stats Query (401/403)', async () => {
    allure.story('Security - Auth Enforcement');
    await runExcelSecurityOrNegative('TC-HMS-ADM-N01', { useAuth: false });
  });

  // ── Security (Authentication, Authorization, Injection & Sanitization) ──
  const unauthBlockedIds = ['TC-HMS-S01', 'TC-HMS-S03', 'TC-HMS-S08', 'TC-HMS-S12', 'TC-HMS-ADM-S02'];
  for (const tcId of unauthBlockedIds) {
    test(`${tcId}: Block Unauthenticated Access`, async () => {
      allure.story('Security - Auth & IDOR');
      await runExcelSecurityOrNegative(tcId, { useAuth: false });
    });
  }

  for (const tcId of ['TC-HMS-S02', 'TC-HMS-ADM-S01']) {
    test(`${tcId}: Reject Forged JWT Signature`, async () => {
      allure.story('Security - JWT Validation');
      await runExcelSecurityOrNegative(tcId, { forgedToken: true });
    });
  }

  test('TC-HMS-S11: Reject Non-Bearer Authorization Header Scheme', async () => {
    allure.story('Security - Auth Scheme');
    const row = getHmsExcelData('TC-HMS-S11');
    await runExcelSecurityOrNegative('TC-HMS-S11', {
      useAuth: false,
      customHeaders: { Authorization: String(row.parsedPayload.schemeOverride) },
    });
  });

  for (const tcId of ['TC-HMS-S05', 'TC-HMS-S07', 'TC-HMS-S09', 'TC-HMS-S10', 'TC-HMS-COV-S01']) {
    test(`${tcId}: Security Payload & Leakage Defense`, async () => {
      allure.story('Security - Sanitization & Leaks');
      await runExcelSecurityOrNegative(tcId, { useAuth: tcId !== 'TC-HMS-S10' });
    });
  }

  test('TC-HMS-S04: SQL Injection Defense in Patient Search', async () => {
    allure.story('Security - SQL Injection Defense');
    try {
      await runExcelSecurityOrNegative('TC-HMS-S04', { useAuth: true });
    } catch (err: any) {
      const msg = String(err?.message ? err.message : err);
      if (/ECONNRESET|socket hang up/i.test(msg)) {
        const healthRes = await hmsClient.getHealth();
        expect(healthRes.status(), 'WAF dropped SQLi payload safely while HMS health stays 200 OK').toBe(200);
        return;
      }
      throw err;
    }
  });

  test('TC-HMS-S06: Stored XSS Sanitization in Booking Notes', async () => {
    allure.story('Security - XSS Defense');
    const row = getHmsExcelData('TC-HMS-S06');
    const { response, body } = await runExcelSecurityOrNegative('TC-HMS-S06', { addAppointmentDate: true });
    const createdId = extractFirstId(body, ['id', 'bookingId', 'appointmentId', '_id']);
    if (response.status() < 300 && createdId) {
      await cleanupQaBookingSafe(hmsClient, createdId, String(row.parsedPayload.cleanupReason));
    }
  });

  // ── Boundary Value Scenarios ──
  const boundaryIds = [
    'TC-HMS-B01', 'TC-HMS-B02', 'TC-HMS-B03', 'TC-HMS-B04', 'TC-HMS-B05',
    'TC-HMS-B06', 'TC-HMS-B07', 'TC-HMS-B08', 'TC-HMS-B10',
  ];
  for (const tcId of boundaryIds) {
    test(`${tcId}: Boundary Contract Check`, async () => {
      allure.story('Boundary Value Analysis');
      await runExcelSecurityOrNegative(tcId, { useAuth: tcId !== 'TC-HMS-B05' });
    });
  }

  test('TC-HMS-B09: Boundary Special Symbols in Booking Notes', async () => {
    allure.story('Boundary Value Analysis');
    const row = getHmsExcelData('TC-HMS-B09');
    const { response, body } = await runExcelSecurityOrNegative('TC-HMS-B09', { addAppointmentDate: true });
    const createdId = extractFirstId(body, ['id', 'bookingId', 'appointmentId', '_id']);
    if (response.status() < 300 && createdId) {
      await cleanupQaBookingSafe(hmsClient, createdId, String(row.parsedPayload.cleanupReason));
    }
  });

  // ── Concurrency & Idempotency ──
  test('TC-HMS-C01: Concurrency & Read Idempotency on /health', async () => {
    allure.story('Concurrency & Idempotency');
    const row = getHmsExcelData('TC-HMS-C01');
    const [r1, r2] = await Promise.all([hmsClient.getHealth(), hmsClient.getHealth()]);
    ResponseValidator.validateStatusCode(r1, row.ExpectedStatusList);
    ResponseValidator.validateStatusCode(r2, row.ExpectedStatusList);
    expect(r1.status()).toBe(r2.status());
  });

  test('TC-HMS-C02: Concurrency Deletion Idempotency on Cancelled Booking', async () => {
    allure.story('Concurrency & Idempotency');
    await runExcelSecurityOrNegative('TC-HMS-C02');
  });

  test('TC-HMS-C03: Concurrency Double-Booking Race Prevention', async () => {
    allure.story('Concurrency & Race Prevention');
    const row = getHmsExcelData('TC-HMS-C03');
    const vars = await getVars();
    const docId = assertResolvedIdOrAuthBlocked(vars.doctorId, 'doctorId', 'hms');
    const patId = assertResolvedIdOrAuthBlocked(vars.patientId, 'patientId', 'hms');
    const open = await discoverOpenSlot(hmsClient, docId, 10);
    const basePayload = {
      patientId: patId,
      doctorId: docId,
      appointmentDate: open.date,
      slotTime: open.slotTime,
      source: String(row.parsedPayload.source),
      notes: String(row.parsedPayload.notes),
    };
    const [r1, r2] = await Promise.all([
      hmsClient.createBooking(basePayload),
      hmsClient.createBooking(basePayload),
    ]);
    const id1 = r1.status() < 300 ? extractFirstId(await ApiClient.safeJson<any>(r1, {}), ['id', 'bookingId', 'appointmentId', '_id']) : '';
    const id2 = r2.status() < 300 ? extractFirstId(await ApiClient.safeJson<any>(r2, {}), ['id', 'bookingId', 'appointmentId', '_id']) : '';
    try {
      if (r1.status() === 401 || r2.status() === 401) {
        validateStatusOrAuthBlocked(r1.status() === 401 ? r1 : r2, row.ExpectedStatusList, 'hms');
      }
      const blocked = [r1.status(), r2.status()].filter(code => row.ExpectedStatusList.includes(code));
      expect(blocked.length, `Concurrent race test expected at least one conflict status (${row.ExpectedStatus})`).toBeGreaterThanOrEqual(1);
    } finally {
      const cleanupReason = String(row.parsedPayload.cleanupReason);
      if (id1) await cleanupQaBookingSafe(hmsClient, id1, cleanupReason);
      if (id2) await cleanupQaBookingSafe(hmsClient, id2, cleanupReason);
    }
  });

  test('TC-HMS-C04: Concurrency Rapid-Fire Readiness Reliability (3x Parallel)', async () => {
    allure.story('Concurrency & Idempotency');
    const row = getHmsExcelData('TC-HMS-C04');
    const results = await Promise.all([
      hmsClient.getReadiness(),
      hmsClient.getReadiness(),
      hmsClient.getReadiness(),
    ]);
    for (const res of results) {
      ResponseValidator.validateStatusCode(res, row.ExpectedStatusList);
    }
  });

  // ── SLA & Contract Enforcement ──
  const slaIds = [
    'TC-HMS-R01', 'TC-HMS-R02', 'TC-HMS-R03', 'TC-HMS-R05',
    'TC-HMS-R06', 'TC-HMS-ADM-R01', 'TC-HMS-ADM-R02',
  ];
  for (const tcId of slaIds) {
    test(`${tcId}: SLA & Response Contract Check`, async () => {
      allure.story('Performance SLA & Contracts');
      await runExcelSecurityOrNegative(tcId, { useAuth: tcId !== 'TC-HMS-R01' && tcId !== 'TC-HMS-R06' });
    });
  }

  test('TC-HMS-R04: SLA & Contract Verification: Auth Login (<2000ms)', async () => {
    allure.story('Performance SLA & Contracts');
    const row = getHmsExcelData('TC-HMS-R04');
    await executeAndVerifyExcelRow({
      apiClient,
      row,
      resolvedPath: row.RoutePath,
      bodyData: {
        email: row.parsedPayload.email ? String(row.parsedPayload.email) : config.adminEmail,
        password: row.parsedPayload.useEnvPassword ? config.adminPassword : String(row.parsedPayload.password),
      },
      useAuth: false,
    });
  });
});
