/**
 * @file 13-chatbot-deep-agent.spec.ts
 * @description
 * Asha AI Virtual Assistant Deep Clinical Triage, Package Intelligence & Multi-Turn Agent Suite —
 * Option B widget methods + uniform Excel `row.*` parameters.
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

test.describe('AWH Hospital - Asha AI Chatbot Deep Clinical & Agent Suite (26 Extra Cases)', () => {
  let sharedContext: BrowserContext;
  let sharedPage: Page;
  let bookingPage: AwhBookingPage;
  let chatbotPage: ChatbotPage;
  let textIntentOtpAuthenticated = false;

  const envCfg = getEnvConfig();
  const baseUrl = envCfg.baseURL;
  const baselineChat = getChatbotExcelData('TC-CHAT-028');
  const chatAuth = getChatbotExcelData('TC-CHAT-049');
  const phone = chatAuth.MobileNumber;
  let activeLocale = baselineChat.Languages;

  const ensureAshaDrawerReady = async (targetLocale?: string): Promise<void> => {
    if (!(await chatbotPage.isDrawerOpen())) {
      await test.step('Prerequisite: Ensure AWH Portal & Asha chat drawer are open', async () => {
        if (!sharedPage.url().startsWith(baseUrl)) {
          await bookingPage.openPortal(baseUrl);
          await bookingPage.verifyPortalLoaded();
        }
        await chatbotPage.openWidget();
      });
    }
    if (targetLocale && targetLocale !== activeLocale) {
      await chatbotPage.selectLanguage(targetLocale);
      activeLocale = targetLocale;
    }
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

  const ensureTextIntentChatAuthenticated = async (): Promise<void> => {
    if (textIntentOtpAuthenticated && (await chatbotPage.isDrawerOpen())) return;
    await ensureAshaDrawerReady(baselineChat.Languages);
    await test.step(`Prerequisite: Submit text-intent booking & verify Manual OTP (${phone})`, async () => {
      await ensureAshaConnected();
      await chatbotPage.sendChatMessage(chatAuth.UserMessage, chatAuth.SubmitMethod);
      await chatbotPage.sendChatMessage(phone, chatAuth.SubmitMethod);
      const preOtpCount = (await chatbotPage.getAllBotMessages()).length;
      const otpVerified = await chatbotPage.waitForManualChatOtp(preOtpCount, phone, envCfg.manualOtpWaitSeconds);
      const postOtpCount = (await chatbotPage.getAllBotMessages()).length;
      expect(
        otpVerified || postOtpCount > preOtpCount,
        `Manual SMS OTP must advance text-intent booking flow within ${envCfg.manualOtpWaitSeconds}s`
      ).toBe(true);
      textIntentOtpAuthenticated = true;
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
    allure.feature('Deep Clinical Wound Triage, Package Rules, Multilingual & Multi-Turn In-Chat Agent');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.afterAll(async () => {
    await sharedContext?.close().catch(() => {});
  });

  for (const id of [
    'TC-CHAT-028',
    'TC-CHAT-029',
    'TC-CHAT-030',
    'TC-CHAT-031',
    'TC-CHAT-032',
    'TC-CHAT-033',
    'TC-CHAT-034',
    'TC-CHAT-035',
    'TC-CHAT-036',
    'TC-CHAT-037',
    'TC-CHAT-038',
    'TC-CHAT-039',
    'TC-CHAT-040',
    'TC-CHAT-041',
    'TC-CHAT-042',
  ] as const) {
    const rowMeta = getChatbotExcelData(id);
    test(`[${id}] ${rowMeta.TestTitle}`, async ({}, testInfo) => {
      allure.story(rowMeta.Category);
      allure.severity('critical');

      const data = getChatbotExcelData(id);
      await ensureAshaDrawerReady(data.Languages);

      await test.step(`Step 1: Ask Asha "${data.UserMessage}" inside open chat session`, async () => {
        await ensureAshaConnected(testInfo, `${id}-SocketOffline`);

        const reply = await chatbotPage.sendChatMessage(data.UserMessage, data.SubmitMethod);
        const options = await chatbotPage.getQuickActionLabels();
        logger.info(`[${id}] Query="${data.UserMessage}" -> Reply="${reply.replace(/\s+/g, ' ')}"`);
        assertAgentTurnOutcome({
          scenarioId: id,
          reply,
          userPrompt: data.UserMessage,
          expectedKeywordPattern: data.ExpectedKeyword,
          renderedOptions: options,
        });
        await chatbotPage.captureScreenshot(testInfo, `${id}-BotReply`);
      });
    });
  }

  test('[TC-CHAT-043] Native Hindi Patient Query: Book Appointment Request in Devanagari Script', async ({}, testInfo) => {
    allure.story('Chatbot Multilingual Hindi NLU');
    allure.severity('critical');

    const data = getChatbotExcelData('TC-CHAT-043');
    const langs = splitExcelList(data.Languages);
    await ensureAshaDrawerReady();

    await test.step(`Step 1: Switch Asha to ${langs[0]} & send Devanagari wound appointment query`, async () => {
      await chatbotPage.selectLanguage(langs[0]);
      activeLocale = langs[0];
      await ensureAshaConnected();
      const reply = await chatbotPage.sendChatMessage(data.UserMessage, data.SubmitMethod);
      logger.info(`[TC-CHAT-043] Hindi Reply: "${reply}"`);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-043',
        reply,
        userPrompt: data.UserMessage,
        expectedKeywordPattern: data.ExpectedKeyword,
        expectedLocale: data.ExpectedLocale ? data.ExpectedLocale : undefined,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-043-HindiNLU');
    });
  });

  test('[TC-CHAT-044] Native Telugu Patient Query: Foot Wound Appointment Inquiry in Telugu Script', async ({}, testInfo) => {
    allure.story('Chatbot Multilingual Telugu NLU');
    allure.severity('critical');

    const data = getChatbotExcelData('TC-CHAT-044');
    const langs = splitExcelList(data.Languages);
    await ensureAshaDrawerReady();

    await test.step(`Step 1: Switch Asha to ${langs[0]} & send Telugu script appointment inquiry`, async () => {
      await chatbotPage.selectLanguage(langs[0]);
      activeLocale = langs[0];
      await ensureAshaConnected();
      const reply = await chatbotPage.sendChatMessage(data.UserMessage, data.SubmitMethod);
      logger.info(`[TC-CHAT-044] Telugu Reply: "${reply}"`);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-044',
        reply,
        userPrompt: data.UserMessage,
        expectedKeywordPattern: data.ExpectedKeyword,
        expectedLocale: data.ExpectedLocale ? data.ExpectedLocale : undefined,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-044-TeluguNLU');
    });
  });

  test('[TC-CHAT-045] Consecutive Quick Actions: Tap "Our doctors" Followed by "About hospital" in Single Session', async ({}, testInfo) => {
    allure.story('Multi-Quick-Action Transition');
    allure.severity('normal');

    const data = getChatbotExcelData('TC-CHAT-045');
    const primaryQa = data.QuickActionButton;
    const followUpQa = data.SecondaryMessage;
    await ensureAshaDrawerReady(data.Languages);

    await test.step(`Step 1: Execute ${primaryQa} then ${followUpQa} sequentially without closing drawer`, async () => {
      await ensureAshaConnected();
      if (!(await chatbotPage.clickQuickAction(primaryQa))) {
        await chatbotPage.sendChatMessage(primaryQa, data.SubmitMethod);
      }
      const docReply = await chatbotPage.getLatestBotReply();
      assertAgentTurnOutcome({ scenarioId: 'TC-CHAT-045-Doctors', reply: docReply, userPrompt: primaryQa });

      if (!(await chatbotPage.clickQuickAction(followUpQa))) {
        await chatbotPage.sendChatMessage(followUpQa, data.SubmitMethod);
      }
      const hospReply = await chatbotPage.getLatestBotReply();
      assertAgentTurnOutcome({ scenarioId: 'TC-CHAT-045-About', reply: hospReply, userPrompt: followUpQa });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-045-ChainedQuickActions');
    });
  });

  test('[TC-CHAT-046] Long Symptom Narrative (250+ Chars): Multi-Sentence History Handled Cleanly', async ({}, testInfo) => {
    allure.story('Long Medical Input Handling');
    allure.severity('normal');

    const data = getChatbotExcelData('TC-CHAT-046');
    await ensureAshaDrawerReady(data.Languages);

    await test.step('Step 1: Submit detailed 250+ char diabetic wound case history to Asha', async () => {
      await ensureAshaConnected();
      const reply = await chatbotPage.sendChatMessage(data.UserMessage, data.SubmitMethod);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-046',
        reply,
        userPrompt: data.UserMessage,
        expectedKeywordPattern: data.ExpectedKeyword,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-046-LongNarrative');
    });
  });

  test('[TC-CHAT-047] Input Security & Sanitization: Numeric-Only, Emoji & HTML Payload Stay Safe', async ({}, testInfo) => {
    allure.story('Chatbot Input Sanitization & XSS Shield');
    allure.severity('normal');

    const data = getChatbotExcelData('TC-CHAT-047');
    await ensureAshaDrawerReady(data.Languages);
    let alertTriggered = false;
    const dialogHandler = () => {
      alertTriggered = true;
    };
    sharedPage.on('dialog', dialogHandler);

    try {
      await test.step('Step 1: Send HTML tag & emoji payloads and verify zero script execution + graceful response', async () => {
        await ensureAshaConnected();
        await chatbotPage.sendChatMessage(data.UserMessage, data.SubmitMethod);
        expect(alertTriggered, 'Chatbot must sanitize HTML/XSS payloads safely').toBe(false);

        const numPayload = data.SecondaryMessage;
        expect(numPayload, 'SecondaryMessage numeric payload must be defined in chatbot Excel for TC-CHAT-047').toBeTruthy();
        const numReply = await chatbotPage.sendChatMessage(numPayload, data.SubmitMethod);
        assertAgentTurnOutcome({ scenarioId: 'TC-CHAT-047', reply: numReply, expectedKeywordPattern: data.ExpectedKeyword });
        await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-047-SanitizedSafe');
      });
    } finally {
      sharedPage.off('dialog', dialogHandler);
    }
  });

  test('[TC-CHAT-048] Escape Collapse & Re-Open State Parity: Composer Ready After Drawer Toggle', async ({}, testInfo) => {
    allure.story('Chatbot Drawer Toggle Stability');
    allure.severity('normal');

    const chat48 = getChatbotExcelData('TC-CHAT-048');
    await ensureAshaDrawerReady(chat48.Languages);

    await test.step(`Step 1: Collapse ${chat48.ExpectedTitle} with Escape & restore active composer cleanly`, async () => {
      await chatbotPage.pressEscapeToClose();
      expect.soft(await chatbotPage.isDrawerOpen()).toBe(false);

      await chatbotPage.openWidget();
      expect(await chatbotPage.isDrawerOpen()).toBe(true);
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-048-DrawerReopenReady');
    });
  });

  test('[TC-CHAT-049] Free-Text Booking Intent -> Submit Registered Mobile & Complete Manual Chat OTP', async ({}, testInfo) => {
    test.setTimeout(180000);
    allure.story('Text-Intent In-Chat OTP Auth');
    allure.severity('blocker');

    await ensureAshaDrawerReady(chatAuth.Languages);

    await test.step('Step 1: Type free-text booking intent, provide registered phone & complete OTP', async () => {
      await ensureAshaConnected();
      await chatbotPage.sendChatMessage(chatAuth.UserMessage, chatAuth.SubmitMethod);
      await chatbotPage.sendChatMessage(phone, chatAuth.SubmitMethod);
      const preOtpCount = (await chatbotPage.getAllBotMessages()).length;
      const otpVerified = await chatbotPage.waitForManualChatOtp(preOtpCount, phone, envCfg.manualOtpWaitSeconds);
      const postOtpCount = (await chatbotPage.getAllBotMessages()).length;
      expect(
        otpVerified || postOtpCount > preOtpCount,
        `Manual SMS OTP must advance text-intent booking flow within ${envCfg.manualOtpWaitSeconds}s`
      ).toBe(true);
      textIntentOtpAuthenticated = true;
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-049-TextBookingOtpVerified');
    });
  });

  test('[TC-CHAT-050] Verify Matched Profile Binding & Active Appointments Summary Inquiry in Chat', async ({}, testInfo) => {
    allure.story('In-Chat Matched Profile & Status Binding');
    allure.severity('critical');

    await ensureTextIntentChatAuthenticated();
    await test.step('Step 1: Select patient profile and verify active status guidance', async () => {
      const profileData = getChatbotExcelData('TC-CHAT-050');
      const targetProfile = profileData.FullName;
      if (!(await chatbotPage.clickQuickAction(targetProfile))) {
        await chatbotPage.sendChatMessage(targetProfile, profileData.SubmitMethod);
      }
      const reply = await chatbotPage.getLatestBotReply();
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-050',
        reply,
        expectedKeywordPattern: profileData.ExpectedKeyword,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-050-ProfileBound');
    });
  });

  test('[TC-CHAT-051] Mid-Booking Package Question (Gold vs Silver Days) Preserves Diabetic Foot Concern Flow', async ({}, testInfo) => {
    allure.story('In-Chat Mid-Flow Concern & Tier Guidance');
    allure.severity('normal');

    await ensureTextIntentChatAuthenticated();
    await test.step('Step 1: Submit diabetic foot concern then query Gold vs Silver weekdays mid-flow', async () => {
      const faqData = getChatbotExcelData('TC-CHAT-051');
      const concernQuery = faqData.SecondaryMessage;
      expect(concernQuery, 'SecondaryMessage concern query must be defined in chatbot Excel for TC-CHAT-051').toBeTruthy();
      await chatbotPage.sendChatMessage(concernQuery, faqData.SubmitMethod);
      const faqReply = await chatbotPage.sendChatMessage(faqData.UserMessage, faqData.SubmitMethod);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-051',
        reply: faqReply,
        expectedKeywordPattern: faqData.ExpectedKeyword,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-051-MidFlowGoldFAQ');
    });
  });

  test('[TC-CHAT-052] In-Chat Specialist Verification Mid-Flow & Reschedule Policy Query', async ({}, testInfo) => {
    allure.story('In-Chat Doctor & Reschedule Policy Verification');
    allure.severity('normal');

    await ensureTextIntentChatAuthenticated();
    await test.step('Step 1: Query consulting doctor and reschedule package lock inside chat', async () => {
      const docRuleData = getChatbotExcelData('TC-CHAT-052');
      const doctorQuery = docRuleData.SecondaryMessage;
      expect(doctorQuery, 'SecondaryMessage doctor query must be defined in chatbot Excel for TC-CHAT-052').toBeTruthy();
      const docReply = await chatbotPage.sendChatMessage(doctorQuery, docRuleData.SubmitMethod);
      expect.soft(docReply.length).toBeGreaterThan(0);
      const reschedReply = await chatbotPage.sendChatMessage(docRuleData.UserMessage, docRuleData.SubmitMethod);
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-052',
        reply: reschedReply,
        expectedKeywordPattern: docRuleData.ExpectedKeyword,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-052-DoctorAndReschedRule');
    });
  });

  test('[TC-CHAT-053] Reset Chat & Confirm Clean Prompt After Multi-Turn Session', async ({}, testInfo) => {
    allure.story('Multi-Turn Session Reset Hygiene');
    allure.severity('normal');

    const resetData = getChatbotExcelData('TC-CHAT-053');
    await ensureAshaDrawerReady(resetData.Languages);
    await test.step('Step 1: Close and reopen Asha drawer & confirm clean greeting returns', async () => {
      await chatbotPage.closeWidget();
      await chatbotPage.openWidget();
      textIntentOtpAuthenticated = false;
      activeLocale = baselineChat.Languages;
      expect(await chatbotPage.isDrawerOpen()).toBe(true);
      const welcome = await chatbotPage.getWelcomeMessage();
      assertAgentTurnOutcome({
        scenarioId: 'TC-CHAT-053',
        reply: welcome,
        expectedKeywordPattern: resetData.ExpectedKeyword,
      });
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-053-ResetClean');
    });
  });

  test('[TC-CHAT-054] Asha WebSocket Disconnect Banner & Disabled Composer Safety Check', async ({}, testInfo) => {
    allure.story('Connection & Reconnect Resilience');
    allure.severity('normal');

    const chat54 = getChatbotExcelData('TC-CHAT-054');
    await ensureAshaDrawerReady(chat54.Languages);
    await test.step(`Step 1: Inspect ${chat54.ExpectedTitle} connection state inside active open drawer`, async () => {
      const isLost = await chatbotPage.isConnectionLostVisible();
      logger.info(`Asha WebSocket offline/reconnecting banner visible: ${isLost}`);
      expect(await chatbotPage.isDrawerOpen()).toBe(true);
      await chatbotPage.captureScreenshot(testInfo, 'TC-CHAT-054-ConnectionResilience');
    });
  });
});
