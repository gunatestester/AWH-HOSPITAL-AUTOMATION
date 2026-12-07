/**
 * @file testDataLoader.ts
 * @description
 * Dynamic Test Data Loader that directly reads and maps Excel (`sample/web/website_booking_testdata.xlsx`),
 * WhatsApp (`sample/web/whatsapp_testdata.xlsx`), and Chatbot (`sample/web/chatbot_testdata.xlsx`).
 *
 * All test data and phone numbers are loaded strictly from data files (Excel).
 * No hardcoded test data or phone numbers are stored in code.
 *
 * Excel Table: `sample/web/website_booking_testdata.xlsx` (Sheets: `New_Patient`, `Existing_Patient`)
 * - Columns: Scenario,PatientType,FullName,Email,DOB,Gender,State,City,Pincode,MobileNumber,OTP,Doctor,Month,AppointmentDate,TimeSlot,CarePackage
 *
 * Exported Functions:
 * - `getExcelData(scenarioId, options)`: Returns exact row from Excel/CSV/JSON.
 * - `getExcelRowByIndex(rowNumber, options)`: Returns row by 1-based index.
 * - `getExcelDataByPhone(phone, options)`: Returns row matching phone number.
 * - `getExcelValue(scenarioName, columnName)`: Retrieves specific cell value.
 * - `getExcelCell(rowNumber, column)`: Retrieves cell by row & column index.
 * - `getTestData()`: Returns full configuration & test data tree from `sample/booking.json`.
 * - `generateUniquePhone()`: Dynamically retrieves the primary phone number from loaded test data.
 */

import * as fs from 'fs';
import * as path from 'path';
import dotenv from 'dotenv';
import * as XLSX from 'xlsx';
import { getEnvConfig } from './env';

dotenv.config();

/**
 * Resolves file paths relative to both process.cwd() and __dirname.
 */
function resolveCandidatePaths(fileName: string): string[] {
  return [
    path.resolve(process.cwd(), 'sample', 'web', fileName),
    path.resolve(process.cwd(), 'sample', 'api', fileName),
    path.resolve(process.cwd(), 'sample', fileName),
    path.resolve(__dirname, '..', '..', 'sample', 'web', fileName),
    path.resolve(__dirname, '..', '..', 'sample', 'api', fileName),
    path.resolve(__dirname, '..', '..', 'sample', fileName),
    path.resolve(__dirname, '..', 'sample', 'web', fileName),
    path.resolve(__dirname, '..', 'sample', 'api', fileName),
    path.resolve(__dirname, '..', 'sample', fileName)
  ];
}

export interface ScenarioRecord {
  // Direct Excel Column Names
  Scenario: string;
  PatientType: string;
  FullName: string;
  Email: string;
  DOB: string;
  Gender: string;
  State: string;
  City: string;
  Pincode: string;
  MobileNumber: string;
  OTP: string;
  Doctor: string;
  Month: string;
  AppointmentDate: string;
  TimeSlot: string;
  CarePackage: string;
  Category?: string;
  TestTitle?: string;
  ExpectedResult?: string;
  Module?: string;
  Submodule?: string;
  TestScenario?: string;
  Preconditions?: string;
  DetailedExecutionSteps?: string;
  StepExpectedResults?: string;
  OverallExpectedResult?: string;
  TestType?: string;
  Priority?: string;

  // Dynamic Excel & JSON Extended Attributes
  [key: string]: any;

  // Convenient Lowercase Aliases
  scenario: string;
  patientType: string;
  fullName: string;
  email: string;
  dob: string;
  gender: string;
  state: string;
  city: string;
  pincode: string;
  phone: string;
  otp: string;
  doctor: string;
  month: string;
  appointmentDate: string;
  timeSlot: string;
  carePackage: string;
  category?: string;
  testTitle?: string;
  expectedResult?: string;
}

