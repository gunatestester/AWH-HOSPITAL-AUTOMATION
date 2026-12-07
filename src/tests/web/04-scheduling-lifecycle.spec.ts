/**
 * @file 04-scheduling-lifecycle.spec.ts
 * @description
 * Post-OTP Scheduling Business Rules, Care Package Matrix, Pre-Assigned Doctor Verification,
 * Reschedule Package Protection & Cancellation Lifecycle Suite — Option B + uniform Excel `row.*` data.
 */

import { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { AwhBookingPage } from '../../pages/AwhBookingPage';
import { getWebsiteExcelData, splitExcelList } from '../../utils/testDataLoader';
import { getConfiguredViewport, getEnvConfig } from '../../utils/env';
import { logger } from '../../utils/logger';
import {
  assertConfirmationDetailsMatch,
  assertTextMatchesPattern,
  evaluatePackageDayPolicy,
  evaluateSlotTimePolicy,
  pickEnabledDayForPolicy,
} from '../../utils/assertions';

test.describe('AWH Hospital - Deep Inside-App Scheduling & Business Policy Suite', () => {
  test.beforeEach(async () => {
    allure.epic('Consultation Packages & Scheduling Engine');
    allure.feature('Silver/Gold/Platinum Slot Matrix, Reschedule & Cancellation Rules');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.describe('Authenticated Scheduling & Package Policies (1 Manual OTP)', () => {
    let sharedContext: BrowserContext;
    let sharedPage: Page;
    let bookingPage: AwhBookingPage;
    const envCfg = getEnvConfig();
    const baseUrl = envCfg.baseURL;
    const sched1 = getWebsiteExcelData('TC-SCHED-001');
    const phone = sched1.MobileNumber;
    const patientName = sched1.FullName;

    const authenticateSchedulingSession = async (): Promise<void> => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(sched1.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();
      await bookingPage.enterExistingMobile(phone);
      await bookingPage.clickExistingModalSendOtp();

      const outcome = await bookingPage.waitForManualExistingModalOtp(envCfg.manualOtpWaitSeconds);
      if (outcome === 'NOT_FOUND') {
        await bookingPage.clickRegisterAsNewPatient();
        await bookingPage.enterFullName(patientName);
        await bookingPage.enterEmail(sched1.Email);
        await bookingPage.enterDateOfBirth(sched1.DOB);
        await bookingPage.selectGender(sched1.Gender);
        await bookingPage.selectState(sched1.State);
        await bookingPage.enterCity(sched1.City);
        await bookingPage.enterPincode(sched1.Pincode);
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
          await authenticateSchedulingSession();
        });
      }
      if (await bookingPage.isCarePackagesScreenVisible()) return;
      await test.step('Prerequisite: Navigate cleanly to Care Packages screen', async () => {
        if (await bookingPage.isDateTimeScreenVisible()) {
          if (await bookingPage.isBackVisible()) await bookingPage.clickBack();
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

    const ensureCalendarForPackage = async (pkg: string, requireFreshReturn: boolean = false): Promise<void> => {
      if (!requireFreshReturn && (await bookingPage.isDateTimeScreenVisible())) return;
      await ensureCarePackagesReady(false);
      await test.step(`Prerequisite: Select "${pkg}" and advance to Date & Time calendar`, async () => {
        await bookingPage.selectCarePackage(pkg);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
      });
    };

    const ensureActiveBookingReady = async (pkg: string, timeSlot: string): Promise<void> => {
      if ((await bookingPage.isRescheduleVisible()) || (await bookingPage.isCancelVisible())) {
        const cardText = await bookingPage.getUpcomingAppointmentCardText().catch(() => '');
        if (cardText.toLowerCase().includes(pkg.toLowerCase())) return;
      }
      await ensureCarePackagesReady(true);
      await test.step(`Prerequisite: Book "${pkg}" appointment so Confirmation/Manage screen is active`, async () => {
        await bookingPage.selectCarePackage(pkg);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
        await bookingPage.selectFirstAvailableDay();
        await bookingPage.selectTimeSlot(timeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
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

    test('[TC-SCHED-001] Authenticate & Verify All Three Care Packages Render (Silver Free, Gold ₹1,500, Platinum ₹3,000)', async ({}, testInfo) => {
      test.setTimeout(180000);
      allure.story('Consultation Categories Pricing & Display');
      allure.severity('blocker');

      await test.step(`Step 1: Authenticate (${phone}) once via manual OTP to reach Consultation Categories`, async () => {
        await authenticateSchedulingSession();
      });

      await test.step('Step 2: Assert Silver (Free), Gold (₹1,500) and Platinum (₹3,000) package cards render cleanly', async () => {
        const tiers = splitExcelList(sched1.CarePackage);
        const [goldPattern, platPattern] = String(sched1.ValidInputs).split(';;');
        const silverText = await bookingPage.getCarePackageText(tiers[0]);
        const goldText = await bookingPage.getCarePackageText(tiers[1]);
        const platinumText = await bookingPage.getCarePackageText(tiers[2]);
        expect.soft(silverText.length).toBeGreaterThan(0);
        assertTextMatchesPattern(goldText, goldPattern);
        assertTextMatchesPattern(platinumText, platPattern);
        await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-001-PackagePricing');
      });
    });

    test('[TC-SCHED-002] Guardrail: Continue Blocked Without Selecting Any Care Package', async ({}, testInfo) => {
      allure.story('Unselected Package Continue Guardrail');
      allure.severity('critical');

      const sched2 = getWebsiteExcelData('TC-SCHED-002');
      await ensureCarePackagesReady(true);

      await test.step(`Step 1: Click Continue (${sched2.ExpectedRule}) and assert progression is blocked`, async () => {
        if (await bookingPage.isContinueVisible()) {
          await bookingPage.clickContinue();
        }
        const remainedOnPackages =
          !(await bookingPage.isDateTimeScreenVisible()) &&
          (await bookingPage.isCarePackagesScreenVisible());
        logger.verify('Unselected Continue remained on Consultation Categories', remainedOnPackages);
        expect(remainedOnPackages).toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-002-UnselectedGuardrail');
      });
    });

    test('[TC-SCHED-003] Silver Package Rule: Only Tue & Thu Enabled & Slots Strictly 9:00 AM - 1:00 PM', async ({}, testInfo) => {
      allure.story('Silver Community Clinic Slot Rules');
      allure.severity('critical');

      const sched3 = getWebsiteExcelData('TC-SCHED-003');
      const pkg = sched3.CarePackage;
      await ensureCarePackagesReady(true);

      await test.step(`Step 1: Select ${pkg} -> advance to Calendar -> verify ${sched3.AllowedDays} & ${sched3.ExpectedSlotWindow} rule`, async () => {
        await bookingPage.selectCarePackage(pkg);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();

        const allowedDays = splitExcelList(sched3.AllowedDays);
        const days = await bookingPage.getCalendarDaysStatus();
        const dayAudit = evaluatePackageDayPolicy(pkg, days, allowedDays);
        expect.soft(dayAudit.disabledCount).toBeGreaterThanOrEqual(1);

        const checkedDay = pickEnabledDayForPolicy(days, allowedDays);
        if (checkedDay) await bookingPage.selectCalendarDay(checkedDay);
        const openSlots = await bookingPage.getAvailableSlots();
        const timeAudit = evaluateSlotTimePolicy(pkg, checkedDay, openSlots, sched3.ExpectedSlotWindow);
        logger.info(`${pkg} open slots (${sched3.ExpectedSlotWindow}): [${timeAudit.openSlots.join(', ')}]`);
        if (!timeAudit.allInSilverWindow || dayAudit.disabledCount < 1) {
          await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-003-DEFECT-SilverWindowMismatch');
        }
        expect.soft(
          timeAudit.allInSilverWindow,
          `BUG: ${pkg} slots must stay within ${sched3.ExpectedSlotWindow}, found [${timeAudit.outOfWindowSlots.join(', ')}]`
        ).toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-003-SilverRules');
      });
    });

    test('[TC-SCHED-004] Back Navigation & Package Switching: Return From Calendar & Switch Silver -> Gold', async ({}, testInfo) => {
      allure.story('Back Navigation & Package Switching');
      allure.severity('critical');

      const sched4 = getWebsiteExcelData('TC-SCHED-004');
      await ensureCalendarForPackage(sched4.SecondaryCarePackage);

      await test.step(`Step 1: Click Back from Calendar to Care Packages, select ${sched4.CarePackage} & confirm calendar refreshes`, async () => {
        if ((await bookingPage.isDateTimeScreenVisible()) && (await bookingPage.isBackVisible())) {
          await bookingPage.clickBack();
        }
        const backWorked = await bookingPage.isCarePackagesScreenVisible();
        expect(backWorked).toBe(true);
        await bookingPage.selectCarePackage(sched4.CarePackage);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
        await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-004-SwitchedToGold');
      });
    });

    test('[TC-SCHED-005] Gold Package Policy: Paid Pool Enables Mon-Sat, Disables Sunday & Excludes Silver Window', async ({}, testInfo) => {
      allure.story('Gold Package Paid Pool Rules');
      allure.severity('critical');

      const sched5 = getWebsiteExcelData('TC-SCHED-005');
      await ensureCalendarForPackage(sched5.CarePackage);

      const allowedDays = splitExcelList(sched5.AllowedDays);
      let checkedDay = '';
      await test.step(`Step 1: Verify Mon–Sat enabled & Sunday disabled on ${sched5.CarePackage} calendar`, async () => {
        const days = await bookingPage.getCalendarDaysStatus();
        const goldDays = evaluatePackageDayPolicy(sched5.CarePackage, days, allowedDays);
        if (!goldDays.isSundayDisabled) {
          await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-005-DEFECT-SundayNotDisabled');
        }
        expect.soft(goldDays.isSundayDisabled, `Sunday must be disabled on ${sched5.CarePackage} package`).toBe(true);
        checkedDay = pickEnabledDayForPolicy(days, allowedDays);
      });

      await test.step(`Step 2: Audit ${sched5.CarePackage} ${sched5.ExpectedSlotWindow} paid slot boundaries`, async () => {
        if (checkedDay) await bookingPage.selectCalendarDay(checkedDay);
        const openSlots = await bookingPage.getAvailableSlots();
        const exclusion = evaluateSlotTimePolicy(sched5.CarePackage, checkedDay, openSlots, sched5.ExpectedSlotWindow);
        logger.info(`${sched5.CarePackage} open slots on ${exclusion.checkedDay} (${sched5.ExpectedSlotWindow}): [${exclusion.openSlots.join(', ')}]`);
        if (!exclusion.allInPaidWindow) {
          await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-005-DEFECT-GoldWindowMismatch');
        }
        expect.soft(
          exclusion.allInPaidWindow,
          `BUG: ${sched5.CarePackage} slots must stay within ${sched5.ExpectedSlotWindow}, found [${exclusion.outOfWindowSlots.join(', ')}]`
        ).toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-005-GoldPolicy');
      });
    });

    test('[TC-SCHED-006] Platinum Package Parity & Pre-Assigned Podiatry Consulting Doctor Card', async ({}, testInfo) => {
      allure.story('Platinum Tier Parity & Default Doctor Card');
      allure.severity('critical');

      const sched6 = getWebsiteExcelData('TC-SCHED-006');
      await test.step(`Step 1: Switch to ${sched6.CarePackage} and inspect pre-assigned Department & Consulting Doctor card`, async () => {
        if (!(await bookingPage.isInsideAuthenticatedFlow())) {
          await authenticateSchedulingSession();
        }
        if ((await bookingPage.isDateTimeScreenVisible()) && (await bookingPage.isBackVisible())) {
          await bookingPage.clickBack();
        }
        if (!(await bookingPage.isCarePackagesScreenVisible())) {
          await ensureCarePackagesReady(false);
        }
        expect(await bookingPage.isCarePackagesScreenVisible()).toBe(true);
        await bookingPage.selectCarePackage(sched6.CarePackage);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();

        const platDays = evaluatePackageDayPolicy(
          sched6.CarePackage,
          await bookingPage.getCalendarDaysStatus(),
          splitExcelList(sched6.AllowedDays)
        );
        expect.soft(platDays.isSundayDisabled).toBe(true);

        const dept = await bookingPage.getAssignedDepartment();
        const doc = await bookingPage.getAssignedDoctor();
        logger.verify(`Assigned Department="${dept}" | Consulting Doctor="${doc}"`, doc.length > 0);
        expect.soft(doc.length).toBeGreaterThan(0);
        await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-006-PlatinumDoctorCard');
      });
    });

    test('[TC-SCHED-007] Calendar Week Next/Prev Navigation & Confirm Disabled Prior to Slot Pick', async ({}, testInfo) => {
      allure.story('Calendar Navigation & Confirm Lock');
      allure.severity('normal');

      const sched7 = getWebsiteExcelData('TC-SCHED-007');
      await ensureCalendarForPackage(sched7.CarePackage);

      await test.step(`Step 1: Verify ${sched7.ExpectedRule} & week navigation shifts range`, async () => {
        const initialRange = await bookingPage.getCalendarRange();
        if (await bookingPage.isNextWeekEnabled()) {
          await bookingPage.clickNextWeek();
          expect.soft(await bookingPage.getCalendarRange()).not.toBe(initialRange);
          await bookingPage.clickPreviousWeek();
        }

        let confirmBlocked = await bookingPage.isConfirmDisabled();
        if (!confirmBlocked) {
          await bookingPage.clickConfirm();
          const stayedOnCalendar = await bookingPage.isDateTimeScreenVisible();
          const bookedUnexpectedly = (await bookingPage.isRescheduleVisible()) || (await bookingPage.isCancelVisible());
          const alertMsg = (await bookingPage.isAlertVisible()) ? await bookingPage.getAlertText() : '';
          if (bookedUnexpectedly) {
            await bookingPage.clickCancel(sched7.CarePackage);
            await bookingPage.confirmCancelModal();
          }
          confirmBlocked = stayedOnCalendar && !bookedUnexpectedly;
          logger.verify(`Confirm click without slot stayed blocked on Date & Time (alert="${alertMsg}")`, confirmBlocked);
        }
        expect(confirmBlocked, 'Confirm button must stay disabled or blocked on Date & Time before slot selection').toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-007-WeekNavAndLock');
      });
    });

    test('[TC-SCHED-008] Select Dynamic Slot, Confirm Booking & Verify Confirmation Token Metadata', async ({}, testInfo) => {
      allure.story('Slot Booking & Confirmation Verification');
      allure.severity('blocker');

      const sched8 = getWebsiteExcelData('TC-SCHED-008');
      await ensureCalendarForPackage(sched8.CarePackage);

      await test.step('Step 1: Pick open date & slot, click Confirm and match confirmation token card', async () => {
        const bookedDept = await bookingPage.getAssignedDepartment();
        const bookedDoc = await bookingPage.getAssignedDoctor();
        const bookedDay = await bookingPage.selectFirstAvailableDay();
        const bookedSlot = await bookingPage.selectTimeSlot(sched8.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
        const platDetails = await bookingPage.getAppointmentConfirmationDetails();
        assertConfirmationDetailsMatch(platDetails, patientName, sched8.CarePackage, bookedDay, bookedSlot, bookedDoc, bookedDept);
        await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-008-Confirmed');
      });
    });

    test('[TC-SCHED-009] Reschedule Package Protection: Skips Care Packages Screen Directly to Calendar', async ({}, testInfo) => {
      allure.story('Reschedule Package Protection');
      allure.severity('blocker');

      const sched9 = getWebsiteExcelData('TC-SCHED-009');
      await ensureActiveBookingReady(sched9.CarePackage, sched9.TimeSlot);

      await test.step(`Step 1: Click Reschedule for ${sched9.CarePackage} and verify Care Packages screen is NOT displayed`, async () => {
        await bookingPage.clickReschedule(sched9.CarePackage);
        await bookingPage.verifyDateTimeScreen();
        expect(await bookingPage.isCarePackagesScreenVisible(), 'Reschedule must bypass Care Packages').toBe(false);
        await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-009-RescheduleDirectCalendar');
      });
    });

    test('[TC-SCHED-010] Confirm Next-Week Reschedule & Verify Updated Time Retains Original Platinum Package', async ({}, testInfo) => {
      allure.story('Reschedule Execution & Consistency');
      allure.severity('critical');

      const sched10 = getWebsiteExcelData('TC-SCHED-010');
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await authenticateSchedulingSession();
      }
      if (!(await bookingPage.isDateTimeScreenVisible())) {
        await ensureActiveBookingReady(sched10.CarePackage, sched10.TimeSlot);
        await bookingPage.clickReschedule(sched10.CarePackage);
        await bookingPage.verifyDateTimeScreen();
      }

      await test.step(`Step 1: Pick next-week slot, click Confirm and verify ${sched10.CarePackage} tier retained`, async () => {
        const reschedDept = await bookingPage.getAssignedDepartment();
        const reschedDoc = await bookingPage.getAssignedDoctor();
        if (await bookingPage.isNextWeekEnabled()) {
          await bookingPage.clickNextWeek();
        }
        const newDay = await bookingPage.selectFirstAvailableDay();
        const newSlot = await bookingPage.selectTimeSlot(sched10.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
        const reschedDetails = await bookingPage.getAppointmentConfirmationDetails();
        assertConfirmationDetailsMatch(reschedDetails, patientName, sched10.CarePackage, newDay, newSlot, reschedDoc, reschedDept);
        await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-010-RescheduleUpdated');
      });
    });

    test('[TC-SCHED-011] Cancel Dialog Dismissal Guardrail: Keep/Back Retains Active Appointment', async ({}, testInfo) => {
      allure.story('Cancel Modal Dismissal Protection');
      allure.severity('normal');

      const sched11 = getWebsiteExcelData('TC-SCHED-011');
      await ensureActiveBookingReady(sched11.CarePackage, sched11.TimeSlot);

      await test.step(`Step 1: Click Cancel (${sched11.ExpectedRule}), dismiss modal via Keep/Back and verify booking stays active`, async () => {
        await bookingPage.clickCancel(sched11.CarePackage);
        expect(await bookingPage.isCancelModalVisible()).toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-011-CancelDialogOpen');
        await bookingPage.keepAppointmentInCancelModal();
        expect(await bookingPage.isCancelVisible()).toBe(true);
      });
    });

    test('[TC-SCHED-012] Confirm Cancellation, Verify Active Card Update & Book Another Reset', async ({}, testInfo) => {
      allure.story('Cancellation Execution & Fresh Reset');
      allure.severity('blocker');

      const sched12 = getWebsiteExcelData('TC-SCHED-012');
      await ensureActiveBookingReady(sched12.CarePackage, sched12.TimeSlot);

      await test.step(`Step 1: Confirm cancellation for ${sched12.CarePackage} and verify Book another resets cleanly`, async () => {
        await bookingPage.clickCancel(sched12.CarePackage);
        await bookingPage.confirmCancelModal();
        const isCancelled =
          (await bookingPage.isAppointmentCancelledHeadingVisible()) ||
          (await bookingPage.isBookAnotherAppointmentVisible());
        expect(isCancelled).toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-SCHED-012-Cancelled');

        if (await bookingPage.isBookAnotherAppointmentVisible()) {
          await bookingPage.clickBookAnotherAppointment();
          if (await bookingPage.isMatchedPatientsScreenVisible()) {
            await bookingPage.selectMatchedPatient(patientName);
            await bookingPage.clickContinue();
            await bookingPage.waitForPostProfileContinueScreen();
          }
          await bookingPage.verifyCarePackagesScreen();
        }
      });
    });
  });
});
