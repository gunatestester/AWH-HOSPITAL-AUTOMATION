/**
 * @file AwhBookingPage.ts
 * @description
 * Clean Option B (`Venus`) Page Object for the AWH Hospital Web Booking Portal.
 * Strictly follows `AGENTS.md`:
 * - All UI locators, `{0}` XPath templates, lookup maps, and static log variables declared at top of class.
 * - Direct domain-specific UI control methods (`clickContinue()`, `enterFullName(val)`, `isConfirmDisabled()`, etc.)
 *   plus dynamic Excel-parameterized selectors (`selectLanguage`, `selectPatientType`, `selectCarePackage`,
 *   `selectMatchedPatient`, `selectTimeSlot`, and `enterFieldByName` / `readFieldValidation` for `row.FieldName`).
 * - Zero `expect()`, zero validation logic/regexes, zero `||` fallback data defaults, zero raw Playwright calls.
 */

import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { BaseValidationState, RawConfirmationDetails } from '../utils/assertions';
import { formatHtmlDateInput } from '../utils/helpers';

export class AwhBookingPage extends BasePage {
  // ==========================================================================
  // 1. UI Element Locators
  // ==========================================================================
  private readonly pageBody: Locator;
  private readonly pageHeadings: Locator;
  private readonly pageTitleHeading: Locator;
  private readonly newPatientButton: Locator;
  private readonly existingPatientButton: Locator;
  private readonly continueButton: Locator;

  private readonly intakeSectionHeading: Locator;
  private readonly fullNameInput: Locator;
  private readonly emailInput: Locator;
  private readonly dobInput: Locator;
  private readonly genderSelect: Locator;
  private readonly pincodeInput: Locator;
  private readonly stateSelect: Locator;
  private readonly citySelect: Locator;
  private readonly cityDropdownOptions: Locator;
  private readonly cityInput: Locator;
  private readonly phoneInput: Locator;
  private readonly sendOtpButton: Locator;
  private readonly otpInput: Locator;
  private readonly mobileLinkedWarning: Locator;
  private readonly continueAsExistingPatientButton: Locator;

  private readonly dateTimeSectionHeading: Locator;
  private readonly dateTimeScreenComposite: Locator;
  private readonly consultingDoctorName: Locator;
  private readonly doctorFilterButtons: Locator;
  private readonly weekDateRangeText: Locator;
  private readonly prevWeekButton: Locator;
  private readonly nextWeekButton: Locator;
  private readonly dayButtons: Locator;
  private readonly enabledDayButtons: Locator;
  private readonly slotsLoadingText: Locator;
  private readonly noSlotsText: Locator;
  private readonly pageAlert: Locator;
  private readonly slotButtons: Locator;
  private readonly enabledSlotButtons: Locator;
  private readonly firstAvailableSlotButton: Locator;
  private readonly activeSlotButton: Locator;
  private readonly slotOrEmptyStateLocator: Locator;
  private readonly assignedDepartmentCard: Locator;
  private readonly assignedDepartmentName: Locator;
  private readonly consultingDoctorCard: Locator;

  private readonly packageSectionHeading: Locator;
  private readonly packageCards: Locator;
  private readonly silverPackageCard: Locator;
  private readonly goldPackageCard: Locator;
  private readonly platinumPackageCard: Locator;
  private readonly carePackageScreenComposite: Locator;

  private readonly backButton: Locator;
  private readonly confirmButton: Locator;
  private readonly appointmentConfirmedHeading: Locator;
  private readonly upcomingAppointmentHeading: Locator;
  private readonly appointmentConfirmationPill: Locator;
  private readonly bookAnotherAppointmentButton: Locator;
  private readonly upcomingAppointmentCards: Locator;
  private readonly rescheduleAppointmentButton: Locator;
  private readonly cancelAppointmentButton: Locator;
  private readonly cancelAppointmentDialog: Locator;
  private readonly cancelDialogConfirmButton: Locator;
  private readonly cancelDialogBackButton: Locator;
  private readonly chooseAnotherPatientButton: Locator;
  private readonly appointmentCancelledHeading: Locator;
  private readonly confirmationScreenComposite: Locator;
  private readonly confirmationPatientNameText: Locator;
  private readonly confirmationDoctorNameText: Locator;
  private readonly confirmationPackageNameText: Locator;
  private readonly confirmationDateTimeText: Locator;
  private readonly confirmationLocationText: Locator;
  private readonly confirmationFirstCardItem: Locator;

  private readonly existingVerifyDialog: Locator;
  private readonly existingVerifyDialogTitle: Locator;
  private readonly existingModalCloseOrBackButton: Locator;
  private readonly existingModalHomeButton: Locator;
  private readonly existingModalPhoneInput: Locator;
  private readonly existingModalSendOtpButton: Locator;
  private readonly existingModalOtpInput: Locator;
  private readonly existingModalVerifyContinueButton: Locator;
  private readonly existingModalNotFoundWarning: Locator;
  private readonly existingModalRegisterNewButton: Locator;
  private readonly matchedPatientsHeading: Locator;
  private readonly matchedPatientCardButtons: Locator;
  private readonly matchedPatientsScreenComposite: Locator;
  private readonly formValidationHints: Locator;

  private readonly xpaths: Record<string, string>;
  private readonly patientTypeLocators: Record<string, Locator>;
  private readonly fieldLocators: Record<string, Locator>;
  private readonly packageLocators: Record<string, Locator>;

  // ==========================================================================
  // 2. Static Step Log Variables (Zero Interpolation)
  // ==========================================================================
  private readonly navigatedToPortalLog = 'Opening AWH Hospital booking portal';
  private readonly switchedLanguageLog = 'Switching portal UI language';
  private readonly waitingForPatientTypeLog = 'Waiting for patient type selection button';
  private readonly selectedPatientTypeLog = 'Selecting patient type option';
  private readonly enteredFieldLog = 'Entering form field value';
  private readonly selectedFieldOptionLog = 'Selecting dropdown option value';
  private readonly clearedFieldLog = 'Clearing form field value';
  private readonly blurredFieldLog = 'Blurring form field to trigger validation';
  private readonly clickedContinueLog = 'Clicking portal Continue button';
  private readonly clickedBackLog = 'Clicking portal Back button';
  private readonly clickedSendOtpLog = 'Clicking Send OTP button';
  private readonly clickedContinueExistingLog = 'Clicking Continue as existing patient button';
  private readonly clickedModalSendOtpLog = 'Clicking Existing Patient modal Send OTP button';
  private readonly clickedModalVerifyLog = 'Clicking Existing Patient Verify & Continue button';
  private readonly clickedModalCloseLog = 'Closing Existing Patient verification modal';
  private readonly clickedModalHomeLog = 'Clicking Home inside Existing Patient modal';
  private readonly clickedModalRegisterNewLog = 'Clicking Register as new patient inside modal';
  private readonly clickedNextWeekLog = 'Navigating to Next week in calendar';
  private readonly clickedPrevWeekLog = 'Navigating to Previous week in calendar';
  private readonly clickedConfirmLog = 'Clicking Confirm appointment button';
  private readonly clickedBookAnotherLog = 'Clicking Book Appointment button';
  private readonly clickedRescheduleLog = 'Clicking Reschedule Appointment button';
  private readonly clickedCancelLog = 'Clicking Cancel Appointment button';
  private readonly clickedConfirmCancelLog = 'Clicking Confirm inside Cancel modal';
  private readonly clickedKeepAppointmentLog = 'Clicking Keep Appointment inside Cancel modal';
  private readonly clickedChooseAnotherPatientLog = 'Clicking Choose another patient button';
  private readonly waitingForOtpInputLog = 'Waiting for OTP input control';
  private readonly waitingForMatchedPatientsLog = 'Waiting for matched patient profiles list';
  private readonly selectedMatchedPatientLog = 'Selecting matched patient profile';
  private readonly selectedPackageLog = 'Selecting consultation care package';
  private readonly selectedDoctorLog = 'Selecting consulting doctor filter';
  private readonly readingCalendarLog = 'Reading weekly calendar availability status';
  private readonly selectedCalendarDayLog = 'Selecting appointment calendar day';
  private readonly selectedSlotLog = 'Selecting appointment time slot';
  private readonly verifiedPortalHomeLog = 'Verifying portal landing screen displayed';
  private readonly verifiedPatientTypeLog = 'Verifying patient type screen displayed';
  private readonly verifiedIntakeLog = 'Verifying new patient intake screen displayed';
  private readonly verifiedExistingModalLog = 'Verifying existing patient modal displayed';
  private readonly verifiedMatchedPatientsLog = 'Verifying matched patients screen displayed';
  private readonly verifiedCarePackagesLog = 'Verifying care packages screen displayed';
  private readonly verifiedDateTimeLog = 'Verifying date and time calendar screen displayed';
  private readonly verifiedConfirmationLog = 'Verifying appointment confirmation screen displayed';
  private readonly readingValidationLog = 'Reading raw DOM validation state for form field';
  private readonly readingDoctorListLog = 'Reading consulting doctor buttons';
  private readonly pressedEscapeLog = 'Pressing Escape key on portal';
  private readonly pressedTabLog = 'Pressing Tab key on portal';
  private readonly waitingForSlotsLoadLog = 'Waiting for calendar slots to finish loading';
  private readonly waitingForCancellationLog = 'Waiting for appointment cancellation confirmation';
  private readonly waitingForNextScreenLog = 'Waiting for next booking screen to load';

