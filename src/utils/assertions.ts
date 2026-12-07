/**
 * @file assertions.ts
 * @description
 * Custom Framework Assertion Library.
 *
 * Responsibilities:
 * - Wrap Playwright's native `expect` assertions with custom try-catch blocks
 * - Translate raw Playwright assertion failures into strongly typed `CustomAssertionError`
 * - Extract and report actual vs expected values (e.g., retrieving actual DOM text content upon failure)
 * - Provide domain-specific diagnostic error messages to improve CI failure readability
 *
 * Major Exports:
 * - assertElementVisible(): Asserts an element is visible in the viewport
 * - assertElementHidden(): Asserts an element is hidden or absent from DOM
 * - assertElementTextEquals(): Asserts exact text equality of an element
 * - assertElementTextContains(): Asserts substring inclusion in element text
 * - assertUrlContains(): Asserts the active browser URL matches an expected substring/pattern
 * - assertValuesEqual(): Generic value equality assertion for primitives/objects
 *
 * Dependencies:
 * - @playwright/test: expect, Locator, Page
 * - ./exceptions: CustomAssertionError
 *
 * Assumptions:
 * - Playwright assertions adhere to default auto-waiting and retry mechanics
 *
 * Side Effects:
 * - None; purely observational
 *
 * Usage Considerations:
 * - Use these helpers when you need standardized failure messages or custom exception wrapping.
 */

import { expect, Locator, Page } from '@playwright/test';
import { CustomAssertionError } from './exceptions';

/**
 * Asserts that a target DOM element is visible within the viewport.
 *
 * Automatically awaits element visibility using Playwright's default assertion timeout.
 * If the element is hidden, detached, or absent, throws a `CustomAssertionError`
 * with a contextual message.
 *
 * @function assertElementVisible
 *
 * @param {Locator} locator
 *        Required.
 *        Playwright Locator resolving to the target DOM element.
 *
 * @param {string} [message]
 *        Optional.
 *        Custom error message to display if the assertion fails.
 *        Default: Auto-generated message including locator description.
 *        Example: "Expected booking confirmation banner to be visible."
 *
 * @returns {Promise<void>}
 *          Resolves when the element is confirmed visible.
 *
 * @throws {CustomAssertionError}
 *         Thrown when the element remains hidden or non-existent within the assertion timeout.
 *
 * @example
 * await assertElementVisible(page.locator('#confirmation-heading'), 'Confirmation heading must appear');
 */
export async function assertElementVisible(locator: Locator, message?: string): Promise<void> {
  try {
    await expect(locator).toBeVisible();
  } catch (error: any) {
    throw new CustomAssertionError(message || `Element expected to be visible but was hidden/non-existent: ${error.message}`, 'assertElementVisible');
  }
}

/**
 * Asserts that a target DOM element is hidden or absent from the DOM.
 *
 * Automatically awaits element invisibility using Playwright's assertion retry loop.
 *
 * @function assertElementHidden
 *
 * @param {Locator} locator
 *        Required.
 *        Playwright Locator resolving to the target element.
 *
 * @param {string} [message]
 *        Optional.
 *        Custom failure message.
 *        Default: Auto-generated message.
 *        Example: "Loading spinner must disappear before proceeding."
 *
 * @returns {Promise<void>}
 *          Resolves when the element is confirmed hidden or detached.
 *
 * @throws {CustomAssertionError}
 *         Thrown if the element remains visible when checked.
 */
export async function assertElementHidden(locator: Locator, message?: string): Promise<void> {
  try {
    await expect(locator).toBeHidden();
  } catch (error: any) {
    throw new CustomAssertionError(message || `Element expected to be hidden but was visible: ${error.message}`, 'assertElementHidden');
  }
}

/**
 * Asserts that an element's text content exactly matches the expected string.
 *
 * If the assertion fails, attempts to read the actual `textContent()` from the locator
 * to output a clear `[Expected] vs [Actual]` comparison.
 *
 * @function assertElementTextEquals
 *
 * @param {Locator} locator
 *        Required.
 *        Playwright Locator pointing to the element whose text will be evaluated.
 *
 * @param {string} expectedText
 *        Required.
 *        The exact string expected to be present in the element.
 *        Expected format: non-empty string.
 *        Example: "Appointment confirmed"
 *
 * @param {string} [message]
 *        Optional.
 *        Custom diagnostic message on failure.
 *
 * @returns {Promise<void>}
 *          Resolves if text matches exactly.
 *
 * @throws {CustomAssertionError}
 *         Thrown when the actual text differs from the expected string.
 */
export async function assertElementTextEquals(
  locator: Locator,
  expectedText: string,
  message?: string
): Promise<void> {
  try {
    await expect(locator).toHaveText(expectedText);
  } catch (error: any) {
    const actualText = await locator.textContent().catch(() => 'unknown');
    throw new CustomAssertionError(message || `Expected text [${expectedText}] but got [${actualText}]`, 'assertElementTextEquals');
  }
}

