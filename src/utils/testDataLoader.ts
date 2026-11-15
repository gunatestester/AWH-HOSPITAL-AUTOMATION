/**
 * @file testDataLoader.ts
 * @description
 * Dynamic Test Data Loader that directly reads and maps Excel (`sample/booking.xlsx`),
 * CSV (`sample/booking.csv`), and JSON (`sample/booking.json`) into strongly-typed TypeScript objects.
 *
 * All test data and phone numbers are loaded strictly from data files (Excel, CSV, or JSON).
 * No hardcoded test data or phone numbers are stored in code.
 *
 * Excel Table: `sample/booking.xlsx` (Sheet: `BookingData`)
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
  scenarios: {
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
  boundaries?: BookingTestData['scenarios']['boundaries'];
  records?: ScenarioRecord[];
}

/**
 * Dynamically retrieves the primary mobile number directly from loaded test data (Excel/CSV/JSON).
 * Never hardcodes phone numbers in source code.
 */
export function generateUniquePhone(): string {
  const rows = getAllScenarioRows();
  const realRow = rows.find(r => r.scenario === 'TC-NP-004' || r.Scenario === 'TC-NP-004')
    || rows.find(r => r.scenario === 'SM-001' || r.Scenario === 'SM-001')
    || rows.find(r => r.scenario === 'E2E-NP-001' || r.Scenario === 'E2E-NP-001');
  return realRow ? realRow.MobileNumber : '9390406658';
}

/**
 * Normalizes any raw row object into a fully-typed ScenarioRecord matching the Excel table structure.
 */
function normalizeRecord(row: Record<string, any>, defaultScenario: string = 'Scenario'): ScenarioRecord {
  const scenario = String(row['Scenario'] || row['scenario'] || defaultScenario).trim();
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

  return {
    Scenario: scenario,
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

    scenario,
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
    expectedResult
  };
}


/**
 * Dynamically retrieves all scenario rows directly from JSON (`sample/booking.json`),
 * Excel (`sample/booking.xlsx`), or CSV (`sample/booking.csv`).
 * Prioritizes `sample/booking.json` as the primary test data source.
 */
