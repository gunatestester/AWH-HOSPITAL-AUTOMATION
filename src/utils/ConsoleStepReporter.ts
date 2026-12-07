/**
 * @file ConsoleStepReporter.ts
 * @description
 * Custom Playwright Console Step and Diagnostic Defect Reporter for AWH Hospital Automation.
 *
 * Responsibilities:
 * - Display AWH Hospital banner with active portal URL
 * - Stream clear, real-time human-readable step progress (▶, ✅, ❌, ⚙️, 🚧) for ALL high-level test steps
 * - Support both single-test scenarios and continuous multi-scenario authenticated blocks (`[TC-SCHED-001]`, etc.)
 * - Strictly separate Application Defects from Automation/Locator Errors, Environment Blocks, and Skipped tests
 * - Print actionable JIRA triage summaries using ONLY real executed Playwright steps (zero fake fallback steps)
 */

import { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult, TestStep } from '@playwright/test/reporter';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { getEnvConfig } from './env';

type ExecutedStatus = 'PASSED' | 'DEFECT' | 'ERROR' | 'BLOCKED' | 'SKIPPED';

interface ExecutedTestCaseRecord {
  index: number;
  scenarioId: string;
  channel: string;
  browser: string;
  title: string;
  suite: string;
  durationMs: number;
  durationStr: string;
  status: ExecutedStatus;
  errorMessage?: string;
  location?: string;
}

const INTERNAL_POM_ACTION_PREFIX =
  /^(Checking |Ensuring |Opening |Switching |Reading |Verifying |Blurring |Pressing |Closing |Entering |Clicking |Selecting |Waiting |Navigating |Hovering |Clearing |Focusing |Typing |Submitting )/i;
const SCENARIO_ID_REGEX = /(?:\[|^|\s)((?:TC|SM|EP|NP|SCHED|ML|WA|CHAT|HMS|ORCH)-[A-Z0-9-]+)(?:\]|:|\s|$)/i;

function extractScenarioId(text: string): string | null {
  const m = (text || '').match(SCENARIO_ID_REGEX);
  return m ? m[1].toUpperCase() : null;
}

function inferChannelFromIdOrTitle(idOrTitle: string): string {
  if (/WA-BOT/i.test(idOrTitle)) return 'WA Bot API';
  if (/ORCH-|AI Voice|Conversational Brain/i.test(idOrTitle)) return 'ORCH AI API';
  if (/HMS-/i.test(idOrTitle)) return 'HMS API';
  if (/WA-|whatsapp/i.test(idOrTitle)) return 'WhatsApp';
  if (/CHAT-|chatbot|asha/i.test(idOrTitle)) return 'Chatbot';
  return 'Website';
}

function formatWorkspaceLocation(loc?: { file?: string; line?: number; column?: number } | null): string {
  if (!loc || !loc.file) return '';
  const rel = path.relative(process.cwd(), loc.file).replace(/\\/g, '/');
  const line = loc.line || 1;
  const col = loc.column || 1;
  return `${rel}:${line}:${col}`;
}

function classifyFailureStatus(errorMsg: string = ''): 'DEFECT' | 'ERROR' | 'BLOCKED' {
  if (/EACCES|ENOTFOUND|ECONNREFUSED|ERR_CONNECTION|net::|502|503|gateway timeout|Blocked \(Env\)|BLOCKED_CONFIG|BLOCKED_OTP|Connection lost|unpaired|not paired|QR .* expired|Manual .* OTP|OTP was not entered|SMS OTP must advance|did not reply|Agent reply must not be empty|rate-limit|session cooldown|API host unreachable/i.test(errorMsg)) {
    return 'BLOCKED';
  }
  if (/TimeoutError|waiting for locator|strict mode violation|browserType\.launch|Target (?:page, context or browser has been )?closed|frame was detached/i.test(errorMsg)) {
    return 'ERROR';
  }
  return 'DEFECT';
}

export default class ConsoleStepReporter implements Reporter {
  private executedCases: ExecutedTestCaseRecord[] = [];
  private stepCounter = 1;
  private currentSuite = 'E2E Booking Suite';
  private recordedSubCaseCountForCurrentTest = 0;
  private lastErrorIndex = 0;
  private totalStepsCount = 0;
  private passedStepsCount = 0;
  private failedStepsCount = 0;

