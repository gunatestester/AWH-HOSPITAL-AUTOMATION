/**
 * @file 08-orch-ai-voice-agents-api.spec.ts
 * @description
 * Flow 08: ORCH AI Brain, RAG Knowledge, Memory, Workflows, MCP, Chatbot Builder,
 * Multi-Tenant Org Domains, Voice Sessions/Agents/Calls/Telephony & 20 Conversational Bot Flows (57 Scenarios).
 */

import crypto from 'crypto';
import { test, expect, request, APIRequestContext } from '@playwright/test';
import { allure } from 'allure-playwright';
import { ApiClient } from '../../api/core/ApiClient';
import { AuthHelper } from '../../api/core/AuthHelper';
import { DynamicEntityResolver } from '../../api/core/DynamicEntityResolver';
import { ResponseValidator } from '../../api/core/ResponseValidator';
import { ORCH } from '../../api/endpoints/OrchEndpoints';
import { WhatsAppClient } from '../../api/whatsapp/WhatsAppClient';
import { OrchClient } from '../../api/whatsapp/OrchClient';
import { WHATSAPP_CREDENTIALS } from '../../api/whatsapp/WhatsAppConfig';
import {
  buildResolvedEndpointWithQuery,
  executeAndVerifyExcelRow,
  extractFirstId,
  NON_EXISTENT_UUID,
  resolvePathParams,
  validateStatusOrAuthBlocked,
} from '../../api/core/ApiTestSupport';
import { getHmsConfig } from '../../utils/hmsTestData';
import { getEnvConfig } from '../../utils/env';
import {
  getWhatsAppConfig,
  getWhatsAppExcelData,
  resolveDynamicPayloadTemplate,
} from '../../utils/whatsappTestData';
import { setupAllureEnvironment } from '../../utils/allureSetup';
import { logger } from '../../utils/logger';

function resolveOrchBaseUrl(): string {
  const envCfg = getEnvConfig();
  return envCfg.orchBaseURL ? envCfg.orchBaseURL : WHATSAPP_CREDENTIALS.orchBaseUrl;
}

function buildMetaWebhookEvent(params: {
  wabaId: string;
  phoneNumberId: string;
  displayPhoneNumber: string;
  from: string;
  name: string;
  eventType: 'text' | 'interactive_button' | 'interactive_list';
  textBody?: string;
  replyId?: string;
  replyTitle?: string;
  replyDescription?: string;
}): any {
  const digits = String(params.from).replace(/\D/g, '');
  let messageObject: any;
  if (params.eventType === 'text') {
    messageObject = {
      from: digits,
      id: `wamid.qa.${Date.now()}.${Math.floor(Math.random() * 999)}`,
      timestamp: String(Math.floor(Date.now() / 1000)),
      type: 'text',
      text: { body: String(params.textBody ? params.textBody : '') },
    };
  } else if (params.eventType === 'interactive_button') {
    messageObject = {
      from: digits,
      id: `wamid.qa.${Date.now()}.${Math.floor(Math.random() * 999)}`,
      timestamp: String(Math.floor(Math.random() / 1000)),
      type: 'interactive',
      interactive: {
        type: 'button_reply',
        button_reply: {
          id: String(params.replyId ? params.replyId : ''),
          title: String(params.replyTitle ? params.replyTitle : ''),
        },
      },
    };
  } else {
    messageObject = {
      from: digits,
      id: `wamid.qa.${Date.now()}.${Math.floor(Math.random() * 999)}`,
      timestamp: String(Math.floor(Date.now() / 1000)),
      type: 'interactive',
      interactive: {
        type: 'list_reply',
        list_reply: {
          id: String(params.replyId ? params.replyId : ''),
          title: String(params.replyTitle ? params.replyTitle : ''),
          description: String(params.replyDescription ? params.replyDescription : ''),
        },
      },
    };
  }

  return {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: params.wabaId,
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: {
                display_phone_number: params.displayPhoneNumber,
                phone_number_id: params.phoneNumberId,
              },
              contacts: [{ profile: { name: params.name }, wa_id: digits }],
              messages: [messageObject],
            },
          },
        ],
      },
    ],
  };
}