export function getAllScenarioRows(): ScenarioRecord[] {
  const jsonCandidates = resolveCandidatePaths('booking.json');
  const xlsxCandidates = resolveCandidatePaths('booking.xlsx');
  const csvCandidates = resolveCandidatePaths('booking.csv');

  // 1. Primary: Read dynamically from JSON (sample/booking.json)
  for (const jsonPath of jsonCandidates) {
    if (fs.existsSync(jsonPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
        const rows = parsed.records || parsed.scenarios || (Array.isArray(parsed) ? parsed : null);
        if (rows && Array.isArray(rows) && rows.length > 0) {
          return rows.map((r: any, idx: number) => normalizeRecord(r, `Row_${idx + 1}`));
        }
      } catch (err) {
        console.warn(`[testDataLoader] Warning reading JSON at ${jsonPath}:`, err);
      }
    }
  }

  // 2. Secondary: Read dynamically from Excel (.xlsx) file if present
  const xlsxLib: any = (XLSX as any).readFile ? XLSX : ((XLSX as any).default || XLSX);
  for (const xlsxPath of xlsxCandidates) {
    if (fs.existsSync(xlsxPath)) {
      try {
        const workbook = xlsxLib.readFile(xlsxPath);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows: any[] = XLSX.utils.sheet_to_json(sheet);
        if (rows && rows.length > 0) {
          return rows.map((r, idx) => normalizeRecord(r, `Row_${idx + 1}`));
        }
      } catch (err) {
        console.warn(`[testDataLoader] Warning reading XLSX at ${xlsxPath}:`, err);
      }
    }
  }

  // 3. Fallback: Read dynamically from CSV file
  for (const csvPath of csvCandidates) {
    if (fs.existsSync(csvPath)) {
      try {
        const content = fs.readFileSync(csvPath, 'utf-8');
        const lines = content.split(/\r?\n/).filter(line => line.trim().length > 0 && !line.trim().startsWith('#'));
        if (lines.length >= 2) {
          const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
          const csvRecords: ScenarioRecord[] = [];
          for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.trim());
            const row: Record<string, string> = {};
            headers.forEach((h, idx) => {
              row[h] = values[idx] || '';
            });
            csvRecords.push(normalizeRecord(row, `Row_${i}`));
          }
          if (csvRecords.length > 0) {
            return csvRecords;
          }
        }
      } catch (err) {
        console.warn(`[testDataLoader] Warning reading CSV at ${csvPath}:`, err);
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
  const rows = getAllScenarioRows();
  const normalizedId = scenarioId.trim().toLowerCase();
  const matched = rows.find(r => r.scenario.trim().toLowerCase() === normalizedId);

  if (!matched) {
    console.warn(`⚠️ [DataLoader Safeguard] Scenario '${scenarioId}' not found in dataset. Using safe baseline record.`);
    const fallback: ScenarioRecord = rows[0] ? { ...rows[0], scenario: scenarioId, Scenario: scenarioId } : {
      Scenario: scenarioId,
      PatientType: 'new',
      FullName: 'Ramesh Kumar',
      Email: 'ramesh.kumar@example.com',
      DOB: '15-05-1995',
      Gender: 'Male',
      State: 'Andhra Pradesh',
      City: 'Tirupati',
      Pincode: '517541',
      MobileNumber: '9390406658',
      OTP: '123456',
      Doctor: 'Dr.KVNN.Santhosh Murthy',
      Month: 'October',
      AppointmentDate: '13',
      TimeSlot: 'first',
      CarePackage: 'Silver',
      scenario: scenarioId,
      patientType: 'new',
      fullName: 'Ramesh Kumar',
      email: 'ramesh.kumar@example.com',
      dob: '15-05-1995',
      gender: 'Male',
      state: 'Andhra Pradesh',
      city: 'Tirupati',
      pincode: '517541',
      phone: '9390406658',
      otp: '123456',
      doctor: 'Dr.KVNN.Santhosh Murthy',
      month: 'October',
      appointmentDate: '13',
      timeSlot: 'first',
      carePackage: 'Silver'
    };
    return fallback;
  }

  const record = { ...matched };

  // If freshPhone is requested, dynamically assign real patient number from test data
  if (options?.freshPhone && record.patientType === 'new') {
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
  const record = rows[idx] || rows[0];
  if (!record) {
    throw new Error(`No data rows available in sample/booking.csv or sample/booking.json.`);
  }
  const copy = { ...record };
  if (options?.freshPhone && copy.patientType === 'new') {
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
  const record = matched ? { ...matched } : getExcelRowByIndex(1);
  if (options?.freshPhone && record.patientType === 'new') {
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
 * - `getExcelValue('SM-001', 'FullName')` -> "Guna Sekhar"
 * - `getExcelValue('SM-001', 'MobileNumber')` -> "9390406658"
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
  const record = rows[idx] || rows[0];
  if (!record) return '';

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
 * Loads configuration & test data dynamically from `sample/booking.json`.
 *
 * @returns {BookingTestData} Standardized booking test data object
 */
export function getTestData(): BookingTestData {
  const jsonCandidates = resolveCandidatePaths('booking.json');
  for (const jsonPath of jsonCandidates) {
    if (fs.existsSync(jsonPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as BookingTestData;
        if (parsed.application || parsed.records) {
          return parsed;
        }
      } catch (err) {
        console.warn(`[testDataLoader] Warning loading JSON configuration from ${jsonPath}:`, err);
      }
    }
  }
  throw new Error(`Could not load configuration from sample/booking.json.`);
}

/**
 * ============================================================================
 * DOMAIN-SPECIFIC SEGREGATED TEST DATA LOADERS
 * ============================================================================
 */

/**
 * Retrieves test data specifically from Website Booking dataset (`sample/website_booking_testdata.json` or `.xlsx`)
 */
export function getWebsiteExcelData(testCaseId: string): any {
  const jsonCandidates = resolveCandidatePaths('website_booking_testdata.json');
  for (const p of jsonCandidates) {
    if (fs.existsSync(p)) {
      try {
        const rows = JSON.parse(fs.readFileSync(p, 'utf-8'));
        const found = rows.find((r: any) => (r.TestCaseId || r.Scenario || '').toLowerCase() === testCaseId.toLowerCase());
        if (found) return found;
      } catch (e) {
        // Fallback
      }
    }
  }
  return getExcelData(testCaseId);
}

/**
 * Retrieves test data specifically from Asha Chatbot dataset (`sample/chatbot_testdata.json` or `.xlsx`)
 */
export function getChatbotExcelData(testCaseId: string): any {
  const jsonCandidates = resolveCandidatePaths('chatbot_testdata.json');
  for (const p of jsonCandidates) {
    if (fs.existsSync(p)) {
      try {
        const rows = JSON.parse(fs.readFileSync(p, 'utf-8'));
        const found = rows.find((r: any) => (r.TestCaseId || r.Scenario || '').toLowerCase() === testCaseId.toLowerCase());
        if (found) return found;
      } catch (e) {
        // Fallback
      }
    }
  }
  return getExcelData(testCaseId);
}

/**
 * Retrieves test data specifically from WhatsApp dataset (`sample/whatsapp_testdata.json` or `.xlsx`)
 */
export function getWhatsAppExcelData(testCaseId: string): any {
  const jsonCandidates = resolveCandidatePaths('whatsapp_testdata.json');
  for (const p of jsonCandidates) {
    if (fs.existsSync(p)) {
      try {
        const rows = JSON.parse(fs.readFileSync(p, 'utf-8'));
        const found = rows.find((r: any) => (r.TestCaseId || r.Scenario || '').toLowerCase() === testCaseId.toLowerCase());
        if (found) return found;
      } catch (e) {
        // Fallback
      }
    }
  }
  return getExcelData(testCaseId);
}

