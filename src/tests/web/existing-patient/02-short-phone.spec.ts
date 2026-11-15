/**
 * @file 02-short-phone.spec.ts
 * @description [TC-EP-002-VAL-SHORT] Format Validation: Short mobile number (< 10 digits) disables Send OTP.
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-EP-002-VAL-SHORT] Existing Patient Short Phone Validation', () => {
  test('[TC-EP-002-VAL-SHORT] Existing Patient Modal - Short Phone (< 10 Digits) Validation', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('Existing Patient Authentication & Booking');
    allure.story('Existing Patient Short Phone Validation');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Enter 4 digits and verify Send OTP remains disabled', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();

      await bookingPage.enterExistingPatientPhone('9845');
      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Short Phone Check] Send OTP button disabled: ${isSendOtpDisabled}`);
      expect.soft(isSendOtpDisabled, 'Send OTP button must be disabled when mobile number has fewer than 10 digits').toBe(true);

      await bookingPage.captureScreenshot(testInfo, 'TC-EP-002-ShortPhone');
      await bookingPage.closeExistingVerifyModal();
      await bookingPage.verifyBookingPageLoaded();
    });
  });
});

