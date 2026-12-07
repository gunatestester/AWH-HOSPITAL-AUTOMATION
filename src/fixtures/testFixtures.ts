/**
 * @file testFixtures.ts
 * @description
 * Custom Playwright Test Fixture Configuration and Dependency Injection Module.
 *
 * Responsibilities:
 * - Extend Playwright's core base runner with custom test fixtures
 * - Inject Page Object Model instances:
 *   1. `bookingPage`: Web Booking Application portal (AwhBookingPage)
 *   2. `chatbotPage`: Asha AI Virtual Assistant Chatbot (ChatbotPage)
 *   3. `whatsAppWebPage`: WhatsApp Helpline and WhatsApp Web (WhatsAppWebPage)
 * - Inject active environment configuration (`config`) and trigger Allure report metadata setup
 * - Inject strongly-typed REST API client (`apiClient`) into API and hybrid integration tests
 * - Re-export Playwright's `expect` assertion library for streamlined imports
 */

import { test as baseTest } from '@playwright/test';
import { AwhBookingPage, AwhBookingPage as BookingPage } from '../pages/AwhBookingPage';
import { ChatbotPage } from '../pages/ChatbotPage';
import { WhatsAppWebPage } from '../pages/WhatsAppWebPage';
import { getEnvConfig, EnvConfig } from '../utils/env';
import { setupAllureEnvironment } from '../utils/allureSetup';
import { ApiClient } from '../api/core/ApiClient';
import { getScenarioData } from '../utils/testDataLoader';
import { logger } from '../utils/logger';

/**
 * Interface defining the custom fixtures injected into Playwright test functions.
 */
export type PageFixtures = {
  bookingPage: BookingPage;
  chatbotPage: ChatbotPage;
  whatsAppWebPage: WhatsAppWebPage;
  config: EnvConfig;
  apiClient: ApiClient;
  excelPreconditions: void;
};

/**
 * Extended Playwright `test` runner equipped with project-specific fixtures.
 */
export const test = baseTest.extend<PageFixtures>({
  // Loads environment-specific variables and sets up Allure reporting
  config: async ({}, use) => {
    setupAllureEnvironment();
    const cfg = getEnvConfig();
    await use(cfg);
  },

  // Injects the Web Booking Page into any test requesting { bookingPage }
  bookingPage: async ({ page }, use) => {
    const booking = new BookingPage(page);
    await use(booking);
  },

  // Injects the Chatbot Page into any test requesting { chatbotPage }
  chatbotPage: async ({ page }, use) => {
    const chatbot = new ChatbotPage(page);
    await use(chatbot);
  },

  // Injects the WhatsApp Page into any test requesting { whatsAppWebPage }
  whatsAppWebPage: async ({ page }, use) => {
    const waWeb = new WhatsAppWebPage(page);
    await use(waWeb);
  },

  // Injects the custom ApiClient for API testing
  apiClient: async ({ request }, use) => {
    const client = new ApiClient(request);
    await use(client);
  },

  // Automatically loads & attaches Excel Preconditions + ExpectedResult for every [TC-*] test
  excelPreconditions: [async ({}, use, testInfo) => {
    const match = testInfo.title.match(/\[(TC-[A-Z0-9-]+)\]/i);
    if (match) {
      try {
        const row = getScenarioData(match[1]);
        if (row.Preconditions) {
          logger.info(`[${match[1]}] Preconditions: ${row.Preconditions}`);
          testInfo.annotations.push({ type: 'Preconditions', description: row.Preconditions });
        }
        if (row.OverallExpectedResult || row.ExpectedResult) {
          testInfo.annotations.push({
            type: 'ExpectedResult',
            description: row.OverallExpectedResult || row.ExpectedResult,
          });
        }
      } catch {
        // Non-Excel or API-only test ID
      }
    }
    await use();
  }, { auto: true }],
});

// Re-export `expect` so specs don't need to import it separately from Playwright.
export { expect } from '@playwright/test';
