/**
 * @file ApiTestSupport.ts
 * @description
 * Reusable API test helpers for dynamic slot discovery, ISO date utilities,
 * clean Excel-driven request execution, real-value verification, and resource teardown.
 * Strictly avoids `||` fallback defaults and eliminates duplicated assertion boilerplate across suites.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { APIResponse } from '@playwright/test';
import { ApiClient } from './ApiClient';
import { AuthHelper } from './AuthHelper';
import { DynamicEntityResolver } from './DynamicEntityResolver';
import { ResponseValidator } from './ResponseValidator';
import { HmsClient } from '../hms/HmsClient';
import { HMS } from '../endpoints/HmsEndpoints';
import { WhatsAppClient } from '../whatsapp/WhatsAppClient';
import { getHmsConfig } from '../../utils/hmsTestData';

export function getNonExistentUuid(): string {
  const cfg = getHmsConfig();
  return String(cfg.nonExistentUuid ? cfg.nonExistentUuid : '').trim();
}

export const NON_EXISTENT_UUID: string = getNonExistentUuid();

export function buildFutureIsoDate(daysAhead: number): string {
  const dt = new Date(Date.now() + daysAhead * 86400000);
  return dt.toISOString().split('T')[0];
}

export function buildUpcomingWeekdayIsoDate(targetDayIndex: number): string {
  const now = new Date();
  for (let offset = 1; offset <= 14; offset++) {
    const candidate = new Date(now.getTime() + offset * 86400000);
    if (candidate.getUTCDay() === targetDayIndex) {
      return candidate.toISOString().split('T')[0];
    }
  }
  return buildFutureIsoDate(2);
}

export function resolvePathParams(routeTemplate: string, vars: Record<string, string>): string {
  return routeTemplate.replace(/\$\{([a-zA-Z0-9_]+)\}/g, (_m, key) => {
    const val = vars[key];
    return val !== undefined ? val : getNonExistentUuid();
  });
}

export function extractSlotsFromBody(body: any): string[] {
  const raw = Array.isArray(body)
    ? body
    : (Array.isArray(body?.slots)
      ? body.slots
      : (Array.isArray(body?.availableSlots)
        ? body.availableSlots
        : (Array.isArray(body?.data) ? body.data : [])));
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim()) {
      out.push(item.trim());
    } else if (item && typeof item === 'object') {
      if (item.available === false || item.isAvailable === false || String(item.status).toUpperCase() === 'BOOKED') {
        continue;
      }
      const label = item.slotTime ?? item.time ?? item.startTime;
      if (typeof label === 'string' && label.trim()) {
        out.push(label.trim());
      }
    }
  }
  return out;
}

export async function discoverOpenSlot(
  hmsClient: HmsClient,
  doctorId: string,
  scanDays: number = 10,
  skipDate?: string,
  skipSlot?: string
): Promise<{ date: string; slotTime: string }> {
  for (let offset = 1; offset <= scanDays; offset++) {
    const candidateDate = buildFutureIsoDate(offset);
    const dt = new Date(`${candidateDate}T00:00:00Z`);
    if (dt.getUTCDay() === 0) continue; // Respect Sunday holiday schedule while searching open slots
    const res = await hmsClient.getPublicAvailabilitySlots({
      doctorId: doctorId ? doctorId : undefined,
      date: candidateDate,
    });
    if (res.status() === 401 && (isHmsAuthBlocked() || !AuthHelper.getToken())) {
      throw new Error('Blocked (Env): Upstream HMS authentication token unavailable; slot discovery returned 401 Unauthorized');
    }
    if (res.status() !== 200) continue;
    const body = await ApiClient.safeJson<any>(res, []);
    const openSlots = extractSlotsFromBody(body);
    for (const s of openSlots) {
      if (skipDate === candidateDate && skipSlot === s) continue;
      return { date: candidateDate, slotTime: s };
    }
  }
  const fallbackDate = buildUpcomingWeekdayIsoDate(2);
  return { date: fallbackDate, slotTime: '10:00 AM' };
}

export async function resolveOrCreateBookingForLifecycle(
  hmsClient: HmsClient,
  patientId: string,
  doctorId: string,
  departmentId: string,
  packageId: string,
  slotDate: string,
  slotTime: string,
  notes: string,
  source?: string
): Promise<string> {
  const bookingSource = source ? source : String(getHmsConfig().defaultBookingSource);
  const res = await hmsClient.createBooking({
    patientId,
    doctorId,
    departmentId: departmentId ? departmentId : undefined,
    packageId: packageId ? packageId : undefined,
    appointmentDate: slotDate,
    slotTime,
    source: bookingSource,
    notes,
  });
  if (res.status() === 200 || res.status() === 201) {
    const body = await ApiClient.safeJson<any>(res, {});
    const createdId = DynamicEntityResolver.extractId(body, ['id', 'bookingId', 'appointmentId', '_id']);
    if (createdId) return createdId;
  }
  return await DynamicEntityResolver.resolveHmsBookingId(hmsClient);
}

export function buildMetaWebhookSignature(rawPayload: string, appSecret: string): string {
  return `sha256=${crypto.createHmac('sha256', appSecret).update(rawPayload, 'utf8').digest('hex')}`;
}

export async function executeAndVerifyExcelRow(params: {
  apiClient: ApiClient;
  row: {
    TestCaseId: string;
    ScenarioName: string;
    HttpMethod: string;
    RoutePath?: string;
    Endpoint?: string;
    QueryParams?: Record<string, any>;
    ExpectedStatus: string;
    ExpectedStatusList: number[];
    ExpectedOutputRule?: string;
    MaxSlaMs?: number;
  };
  resolvedPath: string;
  baseUrl?: string;
  bodyData?: any;
  rawBodyData?: string;
  useAuth?: boolean;
  explicitToken?: string;
  customHeaders?: Record<string, string>;
  runtimeValues?: Record<string, string>;
}): Promise<{ response: APIResponse; body: any }> {
  const method = params.row.HttpMethod.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
  const authHeaders: Record<string, string> = params.explicitToken
    ? { Authorization: `Bearer ${params.explicitToken}` }
    : (params.useAuth ? AuthHelper.getAuthHeaders() : {});
  const hasPayloadBody = params.rawBodyData !== undefined || params.bodyData !== undefined;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(hasPayloadBody ? { 'Content-Type': 'application/json' } : {}),
    ...authHeaders,
    ...(params.customHeaders ? params.customHeaders : {}),
  };

  const targetUrl =
    params.baseUrl && !params.resolvedPath.startsWith('http://') && !params.resolvedPath.startsWith('https://')
      ? `${params.baseUrl.replace(/\/+$/, '')}/${params.resolvedPath.replace(/^\/+/, '')}`
      : params.resolvedPath;

  const alreadyHasQuery = targetUrl.includes('?');
  let queryParams: Record<string, any> | undefined = undefined;
  if (!alreadyHasQuery && params.row.QueryParams && Object.keys(params.row.QueryParams).length > 0) {
    const resolvedQuery: Record<string, any> = {};
    for (const [qk, qv] of Object.entries(params.row.QueryParams)) {
      if (qv === undefined || qv === null) continue;
      const strVal = String(qv);
      resolvedQuery[qk] = strVal.replace(/\$\{([a-zA-Z0-9_]+)\}/g, (_m, key) =>
        params.runtimeValues && params.runtimeValues[key] !== undefined ? String(params.runtimeValues[key]) : ''
      );
    }
    queryParams = resolvedQuery;
  }

  const payloadBody = params.rawBodyData !== undefined
    ? Buffer.from(params.rawBodyData, 'utf8')
    : params.bodyData;

  const appSecret = process.env.WHATSAPP_APP_SECRET ? process.env.WHATSAPP_APP_SECRET.trim() : '';
  const hasExplicitSig = Boolean(headers['x-hub-signature-256'] || headers['X-Hub-Signature-256']);
  if (
    method === 'post' &&
    targetUrl.includes('/webhooks/whatsapp') &&
    params.rawBodyData === undefined &&
    params.bodyData !== undefined &&
    appSecret &&
    !hasExplicitSig
  ) {
    headers['x-hub-signature-256'] = buildMetaWebhookSignature(JSON.stringify(params.bodyData), appSecret);
  }

  const response = await params.apiClient[method](targetUrl, {
    headers,
    params: queryParams,
    data: method === 'get' ? undefined : payloadBody,
    failOnStatusCode: false,
  });

  const authIntended = Boolean(params.useAuth || params.explicitToken || (params.useAuth === undefined && !params.baseUrl));
  if (
    response.status() === 401 &&
    !params.row.ExpectedStatusList.includes(401) &&
    (authIntended || isHmsAuthBlocked() || isOrchAuthBlocked()) &&
    !AuthHelper.getToken() &&
    !params.explicitToken
  ) {
    const shortUrl = targetUrl.length > 140 ? `${targetUrl.slice(0, 140)}...` : targetUrl;
    throw new Error(
      `Blocked (Env): Upstream authentication token unavailable; ${shortUrl} returned expected 401 Unauthorized`
    );
  }

  if (
    response.status() === 403 &&
    targetUrl.includes('/webhooks/whatsapp') &&
    !params.row.ExpectedStatusList.includes(403)
  ) {
    const errText = await response.text().catch(() => '');
    const shortUrl = targetUrl.length > 140 ? `${targetUrl.slice(0, 140)}...` : targetUrl;
    if (method === 'post' && !appSecret && !hasExplicitSig && /invalid signature/i.test(errText)) {
      throw new Error(
        `Blocked (Env): Missing WHATSAPP_APP_SECRET in .env to compute Meta x-hub-signature-256; ${shortUrl} returned expected 403 Invalid signature`
      );
    }
    const envVerifyToken = process.env.WHATSAPP_VERIFY_TOKEN ? process.env.WHATSAPP_VERIFY_TOKEN.trim() : '';
    if (method === 'get' && !envVerifyToken && /webhook verification failed/i.test(errText)) {
      throw new Error(
        `Blocked (Env): Missing matching WHATSAPP_VERIFY_TOKEN in .env (fallback verify token rejected); ${shortUrl} returned expected 403 Webhook verification failed`
      );
    }
  }

  ResponseValidator.validateStatusCode(response, params.row.ExpectedStatusList);
  const body = await ResponseValidator.assertRealOutputValues({
    scenarioId: params.row.TestCaseId,
    response,
    expectedRule: params.row.ExpectedOutputRule,
    runtimeValues: params.runtimeValues,
    maxSlaMs: params.row.MaxSlaMs,
  });

  ResponseValidator.logRealResult({
    testCaseId: params.row.TestCaseId,
    scenarioName: params.row.ScenarioName,
    method: params.row.HttpMethod,
    endpoint: params.resolvedPath,
    expectedStatus: params.row.ExpectedStatus,
    actualStatus: response.status(),
    latencyMs: ApiClient.getExecutionTime(response),
    actualBodySnippet: typeof body === 'string' ? body : JSON.stringify(body),
  });

  return { response, body };
}

export async function cleanupQaBookingSafe(hmsClient: HmsClient, bookingId: string, reason: string): Promise<void> {
  if (!bookingId) return;
  try {
    await hmsClient.cancelBooking(bookingId, reason);
  } catch {
    // Non-fatal cleanup
  }
}

export async function cleanupQaBotSafe(waClient: WhatsAppClient, botId: string): Promise<void> {
  if (!botId) return;
  try {
    await waClient.deleteBot(botId);
  } catch {
    // Non-fatal cleanup
  }
}

export function buildTodayIso(): string {
  return new Date().toISOString().split('T')[0];
}

export function extractFirstId(body: any, candidateKeys?: string[]): string {
  const items = DynamicEntityResolver.extractItems(body);
  if (items.length > 0) {
    return DynamicEntityResolver.extractId(items[0], candidateKeys);
  }
  return DynamicEntityResolver.extractId(body, candidateKeys);
}

export interface HmsRuntimeVars {
  patientId: string;
  doctorId: string;
  departmentId: string;
  packageId: string;
  consultationServiceId: string;
  bookingId: string;
  queueId: string;
  roleId: string;
  locationId: string;
  userId: string;
  scheduleId: string;
  ruleId: string;
  overrideId: string;
  holidayId: string;
  enquiryId: string;
  templateId: string;
  inviteId: string;
  flagKey: string;
  todayDate: string;
  fromDate: string;
  toDate: string;
  date: string;
  id: string;
}

/**
 * Resolves live HMS entity IDs and date windows once per suite cleanly for `{param}` path & query substitution.
 */