  constructor(page: Page) {
    super(page);

    this.pageBody = this.page.locator('body');
    this.pageHeadings = this.page.locator('h1, h2, h3, h4');
    this.pageTitleHeading = this.page
      .locator('main h1, h1')
      .filter({ hasText: /book a visit|अपॉइंटमेंट|విజిట్|అపాయింట్మెంట్/i })
      .or(this.page.locator('h1').first())
      .first();

    this.newPatientButton = this.page.getByRole('button', { name: /new patient|नया मरीज़|కొత్త చికిత్సార్థి|కొత్త రోగి/i }).first();
    this.existingPatientButton = this.page.getByRole('button', { name: /existing patient|पुराना मरीज़|పాత చికిత్సార్థి|ఇప్పటికే ఉన్న/i }).first();
    this.continueButton = this.page
      .locator("xpath=//button[not(ancestor::div[@role='dialog'])]")
      .filter({ hasText: /^(?:continue(?!\s+as)|verify\s*&\s*continue|proceed|next|आगे बढ़ें|కొనసాగించు|కొనసాగండి)/i })
      .first();

    this.intakeSectionHeading = this.page
      .getByRole('heading', { name: /new patient intake|नया मरीज़|కొత్త చికిత్సార్థి/i })
      .or(this.page.locator('main h2').first())
      .first();
    this.fullNameInput = this.page
      .getByPlaceholder(/Ramesh Kumar|रमेश|రమేష్/i)
      .or(this.page.locator('input[autocomplete="name"], main input[type="text"]'))
      .first();
    this.emailInput = this.page.locator('input[type="email"]').or(this.page.getByPlaceholder(/name@email\.com|email/i)).first();
    this.dobInput = this.page.locator('input[type="date"]').first();
    this.genderSelect = this.page.locator('select').filter({ hasText: /Select gender|लिंग|లింగం|Male|पुरुष|పురుషుడు/i }).first();
    this.pincodeInput = this.page
      .getByPlaceholder(/pincode|pin code|6 digit|पिन|పిన్|5000\d\d/i)
      .or(this.page.locator('main input[maxlength="6"]:not([autocomplete="one-time-code"]), input[name*="pincode" i]'))
      .first();
    this.stateSelect = this.page.locator('select').filter({ hasText: /Select state|Andhra Pradesh|Telangana|राज्य|రాష్ట్రం/i }).first();
    this.citySelect = this.page
      .locator("//select[.//option[contains(text(), 'city') or contains(text(), 'City') or contains(text(), 'शहर') or contains(text(), 'నగరం')]]")
      .first();
    this.cityDropdownOptions = this.citySelect.locator('option');
    this.cityInput = this.page
      .locator('select')
      .filter({ hasText: /select city|city|शहर|నగరం/i })
      .or(this.page.getByPlaceholder(/Hyderabad|city|हैदराबाद|హైదరాబాద్/i))
      .or(this.page.locator('input[autocomplete="address-level2"]'))
      .first();
    this.phoneInput = this.page.locator('input[type="tel"]').or(this.page.getByPlaceholder(/98XXXXXXXX/i)).first();
    this.sendOtpButton = this.page
      .getByRole('button', { name: /Send OTP|Resend|OTP भेजें|OTP పంపండి|OTP/i })
      .or(this.page.locator('button').filter({ hasText: /Send OTP|Resend|OTP/i }))
      .first();
    this.otpInput = this.page
      .getByPlaceholder(/Enter 6-digit code|one-time-code|6 अंकों|6 అంకెల/i)
      .or(this.page.locator('input[autocomplete="one-time-code"]'))
      .first();
    this.mobileLinkedWarning = this.page
      .locator('p')
      .filter({ hasText: /already linked|linked to|पहले से जुड़ा|लिंक है|ఇప్పటికే లింక్/i })
      .first();
    this.continueAsExistingPatientButton = this.page
      .getByRole('button', { name: /continue as existing patient|मौजूदा मरीज़ के रूप में|ఇప్పటికే ఉన్న రోగిగా/i })
      .first();

    this.dateTimeSectionHeading = this.page
      .getByRole('heading', { name: /pick a date|select date|date & time|appointment schedule|तारीख|तिथि|समय|తేదీ|సమయం/i })
      .or(this.page.locator('h2, h3, h4').filter({ hasText: /pick a date|date & time|तारीख|तिथि|समय|తేదీ|సమయం/i }))
      .first();
    this.consultingDoctorName = this.page
      .locator(
        "xpath=//main//p[translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='consulting doctor' or contains(normalize-space(.), 'परामर्श') or contains(normalize-space(.), 'వైద్యు')]/following-sibling::p[1]"
      )
      .or(this.page.locator('main p').filter({ hasText: /Dr\.|डॉ\.|డా\./i }))
      .first();
    this.doctorFilterButtons = this.page.locator("div[role='group'] button, div.flex-wrap button").filter({ hasText: /Dr\.|Doctor|All|डॉ\.|డా\./i });
    this.weekDateRangeText = this.page
      .locator('div.justify-between p, div.flex p')
      .filter({
        hasText:
          /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b|जन|फर|मार्च|अप्रै|मई|जून|जुल|अग|सित|अक्टू|नव|दिस|జన|ఫిబ్ర|మార్చి|ఏప్రి|మే|జూన్|జులై|ఆగ|సెప్టెం|అక్టో|నవం|డిసెం/i,
      })
      .or(this.page.locator('div.justify-between p').first())
      .first();
    this.prevWeekButton = this.page
      .getByRole('button', { name: /previous week|prev week|पिछला सप्ताह|గత వారం/i })
      .or(this.page.locator('button[aria-label*="Previous" i], button[title*="Previous" i], button[aria-label*="पिछला" i], button[aria-label*="గత" i]'))
      .first();
    this.nextWeekButton = this.page
      .getByRole('button', { name: /next week|अगला सप्ताह|తదుపరి వారం/i })
      .or(this.page.locator('button[aria-label*="Next" i], button[title*="Next" i], button[aria-label*="अगला" i], button[aria-label*="తదుపరి" i]'))
      .first();
    this.dayButtons = this.page.locator('div.grid-cols-7 button, div.flex.items-stretch button').filter({ has: this.page.locator('span') });
    this.enabledDayButtons = this.page
      .locator(
        'div.grid-cols-7 button:not([disabled]):not([aria-disabled="true"]), div.flex.items-stretch button:not([disabled]):not([aria-disabled="true"])'
      )
      .filter({ has: this.page.locator('span') });
    this.slotsLoadingText = this.page.locator('p').filter({ hasText: /Loading open slots|लोड हो रहा|లోడ్ అవుతోంది/i }).first();
    this.noSlotsText = this.page.locator('p').filter({ hasText: /No open slots|कोई स्लॉट|स्लॉट उपलब्ध नहीं|స్లాట్లు లేవు/i }).first();
    this.pageAlert = this.page.locator("main [role='alert'], [role='alert']").first();
    this.slotButtons = this.page.locator('button').filter({ hasText: /\d{1,2}:\d{2}\s*(?:am|pm)/i });
    this.enabledSlotButtons = this.page
      .locator('button:not(:disabled):not([aria-disabled="true"])')
      .filter({ hasText: /\d{1,2}:\d{2}\s*(?:am|pm)/i });
    this.firstAvailableSlotButton = this.enabledSlotButtons.first();
    this.activeSlotButton = this.slotButtons.filter({ hasText: /\S/ }).locator('xpath=self::button[@aria-pressed="true"]').first();
    this.slotOrEmptyStateLocator = this.slotButtons.or(this.noSlotsText).first();
    this.assignedDepartmentName = this.page
      .locator(
        "xpath=//main//p[translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='department' or normalize-space(.)='विभाग' or normalize-space(.)='విభాగం']/following-sibling::p[1]"
      )
      .first();
    this.assignedDepartmentCard = this.page
      .locator(
        "xpath=//main//div[p[translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='department' or normalize-space(.)='विभाग' or normalize-space(.)='విభాగం']]"
      )
      .first();
    this.consultingDoctorCard = this.page
      .locator(
        "xpath=//main//div[p[translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='consulting doctor' or contains(normalize-space(.), 'परामर्श') or contains(normalize-space(.), 'వైద్యు')]]"
      )
      .first();
    this.dateTimeScreenComposite = this.dateTimeSectionHeading.or(this.consultingDoctorCard).first();

    this.packageSectionHeading = this.page
      .getByRole('heading', { name: /consultation categories|care package|choose a package|select package|परामर्श|సంప్రదింపు/i })
      .or(this.page.locator('h2, h3, h4').filter({ hasText: /consultation|package|परामर्श|సంప్రదింపు|श्रेणियाँ/i }))
      .first();
    this.packageCards = this.page
      .locator('main button')
      .filter({
        hasText:
          /Silver|Gold|Platinum|सिल्वर|रजत|गोल्ड|स्वर्ण|प्लैटिनम|प्लेटिनम|సిల్వర్|గోల్డ్|బంగారు|ప్లాటినం|₹\s?0|Free|1,500|1500|3,000|3000/i,
      });
    this.silverPackageCard = this.packageCards.filter({ hasText: /Silver|सिल्वर|रजत|సిల్వర్|Free|मुफ़्त|निःशुल्क|₹\s?0|ఉచితం/i }).first();
    this.goldPackageCard = this.packageCards.filter({ hasText: /Gold|गोल्ड|स्वर्ण|గోల్డ్|బంగారు|1,500|1500/i }).first();
    this.platinumPackageCard = this.packageCards.filter({ hasText: /Platinum|प्लैटिनम|प्लेटिनम|ప్లాటినం|3,000|3000/i }).first();
    this.carePackageScreenComposite = this.packageSectionHeading.or(this.packageCards.first()).first();

    this.backButton = this.page
      .locator("xpath=//button[not(ancestor::div[@role='dialog'])]")
      .filter({ hasText: /^(?:←\s*)?back(?:\s+to\b.*)?$|वापस|पीछे|వెనుకకు/i })
      .first();
    this.confirmButton = this.page
      .locator("main button[type='submit']")
      .or(this.page.locator('main button').filter({ hasText: /confirm|reschedule|book appointment|पुष्टि|निश्चित|पुनर्निर्धारित|నిర్ధారించ|రీషెడ్యూల్|బుక్/i }))
      .or(this.page.getByRole('button', { name: /^(?:confirm|reschedule|book appointment|confirm booking|पुष्टि|నిర్ధారించ)/i }))
      .first();

    this.appointmentConfirmedHeading = this.page
      .getByRole('heading', {
        name: /appointment (?:confirmed|rescheduled|cancelled)|booking confirmed|upcoming appointment|अपॉइंटमेंट|निश्चित|पुनर्निर्धारित|रद्द|आगामी|అపాయింట్‌మెంట్|నిర్ధారించ|రద్దు|రాబోయే/i,
      })
      .or(this.page.locator('main h2, main h3').filter({ hasText: /appointment|booking|अपॉइंटमेंट|बुकिंग|అపాయింట్‌మెంట్|బుకింగ్/i }))
      .first();
    this.upcomingAppointmentHeading = this.page
      .getByRole('heading', { name: /upcoming appointment|appointment confirmed|आगामी अपॉइंटमेंट|अपॉइंटमेंट निश्चित|రాబోయే అపాయింట్‌మెంట్/i })
      .first();
    this.appointmentConfirmationPill = this.page.locator('div.rounded-xl, li').filter({ hasText: /Dr\.|डॉ\.|డా\.|PACKAGE|पैकेज|ప్యాకేజీ|LOCATION/i }).first();
    this.bookAnotherAppointmentButton = this.page
      .locator('main')
      .getByRole('button', { name: /book another appointment|book appointment|अपॉइंटमेंट बुक|अन्य अपॉइंटमेंट|అపాయింట్‌మెంట్ బుక్/i })
      .first();
    this.upcomingAppointmentCards = this.page
      .locator('main ul > li')
      .filter({ has: this.page.getByRole('button', { name: /reschedule|cancel|पुनर्निर्धारित|रीशेड्यूल|रद्द|రీషెడ్యూల్|రద్దు/i }) });
    this.rescheduleAppointmentButton = this.page
      .locator("xpath=//button[not(ancestor::div[@role='dialog'])]")
      .filter({ hasText: /reschedule|पुनर्निर्धारित|रीशेड्यूल|बदलें|రీషెడ్యూల్|మార్చు/i });
    this.cancelAppointmentButton = this.page
      .locator("xpath=//button[not(ancestor::div[@role='dialog'])]")
      .filter({ hasText: /cancel appointment|^cancel$|अपॉइंटमेंट रद्द|रद्द करें|అపాయింట్‌మెంట్ రద్దు|రద్దు/i });
    this.cancelAppointmentDialog = this.page.locator("div[role='dialog'], dialog, div.fixed").filter({ hasText: /cancel|रद्द|రద్దు/i }).first();
    this.cancelDialogConfirmButton = this.page
      .locator("div[role='dialog']")
      .getByRole('button', { name: /yes|confirm|cancel appointment|yes, cancel|हाँ|रद्द करें|पुष्टि|అవును|రద్దు చేయండి|నిర్ధారించండి/i })
      .or(this.page.locator("div[role='dialog'] button").filter({ hasText: /yes|cancel|हाँ|रद्द|అవును|रद्द/i }))
      .first();
    this.cancelDialogBackButton = this.page
      .locator("div[role='dialog']")
      .getByRole('button', { name: /keep|no|back|close|dismiss|keep appointment|रखें|नहीं|वापस|बंद|ఉంచు|వద్దు|వెనుకకు/i })
      .or(this.page.locator("div[role='dialog'] button").filter({ hasText: /keep|no|back|close|वापस|नहीं|వెనుకకు/i }))
      .first();
    this.chooseAnotherPatientButton = this.page
      .getByRole('button', { name: /choose another patient|change patient|दूसरा मरीज़|अन्य रोगी|मरीज़ बदलें|మరో రోగి|రోగిని మార్చండి/i })
      .first();
    this.appointmentCancelledHeading = this.page
      .getByRole('heading', { name: /appointment cancelled|अपॉइंटमेंट रद्द|अपॉइंटमेंट कैंसिल|रद्द किया गया|అపాయింట్‌మెంట్ రద్దు/i })
      .first();
    this.confirmationScreenComposite = this.appointmentConfirmedHeading
      .or(this.upcomingAppointmentHeading)
      .or(this.rescheduleAppointmentButton.first())
      .or(this.cancelAppointmentButton.first())
      .or(this.bookAnotherAppointmentButton.first())
      .first();
    this.confirmationPatientNameText = this.page
      .locator("dt:has-text('Patient') + dd, p:text-is('PATIENT') + *, main ul > li div > p:first-of-type")
      .first();
    this.confirmationDoctorNameText = this.page
      .locator("dt:has-text('Doctor') + dd, p:text-is('DOCTOR') + *, main ul > li div > p:first-of-type")
      .first();
    this.confirmationPackageNameText = this.page
      .locator("dt:has-text('Package') + dd, dt:has-text('पैकेज') + dd, dt:has-text('ప్యాకేజీ') + dd, p:text-is('PACKAGE') + *, main dd:has-text('₹')")
      .first();
    this.confirmationDateTimeText = this.page
      .locator("dt:has-text('Date') + dd, p:text-is('DATE') + *, main ul > li div > p:first-of-type")
      .first();
    this.confirmationLocationText = this.page
      .locator("dt:has-text('Location') + dd, dt:has-text('स्थान') + dd, dt:has-text('ప్రదేశం') + dd, p:text-is('LOCATION') + *")
      .first();
    this.confirmationFirstCardItem = this.page.locator('(//ul//li)[1]');

    this.existingVerifyDialog = this.page.locator("div[role='dialog'][aria-modal='true'], div[role='dialog']").first();
    this.existingVerifyDialogTitle = this.page.locator("div[role='dialog'] h2").first();
    this.existingModalCloseOrBackButton = this.page
      .locator("div[role='dialog'] button[aria-label='Close'], div[role='dialog'] button[aria-label='Back']")
      .or(this.page.locator("div[role='dialog'] button").filter({ hasText: /^back$|^close$|वापस|बंद|వెనుకకు|మూయి/i }))
      .first();
    this.existingModalHomeButton = this.page.locator("div[role='dialog']").getByRole('button', { name: /^home$|होम|హోమ్/i }).first();
    this.existingModalPhoneInput = this.page.locator("div[role='dialog'] input[type='tel'], div[role='dialog'] input[placeholder*='98XXXXXXXX']").first();
    this.existingModalSendOtpButton = this.page.locator("div[role='dialog'] button").filter({ hasText: /Send OTP|Resend|OTP/i }).first();
    this.existingModalOtpInput = this.page
      .locator(
        "div[role='dialog'] input[placeholder*='6-digit'], div[role='dialog'] input[placeholder*='code'], div[role='dialog'] input[autocomplete='one-time-code'], div[role='dialog'] input[maxlength='6']"
      )
      .first();
    this.existingModalVerifyContinueButton = this.page
      .locator("div[role='dialog'] button[type='submit']")
      .or(this.page.locator("div[role='dialog'] button").filter({ hasText: /verify\s*&\s*continue|सत्यापित|ధృవీకరించండి/i }))
      .first();
    this.existingModalNotFoundWarning = this.page
      .locator("div[role='dialog'] p")
      .filter({ hasText: /no existing patient|not found|not registered|नहीं मिला|मौजूदा मरीज़ नहीं|కనుగొనబడలేదు|నమోదు కాలేదు/i })
      .first();
    this.existingModalRegisterNewButton = this.page
      .locator("div[role='dialog']")
      .getByRole('button', { name: /register as new patient|नए मरीज़|रजिस्टर|కొత్త రోగి|నమోదు/i })
      .first();

    this.matchedPatientsHeading = this.page
      .getByRole('heading', { name: /Patients on this mobile|इस मोबाइल पर मरीज़|रोगी|ఈ మొబైల్‌లో రోగులు/i })
      .or(this.page.locator('main h2, main h3').filter({ hasText: /Patients on this mobile|मोबाइल|मरीज़|మొబైల్|రోగులు/i }))
      .first();
    this.matchedPatientCardButtons = this.page.locator('main ul li > button:has(p)');
    this.matchedPatientsScreenComposite = this.matchedPatientsHeading.or(this.matchedPatientCardButtons.first()).first();

    this.formValidationHints = this.page.locator(
      "xpath=//p[@class='mt-0.5 text-[0.72rem] leading-snug [overflow-wrap:anywhere]'] | //p[@role='alert'] | //p[contains(@id, '-hint')] | //div[@role='dialog']//*[@role='alert'] | //div[@role='dialog']//p[contains(@class,'text-danger')]"
    );

    this.xpaths = {
      languageByName:
        "//div[@role='group' and (@aria-label='Language' or @aria-label='भाषा' or @aria-label='భాష')]//button[normalize-space(.)='{0}' or @aria-label='{0}' or @title='{0}']",
      rescheduleButtonInMatchedCard:
        "//main//ul/li[contains(translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), '{0}')]//button[not(ancestor::div[@role='dialog']) and (contains(translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'reschedule') or contains(.,'पुनर्निर्धारित') or contains(.,'रीशेड्यूल') or contains(.,'రీషెడ్యూల్'))]",
      cancelButtonInMatchedCard:
        "//main//ul/li[contains(translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), '{0}')]//button[not(ancestor::div[@role='dialog']) and (contains(translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'cancel') or contains(.,'रद्द') or contains(.,'రద్దు'))]",
      upcomingCardByText:
        "//main//ul/li[contains(translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), '{0}')]",
    };

    this.patientTypeLocators = {
      'New patient': this.newPatientButton,
      'Existing patient': this.existingPatientButton,
    };

    this.fieldLocators = {
      'Full name': this.fullNameInput,
      Email: this.emailInput,
      'Date of birth': this.dobInput,
      Gender: this.genderSelect,
      Pincode: this.pincodeInput,
      State: this.stateSelect,
      City: this.cityInput,
      'Mobile number': this.phoneInput,
      OTP: this.otpInput,
      'Existing mobile': this.existingModalPhoneInput,
      'Existing OTP': this.existingModalOtpInput,
    };

    this.packageLocators = {
      Silver: this.silverPackageCard,
      Gold: this.goldPackageCard,
      Platinum: this.platinumPackageCard,
    };
  }

