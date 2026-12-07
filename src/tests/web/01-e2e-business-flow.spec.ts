/**
 * @file 01-e2e-business-flow.spec.ts
 * @description
 * Enterprise Master End-to-End Business Flow Suite for AWH Hospital Appointment Booking Portal.
 *
 * 100% OPTION B & EXCEL-DRIVEN WORKFLOWS:
 * - Uniform direct `row.<Column>` parameters from `sample/web/website_booking_testdata.xlsx` (`E2E_Business_Flow`).
 * - Direct UI control methods (`bookingPage.clickContinue()`, `chatbotPage.isDrawerOpen()`, `whatsAppWebPage.isFloatingButtonVisible()`).
 * - Supports live manual SMS OTP entry (`manualOtpWaitSeconds` from `.env`, zero dummy OTP hacks).
 */

import { test, expect } from '../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getWebsiteExcelData, splitExcelList } from '../../utils/testDataLoader';
import { getEnvConfig } from '../../utils/env';
import { logger } from '../../utils/logger';
import {
  assertConfirmationDetailsMatch,
  evaluatePackageDayPolicy,
  evaluateSlotTimePolicy,
  pickEnabledDayForPolicy,
} from '../../utils/assertions';

test.describe('AWH Hospital - Master End-to-End Business Flow Suite', () => {
  test.beforeEach(async () => {
    allure.epic('Core Application Stability');
    allure.feature('End-to-End Clinical Appointment Booking Lifecycle');
    allure.owner('Gunasekhar (QA Lead)');
  });

  // ==========================================================================
  // TC-E2E-001: Portal Landing Smoke, Languages & Channel Entry Controls
  // ==========================================================================
  test('[TC-E2E-001] Smoke: Landing Page Branding, En/Hi/Te Language Toggle, WhatsApp & Asha Entry Points', async ({
    bookingPage,
    chatbotPage,
    whatsAppWebPage,
    config,
  }, testInfo) => {
    allure.story('Portal Availability, Multilingual Entry & Omnichannel Launchers');
    allure.severity('blocker');

    const data = getWebsiteExcelData('TC-E2E-001');
    const langs = splitExcelList(data.Languages);
    const baseUrl = config.baseURL;

    await test.step('Step 1: Open AWH Booking Portal and verify Patient Type cards & primary CTA', async () => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      const title = await bookingPage.getPageTitle();
      logger.info(`Landing heading loaded: "${title}"`);
      expect(title.length).toBeGreaterThan(0);
      await bookingPage.captureScreenshot(testInfo, 'TC-E2E-001-Step1-Landing');
    });

    await test.step(`Step 2: Verify ${langs.join('/')} header switching and clean restoration`, async () => {
      await bookingPage.selectLanguage(langs[0]);
      const hiTitle = await bookingPage.getPageTitle();
      logger.verify(`Hindi heading: "${hiTitle}"`, /[\u0900-\u097F]/.test(hiTitle));
      expect.soft(hiTitle).toMatch(/[\u0900-\u097F]/);

      await bookingPage.selectLanguage(langs[1]);
      const teTitle = await bookingPage.getPageTitle();
      logger.verify(`Telugu heading: "${teTitle}"`, /[\u0C00-\u0C7F]/.test(teTitle));
      expect.soft(teTitle).toMatch(/[\u0C00-\u0C7F]/);

      await bookingPage.selectLanguage(langs[2]);
      const enTitle = await bookingPage.getPageTitle();
      expect.soft(enTitle.toLowerCase()).toContain(data.ExpectedKeyword);
    });

    await test.step('Step 3: Verify omnichannel floating launchers (WhatsApp helpline & Asha widget)', async () => {
      const waVisible = await whatsAppWebPage.isFloatingButtonVisible();
      const waHref = await whatsAppWebPage.getHelplineHref();
      logger.verify(`Floating WhatsApp button visible (${waHref})`, waVisible);
      expect.soft(waVisible, 'Floating WhatsApp CTA must be visible on landing page').toBe(true);
      expect.soft(waHref).toContain(data.TargetUrl);

      if (process.env.SKIP_CHATBOT !== '1') {
        await chatbotPage.openWidget();
        const ashaOpen = await chatbotPage.isDrawerOpen();
        logger.verify('Asha AI widget opens from floating launcher', ashaOpen);
        expect.soft(ashaOpen, 'Clicking Talk to Asha must open Asha chatbot widget').toBe(true);
        await chatbotPage.captureScreenshot(testInfo, 'TC-E2E-001-Step3-Omnichannel');
        await chatbotPage.closeWidget();
      } else {
        await bookingPage.captureScreenshot(testInfo, 'TC-E2E-001-Step3-WhatsAppOnly');
      }
    });

    console.log(`✅ [TC-E2E-001 Complete] ${data.ExpectedResult}`);
  });

  // ==========================================================================
  // TC-E2E-002: Complete New Patient E2E Lifecycle (1 Manual OTP Entry)
  // ==========================================================================
  test('[TC-E2E-002] New Patient Full Lifecycle: Intake -> Manual OTP -> Platinum -> Schedule -> Confirm -> Reschedule -> Cancel', async ({
    bookingPage,
    config,
    page,
  }, testInfo) => {
    test.setTimeout(360000);
    allure.story('Complete New Patient End-to-End Journey');
    allure.severity('blocker');

    const data = getWebsiteExcelData('TC-E2E-002');
    const otpWaitSeconds = getEnvConfig().manualOtpWaitSeconds;
    const baseUrl = config.baseURL;
    const phone = data.MobileNumber;
    const patientName = data.FullName;

    await test.step('Step 1: Open portal, select New Patient and navigate to Intake form', async () => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(data.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreen();
      await bookingPage.captureScreenshot(testInfo, 'TC-E2E-002-Step1-Intake');
    });

    await test.step(`Step 2: Fill New Patient intake details (${phone}) and authenticate with manual SMS OTP`, async () => {
      await bookingPage.enterFullName(patientName);
      await bookingPage.enterEmail(data.Email);
      await bookingPage.enterDateOfBirth(data.DOB);
      await bookingPage.selectGender(data.Gender);
      await bookingPage.selectState(data.State);
      await bookingPage.enterCity(data.City);
      await bookingPage.enterPincode(data.Pincode);
      await bookingPage.enterMobileNumber(phone);
      await bookingPage.captureScreenshot(testInfo, 'TC-E2E-002-Step2-FormFilled');

      let handledViaExistingLink = false;
      if (!(await bookingPage.isMobileLinkedWarningVisible())) {
        await bookingPage.clickSendOtp();
        const intakeOtp = await bookingPage.waitForManualIntakeOtp(otpWaitSeconds);
        if (!intakeOtp && !(await bookingPage.isMobileLinkedWarningVisible()) && !(await bookingPage.isCarePackagesScreenVisible())) {
          throw new Error(
            `Manual New Patient OTP was not entered within ${otpWaitSeconds}s for mobile ${phone}. Please enter OTP promptly or raise MANUAL_OTP_WAIT_SECONDS in .env.`
          );
        }
      }

      if (await bookingPage.isMobileLinkedWarningVisible()) {
        handledViaExistingLink = true;
        logger.info(`Mobile ${phone} is already registered; using Continue as existing patient link.`);
        await bookingPage.clickContinueAsExistingPatient();
        await bookingPage.verifyExistingPatientModal();
        await bookingPage.enterExistingMobile(phone);
        await bookingPage.clickExistingModalSendOtp();
        const existingOtp = await bookingPage.waitForManualExistingModalOtp(otpWaitSeconds);
        if (!existingOtp && (await bookingPage.isExistingModalVisible()) && !(await bookingPage.isMatchedPatientsScreenVisible())) {
          throw new Error(
            `Manual Existing Patient OTP was not entered within ${otpWaitSeconds}s for mobile ${phone}. Please enter OTP promptly or raise MANUAL_OTP_WAIT_SECONDS in .env.`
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
    });

    await test.step('Step 3: Audit Consultation Categories and select Care Package from Excel', async () => {
      await bookingPage.verifyCarePackagesScreen();
      const packageTiers = splitExcelList(data.SecondaryCarePackage);
      for (const tier of packageTiers) {
        const cardText = await bookingPage.getCarePackageText(tier);
        expect.soft(cardText.length, `Care package card "${tier}" must render`).toBeGreaterThan(0);
      }

      await bookingPage.selectCarePackage(data.CarePackage);
      await bookingPage.clickContinue();
      await bookingPage.verifyDateTimeScreen();
      await bookingPage.captureScreenshot(testInfo, 'TC-E2E-002-Step3-DateTimeScreen');
    });

    let confirmedSlot = '';
    let assignedDept = '';
    let assignedDoc = '';
    await test.step('Step 4: Verify pre-assigned Podiatry doctor card, navigate week, pick open slot & Confirm', async () => {
      await bookingPage.verifyDateTimeScreen();
      assignedDept = await bookingPage.getAssignedDepartment();
      assignedDoc = await bookingPage.getAssignedDoctor();
      logger.info(`Assigned Department: "${assignedDept}" | Consulting Doctor: "${assignedDoc}"`);
      expect.soft(assignedDoc.length, 'Consulting doctor card must display pre-assigned doctor').toBeGreaterThan(0);

      if (await bookingPage.isNextWeekEnabled()) {
        await bookingPage.clickNextWeek();
        await bookingPage.clickPreviousWeek();
      }

      const selectedDay = await bookingPage.selectFirstAvailableDay();
      confirmedSlot = await bookingPage.selectTimeSlot(data.TimeSlot);
      expect(confirmedSlot.length, 'Confirmed slot time must not be empty').toBeGreaterThan(0);
      logger.info(`Selected Day: "${selectedDay}" | Slot: "${confirmedSlot}"`);
      await bookingPage.captureScreenshot(testInfo, 'TC-E2E-002-Step4-SlotSelected');

      await bookingPage.clickConfirm();
      await bookingPage.verifyConfirmationScreen();
      const confirmationDetails = await bookingPage.getAppointmentConfirmationDetails();
      assertConfirmationDetailsMatch(confirmationDetails, patientName, data.CarePackage, selectedDay, confirmedSlot, assignedDoc, assignedDept);
      await bookingPage.captureScreenshot(testInfo, 'TC-E2E-002-Step4-Confirmed');
    });

    await test.step('Step 5: Reschedule appointment -> verify Care Packages bypassed & confirm new slot', async () => {
      await bookingPage.clickReschedule(data.CarePackage);
      await bookingPage.verifyDateTimeScreen();
      expect.soft(await bookingPage.isCarePackagesScreenVisible(), 'Reschedule must bypass Care Packages').toBe(false);

      if (await bookingPage.isNextWeekEnabled()) {
        await bookingPage.clickNextWeek();
      }
      const rescheduledDay = await bookingPage.selectFirstAvailableDay();
      const rescheduledSlot = await bookingPage.selectTimeSlot(data.TimeSlot);
      logger.info(`Rescheduling to Day: "${rescheduledDay}" | Slot: "${rescheduledSlot}"`);
      await bookingPage.clickConfirm();

      await bookingPage.verifyConfirmationScreen();
      const reschedDetails = await bookingPage.getAppointmentConfirmationDetails();
      assertConfirmationDetailsMatch(reschedDetails, patientName, data.CarePackage, rescheduledDay, rescheduledSlot, assignedDoc, assignedDept);
      await bookingPage.captureScreenshot(testInfo, 'TC-E2E-002-Step5-Rescheduled');
    });

    await test.step('Step 6: Cancellation modal dismissal check, confirm Cancel & verify Book Another reset', async () => {
      await bookingPage.clickCancel(data.CarePackage);
      expect.soft(await bookingPage.isCancelModalVisible(), 'Cancel confirmation popup must open').toBe(true);
      await bookingPage.keepAppointmentInCancelModal();
      expect.soft(await bookingPage.isCancelVisible(), 'Dismissing modal must retain active appointment').toBe(true);

      await bookingPage.clickCancel(data.CarePackage);
      await bookingPage.confirmCancelModal();
      await page.waitForTimeout(1000);
      const cancelState =
        (await bookingPage.isAppointmentCancelledHeadingVisible()) ||
        (await bookingPage.isBookAnotherAppointmentVisible());
      expect.soft(cancelState, 'Confirming cancellation should update status cleanly').toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-E2E-002-Step6-Cancelled');

      if (await bookingPage.isBookAnotherAppointmentVisible()) {
        await bookingPage.clickBookAnotherAppointment();
        if (await bookingPage.isMatchedPatientsScreenVisible()) {
          await bookingPage.selectMatchedPatient(patientName);
          await bookingPage.clickContinue();
        }
        await bookingPage.verifyCarePackagesScreen();
      }
    });

    console.log(`✅ [TC-E2E-002 Complete] ${data.ExpectedResult}`);
  });

  // ==========================================================================
  // TC-E2E-003: Complete Existing Patient Lifecycle (1 Manual OTP Entry)
  // ==========================================================================
  test('[TC-E2E-003] Existing Patient Full Lifecycle: Modal OTP -> Matched Profile -> Silver Tue/Thu Rule -> Confirm -> Cancel -> Switch Profile', async ({
    bookingPage,
    config,
    page,
  }, testInfo) => {
    test.setTimeout(360000);
    allure.story('Complete Existing Patient Return Journey');
    allure.severity('blocker');

    const data = getWebsiteExcelData('TC-E2E-003');
    const otpWaitSeconds = getEnvConfig().manualOtpWaitSeconds;
    const baseUrl = config.baseURL;
    const phone = data.MobileNumber;
    const profileSearch = data.FullName;
    const secondProfileName = data.SecondPatientName;
    let activeUserName = profileSearch;
    let profiles: string[] = [];

    await test.step(`Step 1: Authenticate Existing Patient (${phone}) via verification modal manual OTP`, async () => {
      await bookingPage.openPortal(baseUrl);
      await bookingPage.verifyPortalLoaded();
      await bookingPage.selectPatientType(data.PatientType);
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModal();

      await bookingPage.enterExistingMobile(phone);
      await bookingPage.clickExistingModalSendOtp();
      const otpOutcome = await bookingPage.waitForManualExistingModalOtp(otpWaitSeconds);
      if (otpOutcome === 'NOT_FOUND') {
        const msg = await bookingPage.getModalNotFoundText();
        throw new Error(`Prerequisite Data Missing: Phone ${phone} is not registered on ${baseUrl} ("${msg}").`);
      }
      if (!otpOutcome && (await bookingPage.isExistingModalVisible()) && !(await bookingPage.isMatchedPatientsScreenVisible())) {
        throw new Error(
          `Manual Existing Patient OTP was not entered within ${otpWaitSeconds}s for mobile ${phone}. Please enter OTP promptly or raise MANUAL_OTP_WAIT_SECONDS in .env.`
        );
      }
      if (await bookingPage.isExistingModalVisible()) {
        await bookingPage.clickVerifyAndContinue();
      }
      await bookingPage.verifyMatchedPatientsScreen();
    });

    await test.step(`Step 2: Verify Matched Profiles screen (2 users on ${phone}) and remember active user "${profileSearch}"`, async () => {
      profiles = await bookingPage.getMatchedPatientProfiles();
      logger.info(`Profiles found for ${phone}: [${profiles.join(' | ')}]`);
      expect.soft(profiles.length).toBeGreaterThanOrEqual(1);

      const picked = await bookingPage.selectMatchedPatient(profileSearch);
      const pickedFirstLine = picked.split(/\r?\n/)[0].trim();
      if (pickedFirstLine) activeUserName = pickedFirstLine;
      logger.info(`Active user selected & remembered for TC-E2E-003: "${activeUserName}"`);
      await bookingPage.clickContinue();
      await bookingPage.waitForPostProfileContinueScreen();
      while (await bookingPage.isCancelVisible()) {
        await bookingPage.clickCancel();
        await bookingPage.confirmCancelModal();
      }
      await bookingPage.captureScreenshot(testInfo, 'TC-E2E-003-Step2-ProfileSelected');
    });

    let e2eCheckedDay = '';
    let e2eDept = '';
    let e2eDoc = '';
    await test.step('Step 3: Select Silver (Free) Package & verify Tue/Thu 9:00 AM - 1:00 PM availability policy', async () => {
      if (await bookingPage.isBookAnotherAppointmentVisible()) {
        await bookingPage.clickBookAnotherAppointment();
        if (await bookingPage.isMatchedPatientsScreenVisible()) {
          await bookingPage.selectMatchedPatient(activeUserName);
          await bookingPage.clickContinue();
          await bookingPage.waitForPostProfileContinueScreen();
        }
      }
      await bookingPage.selectCarePackage(data.CarePackage);
      await bookingPage.clickContinue();
      await bookingPage.verifyDateTimeScreen();
      e2eDept = await bookingPage.getAssignedDepartment();
      e2eDoc = await bookingPage.getAssignedDoctor();

      const allowedDays = splitExcelList(data.AllowedDays);
      const days = await bookingPage.getCalendarDaysStatus();
      const silverDays = evaluatePackageDayPolicy(data.CarePackage, days, allowedDays);
      expect.soft(silverDays.enabledCount, `${data.CarePackage} must restrict days primarily to ${data.AllowedDays}`).toBeLessThanOrEqual(4);
      e2eCheckedDay = pickEnabledDayForPolicy(days, allowedDays);
      if (e2eCheckedDay) await bookingPage.selectCalendarDay(e2eCheckedDay);
      const openSlots = await bookingPage.getAvailableSlots();
      const silverWindow = evaluateSlotTimePolicy(data.CarePackage, e2eCheckedDay, openSlots, data.ExpectedSlotWindow);
      logger.info(`Silver open slots (${data.ExpectedSlotWindow}): [${silverWindow.openSlots.join(', ')}]`);
      if (!silverWindow.allInSilverWindow || silverDays.enabledCount > 4) {
        await bookingPage.captureScreenshot(testInfo, 'TC-E2E-003-DEFECT-SilverPolicyMismatch');
      }
      expect.soft(
        silverWindow.allInSilverWindow,
        `BUG: Silver slots must stay within ${data.ExpectedSlotWindow}, found [${silverWindow.outOfWindowSlots.join(', ')}]`
      ).toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-E2E-003-Step3-SilverPolicy');
    });

    await test.step('Step 4: Confirm Silver appointment, cancel cleanly to preserve clean test state & test profile switcher', async () => {
      if ((await bookingPage.getAvailableSlots()).length === 0) {
        e2eCheckedDay = await bookingPage.selectFirstAvailableDay();
      }
      const silverBookedSlot = await bookingPage.selectTimeSlot(data.TimeSlot);
      await bookingPage.clickConfirm();
      await bookingPage.verifyConfirmationScreen();
      const e2eConfirmDetails = await bookingPage.getAppointmentConfirmationDetails();
      assertConfirmationDetailsMatch(e2eConfirmDetails, activeUserName, data.CarePackage, e2eCheckedDay, silverBookedSlot, e2eDoc, e2eDept);
      await bookingPage.captureScreenshot(testInfo, 'TC-E2E-003-Step4-Confirmed');

      await bookingPage.clickCancel(data.CarePackage);
      await bookingPage.confirmCancelModal();

      if (await bookingPage.isBookAnotherAppointmentVisible()) {
        await bookingPage.clickBookAnotherAppointment();
      }
      if (await bookingPage.isChooseAnotherPatientVisible()) {
        await bookingPage.clickChooseAnotherPatient();
      } else if (!(await bookingPage.isMatchedPatientsScreenVisible()) && (await bookingPage.isBackVisible())) {
        await bookingPage.clickBack();
      }
      if (await bookingPage.isMatchedPatientsScreenVisible()) {
        const refreshedProfiles = await bookingPage.getMatchedPatientProfiles();
        const profileNames = refreshedProfiles.map((p) => p.split(/\r?\n/)[0].trim());
        const activeLower = activeUserName.trim().toLowerCase();
        const secondLower = secondProfileName.trim().toLowerCase();
        if (profileNames.length >= 2) {
          const altTargetName =
            activeLower !== secondLower && profileNames.some((n) => n.toLowerCase() === secondLower)
              ? secondProfileName
              : profileNames.find((n) => n.toLowerCase() !== activeLower);
          if (!altTargetName) {
            throw new Error(`No alternate distinct profile found for "${activeUserName}" in [${profileNames.join(', ')}]`);
          }
          const switchedRaw = await bookingPage.selectMatchedPatient(altTargetName);
          const switchedName = switchedRaw.split(/\r?\n/)[0].trim();
          logger.info(`Switched from "${activeUserName}" to 2nd user "${switchedName}" on ${phone}`);
          expect.soft(switchedName.toLowerCase()).not.toBe(activeLower);
        }
        await bookingPage.captureScreenshot(testInfo, 'TC-E2E-003-Step4-ChooseAnotherPatient');
      }
    });

    console.log(`✅ [TC-E2E-003 Complete] ${data.ExpectedResult}`);
  });
});
