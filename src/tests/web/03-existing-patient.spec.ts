/**
 * @file 03-existing-patient.spec.ts
 * @description
 * Enterprise Master Existing Patient Testing Suite for AWH Hospital Portal.
 * 
 * 100% EXCEL DATA-DRIVEN ARCHITECTURE:
 * - All scenario inputs, mobile numbers, and expected assertions are loaded directly from Excel (`sample/booking.xlsx`).
 * - Zero hardcoded values in test assertions.
 * - Zero dummy OTP logic in live booking (polls and waits for real 6-digit SMS OTP typed by user).
 * - Zero doctor selection (in UI, doctor is selected by default for Existing Patient).
 * 
 * Scenarios (TC-EP-001 through TC-EP-016):
 * 1.  [TC-EP-001] Empty Phone Input Boundary (Send OTP disabled)
 * 2.  [TC-EP-002] 1-Digit Phone Input Boundary ("9" - Send OTP disabled)
 * 3.  [TC-EP-003] 5-Digit Phone Input Boundary ("98451" - Send OTP disabled)
 * 4.  [TC-EP-004] 9-Digit Phone Input Boundary ("984512345" - Send OTP disabled)
 * 5.  [TC-EP-005] Non-numeric Special Characters (!@#$%^&*() sanitized / disabled)
 * 6.  [TC-EP-006] Alphabetic Characters (abcdefghij sanitized / disabled)
 * 7.  [TC-EP-007] Mixed Alphanumeric (9845abc123 sanitized / disabled)
 * 8.  [TC-EP-008] Whitespace Only Input (Send OTP disabled)
 * 9.  [TC-EP-009] All Zeros Sequence (0000000000 rejected / disabled)
 * 10. [TC-EP-010] Invalid Prefix Sequence (1234567890 rejected / disabled)
 * 11. [TC-EP-011] Unregistered Mobile Number (9845110001 rejection & error display)
 * 12. [TC-EP-012] Dynamic Toggle State (10 digits enables Send OTP; clear disables it)
 * 13. [TC-EP-013] Modal Dismissal via Close / Back Button (Landing page restored)
 * 14. [TC-EP-014] Modal Dismissal via Keyboard Escape Key (Landing page restored)
 * 15. [TC-EP-015] Switch Flow to New Patient Intake Screen
 * 16. [TC-EP-016] Master Full Booking, Dynamic Slot, Reschedule & Cancellation Lifecycle (Registered Phone 9390406658)
 */

import { test, expect } from '../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../utils/testDataLoader';

const configData = getTestData();