/**
 * Asserts that an element's text content contains the specified substring.
 *
 * Performs a case-sensitive substring search within the target element's inner text.
 *
 * @function assertElementTextContains
 *
 * @param {Locator} locator
 *        Required.
 *        Playwright Locator resolving to the target element.
 *
 * @param {string} expectedSubstring
 *        Required.
 *        The substring expected to be contained within the element's text.
 *        Example: "Dr. Consultant Name"
 *
 * @param {string} [message]
 *        Optional.
 *        Custom diagnostic message on failure.
 *
 * @returns {Promise<void>}
 *          Resolves when the element text contains the substring.
 *
 * @throws {CustomAssertionError}
 *         Thrown when the substring is not found within the element text.
 */
export async function assertElementTextContains(
  locator: Locator,
  expectedSubstring: string,
  message?: string
): Promise<void> {
  try {
    await expect(locator).toContainText(expectedSubstring);
  } catch (error: any) {
    const actualText = await locator.textContent().catch(() => 'unknown');
    throw new CustomAssertionError(message || `Expected text containing "${expectedSubstring}" but got [${actualText}]`, 'assertElementTextContains');
  }
}

/**
 * Asserts that the browser page's current URL contains the expected substring or pattern.
 *
 * Uses Playwright's `toHaveURL` with RegExp matching to poll the active URL.
 *
 * @function assertUrlContains
 *
 * @param {Page} page
 *        Required.
 *        Active Playwright Page instance.
 *
 * @param {string} expectedSubstring
 *        Required.
 *        Substring or regex pattern expected in the URL.
 *        Example: "/booking/confirmed"
 *
 * @param {string} [message]
 *        Optional.
 *        Custom failure message.
 *
 * @returns {Promise<void>}
 *          Resolves when the URL contains the expected string.
 *
 * @throws {CustomAssertionError}
 *         Thrown when the page URL does not match within the timeout.
 */
export async function assertUrlContains(page: Page, expectedSubstring: string, message?: string): Promise<void> {
  try {
    await expect(page).toHaveURL(new RegExp(expectedSubstring));
  } catch (error: any) {
    throw new CustomAssertionError(message || `Expected URL containing "${expectedSubstring}" but got [${page.url()}]`, 'assertUrlContains');
  }
}

/**
 * Asserts strict equality (`===`) between two arbitrary values.
 *
 * Useful for asserting primitive values, computed strings, or counts outside of the DOM.
 *
 * @function assertValuesEqual
 * @template T
 *
 * @param {T} actual
 *        Required.
 *        The actual value produced by the test or application under test.
 *
 * @param {T} expected
 *        Required.
 *        The expected reference value to compare against.
 *
 * @param {string} [message]
 *        Optional.
 *        Custom failure message.
 *
 * @returns {void}
 *
 * @throws {CustomAssertionError}
 *         Thrown when `actual !== expected`.
 *
 * @example
 * assertValuesEqual(response.status(), 200, 'HTTP status must be 200 OK');
 */
export function assertValuesEqual<T>(actual: T, expected: T, message?: string): void {
  if (actual !== expected) {
    throw new CustomAssertionError(message || `Expected [${expected}] but got [${actual}]`, 'assertValuesEqual');
  }
}

export async function assertElementDisabled(locator: Locator, message?: string): Promise<void> {
  try {
    await expect(locator).toBeDisabled();
  } catch (error: any) {
    throw new CustomAssertionError(message ?? `Element expected to be disabled: ${error.message}`, 'assertElementDisabled');
  }
}

export function assertBooleanCondition(actual: boolean, expected: boolean, message: string): void {
  if (actual !== expected) {
    throw new CustomAssertionError(message, 'assertBooleanCondition');
  }
}

/**
 * Soft-asserts that text matches an expected regex pattern string supplied strictly from Excel.
 */
export function assertTextMatchesPattern(actualText: string, expectedPattern: string, message?: string): void {
  if (!expectedPattern || !expectedPattern.trim()) return;
  expect.soft(actualText, message ?? `Expected "${actualText}" to match /${expectedPattern}/`).toMatch(new RegExp(expectedPattern, 'i'));
}

export interface RawConfirmationDetails {
  confirmationHeading: string;
  confirmationPill: string;
  firstUpcomingCardText: string;
  patientName: string;
  doctorName: string;
  packageName: string;
  dateTime: string;
  location?: string;
  bodyText: string;
}

export interface ExtractedConfirmationMetadata {
  confirmationHeading: string;
  patientName: string;
  doctorName: string;
  department: string;
  packageName: string;
  dateTime: string;
  location: string;
}

/**
 * Extracts structured patient, consulting doctor, department, package, date/slot, and clinic location
 * from real confirmation/upcoming UI card text (never duplicating whole-body dumps).
 */
