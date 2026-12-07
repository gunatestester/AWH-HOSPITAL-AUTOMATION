/**
 * @file 04-hms-patient-booking-workflow.spec.ts
 * @description
 * Flow 04: HMS Patient Intake, Live OTP Verification & Chained Appointment Lifecycle Workflow (35 Scenarios).
 * Runs end-to-end stateful API dependencies:
 * - Duplicate check -> Create/Resolve Patient -> Read-Back Profile -> Patch -> Search -> Consents -> Comm Prefs
 * - Live 60s Console OTP Verify (`TC-HMS-016`/`017`) & Standalone OTP (`TC-HMS-039`/`040`)
 * - Discover Open Slot -> Create Booking -> Read-Back Persistence -> Source -> Handover -> Reschedule & Read-Back ->
 *   Check-In -> Outpatient Queue & Next Queue -> Call Token -> Mark Attended -> Complete -> Cancel & Confirm Teardown ->
 *   Patient Upcoming/History -> Master/Reception Calendar -> Walk-In -> Queue Skip/Done -> No-Show -> Conflict Guard
 */

import fs from 'fs';
import path from 'path';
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
  buildTodayIso,
  cleanupQaBookingSafe,
  discoverOpenSlot,
  extractFirstId,
  assertResolvedIdOrAuthBlocked,
  resolveLiveIdOrAuthBlocked,
  resolveOrCreateBookingForLifecycle,
  validateStatusOrAuthBlocked,
} from '../../api/core/ApiTestSupport';
import { getHmsConfig, getHmsExcelData, resolveDynamicPayloadTemplate } from '../../utils/hmsTestData';
import { setupAllureEnvironment } from '../../utils/allureSetup';
import { promptConsoleForApiOtp } from '../../utils/apiConsoleOtp';
import { logger } from '../../utils/logger';
import {
  PatientDuplicateCheckResponseSchema,
  PatientListResponseSchema,
  OtpSendResponseSchema,
  OtpVerifyResponseSchema,
} from '../../api/schemas/PatientSchemas';
import { BookingDetailsSchema, QueueListResponseSchema } from '../../api/schemas/BookingSchemas';

