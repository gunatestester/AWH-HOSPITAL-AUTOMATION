/**
 * @file 11-format-pincode-mismatch.spec.ts
 * @description [TC-NP-002-PINCODE-MISMATCH] Format Validation: Pincode - Require pincode to match selected State/City
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-002-PINCODE-MISMATCH] Format Validation: Pincode', () => {
  test('[TC-NP-002-PINCODE-MISMATCH] Format Validation: Pincode - Require pincode to match selected State/City', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Format Validation');
    allure.story('Format Validation: Pincode');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('TC-NP-002-PINCODE-MISMATCH');

    await bookingPage.navigateAndSelectPatient(baseUrl, 'New patient');
    await bookingPage.verifyNewPatientIntakeScreenDisplayed();

    await bookingPage.enterFullName(data.FullName);
    await bookingPage.enterEmail(data.Email);
    await bookingPage.enterDateOfBirth(data.DOB);
    await bookingPage.selectGender(data.Gender);
    await bookingPage.selectState(data.State);
    await bookingPage.enterCity(data.City);
    await bookingPage.enterPincode(data.Pincode);
    await bookingPage.enterMobileNumber(data.MobileNumber);

    await page.waitForTimeout(600);

    const audit = await bookingPage.auditFieldValidation({
      scenarioId: 'TC-NP-002-PINCODE-MISMATCH',
      fieldName: 'Pincode',
      enteredValue: data.Pincode,
      expectedRule: 'Require pincode to match selected State/City',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, 'TC-NP-002-PINCODE-MISMATCH');

    if (audit.isBug) {
      console.warn(`❌ [APPLICATION DEFECT] TC-NP-002-PINCODE-MISMATCH: Form accepted invalid input "${data.Pincode}" for Pincode without any validation error or input blocking.`);
      allure.issue('TC-NP-002-PINCODE-MISMATCH', `Application Bug: Pincode accepted invalid input "${data.Pincode}" with no validation.`);
    }

    expect.soft(audit.isBug, `[APPLICATION DEFECT] TC-NP-002-PINCODE-MISMATCH: Form accepted invalid input "${data.Pincode}" for Pincode without validation or submission blocking`).toBe(false);
  });
});
