/**
 * @file WhatsAppWebPage.ts
 * @description
 * Clean Option B (`Venus`) Page Object for the portal WhatsApp helpline launcher and `web.whatsapp.com` UI.
 * Strictly follows `AGENTS.md`:
 * - Only WhatsApp helpline button and WhatsApp Web locators + static log variables declared at top of class.
 * - Direct UI methods (`isFloatingButtonVisible()`, `isQrCodeVisible()`, `getHelplineHref()`, etc.)
 *   — zero magic control keys.
 * - Zero portal navigation, zero `expect()`, zero raw Playwright calls, zero `||` fallbacks, zero polling loops.
 * - All browser mechanics delegated cleanly to `BasePage` (`super.*`).
 */

import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { logger } from '../utils/logger';

export class WhatsAppWebPage extends BasePage {
  // ==========================================================================
  // 1. UI Element Locators
  // ==========================================================================
  private readonly whatsAppFloatingButton: Locator;
  private readonly whatsAppButtonIcon: Locator;
  private readonly qrCanvas: Locator;
  private readonly qrContainer: Locator;
  private readonly chatSearchInput: Locator;
  private readonly chatInputField: Locator;
  private readonly sendButton: Locator;
  private readonly dialogSendButton: Locator;
  private readonly continueToChatButton: Locator;
  private readonly incomingMessageBubbles: Locator;
  private readonly interactiveButtons: Locator;
  private readonly latestBubbleInteractiveButtons: Locator;

  private readonly xpaths: Record<string, string>;

  // ==========================================================================
  // 2. Static Step Log Variables (Zero Interpolation)
  // ==========================================================================
  private readonly verifiedWhatsAppBtnLog = 'Verifying floating WhatsApp helpline button visible';
  private readonly clickedWhatsAppBtnLog = 'Clicking floating WhatsApp helpline launcher button';
  private readonly clickedWhatsAppPopupLog = 'Opening WhatsApp helpline gateway in popup tab';
  private readonly openedWhatsAppWebLog = 'Opening WhatsApp Web gateway session';
  private readonly clickedContinueToChatLog = 'Clicking WhatsApp Web gateway continue action';
  private readonly waitingForChatComposerLog = 'Waiting for WhatsApp Web message input';
  private readonly focusingChatComposerLog = 'Focusing WhatsApp Web message input';
  private readonly typingChatMessageLog = 'Entering WhatsApp message text';
  private readonly pressedEnterMessageLog = 'Sending WhatsApp message via Enter key';
  private readonly clickedSendMessageLog = 'Clicking WhatsApp Send button';
  private readonly clickedDialogSendMessageLog = 'Clicking WhatsApp dialog Send button';
  private readonly selectedInteractiveOptionLog = 'Clicking interactive WhatsApp option button';
  private readonly waitingForIncomingReplyLog = 'Waiting for new incoming WhatsApp bot reply';
  private readonly waitingForWhatsAppReadyLog = 'Waiting for WhatsApp Web QR or chat workspace readiness';
  private readonly waitingForQrVerificationLog = 'Waiting for WhatsApp Web QR scan pairing verification';