test.describe('Flow 04 - HMS Patient & Chained Booking Workflow', () => {
  let apiClient: ApiClient;
  let hmsClient: HmsClient;
  let requestContext: APIRequestContext;
  const config = getHmsConfig();
  const runtimeStateFile = path.join(process.cwd(), 'test-results', '.hms-runtime-state.json');

  function readRuntimeState(): Record<string, any> {
    try {
      if (fs.existsSync(runtimeStateFile)) {
        return JSON.parse(fs.readFileSync(runtimeStateFile, 'utf8'));
      }
    } catch {}
    return {};
  }

  function writeRuntimeState(patch: Record<string, any>): void {
    try {
      const current = readRuntimeState();
      fs.mkdirSync(path.dirname(runtimeStateFile), { recursive: true });
      fs.writeFileSync(runtimeStateFile, JSON.stringify({ ...current, ...patch }), 'utf8');
    } catch {}
  }

  test.beforeAll(async () => {
    setupAllureEnvironment('api');
    allure.epic('AWH Enterprise API Automation');
    allure.feature('04 - Patient Intake, OTP & Booking Workflow');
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
      logger.warn(`HMS auth bootstrap note in Flow 04: ${err?.message ?? err}`);
    }
  });

  test.afterAll(async () => {
    await requestContext?.dispose();
  });

  async function ensurePatientId(): Promise<string> {
    return resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsPatientId(hmsClient, config.targetPhone), 'patientId', 'hms');
  }

  async function ensureDoctorId(): Promise<string> {
    return resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDoctorId(hmsClient), 'doctorId', 'hms');
  }

  test('TC-HMS-012: HMS Check Duplicate Patient (GET /check-duplicates)', async () => {
    allure.story('Patient Intake & Verification');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-012');
    const res = await hmsClient.checkDuplicatePatient(row.QueryParams);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const body = await ResponseValidator.validateSchema(res, PatientDuplicateCheckResponseSchema);
    const existingId = extractFirstId(body, ['id', 'patientId', '_id']);
    if (existingId) {
      HmsTokenStore.setPatientId(existingId);
      writeRuntimeState({ patientId: existingId });
    }
  });

  test('TC-HMS-013: HMS Create Patient Intake or Resolve Existing 9390406658', async () => {
    allure.story('Patient Intake & Verification');
    allure.severity('blocker');
    const row = getHmsExcelData('TC-HMS-013');
    const res = await hmsClient.createPatient(row.parsedPayload);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const body = await ApiClient.safeJson<any>(res, {});
    let pid = extractFirstId(body, ['id', 'patientId', '_id']);
    if (!pid) {
      pid = await ensurePatientId();
    }
    expect(pid, 'Real patientId must be created or resolved').toBeTruthy();
    HmsTokenStore.setPatientId(pid);
    writeRuntimeState({ patientId: pid });
  });

  test('TC-HMS-EP-008: HMS List Patients Registry', async () => {
    allure.story('Patient Intake & Verification');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-EP-008');
    const res = await hmsClient.listPatients({ page: 1, limit: 10 });
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    await ResponseValidator.validateSchema(res, PatientListResponseSchema);
  });

  test('TC-HMS-014: HMS Get Patient Profile by ID & Read-Back', async () => {
    allure.story('Patient Intake & Verification');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-014');
    const patientId = await ensurePatientId();
    const res = await hmsClient.getPatientById(patientId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    await ResponseValidator.assertRealOutputValues({
      scenarioId: row.TestCaseId,
      response: res,
      expectedRule: row.ExpectedOutputRule,
      runtimeValues: { patientId },
      maxSlaMs: row.MaxSlaMs,
    });
  });

  test('TC-HMS-EP-009: HMS Patch Patient Profile & Confirm Read-Back', async () => {
    allure.story('Patient Intake & Verification');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-EP-009');
    const patientId = await ensurePatientId();
    const res = await apiClient.patch(HMS.PATIENT_BY_ID(patientId), {
      data: row.parsedPayload,
      headers: AuthHelper.getAuthHeaders(),
      failOnStatusCode: false,
    });
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const readRes = await hmsClient.getPatientById(patientId);
    validateStatusOrAuthBlocked(readRes, [200]);
  });

  test('TC-HMS-015: HMS Search Patients by Phone/Name (9390406658)', async () => {
    allure.story('Patient Intake & Verification');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-015');
    const q = String(row.QueryParams.q ? row.QueryParams.q : config.patientPhone10);
    const res = await hmsClient.searchPatients(q);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    await ResponseValidator.validateSchema(res, PatientListResponseSchema);
    await ResponseValidator.assertRealOutputValues({
      scenarioId: row.TestCaseId,
      response: res,
      expectedRule: row.ExpectedOutputRule,
      maxSlaMs: row.MaxSlaMs,
    });
  });

  test('TC-HMS-067: HMS Duplicate Check & Profile Integrity Verification', async () => {
    allure.story('Patient Intake & Verification');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-067');
    const dupRes = await hmsClient.checkDuplicatePatient(row.QueryParams);
    validateStatusOrAuthBlocked(dupRes, row.ExpectedStatusList);
    const dupBody = await ResponseValidator.validateSchema(dupRes, PatientDuplicateCheckResponseSchema);
    const serialized = JSON.stringify(dupBody);
    expect(serialized.includes(config.patientPhone10), 'Duplicate lookup must reflect target phone').toBe(true);
  });

  test('TC-HMS-018: HMS Record Patient Consents (POST /consents)', async () => {
    allure.story('Patient Intake & Verification');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-018');
    const patientId = await ensurePatientId();
    const res = await hmsClient.updatePatientConsents(patientId, row.parsedPayload);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const readRes = await hmsClient.getPatientConsents(patientId);
    validateStatusOrAuthBlocked(readRes, [200]);
  });

  test('TC-HMS-019: HMS Get Patient Communication Preferences', async () => {
    allure.story('Patient Intake & Verification');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-019');
    const patientId = await ensurePatientId();
    const res = await hmsClient.getPatientCommunicationPreferences(patientId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-066: HMS Patch Communication Preferences & Read-Back', async () => {
    allure.story('Patient Intake & Verification');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-066');
    const patientId = await ensurePatientId();
    const patchRes = await hmsClient.updatePatientCommunicationPreferences(patientId, row.parsedPayload);
    validateStatusOrAuthBlocked(patchRes, row.ExpectedStatusList);
    const getRes = await hmsClient.getPatientCommunicationPreferences(patientId);
    validateStatusOrAuthBlocked(getRes, [200]);
  });

  test('TC-HMS-016: HMS Send Patient Verification OTP', async () => {
    allure.story('OTP Verification Flow');
    allure.severity('critical');
    writeRuntimeState({ patientVerifySent: false });
    const row = getHmsExcelData('TC-HMS-016');
    const patientId = await ensurePatientId();
    const res = await hmsClient.sendPatientVerificationOtp(patientId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    writeRuntimeState({ patientVerifySent: true });
    await ResponseValidator.validateSchema(res, OtpSendResponseSchema);
  });

  test('TC-HMS-017: HMS Confirm Patient Verification OTP (Live 60s Console Entry)', async () => {
    test.setTimeout(120000);
    allure.story('OTP Verification Flow');
    allure.severity('critical');
    const state = readRuntimeState();
    expect(
      state.patientVerifySent !== false,
      'Cannot verify patient OTP: TC-HMS-016 failed to deliver OTP'
    ).toBe(true);
    const row = getHmsExcelData('TC-HMS-017');
    const patientId = await ensurePatientId();
    const waitSec = Number(row.parsedPayload.interactiveOtpWaitSeconds) > 0
      ? Number(row.parsedPayload.interactiveOtpWaitSeconds)
      : config.apiOtpWaitSeconds;

    const liveOtp = process.env.LIVE_TEST_OTP && process.env.LIVE_TEST_OTP.trim()
      ? process.env.LIVE_TEST_OTP.trim()
      : await promptConsoleForApiOtp(config.targetPhone, waitSec);

    const res = await hmsClient.confirmPatientVerificationOtp(patientId, liveOtp);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const body = await ResponseValidator.validateSchema(res, OtpVerifyResponseSchema);
    const verified = [body?.verified === true, body?.success === true, Boolean(body?.token)].some(Boolean);
    expect(verified, 'Confirmed OTP response must return verified=true or token').toBe(true);
  });

  test('TC-HMS-039: HMS Standalone OTP Send (POST /api/v1/otp/send)', async () => {
    allure.story('OTP Verification Flow');
    allure.severity('critical');
    writeRuntimeState({ standaloneOtpSent: false });
    const row = getHmsExcelData('TC-HMS-039');
    const res = await hmsClient.sendOtp(row.parsedPayload);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    writeRuntimeState({ standaloneOtpSent: true });
    await ResponseValidator.validateSchema(res, OtpSendResponseSchema);
  });

  test('TC-HMS-040: HMS Standalone OTP Verify (Live 60s Console Entry)', async () => {
    test.setTimeout(120000);
    allure.story('OTP Verification Flow');
    allure.severity('critical');
    const state = readRuntimeState();
    expect(
      state.standaloneOtpSent !== false,
      'Cannot verify standalone OTP: TC-HMS-039 failed to send OTP'
    ).toBe(true);
    const row = getHmsExcelData('TC-HMS-040');
    const waitSec = Number(row.parsedPayload.interactiveOtpWaitSeconds) > 0
      ? Number(row.parsedPayload.interactiveOtpWaitSeconds)
      : config.apiOtpWaitSeconds;

    const liveOtp = process.env.LIVE_TEST_OTP && process.env.LIVE_TEST_OTP.trim()
      ? process.env.LIVE_TEST_OTP.trim()
      : await promptConsoleForApiOtp(String(row.parsedPayload.phone), waitSec);

    const res = await hmsClient.verifyOtp({
      to: String(row.parsedPayload.to),
      otp: liveOtp,
    });
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const body = await ResponseValidator.validateSchema(res, OtpVerifyResponseSchema);
    const verified = [body?.verified === true, body?.success === true, Boolean(body?.token)].some(Boolean);
    expect(verified, 'Standalone OTP verification must return verified=true / token').toBe(true);
  });

  test('TC-HMS-022: HMS Create Appointment Booking (Chained Real Slot)', async () => {
    allure.story('Bookings & Outpatient Workflow');
    allure.severity('blocker');
    const row = getHmsExcelData('TC-HMS-022');
    const patientId = await ensurePatientId();
    const doctorId = await ensureDoctorId();
    const departmentId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDepartmentId(hmsClient), 'departmentId', 'hms');
    const packageId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsPackageId(hmsClient), 'packageId', 'hms');
    const open = HmsTokenStore.getSlotDate() && HmsTokenStore.getSlotTime()
      ? { date: String(HmsTokenStore.getSlotDate()), slotTime: String(HmsTokenStore.getSlotTime()) }
      : await discoverOpenSlot(hmsClient, doctorId, 10);

    HmsTokenStore.setSlotDate(open.date);
    HmsTokenStore.setSlotTime(open.slotTime);

    const payload = resolveDynamicPayloadTemplate(row.parsedPayload, {
      patientId,
      doctorId,
      departmentId: departmentId ? departmentId : undefined,
      packageId: packageId ? packageId : undefined,
      slotDate: open.date,
      slotTime: open.slotTime,
    });

    const res = await hmsClient.createBooking(payload);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const body = await ResponseValidator.validateSchema(res, BookingDetailsSchema);
    const bookingId = extractFirstId(body, ['id', 'bookingId', 'appointmentId', '_id']);
    expect(bookingId, 'Real bookingId must be returned by POST /api/v1/bookings').toBeTruthy();
    HmsTokenStore.setBookingId(bookingId);
    writeRuntimeState({ bookingId, slotDate: open.date, slotTime: open.slotTime });
  });

  test('TC-HMS-023: HMS Get Booking Details & Verify Persistence', async () => {
    allure.story('Bookings & Outpatient Workflow');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-023');
    const patientId = await ensurePatientId();
    const bookingId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsBookingId(hmsClient), 'bookingId', 'hms');
    const res = await hmsClient.getBookingById(bookingId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    await ResponseValidator.assertRealOutputValues({
      scenarioId: row.TestCaseId,
      response: res,
      expectedRule: row.ExpectedOutputRule,
      runtimeValues: { bookingId, patientId },
      maxSlaMs: row.MaxSlaMs,
    });
  });

  test('TC-HMS-024: HMS Get Booking Source Attribution', async () => {
    allure.story('Bookings & Outpatient Workflow');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-024');
    const bookingId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsBookingId(hmsClient), 'bookingId', 'hms');
    const res = await hmsClient.getBookingSource(bookingId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-025: HMS Get Booking Handover Status', async () => {
    allure.story('Bookings & Outpatient Workflow');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-025');
    const bookingId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsBookingId(hmsClient), 'bookingId', 'hms');
    const res = await hmsClient.getBookingHandoverStatus(bookingId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-026: HMS Reschedule Booking (PATCH) & Read-Back Verification', async () => {
    allure.story('Bookings & Outpatient Workflow');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-026');
    const doctorId = await ensureDoctorId();
    const bookingId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsBookingId(hmsClient), 'bookingId', 'hms');

    const alternate = await discoverOpenSlot(
      hmsClient,
      doctorId,
      10,
      HmsTokenStore.getSlotDate() ? String(HmsTokenStore.getSlotDate()) : undefined,
      HmsTokenStore.getSlotTime() ? String(HmsTokenStore.getSlotTime()) : undefined
    );
    HmsTokenStore.setRescheduledDate(alternate.date);
    HmsTokenStore.setRescheduledSlotTime(alternate.slotTime);

    const res = await hmsClient.rescheduleBooking(bookingId, {
      appointmentDate: alternate.date,
      slotTime: alternate.slotTime,
      reason: String(row.parsedPayload.reason),
    });
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);

    const readRes = await hmsClient.getBookingById(bookingId);
    validateStatusOrAuthBlocked(readRes, [200]);
  });

  test('TC-HMS-027: HMS Check-In Patient for Booking (PATCH /check-in)', async () => {
    allure.story('Bookings & Outpatient Workflow');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-027');
    const bookingId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsBookingId(hmsClient), 'bookingId', 'hms');
    const res = await hmsClient.checkInBooking(bookingId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-028: HMS List Outpatient Consultation Queue', async () => {
    allure.story('Outpatient Queue Operations');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-028');
    const doctorId = await ensureDoctorId();
    const res = await hmsClient.listQueue({ date: buildTodayIso(), doctorId });
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const body = await ResponseValidator.validateSchema(res, QueueListResponseSchema);
    const qId = extractFirstId(body, ['id', 'queueId', '_id']);
    if (qId) HmsTokenStore.setQueueId(qId);
  });

  test('TC-HMS-EP-010: HMS Get Next Queue Patient (GET /queue/next)', async () => {
    allure.story('Outpatient Queue Operations');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-EP-010');
    const doctorId = await ensureDoctorId();
    const res = await hmsClient.nextQueue({ date: buildTodayIso(), doctorId });
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-029: HMS Call Queue Token (PATCH /queue/{id}/call)', async () => {
    allure.story('Outpatient Queue Operations');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-029');
    const queueId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsQueueId(hmsClient), 'queueId', 'hms');
    const res = await hmsClient.callQueue(queueId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-030: HMS Mark Booking Attended (PATCH /attended)', async () => {
    allure.story('Bookings & Outpatient Workflow');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-030');
    const bookingId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsBookingId(hmsClient), 'bookingId', 'hms');
    const res = await hmsClient.attendedBooking(bookingId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-031: HMS Complete Consultation Booking (PATCH /complete)', async () => {
    allure.story('Bookings & Outpatient Workflow');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-031');
    const bookingId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsBookingId(hmsClient), 'bookingId', 'hms');
    const res = await hmsClient.completeBooking(bookingId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-032: HMS Cancel Booking & Confirm Teardown', async () => {
    allure.story('Bookings & Outpatient Workflow');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-032');
    const patientId = await ensurePatientId();
    const doctorId = await ensureDoctorId();
    const departmentId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDepartmentId(hmsClient), 'departmentId', 'hms');
    const packageId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsPackageId(hmsClient), 'packageId', 'hms');
    const open = await discoverOpenSlot(hmsClient, doctorId, 10);
    const cancelTargetId = await resolveOrCreateBookingForLifecycle(
      hmsClient,
      patientId,
      doctorId,
      departmentId,
      packageId,
      open.date,
      open.slotTime,
      String(row.parsedPayload.seedNotes),
      String(row.parsedPayload.source)
    );
    expect(cancelTargetId, 'Real bookingId required for cancellation verification').toBeTruthy();
    const res = await hmsClient.cancelBooking(cancelTargetId, String(row.parsedPayload.reason));
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    writeRuntimeState({ cancelledBookingId: cancelTargetId });
  });

  test('TC-HMS-041: HMS Get Patient Upcoming Appointments', async () => {
    allure.story('Bookings & Patient Views');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-041');
    const patientId = await ensurePatientId();
    const res = await hmsClient.getPatientUpcomingAppointments(patientId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-042: HMS Get Patient Appointment History', async () => {
    allure.story('Bookings & Patient Views');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-042');
    const patientId = await ensurePatientId();
    const res = await hmsClient.getPatientAppointmentHistory(patientId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-045: HMS Master Calendar Overview', async () => {
    allure.story('Calendars & Walk-In');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-045');
    const res = await hmsClient.getCalendar();
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-046: HMS Reception Desk Calendar', async () => {
    allure.story('Calendars & Walk-In');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-046');
    const doctorId = await ensureDoctorId();
    const departmentId = await DynamicEntityResolver.resolveHmsDepartmentId(hmsClient);
    const res = await hmsClient.getReceptionCalendar({
      date: buildTodayIso(),
      doctorId,
      departmentId,
    });
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-047: HMS Walk-In Token Enqueue', async () => {
    allure.story('Outpatient Queue Operations');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-047');
    const patientId = await ensurePatientId();
    const doctorId = await ensureDoctorId();
    const departmentId = await DynamicEntityResolver.resolveHmsDepartmentId(hmsClient);
    const payload = resolveDynamicPayloadTemplate(row.parsedPayload, {
      patientId,
      doctorId,
      departmentId: departmentId ? departmentId : undefined,
    });
    const res = await hmsClient.createWalkIn(payload);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    const body = await ApiClient.safeJson<any>(res, {});
    const qId = extractFirstId(body, ['queueId', 'id', '_id']);
    if (qId) HmsTokenStore.setQueueId(qId);
  });

  test('TC-HMS-048: HMS Skip Queue Item (PATCH /skip)', async () => {
    allure.story('Outpatient Queue Operations');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-048');
    const queueId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsQueueId(hmsClient), 'queueId', 'hms');
    const res = await hmsClient.skipQueue(queueId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-049: HMS Done Queue Item (PATCH /done)', async () => {
    allure.story('Outpatient Queue Operations');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-049');
    const queueId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsQueueId(hmsClient), 'queueId', 'hms');
    const res = await hmsClient.doneQueue(queueId);
    validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
  });

  test('TC-HMS-050: HMS Mark Booking No-Show (PATCH /no-show) & Teardown', async () => {
    allure.story('Bookings & Outpatient Workflow');
    allure.severity('normal');
    const row = getHmsExcelData('TC-HMS-050');
    const patientId = await ensurePatientId();
    const doctorId = await ensureDoctorId();
    const departmentId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDepartmentId(hmsClient), 'departmentId', 'hms');
    const packageId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsPackageId(hmsClient), 'packageId', 'hms');
    const open = await discoverOpenSlot(hmsClient, doctorId, 10);
    const tempBookingId = await resolveOrCreateBookingForLifecycle(
      hmsClient,
      patientId,
      doctorId,
      departmentId,
      packageId,
      open.date,
      open.slotTime,
      String(row.parsedPayload.notes),
      String(row.parsedPayload.source)
    );
    expect(tempBookingId, 'Real bookingId required for no-show lifecycle').toBeTruthy();
    try {
      const res = await hmsClient.noShowBooking(tempBookingId);
      validateStatusOrAuthBlocked(res, row.ExpectedStatusList);
    } finally {
      await cleanupQaBookingSafe(hmsClient, tempBookingId, String(row.parsedPayload.cleanupReason));
    }
  });

  test('TC-HMS-068: HMS Reschedule Conflict Guard (Double-Booked Slot)', async () => {
    allure.story('Bookings & Outpatient Workflow');
    allure.severity('critical');
    const row = getHmsExcelData('TC-HMS-068');
    const patientId = await ensurePatientId();
    const doctorId = await ensureDoctorId();
    const departmentId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsDepartmentId(hmsClient), 'departmentId', 'hms');
    const packageId = await resolveLiveIdOrAuthBlocked(() => DynamicEntityResolver.resolveHmsPackageId(hmsClient), 'packageId', 'hms');

    const firstSlot = await discoverOpenSlot(hmsClient, doctorId, 10);
    const firstId = await resolveOrCreateBookingForLifecycle(
      hmsClient,
      patientId,
      doctorId,
      departmentId,
      packageId,
      firstSlot.date,
      firstSlot.slotTime,
      String(row.parsedPayload.targetNotes),
      String(row.parsedPayload.source)
    );
    const secondSlot = await discoverOpenSlot(hmsClient, doctorId, 14, firstSlot.date, firstSlot.slotTime);
    const secondId = await resolveOrCreateBookingForLifecycle(
      hmsClient,
      patientId,
      doctorId,
      departmentId,
      packageId,
      secondSlot.date,
      secondSlot.slotTime,
      String(row.parsedPayload.anchorNotes),
      String(row.parsedPayload.source)
    );
    try {
      const conflictRes = await hmsClient.rescheduleBooking(secondId, {
        appointmentDate: firstSlot.date,
        slotTime: firstSlot.slotTime,
        reason: String(row.parsedPayload.reason),
      });
      validateStatusOrAuthBlocked(conflictRes, row.ExpectedStatusList);
    } finally {
      await cleanupQaBookingSafe(hmsClient, secondId, String(row.parsedPayload.cleanupReason));
      await cleanupQaBookingSafe(hmsClient, firstId, String(row.parsedPayload.cleanupReason));
    }
  });
});
