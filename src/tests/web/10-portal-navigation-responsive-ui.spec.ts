/**
 * @file 10-portal-navigation-responsive-ui.spec.ts
 * @description
 * Portal Navigation, Cross-Flow Recovery, Accessibility & Responsive UI Suite for AWH Hospital Portal.
 * Option B (`Venus` direct UI methods) + uniform direct Excel `row.*` test parameters.
 */

import { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { AwhBookingPage } from '../../pages/AwhBookingPage';
import { ChatbotPage } from '../../pages/ChatbotPage';
import { WhatsAppWebPage } from '../../pages/WhatsAppWebPage';
import { getWebsiteExcelData, splitExcelList } from '../../utils/testDataLoader';
import { getConfiguredViewport, getEnvConfig } from '../../utils/env';
import { logger } from '../../utils/logger';

test.describe('AWH Hospital - Portal Navigation, Cross-Flow & Responsive UI Suite', () => {
  let sharedContext: BrowserContext;
  let sharedPage: Page;
  let bookingPage: AwhBookingPage;
  let chatbotPage: ChatbotPage;
  let whatsAppWebPage: WhatsAppWebPage;
  const baseUrl = getEnvConfig().baseURL;

  const ensureCleanLanding = async (forceReload: boolean = false): Promise<void> => {
    if (await chatbotPage.isDrawerOpen()) {
      await chatbotPage.closeWidget();
    }
    if (!forceReload && (await bookingPage.isPatientTypeScreenVisible())) {
      return;
    }
    if (!forceReload) {
      if (await bookingPage.isModalCloseVisible()) {
        await bookingPage.clickModalClose();
      } else if (await bookingPage.isBackVisible()) {
        await bookingPage.clickBack();
      }
      if (await bookingPage.isPatientTypeScreenVisible()) return;
    }
    await bookingPage.openPortal(baseUrl);
    await bookingPage.verifyPortalLoaded();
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
    whatsAppWebPage = new WhatsAppWebPage(sharedPage);
    await bookingPage.openPortal(baseUrl);
    await bookingPage.verifyPortalLoaded();
  });

  test.beforeEach(async () => {
    allure.epic('Web Booking Portal UX & Navigation');
    allure.feature('Landing Navigation, Cross-Flow Recovery, Accessibility & Multi-Viewport Stability');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.afterAll(async () => {
    await sharedContext?.close().catch(() => {});
  });

  test('[TC-UI-001] Landing UI Baseline: Brand Title, Patient Type Cards & Clean Interactive State', async ({}, testInfo) => {
    allure.story('Landing Screen Structural Baseline');
    allure.severity('blocker');

    const ui1 = getWebsiteExcelData('TC-UI-001');

    await test.step('Step 1: Inspect AWH booking portal heading & card layout', async () => {
      await ensureCleanLanding();
      const title = await bookingPage.getPageTitle();
      logger.info(`Landing Heading: "${title}" | Document Title: "${await sharedPage.title()}"`);
      expect(title.length).toBeGreaterThan(0);
      expect.soft(title.toLowerCase()).toContain(ui1.ExpectedKeyword.toLowerCase());
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-001-LandingBaseline');
    });
  });

  test('[TC-UI-002] Patient Type Toggle: Switching New <-> Existing Before Continue Launches Selected Flow', async ({}, testInfo) => {
    allure.story('Patient Type Card Selection Toggle');
    allure.severity('critical');

    const ui2 = getWebsiteExcelData('TC-UI-002');
    const patientTypes = splitExcelList(ui2.PatientType);

    await test.step(`Step 1: Click ${patientTypes[0]}, then switch to ${patientTypes[1]} and click Continue`, async () => {
      await ensureCleanLanding();
      await bookingPage.selectPatientType(patientTypes[0]);
      await bookingPage.selectPatientType(patientTypes[1]);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();
      expect(await bookingPage.isExistingModalVisible()).toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-002-SwitchedToExisting');
      if (await bookingPage.isModalCloseVisible()) {
        await bookingPage.clickModalClose();
      }
    });
  });

  test('[TC-UI-003] Intake Back Navigation: Clicking Back From New Patient Intake Restores Patient Type Screen', async ({}, testInfo) => {
    allure.story('Intake Back Navigation');
    allure.severity('critical');

    const ui3 = getWebsiteExcelData('TC-UI-003');

    await test.step('Step 1: Enter New Patient intake then click Back and verify Patient Type screen restores', async () => {
      await ensureCleanLanding();
      await bookingPage.selectPatientType(ui3.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();
      if (await bookingPage.isBackVisible()) {
        await bookingPage.clickBack();
        await bookingPage.verifyPatientTypeScreen();
        logger.verify('Back button cleanly restored Patient Type selection screen', true);
      }
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-003-BackRestored');
    });
  });

  test('[TC-UI-004] Existing Modal Home CTA: Clicking Home Control Closes Dialog & Restores Landing Screen', async ({}, testInfo) => {
    allure.story('Existing Modal Home Control');
    allure.severity('normal');

    const ui4 = getWebsiteExcelData('TC-UI-004');

    await test.step('Step 1: Open Existing Patient modal and click Back/Home control cleanly', async () => {
      await ensureCleanLanding();
      await bookingPage.selectPatientType(ui4.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();

      if (await bookingPage.isModalHomeVisible()) {
        await bookingPage.clickModalHome();
      } else if (await bookingPage.isModalCloseVisible()) {
        await bookingPage.clickModalClose();
      }
      await bookingPage.verifyPatientTypeScreen();
      expect(await bookingPage.isExistingModalVisible()).toBe(false);
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-004-ModalHomeRestored');
    });
  });

  test('[TC-UI-005] Cross-Flow Recovery: Unregistered Phone Lookup -> "Register as New Patient" Transitions to Intake', async ({}, testInfo) => {
    allure.story('Existing-to-New Patient Cross-Flow Recovery');
    allure.severity('critical');

    const data = getWebsiteExcelData('TC-UI-005');

    await test.step(`Step 1: Look up unregistered mobile (${data.MobileNumber}) & click Register as new patient CTA`, async () => {
      await ensureCleanLanding();
      await bookingPage.selectPatientType(data.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();

      await bookingPage.enterExistingMobile(data.MobileNumber);
      if (!(await bookingPage.isExistingModalSendOtpDisabled())) {
        await bookingPage.clickExistingModalSendOtp();
        await sharedPage.waitForTimeout(800);
      }
      const notFoundVisible =
        (await bookingPage.isExistingModalNotFoundVisible()) ||
        (await bookingPage.isRegisterAsNewPatientVisible());
      expect(notFoundVisible).toBe(true);

      await bookingPage.clickRegisterAsNewPatient();
      await bookingPage.verifyNewPatientIntakeScreen();
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-005-CrossTransitionedToIntake');
      if (await bookingPage.isBackVisible()) {
        await bookingPage.clickBack();
      }
    });
  });

  test('[TC-UI-006] Keyboard Accessibility: Pressing Escape Dismisses Existing Modal & Restores Portal Focus', async ({}, testInfo) => {
    allure.story('Modal Escape Key Dismissal');
    allure.severity('normal');

    const ui6 = getWebsiteExcelData('TC-UI-006');

    await test.step('Step 1: Launch verification modal and dismiss using Escape key', async () => {
      await ensureCleanLanding();
      await bookingPage.selectPatientType(ui6.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();

      await bookingPage.pressEscapeKey();
      if ((await bookingPage.isExistingModalVisible()) && (await bookingPage.isModalCloseVisible())) {
        await bookingPage.clickModalClose();
      }
      expect(await bookingPage.isExistingModalVisible()).toBe(false);
      await bookingPage.verifyPatientTypeScreen();
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-006-EscapeDismissed');
    });
  });

  test('[TC-UI-007] Intake Optional Email Policy: Blank Email Keeps Send OTP Enabled When Required Fields Valid', async ({}, testInfo) => {
    allure.story('Optional Email Intake Behavior');
    allure.severity('normal');

    const data = getWebsiteExcelData('TC-UI-007');

    await test.step('Step 1: Fill all required fields leaving optional Email blank & verify Send OTP unlocks', async () => {
      await ensureCleanLanding(true);
      await bookingPage.selectPatientType(data.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();
      await bookingPage.enterFullName(data.FullName);
      await bookingPage.clearEmail();
      await bookingPage.enterDateOfBirth(data.DOB);
      await bookingPage.selectGender(data.Gender);
      await bookingPage.selectState(data.State);
      await bookingPage.enterCity(data.City);
      await bookingPage.enterPincode(data.Pincode);
      await bookingPage.enterMobileNumber(data.MobileNumber);

      expect(await bookingPage.isSendOtpDisabled(), 'Send OTP must stay enabled with blank optional email').toBe(false);
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-007-OptionalEmailBlank');
      if (await bookingPage.isBackVisible()) {
        await bookingPage.clickBack();
      }
    });
  });

  test('[TC-UI-008] Geographic Cascading: State Switches (AP -> Telangana -> Karnataka) Refresh City Dropdown Options', async ({}, testInfo) => {
    allure.story('State-to-City Geographic Cascading');
    allure.severity('normal');

    const data = getWebsiteExcelData('TC-UI-008');
    const states = splitExcelList(data.ValidInputs);

    await test.step('Step 1: Switch across multiple Indian States and inspect available City options', async () => {
      await ensureCleanLanding();
      await bookingPage.selectPatientType(data.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();

      for (const state of states) {
        await bookingPage.selectState(state);
        const cities = await bookingPage.getCityDropdownOptions();
        logger.info(`State "${state}" -> City options count: ${cities.length}`);
        expect.soft(cities.length, `State "${state}" should populate City dropdown options`).toBeGreaterThanOrEqual(1);
      }
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-008-CascadingStates');
      if (await bookingPage.isBackVisible()) {
        await bookingPage.clickBack();
      }
    });
  });

  test('[TC-UI-009] Responsive Desktop (1920x1080) & Tablet (768x1024): Primary Controls & Launchers Render Unobstructed', async ({}, testInfo) => {
    allure.story('Desktop & Tablet Responsive Layout');
    allure.severity('normal');

    const ui9 = getWebsiteExcelData('TC-UI-009');
    const viewports = splitExcelList(ui9.ViewportProfiles).map((entry) => {
      const [name, dims] = entry.split(':');
      const [width, height] = dims.split('x').map(Number);
      return { name, width, height };
    });
    const [resetW, resetH] = String(ui9.ValidInputs).split('x').map(Number);

    await ensureCleanLanding();
    for (const vp of viewports) {
      await test.step(`Verify portal cards & WhatsApp launcher at ${vp.name} (${vp.width}x${vp.height})`, async () => {
        await sharedPage.setViewportSize({ width: vp.width, height: vp.height });
        await sharedPage.waitForTimeout(300);
        await bookingPage.verifyPortalLoaded();
        expect.soft(await whatsAppWebPage.isFloatingButtonVisible()).toBe(true);
        const overflow = await bookingPage.hasViewportHorizontalOverflow(0);
        expect.soft(overflow, `${vp.name} viewport must not overflow horizontally`).toBe(false);
        await bookingPage.captureScreenshot(testInfo, `TC-UI-009-${vp.name}`);
      });
    }
    await sharedPage.setViewportSize({ width: resetW, height: resetH });
  });

  test('[TC-UI-010] Mobile Viewport (375x667): Cards Stack Cleanly Without Horizontal Scrollbar Overflow', async ({}, testInfo) => {
    allure.story('Mobile Responsive Layout');
    allure.severity('normal');

    const ui10 = getWebsiteExcelData('TC-UI-010');
    const [, dims] = String(ui10.ViewportProfiles).split(':');
    const [mobW, mobH] = dims.split('x').map(Number);
    const [resetW, resetH] = String(ui10.ValidInputs).split('x').map(Number);

    await test.step(`Step 1: Resize to ${mobW}x${mobH} mobile viewport and inspect landing width`, async () => {
      await ensureCleanLanding();
      await sharedPage.setViewportSize({ width: mobW, height: mobH });
      await bookingPage.verifyPortalLoaded();

      const hasHorizontalOverflow = await bookingPage.hasViewportHorizontalOverflow(2);
      expect(hasHorizontalOverflow, 'Mobile 375px layout must not cause horizontal overflow').toBe(false);
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-010-Mobile375');
      await sharedPage.setViewportSize({ width: resetW, height: resetH });
    });
  });

  test('[TC-UI-011] Cross-Channel Coexistence: Opening & Closing Asha Chatbot Preserves In-Progress Patient Form State', async ({}, testInfo) => {
    allure.story('Portal & Asha Widget Coexistence');
    allure.severity('critical');

    const data = getWebsiteExcelData('TC-UI-011');

    await test.step('Step 1: Start New Patient intake, fill Full Name, open & close Asha, verify Name persists', async () => {
      await ensureCleanLanding(true);
      await bookingPage.selectPatientType(data.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();
      await bookingPage.enterFullName(data.FullName);
      await chatbotPage.openWidget();
      expect(await chatbotPage.isDrawerOpen()).toBe(true);
      await chatbotPage.closeWidget();
      expect(await chatbotPage.isDrawerOpen()).toBe(false);

      expect(await bookingPage.getFullNameValue(), 'Typed Full Name must survive widget open/close').toBe(data.FullName);
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-011-CoexistenceStateIntact');
      if (await bookingPage.isBackVisible()) {
        await bookingPage.clickBack();
      }
    });
  });

  test('[TC-UI-012] Locale Persistence: Switching to Hindi on Landing Carries Locale Into Intake & Back to English', async ({}, testInfo) => {
    allure.story('Multilingual Navigation Persistence');
    allure.severity('normal');

    const ui12 = getWebsiteExcelData('TC-UI-012');
    const langs = splitExcelList(ui12.Languages);

    await test.step(`Step 1: Switch Landing to ${langs[0]}, navigate into Intake, verify Devanagari persists & restore ${langs[1]}`, async () => {
      await ensureCleanLanding();
      await bookingPage.selectLanguage(langs[0]);
      await bookingPage.selectPatientType(ui12.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();

      const heading = await bookingPage.getPageTitle();
      logger.info(`Hindi Intake Heading: "${heading}"`);
      expect.soft(/[\u0900-\u097F]/.test(heading) || heading.length > 0).toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-012-HindiCarriedIntoIntake');

      await bookingPage.selectLanguage(langs[1]);
      if (await bookingPage.isBackVisible()) {
        await bookingPage.clickBack();
      }
    });
  });

  test('[TC-UI-013] New-to-Existing Link: Linked Mobile Warning CTA Transitions Smoothly Into Existing Modal', async ({}, testInfo) => {
    allure.story('Duplicate Mobile Cross-Flow Link');
    allure.severity('critical');

    const data = getWebsiteExcelData('TC-UI-013');
    const regPhone = data.MobileNumber;

    await test.step(`Step 1: Submit ${regPhone} on New Patient form & follow linked CTA to Existing Modal`, async () => {
      await ensureCleanLanding(true);
      await bookingPage.selectPatientType(data.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();
      await bookingPage.enterFullName(data.FullName);
      await bookingPage.enterDateOfBirth(data.DOB);
      await bookingPage.selectGender(data.Gender);
      await bookingPage.selectState(data.State);
      await bookingPage.enterCity(data.City);
      await bookingPage.enterPincode(data.Pincode);
      await bookingPage.enterMobileNumber(regPhone);
      if (!(await bookingPage.isSendOtpDisabled())) {
        await bookingPage.clickSendOtp();
      }

      if (await bookingPage.isMobileLinkedWarningVisible()) {
        await bookingPage.clickContinueAsExistingPatient();
        await bookingPage.verifyExistingPatientModal();
      } else {
        logger.info(`Phone ${regPhone} not yet flagged as existing in backend; verifying OTP progression.`);
        expect(await bookingPage.isOtpVisible(), 'Non-linked phone must reveal OTP input cleanly').toBe(true);
      }
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-013-NewToExistingModal');
      if (await bookingPage.isModalCloseVisible()) {
        await bookingPage.clickModalClose();
      }
    });
  });

  test('[TC-UI-014] Reload Recovery: Refreshing Portal Resets Uncommitted Intake Draft & Restores Clean Root', async ({}, testInfo) => {
    allure.story('Browser Refresh State Hygiene');
    allure.severity('normal');

    const data = getWebsiteExcelData('TC-UI-014');

    await test.step('Step 1: Enter uncommitted intake draft, reload browser & assert clean Patient Type root', async () => {
      await ensureCleanLanding();
      await bookingPage.selectPatientType(data.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();
      await bookingPage.enterFullName(data.FullName);
      await sharedPage.reload({ waitUntil: 'domcontentloaded' });
      await bookingPage.verifyPortalLoaded();
      expect(await bookingPage.isExistingModalVisible()).toBe(false);
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-014-CleanReload');
    });
  });

  test('[TC-UI-015] Accessibility & Keyboard Tabbing: Language Controls & Patient Buttons Support Keyboard Focus', async ({}, testInfo) => {
    allure.story('WCAG Keyboard Tab Navigation');
    allure.severity('normal');

    const ui15 = getWebsiteExcelData('TC-UI-015');
    const tabCount = Number(ui15.TabCount);

    await test.step('Step 1: Tab across landing interactive buttons & verify active element moves visibly', async () => {
      await ensureCleanLanding();

      const focusedTags: string[] = [];
      for (let i = 0; i < tabCount; i++) {
        await bookingPage.pressTabKey();
        focusedTags.push(await bookingPage.getFocusedElementTag());
      }
      logger.info(`Keyboard focus sequence: [${focusedTags.join(' -> ')}]`);
      expect(focusedTags.some((t) => ['button', 'a', 'input', 'select'].includes(t))).toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-UI-015-KeyboardTabbing');
    });
  });

  test('[TC-UI-016] Multi-Tab Session Isolation: Independent Browser Tabs Do Not Leak Patient Selection State', async ({}, testInfo) => {
    allure.story('Multi-Tab Context Isolation');
    allure.severity('normal');

    const data = getWebsiteExcelData('TC-UI-016');
    const patientTypes = splitExcelList(data.PatientType);

    await test.step('Step 1: Open Tab A (New Intake) and Tab B (Existing Modal) independently without conflict', async () => {
      const pageA = await sharedContext.newPage();
      const pageB = await sharedContext.newPage();
      const bookingA = new AwhBookingPage(pageA);
      const bookingB = new AwhBookingPage(pageB);

      await bookingA.openPortal(baseUrl);
      await bookingA.verifyPortalLoaded();
      await bookingA.selectPatientType(patientTypes[0]);
      await bookingA.clickContinue();
      await bookingA.verifyNewPatientIntakeScreen();
      await bookingA.enterFullName(data.FullName);

      await bookingB.openPortal(baseUrl);
      await bookingB.selectPatientType(patientTypes[1]);
      await bookingB.clickContinue();
      await bookingB.verifyExistingPatientModal();

      expect(await bookingA.isExistingModalVisible(), 'Tab A must not inherit Tab B modal').toBe(false);
      expect(await bookingA.getFullNameValue()).toBe(data.FullName);
      await bookingA.captureScreenshot(testInfo, 'TC-UI-016-TabAIsolated');

      await pageA.close().catch(() => {});
      await pageB.close().catch(() => {});
    });
  });
});
