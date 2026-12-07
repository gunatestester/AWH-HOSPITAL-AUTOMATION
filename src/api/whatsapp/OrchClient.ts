/**
 * @file OrchClient.ts
 * @description
 * Reusable parameterized domain client for AWH AI Platform & Voice Telephony Orchestration APIs.
 * Centralizes Auth, AI Chat, SSE Stream, RAG Knowledge Base, Vector Memory, Workflows, MCP,
 * Organization Domain Admin, Chatbot Builder, Voice Sessions/Agents/Calls, and Telephony Numbers.
 */

import { APIResponse } from '@playwright/test';
import { ApiClient, ApiRequestOptions } from '../core/ApiClient';
import { AuthHelper } from '../core/AuthHelper';
import { ORCH } from '../endpoints/OrchEndpoints';
import { WhatsAppTokenStore } from './WhatsAppConfig';

export class OrchClient {
  constructor(private apiClient: ApiClient, private baseUrl: string) {}

  private resolveUrl(route: string): string {
    if (route.startsWith('http://') || route.startsWith('https://')) {
      return route;
    }
    return `${this.baseUrl.replace(/\/+$/, '')}/${route.replace(/^\/+/, '')}`;
  }

  private withAuth(options: ApiRequestOptions = {}, requireAuth: boolean = true): ApiRequestOptions {
    const opts: ApiRequestOptions = { ...options, failOnStatusCode: false };
    let token = '';
    if (options.token) {
      token = options.token;
    } else if (WhatsAppTokenStore.getAuthToken()) {
      token = String(WhatsAppTokenStore.getAuthToken());
    } else {
      const helperToken = AuthHelper.getToken();
      if (helperToken) token = helperToken;
    }
    if (token) {
      opts.token = token;
    } else if (requireAuth) {
      opts.useAuth = true;
    }
    return opts;
  }

  private jsonHeaders(extra?: Record<string, string>): Record<string, string> {
    return extra ? { 'Content-Type': 'application/json', ...extra } : { 'Content-Type': 'application/json' };
  }

  private async postJson(route: string, payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.post(this.resolveUrl(route), {
      ...this.withAuth(options),
      data: payload,
      headers: this.jsonHeaders(options?.headers),
    });
  }