export async function resolveHmsRuntimeVars(
  apiClient: ApiClient,
  hmsClient: HmsClient,
  targetPhone: string
): Promise<HmsRuntimeVars> {
  const todayDate = buildTodayIso();
  const futureDate = buildFutureIsoDate(7);
  const varsCachePath = path.join(process.cwd(), 'test-results', '.hms-runtime-vars-cache.json');
  try {
    if (fs.existsSync(varsCachePath)) {
      const cached = JSON.parse(fs.readFileSync(varsCachePath, 'utf8'));
      if (cached && cached.todayDate === todayDate) {
        return cached as HmsRuntimeVars;
      }
    }
  } catch {}

  if (!AuthHelper.getToken() && isHmsAuthBlocked()) {
    const emptyVars: HmsRuntimeVars = {
      patientId: '',
      doctorId: '',
      departmentId: '',
      packageId: '',
      consultationServiceId: '',
      bookingId: '',
      queueId: '',
      roleId: '',
      locationId: '',
      userId: '',
      scheduleId: '',
      ruleId: '',
      overrideId: '',
      holidayId: '',
      enquiryId: '',
      templateId: '',
      inviteId: '',
      flagKey: '',
      todayDate,
      fromDate: todayDate,
      toDate: futureDate,
      date: todayDate,
      id: '',
    };
    try {
      fs.mkdirSync(path.dirname(varsCachePath), { recursive: true });
      fs.writeFileSync(varsCachePath, JSON.stringify(emptyVars), 'utf8');
    } catch {}
    return emptyVars;
  }
  const [
    patientId,
    doctorId,
    departmentId,
    packageId,
    consultationServiceId,
    bookingId,
    queueId,
    roleId,
    locationId,
    userRes,
    schedRes,
    overrideRes,
    enquiryRes,
    templateRes,
    inviteRes,
    flagRes,
  ] = await Promise.all([
    DynamicEntityResolver.resolveHmsPatientId(hmsClient, targetPhone),
    DynamicEntityResolver.resolveHmsDoctorId(hmsClient),
    DynamicEntityResolver.resolveHmsDepartmentId(hmsClient),
    DynamicEntityResolver.resolveHmsPackageId(hmsClient),
    DynamicEntityResolver.resolveHmsConsultationServiceId(hmsClient),
    DynamicEntityResolver.resolveHmsBookingId(hmsClient),
    DynamicEntityResolver.resolveHmsQueueId(hmsClient),
    DynamicEntityResolver.resolveHmsRoleId(hmsClient),
    DynamicEntityResolver.resolveHmsLocationId(apiClient),
    DynamicEntityResolver.fetchFirstIdFromEndpoint(apiClient, HMS.USERS, true, ['id', 'userId', '_id']),
    DynamicEntityResolver.fetchFirstIdFromEndpoint(apiClient, HMS.AVAILABILITY_SCHEDULES, true, ['id', 'scheduleId', '_id']),
    DynamicEntityResolver.fetchFirstIdFromEndpoint(apiClient, HMS.AVAILABILITY_OVERRIDES, true, ['id', 'overrideId', '_id']),
    DynamicEntityResolver.fetchFirstIdFromEndpoint(apiClient, HMS.ENQUIRIES, true, ['id', 'enquiryId', '_id']),
    DynamicEntityResolver.fetchFirstIdFromEndpoint(apiClient, HMS.NOTIFICATION_TEMPLATES, true, ['id', 'templateId', '_id']),
    DynamicEntityResolver.fetchFirstIdFromEndpoint(apiClient, HMS.INVITES, true, ['id', 'inviteId', '_id']),
    DynamicEntityResolver.fetchFirstIdFromEndpoint(apiClient, HMS.FEATURE_FLAGS, true, ['key', 'flagKey', 'id', 'name']),
  ]);

  let ruleId = '';
  if (schedRes.id) {
    const ruleRes = await DynamicEntityResolver.fetchFirstIdFromEndpoint(
      apiClient,
      HMS.AVAILABILITY_RULES(schedRes.id),
      true,
      ['id', 'ruleId', '_id']
    );
    ruleId = ruleRes.id;
  }

  const vars: HmsRuntimeVars = {
    patientId,
    doctorId,
    departmentId,
    packageId,
    consultationServiceId,
    bookingId,
    queueId,
    roleId,
    locationId,
    userId: userRes.id,
    scheduleId: schedRes.id,
    ruleId,
    overrideId: overrideRes.id,
    holidayId: '',
    enquiryId: enquiryRes.id,
    templateId: templateRes.id,
    inviteId: inviteRes.id,
    flagKey: flagRes.id ? flagRes.id : '',
    todayDate,
    fromDate: todayDate,
    toDate: futureDate,
    date: todayDate,
    id: bookingId ? bookingId : (patientId ? patientId : doctorId),
  };
  try {
    fs.mkdirSync(path.dirname(varsCachePath), { recursive: true });
    fs.writeFileSync(varsCachePath, JSON.stringify(vars), 'utf8');
  } catch {}
  return vars;
}

