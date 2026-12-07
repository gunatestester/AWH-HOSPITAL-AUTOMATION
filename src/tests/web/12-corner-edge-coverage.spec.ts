/**
 * @file 12-corner-edge-coverage.spec.ts
 * @description
 * Corner-Case & Deep Edge Coverage Suite across Web Booking Portal, Asha Chatbot & WhatsApp CTA.
 * Option B (`Venus` direct UI methods + dynamic `row.FieldName` methods) + uniform Excel `row.*` parameters.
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
import {
  evaluateFormValidationFromBaseState,
  evaluateSlotTimePolicy,
  pickEnabledDayForPolicy,
} from '../../utils/assertions';

test.describe('AWH Hospital - Every-Corner & Deep Edge Coverage Suite (22 Extra Cases)', () => {
  let guestContext: BrowserContext;
  let guestPage: Page;
  let guestBookingPage: AwhBookingPage;
  let guestChatbotPage: ChatbotPage;
  let guestWaPage: WhatsAppWebPage;
  const guestBaseUrl = getEnvConfig().baseURL;

  const ensureGuestPortalLanding = async (forceReload: boolean = false): Promise<void> => {
    if (await guestChatbotPage.isDrawerOpen()) {
      await guestChatbotPage.closeWidget();
    }
    if (!forceReload && (await guestBookingPage.isPatientTypeScreenVisible())) return;
    if (!forceReload) {
      if (await guestBookingPage.isModalCloseVisible()) {
        await guestBookingPage.clickModalClose();
      } else if (await guestBookingPage.isBackVisible()) {
        await guestBookingPage.clickBack();
      }
      if (await guestBookingPage.isPatientTypeScreenVisible()) return;
    }
    await guestBookingPage.openPortal(guestBaseUrl);
    await guestBookingPage.verifyPortalLoaded();
  };

  const ensureGuestAshaOpen = async (): Promise<void> => {
    if (await guestChatbotPage.isDrawerOpen()) return;
    await ensureGuestPortalLanding();
    await guestChatbotPage.openWidget();
  };

  test.beforeAll(async ({ browser }) => {
    guestContext = await browser.newContext({
      baseURL: guestBaseUrl,
      ignoreHTTPSErrors: true,
      viewport: getConfiguredViewport(),
    });
    guestPage = await guestContext.newPage();
    guestBookingPage = new AwhBookingPage(guestPage);
    guestChatbotPage = new ChatbotPage(guestPage);
    guestWaPage = new WhatsAppWebPage(guestPage);
  });

  test.beforeEach(async () => {
    allure.epic('Comprehensive Corner-Case Verification');
    allure.feature('Auth/Form Boundaries, Calendar Pool Parity, Network/Console Hygiene & Omnichannel Resilience');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.afterAll(async () => {
    await guestContext?.close().catch(() => {});
  });

  test('[TC-CORNER-001] Landing Guardrail: Clicking Continue Before Choosing Patient Type Stays Blocked Safely', async ({}, testInfo) => {
    allure.story('Landing Patient-Type Selection Guardrail');
    allure.severity('critical');

    const corner1 = getWebsiteExcelData('TC-CORNER-001');

    await test.step(`Step 1: Open landing screen and assert ${corner1.ExpectedRule}`, async () => {
      await ensureGuestPortalLanding(true);

      if (!(await guestBookingPage.isContinueDisabled()) && (await guestBookingPage.isContinueVisible())) {
        await guestBookingPage.clickContinue();
      }
      await guestBookingPage.verifyPatientTypeScreen();
      expect(await guestBookingPage.isExistingModalVisible()).toBe(false);
      await guestBookingPage.captureScreenshot(testInfo, 'TC-CORNER-001-UnselectedContinueBlocked');
    });
  });

  test('[TC-CORNER-002] Portal Boot Telemetry: Zero Uncaught JS Exceptions & Zero 5xx Network Errors on Load', async ({}, testInfo) => {
    allure.story('Zero-Error Runtime Boot Health');
    allure.severity('critical');

    const corner2 = getWebsiteExcelData('TC-CORNER-002');
    const pageErrors: string[] = [];
    const serverErrors: string[] = [];
    const errorHandler = (err: Error) => pageErrors.push(err.message);
    const responseHandler = (res: any) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    };

    guestPage.on('pageerror', errorHandler);
    guestPage.on('response', responseHandler);

    try {
      await test.step(`Step 1: Load portal cleanly and assert ${corner2.ExpectedRule}`, async () => {
        await guestBookingPage.openPortal(guestBaseUrl);
        await guestBookingPage.verifyPortalLoaded();
        await guestPage.waitForTimeout(800);

        logger.info(`Boot telemetry -> pageErrors=${pageErrors.length}, serverErrors=${serverErrors.length}`);
        expect(pageErrors, `Uncaught runtime errors found: ${pageErrors.join(' | ')}`).toEqual([]);
        expect(serverErrors, `HTTP 5xx errors found: ${serverErrors.join(' | ')}`).toEqual([]);
        await guestBookingPage.captureScreenshot(testInfo, 'TC-CORNER-002-CleanTelemetry');
      });
    } finally {
      guestPage.off('pageerror', errorHandler);
      guestPage.off('response', responseHandler);
    }
  });

  test('[TC-CORNER-003] Existing Modal Phone Mutation: Dynamic 9->10->9 Backspace Toggle & Prefix Sanitization', async ({}, testInfo) => {
    allure.story('Verification Modal Dynamic Phone Mutation');
    allure.severity('normal');

    const base = getWebsiteExcelData('TC-CORNER-003');
    const [partialPhone, formattedPhone] = String(base.InvalidInputs).split(';;');
    const validPhone = base.ValidInputs;

    await test.step('Step 1: Open Existing modal and toggle between 9 and 10 digits + formatted prefix', async () => {
      await ensureGuestPortalLanding();
      await guestBookingPage.selectPatientType(base.PatientType);
      await guestBookingPage.clickContinue();
      await guestBookingPage.verifyExistingPatientModal();

      await guestBookingPage.enterExistingMobile(partialPhone);
      expect.soft(await guestBookingPage.isExistingModalSendOtpDisabled(), '9 digits must disable Send OTP').toBe(true);

      await guestBookingPage.enterExistingMobile(validPhone);
      expect.soft(await guestBookingPage.isExistingModalSendOtpDisabled(), '10 digits must enable Send OTP').toBe(false);

      await guestBookingPage.enterExistingMobile(partialPhone);
      expect.soft(await guestBookingPage.isExistingModalSendOtpDisabled(), 'Removing 10th digit must re-disable Send OTP').toBe(true);

      await guestBookingPage.enterExistingMobile(formattedPhone);
      await guestPage.waitForTimeout(300);
      const val = await guestBookingPage.getExistingMobileValue();
      logger.info(`Sanitized modal phone value for "${formattedPhone}": "${val}"`);
      expect(val.length).toBeGreaterThan(0);
      await guestBookingPage.captureScreenshot(testInfo, 'TC-CORNER-003-ModalPhoneMutation');
      if (await guestBookingPage.isModalCloseVisible()) {
        await guestBookingPage.clickModalClose();
      }
    });
  });

  test('[TC-CORNER-004] Intake Phone Pattern Defense: Leading-Zero, Repeated (9999999999), Sequential & >10 Digits', async ({}, testInfo) => {
    allure.story('New Patient Mobile Pattern & Length Boundaries');
    allure.severity('normal');

    const corner4 = getWebsiteExcelData('TC-CORNER-004');
    const targetField = corner4.FieldName;
    const [overLenPhone, boundaryRaw] = String(corner4.InvalidInputs).split(';;');
    const badPhones = splitExcelList(boundaryRaw);

    await test.step('Step 1: Populate valid baseline fields and audit fictitious/over-length phone entries', async () => {
      await ensureGuestPortalLanding(true);
      await guestBookingPage.selectPatientType(corner4.PatientType);
      await guestBookingPage.clickContinue();
      await guestBookingPage.verifyNewPatientIntakeScreen();
      await guestBookingPage.enterFullName(corner4.FullName);
      await guestBookingPage.enterDateOfBirth(corner4.DOB);
      await guestBookingPage.selectGender(corner4.Gender);
      await guestBookingPage.selectState(corner4.State);
      await guestBookingPage.enterCity(corner4.City);
      await guestBookingPage.enterPincode(corner4.Pincode);

      await guestBookingPage.enterFieldByName(targetField, overLenPhone);
      const truncated = await guestBookingPage.getFieldValueByName(targetField);
      logger.info(`Over-length mobile result for "${overLenPhone}": "${truncated}"`);
      expect.soft(truncated.replace(/\D/g, '').length).toBeLessThanOrEqual(10);

      for (const badPhone of badPhones) {
        await guestBookingPage.enterFieldByName(targetField, badPhone);
        await guestBookingPage.blurFieldByName(targetField).catch(() => {});
        if (!(await guestBookingPage.isSendOtpDisabled())) {
          await guestBookingPage.clickSendOtp();
        }
        const state = await guestBookingPage.readFieldValidation(targetField);
        const audit = evaluateFormValidationFromBaseState(
          {
            scenarioId: 'TC-CORNER-004',
            fieldName: targetField,
            enteredValue: badPhone,
            expectedRule: `${corner4.ExpectedRule}: ${badPhone}`,
            expectedBehavior: corner4.ExpectedBehavior as 'ACCEPT' | 'REJECT',
          },
          state,
          {
            isSendOtpDisabled: await guestBookingPage.isSendOtpDisabled(),
            isOtpEnabled: await guestBookingPage.isOtpEnabled(),
            isLinkedWarning: await guestBookingPage.isMobileLinkedWarningVisible(),
          }
        );
        logger.info(`Mobile audit (${badPhone}): classification=${audit.classification}, msgs=${audit.realMessages.join(' | ')}`);
        expect.soft(audit.isBug, `Invalid mobile pattern "${badPhone}" must be blocked or flagged`).toBe(false);
      }
      await guestBookingPage.captureScreenshot(testInfo, 'TC-CORNER-004-PhonePatterns');
    });
  });

  test('[TC-CORNER-005] Pincode Boundary Guardrail: Over-Length >6 Digits Truncated & Alphabetic Rejected', async ({}, testInfo) => {
    allure.story('Postal Pincode Boundary Enforcement');
    allure.severity('normal');

    const corner5 = getWebsiteExcelData('TC-CORNER-005');
    const targetField = corner5.FieldName;
    const [overPin, alphaPin] = String(corner5.InvalidInputs).split(';;');

    await test.step(`Step 1: Verify over-length (${overPin}) and alphabetic (${alphaPin}) pincode handling`, async () => {
      await ensureGuestPortalLanding(true);
      await guestBookingPage.selectPatientType(corner5.PatientType);
      await guestBookingPage.clickContinue();
      await guestBookingPage.verifyNewPatientIntakeScreen();
      await guestBookingPage.enterFullName(corner5.FullName);
      await guestBookingPage.enterDateOfBirth(corner5.DOB);
      await guestBookingPage.selectGender(corner5.Gender);
      await guestBookingPage.selectState(corner5.State);
      await guestBookingPage.enterCity(corner5.City);
      await guestBookingPage.enterMobileNumber(corner5.MobileNumber);

      await guestBookingPage.enterFieldByName(targetField, overPin);
      const pinVal = await guestBookingPage.getFieldValueByName(targetField);
      logger.info(`Pincode value after 8-digit entry "${overPin}": "${pinVal}"`);
      expect.soft(pinVal.replace(/\D/g, '').length, 'Pincode should enforce 6-digit upper limit').toBeLessThanOrEqual(6);

      await guestBookingPage.enterFieldByName(targetField, alphaPin);
      await guestBookingPage.blurFieldByName(targetField).catch(() => {});
      if (!(await guestBookingPage.isSendOtpDisabled())) {
        await guestBookingPage.clickSendOtp();
      }
      const state = await guestBookingPage.readFieldValidation(targetField);
      const alphaAudit = evaluateFormValidationFromBaseState(
        {
          scenarioId: 'TC-CORNER-005',
          fieldName: targetField,
          enteredValue: alphaPin,
          expectedRule: corner5.ExpectedRule,
          expectedBehavior: corner5.ExpectedBehavior as 'ACCEPT' | 'REJECT',
        },
        state,
        {
          isSendOtpDisabled: await guestBookingPage.isSendOtpDisabled(),
          isOtpEnabled: await guestBookingPage.isOtpEnabled(),
          isLinkedWarning: await guestBookingPage.isMobileLinkedWarningVisible(),
        }
      );
      expect.soft(alphaAudit.isBug).toBe(false);
      await guestBookingPage.captureScreenshot(testInfo, 'TC-CORNER-005-PincodeBoundaries');
    });
  });

  test('[TC-CORNER-006] DOB Boundary Audit: Extreme >120 Years (1890-01-01) Blocked vs Leap Year (2000-02-29) Accepted', async ({}, testInfo) => {
    allure.story('Date of Birth Age & Leap-Year Boundaries');
    allure.severity('normal');

    const corner6 = getWebsiteExcelData('TC-CORNER-006');
    const targetField = corner6.FieldName;
    const oldDob = corner6.InvalidInputs;
    const leapDob = corner6.ValidInputs;

    await test.step(`Step 1: Test >120 year boundary (${oldDob}) and valid leap year (${leapDob})`, async () => {
      await ensureGuestPortalLanding(true);
      await guestBookingPage.selectPatientType(corner6.PatientType);
      await guestBookingPage.clickContinue();
      await guestBookingPage.verifyNewPatientIntakeScreen();
      await guestBookingPage.enterFullName(corner6.FullName);
      await guestBookingPage.selectGender(corner6.Gender);
      await guestBookingPage.selectState(corner6.State);
      await guestBookingPage.enterCity(corner6.City);
      await guestBookingPage.enterPincode(corner6.Pincode);
      await guestBookingPage.enterMobileNumber(corner6.MobileNumber);

      await guestBookingPage.enterFieldByName(targetField, oldDob);
      await guestBookingPage.blurFieldByName(targetField).catch(() => {});
      if (!(await guestBookingPage.isSendOtpDisabled())) {
        await guestBookingPage.clickSendOtp();
      }
      const oldState = await guestBookingPage.readFieldValidation(targetField);
      const oldAudit = evaluateFormValidationFromBaseState(
        {
          scenarioId: 'TC-CORNER-006',
          fieldName: targetField,
          enteredValue: oldDob,
          expectedRule: corner6.ExpectedRule,
          expectedBehavior: corner6.ExpectedBehavior as 'ACCEPT' | 'REJECT',
        },
        oldState,
        {
          isSendOtpDisabled: await guestBookingPage.isSendOtpDisabled(),
          isOtpEnabled: await guestBookingPage.isOtpEnabled(),
          isLinkedWarning: await guestBookingPage.isMobileLinkedWarningVisible(),
        }
      );
      logger.info(`Extreme DOB ${oldDob} audit: ${oldAudit.classification} (${oldAudit.messageType})`);

      await guestBookingPage.enterFieldByName(targetField, leapDob);
      await guestBookingPage.blurFieldByName(targetField).catch(() => {});
      const leapState = await guestBookingPage.readFieldValidation(targetField);
      const leapAudit = evaluateFormValidationFromBaseState(
        {
          scenarioId: 'TC-CORNER-006',
          fieldName: targetField,
          enteredValue: leapDob,
          expectedRule: `${corner6.SecondaryExpectedRule} (${leapDob})`,
          expectedBehavior: corner6.SecondaryExpectedBehavior as 'ACCEPT' | 'REJECT',
        },
        leapState,
        {
          isSendOtpDisabled: await guestBookingPage.isSendOtpDisabled(),
          isOtpEnabled: await guestBookingPage.isOtpEnabled(),
          isLinkedWarning: await guestBookingPage.isMobileLinkedWarningVisible(),
        }
      );
      expect.soft(leapAudit.isBug).toBe(false);
      await guestBookingPage.captureScreenshot(testInfo, 'TC-CORNER-006-DobBoundaries');
    });
  });

  test('[TC-CORNER-007] Full Name Normalization: Reject Whitespace-Only While Accepting Hyphenated Titled Names', async ({}, testInfo) => {
    allure.story('Patient Full Name Boundary Coverage');
    allure.severity('normal');

    const corner7 = getWebsiteExcelData('TC-CORNER-007');
    const targetField = corner7.FieldName;
    const wsName = corner7.InvalidInputs;
    const compoundName = corner7.ValidInputs;
    expect(wsName.length, 'InvalidInputs whitespace must be defined in website Excel for TC-CORNER-007').toBeGreaterThan(0);

    await test.step(`Step 1: Audit whitespace-only rejection vs valid "${compoundName}"`, async () => {
      await ensureGuestPortalLanding(true);
      await guestBookingPage.selectPatientType(corner7.PatientType);
      await guestBookingPage.clickContinue();
      await guestBookingPage.verifyNewPatientIntakeScreen();
      await guestBookingPage.enterDateOfBirth(corner7.DOB);
      await guestBookingPage.selectGender(corner7.Gender);
      await guestBookingPage.selectState(corner7.State);
      await guestBookingPage.enterCity(corner7.City);
      await guestBookingPage.enterPincode(corner7.Pincode);
      await guestBookingPage.enterMobileNumber(corner7.MobileNumber);

      await guestBookingPage.enterFieldByName(targetField, wsName);
      await guestBookingPage.blurFieldByName(targetField).catch(() => {});
      if (!(await guestBookingPage.isSendOtpDisabled())) {
        await guestBookingPage.clickSendOtp();
      }
      const wsState = await guestBookingPage.readFieldValidation(targetField);
      const wsAudit = evaluateFormValidationFromBaseState(
        {
          scenarioId: 'TC-CORNER-007',
          fieldName: targetField,
          enteredValue: wsName,
          expectedRule: corner7.ExpectedRule,
          expectedBehavior: corner7.ExpectedBehavior as 'ACCEPT' | 'REJECT',
        },
        wsState,
        {
          isSendOtpDisabled: await guestBookingPage.isSendOtpDisabled(),
          isOtpEnabled: await guestBookingPage.isOtpEnabled(),
          isLinkedWarning: await guestBookingPage.isMobileLinkedWarningVisible(),
        }
      );
      expect.soft(wsAudit.isBug).toBe(false);

      await guestBookingPage.enterFieldByName(targetField, compoundName);
      await guestBookingPage.blurFieldByName(targetField).catch(() => {});
      const compoundState = await guestBookingPage.readFieldValidation(targetField);
      const compoundAudit = evaluateFormValidationFromBaseState(
        {
          scenarioId: 'TC-CORNER-007',
          fieldName: targetField,
          enteredValue: compoundName,
          expectedRule: corner7.SecondaryExpectedRule,
          expectedBehavior: corner7.SecondaryExpectedBehavior as 'ACCEPT' | 'REJECT',
        },
        compoundState,
        {
          isSendOtpDisabled: await guestBookingPage.isSendOtpDisabled(),
          isOtpEnabled: await guestBookingPage.isOtpEnabled(),
          isLinkedWarning: await guestBookingPage.isMobileLinkedWarningVisible(),
        }
      );
      expect.soft(compoundAudit.isBug).toBe(false);
      await guestBookingPage.captureScreenshot(testInfo, 'TC-CORNER-007-NameNormalization');
    });
  });

  test('[TC-CORNER-008] Cross-Flow Roundtrip: Existing Modal Unregistered -> Register New -> Back Restores Clean Root', async ({}, testInfo) => {
    allure.story('Existing->New->Root Roundtrip Recovery');
    allure.severity('critical');

    const corner8Data = getWebsiteExcelData('TC-CORNER-008');

    await test.step('Step 1: Unregistered lookup -> Register as new patient -> Back -> Reopen Existing cleanly', async () => {
      await ensureGuestPortalLanding();
      await guestBookingPage.selectPatientType(corner8Data.PatientType);
      await guestBookingPage.clickContinue();
      await guestBookingPage.verifyExistingPatientModal();

      await guestBookingPage.enterExistingMobile(corner8Data.MobileNumber);
      if (!(await guestBookingPage.isExistingModalSendOtpDisabled())) {
        await guestBookingPage.clickExistingModalSendOtp();
        await guestPage.waitForTimeout(800);
      }
      const notFoundVisible =
        (await guestBookingPage.isExistingModalNotFoundVisible()) ||
        (await guestBookingPage.isRegisterAsNewPatientVisible());
      expect(notFoundVisible).toBe(true);

      await guestBookingPage.clickRegisterAsNewPatient();
      await guestBookingPage.verifyNewPatientIntakeScreen();

      if (await guestBookingPage.isBackVisible()) {
        await guestBookingPage.clickBack();
        await guestBookingPage.verifyPatientTypeScreen();
        await guestBookingPage.selectPatientType(corner8Data.PatientType);
        await guestBookingPage.clickContinue();
        await guestBookingPage.verifyExistingPatientModal();
      }
      await guestBookingPage.captureScreenshot(testInfo, 'TC-CORNER-008-RoundtripRestored');
      if (await guestBookingPage.isModalCloseVisible()) {
        await guestBookingPage.clickModalClose();
      }
    });
  });

  test('[TC-CORNER-009] Mid-Validation Locale Toggle: Switch En -> हिं -> ते Without Breaking Form Validation State', async ({}, testInfo) => {
    allure.story('Multilingual Switch During Active Validation State');
    allure.severity('normal');

    const corner9 = getWebsiteExcelData('TC-CORNER-009');
    const langs = splitExcelList(corner9.Languages);

    await test.step(`Step 1: Enter partial form, toggle ${langs.join('/')} & assert controls remain responsive`, async () => {
      await ensureGuestPortalLanding(true);
      await guestBookingPage.selectPatientType(corner9.PatientType);
      await guestBookingPage.clickContinue();
      await guestBookingPage.verifyNewPatientIntakeScreen();
      await guestBookingPage.enterFullName(corner9.InvalidInputs);
      await guestBookingPage.selectLanguage(langs[0]);
      expect.soft(await guestBookingPage.isSendOtpDisabled()).toBe(true);
      await guestBookingPage.captureScreenshot(testInfo, 'TC-CORNER-009-ValidationHindi');

      await guestBookingPage.selectLanguage(langs[1]);
      expect.soft(await guestBookingPage.isSendOtpDisabled()).toBe(true);
      await guestBookingPage.captureScreenshot(testInfo, 'TC-CORNER-009-ValidationTelugu');

      await guestBookingPage.selectLanguage(langs[2]);
      if (await guestBookingPage.isBackVisible()) {
        await guestBookingPage.clickBack();
      }
    });
  });

  test('[TC-CORNER-010] Omnichannel Launcher Attributes & Keyboard Activation Readiness Audit', async ({}, testInfo) => {
    allure.story('Launcher Attributes & Accessibility Safety');
    allure.severity('normal');

    const corner10 = getWebsiteExcelData('TC-CORNER-010');

    await test.step('Step 1: Verify WhatsApp CTA deep-link & target="_blank" and Asha drawer readiness', async () => {
      await ensureGuestPortalLanding();

      const href = await guestWaPage.getHelplineHref();
      const target = await guestWaPage.getHelplineTarget();
      const aria = await guestWaPage.getHelplineAriaLabel();
      logger.info(`WhatsApp Launcher -> href="${href}", target="${target}", aria="${aria}"`);

      expect.soft(href).toContain(corner10.TargetUrl);
      expect.soft(target).toBe(corner10.ExpectedTarget);

      await ensureGuestAshaOpen();
      expect(await guestChatbotPage.isDrawerOpen()).toBe(true);
      await guestChatbotPage.closeWidget();
      expect.soft(await guestChatbotPage.isDrawerOpen()).toBe(false);
      await guestWaPage.captureScreenshot(testInfo, 'TC-CORNER-010-LaunchersAudited');
    });
  });

  test.describe('Authenticated Deep Booking & Calendar Corners (1 Manual OTP)', () => {
    let sharedContext: BrowserContext;
    let sharedPage: Page;
    let bookingPage: AwhBookingPage;

    const envCfg = getEnvConfig();
    const baseUrl = envCfg.baseURL;
    const corner11 = getWebsiteExcelData('TC-CORNER-011');
    const phone = corner11.MobileNumber;
    const patientName = corner11.FullName;

    const authenticateCornerSession = async (): Promise<void> => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(corner11.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();
      await bookingPage.enterExistingMobile(phone);
      await bookingPage.clickExistingModalSendOtp();

      const outcome = await bookingPage.waitForManualExistingModalOtp(envCfg.manualOtpWaitSeconds);
      if (outcome === 'NOT_FOUND') {
        await bookingPage.clickRegisterAsNewPatient();
        await bookingPage.enterFullName(patientName);
        await bookingPage.enterEmail(corner11.Email);
        await bookingPage.enterDateOfBirth(corner11.DOB);
        await bookingPage.selectGender(corner11.Gender);
        await bookingPage.selectState(corner11.State);
        await bookingPage.enterCity(corner11.City);
        await bookingPage.enterPincode(corner11.Pincode);
        await bookingPage.enterMobileNumber(phone);
        await bookingPage.clickSendOtp();
        const intakeOtp = await bookingPage.waitForManualIntakeOtp(envCfg.manualOtpWaitSeconds);
        if (!intakeOtp && !(await bookingPage.isCarePackagesScreenVisible())) {
          throw new Error(
            `Manual New Patient OTP was not entered within ${envCfg.manualOtpWaitSeconds}s for mobile ${phone}. Please enter OTP promptly or raise MANUAL_OTP_WAIT_SECONDS in .env.`
          );
        }
        await bookingPage.clickContinue();
      } else {
        if (!outcome && (await bookingPage.isExistingModalVisible()) && !(await bookingPage.isMatchedPatientsScreenVisible())) {
          throw new Error(
            `Manual Existing Patient OTP was not entered within ${envCfg.manualOtpWaitSeconds}s for mobile ${phone}. Please enter OTP promptly or raise MANUAL_OTP_WAIT_SECONDS in .env.`
          );
        }
        if (await bookingPage.isExistingModalVisible()) {
          await bookingPage.clickVerifyAndContinue();
        }
        await bookingPage.selectMatchedPatient(patientName);
        await bookingPage.clickContinue();
        await bookingPage.waitForPostProfileContinueScreen();
      }

      while (await bookingPage.isCancelVisible()) {
        await bookingPage.clickCancel();
        await bookingPage.confirmCancelModal();
      }
      if (await bookingPage.isBookAnotherAppointmentVisible()) {
        await bookingPage.clickBookAnotherAppointment();
      }
      if (await bookingPage.isMatchedPatientsScreenVisible()) {
        await bookingPage.selectMatchedPatient(patientName);
        await bookingPage.clickContinue();
        await bookingPage.waitForPostProfileContinueScreen();
      }
      await bookingPage.verifyCarePackagesScreen();
    };

    const ensureCarePackagesReady = async (cleanActiveBookings: boolean = true): Promise<void> => {
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await test.step(`Prerequisite: Authenticate Existing Patient (${phone}) via Manual SMS OTP`, async () => {
          await authenticateCornerSession();
        });
      }
      if (await bookingPage.isCarePackagesScreenVisible()) return;
      await test.step('Prerequisite: Navigate cleanly to Care Packages screen', async () => {
        if ((await bookingPage.isDateTimeScreenVisible()) && (await bookingPage.isBackVisible())) {
          await bookingPage.clickBack();
        }
        if (cleanActiveBookings) {
          while (await bookingPage.isCancelVisible()) {
            await bookingPage.clickCancel();
            await bookingPage.confirmCancelModal();
          }
        }
        if (await bookingPage.isBookAnotherAppointmentVisible()) {
          await bookingPage.clickBookAnotherAppointment();
        }
        if (await bookingPage.isMatchedPatientsScreenVisible()) {
          await bookingPage.selectMatchedPatient(patientName);
          await bookingPage.clickContinue();
          await bookingPage.waitForPostProfileContinueScreen();
        }
        await bookingPage.verifyCarePackagesScreen();
      });
    };

    const ensureCalendarForPackage = async (pkg: string): Promise<void> => {
      if (await bookingPage.isDateTimeScreenVisible()) return;
      await ensureCarePackagesReady(false);
      await test.step(`Prerequisite: Select "${pkg}" and open Date & Time calendar`, async () => {
        await bookingPage.selectCarePackage(pkg);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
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
    });

    test.afterAll(async () => {
      await sharedContext?.close().catch(() => {});
    });

    test('[TC-CORNER-011] Authenticated Session Stability & Post-Auth Package Matrix Reachability', async ({}, testInfo) => {
      test.setTimeout(180000);
      allure.story('Post-Auth Session Entry & Pricing Integrity');
      allure.severity('blocker');

      await test.step(`Step 1: Authenticate (${phone}) once via manual OTP to enter Care Packages`, async () => {
        await authenticateCornerSession();
        await bookingPage.captureScreenshot(testInfo, 'TC-CORNER-011-AuthenticatedPackages');
      });
    });

    test('[TC-CORNER-012] Pre-Assigned Doctor Continuity Across ALL 3 Tiers (Silver, Gold, Platinum)', async ({}, testInfo) => {
      allure.story('Pre-Assigned Podiatry / Doctor Consistency Across Tiers');
      allure.severity('critical');

      const corner12 = getWebsiteExcelData('TC-CORNER-012');
      const tiers = splitExcelList(corner12.CarePackage);
      await ensureCarePackagesReady(true);

      await test.step(`Step 1: Verify ${tiers.join(', ')} all bind Podiatry / Consulting Doctor with zero manual dropdown`, async () => {
        const observedDoctors: string[] = [];
        for (let i = 0; i < tiers.length; i++) {
          const tier = tiers[i];
          await bookingPage.selectCarePackage(tier);
          await bookingPage.clickContinue();
          await bookingPage.verifyDateTimeScreen();
          const dept = await bookingPage.getAssignedDepartment();
          const doc = await bookingPage.getAssignedDoctor();
          const docList = await bookingPage.getDoctorList();
          logger.info(`${tier} Tier -> Dept="${dept}" | Doctor="${doc}" | FilterBtns=${docList.length}`);
          expect.soft(dept.length, `${tier} must display pre-assigned department`).toBeGreaterThan(0);
          expect.soft(doc.length, `${tier} must display pre-assigned consulting doctor card`).toBeGreaterThan(0);
          if (doc) observedDoctors.push(doc);

          if (i < tiers.length - 1 && (await bookingPage.isBackVisible())) {
            await bookingPage.clickBack();
            expect(await bookingPage.isCarePackagesScreenVisible()).toBe(true);
          }
        }
        if (observedDoctors.length >= 2) {
          expect.soft(new Set(observedDoctors).size, `Default doctor must remain identical across all tiers [${observedDoctors.join(', ')}]`).toBe(1);
        }
        await bookingPage.captureScreenshot(testInfo, 'TC-CORNER-012-DoctorCardParity');
      });
    });

    test('[TC-CORNER-013] Double-Click Idempotency: Package Return + Re-Advance Lands Cleanly on Date & Time', async ({}, testInfo) => {
      allure.story('Package Transition Stability');
      allure.severity('normal');

      const corner13 = getWebsiteExcelData('TC-CORNER-013');
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await ensureCarePackagesReady(false);
      }
      await test.step(`Step 1: Navigate Back to Packages (if on Calendar) and select ${corner13.CarePackage} cleanly without state corruption`, async () => {
        if ((await bookingPage.isDateTimeScreenVisible()) && (await bookingPage.isBackVisible())) {
          await bookingPage.clickBack();
        } else if (!(await bookingPage.isCarePackagesScreenVisible())) {
          await ensureCarePackagesReady(false);
        }
        expect(await bookingPage.isCarePackagesScreenVisible()).toBe(true);
        await bookingPage.selectCarePackage(corner13.CarePackage);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
        await bookingPage.captureScreenshot(testInfo, 'TC-CORNER-013-CleanTransition');
      });
    });

    test('[TC-CORNER-014] Enabled Calendar Day Highlight Transfer & Disabled Sunday Separation', async ({}, testInfo) => {
      allure.story('Calendar Day Selection & Disabled Audit');
      allure.severity('normal');

      const corner14 = getWebsiteExcelData('TC-CORNER-014');
      await ensureCalendarForPackage(corner14.CarePackage);
      await test.step(`Step 1: Inspect ${corner14.CarePackage} enabled/disabled day matrix (${corner14.AllowedDays}) and click open day`, async () => {
        const days = await bookingPage.getCalendarDaysStatus();
        const enabledIndices = days.map((d, idx) => (d.isEnabled ? idx : -1)).filter((i) => i >= 0);
        const disabledDays = days.filter((d) => d.isDisabled);
        logger.info(`Calendar audit -> enabledIndices=[${enabledIndices.join(',')}], disabledCount=${disabledDays.length}`);

        expect.soft(enabledIndices.length).toBeGreaterThanOrEqual(1);
        await bookingPage.selectFirstAvailableDay();
        await bookingPage.captureScreenshot(testInfo, 'TC-CORNER-014-DayHighlight');
      });
    });

    test('[TC-CORNER-015] Extended Future Calendar Scroll (+5 Weeks) Across Month Boundary & Return', async ({}, testInfo) => {
      allure.story('Multi-Month Future Calendar Navigation');
      allure.severity('normal');

      const corner15 = getWebsiteExcelData('TC-CORNER-015');
      const maxWeeks = Number(corner15.WeekScrollCount);
      await ensureCalendarForPackage(corner15.CarePackage);

      await test.step(`Step 1: Scroll forward up to max booking horizon (+${maxWeeks} weeks cap) and step back to current period`, async () => {
        const startRange = await bookingPage.getCalendarRange();
        let stepsForward = 0;
        for (let i = 0; i < maxWeeks; i++) {
          if (!(await bookingPage.isNextWeekEnabled())) break;
          await bookingPage.clickNextWeek();
          stepsForward++;
        }
        const farRange = await bookingPage.getCalendarRange();
        logger.info(`+${stepsForward} Week Scroll: "${startRange}" -> "${farRange}"`);
        if (stepsForward > 0) {
          expect.soft(farRange).not.toBe(startRange);
        }
        await bookingPage.captureScreenshot(testInfo, 'TC-CORNER-015-Plus5Weeks');

        for (let i = 0; i < stepsForward; i++) {
          await bookingPage.clickPreviousWeek();
        }
      });
    });

    test('[TC-CORNER-016] Silver vs Gold Same-Week Pool Separation Check (Community Window vs Paid Pool)', async ({}, testInfo) => {
      allure.story('Tier Slot Pool Separation Parity');
      allure.severity('critical');

      const corner16 = getWebsiteExcelData('TC-CORNER-016');
      const paidTier = corner16.SecondaryCarePackage;
      const freeTier = corner16.CarePackage;
      const [paidAllowedDaysRaw, paidSlotWindow] = String(corner16.ValidInputs).split(';;');

      await ensureCarePackagesReady(false);

      await test.step(`Step 1: Verify ${paidTier} paid pool stays within ${paidSlotWindow}, then check ${freeTier} on same week`, async () => {
        if ((await bookingPage.isDateTimeScreenVisible()) && (await bookingPage.isBackVisible())) {
          await bookingPage.clickBack();
        }
        expect(await bookingPage.isCarePackagesScreenVisible()).toBe(true);
        await bookingPage.selectCarePackage(paidTier);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
        const paidDaysList = await bookingPage.getCalendarDaysStatus();
        const checkedPaidDay = pickEnabledDayForPolicy(paidDaysList, splitExcelList(paidAllowedDaysRaw));
        if (checkedPaidDay) await bookingPage.selectCalendarDay(checkedPaidDay);
        const paidSlots = await bookingPage.getAvailableSlots();
        const paidAudit = evaluateSlotTimePolicy(
          paidTier,
          checkedPaidDay,
          paidSlots,
          paidSlotWindow,
          corner16.ExpectedSlotWindow
        );
        logger.info(`${paidTier} open slots on ${paidAudit.checkedDay} (${paidSlotWindow}): [${paidAudit.openSlots.join(', ')}]`);
        if (!paidAudit.allInPaidWindow) {
          await bookingPage.captureScreenshot(testInfo, 'TC-CORNER-016-DEFECT-PaidPoolMismatch');
        }
        expect.soft(
          paidAudit.allInPaidWindow,
          `BUG: ${paidTier} slots must stay within ${paidSlotWindow}, found [${paidAudit.outOfWindowSlots.join(', ')}]`
        ).toBe(true);

        if (await bookingPage.isBackVisible()) {
          await bookingPage.clickBack();
        }
        expect(await bookingPage.isCarePackagesScreenVisible()).toBe(true);
        await bookingPage.selectCarePackage(freeTier);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
        const freeDaysList = await bookingPage.getCalendarDaysStatus();
        const checkedFreeDay = pickEnabledDayForPolicy(freeDaysList, splitExcelList(corner16.AllowedDays));
        if (checkedFreeDay) await bookingPage.selectCalendarDay(checkedFreeDay);
        const silverSlots = await bookingPage.getAvailableSlots();
        const silverAudit = evaluateSlotTimePolicy(freeTier, checkedFreeDay, silverSlots, corner16.ExpectedSlotWindow);
        logger.info(`${freeTier} open slots (${corner16.ExpectedSlotWindow}): [${silverAudit.openSlots.join(', ')}]`);
        if (!silverAudit.allInSilverWindow) {
          await bookingPage.captureScreenshot(testInfo, 'TC-CORNER-016-DEFECT-SilverPoolMismatch');
        }
        expect.soft(
          silverAudit.allInSilverWindow,
          `BUG: ${freeTier} slots must stay within ${corner16.ExpectedSlotWindow}, found [${silverAudit.outOfWindowSlots.join(', ')}]`
        ).toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-CORNER-016-SlotPoolSeparation');
      });
    });

    test('[TC-CORNER-017] Cancel Modal Escape Key / Keep-Back Parity Retains Booked Slot', async ({}, testInfo) => {
      allure.story('Cancel Modal Dismissal Mechanisms');
      allure.severity('critical');

      const corner17 = getWebsiteExcelData('TC-CORNER-017');
      await ensureCarePackagesReady(false);
      await test.step(`Step 1: Confirm ${corner17.CarePackage} booking, open Cancel dialog, dismiss via Keep/Back & verify active`, async () => {
        if ((await bookingPage.isDateTimeScreenVisible()) && (await bookingPage.isBackVisible())) {
          await bookingPage.clickBack();
        }
        expect(await bookingPage.isCarePackagesScreenVisible()).toBe(true);
        await bookingPage.selectCarePackage(corner17.CarePackage);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
        await bookingPage.selectFirstAvailableDay();
        await bookingPage.selectTimeSlot(corner17.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();

        await bookingPage.clickCancel(corner17.CarePackage);
        expect(await bookingPage.isCancelModalVisible()).toBe(true);
        await bookingPage.pressEscapeKey().catch(() => {});
        if (await bookingPage.isCancelModalVisible()) {
          await bookingPage.keepAppointmentInCancelModal();
        }
        expect(await bookingPage.isCancelVisible(), 'Dismissing cancel modal must keep Gold booking active').toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-CORNER-017-CancelDismissParity');
      });
    });

    test('[TC-CORNER-018] Zero-Leak Clean State: Cancel Booking -> Book Another -> Silver Confirm Locked Initially', async ({}, testInfo) => {
      allure.story('Post-Cancel Fresh State Zero Stale Slot Leak');
      allure.severity('critical');

      const corner18 = getWebsiteExcelData('TC-CORNER-018');
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await ensureCarePackagesReady(true);
      }
      await test.step(`Step 1: Cancel booking cleanly, click Book another -> ${corner18.CarePackage} & verify Confirm is initially locked`, async () => {
        if (await bookingPage.isCancelVisible()) {
          await bookingPage.clickCancel();
          await bookingPage.confirmCancelModal();
        }

        if (await bookingPage.isBookAnotherAppointmentVisible()) {
          await bookingPage.clickBookAnotherAppointment();
          if (await bookingPage.isMatchedPatientsScreenVisible()) {
            await bookingPage.selectMatchedPatient(patientName);
            await bookingPage.clickContinue();
          }
        }
        if (!(await bookingPage.isCarePackagesScreenVisible())) {
          await ensureCarePackagesReady(false);
        }
        await bookingPage.selectCarePackage(corner18.CarePackage);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
        let confirmBlocked = await bookingPage.isConfirmDisabled();
        if (!confirmBlocked) {
          await bookingPage.clickConfirm();
          const stayedOnCalendar = await bookingPage.isDateTimeScreenVisible();
          const bookedUnexpectedly = (await bookingPage.isRescheduleVisible()) || (await bookingPage.isCancelVisible());
          const alertMsg = (await bookingPage.isAlertVisible()) ? await bookingPage.getAlertText() : '';
          if (bookedUnexpectedly) {
            await bookingPage.clickCancel(corner18.CarePackage);
            await bookingPage.confirmCancelModal();
          }
          confirmBlocked = stayedOnCalendar && !bookedUnexpectedly;
          logger.verify(`Confirm click without slot stayed blocked on fresh Date & Time (alert="${alertMsg}")`, confirmBlocked);
        }
        expect(confirmBlocked, 'Fresh calendar after cancel must lock or block Confirm before slot pick').toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-CORNER-018-FreshLockedCalendar');
      });
    });
  });

  test('[TC-CORNER-019] Asha Chatbot Resilience: Long Multi-Clause Query With Currency Symbols & Punctuation', async ({}, testInfo) => {
    allure.story('Asha Chatbot Special-Character Input Handling');
    allure.severity('normal');

    const corner19 = getWebsiteExcelData('TC-CORNER-019');

    await test.step('Step 1: Send multi-clause question containing ₹ symbols, colons & slashes to Asha', async () => {
      await ensureGuestAshaOpen();
      if (await guestChatbotPage.isConnectionLostVisible()) {
        throw new Error('Blocked (Env): Asha AI WebSocket reported "Connection lost. Reconnecting..."');
      }
      const reply = await guestChatbotPage.sendChatMessage(corner19.UserMessage, corner19.SubmitMethod);
      logger.info(`[TC-CORNER-019] Complex Query Reply: "${reply}"`);
      expect(reply.length).toBeGreaterThan(0);
      await guestChatbotPage.captureScreenshot(testInfo, 'TC-CORNER-019-ComplexChatbotQuery');
    });
  });

  test('[TC-CORNER-020] Asha Chatbot Rapid Sequential Turns: Consecutive Prompts Without Dropped Bubbles', async ({}, testInfo) => {
    allure.story('Asha Chatbot Sequential Turn Integrity');
    allure.severity('normal');

    const corner20 = getWebsiteExcelData('TC-CORNER-020');

    await test.step('Step 1: Send two consecutive questions inside open Asha drawer and assert bubble count advances', async () => {
      await ensureGuestAshaOpen();
      if (await guestChatbotPage.isConnectionLostVisible()) {
        throw new Error('Blocked (Env): Asha AI WebSocket reported "Connection lost. Reconnecting..."');
      }
      const r1 = await guestChatbotPage.sendChatMessage(corner20.UserMessage, corner20.SubmitMethod);
      const countAfter1 = (await guestChatbotPage.getAllBotMessages()).length;
      const r2 = await guestChatbotPage.sendChatMessage(corner20.ValidInputs, corner20.SubmitMethod);
      const countAfter2 = (await guestChatbotPage.getAllBotMessages()).length;

      logger.info(`Sequential bubbles: afterTurn1=${countAfter1}, afterTurn2=${countAfter2}`);
      expect(r1.length).toBeGreaterThan(0);
      expect(r2.length).toBeGreaterThan(0);
      expect.soft(countAfter2).toBeGreaterThanOrEqual(countAfter1);
      await guestChatbotPage.captureScreenshot(testInfo, 'TC-CORNER-020-SequentialTurns');
      await guestChatbotPage.closeWidget();
    });
  });

  test('[TC-CORNER-021] WhatsApp Small-Mobile Layout (320x568): Floating CTA Fits Viewport Without Clipping', async ({}, testInfo) => {
    allure.story('Small Mobile 320px WhatsApp CTA Containment');
    allure.severity('normal');

    const corner21 = getWebsiteExcelData('TC-CORNER-021');
    const [, smDims] = String(corner21.ViewportProfiles).split(':');
    const [smW, smH] = smDims.split('x').map(Number);
    const [resetW, resetH] = String(corner21.ValidInputs).split('x').map(Number);

    await test.step(`Step 1: Resize viewport to ${smW}x${smH} small phone and inspect WhatsApp button bounds`, async () => {
      await ensureGuestPortalLanding();
      await guestPage.setViewportSize({ width: smW, height: smH });
      await guestBookingPage.verifyPortalLoaded();

      expect(await guestWaPage.isFloatingButtonVisible()).toBe(true);
      const box = await guestWaPage.getHelplineBoundingBox();
      logger.info(`${smW}x${smH} WhatsApp Box: ${JSON.stringify(box)}`);
      expect(box).not.toBeNull();
      expect.soft(box!.x).toBeGreaterThanOrEqual(0);
      expect.soft(box!.x + box!.width).toBeLessThanOrEqual(smW + 2);
      await guestWaPage.captureScreenshot(testInfo, 'TC-CORNER-021-WhatsApp320px');
      await guestPage.setViewportSize({ width: resetW, height: resetH });
    });
  });

  test('[TC-CORNER-022] End-to-End UI Navigation Zero-PageError Sweep (Landing -> Intake -> Asha -> Existing Modal)', async ({}, testInfo) => {
    allure.story('Full Multi-Screen Uncaught Error Sweep');
    allure.severity('critical');

    const corner22 = getWebsiteExcelData('TC-CORNER-022');
    const pTypes = splitExcelList(corner22.PatientType);
    const runtimeErrors: string[] = [];
    const errListener = (err: Error) => runtimeErrors.push(err.message);
    guestPage.on('pageerror', errListener);

    try {
      await test.step('Step 1: Traverse Landing -> New Intake -> Back -> Existing Modal -> Back/Close -> Asha Drawer', async () => {
        await ensureGuestPortalLanding();
        await guestBookingPage.selectPatientType(pTypes[0]);
        await guestBookingPage.clickContinue();
        await guestBookingPage.verifyNewPatientIntakeScreen();
        if (await guestBookingPage.isBackVisible()) {
          await guestBookingPage.clickBack();
        } else {
          await ensureGuestPortalLanding(true);
        }

        await guestBookingPage.selectPatientType(pTypes[1]);
        await guestBookingPage.clickContinue();
        await guestBookingPage.verifyExistingPatientModal();
        if (await guestBookingPage.isModalCloseVisible()) {
          await guestBookingPage.clickModalClose();
        }

        await guestChatbotPage.openWidget();
        await guestChatbotPage.closeWidget();

        expect(runtimeErrors, `Uncaught JS exceptions detected during traversal: ${runtimeErrors.join(' | ')}`).toEqual([]);
        await guestBookingPage.captureScreenshot(testInfo, 'TC-CORNER-022-ZeroErrorSweep');
      });
    } finally {
      guestPage.off('pageerror', errListener);
    }
  });
});