export interface BookingTestData {
  application: {
    url: string;
    title: string;
    languages: {
      english: string;
      hindi: string;
      telugu: string;
    };
  };
  scenarios?: {
    newPatient: {
      primary: {
        patientType: string;
        doctor: string;
        month: string;
        appointmentDate: string;
        timeSlot: string;
        carePackage: string;
        personalDetails: {
          fullName: string;
          email?: string;
          dob: string;
          gender: string;
          pincode: string;
          state: string;
          city: string;
          phone: string;
          otp: string;
        };
      };
      secondary: {
        patientType: string;
        doctor: string;
        month: string;
        appointmentDate: string;
        timeSlot: string;
        carePackage: string;
        personalDetails: {
          fullName: string;
          email?: string;
          dob: string;
          gender: string;
          pincode: string;
          state: string;
          city: string;
          phone: string;
          otp: string;
        };
      };
    };
    reschedule: {
      newDoctor: string;
      newMonth: string;
      newAppointmentDate: string;
      newTimeSlot: string;
      newCarePackage: string;
    };
    existingPatient: {
      registeredPhone: string;
      registered: {
        phone: string;
        alternatePhone: string;
        otp: string;
        patientSelection: number;
        secondPatientSelection: number;
        doctor: string;
        month: string;
        appointmentDate: string;
        timeSlot: string;
        carePackage: string;
      };
      unregistered: {
        phone: string;
        otp: string;
      };
      invalidOtp: {
        phone: string;
        otp: string;
      };
      reschedule: {
        newDoctor: string;
        newMonth: string;
        newAppointmentDate: string;
        newTimeSlot: string;
        newCarePackage: string;
      };
      boundaries: {
        blank: string;
        shortPhone: string;
        longPhone: string;
        specialCharPhone: string;
      };
    };
    carePackages: {
      silver: { name: string; price: string; desc: string };
      gold: { name: string; price: string; desc: string };
      platinum: { name: string; price: string; desc: string };
    };
    doctors: string[];
    boundaries: {
      name: { minLength: string; maxLength: string; whitespaceOnly: string; numericOnly: string };
      gender: { male: string; female: string };
      dob: { validPastDate: string; futureDate: string; currentYearDate: string };
      phone: {
        valid10Digits: string;
        shortLength: string;
        longLength: string;
        alphabetic: string;
        specialChars: string;
        invalidStartingDigit: string;
      };
      city: {
        validCity: string;
        alternateCity: string;
        numericCity: string;
        specialCharCity: string;
        unknownCity: string;
        longCity: string;
      };
      otp: { valid: string; short: string; invalid: string };
      pincode: { valid6Digits: string; validTirupati?: string; validHyderabad?: string };
    };
    expectedMessages: Record<string, string>;
    whatsapp?: {
      supportUrl: string;
      phone: string;
      defaultMessage: string;
    };
    chatbot?: {
      name: string;
      title: string;
      greeting: string;
      sampleQuestions: string[];
    };
  };
  boundaries?: any;
  records?: ScenarioRecord[];
}

/**
 * Dynamically retrieves the primary mobile number directly from loaded test data (Excel/CSV/JSON).
 * Never hardcodes phone numbers in source code.
 */
export function generateUniquePhone(): string {
  const rows = getAllScenarioRows();
  const realRow = rows.find(r => r.MobileNumber && r.MobileNumber.trim().length >= 10);
  if (!realRow?.MobileNumber) {
    throw new Error('MobileNumber not found in loaded Excel test data rows.');
  }
  return realRow.MobileNumber;
}

/**
 * Unwraps intentional surrounding double-quotes added in Excel to preserve whitespace-only inputs.
 */
function unwrapExcelQuotedStrings(rawRow: Record<string, any>): Record<string, any> {
  const cleaned: Record<string, any> = {};
  for (const [k, v] of Object.entries(rawRow)) {
    cleaned[k] = typeof v === 'string' && /^".*"$/.test(v) ? v.slice(1, -1) : v;
  }
  return cleaned;
}