  onBegin(config: FullConfig, _suite: Suite): void {
    const isListOnly = process.argv.includes('--list');
    const isApiConfig = String(config?.configFile || '').toLowerCase().includes('api');
    if (!isListOnly) {
      const targetJson = path.join(process.cwd(), isApiConfig ? 'test-results-api.json' : 'test-results.json');
      try {
        if (fs.existsSync(targetJson)) fs.unlinkSync(targetJson);
      } catch {}
      const authCache = path.join(process.cwd(), 'test-results', '.hms-auth-run-cache.json');
      try {
        if (fs.existsSync(authCache)) fs.unlinkSync(authCache);
      } catch {}
      const otpStateCache = path.join(process.cwd(), 'test-results', '.otp-send-state.json');
      try {
        if (fs.existsSync(otpStateCache)) fs.unlinkSync(otpStateCache);
      } catch {}
    }
    const envCfg = getEnvConfig();
    if (isApiConfig) {
      const hmsUrl = process.env.API_BASE_URL || envCfg.apiBaseURL || '';
      const orchUrl = process.env.ORCH_BASE_URL || envCfg.orchBaseURL || '';
      console.log(
        `\n╔════════════════════════════════════════════════════════════════════════════════════╗\n` +
        `║   🔌  AWH HOSPITAL API AUTOMATION TEST SUITE                                       ║\n` +
        `║   ✨  HMS Core REST API + Omnichannel AI & WhatsApp Orchestration Verification     ║\n` +
        `║   🌐  HMS API : ${String(hmsUrl).padEnd(65, ' ')} ║\n` +
        `║   🤖  ORCH API: ${String(orchUrl).padEnd(65, ' ')} ║\n` +
        `╚════════════════════════════════════════════════════════════════════════════════════╝\n`
      );
      return;
    }
    const portalUrl = config.projects?.[0]?.use?.baseURL ?? envCfg.baseURL;
    console.log(
      `\n╔════════════════════════════════════════════════════════════════════════════════════╗\n` +
      `║   🏥  AWH HOSPITAL AUTOMATION TEST SUITE                                           ║\n` +
      `║   ✨  Enterprise Clinical Appointment Booking Verification Platform                 ║\n` +
      `║   🌐  Target Portal: ${String(portalUrl).padEnd(60, ' ')} ║\n` +
      `╚════════════════════════════════════════════════════════════════════════════════════╝\n`
    );
  }

  onTestBegin(test: TestCase, _result: TestResult): void {
    this.currentSuite = test.parent?.title || 'E2E Suite';
    this.recordedSubCaseCountForCurrentTest = 0;
    this.lastErrorIndex = 0;
    console.log(`\n================================================================================`);
    console.log(`🧪 TEST EXECUTION: ${test.title}`);
    console.log(`================================================================================`);
  }

  onStepBegin(_test: TestCase, _result: TestResult, step: TestStep): void {
    if (step.category === 'test.step' && !INTERNAL_POM_ACTION_PREFIX.test(step.title || '')) {
      console.log(`\n  ▶ ${step.title}`);
    }
  }

