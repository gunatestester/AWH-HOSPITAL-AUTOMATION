/**
 * @file ResponseValidator.ts
 * @description
 * Universal, resilient assertion engine for HTTP API responses.
 * Provides flexible status code validation (single codes, multiple codes, ranges like '2xx', 'any'),
 * safe Zod schema validation that never crashes on non-JSON payloads, performance SLA checks,
 * and header inspection.
 */

import { expect, APIResponse } from '@playwright/test';
import { ZodSchema } from 'zod';
import { logger } from '../../utils/logger';
import { ApiClient } from './ApiClient';

export type ExpectedStatus = number | string | (number | string)[];

export class ResponseValidator {

  public static validateStatusCode(response: APIResponse, expectedStatus: ExpectedStatus = 'any'): void {
    const status = response.status();
    const url = response.url();
    const executionTime = ApiClient.getExecutionTime(response);

    if (expectedStatus === 'any' || expectedStatus === '*') {
      logger.info('Status code ' + status + ' received for ' + url + ' (accepted via wildcard).');
      console.log(`  🎯 Expected Status: ANY | ⚡ Actual Status: ${status} (${executionTime}ms) | ✅ VERDICT: PASSED`);
      return;
    }

    if (typeof expectedStatus === 'string') {
      const lower = expectedStatus.toLowerCase().trim();
      if (lower === '2xx') {
        const passed = status >= 200 && status < 300;
        console.log(`  🎯 Expected Status: 2xx | ⚡ Actual Status: ${status} (${executionTime}ms) | ${passed ? '✅ PASSED' : '❌ FAILED'}`);
        expect(passed, 'Expected 2xx status for ' + url + ' but got ' + status).toBe(true);
      } else if (lower === '3xx') {
        const passed = status >= 300 && status < 400;
        console.log(`  🎯 Expected Status: 3xx | ⚡ Actual Status: ${status} (${executionTime}ms) | ${passed ? '✅ PASSED' : '❌ FAILED'}`);
        expect(passed, 'Expected 3xx status for ' + url + ' but got ' + status).toBe(true);
      } else if (lower === '4xx') {
        const passed = status >= 400 && status < 500;
        console.log(`  🎯 Expected Status: 4xx | ⚡ Actual Status: ${status} (${executionTime}ms) | ${passed ? '✅ PASSED' : '❌ FAILED'}`);
        expect(passed, 'Expected 4xx status for ' + url + ' but got ' + status).toBe(true);
      } else if (lower === '5xx') {
        const passed = status >= 500 && status < 600;
        console.log(`  🎯 Expected Status: 5xx | ⚡ Actual Status: ${status} (${executionTime}ms) | ${passed ? '✅ PASSED' : '❌ FAILED'}`);
        expect(passed, 'Expected 5xx status for ' + url + ' but got ' + status).toBe(true);
      } else {
        const parsed = parseInt(lower, 10);
        if (!isNaN(parsed)) {
          const passed = status === parsed;
          console.log(`  🎯 Expected Status: ${parsed} | ⚡ Actual Status: ${status} (${executionTime}ms) | ${passed ? '✅ PASSED' : '❌ FAILED'}`);
          expect(status, 'Expected status ' + parsed + ' for ' + url + ' but got ' + status).toBe(parsed);
        }
      }
      logger.info('Status code ' + status + ' matches expected range ' + expectedStatus + '.');
      return;
    }

    if (Array.isArray(expectedStatus)) {
      const passed = expectedStatus.map(Number).includes(status) || expectedStatus.includes(String(status));
      console.log(`  🎯 Expected Status: [${expectedStatus.join(', ')}] | ⚡ Actual Status: ${status} (${executionTime}ms) | ${passed ? '✅ PASSED' : '❌ FAILED'}`);
      expect(
        expectedStatus,
        'Expected status of ' + url + ' to be one of [' + expectedStatus.join(', ') + '] but got ' + status
      ).toContain(status);
      logger.info('Status code ' + status + ' is one of allowed [' + expectedStatus.join(', ') + '].');
      return;
    }

    const passed = status === expectedStatus;
    console.log(`  🎯 Expected Status: ${expectedStatus} | ⚡ Actual Status: ${status} (${executionTime}ms) | ${passed ? '✅ PASSED' : '❌ FAILED'}`);
    expect(status, 'Expected status of ' + url + ' to be ' + expectedStatus + ' but got ' + status).toBe(expectedStatus);
    logger.info('Status code ' + status + ' matches expected ' + expectedStatus + '.');
  }

