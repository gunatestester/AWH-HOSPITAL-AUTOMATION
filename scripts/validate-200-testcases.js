/**
 * @file validate-200-testcases.js
 * @description
 * Validates the 3 existing Web Excel workbooks (NO new Excel files/sheets, NO APIs):
 * - WebsiteBooking = 100
 * - Chatbot_Data = 54
 * - WhatsApp_Data = 46
 * Total = 200 distinct Web + Chatbot + WhatsApp test cases with 100% Preconditions & mandatory fields.
 */

const fs = require('fs');
const XLSX = require('xlsx');

const files = [
  { file: 'sample/web/website_booking_testdata.xlsx', sheet: 'WebsiteBooking', expected: 100 },
  { file: 'sample/web/chatbot_testdata.xlsx', sheet: 'Chatbot_Data', expected: 54 },
  { file: 'sample/web/whatsapp_testdata.xlsx', sheet: 'WhatsApp_Data', expected: 46 },
];

const MANDATORY = [
  'TestCaseId',
  'Module',
  'Submodule',
  'TestScenario',
  'TestTitle',
  'Preconditions',
  'TestData',
  'DetailedExecutionSteps',
  'StepExpectedResults',
  'OverallExpectedResult',
  'TestType',
  'Priority',
];

let failures = 0;
let total = 0;
const seenIds = new Set();

if (fs.existsSync('sample/AWH_Master_200_TestCases.xlsx')) {
  console.error('❌ Extra file sample/AWH_Master_200_TestCases.xlsx should not exist');
  failures++;
}

for (const cfg of files) {
  const wb = XLSX.readFile(cfg.file);
  if (wb.SheetNames.includes('Master_200_TestCases')) {
    console.error(`❌ Extra sheet Master_200_TestCases found in ${cfg.file}`);
    failures++;
  }
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[cfg.sheet], { defval: '' });
  total += rows.length;
  if (rows.length !== cfg.expected) {
    console.error(`❌ ${cfg.file} [${cfg.sheet}]: expected ${cfg.expected}, got ${rows.length}`);
    failures++;
  }

  for (const r of rows) {
    const id = String(r.TestCaseId || r.Scenario || '').trim();
    if (seenIds.has(id.toLowerCase())) {
      console.error(`❌ Duplicate TestCaseId: ${id}`);
      failures++;
    }
    seenIds.add(id.toLowerCase());

    for (const f of MANDATORY) {
      if (!String(r[f] || '').trim()) {
        console.error(`❌ ${cfg.file} [${id}] missing "${f}"`);
        failures++;
      }
    }
  }
  console.log(`✅ ${cfg.file} [${cfg.sheet}]: ${rows.length} rows | Sheets: ${wb.SheetNames.join(', ')}`);
}

console.log(`\nTOTAL NON-API TEST CASES (Web + Chatbot + WhatsApp): ${total}`);
if (total !== 200 || failures > 0) {
  console.error(`❌ Validation FAILED (total=${total}, failures=${failures})`);
  process.exit(1);
}
console.log('✅ QUALITY GATE PASSED: Exact 200 non-API test cases across existing Web Excel sheets with 100% Preconditions.');