export function extractConfirmationMetadata(details: RawConfirmationDetails): ExtractedConfirmationMetadata {
  const summarySource = (details.firstUpcomingCardText || details.patientName || details.confirmationPill || '').trim();
  const primaryLine =
    summarySource
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => /appointment|confirmed|rescheduled|cancelled|scheduled|अपॉइंटमेंट|అపాయింట్/i.test(l)) ??
    (details.patientName || '').trim();

  const patientMatch = primaryLine.match(/^Hi\s+([^,]+),/i);
  const doctorDeptMatch = primaryLine.match(/appointment\s+with\s+([^(\n]+?)\s*(?:\(([^)]+)\))?(?:\s+at\s+|\s+is\s+|\s+on\s+|,|$)/i);
  const dateMatch = primaryLine.match(/\b(?:confirmed|rescheduled|scheduled)\s+for\s+([^.\n]+?)(?:,\s*has\s+been|\s*\.|\s*$)/i);

  const patientName = patientMatch
    ? patientMatch[1].trim()
    : (details.patientName && details.patientName !== details.doctorName ? details.patientName.trim() : '');
  const doctorName = doctorDeptMatch
    ? doctorDeptMatch[1].trim()
    : (details.doctorName && details.doctorName !== details.patientName ? details.doctorName.trim() : '');
  const department = doctorDeptMatch?.[2]?.trim() ?? '';
  const dateTime = dateMatch
    ? dateMatch[1].trim()
    : (details.dateTime && details.dateTime !== details.patientName ? details.dateTime.trim() : '');

  return {
    confirmationHeading: (details.confirmationHeading ?? '').trim(),
    patientName,
    doctorName,
    department,
    packageName: (details.packageName ?? '').trim(),
    dateTime,
    location: (details.location ?? '').trim(),
  };
}

/**
 * Evaluates & asserts raw confirmation UI details extracted by `getAppointmentConfirmationDetails()`
 * against Excel / runtime expected test data. Keeps all comparisons and assertions outside Page Object files.
 */
export function assertConfirmationDetailsMatch(
  details: RawConfirmationDetails,
  expectedFullName?: string,
  expectedCarePackage?: string,
  expectedDate?: string,
  expectedSlot?: string,
  expectedDoctor?: string,
  expectedDepartment?: string
): ExtractedConfirmationMetadata {
  const parsed = extractConfirmationMetadata(details);
  const heading = parsed.confirmationHeading;
  const headingValid = !heading || /appointment|booking|confirmed|upcoming|details|rescheduled/i.test(heading);
  expect(headingValid, `Expected valid confirmation heading, got "${heading}"`).toBeTruthy();

  const bodyLower = (details.bodyText ?? '').toLowerCase();
  if (expectedFullName && expectedFullName.trim()) {
    const cleanName = expectedFullName.trim().toLowerCase();
    const escapedFull = cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const boundaryRe = new RegExp(`(?:^|[^a-z0-9])${escapedFull}(?:$|[^a-z0-9])`, 'i');
    const parsedMatches = boundaryRe.test(parsed.patientName);
    const pillMatches = boundaryRe.test(details.confirmationPill ?? '');
    const bodyMatches = boundaryRe.test(details.bodyText ?? '');
    expect.soft(parsedMatches || pillMatches || bodyMatches, `Expected patient name "${expectedFullName}" in confirmation UI (got "${parsed.patientName}")`).toBeTruthy();
  }
  if (expectedCarePackage && expectedCarePackage.trim()) {
    const cleanPkg = expectedCarePackage.trim().toLowerCase();
    const pkgMatches = parsed.packageName.toLowerCase().includes(cleanPkg) || bodyLower.includes(cleanPkg);
    expect.soft(pkgMatches, `Expected care package "${expectedCarePackage}" in confirmation UI (got "${parsed.packageName}")`).toBeTruthy();
  }
  if (expectedDate && expectedDate.trim()) {
    const dateToken = expectedDate.trim().replace(/\s+/g, ' ').toLowerCase();
    const dateNumMatch = dateToken.match(/\b(\d{1,2})\b/);
    const dateMatches =
      parsed.dateTime.toLowerCase().includes(dateToken) ||
      bodyLower.includes(dateToken) ||
      (dateNumMatch ? parsed.dateTime.toLowerCase().includes(dateNumMatch[1]) : false);
    expect.soft(dateMatches, `Expected date "${expectedDate}" in confirmation UI (got "${parsed.dateTime}")`).toBeTruthy();
  }
  if (
    expectedSlot &&
    expectedSlot.trim() &&
    !['any', 'first', 'last', 'first_available', 'last_available'].includes(expectedSlot.trim().toLowerCase())
  ) {
    const slotDigits = expectedSlot.replace(/[^0-9]/g, '');
    const parsedTimeDigits = parsed.dateTime.replace(/[^0-9]/g, '');
    const slotMatched =
      slotDigits.length > 0 &&
      (parsedTimeDigits.includes(slotDigits) || bodyLower.replace(/[^0-9]/g, '').includes(slotDigits));
    expect.soft(slotMatched, `Expected slot "${expectedSlot}" in confirmation UI (got "${parsed.dateTime}")`).toBeTruthy();
  }
  if (expectedDoctor && expectedDoctor.trim()) {
    const docClean = expectedDoctor.trim().toLowerCase();
    const docMatches = parsed.doctorName.toLowerCase().includes(docClean) || bodyLower.includes(docClean);
    expect.soft(docMatches, `Expected consulting doctor "${expectedDoctor}" in confirmation UI (got "${parsed.doctorName}")`).toBeTruthy();
  }
  if (expectedDepartment && expectedDepartment.trim()) {
    const deptClean = expectedDepartment.trim().toLowerCase();
    const deptMatches = parsed.department.toLowerCase().includes(deptClean) || bodyLower.includes(deptClean);
    expect.soft(deptMatches, `Expected department "${expectedDepartment}" in confirmation UI (got "${parsed.department}")`).toBeTruthy();
  }
  return parsed;
}

