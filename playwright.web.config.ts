/**
 * @file playwright.web.config.ts
 * @description
 * Dedicated Configuration Specification for Web UI Automation Testing.
 * Exclusively executes Web browser tests under `src/tests/web`.
 */

import { defineConfig } from '@playwright/test';
import { getEnvConfig } from './src/utils/env';
import dotenv from 'dotenv';
import fs from 'fs';

if (fs.existsSync('.env')) {
  dotenv.config();
}

const config = getEnvConfig();
const isCI = !!(process.env.CI || process.env.GITHUB_ACTIONS || process.env.JENKINS_URL || process.env.GITLAB_CI);

export default defineConfig({
  testDir: './src/tests/web',
  globalTeardown: './src/utils/globalTeardown.ts',
  timeout: 300000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  expect: {
    timeout: 8000
  },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report/web', open: 'never' }],
    ['json', { outputFile: 'test-results-web.json' }],
    ['allure-playwright', { detail: true, suiteTitle: true }],
    ['./src/utils/ConsoleStepReporter.ts']
  ],
  use: {
    baseURL: config.baseURL,
    actionTimeout: 10000,
    navigationTimeout: 60000,
    trace: 'on',
    screenshot: 'on',
    video: 'on',
    ...((!isCI && (fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') || 
                  fs.existsSync('C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe') || 
                  fs.existsSync(`${process.env.LOCALAPPDATA || ''}\\Google\\Chrome\\Application\\chrome.exe`))) ? { channel: 'chrome' } : {}),
    browserName: 'chromium',
    headless: false,
    viewport: null,
    launchOptions: {
      args: ['--start-maximized', '--force-prefers-reduced-motion'],
      slowMo: 600,
    },
    ignoreHTTPSErrors: true,
  },
  projects: [
    {
      name: 'web-automation',
      testDir: './src/tests/web',
    }
  ],
});