/**
 * Splits a pipe- or comma-delimited Excel cell value directly from `row.<Column>`.
 */
export function splitExcelList(rawValue: unknown): string[] {
  if (rawValue === undefined || rawValue === null) return [];
  const raw = String(rawValue).trim();
  if (!raw) return [];
  if (raw.includes('|')) {
    return raw.split('|').map((s) => s.trim().replace(/^"(.*)"$/, '$1'));
  }
  return raw.split(',').map((s) => s.trim().replace(/^"(.*)"$/, '$1')).filter(Boolean);
}

/**
 * Normalizes any raw row object into a fully-typed ScenarioRecord matching the Excel table structure.
 */
function normalizeRecord(rawRow: Record<string, any>, defaultScenario: string = 'Scenario'): ScenarioRecord {
  const row = unwrapExcelQuotedStrings(rawRow);
  const scenario = String(row['Scenario'] || row['scenario'] || row['TestCaseId'] || defaultScenario).trim();
  const testCaseId = String(row['TestCaseId'] || row['testCaseId'] || scenario).trim();
  const testType = String(row['TestType'] || row['testType'] || (scenario.includes('INV') ? 'INVALID' : 'VALID')).trim();
  const patientType = String(row['PatientType'] || row['patientType'] || row['patienttype'] || '').trim();
  const fullName = String(row['FullName'] || row['fullName'] || row['fullname'] || '').trim();
  const email = String(row['Email'] || row['email'] || '').trim();
  const dob = String(row['DOB'] || row['dob'] || '').trim();
  const gender = String(row['Gender'] || row['gender'] || '').trim();
  const state = String(row['State'] || row['state'] || '').trim();
  const city = String(row['City'] || row['city'] || '').trim();
  const pincode = String(row['Pincode'] || row['pincode'] || '').trim();
  const phone = String(row['MobileNumber'] || row['mobileNumber'] || row['mobilenumber'] || row['phone'] || '').trim();
  const otp = String(row['OTP'] || row['otp'] || '').trim();
  const doctor = String(row['Doctor'] || row['doctor'] || '').trim();
  const month = String(row['Month'] || row['month'] || '').trim();
  const appointmentDate = String(row['AppointmentDate'] || row['appointmentDate'] || row['appointmentdate'] || row['date'] || '').trim();
  const timeSlot = String(row['TimeSlot'] || row['timeSlot'] || row['timeslot'] || row['slot'] || '').trim();
  const carePackage = String(row['CarePackage'] || row['carePackage'] || row['carepackage'] || row['package'] || '').trim();
  const category = String(row['Category'] || row['category'] || '').trim();
  const testTitle = String(row['TestTitle'] || row['testTitle'] || row['title'] || '').trim();
  const expectedResult = String(row['ExpectedResult'] || row['expectedResult'] || '').trim();
  const invalidInput = String(row['InvalidInput'] || '').trim();
  const expectedErrorText = String(row['ExpectedErrorText'] || '').trim();
  const moduleName = String(row['Module'] || row['module'] || '').trim();
  const submodule = String(row['Submodule'] || row['submodule'] || '').trim();
  const testScenario = String(row['TestScenario'] || row['testScenario'] || '').trim();
  const preconditions = String(row['Preconditions'] || row['preconditions'] || '').trim();
  const detailedExecutionSteps = String(row['DetailedExecutionSteps'] || row['detailedExecutionSteps'] || '').trim();
  const stepExpectedResults = String(row['StepExpectedResults'] || row['stepExpectedResults'] || '').trim();
  const overallExpectedResult = String(row['OverallExpectedResult'] || row['overallExpectedResult'] || expectedResult).trim();
  const priority = String(row['Priority'] || row['priority'] || '').trim();

  return {
    ...row,
    Scenario: scenario,
    TestCaseId: testCaseId,
    TestType: testType,
    PatientType: patientType,
    FullName: fullName,
    Email: email,
    DOB: dob,
    Gender: gender,
    State: state,
    City: city,
    Pincode: pincode,
    MobileNumber: phone,
    OTP: otp,
    Doctor: doctor,
    Month: month,
    AppointmentDate: appointmentDate,
    TimeSlot: timeSlot,
    CarePackage: carePackage,
    Category: category,
    TestTitle: testTitle,
    ExpectedResult: expectedResult,
    InvalidInput: invalidInput,
    ExpectedErrorText: expectedErrorText,
    Module: moduleName,
    Submodule: submodule,
    TestScenario: testScenario,
    Preconditions: preconditions,
    DetailedExecutionSteps: detailedExecutionSteps,
    StepExpectedResults: stepExpectedResults,
    OverallExpectedResult: overallExpectedResult,
    Priority: priority,

    scenario,
    testCaseId,
    testType,
    patientType,
    fullName,
    email,
    dob,
    gender,
    state,
    city,
    pincode,
    phone,
    otp,
    doctor,
    month,
    appointmentDate,
    timeSlot,
    carePackage,
    category,
    testTitle,
    expectedResult,
    invalidInput,
    expectedErrorText
  };
}


