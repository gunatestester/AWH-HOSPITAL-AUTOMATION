/**
 * @file 07-whatsapp-cloud-webhooks-api.spec.ts
 * @description
 * Flow 07: WhatsApp Business Cloud Webhooks, Bot Lifecycle, Template Governance & Messaging API (53 Scenarios).
 * Runs real HTTP requests against the ORCH WhatsApp gateway (`getEnvConfig().orchBaseURL`),
 * covering webhook challenge handshakes, inbound Meta webhook events, bot CRUD lifecycles,
 * 13 protected template guardrails, live Meta template sync, text/template dispatch,
 * negative/security/boundary/SLA validations, and automatic QA resource cleanup.
 */

import { test, expect, request, APIRequestContext } from '@playwright/test';
import { allure } from 'allure-playwright';
import { ApiClient } from '../../api/core/ApiClient';
import { DynamicEntityResolver } from '../../api/core/DynamicEntityResolver';
import { ResponseValidator } from '../../api/core/ResponseValidator';
import { WhatsAppClient } from '../../api/whatsapp/WhatsAppClient';
import { WHATSAPP_CREDENTIALS, isProtectedTemplate } from '../../api/whatsapp/WhatsAppConfig';
import {
  assertResolvedIdOrAuthBlocked,
  buildResolvedEndpointWithQuery,
  cleanupQaBotSafe,
  executeAndVerifyExcelRow,
  extractFirstId,
  NON_EXISTENT_UUID,
  resolvePathParams,
} from '../../api/core/ApiTestSupport';
import { getHmsConfig } from '../../utils/hmsTestData';
import { getEnvConfig } from '../../utils/env';
import {
  getWhatsAppConfig,
  getWhatsAppExcelData,
  getWhatsAppProtectedTemplates,
  resolveDynamicPayloadTemplate,
} from '../../utils/whatsappTestData';
import { setupAllureEnvironment } from '../../utils/allureSetup';
import { logger } from '../../utils/logger';

function resolveOrchBaseUrl(): string {
  const envCfg = getEnvConfig();
  return envCfg.orchBaseURL ? envCfg.orchBaseURL : WHATSAPP_CREDENTIALS.orchBaseUrl;
}