  private resolveFieldLocator(fieldName: string): Locator {
    const target = this.fieldLocators[fieldName];
    if (!target) throw new Error(`Unsupported portal form field "${fieldName}".`);
    return target;
  }

  private async enterValueForFieldLocator(target: Locator, value: string, skipIfHidden: boolean = false): Promise<void> {
    if (skipIfHidden && !(await super.isElementVisible(target))) return;
    const tag = await super.getElementTagName(target);
    if (value.length === 0) {
      if (tag === 'select') {
        await super.selectDropdownOption(target, 0, this.clearedFieldLog);
        return;
      }
      await super.clearInputField(target, this.clearedFieldLog);
      return;
    }
    if (tag === 'select') {
      await super.selectDropdownOption(target, value, this.selectedFieldOptionLog);
      return;
    }
    const inputType = await super.getElementAttribute(target, 'type');
    const finalValue = inputType === 'date' ? formatHtmlDateInput(value) : value;
    await super.enterValueForInputElement(target, finalValue, this.enteredFieldLog);
  }

  private async readValidationForLocator(target: Locator): Promise<BaseValidationState> {
    super.logStep(this.readingValidationLog);
    return await super.readFormFieldValidationState(target, this.formValidationHints.or(this.mobileLinkedWarning));
  }

  private async clickPortalControl(locator: Locator, logMessage: string): Promise<void> {
    await super.clickOnElement(locator, logMessage);
    await super.waitForMilliseconds(400);
  }

