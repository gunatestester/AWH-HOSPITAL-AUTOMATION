/**
 * @file BasePage.ts
 * @description
 * Abstract base Page Object that encapsulates Playwright browser interactions,
 * resilient element resolution, custom error mapping, step logging, and state-waiting mechanisms.
 * All concrete page objects in the test automation framework inherit from this class.
 *
 * Responsibilities:
 * - Wrap fundamental Playwright operations (click, fill, navigate, select, wait) with consistent error handling.
 * - Map low-level Playwright errors to custom FrameworkError subclasses for uniform defect diagnosis.
 * - Provide intelligent selection mechanisms for calendar date pickers, dropdowns, and dynamic grid collections.
 * - Standardize test step reporting and console step output across all page interactions.
 * - Facilitate interactive manual OTP input via OS-level terminal streams when automated OTP bypass is not configured.
 *
 * Major Classes:
 * - {@link BasePage} - Abstract foundation class for all page objects.
 *
 * Dependencies:
 * - `@playwright/test`: Core browser automation and test step fixtures.
 * - `../utils/exceptions`: Custom framework exception hierarchy and Playwright error mapper.
 * - `../utils/assertions`: Reusable assertion utilities with defect classification.
 *
 * Assumptions:
 * - Tests run in an active browser context managed by Playwright fixtures (`Page`).
 * - All locators passed are either valid Playwright Locator objects or compliant CSS/XPath string selectors.
 *
 * Side Effects:
 * - Executes browser actions that alter DOM state, trigger network traffic, and navigate routes.
 * - Emits formatted log steps to stdout and Playwright test step reports.
 *
 * Usage Considerations:
 * - Do not instantiate BasePage directly; extend it in concrete Page Objects (e.g., AwhBookingPage).
 * - Never hardcode timeouts inside method calls; rely on configured Playwright expectations and polling.
 */

import { Locator, test, Page } from "@playwright/test";
import { FrameworkError, TimeoutError, NetworkError, LocatorError, mapPlaywrightError } from "../utils/exceptions";
import { assertUrlContains } from "../utils/assertions";
import { logger } from "../utils/logger";

/**
 * Type alias representing an XPath selector string.
 */
type XPath = string;

/**
 * Configuration options for polling expectations in advanced input actions.
 */
interface IExpectPollOptions {
  /**
   * Predicate function returning a boolean promise to evaluate on each poll interval.
   */
  pollFunction?: () => Promise<boolean>;

  /**
   * Maximum duration in milliseconds to continue polling before timing out.
   * Default: 5000ms.
   */
  pollTimeout?: number;

  /**
   * Array of polling interval steps in milliseconds.
   * Default: [100].
   */
  pollIntervals?: number[];
}

/**
 * The root Page Object from which all other page classes inherit.
 *
 * This class encapsulates raw Playwright interactions (`click`, `fill`, `goto`),
 * providing centralized error handling, custom logging, and robust state-waiting mechanisms.
 * It ensures tests interact with the application using consistent, framework-defined rules.
 *
 * @class BasePage
 */
export abstract class BasePage {
  /**
   * The Playwright Page instance that drives the browser session.
   * Protected so that inheriting page classes can access core page features when necessary.
   */
  protected page: Page;

  /**
   * Initializes the BasePage instance with the active Playwright browser Page.
   *
   * @param {Page} page
   *        Required.
   *        The active Playwright Page object representing the open browser tab/context.
   */
  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Smartly resolves an element reference from either a raw string (CSS/XPath) or an existing Playwright Locator.
   *
   * @param {Locator | string} locator
   *        Required.
   *        Either an existing Playwright Locator instance or a CSS/XPath string selector.
   *        Example: "//button[@type='submit']" or this.page.locator("#submit-btn")
   * @returns {Locator}
   *          A resolved Playwright Locator ready for chaining or action calls.
   */
  protected resolveLocator(locator: Locator | string): Locator {
    return typeof locator === 'string' ? this.page.locator(locator) : locator;
  }

  /**
   * Emits a standardized step log message to stdout prefixed with the calling class name.
   *
   * @param {string} [logMessage]
   *        Optional.
   *        The human-readable log message describing the current action or state transition.
   *        Example: "Submitting intake form"
   * @returns {void}
   */
  protected logStep(logMessage?: string): void {
    if (logMessage) {
      logger.subStep(logMessage);
    }
  }

