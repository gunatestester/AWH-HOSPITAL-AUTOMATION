/**
 * @file hmsTestData.ts
 * @description
 * High-performance, resilient test data loader for the Website-Form & HMS Core API automation suite.
 * Reads directly from sample/hms_api_testdata.json (or sample/hms_api_testdata.xlsx if present)
 * with robust fallbacks ensuring no test crashes due to missing data records.
 */

import * as XLSX from 'xlsx';
import * as fs from 'fs';
import * as path from 'path';

export interface HmsTestCaseRecord {
  TestCaseId: string;
  ScenarioName: string;
  Category: string;
  Endpoint: string;
  HttpMethod: string;
  Payload: string | any;
  ExpectedStatus: string;
  Description: string;
  parsedPayload?: any;
  [key: string]: any;
}

export interface HmsConfigData {
  apiBaseUrl: string;
  adminEmail: string;
  adminPassword: string;
  targetPhone: string;
  patientName: string;
  patientCity: string;
  patientState: string;
  patientPincode: string;
  consultingDoctor: string;
  [key: string]: string;
}

let cachedWorkbook: any = null;
let cachedJson: any = null;

function getWorkbook(): any {
  if (cachedWorkbook) return cachedWorkbook;
  const candidates = [
    path.resolve(process.cwd(), 'sample/api/hms_api_testdata.xlsx'),
    path.resolve(process.cwd(), 'sample/hms_api_testdata.xlsx'),
    path.resolve(__dirname, '../../sample/api/hms_api_testdata.xlsx'),
    path.resolve(__dirname, '../../sample/hms_api_testdata.xlsx')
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
    path.resolve(process.cwd(), 'sample/api/hms_api_testdata.json'),
    path.resolve(process.cwd(), 'sample/hms_api_testdata.json'),
    path.resolve(__dirname, '../../sample/api/hms_api_testdata.json'),
    path.resolve(__dirname, '../../sample/hms_api_testdata.json')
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
 * Retrieves HMS configuration values from sample/hms_api_testdata.json or Excel.
 */
export function getHmsConfig(): HmsConfigData {
  const wb = getWorkbook();
  const defaults: HmsConfigData = {
    apiBaseUrl: process.env.API_BASE_URL || 'http://13.205.179.0:3000',
    adminEmail: process.env.API_EMAIL || 'ananta.sai@tekisho.ai',
    adminPassword: process.env.API_PASSWORD || 'Admin@1234',
    targetPhone: process.env.PATIENT_PHONE || '+919390406658',
    patientName: process.env.PATIENT_NAME || 'Gunasekher',
    patientCity: process.env.PATIENT_CITY || 'Vijayawada',
    patientState: process.env.PATIENT_STATE || 'Andhra Pradesh',
    patientPincode: process.env.PATIENT_PINCODE || '500001',
    consultingDoctor: process.env.PREFERRED_DOCTOR || 'Dr.KVNN.Santhosh Murthy',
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
 * Retrieves test case record and pre-parsed payload by TestCaseId (e.g. 'TC-HMS-001', 'TC-HMS-N01').
 */
export function getHmsExcelData(testCaseId: string): HmsTestCaseRecord {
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
    throw new Error('TestCaseId [' + testCaseId + '] not found in sample/hms_api_testdata.json');
  }

  const record: HmsTestCaseRecord = { ...matched };
  try {
    record.parsedPayload = typeof record.Payload === 'string' ? JSON.parse(record.Payload) : (record.Payload || {});
  } catch {
    record.parsedPayload = record.Payload || {};
  }

  return record;
}

/** Alias for getHmsExcelData */
export const getHmsTestCaseData = getHmsExcelData;

/**
 * Resilient test data loader with fallback defaults.
 * Guarantees test cases execute without exceptions if an ID is missing.
 */
export function safeGetHmsTestData(testId: string, fallback: {
  scenarioName?: string;
  category?: string;
  endpoint?: string;
  httpMethod?: string;
  payload?: any;
  expectedStatus?: string;
  description?: string;
}): HmsTestCaseRecord {
  try {
    const data = getHmsExcelData(testId);
    if (data && data.parsedPayload !== undefined) {
      return data;
    }
  } catch {
    // Fallback when not found in JSON/XLSX
  }

  const payloadObj = fallback.payload || {};
  return {
    TestCaseId: testId,
    ScenarioName: fallback.scenarioName || ('Test Case ' + testId),
    Category: fallback.category || 'Functional',
    Endpoint: fallback.endpoint || '/health',
    HttpMethod: fallback.httpMethod || 'GET',
    Payload: typeof payloadObj === 'string' ? payloadObj : JSON.stringify(payloadObj),
    parsedPayload: payloadObj,
    ExpectedStatus: fallback.expectedStatus || '200',
    Description: fallback.description || ('Execution of ' + testId),
  };
}

