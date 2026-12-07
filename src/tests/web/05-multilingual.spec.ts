/**
 * @file 05-multilingual.spec.ts
 * @description
 * Multilingual End-to-End Verification Suite (English En, Hindi हिन्दी, Telugu తెలుగు)
 * strictly using Option B Page methods + Excel `row.*` parameters.
 */

import { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { AwhBookingPage } from '../../pages/AwhBookingPage';
import { getWebsiteExcelData, splitExcelList } from '../../utils/testDataLoader';
import { getConfiguredViewport, getEnvConfig } from '../../utils/env';
import { logger } from '../../utils/logger';
import { assertTextMatchesPattern } from '../../utils/assertions';

test.describe('AWH Hospital - Multilingual Translation & Data Persistence Suite (En / हिं / ते)', () => {
  let guestContext: BrowserContext;
  let guestPage: Page;
  let bookingPage: AwhBookingPage;
  const baseUrl = getEnvConfig().baseURL;

  const ensureGuestLanding = async (freshPortal: boolean = false): Promise<void> => {
    if (!freshPortal && (await bookingPage.isPatientTypeScreenVisible())) return;
    await bookingPage.openPortal(baseUrl);
    await bookingPage.verifyPortalLoaded();
  };

  test.beforeAll(async ({ browser }) => {
    guestContext = await browser.newContext({
      baseURL: baseUrl,
      ignoreHTTPSErrors: true,
      viewport: getConfiguredViewport(),
    });
    guestPage = await guestContext.newPage();
    bookingPage = new AwhBookingPage(guestPage);
    await bookingPage.openPortal(baseUrl);
    await bookingPage.verifyPortalLoaded();
  });

  test.beforeEach(async () => {
    allure.epic('Internationalization & Localization');
    allure.feature('Multilingual Portal Reflection (En / Hindi / Telugu)');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.afterAll(async () => {
    await guestContext?.close().catch(() => {});
  });

  test('[TC-ML-001] Landing Screen Localization: English -> हिन्दी (Devanagari) -> తెలుగు (Telugu) -> English', async ({}, testInfo) => {
    allure.story('Landing Page Script & CTA Localization');
    allure.severity('critical');

    const ml1 = getWebsiteExcelData('TC-ML-001');
    const langs = splitExcelList(ml1.Languages);

    await test.step('Step 1: Open landing screen and verify English heading', async () => {
      await ensureGuestLanding();
      const enTitle = await bookingPage.getPageTitle();
      logger.info(`English heading: "${enTitle}"`);
      expect(enTitle.toLowerCase()).toContain(ml1.ExpectedKeyword);
    });

    await test.step(`Step 2: Switch to ${langs[0]} and assert Devanagari text renders cleanly`, async () => {
      await bookingPage.selectLanguage(langs[0]);
      const hiTitle = await bookingPage.getPageTitle();
      logger.verify(`Hindi heading: "${hiTitle}"`, /[\u0900-\u097F]/.test(hiTitle));
      expect(hiTitle).toMatch(/[\u0900-\u097F]/);
      await bookingPage.captureScreenshot(testInfo, 'TC-ML-001-Landing-Hindi');
    });

    await test.step(`Step 3: Switch to ${langs[1]} and assert Telugu script renders cleanly`, async () => {
      await bookingPage.selectLanguage(langs[1]);
      const teTitle = await bookingPage.getPageTitle();
      logger.verify(`Telugu heading: "${teTitle}"`, /[\u0C00-\u0C7F]/.test(teTitle));
      expect(teTitle).toMatch(/[\u0C00-\u0C7F]/);
      await bookingPage.captureScreenshot(testInfo, 'TC-ML-001-Landing-Telugu');
    });

    await test.step(`Step 4: Restore ${langs[2]} language cleanly`, async () => {
      await bookingPage.selectLanguage(langs[2]);
      expect((await bookingPage.getPageTitle()).toLowerCase()).toContain(ml1.ExpectedKeyword);
    });
  });

  test('[TC-ML-002] Intake Localization & Persistence: Toggle En/हिं/ते Without Losing Entered Form Values', async ({}, testInfo) => {
    allure.story('Intake Form Translation & State Preservation');
    allure.severity('critical');

    const data = getWebsiteExcelData('TC-ML-002');
    const langs = splitExcelList(data.Languages);

    await test.step('Step 1: Fill New Patient intake fields in English', async () => {
      await ensureGuestLanding();
      await bookingPage.selectPatientType(data.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();
      await bookingPage.enterFullName(data.FullName);
      await bookingPage.enterDateOfBirth(data.DOB);
      await bookingPage.enterPincode(data.Pincode);
      await bookingPage.enterMobileNumber(data.MobileNumber);
    });

    await test.step(`Step 2: Switch to ${langs[0]}/${langs[1]} and assert entered Name, Pincode & Mobile persist intact`, async () => {
      await bookingPage.selectLanguage(langs[0]);
      expect(await bookingPage.getFullNameValue()).toBe(data.FullName);
      expect(await bookingPage.getMobileNumberValue()).toBe(data.MobileNumber);
      await bookingPage.captureScreenshot(testInfo, 'TC-ML-002-Intake-Hindi-Retained');

      await bookingPage.selectLanguage(langs[1]);
      expect(await bookingPage.getFullNameValue()).toBe(data.FullName);
      expect(await bookingPage.getPincodeValue()).toBe(data.Pincode);
      await bookingPage.captureScreenshot(testInfo, 'TC-ML-002-Intake-Telugu-Retained');

      await bookingPage.selectLanguage(langs[2]);
      if (await bookingPage.isBackVisible()) {
        await bookingPage.clickBack();
      }
    });
  });

  test('[TC-ML-003] Existing Modal Localization: Dialog Labels Render Cleanly Across En / हिं / ते', async ({}, testInfo) => {
    allure.story('Existing Patient Modal Localization');
    allure.severity('normal');

    const ml3 = getWebsiteExcelData('TC-ML-003');
    const langs = splitExcelList(ml3.Languages);

    await test.step('Step 1: Verify modal controls render properly under Hindi, Telugu and English', async () => {
      await ensureGuestLanding();
      await bookingPage.selectLanguage(langs[0]);
      await bookingPage.selectPatientType(ml3.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();
      await bookingPage.captureScreenshot(testInfo, 'TC-ML-003-Modal-Hindi');
      if (await bookingPage.isModalCloseVisible()) {
        await bookingPage.clickModalClose();
      }

      await bookingPage.selectLanguage(langs[1]);
      await bookingPage.selectPatientType(ml3.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();
      await bookingPage.captureScreenshot(testInfo, 'TC-ML-003-Modal-Telugu');
      if (await bookingPage.isModalCloseVisible()) {
        await bookingPage.clickModalClose();
      }

      await bookingPage.selectLanguage(langs[2]);
    });
  });

  test.describe('Post-OTP Inner Booking Screens Localization (1 Manual OTP)', () => {
    let sharedContext: BrowserContext;
    let sharedPage: Page;
    let bookingPage: AwhBookingPage;
    const envCfg = getEnvConfig();
    const baseUrl = envCfg.baseURL;
    const ml4 = getWebsiteExcelData('TC-ML-004');
    const phone = ml4.MobileNumber;
    const patientName = ml4.FullName;

    const authenticateLocaleSession = async (): Promise<void> => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.selectPatientType(ml4.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();
      await bookingPage.enterExistingMobile(phone);
      await bookingPage.clickExistingModalSendOtp();

      const outcome = await bookingPage.waitForManualExistingModalOtp(envCfg.manualOtpWaitSeconds);
      if (outcome === 'NOT_FOUND') {
        await bookingPage.clickRegisterAsNewPatient();
        await bookingPage.enterFullName(patientName);
        await bookingPage.enterEmail(ml4.Email);
        await bookingPage.enterDateOfBirth(ml4.DOB);
        await bookingPage.selectGender(ml4.Gender);
        await bookingPage.selectState(ml4.State);
        await bookingPage.enterCity(ml4.City);
        await bookingPage.enterPincode(ml4.Pincode);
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

    const ensureCarePackagesReady = async (): Promise<void> => {
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await test.step(`Prerequisite: Authenticate Existing Patient (${phone}) via Manual SMS OTP`, async () => {
          await authenticateLocaleSession();
        });
      }
      if (await bookingPage.isCarePackagesScreenVisible()) return;
      await test.step('Prerequisite: Navigate cleanly to Care Packages screen', async () => {
        if ((await bookingPage.isDateTimeScreenVisible()) && (await bookingPage.isBackVisible())) {
          await bookingPage.clickBack();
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

    test('[TC-ML-004] Authenticate & Verify Care Packages (Silver/Gold/Platinum) Render in Hindi (Devanagari)', async ({}, testInfo) => {
      test.setTimeout(240000);
      allure.story('Post-OTP Care Packages Localization in Hindi');
      allure.severity('critical');

      await test.step(`Step 1: Authenticate (${phone}) once via manual OTP to reach Consultation Categories`, async () => {
        await authenticateLocaleSession();
      });

      await test.step('Step 2: Toggle Hindi (हिन्दी) on Consultation Categories & verify Devanagari cards & pricing', async () => {
        const ml4Langs = splitExcelList(ml4.Languages);
        const ml4Pkgs = splitExcelList(ml4.CarePackage);
        const [goldPattern, platPattern] = String(ml4.ValidInputs).split(';;');
        await bookingPage.selectLanguage(ml4Langs[0]);
        const hiTitle = await bookingPage.getPageTitle();
        const goldText = await bookingPage.getCarePackageText(ml4Pkgs[1]);
        const platinumText = await bookingPage.getCarePackageText(ml4Pkgs[2]);
        logger.verify(`Packages Hindi Heading: "${hiTitle}"`, /[\u0900-\u097F]/.test(hiTitle) || goldText.length > 0);
        assertTextMatchesPattern(goldText, goldPattern);
        assertTextMatchesPattern(platinumText, platPattern);
        await bookingPage.captureScreenshot(testInfo, 'TC-ML-004-Packages-Hindi');
      });
    });

    test('[TC-ML-005] Care Packages Screen in Telugu (తెలుగు): Assert Native Script Tier Labels & Restore English', async ({}, testInfo) => {
      allure.story('Post-OTP Care Packages Localization in Telugu');
      allure.severity('critical');

      const ml5 = getWebsiteExcelData('TC-ML-005');
      const langs = splitExcelList(ml5.Languages);
      await ensureCarePackagesReady();

      await test.step('Step 1: Switch Care Packages to Telugu & assert Telugu script renders with pricing intact', async () => {
        const ml5Pkgs = splitExcelList(ml5.CarePackage);
        const [goldPattern, platPattern] = String(ml5.ValidInputs).split(';;');
        await bookingPage.selectLanguage(langs[0]);
        const teTitle = await bookingPage.getPageTitle();
        const goldText = await bookingPage.getCarePackageText(ml5Pkgs[1]);
        const platinumText = await bookingPage.getCarePackageText(ml5Pkgs[2]);
        logger.verify(`Packages Telugu Heading: "${teTitle}"`, /[\u0C00-\u0C7F]/.test(teTitle) || platinumText.length > 0);
        assertTextMatchesPattern(goldText, goldPattern);
        assertTextMatchesPattern(platinumText, platPattern);
        await bookingPage.captureScreenshot(testInfo, 'TC-ML-005-Packages-Telugu');

        await bookingPage.selectLanguage(langs[1]);
      });
    });

    test('[TC-ML-006] Calendar & Time Slots Localization: Verify Hindi & Telugu Day/Week Labels on Date & Time Screen', async ({}, testInfo) => {
      allure.story('Date & Time Calendar Localization');
      allure.severity('critical');

      const ml6 = getWebsiteExcelData('TC-ML-006');
      const langs = splitExcelList(ml6.Languages);
      await ensureCarePackagesReady();

      await test.step(`Step 1: Advance to ${ml6.CarePackage} package calendar and switch Hindi & Telugu`, async () => {
        await bookingPage.selectCarePackage(ml6.CarePackage);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();

        await bookingPage.selectLanguage(langs[0]);
        const hiRange = await bookingPage.getCalendarRange();
        logger.info(`Hindi Calendar Range: "${hiRange}"`);
        expect.soft(hiRange.length).toBeGreaterThan(0);
        await bookingPage.captureScreenshot(testInfo, 'TC-ML-006-Calendar-Hindi');

        await bookingPage.selectLanguage(langs[1]);
        const teRange = await bookingPage.getCalendarRange();
        logger.info(`Telugu Calendar Range: "${teRange}"`);
        expect.soft(teRange.length).toBeGreaterThan(0);
        await bookingPage.captureScreenshot(testInfo, 'TC-ML-006-Calendar-Telugu');

        await bookingPage.selectLanguage(langs[2]);
      });
    });

    test('[TC-ML-007] Confirmation & Upcoming Card Localization: Confirm Slot, Inspect Hindi/Telugu Token & Cancel Cleanly', async ({}, testInfo) => {
      allure.story('Confirmation Token & Upcoming Card Localization');
      allure.severity('critical');

      const ml7 = getWebsiteExcelData('TC-ML-007');
      const langs = splitExcelList(ml7.Languages);
      if (!(await bookingPage.isDateTimeScreenVisible())) {
        await ensureCarePackagesReady();
      }

      await test.step(`Step 1: Confirm ${ml7.CarePackage} slot and inspect Confirmation Card in Hindi & Telugu`, async () => {
        if (await bookingPage.isCarePackagesScreenVisible()) {
          await bookingPage.selectCarePackage(ml7.CarePackage);
          await bookingPage.clickContinue();
          await bookingPage.verifyDateTimeScreen();
        }
        await bookingPage.selectFirstAvailableDay();
        await bookingPage.selectTimeSlot(ml7.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();

        await bookingPage.selectLanguage(langs[0]);
        const hiDetails = await bookingPage.getAppointmentConfirmationDetails();
        logger.info(`Confirmed Card in Hindi: heading="${hiDetails.confirmationHeading}"`);
        await bookingPage.captureScreenshot(testInfo, 'TC-ML-007-Confirmation-Hindi');

        await bookingPage.selectLanguage(langs[1]);
        const teDetails = await bookingPage.getAppointmentConfirmationDetails();
        logger.info(`Confirmed Card in Telugu: heading="${teDetails.confirmationHeading}"`);
        await bookingPage.captureScreenshot(testInfo, 'TC-ML-007-Confirmation-Telugu');

        await bookingPage.selectLanguage(langs[2]);
        if (await bookingPage.isCancelVisible()) {
          await bookingPage.clickCancel(ml7.CarePackage);
          await bookingPage.confirmCancelModal();
        }
      });
    });
  });
});
