/**
 * @file 21-req-pincode.spec.ts
 * @description [TC-NP-003-PINCODE] Mandatory Field Validation: Pincode - Mandatory field: Pincode is required
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-003-PINCODE] Mandatory Field: Pincode', () => {
  test('[TC-NP-003-PINCODE] Mandatory Field Validation: Pincode - Mandatory field: Pincode is required', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Mandatory Field Validation');
    allure.story('Mandatory Field: Pincode');
    allure.severity('critical');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('TC-NP-003-PINCODE');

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
      scenarioId: 'TC-NP-003-PINCODE',
      fieldName: 'Pincode',
      enteredValue: '"" (Empty)',
      expectedRule: 'Mandatory field: Pincode is required',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, 'TC-NP-003-PINCODE');

    if (audit.isBug) {
      console.warn(`❌ [REQUIRED FIELD DEFECT] TC-NP-003-PINCODE: Form accepted empty mandatory field Pincode without any validation error.`);
      allure.issue('TC-NP-003-PINCODE', `Application Bug: Mandatory field Pincode empty with no validation.`);
    }

    expect.soft(audit.isBug, `[REQUIRED FIELD DEFECT] TC-NP-003-PINCODE: Form allowed empty mandatory field Pincode without validation`).toBe(false);
  });
});
