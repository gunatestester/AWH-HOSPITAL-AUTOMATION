/**
 * @file ApiClient.ts
 * @description
 * Robust, resilient HTTP API client for HMS Core API and AWH AI Platform / Orchestration Service.
 * Built on Playwright APIRequestContext with built-in retries, automatic token injection,
 * performance timing, safe response extraction, and comprehensive error resilience.
 */

import { APIRequestContext, APIResponse } from '@playwright/test';
import { logger } from '../../utils/logger';
import { AuthHelper } from './AuthHelper';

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

    logger.info('--> [' + method.toUpperCase() + '] ' + url);

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        if (attempt > 0) {
          logger.warn('Retrying request... Attempt ' + attempt + '/' + retries);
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

        logger.info('<-- [' + res.status() + '] ' + url + ' (' + executionTime + 'ms)');

        if (res.status() >= 500 && attempt < retries) {
          logger.warn('Received ' + res.status() + ' from ' + url + ', retrying...');
          continue;
        }

        return res;
      } catch (error) {
        lastError = error;
        logger.error('Request to ' + url + ' failed on attempt ' + (attempt + 1) + ': ' + error);
        if (attempt === retries) {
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
