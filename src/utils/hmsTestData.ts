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
import { getEnvConfig } from './env';

export interface HmsTestCaseRecord {
  TestCaseId: string;
  ScenarioName: string;
  Category: string;
  Endpoint: string;
  RoutePath: string;
  HttpMethod: string;
  Payload: string | any;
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

export interface HmsConfigData {
  apiBaseUrl: string;
  adminEmail: string;
  adminPassword: string;
  targetPhone: string;
  patientPhone10: string;
  patientName: string;
  patientLastName: string;
  fullName: string;
  patientEmail: string;
  patientCity: string;
  patientState: string;
  patientPincode: string;
  patientGender: string;
  patientDob: string;
  consultingDoctor: string;
  apiOtpWaitSeconds: number;
  [key: string]: any;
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
  const envCfg = getEnvConfig();
  const config: HmsConfigData = {
    apiBaseUrl: envCfg.apiBaseURL ? envCfg.apiBaseURL : '',
    adminEmail: '',
    adminPassword: '',
    targetPhone: '',
    patientPhone10: '',
    patientName: '',
    patientLastName: '',
    fullName: '',
    patientEmail: '',
    patientCity: '',
    patientState: '',
    patientPincode: '',
    patientGender: 'male',
    patientDob: '1992-05-14',
    consultingDoctor: '',
    apiOtpWaitSeconds: 60,
  };

  if (wb && wb.Sheets['Config']) {
    const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets['Config']);
    rows.forEach(r => {
      if (r.Key && r.Value !== undefined && r.Value !== '') config[r.Key] = String(r.Value);
    });
  } else {
    const json = getJsonData();
    if (Array.isArray(json.config)) {
      json.config.forEach((r: any) => {
        if (r.Key && r.Value !== undefined && r.Value !== '') config[r.Key] = String(r.Value);
      });
    }
  }

  // .env / runtime environment variables override Excel defaults
  if (process.env.API_BASE_URL) config.apiBaseUrl = process.env.API_BASE_URL;
  if (process.env.API_EMAIL) config.adminEmail = process.env.API_EMAIL;
  if (process.env.API_PASSWORD) config.adminPassword = process.env.API_PASSWORD;
  const envPhone = process.env.PATIENT_PHONE
    ? process.env.PATIENT_PHONE
    : (process.env.TEST_PHONE ? process.env.TEST_PHONE : '');
  if (envPhone) {
    const cleanDigits = envPhone.replace(/\D/g, '');
    config.patientPhone10 = cleanDigits.slice(-10);
    config.targetPhone = /^\+/.test(envPhone.trim())
      ? envPhone.trim()
      : (cleanDigits.length === 10 ? `+91${cleanDigits}` : `+${cleanDigits}`);
  }
  const envName = process.env.PATIENT_NAME
    ? process.env.PATIENT_NAME
    : (process.env.TEST_PATIENT_NAME ? process.env.TEST_PATIENT_NAME : '');
  if (envName) {
    config.fullName = envName.trim();
    const firstToken = envName.trim().split(/\s+/)[0];
    if (firstToken) config.patientName = firstToken;
  }
  if (process.env.PATIENT_CITY) config.patientCity = process.env.PATIENT_CITY;
  if (process.env.PATIENT_STATE) config.patientState = process.env.PATIENT_STATE;
  if (process.env.PATIENT_PINCODE) config.patientPincode = process.env.PATIENT_PINCODE;
  if (process.env.PREFERRED_DOCTOR) config.consultingDoctor = process.env.PREFERRED_DOCTOR;
  if (process.env.API_OTP_WAIT_SECONDS) {
    const parsedWait = Number(process.env.API_OTP_WAIT_SECONDS);
    if (!isNaN(parsedWait) && parsedWait > 0) config.apiOtpWaitSeconds = parsedWait;
  } else {
    const parsedWait = Number(config.apiOtpWaitSeconds);
    if (!isNaN(parsedWait) && parsedWait > 0) config.apiOtpWaitSeconds = parsedWait;
  }

  return config;
}

/**
 * Retrieves test case record and pre-parsed payload by TestCaseId or EndpointKey.
 */
