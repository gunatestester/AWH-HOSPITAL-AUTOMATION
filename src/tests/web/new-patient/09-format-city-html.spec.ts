/**
 * @file 09-format-city-html.spec.ts
 * @description [TC-NP-002-CITY-HTML] Format Validation: City - Disallow HTML tags/scripts in City field
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-002-CITY-HTML] Format Validation: City', () => {
  test('[TC-NP-002-CITY-HTML] Format Validation: City - Disallow HTML tags/scripts in City field', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Format Validation');
    allure.story('Format Validation: City');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('TC-NP-002-CITY-HTML');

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
      scenarioId: 'TC-NP-002-CITY-HTML',
      fieldName: 'City',
      enteredValue: data.City,
      expectedRule: 'Disallow HTML tags/scripts in City field',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, 'TC-NP-002-CITY-HTML');

    if (audit.isBug) {
      console.warn(`❌ [APPLICATION DEFECT] TC-NP-002-CITY-HTML: Form accepted invalid input "${data.City}" for City without any validation error or input blocking.`);
      allure.issue('TC-NP-002-CITY-HTML', `Application Bug: City accepted invalid input "${data.City}" with no validation.`);
    }

    expect.soft(audit.isBug, `[APPLICATION DEFECT] TC-NP-002-CITY-HTML: Form accepted invalid input "${data.City}" for City without validation or submission blocking`).toBe(false);
  });
});