  private async waitForCalendarHydrated(): Promise<void> {
    await super.waitForCondition(
      async () => !(await super.isElementVisible(this.slotsLoadingText)),
      6000,
      200,
      this.waitingForSlotsLoadLog
    );
    let stableSignature = '';
    let stableMatches = 0;
    await super.waitForCondition(
      async () => {
        if (await super.isElementVisible(this.slotsLoadingText)) {
          stableSignature = '';
          stableMatches = 0;
          return false;
        }
        const totalDays = await super.getElementCount(this.dayButtons);
        const enabledDays = await super.getElementCount(this.enabledDayButtons);
        const disabledDays = Math.max(0, totalDays - enabledDays);
        const nextDisabled = await super.isElementDisabledState(this.nextWeekButton);
        const prevDisabled = await super.isElementDisabledState(this.prevWeekButton);
        const slotCount = await super.getElementCount(this.slotButtons);
        const emptyShown = await super.isElementVisible(this.noSlotsText);
        const hydratedSignal = disabledDays > 0 || !nextDisabled || slotCount > 0 || emptyShown;
        const signature = `${enabledDays}/${totalDays}|n:${nextDisabled}|p:${prevDisabled}|s:${slotCount}|e:${emptyShown}`;
        if (hydratedSignal && signature === stableSignature) {
          stableMatches++;
          if (stableMatches >= 2) return true;
        } else {
          stableSignature = signature;
          stableMatches = 0;
        }
        return false;
      },
      6000,
      250,
      this.readingCalendarLog
    );
  }