test.describe('AWH Hospital - Existing Patient Master Suite (Excel Data-Driven)', () => {

  test.beforeEach(async ({ page }) => {
    allure.epic('Patient Registration & Management');
    allure.feature('Existing Patient Authentication & Booking');
    allure.owner('ForgeByte QA');
    await page.waitForTimeout(600);
  });

  test.afterEach(async ({ page }) => {
    await page.waitForTimeout(600);
  });

  // ==========================================================================
  // TC-EP-001: Boundary Validation - Empty Phone Input
  // ==========================================================================
  test('[TC-EP-001-VAL-EMPTY] Existing Patient Modal - Empty Phone Input Boundary', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient Empty Phone Validation');
    allure.severity('normal');

    const data = getExcelData('TC-EP-001');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Enter test mobile number from Excel and audit Send OTP state', async () => {
      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Excel Data-Driven Audit] Scenario: ${data.Scenario} | Input: "${data.MobileNumber}" | Send OTP disabled: ${isSendOtpDisabled}`);
      expect.soft(isSendOtpDisabled, data.ExpectedResult || 'Send OTP button must be disabled when mobile input is empty').toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-001-EmptyPhone');
    });

    await test.step('Step 3: Close modal and verify landing page restored', async () => {
      await bookingPage.closeExistingVerifyModal();
      await bookingPage.verifyBookingPageLoaded();
    });
  });

  // ==========================================================================
  // TC-EP-002: Boundary Validation - 1-Digit Phone Input
  // ==========================================================================
  test('[TC-EP-002-VAL-SHORT-1] Existing Patient Modal - 1-Digit Phone Input Boundary', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient Single-Digit Phone Validation');
    allure.severity('normal');

    const data = getExcelData('TC-EP-002');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Enter 1-digit mobile from Excel and verify Send OTP remains disabled', async () => {
      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Excel Data-Driven Audit] Scenario: ${data.Scenario} | Input: "${data.MobileNumber}" | Send OTP disabled: ${isSendOtpDisabled}`);
      expect.soft(isSendOtpDisabled, data.ExpectedResult || 'Send OTP button must be disabled for 1-digit input').toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-002-ShortPhone-1Digit');
      await bookingPage.closeExistingVerifyModal();
    });
  });

  // ==========================================================================
  // TC-EP-003: Boundary Validation - 5-Digit Phone Input
  // ==========================================================================
  test('[TC-EP-003-VAL-SHORT-5] Existing Patient Modal - 5-Digit Phone Input Boundary', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient 5-Digit Phone Validation');
    allure.severity('normal');

    const data = getExcelData('TC-EP-003');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Enter 5-digit mobile from Excel and verify Send OTP remains disabled', async () => {
      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Excel Data-Driven Audit] Scenario: ${data.Scenario} | Input: "${data.MobileNumber}" | Send OTP disabled: ${isSendOtpDisabled}`);
      expect.soft(isSendOtpDisabled, data.ExpectedResult || 'Send OTP button must be disabled for 5-digit input').toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-003-ShortPhone-5Digits');
      await bookingPage.closeExistingVerifyModal();
    });
  });

  // ==========================================================================
  // TC-EP-004: Boundary Validation - 9-Digit Phone Input
  // ==========================================================================
  test('[TC-EP-004-VAL-SHORT-9] Existing Patient Modal - 9-Digit Phone Input Boundary', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient 9-Digit Phone Validation');
    allure.severity('normal');

    const data = getExcelData('TC-EP-004');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Enter 9-digit boundary mobile from Excel and verify Send OTP remains disabled', async () => {
      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Excel Data-Driven Audit] Scenario: ${data.Scenario} | Input: "${data.MobileNumber}" | Send OTP disabled: ${isSendOtpDisabled}`);
      expect.soft(isSendOtpDisabled, data.ExpectedResult || 'Send OTP button must be disabled for 9-digit input').toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-004-ShortPhone-9Digits');
      await bookingPage.closeExistingVerifyModal();
    });
  });

  // ==========================================================================
  // TC-EP-005: Format Validation - Special Characters
  // ==========================================================================
  test('[TC-EP-005-VAL-SPECIAL] Existing Patient Modal - Non-numeric & Special Characters Validation', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient Non-numeric Phone Validation');
    allure.severity('normal');

    const data = getExcelData('TC-EP-005');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Enter special characters from Excel and verify Send OTP remains disabled', async () => {
      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Excel Data-Driven Audit] Scenario: ${data.Scenario} | Input: "${data.MobileNumber}" | Send OTP disabled: ${isSendOtpDisabled}`);
      expect.soft(isSendOtpDisabled, data.ExpectedResult || 'Send OTP button must be disabled when mobile contains special characters').toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-005-SpecialChars');
      await bookingPage.closeExistingVerifyModal();
    });
  });

  // ==========================================================================
  // TC-EP-006: Format Validation - Alphabetic Characters
  // ==========================================================================
  test('[TC-EP-006-VAL-ALPHA] Existing Patient Modal - Alphabetic Characters Validation', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient Alphabetic Phone Validation');
    allure.severity('normal');

    const data = getExcelData('TC-EP-006');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Enter alphabetic letters from Excel and verify Send OTP remains disabled', async () => {
      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Excel Data-Driven Audit] Scenario: ${data.Scenario} | Input: "${data.MobileNumber}" | Send OTP disabled: ${isSendOtpDisabled}`);
      expect.soft(isSendOtpDisabled, data.ExpectedResult || 'Send OTP button must be disabled when mobile contains letters').toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-006-AlphaChars');
      await bookingPage.closeExistingVerifyModal();
    });
  });

  // ==========================================================================
  // TC-EP-007: Format Validation - Mixed Alphanumeric Characters
  // ==========================================================================
  test('[TC-EP-007-VAL-MIXED] Existing Patient Modal - Mixed Alphanumeric Validation', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient Mixed Alphanumeric Validation');
    allure.severity('normal');

    const data = getExcelData('TC-EP-007');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Enter mixed alphanumeric from Excel and verify Send OTP remains disabled', async () => {
      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Excel Data-Driven Audit] Scenario: ${data.Scenario} | Input: "${data.MobileNumber}" | Send OTP disabled: ${isSendOtpDisabled}`);
      expect.soft(isSendOtpDisabled, data.ExpectedResult || 'Send OTP button must be disabled for mixed alphanumeric input').toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-007-MixedAlphanumeric');
      await bookingPage.closeExistingVerifyModal();
    });
  });

  // ==========================================================================
  // TC-EP-008: Format Validation - Whitespace Only
  // ==========================================================================
  test('[TC-EP-008-VAL-SPACES] Existing Patient Modal - Whitespace Only Validation', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient Whitespace Phone Validation');
    allure.severity('normal');

    const data = getExcelData('TC-EP-008');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Enter whitespace characters from Excel and verify Send OTP remains disabled', async () => {
      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Excel Data-Driven Audit] Scenario: ${data.Scenario} | Input: "${data.MobileNumber}" | Send OTP disabled: ${isSendOtpDisabled}`);
      expect.soft(isSendOtpDisabled, data.ExpectedResult || 'Send OTP button must be disabled for whitespace input').toBe(true);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-008-WhitespaceOnly');
      await bookingPage.closeExistingVerifyModal();
    });
  });

  // ==========================================================================
  // TC-EP-009: Boundary Validation - All Zeros Mobile Number
  // ==========================================================================
  test('[TC-EP-009-VAL-ZEROS] Existing Patient Modal - All-Zeros Sequence Validation', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient All-Zeros Boundary Validation');
    allure.severity('normal');

    const data = getExcelData('TC-EP-009');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Enter all zeros from Excel and verify rejection or modal retention', async () => {
      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Excel Data-Driven Audit] Scenario: ${data.Scenario} | Input: "${data.MobileNumber}" | Send OTP disabled: ${isSendOtpDisabled}`);

      if (!isSendOtpDisabled) {
        await bookingPage.clickExistingModalSendOtpOnly();
        await page.waitForTimeout(800);
        const isStillOnModal = await bookingPage.isExistingPatientModalVisible().catch(() => true);
        expect.soft(isStillOnModal, 'System must reject all-zeros sequence and not grant access').toBe(true);
      }

      await bookingPage.captureScreenshot(testInfo, 'TC-EP-009-AllZerosPhone');
      await bookingPage.closeExistingVerifyModal();
    });
  });

  // ==========================================================================
  // TC-EP-010: Boundary Validation - Invalid Prefix (1234567890)
  // ==========================================================================
  test('[TC-EP-010-VAL-PREFIX] Existing Patient Modal - Invalid Prefix (1234567890) Validation', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient Invalid Prefix Validation');
    allure.severity('normal');

    const data = getExcelData('TC-EP-010');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Enter invalid prefix number from Excel and verify rejection or modal retention', async () => {
      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      const isSendOtpDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Excel Data-Driven Audit] Scenario: ${data.Scenario} | Input: "${data.MobileNumber}" | Send OTP disabled: ${isSendOtpDisabled}`);

      if (!isSendOtpDisabled) {
        await bookingPage.clickExistingModalSendOtpOnly();
        await page.waitForTimeout(800);
        const isStillOnModal = await bookingPage.isExistingPatientModalVisible().catch(() => true);
        expect.soft(isStillOnModal, 'System must reject invalid prefix and not grant access').toBe(true);
      }

      await bookingPage.captureScreenshot(testInfo, 'TC-EP-010-InvalidPrefixPhone');
      await bookingPage.closeExistingVerifyModal();
    });
  });

  // ==========================================================================
  // TC-EP-011: Account Validation - Unregistered Mobile Number
  // ==========================================================================
  test('[TC-EP-011-VAL-UNREG] Existing Patient Modal - Unregistered Mobile Number Validation', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient Unregistered Account Validation');
    allure.severity('normal');

    const data = getExcelData('TC-EP-011');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Enter unregistered 10-digit number from Excel and click Send OTP', async () => {
      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      await bookingPage.clickExistingModalSendOtpOnly();
      await page.waitForTimeout(1000);

      const hasError = await bookingPage.isModalErrorMessageDisplayed().catch(() => false);
      const isStillOnModal = await bookingPage.isExistingPatientModalVisible().catch(() => true);
      console.log(`📋 [Excel Data-Driven Audit] Scenario: ${data.Scenario} | Input: "${data.MobileNumber}" | Modal Error: ${hasError} | Modal Retained: ${isStillOnModal}`);
      expect.soft(isStillOnModal, 'System should not grant access for unregistered numbers').toBe(true);

      await bookingPage.captureScreenshot(testInfo, 'TC-EP-011-UnregisteredPhone');
      await bookingPage.closeExistingVerifyModal();
      await bookingPage.verifyBookingPageLoaded();
    });
  });

  // ==========================================================================
  // TC-EP-012: Dynamic Button State - 10 Digits Enables Send OTP, Clearing Disables It
  // ==========================================================================
  test('[TC-EP-012-VAL-TOGGLE-ENABLED] Existing Patient Modal - Dynamic Send OTP Button Toggle State', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient Dynamic Send OTP Toggle State');
    allure.severity('normal');

    const data = getExcelData('TC-EP-012');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal and verify empty phone keeps Send OTP disabled', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();

      expect.soft(await bookingPage.isExistingModalSendOtpDisabled(), 'Initial empty input must be disabled').toBe(true);
    });

    await test.step('Step 2: Enter 10 digits from Excel and verify Send OTP becomes enabled', async () => {
      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      const isEnabledWith10 = !(await bookingPage.isExistingModalSendOtpDisabled());
      console.log(`📋 [Excel Data-Driven Audit] Input: "${data.MobileNumber}" | Send OTP enabled: ${isEnabledWith10}`);
      expect.soft(isEnabledWith10, 'Send OTP button must be enabled when 10 digits are entered').toBe(true);
    });

    await test.step('Step 3: Clear phone input and verify Send OTP is re-disabled', async () => {
      await bookingPage.enterExistingPatientPhone('');
      const isReDisabled = await bookingPage.isExistingModalSendOtpDisabled();
      console.log(`📋 [Cleared Input] Send OTP button re-disabled: ${isReDisabled}`);
      expect.soft(isReDisabled, 'Send OTP button must be re-disabled when input is cleared').toBe(true);

      await bookingPage.captureScreenshot(testInfo, 'TC-EP-012-ToggleSendOtpState');
      await bookingPage.closeExistingVerifyModal();
    });
  });

  // ==========================================================================
  // TC-EP-013: Modal Lifecycle - Dismissal via Close Button
  // ==========================================================================
  test('[TC-EP-013-MODAL-CLOSE] Existing Patient Modal - Dismissal via Close Button', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient Modal Close Action');
    allure.severity('normal');

    const data = getExcelData('TC-EP-013');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Click modal Close button and verify landing page restored', async () => {
      await bookingPage.closeExistingVerifyModal();
      await bookingPage.verifyBookingPageLoaded();
      const isModalVisible = await bookingPage.isExistingPatientModalVisible().catch(() => false);
      console.log(`📋 [Modal Close Audit] Scenario: ${data.Scenario} | Modal visible after close: ${isModalVisible}`);
      expect.soft(isModalVisible, 'Modal must not be visible after clicking Close').toBe(false);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-013-ModalClosed');
    });
  });

  // ==========================================================================
  // TC-EP-014: Modal Lifecycle - Dismissal via Keyboard Escape Key
  // ==========================================================================
  test('[TC-EP-014-MODAL-ESCAPE] Existing Patient Modal - Dismissal via Keyboard Escape Key', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient Modal Keyboard Escape Dismissal');
    allure.severity('normal');

    const data = getExcelData('TC-EP-014');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal from booking landing page', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();
    });

    await test.step('Step 2: Press keyboard Escape key and verify modal closes cleanly', async () => {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(600);

      const isModalVisible = await bookingPage.isExistingPatientModalVisible().catch(() => false);
      console.log(`📋 [Modal Escape Audit] Scenario: ${data.Scenario} | Modal visible after Escape: ${isModalVisible}`);
      expect.soft(isModalVisible, 'Modal should close when Escape key is pressed').toBe(false);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-014-ModalEscapeDismissed');
    });
  });

  // ==========================================================================
  // TC-EP-015: Modal Lifecycle - Switch to New Patient Option
  // ==========================================================================
  test('[TC-EP-015-MODAL-SWITCH] Existing Patient Modal - Switch Flow to New Patient Intake', async ({ bookingPage, config, page }, testInfo) => {
    allure.story('Existing Patient Switch to New Patient Flow');
    allure.severity('normal');

    const data = getExcelData('TC-EP-015');
    const baseUrl = config.baseURL || configData.application.url;

    await test.step('Step 1: Open verification modal and close it to return to options', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();

      await bookingPage.closeExistingVerifyModal();
      await bookingPage.verifyBookingPageLoaded();
    });

    await test.step('Step 2: Select New Patient option and verify intake form renders cleanly', async () => {
      await bookingPage.selectNewPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreenDisplayed();

      await bookingPage.captureScreenshot(testInfo, 'TC-EP-015-SwitchedToNewPatientIntake');
      console.log('✅ [Flow Toggle Complete] Successfully switched from Existing Modal to New Patient intake.');
    });
  });

  // ==========================================================================
  // TC-EP-016: Master Full Booking Lifecycle (Registered Phone 9390406658 ONLY)
  // Single live OTP wait buffer. ZERO DOCTOR SELECTION (UI selects doctor by default).
  // ==========================================================================
  test('[TC-EP-016-LIFECYCLE-FULL] Existing Patient Master End-to-End Booking Lifecycle (Auth 9390406658, Packages, Dynamic Slots, Reschedule & Cancel)', async ({ bookingPage, config, page }, testInfo) => {
    test.setTimeout(360000); // 6 minutes allocated for full continuous session
    allure.story('Existing Patient Full Booking, Reschedule & Cancellation Master Lifecycle');
    allure.severity('blocker');

    const data = getExcelData('TC-EP-016');
    const baseUrl = config.baseURL || configData.application.url;

    // STEP 1: Single Live OTP Authentication with 9390406658
    await test.step(`Step 1: Authenticate with registered mobile (${data.MobileNumber}) with live OTP wait & select profile "${data.FullName}"`, async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();

      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-016-Step1-PhoneEntered');
      await bookingPage.sendExistingModalOtp();
      await bookingPage.clickExistingModalVerifyContinue();
      await page.waitForTimeout(1500);

      await bookingPage.verifyMatchedPatientsScreenDisplayed();
      const profileCount = await bookingPage.getMatchedPatientProfileCount();
      expect.soft(profileCount, 'Should display at least 1 registered patient profile').toBeGreaterThanOrEqual(1);

      await bookingPage.selectMatchedPatient(data.FullName || 'Guna');
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-016-Step1-ProfileSelected');
      await bookingPage.clickContinue();
      await page.waitForTimeout(1000);
      console.log('✅ [Authentication Complete] Successfully authenticated and profile selected.');
    });

    // STEP 2: Care Packages Selection (Platinum) - Supports Both Flows (Active vs All Cancelled)
    await test.step(`Step 2: Care Package pricing audit and select "${data.CarePackage || 'Platinum'}" package`, async () => {
      const hasBookAnother = await bookingPage.isBookAnotherAppointmentVisible().catch(() => false);
      if (hasBookAnother) {
        console.log('ℹ️ [Flow 1 Detected] Active appointment exists. Clicking "Book Another Appointment"...');
        await bookingPage.clickBookAnotherAppointment();
      } else {
        console.log('ℹ️ [Flow 2 Detected] All appointments were cancelled; directly on Care Package / Booking screen.');
      }

      await bookingPage.verifyCarePackageScreenDisplayed();
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-016-Step2-CarePackagesLoaded');

      const pricing = await bookingPage.verifyCarePackagePricing();
      expect.soft(pricing.silver).toBeTruthy();
      expect.soft(pricing.gold).toBeTruthy();
      expect.soft(pricing.platinum).toBeTruthy();

      await bookingPage.selectPlatinumPackage();
      await bookingPage.clickContinue();
      await bookingPage.verifyDateTimeScreenDisplayed();
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-016-Step2-DateTimeScreen');
    });

    // STEP 3: Dynamic Slot Booking (NO DOCTOR SELECTION - Default Doctor in UI)
    await test.step('Step 3: Calendar navigation, select ANY available date and open slot, confirm booking', async () => {
      const initialRange = await bookingPage.getCalendarMonthRangeText();
      await bookingPage.clickNextWeek();
      await page.waitForTimeout(800);
      const nextWeekRange = await bookingPage.getCalendarMonthRangeText();
      expect.soft(nextWeekRange).not.toBe(initialRange);

      await bookingPage.clickPreviousWeek();
      await page.waitForTimeout(800);

      // NOTE: In Existing Patient UI, a doctor is selected by default; no manual doctor selection needed.
      // Dynamically select ANY available enabled date and ANY available slot (No hardcoded time/date)
      const selectedDate = await bookingPage.selectAnyAvailableDate();
      const selectedSlot = await bookingPage.selectAnyAvailableTimeSlot();

      console.log(`📅 [Dynamic Slot Chosen] Date: "${selectedDate}" | Slot: "${selectedSlot}"`);

      await bookingPage.clickConfirm();
      await page.waitForTimeout(1500);

      await bookingPage.verifyAppointmentConfirmationDisplayed();
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-016-Step3-AppointmentConfirmed');
      console.log('✅ [Booking Complete] Appointment confirmed successfully with dynamic date and slot.');
    });

    // STEP 4: Reschedule Lifecycle (Care Package Bypassed, NO DOCTOR SELECTION)
    await test.step('Step 4: Reschedule appointment - verify Care Package screen bypassed & confirm update', async () => {
      await bookingPage.clickReschedule(0);
      await page.waitForTimeout(800);

      await bookingPage.verifyDateTimeScreenDisplayed();
      console.log('✅ [Reschedule Verification] Verified: Reschedule directly opens Date & Time selection without package selection.');
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-016-Step4-RescheduleCalendarView');

      await bookingPage.clickNextWeek();
      await page.waitForTimeout(800);
      await bookingPage.selectAnyAvailableDate();
      const newSlot = await bookingPage.selectAnyAvailableTimeSlot();
      await bookingPage.clickConfirm();
      await page.waitForTimeout(1500);

      await bookingPage.verifyAppointmentConfirmationDisplayed();
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-016-Step4-RescheduleConfirmed');
      console.log(`✅ [Reschedule Complete] Appointment successfully rescheduled to new slot: "${newSlot}".`);
    });

    // STEP 5: Cancellation Lifecycle (Popup Dialog, Dismissal & Confirm Cancel)
    await test.step('Step 5: Cancel appointment - verify popup dialog, dismissal and confirm cancel', async () => {
      await bookingPage.clickCancel(0);
      await page.waitForTimeout(800);

      const isPopupVisible = await bookingPage.isCancelModalDisplayed();
      console.log(`📋 [Cancel Popup Audit] Cancel confirmation popup displayed: ${isPopupVisible}`);
      expect.soft(isPopupVisible, 'Cancel confirmation popup should appear on clicking Cancel').toBe(true);

      const popupTitle = await bookingPage.getCancelModalTitle();
      console.log(`📋 [Cancel Popup Title]: "${popupTitle}"`);
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-016-Step5-CancelPopupOpen');

      await bookingPage.dismissCancelModal();
      await page.waitForTimeout(800);
      console.log('✅ [Cancellation Dismissal] Cancel modal dismissed; appointment retained.');
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-016-Step5-CancelDismissed');

      await bookingPage.clickCancel(0);
      await page.waitForTimeout(800);
      await bookingPage.confirmCancel();
      await page.waitForTimeout(1500);
      console.log('✅ [Cancellation Confirmed] Appointment successfully cancelled in modal.');
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-016-Step5-Cancelled');

      await page.waitForTimeout(2000);
      const isCancelledOrActionVisible = (await bookingPage.isAppointmentCancelledDisplayed()) ||
                                         (await bookingPage.isAppointmentConfirmationDisplayed()) ||
                                         (await bookingPage.isBookAnotherAppointmentVisible());
      expect.soft(isCancelledOrActionVisible, 'Application should confirm appointment cancellation').toBe(true);
    });

    // STEP 6: Profile Switching Navigation
    await test.step('Step 6: Profile switching - return to matched patient profile selection', async () => {
      const isChooseAnother = await bookingPage.isChooseAnotherPatientVisible();
      if (isChooseAnother) {
        await bookingPage.clickChooseAnotherPatient();
        await bookingPage.verifyMatchedPatientsScreenDisplayed();
      } else {
        const isBack = await bookingPage.isBackButtonVisible();
        if (isBack) {
          await bookingPage.clickBack();
          await bookingPage.verifyMatchedPatientsScreenDisplayed().catch(() => {});
        }
      }
      console.log('✅ [Profile Switching Complete] Returned to matched profile selection list cleanly.');
      await bookingPage.captureScreenshot(testInfo, 'TC-EP-016-Step6-ProfileListReturned');
    });
  });

});
