/**
 * @file 18-req-gender.spec.ts
 * @description [TC-NP-003-GENDER] Mandatory Field Validation: Gender - Mandatory field: Gender must be selected
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-003-GENDER] Mandatory Field: Gender', () => {
  test('[TC-NP-003-GENDER] Mandatory Field Validation: Gender - Mandatory field: Gender must be selected', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Mandatory Field Validation');
    allure.story('Mandatory Field: Gender');
    allure.severity('critical');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('TC-NP-003-GENDER');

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
      scenarioId: 'TC-NP-003-GENDER',
      fieldName: 'Gender',
      enteredValue: '"" (Empty)',
      expectedRule: 'Mandatory field: Gender must be selected',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, 'TC-NP-003-GENDER');

    if (audit.isBug) {
      console.warn(`❌ [REQUIRED FIELD DEFECT] TC-NP-003-GENDER: Form accepted empty mandatory field Gender without any validation error.`);
      allure.issue('TC-NP-003-GENDER', `Application Bug: Mandatory field Gender empty with no validation.`);
    }

    expect.soft(audit.isBug, `[REQUIRED FIELD DEFECT] TC-NP-003-GENDER: Form allowed empty mandatory field Gender without validation`).toBe(false);
  });
});
