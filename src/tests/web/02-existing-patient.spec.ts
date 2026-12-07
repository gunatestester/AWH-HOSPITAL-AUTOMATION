/**
 * @file 02-existing-patient.spec.ts
 * @description
 * Existing Patient Functional & Package Booking Suite for AWH Hospital Portal.
 * Option B (`Venus` direct UI control methods) + uniform Excel `row.*` test data parameters.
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

test.describe('AWH Hospital - Existing Patient Package, Booking & Lifecycle Suite', () => {
  test.beforeEach(async () => {
    allure.epic('Patient Registration & Management');
    allure.feature('Existing Patient Packages, Booking, Reschedule & Cancellation');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.describe('Authenticated Existing Patient Application Workflows (1 Manual OTP)', () => {
    let sharedContext: BrowserContext;
    let sharedPage: Page;
    let bookingPage: AwhBookingPage;
    let patientProfiles: string[] = [];
    const envCfg = getEnvConfig();
    const baseUrl = envCfg.baseURL;
    const ep1 = getWebsiteExcelData('TC-EP-001');
    const phone = ep1.MobileNumber;
    const patientName = ep1.FullName;
    let selectedPatientName = patientName;
    let lastBookedDay = '';
    let lastBookedSlot = '';
    let lastAssignedDept = '';
    let lastAssignedDoctor = '';

    const authenticateExistingSession = async (): Promise<void> => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(ep1.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();
      await bookingPage.enterExistingMobile(phone);
      await bookingPage.clickExistingModalSendOtp();
      const outcome = await bookingPage.waitForManualExistingModalOtp(envCfg.manualOtpWaitSeconds);

      if (outcome === 'NOT_FOUND') {
        logger.info(`Mobile ${phone} not yet registered on ${baseUrl}; onboarding via Register New CTA.`);
        await bookingPage.clickRegisterAsNewPatient();
        await bookingPage.enterFullName(patientName);
        await bookingPage.enterEmail(ep1.Email);
        await bookingPage.enterDateOfBirth(ep1.DOB);
        await bookingPage.selectGender(ep1.Gender);
        await bookingPage.selectState(ep1.State);
        await bookingPage.enterCity(ep1.City);
        await bookingPage.enterPincode(ep1.Pincode);
        await bookingPage.enterMobileNumber(phone);
        await bookingPage.clickSendOtp();
        const intakeOtp = await bookingPage.waitForManualIntakeOtp(envCfg.manualOtpWaitSeconds);
        if (!intakeOtp && !(await bookingPage.isCarePackagesScreenVisible())) {
          throw new Error(
            `Manual New Patient OTP was not entered within ${envCfg.manualOtpWaitSeconds}s for mobile ${phone}. Please enter OTP promptly or raise MANUAL_OTP_WAIT_SECONDS in .env.`
          );
        }
        await bookingPage.clickContinue();
        await bookingPage.verifyCarePackagesScreen();
        return;
      }

      if (!outcome && (await bookingPage.isExistingModalVisible()) && !(await bookingPage.isMatchedPatientsScreenVisible())) {
        throw new Error(
          `Manual Existing Patient OTP was not entered within ${envCfg.manualOtpWaitSeconds}s for mobile ${phone}. Please enter OTP promptly or raise MANUAL_OTP_WAIT_SECONDS in .env.`
        );
      }
      if (await bookingPage.isExistingModalVisible()) {
        await bookingPage.clickVerifyAndContinue();
      }
      patientProfiles = await bookingPage.getMatchedPatientProfiles();
      logger.info(`Matched patient profiles on ${phone}: [${patientProfiles.join(' | ')}]`);
      expect(patientProfiles.length, 'Registered mobile must list >= 1 matched patient profile').toBeGreaterThanOrEqual(1);
    };

    const ensureCarePackagesReady = async (cleanActiveBookings: boolean = true): Promise<void> => {
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await test.step(`Prerequisite: Authenticate Existing Patient (${phone}) via Manual SMS OTP`, async () => {
          await authenticateExistingSession();
        });
      }
      if (await bookingPage.isCarePackagesScreenVisible()) return;
      await test.step(`Prerequisite: Navigate cleanly to Care Packages for "${selectedPatientName}"`, async () => {
        if (await bookingPage.isDateTimeScreenVisible()) {
          if (await bookingPage.isBackVisible()) await bookingPage.clickBack();
        }
        if (await bookingPage.isMatchedPatientsScreenVisible()) {
          const pickedRaw = await bookingPage.selectMatchedPatient(selectedPatientName);
          const pickedName = pickedRaw.split(/\r?\n/)[0].trim();
          if (pickedName) selectedPatientName = pickedName;
          await bookingPage.clickContinue();
          await bookingPage.waitForPostProfileContinueScreen();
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
          await bookingPage.selectMatchedPatient(selectedPatientName);
          await bookingPage.clickContinue();
          await bookingPage.waitForPostProfileContinueScreen();
        }
        await bookingPage.verifyCarePackagesScreen();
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

    test('[TC-EP-001] Authenticate Registered Existing Mobile (Manual SMS OTP) & Load Matched Profiles', async ({}, testInfo) => {
      test.setTimeout(180000);
      allure.story('Existing Patient Modal Authentication');
      allure.severity('blocker');

      await test.step(`Step 1: Open portal, enter mobile (${phone}) & complete manual OTP verification`, async () => {
        await authenticateExistingSession();
        await bookingPage.captureScreenshot(testInfo, 'TC-EP-001-AuthSuccess');
      });
    });

    test('[TC-EP-002] Select Matched Patient Profile & Enter Consultation Categories (Silver / Gold / Platinum)', async ({}, testInfo) => {
      allure.story('Matched Profile to Care Packages');
      allure.severity('blocker');

      await ensureCarePackagesReady(true);

      await test.step(`Step 1: Verify active user "${selectedPatientName}" & Consultation Categories (Silver / Gold / Platinum)`, async () => {
        const ep2 = getWebsiteExcelData('TC-EP-002');
        const tiers = splitExcelList(ep2.CarePackage);
        const [goldPattern, platPattern] = String(ep2.ValidInputs).split(';;');
        await bookingPage.verifyCarePackagesScreen();
        const silverText = await bookingPage.getCarePackageText(tiers[0]);
        const goldText = await bookingPage.getCarePackageText(tiers[1]);
        const platinumText = await bookingPage.getCarePackageText(tiers[2]);
        expect.soft(silverText.length).toBeGreaterThan(0);
        assertTextMatchesPattern(goldText, goldPattern);
        assertTextMatchesPattern(platinumText, platPattern);
        await bookingPage.captureScreenshot(testInfo, 'TC-EP-002-CarePackages');
      });
    });

    test('[TC-EP-003] Silver (Free) Package Flow: Enforce Tue/Thu 9:00 AM - 1:00 PM Policy & Book Slot', async ({}, testInfo) => {
      allure.story('Existing Patient Silver Package Booking');
      allure.severity('critical');

      const ep3 = getWebsiteExcelData('TC-EP-003');
      const pkg = ep3.CarePackage;
      await ensureCarePackagesReady(true);

      await test.step(`Step 1: Select ${pkg} package and advance to Date & Time calendar`, async () => {
        await bookingPage.selectCarePackage(pkg);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
      });

      await test.step(`Step 2: Audit ${ep3.AllowedDays} & ${ep3.ExpectedSlotWindow} ${pkg} slot boundary, pick open slot & Confirm`, async () => {
        const assignedDept = await bookingPage.getAssignedDepartment();
        const assignedDoctor = await bookingPage.getAssignedDoctor();
        const allowedDays = splitExcelList(ep3.AllowedDays);
        const days = await bookingPage.getCalendarDaysStatus();
        const dayAudit = evaluatePackageDayPolicy(pkg, days, allowedDays);
        expect.soft(dayAudit.disabledCount, `${pkg} restricts non-community days`).toBeGreaterThanOrEqual(1);

        let selectedDay = pickEnabledDayForPolicy(days, allowedDays);
        if (selectedDay) await bookingPage.selectCalendarDay(selectedDay);
        const openSlots = await bookingPage.getAvailableSlots();
        const timeAudit = evaluateSlotTimePolicy(pkg, selectedDay, openSlots, ep3.ExpectedSlotWindow);
        logger.info(`${pkg} open slots (${ep3.ExpectedSlotWindow}): [${timeAudit.openSlots.join(', ')}]`);
        if (!timeAudit.allInSilverWindow || dayAudit.disabledCount < 1) {
          await bookingPage.captureScreenshot(testInfo, 'TC-EP-003-DEFECT-SilverWindowMismatch');
        }
        expect.soft(
          timeAudit.allInSilverWindow,
          `BUG: ${pkg} slots must stay within ${ep3.ExpectedSlotWindow}, found out-of-window: [${timeAudit.outOfWindowSlots.join(', ')}]`
        ).toBe(true);

        if (openSlots.length === 0) {
          selectedDay = await bookingPage.selectFirstAvailableDay();
        }
        const bookedSlot = await bookingPage.selectTimeSlot(ep3.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
        const details = await bookingPage.getAppointmentConfirmationDetails();
        assertConfirmationDetailsMatch(details, selectedPatientName, pkg, selectedDay, bookedSlot, assignedDoctor, assignedDept);
        lastBookedDay = selectedDay;
        lastBookedSlot = bookedSlot;
        lastAssignedDept = assignedDept;
        lastAssignedDoctor = assignedDoctor;
        await bookingPage.captureScreenshot(testInfo, 'TC-EP-003-SilverConfirmed');
      });
    });

    test('[TC-EP-004] Verify Confirmed Appointment Metadata (Patient, Podiatry Doctor, Silver Package, Date & Slot)', async ({}, testInfo) => {
      allure.story('Confirmation Card Verification');
      allure.severity('critical');

      const ep4 = getWebsiteExcelData('TC-EP-004');
      await ensureActiveBookingReady(ep4.CarePackage, ep4.TimeSlot);

      await test.step('Step 1: Inspect Confirmation / Upcoming Appointments card details', async () => {
        await bookingPage.verifyConfirmationScreen();
        const details = await bookingPage.getAppointmentConfirmationDetails();
        const parsed = assertConfirmationDetailsMatch(
          details,
          selectedPatientName,
          ep4.CarePackage,
          lastBookedDay || undefined,
          lastBookedSlot || undefined,
          lastAssignedDoctor || undefined,
          lastAssignedDept || undefined
        );
        logger.info(`Confirmed Appointment Metadata: ${JSON.stringify(parsed)}`);
        expect(parsed.confirmationHeading.length).toBeGreaterThan(0);
        expect(parsed.patientName.length, 'Confirmed patient name must be extracted').toBeGreaterThan(0);
        expect(parsed.doctorName.length, 'Confirmed consulting doctor must be extracted').toBeGreaterThan(0);
        expect(parsed.packageName.length, 'Confirmed package label must be extracted').toBeGreaterThan(0);
        expect(parsed.dateTime.length, 'Confirmed date and slot must be extracted').toBeGreaterThan(0);
        await bookingPage.captureScreenshot(testInfo, 'TC-EP-004-ConfirmationDetails');
      });
    });

    test('[TC-EP-005] Reschedule Silver Appointment: Verify Package Screen Bypassed & Update to New Slot', async ({}, testInfo) => {
      allure.story('Existing Patient Reschedule & Package Protection');
      allure.severity('blocker');

      const ep5 = getWebsiteExcelData('TC-EP-005');
      await ensureActiveBookingReady(ep5.CarePackage, ep5.TimeSlot);

      await test.step('Step 1: Click Reschedule and verify Care Packages screen is skipped', async () => {
        await bookingPage.clickReschedule(ep5.CarePackage);
        await bookingPage.verifyDateTimeScreen();
        expect(await bookingPage.isCarePackagesScreenVisible(), 'Reschedule must bypass Care Packages').toBe(false);
      });

      await test.step(`Step 2: Select next available slot and confirm reschedule preserves ${ep5.CarePackage} tier`, async () => {
        const reschedDept = await bookingPage.getAssignedDepartment();
        const reschedDoctor = await bookingPage.getAssignedDoctor();
        if (await bookingPage.isNextWeekEnabled()) {
          await bookingPage.clickNextWeek();
        }
        const newDay = await bookingPage.selectFirstAvailableDay();
        const newSlot = await bookingPage.selectTimeSlot(ep5.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
        const silverReschedDetails = await bookingPage.getAppointmentConfirmationDetails();
        assertConfirmationDetailsMatch(silverReschedDetails, selectedPatientName, ep5.CarePackage, newDay, newSlot, reschedDoctor, reschedDept);
        await bookingPage.captureScreenshot(testInfo, 'TC-EP-005-RescheduleConfirmed');
      });
    });

    test('[TC-EP-006] Cancel Appointment Modal: Dismiss ("Keep/Back") Retains Slot -> Confirm Cancels Cleanly', async ({}, testInfo) => {
      allure.story('Existing Patient Appointment Cancellation');
      allure.severity('blocker');

      const ep6 = getWebsiteExcelData('TC-EP-006');
      await ensureActiveBookingReady(ep6.CarePackage, ep6.TimeSlot);

      await test.step(`Step 1: Click Cancel on ${ep6.CarePackage} card, dismiss modal & verify active booking stays intact`, async () => {
        await bookingPage.clickCancel(ep6.CarePackage);
        expect(await bookingPage.isCancelModalVisible()).toBe(true);
        await bookingPage.keepAppointmentInCancelModal();
        expect(await bookingPage.isCancelVisible(), 'Dismissing Cancel dialog must retain active booking').toBe(true);
      });

      await test.step('Step 2: Confirm cancellation and verify status update', async () => {
        await bookingPage.clickCancel(ep6.CarePackage);
        await bookingPage.confirmCancelModal();
        const isCancelled =
          (await bookingPage.isAppointmentCancelledHeadingVisible()) ||
          (await bookingPage.isBookAnotherAppointmentVisible());
        expect(isCancelled, 'Cancellation must confirm cleanly').toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-EP-006-Cancelled');
      });
    });

    test('[TC-EP-007] Book Another Appointment -> Gold (₹1,500) Package -> Book Paid Slot & Confirm', async ({}, testInfo) => {
      allure.story('Book Another Appointment with Gold Package');
      allure.severity('critical');

      const ep7 = getWebsiteExcelData('TC-EP-007');
      const goldTier = ep7.CarePackage;
      await ensureCarePackagesReady(false);

      await test.step(`Step 1: Select ${goldTier} Care Package and advance to Date & Time calendar`, async () => {
        await bookingPage.selectCarePackage(goldTier);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
      });

      const allowedDays = splitExcelList(ep7.AllowedDays);
      let goldDay = '';
      let goldDept = '';
      let goldDoctor = '';
      await test.step(`Step 2: Verify Mon–Sat enabled & Sunday disabled on ${goldTier} calendar`, async () => {
        goldDept = await bookingPage.getAssignedDepartment();
        goldDoctor = await bookingPage.getAssignedDoctor();
        const days = await bookingPage.getCalendarDaysStatus();
        const goldDays = evaluatePackageDayPolicy(goldTier, days, allowedDays);
        if (!goldDays.isSundayDisabled) {
          await bookingPage.captureScreenshot(testInfo, 'TC-EP-007-DEFECT-SundayNotDisabled');
        }
        expect.soft(goldDays.isSundayDisabled, `Sunday must be disabled on ${goldTier} package`).toBe(true);
        goldDay = pickEnabledDayForPolicy(days, allowedDays);
      });

      await test.step(`Step 3: Audit ${ep7.ExpectedSlotWindow} ${goldTier} slot boundary, book slot & confirm`, async () => {
        if (goldDay) await bookingPage.selectCalendarDay(goldDay);
        const openSlots = await bookingPage.getAvailableSlots();
        const exclusion = evaluateSlotTimePolicy(goldTier, goldDay, openSlots, ep7.ExpectedSlotWindow);
        logger.info(`${goldTier} open slots on ${exclusion.checkedDay} (${ep7.ExpectedSlotWindow}): [${exclusion.openSlots.join(', ')}]`);
        if (!exclusion.allInPaidWindow) {
          await bookingPage.captureScreenshot(testInfo, 'TC-EP-007-DEFECT-GoldWindowMismatch');
        }
        expect.soft(
          exclusion.allInPaidWindow,
          `BUG: ${goldTier} slots must stay within ${ep7.ExpectedSlotWindow}, found out-of-window: [${exclusion.outOfWindowSlots.join(', ')}]`
        ).toBe(true);

        if (openSlots.length === 0) {
          goldDay = await bookingPage.selectFirstAvailableDay();
        }
        const bookedGoldSlot = await bookingPage.selectTimeSlot(ep7.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
        const goldDetails = await bookingPage.getAppointmentConfirmationDetails();
        assertConfirmationDetailsMatch(goldDetails, selectedPatientName, goldTier, goldDay, bookedGoldSlot, goldDoctor, goldDept);
        await bookingPage.captureScreenshot(testInfo, 'TC-EP-007-GoldConfirmed');

        await bookingPage.clickCancel(goldTier);
        await bookingPage.confirmCancelModal();
      });
    });

    test('[TC-EP-008] Book Platinum (₹3,000) Package -> Reschedule -> Confirm & Cancel to Clean Slate', async ({}, testInfo) => {
      allure.story('Platinum Tier Booking, Reschedule & Cleanup');
      allure.severity('critical');

      const ep8 = getWebsiteExcelData('TC-EP-008');
      const platTier = ep8.CarePackage;
      await ensureCarePackagesReady(false);
      let platDept = '';
      let platDoc = '';

      await test.step(`Step 1: Book ${platTier} package with pre-assigned Podiatry doctor card`, async () => {
        await bookingPage.selectCarePackage(platTier);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
        platDept = await bookingPage.getAssignedDepartment();
        platDoc = await bookingPage.getAssignedDoctor();
        logger.info(`Pre-assigned Department="${platDept}" | Consulting Doctor="${platDoc}"`);
        expect.soft(platDoc.length).toBeGreaterThan(0);

        const platDay = await bookingPage.selectFirstAvailableDay();
        const bookedPlatSlot = await bookingPage.selectTimeSlot(ep8.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
        const platDetails = await bookingPage.getAppointmentConfirmationDetails();
        assertConfirmationDetailsMatch(platDetails, selectedPatientName, platTier, platDay, bookedPlatSlot, platDoc, platDept);
      });

      await test.step(`Step 2: Reschedule ${platTier} appointment & cancel cleanly`, async () => {
        await bookingPage.clickReschedule(platTier);
        await bookingPage.verifyDateTimeScreen();
        if (await bookingPage.isNextWeekEnabled()) {
          await bookingPage.clickNextWeek();
        }
        const reschedPlatDay = await bookingPage.selectFirstAvailableDay();
        const reschedPlatSlot = await bookingPage.selectTimeSlot(ep8.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
        const platReschedDetails = await bookingPage.getAppointmentConfirmationDetails();
        assertConfirmationDetailsMatch(platReschedDetails, selectedPatientName, platTier, reschedPlatDay, reschedPlatSlot, platDoc, platDept);
        await bookingPage.captureScreenshot(testInfo, 'TC-EP-008-PlatinumRescheduled');

        await bookingPage.clickCancel(platTier);
        await bookingPage.confirmCancelModal();
      });
    });

    test('[TC-EP-009] Switch Between 2 Users on Same Registered Mobile & Verify Context Isolation', async ({}, testInfo) => {
      allure.story('Matched Profile Switching & Isolation');
      allure.severity('normal');

      const ep9 = getWebsiteExcelData('TC-EP-009');
      const altProfileName = ep9.SecondPatientName;

      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await test.step(`Prerequisite: Authenticate Existing Patient (${phone}) via Manual SMS OTP`, async () => {
          await authenticateExistingSession();
        });
      }

      await test.step(`Step 1: Navigate to Patients on this mobile and switch explicitly to 2nd profile (${altProfileName})`, async () => {
        if (await bookingPage.isDateTimeScreenVisible()) {
          if (await bookingPage.isBackVisible()) await bookingPage.clickBack();
        }
        if (await bookingPage.isBookAnotherAppointmentVisible()) {
          await bookingPage.clickBookAnotherAppointment();
        }
        if (await bookingPage.isChooseAnotherPatientVisible()) {
          await bookingPage.clickChooseAnotherPatient();
        } else if (!(await bookingPage.isMatchedPatientsScreenVisible()) && (await bookingPage.isBackVisible())) {
          await bookingPage.clickBack();
        }
        expect(
          await bookingPage.isMatchedPatientsScreenVisible(),
          'Matched Patients screen must be reachable via Choose another patient to test multi-profile switching'
        ).toBe(true);
        await bookingPage.verifyMatchedPatientsScreen();
        const profiles = await bookingPage.getMatchedPatientProfiles();
        expect(profiles.length, `Mobile ${ep9.MobileNumber} should list >= 2 user profiles for multi-user switch verification`).toBeGreaterThanOrEqual(2);

        const profileNames = profiles.map((p) => p.split(/\r?\n/)[0].trim());
        const currentLower = selectedPatientName.trim().toLowerCase();
        const altLower = altProfileName.trim().toLowerCase();
        const targetProfileName =
          currentLower !== altLower && profileNames.some((n) => n.toLowerCase() === altLower)
            ? altProfileName
            : profileNames.find((n) => n.toLowerCase() !== currentLower);
        if (!targetProfileName) {
          throw new Error(`No alternate profile distinct from "${selectedPatientName}" found in [${profileNames.join(', ')}]`);
        }

        const switchedRaw = await bookingPage.selectMatchedPatient(targetProfileName);
        const switchedName = switchedRaw.split(/\r?\n/)[0].trim();
        expect(switchedName.length).toBeGreaterThan(0);
        expect(switchedName.toLowerCase(), 'Switched profile must differ from initial user').not.toBe(currentLower);
        logger.info(`Switched user on ${phone}: "${selectedPatientName}" -> "${switchedName}"`);
        selectedPatientName = switchedName;

        await bookingPage.clickContinue();
        await bookingPage.waitForPostProfileContinueScreen();
        await bookingPage.captureScreenshot(testInfo, 'TC-EP-009-ProfileIsolation');
      });
    });
  });

  test('[TC-EP-010] Negative Auth Guardrail: Invalid Phone Keeps Send OTP Disabled, Unregistered Triggers Register CTA & Back/Escape Close', async ({
    bookingPage,
    config,
    page,
  }, testInfo) => {
    allure.story('Existing Patient Negative Validation & Recovery');
    allure.severity('normal');

    const data = getWebsiteExcelData('TC-EP-010');
    const baseUrl = config.baseURL;
    const invalidInputs = splitExcelList(data.InvalidInputs);

    await test.step('Step 1: Verify empty & short/non-numeric phone keeps Send OTP disabled', async () => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.selectPatientType(data.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();

      expect(invalidInputs.length, 'InvalidInputs must be defined in website Excel for TC-EP-010').toBeGreaterThan(0);
      for (const bad of invalidInputs) {
        await bookingPage.enterExistingMobile(bad);
        expect.soft(await bookingPage.isExistingModalSendOtpDisabled(), `Send OTP must stay disabled for "${bad}"`).toBe(true);
      }
    });

    await test.step('Step 2: Verify unregistered number from Excel shows Not Found + "Register as new patient" CTA', async () => {
      expect(data.MobileNumber, 'TC-EP-010 MobileNumber must be defined in Excel').toBeTruthy();
      await bookingPage.enterExistingMobile(data.MobileNumber);
      if (!(await bookingPage.isExistingModalSendOtpDisabled())) {
        await bookingPage.clickExistingModalSendOtp();
        await page.waitForTimeout(800);
      }
      const notFound =
        (await bookingPage.isExistingModalNotFoundVisible()) ||
        (await bookingPage.isRegisterAsNewPatientVisible());
      expect(notFound).toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-010-NegativeGuardrail');
    });

    await test.step('Step 3: Verify Back / Close dismissal restores landing cleanly', async () => {
      if (await bookingPage.isModalCloseVisible()) {
        await bookingPage.clickModalClose();
      }
      expect(await bookingPage.isExistingModalVisible()).toBe(false);
      await bookingPage.selectPatientType(data.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();
      await bookingPage.pressEscapeKey();
      if ((await bookingPage.isExistingModalVisible()) && (await bookingPage.isModalCloseVisible())) {
        await bookingPage.clickModalClose();
      }
      expect(await bookingPage.isExistingModalVisible()).toBe(false);
    });
  });
});