/**
 * Dynamically retrieves all scenario rows directly from Excel (`sample/booking.xlsx`).
 * 100% Excel-driven architecture.
 */
export function getAllScenarioRows(): ScenarioRecord[] {
  const xlsxCandidates = [
    ...resolveCandidatePaths('website_booking_testdata.xlsx'),
    ...resolveCandidatePaths('booking.xlsx')
  ];
  const xlsxLib: any = (XLSX as any).readFile ? XLSX : ((XLSX as any).default || XLSX);

  for (const xlsxPath of xlsxCandidates) {
    if (fs.existsSync(xlsxPath)) {
      try {
        const workbook = xlsxLib.readFile(xlsxPath);
        const collected: ScenarioRecord[] = [];
        const seenScenarios = new Set<string>();

        // Read through all sheets (New_Patient, Existing_Patient, etc.)
        for (const sheetName of workbook.SheetNames) {
          const sheet = workbook.Sheets[sheetName];
          const rows: any[] = XLSX.utils.sheet_to_json(sheet);
          if (rows && rows.length > 0) {
            for (let idx = 0; idx < rows.length; idx++) {
              const rec = normalizeRecord(rows[idx], `${sheetName}_${idx + 1}`);
              const key = rec.scenario.toLowerCase();
              if (!seenScenarios.has(key)) {
                seenScenarios.add(key);
                collected.push(rec);
              }
            }
          }
        }

        if (collected.length > 0) {
          return collected;
        }
      } catch (err) {
        console.warn(`[testDataLoader] Warning reading XLSX at ${xlsxPath}:`, err);
      }
    }
  }

  return [];
}

/**
 * Retrieves a single row of test data matching the given Scenario ID from Excel/CSV/JSON.
 *
 * @param {string} scenarioId - The ID of the scenario (e.g. "SM-001", "NP-002", "E2E-NP-001")
 * @param {object} [options] - Optional settings
 * @param {boolean} [options.freshPhone=false] - If true, generates active new patient phone number
 * @returns {ScenarioRecord} The parameterized row data
 */
