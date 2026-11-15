/**
 * @file 20-req-city.spec.ts
 * @description [TC-NP-003-CITY] Mandatory Field Validation: City - Mandatory field: City is required
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-003-CITY] Mandatory Field: City', () => {
  test('[TC-NP-003-CITY] Mandatory Field Validation: City - Mandatory field: City is required', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Mandatory Field Validation');
    allure.story('Mandatory Field: City');
    allure.severity('critical');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('TC-NP-003-CITY');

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
      scenarioId: 'TC-NP-003-CITY',
      fieldName: 'City',
      enteredValue: '"" (Empty)',
      expectedRule: 'Mandatory field: City is required',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, 'TC-NP-003-CITY');

    if (audit.isBug) {
      console.warn(`❌ [REQUIRED FIELD DEFECT] TC-NP-003-CITY: Form accepted empty mandatory field City without any validation error.`);
      allure.issue('TC-NP-003-CITY', `Application Bug: Mandatory field City empty with no validation.`);
    }

    expect.soft(audit.isBug, `[REQUIRED FIELD DEFECT] TC-NP-003-CITY: Form allowed empty mandatory field City without validation`).toBe(false);
  });
});
