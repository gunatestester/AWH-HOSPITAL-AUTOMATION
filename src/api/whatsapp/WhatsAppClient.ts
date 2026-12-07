import crypto from 'crypto';
import { APIResponse } from '@playwright/test';
import { ApiClient } from '../core/ApiClient';
import { AuthHelper } from '../core/AuthHelper';
import { logger } from '../../utils/logger';
import {
  WHATSAPP_CREDENTIALS,
  WhatsAppTokenStore,
  isProtectedTemplate,
} from './WhatsAppConfig';

export interface CreateBotPayload {
  name: string;
  phoneNumberId?: string;
  systemPrompt?: string;
  welcomeMessage?: string;
  defaultLanguage?: string;
  flow_screens?: Record<string, string[]>;
  flowIds?: Record<string, string>;
}

export interface UpdateBotPayload {
  name?: string;
  isActive?: boolean;
  welcomeMessage?: string;
  systemPrompt?: string;
}

export interface SendTextPayload {
  to: string;
  botId: string;
  text: string;
}

export interface TemplateComponentParameter {
  type: string;
  text?: string;
  [key: string]: any;
}

export interface TemplateComponent {
  type: string;
  parameters: TemplateComponentParameter[];
}

export interface SendTemplatePayload {
  to: string;
  botId: string;
  templateName: string;
  languageCode: string;
  components?: TemplateComponent[];
}

export interface CreateTemplateConfigPayload {
  botId: string;
  wabaId: string;
  eventType: string;
  language: string;
  templateName: string;
  category: string;
  bodyText: string;
  sampleValues?: string[];
  headerText?: string;
  footerText?: string;
  buttonText?: string;
  buttonIndex?: number;
}

export interface FlowExchangePayload {
  encrypted_aes_key: string;
  encrypted_flow_data: string;
  initial_vector: string;
}

export class WhatsAppClient {
  private baseUrl: string;

  constructor(private apiClient: ApiClient, customBaseUrl?: string) {
    this.baseUrl = customBaseUrl ? customBaseUrl : WHATSAPP_CREDENTIALS.orchBaseUrl;
  }

  public async resolveToken(explicitToken?: string): Promise<string> {
    if (explicitToken) return explicitToken;
    const stored = WhatsAppTokenStore.getAuthToken();
    if (stored) return stored;

    // 1. Check if application JWT token is configured in .env / credentials
    if (WHATSAPP_CREDENTIALS.appJwtToken) {
      WhatsAppTokenStore.setAuthToken(WHATSAPP_CREDENTIALS.appJwtToken);
      return WHATSAPP_CREDENTIALS.appJwtToken;
    }

    // 2. Check if AuthHelper already has a cached token
    const authHelperToken = AuthHelper.getToken();
    if (authHelperToken) {
      return authHelperToken;
    }

    // 3. Fallback to Meta Access Token
    const token = WHATSAPP_CREDENTIALS.metaAccessToken;
    if (token) {
      WhatsAppTokenStore.setAuthToken(token);
      return token;
    }
    return '';
  }

