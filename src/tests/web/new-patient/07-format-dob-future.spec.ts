/**
 * @file 07-format-dob-future.spec.ts
 * @description [TC-NP-002-DOB-FUTURE] Format Validation: Date of Birth - Prevent future date of birth selection
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-002-DOB-FUTURE] Format Validation: Date of Birth', () => {
  test('[TC-NP-002-DOB-FUTURE] Format Validation: Date of Birth - Prevent future date of birth selection', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Format Validation');
    allure.story('Format Validation: Date of Birth');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('TC-NP-002-DOB-FUTURE');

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
      scenarioId: 'TC-NP-002-DOB-FUTURE',
      fieldName: 'Date of Birth',
      enteredValue: data.DOB,
      expectedRule: 'Prevent future date of birth selection',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, 'TC-NP-002-DOB-FUTURE');

    if (audit.isBug) {
      console.warn(`❌ [APPLICATION DEFECT] TC-NP-002-DOB-FUTURE: Form accepted invalid input "${data.DOB}" for Date of Birth without any validation error or input blocking.`);
      allure.issue('TC-NP-002-DOB-FUTURE', `Application Bug: Date of Birth accepted invalid input "${data.DOB}" with no validation.`);
    }

    expect.soft(audit.isBug, `[APPLICATION DEFECT] TC-NP-002-DOB-FUTURE: Form accepted invalid input "${data.DOB}" for Date of Birth without validation or submission blocking`).toBe(false);
  });
});
