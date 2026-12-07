# AWH Hospital Test Automation — Framework Rules

> **Core Principles ("One Knife Cuts All", "Respective File, Respective Task", & "Option B Venus POM"):** Each layer and file performs only its own job with zero cross-interference. Generic mechanics live once in `BasePage` & `src/utils/*`; Page Objects expose direct `Venus`-style UI control methods plus Excel-parameterized selectors with static logs; Excel owns 100% of test data, flow options, and expected patterns accessed uniformly from the scenario `row` object.

---

## 1. Layer 1 — Common Framework (`src/pages/BasePage.ts` & `src/utils/*`)

1. **Generic Responsibilities Only:**
   - `BasePage.ts` encapsulates all Playwright actions (`navigateTo`, `clickOnElement`, `clickIfVisible`, `doubleClickOnElement`, `enterValueForInputElement`, `clearInputField`, `blurElement`, `selectDropdownOption`, `keyboardType`, `pressElementKey`, `performKeyboardAction`, `hoverOverElement`), dynamic XPath parameterization (`getDynamicLocatorFromChild`), list/grid selection (`selectElementFromListOrGrid`), waits (`waitForElementToBeVisible`, `waitForElementToBeHidden`, `waitForListOfElementsToBeVisibleOrHidden`, `waitForUrlToContainText`, `waitForCondition`, `waitForPopupWindow`, `waitForNetworkRequest`, `waitForNetworkResponse`, `waitForManualOtpEntryOrAdvance`), state/attribute/validation readers (`isElementVisible`, `isAnyElementVisible`, `isElementEnabled`, `isElementDisabledState`, `getElementCount`, `getElementText`, `getTextContents`, `getAllInnerTexts`, `getElementInputValue`, `getElementAttribute`, `getElementTagName`, `getElementBoundingBox`, `hasElementCssClass`, `readFormFieldValidationState`, `hasHorizontalOverflow`, `getActiveElementTag`), screenshots (`captureFullPageScreenshot`), and interactive console prompts.
   - `src/utils/*` holds reusable assertions (`assertions.ts`), generic helpers (`helpers.ts`), Excel/config loaders (`testDataLoader.ts`, `env.ts`), custom exceptions (`exceptions.ts`), and logging/reporting (`logger.ts`, `ConsoleStepReporter.ts`).
2. **Zero Application Test Data:**
   - Never place application URLs, phone numbers, patient names, emails, OTPs, doctor names, package tiers/prices, weekday names, slot time windows, or test scenario IDs inside `BasePage.ts` or `src/utils/*`.
3. **Zero `||` Fallback Defaults:**
   - Never write `|| '...'` fallback chains for URLs, credentials, Excel fields, or test parameters. Environment configuration comes strictly from `getEnvConfig()`, and scenario data comes strictly from Excel; missing configuration or Excel data must fail fast.

---

## 2. Layer 2 — Page Objects (`AwhBookingPage.ts`, `ChatbotPage.ts`, `WhatsAppWebPage.ts`)

1. **Strict `Venus` Page Object Structure (Option B):**
   - Declare all UI element locators (`private readonly ...: Locator`) and parameterized `{0}` XPath templates at the top of the class and initialize locators inside `constructor(page)` only.
   - Declare all step log strings as static class fields (`private readonly ...Log = "..."`) at the top of the class matching `ConsoleStepReporter`'s internal action prefixes (`Navigating `, `Clicking `, `Selecting `, `Entering `, `Clearing `, `Waiting `, `Verifying `, `Reading `, `Typing `, `Submitting `, `Pressing `, `Opening `, `Closing `, `Blurring `). **Never** use `${...}` string interpolation or inline log literals inside `super.*` calls.
2. **Direct Control Methods + Excel-Parameterized Selections:**
   - Expose clean direct methods for fixed UI controls (`clickContinue()`, `clickConfirm()`, `enterFullName(value)`, `isDrawerOpen()`, `isConnectionLostVisible()`, etc.) so specs never pass magic UI key strings (`'Continue'`, `'Drawer'`, `'Full name'`) as literals.
   - Expose dynamic parameterized methods (`selectLanguage(language)`, `selectPatientType(patientType)`, `selectCarePackage(packageName)`, `selectTimeSlot(slot)`, `selectMatchedPatient(patient)`, `enterFieldByName(fieldName, value)`, `blurFieldByName(fieldName)`, `readFieldValidation(fieldName)`) strictly fed by Excel `row` values.
   - Keep **only** the unique methods needed for each page's actual screens and controls — **never** add new Page Object methods per individual test case (`TC-*`).
3. **Zero Logic, Guessing, Raw Playwright, or Assertions Inside Pages:**
   - Resolve UI options via lookup maps or `{0}` template parameters using exact UI values from Excel (zero `if / else if` synonym guessing like `hi` / `hin` / `hindi`).
   - Zero `||` fallback defaults, zero `for + waitForTimeout` polling loops, zero raw `page.evaluate` / `locator.waitFor` / `locator.count`, zero validation regexes, zero expected-data comparisons, and zero `expect()` inside Page files.
4. **Strict Per-Page Isolation:**
   - `AwhBookingPage.ts` — Web Booking Portal screens and controls only.
   - `ChatbotPage.ts` — Asha AI Chatbot widget (`.awh-widget`) only (no portal navigation methods).
   - `WhatsAppWebPage.ts` — Portal WhatsApp launcher button and `web.whatsapp.com` UI only (no portal navigation methods).

---

## 3. Layer 3 — Specs (`src/tests/web/*.spec.ts`) & Excel (`sample/web/*.xlsx`)

1. **Uniform Direct Excel Row Pattern (Zero Hardcoding):**
   - Every test loads one typed `row` object (`getWebsiteExcelData(id)` / `getChatbotExcelData(id)` / `getWhatsAppExcelData(id)`) and URL from `getEnvConfig().baseURL`.
   - Pass **all** inputs, flow options, and expected values uniformly from Excel `row` properties (`row.FullName`, `row.MobileNumber`, `row.Languages`, `row.PatientType`, `row.CarePackage`, `row.TimeSlot`, `row.FieldName`, `row.ExpectedRule`, `row.SubmitMethod`, `row.GoldPricePattern`, `row.ExpectedKeyword`, `row.ExpectedLocale`, `row.TargetUrl`, `row.ExpectedTarget`, `row.WeekScrollCount`, etc.) — **never** mix `row.Prop` with `getTestDataParam(...)`, never pass raw `'Continue'`/`'Drawer'` strings, and never hardcode regex prices (`/1,500|1500/`) or submit modes (`'enter'`/`'button'`) inside specs.
2. **Real Dynamic Flow Continuity & Clean Assertion Separation:**
   - Handle natural live UI branches dynamically via clean Page boolean checks and `BasePage.waitForCondition` waits; verify outcomes strictly via `src/utils/assertions.ts` and Playwright `expect`.
   - Zero `||` fallback chains and zero DOM `disabled`-removal hacks in specs.
   - Do not create new Excel workbooks/sheets or modify API suites unless explicitly requested.

---

## 4. Safety, Integrity & Verification Discipline

1. **Protect Working Locators & Coverage:** Preserve verified live-DOM selectors and all `200` Web test cases while refactoring cleanly; validate `npx tsc --noEmit`, `validate-200-testcases.js`, static compliance, and `playwright --list` after edits.
2. **Honest Classification:** Report observed results (`PASS`, `FAIL`, `BLOCKED`, `NEEDS INVESTIGATION`) truthfully based on inspected outputs, screenshots, and DOM snapshots — never hide real bugs or fake passes.
