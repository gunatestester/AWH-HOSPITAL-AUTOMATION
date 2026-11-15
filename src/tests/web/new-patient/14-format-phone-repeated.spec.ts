/**
 * @file 14-format-phone-repeated.spec.ts
 * @description [TC-NP-002-PHONE-REPEATED] Format Validation: Mobile Number - Reject invalid all-zero mobile number
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-002-PHONE-REPEATED] Format Validation: Mobile Number', () => {
  test('[TC-NP-002-PHONE-REPEATED] Format Validation: Mobile Number - Reject invalid all-zero mobile number', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Format Validation');
    allure.story('Format Validation: Mobile Number');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('TC-NP-002-PHONE-REPEATED');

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
      scenarioId: 'TC-NP-002-PHONE-REPEATED',
      fieldName: 'Mobile Number',
      enteredValue: data.MobileNumber,
      expectedRule: 'Reject invalid all-zero mobile number',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, 'TC-NP-002-PHONE-REPEATED');

    if (audit.isBug) {
      console.warn(`❌ [APPLICATION DEFECT] TC-NP-002-PHONE-REPEATED: Form accepted invalid input "${data.MobileNumber}" for Mobile Number without any validation error or input blocking.`);
      allure.issue('TC-NP-002-PHONE-REPEATED', `Application Bug: Mobile Number accepted invalid input "${data.MobileNumber}" with no validation.`);
    }

    expect.soft(audit.isBug, `[APPLICATION DEFECT] TC-NP-002-PHONE-REPEATED: Form accepted invalid input "${data.MobileNumber}" for Mobile Number without validation or submission blocking`).toBe(false);
  });
});