  // 1. WhatsApp Bots
  public async listBots(token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    return this.apiClient.get(this.baseUrl + '/api/v1/whatsapp/bots', {
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  public async getBotById(botId: string, token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    return this.apiClient.get(this.baseUrl + '/api/v1/whatsapp/bots/' + encodeURIComponent(botId), {
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  public async createBot(payload: CreateBotPayload, token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    return this.apiClient.post(this.baseUrl + '/api/v1/whatsapp/bots', {
      data: payload,
      headers: { 'Content-Type': 'application/json' },
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  public async updateBot(botId: string, payload: UpdateBotPayload, token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    return this.apiClient.patch(this.baseUrl + '/api/v1/whatsapp/bots/' + encodeURIComponent(botId), {
      data: payload,
      headers: { 'Content-Type': 'application/json' },
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  public async deleteBot(botId: string, token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    return this.apiClient.delete(this.baseUrl + '/api/v1/whatsapp/bots/' + encodeURIComponent(botId), {
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  // 2. WhatsApp Conversations
  public async listConversations(params?: { limit?: number; offset?: number }, token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    return this.apiClient.get(this.baseUrl + '/api/v1/whatsapp/conversations', {
      params: { limit: params?.limit ?? 50, offset: params?.offset ?? 0 },
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  public async getConversationById(id: string, token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    return this.apiClient.get(this.baseUrl + '/api/v1/whatsapp/conversations/' + encodeURIComponent(id), {
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  public async getConversationMessages(id: string, limit: number = 100, token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    return this.apiClient.get(this.baseUrl + '/api/v1/whatsapp/conversations/' + encodeURIComponent(id) + '/messages', {
      params: { limit },
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  // 3. WhatsApp Messages
  public async getMessageStatus(waMessageId: string, token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    return this.apiClient.get(this.baseUrl + '/api/v1/whatsapp/messages/' + encodeURIComponent(waMessageId) + '/status', {
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  public async sendTextMessage(payload: SendTextPayload, token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    return this.apiClient.post(this.baseUrl + '/api/v1/whatsapp/messages/text', {
      data: payload,
      headers: { 'Content-Type': 'application/json' },
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  public async sendTemplateMessage(payload: SendTemplatePayload, token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    return this.apiClient.post(this.baseUrl + '/api/v1/whatsapp/messages/template', {
      data: payload,
      headers: { 'Content-Type': 'application/json' },
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  // 4. WhatsApp Template Config
  public async listTemplateConfigs(botId?: string, token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    const params = botId ? { botId } : undefined;
    return this.apiClient.get(this.baseUrl + '/api/v1/whatsapp/template-config', {
      params,
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  public async syncTemplates(botId: string, wabaId?: string, token?: string): Promise<APIResponse> {
    const activeToken = await this.resolveToken(token);
    const targetWaba = wabaId ? wabaId : WHATSAPP_CREDENTIALS.wabaId;
    return this.apiClient.post(this.baseUrl + '/api/v1/whatsapp/template-config/sync', {
      params: { botId, wabaId: targetWaba },
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  public async createTemplateConfig(payload: CreateTemplateConfigPayload, token?: string): Promise<APIResponse> {
    if (isProtectedTemplate(payload.templateName)) {
      logger.warn('SAFETY GUARD: Template [' + payload.templateName + '] is an existing protected template.');
    }
    const activeToken = await this.resolveToken(token);
    return this.apiClient.post(this.baseUrl + '/api/v1/whatsapp/template-config', {
      data: payload,
      headers: { 'Content-Type': 'application/json' },
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  public async deleteTemplateConfig(id: string, templateName?: string, token?: string): Promise<APIResponse> {
    if (templateName && isProtectedTemplate(templateName)) {
      throw new Error('SAFETY VIOLATION: Deletion of protected template [' + templateName + '] is strictly blocked.');
    }
    const activeToken = await this.resolveToken(token);
    return this.apiClient.delete(this.baseUrl + '/api/v1/whatsapp/template-config/' + encodeURIComponent(id), {
      token: activeToken,
      failOnStatusCode: false,
    });
  }

  // 5. Webhooks & Meta Flows
  public async verifyWebhookChallenge(
    mode: string = 'subscribe',
    verifyToken: string = WHATSAPP_CREDENTIALS.verifyToken,
    challenge: string = 'challenge_test_' + Date.now()
  ): Promise<APIResponse> {
    return this.apiClient.get(this.baseUrl + '/api/v1/webhooks/whatsapp', {
      params: {
        'hub.mode': mode,
        'hub.verify_token': verifyToken,
        'hub.challenge': challenge,
      },
      failOnStatusCode: false,
    });
  }

  public async receiveInboundWebhook(payload: any, signature?: string): Promise<APIResponse> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const appSecret = process.env.WHATSAPP_APP_SECRET ? process.env.WHATSAPP_APP_SECRET.trim() : '';
    if (signature) {
      headers['x-hub-signature-256'] = signature;
    } else if (appSecret) {
      headers['x-hub-signature-256'] = `sha256=${crypto.createHmac('sha256', appSecret).update(JSON.stringify(payload), 'utf8').digest('hex')}`;
    }
    return this.apiClient.post(this.baseUrl + '/api/v1/webhooks/whatsapp', {
      data: payload,
      headers,
      failOnStatusCode: false,
    });
  }

  public async exchangeFlowData(payload: FlowExchangePayload): Promise<APIResponse> {
    return this.apiClient.post(this.baseUrl + '/api/v1/whatsapp/webhooks/meta/flow', {
      data: payload,
      headers: { 'Content-Type': 'application/json' },
      failOnStatusCode: false,
    });
  }
}
