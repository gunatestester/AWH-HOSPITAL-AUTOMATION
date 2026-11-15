/**
 * @file 01-empty-phone.spec.ts
 * @description [TC-EP-001-VAL-EMPTY] Boundary Validation: Empty mobile number disables Send OTP in modal.
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-EP-001-VAL-EMPTY] Existing Patient Empty Phone Boundary', () => {
  test('[TC-EP-001-VAL-EMPTY] Existing Patient Modal - Empty Phone Input Boundary', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('Existing Patient Authentication & Booking');
    allure.story('Existing Patient Empty Phone Validation');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Open verification modal and verify Send OTP is disabled for empty phone', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();

      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Empty Phone Check] Send OTP button disabled: ${isSendOtpDisabled}`);
      expect.soft(isSendOtpDisabled, 'Send OTP button must be disabled when mobile input is empty').toBe(true);

      await bookingPage.captureScreenshot(testInfo, 'TC-EP-001-EmptyPhone');
      await bookingPage.closeExistingVerifyModal();
      await bookingPage.verifyBookingPageLoaded();
    });
  });
});

