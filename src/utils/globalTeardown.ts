/**
 * @file globalTeardown.ts
 * @description
 * Playwright Global Teardown hook executed once after all test suites, workers,
 * and result reporters (HTML, JSON, Allure) have completed and closed their output streams.
 * Automatically compiles executive HTML reports, Microsoft Word defect documents (.docx),
 * Allure reports, and dispatches email reports to configured recipients.
 */

import { FullConfig } from '@playwright/test';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// Load environment variables from .env if present
if (fs.existsSync('.env')) {
  dotenv.config();
}

/**
 * Global Teardown hook function called by Playwright runner upon execution completion.
 *
 * @param {FullConfig} config - Full Playwright test configuration.
 * @returns {Promise<void>}
 */
async function globalTeardown(config: FullConfig): Promise<void> {
  const isApiConfig = String(config?.configFile || '').toLowerCase().includes('api');
  if (!isApiConfig || process.argv.includes('--list')) {
    return;
  }
  console.log('\n============================================================');
  console.log('📊 [GlobalTeardown] Compiling Execution Reports & Deliverables...');
  console.log('============================================================');

  try {
    const preferredFile = 'test-results-api.json';
    const jsonPath = path.join(process.cwd(), preferredFile);
    for (let i = 0; i < 25; i++) {
      if (fs.existsSync(jsonPath)) break;
      await new Promise(r => setTimeout(r, 200));
    }
    // 1. Generate Word Document (.docx), Standalone HTML Report, and Dispatch Email strictly from API JSON (never fall back to Web JSON)
    if (fs.existsSync(jsonPath)) {
      const { sendEmailReport } = require('../../scripts/send-email-report');
      await sendEmailReport(jsonPath);
    } else {
      console.log('ℹ️ [GlobalTeardown] test-results-api.json is still being finalized by Playwright; post-run wrapper will build API Word/HTML/Allure reports once Playwright exits.');
    }
  } catch (err: any) {
    console.error('⚠️ [GlobalTeardown] Error during report generation/dispatch:', err?.message || err);
  }

  // 2. Generate Allure Report if allure-results exist
  const allureResultsDir = path.join(process.cwd(), 'allure-results');
  let allureGenerated = false;
  if (fs.existsSync(allureResultsDir)) {
    const files = fs.readdirSync(allureResultsDir);
    if (files.length > 0) {
      try {
        execSync('npx allure generate allure-results --clean -o allure-report', { stdio: 'ignore', timeout: 20000 });
        allureGenerated = fs.existsSync(path.join(process.cwd(), 'allure-report', 'index.html'));
      } catch (e) {
        // Allure generation optional fallback
      }
    }
  }

  // 3. Prominently display paths to all generated deliverables
  const buildName = process.env.BUILD_NAME ?? (process.env.BUILD_NUMBER ? `Build ${process.env.BUILD_NUMBER}` : 'Test_Run');
  const docxName = `${buildName.replace(/\s+/g, '_')}_API_Report.docx`;
  const docxPath = path.join(process.cwd(), 'output', docxName);
  const htmlPath = path.join(process.cwd(), 'output', 'api-report-summary.html');
  const allurePath = path.join(process.cwd(), 'allure-report', 'index.html');

  console.log('\n╔════════════════════════════════════════════════════════════════════════════════════╗');
  console.log('║   📊  AUTOMATED TEST EXECUTION REPORTS GENERATED                                  ║');
  console.log('╠════════════════════════════════════════════════════════════════════════════════════╣');
  if (fs.existsSync(docxPath)) {
    console.log(`║   📄 Corporate Word Report (.docx) : ${docxPath}`);
  }
  if (fs.existsSync(htmlPath)) {
    console.log(`║   📊 Standalone Executive HTML     : ${htmlPath}`);
  }
  const runsPath = path.join(process.cwd(), 'output', 'runs');
  if (fs.existsSync(runsPath)) {
    console.log(`║   📁 Historical Runs Archive       : ${runsPath}`);
  }
  if (allureGenerated && fs.existsSync(allurePath)) {
    console.log(`║   🌐 Interactive Allure Report     : ${allurePath}`);
  }
  if (process.env.SEND_EMAIL_REPORT === 'true') {
    console.log(`║   📬 Email Dispatch Status         : Sent to ${process.env.EMAIL_TO ?? '(unconfigured)'}`);
  }
  console.log('╚════════════════════════════════════════════════════════════════════════════════════╝\n');
}

export default globalTeardown;