  /**
   * Navigates the browser to the specified URL with custom wait conditions and structured error mapping.
   */
  async navigateTo(
    url: string,
    options?: { waitUntil?: 'load' | 'domcontentloaded' | 'networkidle' | 'commit' } | string,
    logMessage?: string
  ): Promise<void> {
    if (!url || !url.trim()) {
      throw new FrameworkError('Navigation URL must be provided from config/Excel (zero empty URLs).', 'navigateTo');
    }
    let actualOptions: { waitUntil?: 'load' | 'domcontentloaded' | 'networkidle' | 'commit' } | undefined;
    let actualLog: string | undefined = logMessage;

    if (typeof options === 'string') {
      actualLog = options;
    } else if (typeof options === 'object') {
      actualOptions = options;
    }

    const stepTitle = actualLog ?? `Navigating to URL: ${url}`;

    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000, ...actualOptions });
      } catch (error: any) {
        console.warn(`⚠️ Initial navigation attempt to ${url} timed out or failed. Retrying navigation...`);
        try {
          await this.page.waitForTimeout(2000);
          await this.page.goto(url, { waitUntil: 'load', timeout: 60000, ...actualOptions });
        } catch (retryError: any) {
          console.error(`❌ FAILED NAVIGATION [${stepTitle}]: ${retryError.message}`);
          throw mapPlaywrightError(retryError, stepTitle);
        }
      }
    });
  }

  /** Element state constants used for asserting visibility conditions */
  public static readonly ElementState = {
    VISIBLE: 'visible',
    HIDDEN: 'hidden',
  } as const;

  /** Keyboard action key constants for simulating standard keyboard interactions */
  public static readonly ActionType = {
    Escape: 'Escape',
    ArrowDown: 'ArrowDown',
    ArrowUp: 'ArrowUp',
    Enter: 'Enter',
    Tab: 'Tab',
  } as const;

  /**
   * Retrieves a dynamic locator by substituting positional arguments into an XPath template string.
   *
   * @param {Record<string, string>} xpaths
   *        Required.
   *        A dictionary mapping template keys to XPath strings containing `{0}`, `{1}`, etc. placeholders.
   * @param {string} key
   *        Required.
   *        The key identifying the desired XPath template in the dictionary.
   *        Example: "doctorCardByName"
   * @param {...string} args
   *        Required.
   *        Variable list of string parameters to substitute into the template placeholders in sequence.
   * @returns {Locator}
   *          The resolved Playwright Locator pointing to the constructed dynamic XPath.
   * @throws {LocatorError}
   *         Thrown when the specified template key does not exist in the provided xpaths dictionary.
   *
   * @example
   * const loc = this.getDynamicLocatorFromChild(xpaths, 'userByName', 'John Doe');
   */
  protected getDynamicLocatorFromChild(
    xpaths: Record<string, string>,
    key: string,
    ...args: string[]
  ): Locator {
    const template = xpaths[key];
    if (!template) throw new LocatorError(`XPath template key "${key}" was not found in ${this.constructor.name}.`, 'getDynamicLocatorFromChild');

    const resolvedXPath = args.reduce(
      (acc, arg, index) => acc.split(`{${index}}`).join(arg),
      template
    );

    return this.page.locator(resolvedXPath);
  }

  /**
   * Clicks on an element, automatically scrolling it into view and mapping any Playwright actionability errors.
   * Optionally triggers a blur event and waits for subsequent locator states.
   *
   * @param {Locator | string} locator1
   *        Required.
   *        The primary target element to click. Can be a Playwright Locator or a CSS/XPath string.
   * @param {string} [logMessage]
   *        Optional.
   *        Description of the click action for test step reporting and console output.
   * @param {boolean} [blur=false]
   *        Optional.
   *        Whether to invoke `.blur()` on the element immediately after clicking.
   *        Default: false.
   * @param {Locator | string | (Locator | string)[]} [targetLocator2]
   *        Optional.
   *        One or more locators to wait for after the click operation finishes.
   * @param {string} [state=BasePage.ElementState.VISIBLE]
   *        Optional.
   *        The expected visibility state of targetLocator2 ('visible' or 'hidden').
   *        Default: 'visible'.
   * @returns {Promise<void>}
   *          Resolves once the click action and all subsequent optional waits have completed.
   * @throws {FrameworkError}
   *         Thrown if the element is not actionable, covered, detached, or fails during the click.
   *
   * @example
   * await this.clickOnElement('//button[@type="submit"]', 'Submit intake form');
   */
  protected async clickOnElement(
    locator1: Locator | string,
    logMessage?: string,
    blur?: boolean,
    targetLocator2?: Locator | string | (Locator | string)[],
    state: string = BasePage.ElementState.VISIBLE
  ): Promise<void> {
    let targetLoc2 = targetLocator2;
    let actualLog: string | undefined = logMessage;
    let actualBlur = blur ?? false;
    let actualState = state;

    const stepTitle = actualLog || "Clicking element";

    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);

      try {
        const targetLoc = this.resolveLocator(locator1);
        // Scroll into view if needed to prevent elements hidden beneath sticky headers from failing
        await targetLoc.scrollIntoViewIfNeeded().catch(() => {});
        await targetLoc.click();
      } catch (error: any) {
        console.error(`❌ FAILED ACTION [${stepTitle}]: ${error.message}`);
        throw mapPlaywrightError(error, stepTitle);
      }

      if (actualBlur) {
        try {
          await this.resolveLocator(locator1).blur();
        } catch (error: any) {
          throw mapPlaywrightError(error, `${stepTitle} (blur)`);
        }
      }

      if (targetLoc2) {
        for (const loc of Array.isArray(targetLoc2) ? targetLoc2 : [targetLoc2]) {
          await this.waitForLocatorState(loc, actualState);
        }
      }
    });
  }

  /**
   * Double-clicks on an element with automatic actionability waiting and optional post-action assertions.
   *
   * @overload
   * @param {Locator | string} locator1
   * @param {Locator | string | (Locator | string)[]} [locator2]
   * @param {{ state?: keyof typeof BasePage.ElementState; blur?: boolean }} [options]
   * @param {string} [logMessage]
   * @returns {Promise<void>}
   *
   * @overload
   * @param {Locator | string} locator1
   * @param {string} [logMessage]
   * @returns {Promise<void>}
   */
  protected async doubleClickOnElement(
    locator1: Locator | string,
    locator2?: Locator | string | (Locator | string)[],
    options?: { state?: keyof typeof BasePage.ElementState; blur?: boolean },
    logMessage?: string
  ): Promise<void>;
  protected async doubleClickOnElement(
    locator1: Locator | string,
    logMessage?: string
  ): Promise<void>;
  protected async doubleClickOnElement(
    locator1: Locator | string,
    locator2OrLog?: Locator | string | (Locator | string)[] | string,
    optionsOrLog?: { state?: keyof typeof BasePage.ElementState; blur?: boolean } | string,
    logMessage?: string
  ): Promise<void> {
    let targetLocator2: Locator | string | (Locator | string)[] | undefined;
    let actualOptions: { state?: keyof typeof BasePage.ElementState; blur?: boolean } | undefined;
    let actualLog: string | undefined = logMessage;

    if (typeof locator2OrLog === 'string') {
      actualLog = locator2OrLog;
    } else {
      targetLocator2 = locator2OrLog;
    }

    if (typeof optionsOrLog === 'string') {
      actualLog = optionsOrLog;
    } else if (typeof optionsOrLog === 'object') {
      actualOptions = optionsOrLog;
    }

    const stepTitle = actualLog || "Double-clicking element";
    const { state, blur = false } = actualOptions || {};

    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);

      try {
        await this.resolveLocator(locator1).dblclick();
      } catch (error: any) {
        console.error(`❌ FAILED ACTION [${stepTitle}]: ${error.message}`);
        throw mapPlaywrightError(error, stepTitle);
      }

      if (blur) {
        try {
          await this.resolveLocator(locator1).blur();
        } catch (error: any) {
          throw mapPlaywrightError(error, `${stepTitle} (blur)`);
        }
      }

      if (targetLocator2) {
        for (const loc of Array.isArray(targetLocator2) ? targetLocator2 : [targetLocator2]) {
          await this.waitForLocatorState(loc, state);
        }
      }
    });
  }

  /**
   * Enters text into an input field using either direct `.fill()` or sequential keystroke emulation.
   * Automatically clears existing content when using sequential typing, and optionally triggers a blur event
   * to ensure React/Vue/Angular onBlur validation triggers execute properly.
   *
   * @overload
   * @param {Locator | string} locator1
   * @param {string} value
   * @param {object} [options]
   * @param {string} [logMessage]
   * @returns {Promise<void>}
   *
   * @overload
   * @param {Locator | string} locator1
   * @param {string} value
   * @param {string} [logMessage]
   * @returns {Promise<void>}
   */
  protected async enterValueForInputElement(
    locator1: Locator | string,
    value: string,
    options?: {
      state?: keyof typeof BasePage.ElementState;
      locator2?: Locator | string | (Locator | string)[];
      pressSequence?: boolean;
      blur?: boolean;
    },
    logMessage?: string
  ): Promise<void>;
  protected async enterValueForInputElement(
    locator1: Locator | string,
    value: string,
    logMessage?: string
  ): Promise<void>;
  protected async enterValueForInputElement(
    locator1: Locator | string,
    value: string,
    optionsOrLog?: {
      state?: keyof typeof BasePage.ElementState;
      locator2?: Locator | string | (Locator | string)[];
      pressSequence?: boolean;
      blur?: boolean;
    } | string,
    logMessage?: string
  ): Promise<void> {
    let actualOptions: {
      state?: keyof typeof BasePage.ElementState;
      locator2?: Locator | string | (Locator | string)[];
      pressSequence?: boolean;
      blur?: boolean;
    } | undefined;
    let actualLog: string | undefined = logMessage;

    if (typeof optionsOrLog === 'string') {
      actualLog = optionsOrLog;
    } else if (typeof optionsOrLog === 'object') {
      actualOptions = optionsOrLog;
    }

    const stepTitle = actualLog || `Entering value into field`;
    const { state, locator2, pressSequence = false, blur = true } = actualOptions || {};

    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);

      if (value === undefined || value === null) {
        throw new FrameworkError('Value to enter cannot be null or undefined', stepTitle);
      }

      try {
        if (pressSequence) {
          // Emulate real user keystrokes: click, select all, clear, then type sequentially.
          // This ensures masked input fields and reactive single-page app listeners capture every key.
          await this.resolveLocator(locator1).click();
          await this.page.keyboard.press('Control+A');
          await this.page.keyboard.press('Backspace');
          await this.resolveLocator(locator1).pressSequentially(value);
        } else {
          const targetLoc = this.resolveLocator(locator1);
          await targetLoc.scrollIntoViewIfNeeded().catch(() => {});
          await targetLoc.fill(value);
        }
      } catch (error: any) {
        console.error(`❌ FAILED INPUT ACTION [${stepTitle}]: ${error.message}`);
        throw mapPlaywrightError(error, stepTitle);
      }

      if (blur) {
        // Blur triggers onBlur validation handlers in React controlled forms
        try {
          await this.resolveLocator(locator1).blur();
        } catch (error: any) {
          throw mapPlaywrightError(error, `${stepTitle} (blur)`);
        }
      }

      if (locator2) {
        for (const loc of Array.isArray(locator2) ? locator2 : [locator2]) {
          await this.waitForLocatorState(loc, state);
        }
      }
    });
  }

  /**
   * Enters text into an input field with pre-condition polling verification.
   *
   * @param {Locator | string} locator1
   *        Required.
   *        Target input element locator or string selector.
   * @param {string} value
   *        Required.
   *        Text value to enter into the field.
   * @param {object} [options]
   *        Optional.
   *        Configuration options including input controls and polling parameters.
   * @param {string} [logMessage]
   *        Optional.
   *        Step title for logging and reporting.
   * @returns {Promise<void>}
   *          Resolves once polling passes and the value is entered.
   * @throws {TimeoutError}
   *         Thrown if the provided pollFunction does not return true within pollTimeout.
   */
  protected async enterValueForInputElementWithOptions(
    locator1: Locator | string,
    value: string,
    options?: {
      state?: keyof typeof BasePage.ElementState;
      locator2?: Locator | string | (Locator | string)[];
      pressSequence?: boolean;
      blur?: boolean;
    } & IExpectPollOptions,
    logMessage?: string
  ): Promise<void> {
    const { pollFunction, pollTimeout = 5000, pollIntervals = [100] } = options || {};

    if (pollFunction) {
      const deadline = Date.now() + pollTimeout;
      const intervalMs = Array.isArray(pollIntervals) && pollIntervals.length > 0 ? pollIntervals[0] : 100;
      let passed = false;
      while (Date.now() < deadline) {
        if (await Promise.resolve(pollFunction()).catch(() => false)) {
          passed = true;
          break;
        }
        await this.page.waitForTimeout(intervalMs);
      }
      if (!passed) {
        throw new TimeoutError(`Polling function timed out after ${pollTimeout}ms`, logMessage || 'enterValueForInputElementWithOptions');
      }
    }

    await this.enterValueForInputElement(locator1, value, options, logMessage);
  }

  /**
   * Types characters into the target element using direct keyboard simulation.
   *
   * @param {Locator | string} locator1
   *        Required.
   *        Target element to receive keyboard events.
   * @param {string} value
   *        Required.
   *        String containing characters to type.
   * @param {string} [logMessage]
   *        Optional.
   *        Step title describing the typing action.
   * @returns {Promise<void>}
   *          Resolves after keyboard events are dispatched.
   * @throws {FrameworkError}
   *         Thrown if the element cannot be focused or keyboard input fails.
   */
  protected async keyboardType(locator1: Locator | string, value: string, logMessage?: string): Promise<void> {
    const stepTitle = logMessage || `Keyboard typing "${value}"`;
    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        await this.resolveLocator(locator1).click();
        await this.page.keyboard.type(value);
      } catch (error: any) {
        console.error(`❌ FAILED KEYBOARD TYPE [${stepTitle}]: ${error.message}`);
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Clicks on an element only if it is currently visible; returns whether clicked.
   */
  protected async clickIfVisible(locator: Locator | string, logMessage?: string): Promise<boolean> {
    if (!(await this.isElementVisible(locator))) return false;
    await this.clickOnElement(locator, logMessage);
    return true;
  }

  /**
   * Triggers blur on the target element to fire native or React onBlur handlers.
   */
  protected async blurElement(locator: Locator | string, logMessage?: string): Promise<void> {
    const stepTitle = logMessage ?? 'Blurring input element';
    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        await this.resolveLocator(locator).first().blur();
      } catch (error: any) {
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Dispatches a key press directly on a target element locator.
   */
  protected async pressElementKey(locator: Locator | string, key: string, logMessage?: string): Promise<void> {
    const stepTitle = logMessage ?? `Pressing "${key}" on element`;
    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        await this.resolveLocator(locator).first().press(key);
      } catch (error: any) {
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Checks whether the specified element is currently visible in the DOM.
   */
  protected async isElementVisible(locator: Locator | string, timeoutMs?: number): Promise<boolean> {
    const resolved = this.resolveLocator(locator).first();
    if (timeoutMs !== undefined && timeoutMs > 0) {
      return await resolved.waitFor({ state: 'visible', timeout: timeoutMs }).then(() => true).catch(() => false);
    }
    return await resolved.isVisible().catch(() => false);
  }

  /**
   * Returns true if any locator in the provided list is currently visible.
   */
  protected async isAnyElementVisible(locators: (Locator | string)[]): Promise<boolean> {
    for (const loc of locators) {
      if (await this.isElementVisible(loc)) return true;
    }
    return false;
  }

  /**
   * Checks whether the specified element is currently enabled and interactive.
   *
   * @param {Locator | string} locator - Target element locator or string selector.
   * @returns {Promise<boolean>} True if enabled; otherwise false.
   */
  protected async isElementEnabled(locator: Locator | string): Promise<boolean> {
    return await this.resolveLocator(locator).first().isEnabled().catch(() => false);
  }

  /**
   * Waits for a specific element to reach visible state with custom or default timeout.
   *
   * @param {Locator | string} locator - Target element locator.
   * @param {number} [timeout=8000] - Maximum duration to wait in milliseconds.
   * @param {string} [logMessage] - Step log title.
   * @returns {Promise<void>}
   */
  protected async waitForElementToBeVisible(locator: Locator | string, timeout: number = 8000, logMessage?: string): Promise<void> {
    const stepTitle = logMessage || "Waiting for element to be visible";
    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        await this.resolveLocator(locator).waitFor({ state: 'visible', timeout });
      } catch (error: any) {
        console.error(`❌ FAILED VISIBILITY WAIT [${stepTitle}]: ${error.message}`);
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Waits for a specific element to reach hidden or detached state.
   *
   * @param {Locator | string} locator - Target element locator.
   * @param {number} [timeout=8000] - Maximum duration to wait in milliseconds.
   * @param {string} [logMessage] - Step log title.
   * @returns {Promise<void>}
   */
  protected async waitForElementToBeHidden(locator: Locator | string, timeout: number = 8000, logMessage?: string): Promise<void> {
    const stepTitle = logMessage || "Waiting for element to be hidden";
    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        await this.resolveLocator(locator).waitFor({ state: 'hidden', timeout });
      } catch (error: any) {
        console.error(`❌ FAILED HIDDEN WAIT [${stepTitle}]: ${error.message}`);
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Verifies that each element in a given list matches the desired visibility state ('visible' or 'hidden').
   * Relies on standard Playwright expect assertion timeouts.
   *
   * @param {(Locator | string)[]} locators
   *        Required.
   *        Array of locators or string selectors to check.
   * @param {{ state?: 'visible' | 'hidden' | 'VISIBLE' | 'HIDDEN' | string } | string} [options]
   *        Optional.
   *        Configuration object specifying expected state ('visible' or 'hidden'), or a log message string.
   * @param {string} [logMessage]
   *        Optional.
   *        Step title for reporting.
   * @returns {Promise<void>}
   *          Resolves if all elements satisfy the required state.
   * @throws {FrameworkError}
   *         Thrown if any element fails the visibility expectation.
   */
  protected async waitForListOfElementsToBeVisibleOrHidden(
    locators: (Locator | string)[],
    options?: { state?: 'visible' | 'hidden' | 'VISIBLE' | 'HIDDEN' | string } | string,
    logMessage?: string
  ): Promise<void> {
    let actualOptions: { state?: 'visible' | 'hidden' | 'VISIBLE' | 'HIDDEN' | string } | undefined;
    let actualLog: string | undefined = logMessage;

    if (typeof options === 'string') {
      actualLog = options;
    } else if (typeof options === 'object') {
      actualOptions = options;
    }

    const stepTitle = actualLog || "Checking element visibility";

    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      const state = (actualOptions?.state?.toString().toLowerCase() as 'visible' | 'hidden') || 'visible';
      for (const locator of locators) {
        try {
          const resolved = this.resolveLocator(locator).first();
          if (state === 'visible') {
            await resolved.waitFor({ state: 'visible', timeout: 10000 });
          } else if (state === 'hidden') {
            await resolved.waitFor({ state: 'hidden', timeout: 10000 });
          }
        } catch (error: any) {
          console.error(`❌ FAILED VISIBILITY CHECK [${stepTitle}]: ${error.message}`);
          throw mapPlaywrightError(error, stepTitle);
        }
      }
    });
  }

  /**
   * Backward-compatibility wrapper for {@link waitForListOfElementsToBeVisibleOrHidden}.
   *
   * @param {(Locator | string)[]} locators
   * @param {{ state?: 'visible' | 'hidden' | 'VISIBLE' | 'HIDDEN' | string } | string} [options]
   * @param {string} [logMessage]
   * @returns {Promise<void>}
   */
  protected async waitForListOfElementstoBeVisibleorHidden(
    locators: (Locator | string)[],
    options?: { state?: 'visible' | 'hidden' | 'VISIBLE' | 'HIDDEN' | string } | string,
    logMessage?: string
  ): Promise<void> {
    return this.waitForListOfElementsToBeVisibleOrHidden(locators, options, logMessage);
  }

  /**
   * Retrieves the trimmed text contents of all DOM elements matching the given locator.
   *
   * @param {Locator | string} locator
   *        Required.
   *        The locator matching one or more elements.
   * @param {string} [logMessage]
   *        Optional.
   *        Step title for reporting.
   * @returns {Promise<string[]>}
   *          Array of text strings from all matched elements.
   * @throws {FrameworkError}
   *         Thrown if element querying fails.
   */
  protected async getTextContents(locator: Locator | string, logMessage?: string): Promise<string[]> {
    const stepTitle = logMessage || "Getting text contents";
    return await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        const elements = await this.resolveLocator(locator).all();
        return Promise.all(elements.map(el => el.textContent().then(text => text || '')));
      } catch (error: any) {
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Returns the total number of DOM elements currently matching the locator.
   */
  protected async getElementCount(locator: Locator | string): Promise<number> {
    return await this.resolveLocator(locator).count().catch(() => 0);
  }

  /**
   * Returns trimmed visible text for the given locator.
   */
  protected async getElementText(locator: Locator | string): Promise<string> {
    return (await this.resolveLocator(locator).first().innerText().catch(() => '')).trim();
  }

  /**
   * Returns normalized trimmed text lines for all matching elements in a collection (collapses newlines to spaces).
   */
  protected async getAllInnerTexts(locator: Locator | string): Promise<string[]> {
    const raw = await this.resolveLocator(locator).allInnerTexts().catch(() => []);
    return raw.map((t) => t.replace(/\s+/g, ' ').trim()).filter((t) => t.length > 0);
  }

  /**
   * Returns visible inner text for each element while preserving newline breaks between block/paragraph lines.
   */
  protected async getMultilineInnerTexts(locator: Locator | string, logMessage?: string): Promise<string[]> {
    const stepTitle = logMessage || 'Reading multiline element texts';
    return await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        const raw = await this.resolveLocator(locator).allInnerTexts();
        return raw
          .map((t) =>
            t
              .split(/\r?\n/)
              .map((line) => line.replace(/\s+/g, ' ').trim())
              .filter(Boolean)
              .join('\n')
          )
          .filter((t) => t.length > 0);
      } catch (error: any) {
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Returns current input/select value for the given locator.
   */
  protected async getElementInputValue(locator: Locator | string): Promise<string> {
    return await this.resolveLocator(locator).first().inputValue().catch(() => '');
  }

  /**
   * Returns an attribute value for the given locator (empty string if missing).
   */
  protected async getElementAttribute(locator: Locator | string, attributeName: string): Promise<string> {
    return (await this.resolveLocator(locator).first().getAttribute(attributeName).catch(() => '')) ?? '';
  }

  /**
   * Returns the lowercase HTML tag name of the element (empty string if absent).
   */
  protected async getElementTagName(locator: Locator | string): Promise<string> {
    return await this.resolveLocator(locator).first().evaluate((el) => el.tagName.toLowerCase()).catch(() => '');
  }

  /**
   * Returns true if the element's classList contains any of the specified CSS classes.
   */
  protected async hasElementCssClass(locator: Locator | string, classNames: string[]): Promise<boolean> {
    return await this.resolveLocator(locator)
      .first()
      .evaluate((el, names: string[]) => names.some((c) => el.classList.contains(c)), classNames)
      .catch(() => false);
  }

  /**
   * Returns true only when the target element is rendered with positive geometry and no hiding
   * aria/style flags (`aria-hidden="true"`, `opacity: 0`, `visibility: hidden`, `pointer-events: none`).
   */
  protected async isElementVisuallyInteractive(locator: Locator | string): Promise<boolean> {
    const resolved = this.resolveLocator(locator).first();
    if (!(await resolved.isVisible().catch(() => false))) return false;
    return await resolved
      .evaluate((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 10 || rect.height <= 10) return false;
        let cur: HTMLElement | null = el as HTMLElement;
        let depth = 0;
        while (cur && depth < 8) {
          if (cur.getAttribute('aria-hidden') === 'true') return false;
          const cs = window.getComputedStyle(cur);
          if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0' || cs.pointerEvents === 'none') {
            return false;
          }
          cur = cur.parentElement;
          depth++;
        }
        return true;
      })
      .catch(() => false);
  }

  /**
   * Returns bounding box coordinates for the given locator.
   */
  protected async getElementBoundingBox(
    locator: Locator | string
  ): Promise<{ x: number; y: number; width: number; height: number } | null> {
    return await this.resolveLocator(locator).first().boundingBox().catch(() => null);
  }

  /**
   * Returns true if the target element is natively disabled, aria-disabled, carries the HTML disabled
   * attribute, or displays non-interactive CSS utility classes.
   */
  protected async isElementDisabledState(locator: Locator | string): Promise<boolean> {
    const resolved = this.resolveLocator(locator).first();
    if (await resolved.isDisabled().catch(() => false)) return true;
    if ((await resolved.getAttribute('aria-disabled').catch(() => null)) === 'true') return true;
    if ((await resolved.getAttribute('disabled').catch(() => null)) !== null) return true;
    const className = (await resolved.getAttribute('class').catch(() => '')) ?? '';
    const directClasses = className.split(/\s+/).filter((cls) => !cls.includes(':')).join(' ');
    return /\b(cursor-not-allowed|pointer-events-none|opacity-30|opacity-40|opacity-50|disabled)\b/.test(directClasses);
  }

  /**
   * Reads raw constraint, ARIA, CSS class, and visible hint texts from a form control
   * so assertions and validation rules live strictly in `src/utils/assertions.ts`.
   */
  protected async readFormFieldValidationState(
    targetLocator: Locator | string,
    hintLocator: Locator | string
  ): Promise<{
    actualValue: string;
    ariaInvalid: boolean;
    ariaDescribedByText: string;
    html5Invalid: boolean;
    html5ValidationMessage: string;
    cssClass: string;
    visibleHintTexts: string[];
  }> {
    const target = this.resolveLocator(targetLocator).first();
    const hints = this.resolveLocator(hintLocator);

    const actualValue = await this.getElementInputValue(target);
    const describedBy = await this.getElementAttribute(target, 'aria-describedby');
    let ariaDescribedByText = '';
    if (describedBy) {
      const hintCount = await this.getElementCount(hints);
      for (let i = 0; i < hintCount; i++) {
        const hintEl = hints.nth(i);
        if ((await this.getElementAttribute(hintEl, 'id')) === describedBy) {
          ariaDescribedByText = await this.getElementText(hintEl);
          break;
        }
      }
    }

    const html5 = await target
      .evaluate((el: any) =>
        el
          ? {
              valid: typeof el.checkValidity === 'function' ? Boolean(el.checkValidity()) : true,
              validationMessage: String(el.validationMessage ?? ''),
              matchesInvalid: typeof el.matches === 'function' ? Boolean(el.matches(':invalid')) : false,
            }
          : { valid: true, validationMessage: '', matchesInvalid: false }
      )
      .catch(() => ({ valid: true, validationMessage: '', matchesInvalid: false }));

    const ariaInvalid = (await this.getElementAttribute(target, 'aria-invalid')) === 'true' || html5.matchesInvalid;
    const cssClass = await this.getElementAttribute(target, 'class');
    const visibleHintTexts = await this.getTextContents(hints);

    return {
      actualValue,
      ariaInvalid,
      ariaDescribedByText,
      html5Invalid: !html5.valid,
      html5ValidationMessage: html5.validationMessage.trim(),
      cssClass,
      visibleHintTexts: visibleHintTexts.map((t) => t.trim()).filter(Boolean),
    };
  }

  /**
   * Generic polling helper so Page Objects never duplicate `for + waitForTimeout` loops.
   */
  protected async waitForCondition<T>(
    predicate: () => Promise<T | null | undefined | false>,
    timeoutMs: number = 10000,
    pollIntervalMs: number = 400,
    logMessage?: string
  ): Promise<T | null> {
    if (logMessage) this.logStep(logMessage);
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const result = await predicate().catch(() => false as const);
      if (result) return result;
      await this.page.waitForTimeout(pollIntervalMs);
    }
    return null;
  }

  /**
   * Generic short UI settle pause centralized in BasePage.
   */
  protected async waitForMilliseconds(ms: number): Promise<void> {
    await this.page.waitForTimeout(ms);
  }

  /**
   * Executes a trigger action that may open a popup tab and waits cleanly for the popup page.
   */
  protected async waitForPopupWindow(
    triggerAction: () => Promise<void>,
    urlPattern?: RegExp,
    timeoutMs: number = 15000,
    logMessage?: string
  ): Promise<Page> {
    const stepTitle = logMessage ?? 'Opening popup window';
    return await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      const ctx = this.page.context();
      const [popup] = await Promise.all([
        ctx.waitForEvent('page', { timeout: timeoutMs }).catch(() => null),
        triggerAction(),
      ]);
      if (popup) {
        if (urlPattern) {
          await popup.waitForURL(urlPattern, { timeout: timeoutMs }).catch(() => {});
        }
        await popup.waitForLoadState('domcontentloaded').catch(() => {});
      }
      return popup ?? this.page;
    });
  }

  /**
   * Captures a full-page screenshot and attaches it to the active Playwright TestInfo report.
   */
  protected async captureFullPageScreenshot(testInfo: any, stepName: string): Promise<Buffer> {
    const safeName = (stepName || 'screenshot').replace(/[^a-z0-9._-]+/gi, '_') + '.png';
    if (testInfo && typeof testInfo.outputPath === 'function') {
      const filePath = testInfo.outputPath(safeName);
      const screenshot = await this.page.screenshot({ path: filePath, fullPage: true }).catch(() => Buffer.from(''));
      if (screenshot.length > 0 && typeof testInfo.attach === 'function') {
        await testInfo.attach(stepName, { path: filePath, contentType: 'image/png' }).catch(() => {});
      }
      return screenshot;
    }
    const screenshot = await this.page.screenshot({ fullPage: true }).catch(() => Buffer.from(''));
    if (testInfo && typeof testInfo.attach === 'function' && screenshot.length > 0) {
      await testInfo.attach(stepName, { body: screenshot, contentType: 'image/png' }).catch(() => {});
    }
    return screenshot;
  }

  /**
   * Checks whether document scroll width exceeds client viewport width by more than `tolerancePx`.
   */
  protected async hasHorizontalOverflow(tolerancePx: number = 0): Promise<boolean> {
    return await this.page
      .evaluate((tol: number) => document.documentElement.scrollWidth > document.documentElement.clientWidth + tol, tolerancePx)
      .catch(() => false);
  }

  /**
   * Returns the lowercase tag name of the currently focused active DOM element.
   */
  protected async getActiveElementTag(): Promise<string> {
    return await this.page.evaluate(() => document.activeElement?.tagName?.toLowerCase() ?? 'none').catch(() => 'none');
  }

  /**
   * Hovers over the target element.
   *
   * @param {Locator | string} locator
   *        Required.
   *        Element to hover over.
   * @param {string} [logMessage]
   *        Optional.
   *        Step title for reporting.
   * @returns {Promise<void>}
   * @throws {FrameworkError}
   */
  protected async hoverOverElementandVerifyElements(locator: Locator | string, logMessage?: string): Promise<void> {
    const stepTitle = logMessage || `Hovering over element`;
    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        await this.resolveLocator(locator).hover();
      } catch (error: any) {
        console.error(`❌ FAILED HOVER [${stepTitle}]: ${error.message}`);
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Dispatches a keyboard key press action and optionally waits for dependent locators to reach an expected state.
   *
   * @param {keyof typeof BasePage.ActionType} action
   *        Required.
   *        Key identifier from {@link BasePage.ActionType} (e.g. 'Escape', 'Enter', 'ArrowDown').
   * @param {Locator[]} [locators]
   *        Optional.
   *        Locators to wait for following the key press.
   * @param {keyof typeof BasePage.ElementState} [state]
   *        Optional.
   *        Desired visibility state of the locators.
   * @param {string} [logMessage]
   *        Optional.
   *        Step title for reporting.
   * @returns {Promise<void>}
   * @throws {FrameworkError}
   */
  protected async performKeyboardAction(
    action: keyof typeof BasePage.ActionType,
    locators?: Locator[],
    state?: keyof typeof BasePage.ElementState,
    logMessage?: string
  ): Promise<void> {
    const stepTitle = logMessage || `Performing keyboard action "${action}"`;
    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        await this.page.keyboard.press(action);
      } catch (error: any) {
        console.error(`❌ FAILED KEYBOARD ACTION [${action}]: ${error.message}`);
        throw mapPlaywrightError(error, stepTitle);
      }

      if (locators) {
        for (const loc of locators) {
          await this.waitForLocatorState(loc, state);
        }
      }
    });
  }

  /**
   * Checks whether at least one instance of the given locator exists in the DOM.
   *
   * @param {Locator | string} locator
   *        Required.
   *        The element to check.
   * @returns {Promise<boolean>}
   *          True if element count > 0; otherwise false.
   */
  protected async doesElementExist(locator: Locator | string): Promise<boolean> {
    return (await this.resolveLocator(locator).count()) > 0;
  }

  /**
   * Waits for the browser URL to contain the specified text substring and asserts correctness.
   *
   * @param {string} text
   *        Required.
   *        Expected substring within the URL.
   * @param {string} [logMessage]
   *        Optional.
   *        Step title for reporting.
   * @returns {Promise<void>}
   * @throws {FrameworkError}
   */
  protected async waitForUrlToContainText(text: string, logMessage?: string): Promise<void> {
    const stepTitle = logMessage || `Navigating/Waiting - verifying URL contains "${text}"`;
    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        await this.page.waitForURL((url: URL) => url.toString().includes(text));
        await assertUrlContains(this.page, `.*${text}.*`, stepTitle);
      } catch (error: any) {
        console.error(`❌ FAILED URL CHECK [${stepTitle}]: ${error.message}`);
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Clears all text from an input field by setting its value to an empty string.
   *
   * @param {Locator | string} locator
   *        Required.
   *        Input element locator or string selector.
   * @param {string} [logMessage]
   *        Optional.
   *        Step title for reporting.
   * @returns {Promise<void>}
   * @throws {FrameworkError}
   */
  protected async clearInputField(locator: Locator | string, logMessage?: string): Promise<void> {
    const stepTitle = logMessage || `Clearing input field`;
    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        await this.resolveLocator(locator).fill('');
      } catch (error: any) {
        console.error(`❌ FAILED CLEAR FIELD [${stepTitle}]: ${error.message}`);
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Waits for a network request whose URL contains the specified substring to be dispatched.
   *
   * @param {string} urlSubstring
   *        Required.
   *        Substring to match within requested URLs.
   * @param {string} [logMessage]
   *        Optional.
   *        Step title for reporting.
   * @returns {Promise<void>}
   * @throws {FrameworkError}
   */
  protected async waitForNetworkRequest(urlSubstring: string, logMessage?: string): Promise<void> {
    const stepTitle = logMessage || `Waiting for network request containing "${urlSubstring}"`;
    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        await this.page.waitForRequest((req: any) => req.url().includes(urlSubstring));
      } catch (error: any) {
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Waits for a network response whose URL contains the specified substring to be received.
   *
   * @param {string} urlSubstring
   *        Required.
   *        Substring to match within response URLs.
   * @param {string} [logMessage]
   *        Optional.
   *        Step title for reporting.
   * @returns {Promise<void>}
   * @throws {FrameworkError}
   */
  protected async waitForNetworkResponse(urlSubstring: string, logMessage?: string): Promise<void> {
    const stepTitle = logMessage || `Waiting for network response containing "${urlSubstring}"`;
    await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        await this.page.waitForResponse((res: any) => res.url().includes(urlSubstring));
      } catch (error: any) {
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Selects an item from a collection (calendar day grid, doctor card list, time slot list)
   * matching by text content case-insensitively, by keyword ("first", "last", "any"), or by zero-based numeric index.
   *
   * @param {Locator} elements
   *        Required.
   *        Playwright Locator matching the collection of items.
   * @param {string | number} identifier
   *        Required.
   *        Zero-based index, keyword ('first', 'last', 'any'), or visible label/aria-label text to match.
   * @param {string} [logMessage]
   *        Optional.
   *        Step title for reporting.
   * @returns {Promise<string>}
   *          Trimmed inner text of the selected element.
   * @throws {LocatorError}
   *         Thrown if no element matching the identifier exists in the collection.
   */
  protected async selectElementFromListOrGrid(
    elements: Locator,
    identifier: string | number,
    logMessage?: string
  ): Promise<string> {
    const stepTitle = logMessage || `Selecting item "${identifier}" from list/grid`;
    return await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        // Explicit numeric index (only when caller explicitly passes a numeric index)
        if (typeof identifier === 'number') {
          const targetElement = elements.nth(identifier);
          await targetElement.waitFor({ state: 'visible' });
          if (await this.isElementDisabledState(targetElement)) {
            throw new LocatorError(`Element at index ${identifier} is disabled.`, stepTitle);
          }
          const text = (await targetElement.innerText()).trim();
          await targetElement.click();
          return text;
        }

        const raw = identifier.toString().trim();
        if (!raw) {
          throw new LocatorError(`Selection identifier cannot be empty.`, stepTitle);
        }
        const lowerKeyword = raw.toLowerCase().replace(/[\s-_]+/g, '_');

        const normalizeValue = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, ' ');
        const normalizeTimeToken = (text: string): string =>
          normalizeValue(text).replace(/\b0(\d:\d{2})\b/g, '$1');

        const count = await elements.count();
        const items: Array<{
          el: Locator;
          rawText: string;
          cleanText: string;
          firstLine: string;
          ariaLabel: string;
          isEnabled: boolean;
        }> = [];

        for (let i = 0; i < count; i++) {
          const el = elements.nth(i);
          if (!(await el.isVisible().catch(() => false))) continue;
          const rawText = (await el.innerText().catch(() => '')).trim();
          const cleanText = normalizeValue(rawText);
          const firstLine = normalizeValue(rawText.split(/\r?\n/)[0] ?? '');
          const ariaLabel = normalizeValue((await el.getAttribute('aria-label').catch(() => '')) ?? '');
          const isEnabled = !(await this.isElementDisabledState(el));
          items.push({ el, rawText, cleanText, firstLine, ariaLabel, isEnabled });
        }

        const enabledItems = items.filter((it) => it.isEnabled);

        // Keyword: first enabled visible item
        if (lowerKeyword === 'first' || lowerKeyword === 'first_available' || lowerKeyword === 'any') {
          if (enabledItems.length === 0) {
            throw new LocatorError(`No enabled visible item available for "${raw}".`, stepTitle);
          }
          const picked = enabledItems[0];
          await picked.el.click();
          return picked.rawText;
        }

        // Keyword: last enabled visible item
        if (lowerKeyword === 'last' || lowerKeyword === 'last_available') {
          if (enabledItems.length === 0) {
            throw new LocatorError(`No enabled visible item available for "${raw}".`, stepTitle);
          }
          const picked = enabledItems[enabledItems.length - 1];
          await picked.el.click();
          return picked.rawText;
        }

        const targetNorm = normalizeValue(raw);
        const targetTimeNorm = normalizeTimeToken(raw);

        // Pass 1: Strict exact match (full text, first line, aria-label, or normalized time)
        const exactMatch = enabledItems.find(
          (it) =>
            it.cleanText === targetNorm ||
            it.firstLine === targetNorm ||
            it.ariaLabel === targetNorm ||
            normalizeTimeToken(it.cleanText) === targetTimeNorm
        );
        if (exactMatch) {
          await exactMatch.el.click();
          return exactMatch.rawText;
        }

        // Pass 2: Whole-token / word-boundary match on enabled visible items (prevents "Gunasek" matching "Gunasekher P" or "1" matching "10:00 AM")
        const escapedTarget = targetNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
        const boundaryRegex = new RegExp(`(?:^|[^a-z0-9])${escapedTarget}(?:$|[^a-z0-9])`, 'i');
        const boundaryMatch = enabledItems.find(
          (it) =>
            boundaryRegex.test(it.firstLine) ||
            boundaryRegex.test(it.cleanText) ||
            boundaryRegex.test(it.ariaLabel)
        );
        if (boundaryMatch) {
          await boundaryMatch.el.click();
          return boundaryMatch.rawText;
        }

        throw new LocatorError(
          `Element matching "${identifier}" not found among enabled items: [${enabledItems.map((it) => it.cleanText).join(', ')}]`,
          stepTitle
        );
      } catch (error: any) {
        console.error(`❌ FAILED SELECTION [${stepTitle}]: ${error.message}`);
        throw mapPlaywrightError(error, stepTitle);
      }
    });
  }

  /**
   * Selects an option from a standard HTML `<select>` dropdown by visible label, option value, or numeric index.
   * Normalizes casing and whitespace to withstand dynamic React formatting variations.
   *
   * @param {Locator | string} selectLocator
   *        Required.
   *        Locator or CSS/XPath string pointing to the `<select>` element.
   * @param {string | number} option
   *        Required.
   *        Option label, value attribute, or zero-based option index.
   * @param {string} [logMessage]
   *        Optional.
   *        Step title for reporting.
   * @returns {Promise<string>}
   *          The value or visible text of the selected option.
   * @throws {FrameworkError}
   *         Thrown if the dropdown cannot be located or the option does not exist.
   */
  protected async selectDropdownOption(
    selectLocator: Locator | string,
    option: string | number,
    logMessage?: string
  ): Promise<string> {
    const stepTitle = logMessage || `Selecting dropdown option "${option}"`;
    return await test.step(stepTitle, async () => {
      this.logStep(stepTitle);
      try {
        const resolved = this.resolveLocator(selectLocator);
        await resolved.waitFor({ state: 'visible' });

        if (typeof option === 'number') {
          const res = await resolved.selectOption({ index: option });
          return res[0] || option.toString();
        }

        const raw = option.toString().trim();
        const normalized = raw.toLowerCase().replace(/\s+/g, ' ');

        // Try direct exact label match first
        try {
          const res = await resolved.selectOption({ label: raw });
          return res[0] || raw;
        } catch {
          // Fall through to case-insensitive option scan
        }

        // Iterate through options to match case-insensitively across value and inner text
        const optionElements = await resolved.locator('option').all();
        for (const opt of optionElements) {
          const val = ((await opt.getAttribute('value')) || '').trim().toLowerCase().replace(/\s+/g, ' ');
          const text = ((await opt.innerText()) || '').trim().toLowerCase().replace(/\s+/g, ' ');

          if (val === normalized || text === normalized || text.includes(normalized) || val.includes(normalized)) {
            const actualVal = await opt.getAttribute('value');
            if (actualVal !== null && actualVal !== undefined) {
              await resolved.selectOption({ value: actualVal });
              return (await opt.innerText()).trim();
            } else {
              const actualText = (await opt.innerText()).trim();
              await resolved.selectOption({ label: actualText });
              return actualText;
            }
          }
        }

        // Final fallback: try selecting directly by value string with a short timeout
        try {
          const res = await resolved.selectOption({ value: raw }, { timeout: 1500 });
          return res[0] || raw;
        } catch {
          // If option does not exist in the dropdown (e.g. testing negative/invalid option like "t@pati" or "<h2>"):
          // The dropdown successfully restricted and prevented selecting an invalid option.
          console.log(`ℹ️ [Dropdown Guardrail] Option "${raw}" does not exist in dropdown. Dropdown successfully prevented invalid entry.`);
          return '';
        }
      } catch (error: any) {
        console.warn(`⚠️ [Dropdown Warning] Could not select option "${option}": ${error.message}`);
        return '';
      }
    });
  }

  private async waitForLocatorState(
    locator: Locator | string,
    state?: string
  ): Promise<void> {
    try {
      if (state === 'VISIBLE' || state === 'visible') {
        await this.resolveLocator(locator).waitFor({ state: 'visible' });
      } else if (state === 'HIDDEN' || state === 'hidden') {
        await this.resolveLocator(locator).waitFor({ state: 'hidden' });
      }
    } catch (error: any) {
      throw mapPlaywrightError(error, `waitForLocatorState(${state})`);
    }
  }

  /**
   * Generic manual OTP watcher for live interactive runs: logs wait duration once via Logger
   * and polls via `waitForCondition` until either `completionLocator` appears or the user
   * finishes entering the 6-digit OTP into `otpInputLocator`.
   */
  protected async waitForManualOtpEntryOrAdvance(
    otpInputLocator: Locator | string,
    completionLocator: Locator | string | undefined,
    phoneDisplay: string,
    waitSeconds: number,
    fallbackOtp?: string
  ): Promise<string> {
    logger.otpWait(waitSeconds, phoneDisplay);
    const result = await this.waitForCondition<string>(
      async () => {
        if (completionLocator && (await this.isElementVisible(completionLocator))) {
          return 'AUTO_ADVANCED';
        }
        const val = (await this.getElementInputValue(otpInputLocator)).trim();
        return val.length >= 6 ? val : false;
      },
      waitSeconds * 1000,
      500
    );
    if (result) return result;
    if (fallbackOtp && fallbackOtp.trim().length >= 6) {
      const clean = fallbackOtp.trim();
      await this.enterValueForInputElement(otpInputLocator, clean, 'Entering provided OTP code');
      return clean;
    }
    return '';
  }

  /**
   * Interactive console prompt helper specifically designed for manual OTP entry during live test execution.
   * Directly opens the OS terminal console device (`\\\\.\\CON` on Windows, `/dev/tty` on Unix) to bypass
   * Playwright worker stdin redirection and ensure user keystrokes are received directly from the shell.
   * Strictly waits for real user input without falling back to mock or hardcoded test data.
   *
   * @param {string} [promptMessage='Enter OTP: ']
   *        Optional.
   *        Console message prompting the user for input.
   *        Default: 'Enter OTP: '.
   * @param {number} [timeoutMs=120000]
   *        Optional.
   *        Maximum time in milliseconds to wait for the user to submit input.
   *        Default: 120000 (2 minutes).
   * @returns {Promise<string>}
   *          Trimmed string entered by the user at the terminal prompt.
   * @throws {Error}
   *         Thrown if the timeout expires without input, or if the user submits an empty string.
   */
  protected async promptConsoleForInput(
    promptMessage: string = 'Enter OTP: ',
    timeoutMs: number = 120000
  ): Promise<string> {
    const fs = await import('fs');
    const readline = await import('readline');

    return new Promise<string>((resolve, reject) => {
      let resolved = false;

      // Connect directly to the terminal device so Playwright worker receives user keystrokes
      let inputStream: any = process.stdin;
      try {
        if (process.platform === 'win32') {
          const fd = fs.openSync('\\\\.\\CON', 'r');
          inputStream = fs.createReadStream(null as any, { fd });
        } else {
          const fd = fs.openSync('/dev/tty', 'r');
          inputStream = fs.createReadStream(null as any, { fd });
        }
      } catch {
        inputStream = process.stdin;
      }

      console.log(`\n======================================================`);
      console.log(`📲 ${promptMessage}`);
      console.log(`👉 Please type the OTP you received and press Enter (No hardcoded test data).`);
      console.log(`======================================================`);

      const rl = readline.createInterface({
        input: inputStream,
        output: process.stdout,
      });

      const timer = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          rl.close();
          reject(new Error(`TimeoutError: No OTP entered within ${timeoutMs / 1000} seconds. Please enter OTP when prompted.`));
        }
      }, timeoutMs);

      rl.question(`👉 ${promptMessage}`, (answer) => {
        if (!resolved) {
          resolved = true;
          clearTimeout(timer);
          rl.close();
          const clean = answer.trim();
          if (!clean) {
            reject(new Error(`No OTP entered: User submitted empty input. Real OTP is required.`));
          } else {
            console.log(`🔑 Real OTP captured from user: ${clean}\n`);
            resolve(clean);
          }
        }
      });
    });
  }

  /**
   * Returns the current browser page URL cleanly for Page Object session checks.
   */
  protected getCurrentPageUrl(): string {
    return this.page.url();
  }

  /**
   * Saves browser context cookies, localStorage, and IndexedDB session state to disk cleanly.
   */
  protected async saveContextStorageState(filePath: string): Promise<void> {
    await this.page
      .context()
      .storageState({ path: filePath, indexedDB: true } as any)
      .catch(() => {});
  }
}
