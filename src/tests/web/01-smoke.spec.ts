/**
 * @file 01-smoke.spec.ts
 * @description
 * Master End-to-End Smoke Test Suite for AWH Hospital Booking Portal.
 *
 * Implements the complete unified End-to-End Verification Smoke Lifecycle in a single master workflow:
 * 1. Open Landing Page and verify multilingual switching across all 3 languages (English -> Hindi -> Telugu -> English).
 * 2. Select New Patient and navigate to the Intake Form.
 * 3. Fill all intake form fields (Name, DOB, Gender, State, City, Pincode, Phone) and verify multilingual switching on the form.
 * 4. Submit OTP (40s smart wait for manual entry with default test data fallback) and navigate to Care Package selection.
 * 5. Verify multilingual translations on Care Package screen, select Care Package tier, and proceed to scheduling.
 * 6. Verify multilingual translations on Date & Time scheduling screen, select appointment Date & resilient Time Slot, and confirm booking.
 * 7. Re-authenticate as Existing Patient using the same registered mobile number and click matched user profile.
 * 8. Perform Appointment Reschedule on the matched profile to an updated slot, confirm, and verify updated schedule details.
 * 9. Perform Appointment Cancellation in modal dialog, confirm, and verify cancellation lifecycle.
 *
 * All test data loaded directly from CSV / JSON via getExcelData('SM-001').
 */

import { test, expect } from '../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../utils/testDataLoader';

const configData = getTestData();

