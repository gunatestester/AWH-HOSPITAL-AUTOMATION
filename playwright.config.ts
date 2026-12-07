/**
 * @file playwright.config.ts
 * @description
 * Global configuration specification for the Playwright Test Runner.
 * Configures test suite directories, timeouts, worker concurrency, assertion retry thresholds,
 * reporter plugins (List, HTML, JSON, Allure, and custom ConsoleStepReporter), environment loading,
 * browser contexts, and CI/CD adaptations.
 *
 * Responsibilities:
 * - Load environment variables safely from `.env` in local development without throwing in CI.
 * - Retrieve validated environment parameters (baseURL, timeouts, API endpoints) via {@link getEnvConfig}.
 * - Enforce sequential test execution (`workers: 1`, `fullyParallel: false`) to avoid state collisions.
 * - Register comprehensive reporting tools (Allure, HTML report, JSON artifact, custom terminal step reporter).
 * - Adapt browser launch channel dynamically (installed Google Chrome locally vs bundled Chromium in CI).
 *
 * Key Configuration Objects:
 * - {@link defineConfig} - Root Playwright configuration export.
 *
 * Dependencies:
 * - `@playwright/test`: Core Playwright runner and configuration types.
 * - `./src/utils/env`: Environment configuration loader and schema validator.
 * - `dotenv`: Environment file parser.
 * - `fs`: Node.js filesystem module.
 *
 * Assumptions:
 * - In local runs, a `.env` file may provide configuration overrides.
 * - In CI runners (GitHub Actions, Jenkins, GitLab), environment variables are injected via secure pipeline secrets.
 *
 * Side Effects:
 * - Directs Playwright browser spawning, viewport sizing, network interception, and artifact generation.
 *
 * Usage Considerations:
 * - Concurrency is set to 1 worker to ensure deterministic booking and patient account states.
 */

import { defineConfig, devices } from '@playwright/test';
import { getEnvConfig } from './src/utils/env';
import dotenv from 'dotenv';
import fs from 'fs';

// Only load .env file if it exists on disk (local development).
// In CI environments (Jenkins/GitHub Actions), secrets MUST be injected via secure environment variables.
if (fs.existsSync('.env')) {
  dotenv.config();
}

/** Validated environment configuration parsed from `config/` JSON files and environment variables */
const config = getEnvConfig();

/**
 * Boolean flag detecting whether tests are executing inside a continuous integration runner.
 * Checks for standard CI environment markers (CI, GITHUB_ACTIONS, JENKINS_URL, GITLAB_CI).
 */
const isCI = !!(process.env.CI || process.env.GITHUB_ACTIONS || process.env.JENKINS_URL || process.env.GITLAB_CI);

// ============================================================================
// CLIENT EXECUTION MODES: SPEED & SCREEN VIEWPORT OPTIONS
// ============================================================================
// You can set these in your `.env` file or adjust defaults below:
//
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

/**
 * Root Playwright test runner configuration definition.
 */
export default defineConfig({
  /** Directory containing all test specifications (focused exclusively on E2E browser tests) */
  testDir: './src/tests',

  /** Global Teardown hook to reliably trigger email notifications after all reporters flush */
  globalTeardown: './src/utils/globalTeardown.ts',
  
  /** Maximum duration permitted for an individual test execution in milliseconds (300 seconds / 5 minutes) */
  timeout: 300000,
  
  /** Disables parallel execution of tests within the same file to guarantee sequential stability */
  fullyParallel: false, 
  
  /** 
   * Maximum concurrent worker processes.
   * Locked to 1 to prevent race conditions on shared hospital patient data and SMS OTP state.
   */
  workers: 1, 

  /** Disables test retries so failed tests fail immediately without repeating multiple times */
  retries: 0, 
  
  /** Configuration for Playwright's `expect` assertion library */
  expect: {
    /** Timeout in milliseconds for dynamic assertions (e.g. toBeVisible, toHaveText) */
    timeout: 8000
  },
  
  /** Array of active test result reporters */
  reporter: [
    ['list'], // Real-time console output in a readable list format.
    ['html', { open: 'never' }], // Generates standard HTML report but prevents auto-opening in CI/CD.
    ['json', { outputFile: 'test-results.json' }], // Added JSON reporter to extract detailed failure data for Jira emails
    ['allure-playwright', { detail: true, suiteTitle: true }], // Integrates Allure for advanced analytic reporting.
    ['./src/utils/ConsoleStepReporter.ts'] // Custom reporter for detailed CLI step logging.
  ],
  
  /** Shared options applied across all browser contexts and Page instances */
  use: {
    /** Base URL resolved dynamically from environment configuration */
    baseURL: config.baseURL,

    /** Default timeout for individual Playwright actions (click, fill) in milliseconds */
    actionTimeout: 10000,

    /** Default timeout for page navigation calls (goto, waitForURL) in milliseconds */
    navigationTimeout: 60000,
    
    /** Records execution traces for all tests (pass or fail) */
    trace: 'on',
    
    /** Captures screenshots for all tests (pass or fail) */
    screenshot: 'on',
    
    /** Records full video for all tests (pass or fail) */
    video: 'on',
    
    // If system Google Chrome is installed, use it; otherwise fallback to Playwright's bundled Chromium
    ...((!isCI && (fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') || 
                  fs.existsSync('C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe') || 
                  fs.existsSync(`${process.env.LOCALAPPDATA || ''}\\Google\\Chrome\\Application\\chrome.exe`))) ? { channel: 'chrome' } : {}),
    
    /** Explicitly declare chromium browser engine */
    browserName: 'chromium',
    
    /** Run headed (visible) locally, headless in CI runners */
    headless: !!(process.env.GITHUB_ACTIONS || process.env.GITLAB_CI),

    /** Viewport resolved dynamically from WINDOW_SIZE (.env): full (null), medium (1280x720), small (1024x768) */
    viewport: resolvedViewport,

    /** Browser process launch arguments and execution speed delay resolved dynamically from .env */
    launchOptions: {
      args: resolvedLaunchArgs,
      slowMo: resolvedSlowMo,
    },

    /** Ignores self-signed SSL certificate errors on internal staging environments */
    ignoreHTTPSErrors: true,
  },
  
  /** Multi-project execution matrix: supporting chrome, web, and api */
  projects: [
    {
      name: 'chrome',
      testDir: './src/tests/web',
      use: {
        ...(resolvedViewport ? devices['Desktop Chrome'] : {}),
        viewport: resolvedViewport,
        launchOptions: {
          args: resolvedLaunchArgs,
          slowMo: resolvedSlowMo,
        },
        ...((fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') || 
             fs.existsSync('C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe') || 
             fs.existsSync(`${process.env.LOCALAPPDATA || ''}\\Google\\Chrome\\Application\\chrome.exe`)) ? { channel: 'chrome' } : {}),
      },
    },
    {
      name: 'web',
      testDir: './src/tests/web',
      use: {
        ...(resolvedViewport ? devices['Desktop Chrome'] : {}),
        viewport: resolvedViewport,
        launchOptions: {
          args: resolvedLaunchArgs,
          slowMo: resolvedSlowMo,
        },
        ...((fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') || 
             fs.existsSync('C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe') || 
             fs.existsSync(`${process.env.LOCALAPPDATA || ''}\\Google\\Chrome\\Application\\chrome.exe`)) ? { channel: 'chrome' } : {}),
      },
    },
    {
      name: 'api',
      testDir: './src/tests/api',
      use: {
        headless: true,
      }
    }
  ],
});
