/**
 * @file ConsoleStepReporter.ts
 * @description
 * Custom Playwright Console Step and Diagnostic Defect Reporter for AWH Hospital Automation.
 *
 * Responsibilities:
 * - Intercept Playwright lifecycle events (`onBegin`, `onTestBegin`, `onStepBegin`, `onStepEnd`, `onTestEnd`, `onEnd`)
 * - Display clear, enterprise medical hospital logo & execution header banner
 * - Format realtime test execution steps with clear terminal indicators (▶, ✅, ❌) and duration
 * - Record every executed loop and test flow as an individual test case
 * - Output a complete Test Cases Execution Summary Table in the console at the end of the run
 * - Automatically generate copy-pasteable JIRA defect summaries upon test or step failure
 */

import { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult, TestStep } from '@playwright/test/reporter';

interface ExecutedTestCaseRecord {
  index: number;
  scenarioId: string;
  title: string;
  suite: string;
  durationMs: number;
  durationStr: string;
  status: 'PASSED' | 'FAILED' | 'DEFECT' | 'SKIPPED';
  errorMessage?: string;
}

export default class ConsoleStepReporter implements Reporter {
  private executedCases: ExecutedTestCaseRecord[] = [];
  private stepCounter = 1;
  private currentSuite = 'E2E Booking Suite';
  private lastErrorIndex = 0;
  private totalStepsCount = 0;
  private passedStepsCount = 0;
  private failedStepsCount = 0;

  /**
   * Called once before runner begins executing tests.
   */
  onBegin(config: FullConfig, suite: Suite): void {
    console.log(`\n` +
      `╔════════════════════════════════════════════════════════════════════════════════════╗\n` +
      `║   🏥  AWH HOSPITAL AUTOMATION TEST SUITE                                           ║\n` +
      `║   ✨  Enterprise Clinical Appointment Booking Verification Platform                 ║\n` +
      `║   🌐  Target Portal: https://awh-website-booking-form.vercel.app/                  ║\n` +
      `╚════════════════════════════════════════════════════════════════════════════════════╝\n`
    );
  }

  /**
   * Called when a test begins execution.
   */
  onTestBegin(test: TestCase, result: TestResult): void {
    this.currentSuite = test.parent?.title || 'E2E Suite';
    this.lastErrorIndex = 0;
    console.log(`\n================================================================================`);
    console.log(`🧪 TEST EXECUTION: ${test.title}`);
    console.log(`================================================================================`);
  }

  /**
   * Called when a test step begins execution.
   */
  onStepBegin(test: TestCase, result: TestResult, step: TestStep): void {
    if (step.category === 'test.step') {
      const isInternalAction = /^(Entering |Clicking |Selecting |Waiting |Navigating |Hovering |Clearing )/i.test(step.title);
      if (!isInternalAction) {
        console.log(`\n  ▶ ${step.title}`);
      }
    }
  }

  /**
   * Called when a test step completes execution.
   */
  onStepEnd(test: TestCase, result: TestResult, step: TestStep): void {
    if (step.category === 'test.step') {
      this.totalStepsCount++;
      if (step.error) this.failedStepsCount++;
      else this.passedStepsCount++;

      const durationSec = (step.duration / 1000).toFixed(2);
      const title = step.title || '';

      // Skip low-level POM driver actions so they never pollute the test case summary
      const isInternalAction = /^(Entering |Clicking |Selecting |Waiting |Navigating |Hovering |Clearing )/i.test(title);
      if (isInternalAction) {
        return;
      }

      // Only track high-level test steps (e.g. "Step 1: ...", or steps containing explicit [TC-...])
      const isHighLevelStep = /^Step \d+/i.test(title) || /\[(TC-[A-Z0-9-]+|SM-[0-9]+|EP-[0-9]+|WA-[0-9]+|CHAT-[0-9]+)\]/i.test(title);
      if (!isHighLevelStep) {
        return;
      }

      const currentErrors = result.errors || [];
      let isFailed = !!step.error;
      let errorMsg = step.error?.message;

      if (!isFailed && currentErrors.length > this.lastErrorIndex) {
        // Soft assertion or runtime error was recorded during this step
        const newErr = currentErrors[currentErrors.length - 1];
        isFailed = true;
        errorMsg = newErr?.message || 'Soft assertion failure';
      }
      this.lastErrorIndex = currentErrors.length;

      const status: 'PASSED' | 'FAILED' | 'DEFECT' = isFailed ? 'FAILED' : 'PASSED';

      // Extract Scenario ID if present in brackets (e.g. [TC-NP-006-PKG-LOAD])
      const match = step.title.match(/\[(TC-[A-Z0-9-]+|SM-[0-9]+|EP-[0-9]+|WA-[0-9]+|CHAT-[0-9]+)\]/i);
      const testMatch = test.title.match(/\[(TC-[A-Z0-9-]+|SM-[0-9]+|EP-[0-9]+|WA-[0-9]+|CHAT-[0-9]+)\]/i);
      const scenarioId = match ? match[1] : (testMatch ? testMatch[1] : `STEP-${this.stepCounter}`);

      this.executedCases.push({
        index: this.stepCounter++,
        scenarioId,
        title: step.title,
        suite: this.currentSuite,
        durationMs: step.duration,
        durationStr: `${durationSec}s`,
        status,
        errorMessage: errorMsg
      });

      if (isFailed) {
        console.error(`  ❌ FAILED / DEFECT: ${step.title} (${durationSec}s)`);
        if (errorMsg) {
          console.error(`     ↳ Error: ${errorMsg.split('\n')[0]}`);
        }
      } else {
        console.log(`  ✅ PASSED: ${step.title} (${durationSec}s)`);
      }
    }
  }

