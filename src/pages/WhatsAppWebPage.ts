/**
 * @file WhatsAppWebPage.ts
 * @description
 * Enterprise Page Object Model representing the official WhatsApp Web application (web.whatsapp.com).
 * 
 * Capabilities:
 * - QR code canvas detection and device pairing handshake verification
 * - Persistent session detection (authenticated vs. QR pairing state)
 * - Deep-link chat routing to official hospital helpline (+1 617 644 4787)
 * - Rich conversational message entry (typing into contenteditable chatbox)
 * - Message dispatch via Enter key or Send button
 * - Inbound bot response bubble interception and verification
 */

import { Page, Locator, TestInfo } from '@playwright/test';
import { BasePage } from './BasePage';

export class WhatsAppWebPage extends BasePage {
  // ==========================================================================
  // 1. QR Code Authentication & Pairing Locators
  // ==========================================================================
  readonly qrCanvas: Locator;
  readonly qrContainer: Locator;
  readonly qrInstructionList: Locator;
  readonly keepMeSignedInCheckbox: Locator;

  // ==========================================================================
  // 2. Chat Navigation & Conversation Panel Locators
  // ==========================================================================
  readonly chatSearchInput: Locator;
  readonly conversationHeader: Locator;
  readonly conversationTitle: Locator;
  readonly chatInputField: Locator;
  readonly sendButton: Locator;
  readonly messageContainers: Locator;
  readonly incomingMessageBubbles: Locator;
  readonly outgoingMessageBubbles: Locator;
  readonly mainChatPane: Locator;

  constructor(page: Page) {
    super(page);

    // QR Code Locators
    this.qrCanvas = this.page.locator('canvas').first();
    this.qrContainer = this.page.locator('div[data-ref], div[data-testid="qrcode"], canvas, div._ak96').first();
    this.qrInstructionList = this.page.locator('ol, ul').filter({ hasText: /open whatsapp|link a device/i }).first();
    this.keepMeSignedInCheckbox = this.page.locator('input[type="checkbox"][name="remember-me"], input#remember-me').first();

    // Chat Panel Locators
    this.chatSearchInput = this.page.locator('div[contenteditable="true"][data-tab="3"], div[data-testid="chat-list-search"]').first();
    this.conversationHeader = this.page.locator('header[data-testid="conversation-header"], header').first();
    this.conversationTitle = this.page.locator('header span[title], header div[role="button"] span').first();
    this.chatInputField = this.page.locator('footer div[contenteditable="true"], div[contenteditable="true"][data-tab="10"]').first();
    this.sendButton = this.page.locator('button[data-testid="compose-btn-send"], span[data-icon="send"], button[aria-label="Send"]').first();
    this.messageContainers = this.page.locator('div[data-testid="msg-container"]');
    this.incomingMessageBubbles = this.page.locator('div.message-in, div[data-testid="msg-container"]:has(div.message-in)');
    this.outgoingMessageBubbles = this.page.locator('div.message-out, div[data-testid="msg-container"]:has(div.message-out)');
    this.mainChatPane = this.page.locator('#main, div[data-testid="conversation-panel-wrapper"]').first();
  }

  // ==========================================================================
  // QR Code & Authentication Methods
  // ==========================================================================

  /**
   * Navigates directly to WhatsApp Web or a direct chat URL for a phone number.
   *
   * @param {string} [baseWebUrl] - Base WhatsApp Web URL parameterized from Excel/JSON
   * @param {string} [phone] - Optional helpline phone number parameterized from Excel/JSON
   * @param {string} [initialText] - Optional initial message text parameterized from Excel/JSON
   */
  async navigateToWhatsAppWeb(baseWebUrl?: string, phone?: string, initialText?: string): Promise<void> {
    let targetUrl = (baseWebUrl || 'https://web.whatsapp.com/').trim();
    if (!targetUrl.endsWith('/')) {
      targetUrl += '/';
    }
    if (phone) {
      targetUrl += `send?phone=${phone.replace(/\D/g, '')}`;
      if (initialText) {
        targetUrl += `&text=${encodeURIComponent(initialText)}`;
      }
    }
    console.log(`🌐 [WhatsAppWebPage] Navigating to: ${targetUrl}`);
    await this.page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(err => {
      console.log(`⚠️ [WhatsAppWebPage] Navigation notice: ${err.message}`);
    });
    await this.page.waitForTimeout(2000);
  }

  /**
   * Checks whether the QR Code canvas is currently rendered on screen.
   */
  async isQrCodeVisible(): Promise<boolean> {
    try {
      const canvasVisible = await this.qrCanvas.isVisible({ timeout: 5000 }).catch(() => false);
      const containerVisible = await this.qrContainer.isVisible({ timeout: 5000 }).catch(() => false);
      return canvasVisible || containerVisible;
    } catch {
      return false;
    }
  }

  /**
   * Waits for the QR Code canvas to appear, allowing device camera pairing.
   *
   * @param {number} [timeoutMs=15000] - Max wait time in milliseconds
   */
  async waitForQrCode(timeoutMs: number = 15000): Promise<boolean> {
    console.log('📱 [WhatsAppWebPage] Awaiting QR code rendering for mobile device pairing handshake...');
    try {
      await this.page.waitForSelector('canvas, div[data-ref], div[data-testid="qrcode"]', {
        state: 'visible',
        timeout: timeoutMs,
      });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Checks if an authenticated WhatsApp session is already active (bypassing QR code).
   */
  async isAuthenticated(): Promise<boolean> {
    try {
      return await this.chatSearchInput.isVisible({ timeout: 4000 }).catch(() => false);
    } catch {
      return false;
    }
  }

  /**
   * Captures a branded screenshot of the QR Code canvas / chat UI for test reporting.
   */
  async captureQrScreenshot(testInfo: TestInfo, name: string): Promise<Buffer> {
    const screenshot = await this.page.screenshot({ fullPage: true }).catch(() => Buffer.from(''));
    if (screenshot && screenshot.length > 0) {
      await testInfo.attach(name, {
        body: screenshot,
        contentType: 'image/png',
      }).catch(() => {});
    }
    return screenshot;
  }

  // ==========================================================================
  // Conversational Chat & Messaging Methods
  // ==========================================================================

  /**
   * Types and dispatches a message into the WhatsApp Web conversation input.
   *
   * @param {string} message - Message text to enter
   * @param {'enter' | 'button'} [submitMethod='enter'] - How to submit the message
   */
  async sendChatMessage(message: string, submitMethod: 'enter' | 'button' = 'enter'): Promise<void> {
    console.log(`💬 [WhatsAppWebPage] Sending message: "${message}" via ${submitMethod}`);
    await this.chatInputField.waitFor({ state: 'visible', timeout: 10000 });
    await this.chatInputField.click();
    await this.chatInputField.fill(message);
    await this.page.waitForTimeout(300);

    if (submitMethod === 'enter') {
      await this.chatInputField.press('Enter');
    } else {
      await this.sendButton.click();
    }
    await this.page.waitForTimeout(1000);
  }

  /**
   * Retrieves text of the most recent incoming message bubble.
   */
  async getLatestReceivedMessage(): Promise<string> {
    const count = await this.incomingMessageBubbles.count();
    if (count === 0) return '';
    return (await this.incomingMessageBubbles.last().innerText()).trim();
  }

  /**
   * Retrieves active chat contact title/name from the conversation header.
   */
  async getActiveChatContactTitle(): Promise<string> {
    if (await this.conversationTitle.isVisible({ timeout: 5000 }).catch(() => false)) {
      return (await this.conversationTitle.innerText()).trim();
    }
    return '';
  }
}
