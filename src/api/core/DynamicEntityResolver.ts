import fs from 'fs';
import path from 'path';
import { APIResponse } from '@playwright/test';
import { ApiClient } from './ApiClient';
import { AuthHelper } from './AuthHelper';
import { HmsClient } from '../hms/HmsClient';
import { HMS } from '../endpoints/HmsEndpoints';
import { ORCH } from '../endpoints/OrchEndpoints';
import { HmsTokenStore } from '../hms/HmsTokenStore';
import { WHATSAPP_CREDENTIALS, WhatsAppTokenStore } from '../whatsapp/WhatsAppConfig';

/**
 * Shared dynamic resolver for HMS & ORCH entities.
 * Eliminates hardcoded mock IDs (e.g., DOC-01, ORG-QA-001, sess_mock_*)
 * and resolves real session tokens & live resource identifiers at runtime.
 */
export class DynamicEntityResolver {
  /** Extracts an array of items from diverse API pagination/list envelopes. */
  public static extractItems(body: any): any[] {
    if (!body) return [];
    if (Array.isArray(body)) return body;
    for (const key of ['data', 'items', 'results', 'rows', 'records', 'bots', 'conversations', 'sessions', 'agents', 'calls', 'numbers', 'roles', 'users', 'members', 'invites', 'templates', 'rules', 'overrides', 'locations', 'services', 'enquiries', 'schedules']) {
      if (Array.isArray(body[key])) return body[key];
      if (body.data && Array.isArray(body.data[key])) return body.data[key];
    }
    return [];
  }