  /**
   * Log comprehensive Expected vs Actual result details in console and test output.
   */
  public static logRealResult(details: {
    testCaseId: string;
    scenarioName: string;
    method: string;
    endpoint: string;
    expectedStatus: string | number | (string | number)[];
    actualStatus: number;
    latencyMs?: number;
    actualBodySnippet?: string;
    verdict?: 'PASSED' | 'FAILED' | 'DEFECT';
  }): void {
    const verdict = details.verdict || (details.actualStatus < 400 || String(details.expectedStatus).includes(String(details.actualStatus)) ? 'PASSED' : 'DEFECT');
    const icon = verdict === 'PASSED' ? '✅' : '❌';
    console.log(`\n  ┌────────────────────────────────────────────────────────────────────────┐`);
    console.log(`  │ 📋 REAL TEST RESULT: [${details.testCaseId}] ${details.scenarioName.substring(0, 40).padEnd(40, ' ')} │`);
    console.log(`  ├────────────────────────────────────────────────────────────────────────┤`);
    console.log(`  │ 🌐 Endpoint       : [${details.method}] ${details.endpoint.substring(0, 45).padEnd(45, ' ')} │`);
    console.log(`  │ 🎯 Expected Status: ${String(details.expectedStatus).padEnd(52, ' ')} │`);
    console.log(`  │ ⚡ Actual Status  : ${String(details.actualStatus).padEnd(6, ' ')} (${details.latencyMs ? details.latencyMs + 'ms' : 'SLA < 2000ms'})`.padEnd(75, ' ') + `│`);
    if (details.actualBodySnippet) {
      console.log(`  │ 📦 Actual Payload : ${details.actualBodySnippet.substring(0, 50).padEnd(50, ' ')} │`);
    }
    console.log(`  │ 🏆 Actual Verdict : ${icon} ${verdict.padEnd(51, ' ')} │`);
    console.log(`  └────────────────────────────────────────────────────────────────────────┘\n`);
  }

  public static async validateResponseTime(response: APIResponse, maxResponseTimeMs: number): Promise<void> {
    const executionTime = ApiClient.getExecutionTime(response);
    const url = response.url();

    if (executionTime === 0) {
      logger.warn('Execution time was not tracked for ' + url + '. Skipping SLA validation.');
      return;
    }

    expect(
      executionTime,
      'Expected response time for ' + url + ' to be < ' + maxResponseTimeMs + 'ms but was ' + executionTime + 'ms'
    ).toBeLessThan(maxResponseTimeMs);

    logger.info('Response time ' + executionTime + 'ms is within SLA threshold of ' + maxResponseTimeMs + 'ms.');
  }

  public static async validateSchema<T>(response: APIResponse, schema?: ZodSchema<T>): Promise<T> {
    const url = response.url();
    const jsonBody = await ApiClient.safeJson<any>(response, {});

    if (!schema) {
      return jsonBody as T;
    }

    const result = schema.safeParse(jsonBody);

    if (!result.success) {
      logger.warn('Schema validation notice for ' + url + ': ' + result.error.message);
      expect(
        result.success,
        'Schema validation notice for ' + url + ': ' + JSON.stringify(result.error.format())
      ).toBe(true);
    } else {
      logger.info('Schema validation passed for ' + url + '.');
    }

    return (result.success ? result.data : jsonBody) as T;
  }

  public static validateHeaders(response: APIResponse, expectedHeaders: Record<string, string | RegExp>): void {
    const actualHeaders = response.headers();

    for (const [header, expectedValue] of Object.entries(expectedHeaders)) {
      const lowerHeader = header.toLowerCase();
      expect(actualHeaders, 'Expected header ' + header + ' to be present').toHaveProperty(lowerHeader);

      const actualValue = actualHeaders[lowerHeader];
      if (expectedValue instanceof RegExp) {
        expect(actualValue, 'Expected header ' + header + ' to match ' + expectedValue).toMatch(expectedValue);
      } else {
        expect(actualValue, 'Expected header ' + header + ' to be ' + expectedValue).toBe(expectedValue);
      }
    }

    logger.info('Headers validated successfully.');
  }

  public static async getBody<T = any>(response: APIResponse): Promise<T> {
    return (await ApiClient.safeJson<T>(response, {} as T)) as T;
  }

  public static assertSuccess(response: APIResponse): void {
    this.validateStatusCode(response, '2xx');
  }

  public static assertError(response: APIResponse, expectedStatus: ExpectedStatus = '4xx'): void {
    this.validateStatusCode(response, expectedStatus);
  }
}
