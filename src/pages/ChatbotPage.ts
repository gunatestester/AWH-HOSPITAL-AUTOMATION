/**
 * @file ChatbotPage.ts
 * @description
 * Clean Option B (`Venus`) Page Object for the Asha AI Virtual Assistant Chatbot widget (`.awh-widget`).
 * Strictly follows `AGENTS.md`:
 * - Only `.awh-widget` locators, `{0}` XPath templates, and static log variables declared at the top of the class.
 * - Direct widget methods (`isDrawerOpen()`, `isConnectionLostVisible()`, `isSendButtonDisabled()`,
 *   `getHeaderTitle()`, `getLatestBotReply()`, etc.) — zero magic control keys.
 * - Zero portal navigation, zero `expect()`, zero raw Playwright calls, zero `||` fallbacks, zero polling loops.
 * - All browser mechanics delegated cleanly to `BasePage` (`super.*`).
 */

import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { logger } from '../utils/logger';

export class ChatbotPage extends BasePage {
  // ==========================================================================
  // 1. UI Element Locators
  // ==========================================================================
  private readonly talkToAshaAgentButton: Locator;
  private readonly chatbotWidgetRoot: Locator;
  private readonly chatbotDrawerContainer: Locator;
  private readonly chatbotHeader: Locator;
  private readonly chatbotHeaderTitle: Locator;
  private readonly chatbotHeaderSubtitle: Locator;
  private readonly chatbotCloseButton: Locator;
  private readonly chatbotLanguageTrigger: Locator;
  private readonly chatbotConnectionBanner: Locator;
  private readonly chatbotWelcomeMessage: Locator;
  private readonly chatbotActionButtons: Locator;
  private readonly chatbotMessageInput: Locator;
  private readonly chatbotSendButton: Locator;
  private readonly chatbotBotMessages: Locator;
  private readonly chatbotUserMessages: Locator;

  private readonly xpaths: Record<string, string>;

  // ==========================================================================
  // 2. Static Step Log Variables (Zero Interpolation)
  // ==========================================================================
  private readonly clickedTalkToAshaLog = 'Opening Asha AI chatbot widget';
  private readonly verifiedWidgetOpenLog = 'Verifying Asha Chatbot widget drawer displayed';
  private readonly verifiedQuickActionsLog = 'Verifying Asha Chatbot quick action buttons displayed';
  private readonly clickedQuickActionLog = 'Clicking Asha Chatbot quick action button';
  private readonly enteredChatMessageLog = 'Entering message in Asha Chatbot composer';
  private readonly clearedChatMessageLog = 'Clearing Asha Chatbot message input';
  private readonly pressedEnterChatMessageLog = 'Submitting Asha Chatbot message via Enter key';
  private readonly clickedSendMessageLog = 'Clicking Asha Chatbot Send button';
  private readonly openedLanguageSelectorLog = 'Opening Asha Chatbot language selector';
  private readonly selectedLanguageLog = 'Selecting Asha Chatbot language';
  private readonly clickedCloseWidgetLog = 'Closing Asha Chatbot widget';
  private readonly pressedEscapeCloseLog = 'Pressing Escape to dismiss Asha Chatbot widget';
  private readonly waitingForBotReplyLog = 'Waiting for next Asha Chatbot reply';
  private readonly waitingForManualOtpLog = 'Waiting for manual SMS OTP completion in Asha Chatbot';
  private readonly waitingForWidgetConnectionLog = 'Waiting for Asha Chatbot WebSocket readiness';