export function getScenarioData(scenarioId: string, options?: { freshPhone?: boolean }): ScenarioRecord {
  const normalizedId = scenarioId.trim().toLowerCase();

  // Dynamic Routing by domain prefix to segregated Excel workbooks
  if (normalizedId.includes('chat')) {
    return getChatbotExcelData(scenarioId) as ScenarioRecord;
  }
  if (normalizedId.includes('wa-') || normalizedId.includes('whatsapp')) {
    return getWhatsAppExcelData(scenarioId) as ScenarioRecord;
  }

  const rows = getAllScenarioRows();
  let matched = rows.find(r => 
    r.scenario.trim().toLowerCase() === normalizedId || 
    (r.testCaseId && r.testCaseId.trim().toLowerCase() === normalizedId) ||
    (r.TestCaseId && String(r.TestCaseId).trim().toLowerCase() === normalizedId)
  );

  // Prefix-tolerant match (e.g. EP-001 <-> TC-EP-001)
  if (!matched) {
    const withTc = normalizedId.startsWith('tc-') ? normalizedId : `tc-${normalizedId}`;
    const withoutTc = normalizedId.startsWith('tc-') ? normalizedId.replace(/^tc-/, '') : normalizedId;
    matched = rows.find(r => {
      const rowId = r.scenario.trim().toLowerCase();
      return rowId === withTc || rowId === withoutTc;
    });
  }

  if (!matched) {
    throw new Error(`Excel test data not found for scenario '${scenarioId}'. Ensure sample/web/website_booking_testdata.xlsx contains this TestCaseId.`);
  }

  const record = { ...matched };

  // If freshPhone is requested, dynamically assign real patient number from test data
  if (options?.freshPhone && record.patientType.toLowerCase().includes('new')) {
    const uniqueNumber = generateUniquePhone();
    record.phone = uniqueNumber;
    record.MobileNumber = uniqueNumber;
  }

  return record;
}

/** Alias for {@link getScenarioData}. Retrieve Excel data row by scenario name. */
export const getExcelData = getScenarioData;

/**
 * Retrieves a row from the Excel/CSV table by row number (1-based index).
 * Example: getExcelRowByIndex(1) returns the first data row.
 * Example: getExcelRowByIndex(3) returns the 3rd data row.
 *
 * @param {number} rowNumber - 1-based row number
 * @param {object} [options] - Optional settings
 * @returns {ScenarioRecord} The row data object
 */
export function getExcelRowByIndex(rowNumber: number, options?: { freshPhone?: boolean }): ScenarioRecord {
  const rows = getAllScenarioRows();
  const idx = rowNumber > 0 ? rowNumber - 1 : 0;
  const record = rows[idx];
  if (!record) {
    throw new Error(`Row ${rowNumber} is out of bounds in loaded Excel test data (${rows.length} rows).`);
  }
  const copy = { ...record };
  if (options?.freshPhone && copy.patientType.toLowerCase().includes('new')) {
    const uniqueNumber = generateUniquePhone();
    copy.phone = uniqueNumber;
    copy.MobileNumber = uniqueNumber;
  }
  return copy;
}

/** Alias for {@link getExcelRowByIndex}. */
export const getExcelRow = getExcelRowByIndex;

/**
 * Retrieves a row matching a given Mobile Number from the Excel/CSV table.
 *
 * @param {string} mobileNumber - 10-digit mobile number
 * @param {object} [options] - Optional settings
 * @returns {ScenarioRecord} The row data object
 */
export function getExcelDataByPhone(mobileNumber: string, options?: { freshPhone?: boolean }): ScenarioRecord {
  const rows = getAllScenarioRows();
  const matched = rows.find(r => r.phone === mobileNumber || r.MobileNumber === mobileNumber);
  if (!matched) {
    throw new Error(`No Excel test data row found matching MobileNumber "${mobileNumber}".`);
  }
  const record = { ...matched };
  if (options?.freshPhone && record.patientType.toLowerCase().includes('new')) {
    const uniqueNumber = generateUniquePhone();
    record.phone = uniqueNumber;
    record.MobileNumber = uniqueNumber;
  }
  return record;
}

/**
 * Retrieves a specific cell value directly by Scenario Name and Column Name.
 *
 * Examples:
 * - `getExcelValue('TC-EP-001', 'FullName')` -> Reads patient FullName cell from Excel
 * - `getExcelValue('TC-EP-001', 'MobileNumber')` -> Reads MobileNumber cell from Excel
 *
 * @param {string} scenarioName - The scenario name/ID (e.g. "SM-001")
 * @param {string} columnName - The column name (e.g. "MobileNumber", "FullName", "DOB", "Doctor")
 * @returns {string} Cell value string
 */
