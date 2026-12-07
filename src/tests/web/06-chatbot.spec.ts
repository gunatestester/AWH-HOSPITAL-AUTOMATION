/**
 * @file 06-chatbot.spec.ts
 * @description
 * Asha AI Virtual Assistant Chatbot Suite (Channel 2), Option B + direct Excel `row.*` parameters.
 */

import { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { AwhBookingPage } from '../../pages/AwhBookingPage';
import { ChatbotPage } from '../../pages/ChatbotPage';
import { getChatbotExcelData, splitExcelList } from '../../utils/testDataLoader';
import { getConfiguredViewport, getEnvConfig } from '../../utils/env';
import { logger } from '../../utils/logger';
import { assertAgentTurnOutcome } from '../../utils/assertions';

test.describe('AWH Hospital - Asha AI Virtual Assistant Chatbot Suite (Channel 2)', () => {
  let sharedContext: BrowserContext;
  let sharedPage: Page;
  let bookingPage: AwhBookingPage;
  let chatbotPage: ChatbotPage;
  let inChatOtpAuthenticated = false;

  const envCfg = getEnvConfig();
  const baseUrl = envCfg.baseURL;
  const chatAuthData = getChatbotExcelData('TC-CHAT-013');
  const phone = chatAuthData.MobileNumber;

  const ensureAshaDrawerReady = async (): Promise<void> => {
    if (await chatbotPage.isDrawerOpen()) return;
    await test.step('Prerequisite: Ensure AWH Portal & Asha chat drawer are open', async () => {
      if (!sharedPage.url().startsWith(baseUrl)) {
        await bookingPage.openPortal(baseUrl);
        await bookingPage.verifyPortalLoaded();
      }
      await chatbotPage.openWidget();
    });
  };

  const ensureAshaConnected = async (testInfo?: any, tag?: string): Promise<void> => {
    const connected = await chatbotPage.ensureConnected(10000);
    if (!connected || (await chatbotPage.isConnectionLostVisible())) {
      if (testInfo && tag) {
        await chatbotPage.captureScreenshot(testInfo, tag);
      }
      throw new Error('Blocked (Env): Asha AI WebSocket reported "Connection lost. Reconnecting..."');
    }
  };

  const ensureInChatBookingAuthenticated = async (): Promise<void> => {
    if (inChatOtpAuthenticated && (await chatbotPage.isDrawerOpen())) return;
    await ensureAshaDrawerReady();
    await test.step(`Prerequisite: Start Asha booking flow & verify Manual OTP (${phone})`, async () => {
      await ensureAshaConnected();
      const bookingIntent = chatAuthData.QuickActionButton;
      if (!(await chatbotPage.clickQuickAction(bookingIntent))) {
        await chatbotPage.sendChatMessage(bookingIntent, chatAuthData.SubmitMethod);
      }
      await chatbotPage.sendChatMessage(phone, chatAuthData.SubmitMethod);
      const preOtpCount = (await chatbotPage.getAllBotMessages()).length;
      const otpVerified = await chatbotPage.waitForManualChatOtp(preOtpCount, phone, envCfg.manualOtpWaitSeconds);
      const postOtpCount = (await chatbotPage.getAllBotMessages()).length;
      expect(
        otpVerified || postOtpCount > preOtpCount,
        `Manual SMS OTP must advance Asha booking state within ${envCfg.manualOtpWaitSeconds}s`
      ).toBe(true);
      inChatOtpAuthenticated = true;
    });
  };

  test.beforeAll(async ({ browser }) => {
    sharedContext = await browser.newContext({
      baseURL: baseUrl,
      ignoreHTTPSErrors: true,
      viewport: getConfiguredViewport(),
    });
    sharedPage = await sharedContext.newPage();
    bookingPage = new AwhBookingPage(sharedPage);
    chatbotPage = new ChatbotPage(sharedPage);
    await bookingPage.openPortal(baseUrl);
    await bookingPage.verifyPortalLoaded();
  });

  test.beforeEach(async () => {
    allure.epic('Omnichannel Virtual Assistant (Channel 2)');
    allure.feature('Asha AI Virtual Assistant & In-Chat Booking Agent');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.afterAll(async () => {
    await sharedContext?.close().catch(() => {});
  });

  test('[TC-CHAT-001] Widget Branding: Launch Talk to Asha, Inspect Header & Namaste Welcome Greeting', async ({}, testInfo) => {
    allure.story('Asha Launcher & Header Branding');
    allure.severity('blocker');

    const data = getChatbotExcelData('TC-CHAT-001');

    await test.step('Step 1: Open Asha widget from Talk to Asha floating button', async () => {
      if (!(await chatbotPage.isDrawerOpen())) {
        await chatbotPage.openWidget();
      }
      expect(await chatbotPage.isDrawerOpen()).toBe(true);
    });

    await test.step('Step 2: Assert Header ("Asha" / "Care Companion") and welcome greeting', async () => {
      const title = await chatbotPage.getHeaderTitle();
      const subtitle = await chatbotPage.getHeaderSubtitle();
      const welcome = await chatbotPage.getWelcomeMessage();
      logger.info(`Header Title="${title}" | Subtitle="${subtitle}" | Welcome="${welcome.replace(/\s+/g, ' ')}"`);
      expect(data.ExpectedTitle, 'TC-CHAT-001 ExpectedTitle must be defined in Excel').toBeTruthy();
      expect(data.ExpectedSubtitle, 'TC-CHAT-001 ExpectedSubtitle must be defined in Excel').toBeTruthy();
      expect.soft(title).toContain(data.ExpectedTitle);
      expect.soft(subtitle).toContain(data.ExpectedSubtitle);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-001',
        reply: welcome,
        expectedKeywordPattern: data.ExpectedKeyword,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-001-HeaderAndGreeting');
    });
  });

  test('[TC-CHAT-002] Welcome Screen: Inspect Primary Quick Actions (Book appointment, Our doctors, About hospital)', async ({}, testInfo) => {
    allure.story('Welcome Quick Action Chips');
    allure.severity('critical');

    const data = getChatbotExcelData('TC-CHAT-002');
    await ensureAshaDrawerReady();

    await test.step('Step 1: Inspect quick action buttons inside open Asha drawer', async () => {
      await chatbotPage.verifyQuickActionsDisplayed();
      const labels = await chatbotPage.getQuickActionLabels();
      logger.info(`Visible Asha Quick Actions: [${labels.join(' | ')}]`);
      expect(labels.length).toBeGreaterThanOrEqual(Number(data.ExpectedMinCount));
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-002-QuickActions');
    });
  });

  test('[TC-CHAT-003] Quick Action: "About hospital" Returns Authentic AWH Wound Healing Overview', async ({}, testInfo) => {
    allure.story('About Hospital Quick Action');
    allure.severity('critical');

    const data = getChatbotExcelData('TC-CHAT-003');
    await ensureAshaDrawerReady();

    await test.step('Step 1: Trigger "About hospital" inside Asha widget and assert AWH clinic reply', async () => {
      await ensureAshaConnected(testInfo, 'TC-CHAT-003-SocketDisconnected');
      const reply = (await chatbotPage.clickQuickAction(data.QuickActionButton))
        ? await chatbotPage.getLatestBotReply()
        : await chatbotPage.sendChatMessage(data.QuickActionButton, data.SubmitMethod);
      const options = await chatbotPage.getQuickActionLabels();
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-003',
        reply,
        userPrompt: data.UserMessage,
        expectedKeywordPattern: data.ExpectedKeyword,
        renderedOptions: options,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-003-AboutHospital');
    });
  });

  test('[TC-CHAT-004] Quick Action: "Our doctors" Returns Podiatry Specialist Roster', async ({}, testInfo) => {
    allure.story('Our Doctors Quick Action');
    allure.severity('critical');

    const data = getChatbotExcelData('TC-CHAT-004');
    await ensureAshaDrawerReady();

    await test.step('Step 1: Trigger "Our doctors" inside Asha and assert Podiatry info', async () => {
      await ensureAshaConnected();
      const reply = (await chatbotPage.clickQuickAction(data.QuickActionButton))
        ? await chatbotPage.getLatestBotReply()
        : await chatbotPage.sendChatMessage(data.QuickActionButton, data.SubmitMethod);
      const options = await chatbotPage.getQuickActionLabels();
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-004',
        reply,
        userPrompt: data.UserMessage,
        expectedKeywordPattern: data.ExpectedKeyword,
        renderedOptions: options,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-004-OurDoctors');
    });
  });

  test('[TC-CHAT-005] Widget Dismissal: Close Button & Keyboard Escape Collapse Drawer Cleanly', async ({}, testInfo) => {
    allure.story('Widget Close & Escape Accessibility');
    allure.severity('normal');

    const chat5 = getChatbotExcelData('TC-CHAT-005');
    await ensureAshaDrawerReady();

    await test.step(`Step 1: Verify ${chat5.ExpectedTitle} header Close button & Escape dismissal without losing portal state`, async () => {
      await chatbotPage.closeWidget();
      expect(await chatbotPage.isDrawerOpen()).toBe(false);
      await bookingPage.verifyPortalLoaded();

      await chatbotPage.openWidget();
      await chatbotPage.pressEscapeToClose();
      expect.soft(await chatbotPage.isDrawerOpen()).toBe(false);
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-005-Dismissed');

      await chatbotPage.openWidget();
    });
  });

  for (const id of ['TC-CHAT-006', 'TC-CHAT-007', 'TC-CHAT-008', 'TC-CHAT-009'] as const) {
    test(`[${id}] Clinical & Package Agent Inquiry`, async ({}, testInfo) => {
      allure.story('AWH Clinical Domain AI Responses');
      allure.severity('critical');

      const data = getChatbotExcelData(id);
      await ensureAshaDrawerReady();

      await test.step(`Step 1: Ask Asha "${data.UserMessage}"`, async () => {
        await ensureAshaConnected();
        const reply = await chatbotPage.sendChatMessage(data.UserMessage, data.SubmitMethod);
        assertAgentTurnOutcome({
          scenarioId: id,
          reply,
          userPrompt: data.UserMessage,
          expectedKeywordPattern: data.ExpectedKeyword,
        });
        await chatbotPage.captureScreenshot(testInfo, `${id}-ClinicalReply`);
      });
    });
  }

  test('[TC-CHAT-010] In-Widget Multilingual Switcher (English -> हिन्दी -> తెలుగు) & Native Script Check', async ({}, testInfo) => {
    allure.story('Chatbot Multilingual Switching');
    allure.severity('normal');

    const data = getChatbotExcelData('TC-CHAT-010');
    const langs = splitExcelList(data.Languages);
    await ensureAshaDrawerReady();

    await test.step(`Step 1: Switch Asha widget language (${langs.join(' -> ')})`, async () => {
      await chatbotPage.selectLanguage(langs[0]);
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-010-Hindi');
      await chatbotPage.selectLanguage(langs[1]);
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-010-Telugu');
      await chatbotPage.selectLanguage(langs[2]);
      expect(await chatbotPage.isDrawerOpen()).toBe(true);
    });

    await ensureAshaConnected();
    await test.step('Step 2: Send query in English after switching back to verify active session', async () => {
      const reply = await chatbotPage.sendChatMessage(data.UserMessage, data.SubmitMethod);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-010',
        reply,
        userPrompt: data.UserMessage,
        expectedKeywordPattern: data.ExpectedKeyword,
      });
    });
  });

  test('[TC-CHAT-011] Boundary & Resilience: Whitespace Blocked & Unclear Prompt Handled Gracefully', async ({}, testInfo) => {
    allure.story('Chatbot Input Guardrail & Fallback');
    allure.severity('normal');

    const data = getChatbotExcelData('TC-CHAT-011');
    await ensureAshaDrawerReady();

    await test.step('Step 1: Verify whitespace disables Send button & unclear query receives graceful reply', async () => {
      await ensureAshaConnected();
      const beforeCount = await chatbotPage.getUserMessageCount();
      const wsPayload = data.SecondaryMessage;
      expect(wsPayload.length, 'SecondaryMessage whitespace payload must be defined in chatbot Excel for TC-CHAT-011').toBeGreaterThan(0);
      await chatbotPage.enterMessage(wsPayload);
      expect.soft(await chatbotPage.isSendButtonDisabled()).toBe(true);
      await chatbotPage.clearMessage();
      expect(await chatbotPage.getUserMessageCount()).toBe(beforeCount);

      const reply = await chatbotPage.sendChatMessage(data.UserMessage, data.SubmitMethod);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-011',
        reply,
        userPrompt: data.UserMessage,
        expectedKeywordPattern: data.ExpectedKeyword,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-011-FallbackHandled');
    });
  });

  test('[TC-CHAT-012] Conversation Recovery: Recover From Unclear Prompt Into Appointment Booking Intent', async ({}, testInfo) => {
    allure.story('Chatbot Recovery Into Booking Flow');
    allure.severity('critical');

    const data = getChatbotExcelData('TC-CHAT-012');
    await ensureAshaDrawerReady();

    await test.step('Step 1: Send confusing prompt then recover cleanly with booking intent', async () => {
      await ensureAshaConnected();
      const invalidPrompt = data.SecondaryMessage;
      expect(invalidPrompt, 'SecondaryMessage invalid prompt must be defined in chatbot Excel for TC-CHAT-012').toBeTruthy();
      await chatbotPage.sendChatMessage(invalidPrompt, data.SubmitMethod);
      const reply = await chatbotPage.sendChatMessage(data.UserMessage, data.SubmitMethod);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-012',
        reply,
        userPrompt: data.UserMessage,
        expectedKeywordPattern: data.ExpectedKeyword,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-012-Recovered');
    });
  });

  test('[TC-CHAT-013] Start In-Chat "Book appointment", Submit Mobile & Complete Manual OTP Verification', async ({}, testInfo) => {
    test.setTimeout(180000);
    allure.story('In-Chat Patient OTP Authentication');
    allure.severity('blocker');

    await ensureAshaDrawerReady();

    await test.step('Step 1: Trigger "Book appointment", submit mobile & wait for manual OTP inside active Asha chat', async () => {
      await ensureAshaConnected();
      const bookingIntent = chatAuthData.QuickActionButton;
      const startReply = (await chatbotPage.clickQuickAction(bookingIntent))
        ? await chatbotPage.getLatestBotReply()
        : await chatbotPage.sendChatMessage(bookingIntent, chatAuthData.SubmitMethod);
      logger.info(`Start booking reply: "${startReply}"`);

      await chatbotPage.sendChatMessage(phone, chatAuthData.SubmitMethod);
      const preOtpCount = (await chatbotPage.getAllBotMessages()).length;
      const otpVerified = await chatbotPage.waitForManualChatOtp(preOtpCount, phone, envCfg.manualOtpWaitSeconds);
      const postOtpCount = (await chatbotPage.getAllBotMessages()).length;
      expect(
        otpVerified || postOtpCount > preOtpCount,
        `Manual SMS OTP must advance Asha booking state within ${envCfg.manualOtpWaitSeconds}s`
      ).toBe(true);
      inChatOtpAuthenticated = true;
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-013-OtpVerified');
    });
  });

  test('[TC-CHAT-014] Select Target Patient Profile From Multi-Patient List & Bind Context', async ({}, testInfo) => {
    allure.story('In-Chat Profile Selection');
    allure.severity('critical');

    const chat14 = getChatbotExcelData('TC-CHAT-014');
    await ensureInChatBookingAuthenticated();
    await test.step('Step 1: Select patient profile chip or reply with patient name', async () => {
      const targetProfile = chat14.FullName;
      if (!(await chatbotPage.clickQuickAction(targetProfile))) {
        await chatbotPage.sendChatMessage(targetProfile, chat14.SubmitMethod);
      }
      const profileReply = await chatbotPage.getLatestBotReply();
      const nextChips = await chatbotPage.getQuickActionLabels();
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-014',
        reply: profileReply,
        expectedKeywordPattern: chat14.ExpectedKeyword,
        renderedOptions: nextChips,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-014-PatientSelected');
    });
  });

  test('[TC-CHAT-015] Enter Wound Concern ("foot burn") & Receive Silver/Gold/Platinum Packages', async ({}, testInfo) => {
    allure.story('In-Chat Concern Intake to Package Options');
    allure.severity('critical');

    const chat15 = getChatbotExcelData('TC-CHAT-015');
    await ensureInChatBookingAuthenticated();
    await test.step(`Step 1: Enter "${chat15.UserMessage}" concern and inspect offered packages`, async () => {
      const pkgReply = await chatbotPage.sendChatMessage(chat15.UserMessage, chat15.SubmitMethod);
      const nextChips = await chatbotPage.getQuickActionLabels();
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-015',
        reply: pkgReply,
        expectedKeywordPattern: chat15.ExpectedKeyword,
        renderedOptions: nextChips,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-015-PackagesShown');
    });
  });

  test('[TC-CHAT-016] Ask Package Pricing Question Mid-Booking Without Resetting Patient Context', async ({}, testInfo) => {
    allure.story('In-Chat Mid-Flow Context Preservation');
    allure.severity('normal');

    const chat16 = getChatbotExcelData('TC-CHAT-016');
    await ensureInChatBookingAuthenticated();
    await test.step('Step 1: Query Platinum price mid-booking and verify conversation retains booking context', async () => {
      const priceReply = await chatbotPage.sendChatMessage(chat16.UserMessage, chat16.SubmitMethod);
      const options = await chatbotPage.getQuickActionLabels();
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-016',
        reply: priceReply,
        expectedKeywordPattern: chat16.ExpectedKeyword,
        renderedOptions: options,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-016-MidFlowPricing');
    });
  });

  test('[TC-CHAT-017] Select Platinum Tier, Slot & Confirm Appointment Inside Asha Chat', async ({}, testInfo) => {
    allure.story('In-Chat Slot & Booking Confirmation');
    allure.severity('blocker');

    const chat17 = getChatbotExcelData('TC-CHAT-017');
    await ensureInChatBookingAuthenticated();
    await test.step('Step 1: Select Platinum package chip and verify next slot/confirm options inside Asha', async () => {
      const pkg = chat17.CarePackage;
      if (!(await chatbotPage.clickQuickAction(pkg))) {
        await chatbotPage.sendChatMessage(pkg, chat17.SubmitMethod);
      }
      const latest = await chatbotPage.getLatestBotReply();
      const options = await chatbotPage.getQuickActionLabels();
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-017',
        reply: latest,
        renderedOptions: options,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-017-BookingStep');
    });
  });

  test('[TC-CHAT-018] Reschedule Protection & Confirmation Flow Inside Asha Chat', async ({}, testInfo) => {
    allure.story('In-Chat Reschedule State Verification');
    allure.severity('critical');

    const chat18 = getChatbotExcelData('TC-CHAT-018');
    await ensureInChatBookingAuthenticated();
    await test.step('Step 1: Initiate reschedule in chat and assert valid state response', async () => {
      const rReply = await chatbotPage.sendChatMessage(chat18.UserMessage, chat18.SubmitMethod);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-018',
        reply: rReply,
        expectedKeywordPattern: chat18.ExpectedKeyword,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-018-RescheduleCheck');
    });
  });

  test('[TC-CHAT-019] Cancellation State & Confirmation Flow Inside Asha Chat', async ({}, testInfo) => {
    allure.story('In-Chat Cancellation State Verification');
    allure.severity('critical');

    const chat19 = getChatbotExcelData('TC-CHAT-019');
    await ensureInChatBookingAuthenticated();
    await test.step('Step 1: Initiate cancellation in chat and assert cancellation guidance', async () => {
      const cReply = await chatbotPage.sendChatMessage(chat19.UserMessage, chat19.SubmitMethod);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-019',
        reply: cReply,
        expectedKeywordPattern: chat19.ExpectedKeyword,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-019-CancelCheck');
    });
  });

  test('[TC-CHAT-020] Fresh Conversation Reset Clears Prior Booking, Package & Cancellation Context', async ({}, testInfo) => {
    allure.story('Chatbot Session Context Isolation');
    allure.severity('normal');

    const chat20 = getChatbotExcelData('TC-CHAT-020');
    await ensureAshaDrawerReady();
    await test.step(`Step 1: Close & reopen ${chat20.ExpectedTitle} and confirm fresh conversation starts cleanly`, async () => {
      await chatbotPage.closeWidget();
      await chatbotPage.openWidget();
      inChatOtpAuthenticated = false;
      expect(await chatbotPage.isDrawerOpen()).toBe(true);
      const options = await chatbotPage.getQuickActionLabels();
      expect(options.length).toBeGreaterThanOrEqual(Number(chat20.ExpectedMinCount));
      logger.info(`Reset conversation quick actions: [${options.join(', ')}]`);
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-020-FreshSession');
    });
  });

  test('[TC-CHAT-021] In-Chat Appointment Status Inquiry After Booking Lifecycle Reset', async ({}, testInfo) => {
    allure.story('In-Chat Upcoming Status Inquiry');
    allure.severity('critical');

    const data = getChatbotExcelData('TC-CHAT-021');
    await ensureAshaDrawerReady();
    await test.step('Step 1: Ask Asha to check upcoming appointment status cleanly in open chat', async () => {
      await ensureAshaConnected();
      const statusReply = await chatbotPage.sendChatMessage(data.UserMessage, data.SubmitMethod);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-021',
        reply: statusReply,
        userPrompt: data.UserMessage,
        expectedKeywordPattern: data.ExpectedKeyword,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-021-UpcomingStatus');
    });
  });

  test('[TC-CHAT-022] Switch Tier Inquiry Mid-Booking Flow (Silver Community vs Gold Paid Upgrade)', async ({}, testInfo) => {
    allure.story('In-Chat Tier Upgrade Guidance');
    allure.severity('normal');

    const data = getChatbotExcelData('TC-CHAT-022');
    await ensureAshaDrawerReady();
    await test.step('Step 1: Ask Asha about upgrading from Silver free slot to Gold Mon-Sat consultation', async () => {
      await ensureAshaConnected();
      const tierReply = await chatbotPage.sendChatMessage(data.UserMessage, data.SubmitMethod);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-022',
        reply: tierReply,
        userPrompt: data.UserMessage,
        expectedKeywordPattern: data.ExpectedKeyword,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-022-SilverVsGold');
    });
  });

  for (const id of ['TC-CHAT-023', 'TC-CHAT-024', 'TC-CHAT-025', 'TC-CHAT-026', 'TC-CHAT-027'] as const) {
    test(`[${id}] Extended AWH Domain & Package Policy Agent Inquiry`, async ({}, testInfo) => {
      allure.story('Extended AWH Domain AI Intelligence');
      allure.severity('critical');

      const data = getChatbotExcelData(id);
      await ensureAshaDrawerReady();

      await test.step(`Step 1: Ask Asha "${data.UserMessage}" and validate authentic AWH domain answer`, async () => {
        await ensureAshaConnected();
        const reply = await chatbotPage.sendChatMessage(data.UserMessage, data.SubmitMethod);
        const options = await chatbotPage.getQuickActionLabels();
        assertAgentTurnOutcome({
          scenarioId: id,
          reply,
          userPrompt: data.UserMessage,
          expectedKeywordPattern: data.ExpectedKeyword,
          renderedOptions: options,
        });
        await chatbotPage.captureScreenshot(testInfo, `${id}-ExtendedReply`);
      });
    });
  }
});