export function getHmsExcelData(testCaseId: string): HmsTestCaseRecord {
  const normalizedId = testCaseId.trim().toUpperCase();
  const wb = getWorkbook();

  let matched: any = null;

  if (wb && wb.Sheets['TestCases']) {
    const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets['TestCases']);
    matched = rows.find(r => String(r.TestCaseId ?? '').trim().toUpperCase() === normalizedId);
  }

  if (!matched && wb && wb.Sheets['All_151_Endpoints_QA']) {
    const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets['All_151_Endpoints_QA']);
    matched = rows.find(
      r =>
        String(r.TestCaseId ?? '').trim().toUpperCase() === normalizedId ||
        String(r.EndpointKey ?? '').trim().toUpperCase() === normalizedId
    );
  }

  if (!matched) {
    const json = getJsonData();
    if (Array.isArray(json.testCases)) {
      matched = json.testCases.find((r: any) => String(r.TestCaseId ?? '').trim().toUpperCase() === normalizedId);
    }
  }

  if (!matched) {
    throw new Error('TestCaseId [' + testCaseId + '] not found in sample/api/hms_api_testdata.xlsx');
  }

  const rawPayload = matched.Payload !== undefined ? matched.Payload : matched.SamplePayload;
  const rawExpectedStatus = matched.ExpectedStatus !== undefined ? matched.ExpectedStatus : matched.ExpectedStatusCode;
  if (rawExpectedStatus === undefined || String(rawExpectedStatus).trim() === '') {
    throw new Error('Missing ExpectedStatus in Excel for HMS TestCaseId [' + testCaseId + ']');
  }
  const expectedStatusStr = String(rawExpectedStatus).trim();
  const expectedStatusList = expectedStatusStr
    .split(/[,\s/|]+/)
    .map(s => Number(s.trim()))
    .filter(n => !isNaN(n) && n >= 100 && n < 600);
  if (expectedStatusList.length === 0) {
    throw new Error('Invalid ExpectedStatus [' + expectedStatusStr + '] in Excel for HMS TestCaseId [' + testCaseId + ']');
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
  const routeVal = matched.Endpoint !== undefined
    ? String(matched.Endpoint)
    : (matched.RoutePath !== undefined ? String(matched.RoutePath) : '');
  const rawMaxSla = Number(matched.MaxSlaMs);
  const resolvedTestCaseId = matched.TestCaseId !== undefined ? String(matched.TestCaseId) : testCaseId;
  const resolvedScenarioName = matched.ScenarioName !== undefined
    ? String(matched.ScenarioName)
    : (matched.Description !== undefined ? String(matched.Description) : String(matched.EndpointKey ?? testCaseId));
  const resolvedCategory = matched.Category !== undefined
    ? String(matched.Category)
    : String(matched.FunctionalGroup ?? 'API');
  const resolvedMethod = matched.HttpMethod !== undefined ? String(matched.HttpMethod) : 'GET';
  const resolvedExpectedResult = matched.ExpectedResult !== undefined
    ? String(matched.ExpectedResult)
    : (matched.ExpectedResponse !== undefined ? String(matched.ExpectedResponse) : String(matched.Description ?? ''));

  const record: HmsTestCaseRecord = {
    ...matched,
    TestCaseId: resolvedTestCaseId,
    ScenarioName: resolvedScenarioName,
    Category: resolvedCategory,
    Endpoint: routeVal,
    RoutePath: routeVal,
    HttpMethod: resolvedMethod,
    Payload: rawPayload !== undefined ? rawPayload : '',
    ExpectedStatus: expectedStatusStr,
    ExpectedStatusList: expectedStatusList,
    ExpectedOutputRule: matched.ExpectedOutputRule !== undefined ? String(matched.ExpectedOutputRule) : '',
    ExpectedResult: resolvedExpectedResult,
    MaxSlaMs: !isNaN(rawMaxSla) && rawMaxSla > 0 ? rawMaxSla : 5000,
    QueryParams: queryParamsObj,
    Description: matched.Description !== undefined ? String(matched.Description) : resolvedExpectedResult,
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

/**
 * Resolves dynamic runtime placeholders like "${patientId}", "${doctorId}" inside an Excel JSON object.
 */
export function resolveDynamicPayloadTemplate<T = any>(templateObj: any, vars: Record<string, any>): T {
  if (templateObj === null || templateObj === undefined) return templateObj;
  if (typeof templateObj === 'string') {
    const exactMatch = templateObj.match(/^\$\{([a-zA-Z0-9_]+)\}$/);
    if (exactMatch && vars[exactMatch[1]] !== undefined) {
      return vars[exactMatch[1]] as T;
    }
    return templateObj.replace(/\$\{([a-zA-Z0-9_]+)\}/g, (_m, k) => (vars[k] !== undefined ? String(vars[k]) : '')) as unknown as T;
  }
  if (Array.isArray(templateObj)) {
    return templateObj.map(item => resolveDynamicPayloadTemplate(item, vars)) as unknown as T;
  }
  if (typeof templateObj === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(templateObj)) {
      const resolved = resolveDynamicPayloadTemplate(v, vars);
      if (resolved !== undefined) {
        out[k] = resolved;
      }
    }
    return out as T;
  }
  return templateObj;
}

/** Alias for getHmsExcelData */
export const getHmsTestCaseData = getHmsExcelData;