  constructor(page: Page) {
    super(page);

    this.whatsAppFloatingButton = this.page
      .locator("//a[contains(@href, 'wa.me') or contains(@href, 'whatsapp.com') or contains(@aria-label, 'WhatsApp')]")
      .first();
    this.whatsAppButtonIcon = this.page
      .locator("//a[contains(@href, 'wa.me') or contains(@href, 'whatsapp.com') or contains(@aria-label, 'WhatsApp')]//*[name()='svg']")
      .first();

    this.qrCanvas = this.page.locator('canvas[aria-label*="Scan" i], canvas[aria-label*="QR" i], div[data-ref] canvas').first();
    this.qrContainer = this.page
      .locator('div[data-ref], div[data-testid="qrcode"], div:has(> canvas[aria-label*="Scan" i])')
      .first();
    this.chatSearchInput = this.page.locator('div[contenteditable="true"][data-tab="3"], div[data-testid="chat-list-search"]').first();
    this.chatInputField = this.page
      .locator('#main footer div[contenteditable="true"][data-tab="10"], #main footer div[contenteditable="true"][role="textbox"], footer div[contenteditable="true"]')
      .first();
    this.sendButton = this.page
      .locator('#main footer button[aria-label="Send"], #main footer span[data-icon="wds-ic-send-filled"], #main footer span[data-icon="send"], button[data-testid="compose-btn-send"], button[aria-label="Send"]')
      .first();
    this.dialogSendButton = this.page
      .locator('div[role="dialog"] span[data-icon="wds-ic-send-filled"], div[role="dialog"] span[data-icon="send"], div[role="dialog"] button[aria-label*="Send" i]')
      .first();
    this.continueToChatButton = this.page
      .locator('a#action-button, a[href*="web.whatsapp.com"], button:has-text("Continue to Chat"), a:has-text("use WhatsApp Web"), a:has-text("Continue to WhatsApp Web")')
      .first();
    this.incomingMessageBubbles = this.page.locator(
      "xpath=//div[@id='main']//div[contains(@class,'focusable-list-item')][.//div[@data-testid='msg-container']][not(.//span[@aria-label='You:'])][not(.//span[@data-testid='tail-out'])][not(.//div[@data-testid='msg-meta']//span[@aria-label])][not(.//div[@data-testid='msg-meta']//*[name()='title'][contains(.,'wds-ic-')])]"
    );
    this.interactiveButtons = this.page.locator(
      "xpath=//div[@id='main']//div[contains(@class,'focusable-list-item')][.//div[@data-testid='msg-container']][not(.//span[@aria-label='You:'])][not(.//span[@data-testid='tail-out'])][not(.//div[@data-testid='msg-meta']//span[@aria-label])][not(.//div[@data-testid='msg-meta']//*[name()='title'][contains(.,'wds-ic-')])]//*[(@role='button' and @tabindex='0') or self::button][not(@aria-disabled='true')][not(@aria-label='Message feedback')][not(@aria-label='Quoted message')][not(@aria-label='React')][not(@aria-label='Forward')][normalize-space(.)!=''] | //div[@role='dialog']//*[@role='button' or self::button or self::li or @role='radio' or @role='option'][normalize-space(.)!='']"
    );
    this.latestBubbleInteractiveButtons = this.page.locator(
      "xpath=(//div[@id='main']//div[contains(@class,'focusable-list-item')][.//div[@data-testid='msg-container']][not(.//span[@aria-label='You:'])][not(.//span[@data-testid='tail-out'])][not(.//div[@data-testid='msg-meta']//span[@aria-label])][not(.//div[@data-testid='msg-meta']//*[name()='title'][contains(.,'wds-ic-')])])[last()]//*[(@role='button' and @tabindex='0') or self::button][not(@aria-disabled='true')][not(@aria-label='Message feedback')][not(@aria-label='Quoted message')][not(@aria-label='React')][not(@aria-label='Forward')][normalize-space(.)!=''] | //div[@role='dialog']//*[@role='button' or self::button or self::li or @role='radio' or @role='option'][normalize-space(.)!='']"
    );

    this.xpaths = {
      exactInteractiveOptionByLabel:
        "(//div[@id='main']//div[contains(@class,'focusable-list-item')][.//div[@data-testid='msg-container']][not(.//span[@aria-label='You:'])][not(.//span[@data-testid='tail-out'])][not(.//div[@data-testid='msg-meta']//span[@aria-label])][not(.//div[@data-testid='msg-meta']//*[name()='title'][contains(.,'wds-ic-')])])[last()]//*[(@role='button' and @tabindex='0') or self::button][not(@aria-disabled='true')][not(@aria-label='Message feedback')][not(@aria-label='Quoted message')][not(@aria-label='React')][not(@aria-label='Forward')][translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='{0}'] | //div[@role='dialog']//*[@role='button' or self::button or self::li or @role='radio' or @role='option'][translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')='{0}']",
      interactiveOptionByLabel:
        "(//div[@id='main']//div[contains(@class,'focusable-list-item')][.//div[@data-testid='msg-container']][not(.//span[@aria-label='You:'])][not(.//span[@data-testid='tail-out'])][not(.//div[@data-testid='msg-meta']//span[@aria-label])][not(.//div[@data-testid='msg-meta']//*[name()='title'][contains(.,'wds-ic-')])])[last()]//*[(@role='button' and @tabindex='0') or self::button][not(@aria-disabled='true')][not(@aria-label='Message feedback')][not(@aria-label='Quoted message')][not(@aria-label='React')][not(@aria-label='Forward')][contains(translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), '{0}')] | //div[@role='dialog']//*[@role='button' or self::button or self::li or @role='radio' or @role='option'][contains(translate(normalize-space(.), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), '{0}')]",
    };
  }