export interface CalendarDayStatusItem {
  text: string;
  dayName: string;
  isEnabled: boolean;
  isDisabled: boolean;
}

/**
 * Evaluates care-package weekday eligibility purely from Excel-supplied allowed days (`AllowedDays` column)
 * against raw calendar day states returned by `AwhBookingPage.getCalendarDaysStatus()`.
 */
export function evaluatePackageDayPolicy(
  _tier: string,
  days: CalendarDayStatusItem[],
  allowedDays: string[] = []
): {
  isSundayDisabled: boolean;
  enabledCount: number;
  disabledCount: number;
  enabledDays: string[];
  isPolicyCompliant: boolean;
} {
  const enabled = days.filter((d) => d.isEnabled);
  const disabled = days.filter((d) => d.isDisabled);
  const sunday = days.find((d) => d.dayName === 'Sun' || d.text.toLowerCase().includes('sun'));
  const isSundayDisabled = sunday ? sunday.isDisabled : true;
  const enabledDays = enabled.map((d) => d.dayName);

  const normalizedAllowed = new Set(allowedDays.map((d) => d.trim().slice(0, 3).toLowerCase()).filter(Boolean));
  const matchesAllowed =
    normalizedAllowed.size > 0
      ? enabledDays.every((d) => normalizedAllowed.has(d.trim().slice(0, 3).toLowerCase()))
      : true;

  return {
    isSundayDisabled,
    enabledCount: enabled.length,
    disabledCount: disabled.length,
    enabledDays,
    isPolicyCompliant: enabled.length > 0 && matchesAllowed,
  };
}

/**
 * Resolves the first enabled calendar day label matching Excel `AllowedDays` (or first enabled day).
 */
export function pickEnabledDayForPolicy(days: CalendarDayStatusItem[], allowedDays: string[] = []): string {
  const prefSet = new Set(allowedDays.map((d) => d.trim().slice(0, 3).toLowerCase()).filter(Boolean));
  const match =
    prefSet.size > 0
      ? days.find((d) => d.isEnabled && prefSet.has(d.dayName.trim().slice(0, 3).toLowerCase()))
      : days.find((d) => d.isEnabled);
  const resolved = match ?? days.find((d) => d.isEnabled);
  return resolved ? resolved.dayName || resolved.text : '';
}

function parseSlotTimeMinutes(slotText: string): number | null {
  const m = slotText.trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  const mer = m[3].toLowerCase();
  if (mer === 'pm' && h !== 12) h += 12;
  if (mer === 'am' && h === 12) h = 0;
  return h * 60 + min;
}

/**
 * Evaluates raw open slot labels returned by `AwhBookingPage` strictly against Excel-supplied
 * `ExpectedSlotWindow` range (e.g., `"9:00 AM - 1:00 PM"` or `"9:00 AM - 7:00 PM"`).
 */
export function evaluateSlotTimePolicy(
  _tier: string,
  checkedDay: string,
  openSlots: string[],
  expectedSlotWindow: string = '',
  mutuallyExclusiveWindow: string = ''
): {
  checkedDay: string;
  openSlots: string[];
  outOfWindowSlots: string[];
  overlappingExclusiveSlots: string[];
  allInExpectedWindow: boolean;
  allInSilverWindow: boolean;
  allInPaidWindow: boolean;
  noOverlapWithFreeWindow: boolean;
  windowLabel: string;
} {
  const parts = (expectedSlotWindow || '')
    .split(/\s*[-–]\s*/)
    .map((p) => parseSlotTimeMinutes(p))
    .filter((v): v is number => v !== null);

  const exclParts = (mutuallyExclusiveWindow || '')
    .split(/\s*[-–]\s*/)
    .map((p) => parseSlotTimeMinutes(p))
    .filter((v): v is number => v !== null);

  const outOfWindowSlots =
    parts.length === 2
      ? openSlots.filter((s) => {
          const mins = parseSlotTimeMinutes(s);
          return mins === null || mins < parts[0] || mins > parts[1];
        })
      : [];

  const overlappingExclusiveSlots =
    exclParts.length === 2
      ? openSlots.filter((s) => {
          const mins = parseSlotTimeMinutes(s);
          return mins !== null && mins >= exclParts[0] && mins <= exclParts[1];
        })
      : [];

  const allWithin = parts.length === 2 ? outOfWindowSlots.length === 0 : true;
  const noOverlap = overlappingExclusiveSlots.length === 0;

  return {
    checkedDay,
    openSlots,
    outOfWindowSlots,
    overlappingExclusiveSlots,
    allInExpectedWindow: allWithin,
    allInSilverWindow: allWithin,
    allInPaidWindow: allWithin,
    noOverlapWithFreeWindow: noOverlap,
    windowLabel: expectedSlotWindow,
  };
}

