/**
 * @file 10-format-pincode.spec.ts
 * @description [TC-NP-002-PINCODE] Format Validation: Pincode - Require exactly 6 digits for postal pincode
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-002-PINCODE] Format Validation: Pincode', () => {
  test('[TC-NP-002-PINCODE] Format Validation: Pincode - Require exactly 6 digits for postal pincode', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Format Validation');
    allure.story('Format Validation: Pincode');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('TC-NP-002-PINCODE');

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
      scenarioId: 'TC-NP-002-PINCODE',
      fieldName: 'Pincode',
      enteredValue: data.Pincode,
      expectedRule: 'Require exactly 6 digits for postal pincode',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, 'TC-NP-002-PINCODE');

    if (audit.isBug) {
      console.warn(`❌ [APPLICATION DEFECT] TC-NP-002-PINCODE: Form accepted invalid input "${data.Pincode}" for Pincode without any validation error or input blocking.`);
      allure.issue('TC-NP-002-PINCODE', `Application Bug: Pincode accepted invalid input "${data.Pincode}" with no validation.`);
    }

    expect.soft(audit.isBug, `[APPLICATION DEFECT] TC-NP-002-PINCODE: Form accepted invalid input "${data.Pincode}" for Pincode without validation or submission blocking`).toBe(false);
  });
});