export function getExcelValue(scenarioName: string, columnName: string): string {
  const data = getScenarioData(scenarioName) as any;
  const normalized = columnName.trim().toLowerCase();
  for (const key of Object.keys(data)) {
    if (key.toLowerCase() === normalized) {
      return (data[key] ?? '').toString();
    }
  }
  return '';
}

/**
 * Retrieves a specific cell value by Row Number and Column.
 *
 * @param {number} rowNumber - 1-based row index (1 = first data row)
 * @param {number | string} column - 1-based column number or column header name
 * @returns {string} Cell value string
 */
export function getExcelCell(rowNumber: number, column: number | string): string {
  const rows = getAllScenarioRows();
  const idx = rowNumber > 0 ? rowNumber - 1 : 0;
  const record = rows[idx];
  if (!record) {
    throw new Error(`Row ${rowNumber} not found in loaded Excel test data.`);
  }

  if (typeof column === 'string') {
    return getExcelValue(record.Scenario, column);
  }

  const values = [
    record.Scenario, record.PatientType, record.FullName, record.Email,
    record.DOB, record.Gender, record.State, record.City,
    record.Pincode, record.MobileNumber, record.OTP, record.Doctor,
    record.Month, record.AppointmentDate, record.TimeSlot, record.CarePackage
  ];
  const colIdx = column >= 1 ? column - 1 : column;
  return values[colIdx] || '';
}

/**
 * Loads configuration & test data dynamically from environment and Excel.
 *
 * @returns {BookingTestData} Standardized booking test data object
 */
export function getTestData(): BookingTestData {
  const envCfg = getEnvConfig();
  return {
    application: {
      url: envCfg.baseURL,
      title: '',
      languages: {
        english: '',
        hindi: '',
        telugu: ''
      }
    },
    records: getAllScenarioRows() as any
  };
}

/**
 * ============================================================================
 * DOMAIN-SPECIFIC SEGREGATED TEST DATA LOADERS (EXCEL .xlsx)
 * ============================================================================
 */

/**
 * Retrieves test data specifically from Website Booking dataset (`sample/web/website_booking_testdata.xlsx`)
 * Scans all sheets: WebsiteBooking, New_Patient, Existing_Patient, Scheduling_and_Smoke.
 */
export function getWebsiteExcelData(testCaseId: string): ScenarioRecord {
  const xlsxCandidates = [
    ...resolveCandidatePaths('website_booking_testdata.xlsx'),
    ...resolveCandidatePaths('booking.xlsx')
  ];
  const xlsxLib: any = (XLSX as any).readFile ? XLSX : ((XLSX as any).default || XLSX);
  for (const p of xlsxCandidates) {
    if (fs.existsSync(p)) {
      try {
        const wb = xlsxLib.readFile(p);
        for (const sheetName of wb.SheetNames) {
          const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets[sheetName]);
          const found = rows.find((r: any) =>
            (r.TestCaseId || r.Scenario || '').trim().toLowerCase() === testCaseId.trim().toLowerCase() ||
            (r.TestCaseId || r.Scenario || '').trim().toLowerCase() === `tc-${testCaseId.trim().toLowerCase()}`
          );
          if (found) {
            return normalizeRecord(found, testCaseId);
          }
        }
      } catch (e) {}
    }
  }
  throw new Error(`Website booking Excel row for TestCaseId "${testCaseId}" not found in website_booking_testdata.xlsx`);
}

/**
 * Retrieves test data specifically from Asha Chatbot dataset (`sample/web/chatbot_testdata.xlsx`)
 * Scans sheets: Chatbot_Data, Chatbot.
 */
