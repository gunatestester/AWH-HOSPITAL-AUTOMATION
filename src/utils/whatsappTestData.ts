/**
 * @file whatsappTestData.ts
 * @description
 * High-performance test data loader for WhatsApp API automation suite.
 * Reads directly from sample/whatsapp_api_testdata.xlsx, sample/whatsapp_api_testdata.csv,
 * or sample/whatsapp_api_testdata.json.
 */

import * as XLSX from 'xlsx';
import * as fs from 'fs';
import * as path from 'path';
import { getEnvConfig } from './env';

export interface WhatsAppTestCaseRecord {
  TestCaseId: string;
  ScenarioName: string;
  Category: string;
  Endpoint: string;
  HttpMethod: string;
  TargetPhone: string;
  PatientName: string;
  Location: string;
  Doctor: string;
  Payload: string;
  ExpectedStatus: string;
  ExpectedStatusList: number[];
  ExpectedOutputRule: string;
  ExpectedResult: string;
  MaxSlaMs: number;
  QueryParams: Record<string, any>;
  Description: string;
  parsedPayload?: any;
  [key: string]: any;
}

export interface WhatsAppConfigData {
  orchBaseUrl: string;
  hmsBaseUrl: string;
  wabaId: string;
  phoneNumberId: string;
  verifyToken: string;
  metaAccessToken: string;
  targetPhone: string;
  patientName: string;
  patientState: string;
  patientCity: string;
  patientPincode: string;
  consultingDoctor: string;
  [key: string]: string;
}

let cachedWorkbook: any = null;
let cachedJson: any = null;

function getWorkbook(): any {
  if (cachedWorkbook) return cachedWorkbook;
  const candidates = [
    path.resolve(process.cwd(), 'sample/api/whatsapp_api_testdata.xlsx'),
    path.resolve(process.cwd(), 'sample/whatsapp_api_testdata.xlsx'),
    path.resolve(__dirname, '../../sample/api/whatsapp_api_testdata.xlsx'),
    path.resolve(__dirname, '../../sample/whatsapp_api_testdata.xlsx')
  ];
  for (const xlsxPath of candidates) {
    if (fs.existsSync(xlsxPath)) {
      try {
        cachedWorkbook = XLSX.readFile(xlsxPath);
        return cachedWorkbook;
      } catch {}
    }
  }
  return null;
}

function getJsonData(): any {
  if (cachedJson) return cachedJson;
  const candidates = [
    path.resolve(process.cwd(), 'sample/api/whatsapp_api_testdata.json'),
    path.resolve(process.cwd(), 'sample/whatsapp_api_testdata.json'),
    path.resolve(__dirname, '../../sample/api/whatsapp_api_testdata.json'),
    path.resolve(__dirname, '../../sample/whatsapp_api_testdata.json')
  ];
  for (const jsonPath of candidates) {
    if (fs.existsSync(jsonPath)) {
      try {
        cachedJson = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
        return cachedJson;
      } catch {}
    }
  }
  return {};
}

/**
 * Retrieves configuration values from Excel sheet Config.
 */
export function getWhatsAppConfig(): WhatsAppConfigData {
  const wb = getWorkbook();
  const envCfg = getEnvConfig();
  const defaults: WhatsAppConfigData = {
    orchBaseUrl: envCfg.orchBaseURL ? envCfg.orchBaseURL : '',
    hmsBaseUrl: envCfg.apiBaseURL ? envCfg.apiBaseURL : '',
    wabaId: '',
    phoneNumberId: '',
    verifyToken: '',
    metaAccessToken: '',
    targetPhone: '',
    patientName: '',
    patientState: '',
    patientCity: '',
    patientPincode: '',
    consultingDoctor: '',
  };

  if (wb && wb.Sheets['Config']) {
    const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets['Config']);
    rows.forEach(r => {
      if (r.Key && r.Value !== undefined && r.Value !== '') defaults[r.Key] = String(r.Value);
    });
  } else {
    const json = getJsonData();
    if (Array.isArray(json.config)) {
      json.config.forEach((r: any) => {
        if (r.Key && r.Value !== undefined && r.Value !== '') defaults[r.Key] = String(r.Value);
      });
    }
  }

  // .env / runtime environment variables override Excel defaults
  if (process.env.ORCH_BASE_URL) defaults.orchBaseUrl = process.env.ORCH_BASE_URL;
  if (process.env.API_BASE_URL) defaults.hmsBaseUrl = process.env.API_BASE_URL;
  if (process.env.HMS_BASE_URL) defaults.hmsBaseUrl = process.env.HMS_BASE_URL;
  if (process.env.WHATSAPP_WABA_ID) defaults.wabaId = process.env.WHATSAPP_WABA_ID;
  if (process.env.WHATSAPP_PHONE_NUMBER_ID) defaults.phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (process.env.WHATSAPP_VERIFY_TOKEN) defaults.verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  if (process.env.WHATSAPP_ACCESS_TOKEN) defaults.metaAccessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const envPhone = process.env.PATIENT_PHONE
    ? process.env.PATIENT_PHONE
    : (process.env.TEST_PHONE ? process.env.TEST_PHONE : '');
  if (envPhone) {
    const digits = envPhone.replace(/\D/g, '');
    defaults.targetPhone = /^\+/.test(envPhone.trim())
      ? envPhone.trim()
      : (digits.length === 10 ? `+91${digits}` : `+${digits}`);
  }
  const envName = process.env.PATIENT_NAME
    ? process.env.PATIENT_NAME
    : (process.env.TEST_PATIENT_NAME ? process.env.TEST_PATIENT_NAME : '');
  if (envName) defaults.patientName = envName.trim();
  if (process.env.PATIENT_STATE) defaults.patientState = process.env.PATIENT_STATE;
  if (process.env.PATIENT_CITY) defaults.patientCity = process.env.PATIENT_CITY;
  if (process.env.PATIENT_PINCODE) defaults.patientPincode = process.env.PATIENT_PINCODE;
  if (process.env.PREFERRED_DOCTOR) defaults.consultingDoctor = process.env.PREFERRED_DOCTOR;

  return defaults;
}

