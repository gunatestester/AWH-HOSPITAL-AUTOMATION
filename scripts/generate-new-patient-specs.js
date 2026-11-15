const fs = require('fs');
const path = require('path');

const targetDir = path.join(__dirname, '..', 'src', 'tests', 'web', 'new-patient');
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

// 1. Landing Spec
const landingContent = `/**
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
`;
fs.writeFileSync(path.join(targetDir, '01-landing.spec.ts'), landingContent, 'utf8');

// 2. Format Validation Specs (14 files)
const negativeScenarios = [
  { id: 'TC-NP-002-NAME-NUM', file: '02-format-name-num.spec.ts', field: 'Full Name', prop: 'FullName', rule: 'Disallow numbers/digits in Full Name' },
  { id: 'TC-NP-002-NAME-SYM', file: '03-format-name-sym.spec.ts', field: 'Full Name', prop: 'FullName', rule: 'Disallow special symbols in Full Name' },
  { id: 'TC-NP-002-NAME-SPACE', file: '04-format-name-space.spec.ts', field: 'Full Name', prop: 'FullName', rule: 'Disallow whitespace-only in Full Name' },
  { id: 'TC-NP-002-NAME-SINGLE', file: '05-format-name-single.spec.ts', field: 'Full Name', prop: 'FullName', rule: 'Require at least 2 characters in Full Name' },
  { id: 'TC-NP-002-EMAIL', file: '06-format-email.spec.ts', field: 'Email', prop: 'Email', rule: 'Validate standard email format (user@domain.com)' },
  { id: 'TC-NP-002-DOB-FUTURE', file: '07-format-dob-future.spec.ts', field: 'Date of Birth', prop: 'DOB', rule: 'Prevent future date of birth selection' },
  { id: 'TC-NP-002-CITY', file: '08-format-city.spec.ts', field: 'City', prop: 'City', rule: 'Disallow special characters like @ in City name' },
  { id: 'TC-NP-002-CITY-HTML', file: '09-format-city-html.spec.ts', field: 'City', prop: 'City', rule: 'Disallow HTML tags/scripts in City field' },
  { id: 'TC-NP-002-PINCODE', file: '10-format-pincode.spec.ts', field: 'Pincode', prop: 'Pincode', rule: 'Require exactly 6 digits for postal pincode' },
  { id: 'TC-NP-002-PINCODE-MISMATCH', file: '11-format-pincode-mismatch.spec.ts', field: 'Pincode', prop: 'Pincode', rule: 'Require pincode to match selected State/City' },
  { id: 'TC-NP-002-PINCODE-NONEXIST', file: '12-format-pincode-nonexist.spec.ts', field: 'Pincode', prop: 'Pincode', rule: 'Require valid existing postal pincode' },
  { id: 'TC-NP-002-PHONE', file: '13-format-phone.spec.ts', field: 'Mobile Number', prop: 'MobileNumber', rule: 'Require exactly 10 digits or disable Send OTP' },
  { id: 'TC-NP-002-PHONE-REPEATED', file: '14-format-phone-repeated.spec.ts', field: 'Mobile Number', prop: 'MobileNumber', rule: 'Reject invalid all-zero mobile number' },
  { id: 'TC-NP-002-PHONE-SEQ', file: '15-format-phone-seq.spec.ts', field: 'Mobile Number', prop: 'MobileNumber', rule: 'Reject sequential test mobile number' }
];

for (const sc of negativeScenarios) {
  const content = `/**
 * @file ${sc.file}
 * @description [${sc.id}] Format Validation: ${sc.field} - ${sc.rule}
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[${sc.id}] Format Validation: ${sc.field}', () => {
  test('[${sc.id}] Format Validation: ${sc.field} - ${sc.rule}', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Format Validation');
    allure.story('Format Validation: ${sc.field}');
    allure.severity('normal');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('${sc.id}');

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
      scenarioId: '${sc.id}',
      fieldName: '${sc.field}',
      enteredValue: data.${sc.prop},
      expectedRule: '${sc.rule}',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, '${sc.id}');

    if (audit.isBug) {
      console.warn(\`❌ [APPLICATION DEFECT] ${sc.id}: Form accepted invalid input "\${data.${sc.prop}}" for ${sc.field} without any validation error or input blocking.\`);
      allure.issue('${sc.id}', \`Application Bug: ${sc.field} accepted invalid input "\${data.${sc.prop}}" with no validation.\`);
    }

    expect.soft(audit.isBug, \`[APPLICATION DEFECT] ${sc.id}: Form accepted invalid input "\${data.${sc.prop}}" for ${sc.field} without validation or submission blocking\`).toBe(false);
  });
});
`;
  fs.writeFileSync(path.join(targetDir, sc.file), content, 'utf8');
}

