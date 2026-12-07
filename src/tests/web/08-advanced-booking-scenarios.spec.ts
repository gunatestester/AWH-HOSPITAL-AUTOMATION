/**
 * @file 08-advanced-booking-scenarios.spec.ts
 * @description
 * Advanced Real-World Booking Application Scenarios Suite for AWH Hospital Portal — Option B + uniform Excel data.
 */

import { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { AwhBookingPage } from '../../pages/AwhBookingPage';
import { getWebsiteExcelData, splitExcelList } from '../../utils/testDataLoader';
import { getConfiguredViewport, getEnvConfig } from '../../utils/env';
import { logger } from '../../utils/logger';
import { assertTextMatchesPattern } from '../../utils/assertions';

test.describe('AWH Hospital - Advanced Real-World Booking Scenarios Suite', () => {
  test.beforeEach(async () => {
    allure.epic('Advanced Booking Application Workflows');
    allure.feature('Slot Policies, Multi-Booking, Confirmation Token, Cancel Guardrails & Profile Isolation');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.describe('Advanced Booking Workflows — Authenticated (1 Manual OTP)', () => {
    let sharedContext: BrowserContext;
    let sharedPage: Page;
    let bookingPage: AwhBookingPage;
    let silverSlotLabel = '';

    const envCfg = getEnvConfig();
    const baseUrl = envCfg.baseURL;
    const adv1 = getWebsiteExcelData('TC-ADV-001');
    const phone = adv1.MobileNumber;
    const patientName = adv1.FullName;

    const authenticateAdvancedSession = async (): Promise<void> => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(adv1.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();
      await bookingPage.enterExistingMobile(phone);
      await bookingPage.clickExistingModalSendOtp();

      const outcome = await bookingPage.waitForManualExistingModalOtp(envCfg.manualOtpWaitSeconds);
      if (outcome === 'NOT_FOUND') {
        logger.info(`Mobile ${phone} not registered; onboarding as new patient via modal CTA.`);
        await bookingPage.clickRegisterAsNewPatient();
        await bookingPage.enterFullName(patientName);
        await bookingPage.enterEmail(adv1.Email);
        await bookingPage.enterDateOfBirth(adv1.DOB);
        await bookingPage.selectGender(adv1.Gender);
        await bookingPage.selectState(adv1.State);
        await bookingPage.enterCity(adv1.City);
        await bookingPage.enterPincode(adv1.Pincode);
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
    };

    const ensureCarePackagesReady = async (cleanActiveBookings: boolean = false): Promise<void> => {
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await test.step(`Prerequisite: Authenticate Existing Patient (${phone}) via Manual SMS OTP`, async () => {
          await authenticateAdvancedSession();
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

    test('[TC-ADV-001] Authenticate via Existing Modal (Manual OTP) & Inspect Upcoming Appointments Card Before Booking', async ({}, testInfo) => {
      test.setTimeout(180000);
      allure.story('Upcoming Appointments Card Pre-Booking Inspection');
      allure.severity('blocker');

      await test.step(`Step 1: Open portal and authenticate (${phone}) via Existing Patient modal`, async () => {
        await authenticateAdvancedSession();
      });

      await test.step('Step 2: Inspect Upcoming Appointments card count & metadata before starting a new booking', async () => {
        const hasUpcoming = await bookingPage.isBookAnotherAppointmentVisible();
        const cardCount = await bookingPage.getUpcomingAppointmentCount();
        logger.info(`Patient "${patientName}" -> BookAnotherVisible=${hasUpcoming}, UpcomingCards=${cardCount}`);

        if (hasUpcoming && cardCount > 0) {
          const cardSummary = await bookingPage.getUpcomingAppointmentCardText().catch(() => '');
          logger.info(`Primary Upcoming Card: "${cardSummary.replace(/\s+/g, ' ')}"`);
          logger.verify('Existing upcoming appointment card displays clinical summary', cardSummary.length > 0);
        } else {
          logger.info('No active upcoming booking — patient ready on fresh Care Packages screen.');
        }
        await bookingPage.captureScreenshot(testInfo, 'TC-ADV-001-PreBookingState');
      });
    });

    test('[TC-ADV-003] Booking Guardrail: Confirm Button Stays Disabled After Date Click Until Time Slot Picked', async ({}, testInfo) => {
      allure.story('Booking Completion Guardrail — Slot Mandatory Before Confirm');
      allure.severity('critical');

      const adv3 = getWebsiteExcelData('TC-ADV-003');
      await ensureCarePackagesReady(false);

      await test.step(`Step 1: Open ${adv3.CarePackage} calendar, select an open date WITHOUT time slot & verify Confirm disabled`, async () => {
        await bookingPage.selectCarePackage(adv3.CarePackage);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
        await bookingPage.selectFirstAvailableDay();

        let confirmBlocked = await bookingPage.isConfirmDisabled();
        if (!confirmBlocked) {
          await bookingPage.clickConfirm();
          const stayedOnCalendar = await bookingPage.isDateTimeScreenVisible();
          const bookedUnexpectedly = (await bookingPage.isRescheduleVisible()) || (await bookingPage.isCancelVisible());
          const alertMsg = (await bookingPage.isAlertVisible()) ? await bookingPage.getAlertText() : '';
          if (bookedUnexpectedly) {
            await bookingPage.clickCancel(adv3.CarePackage);
            await bookingPage.confirmCancelModal();
          }
          confirmBlocked = stayedOnCalendar && !bookedUnexpectedly;
          logger.verify(`Confirm click without slot stayed blocked on Date & Time (alert="${alertMsg}")`, confirmBlocked);
        }
        expect(confirmBlocked, 'Confirm button must remain disabled or blocked prior to slot selection').toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-ADV-003-ConfirmLockedWithoutSlot');
      });
    });

    test('[TC-ADV-009] Multi-Booking Transition: "Book Another Appointment" Opens Fresh Categories Screen Cleanly', async ({}, testInfo) => {
      allure.story('Multi-Booking Session Transition');
      allure.severity('critical');

      const adv9 = getWebsiteExcelData('TC-ADV-009');
      const adv9Pkgs = splitExcelList(adv9.CarePackage);
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await ensureCarePackagesReady(true);
      }
      await test.step('Step 1: Confirm current booking if on calendar, then click Book another appointment & verify 3 packages', async () => {
        if (await bookingPage.isCarePackagesScreenVisible()) {
          await bookingPage.selectCarePackage(adv9Pkgs[0]);
          await bookingPage.clickContinue();
          await bookingPage.verifyDateTimeScreen();
        }
        if (!(await bookingPage.isRescheduleVisible()) && !(await bookingPage.isCancelVisible())) {
          if ((await bookingPage.getAvailableSlots()).length === 0) {
            await bookingPage.selectFirstAvailableDay();
          }
          silverSlotLabel = await bookingPage.selectTimeSlot(adv9.TimeSlot);
          await bookingPage.clickConfirm();
          await bookingPage.verifyConfirmationScreen();
        }
        const cardsBefore = await bookingPage.getUpcomingAppointmentCount();
        logger.info(`Upcoming appointment cards visible before next booking: ${cardsBefore} (slot=${silverSlotLabel})`);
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
        const platText = await bookingPage.getCarePackageText(adv9Pkgs[2]);
        assertTextMatchesPattern(platText, adv9.ValidInputs);
        await bookingPage.captureScreenshot(testInfo, 'TC-ADV-009-CategoriesReopened');
      });
    });

    test('[TC-ADV-015] Profile Context Isolation: "Choose Another Patient" Reloads Profiles Without Stale Leak', async ({}, testInfo) => {
      allure.story('Multi-Patient Profile Isolation');
      allure.severity('normal');

      const adv15 = getWebsiteExcelData('TC-ADV-015');
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await ensureCarePackagesReady(true);
      }
      await test.step(`Step 1: Clean active bookings & inspect Choose another patient on ${adv15.MobileNumber}`, async () => {
        while (await bookingPage.isCancelVisible()) {
          await bookingPage.clickCancel();
          await bookingPage.confirmCancelModal();
        }
        if (await bookingPage.isChooseAnotherPatientVisible()) {
          await bookingPage.clickChooseAnotherPatient();
          await bookingPage.verifyMatchedPatientsScreen();
          const profiles = await bookingPage.getMatchedPatientProfiles();
          logger.info(`Reloaded Matched Profiles on ${adv15.MobileNumber}: [${profiles.join(' | ')}]`);
          expect(profiles.length).toBeGreaterThanOrEqual(1);
          await bookingPage.captureScreenshot(testInfo, 'TC-ADV-015-ProfilesReloaded');
        } else {
          logger.info('Choose another patient CTA not rendered on current screen; state clean.');
          await bookingPage.captureScreenshot(testInfo, 'TC-ADV-015-CleanState');
        }
      });
    });
  });
});