  // Health & Auth
  public async getHealth(): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.HEALTH), { failOnStatusCode: false });
  }

  public async getReady(): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.READY), { failOnStatusCode: false });
  }

  public async verifyToken(payload: any, headers?: Record<string, string>, token?: string): Promise<APIResponse> {
    const resolvedToken = token ?? AuthHelper.getToken() ?? WhatsAppTokenStore.getAuthToken() ?? undefined;
    return this.apiClient.post(this.resolveUrl(ORCH.AUTH_VERIFY), {
      data: payload,
      headers: this.jsonHeaders(headers),
      token: resolvedToken,
      failOnStatusCode: false,
    });
  }

  public async issueDevToken(payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.AUTH_DEV_TOKEN, payload, options);
  }

  // AI Chat, Streaming, RAG & Memory
  public async aiChat(payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.AI_CHAT, payload, options);
  }

  public async aiStream(conversationId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.AI_STREAM(conversationId)), this.withAuth(options));
  }

  private async putJson(route: string, payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.put(this.resolveUrl(route), {
      ...this.withAuth(options),
      data: payload,
      headers: this.jsonHeaders(options?.headers),
    });
  }

  private async patchJson(route: string, payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.patch(this.resolveUrl(route), {
      ...this.withAuth(options),
      data: payload,
      headers: this.jsonHeaders(options?.headers),
    });
  }

  public async uploadKnowledge(payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.KNOWLEDGE_UPLOAD, payload, options);
  }

  public async searchKnowledge(queryOrParams: any, options?: ApiRequestOptions): Promise<APIResponse> {
    const params = typeof queryOrParams === 'string' ? { query: queryOrParams } : queryOrParams;
    return this.apiClient.get(this.resolveUrl(ORCH.KNOWLEDGE_SEARCH), {
      ...this.withAuth(options),
      params,
    });
  }

  public async searchMemory(payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.MEMORY_SEARCH, payload, options);
  }

  public async getWorkflow(workflowId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.WORKFLOW(workflowId)), this.withAuth(options));
  }

  public async triggerWorkflow(workflowId: string, payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.WORKFLOW(workflowId), payload, options);
  }

  public async resumeWorkflow(workflowId: string, payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.WORKFLOW_RESUME(workflowId), payload, options);
  }

  public async getMcpTools(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.MCP), this.withAuth(options));
  }

  public async deleteMcpSession(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.delete(this.resolveUrl(ORCH.MCP), this.withAuth(options));
  }

  public async invokeMcp(payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.MCP, payload, options);
  }

  // Chatbot Builder & Org Domains
  public async createChatbotSession(payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.CHATBOT_SESSION, payload, options);
  }

  public async chatWithBuilder(payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.CHATBOT_CHAT, payload, options);
  }

  public async deployChatbot(payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.CHATBOT_DEPLOY, payload, options);
  }

  public async getChatbotConfig(botId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.CHATBOT_BOT(botId)), this.withAuth(options));
  }

  public async addChatbotDocuments(botId: string, payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.CHATBOT_BOT_DOCS(botId), payload, options);
  }

  public async getOrgDomains(orgId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.ADMIN_ORG_DOMAIN(orgId)), this.withAuth(options));
  }

  public async updateOrgDomain(orgId: string, payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.putJson(ORCH.ADMIN_ORG_DOMAIN(orgId), payload, options);
  }

  public async deleteOrgDomain(orgId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.delete(this.resolveUrl(ORCH.ADMIN_ORG_DOMAIN(orgId)), this.withAuth(options));
  }

  public async updateOrgDomainConfig(orgId: string, payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.putJson(ORCH.ADMIN_ORG_DOMAIN_CONFIG(orgId), payload, options);
  }

  // Voice & Telephony
  public async listVoiceSessions(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.VOICE_SESSIONS), this.withAuth(options));
  }

  public async getVoiceSession(sessionId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.VOICE_SESSION(sessionId)), this.withAuth(options));
  }

  public async deleteVoiceSession(sessionId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.delete(this.resolveUrl(ORCH.VOICE_SESSION(sessionId)), this.withAuth(options));
  }

  public async listVoiceAgents(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.VOICE_AGENTS), this.withAuth(options));
  }

  public async createVoiceAgent(payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.VOICE_AGENTS, payload, options);
  }

  public async getVoiceAgent(agentId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.VOICE_AGENT(agentId)), this.withAuth(options));
  }

  public async updateVoiceAgent(agentId: string, payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.patchJson(ORCH.VOICE_AGENT(agentId), payload, options);
  }

  public async deleteVoiceAgent(agentId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.delete(this.resolveUrl(ORCH.VOICE_AGENT(agentId)), this.withAuth(options));
  }

  public async listVoiceCalls(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.VOICE_CALLS), this.withAuth(options));
  }

  public async getVoiceCall(sessionId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.VOICE_CALL(sessionId)), this.withAuth(options));
  }

  public async getVoiceCallTranscripts(sessionId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.VOICE_CALL_TRANSCRIPTS(sessionId)), this.withAuth(options));
  }

  public async triggerOutboundCall(payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.VOICE_OUTBOUND_CALL, payload, options);
  }

  public async listTelephonyNumbers(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.TELEPHONY_NUMBERS), this.withAuth(options));
  }

  public async createTelephonyNumber(payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.postJson(ORCH.TELEPHONY_NUMBERS, payload, options);
  }

  public async getTelephonyNumber(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.get(this.resolveUrl(ORCH.TELEPHONY_NUMBER(id)), this.withAuth(options));
  }

  public async updateTelephonyNumber(id: string, payload: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.patchJson(ORCH.TELEPHONY_NUMBER(id), payload, options);
  }

  public async deleteTelephonyNumber(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.apiClient.delete(this.resolveUrl(ORCH.TELEPHONY_NUMBER(id)), this.withAuth(options));
  }
}