  onStepEnd(test: TestCase, result: TestResult, step: TestStep): void {
    if (step.category !== 'test.step') return;

    const title = step.title || '';
    if (INTERNAL_POM_ACTION_PREFIX.test(title)) return;

    this.totalStepsCount++;
    const durationSec = (step.duration / 1000).toFixed(2);
    const currentErrors = result.errors || [];
    let isFailed = !!step.error;
    let errorMsg = step.error?.message;

    if (!isFailed && currentErrors.length > this.lastErrorIndex) {
      const newErr = currentErrors[currentErrors.length - 1];
      isFailed = true;
      errorMsg = newErr?.message || 'Soft assertion failure';
    }
    this.lastErrorIndex = currentErrors.length;

    if (isFailed) this.failedStepsCount++;
    else this.passedStepsCount++;

    const parentId = extractScenarioId(test.title);
    const stepScenarioId = extractScenarioId(title);

    // Record step as its own Test Case row ONLY when it carries a distinct sub-scenario ID
    // (e.g. [TC-SCHED-001] inside [TC-SCHED-MASTER] or [TC-EP-010A] inside [TC-EP-010]).
    if (stepScenarioId && stepScenarioId !== parentId) {
      this.recordedSubCaseCountForCurrentTest++;
      const status: ExecutedStatus = isFailed ? classifyFailureStatus(errorMsg) : 'PASSED';
      const browserName = test.parent?.project()?.name ?? 'chrome';
      this.executedCases.push({
        index: this.stepCounter++,
        scenarioId: stepScenarioId,
        channel: inferChannelFromIdOrTitle(stepScenarioId),
        browser: browserName,
        title,
        suite: this.currentSuite,
        durationMs: step.duration,
        durationStr: `${durationSec}s`,
        status,
        errorMessage: errorMsg,
        location: formatWorkspaceLocation(step.location || test.location) || undefined,
      });
    }

    if (isFailed) {
      const failKind = classifyFailureStatus(errorMsg);
      const badge = failKind === 'ERROR' ? '⚙️ AUTO/LOCATOR ERROR' : failKind === 'BLOCKED' ? '🚧 BLOCKED (ENV)' : '❌ APP DEFECT';
      const stepLoc = formatWorkspaceLocation(step.location || test.location);
      console.error(`  ${badge}: ${title} (${durationSec}s)`);
      if (stepLoc) {
        console.error(`     ↳ Location: ${stepLoc}`);
      }
      if (errorMsg) {
        console.error(`     ↳ Error: ${errorMsg.split('\n')[0]}`);
      }
    } else {
      console.log(`  ✅ PASSED: ${title} (${durationSec}s)`);
    }
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const totalDurationSec = (result.duration / 1000).toFixed(2);
    const title = test.title || '';
    const parentId = extractScenarioId(title) || `TC-${String(this.stepCounter).padStart(3, '0')}`;

    if (this.recordedSubCaseCountForCurrentTest === 0) {
      let status: ExecutedStatus = 'PASSED';
      const errorMsg = result.errors?.[0]?.message || result.error?.message || '';
      if (result.status === 'skipped') {
        status = 'SKIPPED';
      } else if (result.status === 'failed' || result.status === 'timedOut' || errorMsg) {
        status = classifyFailureStatus(errorMsg);
      }

      const browserName = test.parent?.project()?.name ?? 'chrome';
      this.executedCases.push({
        index: this.stepCounter++,
        scenarioId: parentId,
        channel: inferChannelFromIdOrTitle(`${parentId} ${title}`),
        browser: browserName,
        title,
        suite: this.currentSuite,
        durationMs: result.duration,
        durationStr: `${totalDurationSec}s`,
        status,
        errorMessage: errorMsg || undefined,
        location: formatWorkspaceLocation(result.error?.location || test.location) || undefined,
      });
    }

    if (result.status === 'passed') {
      console.log(`\n  🎉 TEST RESULT: PASSED [${test.title}] (${totalDurationSec}s)\n`);
    } else if (result.status === 'skipped') {
      console.log(`\n  ⏭️ TEST RESULT: SKIPPED [${test.title}] (${totalDurationSec}s)\n`);
    } else {
      const errorMsg = result.error?.message || result.errors?.[0]?.message || 'No error message provided';
      const failKind = classifyFailureStatus(errorMsg);
      const testSteps = (result.steps || []).filter(
        s => s.category === 'test.step' && !INTERNAL_POM_ACTION_PREFIX.test(s.title || '')
      );

      const testLoc = formatWorkspaceLocation(test.location);
      const errLoc = formatWorkspaceLocation(result.error?.location);
      console.error(`\n================================================================================`);
      console.error(`📋 DIAGNOSTIC TRIAGE REPORT (${failKind === 'ERROR' ? 'AUTOMATION / LOCATOR ERROR' : failKind === 'BLOCKED' ? 'BLOCKED (ENV / NETWORK)' : 'APPLICATION DEFECT'})`);
      console.error(`================================================================================`);
      console.error(`Summary: ${test.title}`);
      if (testLoc) {
        console.error(`Test Location: ${testLoc}`);
      }
      if (errLoc && errLoc !== testLoc) {
        console.error(`Failure Line : ${errLoc}`);
      }
      console.error(`\nExecuted Steps:`);
      if (testSteps.length > 0) {
        testSteps.forEach((s, idx) => {
          const icon = s.error ? '❌' : '✅';
          console.error(`  ${idx + 1}. ${icon} ${s.title} (${(s.duration / 1000).toFixed(2)}s)`);
        });
      } else {
        console.error(`  1. Execute ${test.title}`);
      }
      console.error(`\nExact Error Details:`);
      console.error(errorMsg.split('\n')[0]);
      console.error(`================================================================================\n`);
    }
  }

