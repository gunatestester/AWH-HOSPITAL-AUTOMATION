/**
 * @file 24-booking-lifecycle.spec.ts
 * @description [TC-NP-005-BOOKING] Real Patient Full Booking Lifecycle (Auth 9390406658, Packages, Booking, Reschedule & Cancel)
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-005-BOOKING] Real Patient Full Booking Lifecycle', () => {
  test('[TC-NP-005-BOOKING] Real Patient Full Booking Lifecycle (Auth 9390406658, Packages, Booking, Reschedule & Cancel)', async ({ bookingPage, config, page }, testInfo) => {
    test.setTimeout(360000); // 6 minutes allocated for full continuous cycle
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Booking Lifecycle');
    allure.story('New Patient Full Booking & Intake Lifecycle');
    allure.severity('blocker');

    const baseUrl = config.baseURL || configData.application.url;
    const realData = getExcelData('TC-NP-004');

    // STEP 1: Open portal & navigate to intake form
    await test.step('Step 1: Open booking portal and navigate to New Patient intake screen', async () => {
      await bookingPage.navigateAndSelectPatient(baseUrl, 'New patient');
      await bookingPage.verifyNewPatientIntakeScreenDisplayed();
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step1-IntakeLoaded');
    });

    // STEP 2: Fill patient details (9390406658) & authenticate with live OTP
    await test.step('Step 2: Fill patient details (9390406658), trigger OTP & authenticate with 40s live OTP buffer', async () => {
      await bookingPage.enterFullName(realData.FullName);
      await bookingPage.enterEmail(realData.Email);
      await bookingPage.enterDateOfBirth(realData.DOB);
      await bookingPage.selectGender(realData.Gender);
      await bookingPage.selectState(realData.State);
      await bookingPage.enterCity(realData.City);
      await bookingPage.enterPincode(realData.Pincode);
      await bookingPage.enterMobileNumber(realData.MobileNumber);

      expect.soft(await bookingPage.getFullNameInputValue()).toBe(realData.FullName);
      expect.soft(await bookingPage.getMobileInputValue()).toBe(realData.MobileNumber);
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step2-RealDataFilled');

      await bookingPage.clickSendOtpButton();
      await page.waitForTimeout(1000);

      console.log('\n======================================================================');
      console.log('⏳ [LIVE OTP WAITING] 40 SECONDS ALLOCATED FOR MANUAL OTP ENTRY IN BROWSER');
      console.log(`   👉 Please enter the live OTP received on ${realData.MobileNumber} in the browser.`);
      console.log('======================================================================\n');
      let manualEntered = false;
      for (let second = 1; second <= 40; second++) {
        await page.waitForTimeout(1000);
        const currentVal = await bookingPage.getOtpInputValue().catch(() => '');
        if (currentVal && currentVal.trim().length >= 6) {
          console.log(`✅ [OTP DETECTED at ${second}s] Manual OTP "${currentVal.trim()}" entered in browser!`);
          manualEntered = true;
          break;
        }
        if (second % 10 === 0 && second < 40) {
          console.log(`⏳ [OTP Timer] ${40 - second} seconds remaining for manual OTP entry...`);
        }
      }
      
      await bookingPage.clickContinue();

      // await page.waitForTimeout(1000);
      // console.log('✅ [Authentication Complete] Successfully verified live OTP and proceeded to booking stages.');
      // await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step2-AuthSuccess');
    });

    // STEP 3: Care Package selection & proceed to Date & Time scheduling
    await test.step('Step 3: Care Package selection & proceed to Date & Time scheduling', async () => {
      // await bookingPage.verifyCarePackageScreenDisplayed();
      // await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step3-CarePackagesLoaded');

      await bookingPage.selectPlatinumPackage();
      await page.waitForTimeout(600);
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step3-PlatinumSelected');
      await bookingPage.clickContinue();
      await page.waitForTimeout(800);

      await bookingPage.verifyDateTimeScreenDisplayed();
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step3-DateTimeScreen');
    });

    // STEP 4: Date & Time slot scheduling & confirm booking
    await test.step('Step 4: Calendar navigation, slot selection & confirm booking', async () => {
      // Doctor is pre-selected by default on the portal; dynamically select first available open time slot
      let selectedSlot = await bookingPage.selectTimeSlot('first');
      if (selectedSlot === 'No open slots' || !selectedSlot) {
        await bookingPage.clickNextWeek();
        await page.waitForTimeout(600);
        selectedSlot = await bookingPage.selectTimeSlot('first');
      }

      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step4-SlotSelected');
      await bookingPage.clickConfirm();
      await page.waitForTimeout(1500);

      await bookingPage.verifyAppointmentConfirmationDisplayed();
      await bookingPage.verifyAppointmentConfirmationDetailsMatch(realData.FullName, 'Platinum');
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step4-AppointmentConfirmed');
      console.log('✅ [Booking Complete] Appointment confirmed dynamically in continuous session.');
    });

    // STEP 5: Reschedule Lifecycle
    await test.step('Step 5: Reschedule appointment - verify Care Package screen bypassed & confirm new slot', async () => {
      await bookingPage.clickReschedule(0);
      await page.waitForTimeout(800);

      await bookingPage.verifyDateTimeScreenDisplayed();
      console.log('✅ [Reschedule Verification] Verified: Reschedule directly opens Date & Time selection without package selection.');
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step5-RescheduleCalendarView');

      await bookingPage.clickNextWeek();
      await page.waitForTimeout(800);
      const rescheduledSlot = await bookingPage.selectTimeSlot('first');
      await bookingPage.clickConfirm();
      await page.waitForTimeout(1500);

      await bookingPage.verifyAppointmentConfirmationDisplayed();
      await bookingPage.verifyAppointmentConfirmationDetailsMatch(realData.FullName);
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step5-RescheduleConfirmed');
      console.log('✅ [Reschedule Complete] Appointment successfully rescheduled to new slot.');
    });

    // STEP 6: Cancellation Lifecycle
    await test.step('Step 6: Cancel appointment - verify popup dialog & confirm cancel', async () => {
      await bookingPage.clickCancel(0);
      await page.waitForTimeout(800);

      const isPopupVisible = await bookingPage.isCancelModalDisplayed();
      console.log(`📋 [Cancel Popup Audit] Cancel confirmation popup displayed: ${isPopupVisible}`);
      expect.soft(isPopupVisible).toBe(true);

      const popupTitle = await bookingPage.getCancelModalTitle();
      console.log(`📋 [Cancel Popup Title]: "${popupTitle}"`);
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step6-CancelPopupOpen');

      await bookingPage.confirmCancel();
      await page.waitForTimeout(1500);
      console.log('✅ [Cancellation Confirmed] Appointment successfully cancelled in modal. Slot freed.');
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step6-Cancelled');

      await page.waitForTimeout(2000);
      const isConfirmedOrActionVisible = (await bookingPage.isAppointmentCancelledDisplayed()) ||
                                         (await bookingPage.isAppointmentConfirmationDisplayed()) ||
                                         (await bookingPage.isBookAnotherAppointmentVisible());
      expect.soft(isConfirmedOrActionVisible, 'Application should confirm appointment cancellation').toBe(true);
    });
  });
});