  // ==========================================================================
  // 3. Portal Helpline & WhatsApp Web Actions
  // ==========================================================================

  async verifyHelplineButtonDisplayed(): Promise<void> {
    await super.waitForListOfElementsToBeVisibleOrHidden(
      [this.whatsAppFloatingButton],
      { state: BasePage.ElementState.VISIBLE },
      this.verifiedWhatsAppBtnLog
    );
  }

  async clickHelplineButton(): Promise<void> {
    await super.clickOnElement(this.whatsAppFloatingButton, this.clickedWhatsAppBtnLog);
  }

  async clickHelplineButtonForPopup(): Promise<Page> {
    return await super.waitForPopupWindow(
      () => this.clickHelplineButton(),
      /whatsapp|wa\.me/i,
      15000,
      this.clickedWhatsAppPopupLog
    );
  }

  async getHelplineHref(): Promise<string> {
    return await super.getElementAttribute(this.whatsAppFloatingButton, 'href');
  }

  async getHelplineTarget(): Promise<string> {
    return await super.getElementAttribute(this.whatsAppFloatingButton, 'target');
  }

  async getHelplineAriaLabel(): Promise<string> {
    return await super.getElementAttribute(this.whatsAppFloatingButton, 'aria-label');
  }

  async getHelplineBoundingBox(): Promise<{ x: number; y: number; width: number; height: number } | null> {
    return await super.getElementBoundingBox(this.whatsAppFloatingButton);
  }

  async openWhatsAppWeb(baseWebUrl: string, phone?: string, initialText?: string): Promise<void> {
    if (!baseWebUrl || !baseWebUrl.trim()) {
      throw new Error('WhatsAppWebPage.openWhatsAppWeb requires WhatsAppWebUrl from Excel.');
    }
    if (!initialText && (await this.isChatComposerVisible())) {
      return;
    }
    let targetUrl = baseWebUrl.trim();
    if (!targetUrl.endsWith('/')) targetUrl += '/';
    if (phone) {
      targetUrl += `send?phone=${phone.replace(/\D/g, '')}`;
      if (initialText) {
        targetUrl += `&text=${encodeURIComponent(initialText)}`;
      }
    }
    await super.navigateTo(targetUrl, undefined, this.openedWhatsAppWebLog);
    await super.waitForCondition(
      async () => {
        if (await super.isElementVisible(this.continueToChatButton)) {
          await super.clickIfVisible(this.continueToChatButton, this.clickedContinueToChatLog);
        }
        return (await this.isChatComposerVisible()) || (await this.isQrCodeVisible());
      },
      60000,
      500,
      this.waitingForWhatsAppReadyLog
    );
  }

  async saveSessionState(stateFilePath: string): Promise<void> {
    await super.saveContextStorageState(stateFilePath);
  }

  async flushSession(): Promise<void> {
    await super.waitForMilliseconds(1200);
  }

  async isFloatingButtonVisible(): Promise<boolean> {
    return await super.isElementVisible(this.whatsAppFloatingButton);
  }

  async isFloatingIconVisible(): Promise<boolean> {
    return await super.isElementVisible(this.whatsAppButtonIcon);
  }

  async isQrCodeVisible(): Promise<boolean> {
    if (await this.isAuthenticatedChatVisible()) return false;
    return await super.isAnyElementVisible([this.qrCanvas, this.qrContainer]);
  }

  async isChatComposerVisible(): Promise<boolean> {
    return await super.isElementVisible(this.chatInputField);
  }

  async isAuthenticatedChatVisible(): Promise<boolean> {
    return await super.isAnyElementVisible([this.chatInputField, this.chatSearchInput]);
  }

  async waitForManualQrVerification(helpline: string, waitSeconds: number): Promise<boolean> {
    if (await this.isChatComposerVisible()) return true;
    logger.whatsappQrWait(waitSeconds, helpline);
    const paired = await super.waitForCondition(
      async () => await this.isChatComposerVisible(),
      waitSeconds * 1000,
      1000,
      this.waitingForQrVerificationLog
    );
    return Boolean(paired);
  }

