/**
 * @file 06-format-email.spec.ts
 * @description [TC-NP-002-EMAIL] Format Validation: Email - Validate standard email format (user@domain.com)
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-002-EMAIL] Format Validation: Email', () => {
  test('[TC-NP-002-EMAIL] Format Validation: Email - Validate standard email format (user@domain.com)', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Format Validation');
    allure.story('Format Validation: Email');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('TC-NP-002-EMAIL');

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
      scenarioId: 'TC-NP-002-EMAIL',
      fieldName: 'Email',
      enteredValue: data.Email,
      expectedRule: 'Validate standard email format (user@domain.com)',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, 'TC-NP-002-EMAIL');

    if (audit.isBug) {
      console.warn(`❌ [APPLICATION DEFECT] TC-NP-002-EMAIL: Form accepted invalid input "${data.Email}" for Email without any validation error or input blocking.`);
      allure.issue('TC-NP-002-EMAIL', `Application Bug: Email accepted invalid input "${data.Email}" with no validation.`);
    }

    expect.soft(audit.isBug, `[APPLICATION DEFECT] TC-NP-002-EMAIL: Form accepted invalid input "${data.Email}" for Email without validation or submission blocking`).toBe(false);
  });
});
