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
  const defaults: WhatsAppConfigData = {
    orchBaseUrl: 'http://13.205.179.0:3001',
    hmsBaseUrl: 'http://13.205.179.0:3000',
    wabaId: '1108368721750601',
    phoneNumberId: '1418859474633101',
    verifyToken: 'awhawh',
    metaAccessToken: 'EAAeMVrUuEOkBSszRu6EA44FL1hdpa40PFibUvszQNMYEoJlZB7EZCdomEwgbzjpoWoXWE14p1U5AnGys5jLBRJFKZAuHeV8ZBaEqk1IVCIb7U8ZBcZAZBuAVX24z5au33dM3CPt5n2aabZBZAIg2qq0s5cdjUxn8q3RPzLYe7d1uldvsmNlDsWIYistBSaI4aUgZDZD',
    targetPhone: '+919390406658',
    patientName: 'Gunasekher',
    patientState: 'Andhra Pradesh',
    patientCity: 'Vijayawada',
    patientPincode: '500001',
    consultingDoctor: 'Dr.KVNN.Santhosh Murthy',
  };

  if (wb && wb.Sheets['Config']) {
    const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets['Config']);
    rows.forEach(r => {
      if (r.Key && r.Value) defaults[r.Key] = r.Value;
    });
    return defaults;
  }

  const json = getJsonData();
  if (Array.isArray(json.config)) {
    json.config.forEach((r: any) => {
      if (r.Key && r.Value) defaults[r.Key] = r.Value;
    });
  }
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
    matched = rows.find(r => (r.TestCaseId || '').trim().toUpperCase() === normalizedId);
  }

  if (!matched) {
    const json = getJsonData();
    if (Array.isArray(json.testCases)) {
      matched = json.testCases.find((r: any) => (r.TestCaseId || '').trim().toUpperCase() === normalizedId);
    }
  }

  if (!matched) {
    throw new Error('TestCaseId [' + testCaseId + '] not found in sample/whatsapp_api_testdata.xlsx');
  }

  const record: WhatsAppTestCaseRecord = { ...matched };
  try {
    record.parsedPayload = typeof record.Payload === 'string' ? JSON.parse(record.Payload) : (record.Payload || {});
  } catch {
    record.parsedPayload = {};
  }

  return record;
}

/** Alias for getWhatsAppExcelData */
export const getWhatsAppTestCaseData = getWhatsAppExcelData;

/**
 * Retrieves the 13 locked production templates.
 */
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
