/**
 * @file ApiClient.ts
 * @description
 * Robust, resilient HTTP API client for HMS Core API and AWH AI Platform / Orchestration Service.
 * Built on Playwright APIRequestContext with built-in retries, automatic token injection,
 * performance timing, safe response extraction, and comprehensive error resilience.
 */

import { APIRequestContext, APIResponse, test } from '@playwright/test';
import { logger } from '../../utils/logger';
import { AuthHelper } from './AuthHelper';

const SENSITIVE_KEYS = new Set(['password', 'authorization', 'token', 'access_token', 'metaaccesstoken', 'apikey', 'secret']);

function sanitizePayload(value: any): any {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return value.length > 4000 ? `${value.slice(0, 4000)}...(truncated)` : value;
  if (Array.isArray(value)) return value.slice(0, 50).map(sanitizePayload);
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SENSITIVE_KEYS.has(k.toLowerCase()) ? '[REDACTED]' : sanitizePayload(v);
    }
    return out;
  }
  return value;
}

async function attachApiExchangeEvidence(
  method: string,
  url: string,
  headers: Record<string, string>,
  requestData: any,
  queryParams: any,
  status: number,
  durationMs: number,
  responseBody: any,
  responseHeaders?: Record<string, string>
): Promise<void> {
  try {
    const info = test.info();
    if (!info) return;
    const upper = method.toUpperCase();
    const record = {
      request: {
        method: upper,
        url,
        headers: sanitizePayload(headers),
        queryParams: sanitizePayload(queryParams),
        body: sanitizePayload(requestData),
      },
      response: {
        status,
        durationMs,
        headers: sanitizePayload(responseHeaders || {}),
        body: sanitizePayload(responseBody),
      },
    };
    await info.attach(`API ${upper} ${url.split('?')[0]} (${status}, ${durationMs}ms)`, {
      body: Buffer.from(JSON.stringify(record, null, 2), 'utf8'),
      contentType: 'application/json',
    });
  } catch {
    // No active test context (e.g., beforeAll / afterAll hook)
  }
}

export interface ApiRequestOptions {
  headers?: { [key: string]: string };
  data?: any;
  params?: { [key: string]: string | number | boolean };
  token?: string;
  useAuth?: boolean;
  failOnStatusCode?: boolean;
  timeout?: number;
  retries?: number;
}

export class ApiClient {
  constructor(private request: APIRequestContext) {}

  private async executeRequest(
    method: 'get' | 'post' | 'put' | 'delete' | 'patch' | 'head',
    url: string,
    options: ApiRequestOptions = {}
  ): Promise<APIResponse> {
    const retries = options.retries ?? 0;
    let lastError: any;
    let finalResponse: APIResponse | null = null;

    const requestStart = Date.now();
    const headers: { [key: string]: string } = { ...(options.headers || {}) };

    if (options.token) {
      headers['Authorization'] = 'Bearer ' + options.token;
    } else if (options.useAuth) {
      const authHeaders = AuthHelper.getAuthHeaders();
      Object.assign(headers, authHeaders);
    }

    logger.apiReq(method, url, options.data || options.params);

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        if (attempt > 0) {
          logger.apiWarn(0, url, `Retrying request... Attempt ${attempt}/${retries}`);
          await new Promise(res => setTimeout(res, 1000 * attempt));
        }

        const res: APIResponse = await (this.request as any)[method](url, {
          headers,
          data: options.data,
          params: options.params,
          failOnStatusCode: options.failOnStatusCode ?? false,
          timeout: options.timeout,
        });

        finalResponse = res;
        const executionTime = Date.now() - requestStart;
        (res as any).__executionTime = executionTime;

        let bodySnippet: any = undefined;
        try {
          bodySnippet = await res.json();
        } catch {
          try {
            const rawText = await res.text();
            bodySnippet = rawText ? rawText.slice(0, 2000) : undefined;
          } catch {
            // Non-JSON or empty response
          }
        }

        logger.apiRes(res.status(), url, executionTime, bodySnippet);
        await attachApiExchangeEvidence(
          method,
          url,
          headers,
          options.data,
          options.params,
          res.status(),
          executionTime,
          bodySnippet,
          res.headers()
        );

        if (res.status() >= 500 && attempt < retries) {
          logger.apiWarn(res.status(), url, `Server returned status ${res.status()}, retrying...`);
          continue;
        }

        return res;
      } catch (error: any) {
        lastError = error;
        logger.apiErr(method, url, error);
        if (attempt === retries) {
          const msg = String(error?.message || error || '');
          if (/ECONNREFUSED|ENOTFOUND|ERR_CONNECTION|ETIMEDOUT|EAI_AGAIN|socket hang up/i.test(msg)) {
            throw new Error(`BLOCKED (Env): API host unreachable for [${method.toUpperCase()}] ${url} -> ${msg}`);
          }
          throw error;
        }
      }
    }

    if (finalResponse) {
      return finalResponse;
    }

    throw lastError || new Error('Request to ' + url + ' failed unexpectedly.');
  }

  public async get(url: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.executeRequest('get', url, options);
  }

  public async post(url: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.executeRequest('post', url, options);
  }

  public async put(url: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.executeRequest('put', url, options);
  }

  public async delete(url: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.executeRequest('delete', url, options);
  }

  public async patch(url: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.executeRequest('patch', url, options);
  }

  public async head(url: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.executeRequest('head', url, options);
  }

  public static async safeJson<T = any>(response: APIResponse, fallback: T | null = null): Promise<T | null> {
    try {
      return (await response.json()) as T;
    } catch {
      try {
        const text = await response.text();
        if (!text || text.trim().length === 0) return fallback;
        return JSON.parse(text) as T;
      } catch {
        return fallback;
      }
    }
  }

  public static async safeText(response: APIResponse): Promise<string> {
    try {
      return await response.text();
    } catch {
      return '';
    }
  }

  public static isSuccess(response: APIResponse): boolean {
    const status = response.status();
    return status >= 200 && status < 300;
  }

  public static isClientError(response: APIResponse): boolean {
    const status = response.status();
    return status >= 400 && status < 500;
  }

  public static isServerError(response: APIResponse): boolean {
    const status = response.status();
    return status >= 500 && status < 600;
  }

  public static getExecutionTime(response: APIResponse): number {
    return (response as any).__executionTime || 0;
  }
}
