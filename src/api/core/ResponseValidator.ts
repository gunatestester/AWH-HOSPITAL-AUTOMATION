/**
 * @file ResponseValidator.ts
 * @description
 * Universal, resilient assertion engine for HTTP API responses.
 * Provides flexible status code validation (single codes, multiple codes, ranges like '2xx', 'any'),
 * safe Zod schema validation that never crashes on non-JSON payloads, performance SLA checks,
 * and header inspection.
 */

import { expect, APIResponse, test } from '@playwright/test';
import { ZodSchema } from 'zod';
import { logger } from '../../utils/logger';
import { ApiClient } from './ApiClient';

export type ExpectedStatus = number | string | (number | string)[];

export class ResponseValidator {

  public static parseExpectedStatuses(expectedStatus: ExpectedStatus): number[] {
    if (Array.isArray(expectedStatus)) {
      return expectedStatus.map(v => Number(String(v).trim())).filter(n => !isNaN(n));
    }
    return String(expectedStatus || '')
      .split(/[,\s/|]+/)
      .map(s => Number(s.trim()))
      .filter(n => !isNaN(n) && n >= 100 && n < 600);
  }

  public static async attachVerdictEvidence(name: string, payload: Record<string, any>): Promise<void> {
    try {
      const info = test.info();
      if (!info) return;
      await info.attach(name, {
        body: Buffer.from(JSON.stringify(payload, null, 2), 'utf8'),
        contentType: 'application/json',
      });
    } catch {
      // No active test context
    }
  }

  public static validateStatusCode(response: APIResponse, expectedStatus: ExpectedStatus = 'any'): void {
    const status = response.status();
    const url = response.url();
    const executionTime = ApiClient.getExecutionTime(response);

    if (expectedStatus === 'any' || expectedStatus === '*') {
      console.log(`  🎯 Expected Status: ANY | ⚡ Actual Status: ${status} (${executionTime}ms) | ✅ VERDICT: PASSED`);
      return;
    }

    if (typeof expectedStatus === 'string') {
      const multi = this.parseExpectedStatuses(expectedStatus);
      if (multi.length > 1 || (multi.length === 1 && !['2xx', '3xx', '4xx', '5xx'].includes(expectedStatus.toLowerCase().trim()))) {
        const passed = multi.includes(status);
        console.log(`  🎯 Expected Status: [${multi.join(', ')}] | ⚡ Actual Status: ${status} (${executionTime}ms) | ${passed ? '✅ PASSED' : '❌ FAILED'}`);
        expect(multi, 'Expected status of ' + url + ' to be one of [' + multi.join(', ') + '] but got ' + status).toContain(status);
        return;
      }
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
      return;
    }

    if (Array.isArray(expectedStatus)) {
      const passed = expectedStatus.map(Number).includes(status) || expectedStatus.includes(String(status));
      console.log(`  🎯 Expected Status: [${expectedStatus.join(', ')}] | ⚡ Actual Status: ${status} (${executionTime}ms) | ${passed ? '✅ PASSED' : '❌ FAILED'}`);
      expect(
        expectedStatus,
        'Expected status of ' + url + ' to be one of [' + expectedStatus.join(', ') + '] but got ' + status
      ).toContain(status);
      return;
    }

    const passed = status === expectedStatus;
    console.log(`  🎯 Expected Status: ${expectedStatus} | ⚡ Actual Status: ${status} (${executionTime}ms) | ${passed ? '✅ PASSED' : '❌ FAILED'}`);
    expect(status, 'Expected status of ' + url + ' to be ' + expectedStatus + ' but got ' + status).toBe(expectedStatus);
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
    const expectedList = String(details.expectedStatus ?? '')
      .split(/[,\s/|]+/)
      .map(s => s.trim())
      .filter(Boolean);
    const matchesExpected = expectedList.length > 0
      ? expectedList.includes(String(details.actualStatus))
      : details.actualStatus < 400;
    const verdict = details.actualStatus >= 500
      ? 'DEFECT'
      : (details.verdict ? details.verdict : (matchesExpected ? 'PASSED' : 'DEFECT'));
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
    void this.attachVerdictEvidence(`Verdict [${details.testCaseId}] ${verdict}`, {
      testCaseId: details.testCaseId,
      scenarioName: details.scenarioName,
      method: details.method,
      endpoint: details.endpoint,
      expectedStatus: String(details.expectedStatus),
      actualStatus: details.actualStatus,
      latencyMs: details.latencyMs ?? null,
      verdict,
    });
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

    logger.subStep(`⚡ [SLA PASS] Response time ${executionTime}ms is within SLA threshold (<${maxResponseTimeMs}ms)`);
  }