export function getChatbotExcelData(testCaseId: string): any {
  const xlsxCandidates = resolveCandidatePaths('chatbot_testdata.xlsx');
  const xlsxLib: any = (XLSX as any).readFile ? XLSX : ((XLSX as any).default || XLSX);
  for (const p of xlsxCandidates) {
    if (fs.existsSync(p)) {
      try {
        const wb = xlsxLib.readFile(p);
        for (const sheetName of wb.SheetNames) {
          const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets[sheetName]);
          const found = rows.find((r: any) =>
            (r.TestCaseId || r.Scenario || '').trim().toLowerCase() === testCaseId.trim().toLowerCase() ||
            (r.TestCaseId || r.Scenario || '').trim().toLowerCase() === `tc-${testCaseId.trim().toLowerCase()}`
          );
          if (found) {
            const raw = unwrapExcelQuotedStrings(found);
            return {
              Scenario: raw.Scenario || raw.TestCaseId || testCaseId,
              scenario: raw.Scenario || raw.TestCaseId || testCaseId,
              TestCaseId: raw.TestCaseId || raw.Scenario || testCaseId,
              Module: raw.Module || '',
              TestTitle: raw.TestTitle || '',
              TestingTechnique: raw.TestingTechnique || '',
              Preconditions: raw.Preconditions || '',
              InteractionType: raw.InteractionType || '',
              QuickAction: raw.QuickAction || raw.QuickActionButton || '',
              QuickActionButton: raw.QuickActionButton || raw.QuickAction || '',
              UserMessage: raw.UserMessage || raw.QueryMessage || '',
              QueryMessage: raw.QueryMessage || raw.UserMessage || '',
              ExpectedTitle: raw.ExpectedTitle || '',
              ExpectedSubtitle: raw.ExpectedSubtitle || '',
              ExpectedKeyword: raw.ExpectedKeyword || raw.ExpectedText || '',
              ExpectedText: raw.ExpectedText || raw.ExpectedKeyword || '',
              TestSteps: raw.TestSteps || '',
              ValidationAssertions: raw.ValidationAssertions || '',
              ExpectedResult: raw.ExpectedResult || '',
              Status: String(raw.Status ?? ''),
              ...raw
            };
          }
        }
      } catch (e) {}
    }
  }
  throw new Error(`Chatbot Excel row for TestCaseId "${testCaseId}" not found in chatbot_testdata.xlsx`);
}

/**
 * Retrieves test data specifically from WhatsApp dataset (`sample/web/whatsapp_testdata.xlsx`)
 * Scans sheets: WhatsApp_Data, WhatsApp, WA_unified.
 */
export function getWhatsAppExcelData(testCaseId: string): any {
  const xlsxCandidates = resolveCandidatePaths('whatsapp_testdata.xlsx');
  const xlsxLib: any = (XLSX as any).readFile ? XLSX : ((XLSX as any).default || XLSX);
  for (const p of xlsxCandidates) {
    if (fs.existsSync(p)) {
      try {
        const wb = xlsxLib.readFile(p);
        for (const sheetName of wb.SheetNames) {
          const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets[sheetName]);
          const found = rows.find((r: any) =>
            (r.TestCaseId || r.Scenario || '').trim().toLowerCase() === testCaseId.trim().toLowerCase() ||
            (r.TestCaseId || r.Scenario || '').trim().toLowerCase() === `tc-${testCaseId.trim().toLowerCase()}`
          );
          if (found) {
            const raw = unwrapExcelQuotedStrings(found);
            return {
              Scenario: raw.Scenario || raw.TestCaseId || testCaseId,
              scenario: raw.Scenario || raw.TestCaseId || testCaseId,
              TestCaseId: raw.TestCaseId || raw.Scenario || testCaseId,
              Module: raw.Module || '',
              TestTitle: raw.TestTitle || '',
              TestingTechnique: raw.TestingTechnique || '',
              Preconditions: raw.Preconditions || '',
              InteractionType: raw.InteractionType || '',
              HelplinePhone: String(raw.HelplinePhone || ''),
              TargetUrl: String(raw.TargetUrl || ''),
              ExpectedTarget: String(raw.ExpectedTarget || ''),
              ExpectedText: String(raw.ExpectedText || ''),
              MinDimension: raw.MinDimension ? Number(raw.MinDimension) : 0,
              TestSteps: raw.TestSteps || '',
              ValidationAssertions: raw.ValidationAssertions || '',
              ExpectedResult: raw.ExpectedResult || '',
              Status: String(raw.Status ?? ''),
              ...raw
            };
          }
        }
      } catch (e) {}
    }
  }
  throw new Error(`WhatsApp Excel row for TestCaseId "${testCaseId}" not found in whatsapp_testdata.xlsx`);
}

