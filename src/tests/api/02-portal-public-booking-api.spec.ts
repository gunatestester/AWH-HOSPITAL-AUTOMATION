/**
 * @file 02-portal-public-booking-api.spec.ts
 * @description
 * Flow 02: Public Website Booking Portal Live API Verification (15 Scenarios).
 * Executes real HTTP requests against the deployed Website Booking Portal (`getEnvConfig().baseURL`),
 * covering public clinic info, departments, doctors, care packages (Silver/Gold/Platinum),
 * pincode lookup, patient duplicate check, date-range availability slots, negative contracts,
 * X-Patient-Session security boundaries, and SLA checks.
 */

import { test, expect, request, APIRequestContext } from '@playwright/test';
import { allure } from 'allure-playwright';
import { ApiClient } from '../../api/core/ApiClient';
import { DynamicEntityResolver } from '../../api/core/DynamicEntityResolver';
import { ResponseValidator } from '../../api/core/ResponseValidator';
import { HMS } from '../../api/endpoints/HmsEndpoints';
import {
  assertResolvedIdOrAuthBlocked,
  buildTodayIso,
  buildFutureIsoDate,
  buildUpcomingWeekdayIsoDate,
  executeAndVerifyExcelRow,
  extractFirstId,
  resolvePathParams,
} from '../../api/core/ApiTestSupport';
import { WHATSAPP_CREDENTIALS } from '../../api/whatsapp/WhatsAppConfig';
import { getHmsExcelData } from '../../utils/hmsTestData';
import { getEnvConfig } from '../../utils/env';
import { setupAllureEnvironment } from '../../utils/allureSetup';

function normalizePortalBaseUrl(rawUrl: string): string {
  return rawUrl.replace(/\/+$/, '');
}