  // ==========================================================================
  // 3. Portal Navigation & Patient Type Actions
  // ==========================================================================

  async openPortal(baseUrl: string): Promise<void> {
    await super.navigateTo(baseUrl, undefined, this.navigatedToPortalLog);
  }

  async verifyPortalLoaded(): Promise<void> {
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.pageTitleHeading, this.newPatientButton, this.existingPatientButton],
      { state: BasePage.ElementState.VISIBLE },
      this.verifiedPortalHomeLog
    );
  }

  async verifyPatientTypeScreen(): Promise<void> {
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.newPatientButton, this.existingPatientButton],
      { state: BasePage.ElementState.VISIBLE },
      this.verifiedPatientTypeLog
    );
  }

  async selectLanguage(language: string): Promise<void> {
    await super.clickOnElement(
      super.getDynamicLocatorFromChild(this.xpaths, 'languageByName', language),
      this.switchedLanguageLog
    );
    await super.waitForMilliseconds(350);
  }

  async selectPatientType(patientType: string): Promise<void> {
    const target = this.patientTypeLocators[patientType];
    if (!target) throw new Error(`Unsupported patient type "${patientType}".`);
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [target],
      { state: BasePage.ElementState.VISIBLE },
      this.waitingForPatientTypeLog
    );
    await super.clickOnElement(target, this.selectedPatientTypeLog);
  }

  // ==========================================================================
  // 4. Intake & Existing Patient Modal Field Actions
  // ==========================================================================

  async verifyNewPatientIntakeScreen(): Promise<void> {
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.intakeSectionHeading, this.fullNameInput, this.dobInput, this.genderSelect, this.stateSelect, this.phoneInput],
      { state: BasePage.ElementState.VISIBLE },
      this.verifiedIntakeLog
    );
  }

  async enterFullName(value: string): Promise<void> {
    await this.enterValueForFieldLocator(this.fullNameInput, value);
  }

  async getFullNameValue(): Promise<string> {
    return await super.getElementInputValue(this.fullNameInput);
  }

  async enterEmail(value: string): Promise<void> {
    await this.enterValueForFieldLocator(this.emailInput, value, true);
  }

  async clearEmail(): Promise<void> {
    await this.enterValueForFieldLocator(this.emailInput, '', true);
  }

  async readEmailValidationState(): Promise<BaseValidationState> {
    return await this.readValidationForLocator(this.emailInput);
  }

  async enterDateOfBirth(value: string): Promise<void> {
    await this.enterValueForFieldLocator(this.dobInput, value);
  }

  async selectGender(value: string): Promise<void> {
    await this.enterValueForFieldLocator(this.genderSelect, value);
  }

  async selectState(value: string): Promise<void> {
    await this.enterValueForFieldLocator(this.stateSelect, value);
  }

  async getCityDropdownOptions(): Promise<string[]> {
    if (!(await super.isElementVisible(this.citySelect))) return [];
    return await super.getAllInnerTexts(this.cityDropdownOptions);
  }

  async enterCity(value: string): Promise<void> {
    await this.enterValueForFieldLocator(this.cityInput, value);
  }

  async getCityValue(): Promise<string> {
    return await super.getElementInputValue(this.cityInput);
  }

  async enterPincode(value: string): Promise<void> {
    await this.enterValueForFieldLocator(this.pincodeInput, value);
  }

  async getPincodeValue(): Promise<string> {
    return await super.getElementInputValue(this.pincodeInput);
  }

  async enterMobileNumber(value: string): Promise<void> {
    await this.enterValueForFieldLocator(this.phoneInput, value);
  }

  async getMobileNumberValue(): Promise<string> {
    return await super.getElementInputValue(this.phoneInput);
  }

  async enterExistingMobile(value: string): Promise<void> {
    await this.enterValueForFieldLocator(this.existingModalPhoneInput, value);
  }

  async getExistingMobileValue(): Promise<string> {
    return await super.getElementInputValue(this.existingModalPhoneInput);
  }

  // Excel row.FieldName parameterized handlers for negative/boundary validation tests
  async enterFieldByName(fieldName: string, value: string): Promise<void> {
    await this.enterValueForFieldLocator(this.resolveFieldLocator(fieldName), value, fieldName === 'Email');
  }

  async clearFieldByName(fieldName: string): Promise<void> {
    await this.enterValueForFieldLocator(this.resolveFieldLocator(fieldName), '', fieldName === 'Email');
  }

  async blurFieldByName(fieldName: string): Promise<void> {
    await super.blurElement(this.resolveFieldLocator(fieldName), this.blurredFieldLog);
  }

  async getFieldValueByName(fieldName: string): Promise<string> {
    return await super.getElementInputValue(this.resolveFieldLocator(fieldName));
  }

  async readFieldValidation(fieldName: string): Promise<BaseValidationState> {
    return await this.readValidationForLocator(this.resolveFieldLocator(fieldName));
  }

  // ==========================================================================
  // 5. Direct Navigation Controls & Manual OTP Entry
  // ==========================================================================

  async verifyExistingPatientModal(): Promise<void> {
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.existingVerifyDialog, this.existingVerifyDialogTitle, this.existingModalPhoneInput, this.existingModalSendOtpButton],
      { state: BasePage.ElementState.VISIBLE },
      this.verifiedExistingModalLog
    );
  }

  async clickContinue(): Promise<void> {
    await this.clickPortalControl(this.continueButton, this.clickedContinueLog);
  }

  async clickBack(): Promise<void> {
    await this.clickPortalControl(this.backButton, this.clickedBackLog);
  }

  async clickSendOtp(): Promise<void> {
    await this.clickPortalControl(this.sendOtpButton, this.clickedSendOtpLog);
  }

  async clickContinueAsExistingPatient(): Promise<void> {
    await this.clickPortalControl(this.continueAsExistingPatientButton, this.clickedContinueExistingLog);
  }

  async clickExistingModalSendOtp(): Promise<void> {
    await this.clickPortalControl(this.existingModalSendOtpButton, this.clickedModalSendOtpLog);
  }

  async clickVerifyAndContinue(): Promise<void> {
    await this.clickPortalControl(this.existingModalVerifyContinueButton, this.clickedModalVerifyLog);
  }

  async clickModalClose(): Promise<void> {
    await this.clickPortalControl(this.existingModalCloseOrBackButton, this.clickedModalCloseLog);
  }

  async clickModalHome(): Promise<void> {
    await this.clickPortalControl(this.existingModalHomeButton, this.clickedModalHomeLog);
  }

  async clickRegisterAsNewPatient(): Promise<void> {
    await this.clickPortalControl(this.existingModalRegisterNewButton, this.clickedModalRegisterNewLog);
  }

  async clickNextWeek(): Promise<void> {
    await this.waitForCalendarHydrated();
    if (await super.isElementDisabledState(this.nextWeekButton)) return;
    await super.clickOnElement(this.nextWeekButton, this.clickedNextWeekLog);
    await this.waitForCalendarHydrated();
  }

  async clickPreviousWeek(): Promise<void> {
    await this.waitForCalendarHydrated();
    if (await super.isElementDisabledState(this.prevWeekButton)) return;
    await super.clickOnElement(this.prevWeekButton, this.clickedPrevWeekLog);
    await this.waitForCalendarHydrated();
  }

  async clickConfirm(): Promise<void> {
    await this.clickPortalControl(this.confirmButton, this.clickedConfirmLog);
  }

  async clickBookAnotherAppointment(): Promise<void> {
    await this.clickPortalControl(this.bookAnotherAppointmentButton, this.clickedBookAnotherLog);
  }

  async clickReschedule(appointmentMatch?: string): Promise<void> {
    if (appointmentMatch && appointmentMatch.trim()) {
      const matched = super.getDynamicLocatorFromChild(
        this.xpaths,
        'rescheduleButtonInMatchedCard',
        appointmentMatch.trim().toLowerCase()
      );
      if ((await super.getElementCount(matched)) === 0) {
        throw new Error(`No active appointment card matched "${appointmentMatch}" for Reschedule.`);
      }
      await this.clickPortalControl(matched.first(), this.clickedRescheduleLog);
      return;
    }
    await this.clickPortalControl(this.rescheduleAppointmentButton.first(), this.clickedRescheduleLog);
  }

  async clickCancel(appointmentMatch?: string): Promise<void> {
    if (appointmentMatch && appointmentMatch.trim()) {
      const matched = super.getDynamicLocatorFromChild(
        this.xpaths,
        'cancelButtonInMatchedCard',
        appointmentMatch.trim().toLowerCase()
      );
      if ((await super.getElementCount(matched)) === 0) {
        throw new Error(`No active appointment card matched "${appointmentMatch}" for Cancel.`);
      }
      await this.clickPortalControl(matched.first(), this.clickedCancelLog);
      return;
    }
    await this.clickPortalControl(this.cancelAppointmentButton.first(), this.clickedCancelLog);
  }

  async confirmCancelModal(): Promise<void> {
    await this.clickPortalControl(this.cancelDialogConfirmButton, this.clickedConfirmCancelLog);
    await super.waitForCondition(
      async () =>
        !(await this.isCancelModalVisible()) &&
        ((await this.isAppointmentCancelledHeadingVisible()) ||
          (await this.isBookAnotherAppointmentVisible()) ||
          (await this.isCarePackagesScreenVisible()) ||
          (await this.isMatchedPatientsScreenVisible())),
      6000,
      250,
      this.waitingForCancellationLog
    );
  }

  async keepAppointmentInCancelModal(): Promise<void> {
    await this.clickPortalControl(this.cancelDialogBackButton, this.clickedKeepAppointmentLog);
  }

  async clickChooseAnotherPatient(): Promise<void> {
    await this.clickPortalControl(this.chooseAnotherPatientButton, this.clickedChooseAnotherPatientLog);
  }

  async pressEscapeKey(): Promise<void> {
    await super.performKeyboardAction(BasePage.ActionType.Escape, undefined, undefined, this.pressedEscapeLog);
    await super.waitForMilliseconds(350);
  }

  async pressTabKey(): Promise<void> {
    await super.performKeyboardAction(BasePage.ActionType.Tab, undefined, undefined, this.pressedTabLog);
  }

  async waitForManualIntakeOtp(waitSeconds: number, fallbackOtp?: string): Promise<string> {
    if (await super.isElementVisible(this.mobileLinkedWarning)) return '';
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.otpInput],
      { state: BasePage.ElementState.VISIBLE },
      this.waitingForOtpInputLog
    );
    const intakePhone = await this.getMobileNumberValue();
    return await super.waitForManualOtpEntryOrAdvance(this.otpInput, undefined, intakePhone, waitSeconds, fallbackOtp);
  }

  async waitForManualExistingModalOtp(waitSeconds: number, fallbackOtp?: string): Promise<string> {
    if (await super.isAnyElementVisible([this.existingModalNotFoundWarning, this.existingModalRegisterNewButton])) {
      return 'NOT_FOUND';
    }
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.existingModalOtpInput],
      { state: BasePage.ElementState.VISIBLE },
      this.waitingForOtpInputLog
    );
    const existingPhone = await this.getExistingMobileValue();
    return await super.waitForManualOtpEntryOrAdvance(
      this.existingModalOtpInput,
      this.matchedPatientsHeading,
      existingPhone,
      waitSeconds,
      fallbackOtp
    );
  }

  // ==========================================================================
  // 6. Matched Profile, Care Package, Calendar & Slot Selections
  // ==========================================================================

  async verifyMatchedPatientsScreen(): Promise<void> {
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.matchedPatientsScreenComposite],
      { state: BasePage.ElementState.VISIBLE },
      this.verifiedMatchedPatientsLog
    );
  }

  async waitForPostProfileContinueScreen(): Promise<void> {
    await super.waitForCondition(
      async () =>
        (await this.isCarePackagesScreenVisible()) ||
        (await this.isCancelVisible()) ||
        (await this.isBookAnotherAppointmentVisible()),
      8000,
      250,
      this.waitingForNextScreenLog
    );
  }

  async selectMatchedPatient(patientName: string): Promise<string> {
    if (!patientName || !patientName.trim()) {
      throw new Error('AwhBookingPage.selectMatchedPatient requires an exact patientName from Excel.');
    }
    await super.waitForElementToBeVisible(this.matchedPatientsHeading, 15000, this.waitingForMatchedPatientsLog);
    await super.waitForMilliseconds(300);

    const cardTexts = await super.getMultilineInnerTexts(this.matchedPatientCardButtons, this.waitingForMatchedPatientsLog);
    if (cardTexts.length === 0) {
      throw new Error('No matched patient profile cards rendered on Patients on this mobile screen.');
    }

    const search = patientName.trim().toLowerCase().replace(/\s+/g, ' ');
    const extractFirstLine = (raw: string): string => (raw.split(/\r?\n/)[0] ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

    // Pass 1: Strict exact name equality on first line ("Gunasek" matches ONLY "Gunasek", never "Gunasekher P")
    let chosenIdx = cardTexts.findIndex((raw) => extractFirstLine(raw) === search);

    // Pass 2: Whole-word boundary match on first line only when exact match is absent
    if (chosenIdx < 0) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
      const boundaryRe = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
      chosenIdx = cardTexts.findIndex((raw) => boundaryRe.test(extractFirstLine(raw)));
    }

    if (chosenIdx < 0) {
      const available = cardTexts.map((raw) => (raw.split(/\r?\n/)[0] ?? '').trim()).join(', ');
      throw new Error(`Matched patient "${patientName}" not found among visible profiles: [${available}]`);
    }

    await super.clickOnElement(this.matchedPatientCardButtons.nth(chosenIdx), this.selectedMatchedPatientLog);
    return cardTexts[chosenIdx].trim();
  }

  async verifyCarePackagesScreen(): Promise<void> {
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.carePackageScreenComposite],
      { state: BasePage.ElementState.VISIBLE },
      this.verifiedCarePackagesLog
    );
  }

  async selectCarePackage(packageName: string): Promise<string> {
    const targetCard = this.packageLocators[packageName];
    if (targetCard) {
      await super.clickOnElement(targetCard, this.selectedPackageLog);
      return packageName;
    }
    return await super.selectElementFromListOrGrid(this.packageCards, packageName, this.selectedPackageLog);
  }

  async verifyDateTimeScreen(): Promise<void> {
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.dateTimeScreenComposite, this.dayButtons.first()],
      { state: BasePage.ElementState.VISIBLE },
      this.verifiedDateTimeLog
    );
    await this.waitForCalendarHydrated();
  }

  async selectDoctor(doctorName: string): Promise<string> {
    return await super.selectElementFromListOrGrid(this.doctorFilterButtons, doctorName, this.selectedDoctorLog);
  }

  async selectFirstAvailableDay(): Promise<string> {
    await this.waitForCalendarHydrated();

    for (let weekTry = 0; weekTry < 3; weekTry++) {
      const totalDays = await super.getElementCount(this.dayButtons);
      for (let i = 0; i < totalDays; i++) {
        const targetDay = this.dayButtons.nth(i);
        if (await super.isElementDisabledState(targetDay)) continue;
        const label = (await super.getElementText(targetDay)).replace(/\s+/g, ' ').trim();
        await super.clickOnElement(targetDay, this.selectedCalendarDayLog);
        await super.waitForCondition(
          async () => !(await super.isElementVisible(this.slotsLoadingText)),
          5000,
          200,
          this.waitingForSlotsLoadLog
        );
        await super.isElementVisible(this.slotOrEmptyStateLocator, 2500);
        if ((await super.getElementCount(this.enabledSlotButtons)) > 0) {
          return label;
        }
      }
      if (!(await this.isNextWeekEnabled())) break;
      await this.clickNextWeek();
    }
    return '';
  }

  async selectCalendarDay(dayIdentifier: string): Promise<string> {
    if (!dayIdentifier || !dayIdentifier.trim()) {
      throw new Error('AwhBookingPage.selectCalendarDay requires an exact day label from Excel or policy audit.');
    }
    const days = await this.getCalendarDaysStatus();
    const normalized = dayIdentifier.trim().toLowerCase().replace(/\s+/g, ' ');
    let targetIdx = days.findIndex(
      (d) => d.isEnabled && (d.dayName.toLowerCase() === normalized || d.text.toLowerCase() === normalized)
    );
    if (targetIdx < 0) {
      const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
      const boundaryRe = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
      targetIdx = days.findIndex((d) => d.isEnabled && boundaryRe.test(d.text));
    }
    if (targetIdx < 0) {
      throw new Error(
        `Enabled calendar day matching "${dayIdentifier}" not found. Visible days: [${days.map((d) => `${d.text}:${d.isEnabled ? 'OPEN' : 'DISABLED'}`).join(', ')}]`
      );
    }
    await super.clickOnElement(this.dayButtons.nth(targetIdx), this.selectedCalendarDayLog);
    await super.waitForCondition(
      async () => !(await super.isElementVisible(this.slotsLoadingText)),
      5000,
      200,
      this.waitingForSlotsLoadLog
    );
    return days[targetIdx].text;
  }

  async selectTimeSlot(slotIdentifier: string): Promise<string> {
    await super.waitForCondition(
      async () => !(await super.isElementVisible(this.slotsLoadingText)),
      5000,
      200,
      this.waitingForSlotsLoadLog
    );
    await super.isElementVisible(this.slotOrEmptyStateLocator, 3000);
    return await super.selectElementFromListOrGrid(this.enabledSlotButtons, slotIdentifier, this.selectedSlotLog);
  }

  async verifyConfirmationScreen(): Promise<void> {
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.confirmationScreenComposite],
      { state: BasePage.ElementState.VISIBLE },
      this.verifiedConfirmationLog
    );
  }

  // ==========================================================================
  // 7. Direct State & Data Readers
  // ==========================================================================

  async isContinueVisible(): Promise<boolean> {
    return await super.isElementVisible(this.continueButton);
  }

  async isContinueDisabled(): Promise<boolean> {
    return await super.isElementDisabledState(this.continueButton);
  }

  async isBackVisible(): Promise<boolean> {
    return await super.isElementVisible(this.backButton);
  }

  async isSendOtpDisabled(): Promise<boolean> {
    return await super.isElementDisabledState(this.sendOtpButton);
  }

  async isOtpVisible(): Promise<boolean> {
    return await super.isElementVisible(this.otpInput);
  }

  async isOtpEnabled(): Promise<boolean> {
    return await super.isElementEnabled(this.otpInput);
  }

  async isMobileLinkedWarningVisible(): Promise<boolean> {
    return await super.isElementVisible(this.mobileLinkedWarning);
  }

  async isExistingModalVisible(): Promise<boolean> {
    return await super.isElementVisible(this.existingVerifyDialog);
  }

  async isExistingModalSendOtpDisabled(): Promise<boolean> {
    return await super.isElementDisabledState(this.existingModalSendOtpButton);
  }

  async isExistingModalNotFoundVisible(): Promise<boolean> {
    return await super.isElementVisible(this.existingModalNotFoundWarning);
  }

  async isRegisterAsNewPatientVisible(): Promise<boolean> {
    return await super.isElementVisible(this.existingModalRegisterNewButton);
  }

  async isModalCloseVisible(): Promise<boolean> {
    return await super.isElementVisible(this.existingModalCloseOrBackButton);
  }

  async isModalHomeVisible(): Promise<boolean> {
    return await super.isElementVisible(this.existingModalHomeButton);
  }

  async isPatientTypeScreenVisible(): Promise<boolean> {
    if (await this.isExistingModalVisible()) return false;
    return (await super.isElementVisible(this.newPatientButton)) && (await super.isElementVisible(this.existingPatientButton));
  }

  async isMatchedPatientsScreenVisible(): Promise<boolean> {
    return await super.isElementVisible(this.matchedPatientsHeading);
  }

  async isCarePackagesScreenVisible(): Promise<boolean> {
    return await super.isElementVisible(this.carePackageScreenComposite);
  }

  async isDateTimeScreenVisible(): Promise<boolean> {
    return await super.isElementVisible(this.dateTimeScreenComposite);
  }

  async isNextWeekEnabled(): Promise<boolean> {
    if (!(await super.isElementVisible(this.nextWeekButton))) return false;
    return !(await super.isElementDisabledState(this.nextWeekButton));
  }

  async isActiveSlotSelected(): Promise<boolean> {
    return await super.isElementVisible(this.activeSlotButton);
  }

  async isConfirmDisabled(): Promise<boolean> {
    return await super.isElementDisabledState(this.confirmButton);
  }

  async isAlertVisible(): Promise<boolean> {
    return await super.isElementVisible(this.pageAlert);
  }

  async getAlertText(): Promise<string> {
    return await super.getElementText(this.pageAlert);
  }

  async isRescheduleVisible(): Promise<boolean> {
    return await super.isElementVisible(this.rescheduleAppointmentButton.first());
  }

  async isCancelVisible(): Promise<boolean> {
    return await super.isElementVisible(this.cancelAppointmentButton.first());
  }

  async isBookAnotherAppointmentVisible(): Promise<boolean> {
    return await super.isElementVisible(this.bookAnotherAppointmentButton);
  }

  async isChooseAnotherPatientVisible(): Promise<boolean> {
    return await super.isElementVisible(this.chooseAnotherPatientButton);
  }

  async isCancelModalVisible(): Promise<boolean> {
    return await super.isElementVisible(this.cancelAppointmentDialog);
  }

  async isInsideAuthenticatedFlow(): Promise<boolean> {
    const currentUrl = super.getCurrentPageUrl();
    if (!currentUrl || currentUrl === 'about:blank') return false;
    return (
      (await this.isMatchedPatientsScreenVisible()) ||
      (await this.isCarePackagesScreenVisible()) ||
      (await this.isDateTimeScreenVisible()) ||
      (await this.isCancelVisible()) ||
      (await this.isRescheduleVisible()) ||
      (await this.isBookAnotherAppointmentVisible()) ||
      (await this.isAppointmentCancelledHeadingVisible())
    );
  }

  async isAppointmentCancelledHeadingVisible(): Promise<boolean> {
    return await super.isElementVisible(this.appointmentCancelledHeading);
  }

  async getPageTitle(): Promise<string> {
    const headings = await super.getAllInnerTexts(this.pageHeadings);
    if (headings.length > 0) return headings[0];
    return await super.getElementText(this.pageTitleHeading);
  }

  async getPortalBodyText(): Promise<string> {
    return await super.getElementText(this.pageBody);
  }

  async getCarePackageText(tier: string): Promise<string> {
    const card = this.packageLocators[tier];
    if (!card) throw new Error(`Unsupported care package card "${tier}".`);
    await super.isElementVisible(card, 5000);
    return await super.getElementText(card);
  }

  async getAssignedDepartment(): Promise<string> {
    const dept = (await super.getElementText(this.assignedDepartmentName)).trim();
    if (dept) return dept;
    return (await super.getElementText(this.assignedDepartmentCard)).replace(/DEPARTMENT|विभाग|విభాగం/i, '').trim();
  }

  async getAssignedDoctor(): Promise<string> {
    const doc = (await super.getElementText(this.consultingDoctorName)).trim();
    if (doc) return doc;
    return (await super.getElementText(this.consultingDoctorCard)).replace(/CONSULTING DOCTOR|परामर्श चिकित्सक|సంప్రదింపు వైద్యుడు/i, '').trim();
  }

  async getCalendarRange(): Promise<string> {
    const textFromRange = await super.getElementText(this.weekDateRangeText);
    if (textFromRange) return textFromRange;
    const firstDay = (await super.getElementText(this.dayButtons.first())).replace(/\s+/g, ' ');
    const lastDay = (await super.getElementText(this.dayButtons.last())).replace(/\s+/g, ' ');
    return firstDay && lastDay ? `${firstDay} - ${lastDay}` : '';
  }

  async getMobileLinkedWarningText(): Promise<string> {
    return await super.getElementText(this.mobileLinkedWarning);
  }

  async getModalNotFoundText(): Promise<string> {
    return await super.getElementText(this.existingModalNotFoundWarning);
  }

  async getUpcomingAppointmentCardText(appointmentMatch?: string): Promise<string> {
    const card =
      appointmentMatch && appointmentMatch.trim()
        ? super.getDynamicLocatorFromChild(this.xpaths, 'upcomingCardByText', appointmentMatch.trim().toLowerCase()).first()
        : this.upcomingAppointmentCards.first();
    await super.waitForListOfElementsToBeVisibleOrHidden([card]);
    return await super.getElementText(card);
  }

  async getDoctorList(): Promise<string[]> {
    return await super.getMultilineInnerTexts(this.doctorFilterButtons, this.readingDoctorListLog);
  }

  async getMatchedPatientProfiles(): Promise<string[]> {
    await this.verifyMatchedPatientsScreen();
    return await super.getMultilineInnerTexts(this.matchedPatientCardButtons, this.waitingForMatchedPatientsLog);
  }

  async getAvailableSlots(): Promise<string[]> {
    return await super.getAllInnerTexts(this.enabledSlotButtons);
  }

  async getCalendarDaysStatus(): Promise<Array<{ text: string; dayName: string; isEnabled: boolean; isDisabled: boolean }>> {
    await super.waitForElementToBeVisible(this.dayButtons.first(), 8000, this.readingCalendarLog);
    await this.waitForCalendarHydrated();
    const rawTexts = await super.getMultilineInnerTexts(this.dayButtons, this.readingCalendarLog);
    const limit = Math.min(rawTexts.length, 7);
    const result: Array<{ text: string; dayName: string; isEnabled: boolean; isDisabled: boolean }> = [];
    for (let i = 0; i < limit; i++) {
      const text = rawTexts[i].replace(/\s+/g, ' ').trim();
      const isDisabled = await super.isElementDisabledState(this.dayButtons.nth(i));
      const dayName = text.split(/\s+/)[0] ?? '';
      result.push({ text, dayName, isEnabled: !isDisabled, isDisabled });
    }
    return result;
  }

  async getAppointmentConfirmationDetails(): Promise<RawConfirmationDetails> {
    const confirmationHeading = await super.getElementText(this.appointmentConfirmedHeading);
    const patientName = await super.getElementText(this.confirmationPatientNameText);
    const doctorName = await super.getElementText(this.confirmationDoctorNameText);
    const packageName = await super.getElementText(this.confirmationPackageNameText);
    const dateTime = await super.getElementText(this.confirmationDateTimeText);
    const location = await super.getElementText(this.confirmationLocationText);
    const firstUpcomingCardText = await super.getElementText(this.confirmationFirstCardItem);
    const confirmationPill = await super.getElementText(this.appointmentConfirmationPill);
    const bodyText = await super.getElementText(this.pageBody);

    return { confirmationHeading, confirmationPill, firstUpcomingCardText, patientName, doctorName, packageName, dateTime, location, bodyText };
  }

  async getUpcomingAppointmentCount(): Promise<number> {
    return await super.getElementCount(this.upcomingAppointmentCards);
  }

  async hasViewportHorizontalOverflow(tolerancePx: number = 0): Promise<boolean> {
    return await super.hasHorizontalOverflow(tolerancePx);
  }

  async getFocusedElementTag(): Promise<string> {
    return await super.getActiveElementTag();
  }

  async captureScreenshot(testInfo: any, stepName: string): Promise<Buffer> {
    return await super.captureFullPageScreenshot(testInfo, stepName);
  }
}

export { AwhBookingPage as BookingPage };
