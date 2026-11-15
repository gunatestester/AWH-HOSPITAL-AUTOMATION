/**
 * @file 17-req-dob.spec.ts
 * @description [TC-NP-003-DOB] Mandatory Field Validation: Date of Birth - Mandatory field: Date of Birth is required
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-003-DOB] Mandatory Field: Date of Birth', () => {
  test('[TC-NP-003-DOB] Mandatory Field Validation: Date of Birth - Mandatory field: Date of Birth is required', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Mandatory Field Validation');
    allure.story('Mandatory Field: Date of Birth');
    allure.severity('critical');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('TC-NP-003-DOB');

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
      scenarioId: 'TC-NP-003-DOB',
      fieldName: 'Date of Birth',
      enteredValue: '"" (Empty)',
      expectedRule: 'Mandatory field: Date of Birth is required',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, 'TC-NP-003-DOB');

    if (audit.isBug) {
      console.warn(`❌ [REQUIRED FIELD DEFECT] TC-NP-003-DOB: Form accepted empty mandatory field Date of Birth without any validation error.`);
      allure.issue('TC-NP-003-DOB', `Application Bug: Mandatory field Date of Birth empty with no validation.`);
    }

    expect.soft(audit.isBug, `[REQUIRED FIELD DEFECT] TC-NP-003-DOB: Form allowed empty mandatory field Date of Birth without validation`).toBe(false);
  });
});