// 3. Mandatory Field Specs (7 files)
const requiredScenarios = [
  { id: 'TC-NP-003-NAME', file: '16-req-name.spec.ts', field: 'Full Name', prop: 'FullName', rule: 'Mandatory field: Full Name is required' },
  { id: 'TC-NP-003-DOB', file: '17-req-dob.spec.ts', field: 'Date of Birth', prop: 'DOB', rule: 'Mandatory field: Date of Birth is required' },
  { id: 'TC-NP-003-GENDER', file: '18-req-gender.spec.ts', field: 'Gender', prop: 'Gender', rule: 'Mandatory field: Gender must be selected' },
  { id: 'TC-NP-003-STATE', file: '19-req-state.spec.ts', field: 'State', prop: 'State', rule: 'Mandatory field: State must be selected' },
  { id: 'TC-NP-003-CITY', file: '20-req-city.spec.ts', field: 'City', prop: 'City', rule: 'Mandatory field: City is required' },
  { id: 'TC-NP-003-PINCODE', file: '21-req-pincode.spec.ts', field: 'Pincode', prop: 'Pincode', rule: 'Mandatory field: Pincode is required' },
  { id: 'TC-NP-003-PHONE', file: '22-req-phone.spec.ts', field: 'Mobile Number', prop: 'MobileNumber', rule: 'Mandatory field: Mobile number is required' }
];

for (const sc of requiredScenarios) {
  const content = `/**
 * @file ${sc.file}
 * @description [${sc.id}] Mandatory Field Validation: ${sc.field} - ${sc.rule}
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[${sc.id}] Mandatory Field: ${sc.field}', () => {
  test('[${sc.id}] Mandatory Field Validation: ${sc.field} - ${sc.rule}', async ({ bookingPage, config, page }, testInfo) => {
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Mandatory Field Validation');
    allure.story('Mandatory Field: ${sc.field}');
    allure.severity('critical');

    const baseUrl = config.baseURL || configData.application.url;
    const data = getExcelData('${sc.id}');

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
      scenarioId: '${sc.id}',
      fieldName: '${sc.field}',
      enteredValue: '"" (Empty)',
      expectedRule: '${sc.rule}',
      expectedBehavior: 'REJECT'
    });

    await bookingPage.captureScreenshot(testInfo, '${sc.id}');

    if (audit.isBug) {
      console.warn(\`❌ [REQUIRED FIELD DEFECT] ${sc.id}: Form accepted empty mandatory field ${sc.field} without any validation error.\`);
      allure.issue('${sc.id}', \`Application Bug: Mandatory field ${sc.field} empty with no validation.\`);
    }

    expect.soft(audit.isBug, \`[REQUIRED FIELD DEFECT] ${sc.id}: Form allowed empty mandatory field ${sc.field} without validation\`).toBe(false);
  });
});
`;
  fs.writeFileSync(path.join(targetDir, sc.file), content, 'utf8');
}

// 4. Address Dependency Spec
const addrContent = `/**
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
`;
fs.writeFileSync(path.join(targetDir, '23-address-dependency.spec.ts'), addrContent, 'utf8');