  async getIncomingSnapshot(): Promise<{ count: number; lastText: string }> {
    const count = await super.getElementCount(this.incomingMessageBubbles);
    const lastText = count > 0 ? (await super.getElementText(this.incomingMessageBubbles.nth(count - 1))).trim() : '';
    return { count, lastText };
  }

  async sendWhatsAppMessage(message: string, submitMethod: string): Promise<void> {
    if (!submitMethod || !submitMethod.trim()) {
      throw new Error('WhatsAppWebPage.sendWhatsAppMessage requires SubmitMethod from Excel.');
    }
    await super.waitForElementToBeVisible(this.chatInputField, 15000, this.waitingForChatComposerLog);
    await super.clickOnElement(this.chatInputField, this.focusingChatComposerLog);
    await super.enterValueForInputElement(
      this.chatInputField,
      message,
      { pressSequence: true, blur: false },
      this.typingChatMessageLog
    );
    await super.waitForMilliseconds(350);
    if (submitMethod.trim().toLowerCase() === 'enter') {
      await super.pressElementKey(this.chatInputField, BasePage.ActionType.Enter, this.pressedEnterMessageLog);
    } else if (await super.isElementVisible(this.sendButton)) {
      await super.clickOnElement(this.sendButton, this.clickedSendMessageLog);
    } else {
      await super.pressElementKey(this.chatInputField, BasePage.ActionType.Enter, this.pressedEnterMessageLog);
    }
    await super.waitForMilliseconds(800);
  }

  async clickInteractiveOption(optionLabel: string): Promise<boolean> {
    const clean = optionLabel.trim().toLowerCase();
    const exactOpt = super.getDynamicLocatorFromChild(this.xpaths, 'exactInteractiveOptionByLabel', clean).last();
    const optBtn =
      (await super.isElementVisible(exactOpt))
        ? exactOpt
        : super.getDynamicLocatorFromChild(this.xpaths, 'interactiveOptionByLabel', clean).last();
    if (!(await super.isElementVisible(optBtn))) return false;
    await super.clickOnElement(optBtn, this.selectedInteractiveOptionLog);
    if (await super.isElementVisible(this.dialogSendButton, 1500)) {
      await super.clickOnElement(this.dialogSendButton, this.clickedDialogSendMessageLog);
    }
    await super.waitForMilliseconds(800);
    return true;
  }

  async getLatestIncomingMessage(): Promise<string> {
    const count = await super.getElementCount(this.incomingMessageBubbles);
    if (count === 0) return '';
    return await super.getElementText(this.incomingMessageBubbles.nth(count - 1));
  }

  async waitForNewIncomingReply(
    previousSnapshot: { count: number; lastText: string },
    pattern?: RegExp,
    timeoutMs: number = 25000
  ): Promise<string> {
    let newestReply = '';
    await super.waitForCondition(
      async () => {
        const curCount = await super.getElementCount(this.incomingMessageBubbles);
        if (curCount === 0) return false;
        const curLast = (await super.getElementText(this.incomingMessageBubbles.nth(curCount - 1))).trim();
        const hasNewBubble = curCount > previousSnapshot.count;
        const lastChanged = curLast.length > 0 && curLast !== previousSnapshot.lastText;
        if (!hasNewBubble && !lastChanged) return false;

        newestReply = curLast;
        if (pattern && !pattern.test(curLast)) {
          return false;
        }
        await super.waitForMilliseconds(900);
        const settledCount = await super.getElementCount(this.incomingMessageBubbles);
        if (settledCount > curCount) {
          const tail = (await super.getElementText(this.incomingMessageBubbles.nth(settledCount - 1))).trim();
          if (tail) newestReply = tail;
        }
        return newestReply.length > 0;
      },
      timeoutMs,
      500,
      this.waitingForIncomingReplyLog
    );
    return newestReply;
  }

  async getInteractiveOptions(): Promise<string[]> {
    return await super.getAllInnerTexts(this.latestBubbleInteractiveButtons);
  }

  async getAllVisibleInteractiveOptions(): Promise<string[]> {
    return await super.getAllInnerTexts(this.interactiveButtons);
  }

  async captureScreenshot(testInfo: any, stepName: string): Promise<Buffer> {
    return await super.captureFullPageScreenshot(testInfo, stepName);
  }
}