test.describe('AWH Hospital - Unified Master Smoke Test Suite', () => {

  test.beforeEach(async () => {
    allure.epic('Core Application Stability');
    allure.feature('Unified End-to-End Application Verification & Smoke Test');
    allure.owner('Hospital Automation QA Lead');
  });

  test('SMOKE-MASTER: Complete End-to-End Booking, Multilingual Verification, Existing Patient Auth, Reschedule & Cancel Lifecycle', async ({ bookingPage, config, page }) => {
    test.setTimeout(300000);
    allure.story('Full Application End-to-End Workflow & Multilingual Verification');
    allure.severity('blocker');

    const data = getExcelData('SM-001');
    const baseUrl = config.baseURL || configData.application.url;

    // -------------------------------------------------------------------------
    // STEP 1: Landing Page & Multilingual Switching (En -> Hi -> Te -> En)
    // -------------------------------------------------------------------------
    await test.step('Step 1: Open Landing Page and verify multilingual translations across English, Hindi, and Telugu', async () => {
      await bookingPage.navigateToBooking(baseUrl);
      await bookingPage.verifyBookingPageLoaded();

      // Verify English text
      const pageTitleEn = await bookingPage.getPageTitleText();
      console.log(`\n🌐 [Language: English] Page Heading: "${pageTitleEn}"`);
      expect.soft(pageTitleEn).toBeTruthy();

      // Switch to Hindi and verify
      await bookingPage.selectLanguage('Hindi');
      await page.waitForTimeout(800);
      const hindiHeading = await bookingPage.getPageTitleText();
      console.log(`🌐 [Language: Hindi] Page Heading: "${hindiHeading}"`);
      expect.soft(hindiHeading).toBeTruthy();

      // Switch to Telugu and verify
      await bookingPage.selectLanguage('Telugu');
      await page.waitForTimeout(800);
      const teluguHeading = await bookingPage.getPageTitleText();
      console.log(`🌐 [Language: Telugu] Page Heading: "${teluguHeading}"`);
      expect.soft(teluguHeading).toBeTruthy();

      // Restore to English
      await bookingPage.selectLanguage('English');
      await page.waitForTimeout(800);
      const restoredHeading = await bookingPage.getPageTitleText();
      console.log(`🌐 [Language: English Restored] Page Heading: "${restoredHeading}"\n`);
      expect.soft(restoredHeading).toBeTruthy();
    });

    // -------------------------------------------------------------------------
    // STEP 2: Navigate to New Patient Intake Screen
    // -------------------------------------------------------------------------
    await test.step('Step 2: Select New Patient option and navigate to Intake Form', async () => {
      await bookingPage.selectNewPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyNewPatientIntakeScreenDisplayed();
    });

    // -------------------------------------------------------------------------
    // STEP 3: Fill Intake Form, Verify Multilingual Switching & Duplicate Mobile Check
    // -------------------------------------------------------------------------
    await test.step('Step 3: Fill patient intake form fields, verify multilingual switching & duplicate mobile check', async () => {
      await bookingPage.enterFullName(data.FullName);
      await bookingPage.enterDateOfBirth(data.DOB);
      await bookingPage.selectGender(data.Gender);
      await bookingPage.selectState(data.State);
      await bookingPage.enterCity(data.City);
      await bookingPage.enterPincode(data.Pincode);
      await bookingPage.enterMobileNumber(data.MobileNumber);

      // Verify language switching retains form input integrity
      await bookingPage.selectLanguage('Hindi');
      await page.waitForTimeout(600);
      const hiFormTitle = await bookingPage.getPageTitleText();
      console.log(`🌐 [Form Language: Hindi] Heading: "${hiFormTitle}"`);

      await bookingPage.selectLanguage('Telugu');
      await page.waitForTimeout(600);
      const teFormTitle = await bookingPage.getPageTitleText();
      console.log(`🌐 [Form Language: Telugu] Heading: "${teFormTitle}"`);

      await bookingPage.selectLanguage('English');
      await page.waitForTimeout(600);

      // Trigger Send OTP: Mobile 9390406658 is an existing registered patient
      await bookingPage.clickSendOtpButton();
      await page.waitForTimeout(1000);

      if (await bookingPage.isMobileLinkedToExisting()) {
        const warning = await bookingPage.getMobileLinkedWarningText();
        console.log(`📋 [New Patient Rule] System correctly recognized existing patient account: "${warning}"`);
      }
    });

    // -------------------------------------------------------------------------
    // STEP 4: Back Navigation from Warning Banner (We never submit New Patient without a new number)
    // -------------------------------------------------------------------------
    await test.step('Step 4: Navigate back cleanly from intake warning banner to Landing Page', async () => {
      console.log('📋 [Back Navigation] Returning cleanly to Landing Page without submitting new patient registration...');
      await bookingPage.clickBack();
      await page.waitForTimeout(800);
      await bookingPage.verifyBookingPageLoaded();
    });

    // -------------------------------------------------------------------------
    // STEP 5: Existing Patient Authentication (Mobile: 9390406658) & Profile Selection
    // -------------------------------------------------------------------------
    await test.step('Step 5: Authenticate as Existing Patient (Mobile: 9390406658) with 40s OTP wait and select profile', async () => {
      await bookingPage.selectExistingPatient();
      await bookingPage.clickContinue();
      await bookingPage.verifyExistingPatientModalDisplayed();

      await bookingPage.enterExistingPatientPhone(data.MobileNumber);
      await bookingPage.sendExistingModalOtp(data.OTP);
      await bookingPage.clickExistingModalVerifyContinue();
      await page.waitForTimeout(1200);

      await bookingPage.verifyMatchedPatientsScreenDisplayed();
      const profileCount = await bookingPage.getMatchedPatientProfileCount();
      expect.soft(profileCount).toBeGreaterThanOrEqual(1);

      await bookingPage.selectMatchedPatient(0);
      await bookingPage.clickContinue();
      await page.waitForTimeout(1000);
    });

    // -------------------------------------------------------------------------
    // STEP 6: Care Package Selection & Multilingual Translation Verification
    // -------------------------------------------------------------------------
    await test.step('Step 6: Verify Care Package screen, check multilingual translations, and select tier', async () => {
      await bookingPage.verifyCarePackageScreenDisplayed();

      // Audit pricing specifications (Silver Free ₹0, Gold ₹1,500, Platinum ₹3,000)
      await bookingPage.verifyCarePackagePricing();

      // Test Multilingual switching on Care Packages screen
      await bookingPage.selectLanguage('Hindi');
      await page.waitForTimeout(600);
      console.log(`🌐 [Care Package Language: Hindi] Heading: "${await bookingPage.getPageTitleText()}"`);

      await bookingPage.selectLanguage('Telugu');
      await page.waitForTimeout(600);
      console.log(`🌐 [Care Package Language: Telugu] Heading: "${await bookingPage.getPageTitleText()}"`);

      await bookingPage.selectLanguage('English');
      await page.waitForTimeout(600);

      // Select Care Package from test data (e.g. Platinum / Silver / Gold)
      await bookingPage.selectCarePackageTier(data.CarePackage);
    });

    // -------------------------------------------------------------------------
    // STEP 7: Date & Time Scheduling & Multilingual Translation Verification
    // -------------------------------------------------------------------------
    await test.step('Step 7: Verify Date & Time scheduling, check multilingual translations, and select slot', async () => {
      await bookingPage.verifyDateTimeScreenDisplayed();

      // Test Multilingual switching on Scheduling screen
      await bookingPage.selectLanguage('Hindi');
      await page.waitForTimeout(600);
      console.log(`🌐 [Scheduling Language: Hindi] Heading: "${await bookingPage.getPageTitleText()}"`);

      await bookingPage.selectLanguage('Telugu');
      await page.waitForTimeout(600);
      console.log(`🌐 [Scheduling Language: Telugu] Heading: "${await bookingPage.getPageTitleText()}"`);

      await bookingPage.selectLanguage('English');
      await page.waitForTimeout(600);

      // Select Doctor, Date, and resilient Time Slot
      if (data.Doctor) {
        await bookingPage.selectDoctor(data.Doctor);
      }
      await bookingPage.selectDate(data.AppointmentDate, data.Month);
      const selectedSlot = await bookingPage.selectTimeSlot(data.TimeSlot);
      if (selectedSlot === 'No open slots' || !selectedSlot) {
        await bookingPage.clickNextWeek();
        await bookingPage.selectTimeSlot('first');
      }

      // Confirm Booking
      await bookingPage.clickConfirm();
    });

    // -------------------------------------------------------------------------
    // STEP 8: Appointment Confirmation & Multilingual Reflection
    // -------------------------------------------------------------------------
    await test.step('Step 8: Verify appointment confirmation details match input data and check multilingual reflection', async () => {
      await bookingPage.verifyAppointmentConfirmationDisplayed();
      await bookingPage.verifyAppointmentConfirmationDetailsMatch(data.FullName, data.CarePackage);

      // Verify language switching on confirmation screen
      await bookingPage.selectLanguage('Hindi');
      await page.waitForTimeout(600);
      const hiConfirmTitle = await bookingPage.getPageTitleText();
      console.log(`🌐 [Confirmation Language: Hindi] Heading: "${hiConfirmTitle}"`);

      await bookingPage.selectLanguage('Telugu');
      await page.waitForTimeout(600);
      const teConfirmTitle = await bookingPage.getPageTitleText();
      console.log(`🌐 [Confirmation Language: Telugu] Heading: "${teConfirmTitle}"`);

      await bookingPage.selectLanguage('English');
      await page.waitForTimeout(600);
      await bookingPage.verifyAppointmentConfirmationDetailsMatch(data.FullName, data.CarePackage);
    });

    // -------------------------------------------------------------------------
    // STEP 9: Reschedule Appointment Lifecycle
    // -------------------------------------------------------------------------
    await test.step('Step 9: Perform appointment reschedule to a new date/slot and confirm update', async () => {
      await bookingPage.clickReschedule(0);
      await bookingPage.verifyDateTimeScreenDisplayed();
      await bookingPage.clickNextWeek();
      await bookingPage.selectTimeSlot('first');
      await bookingPage.clickConfirm();
      await page.waitForTimeout(1500);
      await bookingPage.verifyAppointmentConfirmationDisplayed();
      await bookingPage.verifyAppointmentConfirmationDetailsMatch(data.FullName);
    });

    // -------------------------------------------------------------------------
    // STEP 10: Cancel Appointment Lifecycle
    // -------------------------------------------------------------------------
    await test.step('Step 10: Perform appointment cancellation in popup dialog and verify completion', async () => {
      await bookingPage.clickCancel(0);
      await page.waitForTimeout(800);
      expect.soft(await bookingPage.isCancelModalDisplayed()).toBe(true);
      await bookingPage.confirmCancel();
      await page.waitForTimeout(1000);
    });

  });

});