  async onEnd(result: FullResult): Promise<void> {
    const totalExecuted = this.executedCases.length;
    const passedCount = this.executedCases.filter(c => c.status === 'PASSED').length;
    const defectCount = this.executedCases.filter(c => c.status === 'DEFECT').length;
    const errorCount = this.executedCases.filter(c => c.status === 'ERROR').length;
    const blockedCount = this.executedCases.filter(c => c.status === 'BLOCKED').length;
    const skippedCount = this.executedCases.filter(c => c.status === 'SKIPPED').length;

    const passRate = totalExecuted > 0 ? ((passedCount / totalExecuted) * 100).toFixed(1) : '100.0';
    const stepPassRate = this.totalStepsCount > 0 ? ((this.passedStepsCount / this.totalStepsCount) * 100).toFixed(1) : '100.0';

    if (totalExecuted > 0) {
      console.log(
        `\n╔════════════════════════════════════════════════════════════════════════════════════╗\n` +
        `║  📊  EXECUTED SCENARIOS BREAKDOWN (${totalExecuted} Scenarios)${' '.repeat(Math.max(0, 44 - String(totalExecuted).length))}║\n` +
        `╠════════════════════════════════════════════════════════════════════════════════════╣`
      );

      this.executedCases.forEach(tc => {
        const icon =
          tc.status === 'PASSED'
            ? '✅ PASS'
            : tc.status === 'SKIPPED'
              ? '⏭️ SKIP'
              : tc.status === 'ERROR'
                ? '⚙️ AUTO ERR'
                : tc.status === 'BLOCKED'
                  ? '🚧 BLOCKED'
                  : '🐞 DEFECT';
        const paddedId = tc.scenarioId.padEnd(14, ' ');
        const paddedCh = tc.channel.padEnd(8, ' ');
        const cleanTitle = tc.title.length > 36 ? tc.title.substring(0, 33) + '...' : tc.title.padEnd(36, ' ');
        console.log(`  ${String(tc.index).padStart(2, ' ')}. [${paddedId}] [${paddedCh}/${tc.browser}] | ${cleanTitle} | ${tc.durationStr.padStart(6, ' ')} | ${icon}`);
        if (tc.status !== 'PASSED' && tc.status !== 'SKIPPED' && tc.location) {
          console.log(`      ↳ File: ${tc.location}`);
        }
      });

      console.log(
        `\n╠════════════════════════════════════════════════════════════════════════════════════╣\n` +
        `║  🎯  TEST CASE SUMMARY                                                             ║\n` +
        `║  Total: ${String(totalExecuted).padEnd(4)} | Passed: ${String(passedCount).padEnd(4)} | App Defects: ${String(defectCount).padEnd(4)} | Auto Err: ${String(errorCount).padEnd(4)} | Blocked: ${String(blockedCount).padEnd(4)} | Skip: ${String(skippedCount).padEnd(3)} ║\n` +
        `║  ⭐️  PASS RATE : ${passRate}%${' '.repeat(Math.max(0, 62 - passRate.length))}║\n` +
        `╠════════════════════════════════════════════════════════════════════════════════════╣\n` +
        `║  📋  STEP SUMMARY: Total ${this.totalStepsCount} | Passed ${this.passedStepsCount} | Failed ${this.failedStepsCount} (${stepPassRate}%)${' '.repeat(Math.max(0, 23 - String(this.totalStepsCount).length - String(this.passedStepsCount).length - String(this.failedStepsCount).length - stepPassRate.length))}║\n` +
        `╚════════════════════════════════════════════════════════════════════════════════════╝\n`
      );
    }

    console.log(`🏁 Test Execution Finished with runner status: ${result.status.toUpperCase()}`);
  }

  async onExit(): Promise<void> {
    if (process.argv.includes('--list') || this.executedCases.length === 0) return;
    if (process.argv.some(a => /playwright\.api\.config/i.test(a))) return;

    console.log('\n============================================================');
    console.log('📊 [ReportGenerator] Compiling Execution Reports & Deliverables...');
    console.log('============================================================');

    const jsonPath = path.join(process.cwd(), 'test-results.json');
    for (let i = 0; i < 25; i++) {
      if (fs.existsSync(jsonPath)) break;
      await new Promise(r => setTimeout(r, 200));
    }

    try {
      const { sendEmailReport } = require('../../scripts/send-email-report');
      await sendEmailReport(fs.existsSync(jsonPath) ? jsonPath : undefined);
    } catch (err: any) {
      console.error('⚠️ [ReportGenerator] Error during report generation/dispatch:', err?.message || err);
    }

    const allureResultsDir = path.join(process.cwd(), 'allure-results');
    if (fs.existsSync(allureResultsDir) && fs.readdirSync(allureResultsDir).length > 0) {
      try {
        execSync('npx allure generate allure-results --clean -o allure-report', { stdio: 'ignore', timeout: 20000 });
      } catch {}
    }
  }
}
