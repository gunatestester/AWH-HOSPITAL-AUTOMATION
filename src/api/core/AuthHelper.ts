/**
 * @file AuthHelper.ts
 * @description
 * Centralized authentication and token management utility for HMS Core and AWH AI Platform APIs.
 */

import { ApiClient } from './ApiClient';
import { getEnvConfig } from '../../utils/env';
import { logger } from '../../utils/logger';

export interface AuthCredentials {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  principal: {
    userId: string;
    organizationId: string;
    role: string;
    username: string;
    email: string;
  };
}

export class AuthHelper {
  private static accessToken: string | null = null;
  private static principal: LoginResponse['principal'] | null = null;

  public static async login(
    request: ApiClient,
    baseURL?: string,
    credentials?: AuthCredentials
  ): Promise<string> {
    if (AuthHelper.accessToken) {
      logger.subStep('🔐 [AUTH] Reusing cached authentication bearer token');
      return AuthHelper.accessToken;
    }

    const staticBearer = process.env.API_BEARER_TOKEN ? process.env.API_BEARER_TOKEN.trim() : '';
    if (staticBearer) {
      AuthHelper.accessToken = staticBearer;
      logger.subStep('🔐 [AUTH] Using configured API_BEARER_TOKEN from environment.');
      return staticBearer;
    }

    const envCfg = getEnvConfig();
    const host = baseURL ? baseURL : (process.env.API_BASE_URL ? process.env.API_BASE_URL : (envCfg.apiBaseURL ? envCfg.apiBaseURL : ''));
    const email = credentials?.email ? credentials.email : (process.env.API_EMAIL ? process.env.API_EMAIL : '');
    const password = credentials?.password ? credentials.password : (process.env.API_PASSWORD ? process.env.API_PASSWORD : '');

    if (!host || !email || !password) {
      throw new Error('BLOCKED (Env): Missing API_BASE_URL, API_EMAIL, or API_PASSWORD in .env/config for HMS authentication.');
    }

    logger.subStep(`🔐 [AUTH] Authenticating against HMS Core API as: ${email}`);

    try {
      const response = await request.post(host + '/auth/login', {
        data: { email, password },
        headers: { 'Content-Type': 'application/json' },
      });

      const body = await ApiClient.safeJson<LoginResponse>(response);

      if (body && body.access_token) {
        AuthHelper.accessToken = body.access_token;
        AuthHelper.principal = body.principal ?? null;
        logger.subStep(`✅ [AUTH] Successfully authenticated! User: ${body.principal?.username ?? email} (Token Cached)`);
        return AuthHelper.accessToken;
      }

      logger.apiWarn(response.status(), host + '/auth/login', 'Login response did not contain access_token');
      return '';
    } catch (error) {
      logger.apiErr('POST', host + '/auth/login', error);
      return '';
    }
  }

  public static setToken(token: string): void {
    AuthHelper.accessToken = token;
    logger.info('Access token set directly.');
  }

  public static setPrincipal(principal: LoginResponse['principal']): void {
    AuthHelper.principal = principal;
  }

  public static getAuthHeaders(tokenOverride?: string): { [key: string]: string } {
    const token = tokenOverride ? tokenOverride : AuthHelper.accessToken;
    if (token) {
      return { Authorization: 'Bearer ' + token };
    }
    return {};
  }

  public static getToken(): string | null {
    return AuthHelper.accessToken;
  }

  public static getPrincipal(): LoginResponse['principal'] | null {
    return AuthHelper.principal;
  }

  public static clearAuth(): void {
    AuthHelper.accessToken = null;
    AuthHelper.principal = null;
    logger.info('Authentication cache cleared.');
  }
}
