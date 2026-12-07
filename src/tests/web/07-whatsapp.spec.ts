/**
 * @file 07-whatsapp.spec.ts
 * @description
 * WhatsApp Channel Integration & Live WhatsApp Web Bot Agent Suite (Channel 3) —
 * Option B direct WhatsApp UI methods + uniform Excel `row.*` parameters.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { AwhBookingPage } from '../../pages/AwhBookingPage';
import { WhatsAppWebPage } from '../../pages/WhatsAppWebPage';
import { getWhatsAppExcelData, splitExcelList } from '../../utils/testDataLoader';
import { getConfiguredViewport, getEnvConfig } from '../../utils/env';
import { logger } from '../../utils/logger';
import { assertAgentTurnOutcome, classifyWhatsAppConversationState } from '../../utils/assertions';

test.describe('AWH Hospital - WhatsApp Portal & Live Bot Agent Suite (Channel 3)', () => {
  let sharedContext: BrowserContext;
  let portalPage: Page;
  let bookingPage: AwhBookingPage;
  let portalWaPage: WhatsAppWebPage;
  let waTabPage: Page | undefined;
  let waPage: WhatsAppWebPage | undefined;

  const envCfg = getEnvConfig();
  const baseUrl = envCfg.baseURL;
  const baselineWa = getWhatsAppExcelData('TC-WA-004');
  const helpline = String(baselineWa.HelplinePhone).replace(/\D/g, '');
  const waDomain = new URL(baselineWa.WhatsAppWebUrl).hostname.replace(/^web\./, '');
  const waProfileDir = path.join(os.homedir(), '.awh-whatsapp-profile');
  const defaultLang = baselineWa.Languages;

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
    portalWaPage = new WhatsAppWebPage(portalPage);
    await bookingPage.openPortal(baseUrl);
    await bookingPage.verifyPortalLoaded();
  });

  test.beforeEach(async () => {
    allure.epic('Omnichannel WhatsApp Integration (Channel 3)');
    allure.feature('Portal Helpline CTA, Gateway Routing & WhatsApp Bot Flows');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.afterAll(async () => {
    if (waPage) {
      await waPage.flushSession().catch(() => {});
    }
    await sharedContext?.close().catch(() => {});
  });

  test('[TC-WA-001] Portal CTA: Floating WhatsApp Helpline Button, SVG Icon & Layout Visibility', async ({}, testInfo) => {
    allure.story('Floating WhatsApp Launcher Visibility');
    allure.severity('blocker');

    const data = getWhatsAppExcelData('TC-WA-001');

    await test.step('Step 1: Verify floating WhatsApp CTA icon & bounding box on loaded portal', async () => {
      await bookingPage.verifyPortalLoaded();
      await portalWaPage.verifyHelplineButtonDisplayed();

      expect(await portalWaPage.isFloatingButtonVisible()).toBe(true);
      expect.soft(await portalWaPage.isFloatingIconVisible()).toBe(true);
      const bbox = await portalWaPage.getHelplineBoundingBox();
      expect(bbox).not.toBeNull();
      expect(bbox?.width).toBeGreaterThanOrEqual(Number(data.MinDimension));
      await portalWaPage.captureScreenshot(testInfo, 'TC-WA-001-LauncherVisible');
    });
  });

  test('[TC-WA-002] Gateway Routing: Official Helpline (+1 617 644 4787) Href, _blank Target & Popup Launch', async ({}, testInfo) => {
    allure.story('WhatsApp Deep-Link Popup Gateway');
    allure.severity('critical');

    const data = getWhatsAppExcelData('TC-WA-002');
    const expectedPhone = String(data.HelplinePhone).replace(/\D/g, '');

    await test.step(`Step 1: Inspect deep-link href (${expectedPhone}), target & popup tab launch`, async () => {
      await bookingPage.verifyPortalLoaded();

      const targetUrl = new URL(data.TargetUrl);
      const href = await portalWaPage.getHelplineHref();
      const target = await portalWaPage.getHelplineTarget();
      expect(href).toContain(targetUrl.hostname);
      expect(href).toContain(expectedPhone);
      expect.soft(target).toBe(data.ExpectedTarget);

      const popup = await portalWaPage.clickHelplineButtonForPopup();
      expect(popup.url()).toContain(expectedPhone);
      await portalWaPage.captureScreenshot(testInfo, 'TC-WA-002-GatewayPopup');
      if (popup !== portalPage) await popup.close().catch(() => {});
    });
  });

  test('[TC-WA-003] Responsive UI: Floating WhatsApp Button Remains Unobstructed Across Viewports', async ({}, testInfo) => {
    allure.story('Responsive Viewport Integrity');
    allure.severity('normal');

    const data = getWhatsAppExcelData('TC-WA-003');
    const viewports = splitExcelList(data.ViewportProfiles).map((entry) => {
      const [name, dims] = entry.split(':');
      const [width, height] = dims.split('x').map(Number);
      return { name, width, height };
    });
    const [resetW, resetH] = String(data.ValidInputs).split('x').map(Number);

    for (const vp of viewports) {
      await test.step(`Inspect WhatsApp CTA on ${vp.name} (${vp.width}x${vp.height})`, async () => {
        await portalPage.setViewportSize({ width: vp.width, height: vp.height });
        await portalPage.waitForTimeout(300);
        expect(await portalWaPage.isFloatingButtonVisible()).toBe(true);
        const box = await portalWaPage.getHelplineBoundingBox();
        expect(box?.x).toBeGreaterThanOrEqual(0);
        expect(box?.y).toBeGreaterThan(0);
        await portalWaPage.captureScreenshot(testInfo, `TC-WA-003-${vp.name}`);
      });
    }
    await portalPage.setViewportSize({ width: resetW, height: resetH });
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

  const executeWhatsAppScenario = async (tcId: string, row: any, testInfo: any): Promise<void> => {
    const cmd = String(row.InboundMessage);
    await test.step(`Execute closed-loop WhatsApp agent turn: "${cmd}"`, async () => {
      await alignPendingConversationState(cmd, row.PatientName, row.ExpectedLocale, row.SubmitMethod);

      let { reply, options } = await runClosedLoopTurn(cmd, row.SubmitMethod, 25000);
      let state = classifyWhatsAppConversationState(reply, options);

      if (state === 'EXPIRED_OPTION') {
        const preReset = await runClosedLoopTurn(cmd, row.SubmitMethod, 25000);
        reply = preReset.reply;
        options = preReset.options;
        state = classifyWhatsAppConversationState(reply, options);
      }

      const secondary = row.SecondaryMessage && row.SecondaryMessage !== 'None' ? String(row.SecondaryMessage) : '';
      if (secondary) {
        const rx = new RegExp(row.ExpectedResponseKeyword, 'i');
        const combinedNow = [reply, ...options].join(' | ');
        const needsContinuation =
          !reply ||
          state === 'LANGUAGE_PROMPT' ||
          state === 'PATIENT_SELECT_PROMPT' ||
          !rx.test(combinedNow);
        if (needsContinuation) {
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

      logger.info(`[${tcId}] Prompt="${cmd}" -> BotReply="${reply.replace(/\s+/g, ' ')}" | Buttons=[${options.join(', ')}]`);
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
  };

  test('[TC-WA-004] Connect web.whatsapp.com Helpline & Execute Initial Live Bot Handshake', async ({}, testInfo) => {
    test.setTimeout(180000);
    allure.story('WhatsApp Web Session Handshake & Initial Command');
    allure.severity('critical');

    const qrWaitSec = Number(baselineWa.QrWaitSeconds) > 0 ? Number(baselineWa.QrWaitSeconds) : envCfg.whatsappQrWaitSeconds;
    await ensureWhatsAppChatReady(qrWaitSec);
    expect(waTabPage!.url().toLowerCase()).toContain(waDomain);
    await executeWhatsAppScenario('TC-WA-004', baselineWa, testInfo);
  });

  for (const tcId of [
    'TC-WA-005',
    'TC-WA-006',
    'TC-WA-007',
    'TC-WA-008',
    'TC-WA-009',
    'TC-WA-010',
    'TC-WA-011',
    'TC-WA-012',
    'TC-WA-013',
    'TC-WA-014',
    'TC-WA-015',
    'TC-WA-016',
    'TC-WA-017',
    'TC-WA-018',
    'TC-WA-019',
    'TC-WA-020',
  ] as const) {
    const row = getWhatsAppExcelData(tcId);
    test(`[${tcId}] ${row.TestTitle}`, async ({}, testInfo) => {
      test.setTimeout(180000);
      allure.story(row.Category);
      allure.severity('critical');

      const qrWaitSec = Number(row.QrWaitSeconds) > 0 ? Number(row.QrWaitSeconds) : envCfg.whatsappQrWaitSeconds;
      await ensureWhatsAppChatReady(qrWaitSec);
      await executeWhatsAppScenario(tcId, row, testInfo);
    });
  }
});
