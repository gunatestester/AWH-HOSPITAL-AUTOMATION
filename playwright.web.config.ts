/**
 * @file playwright.web.config.ts
 * @description
 * Dedicated Configuration Specification for Web UI Automation Testing.
 * Exclusively executes Web browser tests under `src/tests/web`.
 */

import { defineConfig, devices } from '@playwright/test';
import { getEnvConfig } from './src/utils/env';
import dotenv from 'dotenv';
import fs from 'fs';

if (fs.existsSync('.env')) {
  dotenv.config();
}

const config = getEnvConfig();
const isCI = !!(process.env.CI || process.env.GITHUB_ACTIONS || process.env.JENKINS_URL || process.env.GITLAB_CI);

// ============================================================================
// CLIENT EXECUTION MODES: SPEED & SCREEN VIEWPORT OPTIONS
// ============================================================================
// 1. EXECUTION SPEED OPTIONS (process.env.EXECUTION_SPEED):
//    - "fast"   : slowMo = 0ms     (Maximum speed for fast regression & CI pipelines)
//    - "medium" : slowMo = 300ms   (Moderate pacing for standard QA inspection)
//    - "slow"   : slowMo = 600ms   (Recommended default: Relaxed pacing for manual OTP & client demos)
//    - Custom   : slowMo = <ms>    (e.g., EXECUTION_SPEED=1000 for 1-second delay between steps)
//
// 2. WINDOW SIZE / VIEWPORT OPTIONS (process.env.WINDOW_SIZE):
//    - "full"   : 100% Full Screen Maximized (viewport: null, --start-maximized, no letterbox/blink)
//    - "medium" : 1280 x 720 Standard Desktop HD resolution
//    - "small"  : 1024 x 768 Compact Desktop resolution
// ============================================================================

const speedOption = (process.env.EXECUTION_SPEED || 'slow').toLowerCase();
const resolvedSlowMo = 
  speedOption === 'fast' ? 0 : 
  speedOption === 'medium' ? 300 : 
  speedOption === 'slow' ? 600 : 
  !isNaN(Number(speedOption)) ? Number(speedOption) : 600;

const windowOption = (process.env.WINDOW_SIZE || 'full').toLowerCase();
const resolvedViewport = 
  windowOption === 'small' ? { width: 1024, height: 768 } : 
  windowOption === 'medium' ? { width: 1280, height: 720 } : 
  null; // 'full' uses null viewport to maximize naturally without blink

const resolvedLaunchArgs = 
  windowOption === 'full' 
    ? ['--start-maximized', '--window-position=0,0', '--force-prefers-reduced-motion', '--no-first-run', '--no-default-browser-check'] 
    : ['--force-prefers-reduced-motion'];

const chromeChannelIfAvailable =
  !isCI &&
  (fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') ||
    fs.existsSync('C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe') ||
    fs.existsSync(`${process.env.LOCALAPPDATA || ''}\\Google\\Chrome\\Application\\chrome.exe`))
    ? { channel: 'chrome' as const }
    : {};

const crossBrowserViewport = resolvedViewport ?? { width: 1440, height: 900 };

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
    ['json', { outputFile: 'test-results.json' }],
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
    headless: false,
    ignoreHTTPSErrors: true,
  },
  projects: [
    {
      name: 'chrome',
      testDir: './src/tests/web',
      use: {
        ...chromeChannelIfAvailable,
        browserName: 'chromium',
        viewport: resolvedViewport,
        launchOptions: {
          args: resolvedLaunchArgs,
          slowMo: resolvedSlowMo,
        },
      },
    },
    {
      name: 'web',
      testDir: './src/tests/web',
      use: {
        ...chromeChannelIfAvailable,
        browserName: 'chromium',
        viewport: resolvedViewport,
        launchOptions: {
          args: resolvedLaunchArgs,
          slowMo: resolvedSlowMo,
        },
      },
    },
    {
      name: 'web-automation',
      testDir: './src/tests/web',
      use: {
        ...chromeChannelIfAvailable,
        browserName: 'chromium',
        viewport: resolvedViewport,
        launchOptions: {
          args: resolvedLaunchArgs,
          slowMo: resolvedSlowMo,
        },
      },
    },
    {
      name: 'firefox',
      testDir: './src/tests/web',
      use: {
        ...devices['Desktop Firefox'],
        viewport: crossBrowserViewport,
        launchOptions: {
          slowMo: resolvedSlowMo,
        },
      },
    },
    {
      name: 'webkit',
      testDir: './src/tests/web',
      use: {
        ...devices['Desktop Safari'],
        viewport: crossBrowserViewport,
        launchOptions: {
          slowMo: resolvedSlowMo,
        },
      },
    }
  ],
});