export interface FieldValidationRawSignals {
  actualValue: string;
  fieldSpecificError: string;
  visibleErrors: string[];
  ariaInvalidDetected: boolean;
  html5NativeInvalid: boolean;
  html5ValidationMessage: string;
  errorStylingDetected: boolean;
  isSendOtpDisabled: boolean;
  submissionAttempted: boolean;
  submissionAdvanced: boolean;
  submissionBlocked: boolean;
  inputSanitized: boolean;
}

export interface FieldValidationEvaluationResult {
  hasValidation: boolean;
  hasProperFieldLevelError: boolean;
  classification: 'PASS' | 'FAIL' | 'BLOCKED' | 'ERROR';
  failureCategory?: 'APPLICATION_DEFECT' | 'AUTOMATION_ERROR' | 'ENVIRONMENTAL_BLOCK' | 'REQUIREMENT_REVIEW';
  realMessages: string[];
  messageType:
    | 'FIELD_LEVEL_UI_ERROR'
    | 'HTML5_NATIVE_VALIDATION'
    | 'ARIA_INVALID_STATE'
    | 'BUTTON_DISABLED_GUARDRAIL'
    | 'INPUT_RESTRICTED_GUARDRAIL'
    | 'SUBMISSION_BLOCKED'
    | 'GENERIC_BODY_ERROR'
    | 'MISMATCHED_FIELD_ERROR'
    | 'NO_VALIDATION_FOUND'
    | 'VALID_INPUT_ACCEPTED'
    | 'REQUIREMENT_REVIEW';
  signals: {
    inlineErrorDetected: boolean;
    html5NativeInvalid: boolean;
    ariaInvalidDetected: boolean;
    errorStylingDetected: boolean;
    submissionBlocked: boolean;
    inputSanitized: boolean;
    submissionAttempted: boolean;
    submissionAdvanced: boolean;
  };
  summaryLog: string;
  isBug: boolean;
}

/**
 * Evaluates raw DOM/UI signals collected by AwhBookingPage.getFieldValidationSignals()
 * against scenario expectations without embedding business assertions in the Page Object.
 */
