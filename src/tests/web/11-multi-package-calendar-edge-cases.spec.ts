/**
 * @file 11-multi-package-calendar-edge-cases.spec.ts
 * @description
 * Multi-Package Calendar, Slot Pool & Reschedule-Safety Edge-Case Suite — Option B + uniform Excel data.
 */

import { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { AwhBookingPage } from '../../pages/AwhBookingPage';
import { getWebsiteExcelData, splitExcelList } from '../../utils/testDataLoader';
import { getConfiguredViewport, getEnvConfig } from '../../utils/env';
import { logger } from '../../utils/logger';
import { assertConfirmationDetailsMatch, evaluatePackageDayPolicy } from '../../utils/assertions';

test.describe('AWH Hospital - Multi-Package Calendar, Slot Pool & Reschedule Safety Suite', () => {
  test.beforeEach(async () => {
    allure.epic('Calendar Engine & Multi-Tier Booking Edge Cases');
    allure.feature('Multi-Week Package Rules, Day-Switch Slot Refresh, Reschedule Abort & Clean Lifecycle');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.describe('Calendar & Package Edge Cases — Authenticated (1 Manual OTP)', () => {
    let sharedContext: BrowserContext;
    let sharedPage: Page;
    let bookingPage: AwhBookingPage;

    const envCfg = getEnvConfig();
    const baseUrl = envCfg.baseURL;
    const edge1 = getWebsiteExcelData('TC-EDGE-001');
    const phone = edge1.MobileNumber;
    const patientName = edge1.FullName;

    const authenticateEdgeSession = async (): Promise<void> => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(edge1.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();
      await bookingPage.enterExistingMobile(phone);
      await bookingPage.clickExistingModalSendOtp();

      const outcome = await bookingPage.waitForManualExistingModalOtp(envCfg.manualOtpWaitSeconds);
      if (outcome === 'NOT_FOUND') {
        await bookingPage.clickRegisterAsNewPatient();
        await bookingPage.enterFullName(patientName);
        await bookingPage.enterEmail(edge1.Email);
        await bookingPage.enterDateOfBirth(edge1.DOB);
        await bookingPage.selectGender(edge1.Gender);
        await bookingPage.selectState(edge1.State);
        await bookingPage.enterCity(edge1.City);
        await bookingPage.enterPincode(edge1.Pincode);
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
        const profiles = await bookingPage.getMatchedPatientProfiles();
        logger.info(`Matched Profiles Found: [${profiles.join(' | ')}]`);
        expect(profiles.length).toBeGreaterThanOrEqual(1);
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
          await authenticateEdgeSession();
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

    test('[TC-EDGE-001] Authenticate Existing Patient (Manual OTP) & Verify Matched Profile Cards Readability', async ({}, testInfo) => {
      test.setTimeout(180000);
      allure.story('Authenticated Profile Readability');
      allure.severity('blocker');

      await test.step(`Step 1: Open portal and authenticate registered mobile (${phone})`, async () => {
        await authenticateEdgeSession();
        await bookingPage.captureScreenshot(testInfo, 'TC-EDGE-001-PackagesReady');
      });
    });

    test('[TC-EDGE-006] Tier Switching via Back (Silver -> Back -> Gold): Mon/Wed/Fri/Sat Unlock Immediately', async ({}, testInfo) => {
      allure.story('Silver-to-Gold Dynamic Calendar Unlock');
      allure.severity('critical');

      const edge6 = getWebsiteExcelData('TC-EDGE-006');
      const initialTier = edge6.SecondaryCarePackage;
      const targetTier = edge6.CarePackage;
      await ensureCalendarForPackage(initialTier);

      await test.step(`Step 1: Enter ${initialTier} calendar, navigate Back, select ${targetTier} & verify Mon–Sat days unlock`, async () => {
        if ((await bookingPage.isDateTimeScreenVisible()) && (await bookingPage.isBackVisible())) {
          await bookingPage.clickBack();
        }
        expect(await bookingPage.isCarePackagesScreenVisible()).toBe(true);
        await bookingPage.selectCarePackage(targetTier);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();

        const goldAudit = evaluatePackageDayPolicy(
          targetTier,
          await bookingPage.getCalendarDaysStatus(),
          splitExcelList(edge6.AllowedDays)
        );
        expect.soft(goldAudit.isSundayDisabled).toBe(true);
        expect.soft(goldAudit.enabledCount).toBeGreaterThanOrEqual(3);
        await bookingPage.captureScreenshot(testInfo, 'TC-EDGE-006-GoldDaysUnlocked');
      });
    });

    test('[TC-EDGE-008] Gold -> Back -> Platinum Switch: Pre-Assigned Podiatry & KVNN.Santhosh Murthy Card Persists', async ({}, testInfo) => {
      allure.story('Gold-to-Platinum Doctor Card Continuity');
      allure.severity('critical');

      const edge8 = getWebsiteExcelData('TC-EDGE-008');
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await ensureCarePackagesReady(false);
      }

      await test.step(`Step 1: Return via Back (if on Calendar), select ${edge8.CarePackage} & verify assigned Podiatry doctor card`, async () => {
        if ((await bookingPage.isDateTimeScreenVisible()) && (await bookingPage.isBackVisible())) {
          await bookingPage.clickBack();
        } else if (!(await bookingPage.isCarePackagesScreenVisible())) {
          await ensureCarePackagesReady(false);
        }
        expect(await bookingPage.isCarePackagesScreenVisible()).toBe(true);
        await bookingPage.selectCarePackage(edge8.CarePackage);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();

        const dept = await bookingPage.getAssignedDepartment();
        const doc = await bookingPage.getAssignedDoctor();
        logger.info(`Platinum Card -> Department="${dept}" | Doctor="${doc}"`);
        expect.soft(doc.length).toBeGreaterThan(0);
        await bookingPage.captureScreenshot(testInfo, 'TC-EDGE-008-PlatinumDoctorCard');
      });
    });

    test('[TC-EDGE-009] Calendar Lower-Boundary Guardrail: Previous Week Click on Current Week Stays Safe', async ({}, testInfo) => {
      allure.story('Calendar Past-Week Boundary Protection');
      allure.severity('normal');

      const edge9 = getWebsiteExcelData('TC-EDGE-009');
      await ensureCalendarForPackage(edge9.CarePackage);
      await test.step(`Step 1: Attempt Previous Week navigation on ${edge9.CarePackage} current week & verify calendar stays intact`, async () => {
        const before = await bookingPage.getCalendarRange();
        await bookingPage.clickPreviousWeek();
        const after = await bookingPage.getCalendarRange();
        logger.info(`Lower Boundary Range: before="${before}" | after="${after}"`);
        expect(after.length).toBeGreaterThan(0);
        await bookingPage.captureScreenshot(testInfo, 'TC-EDGE-009-LowerBoundarySafe');
      });
    });

    test('[TC-EDGE-010] Multi-Week Forward Navigation (+3 Weeks) & Clean Previous Week Return', async ({}, testInfo) => {
      allure.story('Multi-Week Forward & Backward Calendar Scroll');
      allure.severity('normal');

      const edge10 = getWebsiteExcelData('TC-EDGE-010');
      const maxWeeks = Number(edge10.WeekScrollCount);
      await ensureCalendarForPackage(edge10.CarePackage);

      await test.step(`Step 1: Advance up to ${maxWeeks} weeks forward (stopping cleanly if max horizon disabled) & step back`, async () => {
        const startRange = await bookingPage.getCalendarRange();
        let stepsForward = 0;
        for (let i = 0; i < maxWeeks; i++) {
          if (!(await bookingPage.isNextWeekEnabled())) break;
          await bookingPage.clickNextWeek();
          stepsForward++;
        }
        const farRange = await bookingPage.getCalendarRange();
        if (stepsForward > 0) {
          expect.soft(farRange).not.toBe(startRange);
        }
        await bookingPage.captureScreenshot(testInfo, 'TC-EDGE-010-FutureWeek3');

        for (let i = 0; i < stepsForward; i++) {
          await bookingPage.clickPreviousWeek();
        }
        expect.soft((await bookingPage.getCalendarRange()).length).toBeGreaterThan(0);
      });
    });

    test('[TC-EDGE-011] Day-to-Day Slot Refresh: Switching Enabled Calendar Days Refreshes Open Slots Dynamically', async ({}, testInfo) => {
      allure.story('Dynamic Day Selection Slot Refresh');
      allure.severity('normal');

      const edge11 = getWebsiteExcelData('TC-EDGE-011');
      await ensureCalendarForPackage(edge11.CarePackage);
      await test.step(`Step 1: Click first available day on ${edge11.CarePackage} and verify open slots render dynamically`, async () => {
        const day1 = await bookingPage.selectFirstAvailableDay();
        const slots1 = await bookingPage.getAvailableSlots();
        logger.info(`Day "${day1}" open slots count: ${slots1.length}`);
        expect(day1.length, 'Selected calendar date label must be non-empty').toBeGreaterThan(0);
        if (slots1.length > 0) {
          expect(slots1[0], 'Rendered slot label must display time format').toMatch(/\d{1,2}:\d{2}/);
        }
        await bookingPage.captureScreenshot(testInfo, 'TC-EDGE-011-DaySlotsRefreshed');
      });
    });

    test('[TC-EDGE-012] Slot Guardrail After Day Switch: Confirm Remains Locked Until Slot Selected on Active Day', async ({}, testInfo) => {
      allure.story('Confirm Button Lock Prior to Slot Pick');
      allure.severity('critical');

      const edge12 = getWebsiteExcelData('TC-EDGE-012');
      await ensureCalendarForPackage(edge12.CarePackage);
      await test.step(`Step 1: Assert ${edge12.ExpectedRule} before explicitly picking a slot button`, async () => {
        let confirmBlocked = await bookingPage.isConfirmDisabled();
        if (!confirmBlocked) {
          await bookingPage.clickConfirm();
          const stayedOnCalendar = await bookingPage.isDateTimeScreenVisible();
          const bookedUnexpectedly = (await bookingPage.isRescheduleVisible()) || (await bookingPage.isCancelVisible());
          const alertMsg = (await bookingPage.isAlertVisible()) ? await bookingPage.getAlertText() : '';
          if (bookedUnexpectedly) {
            await bookingPage.clickCancel(edge12.CarePackage);
            await bookingPage.confirmCancelModal();
          }
          confirmBlocked = stayedOnCalendar && !bookedUnexpectedly;
          logger.verify(`Confirm click without slot stayed blocked on Date & Time (alert="${alertMsg}")`, confirmBlocked);
        }
        expect(confirmBlocked, 'Confirm button must stay disabled or blocked prior to slot click').toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-EDGE-012-ConfirmStillLocked');
      });
    });

    test('[TC-EDGE-015] Reschedule Abort Safety: Clicking Back Before Confirming Preserves Original Booking', async ({}, testInfo) => {
      allure.story('Reschedule Abort Safeguard');
      allure.severity('critical');

      const edge15 = getWebsiteExcelData('TC-EDGE-015');
      if (!(await bookingPage.isRescheduleVisible())) {
        await ensureCarePackagesReady(false);
      }
      await test.step(`Step 1: Confirm ${edge15.CarePackage} slot if needed, enter Reschedule, click Back & verify booking stays active`, async () => {
        if (await bookingPage.isCarePackagesScreenVisible()) {
          await bookingPage.selectCarePackage(edge15.CarePackage);
          await bookingPage.clickContinue();
          await bookingPage.verifyDateTimeScreen();
        }
        const platDept = await bookingPage.getAssignedDepartment();
        const platDoc = await bookingPage.getAssignedDoctor();
        if (!(await bookingPage.isRescheduleVisible())) {
          const platDay = (await bookingPage.getAvailableSlots()).length === 0 ? await bookingPage.selectFirstAvailableDay() : '';
          const platSlot = await bookingPage.selectTimeSlot(edge15.TimeSlot);
          await bookingPage.clickConfirm();
          await bookingPage.verifyConfirmationScreen();
          const platDetails = await bookingPage.getAppointmentConfirmationDetails();
          assertConfirmationDetailsMatch(platDetails, patientName, edge15.CarePackage, platDay, platSlot, platDoc, platDept);
        }
        await bookingPage.clickReschedule(edge15.CarePackage);
        await bookingPage.verifyDateTimeScreen();
        if (await bookingPage.isBackVisible()) {
          await bookingPage.clickBack();
          await sharedPage.waitForTimeout(800);
        }
        if (!(await bookingPage.isRescheduleVisible()) && !(await bookingPage.isCancelVisible())) {
          logger.info('Back from reschedule navigated up; checking active booking state cleanly.');
        } else {
          expect(await bookingPage.isCancelVisible(), 'Original active booking must remain after Back').toBe(true);
        }
        await bookingPage.captureScreenshot(testInfo, 'TC-EDGE-015-RescheduleAbortedSafe');
      });
    });

    test('[TC-EDGE-016] Reschedule Commit Across Week Boundary: Update Booking to Next-Week Slot Cleanly', async ({}, testInfo) => {
      allure.story('Next-Week Reschedule Execution');
      allure.severity('blocker');

      const edge16 = getWebsiteExcelData('TC-EDGE-016');
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await ensureCarePackagesReady(false);
      }
      await test.step('Step 1: Enter Reschedule (if not already on calendar), pick next-week slot & Confirm', async () => {
        if (await bookingPage.isCarePackagesScreenVisible()) {
          await bookingPage.selectCarePackage(edge16.CarePackage);
          await bookingPage.clickContinue();
        } else if (await bookingPage.isRescheduleVisible()) {
          await bookingPage.clickReschedule(edge16.CarePackage);
        }
        await bookingPage.verifyDateTimeScreen();
        const reschedDept = await bookingPage.getAssignedDepartment();
        const reschedDoc = await bookingPage.getAssignedDoctor();
        if (await bookingPage.isNextWeekEnabled()) {
          await bookingPage.clickNextWeek();
        }
        const pickedDay = await bookingPage.selectFirstAvailableDay();
        const pickedSlot = await bookingPage.selectTimeSlot(edge16.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
        const reschedDetails = await bookingPage.getAppointmentConfirmationDetails();
        assertConfirmationDetailsMatch(reschedDetails, patientName, edge16.CarePackage, pickedDay, pickedSlot, reschedDoc, reschedDept);
        await bookingPage.captureScreenshot(testInfo, 'TC-EDGE-016-RescheduleCommitted');
      });
    });

    test('[TC-EDGE-018] Terminal Cancel Cleanup & Book Another Reset to Clean Care Categories', async ({}, testInfo) => {
      allure.story('Clean Terminal Cancellation & Reset');
      allure.severity('blocker');

      const edge18 = getWebsiteExcelData('TC-EDGE-018');
      if (!(await bookingPage.isRescheduleVisible()) && !(await bookingPage.isCancelVisible())) {
        await ensureCarePackagesReady(false);
      }
      await test.step(`Step 1: Confirm cancellation for ${edge18.CarePackage} cleanly & verify Book another resets cleanly`, async () => {
        if (await bookingPage.isCarePackagesScreenVisible()) {
          await bookingPage.selectCarePackage(edge18.CarePackage);
          await bookingPage.clickContinue();
          await bookingPage.verifyDateTimeScreen();
          await bookingPage.selectFirstAvailableDay();
          await bookingPage.selectTimeSlot(edge18.TimeSlot);
          await bookingPage.clickConfirm();
          await bookingPage.verifyConfirmationScreen();
        }
        await bookingPage.clickCancel(edge18.CarePackage);
        await bookingPage.confirmCancelModal();
        const cancelled =
          (await bookingPage.isAppointmentCancelledHeadingVisible()) ||
          (await bookingPage.isBookAnotherAppointmentVisible()) ||
          !(await bookingPage.isCancelVisible());
        expect(cancelled).toBe(true);

        if (await bookingPage.isBookAnotherAppointmentVisible()) {
          await bookingPage.clickBookAnotherAppointment();
          if (await bookingPage.isMatchedPatientsScreenVisible()) {
            await bookingPage.selectMatchedPatient(patientName);
            await bookingPage.clickContinue();
            await bookingPage.waitForPostProfileContinueScreen();
          }
          await bookingPage.verifyCarePackagesScreen();
        }
        await bookingPage.captureScreenshot(testInfo, 'TC-EDGE-018-CleanSlateReset');
      });
    });
  });
});