  /** Extracts the primary identifier from an entity or envelope object. */
  public static extractId(obj: any, candidateKeys: string[] = ['id', '_id', 'userId', 'orgId', 'organizationId', 'doctorId', 'departmentId', 'patientId', 'bookingId', 'appointmentId', 'queueId', 'roleId', 'serviceId', 'packageId', 'locationId', 'scheduleId', 'ruleId', 'templateId', 'inviteId', 'botId', 'sessionId', 'conversationId', 'callId', 'agentId']): string {
    if (!obj || typeof obj !== 'object') return '';
    for (const k of candidateKeys) {
      if (typeof obj[k] === 'string' && obj[k].trim()) return obj[k].trim();
      if (typeof obj[k] === 'number') return String(obj[k]);
    }
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
      return DynamicEntityResolver.extractId(obj.data, candidateKeys);
    }
    return '';
  }

  /** Authenticates against HMS Core gateway and stores token in AuthHelper & HmsTokenStore (with per-run worker cache). */
  public static async ensureHmsAuth(
    apiClient: ApiClient,
    hmsBaseUrl: string,
    email: string,
    password: string
  ): Promise<string> {
    const authTok = AuthHelper.getToken();
    const existing = authTok ? authTok : HmsTokenStore.getAuthToken();
    if (existing) {
      AuthHelper.setToken(existing);
      HmsTokenStore.setAuthToken(existing);
      return existing;
    }

    const cachePath = path.join(process.cwd(), 'test-results', '.hms-auth-run-cache.json');
    try {
      if (fs.existsSync(cachePath)) {
        const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
        if (cached?.token) {
          AuthHelper.setToken(cached.token);
          HmsTokenStore.setAuthToken(cached.token);
          WhatsAppTokenStore.setAuthToken(cached.token);
          return String(cached.token);
        }
        if (cached?.blocked) {
          return '';
        }
      }
    } catch {
      // Ignore malformed cache file
    }

    const token = await AuthHelper.login(apiClient, hmsBaseUrl, { email, password });
    try {
      fs.mkdirSync(path.dirname(cachePath), { recursive: true });
      fs.writeFileSync(cachePath, JSON.stringify(token ? { token } : { blocked: true }), 'utf8');
    } catch {
      // Non-fatal cache write
    }

    if (token) {
      AuthHelper.setToken(token);
      HmsTokenStore.setAuthToken(token);
      WhatsAppTokenStore.setAuthToken(token);
    }
    return token;
  }

  /**
   * Resolves an authentication token for the ORCH / AI / WhatsApp service.
   * Priority: env ORCH_AUTH_TOKEN/appJwtToken -> ORCH dev token endpoint -> HMS login JWT.
   */
  public static async ensureOrchAuth(
    apiClient: ApiClient,
    orchBaseUrl: string,
    hmsBaseUrl: string,
    email: string,
    password: string
  ): Promise<string> {
    const candidates = [
      process.env.ORCH_AUTH_TOKEN,
      WHATSAPP_CREDENTIALS.appJwtToken,
      WhatsAppTokenStore.getAuthToken(),
      AuthHelper.getToken(),
    ];
    const existing = candidates.find(v => typeof v === 'string' && v.trim().length > 0);

    if (existing) {
      AuthHelper.setToken(existing);
      WhatsAppTokenStore.setAuthToken(existing);
      return existing;
    }

    const orchCachePath = path.join(process.cwd(), 'test-results', '.orch-auth-run-cache.json');
    try {
      if (fs.existsSync(orchCachePath)) {
        const cached = JSON.parse(fs.readFileSync(orchCachePath, 'utf8'));
        if (cached?.token) {
          AuthHelper.setToken(cached.token);
          WhatsAppTokenStore.setAuthToken(cached.token);
          return String(cached.token);
        }
        if (cached?.blocked) {
          return '';
        }
      }
    } catch {
      // Ignore malformed ORCH cache
    }

    try {
      const devTokenRes = await apiClient.post(orchBaseUrl + ORCH.AUTH_DEV_TOKEN, {
        data: { email, role: 'admin' },
        headers: { 'Content-Type': 'application/json' },
        failOnStatusCode: false,
      });
      if (devTokenRes.status() === 200 || devTokenRes.status() === 201) {
        const body = await ApiClient.safeJson<any>(devTokenRes, {});
        const tok = [body?.token, body?.accessToken, body?.access_token, body?.jwt, body?.data?.token].find(
          v => typeof v === 'string' && v.trim().length > 0
        );
        if (tok) {
          AuthHelper.setToken(tok);
          WhatsAppTokenStore.setAuthToken(tok);
          try {
            fs.mkdirSync(path.dirname(orchCachePath), { recursive: true });
            fs.writeFileSync(orchCachePath, JSON.stringify({ token: tok }), 'utf8');
          } catch {}
          return tok;
        }
      }
    } catch {
      // Fall through to HMS login when dev token route is disabled
    }

    if (email && password && hmsBaseUrl) {
      try {
        const hmsToken = await DynamicEntityResolver.ensureHmsAuth(apiClient, hmsBaseUrl, email, password);
        if (hmsToken) {
          AuthHelper.setToken(hmsToken);
          WhatsAppTokenStore.setAuthToken(hmsToken);
          return hmsToken;
        }
      } catch {
        // Report missing auth cleanly via caller assertions
      }
    }

    try {
      fs.mkdirSync(path.dirname(orchCachePath), { recursive: true });
      fs.writeFileSync(orchCachePath, JSON.stringify({ blocked: true }), 'utf8');
    } catch {}

    return '';
  }

  /** Fetches the first live resource ID from any GET list endpoint. */
  public static async fetchFirstIdFromEndpoint(
    apiClient: ApiClient,
    url: string,
    includeAuth: boolean = true,
    candidateKeys?: string[]
  ): Promise<{ id: string; status: number; response: APIResponse }> {
    const headers = includeAuth ? AuthHelper.getAuthHeaders() : undefined;
    const response = await apiClient.get(url, { headers, failOnStatusCode: false });
    if (response.status() >= 400) {
      return { id: '', status: response.status(), response };
    }
    const body = await ApiClient.safeJson<any>(response, []);
    const items = DynamicEntityResolver.extractItems(body);
    const id = items.length > 0
      ? DynamicEntityResolver.extractId(items[0], candidateKeys)
      : DynamicEntityResolver.extractId(body, candidateKeys);
    return { id, status: response.status(), response };
  }

  public static async resolveHmsDepartmentId(hmsClient: HmsClient): Promise<string> {
    const cached = HmsTokenStore.getDepartmentId();
    if (cached) return cached;
    const res = await hmsClient.listDepartments();
    if (res.status() < 400) {
      const items = DynamicEntityResolver.extractItems(await ApiClient.safeJson<any>(res, []));
      const id = items[0] ? DynamicEntityResolver.extractId(items[0], ['id', 'departmentId', '_id']) : '';
      if (id) {
        HmsTokenStore.setDepartmentId(id);
        return id;
      }
    }
    return '';
  }

  public static async resolveHmsDoctorId(hmsClient: HmsClient): Promise<string> {
    const cached = HmsTokenStore.getDoctorId();
    if (cached) return cached;
    const res = await hmsClient.listDoctors();
    if (res.status() < 400) {
      const items = DynamicEntityResolver.extractItems(await ApiClient.safeJson<any>(res, []));
      const id = items[0] ? DynamicEntityResolver.extractId(items[0], ['id', 'doctorId', '_id']) : '';
      if (id) {
        HmsTokenStore.setDoctorId(id);
        return id;
      }
    }
    return '';
  }

  public static async resolveHmsPackageId(hmsClient: HmsClient): Promise<string> {
    const cached = HmsTokenStore.getPackageId();
    if (cached) return cached;
    const res = await hmsClient.listPackages();
    if (res.status() < 400) {
      const items = DynamicEntityResolver.extractItems(await ApiClient.safeJson<any>(res, []));
      const id = items[0] ? DynamicEntityResolver.extractId(items[0], ['id', 'packageId', '_id']) : '';
      if (id) {
        HmsTokenStore.setPackageId(id);
        return id;
      }
    }
    return '';
  }

  public static async resolveHmsConsultationServiceId(hmsClient: HmsClient): Promise<string> {
    const cached = HmsTokenStore.getConsultationServiceId();
    if (cached) return cached;
    const res = await hmsClient.listConsultationServices();
    if (res.status() < 400) {
      const items = DynamicEntityResolver.extractItems(await ApiClient.safeJson<any>(res, []));
      const id = items[0] ? DynamicEntityResolver.extractId(items[0], ['id', 'serviceId', '_id']) : '';
      if (id) {
        HmsTokenStore.setConsultationServiceId(id);
        return id;
      }
    }
    return '';
  }

  public static async resolveHmsPatientId(hmsClient: HmsClient, phone?: string): Promise<string> {
    const cached = HmsTokenStore.getPatientId();
    if (cached) return cached;
    if (phone) {
      const searchRes = await hmsClient.searchPatients(phone);
      if (searchRes.status() < 400) {
        const items = DynamicEntityResolver.extractItems(await ApiClient.safeJson<any>(searchRes, []));
        const id = items[0] ? DynamicEntityResolver.extractId(items[0], ['id', 'patientId', '_id']) : '';
        if (id) {
          HmsTokenStore.setPatientId(id);
          return id;
        }
      }
    }
    const listRes = await hmsClient.listPatients({ limit: 5 });
    if (listRes.status() < 400) {
      const items = DynamicEntityResolver.extractItems(await ApiClient.safeJson<any>(listRes, []));
      const id = items[0] ? DynamicEntityResolver.extractId(items[0], ['id', 'patientId', '_id']) : '';
      if (id) {
        HmsTokenStore.setPatientId(id);
        return id;
      }
    }
    return '';
  }

  public static async resolveHmsBookingId(hmsClient: HmsClient): Promise<string> {
    const cached = HmsTokenStore.getBookingId();
    if (cached) return cached;
    const res = await hmsClient.listBookings({ limit: 5 });
    if (res.status() < 400) {
      const items = DynamicEntityResolver.extractItems(await ApiClient.safeJson<any>(res, []));
      const id = items[0] ? DynamicEntityResolver.extractId(items[0], ['id', 'bookingId', 'appointmentId', '_id']) : '';
      if (id) {
        HmsTokenStore.setBookingId(id);
        return id;
      }
    }
    return '';
  }

  public static async resolveHmsQueueId(hmsClient: HmsClient): Promise<string> {
    const cached = HmsTokenStore.getQueueId();
    if (cached) return cached;
    const res = await hmsClient.listQueue();
    if (res.status() < 400) {
      const items = DynamicEntityResolver.extractItems(await ApiClient.safeJson<any>(res, []));
      const id = items[0] ? DynamicEntityResolver.extractId(items[0], ['id', 'queueId', '_id']) : '';
      if (id) {
        HmsTokenStore.setQueueId(id);
        return id;
      }
    }
    return '';
  }

  public static async resolveHmsRoleId(hmsClient: HmsClient): Promise<string> {
    const cached = HmsTokenStore.getRoleId();
    if (cached) return cached;
    const res = await hmsClient.listRoles();
    if (res.status() < 400) {
      const items = DynamicEntityResolver.extractItems(await ApiClient.safeJson<any>(res, []));
      const id = items[0] ? DynamicEntityResolver.extractId(items[0], ['id', 'roleId', '_id']) : '';
      if (id) {
        HmsTokenStore.setRoleId(id);
        return id;
      }
    }
    return '';
  }

  public static async resolveHmsLocationId(apiClient: ApiClient): Promise<string> {
    const me = await DynamicEntityResolver.fetchFirstIdFromEndpoint(apiClient, HMS.ORG_ME, true, ['locationId', 'id', 'orgId', 'organizationId', '_id']);
    if (me.id) return me.id;
    const orgs = await DynamicEntityResolver.fetchFirstIdFromEndpoint(apiClient, HMS.ORGANIZATIONS, true, ['locationId', 'id', 'orgId', 'organizationId', '_id']);
    return orgs.id;
  }
}