export function evaluateFieldValidationSignals(
  params: {
    scenarioId: string;
    fieldName: string;
    enteredValue: string;
    expectedRule: string;
    expectedBehavior?: 'ACCEPT' | 'REJECT';
  },
  raw: FieldValidationRawSignals
): FieldValidationEvaluationResult {
  let expectedBehavior = params.expectedBehavior;
  if (!expectedBehavior) {
    expectedBehavior = params.expectedRule.toLowerCase().includes('accept') ? 'ACCEPT' : 'REJECT';
  }

  let classification: FieldValidationEvaluationResult['classification'] = 'PASS';
  let failureCategory: FieldValidationEvaluationResult['failureCategory'];
  let messageType: FieldValidationEvaluationResult['messageType'] = 'NO_VALIDATION_FOUND';
  let hasValidation = false;
  let hasProperFieldLevelError = false;

  const hasMismatchedGender =
    params.fieldName.toLowerCase().includes('gender') &&
    raw.visibleErrors.some((e) => e.toLowerCase().includes('full name') || e.toLowerCase().includes('name'));
  const hasGenericBodyError = raw.visibleErrors.some(
    (e) => e.toLowerCase().includes('invalid request body') || e.toLowerCase().includes('request body')
  );

  if (expectedBehavior === 'REJECT') {
    const isFormatRule = /digit|number|symbol|special|format|whitespace|single/i.test(params.expectedRule);
    if (hasMismatchedGender) {
      messageType = 'MISMATCHED_FIELD_ERROR';
      hasValidation = true;
      classification = 'FAIL';
      failureCategory = 'APPLICATION_DEFECT';
    } else if (hasGenericBodyError) {
      messageType = 'GENERIC_BODY_ERROR';
      hasValidation = true;
      classification = 'FAIL';
      failureCategory = 'APPLICATION_DEFECT';
    } else if (raw.fieldSpecificError) {
      messageType = 'FIELD_LEVEL_UI_ERROR';
      hasValidation = true;
      hasProperFieldLevelError = true;
    } else if (raw.html5NativeInvalid) {
      messageType = 'HTML5_NATIVE_VALIDATION';
      hasValidation = true;
      hasProperFieldLevelError = true;
    } else if (raw.inputSanitized) {
      messageType = 'INPUT_RESTRICTED_GUARDRAIL';
      hasValidation = true;
      hasProperFieldLevelError = true;
    } else if (raw.ariaInvalidDetected && !isFormatRule) {
      messageType = 'ARIA_INVALID_STATE';
      hasValidation = true;
      hasProperFieldLevelError = true;
    } else if (raw.submissionBlocked && !raw.submissionAdvanced && !isFormatRule) {
      messageType = 'SUBMISSION_BLOCKED';
      hasValidation = true;
      hasProperFieldLevelError = true;
    } else {
      messageType = 'NO_VALIDATION_FOUND';
      classification = 'FAIL';
      failureCategory = 'APPLICATION_DEFECT';
    }
  } else {
    if (raw.visibleErrors.length === 0) {
      messageType = 'VALID_INPUT_ACCEPTED';
      hasValidation = true;
      hasProperFieldLevelError = true;
    } else {
      messageType = 'FIELD_LEVEL_UI_ERROR';
      hasValidation = true;
      classification = 'FAIL';
      failureCategory = 'APPLICATION_DEFECT';
    }
  }

  const allMessages: string[] = [];
  if (raw.fieldSpecificError) allMessages.push(raw.fieldSpecificError);
  for (const v of raw.visibleErrors) {
    if (!allMessages.includes(v)) allMessages.push(v);
  }
  if (raw.html5ValidationMessage && !allMessages.includes(`HTML5: ${raw.html5ValidationMessage}`)) {
    allMessages.push(`HTML5: ${raw.html5ValidationMessage}`);
  }

  const displayMsg =
    raw.fieldSpecificError ||
    (raw.ariaInvalidDetected
      ? 'Field marked aria-invalid'
      : raw.html5NativeInvalid
        ? 'HTML5 constraint error'
        : raw.inputSanitized
          ? 'Input restricted by UI guardrail'
          : 'No validation message');

  const summaryLog =
    classification === 'FAIL'
      ? `[APPLICATION DEFECT] [${params.scenarioId}] ${params.fieldName}="${params.enteredValue}" -> ${messageType} (rule: ${params.expectedRule})`
      : failureCategory === 'REQUIREMENT_REVIEW'
        ? `[REQUIREMENT REVIEW] [${params.scenarioId}] ${params.fieldName}="${params.enteredValue}"`
        : `[VALIDATION VERIFIED] [${params.scenarioId}] ${params.fieldName}="${params.enteredValue}" -> "${displayMsg}" [${messageType}]`;
  console.log(summaryLog);

  return {
    hasValidation,
    hasProperFieldLevelError,
    classification,
    failureCategory,
    realMessages: allMessages,
    messageType,
    signals: {
      inlineErrorDetected: !!raw.fieldSpecificError,
      html5NativeInvalid: raw.html5NativeInvalid,
      ariaInvalidDetected: raw.ariaInvalidDetected,
      errorStylingDetected: raw.errorStylingDetected,
      submissionBlocked: raw.submissionBlocked,
      inputSanitized: raw.inputSanitized,
      submissionAttempted: raw.submissionAttempted,
      submissionAdvanced: raw.submissionAdvanced,
    },
    summaryLog,
    isBug: classification === 'FAIL',
  };
}

/**
 * Classifies live WhatsApp bot conversational state purely from rendered message text & active options
 * so conversational QA flows react accurately without guessing screens or leaking UI logic into Page Objects.
 */
export type WhatsAppConversationState =
  | 'LANGUAGE_PROMPT'
  | 'PATIENT_SELECT_PROMPT'
  | 'EXPIRED_OPTION'
  | 'NO_UPCOMING_APPOINTMENT'
  | 'ACTIVE_DIALOG_OR_FLOW'
  | 'READY';

export function classifyWhatsAppConversationState(reply: string, activeOptions: string[]): WhatsAppConversationState {
  const clean = (reply || '').toLowerCase();
  const optsJoined = (activeOptions || []).join(' ').toLowerCase();

  if (clean.includes('expired') || clean.includes("type 'menu'")) {
    return 'EXPIRED_OPTION';
  }
  if (
    clean.includes('preferred language') ||
    (optsJoined.includes('english') && (optsJoined.includes('తెలుగు') || optsJoined.includes('हिंदी') || optsJoined.includes('हिन्दी')))
  ) {
    return 'LANGUAGE_PROMPT';
  }
  if (clean.includes('select a patient below') || clean.includes('maximum of 2 registered patients')) {
    return 'PATIENT_SELECT_PROMPT';
  }
  if (clean.includes("don't have any upcoming appointments") || clean.includes('no upcoming appointments')) {
    return 'NO_UPCOMING_APPOINTMENT';
  }
  if ((activeOptions || []).length > 0) {
    return 'ACTIVE_DIALOG_OR_FLOW';
  }
  return 'READY';
}

/**
 * Verifies a Chatbot or WhatsApp LLM conversational agent turn end-to-end:
 * 1. Non-empty coherent response (zero undefined/NaN/object/stacktrace/template leaks)
 * 2. Anti-echo guardrail (reply must not merely echo the user's own prompt verbatim)
 * 3. Intent / semantic domain keyword coverage (from Excel ExpectedKeyword / ExpectedResponseKeyword)
 * 4. Optional hallucination / forbidden-claim guard
 * 5. Optional locale script fidelity (Hindi Devanagari / Telugu script)
 * 6. Optional next-step interactive chips / buttons rendered by the agent
 */
