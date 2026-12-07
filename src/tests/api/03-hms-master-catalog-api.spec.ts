/**
 * @file 03-hms-master-catalog-api.spec.ts
 * @description
 * Flow 03: HMS Core Master Catalog, Availability, Doctor Schedules & Location Operating Hours (30 Scenarios).
 * Covers departments CRUD, doctors directory, consultation services CRUD, care packages & tiers CRUD,
 * public/auth availability slots, Sunday holiday parity, Tuesday Silver policy, schedules/rules/overrides CRUD,
 * doctor leaves CRUD, doctor RBAC /me/schedule, and location operating hours & closures CRUD.
 */

import { test, expect, request, APIRequestContext } from '@playwright/test';
import { allure } from 'allure-playwright';
import { ApiClient } from '../../api/core/ApiClient';
import { AuthHelper } from '../../api/core/AuthHelper';
import { DynamicEntityResolver } from '../../api/core/DynamicEntityResolver';
import { ResponseValidator } from '../../api/core/ResponseValidator';
import { HMS } from '../../api/endpoints/HmsEndpoints';
import { HmsClient } from '../../api/hms/HmsClient';
import { HmsTokenStore } from '../../api/hms/HmsTokenStore';
import {
  buildFutureIsoDate,
  buildTodayIso,
  buildUpcomingWeekdayIsoDate,
  discoverOpenSlot,
  executeAndVerifyExcelRow,
  extractFirstId,
  extractSlotsFromBody,
  NON_EXISTENT_UUID,
  assertResolvedIdOrAuthBlocked,
  resolveHmsRuntimeVars,
  resolveLiveIdOrAuthBlocked,
  resolvePathParams,
  validateStatusOrAuthBlocked,
} from '../../api/core/ApiTestSupport';
import { getHmsConfig, getHmsExcelData } from '../../utils/hmsTestData';
import { setupAllureEnvironment } from '../../utils/allureSetup';
import { logger } from '../../utils/logger';
import { AvailabilitySlotsResponseSchema } from '../../api/schemas/AvailabilitySchemas';
import { DoctorListResponseSchema, PackageListResponseSchema } from '../../api/schemas/PackageSchemas';

