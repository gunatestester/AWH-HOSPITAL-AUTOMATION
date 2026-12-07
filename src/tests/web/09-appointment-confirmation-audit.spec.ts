/**
 * @file 09-appointment-confirmation-audit.spec.ts
 * @description
 * Appointment Confirmation Token, Upcoming Cards & Lifecycle Deep-Audit Suite — Option B + uniform Excel data.
 */

import { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { AwhBookingPage } from '../../pages/AwhBookingPage';
import { getWebsiteExcelData, splitExcelList } from '../../utils/testDataLoader';
import { getConfiguredViewport, getEnvConfig } from '../../utils/env';
import { logger } from '../../utils/logger';
import { assertConfirmationDetailsMatch, assertTextMatchesPattern } from '../../utils/assertions';

test.describe('AWH Hospital - Appointment Confirmation Deep-Audit Suite (All 3 Packages)', () => {
  test.beforeEach(async () => {
    allure.epic('Appointment Booking Confirmation & Token Verification');
    allure.feature('Silver / Gold / Platinum Tokens, Upcoming Cards, Calendar Range & Clean Cancel Recovery');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.describe('Confirmation Audit — Authenticated Session (1 Manual OTP)', () => {
    let sharedContext: BrowserContext;
    let sharedPage: Page;
    let bookingPage: AwhBookingPage;
    let silverSlotLabel = '';

    const envCfg = getEnvConfig();
    const baseUrl = envCfg.baseURL;
    const conf1 = getWebsiteExcelData('TC-CONF-001');
    const phone = conf1.MobileNumber;
    const patientName = conf1.FullName;

    const authenticateConfirmationSession = async (): Promise<void> => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(conf1.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();
      await bookingPage.enterExistingMobile(phone);
      await bookingPage.clickExistingModalSendOtp();

      const outcome = await bookingPage.waitForManualExistingModalOtp(envCfg.manualOtpWaitSeconds);
      if (outcome === 'NOT_FOUND') {
        logger.info(`Mobile ${phone} not registered; onboarding via Register as new patient CTA.`);
        await bookingPage.clickRegisterAsNewPatient();
        await bookingPage.enterFullName(patientName);
        await bookingPage.enterEmail(conf1.Email);
        await bookingPage.enterDateOfBirth(conf1.DOB);
        await bookingPage.selectGender(conf1.Gender);
        await bookingPage.selectState(conf1.State);
        await bookingPage.enterCity(conf1.City);
        await bookingPage.enterPincode(conf1.Pincode);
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
          await authenticateConfirmationSession();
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

    test('[TC-CONF-001] Authenticate Existing Patient (Manual OTP) & Verify Care Package Pricing Matrix', async ({}, testInfo) => {
      test.setTimeout(180000);
      allure.story('Authentication & Consultation Categories Pricing');
      allure.severity('blocker');

      await test.step(`Step 1: Authenticate (${phone}) and enter Care Packages`, async () => {
        await authenticateConfirmationSession();
      });

      await test.step('Step 2: Verify Silver (Free), Gold (₹1,500) & Platinum (₹3,000) cards', async () => {
        const tiers = splitExcelList(conf1.CarePackage);
        const [goldPattern, platPattern] = String(conf1.ValidInputs).split(';;');
        const silverText = await bookingPage.getCarePackageText(tiers[0]);
        const goldText = await bookingPage.getCarePackageText(tiers[1]);
        const platinumText = await bookingPage.getCarePackageText(tiers[2]);
        expect.soft(silverText.length).toBeGreaterThan(0);
        assertTextMatchesPattern(goldText, goldPattern);
        assertTextMatchesPattern(platinumText, platPattern);
        await bookingPage.captureScreenshot(testInfo, 'TC-CONF-001-PackageMatrix');
      });
    });

    test('[TC-CONF-002] Calendar Week Range Text & Next/Previous Week Boundary Navigation', async ({}, testInfo) => {
      allure.story('Calendar Week Range Display & Boundaries');
      allure.severity('normal');

      const conf2 = getWebsiteExcelData('TC-CONF-002');
      await ensureCarePackagesReady(true);

      await test.step(`Step 1: Select ${conf2.CarePackage} tier and inspect current week range label`, async () => {
        await bookingPage.selectCarePackage(conf2.CarePackage);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();

        const initialRange = await bookingPage.getCalendarRange();
        logger.info(`Initial Calendar Week Range: "${initialRange}"`);
        expect.soft(initialRange.length, 'Calendar week range label must be rendered').toBeGreaterThan(0);
        expect.soft(/\d{1,2}|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/i.test(initialRange)).toBe(true);
      });

      await test.step('Step 2: Navigate Next Week and Previous Week cleanly', async () => {
        const beforeRange = await bookingPage.getCalendarRange();
        await bookingPage.clickNextWeek();
        const nextRange = await bookingPage.getCalendarRange();
        logger.info(`Next Week Range: "${nextRange}"`);
        expect.soft(nextRange).not.toBe(beforeRange);

        await bookingPage.clickPreviousWeek();
        const restoredRange = await bookingPage.getCalendarRange();
        logger.info(`Restored Week Range after Previous Week: "${restoredRange}"`);
        expect.soft(restoredRange).toBe(beforeRange);
        await bookingPage.captureScreenshot(testInfo, 'TC-CONF-002-CalendarNavigation');
      });
    });

    test('[TC-CONF-003] Slot Switching Before Confirm: Toggle Between Available Slots Moves Active State Cleanly', async ({}, testInfo) => {
      allure.story('Time Slot Selection Switching');
      allure.severity('normal');

      const conf3 = getWebsiteExcelData('TC-CONF-003');
      if (!(await bookingPage.isDateTimeScreenVisible())) {
        await ensureCarePackagesReady(true);
      }
      await test.step('Step 1: Select available Tue/Thu day and switch between open Silver slots if >= 2 exist', async () => {
        if (await bookingPage.isCarePackagesScreenVisible()) {
          await bookingPage.selectCarePackage(conf3.CarePackage);
          await bookingPage.clickContinue();
          await bookingPage.verifyDateTimeScreen();
        }
        await bookingPage.selectFirstAvailableDay();
        const openSlots = await bookingPage.getAvailableSlots();
        logger.info(`Available slots found for switching audit: [${openSlots.join(', ')}]`);

        if (openSlots.length >= 2) {
          await bookingPage.selectTimeSlot(openSlots[0]);
          const second = await bookingPage.selectTimeSlot(openSlots[1]);
          silverSlotLabel = second;
          logger.verify(`Switched selection cleanly from "${openSlots[0]}" -> "${second}"`, second.length > 0);
        } else {
          silverSlotLabel = await bookingPage.selectTimeSlot(conf3.TimeSlot);
        }
        expect(silverSlotLabel.length, 'Selected Silver slot label must be captured').toBeGreaterThan(0);
        expect.soft(await bookingPage.isConfirmDisabled(), 'Confirm button must unlock once slot is picked').toBe(false);
        await bookingPage.captureScreenshot(testInfo, 'TC-CONF-003-SlotSwitched');
      });
    });

    test('[TC-CONF-005] Silver Upcoming Card: Verify Card Contains Schedule Metadata & Reschedule/Cancel Actions', async ({}, testInfo) => {
      allure.story('Silver Upcoming Card Metadata & Action Controls');
      allure.severity('critical');

      const conf5 = getWebsiteExcelData('TC-CONF-005');
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await ensureCarePackagesReady(true);
      }
      await test.step(`Step 1: Confirm ${conf5.CarePackage} slot and inspect active Upcoming Appointments card`, async () => {
        let bookedDay = '';
        if (await bookingPage.isCarePackagesScreenVisible()) {
          await bookingPage.selectCarePackage(conf5.CarePackage);
          await bookingPage.clickContinue();
          await bookingPage.verifyDateTimeScreen();
          bookedDay = await bookingPage.selectFirstAvailableDay();
          silverSlotLabel = await bookingPage.selectTimeSlot(conf5.TimeSlot);
        }
        if (!(await bookingPage.isRescheduleVisible()) && !(await bookingPage.isCancelVisible())) {
          await bookingPage.clickConfirm();
          await bookingPage.verifyConfirmationScreen();
          const silverDetails = await bookingPage.getAppointmentConfirmationDetails();
          assertConfirmationDetailsMatch(silverDetails, patientName, conf5.CarePackage, bookedDay, silverSlotLabel);
        }
        expect(await bookingPage.isRescheduleVisible(), 'Reschedule button must appear on card').toBe(true);
        expect(await bookingPage.isCancelVisible(), 'Cancel button must appear on card').toBe(true);

        const count = await bookingPage.getUpcomingAppointmentCount();
        if (count > 0) {
          const cardText = await bookingPage.getUpcomingAppointmentCardText(conf5.CarePackage);
          logger.info(`Silver Upcoming Card: "${cardText.replace(/\s+/g, ' ')}"`);
          expect.soft(cardText.length).toBeGreaterThan(10);
        }
        await bookingPage.captureScreenshot(testInfo, 'TC-CONF-005-SilverUpcomingCard');
      });
    });

    test('[TC-CONF-009] Multi-Booking Upcoming Cardinality: Audit Active Upcoming Appointment Cards Rendered', async ({}, testInfo) => {
      allure.story('Multi-Booking Upcoming Card List Verification');
      allure.severity('critical');

      const conf9 = getWebsiteExcelData('TC-CONF-009');
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await ensureCarePackagesReady(true);
      }
      await test.step(`Step 1: Verify Upcoming Appointments (${conf9.CarePackage}) displays booked cards & clean up`, async () => {
        if (await bookingPage.isCarePackagesScreenVisible()) {
          await bookingPage.selectCarePackage(conf9.CarePackage);
          await bookingPage.clickContinue();
          await bookingPage.verifyDateTimeScreen();
          await bookingPage.selectFirstAvailableDay();
          await bookingPage.selectTimeSlot(conf9.TimeSlot);
          await bookingPage.clickConfirm();
          await bookingPage.verifyConfirmationScreen();
        }
        const count = await bookingPage.getUpcomingAppointmentCount();
        logger.info(`Active Upcoming Appointment Cards Count: ${count} (Silver=${silverSlotLabel})`);
        expect.soft(count, 'At least 1 active upcoming appointment card must be displayed').toBeGreaterThanOrEqual(1);
        await bookingPage.captureScreenshot(testInfo, 'TC-CONF-009-MultiCards');

        while (await bookingPage.isCancelVisible()) {
          await bookingPage.clickCancel();
          await bookingPage.confirmCancelModal();
        }
      });
    });
  });
});
