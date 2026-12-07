/**
 * @file WhatsAppConfig.ts
 * @description
 * Configuration, credentials, protected template registries, and dynamic token storage
 * for the AWH WhatsApp Module API test automation framework.
 */

import { getWhatsAppConfig } from '../../utils/whatsappTestData';

export interface WhatsAppCredentials {
  wabaId: string;
  phoneNumberId: string;
  verifyToken: string;
  metaAccessToken: string;
  appJwtToken: string;
  orchBaseUrl: string;
  hmsBaseUrl: string;
}

const cfg = getWhatsAppConfig();
const resolvedJwt = process.env.ORCH_AUTH_TOKEN
  ? process.env.ORCH_AUTH_TOKEN
  : (process.env.APP_JWT_TOKEN
    ? process.env.APP_JWT_TOKEN
    : (process.env.AUTH_TOKEN ? process.env.AUTH_TOKEN : (process.env.JWT_TOKEN ? process.env.JWT_TOKEN : '')));

export const WHATSAPP_CREDENTIALS: WhatsAppCredentials = {
  wabaId: cfg.wabaId,
  phoneNumberId: cfg.phoneNumberId,
  verifyToken: cfg.verifyToken,
  metaAccessToken: cfg.metaAccessToken,
  appJwtToken: resolvedJwt,
  orchBaseUrl: cfg.orchBaseUrl,
  hmsBaseUrl: cfg.hmsBaseUrl,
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