/** Convenience Aliases for Domain Loaders */
export const getWebData = getWebsiteExcelData;
export const getChatbotData = getChatbotExcelData;
export const getWhatsAppData = getWhatsAppExcelData;

/**
 * Reads all rows from a specific sheet in a target Excel file.
 */
export function getSheetRows(fileName: string, sheetName: string): any[] {
  const xlsxCandidates = resolveCandidatePaths(fileName);
  const xlsxLib: any = (XLSX as any).readFile ? XLSX : ((XLSX as any).default || XLSX);
  for (const p of xlsxCandidates) {
    if (fs.existsSync(p)) {
      try {
        const wb = xlsxLib.readFile(p);
        if (wb.Sheets[sheetName]) {
          return XLSX.utils.sheet_to_json(wb.Sheets[sheetName]);
        }
      } catch (e) {}
    }
  }
  return [];
}

export function getNewPatientRows(): any[] {
  return getSheetRows('website_booking_testdata.xlsx', 'New_Patient');
}

export function getExistingPatientRows(): any[] {
  return getSheetRows('website_booking_testdata.xlsx', 'Existing_Patient');
}

export function getSchedulingRows(): any[] {
  return getSheetRows('website_booking_testdata.xlsx', 'Scheduling_and_Smoke');
}

export function getAllChatbotRows(): any[] {
  return getSheetRows('chatbot_testdata.xlsx', 'Chatbot_Data');
}

export function getAllWhatsAppRows(): any[] {
  return getSheetRows('whatsapp_testdata.xlsx', 'WhatsApp_Data');
}

/**
 * Extracts a key=value parameter cleanly from a row's pipe-delimited `TestData` string
 * (or falls back to an exact matching column property if present). Zero hardcoded defaults.
 */
export function getTestDataParam(row: Record<string, any>, key: string): string {
  if (!row || !key) return '';
  if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
    return String(row[key]).trim().replace(/^"(.*)"$/, '$1');
  }
  const td = String(row.TestData || '').trim();
  if (!td) return '';
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = td.match(new RegExp(`(?:^|\\|)\\s*${escaped}\\s*=([^|]*)`, 'i'));
  return match ? match[1].trim().replace(/^"(.*)"$/, '$1') : '';
}

/**
 * Extracts a list from an explicit Excel column or `TestData` parameter key.
 * Pipe-delimited values preserve explicit quoted empty tokens (`""`), while comma-delimited lists filter empties.
 */
export function getTestDataList(row: Record<string, any>, key: string): string[] {
  if (!row || !key) return [];
  if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
    const rawCol = String(row[key]).trim();
    if (rawCol.includes('|')) {
      return rawCol.split('|').map((s) => s.trim().replace(/^"(.*)"$/, '$1'));
    }
    return rawCol.split(',').map((s) => s.trim().replace(/^"(.*)"$/, '$1')).filter(Boolean);
  }
  const val = getTestDataParam(row, key);
  if (!val) return [];
  return val.split(',').map((s) => s.trim()).filter(Boolean);
}