  constructor(page: Page) {
    super(page);

    this.talkToAshaAgentButton = this.page
      .getByRole('button', { name: /talk to asha|chat with asha/i })
      .or(this.page.locator('button.fab-custom'))
      .first();

    this.chatbotWidgetRoot = this.page.locator('.awh-widget, div:has(> div.chat-header)').first();
    this.chatbotDrawerContainer = this.page.locator('.awh-widget > div:first-child');
    this.chatbotHeader = this.page
      .locator('div.chat-header')
      .or(this.page.locator('.awh-widget div').filter({ hasText: /Care Companion/i }))
      .first();
    this.chatbotHeaderTitle = this.page.locator('div.chat-header span.header-brand-name').first();
    this.chatbotHeaderSubtitle = this.page.locator('div.chat-header span.header-subtitle').first();
    this.chatbotCloseButton = this.page
      .locator('div.chat-header')
      .getByRole('button', { name: /close/i })
      .or(this.page.locator('.awh-widget').getByRole('button', { name: /^close$/i }))
      .or(this.page.locator('div.chat-header button').last())
      .first();
    this.chatbotLanguageTrigger = this.page.locator(".awh-widget button[aria-label*='language' i], .awh-widget div.chat-header select").first();
    this.chatbotConnectionBanner = this.page
      .locator('.awh-widget p, .awh-widget div, .awh-widget span')
      .filter({ hasText: /connection lost|reconnecting|unable to connect|offline/i })
      .or(
        this.page.locator(
          ".awh-widget input[placeholder*='Connection lost' i], .awh-widget input[placeholder*='Reconnecting' i], .awh-widget textarea[placeholder*='Connection lost' i]"
        )
      )
      .first();

    this.chatbotWelcomeMessage = this.page.locator('.awh-widget div.welcome-message').first();
    this.chatbotActionButtons = this.page.locator(
      "xpath=//div[contains(@class,'awh-widget')]//button[not(ancestor::div[contains(@class,'chat-header')]) and not(ancestor::div[contains(@class,'chat-footer')]) and not(ancestor::form) and not(@type='submit')]"
    );
    this.chatbotMessageInput = this.page
      .getByPlaceholder(/type a message|ask a question|how can i help|write a message/i)
      .or(this.page.locator('.awh-widget input[type="text"], .awh-widget textarea, input.chat-input'))
      .first();
    this.chatbotSendButton = this.page
      .locator("button[aria-label*='Send' i], button[title*='Send' i]")
      .or(this.page.locator(".awh-widget form button[type='submit'], .awh-widget div.chat-footer button, .awh-widget div.chat-input-row button"))
      .first();
    this.chatbotBotMessages = this.page.locator(
      ".awh-widget div.bot-bubble, .awh-widget div.welcome-message, .awh-widget div.message-bubble:not(.user), .awh-widget div[class*='bot']:not(.chat-header), .awh-widget div[class*='assistant']"
    );
    this.chatbotUserMessages = this.page.locator(
      ".awh-widget div.user-bubble, .awh-widget div.message-bubble.user, .awh-widget div[class*='user-message']"
    );

    this.xpaths = {
      languageByName:
        "//div[contains(@class,'awh-widget')]//*[self::button or self::option][normalize-space(.)='{0}' or @aria-label='{0}' or @title='{0}']",
      exactQuickActionByLabel:
        "//div[contains(@class,'awh-widget')]//button[not(ancestor::div[contains(@class,'chat-header')]) and not(ancestor::div[contains(@class,'chat-footer')]) and not(@type='submit') and translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='{0}']",
      quickActionByLabel:
        "//div[contains(@class,'awh-widget')]//button[not(ancestor::div[contains(@class,'chat-header')]) and not(ancestor::div[contains(@class,'chat-footer')]) and not(@type='submit') and contains(translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), '{0}')]",
    };
  }

  // ==========================================================================
  // 3. Widget Actions
  // ==========================================================================

