/**
 * @file 05-format-name-single.spec.ts
 * @description [TC-NP-002-NAME-SINGLE] Format Validation: Full Name - Require at least 2 characters in Full Name
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-002-NAME-SINGLE] Format Validation: Full Name', () => {
  test('[TC-NP-002-NAME-SINGLE] Format Validation: Full Name - Require at least 2 characters in Full Name', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Format Validation');
    allure.story('Format Validation: Full Name');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('TC-NP-002-NAME-SINGLE');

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
      scenarioId: 'TC-NP-002-NAME-SINGLE',
      fieldName: 'Full Name',
      enteredValue: data.FullName,
      expectedRule: 'Require at least 2 characters in Full Name',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, 'TC-NP-002-NAME-SINGLE');

    if (audit.isBug) {
      console.warn(`❌ [APPLICATION DEFECT] TC-NP-002-NAME-SINGLE: Form accepted invalid input "${data.FullName}" for Full Name without any validation error or input blocking.`);
      allure.issue('TC-NP-002-NAME-SINGLE', `Application Bug: Full Name accepted invalid input "${data.FullName}" with no validation.`);
    }

    expect.soft(audit.isBug, `[APPLICATION DEFECT] TC-NP-002-NAME-SINGLE: Form accepted invalid input "${data.FullName}" for Full Name without validation or submission blocking`).toBe(false);
  });
});
