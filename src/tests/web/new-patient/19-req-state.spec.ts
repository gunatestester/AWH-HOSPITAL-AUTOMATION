/**
 * @file 19-req-state.spec.ts
 * @description [TC-NP-003-STATE] Mandatory Field Validation: State - Mandatory field: State must be selected
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-003-STATE] Mandatory Field: State', () => {
  test('[TC-NP-003-STATE] Mandatory Field Validation: State - Mandatory field: State must be selected', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Mandatory Field Validation');
    allure.story('Mandatory Field: State');
    allure.severity('critical');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('TC-NP-003-STATE');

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
      scenarioId: 'TC-NP-003-STATE',
      fieldName: 'State',
      enteredValue: '"" (Empty)',
      expectedRule: 'Mandatory field: State must be selected',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, 'TC-NP-003-STATE');

    if (audit.isBug) {
      console.warn(`❌ [REQUIRED FIELD DEFECT] TC-NP-003-STATE: Form accepted empty mandatory field State without any validation error.`);
      allure.issue('TC-NP-003-STATE', `Application Bug: Mandatory field State empty with no validation.`);
    }

    expect.soft(audit.isBug, `[REQUIRED FIELD DEFECT] TC-NP-003-STATE: Form allowed empty mandatory field State without validation`).toBe(false);
  });
});