/**
 * Retrieves test case record and pre-parsed payload by TestCaseId (e.g. 'TC-WA-001', 'TC-WA-002').
 */
export function getWhatsAppExcelData(testCaseId: string): WhatsAppTestCaseRecord {
  const normalizedId = testCaseId.trim().toUpperCase();
  const wb = getWorkbook();

  let matched: any = null;

  if (wb && wb.Sheets['TestCases']) {
    const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets['TestCases']);
    matched = rows.find(r => String(r.TestCaseId ?? '').trim().toUpperCase() === normalizedId);
  }

  if (!matched) {
    const json = getJsonData();
    if (Array.isArray(json.testCases)) {
      matched = json.testCases.find((r: any) => String(r.TestCaseId ?? '').trim().toUpperCase() === normalizedId);
    }
  }

  if (!matched) {
    throw new Error('TestCaseId [' + testCaseId + '] not found in sample/api/whatsapp_api_testdata.xlsx');
  }

  if (matched.ExpectedStatus === undefined || String(matched.ExpectedStatus).trim() === '') {
    throw new Error('Missing ExpectedStatus in Excel for WhatsApp/ORCH TestCaseId [' + testCaseId + ']');
  }
  const expectedStatusStr = String(matched.ExpectedStatus).trim();
  const isClientGuardrail = expectedStatusStr.toLowerCase() === 'blocked';
  const expectedStatusList = isClientGuardrail
    ? [0]
    : expectedStatusStr
        .split(/[,\s/|]+/)
        .map(s => Number(s.trim()))
        .filter(n => !isNaN(n) && n >= 100 && n < 600);
  if (expectedStatusList.length === 0) {
    throw new Error('Invalid ExpectedStatus [' + expectedStatusStr + '] in Excel for TestCaseId [' + testCaseId + ']');
  }
  let queryParamsObj: Record<string, any> = {};
  if (matched.QueryParams) {
    try {
      queryParamsObj = typeof matched.QueryParams === 'string' && matched.QueryParams.trim()
        ? JSON.parse(matched.QueryParams)
        : (typeof matched.QueryParams === 'object' ? matched.QueryParams : {});
    } catch {
      queryParamsObj = {};
    }
  }
  const rawMaxSla = Number(matched.MaxSlaMs);
  const resolvedExpectedResult = matched.ExpectedResult !== undefined
    ? String(matched.ExpectedResult)
    : (matched.ExpectedResponse !== undefined ? String(matched.ExpectedResponse) : String(matched.Description ?? ''));

  const record: WhatsAppTestCaseRecord = {
    ...matched,
    ExpectedStatus: expectedStatusStr,
    ExpectedStatusList: expectedStatusList,
    ExpectedOutputRule: matched.ExpectedOutputRule !== undefined ? String(matched.ExpectedOutputRule) : '',
    ExpectedResult: resolvedExpectedResult,
    MaxSlaMs: !isNaN(rawMaxSla) && rawMaxSla > 0 ? rawMaxSla : 5000,
    QueryParams: queryParamsObj,
  };
  try {
    record.parsedPayload = typeof record.Payload === 'string' && record.Payload.trim()
      ? JSON.parse(record.Payload)
      : (record.Payload && typeof record.Payload === 'object' ? record.Payload : {});
  } catch {
    record.parsedPayload = record.Payload !== undefined ? record.Payload : {};
  }

  return record;
}

/** Alias for getWhatsAppExcelData */
export const getWhatsAppTestCaseData = getWhatsAppExcelData;

/**
 * Retrieves the 13 locked production templates.
 */
export { resolveDynamicPayloadTemplate } from './hmsTestData';

export function getWhatsAppProtectedTemplates(): string[] {
  const wb = getWorkbook();
  if (wb && wb.Sheets['ProtectedTemplates']) {
    const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets['ProtectedTemplates']);
    return rows.map(r => r.TemplateName).filter(Boolean);
  }
  const json = getJsonData();
  if (Array.isArray(json.protectedTemplates)) {
    return json.protectedTemplates.map((r: any) => r.TemplateName).filter(Boolean);
  }
  return [];
}
