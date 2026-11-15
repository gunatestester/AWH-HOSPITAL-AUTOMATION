/**
 * @file WhatsAppConfig.ts
 * @description
 * Configuration, credentials, protected template registries, and dynamic token storage
 * for the AWH WhatsApp Module API test automation framework.
 */

export interface WhatsAppCredentials {
  wabaId: string;
  phoneNumberId: string;
  verifyToken: string;
  metaAccessToken: string;
  appJwtToken: string;
  orchBaseUrl: string;
  hmsBaseUrl: string;
}

export const WHATSAPP_CREDENTIALS: WhatsAppCredentials = {
  wabaId: process.env.WHATSAPP_WABA_ID || '1108368721750601',
  phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '1418859474633101',
  verifyToken: process.env.WHATSAPP_VERIFY_TOKEN || 'awhawh',
  metaAccessToken: process.env.WHATSAPP_ACCESS_TOKEN || 'EAAeMVrUuEOkBSszRu6EA44FL1hdpa40PFibUvszQNMYEoJlZB7EZCdomEwgbzjpoWoXWE14p1U5AnGys5jLBRJFKZAuHeV8ZBaEqk1IVCIb7U8ZBcZAZBuAVX24z5au33dM3CPt5n2aabZBZAIg2qq0s5cdjUxn8q3RPzLYe7d1uldvsmNlDsWIYistBSaI4aUgZDZD',
  appJwtToken: process.env.ORCH_AUTH_TOKEN || process.env.APP_JWT_TOKEN || process.env.AUTH_TOKEN || process.env.JWT_TOKEN || '',
  orchBaseUrl: process.env.ORCH_BASE_URL || 'http://13.205.179.0:3001',
  hmsBaseUrl: process.env.API_BASE_URL || 'http://13.205.179.0:3000',
};

export const PROTECTED_TEMPLATES = [
  'cancel_appointment',
  'doctor_unavailable',
  'patient_confirmation',
  'doctor_availability',
  'appointment_confirmation',
  'reschedule_appointment',
  'book_appointment',
  'appointment_book_existing_patient',
  'cancel_reason',
  'appointment_remainder',
  'appointment_reminder',
  'preferred_language',
  'book__appointment'
] as const;

export type ProtectedTemplateName = typeof PROTECTED_TEMPLATES[number];

export function isProtectedTemplate(templateName: string): boolean {
  if (!templateName) return false;
  const normalized = templateName.trim().toLowerCase();
  return PROTECTED_TEMPLATES.some(p => p.toLowerCase() === normalized);
}

export class WhatsAppTokenStore {
  private static authToken: string | null = null;
  private static botId: string | null = null;
  private static conversationId: string | null = null;
  private static waMessageId: string | null = null;
  private static templateConfigId: string | null = null;

  public static setAuthToken(token: string): void {
    this.authToken = token;
  }

  public static getAuthToken(): string | null {
    return this.authToken;
  }

  public static setBotId(botId: string): void {
    this.botId = botId;
  }

  public static getBotId(): string | null {
    return this.botId;
  }

  public static setConversationId(conversationId: string): void {
    this.conversationId = conversationId;
  }

  public static getConversationId(): string | null {
    return this.conversationId;
  }

  public static setWaMessageId(waMessageId: string): void {
    this.waMessageId = waMessageId;
  }

  public static getWaMessageId(): string | null {
    return this.waMessageId;
  }

  public static setTemplateConfigId(id: string): void {
    this.templateConfigId = id;
  }

  public static getTemplateConfigId(): string | null {
    return this.templateConfigId;
  }

  public static clear(): void {
    this.authToken = null;
    this.botId = null;
    this.conversationId = null;
    this.waMessageId = null;
    this.templateConfigId = null;
  }
}