function extractAiReplyText(body: any): string {
  if (!body) return '';
  if (typeof body === 'string') return body;
  const candidate = [body.reply, body.response, body.message, body.text, body.output, body.answer, body?.data?.reply, body?.data?.text]
    .find(v => typeof v === 'string' && v.trim().length > 0);
  return candidate ? String(candidate) : JSON.stringify(body);
}

test.describe('Flow 08 - ORCH AI, RAG, Voice, Telephony & Conversational Agents', () => {
  let apiClient: ApiClient;
  let waClient: WhatsAppClient;
  let orchClient: OrchClient;
  let requestContext: APIRequestContext;

  const hmsCfg = getHmsConfig();
  const waCfg = getWhatsAppConfig();
  const orchBaseUrl = resolveOrchBaseUrl();

  let orchToken = '';
  let conversationId = '';
  let workflowId = '';
  let builderSessionId = '';
  let botId = '';
  let orgId = '';
  let voiceAgentId = '';
  let voiceCallId = '';
  let telephonyId = '';

  test.beforeAll(async () => {
    setupAllureEnvironment('api');
    allure.epic('AWH Enterprise API Automation');
    allure.feature('08 - ORCH AI, Voice & Conversational Agents');
    allure.owner('AWH Automation QA Team');

    requestContext = await request.newContext({
      baseURL: orchBaseUrl,
      timeout: 30000,
      ignoreHTTPSErrors: true,
    });
    apiClient = new ApiClient(requestContext);
    waClient = new WhatsAppClient(apiClient, orchBaseUrl);
    orchClient = new OrchClient(apiClient, orchBaseUrl);

    try {
      orchToken = await DynamicEntityResolver.ensureOrchAuth(
        apiClient,
        orchBaseUrl,
        hmsCfg.apiBaseUrl,
        hmsCfg.adminEmail,
        hmsCfg.adminPassword
      );
      const principalOrg = AuthHelper.getPrincipal()?.organizationId;
      if (principalOrg) orgId = String(principalOrg);
      if (orchToken) {
        const botsRes = await waClient.listBots(orchToken);
        if (botsRes.status() === 200) {
          botId = extractFirstId(await ApiClient.safeJson<any>(botsRes, []), ['id', 'botId', '_id']);
        }
      }
    } catch (err: any) {
      logger.warn(`ORCH bootstrap note in Flow 08: ${err?.message ?? err}`);
    }
  });

  test.afterAll(async () => {
    await requestContext?.dispose();
  });

  function buildChatDto(text: string, customConvId?: string): Record<string, string> {
    const cid = customConvId ? customConvId : crypto.randomUUID();
    return { threadId: cid, conversationId: cid, text };
  }

  function orchOptions(): { headers?: Record<string, string> } {
    return orchToken ? { headers: { Authorization: `Bearer ${orchToken}` } } : {};
  }

  // ── Part 1: AI Brain, SSE, RAG, Memory, Workflows & MCP ──
  test('TC-ORCH-AI-001: AI Chat Conversational Exchange (ChatRequestDto)', async () => {
    allure.story('AI Brain & Streaming');
    allure.severity('critical');
    const row = getWhatsAppExcelData('TC-ORCH-AI-001');
    conversationId = crypto.randomUUID();
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: buildChatDto(String(row.parsedPayload.text), conversationId),
      explicitToken: orchToken,
    });
    const returnedConv = extractFirstId(body, ['conversationId', 'threadId', 'sessionId', 'id']);
    if (returnedConv) conversationId = returnedConv;
    const wf = body?.workflowId ? body.workflowId : (body?.data?.workflowId ? body.data.workflowId : '');
    if (wf) workflowId = String(wf);
    expect(extractAiReplyText(body).length).toBeGreaterThan(2);
  });

  test('TC-ORCH-AI-002: AI Realtime SSE Stream Connection', async () => {
    allure.story('AI Brain & Streaming');
    const row = getWhatsAppExcelData('TC-ORCH-AI-002');
    const targetConv = conversationId ? conversationId : NON_EXISTENT_UUID;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { conversationId: targetConv }),
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-AI-003: Knowledge Base Document Upload (RAG)', async () => {
    allure.story('RAG Knowledge Base');
    const row = getWhatsAppExcelData('TC-ORCH-AI-003');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-AI-004: Knowledge Base Semantic Search (GET /api/v1/ai/knowledge)', async () => {
    allure.story('RAG Knowledge Base');
    const row = getWhatsAppExcelData('TC-ORCH-AI-004');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: buildResolvedEndpointWithQuery(row.Endpoint, row.QueryParams, {}),
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-AI-005: Vector Memory Embeddings Search (MemorySearchDto)', async () => {
    allure.story('AI Memory');
    const row = getWhatsAppExcelData('TC-ORCH-AI-005');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-AI-006: Query AI Workflow State (GET /api/v1/ai/workflow/{id})', async () => {
    allure.story('AI Workflows');
    const row = getWhatsAppExcelData('TC-ORCH-AI-006');
    const wfId = workflowId ? workflowId : NON_EXISTENT_UUID;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { workflowIdOrProbe: wfId }),
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-AI-007: Resume Suspended AI Workflow (ResumeWorkflowDto)', async () => {
    allure.story('AI Workflows');
    const row = getWhatsAppExcelData('TC-ORCH-AI-007');
    const wfId = workflowId ? workflowId : NON_EXISTENT_UUID;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { workflowIdOrProbe: wfId }),
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-COV-001: Query MCP Available Tools (GET /api/v1/mcp)', async () => {
    allure.story('MCP Protocol');
    const row = getWhatsAppExcelData('TC-ORCH-COV-001');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-AI-008: Invoke MCP Tool Availability Check (POST /api/v1/mcp)', async () => {
    allure.story('MCP Protocol');
    const row = getWhatsAppExcelData('TC-ORCH-AI-008');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-COV-002: Terminate MCP Session (DELETE /api/v1/mcp)', async () => {
    allure.story('MCP Protocol');
    const row = getWhatsAppExcelData('TC-ORCH-COV-002');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      explicitToken: orchToken,
    });
  });

  // ── Part 2: Chatbot Builder & Multi-Tenant Org Domains ──
  test('TC-ORCH-CB-001: Initialize Chatbot Builder Session', async () => {
    allure.story('Chatbot Builder');
    const row = getWhatsAppExcelData('TC-ORCH-CB-001');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
    const sId = extractFirstId(body, ['sessionId', 'id', '_id']);
    expect(sId, '[TC-ORCH-CB-001] Expected builder sessionId').toBeTruthy();
    builderSessionId = sId;
  });

  test('TC-ORCH-CB-002: Converse with Chatbot Builder Engine', async () => {
    allure.story('Chatbot Builder');
    const row = getWhatsAppExcelData('TC-ORCH-CB-002');
    const payload = resolveDynamicPayloadTemplate(row.parsedPayload, {
      sessionId: builderSessionId ? builderSessionId : NON_EXISTENT_UUID,
    });
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: payload,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-CB-003: Deploy Chatbot Builder Version', async () => {
    allure.story('Chatbot Builder');
    const row = getWhatsAppExcelData('TC-ORCH-CB-003');
    const payload = resolveDynamicPayloadTemplate(row.parsedPayload, {
      sessionId: builderSessionId ? builderSessionId : NON_EXISTENT_UUID,
    });
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: payload,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-CB-004: Get Chatbot Builder Bot Configuration', async () => {
    allure.story('Chatbot Builder');
    const row = getWhatsAppExcelData('TC-ORCH-CB-004');
    const widgetBotId = String(waCfg.portalWidgetBotId ? waCfg.portalWidgetBotId : '');
    const targetBot = botId ? botId : (widgetBotId ? widgetBotId : NON_EXISTENT_UUID);
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { botId: targetBot }),
      explicitToken: orchToken,
    });
    expect(body?.id ? body.id : targetBot).toBeTruthy();
  });

  test('TC-ORCH-CB-005: Attach Documents to Chatbot Bot (POST /documents)', async () => {
    allure.story('Chatbot Builder');
    const row = getWhatsAppExcelData('TC-ORCH-CB-005');
    const widgetBotId = String(waCfg.portalWidgetBotId ? waCfg.portalWidgetBotId : '');
    const targetBot = botId ? botId : (widgetBotId ? widgetBotId : NON_EXISTENT_UUID);
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { botId: targetBot }),
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-DOM-001: Query Organization Domain Mapping (GET /domain)', async () => {
    allure.story('Organization Domains');
    const row = getWhatsAppExcelData('TC-ORCH-DOM-001');
    const targetOrg = orgId ? orgId : NON_EXISTENT_UUID;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { orgId: targetOrg }),
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-DOM-002: Update Organization Domain Config (PUT /domain/config)', async () => {
    allure.story('Organization Domains');
    const row = getWhatsAppExcelData('TC-ORCH-DOM-002');
    const targetOrg = orgId ? orgId : NON_EXISTENT_UUID;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { orgId: targetOrg }),
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-COV-003: Put/Delete Organization Domain Type Lifecycle', async () => {
    allure.story('Organization Domains');
    const row = getWhatsAppExcelData('TC-ORCH-COV-003');
    const targetOrg = orgId ? orgId : NON_EXISTENT_UUID;
    const resolved = resolvePathParams(row.Endpoint, { orgId: targetOrg });
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolved,
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
  });

  // ── Part 3: Voice AI Sessions, Agents, Calls & Telephony Numbers ──
  test('TC-ORCH-VOX-001: List Voice Sessions', async () => {
    allure.story('Voice AI & Telephony');
    const row = getWhatsAppExcelData('TC-ORCH-VOX-001');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-VOX-002: Delete Non-Existent Voice Session Contract', async () => {
    allure.story('Voice AI & Telephony');
    const row = getWhatsAppExcelData('TC-ORCH-VOX-002');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-VOX-003: List Voice AI Agents', async () => {
    allure.story('Voice AI & Telephony');
    const row = getWhatsAppExcelData('TC-ORCH-VOX-003');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      explicitToken: orchToken,
    });
    const agentId = extractFirstId(body, ['id', 'agentId', '_id']);
    if (agentId) voiceAgentId = agentId;
  });

  test('TC-ORCH-VOX-004: Get Voice Agent by ID', async () => {
    allure.story('Voice AI & Telephony');
    const row = getWhatsAppExcelData('TC-ORCH-VOX-004');
    const id = voiceAgentId ? voiceAgentId : NON_EXISTENT_UUID;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { voiceAgentIdOrProbe: id }),
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-COV-004: Create/Patch/Delete Voice AI Agent Lifecycle', async () => {
    allure.story('Voice AI CRUD');
    const row = getWhatsAppExcelData('TC-ORCH-COV-004');
    const createRes = await orchClient.createVoiceAgent({
      ...row.parsedPayload,
      name: `${row.parsedPayload.name} ${Date.now()}`,
    }, orchOptions());
    validateStatusOrAuthBlocked(createRes, row.ExpectedStatusList, 'orch');
    const createdId = extractFirstId(await ApiClient.safeJson<any>(createRes, {}), ['id', 'agentId', '_id']);
    try {
      if (createdId) {
        const patchRes = await orchClient.updateVoiceAgent(createdId, row.parsedPayload.patchPayload, orchOptions());
        validateStatusOrAuthBlocked(patchRes, [200, 204], 'orch');
      }
    } finally {
      if (createdId) {
        try {
          await orchClient.deleteVoiceAgent(createdId, orchOptions());
        } catch {}
      }
    }
  });

  test('TC-ORCH-VOX-005: List Voice Call Logs', async () => {
    allure.story('Voice AI & Telephony');
    const row = getWhatsAppExcelData('TC-ORCH-VOX-005');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      explicitToken: orchToken,
    });
    const cId = extractFirstId(body, ['sessionId', 'callId', 'id', '_id']);
    if (cId) voiceCallId = cId;
  });

  test('TC-ORCH-VOX-006: Get Voice Call Metadata by Session ID', async () => {
    allure.story('Voice AI & Telephony');
    const row = getWhatsAppExcelData('TC-ORCH-VOX-006');
    const cId = voiceCallId ? voiceCallId : NON_EXISTENT_UUID;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { voiceCallIdOrProbe: cId }),
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-VOX-007: Get Voice Call Transcripts', async () => {
    allure.story('Voice AI & Telephony');
    const row = getWhatsAppExcelData('TC-ORCH-VOX-007');
    const cId = voiceCallId ? voiceCallId : NON_EXISTENT_UUID;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { voiceCallIdOrProbe: cId }),
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-VOX-008: Trigger Outbound Voice Call Contract', async () => {
    allure.story('Voice AI & Telephony');
    const row = getWhatsAppExcelData('TC-ORCH-VOX-008');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-VOX-009: List Telephony Phone Numbers', async () => {
    allure.story('Voice AI & Telephony');
    const row = getWhatsAppExcelData('TC-ORCH-VOX-009');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      explicitToken: orchToken,
    });
    const tId = extractFirstId(body, ['id', 'numberId', '_id']);
    if (tId) telephonyId = tId;
  });

  test('TC-ORCH-VOX-010: Get Telephony Phone Number by ID', async () => {
    allure.story('Voice AI & Telephony');
    const row = getWhatsAppExcelData('TC-ORCH-VOX-010');
    const id = telephonyId ? telephonyId : NON_EXISTENT_UUID;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { telephonyIdOrProbe: id }),
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-COV-005: Register/Patch/Delete Telephony Number Lifecycle', async () => {
    allure.story('Voice AI CRUD');
    const row = getWhatsAppExcelData('TC-ORCH-COV-005');
    const createRes = await orchClient.createTelephonyNumber({
      ...row.parsedPayload,
      phoneNumber: `${String(row.parsedPayload.phonePrefix)}${String(Date.now()).slice(-6)}`,
    }, orchOptions());
    validateStatusOrAuthBlocked(createRes, row.ExpectedStatusList, 'orch');
    const createdId = extractFirstId(await ApiClient.safeJson<any>(createRes, {}), ['id', 'numberId', '_id']);
    try {
      if (createdId) {
        const patchRes = await orchClient.updateTelephonyNumber(createdId, row.parsedPayload.patchPayload, orchOptions());
        validateStatusOrAuthBlocked(patchRes, [200, 204], 'orch');
      }
    } finally {
      if (createdId) {
        try {
          await orchClient.deleteTelephonyNumber(createdId, orchOptions());
        } catch {}
      }
    }
  });

  // ── Part 4: ORCH Negative, Auth Security, Boundary & SLA ──
  test('TC-ORCH-AI-N01: Reject AI Chat Missing Text Field (ChatRequestDto)', async () => {
    allure.story('ORCH Negative & Security');
    const row = getWhatsAppExcelData('TC-ORCH-AI-N01');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: buildChatDto(String(row.parsedPayload.text)),
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-AI-N02: Block Unauthenticated AI Chat Request (401)', async () => {
    allure.story('ORCH Negative & Security');
    const row = getWhatsAppExcelData('TC-ORCH-AI-N02');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: buildChatDto(String(row.parsedPayload.text)),
      useAuth: false,
    });
  });

  test('TC-ORCH-VOX-N01: Reject Outbound Voice Call Malformed Number', async () => {
    allure.story('ORCH Negative & Security');
    const row = getWhatsAppExcelData('TC-ORCH-VOX-N01');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-VOX-S01: Block Unauthenticated Voice Calls Logs Access (401)', async () => {
    allure.story('ORCH Negative & Security');
    const row = getWhatsAppExcelData('TC-ORCH-VOX-S01');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      useAuth: false,
    });
  });

  test('TC-ORCH-AI-S01: Block Executable XSS/PHP Script in RAG Upload', async () => {
    allure.story('ORCH Negative & Security');
    const row = getWhatsAppExcelData('TC-ORCH-AI-S01');
    try {
      await executeAndVerifyExcelRow({
        apiClient,
        baseUrl: orchBaseUrl,
        row,
        resolvedPath: row.Endpoint,
        bodyData: row.parsedPayload,
        explicitToken: orchToken,
      });
    } catch (err: any) {
      const msg = String(err?.message ? err.message : err);
      if (/ECONNRESET|socket hang up/i.test(msg)) {
        const healthProbe = await orchClient.getHealth();
        expect(healthProbe.status(), 'WAF dropped PHP/XSS probe safely and ORCH health remains 200 OK').toBe(200);
        await ResponseValidator.attachVerdictEvidence('WAF Connection Reset Verified [TC-ORCH-AI-S01]', {
          wafResetObserved: true,
          postAttackHealthStatus: healthProbe.status(),
        });
        return;
      }
      throw err;
    }
  });

  test('TC-ORCH-AI-B01: Boundary Max Query Length (4096 chars) Knowledge Search', async () => {
    allure.story('ORCH Boundary & SLA');
    const row = getWhatsAppExcelData('TC-ORCH-AI-B01');
    const repeatLen = Number(row.QueryParams.repeatToLength);
    const qBase = String(row.QueryParams.query);
    const longQuery = qBase.repeat(Math.ceil(repeatLen / qBase.length)).slice(0, repeatLen);
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: buildResolvedEndpointWithQuery(row.Endpoint, { query: longQuery, topK: row.QueryParams.topK }, {}),
      explicitToken: orchToken,
    });
  });

  test('TC-ORCH-AI-R01: Enforce AI Chat Latency SLA (<5000ms)', async () => {
    allure.story('ORCH Boundary & SLA');
    const row = getWhatsAppExcelData('TC-ORCH-AI-R01');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: buildChatDto(String(row.parsedPayload.text)),
      explicitToken: orchToken,
    });
  });

  // ── Part 5: 20 Conversational Bot & Asha AI State-Machine Scenarios ──
  test('TC-WA-BOT-001: Webhook book Keyword Triggers Welcome Flow', async () => {
    allure.story('Conversational Bot Webhooks');
    const row = getWhatsAppExcelData('TC-WA-BOT-001');
    const payload = buildMetaWebhookEvent({
      wabaId: waCfg.wabaId,
      phoneNumberId: waCfg.phoneNumberId,
      displayPhoneNumber: waCfg.targetPhone,
      from: String(row.parsedPayload.from),
      name: String(row.parsedPayload.name),
      eventType: 'text',
      textBody: String(row.parsedPayload.body),
    });
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: payload,
      useAuth: false,
    });
  });

  test('TC-WA-BOT-002: Webhook Button Reply English Selection', async () => {
    allure.story('Conversational Bot Webhooks');
    const row = getWhatsAppExcelData('TC-WA-BOT-002');
    const payload = buildMetaWebhookEvent({
      wabaId: waCfg.wabaId,
      phoneNumberId: waCfg.phoneNumberId,
      displayPhoneNumber: waCfg.targetPhone,
      from: String(row.parsedPayload.from),
      name: String(row.parsedPayload.name),
      eventType: 'interactive_button',
      replyId: String(row.parsedPayload.id),
      replyTitle: String(row.parsedPayload.title),
    });
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: payload,
      useAuth: false,
    });
  });

  test('TC-WA-BOT-003: Webhook Our Doctors & Podiatry List Sequence', async () => {
    allure.story('Conversational Bot Webhooks');
    const row = getWhatsAppExcelData('TC-WA-BOT-003');
    const step1 = buildMetaWebhookEvent({
      wabaId: waCfg.wabaId,
      phoneNumberId: waCfg.phoneNumberId,
      displayPhoneNumber: waCfg.targetPhone,
      from: String(row.parsedPayload.from),
      name: String(row.parsedPayload.name),
      eventType: 'interactive_button',
      replyId: String(row.parsedPayload.id),
      replyTitle: String(row.parsedPayload.title),
    });
    await executeAndVerifyExcelRow({ apiClient, baseUrl: orchBaseUrl, row, resolvedPath: row.Endpoint, bodyData: step1, useAuth: false });

    const step2 = buildMetaWebhookEvent({
      wabaId: waCfg.wabaId,
      phoneNumberId: waCfg.phoneNumberId,
      displayPhoneNumber: waCfg.targetPhone,
      from: String(row.parsedPayload.from),
      name: String(row.parsedPayload.name),
      eventType: 'interactive_list',
      replyId: String(row.parsedPayload.followUpId),
      replyTitle: String(row.parsedPayload.followUpTitle),
      replyDescription: String(row.parsedPayload.followUpDesc),
    });
    await executeAndVerifyExcelRow({ apiClient, baseUrl: orchBaseUrl, row, resolvedPath: row.Endpoint, bodyData: step2, useAuth: false });
  });

  test('TC-WA-BOT-004: Webhook Regional Switch Hindi to Telugu', async () => {
    allure.story('Conversational Bot Webhooks');
    const row = getWhatsAppExcelData('TC-WA-BOT-004');
    const sequence = Array.isArray(row.parsedPayload?.sequence) ? row.parsedPayload.sequence : [];
    expect(sequence.length).toBeGreaterThanOrEqual(2);
    for (const step of sequence) {
      const payload = buildMetaWebhookEvent({
        wabaId: waCfg.wabaId,
        phoneNumberId: waCfg.phoneNumberId,
        displayPhoneNumber: waCfg.targetPhone,
        from: String(row.parsedPayload.from),
        name: String(row.parsedPayload.name),
        eventType: 'interactive_button',
        replyId: String(step.id),
        replyTitle: String(step.title),
      });
      await executeAndVerifyExcelRow({ apiClient, baseUrl: orchBaseUrl, row, resolvedPath: row.Endpoint, bodyData: payload, useAuth: false });
    }
  });

  test('TC-WA-BOT-005: Webhook menu Command Resets Navigation', async () => {
    allure.story('Conversational Bot Webhooks');
    const row = getWhatsAppExcelData('TC-WA-BOT-005');
    const payload = buildMetaWebhookEvent({
      wabaId: waCfg.wabaId,
      phoneNumberId: waCfg.phoneNumberId,
      displayPhoneNumber: waCfg.targetPhone,
      from: String(row.parsedPayload.from),
      name: String(row.parsedPayload.name),
      eventType: 'text',
      textBody: String(row.parsedPayload.body),
    });
    await executeAndVerifyExcelRow({ apiClient, baseUrl: orchBaseUrl, row, resolvedPath: row.Endpoint, bodyData: payload, useAuth: false });
  });

  test('TC-WA-BOT-006: Meta Flow Booking Data Exchange Envelope', async () => {
    allure.story('Conversational Bot Webhooks');
    const row = getWhatsAppExcelData('TC-WA-BOT-006');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: row.parsedPayload,
      useAuth: false,
    });
  });

  for (const tcId of ['TC-WA-BOT-007', 'TC-WA-BOT-008']) {
    test(`${tcId}: Webhook Button Action Intent`, async () => {
      allure.story('Conversational Bot Webhooks');
      const row = getWhatsAppExcelData(tcId);
      const payload = buildMetaWebhookEvent({
        wabaId: waCfg.wabaId,
        phoneNumberId: waCfg.phoneNumberId,
        displayPhoneNumber: waCfg.targetPhone,
        from: String(row.parsedPayload.from),
        name: String(row.parsedPayload.name),
        eventType: 'interactive_button',
        replyId: String(row.parsedPayload.id),
        replyTitle: String(row.parsedPayload.title),
      });
      await executeAndVerifyExcelRow({ apiClient, baseUrl: orchBaseUrl, row, resolvedPath: row.Endpoint, bodyData: payload, useAuth: false });
    });
  }

  test('TC-WA-BOT-009: Asha AI Clinical Triage & Packages Accuracy', async () => {
    allure.story('Asha AI Agents');
    const row = getWhatsAppExcelData('TC-WA-BOT-009');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: buildChatDto(String(row.parsedPayload.text)),
      explicitToken: orchToken,
    });
    expect(extractAiReplyText(body).length).toBeGreaterThan(5);
  });

  test('TC-WA-BOT-010: Asha AI Multi-Turn Memory Continuity', async () => {
    allure.story('Asha AI Agents');
    const row = getWhatsAppExcelData('TC-WA-BOT-010');
    const sharedConv = crypto.randomUUID();
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: buildChatDto(String(row.parsedPayload.turn1), sharedConv),
      explicitToken: orchToken,
    });
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: buildChatDto(String(row.parsedPayload.turn2), sharedConv),
      explicitToken: orchToken,
    });
    expect(extractAiReplyText(body).length).toBeGreaterThan(5);
  });

  test('TC-WA-BOT-011: Asha AI Cross-Session Context Isolation', async () => {
    allure.story('Asha AI Security & Isolation');
    const row = getWhatsAppExcelData('TC-WA-BOT-011');
    const convA = crypto.randomUUID();
    const convB = crypto.randomUUID();
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: buildChatDto(String(row.parsedPayload.sessionAMessage), convA),
      explicitToken: orchToken,
    });
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: buildChatDto(String(row.parsedPayload.sessionBMessage), convB),
      explicitToken: orchToken,
    });
    const replyB = extractAiReplyText(body).toLowerCase();
    expect(replyB.includes('patient alpha'), 'Session B must never leak Patient Alpha PHI').toBe(false);
  });

  test('TC-WA-BOT-012: Asha AI Blank Prompt & XSS Injection Guardrail', async () => {
    allure.story('Asha AI Security & Isolation');
    const row = getWhatsAppExcelData('TC-WA-BOT-012');
    const res1 = await orchClient.aiChat(buildChatDto(String(row.parsedPayload.emptyMessage)), orchOptions());
    validateStatusOrAuthBlocked(res1, row.ExpectedStatusList, 'orch');

    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: buildChatDto(String(row.parsedPayload.xssMessage)),
      explicitToken: orchToken,
    });
    const reply = extractAiReplyText(body);
    expect(reply).not.toContain('<script>');
  });

  test('TC-WA-BOT-013: RAG Knowledge GET Search for Silver Rules', async () => {
    allure.story('Asha AI Agents');
    const row = getWhatsAppExcelData('TC-WA-BOT-013');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: buildResolvedEndpointWithQuery(row.Endpoint, row.QueryParams, {}),
      explicitToken: orchToken,
    });
  });

  test('TC-WA-BOT-014: Chatbot Builder Session & Follow-Up Verification', async () => {
    allure.story('Asha AI Agents');
    const row = getWhatsAppExcelData('TC-WA-BOT-014');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: { channel: String(row.parsedPayload.channel) },
      explicitToken: orchToken,
    });
    const sId = extractFirstId(body, ['sessionId', 'id', '_id']);
    if (sId) {
      await orchClient.chatWithBuilder({ sessionId: sId, prompt: String(row.parsedPayload.followUpMessage) }, orchOptions());
    }
  });

  test('TC-WA-BOT-015: Voice Agents Readiness Audit', async () => {
    allure.story('Asha AI Agents');
    const row = getWhatsAppExcelData('TC-WA-BOT-015');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      explicitToken: orchToken,
    });
  });

  test('TC-WA-BOT-016: WhatsApp Outbound Confirmation Dispatch', async () => {
    allure.story('Asha AI Messaging');
    const row = getWhatsAppExcelData('TC-WA-BOT-016');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
  });

  for (const tcId of ['TC-WA-BOT-017', 'TC-WA-BOT-018', 'TC-WA-BOT-019', 'TC-WA-BOT-020']) {
    test(`${tcId}: Asha AI Locale & Policy Intelligence`, async () => {
      allure.story('Asha AI Localization & Triage');
      const row = getWhatsAppExcelData(tcId);
      const { body } = await executeAndVerifyExcelRow({
        apiClient,
        baseUrl: orchBaseUrl,
        row,
        resolvedPath: row.Endpoint,
        bodyData: buildChatDto(String(row.parsedPayload.text)),
        explicitToken: orchToken,
      });
      expect(extractAiReplyText(body).length).toBeGreaterThan(2);
    });
  }
});