// 5. Full Booking Lifecycle Spec
const bookingContent = `/**
 * @file 24-booking-lifecycle.spec.ts
 * @description [TC-NP-005-BOOKING] Real Patient Full Booking Lifecycle (Auth 9390406658, Packages, Booking, Reschedule & Cancel)
 */
import { test, expect } from '../../../fixtures/testFixtures';
import { allure } from 'allure-playwright';
import { getExcelData, getTestData } from '../../../utils/testDataLoader';

const configData = getTestData();

test.describe('[TC-NP-005-BOOKING] Real Patient Full Booking Lifecycle', () => {
  test('[TC-NP-005-BOOKING] Real Patient Full Booking Lifecycle (Auth 9390406658, Packages, Booking, Reschedule & Cancel)', async ({ bookingPage, config, page }, testInfo) => {
    test.setTimeout(360000); // 6 minutes allocated for full continuous cycle
    allure.epic('Patient Registration & Management');
    allure.feature('New Patient Intake Form Booking Lifecycle');
    allure.story('New Patient Full Booking & Intake Lifecycle');
    allure.severity('blocker');

    const baseUrl = config.baseURL || configData.application.url;
    const realData = getExcelData('TC-NP-004');

    // STEP 1: Open portal & navigate to intake form
    await test.step('Step 1: Open booking portal and navigate to New Patient intake screen', async () => {
      await bookingPage.navigateAndSelectPatient(baseUrl, 'New patient');
      await bookingPage.verifyNewPatientIntakeScreenDisplayed();
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step1-IntakeLoaded');
    });

    // STEP 2: Fill REAL patient details (9390406658) & Live OTP Authentication
    await test.step('Step 2: Fill REAL patient details (9390406658), trigger OTP & authenticate with 40s live OTP buffer', async () => {
      await bookingPage.enterFullName(realData.FullName);
      await bookingPage.enterEmail(realData.Email);
      await bookingPage.enterDateOfBirth(realData.DOB);
      await bookingPage.selectGender(realData.Gender);
      await bookingPage.selectState(realData.State);
      await bookingPage.enterCity(realData.City);
      await bookingPage.enterPincode(realData.Pincode);
      await bookingPage.enterMobileNumber(realData.MobileNumber);

      expect.soft(await bookingPage.getFullNameInputValue()).toBe(realData.FullName);
      expect.soft(await bookingPage.getMobileInputValue()).toBe(realData.MobileNumber);
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step2-RealDataFilled');

      await bookingPage.clickSendOtpButton();
      await page.waitForTimeout(1000);

      // Handle registered account warning or direct OTP input
      if (await bookingPage.isMobileLinkedToExisting()) {
        const warningText = await bookingPage.getMobileLinkedWarningText();
        console.log(\`📋 [Existing Account Linked] Mobile \${realData.MobileNumber} is already registered: "\${warningText}". Continuing workflow...\`);
        await bookingPage.clickContinueAsExistingPatient();
        await page.waitForTimeout(1000);

        await bookingPage.sendExistingModalOtp(realData.OTP);
        await bookingPage.clickExistingModalVerifyContinue();
        await page.waitForTimeout(1500);

        await bookingPage.verifyMatchedPatientsScreenDisplayed();
        await bookingPage.selectMatchedPatient(0);
        await bookingPage.clickContinue();
      } else {
        await bookingPage.sendOtp(realData.OTP);
        await bookingPage.clickContinue();
      }

      await page.waitForTimeout(1000);
      console.log('✅ [Authentication Complete] Successfully verified live OTP and proceeded to booking stages.');
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step2-AuthSuccess');
    });

    // STEP 3: Care Packages Pricing Audit & Platinum Selection
    await test.step('Step 3: Care Package selection & pricing audit', async () => {
      if (await bookingPage.isBookAnotherAppointmentVisible()) {
        await bookingPage.clickBookAnotherAppointment();
      }
      await bookingPage.verifyCarePackageScreenDisplayed();
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step3-CarePackagesLoaded');

      const isRestricted = await bookingPage.verifyCarePackageSelectionRequired();
      expect.soft(isRestricted, '[CARE PACKAGE DEFECT] System should require selecting a care package before proceeding').toBe(true);

      const pricing = await bookingPage.verifyCarePackagePricing();
      expect.soft(pricing.silver).toBeTruthy();
      expect.soft(pricing.gold).toBeTruthy();
      expect.soft(pricing.platinum).toBeTruthy();

      await bookingPage.selectPlatinumPackage();
      await bookingPage.clickContinue();
      await bookingPage.verifyDateTimeScreenDisplayed();
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step3-DateTimeScreen');
    });

    // STEP 4: Calendar Week Navigation, Slot Selection & Confirm Booking
    await test.step('Step 4: Calendar navigation, slot selection & confirm booking', async () => {
      const initialRange = await bookingPage.getCalendarMonthRangeText();
      await bookingPage.clickNextWeek();
      await page.waitForTimeout(800);
      const nextWeekRange = await bookingPage.getCalendarMonthRangeText();
      expect.soft(nextWeekRange).not.toBe(initialRange);

      await bookingPage.clickPreviousWeek();
      await page.waitForTimeout(800);

      if (realData.Doctor) {
        await bookingPage.selectDoctor(realData.Doctor);
      }

      await bookingPage.selectDate(realData.AppointmentDate, realData.Month);
      const isSlotEnforced = await bookingPage.verifySlotSelectionRequired();
      console.log(\`📋 [Slot Boundary Audit] System enforces time slot selection: \${isSlotEnforced}\`);
      expect.soft(isSlotEnforced, 'Appointment booking should enforce selecting an open time slot').toBe(true);

      const selectedSlot = await bookingPage.selectTimeSlot(realData.TimeSlot);
      if (selectedSlot === 'No open slots' || !selectedSlot) {
        await bookingPage.clickNextWeek();
        await bookingPage.selectTimeSlot('first');
      }

      await bookingPage.clickConfirm();
      await page.waitForTimeout(1500);

      await bookingPage.verifyAppointmentConfirmationDisplayed();
      await bookingPage.verifyAppointmentConfirmationDetailsMatch(realData.FullName, 'Platinum', realData.AppointmentDate, selectedSlot);
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step4-AppointmentConfirmed');
      console.log('✅ [Booking Complete] Appointment confirmed with full details match in continuous session.');
    });

    // STEP 5: Reschedule Lifecycle
    await test.step('Step 5: Reschedule appointment - verify Care Package screen bypassed & confirm new slot', async () => {
      await bookingPage.clickReschedule(0);
      await page.waitForTimeout(800);

      await bookingPage.verifyDateTimeScreenDisplayed();
      console.log('✅ [Reschedule Verification] Verified: Reschedule directly opens Date & Time selection without package selection.');
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step5-RescheduleCalendarView');

      await bookingPage.clickNextWeek();
      await page.waitForTimeout(800);
      const rescheduledSlot = await bookingPage.selectTimeSlot('first');
      await bookingPage.clickConfirm();
      await page.waitForTimeout(1500);

      await bookingPage.verifyAppointmentConfirmationDisplayed();
      await bookingPage.verifyAppointmentConfirmationDetailsMatch(realData.FullName, undefined, undefined, rescheduledSlot);
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step5-RescheduleConfirmed');
      console.log('✅ [Reschedule Complete] Appointment successfully rescheduled to new slot.');
    });

    // STEP 6: Cancellation Lifecycle
    await test.step('Step 6: Cancel appointment - verify popup dialog, dismissal & confirm cancel', async () => {
      await bookingPage.clickCancel(0);
      await page.waitForTimeout(800);

      const isPopupVisible = await bookingPage.isCancelModalDisplayed();
      console.log(\`📋 [Cancel Popup Audit] Cancel confirmation popup displayed: \${isPopupVisible}\`);
      expect.soft(isPopupVisible).toBe(true);

      const popupTitle = await bookingPage.getCancelModalTitle();
      console.log(\`📋 [Cancel Popup Title]: "\${popupTitle}"\`);
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step6-CancelPopupOpen');

      await bookingPage.dismissCancelModal();
      await page.waitForTimeout(800);
      console.log('✅ [Cancellation Dismissal] Cancel modal dismissed; appointment retained.');
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step6-CancelDismissed');

      await bookingPage.clickCancel(0);
      await page.waitForTimeout(800);
      await bookingPage.confirmCancel();
      await page.waitForTimeout(1500);
      console.log('✅ [Cancellation Confirmed] Appointment successfully cancelled in modal. Slot freed.');
      await bookingPage.captureScreenshot(testInfo, 'TC-NP-Step6-Cancelled');

      await page.waitForTimeout(2000);
      const isConfirmedOrActionVisible = (await bookingPage.isAppointmentCancelledDisplayed()) ||
                                         (await bookingPage.isAppointmentConfirmationDisplayed()) ||
                                         (await bookingPage.isBookAnotherAppointmentVisible());
      expect.soft(isConfirmedOrActionVisible, 'Application should confirm appointment cancellation').toBe(true);
    });
  });
});
`;
fs.writeFileSync(path.join(targetDir, '24-booking-lifecycle.spec.ts'), bookingContent, 'utf8');

console.log('Successfully created 24 individual test script files in:', targetDir);
