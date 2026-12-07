/**
 * @file playwright.api.config.ts
 * @description
 * Dedicated Configuration Specification for Backend API Automation Testing.
 * Exclusively executes API test suites under `src/tests/api`.
 */

import { defineConfig } from '@playwright/test';
import dotenv from 'dotenv';
import fs from 'fs';

if (fs.existsSync('.env')) {
  dotenv.config();
}

export default defineConfig({
  testDir: './src/tests/api',
  globalTeardown: './src/utils/globalTeardown.ts',
  timeout: 60000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  expect: {
    timeout: 10000
  },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report/api', open: 'never' }],
    ['json', { outputFile: 'test-results-api.json' }],
    ['allure-playwright', { detail: true, suiteTitle: true }],
    ['./src/utils/ConsoleStepReporter.ts']
  ],
  use: {
    headless: true,
    ignoreHTTPSErrors: true,
    trace: 'off',
  },
  projects: [
    {
      name: 'api-automation',
      testDir: './src/tests/api',
    }
  ],
});