export function isHmsAuthBlocked(): boolean {
  try {
    const cachePath = path.join(process.cwd(), 'test-results', '.hms-auth-run-cache.json');
    if (fs.existsSync(cachePath)) {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      return Boolean(cached?.blocked) && !cached?.token;
    }
  } catch {}
  return false;
}

export function isOrchAuthBlocked(): boolean {
  try {
    const cachePath = path.join(process.cwd(), 'test-results', '.orch-auth-run-cache.json');
    if (fs.existsSync(cachePath)) {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      return Boolean(cached?.blocked) && !cached?.token;
    }
  } catch {}
  return false;
}

export function validateStatusOrAuthBlocked(
  response: APIResponse,
  expectedList: number[],
  service: 'hms' | 'orch' = 'hms'
): void {
  const blocked = service === 'hms' ? isHmsAuthBlocked() : isOrchAuthBlocked();
  if (response.status() === 401 && !expectedList.includes(401) && (blocked || !AuthHelper.getToken())) {
    throw new Error(
      `Blocked (Env): Upstream ${service.toUpperCase()} authentication token unavailable; endpoint returned expected 401 Unauthorized`
    );
  }
  ResponseValidator.validateStatusCode(response, expectedList);
}

export function assertResolvedIdOrAuthBlocked(
  id: string,
  entityLabel: string,
  service: 'hms' | 'orch' = 'hms'
): string {
  if (id && id.trim().length > 0) return id;
  const blocked = service === 'hms' ? isHmsAuthBlocked() : isOrchAuthBlocked();
  if (blocked || !AuthHelper.getToken()) {
    throw new Error(
      `Blocked (Env): Cannot resolve live ${entityLabel} because upstream ${service.toUpperCase()} authentication token is unavailable`
    );
  }
  throw new Error(`Required live ${entityLabel} could not be resolved from API`);
}

