/**
 * @file AuthHelper.ts
 * @description
 * Centralized authentication and token management utility for HMS Core and AWH AI Platform APIs.
 */

import { ApiClient } from './ApiClient';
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
      logger.info('Using cached access token.');
      return AuthHelper.accessToken;
    }

    const host = baseURL || process.env.API_BASE_URL || 'http://13.205.179.0:3000';
    const email = credentials?.email || process.env.API_EMAIL || 'ananta.sai@tekisho.ai';
    const password = credentials?.password || process.env.API_PASSWORD || 'Admin@1234';

    logger.info('Authenticating against ' + host + '/auth/login as: ' + email);

    try {
      const response = await request.post(host + '/auth/login', {
        data: { email, password },
        headers: { 'Content-Type': 'application/json' },
      });

      const body = await ApiClient.safeJson<LoginResponse>(response);

      if (body && body.access_token) {
        AuthHelper.accessToken = body.access_token;
        AuthHelper.principal = body.principal || null;
        logger.info('Authenticated successfully. User: ' + (body.principal?.username || email));
        return AuthHelper.accessToken;
      }

      logger.warn('Login response did not contain access_token (status: ' + response.status() + ').');
      return '';
    } catch (error) {
      logger.error('Authentication request encountered an issue: ' + error);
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
    const token = tokenOverride || AuthHelper.accessToken;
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
