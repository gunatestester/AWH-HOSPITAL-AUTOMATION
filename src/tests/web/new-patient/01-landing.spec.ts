/**
 * @file 01-landing.spec.ts
 * @description TC-NP-001: Portal Landing & Navigation - Verify Patient Options & Intake Screen Load
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-001] Landing & Navigation', () => {
  test('[TC-NP-001] Landing & Navigation: Verify Patient Options & Intake Screen Load', async ({ bookingPage, config }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form');
    allure.story('Landing & Navigation');
    allure.severity('critical');

    const baseUrl = config.baseURL || configData.application.url;
    const baseData = getExcelData('TC-NP-001');

    await bookingPage.navigateAndSelectPatient(baseUrl, baseData.PatientType);
    await bookingPage.verifyNewPatientIntakeScreenDisplayed();
    await bookingPage.captureScreenshot(testInfo, 'TC-NP-001-IntakeLoaded');
  });
});