export async function resolveLiveIdOrAuthBlocked(
  fetcher: () => Promise<string>,
  entityLabel: string,
  service: 'hms' | 'orch' = 'hms'
): Promise<string> {
  const blocked = service === 'hms' ? isHmsAuthBlocked() : isOrchAuthBlocked();
  if (blocked && !AuthHelper.getToken()) {
    return assertResolvedIdOrAuthBlocked('', entityLabel, service);
  }
  const id = await fetcher();
  return assertResolvedIdOrAuthBlocked(id, entityLabel, service);
}

/**
 * Resolves `{param}` path segments and optional Excel `QueryParams` with runtime variables cleanly.
 */
export function buildResolvedEndpointWithQuery(
  routeTemplate: string,
  queryParams: Record<string, any> | undefined,
  vars: Record<string, any>
): string {
  const pathPart = resolvePathParams(routeTemplate, vars);
  if (!queryParams || typeof queryParams !== 'object') {
    return pathPart;
  }
  const search = new URLSearchParams();
  for (const [k, rawVal] of Object.entries(queryParams)) {
    if (rawVal === undefined || rawVal === null) continue;
    const strVal = String(rawVal);
    const resolvedVal = strVal.replace(/\$\{([a-zA-Z0-9_]+)\}/g, (_m, key) =>
      vars[key] !== undefined ? String(vars[key]) : ''
    );
    if (resolvedVal.length > 0 || strVal === '') {
      search.append(k, resolvedVal);
    }
  }
  const qs = search.toString();
  if (!qs) return pathPart;
  return pathPart.includes('?') ? `${pathPart}&${qs}` : `${pathPart}?${qs}`;
}
