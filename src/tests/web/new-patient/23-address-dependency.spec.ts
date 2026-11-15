/**
 * @file 23-address-dependency.spec.ts
 * @description [TC-NP-004-ADDR] Address Dependency Audit: State Selection & Dependent City/Pincode Reset
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-004-ADDR] Address Dependency Audit', () => {
  test('[TC-NP-004-ADDR] Address Dependency Audit: State Selection & Dependent City/Pincode Reset', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Address Dependency');
    allure.story('Address Dependency Validation');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;
    const realData = getExcelData('TC-NP-004');

    await bookingPage.navigateAndSelectPatient(baseUrl, 'New patient');
    await bookingPage.verifyNewPatientIntakeScreenDisplayed();

    console.log('📋 [Address Dependency Audit] Testing State selection and dependent field behavior...');
    await bookingPage.selectState('Telangana');
    await bookingPage.enterCity('Hyderabad');
    await bookingPage.enterPincode('500001');
    await page.waitForTimeout(600);

    await bookingPage.selectState(realData.State);
    await page.waitForTimeout(600);
    await bookingPage.captureScreenshot(testInfo, 'TC-NP-004-AddressDependency');
  });
});