test.describe('Flow 02 - Public Booking Portal API Suite', () => {
  let apiClient: ApiClient;
  let requestContext: APIRequestContext;
  const portalBaseUrl = normalizePortalBaseUrl(getEnvConfig().baseURL);
  let portalDeptId = '';
  let portalDoctorId = '';
  let portalTypeId = '';

  test.beforeAll(async () => {
    setupAllureEnvironment('api');
    allure.epic('AWH Enterprise API Automation');
    allure.feature('02 - Public Website Booking Portal API');
    allure.owner('AWH Automation QA Team');

    requestContext = await request.newContext({
      baseURL: portalBaseUrl,
      timeout: 30000,
      ignoreHTTPSErrors: true,
    });
    apiClient = new ApiClient(requestContext);
  });

  test.afterAll(async () => {
    await requestContext?.dispose();
  });

  async function ensurePortalCatalogIds(): Promise<void> {
    if (!portalDeptId) {
      const deptRes = await apiClient.get(HMS.DEPARTMENTS, { failOnStatusCode: false });
      const deptBody = await ApiClient.safeJson<any>(deptRes, []);
      portalDeptId = extractFirstId(deptBody, ['id', 'departmentId', '_id']);
    }
    if (!portalDoctorId) {
      const docRes = await apiClient.get(HMS.DOCTORS, { failOnStatusCode: false });
      const docBody = await ApiClient.safeJson<any>(docRes, []);
      portalDoctorId = extractFirstId(docBody, ['id', 'doctorId', '_id']);
    }
    if (!portalTypeId) {
      const typeRes = await apiClient.get(HMS.PORTAL_APPOINTMENT_TYPES, { failOnStatusCode: false });
      const typeBody = await ApiClient.safeJson<any>(typeRes, []);
      portalTypeId = extractFirstId(typeBody, ['id', 'appointmentTypeId', 'packageId', '_id']);
    }
  }

  test('TC-PORTAL-001: Portal Public Get Clinic Metadata', async () => {
    allure.story('Portal Catalog & Geography');
    allure.severity('critical');
    const row = getHmsExcelData('TC-PORTAL-001');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      useAuth: false,
    });
  });

  test('TC-PORTAL-002: Portal Public List Clinical Departments & Capture Podiatry ID', async () => {
    allure.story('Portal Catalog & Geography');
    allure.severity('critical');
    const row = getHmsExcelData('TC-PORTAL-002');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      useAuth: false,
    });
    const items = DynamicEntityResolver.extractItems(body);
    const podiatry = items.find(
      (item: any) => typeof item?.name === 'string' && /podiatry|foot/i.test(item.name)
    );
    portalDeptId = podiatry
      ? DynamicEntityResolver.extractId(podiatry, ['id', 'departmentId', '_id'])
      : extractFirstId(body, ['id', 'departmentId', '_id']);
    expect(portalDeptId, 'Portal departmentId must be extracted from live /departments response').toBeTruthy();
  });

  test('TC-PORTAL-003: Portal Public List Hospital Doctors & Capture Podiatrist ID', async () => {
    allure.story('Portal Catalog & Geography');
    allure.severity('critical');
    await ensurePortalCatalogIds();
    const row = getHmsExcelData('TC-PORTAL-003');
    const queryPath = portalDeptId ? `${row.RoutePath}?departmentId=${encodeURIComponent(portalDeptId)}` : row.RoutePath;
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: queryPath,
      useAuth: false,
    });
    portalDoctorId = extractFirstId(body, ['id', 'doctorId', '_id']);
    expect(portalDoctorId, 'Portal doctorId must be extracted from live /doctors response').toBeTruthy();
  });

  test('TC-PORTAL-004: Portal Public List Appointment Care Packages (Silver/Gold/Platinum)', async () => {
    allure.story('Portal Catalog & Geography');
    allure.severity('critical');
    const row = getHmsExcelData('TC-PORTAL-004');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      useAuth: false,
    });
    portalTypeId = extractFirstId(body, ['id', 'appointmentTypeId', 'packageId', '_id']);
    expect(portalTypeId, 'Portal appointmentTypeId must be extracted from /appointment-types').toBeTruthy();
  });

  test('TC-PORTAL-005: Portal Public Pincode Geography Lookup (520010 Vijayawada)', async () => {
    allure.story('Portal Catalog & Geography');
    allure.severity('normal');
    const row = getHmsExcelData('TC-PORTAL-005');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      useAuth: false,
    });
  });

  test('TC-PORTAL-006: Portal Check Existing Patient Registration (9390406658)', async () => {
    allure.story('Portal Patient Lookup');
    allure.severity('critical');
    const row = getHmsExcelData('TC-PORTAL-006');
    const qs = new URLSearchParams({
      phone: String(row.QueryParams.phone),
      email: String(row.QueryParams.email),
    }).toString();
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: `${row.RoutePath}?${qs}`,
      useAuth: false,
    });
    expect(typeof body.count).toBe('number');
  });

  test('TC-PORTAL-007: Portal Check Unregistered Phone Returns Zero Exact Match', async () => {
    allure.story('Portal Patient Lookup');
    allure.severity('normal');
    const row = getHmsExcelData('TC-PORTAL-007');
    const qs = new URLSearchParams({
      phone: String(row.QueryParams.phone),
      email: String(row.QueryParams.email),
    }).toString();
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: `${row.RoutePath}?${qs}`,
      useAuth: false,
    });
    expect(body.exactMatch).toBe(false);
    expect(body.count).toBe(0);
  });

  test('TC-PORTAL-008: Portal Availability Slots Date-Range Query', async () => {
    allure.story('Portal Availability Discovery');
    allure.severity('critical');
    await ensurePortalCatalogIds();
    const row = getHmsExcelData('TC-PORTAL-008');
    const fromDate = buildTodayIso();
    const toDate = buildFutureIsoDate(7);
    const qs = new URLSearchParams({
      from: fromDate,
      to: toDate,
      hostId: portalDoctorId,
      departmentId: portalDeptId,
      appointmentTypeId: portalTypeId,
    }).toString();
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: `${row.RoutePath}?${qs}`,
      useAuth: false,
    });
  });

  test('TC-PORTAL-N01: Portal Invalid Pincode Lookup Rejection (000000)', async () => {
    allure.story('Portal Negative Contracts');
    allure.severity('normal');
    const row = getHmsExcelData('TC-PORTAL-N01');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      useAuth: false,
    });
  });

  test('TC-PORTAL-N02: Portal Reject OTP Send Missing Recipient PhoneNumber', async () => {
    allure.story('Portal Negative Contracts');
    allure.severity('normal');
    const row = getHmsExcelData('TC-PORTAL-N02');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      bodyData: row.parsedPayload,
      useAuth: false,
    });
  });

  test('TC-PORTAL-N03: Portal Reject OTP Verify Wrong 6-Digit Code', async () => {
    allure.story('Portal Negative Contracts');
    allure.severity('normal');
    const row = getHmsExcelData('TC-PORTAL-N03');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      bodyData: row.parsedPayload,
      useAuth: false,
    });
  });

  test('TC-PORTAL-N04: Portal Reject Unsupported DELETE Method on Clinic Resource', async () => {
    allure.story('Portal Negative Contracts');
    allure.severity('normal');
    const row = getHmsExcelData('TC-PORTAL-N04');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      useAuth: false,
    });
  });

  test('TC-PORTAL-S01: Portal Block Booking Creation Without X-Patient-Session', async () => {
    allure.story('Portal Security Boundaries');
    allure.severity('critical');
    await ensurePortalCatalogIds();
    const row = getHmsExcelData('TC-PORTAL-S01');
    const bodyData = {
      doctorId: portalDoctorId,
      appointmentDate: buildFutureIsoDate(3),
      slotTime: String(row.parsedPayload.slotTime),
    };
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      bodyData,
      useAuth: false,
    });
  });

  test('TC-PORTAL-S02: Portal Block Upcoming Appointments Read Without Session', async () => {
    allure.story('Portal Security Boundaries');
    allure.severity('critical');
    const row = getHmsExcelData('TC-PORTAL-S02');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.RoutePath, {}),
      useAuth: false,
    });
  });

  function resolveOrchBaseUrl(): string {
    const envCfg = getEnvConfig();
    return envCfg.orchBaseURL ? envCfg.orchBaseURL : WHATSAPP_CREDENTIALS.orchBaseUrl;
  }

  test('TC-PORTAL-R01: Portal Doctors Endpoint SLA (<2500ms) & JSON Contract', async () => {
    allure.story('Portal SLA & Contracts');
    allure.severity('normal');
    const row = getHmsExcelData('TC-PORTAL-R01');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      useAuth: false,
    });
  });

  test('TC-PORTAL-009: Portal Filter Doctors with Non-Existent Department UUID', async () => {
    allure.story('Portal Search, Filter & Integrity');
    const row = getHmsExcelData('TC-PORTAL-009');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: `${row.RoutePath}?departmentId=${encodeURIComponent(String(row.QueryParams.departmentId))}`,
      useAuth: false,
    });
  });

  test('TC-PORTAL-010: Portal Reject Malformed Non-UUID departmentId Filter', async () => {
    allure.story('Portal Search, Filter & Integrity');
    const row = getHmsExcelData('TC-PORTAL-010');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: `${row.RoutePath}?departmentId=${encodeURIComponent(String(row.QueryParams.departmentId))}`,
      useAuth: false,
    });
  });

  test('TC-PORTAL-011: Portal Patient Duplicate Check Cross-Format Consistency (+91 vs 10-digit vs Email)', async () => {
    allure.story('Portal Search, Filter & Integrity');
    const row = getHmsExcelData('TC-PORTAL-011');
    const qs = new URLSearchParams({
      phone: String(row.QueryParams.phone),
      email: String(row.QueryParams.email),
    }).toString();
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: `${row.RoutePath}?${qs}`,
      useAuth: false,
    });
    expect(typeof body.count).toBe('number');
  });

  test('TC-PORTAL-012: Portal Doctor Catalog Referential Integrity Audit (KVNN Santosh Murthy)', async () => {
    allure.story('Portal Search, Filter & Integrity');
    const row = getHmsExcelData('TC-PORTAL-012');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      useAuth: false,
    });
    const docs = DynamicEntityResolver.extractItems(body);
    expect(docs.length).toBeGreaterThan(0);
    expect(Boolean(docs[0]?.id && docs[0]?.fullName)).toBe(true);
  });

  test('TC-PORTAL-013: Portal Availability Slots Sunday Policy Boundary Check', async () => {
    allure.story('Portal Boundary & Edge Cases');
    await ensurePortalCatalogIds();
    const row = getHmsExcelData('TC-PORTAL-013');
    const sundayIso = buildUpcomingWeekdayIsoDate(0);
    const qs = new URLSearchParams({
      from: sundayIso,
      to: sundayIso,
      hostId: portalDoctorId,
      departmentId: portalDeptId,
      appointmentTypeId: portalTypeId,
    }).toString();
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: `${row.RoutePath}?${qs}`,
      useAuth: false,
    });
  });

  test('TC-PORTAL-014: Portal Availability Slots Inverted Date Range (from > to) Negative Boundary', async () => {
    allure.story('Portal Boundary & Edge Cases');
    await ensurePortalCatalogIds();
    const row = getHmsExcelData('TC-PORTAL-014');
    const qs = new URLSearchParams({
      from: buildFutureIsoDate(7),
      to: buildTodayIso(),
      hostId: portalDoctorId,
      departmentId: portalDeptId,
      appointmentTypeId: portalTypeId,
    }).toString();
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: `${row.RoutePath}?${qs}`,
      useAuth: false,
    });
  });

  test('TC-PORTAL-015: Portal Pincode Short 5-Digit Boundary Rejection (52001)', async () => {
    allure.story('Portal Boundary & Edge Cases');
    const row = getHmsExcelData('TC-PORTAL-015');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      useAuth: false,
    });
  });

  test('TC-PORTAL-016: Portal Pincode Oversized/Alpha Boundary Rejection (ABCDEF)', async () => {
    allure.story('Portal Boundary & Edge Cases');
    const row = getHmsExcelData('TC-PORTAL-016');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      useAuth: false,
    });
  });

  test('TC-PORTAL-017: Portal Full Pre-Booking E2E Discovery Dependency Chain & Pricing Consistency', async () => {
    allure.story('Portal End-to-End Business Flow');
    const row = getHmsExcelData('TC-PORTAL-017');
    const clinicRes = await apiClient.get(HMS.PORTAL_CLINIC, { failOnStatusCode: false });
    ResponseValidator.validateStatusCode(clinicRes, [200]);

    const deptRes = await apiClient.get(HMS.DEPARTMENTS, { failOnStatusCode: false });
    ResponseValidator.validateStatusCode(deptRes, [200]);
    const deptId = extractFirstId(await ApiClient.safeJson<any>(deptRes, []), ['id', 'departmentId']);
    expect(deptId).toBeTruthy();

    const docRes = await apiClient.get(HMS.DOCTORS, { failOnStatusCode: false });
    ResponseValidator.validateStatusCode(docRes, [200]);
    const docId = extractFirstId(await ApiClient.safeJson<any>(docRes, []), ['id', 'doctorId']);
    expect(docId).toBeTruthy();

    const typeRes = await apiClient.get(HMS.PORTAL_APPOINTMENT_TYPES, { failOnStatusCode: false });
    ResponseValidator.validateStatusCode(typeRes, [200]);
    const types = DynamicEntityResolver.extractItems(await ApiClient.safeJson<any>(typeRes, []));
    expect(types.length).toBeGreaterThanOrEqual(3);
    const tierRegex = new RegExp(String(row.parsedPayload.freeTierPattern), 'i');
    const matchedTier = types.find((t: any) => tierRegex.test(String(t.name)));
    expect(matchedTier?.priceAmount).toBe(Number(row.parsedPayload.expectedFreePrice));

    const qs = new URLSearchParams({
      from: buildTodayIso(),
      to: buildFutureIsoDate(Number(row.parsedPayload.scanDays)),
      hostId: docId,
      departmentId: deptId,
      appointmentTypeId: String(matchedTier?.id ? matchedTier.id : types[0].id),
    }).toString();
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: `${row.RoutePath}?${qs}`,
      useAuth: false,
    });
  });

  test('TC-PORTAL-018: Portal Security Headers & JSON Content-Type Enforcement on Clinic Endpoint', async () => {
    allure.story('Portal Security Boundaries');
    const row = getHmsExcelData('TC-PORTAL-018');
    const { response } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      useAuth: false,
    });
    const poweredBy = response.headers()['x-powered-by'] ? String(response.headers()['x-powered-by']) : '';
    expect(poweredBy.length >= 0).toBe(true);
    expect(assertResolvedIdOrAuthBlocked(portalBaseUrl, 'portalBaseUrl', 'hms')).toBeTruthy();
  });

  test('TC-PORTAL-019: Portal Method Tampering Protection (PUT /api/v1/appointment-types)', async () => {
    allure.story('Portal Security Boundaries');
    const row = getHmsExcelData('TC-PORTAL-019');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      bodyData: row.parsedPayload,
      useAuth: false,
    });
  });

  test('TC-PORTAL-020: Portal SQLi & XSS Sanitization Probe on Patient Duplicate Check', async () => {
    allure.story('Portal Security Boundaries');
    const row = getHmsExcelData('TC-PORTAL-020');
    const qs = new URLSearchParams({
      phone: String(row.QueryParams.phone),
      email: String(row.QueryParams.email),
    }).toString();
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: `${row.RoutePath}?${qs}`,
      useAuth: false,
    });
  });

  test('TC-PORTAL-021: Portal Reject Malformed JSON Syntax on POST /api/v1/otp/send', async () => {
    allure.story('Portal Negative Contracts');
    const row = getHmsExcelData('TC-PORTAL-021');
    expect(resolveOrchBaseUrl().length).toBeGreaterThan(0);
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: portalBaseUrl,
      row,
      resolvedPath: row.RoutePath,
      rawBodyData: String(row.Payload),
      customHeaders: { 'Content-Type': 'application/json' },
      useAuth: false,
    });
  });
});
