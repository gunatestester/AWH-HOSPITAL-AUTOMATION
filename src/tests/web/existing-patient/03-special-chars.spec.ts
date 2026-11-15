/**
 * @file 03-special-chars.spec.ts
 * @description [TC-EP-003-VAL-SPECIAL] Format Validation: Non-numeric / special characters sanitized or rejected.
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-EP-003-VAL-SPECIAL] Existing Patient Special Characters Validation', () => {
  test('[TC-EP-003-VAL-SPECIAL] Existing Patient Modal - Non-numeric & Special Characters Validation', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('Existing Patient Authentication & Booking');
    allure.story('Existing Patient Non-numeric Phone Validation');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Enter special characters and verify Send OTP remains disabled or input is rejected', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();

      await bookingPage.enterExistingPatientPhone('!@#$%^&*()');
      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Special Chars Check] Send OTP button disabled: ${isSendOtpDisabled}`);
      expect.soft(isSendOtpDisabled, 'Send OTP button must be disabled when mobile number contains non-numeric characters').toBe(true);

      await bookingPage.captureScreenshot(testInfo, 'TC-EP-003-SpecialChars');
      await bookingPage.closeExistingVerifyModal();
      await bookingPage.verifyBookingPageLoaded();
    });
  });
});