  /**
   * Called when a test finishes execution.
   */
  onTestEnd(test: TestCase, result: TestResult): void {
    const totalDurationSec = (result.duration / 1000).toFixed(2);
    const title = test.title || '';

    // If no child steps were recorded for this standalone test (e.g. format validation specs),
    // record the test itself as the executed test case
    const match = title.match(/\[(TC-[A-Z0-9-]+|SM-[0-9]+|EP-[0-9]+|WA-[0-9]+|CHAT-[0-9]+)\]/i);
    const scenarioId = match ? match[1] : `TC-${this.stepCounter}`;
    const hadChildSteps = this.executedCases.some(c => c.scenarioId === scenarioId || (match && c.title.includes(match[1])));

    if (!hadChildSteps) {
      const isFailed = result.status === 'failed' || result.status === 'timedOut' || (result.errors && result.errors.length > 0);
      const errorMsg = result.errors?.[0]?.message || result.error?.message;
      this.executedCases.push({
        index: this.stepCounter++,
        scenarioId,
        title: title,
        suite: this.currentSuite,
        durationMs: result.duration,
        durationStr: `${totalDurationSec}s`,
        status: isFailed ? 'FAILED' : 'PASSED',
        errorMessage: errorMsg
      });
    }

    if (result.status === 'passed') {
      console.log(`\n  🎉 TEST RESULT: PASSED [${test.title}] (${totalDurationSec}s)\n`);
    } else if (result.status === 'failed' || result.status === 'timedOut') {
      const errorMsg = result.error?.message || 'No error message provided';
      const testSteps = (result.steps || []).filter(s => s.category === 'test.step');

      console.error(`\n================================================================================`);
      console.error(`🐞 JIRA DEFECT REPORT`);
      console.error(`================================================================================`);
      console.error(`Issue Type: Bug`);
      console.error(`Summary: Application / Assertion Failure in ${test.title}`);
      console.error(`\nSteps to Reproduce:`);
      if (testSteps.length > 0) {
        testSteps.forEach((s, idx) => {
          const statusIcon = s.error ? '❌ FAILED:' : '✅';
          console.error(`  ${idx + 1}. ${statusIcon} ${s.title}`);
        });
      } else {
        console.error(`  1. Execute ${test.title}`);
      }

      console.error(`\nExact Error Details:`);
      console.error(errorMsg.split('\n')[0]);
      console.error(`================================================================================\n`);
    }
  }

  /**
   * Called when all test suites have completed execution.
   */
  async onEnd(result: FullResult): Promise<void> {
    const totalExecuted = this.executedCases.length;
    const passedCount = this.executedCases.filter(c => c.status === 'PASSED').length;
    const failedCount = this.executedCases.filter(c => c.status === 'FAILED' || c.status === 'DEFECT').length;
    const testCasePassRate = totalExecuted > 0 ? ((passedCount / totalExecuted) * 100).toFixed(1) : '100.0';

    const stepPassRate = this.totalStepsCount > 0 ? ((this.passedStepsCount / this.totalStepsCount) * 100).toFixed(1) : '100.0';

    if (totalExecuted > 0) {
      console.log(`\n` +
        `╔════════════════════════════════════════════════════════════════════════════════════╗\n` +
        `║  📊  ALL EXECUTED TEST CASES & SCENARIOS BREAKDOWN (${totalExecuted} Scenarios)                ║\n` +
        `╠════════════════════════════════════════════════════════════════════════════════════╣\n`
      );

      this.executedCases.forEach(tc => {
        const icon = tc.status === 'PASSED' ? '✅ PASS' : '❌ FAIL / DEFECT';
        const paddedId = tc.scenarioId.padEnd(20, ' ');
        const cleanTitle = tc.title.length > 45 ? tc.title.substring(0, 42) + '...' : tc.title.padEnd(45, ' ');
        console.log(`  ${String(tc.index).padStart(2, ' ')}. [${paddedId}] | ${cleanTitle} | ${tc.durationStr.padStart(6, ' ')} | ${icon}`);
      });

      console.log(`\n` +
        `╠════════════════════════════════════════════════════════════════════════════════════╣\n` +
        `║  🎯  TEST CASE SUMMARY (EXECUTIVE PRIMARY METRIC)                                   ║\n` +
        `║  Total Test Cases : ${String(totalExecuted).padEnd(6, ' ')} | Passed: ${String(passedCount).padEnd(6, ' ')} | Defects: ${String(failedCount).padEnd(6, ' ')}             ║\n` +
        `║  ⭐️ TEST-CASE PASS RATE : ${testCasePassRate}% (Source of Truth)                             ║\n` +
        `╠════════════════════════════════════════════════════════════════════════════════════╣\n` +
        `║  📋  STEP EXECUTION SUMMARY                                                        ║\n` +
        `║  Total Steps      : ${String(this.totalStepsCount).padEnd(6, ' ')} | Passed: ${String(this.passedStepsCount).padEnd(6, ' ')} | Failed: ${String(this.failedStepsCount).padEnd(6, ' ')}              ║\n` +
        `║  ↳ Step Pass Rate : ${stepPassRate}%                                                        ║\n` +
        `╚════════════════════════════════════════════════════════════════════════════════════╝\n`
      );
    }

    console.log(`🏁 Test Execution Finished with overall runner status: ${result.status.toUpperCase()}`);
  }
}