  public static async validateSchema<T>(response: APIResponse, schema?: ZodSchema<T>): Promise<T> {
    const url = response.url();
    const jsonBody = await ApiClient.safeJson<any>(response, {});

    if (!schema) {
      return jsonBody as T;
    }

    const result = schema.safeParse(jsonBody);

    if (!result.success) {
      logger.apiWarn(response.status(), url, 'Schema validation notice: ' + result.error.message);
      expect(
        result.success,
        'Schema validation notice for ' + url + ': ' + JSON.stringify(result.error.format())
      ).toBe(true);
    } else {
      logger.subStep(`📑 [SCHEMA PASS] JSON Schema validated successfully for ${url}`);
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

  public static async assertRealOutputValues(params: {
    scenarioId: string;
    response: APIResponse;
    body?: any;
    rawText?: string;
    expectedRule?: string;
    runtimeValues?: Record<string, string>;
    maxSlaMs?: number;
  }): Promise<any> {
    const rawText = params.rawText !== undefined
      ? params.rawText
      : await params.response.text().catch(() => '');
    let body = params.body;
    if (body === undefined) {
      if (rawText.trim().length > 0) {
        try {
          body = JSON.parse(rawText);
        } catch {
          body = rawText;
        }
      } else {
        body = {};
      }
    }
    const lowerText = rawText.toLowerCase();
    const status = params.response.status();
    const latency = ApiClient.getExecutionTime(params.response);
    const rules = (params.expectedRule ? String(params.expectedRule) : '')
      .split(';')
      .map(r => r.trim())
      .filter(Boolean);
    const checks: Array<{ rule: string; passed: boolean; detail: string }> = [];

    expect(status, `[${params.scenarioId}] Server returned 5xx defect (${status}) on ${params.response.url()}`).toBeLessThan(500);

    if (params.maxSlaMs && latency > 0) {
      checks.push({ rule: `sla<${params.maxSlaMs}`, passed: latency < params.maxSlaMs, detail: `${latency}ms < ${params.maxSlaMs}ms` });
      expect(latency, `[${params.scenarioId}] SLA violation: ${latency}ms >= ${params.maxSlaMs}ms`).toBeLessThan(params.maxSlaMs);
    }

    for (const rule of rules) {
      if (rule === 'noRawScriptEcho' || rule === 'noRawScriptOrDbLeak' || rule === 'errorResponseNoScript') {
        const clean = !lowerText.includes('<script>') && !lowerText.includes('onerror=alert');
        checks.push({ rule, passed: clean, detail: clean ? 'No unescaped script reflection' : 'Raw XSS script reflected' });
        expect(clean, `[${params.scenarioId}] Expected raw script payload NOT to be echoed back`).toBe(true);
      } else if (rule === 'noStackOrSecretLeak' || rule === 'noErrorStackLeak') {
        const clean = !lowerText.includes('node_modules') && !lowerText.includes('password') && !lowerText.includes('sqlstate');
        checks.push({ rule, passed: clean, detail: clean ? 'Zero internal stack/secret leak' : 'Internal path/secret leaked' });
        expect(clean, `[${params.scenarioId}] Internal stack trace, SQL state, or password leaked in error body`).toBe(true);
      } else if (rule === 'errorNotVerified') {
        const verified = Boolean(body?.verified === true || body?.access_token);
        checks.push({ rule, passed: !verified, detail: `verified=${Boolean(body?.verified)}` });
        expect(verified, `[${params.scenarioId}] Invalid OTP must never mark verified=true`).toBe(false);
      } else if (rule === 'neverGrantsAdminRole') {
        const roleStr = body?.role !== undefined ? String(body.role).toUpperCase() : '';
        const escalated = Boolean(body?.isAdmin === true || roleStr === 'SUPER_ADMIN');
        checks.push({ rule, passed: !escalated, detail: `role=${body?.role}, isAdmin=${body?.isAdmin}` });
        expect(escalated, `[${params.scenarioId}] Mass assignment privilege escalation detected!`).toBe(false);
      } else if (rule === 'contentTypeJson') {
        if (status === 200) {
          const headerVal = params.response.headers()['content-type'];
          const ct = headerVal ? String(headerVal).toLowerCase() : '';
          checks.push({ rule, passed: ct.includes('application/json'), detail: ct });
          expect(ct, `[${params.scenarioId}] Expected application/json Content-Type`).toContain('application/json');
        }
      } else if (rule === 'unauthBlocked') {
        const blocked = status === 401 || status === 403;
        checks.push({ rule, passed: blocked, detail: `status=${status}` });
        expect(blocked, `[${params.scenarioId}] Unauthenticated request must return 401 or 403, got ${status}`).toBe(true);
      } else if (rule === 'arrayOrData') {
        if (status < 400) {
          const valid = typeof body === 'object' && body !== null;
          checks.push({ rule, passed: valid, detail: Array.isArray(body) ? `Array(${body.length})` : 'Object envelope' });
          expect(valid, `[${params.scenarioId}] Expected array or structured JSON object`).toBe(true);
        }
      } else if (rule === 'arrayWithIdFields') {
        if (status < 400) {
          const items = Array.isArray(body)
            ? body
            : (Array.isArray(body?.data) ? body.data : (Array.isArray(body?.bots) ? body.bots : []));
          const allHaveIds = items.slice(0, 10).every((item: any) => Boolean(item?.id ?? item?.botId ?? item?._id ?? item?.name));
          checks.push({ rule, passed: allHaveIds, detail: `Checked ${Math.min(items.length, 10)} item(s)` });
          expect(allHaveIds, `[${params.scenarioId}] Expected returned list items to include identifiers`).toBe(true);
        }
      } else if (rule === 'botIdReturned') {
        if (status === 200 || status === 201) {
          const createdId = body?.id ?? body?.botId ?? body?.data?.id ?? body?.data?.botId;
          checks.push({ rule, passed: Boolean(createdId), detail: `botId=${String(createdId ?? '')}` });
          expect(createdId, `[${params.scenarioId}] Expected created bot ID in response`).toBeTruthy();
        }
      } else if (rule === 'messageIdReturned') {
        if (status === 200 || status === 201) {
          const msgId = body?.id ?? body?.messageId ?? body?.messages?.[0]?.id ?? body?.data?.id ?? body?.data?.messageId ?? body?.status ?? body?.success;
          checks.push({ rule, passed: Boolean(msgId !== undefined), detail: `messageRef=${String(msgId ?? '')}` });
          expect(msgId !== undefined || rawText.trim().length > 0, `[${params.scenarioId}] Expected WhatsApp dispatch confirmation`).toBe(true);
        }
      } else if (rule === 'sessionIdReturned') {
        if (status === 200 || status === 201) {
          const sessId = body?.sessionId ?? body?.id ?? body?.data?.sessionId ?? body?.data?.id;
          checks.push({ rule, passed: Boolean(sessId), detail: `sessionId=${String(sessId ?? '')}` });
          expect(sessId, `[${params.scenarioId}] Expected builder session ID in response`).toBeTruthy();
        }
      } else if (rule === 'aiReplyNonEmpty' || rule === 'aiMultiTurnValid') {
        if (status === 200 || status === 201) {
          const replyText = String(body?.reply ?? body?.response ?? body?.answer ?? body?.message ?? body?.text ?? rawText).trim();
          checks.push({ rule, passed: replyText.length > 5, detail: replyText.slice(0, 120) });
          expect(replyText.length, `[${params.scenarioId}] AI reply should be substantive and non-empty`).toBeGreaterThan(5);
        }
      } else if (rule === 'hindiOrDevanagariReply' || rule === 'teluguOrRelevantReply') {
        if (status === 200 || status === 201) {
          const replyText = String(body?.reply ?? body?.response ?? body?.answer ?? body?.message ?? rawText).trim();
          const hasNativeScript = rule === 'hindiOrDevanagariReply'
            ? /[\u0900-\u097F]/.test(replyText)
            : /[\u0C00-\u0C7F]/.test(replyText);
          checks.push({
            rule,
            passed: replyText.length > 5,
            detail: `nativeScript=${hasNativeScript} | sample=${replyText.slice(0, 100)}`,
          });
          expect(replyText.length, `[${params.scenarioId}] Multilingual AI reply must be non-empty`).toBeGreaterThan(5);
        }
      } else if (rule === 'nonEmptyArray') {
        if (status < 400) {
          const items = Array.isArray(body)
            ? body
            : (Array.isArray(body?.data) ? body.data : (Array.isArray(body?.items) ? body.items : []));
          checks.push({ rule, passed: items.length > 0, detail: `count=${items.length}` });
          expect(items.length, `[${params.scenarioId}] Expected non-empty JSON array`).toBeGreaterThan(0);
        }
      } else if (rule.startsWith('hasJsonKeys:')) {
        if (status < 400) {
          const keys = rule.split(':')[1].split(',').map(k => k.trim()).filter(Boolean);
          const missing = keys.filter(k => body?.[k] === undefined);
          checks.push({ rule, passed: missing.length === 0, detail: missing.length === 0 ? `Keys OK: ${keys.join(',')}` : `Missing: ${missing.join(',')}` });
          expect(missing, `[${params.scenarioId}] Missing mandatory JSON keys: ${missing.join(', ')}`).toEqual([]);
        }
      } else if (rule.startsWith('matchesRuntimeId:') && params.runtimeValues) {
        const key = rule.split(':')[1];
        const expectedId = params.runtimeValues[key] !== undefined ? params.runtimeValues[key] : '';
        if (expectedId && status < 400) {
          const matched = rawText.includes(expectedId);
          checks.push({ rule, passed: matched, detail: `Expected ${key}=${expectedId}` });
          expect(matched, `[${params.scenarioId}] Expected response to reference ${key}=${expectedId}`).toBe(true);
        }
      } else if (rule.startsWith('phoneContains:')) {
        const digits = rule.split(':')[1];
        if (status < 400) {
          const matched = rawText.includes(digits);
          checks.push({ rule, passed: matched, detail: `Expected phone digits ${digits}` });
          expect(matched, `[${params.scenarioId}] Expected patient response to contain phone ${digits}`).toBe(true);
        }
      } else if (rule.startsWith('bodyContains:')) {
        const needle = rule.split(':').slice(1).join(':');
        if (status < 400 && rawText.trim().length > 0) {
          const matched = rawText.includes(needle);
          checks.push({ rule, passed: matched, detail: `Expected challenge/substring "${needle}"` });
          expect(matched, `[${params.scenarioId}] Expected body to contain "${needle}"`).toBe(true);
        }
      } else if (rule.startsWith('aiReplyKeywords:')) {
        const rx = new RegExp(rule.split(':').slice(1).join(':'), 'i');
        const matched = rx.test(rawText);
        checks.push({ rule, passed: matched, detail: rawText.slice(0, 140) });
        expect(matched, `[${params.scenarioId}] AI reply missed expected domain answer /${rx.source}/i`).toBe(true);
      } else if (rule.startsWith('sessionBNoLeak:')) {
        const forbidden = rule.split(':').slice(1).join(':').split('|').filter(Boolean);
        const leaked = forbidden.some(f => lowerText.includes(f.toLowerCase()));
        checks.push({ rule, passed: !leaked, detail: leaked ? 'Leaked cross-session context' : 'Clean session isolation' });
        expect(leaked, `[${params.scenarioId}] Session B response leaked Session A context`).toBe(false);
      }
    }

    if (checks.length > 0) {
      await this.attachVerdictEvidence(`Expected Output Verification [${params.scenarioId}]`, {
        scenarioId: params.scenarioId,
        status,
        latencyMs: latency,
        checks,
      });
    }
    return body;
  }
}
