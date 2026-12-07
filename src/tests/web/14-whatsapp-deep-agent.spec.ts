/**
 * @file 14-whatsapp-deep-agent.spec.ts
 * @description
 * WhatsApp Bot Deep Clinical Domain, Package Rules & Portal CTA Coexistence Suite (Channel 3).
 * Option B (`WhatsAppWebPage` direct methods) + uniform Excel `row.*` parameters.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { AwhBookingPage } from '../../pages/AwhBookingPage';
import { ChatbotPage } from '../../pages/ChatbotPage';
import { WhatsAppWebPage } from '../../pages/WhatsAppWebPage';
import { getWhatsAppExcelData, splitExcelList } from '../../utils/testDataLoader';
import { getConfiguredViewport, getEnvConfig } from '../../utils/env';
import { logger } from '../../utils/logger';
import { assertAgentTurnOutcome, classifyWhatsAppConversationState } from '../../utils/assertions';

test.describe('AWH Hospital - WhatsApp Deep Bot Agent & Channel Suite (26 Extra Cases)', () => {
  let sharedContext: BrowserContext;
  let portalPage: Page;
  let bookingPage: AwhBookingPage;
  let portalChatbotPage: ChatbotPage;
  let portalWaPage: WhatsAppWebPage;
  let waTabPage: Page | undefined;
  let waPage: WhatsAppWebPage | undefined;

  const envCfg = getEnvConfig();
  const baseUrl = envCfg.baseURL;
  const baselineWa = getWhatsAppExcelData('TC-WA-027');
  const helpline = String(baselineWa.HelplinePhone).replace(/\D/g, '');
  const waDomain = new URL(baselineWa.WhatsAppWebUrl).hostname.replace(/^web\./, '');
  const waProfileDir = path.join(os.homedir(), '.awh-whatsapp-profile');
  const defaultLang = baselineWa.Languages;

  const ensurePortalLanding = async (): Promise<void> => {
    if (await bookingPage.isPatientTypeScreenVisible()) return;
    if (await bookingPage.isModalHomeVisible()) {
      await bookingPage.clickModalHome();
      if (await bookingPage.isPatientTypeScreenVisible()) return;
    }
    if (await bookingPage.isBackVisible()) {
      await bookingPage.clickBack();
      if (await bookingPage.isPatientTypeScreenVisible()) return;
    }
    await bookingPage.openPortal(baseUrl);
    await bookingPage.verifyPortalLoaded();
  };

  const ensureWhatsAppChatReady = async (waitSeconds: number): Promise<void> => {
    if (waPage && (await waPage.isChatComposerVisible())) {
      return;
    }
    await test.step(`Prerequisite: Open persistent WhatsApp Web chat (+${helpline})`, async () => {
      if (!waTabPage || waTabPage.isClosed()) {
        waTabPage = await sharedContext.newPage();
        waPage = new WhatsAppWebPage(waTabPage);
      }
      await waPage!.openWhatsAppWeb(baselineWa.WhatsAppWebUrl, helpline);
      if (!(await waPage!.isChatComposerVisible()) && (await waPage!.isQrCodeVisible())) {
        await waPage!.waitForManualQrVerification(helpline, waitSeconds);
      }
      if (!(await waPage!.isChatComposerVisible())) {
        throw new Error(
          `BLOCKED (Env): WhatsApp Web session for +${helpline} is not paired or chat composer failed to load in persistent profile.`
        );
      }
    });
  };

  test.beforeAll(async ({ browser, browserName }) => {
    const profileDir = path.join(waProfileDir, browserName);
    fs.mkdirSync(profileDir, { recursive: true });
    const chromeChannel =
      browserName === 'chromium' &&
      (fs.existsSync('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') ||
        fs.existsSync('C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'))
        ? ('chrome' as const)
        : undefined;
    try {
      sharedContext = await browser.browserType().launchPersistentContext(profileDir, {
        channel: chromeChannel,
        baseURL: baseUrl,
        ignoreHTTPSErrors: true,
        headless: process.env.HEADLESS === 'true',
        viewport: getConfiguredViewport(),
        args: browserName === 'chromium' ? ['--start-maximized'] : undefined,
      });
      portalPage = sharedContext.pages()[0] ?? (await sharedContext.newPage());
    } catch {
      sharedContext = await browser.newContext({
        baseURL: baseUrl,
        ignoreHTTPSErrors: true,
        viewport: getConfiguredViewport(),
      });
      portalPage = await sharedContext.newPage();
    }
    bookingPage = new AwhBookingPage(portalPage);
    portalChatbotPage = new ChatbotPage(portalPage);
    portalWaPage = new WhatsAppWebPage(portalPage);
    await bookingPage.openPortal(baseUrl);
    await bookingPage.verifyPortalLoaded();
  });

  test.beforeEach(async () => {
    allure.epic('Omnichannel WhatsApp Integration (Channel 3)');
    allure.feature('Deep Bot Domain Conversations, Policy Checks, CTA Coexistence & Multi-Viewport Readiness');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.afterAll(async () => {
    if (waPage) {
      await waPage.flushSession().catch(() => {});
    }
    await sharedContext?.close().catch(() => {});
  });

  test('[TC-WA-021] Launcher Persistence: Floating WhatsApp CTA Visible Across Landing, New Intake & Existing Modal', async ({}, testInfo) => {
    allure.story('Cross-Screen WhatsApp Launcher Persistence');
    allure.severity('critical');

    const wa21 = getWhatsAppExcelData('TC-WA-021');

    await test.step('Step 1: Verify WhatsApp button stays visible across Landing and New Patient Intake', async () => {
      await ensurePortalLanding();
      expect(await portalWaPage.isFloatingButtonVisible()).toBe(true);

      await bookingPage.selectPatientType(wa21.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();
      expect.soft(await portalWaPage.isFloatingButtonVisible()).toBe(true);
      await portalWaPage.captureScreenshot(testInfo, 'TC-WA-021-VisibleOnIntake');
      if (await bookingPage.isBackVisible()) {
        await bookingPage.clickBack();
      }
    });
  });

  test('[TC-WA-022] Deep-Link Scheme Integrity: Href Uses Official HTTPS wa.me Helpline Across Reloads', async ({}, testInfo) => {
    allure.story('Helpline URL Scheme & Reload Integrity');
    allure.severity('critical');

    const wa22 = getWhatsAppExcelData('TC-WA-022');
    const parsedTarget = new URL(wa22.TargetUrl);
    const helplineDigits = String(wa22.HelplinePhone).replace(/\D/g, '');
    const domainEscaped = parsedTarget.hostname.replace(/\./g, '\\.');

    await test.step('Step 1: Verify official helpline URL before & after page reload', async () => {
      await ensurePortalLanding();
      const hrefBefore = await portalWaPage.getHelplineHref();
      expect(hrefBefore).toMatch(new RegExp(`^${parsedTarget.protocol}//${domainEscaped}/${helplineDigits}`, 'i'));

      await portalPage.reload({ waitUntil: 'domcontentloaded' });
      await bookingPage.verifyPortalLoaded();
      const hrefAfter = await portalWaPage.getHelplineHref();
      expect(hrefAfter).toBe(hrefBefore);
      await portalWaPage.captureScreenshot(testInfo, 'TC-WA-022-HrefConsistent');
    });
  });

  test('[TC-WA-023] Multilingual CTA Persistence: WhatsApp Launcher Unbroken When Switching En -> हिन्दी -> తెలుగు', async ({}, testInfo) => {
    allure.story('WhatsApp CTA Under Multilingual Portal Toggle');
    allure.severity('normal');

    const wa23 = getWhatsAppExcelData('TC-WA-023');
    const langs = splitExcelList(wa23.Languages);
    const helplineDigits = String(wa23.HelplinePhone).replace(/\D/g, '');

    await test.step(`Step 1: Toggle portal across ${langs.join('/')} and assert WhatsApp CTA remains intact`, async () => {
      await ensurePortalLanding();

      await bookingPage.selectLanguage(langs[0]);
      await portalPage.waitForTimeout(400);
      expect.soft(await portalWaPage.isFloatingButtonVisible()).toBe(true);
      expect.soft(await portalWaPage.getHelplineHref()).toContain(helplineDigits);

      await bookingPage.selectLanguage(langs[1]);
      await portalPage.waitForTimeout(400);
      expect.soft(await portalWaPage.isFloatingButtonVisible()).toBe(true);
      expect.soft(await portalWaPage.getHelplineHref()).toContain(helplineDigits);

      await bookingPage.selectLanguage(langs[2]);
      await portalWaPage.captureScreenshot(testInfo, 'TC-WA-023-MultilingualWhatsAppCTA');
    });
  });

  test('[TC-WA-024] Channel Coexistence: WhatsApp Launcher Stays Accessible Before & After Opening Asha Widget', async ({}, testInfo) => {
    allure.story('WhatsApp & Asha Coexistence');
    allure.severity('normal');

    const wa24 = getWhatsAppExcelData('TC-WA-024');

    await test.step('Step 1: Verify WhatsApp CTA & target alongside Asha widget without losing WhatsApp accessibility', async () => {
      await ensurePortalLanding();
      expect(await portalWaPage.isFloatingButtonVisible()).toBe(true);
      if (!(await portalChatbotPage.isDrawerOpen())) {
        await portalChatbotPage.openWidget();
      }
      expect(await portalChatbotPage.isDrawerOpen()).toBe(true);
      await portalChatbotPage.closeWidget();

      expect(await portalWaPage.isFloatingButtonVisible()).toBe(true);
      expect(await portalWaPage.getHelplineTarget()).toBe(wa24.ExpectedTarget);
      await portalWaPage.captureScreenshot(testInfo, 'TC-WA-024-CoexistenceAfterAsha');
    });
  });

  test('[TC-WA-025] Multi-Viewport Containment: Verify WhatsApp Launcher Bounds on 320px, 375px, 768px & 1920px', async ({}, testInfo) => {
    allure.story('WhatsApp Responsive Coordinates Across 4 Screen Sizes');
    allure.severity('normal');

    const wa25 = getWhatsAppExcelData('TC-WA-025');
    const viewports = splitExcelList(wa25.ViewportProfiles).map((entry) => {
      const [name, dims] = entry.split(':');
      const [width, height] = dims.split('x').map(Number);
      return { name, width, height };
    });
    const [resetW, resetH] = String(wa25.ValidInputs).split('x').map(Number);
    await ensurePortalLanding();

    for (const vp of viewports) {
      await test.step(`Check WhatsApp CTA coordinates at ${vp.name} (${vp.width}x${vp.height})`, async () => {
        await portalPage.setViewportSize({ width: vp.width, height: vp.height });
        await portalPage.waitForTimeout(250);
        expect(await portalWaPage.isFloatingButtonVisible()).toBe(true);
        const box = await portalWaPage.getHelplineBoundingBox();
        expect(box).not.toBeNull();
        expect.soft(box!.x).toBeGreaterThanOrEqual(0);
        expect.soft(box!.y).toBeGreaterThan(0);
        expect.soft(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 2);
      });
    }
    await portalPage.setViewportSize({ width: resetW, height: resetH });
    await portalWaPage.captureScreenshot(testInfo, 'TC-WA-025-MultiViewportComplete');
  });

  test('[TC-WA-026] Dual-Tab Gateway Isolation: Opening Helpline Popup Leaves Portal Session Clean & Interactive', async ({}, testInfo) => {
    allure.story('WhatsApp New-Tab Portal Session Safety');
    allure.severity('critical');

    const wa26 = getWhatsAppExcelData('TC-WA-026');
    const helplineDigits = String(wa26.HelplinePhone).replace(/\D/g, '');

    await test.step('Step 1: Open WhatsApp popup tab, close popup, and verify original booking portal stays responsive', async () => {
      await ensurePortalLanding();

      const popup = await portalWaPage.clickHelplineButtonForPopup();
      expect(popup.url()).toContain(helplineDigits);
      if (popup !== portalPage) await popup.close().catch(() => {});

      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(wa26.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();
      await portalWaPage.captureScreenshot(testInfo, 'TC-WA-026-PortalRemainedInteractive');
    });
  });

  const runClosedLoopTurn = async (
    actionOrPrompt: string,
    submitMethod: string,
    timeoutMs: number = 25000
  ): Promise<{ reply: string; options: string[] }> => {
    const preSnap = await waPage!.getIncomingSnapshot();
    if (!(await waPage!.clickInteractiveOption(actionOrPrompt))) {
      await waPage!.sendWhatsAppMessage(actionOrPrompt, submitMethod);
    }
    const reply = await waPage!.waitForNewIncomingReply(preSnap, undefined, timeoutMs);
    const options = await waPage!.getInteractiveOptions();
    return { reply, options };
  };

  const alignPendingConversationState = async (
    cmd: string,
    patientChoice: string,
    expectedLocale: string,
    submitMethod: string
  ): Promise<void> => {
    const latestText = await waPage!.getLatestIncomingMessage();
    const activeOptions = await waPage!.getInteractiveOptions();
    const state = classifyWhatsAppConversationState(latestText, activeOptions);
    const cmdAlreadyMatchesButton = activeOptions.some((o) => o.toLowerCase() === cmd.toLowerCase());

    if (state === 'PATIENT_SELECT_PROMPT' && !cmdAlreadyMatchesButton) {
      const targetPatient = activeOptions.find((o) => o.toLowerCase() === patientChoice.toLowerCase())
        ? patientChoice
        : activeOptions[0];
      if (targetPatient) {
        logger.info(`Resolving pending WhatsApp patient prompt with "${targetPatient}" before "${cmd}"`);
        await runClosedLoopTurn(targetPatient, submitMethod, 20000);
      }
    } else if (
      state === 'LANGUAGE_PROMPT' &&
      expectedLocale === 'english' &&
      !cmdAlreadyMatchesButton &&
      cmd.toLowerCase() !== defaultLang.toLowerCase()
    ) {
      logger.info(`Selecting default "${defaultLang}" on pending language prompt before "${cmd}"`);
      await runClosedLoopTurn(defaultLang, submitMethod, 20000);
    }
  };

  test('[TC-WA-027] Connect WhatsApp Web Deep-Link Route & Execute Live Bot Handshake', async ({}, testInfo) => {
    test.setTimeout(180000);
    allure.story('WhatsApp Web Session Handshake & Initial Greeting');
    allure.severity('critical');

    const qrWaitSec = Number(baselineWa.QrWaitSeconds) > 0 ? Number(baselineWa.QrWaitSeconds) : envCfg.whatsappQrWaitSeconds;
    await ensureWhatsAppChatReady(qrWaitSec);

    await test.step(`Step 1: Verify WhatsApp Web route & send "${baselineWa.InboundMessage}" live`, async () => {
      expect(waTabPage!.url().toLowerCase()).toContain(waDomain);
      await alignPendingConversationState(
        baselineWa.InboundMessage,
        baselineWa.PatientName,
        baselineWa.ExpectedLocale,
        baselineWa.SubmitMethod
      );
      const { reply, options } = await runClosedLoopTurn(baselineWa.InboundMessage, baselineWa.SubmitMethod, 25000);
      logger.info(`[TC-WA-027] Live Bot Reply: "${reply.replace(/\s+/g, ' ')}" | Buttons: [${options.join(', ')}]`);
      assertAgentTurnOutcome({
        scenarioId: 'TC-WA-027',
        reply,
        userPrompt: baselineWa.InboundMessage,
        expectedKeywordPattern: baselineWa.ExpectedResponseKeyword,
        expectedLocale: baselineWa.ExpectedLocale ? baselineWa.ExpectedLocale : undefined,
        renderedOptions: options,
      });
      await waPage!.captureScreenshot(testInfo, 'TC-WA-027-LiveHandshake');
    });
  });

  for (const tcId of [
    'TC-WA-028',
    'TC-WA-029',
    'TC-WA-030',
    'TC-WA-031',
    'TC-WA-032',
    'TC-WA-033',
    'TC-WA-034',
    'TC-WA-035',
    'TC-WA-036',
    'TC-WA-037',
    'TC-WA-038',
    'TC-WA-039',
    'TC-WA-040',
    'TC-WA-041',
    'TC-WA-042',
    'TC-WA-043',
    'TC-WA-044',
    'TC-WA-045',
    'TC-WA-046',
  ] as const) {
    const row = getWhatsAppExcelData(tcId);
    test(`[${tcId}] ${row.TestTitle}`, async ({}, testInfo) => {
      test.setTimeout(180000);
      allure.story(row.Category);
      allure.severity('critical');

      const qrWaitSec = Number(row.QrWaitSeconds) > 0 ? Number(row.QrWaitSeconds) : envCfg.whatsappQrWaitSeconds;
      await ensureWhatsAppChatReady(qrWaitSec);

      await test.step(`Execute closed-loop WhatsApp Bot turn: "${row.InboundMessage}"`, async () => {
        if (tcId === 'TC-WA-046') {
          await alignPendingConversationState(row.InboundMessage, row.PatientName, row.ExpectedLocale, row.SubmitMethod);
          const [invalidPayload, recoveryCmd] = String(row.SecondaryMessage).split(';;');
          const { reply: invalidReply } = await runClosedLoopTurn(invalidPayload, row.SubmitMethod, 25000);
          if (!invalidReply || !invalidReply.trim()) {
            throw new Error(
              `BLOCKED (Env): [${tcId}] WhatsApp agent did not reply to invalid payload within wait window (session cooldown / rate-limit).`
            );
          }

          const { reply, options } = await runClosedLoopTurn(recoveryCmd, row.SubmitMethod, 25000);
          assertAgentTurnOutcome({
            scenarioId: tcId,
            reply,
            userPrompt: recoveryCmd,
            expectedKeywordPattern: row.ExpectedResponseKeyword,
            renderedOptions: options,
          });
          await waPage!.captureScreenshot(testInfo, `${tcId}-LiveReply`);
          return;
        }

        const cmd = String(row.InboundMessage);
        await alignPendingConversationState(cmd, row.PatientName, row.ExpectedLocale, row.SubmitMethod);

        let { reply, options } = await runClosedLoopTurn(cmd, row.SubmitMethod, 25000);
        const state = classifyWhatsAppConversationState(reply, options);
        const secondary = row.SecondaryMessage && row.SecondaryMessage !== 'None' ? String(row.SecondaryMessage) : '';
        if (secondary) {
          const rx = new RegExp(row.ExpectedResponseKeyword, 'i');
          const combinedNow = [reply, ...options].join(' | ');
          if (!reply || state === 'PATIENT_SELECT_PROMPT' || state === 'LANGUAGE_PROMPT' || !rx.test(combinedNow)) {
            const nextAction =
              state === 'PATIENT_SELECT_PROMPT' && options.some((o) => o.toLowerCase() === String(row.PatientName).toLowerCase())
                ? String(row.PatientName)
                : secondary;
            const followUp = await runClosedLoopTurn(nextAction, row.SubmitMethod, 25000);
            if (followUp.reply) {
              reply = followUp.reply;
              options = followUp.options;
            }
          }
        }

        logger.info(`[${tcId}] Prompt="${cmd}" -> BotReply="${reply.replace(/\s+/g, ' ')}" | Options=[${options.join(', ')}]`);
        assertAgentTurnOutcome({
          scenarioId: tcId,
          reply,
          userPrompt: cmd,
          expectedKeywordPattern: row.ExpectedResponseKeyword,
          expectedLocale: row.ExpectedLocale ? row.ExpectedLocale : undefined,
          renderedOptions: options,
        });
        await waPage!.captureScreenshot(testInfo, `${tcId}-LiveReply`);

        if (row.ExpectedLocale && defaultLang && row.ExpectedLocale !== baselineWa.ExpectedLocale) {
          await runClosedLoopTurn(defaultLang, row.SubmitMethod, 15000);
        }
      });
    });
  }
});
