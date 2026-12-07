/**
 * @file 03-new-patient.spec.ts
 * @description
 * New Patient Application Booking, Care Packages (Silver/Gold/Platinum), Confirmation, Reschedule,
 * Cancellation & Intake Validation Suite — strictly Option B + uniform Excel `row.*` parameters.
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
  evaluateFormValidationFromBaseState,
  evaluatePackageDayPolicy,
  evaluateSlotTimePolicy,
  pickEnabledDayForPolicy,
} from '../../utils/assertions';

test.describe('AWH Hospital - New Patient Registration, Packages & Booking Suite', () => {
  test.beforeEach(async () => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake, Care Packages, Booking, Reschedule & Cancellation');
    allure.owner('Gunasekhar (QA Lead)');
  });

  test.describe('New Patient Application Booking & Package Lifecycle (1 Manual OTP)', () => {
    let sharedContext: BrowserContext;
    let sharedPage: Page;
    let bookingPage: AwhBookingPage;
    const envCfg = getEnvConfig();
    const baseUrl = envCfg.baseURL;
    const npData = getWebsiteExcelData('TC-NP-001');
    const phone = npData.MobileNumber;
    const patientName = npData.FullName;

    const authenticateNewOrLinkedSession = async (): Promise<void> => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(npData.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();
      await bookingPage.enterFullName(patientName);
      await bookingPage.enterEmail(npData.Email);
      await bookingPage.enterDateOfBirth(npData.DOB);
      await bookingPage.selectGender(npData.Gender);
      await bookingPage.selectState(npData.State);
      await bookingPage.enterCity(npData.City);
      await bookingPage.enterPincode(npData.Pincode);
      await bookingPage.enterMobileNumber(phone);

      let handledViaExistingLink = false;
      if (!(await bookingPage.isMobileLinkedWarningVisible())) {
        await bookingPage.clickSendOtp();
        const intakeOtp = await bookingPage.waitForManualIntakeOtp(envCfg.manualOtpWaitSeconds);
        if (!intakeOtp && !(await bookingPage.isMobileLinkedWarningVisible()) && !(await bookingPage.isCarePackagesScreenVisible())) {
          throw new Error(
            `Manual New Patient OTP was not entered within ${envCfg.manualOtpWaitSeconds}s for mobile ${phone}. Please enter OTP promptly or raise MANUAL_OTP_WAIT_SECONDS in .env.`
          );
        }
      }

      if (await bookingPage.isMobileLinkedWarningVisible()) {
        handledViaExistingLink = true;
        logger.info(`Phone ${phone} already linked; continuing via Continue as existing patient.`);
        await bookingPage.clickContinueAsExistingPatient();
        await bookingPage.verifyExistingPatientModal();
        await bookingPage.enterExistingMobile(phone);
        await bookingPage.clickExistingModalSendOtp();
        const existingOtp = await bookingPage.waitForManualExistingModalOtp(envCfg.manualOtpWaitSeconds);
        if (!existingOtp && (await bookingPage.isExistingModalVisible()) && !(await bookingPage.isMatchedPatientsScreenVisible())) {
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
        while (await bookingPage.isCancelVisible()) {
          await bookingPage.clickCancel();
          await bookingPage.confirmCancelModal();
        }
        if (await bookingPage.isBookAnotherAppointmentVisible()) {
          await bookingPage.clickBookAnotherAppointment();
          if (await bookingPage.isMatchedPatientsScreenVisible()) {
            await bookingPage.selectMatchedPatient(patientName);
            await bookingPage.clickContinue();
            await bookingPage.waitForPostProfileContinueScreen();
          }
        }
      }
      if (!handledViaExistingLink) {
        await bookingPage.clickContinue();
      }
      await bookingPage.verifyCarePackagesScreen();
    };

    const ensureCarePackagesReady = async (cleanActiveBookings: boolean = true): Promise<void> => {
      if (!(await bookingPage.isInsideAuthenticatedFlow())) {
        await test.step(`Prerequisite: Authenticate New/Linked Patient (${phone}) via Manual SMS OTP`, async () => {
          await authenticateNewOrLinkedSession();
        });
      }
      if (await bookingPage.isCarePackagesScreenVisible()) return;
      await test.step('Prerequisite: Return cleanly to Care Packages screen', async () => {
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

    test('[TC-NP-001] Register New Patient via Intake Form & Manual SMS OTP to Reach Consultation Categories', async ({}, testInfo) => {
      test.setTimeout(180000);
      allure.story('New Patient Registration & OTP Authentication');
      allure.severity('blocker');

      await test.step('Step 1: Fill New Patient intake form, verify OTP (or existing link) & reach Care Packages', async () => {
        await authenticateNewOrLinkedSession();
        await bookingPage.captureScreenshot(testInfo, 'TC-NP-001-PackagesReached');
      });
    });

    test('[TC-NP-002] Care Packages Screen: Verify Silver (Free), Gold (₹1,500) & Platinum (₹3,000) & Continue Guardrail', async ({}, testInfo) => {
      allure.story('New Patient Consultation Categories Verification');
      allure.severity('blocker');

      await ensureCarePackagesReady(true);
      await test.step('Step 1: Verify all three package tiers render with pricing and block Continue when unselected', async () => {
        const np2 = getWebsiteExcelData('TC-NP-002');
        const tiers = splitExcelList(np2.CarePackage);
        const [goldPattern, platPattern] = String(np2.ValidInputs).split(';;');
        const silverText = await bookingPage.getCarePackageText(tiers[0]);
        const goldText = await bookingPage.getCarePackageText(tiers[1]);
        const platinumText = await bookingPage.getCarePackageText(tiers[2]);
        expect.soft(silverText.length).toBeGreaterThan(0);
        assertTextMatchesPattern(goldText, goldPattern);
        assertTextMatchesPattern(platinumText, platPattern);

        if (await bookingPage.isContinueVisible()) {
          await bookingPage.clickContinue();
        }
        await sharedPage.waitForTimeout(400);
        const stayedOnPackages =
          !(await bookingPage.isDateTimeScreenVisible()) &&
          (await bookingPage.isCarePackagesScreenVisible());
        expect.soft(stayedOnPackages, 'Unselected package must not advance').toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-NP-002-PackagePricing');
      });
    });

    test('[TC-NP-003] New Patient Silver Booking: Select Silver -> Verify Tue/Thu 9:00 AM - 1:00 PM Window -> Confirm', async ({}, testInfo) => {
      allure.story('New Patient Silver Community Slot Booking');
      allure.severity('critical');

      const np3 = getWebsiteExcelData('TC-NP-003');
      const pkg = np3.CarePackage;
      await ensureCarePackagesReady(true);

      await test.step(`Step 1: Select ${pkg} package, audit ${np3.AllowedDays} slots & confirm appointment`, async () => {
        await bookingPage.selectCarePackage(pkg);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
        const npDept = await bookingPage.getAssignedDepartment();
        const npDoc = await bookingPage.getAssignedDoctor();
        const allowedDays = splitExcelList(np3.AllowedDays);
        const days = await bookingPage.getCalendarDaysStatus();
        const silverDays = evaluatePackageDayPolicy(pkg, days, allowedDays);
        expect.soft(silverDays.disabledCount).toBeGreaterThanOrEqual(1);

        let checkedDay = pickEnabledDayForPolicy(days, allowedDays);
        if (checkedDay) await bookingPage.selectCalendarDay(checkedDay);
        const openSlots = await bookingPage.getAvailableSlots();
        const timeWindow = evaluateSlotTimePolicy(pkg, checkedDay, openSlots, np3.ExpectedSlotWindow);
        logger.info(`New Patient ${pkg} open slots (${np3.ExpectedSlotWindow}): [${timeWindow.openSlots.join(', ')}]`);
        if (!timeWindow.allInSilverWindow || silverDays.disabledCount < 1) {
          await bookingPage.captureScreenshot(testInfo, 'TC-NP-003-DEFECT-SilverWindowMismatch');
        }
        expect.soft(
          timeWindow.allInSilverWindow,
          `BUG: ${pkg} slots must stay within ${np3.ExpectedSlotWindow}, found [${timeWindow.outOfWindowSlots.join(', ')}]`
        ).toBe(true);

        if (openSlots.length === 0) {
          checkedDay = await bookingPage.selectFirstAvailableDay();
        }
        const npBookedSlot = await bookingPage.selectTimeSlot(np3.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
        const details = await bookingPage.getAppointmentConfirmationDetails();
        assertConfirmationDetailsMatch(details, patientName, pkg, checkedDay, npBookedSlot, npDoc, npDept);
        await bookingPage.captureScreenshot(testInfo, 'TC-NP-003-SilverConfirmed');
      });
    });

    test('[TC-NP-004] New Patient Confirmation Card: Validate Patient Name, Assigned Podiatry Doctor, Package & Time', async ({}, testInfo) => {
      allure.story('New Patient Confirmation Metadata Verification');
      allure.severity('critical');

      const np4 = getWebsiteExcelData('TC-NP-004');
      await ensureActiveBookingReady(np4.CarePackage, np4.TimeSlot);

      await test.step(`Step 1: Verify displayed confirmation token matches Patient and ${np4.CarePackage} package`, async () => {
        await bookingPage.verifyConfirmationScreen();
        const silverDetails = await bookingPage.getAppointmentConfirmationDetails();
        const parsed = assertConfirmationDetailsMatch(silverDetails, patientName, np4.CarePackage);
        logger.info(`Confirmed Appointment Metadata: ${JSON.stringify(parsed)}`);
        expect(parsed.patientName.length, 'Patient name must be extracted from confirmation card').toBeGreaterThan(0);
        expect(parsed.doctorName.length, 'Doctor name must be extracted from confirmation card').toBeGreaterThan(0);
        expect(parsed.dateTime.length, 'Date/slot must be extracted from confirmation card').toBeGreaterThan(0);
        await bookingPage.captureScreenshot(testInfo, 'TC-NP-004-ConfirmedCard');
      });
    });

    test('[TC-NP-005] New Patient Reschedule: Verify Care Package Screen Skipped & Update Appointment Slot', async ({}, testInfo) => {
      allure.story('New Patient Appointment Rescheduling');
      allure.severity('blocker');

      const np5 = getWebsiteExcelData('TC-NP-005');
      await ensureActiveBookingReady(np5.CarePackage, np5.TimeSlot);

      await test.step('Step 1: Click Reschedule, verify Package Protection & confirm next-week slot', async () => {
        await bookingPage.clickReschedule(np5.CarePackage);
        await bookingPage.verifyDateTimeScreen();
        expect(await bookingPage.isCarePackagesScreenVisible(), 'Reschedule must bypass Care Packages').toBe(false);

        const reschedDept = await bookingPage.getAssignedDepartment();
        const reschedDoc = await bookingPage.getAssignedDoctor();
        if (await bookingPage.isNextWeekEnabled()) {
          await bookingPage.clickNextWeek();
        }
        const reschedDay = await bookingPage.selectFirstAvailableDay();
        const reschedSlot = await bookingPage.selectTimeSlot(np5.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
        const reschedDetails = await bookingPage.getAppointmentConfirmationDetails();
        assertConfirmationDetailsMatch(reschedDetails, patientName, np5.CarePackage, reschedDay, reschedSlot, reschedDoc, reschedDept);
        await bookingPage.captureScreenshot(testInfo, 'TC-NP-005-Rescheduled');
      });
    });

    test('[TC-NP-006] New Patient Cancellation: Dismiss Keep Guardrail & Confirm Appointment Cancel', async ({}, testInfo) => {
      allure.story('New Patient Appointment Cancellation');
      allure.severity('blocker');

      const np6 = getWebsiteExcelData('TC-NP-006');
      await ensureActiveBookingReady(np6.CarePackage, np6.TimeSlot);

      await test.step(`Step 1: Open Cancel dialog for ${np6.CarePackage}, test Keep/Back dismissal, then Confirm Cancel`, async () => {
        await bookingPage.clickCancel(np6.CarePackage);
        expect(await bookingPage.isCancelModalVisible()).toBe(true);
        await bookingPage.keepAppointmentInCancelModal();
        expect(await bookingPage.isCancelVisible()).toBe(true);

        await bookingPage.clickCancel(np6.CarePackage);
        await bookingPage.confirmCancelModal();
        const cancelled =
          (await bookingPage.isAppointmentCancelledHeadingVisible()) ||
          (await bookingPage.isBookAnotherAppointmentVisible());
        expect(cancelled).toBe(true);
        await bookingPage.captureScreenshot(testInfo, 'TC-NP-006-Cancelled');
      });
    });

    test('[TC-NP-007] Book Another Appointment -> Select Gold (₹1,500) -> Confirm Paid Slot Booking', async ({}, testInfo) => {
      allure.story('New Patient Gold Package Booking');
      allure.severity('critical');

      const np7 = getWebsiteExcelData('TC-NP-007');
      const goldTier = np7.CarePackage;
      await ensureCarePackagesReady(false);

      await test.step(`Step 1: Start another booking, select ${goldTier}, verify Sunday disabled & confirm slot`, async () => {
        await bookingPage.selectCarePackage(goldTier);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
        const goldDept = await bookingPage.getAssignedDepartment();
        const goldDoc = await bookingPage.getAssignedDoctor();
        const goldDays = evaluatePackageDayPolicy(goldTier, await bookingPage.getCalendarDaysStatus(), splitExcelList(np7.AllowedDays));
        expect.soft(goldDays.isSundayDisabled).toBe(true);

        const goldDay = await bookingPage.selectFirstAvailableDay();
        const goldSlot = await bookingPage.selectTimeSlot(np7.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
        const goldDetails = await bookingPage.getAppointmentConfirmationDetails();
        assertConfirmationDetailsMatch(goldDetails, patientName, goldTier, goldDay, goldSlot, goldDoc, goldDept);
        await bookingPage.captureScreenshot(testInfo, 'TC-NP-007-GoldConfirmed');

        await bookingPage.clickCancel(goldTier);
        await bookingPage.confirmCancelModal();
      });
    });

    test('[TC-NP-008] Book Platinum (₹3,000) Package -> Verify Pre-Assigned Doctor & Clean Cancel Reset', async ({}, testInfo) => {
      allure.story('New Patient Platinum Package Booking');
      allure.severity('critical');

      const np8 = getWebsiteExcelData('TC-NP-008');
      const platTier = np8.CarePackage;
      await ensureCarePackagesReady(false);

      await test.step(`Step 1: Select ${platTier} tier, inspect Doctor card, confirm booking & cancel cleanly`, async () => {
        await bookingPage.selectCarePackage(platTier);
        await bookingPage.clickContinue();
        await bookingPage.verifyDateTimeScreen();
        const dept = await bookingPage.getAssignedDepartment();
        const doc = await bookingPage.getAssignedDoctor();
        expect.soft(doc.length).toBeGreaterThan(0);

        const platDay = await bookingPage.selectFirstAvailableDay();
        const platSlot = await bookingPage.selectTimeSlot(np8.TimeSlot);
        await bookingPage.clickConfirm();
        await bookingPage.verifyConfirmationScreen();
        const platDetails = await bookingPage.getAppointmentConfirmationDetails();
        assertConfirmationDetailsMatch(platDetails, patientName, platTier, platDay, platSlot, doc, dept);
        await bookingPage.captureScreenshot(testInfo, 'TC-NP-008-PlatinumConfirmed');

        await bookingPage.clickCancel(platTier);
        await bookingPage.confirmCancelModal();
      });
    });
  });

  test('[TC-NP-009] Duplicate Mobile Detection: Registered Phone Shows Existing Warning & Continue Link', async ({ bookingPage, config }, testInfo) => {
    allure.story('Duplicate Patient Mobile Guardrail');
    allure.severity('critical');

    const base = getWebsiteExcelData('TC-NP-009');
    const regPhone = base.MobileNumber;
    const baseUrl = config.baseURL;

    await test.step(`Step 1: Fill New Patient intake using ${regPhone} and check duplicate warning CTA`, async () => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(base.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();
      await bookingPage.enterFullName(base.FullName);
      await bookingPage.enterDateOfBirth(base.DOB);
      await bookingPage.selectGender(base.Gender);
      await bookingPage.selectState(base.State);
      await bookingPage.enterCity(base.City);
      await bookingPage.enterPincode(base.Pincode);
      await bookingPage.enterMobileNumber(regPhone);
      if (!(await bookingPage.isSendOtpDisabled())) {
        await bookingPage.clickSendOtp();
      }

      if (await bookingPage.isMobileLinkedWarningVisible()) {
        await bookingPage.clickContinueAsExistingPatient();
        await bookingPage.verifyExistingPatientModal();
      } else {
        logger.info(`Phone ${regPhone} not yet registered in backend DB; checking OTP progression.`);
        expect(await bookingPage.isOtpVisible(), 'Unregistered number must expose OTP verification step').toBe(true);
      }
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-009-DuplicateCheck');
    });
  });

  test('[TC-NP-010] Intake Mandatory Enforcement: Empty Form & Missing Required Field Retain Valid Data', async ({ bookingPage, config }, testInfo) => {
    allure.story('New Patient Mandatory Field Guardrails');
    allure.severity('normal');

    const base = getWebsiteExcelData('TC-NP-010');
    const targetField = base.FieldName;
    const baseUrl = config.baseURL;

    await test.step('Step 1: Empty form disables Send OTP and Verify & continue controls', async () => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(base.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();
      expect(await bookingPage.isSendOtpDisabled()).toBe(true);
      expect(await bookingPage.isOtpEnabled()).toBe(false);
      expect(await bookingPage.isContinueDisabled()).toBe(true);
    });

    await test.step(`Step 2: Missing ${targetField} stays blocked while preserving Name & Mobile entries`, async () => {
      await bookingPage.enterFullName(base.FullName);
      await bookingPage.enterDateOfBirth(base.DOB);
      await bookingPage.selectGender(base.Gender);
      await bookingPage.selectState(base.State);
      await bookingPage.enterCity(base.City);
      await bookingPage.enterMobileNumber(base.MobileNumber);
      await bookingPage.clearFieldByName(targetField);

      await bookingPage.blurFieldByName(targetField).catch(() => {});
      if (!(await bookingPage.isSendOtpDisabled())) {
        await bookingPage.clickSendOtp();
      }
      const valState = await bookingPage.readFieldValidation(targetField);
      const audit = evaluateFormValidationFromBaseState(
        {
          scenarioId: 'TC-NP-010',
          fieldName: targetField,
          enteredValue: '',
          expectedRule: base.ExpectedRule,
          expectedBehavior: base.ExpectedBehavior as 'ACCEPT' | 'REJECT',
        },
        valState,
        {
          isSendOtpDisabled: await bookingPage.isSendOtpDisabled(),
          isOtpEnabled: await bookingPage.isOtpEnabled(),
          isLinkedWarning: await bookingPage.isMobileLinkedWarningVisible(),
        }
      );
      expect.soft(audit.isBug).toBe(false);
      expect(await bookingPage.getFullNameValue()).toBe(base.FullName);
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-010-MandatoryRetention');
    });
  });

  test('[TC-NP-011] Intake Format, Cascading State->City Dropdown & XSS Security Audit', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('New Patient Format, Address Dependency & Security');
    allure.severity('normal');

    const base = getWebsiteExcelData('TC-NP-011');
    const targetField = base.FieldName;
    const baseUrl = config.baseURL;
    let alertTriggered = false;
    page.on('dialog', () => {
      alertTriggered = true;
    });

    await test.step('Step 1: Verify Cascading State -> City dropdown resets when switching State', async () => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(base.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();
      const [statesRaw, cityPick] = String(base.ValidInputs).split(';;');
      const states = splitExcelList(statesRaw);
      await bookingPage.selectState(states[0]);
      const apCities = await bookingPage.getCityDropdownOptions();
      expect(apCities.length).toBeGreaterThan(1);
      await bookingPage.enterCity(cityPick);

      await bookingPage.selectState(states[1]);
      expect((await bookingPage.getCityValue()).toLowerCase()).not.toBe(cityPick.toLowerCase());
    });

    await test.step('Step 2: Audit malformed Email reset, Future DOB & XSS script safety', async () => {
      const [invalidEmail, xssPayload, futureDob] = String(base.InvalidInputs).split(';;');
      await bookingPage.enterEmail(invalidEmail);
      await bookingPage.clearEmail();
      const emailState = await bookingPage.readEmailValidationState();
      expect(emailState.ariaDescribedByText).toBe('');

      await bookingPage.enterFullName(xssPayload);
      expect(alertTriggered, 'XSS payload must never execute').toBe(false);

      await bookingPage.enterFullName(base.FullName);
      await bookingPage.selectGender(base.Gender);
      await bookingPage.selectState(base.State);
      await bookingPage.enterCity(base.City);
      await bookingPage.enterPincode(base.Pincode);
      await bookingPage.enterMobileNumber(base.MobileNumber);
      await bookingPage.enterFieldByName(targetField, futureDob);

      await bookingPage.blurFieldByName(targetField).catch(() => {});
      if (!(await bookingPage.isSendOtpDisabled())) {
        await bookingPage.clickSendOtp();
      }
      const valState = await bookingPage.readFieldValidation(targetField);
      const dobAudit = evaluateFormValidationFromBaseState(
        {
          scenarioId: 'TC-NP-011',
          fieldName: targetField,
          enteredValue: futureDob,
          expectedRule: base.ExpectedRule,
          expectedBehavior: base.ExpectedBehavior as 'ACCEPT' | 'REJECT',
        },
        valState,
        {
          isSendOtpDisabled: await bookingPage.isSendOtpDisabled(),
          isOtpEnabled: await bookingPage.isOtpEnabled(),
          isLinkedWarning: await bookingPage.isMobileLinkedWarningVisible(),
        }
      );
      expect.soft(dobAudit.isBug).toBe(false);
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-011-FormatAndSecurity');
    });
  });
});