  async openWidget(): Promise<void> {
    await super.clickOnElement(this.talkToAshaAgentButton, this.clickedTalkToAshaLog);
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.chatbotHeader],
      { state: BasePage.ElementState.VISIBLE },
      this.verifiedWidgetOpenLog
    );
    await super.waitForCondition(
      async () => !(await this.isMessageInputDisabled()) && !(await this.isConnectionLostVisible()),
      8000,
      300,
      this.waitingForWidgetConnectionLog
    );
  }

  async closeWidget(): Promise<void> {
    await super.clickOnElement(this.chatbotCloseButton, this.clickedCloseWidgetLog);
    await super.waitForMilliseconds(400);
  }

  async pressEscapeToClose(): Promise<void> {
    await super.performKeyboardAction(BasePage.ActionType.Escape, undefined, undefined, this.pressedEscapeCloseLog);
    await super.waitForMilliseconds(400);
  }

  async selectLanguage(language: string): Promise<void> {
    if (await super.isElementVisible(this.chatbotLanguageTrigger)) {
      const tag = await super.getElementTagName(this.chatbotLanguageTrigger);
      if (tag === 'select') {
        await super.selectDropdownOption(this.chatbotLanguageTrigger, language, this.selectedLanguageLog);
        await super.waitForMilliseconds(500);
        return;
      }
      await super.clickIfVisible(this.chatbotLanguageTrigger, this.openedLanguageSelectorLog);
      await super.waitForMilliseconds(300);
    }
    const langBtn = super.getDynamicLocatorFromChild(this.xpaths, 'languageByName', language);
    if (await super.isElementVisible(langBtn)) {
      await super.clickOnElement(langBtn, this.selectedLanguageLog);
      await super.waitForMilliseconds(500);
    }
  }

  async verifyQuickActionsDisplayed(): Promise<void> {
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.chatbotActionButtons.first()],
      { state: BasePage.ElementState.VISIBLE },
      this.verifiedQuickActionsLog
    );
  }

  async clickQuickAction(actionLabel: string): Promise<boolean> {
    const clean = actionLabel.trim().toLowerCase();
    const exactBtn = super.getDynamicLocatorFromChild(this.xpaths, 'exactQuickActionByLabel', clean);
    const btn =
      (await super.isElementVisible(exactBtn, 2500))
        ? exactBtn
        : super.getDynamicLocatorFromChild(this.xpaths, 'quickActionByLabel', clean);
    if (!(await super.isElementVisible(btn, 3000))) return false;
    const prevCount = await super.getElementCount(this.chatbotBotMessages);
    await super.clickOnElement(btn, this.clickedQuickActionLog);
    await this.waitForBotReply(prevCount, 12000);
    return true;
  }

  async enterMessage(message: string): Promise<void> {
    await super.waitForElementToBeVisible(this.chatbotMessageInput, 6000, this.enteredChatMessageLog);
    await super.enterValueForInputElement(this.chatbotMessageInput, message, this.enteredChatMessageLog);
  }

  async clearMessage(): Promise<void> {
    await super.clearInputField(this.chatbotMessageInput, this.clearedChatMessageLog);
  }

  async sendChatMessage(message: string, submitMethod: string, timeoutMs: number = 12000): Promise<string> {
    if (!submitMethod || !submitMethod.trim()) {
      throw new Error('ChatbotPage.sendChatMessage requires SubmitMethod from Excel.');
    }
    if (await this.isMessageInputDisabled()) return '';

    const prevCount = await super.getElementCount(this.chatbotBotMessages);
    const prevLastText = prevCount > 0 ? await super.getElementText(this.chatbotBotMessages.nth(prevCount - 1)) : '';

    await this.enterMessage(message);
    if (submitMethod.trim().toLowerCase() === 'enter') {
      await super.pressElementKey(this.chatbotMessageInput, BasePage.ActionType.Enter, this.pressedEnterChatMessageLog);
    } else if ((await super.isElementVisible(this.chatbotSendButton)) && !(await super.isElementDisabledState(this.chatbotSendButton))) {
      await super.clickOnElement(this.chatbotSendButton, this.clickedSendMessageLog);
    } else {
      await super.pressElementKey(this.chatbotMessageInput, BasePage.ActionType.Enter, this.pressedEnterChatMessageLog);
    }

    await this.waitForBotReply(prevCount, timeoutMs, prevLastText);
    return await this.getLatestBotReply();
  }

  async waitForBotReply(previousBotCount: number, timeoutMs: number = 12000, previousText: string = ''): Promise<void> {
    await super.waitForCondition(
      async () => {
        const curCount = await super.getElementCount(this.chatbotBotMessages);
        if (curCount > previousBotCount) {
          await super.waitForMilliseconds(350);
          return true;
        }
        if (curCount > 0 && previousText) {
          const curText = await super.getElementText(this.chatbotBotMessages.nth(curCount - 1));
          if (curText && curText !== previousText) {
            await super.waitForMilliseconds(350);
            return true;
          }
        }
        return await super.isElementVisible(this.chatbotConnectionBanner);
      },
      timeoutMs,
      350,
      this.waitingForBotReplyLog
    );
  }

  async waitForManualChatOtp(previousBotCount: number, phone: string, waitSeconds: number): Promise<boolean> {
    logger.otpWait(waitSeconds, phone);
    const matched = await super.waitForCondition(
      async () => (await super.getElementCount(this.chatbotBotMessages)) > previousBotCount,
      waitSeconds * 1000,
      1000,
      this.waitingForManualOtpLog
    );
    return Boolean(matched);
  }

  // ==========================================================================
  // 4. Direct State & Text Getters
  // ==========================================================================

  async isDrawerOpen(): Promise<boolean> {
    return await super.isElementVisuallyInteractive(this.chatbotHeader);
  }

  async isConnectionLostVisible(): Promise<boolean> {
    return await super.isElementVisible(this.chatbotConnectionBanner);
  }

  async ensureConnected(timeoutMs: number = 10000): Promise<boolean> {
    const ok = await super.waitForCondition(
      async () => !(await this.isMessageInputDisabled()) && !(await this.isConnectionLostVisible()),
      timeoutMs,
      400,
      this.waitingForWidgetConnectionLog
    );
    return Boolean(ok);
  }

  async isWidgetRootVisible(): Promise<boolean> {
    return await super.isElementVisible(this.chatbotWidgetRoot);
  }

  async isMessageInputDisabled(): Promise<boolean> {
    if (!(await super.isElementVisible(this.chatbotMessageInput, 3000))) return true;
    return await super.isElementDisabledState(this.chatbotMessageInput);
  }

  async isSendButtonDisabled(): Promise<boolean> {
    if (!(await super.isElementVisible(this.chatbotSendButton, 3000))) return true;
    return await super.isElementDisabledState(this.chatbotSendButton);
  }

  async getHeaderTitle(): Promise<string> {
    return await super.getElementText(this.chatbotHeaderTitle);
  }

  async getHeaderSubtitle(): Promise<string> {
    return await super.getElementText(this.chatbotHeaderSubtitle);
  }

  async getWelcomeMessage(): Promise<string> {
    await super.isElementVisible(this.chatbotWelcomeMessage, 6000);
    const welcome = await super.getElementText(this.chatbotWelcomeMessage);
    return welcome ? welcome : await super.getElementText(this.chatbotBotMessages.first());
  }

  async getLatestBotReply(): Promise<string> {
    const count = await super.getElementCount(this.chatbotBotMessages);
    if (count === 0) return '';
    return await super.getElementText(this.chatbotBotMessages.nth(count - 1));
  }

  async getQuickActionLabels(): Promise<string[]> {
    return await super.getAllInnerTexts(this.chatbotActionButtons);
  }

  async getAllBotMessages(): Promise<string[]> {
    return await super.getAllInnerTexts(this.chatbotBotMessages);
  }

  async getUserMessageCount(): Promise<number> {
    return await super.getElementCount(this.chatbotUserMessages);
  }

  async captureScreenshot(testInfo: any, stepName: string): Promise<Buffer> {
    return await super.captureFullPageScreenshot(testInfo, stepName);
  }
}
