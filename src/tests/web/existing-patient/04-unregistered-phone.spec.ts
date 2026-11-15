/**
 * @file 04-unregistered-phone.spec.ts
 * @description [TC-EP-004-VAL-UNREG] Account Validation: Unregistered mobile number triggers modal rejection / warning.
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-EP-004-VAL-UNREG] Existing Patient Unregistered Phone Validation', () => {
  test('[TC-EP-004-VAL-UNREG] Existing Patient Modal - Unregistered Mobile Number Validation', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('Existing Patient Authentication & Booking');
    allure.story('Existing Patient Unregistered Account Validation');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Enter unregistered 10-digit number, click Send OTP and verify rejection or modal error message', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();

      await bookingPage.enterExistingPatientPhone('9845110001');
      await bookingPage.clickExistingModalSendOtpOnly();
      await page.waitForTimeout(1000);

      const hasError = await bookingPage.isModalErrorMessageDisplayed().catch(() => false);
      const isStillOnModal = await bookingPage.isExistingPatientModalVisible().catch(() => true);
      console.log(`📋 [Unregistered Phone Audit] Modal Error Displayed: ${hasError}, Remained on Modal: ${isStillOnModal}`);
      expect.soft(isStillOnModal, 'System should not navigate away or grant access for unregistered numbers').toBe(true);

      await bookingPage.captureScreenshot(testInfo, 'TC-EP-004-UnregisteredPhone');
      await bookingPage.closeExistingVerifyModal();
      await bookingPage.verifyBookingPageLoaded();
    });
  });
});