test.describe('Flow 03 - HMS Master Catalog & Scheduling API', () => {
  let apiClient: ApiClient;
  let hmsClient: HmsClient;
  let requestContext: APIRequestContext;
  const config = getHmsConfig();

  test.beforeAll(async () => {
    setupAllureEnvironment('api');
    allure.epic('AWH Enterprise API Automation');
    allure.feature('03 - HMS Master Catalog & Scheduling');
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
      logger.warn(`HMS auth bootstrap note in Flow 03: ${err?.message ?? err}`);
    }
  });

  test.afterAll(async () => {
    await requestContext?.dispose();
  });

  async function runCatalogProbe(testCaseId: string, varsOverride: Record<string, string> = {}): Promise<any> {
    const row = getHmsExcelData(testCaseId);
    const runtime = await resolveHmsRuntimeVars(apiClient, hmsClient, config.targetPhone);
    const merged: Record<string, any> = {
      ...runtime,
      scheduleIdOrProbe: runtime.scheduleId ? runtime.scheduleId : NON_EXISTENT_UUID,
      ruleIdOrProbe: runtime.ruleId ? runtime.ruleId : NON_EXISTENT_UUID,
      overrideIdOrProbe: runtime.overrideId ? runtime.overrideId : NON_EXISTENT_UUID,
      leaveIdOrProbe: NON_EXISTENT_UUID,
      serviceId: runtime.consultationServiceId ? runtime.consultationServiceId : NON_EXISTENT_UUID,
      ...varsOverride,
    };
    const pathResolved = resolvePathParams(row.RoutePath, merged);
    return executeAndVerifyExcelRow({
      apiClient,
      row,
      resolvedPath: pathResolved,
      runtimeValues: merged,
    });
  }

  test('TC-HMS-005: HMS List Clinical Departments', async () => {
    allure.story('Master Data - Departments');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-005');
    const res = await hmsClient.listDepartments();
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const body = await ResponseValidator.assertRealOutputValues({
      scenarioId: row.TestCaseId,
      response: res,
      expectedRule: row.ExpectedOutputRule,
      maxSlaMs: row.MaxSlaMs,
    });
    const deptId = assertResolvedIdOrAuthBlocked(extractFirstId(body, ['id', 'departmentId', '_id']), 'departmentId', 'hms');
    HmsTokenStore.setDepartmentId(deptId);
  });

  test('TC-HMS-006: HMS Get Department Details by ID', async () => {
    allure.story('Master Data - Departments');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-006');
    const deptId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDepartmentId(hmsClient), 'departmentId', 'hms');
    const res = await hmsClient.getDepartmentById(deptId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    await ResponseValidator.assertRealOutputValues({
      scenarioId: row.TestCaseId,
      response: res,
      expectedRule: row.ExpectedOutputRule,
      runtimeValues: { departmentId: deptId },
      maxSlaMs: row.MaxSlaMs,
    });
  });

  test('TC-HMS-EP-003: HMS Create/Update/Delete Temporary Clinical Department', async () => {
    allure.story('Master Data - Departments CRUD');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-EP-003');
    const uniqueName = `${row.parsedPayload.name} ${Date.now()}`;
    const createRes = await apiClient.post(HMS.DEPARTMENTS, {
      data: { name: uniqueName },
      headers: AuthHelper.getAuthHeaders(),
      failOnStatusCode: false,
    });
    validateStatusOrAuthBlocked(createRes, row.ExpectedStatusList);
    const createdBody = await ApiClient.safeJson<any>(createRes, {});
    const tempDeptId = extractFirstId(createdBody, ['id', 'departmentId', '_id']);
    try {
      if (tempDeptId) {
        const readRes = await hmsClient.getDepartmentById(tempDeptId);
        validateStatusOrAuthBlocked(readRes, [200]);
        const patchRes = await apiClient.patch(HMS.DEPARTMENT_BY_ID(tempDeptId), {
          data: { name: `${uniqueName}${String(row.parsedPayload.patchSuffix)}` },
          headers: AuthHelper.getAuthHeaders(),
          failOnStatusCode: false,
        });
        validateStatusOrAuthBlocked(patchRes, [200, 204]);
      }
    } finally {
      if (tempDeptId) {
        try {
          await apiClient.delete(HMS.DEPARTMENT_BY_ID(tempDeptId), {
            headers: AuthHelper.getAuthHeaders(),
            failOnStatusCode: false,
          });
        } catch {}
      }
    }
  });

  test('TC-HMS-007: HMS List Hospital Doctors', async () => {
    allure.story('Master Data - Doctors');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-007');
    const res = await hmsClient.listDoctors();
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const body = await ResponseValidator.validateSchema(res, DoctorListResponseSchema);
    const docId = assertResolvedIdOrAuthBlocked(extractFirstId(body, ['id', 'doctorId', '_id']), 'doctorId', 'hms');
    HmsTokenStore.setDoctorId(docId);
  });

  test('TC-HMS-008: HMS Get Doctor Profile by ID', async () => {
    allure.story('Master Data - Doctors');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-008');
    const doctorId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDoctorId(hmsClient), 'doctorId', 'hms');
    const res = await hmsClient.getDoctorById(doctorId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    await ResponseValidator.assertRealOutputValues({
      scenarioId: row.TestCaseId,
      response: res,
      expectedRule: row.ExpectedOutputRule,
      runtimeValues: { doctorId },
      maxSlaMs: row.MaxSlaMs,
    });
  });

  test('TC-HMS-009: HMS List Consultation Services', async () => {
    allure.story('Master Data - Consultation Services');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-009');
    const res = await hmsClient.listConsultationServices();
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const body = await ResponseValidator.assertRealOutputValues({
      scenarioId: row.TestCaseId,
      response: res,
      expectedRule: row.ExpectedOutputRule,
      maxSlaMs: row.MaxSlaMs,
    });
    const svcId = extractFirstId(body, ['id', 'serviceId', '_id']);
    if (svcId) HmsTokenStore.setConsultationServiceId(svcId);
  });

  test('TC-HMS-038: HMS Get Consultation Service Details by ID', async () => {
    allure.story('Master Data - Consultation Services');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-038');
    const serviceId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsConsultationServiceId(hmsClient), 'serviceId', 'hms');
    const res = await hmsClient.getConsultationServiceById(serviceId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    await ResponseValidator.assertRealOutputValues({
      scenarioId: row.TestCaseId,
      response: res,
      expectedRule: row.ExpectedOutputRule,
      runtimeValues: { serviceId },
      maxSlaMs: row.MaxSlaMs,
    });
  });

  test('TC-HMS-EP-004: HMS Create/Patch/Delete Temporary Consultation Service', async () => {
    allure.story('Master Data - Consultation Services CRUD');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-EP-004');
    const createRes = await apiClient.post(HMS.CONSULTATION_SERVICES, {
      data: {
        name: `${row.parsedPayload.name} ${Date.now()}`,
        fee: Number(row.parsedPayload.fee),
        durationMinutes: Number(row.parsedPayload.durationMinutes),
      },
      headers: AuthHelper.getAuthHeaders(),
      failOnStatusCode: false,
    });
    validateStatusOrAuthBlocked(createRes, row.ExpectedStatusList);
    const createdBody = await ApiClient.safeJson<any>(createRes, {});
    const svcId = extractFirstId(createdBody, ['id', 'serviceId', '_id']);
    try {
      if (svcId) {
        const readRes = await hmsClient.getConsultationServiceById(svcId);
        validateStatusOrAuthBlocked(readRes, [200]);
        const patchRes = await apiClient.patch(HMS.CONSULTATION_SERVICE_BY_ID(svcId), {
          data: row.parsedPayload.patchPayload,
          headers: AuthHelper.getAuthHeaders(),
          failOnStatusCode: false,
        });
        validateStatusOrAuthBlocked(patchRes, [200, 204]);
      }
    } finally {
      if (svcId) {
        try {
          await apiClient.delete(HMS.CONSULTATION_SERVICE_BY_ID(svcId), {
            headers: AuthHelper.getAuthHeaders(),
            failOnStatusCode: false,
          });
        } catch {}
      }
    }
  });

  test('TC-HMS-010: HMS List Hospital Care Packages', async () => {
    allure.story('Master Data - Packages');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-010');
    const res = await hmsClient.listPackages();
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const body = await ResponseValidator.validateSchema(res, PackageListResponseSchema);
    const pkgId = assertResolvedIdOrAuthBlocked(extractFirstId(body, ['id', 'packageId', '_id']), 'packageId', 'hms');
    HmsTokenStore.setPackageId(pkgId);
  });

  test('TC-HMS-011: HMS Get Package Details by ID', async () => {
    allure.story('Master Data - Packages');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-011');
    const packageId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsPackageId(hmsClient), 'packageId', 'hms');
    const res = await hmsClient.getPackageById(packageId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    await ResponseValidator.assertRealOutputValues({
      scenarioId: row.TestCaseId,
      response: res,
      expectedRule: row.ExpectedOutputRule,
      runtimeValues: { packageId },
      maxSlaMs: row.MaxSlaMs,
    });
  });

  test('TC-HMS-063: HMS Care Packages Tier Policy (Silver/Gold/Platinum)', async () => {
    allure.story('Master Data - Packages');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-063');
    const res = await hmsClient.listPackages();
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const text = JSON.stringify(await ApiClient.safeJson<any>(res, [])).toLowerCase();
    for (const tier of row.parsedPayload.expectedTiers as string[]) {
      expect(text.includes(tier.toLowerCase()), `Package catalog must contain tier "${tier}"`).toBe(true);
    }
  });

  test('TC-HMS-EP-005: HMS Create/Patch/Delete Temporary Package', async () => {
    allure.story('Master Data - Packages CRUD');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-EP-005');
    const createRes = await apiClient.post(HMS.PACKAGES, {
      data: {
        name: `${row.parsedPayload.name} ${Date.now()}`,
        price: Number(row.parsedPayload.price),
        currency: String(row.parsedPayload.currency),
      },
      headers: AuthHelper.getAuthHeaders(),
      failOnStatusCode: false,
    });
    validateStatusOrAuthBlocked(createRes, row.ExpectedStatusList);
    const createdBody = await ApiClient.safeJson<any>(createRes, {});
    const pkgId = extractFirstId(createdBody, ['id', 'packageId', '_id']);
    try {
      if (pkgId) {
        const readRes = await hmsClient.getPackageById(pkgId);
        validateStatusOrAuthBlocked(readRes, [200]);
        const patchRes = await apiClient.patch(HMS.PACKAGE_BY_ID(pkgId), {
          data: row.parsedPayload.patchPayload,
          headers: AuthHelper.getAuthHeaders(),
          failOnStatusCode: false,
        });
        validateStatusOrAuthBlocked(patchRes, [200, 204]);
      }
    } finally {
      if (pkgId) {
        try {
          await apiClient.delete(HMS.PACKAGE_BY_ID(pkgId), {
            headers: AuthHelper.getAuthHeaders(),
            failOnStatusCode: false,
          });
        } catch {}
      }
    }
  });

  test('TC-HMS-020: HMS Public Availability Slots & Open Date Discovery', async () => {
    allure.story('Availability & Scheduling');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-020');
    const doctorId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDoctorId(hmsClient), 'doctorId', 'hms');
    const scanDays = Number(row.QueryParams.scanDays) > 0 ? Number(row.QueryParams.scanDays) : 7;
    const probeRes = await hmsClient.getPublicAvailabilitySlots({ doctorId, date: buildFutureIsoDate(1) });
    validateStatusOrAuthBlocked(probeRes, row.ExpectedStatusList);
    await ResponseValidator.validateSchema(probeRes, AvailabilitySlotsResponseSchema);

    const discovered = await discoverOpenSlot(hmsClient, doctorId, scanDays);
    HmsTokenStore.setSlotDate(discovered.date);
    HmsTokenStore.setSlotTime(discovered.slotTime);
  });

  test('TC-HMS-021: HMS Get Next Available Slot', async () => {
    allure.story('Availability & Scheduling');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-021');
    const doctorId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDoctorId(hmsClient), 'doctorId', 'hms');
    const res = await hmsClient.getNextSlot({ doctorId });
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-064: HMS Sunday Clinic Holiday Policy & Auth Slots Parity', async () => {
    allure.story('Availability & Scheduling');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-064');
    const doctorId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDoctorId(hmsClient), 'doctorId', 'hms');
    const sundayIso = buildUpcomingWeekdayIsoDate(0);
    const mondayIso = buildUpcomingWeekdayIsoDate(1);
    const sunRes = await hmsClient.getPublicAvailabilitySlots({ doctorId, date: sundayIso });
    validateStatusOrAuthBlocked(sunRes, [200]);
    const sunSlots = extractSlotsFromBody(await ApiClient.safeJson<any>(sunRes, []));
    expect(sunSlots.length, `Sunday (${sundayIso}) must have zero open slots`).toBe(0);

    const authMonRes = await hmsClient.getAvailabilitySlots({ doctorId, date: mondayIso });
    validateStatusOrAuthBlocked(authMonRes, row.ExpectedStatusList);
  });

  test('TC-HMS-065: HMS Silver Package Tue/Thu Clinical Window Availability', async () => {
    allure.story('Availability & Scheduling');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-065');
    const doctorId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDoctorId(hmsClient), 'doctorId', 'hms');
    const tuesdayIso = buildUpcomingWeekdayIsoDate(2);
    const res = await hmsClient.getPublicAvailabilitySlots({ doctorId, date: tuesdayIso });
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    await ResponseValidator.validateSchema(res, AvailabilitySlotsResponseSchema);
  });

  test('TC-HMS-043: HMS List Availability Schedules', async () => {
    allure.story('Availability & Scheduling');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-043');
    const res = await hmsClient.getAvailabilitySchedules();
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-COV-022: HMS Get Availability Schedule by ID', async () => {
    allure.story('Availability & Scheduling');
    allure.severity('normal');
    await runCatalogProbe('TC-HMS-COV-022');
  });

  test('TC-HMS-COV-001: HMS List Availability Rules for Schedule', async () => {
    allure.story('Availability & Scheduling');
    allure.severity('normal');
    await runCatalogProbe('TC-HMS-COV-001');
  });

  test('TC-HMS-COV-002: HMS Get Availability Rule Details by ID', async () => {
    allure.story('Availability & Scheduling');
    allure.severity('normal');
    await runCatalogProbe('TC-HMS-COV-002');
  });

  test('TC-HMS-044: HMS List Availability Overrides', async () => {
    allure.story('Availability & Scheduling');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-044');
    const res = await hmsClient.getAvailabilityOverrides();
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-COV-003: HMS Get Availability Override by ID', async () => {
    allure.story('Availability & Scheduling');
    allure.severity('normal');
    await runCatalogProbe('TC-HMS-COV-003');
  });

  test('TC-HMS-EP-006: HMS Create/Update/Delete Schedule, Rule & Override Lifecycle', async () => {
    allure.story('Availability & Scheduling CRUD');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-EP-006');
    const doctorId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDoctorId(hmsClient), 'doctorId', 'hms');

    const schedRes = await apiClient.post(HMS.AVAILABILITY_SCHEDULES, {
      data: { doctorId, name: `${row.parsedPayload.name} ${Date.now()}`, isActive: true },
      headers: AuthHelper.getAuthHeaders(),
      failOnStatusCode: false,
    });
    validateStatusOrAuthBlocked(schedRes, row.ExpectedStatusList);
    const schedId = extractFirstId(await ApiClient.safeJson<any>(schedRes, {}), ['id', 'scheduleId', '_id']);
    try {
      if (schedId) {
        const patchSched = await apiClient.patch(HMS.AVAILABILITY_SCHEDULE_BY_ID(schedId), {
          data: row.parsedPayload.patchPayload,
          headers: AuthHelper.getAuthHeaders(),
          failOnStatusCode: false,
        });
        validateStatusOrAuthBlocked(patchSched, [200, 204]);
        const ruleRes = await apiClient.post(HMS.AVAILABILITY_RULES(schedId), {
          data: row.parsedPayload.rulePayload,
          headers: AuthHelper.getAuthHeaders(),
          failOnStatusCode: false,
        });
        if (ruleRes.status() < 400) {
          const ruleId = extractFirstId(await ApiClient.safeJson<any>(ruleRes, {}), ['id', 'ruleId', '_id']);
          if (ruleId) {
            await apiClient.delete(HMS.AVAILABILITY_RULE(schedId, ruleId), {
              headers: AuthHelper.getAuthHeaders(),
              failOnStatusCode: false,
            });
          }
        }
      }
      const ovCfg = row.parsedPayload.overridePayload;
      const ovRes = await apiClient.post(HMS.AVAILABILITY_OVERRIDES, {
        data: {
          doctorId,
          date: buildFutureIsoDate(Number(ovCfg.daysAhead)),
          isAvailable: Boolean(ovCfg.isAvailable),
          reason: String(ovCfg.reason),
        },
        headers: AuthHelper.getAuthHeaders(),
        failOnStatusCode: false,
      });
      if (ovRes.status() < 400) {
        const ovId = extractFirstId(await ApiClient.safeJson<any>(ovRes, {}), ['id', 'overrideId', '_id']);
        if (ovId) {
          await apiClient.delete(HMS.AVAILABILITY_OVERRIDE_BY_ID(ovId), {
            headers: AuthHelper.getAuthHeaders(),
            failOnStatusCode: false,
          });
        }
      }
    } finally {
      if (schedId) {
        try {
          await apiClient.delete(HMS.AVAILABILITY_SCHEDULE_BY_ID(schedId), {
            headers: AuthHelper.getAuthHeaders(),
            failOnStatusCode: false,
          });
        } catch {}
      }
    }
  });

  test('TC-HMS-036: HMS Get Doctor Leave Schedule', async () => {
    allure.story('Doctor Management');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-036');
    const doctorId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDoctorId(hmsClient), 'doctorId', 'hms');
    const res = await hmsClient.getDoctorLeave(doctorId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-DOC-002: HMS Get Doctor Leave Record by ID', async () => {
    allure.story('Doctor Management');
    allure.severity('normal');
    const doctorId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDoctorId(hmsClient), 'doctorId', 'hms');
    const leaveListRes = await hmsClient.getDoctorLeave(doctorId);
    const leaveId = leaveListRes.status() < 400
      ? extractFirstId(await ApiClient.safeJson<any>(leaveListRes, []), ['id', 'leaveId', '_id'])
      : '';
    await runCatalogProbe('TC-HMS-DOC-002', {
      doctorId,
      leaveIdOrProbe: leaveId ? leaveId : NON_EXISTENT_UUID,
    });
  });

  test('TC-HMS-EP-007: HMS Create/Patch/Delete Doctor Leave Entry', async () => {
    allure.story('Doctor Management CRUD');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-EP-007');
    const doctorId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDoctorId(hmsClient), 'doctorId', 'hms');
    const createRes = await apiClient.post(HMS.DOCTOR_LEAVE(doctorId), {
      data: row.parsedPayload,
      headers: AuthHelper.getAuthHeaders(),
      failOnStatusCode: false,
    });
    validateStatusOrAuthBlocked(createRes, row.ExpectedStatusList);
    const leaveId = extractFirstId(await ApiClient.safeJson<any>(createRes, {}), ['id', 'leaveId', '_id']);
    try {
      if (leaveId) {
        const patchRes = await apiClient.patch(HMS.DOCTOR_LEAVE_BY_ID(doctorId, leaveId), {
          data: row.parsedPayload.patchPayload,
          headers: AuthHelper.getAuthHeaders(),
          failOnStatusCode: false,
        });
        validateStatusOrAuthBlocked(patchRes, [200, 204]);
      }
    } finally {
      if (leaveId) {
        try {
          await apiClient.delete(HMS.DOCTOR_LEAVE_BY_ID(doctorId, leaveId), {
            headers: AuthHelper.getAuthHeaders(),
            failOnStatusCode: false,
          });
        } catch {}
      }
    }
  });

  test('TC-HMS-037: HMS Doctor Self Schedule RBAC', async () => {
    allure.story('Doctor Management');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-037');
    const today = buildTodayIso();
    const res = await apiClient.get(`${HMS.DOCTOR_MY_SCHEDULE}?date=${today}`, {
      headers: AuthHelper.getAuthHeaders(),
      failOnStatusCode: false,
    });
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-OP-001: HMS Get Location Operating Hours', async () => {
    allure.story('Locations & Operating Hours');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-OP-001');
    const locationId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsLocationId(apiClient), 'locationId', 'hms');
    await executeAndVerifyExcelRow({
      apiClient,
      row,
      resolvedPath: resolvePathParams(row.RoutePath, { locationId }),
    });
  });

  test('TC-HMS-OP-002: HMS List Hospital Scheduled Closures', async () => {
    allure.story('Locations & Operating Hours');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-OP-002');
    const locationId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsLocationId(apiClient), 'locationId', 'hms');
    await executeAndVerifyExcelRow({
      apiClient,
      row,
      resolvedPath: resolvePathParams(row.RoutePath, { locationId }),
    });
  });

  test('TC-HMS-OP-003: HMS Create/Verify/Delete Temporary Location Closure', async () => {
    allure.story('Locations & Operating Hours CRUD');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-OP-003');
    const locationId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsLocationId(apiClient), 'locationId', 'hms');
    const createRes = await apiClient.post(HMS.CLOSURES(locationId), {
      data: row.parsedPayload,
      headers: AuthHelper.getAuthHeaders(),
      failOnStatusCode: false,
    });
    validateStatusOrAuthBlocked(createRes, row.ExpectedStatusList);
    const closureId = extractFirstId(await ApiClient.safeJson<any>(createRes, {}), ['id', 'closureId', '_id']);
    if (closureId) {
      try {
        await apiClient.delete(HMS.CLOSURE_BY_ID(locationId, closureId), {
          headers: AuthHelper.getAuthHeaders(),
          failOnStatusCode: false,
        });
      } catch {}
    }
  });
});