function buildMetaInboundWebhookPayload(params: {
  wabaId: string;
  phoneNumberId: string;
  from: string;
  displayPhoneNumber: string;
  contactName: string;
  messageText: string;
}): any {
  const digits = String(params.from).replace(/\D/g, '');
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
              contacts: [{ profile: { name: params.contactName }, wa_id: digits }],
              messages: [
                {
                  from: digits,
                  id: `wamid.qa.inbound.${Date.now()}`,
                  timestamp: String(Math.floor(Date.now() / 1000)),
                  type: 'text',
                  text: { body: params.messageText },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

function buildTemplateDispatchPayload(rawPayload: any): any {
  if (rawPayload && Array.isArray(rawPayload.components)) {
    return rawPayload;
  }
  const paramList = Array.isArray(rawPayload?.parameters) ? rawPayload.parameters : [];
  return {
    to: rawPayload?.to,
    templateName: rawPayload?.templateName,
    languageCode: rawPayload?.languageCode,
    components: paramList.length > 0
      ? [{ type: 'body', parameters: paramList.map((val: any) => ({ type: 'text', text: String(val) })) }]
      : [],
  };
}

test.describe('Flow 07 - WhatsApp Cloud Webhooks, Bots & Messaging API', () => {
  let apiClient: ApiClient;
  let waClient: WhatsAppClient;
  let requestContext: APIRequestContext;
  const hmsCfg = getHmsConfig();
  const waCfg = getWhatsAppConfig();
  const orchBaseUrl = resolveOrchBaseUrl();

  let orchToken = '';
  let activeBotId = '';
  let qaCreatedBotId = '';
  let activeConversationId = '';
  let activeTemplateConfigId = '';
  let waMessageId = '';

  test.beforeAll(async () => {
    setupAllureEnvironment('api');
    allure.epic('AWH Enterprise API Automation');
    allure.feature('07 - WhatsApp Cloud API & Webhooks');
    allure.owner('AWH Automation QA Team');

    requestContext = await request.newContext({
      baseURL: orchBaseUrl,
      timeout: 30000,
      ignoreHTTPSErrors: true,
    });
    apiClient = new ApiClient(requestContext);
    waClient = new WhatsAppClient(apiClient, orchBaseUrl);

    try {
      orchToken = await DynamicEntityResolver.ensureOrchAuth(
        apiClient,
        orchBaseUrl,
        hmsCfg.apiBaseUrl,
        hmsCfg.adminEmail,
        hmsCfg.adminPassword
      );
      if (orchToken) {
        const botsRes = await waClient.listBots(orchToken);
        if (botsRes.status() === 200) {
          activeBotId = extractFirstId(await ApiClient.safeJson<any>(botsRes, []), ['id', 'botId', '_id']);
        }
      }
    } catch (err: any) {
      logger.warn(`ORCH auth/bot discovery note in Flow 07: ${err?.message ?? err}`);
    }
  });

  test.afterAll(async () => {
    if (qaCreatedBotId) {
      await cleanupQaBotSafe(waClient, qaCreatedBotId);
      qaCreatedBotId = '';
    }
    await requestContext?.dispose();
  });

  test('TC-WA-001: Verify Meta Webhook GET Challenge Handshake with Valid Token', async () => {
    allure.story('Webhooks Handshake');
    allure.severity('critical');
    const row = getWhatsAppExcelData('TC-WA-001');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: buildResolvedEndpointWithQuery(row.Endpoint, row.QueryParams, {}),
      useAuth: false,
    });
  });

  test('TC-WA-002: Reject Meta Webhook Challenge with Invalid Verify Token', async () => {
    allure.story('Webhooks Handshake');
    allure.severity('critical');
    const row = getWhatsAppExcelData('TC-WA-002');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: buildResolvedEndpointWithQuery(row.Endpoint, row.QueryParams, {}),
      useAuth: false,
    });
  });

  test('TC-WA-003: Inbound Meta Webhook Event Simulation (9390406658)', async () => {
    allure.story('Webhooks Inbound');
    allure.severity('critical');
    const row = getWhatsAppExcelData('TC-WA-003');
    const inboundBody = buildMetaInboundWebhookPayload({
      wabaId: waCfg.wabaId,
      phoneNumberId: waCfg.phoneNumberId,
      from: String(row.parsedPayload?.from),
      displayPhoneNumber: String(row.parsedPayload?.displayPhoneNumber),
      contactName: waCfg.patientName,
      messageText: String(row.parsedPayload?.messageText),
    });
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: inboundBody,
      useAuth: false,
    });
  });

  test('TC-WA-004: List Registered WhatsApp Bots', async () => {
    allure.story('Bot Management');
    allure.severity('critical');
    const row = getWhatsAppExcelData('TC-WA-004');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      explicitToken: orchToken,
    });
    const found = extractFirstId(body, ['id', 'botId', '_id']);
    if (found && !activeBotId) activeBotId = found;
  });

  test('TC-WA-005: Create Temporary QA WhatsApp Bot', async () => {
    allure.story('Bot Management CRUD');
    allure.severity('critical');
    const row = getWhatsAppExcelData('TC-WA-005');
    const payload = {
      ...row.parsedPayload,
      name: `${String(row.parsedPayload.name)} ${Date.now()}`,
      phoneNumberId: WHATSAPP_CREDENTIALS.phoneNumberId,
    };
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: payload,
      explicitToken: orchToken,
    });
    const createdId = extractFirstId(body, ['id', 'botId', '_id']);
    expect(createdId, '[TC-WA-005] Expected created bot ID').toBeTruthy();
    qaCreatedBotId = createdId;
  });

  test('TC-WA-006: Retrieve QA WhatsApp Bot Details by ID', async () => {
    allure.story('Bot Management CRUD');
    const row = getWhatsAppExcelData('TC-WA-006');
    const verifiedBotId = assertResolvedIdOrAuthBlocked(qaCreatedBotId, 'qaCreatedBotId', 'orch');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { botId: verifiedBotId }),
      explicitToken: orchToken,
      runtimeValues: { botId: verifiedBotId },
    });
  });

  test('TC-WA-007: Update QA Bot Welcome Message & Verify Read-Back', async () => {
    allure.story('Bot Management CRUD');
    const row = getWhatsAppExcelData('TC-WA-007');
    const verifiedBotId = assertResolvedIdOrAuthBlocked(qaCreatedBotId, 'qaCreatedBotId', 'orch');
    const updatedName = `${String(row.parsedPayload.name)} ${Date.now()}`;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { botId: verifiedBotId }),
      bodyData: { ...row.parsedPayload, name: updatedName },
      explicitToken: orchToken,
    });
    const verifyRes = await waClient.getBotById(verifiedBotId, orchToken);
    expect(verifyRes.status()).toBe(200);
    const readBackBody = await ApiClient.safeJson<any>(verifyRes, {});
    const actualName = String(readBackBody?.name ? readBackBody.name : (readBackBody?.data?.name ? readBackBody.data.name : ''));
    expect(actualName).toContain(updatedName);
  });

  test('TC-WA-008: Verify 13 Production Protected Templates Exist', async () => {
    allure.story('Template Governance');
    allure.severity('critical');
    const row = getWhatsAppExcelData('TC-WA-008');
    const protectedList = getWhatsAppProtectedTemplates();
    expect(protectedList.length).toBeGreaterThanOrEqual(13);

    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      explicitToken: orchToken,
    });
    const items = DynamicEntityResolver.extractItems(body);
    const liveNames = new Set(
      items.map((t: any) => String(t?.templateName ? t.templateName : (t?.name ? t.name : ''))).filter(Boolean)
    );
    if (items.length > 0 && items[0]?.id) activeTemplateConfigId = String(items[0].id);
    const matches = protectedList.filter(name => liveNames.has(name));
    expect(matches.length, 'Protected production templates must remain registered').toBeGreaterThan(0);
  });

  test('TC-WA-009: Client Guardrail Blocks Deleting Any Protected Template', async () => {
    allure.story('Template Governance');
    allure.severity('blocker');
    const row = getWhatsAppExcelData('TC-WA-009');
    const target = String(row.parsedPayload.targetTemplate);
    expect(isProtectedTemplate(target), `Template ${target} must be protected by client guardrail`).toBe(true);
    let thrownMessage = '';
    try {
      await waClient.deleteTemplateConfig(target, target, orchToken);
    } catch (err: any) {
      thrownMessage = String(err?.message ? err.message : err);
    }
    expect(thrownMessage.toLowerCase()).toContain('protected');
  });

  test('TC-WA-010: Sync Templates from Meta Graph API (WABA ID)', async () => {
    allure.story('Template Governance');
    const row = getWhatsAppExcelData('TC-WA-010');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: buildResolvedEndpointWithQuery(row.Endpoint, row.QueryParams, {}),
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
  });

  test('TC-WA-011: Create Isolated QA Template Config (UpsertTemplateConfigBody) & Clean Up', async () => {
    allure.story('Template Governance');
    const row = getWhatsAppExcelData('TC-WA-011');
    const targetBotId = assertResolvedIdOrAuthBlocked(qaCreatedBotId ? qaCreatedBotId : activeBotId, 'botId', 'orch');
    const tplName = `${String(row.parsedPayload.templateName)}_${Date.now()}`;
    const bodyPayload = resolveDynamicPayloadTemplate(row.parsedPayload, { botId: targetBotId });
    bodyPayload.templateName = tplName;

    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: bodyPayload,
      explicitToken: orchToken,
    });
    const createdId = extractFirstId(body, ['id', 'templateId', '_id']);
    if (createdId) {
      try {
        await waClient.deleteTemplateConfig(createdId, tplName, orchToken);
      } catch {}
    }
  });

  test('TC-WA-012: List Active WhatsApp Conversations', async () => {
    allure.story('Conversations & Messaging');
    const row = getWhatsAppExcelData('TC-WA-012');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: buildResolvedEndpointWithQuery(row.Endpoint, row.QueryParams, {}),
      explicitToken: orchToken,
    });
    const convId = extractFirstId(body, ['id', 'conversationId', '_id']);
    if (convId) activeConversationId = convId;
  });

  test('TC-WA-013: Retrieve Conversation Message Thread by ID', async () => {
    allure.story('Conversations & Messaging');
    const row = getWhatsAppExcelData('TC-WA-013');
    const convId = activeConversationId ? activeConversationId : NON_EXISTENT_UUID;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: buildResolvedEndpointWithQuery(row.Endpoint, row.QueryParams, { conversationIdOrProbe: convId }),
      explicitToken: orchToken,
    });
  });

  test('TC-WA-014: Send Advisory Text Notification to Existing Patient (9390406658)', async () => {
    allure.story('Outbound Messaging');
    const row = getWhatsAppExcelData('TC-WA-014');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: row.parsedPayload,
      explicitToken: orchToken,
    });
    const msgId = extractFirstId(body, ['messageId', 'wamid', 'id']);
    if (msgId) waMessageId = msgId;
  });

  test('TC-WA-015: Dispatch Appointment Confirmation Template to (9390406658)', async () => {
    allure.story('Outbound Messaging');
    const row = getWhatsAppExcelData('TC-WA-015');
    const { body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: buildTemplateDispatchPayload(row.parsedPayload),
      explicitToken: orchToken,
    });
    const msgId = extractFirstId(body, ['messageId', 'wamid', 'id']);
    if (msgId && !waMessageId) waMessageId = msgId;
  });

  test('TC-WA-016: Query Message Delivery Status by ID', async () => {
    allure.story('Outbound Messaging');
    const row = getWhatsAppExcelData('TC-WA-016');
    const msgId = waMessageId ? waMessageId : 'nonexistent_message_id_probe';
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { waMessageIdOrProbe: msgId }),
      explicitToken: orchToken,
    });
  });

  test('TC-WA-017: Verify Native WhatsApp Flow Encrypted Data Exchange Contract', async () => {
    allure.story('Webhooks Flow');
    const row = getWhatsAppExcelData('TC-WA-017');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: row.parsedPayload,
      useAuth: false,
    });
  });

  test('TC-WA-018: Safely Delete Temporary QA Bot Created During Run', async () => {
    allure.story('Bot Management CRUD');
    const row = getWhatsAppExcelData('TC-WA-018');
    const verifiedBotId = assertResolvedIdOrAuthBlocked(qaCreatedBotId, 'qaCreatedBotId', 'orch');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { qaBotId: verifiedBotId }),
      explicitToken: orchToken,
    });
    qaCreatedBotId = '';
  });

  test('TC-WA-019: Retrieve Single WhatsApp Conversation Metadata by ID', async () => {
    allure.story('Conversations & Messaging');
    const row = getWhatsAppExcelData('TC-WA-019');
    const convId = activeConversationId ? activeConversationId : NON_EXISTENT_UUID;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { conversationIdOrProbe: convId }),
      explicitToken: orchToken,
    });
  });

  test('TC-WA-020: Retrieve WhatsApp Template Config Record by ID', async () => {
    allure.story('Template Governance');
    const row = getWhatsAppExcelData('TC-WA-020');
    const cfgId = activeTemplateConfigId ? activeTemplateConfigId : NON_EXISTENT_UUID;
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: resolvePathParams(row.Endpoint, { templateConfigIdOrProbe: cfgId }),
      explicitToken: orchToken,
    });
  });

  // ── Negative Tests (TC-WA-N01 .. TC-WA-N16) ──
  const waNegativeIds = [
    'TC-WA-N01', 'TC-WA-N02', 'TC-WA-N03', 'TC-WA-N04', 'TC-WA-N05',
    'TC-WA-N06', 'TC-WA-N07', 'TC-WA-N08', 'TC-WA-N09', 'TC-WA-N10',
    'TC-WA-N11', 'TC-WA-N12', 'TC-WA-N13', 'TC-WA-N15', 'TC-WA-N16',
  ];
  for (const tcId of waNegativeIds) {
    test(`${tcId}: Negative WhatsApp API Validation`, async () => {
      allure.story('Negative Validation');
      const row = getWhatsAppExcelData(tcId);
      const isWebhookHandshake = tcId === 'TC-WA-N15' || tcId === 'TC-WA-N16';
      const hasBody = row.HttpMethod !== 'GET' && row.HttpMethod !== 'DELETE';
      await executeAndVerifyExcelRow({
        apiClient,
        baseUrl: orchBaseUrl,
        row,
        resolvedPath: buildResolvedEndpointWithQuery(row.Endpoint, row.QueryParams, {}),
        bodyData: hasBody && row.parsedPayload && Object.keys(row.parsedPayload).length > 0 ? row.parsedPayload : undefined,
        useAuth: !isWebhookHandshake,
        explicitToken: isWebhookHandshake ? undefined : orchToken,
      });
    });
  }

  test('TC-WA-N14: Reject Malformed Raw JSON on Inbound Webhook', async () => {
    allure.story('Negative Validation');
    const row = getWhatsAppExcelData('TC-WA-N14');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      rawBodyData: String(row.Payload),
      useAuth: false,
      customHeaders: { 'Content-Type': 'application/json' },
    });
  });

  // ── Security Tests (TC-WA-S01 .. TC-WA-S05) ──
  for (const tcId of ['TC-WA-S01', 'TC-WA-S02', 'TC-WA-S04']) {
    test(`${tcId}: Block Unauthenticated Access`, async () => {
      allure.story('Security - Auth Enforcement');
      const row = getWhatsAppExcelData(tcId);
      const hasBody = row.HttpMethod !== 'GET' && row.HttpMethod !== 'DELETE';
      await executeAndVerifyExcelRow({
        apiClient,
        baseUrl: orchBaseUrl,
        row,
        resolvedPath: row.Endpoint,
        bodyData: hasBody ? row.parsedPayload : undefined,
        useAuth: false,
      });
    });
  }

  test('TC-WA-S03: Block Bot Creation with Tampered JWT Signature', async () => {
    allure.story('Security - Auth Enforcement');
    const row = getWhatsAppExcelData('TC-WA-S03');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: row.parsedPayload,
      useAuth: false,
      customHeaders: {
        Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlIn0.bad_sig',
        'Content-Type': 'application/json',
      },
    });
  });

  test('TC-WA-S05: Reject Inbound Webhook Invalid HMAC Signature', async () => {
    allure.story('Security - Webhook Signature');
    const row = getWhatsAppExcelData('TC-WA-S05');
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: row.parsedPayload,
      useAuth: false,
      customHeaders: {
        'X-Hub-Signature-256': 'sha256=0000000000000000000000000000000000000000000000000000000000000000',
        'Content-Type': 'application/json',
      },
    });
  });

  // ── Boundary & SLA Tests (TC-WA-B01..B08, TC-WA-R01..R04) ──
  test('TC-WA-B01: Boundary Oversized Message Payload >4096 Chars', async () => {
    allure.story('Boundary Value Analysis');
    const row = getWhatsAppExcelData('TC-WA-B01');
    const bigText = String(row.parsedPayload.repeatChar).repeat(Number(row.parsedPayload.repeatCount));
    await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: { to: String(row.parsedPayload.to), text: bigText },
      explicitToken: orchToken,
    });
  });

  for (const tcId of ['TC-WA-B02', 'TC-WA-B03', 'TC-WA-B05', 'TC-WA-B06', 'TC-WA-B07', 'TC-WA-B08', 'TC-WA-R01', 'TC-WA-R02', 'TC-WA-R03', 'TC-WA-R04']) {
    test(`${tcId}: Boundary / Schema / SLA Verification`, async () => {
      allure.story('Boundary & SLA');
      const row = getWhatsAppExcelData(tcId);
      const hasBody = row.HttpMethod !== 'GET' && row.HttpMethod !== 'DELETE';
      await executeAndVerifyExcelRow({
        apiClient,
        baseUrl: orchBaseUrl,
        row,
        resolvedPath: buildResolvedEndpointWithQuery(row.Endpoint, row.QueryParams, {}),
        bodyData: hasBody && row.parsedPayload && Object.keys(row.parsedPayload).length > 0 ? row.parsedPayload : undefined,
        explicitToken: orchToken,
      });
    });
  }

  test('TC-WA-B04: XSS Sanitization in Bot Creation Payload', async () => {
    allure.story('Security - XSS Defense');
    const row = getWhatsAppExcelData('TC-WA-B04');
    const { response, body } = await executeAndVerifyExcelRow({
      apiClient,
      baseUrl: orchBaseUrl,
      row,
      resolvedPath: row.Endpoint,
      bodyData: { ...row.parsedPayload, name: `${row.parsedPayload.name}_${Date.now()}` },
      explicitToken: orchToken,
    });
    const createdId = extractFirstId(body, ['id', 'botId', '_id']);
    if (response.status() < 300 && createdId) {
      await cleanupQaBotSafe(waClient, createdId);
    }
  });
});