export function assertAgentTurnOutcome(params: {
  scenarioId: string;
  reply: string;
  userPrompt?: string;
  expectedKeywordPattern?: string;
  forbiddenPattern?: string;
  expectedLocale?: string;
  renderedOptions?: string[];
  expectedOptionPattern?: string;
  softKeyword?: boolean;
}): void {
  const clean = (params.reply || '').trim();
  if (clean.length === 0) {
    throw new Error(
      `BLOCKED (Env): [${params.scenarioId}] External agent did not reply within wait window (session cooldown / rate-limit / webhook offline; not a code defect).`
    );
  }

  if (params.userPrompt && params.userPrompt.trim().length >= 8) {
    expect(
      clean.toLowerCase() === params.userPrompt.trim().toLowerCase(),
      `[${params.scenarioId}] Agent merely echoed user prompt verbatim without reasoning: "${clean}"`
    ).toBe(false);
  }

  const leakPattern = /(\bundefined\b|\bNaN\b|\[object Object\]|TypeError:|SyntaxError:|500 Internal Server|\$\{[^}]+\})/i;
  expect(
    leakPattern.test(clean),
    `[${params.scenarioId}] Agent reply leaked raw template/error artifact: "${clean.slice(0, 120)}"`
  ).toBe(false);

  if (params.forbiddenPattern && params.forbiddenPattern.trim().length > 0) {
    expect(
      new RegExp(params.forbiddenPattern, 'i').test(clean),
      `[${params.scenarioId}] Agent reply violated factual guardrail /${params.forbiddenPattern}/i: "${clean.slice(0, 180)}"`
    ).toBe(false);
  }

  const combinedForOptions = [clean, ...(params.renderedOptions || [])].join(' | ').trim();
  if (params.expectedKeywordPattern && params.expectedKeywordPattern.trim().length > 0) {
    const rx = new RegExp(params.expectedKeywordPattern, 'i');
    if (params.softKeyword) {
      expect.soft(combinedForOptions, `[${params.scenarioId}] Expected intent/domain match /${params.expectedKeywordPattern}/i`).toMatch(rx);
    } else {
      expect(combinedForOptions, `[${params.scenarioId}] Expected intent/domain match /${params.expectedKeywordPattern}/i`).toMatch(rx);
    }
  }

  if (params.expectedLocale === 'hindi') {
    expect.soft(clean, `[${params.scenarioId}] Hindi conversation must respond in Devanagari script`).toMatch(/[\u0900-\u097F]/);
  } else if (params.expectedLocale === 'telugu') {
    expect.soft(clean, `[${params.scenarioId}] Telugu conversation must respond in Telugu script`).toMatch(/[\u0C00-\u0C7F]/);
  }

  if (params.expectedOptionPattern && params.renderedOptions) {
    const joined = params.renderedOptions.join(' | ');
    expect.soft(joined, `[${params.scenarioId}] Expected next-step interactive option /${params.expectedOptionPattern}/i`).toMatch(
      new RegExp(params.expectedOptionPattern, 'i')
    );
  }
}

/**
 * Filters out field labels, asterisks, colons, and punctuation noise so only real UI validation messages remain.
 */
export function isValidValidationMessageText(text: string): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (/^[*:\s•\-–—·]+$/.test(trimmed)) return false;
  if (/^(full\s*name|email(\s*\(optional\))?|date\s*of\s*birth|gender|state|city|pincode|mobile\s*number|otp)\s*\*?$/i.test(trimmed)) {
    return false;
  }
  const clean = trimmed.replace(/[*:\s•\-–—·"']/g, '');
  return clean.length >= 4 && /[\p{L}]{3,}/u.test(clean);
}

/**
 * Matches a candidate error message against the target field key without polluting Page Objects with keyword logic.
 */
export function matchFieldValidationError(fieldName: string, messages: string[]): string {
  const fn = (fieldName || '').toLowerCase();
  const matchers: Array<[boolean, RegExp]> = [
    [fn.includes('name') || fn.includes('full'), /name|full name|character|alphabet|नाम|अक्षर|పేరు|అక్షర/i],
    [fn.includes('mobile') || fn.includes('phone'), /mobile|phone|digit|10-digit|10 digit|registered|linked|मोबाइल|फ़ोन|अंक|మొబైల్|ఫోన్|అంకె/i],
    [fn.includes('dob') || fn.includes('birth') || fn.includes('date'), /birth|date|age|dob|जन्म|तिथि|आयु|పుట్టిన|తేదీ|వయస్సు/i],
    [fn.includes('gender'), /gender|लिंग|లింగం/i],
    [fn.includes('state'), /state|राज्य|రాష్ట్రం/i],
    [fn.includes('city'), /city|town|शहर|नगर|నగరం|పట్టణం/i],
    [fn.includes('pincode') || fn.includes('pin') || fn.includes('postal'), /pin|postal|6-digit|6 digit|pincode|पिन|పిన్/i],
    [fn.includes('email'), /email|@|ईमेल|ఇమెయిల్/i],
    [fn.includes('otp'), /otp|code|ओटीपी|कोड|ఓటీపీ|కోడ్/i],
  ];
  for (const raw of messages) {
    const msg = (raw || '').trim();
    if (!isValidValidationMessageText(msg)) continue;
    if (matchers.some(([isTarget, rx]) => isTarget && rx.test(msg))) {
      return msg;
    }
  }
  return '';
}

export interface BaseValidationState {
  actualValue: string;
  ariaInvalid: boolean;
  ariaDescribedByText: string;
  html5Invalid: boolean;
  html5ValidationMessage: string;
  cssClass: string;
  visibleHintTexts: string[];
}

/**
 * Normalizes raw DOM validation state returned by `BasePage.readFormFieldValidationState()`
 * into `FieldValidationRawSignals` inside the utils layer (zero Page Object DOM logic).
 */
export function buildFieldValidationRawSignals(input: {
  fieldName: string;
  enteredValue: string;
  actualValue: string;
  directErrorText: string;
  visibleHintTexts: string[];
  ariaInvalidDetected: boolean;
  html5NativeInvalid: boolean;
  html5ValidationMessage: string;
  errorStylingDetected: boolean;
  isSendOtpDisabled: boolean;
  isOtpEnabled: boolean;
  isLinkedWarning: boolean;
}): FieldValidationRawSignals {
  const visibleErrors: string[] = [];
  for (const msg of input.visibleHintTexts) {
    const t = (msg || '').trim();
    if (isValidValidationMessageText(t) && !visibleErrors.includes(t)) {
      visibleErrors.push(t);
    }
  }
  if (input.html5ValidationMessage && isValidValidationMessageText(input.html5ValidationMessage)) {
    const h5 = input.html5ValidationMessage.trim();
    if (!visibleErrors.includes(h5)) visibleErrors.push(h5);
  }

  const directClean = (input.directErrorText || '').trim();
  const fieldSpecificError = isValidValidationMessageText(directClean)
    ? directClean
    : matchFieldValidationError(input.fieldName, visibleErrors);

  const isExplicitEmpty =
    !input.enteredValue ||
    input.enteredValue.includes('Empty') ||
    input.enteredValue.trim() === '""' ||
    input.enteredValue.trim() === '';
  const inputSanitized =
    !isExplicitEmpty && input.enteredValue.trim().length > 0 && input.actualValue.trim() !== input.enteredValue.trim();
  const submissionAdvanced = input.isOtpEnabled || input.isLinkedWarning;
  const submissionBlocked = input.isSendOtpDisabled || !submissionAdvanced;

  return {
    actualValue: input.actualValue,
    fieldSpecificError,
    visibleErrors,
    ariaInvalidDetected: input.ariaInvalidDetected,
    html5NativeInvalid: input.html5NativeInvalid,
    html5ValidationMessage: input.html5ValidationMessage,
    errorStylingDetected: input.errorStylingDetected,
    isSendOtpDisabled: input.isSendOtpDisabled,
    submissionAttempted: !input.isSendOtpDisabled,
    submissionAdvanced,
    submissionBlocked,
    inputSanitized,
  };
}

/**
 * Evaluates field validation strictly inside `utils/assertions.ts` using raw DOM signals read by `BasePage`.
 */
export function evaluateFormValidationFromBaseState(
  params: {
    scenarioId: string;
    fieldName: string;
    enteredValue: string;
    expectedRule: string;
    expectedBehavior?: 'ACCEPT' | 'REJECT';
  },
  baseState: BaseValidationState,
  flowControls: {
    isSendOtpDisabled: boolean;
    isOtpEnabled: boolean;
    isLinkedWarning: boolean;
  }
): FieldValidationEvaluationResult {
  const errorStylingDetected = /\b(border-red|border-rose|border-destructive|ring-red|ring-rose|text-red|text-rose|invalid)\b/i.test(
    baseState.cssClass
  );
  const directErrorText = baseState.ariaDescribedByText || baseState.html5ValidationMessage;
  const signals = buildFieldValidationRawSignals({
    fieldName: params.fieldName,
    enteredValue: params.enteredValue,
    actualValue: baseState.actualValue,
    directErrorText,
    visibleHintTexts: baseState.visibleHintTexts,
    ariaInvalidDetected: baseState.ariaInvalid,
    html5NativeInvalid: baseState.html5Invalid,
    html5ValidationMessage: baseState.html5ValidationMessage,
    errorStylingDetected,
    isSendOtpDisabled: flowControls.isSendOtpDisabled,
    isOtpEnabled: flowControls.isOtpEnabled,
    isLinkedWarning: flowControls.isLinkedWarning,
  });
  return evaluateFieldValidationSignals(params, signals);
}

