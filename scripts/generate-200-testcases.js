/**
 * @file generate-200-testcases.js
 * @description
 * Rebuilds ONLY the 3 existing Web Excel workbooks & their existing sheets (NO new files, NO new sheets,
 * NO API changes) with:
 * - Compact, unified columns (eliminating legacy 50+ sparse empty columns)
 * - Individual, scenario-specific patient & test data per TestCaseId (keeping registered QA phone
 *   `9390406658` strictly on live OTP/lookup flows and distinct personas on all form/UI/FAQ rows)
 * - Complete 200 canonical automated tests (100 WebsiteBooking + 54 Chatbot_Data + 46 WhatsApp_Data)
 *   plus explicit `MergedSourceIds` & `AuditStatus` tracing 100% of all 226 source IDs.
 */

const path = require('path');
const XLSX = require('xlsx');

const WEB_XLSX = path.resolve('sample/web/website_booking_testdata.xlsx');
const CHAT_XLSX = path.resolve('sample/web/chatbot_testdata.xlsx');
const WA_XLSX = path.resolve('sample/web/whatsapp_testdata.xlsx');

const REDUNDANT_WEB_IDS = new Set([
  'TC-ADV-002', 'TC-ADV-004', 'TC-ADV-005', 'TC-ADV-006', 'TC-ADV-007', 'TC-ADV-008',
  'TC-ADV-010', 'TC-ADV-011', 'TC-ADV-012', 'TC-ADV-013', 'TC-ADV-014',
  'TC-CONF-004', 'TC-CONF-006', 'TC-CONF-007', 'TC-CONF-008', 'TC-CONF-010', 'TC-CONF-011', 'TC-CONF-012',
  'TC-EDGE-002', 'TC-EDGE-003', 'TC-EDGE-004', 'TC-EDGE-005', 'TC-EDGE-007', 'TC-EDGE-013', 'TC-EDGE-014', 'TC-EDGE-017',
]);

const CONSOLIDATED_TRACEABILITY_MAP = {
  'TC-ADV-001': 'TC-ADV-002',
  'TC-ADV-003': 'TC-ADV-004,TC-ADV-005,TC-ADV-006,TC-ADV-007,TC-ADV-008',
  'TC-ADV-009': 'TC-ADV-010,TC-ADV-011,TC-ADV-012,TC-ADV-013,TC-ADV-014',
  'TC-CONF-003': 'TC-CONF-004',
  'TC-CONF-005': 'TC-CONF-006,TC-CONF-007,TC-CONF-008',
  'TC-CONF-009': 'TC-CONF-010,TC-CONF-011,TC-CONF-012',
  'TC-EDGE-001': 'TC-EDGE-002,TC-EDGE-003,TC-EDGE-004,TC-EDGE-005',
  'TC-EDGE-006': 'TC-EDGE-007',
  'TC-EDGE-012': 'TC-EDGE-013,TC-EDGE-014',
  'TC-EDGE-016': 'TC-EDGE-017',
};

const PERSONA_POOL = [
  { FullName: 'Ananya Deshmukh', Email: 'ananya.deshmukh@example.com', DOB: '1994-11-22', Gender: 'Female', State: 'Telangana', City: 'Hyderabad', Pincode: '500081', MobileNumber: '9845112201' },
  { FullName: 'Karthikeya Nair', Email: 'karthikeya.nair@example.com', DOB: '1992-05-14', Gender: 'Male', State: 'Karnataka', City: 'Bengaluru', Pincode: '560034', MobileNumber: '9845112202' },
  { FullName: 'Srinivas Rao', Email: 'srinivas.rao@example.com', DOB: '1988-03-19', Gender: 'Male', State: 'Andhra Pradesh', City: 'Vijayawada', Pincode: '520010', MobileNumber: '9845112203' },
  { FullName: 'Meenakshi Iyer', Email: 'meenakshi.iyer@example.com', DOB: '1996-07-08', Gender: 'Female', State: 'Tamil Nadu', City: 'Chennai', Pincode: '600040', MobileNumber: '9845112204' },
  { FullName: 'Prashanth Reddy', Email: 'prashanth.reddy@example.com', DOB: '1990-01-25', Gender: 'Male', State: 'Telangana', City: 'Warangal', Pincode: '506002', MobileNumber: '9845112205' },
  { FullName: 'Divya Sharma', Email: 'divya.sharma@example.com', DOB: '1993-09-12', Gender: 'Female', State: 'Maharashtra', City: 'Pune', Pincode: '411004', MobileNumber: '9845112206' },
  { FullName: 'Raghavendra Gupta', Email: 'raghavendra.gupta@example.com', DOB: '1986-12-04', Gender: 'Male', State: 'Karnataka', City: 'Mysuru', Pincode: '570001', MobileNumber: '9845112207' },
  { FullName: 'Harika Chowdary', Email: 'harika.chowdary@example.com', DOB: '1997-04-30', Gender: 'Female', State: 'Andhra Pradesh', City: 'Visakhapatnam', Pincode: '530003', MobileNumber: '9845112208' },
  { FullName: 'Surya Teja', Email: 'surya.teja@example.com', DOB: '1991-06-17', Gender: 'Male', State: 'Andhra Pradesh', City: 'Tirupati', Pincode: '517501', MobileNumber: '9845112209' },
  { FullName: 'Nandini Kulkarni', Email: 'nandini.kulkarni@example.com', DOB: '1995-02-28', Gender: 'Female', State: 'Maharashtra', City: 'Nagpur', Pincode: '440010', MobileNumber: '9845112210' },
  { FullName: 'Vamsi Krishna', Email: 'vamsi.krishna@example.com', DOB: '1989-08-21', Gender: 'Male', State: 'Andhra Pradesh', City: 'Guntur', Pincode: '522002', MobileNumber: '9845112211' },
  { FullName: 'Kavya Menon', Email: 'kavya.menon@example.com', DOB: '1998-10-05', Gender: 'Female', State: 'Karnataka', City: 'Hubli', Pincode: '580020', MobileNumber: '9845112212' },
  { FullName: 'Deepak Joshi', Email: 'deepak.joshi@example.com', DOB: '1987-07-11', Gender: 'Male', State: 'Telangana', City: 'Karimnagar', Pincode: '505001', MobileNumber: '9845112213' },
  { FullName: 'Pooja Verma', Email: 'pooja.verma@example.com', DOB: '1993-05-29', Gender: 'Female', State: 'Telangana', City: 'Nizamabad', Pincode: '503001', MobileNumber: '9845112214' },
  { FullName: 'Sai Charan', Email: 'sai.charan@example.com', DOB: '1996-01-16', Gender: 'Male', State: 'Andhra Pradesh', City: 'Kurnool', Pincode: '518001', MobileNumber: '9845112215' },
  { FullName: 'Swathi Nambiar', Email: 'swathi.nambiar@example.com', DOB: '1991-11-03', Gender: 'Female', State: 'Tamil Nadu', City: 'Madurai', Pincode: '625001', MobileNumber: '9845112216' },
  { FullName: 'Arjun Malhotra', Email: 'arjun.malhotra@example.com', DOB: '1985-09-24', Gender: 'Male', State: 'Maharashtra', City: 'Thane', Pincode: '400601', MobileNumber: '9845112217' },
  { FullName: 'Keerthana Prasad', Email: 'keerthana.prasad@example.com', DOB: '1999-03-07', Gender: 'Female', State: 'Andhra Pradesh', City: 'Nellore', Pincode: '524001', MobileNumber: '9845112218' },
  { FullName: 'Vikramaditya Rao', Email: 'vikram.rao@example.com', DOB: '1990-12-19', Gender: 'Male', State: 'Telangana', City: 'Khammam', Pincode: '507001', MobileNumber: '9845112219' },
  { FullName: 'Padmavathi Devi', Email: 'padmavathi.devi@example.com', DOB: '1984-06-02', Gender: 'Female', State: 'Andhra Pradesh', City: 'Rajahmundry', Pincode: '533101', MobileNumber: '9845112220' },
  { FullName: 'Sandeep Patel', Email: 'sandeep.patel@example.com', DOB: '1992-08-14', Gender: 'Male', State: 'Karnataka', City: 'Mangaluru', Pincode: '575001', MobileNumber: '9845112221' },
  { FullName: 'Bhavana Hegde', Email: 'bhavana.hegde@example.com', DOB: '1997-02-09', Gender: 'Female', State: 'Karnataka', City: 'Udupi', Pincode: '576101', MobileNumber: '9845112222' },
  { FullName: 'Tarun Bhasin', Email: 'tarun.bhasin@example.com', DOB: '1989-04-27', Gender: 'Male', State: 'Telangana', City: 'Secunderabad', Pincode: '500003', MobileNumber: '9845112223' },
  { FullName: 'Rohini Subramanian', Email: 'rohini.subramanian@example.com', DOB: '1994-10-18', Gender: 'Female', State: 'Tamil Nadu', City: 'Coimbatore', Pincode: '641001', MobileNumber: '9845112224' },
  { FullName: 'Manoj Tiwari', Email: 'manoj.tiwari@example.com', DOB: '1988-01-31', Gender: 'Male', State: 'Andhra Pradesh', City: 'Anantapur', Pincode: '515001', MobileNumber: '9845112225' },
  { FullName: 'Sravani Raju', Email: 'sravani.raju@example.com', DOB: '1995-07-23', Gender: 'Female', State: 'Andhra Pradesh', City: 'Kakinada', Pincode: '533001', MobileNumber: '9845112226' },
];

const LIVE_OTP_IDS = new Set([
  'TC-E2E-002', 'TC-E2E-003',
  'TC-EP-001', 'TC-EP-002', 'TC-EP-003', 'TC-EP-004', 'TC-EP-005', 'TC-EP-006', 'TC-EP-007', 'TC-EP-008', 'TC-EP-009',
  'TC-NP-001', 'TC-NP-002', 'TC-NP-003', 'TC-NP-004', 'TC-NP-005', 'TC-NP-006', 'TC-NP-007', 'TC-NP-008', 'TC-NP-009',
  'TC-SCHED-001', 'TC-SCHED-002', 'TC-SCHED-003', 'TC-SCHED-004', 'TC-SCHED-005', 'TC-SCHED-006',
  'TC-SCHED-007', 'TC-SCHED-008', 'TC-SCHED-009', 'TC-SCHED-010', 'TC-SCHED-011', 'TC-SCHED-012',
  'TC-ML-004', 'TC-ML-005', 'TC-ML-006', 'TC-ML-007',
  'TC-ADV-001', 'TC-ADV-003', 'TC-ADV-009', 'TC-ADV-015',
  'TC-CONF-001', 'TC-CONF-002', 'TC-CONF-003', 'TC-CONF-005', 'TC-CONF-009',
  'TC-EDGE-001', 'TC-EDGE-006', 'TC-EDGE-008', 'TC-EDGE-009', 'TC-EDGE-010', 'TC-EDGE-011', 'TC-EDGE-012', 'TC-EDGE-015', 'TC-EDGE-016', 'TC-EDGE-018',
  'TC-CORNER-011', 'TC-CORNER-012', 'TC-CORNER-013', 'TC-CORNER-014', 'TC-CORNER-015', 'TC-CORNER-016', 'TC-CORNER-017', 'TC-CORNER-018',
]);

// Scenarios whose assertions explicitly require the real pre-registered phone `9390406658` without live SMS OTP (duplicate warning)
const REGISTERED_PHONE_PROBE_IDS = new Set(['TC-UI-013', 'TC-NP-009']);

const PER_ROW_OVERRIDES = {
  'TC-E2E-001': { PatientType: 'Landing Page', CarePackage: 'Silver,Gold,Platinum', Languages: 'हिन्दी,తెలుగు,English', ExpectedKeyword: 'book', TargetUrl: 'wa.me' },
  'TC-E2E-002': { PatientType: 'New patient', CarePackage: 'Platinum', SecondaryCarePackage: 'Silver,Gold,Platinum', TimeSlot: 'first' },
  'TC-E2E-003': { PatientType: 'Existing patient', CarePackage: 'Silver', AllowedDays: 'Tue,Thu', ExpectedSlotWindow: '9:00 AM - 1:00 PM', TimeSlot: 'first' },
  'TC-EP-001': { PatientType: 'Existing patient', CarePackage: 'Silver', SecondPatientName: 'Gunasek', TimeSlot: 'first' },
  'TC-EP-002': { PatientType: 'Existing patient', CarePackage: 'Silver,Gold,Platinum', SecondPatientName: 'Gunasek', ValidInputs: '1,500|1500;;3,000|3000' },
  'TC-EP-003': { PatientType: 'Existing patient', CarePackage: 'Silver', AllowedDays: 'Tue,Thu', ExpectedSlotWindow: '9:00 AM - 1:00 PM', TimeSlot: 'first' },
  'TC-EP-004': { PatientType: 'Existing patient', CarePackage: 'Silver', AllowedDays: 'Tue,Thu', ExpectedSlotWindow: '9:00 AM - 1:00 PM' },
  'TC-EP-005': { PatientType: 'Existing patient', CarePackage: 'Silver', AllowedDays: 'Tue,Thu', ExpectedSlotWindow: '9:00 AM - 1:00 PM', TimeSlot: 'any' },
  'TC-EP-006': { PatientType: 'Existing patient', CarePackage: 'Silver', ExpectedKeyword: 'cancel' },
  'TC-EP-007': { PatientType: 'Existing patient', CarePackage: 'Gold', AllowedDays: 'Mon,Tue,Wed,Thu,Fri,Sat', ExpectedSlotWindow: '9:00 AM - 7:00 PM', TimeSlot: 'first' },
  'TC-EP-008': { PatientType: 'Existing patient', CarePackage: 'Platinum', AllowedDays: 'Mon,Tue,Wed,Thu,Fri,Sat', ExpectedSlotWindow: '9:00 AM - 7:00 PM', TimeSlot: 'any' },
  'TC-EP-009': { PatientType: 'Existing patient', FullName: 'Gunasekher P', SecondPatientName: 'Gunasek', CarePackage: 'Platinum' },
  'TC-EP-010': { PatientType: 'Existing patient', MobileNumber: '9845112299', InvalidInputs: '""|98451|!@#$%', ExpectedRule: 'Disable Send OTP on malformed mobile and show Register CTA for unregistered', ExpectedBehavior: 'REJECT' },
  'TC-NP-001': { PatientType: 'New patient', CarePackage: 'Silver,Gold,Platinum' },
  'TC-NP-002': { PatientType: 'New patient', CarePackage: 'Silver,Gold,Platinum', ValidInputs: '1,500|1500;;3,000|3000' },
  'TC-NP-003': { PatientType: 'New patient', CarePackage: 'Silver', AllowedDays: 'Tue,Thu', ExpectedSlotWindow: '9:00 AM - 1:00 PM', TimeSlot: 'first' },
  'TC-NP-004': { PatientType: 'New patient', CarePackage: 'Silver', AllowedDays: 'Tue,Thu', ExpectedSlotWindow: '9:00 AM - 1:00 PM' },
  'TC-NP-005': { PatientType: 'New patient', CarePackage: 'Silver', TimeSlot: 'any' },
  'TC-NP-006': { PatientType: 'New patient', CarePackage: 'Silver', ExpectedKeyword: 'cancel' },
  'TC-NP-007': { PatientType: 'New patient', CarePackage: 'Gold', AllowedDays: 'Mon,Tue,Wed,Thu,Fri,Sat', ExpectedSlotWindow: '9:00 AM - 7:00 PM', TimeSlot: 'last' },
  'TC-NP-008': { PatientType: 'New patient', CarePackage: 'Platinum', AllowedDays: 'Mon,Tue,Wed,Thu,Fri,Sat', ExpectedSlotWindow: '9:00 AM - 7:00 PM', TimeSlot: 'first' },
  'TC-NP-009': { PatientType: 'New patient', CarePackage: 'Platinum', ExpectedKeyword: 'already linked' },
  'TC-NP-010': { PatientType: 'New patient', FieldName: 'Pincode', InvalidInputs: '', ExpectedRule: 'Require 6-digit mandatory Pincode', ExpectedBehavior: 'REJECT' },
  'TC-NP-011': {
    PatientType: 'New patient',
    FieldName: 'Date of birth',
    InvalidInputs: 'bad@email;;<script>alert(1)</script>;;2030-12-31',
    ValidInputs: 'Andhra Pradesh,Telangana;;Tirupati',
    ExpectedRule: 'Reject future DOB',
    ExpectedBehavior: 'REJECT',
  },
  'TC-SCHED-001': { PatientType: 'Existing patient', CarePackage: 'Silver,Gold,Platinum', ValidInputs: '1,500|1500;;3,000|3000' },
  'TC-SCHED-002': { PatientType: 'Existing patient', CarePackage: 'Unselected Guardrail', ExpectedRule: 'Block Continue until care package is selected', ExpectedBehavior: 'REJECT' },
  'TC-SCHED-003': { PatientType: 'Existing patient', CarePackage: 'Silver', AllowedDays: 'Tue,Thu', ExpectedSlotWindow: '9:00 AM - 1:00 PM' },
  'TC-SCHED-004': { PatientType: 'Existing patient', CarePackage: 'Gold', SecondaryCarePackage: 'Silver', AllowedDays: 'Mon,Tue,Wed,Thu,Fri,Sat', ExpectedSlotWindow: '9:00 AM - 7:00 PM' },
  'TC-SCHED-005': { PatientType: 'Existing patient', CarePackage: 'Gold', AllowedDays: 'Mon,Tue,Wed,Thu,Fri,Sat', ExpectedSlotWindow: '9:00 AM - 7:00 PM' },
  'TC-SCHED-006': { PatientType: 'Existing patient', CarePackage: 'Platinum', AllowedDays: 'Mon,Tue,Wed,Thu,Fri,Sat', ExpectedSlotWindow: '9:00 AM - 7:00 PM' },
  'TC-SCHED-007': { PatientType: 'Existing patient', CarePackage: 'Platinum', WeekScrollCount: 1, ExpectedRule: 'Block Confirm until time slot is selected', ExpectedBehavior: 'REJECT' },
  'TC-SCHED-008': { PatientType: 'Existing patient', CarePackage: 'Platinum', TimeSlot: 'first' },
  'TC-SCHED-009': { PatientType: 'Existing patient', CarePackage: 'Platinum', ExpectedRule: 'Reschedule bypasses Care Packages screen', ExpectedBehavior: 'ACCEPT' },
  'TC-SCHED-010': { PatientType: 'Existing patient', CarePackage: 'Platinum', WeekScrollCount: 1, TimeSlot: 'any' },
  'TC-SCHED-011': { PatientType: 'Existing patient', CarePackage: 'Platinum', ExpectedRule: 'Dismissing cancel modal retains active booking', ExpectedBehavior: 'ACCEPT' },
  'TC-SCHED-012': { PatientType: 'Existing patient', CarePackage: 'Platinum', ExpectedKeyword: 'cancel' },
  'TC-ML-001': { PatientType: 'Landing Page', CarePackage: 'Silver,Gold,Platinum', Languages: 'हिन्दी,తెలుగు,English', ExpectedKeyword: 'book' },
  'TC-ML-002': { PatientType: 'New patient', Languages: 'हिन्दी,తెలుగు,English' },
  'TC-ML-003': { PatientType: 'Existing patient', Languages: 'हिन्दी,తెలుగు,English' },
  'TC-ML-004': { PatientType: 'Existing patient', CarePackage: 'Silver,Gold,Platinum', Languages: 'हिन्दी', ValidInputs: '1,500|1500;;3,000|3000' },
  'TC-ML-005': { PatientType: 'Existing patient', CarePackage: 'Silver,Gold,Platinum', Languages: 'తెలుగు,English', ValidInputs: '1,500|1500;;3,000|3000' },
  'TC-ML-006': { PatientType: 'Existing patient', CarePackage: 'Gold', Languages: 'हिन्दी,తెలుగు,English', AllowedDays: 'Mon,Tue,Wed,Thu,Fri,Sat', ExpectedSlotWindow: '9:00 AM - 7:00 PM' },
  'TC-ML-007': { PatientType: 'Existing patient', CarePackage: 'Gold', Languages: 'हिन्दी,తెలుగు,English', TimeSlot: 'first' },
  'TC-ADV-001': { PatientType: 'Existing patient', CarePackage: 'Silver,Gold,Platinum' },
  'TC-ADV-003': { PatientType: 'Existing patient', CarePackage: 'Silver', ExpectedRule: 'Block Confirm after day click until time slot picked', ExpectedBehavior: 'REJECT' },
  'TC-ADV-009': { PatientType: 'Existing patient', CarePackage: 'Silver,Gold,Platinum', ValidInputs: '3,000|3000', TimeSlot: 'first' },
  'TC-ADV-015': { PatientType: 'Existing patient', SecondPatientName: 'Gunasek', ExpectedRule: 'Choose another patient reloads profiles cleanly', ExpectedBehavior: 'ACCEPT' },
  'TC-CONF-001': { PatientType: 'Existing patient', CarePackage: 'Silver,Gold,Platinum', ValidInputs: '1,500|1500;;3,000|3000' },
  'TC-CONF-002': { PatientType: 'Existing patient', CarePackage: 'Silver', AllowedDays: 'Tue,Thu', ExpectedSlotWindow: '9:00 AM - 1:00 PM' },
  'TC-CONF-003': { PatientType: 'Existing patient', CarePackage: 'Silver', TimeSlot: 'first' },
  'TC-CONF-005': { PatientType: 'Existing patient', CarePackage: 'Silver', ExpectedKeyword: 'reschedule' },
  'TC-CONF-009': { PatientType: 'Existing patient', CarePackage: 'Silver,Gold,Platinum', ExpectedRule: 'Render active upcoming appointment cards & cancel cleanly', ExpectedBehavior: 'ACCEPT' },
  'TC-UI-001': { PatientType: 'Landing Page', ExpectedKeyword: 'book' },
  'TC-UI-002': { PatientType: 'New patient,Existing patient' },
  'TC-UI-003': { PatientType: 'New patient' },
  'TC-UI-004': { PatientType: 'Existing patient' },
  'TC-UI-005': { PatientType: 'Existing patient' },
  'TC-UI-006': { PatientType: 'Existing patient' },
  'TC-UI-007': { PatientType: 'New patient', ExpectedRule: 'Keep Send OTP enabled when optional Email is blank', ExpectedBehavior: 'ACCEPT' },
  'TC-UI-008': { PatientType: 'New patient', ValidInputs: 'Andhra Pradesh,Telangana,Karnataka' },
  'TC-UI-009': { PatientType: 'Landing Page', ViewportProfiles: 'Desktop:1920x1080,Tablet:768x1024', ValidInputs: '1280x720' },
  'TC-UI-010': { PatientType: 'Landing Page', ViewportProfiles: 'Mobile:375x667', ValidInputs: '1280x720' },
  'TC-UI-011': { PatientType: 'New patient' },
  'TC-UI-012': { PatientType: 'New patient', Languages: 'हिन्दी,English' },
  'TC-UI-013': { PatientType: 'New patient', ExpectedKeyword: 'already linked' },
  'TC-UI-014': { PatientType: 'New patient' },
  'TC-UI-015': { PatientType: 'Landing Page', TabCount: 6 },
  'TC-UI-016': { PatientType: 'New patient,Existing patient' },
  'TC-EDGE-001': { PatientType: 'Existing patient', CarePackage: 'Silver,Gold,Platinum' },
  'TC-EDGE-006': { PatientType: 'Existing patient', CarePackage: 'Gold', SecondaryCarePackage: 'Silver', AllowedDays: 'Mon,Tue,Wed,Thu,Fri,Sat', ExpectedSlotWindow: '9:00 AM - 7:00 PM' },
  'TC-EDGE-008': { PatientType: 'Existing patient', CarePackage: 'Platinum', AllowedDays: 'Mon,Tue,Wed,Thu,Fri,Sat', ExpectedSlotWindow: '9:00 AM - 7:00 PM' },
  'TC-EDGE-009': { PatientType: 'Existing patient', CarePackage: 'Platinum', WeekScrollCount: 1 },
  'TC-EDGE-010': { PatientType: 'Existing patient', CarePackage: 'Platinum', WeekScrollCount: 3 },
  'TC-EDGE-011': { PatientType: 'Existing patient', CarePackage: 'Platinum', TimeSlot: 'first' },
  'TC-EDGE-012': { PatientType: 'Existing patient', CarePackage: 'Platinum', ExpectedRule: 'Block Confirm prior to slot selection after day switch', ExpectedBehavior: 'REJECT' },
  'TC-EDGE-015': { PatientType: 'Existing patient', CarePackage: 'Platinum', TimeSlot: 'any' },
  'TC-EDGE-016': { PatientType: 'Existing patient', CarePackage: 'Platinum', TimeSlot: 'last', WeekScrollCount: 1 },
  'TC-EDGE-018': { PatientType: 'Existing patient', CarePackage: 'Platinum', ExpectedKeyword: 'cancel' },
  'TC-CORNER-001': { PatientType: 'Landing Page', ExpectedRule: 'Block Continue before patient type selection', ExpectedBehavior: 'REJECT' },
  'TC-CORNER-002': { PatientType: 'Landing Page', ExpectedRule: 'Zero uncaught JS pageerrors or HTTP >= 500 on boot', ExpectedBehavior: 'ACCEPT' },
  'TC-CORNER-003': { PatientType: 'Existing patient', FieldName: 'Mobile number', InvalidInputs: '984511223;;+91 98451-12233', ValidInputs: '9845112233', ExpectedRule: 'Toggle 9 vs 10 digits Send OTP disabled/enabled', ExpectedBehavior: 'REJECT' },
  'TC-CORNER-004': { PatientType: 'New patient', FieldName: 'Mobile number', InvalidInputs: '984511223399;;0123456789,9999999999,9876543210', ExpectedRule: 'Reject fictitious or over-length mobile patterns', ExpectedBehavior: 'REJECT' },
  'TC-CORNER-005': { PatientType: 'New patient', FieldName: 'Pincode', InvalidInputs: '51754199;;ABC123', ExpectedRule: 'Reject non-numeric postal pincode and cap 6 digits', ExpectedBehavior: 'REJECT' },
  'TC-CORNER-006': { PatientType: 'New patient', FieldName: 'Date of birth', InvalidInputs: '1890-01-01', ValidInputs: '2000-02-29', ExpectedRule: 'Reject unrealistic age > 120 years', ExpectedBehavior: 'REJECT', SecondaryExpectedRule: 'Accept valid leap year DOB', SecondaryExpectedBehavior: 'ACCEPT' },
  'TC-CORNER-007': { PatientType: 'New patient', FieldName: 'Full name', InvalidInputs: '     ', ValidInputs: 'Dr. Ananya Roy-Chowdhury', ExpectedRule: 'Reject whitespace-only full name', ExpectedBehavior: 'REJECT', SecondaryExpectedRule: 'Accept valid compound name with period & hyphen', SecondaryExpectedBehavior: 'ACCEPT' },
  'TC-CORNER-008': { PatientType: 'Existing patient' },
  'TC-CORNER-009': { PatientType: 'New patient', InvalidInputs: 'A', Languages: 'हिन्दी,తెలుగు,English' },
  'TC-CORNER-010': { PatientType: 'Landing Page', TargetUrl: 'wa.me/16176444787', ExpectedTarget: '_blank' },
  'TC-CORNER-011': { PatientType: 'Existing patient', CarePackage: 'Silver,Gold,Platinum' },
  'TC-CORNER-012': { PatientType: 'Existing patient', CarePackage: 'Silver,Gold,Platinum' },
  'TC-CORNER-013': { PatientType: 'Existing patient', CarePackage: 'Platinum' },
  'TC-CORNER-014': { PatientType: 'Existing patient', CarePackage: 'Platinum', AllowedDays: 'Mon,Tue,Wed,Thu,Fri,Sat', ExpectedSlotWindow: '9:00 AM - 7:00 PM' },
  'TC-CORNER-015': { PatientType: 'Existing patient', CarePackage: 'Platinum', WeekScrollCount: 5 },
  'TC-CORNER-016': {
    PatientType: 'Existing patient',
    CarePackage: 'Silver',
    SecondaryCarePackage: 'Gold',
    AllowedDays: 'Tue,Thu',
    ExpectedSlotWindow: '9:00 AM - 1:00 PM',
    ValidInputs: 'Mon,Tue,Wed,Thu,Fri,Sat;;9:00 AM - 7:00 PM',
  },
  'TC-CORNER-017': { PatientType: 'Existing patient', CarePackage: 'Gold', TimeSlot: 'first' },
  'TC-CORNER-018': { PatientType: 'Existing patient', CarePackage: 'Silver', ExpectedRule: 'Lock or block Confirm prior to slot selection after reset', ExpectedBehavior: 'REJECT' },
  'TC-CORNER-019': { PatientType: 'Landing Page', UserMessage: 'Compare Gold (₹1,500) vs Platinum (₹3,000) & Silver Tue/Thu 9:00 AM-1:00 PM timings?', SubmitMethod: 'button' },
  'TC-CORNER-020': { PatientType: 'Landing Page', UserMessage: 'Which doctor treats diabetic foot wounds?', ValidInputs: 'What is Silver package price?', SubmitMethod: 'enter' },
  'TC-CORNER-021': { PatientType: 'Landing Page', ViewportProfiles: 'SmallPhone:320x568', ValidInputs: '1280x720' },
  'TC-CORNER-022': { PatientType: 'New patient,Existing patient' },
};

const WEB_COLUMNS = [
  'TestCaseId', 'Scenario', 'Channel', 'Module', 'Submodule', 'Category',
  'TestTitle', 'TestScenario', 'TestType', 'Classification', 'Priority', 'AuditStatus', 'MergedSourceIds',
  'PatientType', 'FullName', 'SecondPatientName', 'MobileNumber', 'Email', 'DOB', 'Gender', 'State', 'City', 'Pincode',
  'OTP', 'Doctor', 'CarePackage', 'SecondaryCarePackage', 'AllowedDays', 'ExpectedSlotWindow', 'Month', 'AppointmentDate', 'TimeSlot', 'Languages',
  'FieldName', 'InvalidInputs', 'ValidInputs', 'ExpectedRule', 'ExpectedBehavior', 'SecondaryExpectedRule', 'SecondaryExpectedBehavior',
  'ExpectedKeyword', 'TargetUrl', 'ExpectedTarget', 'UserMessage', 'SubmitMethod', 'WeekScrollCount', 'TabCount', 'ViewportProfiles',
  'Preconditions', 'TestData', 'DetailedExecutionSteps', 'StepExpectedResults', 'OverallExpectedResult', 'ExpectedResult',
];

const CHAT_COLUMNS = [
  'Scenario', 'TestCaseId', 'Channel', 'Module', 'Submodule', 'Category',
  'TestTitle', 'TestScenario', 'TestType', 'Classification', 'Priority', 'AuditStatus',
  'FullName', 'MobileNumber', 'CarePackage', 'Languages', 'ExpectedLocale',
  'QuickActionButton', 'UserMessage', 'SecondaryMessage', 'ExpectedTitle', 'ExpectedSubtitle', 'ExpectedKeyword', 'ExpectedMinCount',
  'SubmitMethod', 'Status', 'Preconditions', 'TestData', 'DetailedExecutionSteps', 'StepExpectedResults', 'OverallExpectedResult', 'ExpectedResult',
];

const WA_COLUMNS = [
  'Scenario', 'TestCaseId', 'Channel', 'Module', 'Submodule', 'Category',
  'TestTitle', 'TestScenario', 'TestType', 'Classification', 'Priority', 'AuditStatus',
  'InteractionType', 'HelplinePhone', 'TargetUrl', 'ExpectedTarget', 'ExpectedText', 'MinDimension',
  'WhatsAppWebUrl', 'QrWaitSeconds', 'ViewportProfiles', 'ValidInputs',
  'PatientType', 'PatientName', 'PatientPhone', 'Languages', 'ExpectedLocale',
  'InboundMessage', 'SecondaryMessage', 'ExpectedResponseKeyword', 'RecoveryExpectedKeyword',
  'SubmitMethod', 'Status', 'Preconditions', 'TestData', 'DetailedExecutionSteps', 'StepExpectedResults', 'OverallExpectedResult', 'ExpectedResult',
];

function projectRow(obj, cols) {
  const out = {};
  for (const c of cols) {
    out[c] = obj[c] !== undefined && obj[c] !== null ? obj[c] : '';
  }
  return out;
}

const normSilver = s =>
  String(s || '')
    .replace(/3:30\s*(?:PM)?\s*[-–]\s*4:30\s*(?:PM)?/gi, '9:00 AM - 1:00 PM')
    .replace(/3:30\|4:30/gi, '9:00|1:00|9 am|1 pm')
    .replace(/\|3:30\|/gi, '|9:00|1:00|9 am|1 pm|')
    .replace(/3:30\s*PM/gi, '9:00 AM - 1:00 PM');

function cleanSilverInRow(raw) {
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    out[k] = typeof v === 'string' && /3:30/.test(v) ? normSilver(v) : v;
  }
  return out;
}

function assignWebPersona(id, index, base) {
  if (LIVE_OTP_IDS.has(id)) {
    const isNewOnboarding = id === 'TC-E2E-002' || id === 'TC-NP-001' || id === 'TC-NP-009';
    if (isNewOnboarding) {
      const p = PERSONA_POOL[index % PERSONA_POOL.length];
      return {
        FullName: p.FullName,
        Email: p.Email,
        DOB: p.DOB,
        Gender: p.Gender,
        State: p.State,
        City: p.City,
        Pincode: p.Pincode,
        MobileNumber: '9390406658',
        SecondPatientName: 'Gunasek',
        OTP: 'Manual SMS OTP',
      };
    }
    const p = PERSONA_POOL[index % PERSONA_POOL.length];
    return {
      FullName: 'Gunasekher P',
      SecondPatientName: 'Gunasek',
      MobileNumber: '9390406658',
      Email: `gunasekher.${id.toLowerCase()}@example.com`,
      DOB: p.DOB,
      Gender: 'Male',
      State: 'Andhra Pradesh',
      City: p.City,
      Pincode: p.Pincode,
      OTP: 'Manual SMS OTP',
    };
  }

  const persona = PERSONA_POOL[index % PERSONA_POOL.length];
  return {
    FullName: persona.FullName,
    SecondPatientName: 'Not Applicable',
    Email: persona.Email,
    DOB: persona.DOB,
    Gender: persona.Gender,
    State: persona.State,
    City: persona.City,
    Pincode: persona.Pincode,
    MobileNumber: REGISTERED_PHONE_PROBE_IDS.has(id) ? '9390406658' : persona.MobileNumber,
    OTP: 'Not Required',
  };
}

function buildWebTestData(r) {
  const parts = [];
  if (r.PatientType) parts.push(`PatientType=${r.PatientType}`);
  if (r.FullName) parts.push(`FullName=${r.FullName}`);
  if (r.SecondPatientName && r.SecondPatientName !== 'Not Applicable') parts.push(`SecondProfile=${r.SecondPatientName}`);
  if (r.MobileNumber) parts.push(`Mobile=${r.MobileNumber}`);
  if (r.Email) parts.push(`Email=${r.Email}`);
  if (r.DOB) parts.push(`DOB=${r.DOB}`);
  if (r.State && r.City) parts.push(`Location=${r.City}, ${r.State} ${r.Pincode}`);
  if (r.CarePackage) parts.push(`CarePackage=${r.CarePackage}`);
  if (r.SecondaryCarePackage) parts.push(`SecondaryCarePackage=${r.SecondaryCarePackage}`);
  if (r.Languages) parts.push(`Languages=${r.Languages}`);
  if (r.FieldName && r.FieldName !== 'General UI') parts.push(`Field=${r.FieldName}`);
  if (r.InvalidInputs && r.InvalidInputs !== 'None') parts.push(`InvalidInputs=${r.InvalidInputs}`);
  if (r.ValidInputs && r.ValidInputs !== 'Standard Default') parts.push(`ValidInputs=${r.ValidInputs}`);
  if (r.AllowedDays) parts.push(`AllowedDays=${r.AllowedDays}`);
  if (r.ExpectedSlotWindow) parts.push(`ExpectedSlotWindow=${r.ExpectedSlotWindow}`);
  if (r.WeekScrollCount > 0) parts.push(`WeekScrollCount=${r.WeekScrollCount}`);
  if (r.TabCount > 0) parts.push(`TabCount=${r.TabCount}`);
  if (r.ViewportProfiles !== 'Default Desktop') parts.push(`Viewport=${r.ViewportProfiles}`);
  if (r.Doctor) parts.push(`Doctor=${r.Doctor}`);
  return parts.join(' | ');
}

function buildWebSteps(r) {
  const id = String(r.TestCaseId).trim();
  const title = String(r.TestTitle || id).trim();
  const phone = String(r.MobileNumber).trim();
  const name = String(r.FullName).trim();
  const second = String(r.SecondPatientName).trim();
  const pkg = String(r.CarePackage).trim();

  if (id === 'TC-E2E-001' || id === 'TC-CORNER-001' || id === 'TC-CORNER-002' || id === 'TC-UI-001' || id === 'TC-UI-002' || /landing.*smoke|initial state|zero.*console|launcher|landing ui baseline|patient type toggle/i.test(title)) {
    return {
      steps:
        `1. Open https://awh-website-booking-form.vercel.app/ in a clean browser context with console/5xx monitoring.\n` +
        `2. Verify portal heading, "New patient" & "Existing patient" cards, Continue button disabled guardrail, and language bar ("En / हिं / ते").\n` +
        `3. Inspect floating "Talk to Asha" chatbot widget button and "${r.TargetUrl}" WhatsApp helpline launcher.\n` +
        `4. Switch locales (${r.Languages}) or toggle patient cards cleanly and confirm zero horizontal overflow or JS/HTTP >= 500 errors.`,
      stepExp:
        `1. Portal loads quickly with zero console errors, page errors, or HTTP >= 500 responses.\n` +
        `2. Landing controls render clearly with Continue initially locked before patient-type selection.\n` +
        `3. Floating Asha AI and WhatsApp helpline controls render inside viewport.\n` +
        `4. Locales/toggles respond cleanly without layout break.`,
    };
  }
  if (/confirm.*(disabled|locked|blocked)|guardrail.*confirm|before.*slot|without.*slot/i.test(title)) {
    return {
      steps:
        `1. Authenticate ${phone} (or continue active post-OTP session), select "${pkg}", and advance to Date & Time.\n` +
        `2. Select/inspect an enabled date button WITHOUT clicking any time slot.\n` +
        `3. Verify "Confirm" is disabled OR clicking "Confirm" without a slot stays blocked on Date & Time.\n` +
        `4. Assert no unintended appointment confirmation is created.`,
      stepExp:
        `1. Calendar screen loads with pre-assigned Podiatry doctor card.\n` +
        `2. Selecting a day refreshes slot buttons without auto-selecting a slot.\n` +
        `3. Confirm stays disabled OR rejects submission without advancing.\n` +
        `4. Zero unintended booking created.`,
    };
  }
  if (/reschedule/i.test(title)) {
    return {
      steps:
        `1. Open active confirmed appointment card for "${name}".\n` +
        `2. Click "Reschedule Appointment" button.\n` +
        `3. Verify Care Packages screen is skipped and Date & Time loads directly with Podiatry doctor.\n` +
        `4. Pick enabled date & "${r.TimeSlot}" slot (next week if enabled), then click "Confirm".`,
      stepExp:
        `1. Active appointment card shows Reschedule and Cancel buttons.\n` +
        `2. Clicking Reschedule bypasses Care Packages and opens Date & Time.\n` +
        `3. Pre-assigned doctor ${r.Doctor} stays intact.\n` +
        `4. Confirmation card updates slot cleanly while preserving "${pkg}".`,
    };
  }
  if (/cancel/i.test(title)) {
    return {
      steps:
        `1. On active appointment card for "${name}", click "Cancel Appointment".\n` +
        `2. Dismiss confirmation dialog ("Keep"/"Back") and verify booking remains active.\n` +
        `3. Click "Cancel Appointment" again and confirm inside modal.\n` +
        `4. Wait for cancellation transition and verify "Book Appointment" resets cleanly to Care Packages.`,
      stepExp:
        `1. Cancel modal opens properly.\n` +
        `2. Dismissing retains active booking.\n` +
        `3. Confirming transitions cleanly to cancelled / Book Appointment state.\n` +
        `4. Clean post-cancel slate ready for subsequent tests.`,
    };
  }
  if (/switch.*user|profile|isolation|choose another|matched.*profile/i.test(title)) {
    return {
      steps:
        `1. Authenticate registered mobile ${phone} via Existing Patient OTP modal.\n` +
        `2. Inspect "Patients on this mobile" profile cards for "${name}" and "${second}".\n` +
        `3. Select "${name}" -> Continue -> "Choose another patient" -> switch to "${second}".\n` +
        `4. Verify active context isolates cleanly to "${second}".`,
      stepExp:
        `1. Matched profiles list cleanly under ${phone}.\n` +
        `2. Active context binds "${name}".\n` +
        `3. Switching to "${second}" reloads profiles without re-entering OTP.\n` +
        `4. Zero stale profile or booking leak between profiles.`,
    };
  }
  if (/silver/i.test(title)) {
    return {
      steps:
        `1. Select "${pkg}" on Consultation Categories and click "Continue".\n` +
        `2. Inspect weekday enablement (${r.AllowedDays}) and open time-slot buttons (${r.ExpectedSlotWindow}).\n` +
        `3. Select an enabled day and "${r.TimeSlot}" slot, then click "Confirm".\n` +
        `4. Verify Confirmation metadata displays "${name}", "${r.Doctor}", and "${pkg}".`,
      stepExp:
        `1. ${pkg} advances cleanly to Date & Time.\n` +
        `2. Only allowed days (${r.AllowedDays}) enable and slots stay inside ${r.ExpectedSlotWindow}.\n` +
        `3. Booking confirms cleanly.\n` +
        `4. Confirmation card matches patient, doctor, and ${pkg}.`,
    };
  }
  if (/gold|platinum/i.test(title)) {
    return {
      steps:
        `1. Verify fee badge and select "${pkg}" on Consultation Categories, then click "Continue".\n` +
        `2. Verify "Podiatry" & "${r.Doctor}" pre-assigned card and weekday policy (${r.AllowedDays}).\n` +
        `3. Audit open slots (${r.ExpectedSlotWindow}), pick an enabled date & "${r.TimeSlot}" slot, and click "Confirm".\n` +
        `4. Verify Confirmation metadata for "${name}" and "${pkg}".`,
      stepExp:
        `1. ${pkg} selects cleanly.\n` +
        `2. Pre-assigned doctor card renders read-only.\n` +
        `3. Sunday is disabled and paid slots stay within ${r.ExpectedSlotWindow}.\n` +
        `4. Confirmation displays "${name}" and "${pkg}".`,
    };
  }
  if (/pricing|categories|packages render|package matrix|consultation categories|tier/i.test(title)) {
    return {
      steps:
        `1. Authenticate ${phone} (or continue post-OTP session) to open Consultation Categories.\n` +
        `2. Verify Silver (Free), Gold (₹1,500), and Platinum (₹3,000) cards.\n` +
        `3. Verify Continue blocked when unselected and calendar updates cleanly when switching via Back.\n` +
        `4. Assert price patterns (${r.ValidInputs}).`,
      stepExp:
        `1. Consultation Categories displays all 3 package cards cleanly.\n` +
        `2. Tier labels and pricing match Build 4 patterns.\n` +
        `3. Unselected Continue stays blocked with validation alert.\n` +
        `4. Back + re-select updates weekday/slot availability dynamically.`,
    };
  }
  if (/doctor|consulting|podiatry/i.test(title)) {
    return {
      steps:
        `1. Advance to "Pick a date & time" for "${pkg}".\n` +
        `2. Read pre-assigned Department ("Podiatry") and Consulting Doctor ("${r.Doctor}").\n` +
        `3. Confirm no doctor-selection dropdown exists in UI.\n` +
        `4. Verify doctor continuity across tiers/confirmation.`,
      stepExp:
        `1. Date & Time displays read-only Department and Consulting Doctor card.\n` +
        `2. No interactive doctor dropdown exists.\n` +
        `3. Doctor binds uniformly across Silver, Gold, and Platinum.\n` +
        `4. Confirmation card matches "${r.Doctor}".`,
    };
  }
  if (/confirmation|upcoming|audit|cardinality|metadata/i.test(title)) {
    return {
      steps:
        `1. Book an open "${r.TimeSlot}" slot for "${pkg}" and click "Confirm".\n` +
        `2. Inspect "Appointment confirmed" pill and "Your upcoming appointment" card.\n` +
        `3. Verify patient "${name}", doctor "${r.Doctor}", package "${pkg}", date/slot, Reschedule & Cancel controls.\n` +
        `4. Cancel test booking cleanly at end of audit.`,
      stepExp:
        `1. Portal advances immediately to Confirmation.\n` +
        `2. Confirmation metadata matches patient, doctor, tier, and time slot.\n` +
        `3. Upcoming card count and action buttons render cleanly.\n` +
        `4. Terminal cancel restores clean state.`,
    };
  }
  if (/week|scroll|calendar|day switch|date click/i.test(title)) {
    return {
      steps:
        `1. On Date & Time calendar for "${pkg}", record initial week range.\n` +
        `2. Click "Next week" up to ${r.WeekScrollCount} time(s) (stopping if horizon disabled).\n` +
        `3. Click "Previous week" cleanly back to starting range.\n` +
        `4. Switch enabled days and confirm open slot chips reload with zero spinner hang.`,
      stepExp:
        `1. Week range updates cleanly on Next/Previous week transitions.\n` +
        `2. Disabled horizon stops cleanly without clicking disabled controls.\n` +
        `3. Previous week restores start range.\n` +
        `4. Day click loads HH:MM slot chips reliably.`,
    };
  }
  if (/hindi|telugu|locale|localiz|multilingual|script rendering|हिन्दी|తెలుగు/i.test(title)) {
    return {
      steps:
        `1. Open target screen ("${r.PatientType}") using persona "${name}" (${phone}).\n` +
        `2. Toggle language controls through "${r.Languages}".\n` +
        `3. Verify localized headings, localized buttons ("కొనసాగించు", Hindi/Telugu package labels), and modal titles.\n` +
        `4. Restore English and verify entered values ("${name}", "${r.Pincode}", "${phone}") persist intact.`,
      stepExp:
        `1. Initial screen renders cleanly.\n` +
        `2. Devanagari (Hindi) and Telugu scripts render without missing glyphs.\n` +
        `3. Navigation/Continue/Package buttons work seamlessly in Hindi & Telugu.\n` +
        `4. Restoring English keeps all entered form/session values intact.`,
    };
  }
  if (/viewport|responsive|375|320|768|1920|keyboard|tab|focus|accessibility/i.test(title)) {
    return {
      steps:
        `1. Apply viewport profile "${r.ViewportProfiles}" (or Tab loop x${r.TabCount}).\n` +
        `2. Open portal and verify headings, Patient cards, Continue CTA, and WhatsApp launcher.\n` +
        `3. Check zero horizontal overflow and keyboard focus order.\n` +
        `4. Restore default viewport (${r.ValidInputs}).`,
      stepExp:
        `1. Layout fits viewport cleanly without clipping.\n` +
        `2. Horizontal overflow stays within 0-2px tolerance.\n` +
        `3. Interactive controls receive visible keyboard focus.\n` +
        `4. Default desktop viewport restores cleanly.`,
    };
  }
  if (/chatbot|asha|query|faq|multi-clause/i.test(title)) {
    return {
      steps:
        `1. Open portal and launch "Talk to Asha" chatbot widget.\n` +
        `2. Confirm active WebSocket composer (or fail cleanly as Blocked Env if offline).\n` +
        `3. Submit "${r.UserMessage}" via "${r.SubmitMethod}" (followed by "${r.ValidInputs}" if multi-turn).\n` +
        `4. Verify Asha reply bubble renders cleanly with zero dropped turns.`,
      stepExp:
        `1. Asha widget drawer opens smoothly.\n` +
        `2. Active session accepts input without freeze.\n` +
        `3. Bot answers tier/doctor/symptom queries accurately.\n` +
        `4. Conversation state remains responsive.`,
    };
  }
  if (/whatsapp|launcher|deep link/i.test(title)) {
    return {
      steps:
        `1. Open portal and inspect floating WhatsApp button ("${r.TargetUrl}", target="${r.ExpectedTarget}").\n` +
        `2. Verify visible geometry and aria-label accessibility attributes.\n` +
        `3. Open helpline launcher popup/URL cleanly.\n` +
        `4. Verify main booking portal tab stays intact.`,
      stepExp:
        `1. Floating WhatsApp icon renders cleanly inside viewport.\n` +
        `2. Href points to "${r.TargetUrl}" with target="${r.ExpectedTarget}".\n` +
        `3. Popup launches WhatsApp gateway cleanly.\n` +
        `4. Portal session stays uninterrupted.`,
    };
  }
  if (/state-to-city|state.*city|cascad|back|home|reload|refresh|linked mobile|new-to-existing|double-click|idempotency/i.test(title)) {
    return {
      steps:
        `1. Navigate "${r.PatientType}" flow using persona "${name}" (${r.City}, ${r.State}, ${phone}).\n` +
        `2. Exercise Back / Home / Browser Reload / State-City cascade ("${r.ValidInputs}") or Linked Mobile CTA.\n` +
        `3. Verify city dropdown refreshes per selected state OR navigation cleanly resets uncommitted state.\n` +
        `4. Verify re-entering flow works with zero stale data.`,
      stepExp:
        `1. Target screen/controls respond predictably.\n` +
        `2. State-to-city cascade updates dependent options cleanly.\n` +
        `3. Reload/Home/Back restores clean root state without JS errors.\n` +
        `4. Linked mobile transitions smoothly into Existing modal.`,
    };
  }
  if (/negative|invalid|disabled|unregistered|duplicate|guardrail|xss|pincode|dob|whitespace|email|phone|blocked|boundary|empty/i.test(title)) {
    return {
      steps:
        `1. Open "${r.PatientType}" screen with baseline details (${name}, ${phone}, ${r.City}).\n` +
        `2. Test "${r.FieldName}" with invalid input(s) "${r.InvalidInputs}" vs valid input(s) "${r.ValidInputs}".\n` +
        `3. Verify Send OTP / Continue stays disabled OR inline/HTML5 validation rejects invalid entry (${r.ExpectedRule}).\n` +
        `4. Assert zero XSS execution and clean recovery on valid values.`,
      stepExp:
        `1. Screen loads baseline state cleanly.\n` +
        `2. Invalid input triggers "${r.ExpectedBehavior}" (${r.ExpectedRule}).\n` +
        `3. Valid secondary input triggers "${r.SecondaryExpectedBehavior}" (${r.SecondaryExpectedRule}).\n` +
        `4. Zero console/script errors and clean recovery.`,
    };
  }
  return {
    steps:
      `1. Open portal, select "${r.PatientType}", and fill/verify intake for "${name}" (${r.Email}, ${r.DOB}, ${r.City}, ${r.State} ${r.Pincode}, ${phone}).\n` +
      `2. Complete SMS OTP verification (${r.OTP}) and verify Consultations Packages (${r.CarePackage}).\n` +
      `3. Proceed to Date & Time calendar and confirm pre-assigned Podiatry doctor card.\n` +
      `4. Complete booking/lifecycle checks and capture verification screenshot.`,
    stepExp:
      `1. Intake form validates all mandatory fields accurately.\n` +
      `2. Send OTP enables and SMS OTP authenticates cleanly.\n` +
      `3. User enters Consultation Categories with "${r.CarePackage}" selectable.\n` +
      `4. Pre-assigned doctor "${r.Doctor}" displays consistently throughout.`,
  };
}

function enrichWebRow(r, sheetName, rowIndex) {
  const cleaned = cleanSilverInRow(r);
  const id = String(cleaned.TestCaseId || cleaned.Scenario || '').trim();
  const ov = PER_ROW_OVERRIDES[id] || {};
  const persona = assignWebPersona(id, rowIndex, cleaned);

  const merged = {
    ...cleaned,
    ...persona,
    ...ov,
    TestCaseId: id,
    Scenario: id,
    Doctor: 'KVNN.Santhosh Murthy',
    Month: cleaned.Month || 'December',
    AppointmentDate: cleaned.AppointmentDate || 'first',
  };

  // Fill clean consistent non-blank defaults across every operational column
  if (!String(merged.PatientType || '').trim()) merged.PatientType = 'Existing patient';
  if (!String(merged.CarePackage || '').trim()) merged.CarePackage = 'Silver';
  if (!String(merged.SecondaryCarePackage || '').trim()) merged.SecondaryCarePackage = 'Silver,Gold,Platinum';
  if (!String(merged.AllowedDays || '').trim()) {
    merged.AllowedDays = /silver/i.test(merged.CarePackage) && !/gold|platinum/i.test(merged.CarePackage)
      ? 'Tue,Thu'
      : 'Mon,Tue,Wed,Thu,Fri,Sat';
  }
  if (!String(merged.ExpectedSlotWindow || '').trim()) {
    merged.ExpectedSlotWindow = /silver/i.test(merged.CarePackage) && !/gold|platinum/i.test(merged.CarePackage)
      ? '9:00 AM - 1:00 PM'
      : '9:00 AM - 7:00 PM';
  }
  if (!String(merged.TimeSlot || '').trim()) merged.TimeSlot = 'first';
  if (!String(merged.Languages || '').trim()) merged.Languages = 'English';
  if (!String(merged.FieldName || '').trim()) merged.FieldName = 'General UI';
  if (merged.InvalidInputs === undefined || merged.InvalidInputs === null || merged.InvalidInputs === '') merged.InvalidInputs = 'None';
  if (!String(merged.ValidInputs || '').trim()) merged.ValidInputs = 'Standard Default';
  if (!String(merged.ExpectedRule || '').trim()) merged.ExpectedRule = normSilver(merged.ExpectedResult || 'UI & Functional Compliance');
  if (!String(merged.ExpectedBehavior || '').trim()) merged.ExpectedBehavior = 'ACCEPT';
  if (!String(merged.SecondaryExpectedRule || '').trim()) merged.SecondaryExpectedRule = 'No regression or stale state';
  if (!String(merged.SecondaryExpectedBehavior || '').trim()) merged.SecondaryExpectedBehavior = 'ACCEPT';
  if (!String(merged.ExpectedKeyword || '').trim()) merged.ExpectedKeyword = 'appointment';
  if (!String(merged.TargetUrl || '').trim()) merged.TargetUrl = 'https://awh-website-booking-form.vercel.app/';
  if (!String(merged.ExpectedTarget || '').trim()) merged.ExpectedTarget = '_self';
  if (!String(merged.UserMessage || '').trim()) merged.UserMessage = 'No chat prompt for UI test';
  if (!String(merged.SubmitMethod || '').trim()) merged.SubmitMethod = 'enter';
  if (merged.WeekScrollCount === undefined || merged.WeekScrollCount === '') merged.WeekScrollCount = 0;
  if (merged.TabCount === undefined || merged.TabCount === '') merged.TabCount = 0;
  if (!String(merged.ViewportProfiles || '').trim()) merged.ViewportProfiles = 'Default Desktop';

  const title = normSilver(String(merged.TestTitle || merged.Category || id).trim());
  merged.TestTitle = title;
  merged.TestScenario = title;

  const modMap = {
    WebsiteBooking: 'Canonical Web Regression Suite',
    E2E_Business_Flow: 'End-to-End Business Lifecycles',
    Existing_Patient: 'Existing Patient & Multi-Profile Booking',
    New_Patient: 'New Patient Onboarding & Intake',
    Scheduling_and_Smoke: 'Scheduling & Slot Policy Engine',
    Multilingual: 'Multilingual Localization (En / Hi / Te)',
    Advanced_Booking: 'Advanced Booking & State Transitions',
    Confirmation_Audit: 'Confirmation & Upcoming Card Audit',
    Portal_Navigation_UI: 'Portal Navigation, Responsive & Accessibility',
    Calendar_Edge_Cases: 'Calendar Boundaries & Tier Switching',
    Corner_Edge_Coverage: 'Input Boundaries, Security & Resilience',
  };

  merged.Channel = 'Website';
  merged.Module = modMap[sheetName] || cleaned.Module || 'Web Booking Portal';
  merged.Submodule = cleaned.Category || cleaned.Submodule || sheetName;
  merged.Preconditions = LIVE_OTP_IDS.has(id)
    ? `Portal open; mobile ${merged.MobileNumber} ready for manual SMS OTP (${merged.FullName}); clean session state.`
    : `Portal open on https://awh-website-booking-form.vercel.app/; synthetic test persona ${merged.FullName} (${merged.MobileNumber}).`;

  merged.TestData = buildWebTestData(merged);
  const { steps, stepExp } = buildWebSteps(merged);
  merged.DetailedExecutionSteps = normSilver(steps);
  merged.StepExpectedResults = normSilver(stepExp);
  merged.OverallExpectedResult = normSilver(merged.ExpectedResult || stepExp);
  merged.ExpectedResult = merged.OverallExpectedResult;

  merged.TestType =
    /negative|invalid|guardrail|blocked|disabled|unregistered|duplicate/i.test(title)
      ? 'Negative'
      : /xss|security/i.test(title)
      ? 'Security'
      : /boundary|edge|scroll|leap|pincode|dob|320px|375px/i.test(title)
      ? 'Boundary'
      : /hindi|telugu|locale|multilingual|localization/i.test(title)
      ? 'Localization'
      : /e2e|lifecycle/i.test(title)
      ? 'E2E'
      : /reschedule|cancel|switch|toggle|back/i.test(title)
      ? 'State Transition'
      : 'Positive';

  merged.Classification = merged.TestType;
  merged.AuditStatus = REDUNDANT_WEB_IDS.has(id)
    ? 'MERGE'
    : /silver|gold|platinum|confirm|guardrail|build 4/i.test(title)
    ? 'UPDATE'
    : 'KEEP';
  merged.MergedSourceIds = CONSOLIDATED_TRACEABILITY_MAP[id] || 'None (Unique Standalone)';
  merged.Priority = /e2e|otp|confirm|cancel|reschedule|silver|gold|platinum/i.test(title) ? 'P0 - Blocker' : 'P1 - Critical';

  return projectRow(merged, WEB_COLUMNS);
}

// 1. Update website_booking_testdata.xlsx
{
  const wb = XLSX.readFile(WEB_XLSX);
  wb.SheetNames = wb.SheetNames.filter(s => s !== 'Master_200_TestCases');
  delete wb.Sheets['Master_200_TestCases'];

  for (const sheetName of wb.SheetNames) {
    let rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
    if (sheetName === 'WebsiteBooking') {
      const rebuilt = [];
      const seen = new Set();
      for (const modSheet of wb.SheetNames) {
        if (modSheet === 'WebsiteBooking') continue;
        const mRows = XLSX.utils.sheet_to_json(wb.Sheets[modSheet], { defval: '' });
        for (const mr of mRows) {
          const id = String(mr.TestCaseId || mr.Scenario || '').trim();
          if (!id || seen.has(id) || REDUNDANT_WEB_IDS.has(id)) continue;
          seen.add(id);
          rebuilt.push(mr);
        }
      }
      rows = rebuilt.slice(0, 100);
    }
    const enriched = rows.map((r, idx) => enrichWebRow(r, sheetName, idx));
    wb.Sheets[sheetName] = XLSX.utils.json_to_sheet(enriched, { header: WEB_COLUMNS });
  }
  XLSX.writeFile(wb, WEB_XLSX);
  console.log(`Updated ${WEB_XLSX} -> WebsiteBooking: ${XLSX.utils.sheet_to_json(wb.Sheets['WebsiteBooking']).length} rows (${WEB_COLUMNS.length} cols)`);
}

// 2. Update chatbot_testdata.xlsx (54 rows, compact CHAT_COLUMNS)
const CHAT_OTP_IDS = new Set([
  'TC-CHAT-013', 'TC-CHAT-014', 'TC-CHAT-015', 'TC-CHAT-016', 'TC-CHAT-017', 'TC-CHAT-018', 'TC-CHAT-019', 'TC-CHAT-021', 'TC-CHAT-022',
  'TC-CHAT-049', 'TC-CHAT-050', 'TC-CHAT-051', 'TC-CHAT-052',
]);

{
  const wb = XLSX.readFile(CHAT_XLSX);
  const rows = XLSX.utils.sheet_to_json(wb.Sheets['Chatbot_Data'], { defval: '' }).slice(0, 54);
  const enrichedChat = rows.map((rawRow, idx) => {
    const r = cleanSilverInRow(rawRow);
    const id = String(r.TestCaseId || r.Scenario || '').trim();
    const persona = PERSONA_POOL[idx % PERSONA_POOL.length];

    r.Scenario = id;
    r.TestCaseId = id;
    r.FullName = CHAT_OTP_IDS.has(id) ? 'Gunasekher P' : persona.FullName;
    r.MobileNumber = CHAT_OTP_IDS.has(id) ? '9390406658' : persona.MobileNumber;
    if (!String(r.CarePackage || '').trim()) {
      r.CarePackage = idx % 3 === 0 ? 'Silver' : idx % 3 === 1 ? 'Gold' : 'Platinum';
    }
    if (id === 'TC-CHAT-010') r.Languages = 'हिन्दी,తెలుగు,English';
    else if (id === 'TC-CHAT-043') { r.Languages = 'हिन्दी'; r.ExpectedLocale = 'hindi'; }
    else if (id === 'TC-CHAT-044') { r.Languages = 'తెలుగు'; r.ExpectedLocale = 'telugu'; }
    else r.Languages = 'English';
    if (!String(r.ExpectedLocale || '').trim()) r.ExpectedLocale = 'english';

    if (id === 'TC-CHAT-011') r.SecondaryMessage = '   ';
    else if (id === 'TC-CHAT-012') r.SecondaryMessage = 'xyz_random_invalid_prompt';
    else if (id === 'TC-CHAT-045') { r.QuickActionButton = r.QuickActionButton || 'Our doctors'; r.SecondaryMessage = 'About hospital'; }
    else if (id === 'TC-CHAT-047') r.SecondaryMessage = '99999';
    else if (id === 'TC-CHAT-051') r.SecondaryMessage = 'diabetic foot care';
    else if (id === 'TC-CHAT-052') r.SecondaryMessage = 'Who is the consulting doctor?';
    else r.SecondaryMessage = r.SecondaryMessage || 'None';

    if (id === 'TC-CHAT-018' && !String(r.UserMessage || '').trim()) r.UserMessage = 'Reschedule my appointment';
    if (id === 'TC-CHAT-019' && !String(r.UserMessage || '').trim()) r.UserMessage = 'Cancel appointment';
    if (!String(r.QuickActionButton || '').trim()) r.QuickActionButton = 'Book appointment';
    if (!String(r.UserMessage || '').trim()) r.UserMessage = r.QuickActionButton;
    if (!String(r.ExpectedTitle || '').trim()) r.ExpectedTitle = 'Asha';
    if (!String(r.ExpectedSubtitle || '').trim()) r.ExpectedSubtitle = 'Care Companion';
    if (!String(r.ExpectedKeyword || '').trim()) r.ExpectedKeyword = 'asha|appointment|wound|clinic';
    r.ExpectedMinCount = id === 'TC-CHAT-002' ? 3 : 1;

    const buttonSubmitIds = new Set([
      'TC-CHAT-006', 'TC-CHAT-007', 'TC-CHAT-008', 'TC-CHAT-009',
      'TC-CHAT-023', 'TC-CHAT-024', 'TC-CHAT-025', 'TC-CHAT-026', 'TC-CHAT-027', 'TC-CHAT-028', 'TC-CHAT-029', 'TC-CHAT-030',
      'TC-CHAT-031', 'TC-CHAT-032', 'TC-CHAT-033', 'TC-CHAT-034', 'TC-CHAT-035', 'TC-CHAT-036', 'TC-CHAT-037', 'TC-CHAT-038',
      'TC-CHAT-039', 'TC-CHAT-040', 'TC-CHAT-041', 'TC-CHAT-042', 'TC-CHAT-046',
    ]);
    r.SubmitMethod = buttonSubmitIds.has(id) ? 'button' : 'enter';

    const title = String(r.TestTitle || r.Scenario || '').trim();
    r.TestScenario = title;
    r.Channel = 'Chatbot';
    r.Submodule = r.Category || 'Asha Conversational Agent';
    r.Preconditions =
      id === 'TC-CHAT-054'
        ? 'Portal open; Asha widget opened while backend chat WebSocket is unavailable or interrupted.'
        : 'Portal open; Asha AI Chatbot widget (.awh-widget) launched and WebSocket connected.';

    r.TestData = [
      `QuickAction=${r.QuickActionButton}`,
      `UserMessage="${r.UserMessage}"`,
      r.SecondaryMessage !== 'None' ? `SecondaryMessage="${r.SecondaryMessage}"` : '',
      `Patient=${r.FullName} (${r.MobileNumber})`,
      `Package=${r.CarePackage}`,
      `Locale=${r.ExpectedLocale}`,
      `Submit=${r.SubmitMethod}`,
      `ExpectedKeyword="${r.ExpectedKeyword}"`,
    ].filter(Boolean).join(' | ');

    let steps = '';
    let stepExp = '';
    if (r.InteractionType === 'BookingFlow' || /booking|otp|reschedule|cancel/i.test(title)) {
      steps =
        `1. Open "Talk to Asha" widget and verify active WebSocket composer.\n` +
        `2. Trigger "${r.UserMessage}" / "${r.QuickActionButton}" and submit mobile ${r.MobileNumber}.\n` +
        `3. Complete manual OTP, bind profile "${r.FullName}", and execute "${r.CarePackage}" / action step.\n` +
        `4. Verify reply contains "${r.ExpectedKeyword}".`;
      stepExp =
        `1. Asha drawer opens cleanly.\n` +
        `2. Bot prompts for OTP / patient verification.\n` +
        `3. Profile "${r.FullName}" binds cleanly.\n` +
        `4. Reply matches "${r.ExpectedResult || 'expected booking state'}".`;
    } else {
      steps =
        `1. Open "Talk to Asha" floating launcher and verify composer readiness.\n` +
        `2. Enter "${r.UserMessage}" (or click "${r.QuickActionButton}") via "${r.SubmitMethod}" for "${r.FullName}".\n` +
        `3. Inspect bot reply bubble (${r.ExpectedLocale}) for "${r.ExpectedKeyword}".`;
      stepExp =
        `1. Asha drawer is open.\n` +
        `2. Input submits or guardrails block invalid input cleanly.\n` +
        `3. Reply matches "${r.ExpectedResult || 'accurate clinic response'}".`;
    }
    r.DetailedExecutionSteps = steps;
    r.StepExpectedResults = stepExp;
    r.OverallExpectedResult = r.ExpectedResult || stepExp;
    r.ExpectedResult = r.OverallExpectedResult;
    r.TestType = /negative|xss|whitespace|unclear|disconnect/i.test(title)
      ? 'Negative'
      : /hindi|telugu|multilingual/i.test(title)
      ? 'Localization'
      : /booking|reschedule|cancel|otp/i.test(title)
      ? 'E2E'
      : 'Conversational';
    r.Classification = /negative|xss|whitespace|unclear|disconnect/i.test(title)
      ? 'Negative & Security'
      : /hindi|telugu|multilingual/i.test(title)
      ? 'Localization'
      : /booking|reschedule|cancel|otp/i.test(title)
      ? 'End-to-End'
      : 'Regression';
    r.AuditStatus = 'KEEP';
    r.Priority = /booking|auth|otp|reschedule|cancel/i.test(title) ? 'P0 - Blocker' : 'P1 - Critical';

    return projectRow(r, CHAT_COLUMNS);
  });

  for (const s of wb.SheetNames) wb.Sheets[s] = XLSX.utils.json_to_sheet(enrichedChat, { header: CHAT_COLUMNS });
  XLSX.writeFile(wb, CHAT_XLSX);
  console.log(`Updated ${CHAT_XLSX} -> ${enrichedChat.length} rows (${CHAT_COLUMNS.length} cols)`);
}

// 3. Update whatsapp_testdata.xlsx (46 rows, compact WA_COLUMNS)
const WA_REGISTERED_IDS = new Set([
  'TC-WA-010', 'TC-WA-011', 'TC-WA-012', 'TC-WA-013', 'TC-WA-016', 'TC-WA-017', 'TC-WA-018',
  'TC-WA-039', 'TC-WA-040', 'TC-WA-041', 'TC-WA-042', 'TC-WA-043',
]);

{
  const wb = XLSX.readFile(WA_XLSX);
  const rows = XLSX.utils.sheet_to_json(wb.Sheets['WhatsApp_Data'], { defval: '' }).slice(0, 46);
  const enrichedWa = rows.map((rawRow, idx) => {
    const r = cleanSilverInRow(rawRow);
    const id = String(r.TestCaseId || r.Scenario || '').trim();
    const persona = PERSONA_POOL[idx % PERSONA_POOL.length];

    r.Scenario = id;
    r.TestCaseId = id;
    r.PatientName = WA_REGISTERED_IDS.has(id) ? 'Gunasekher P' : persona.FullName;
    r.PatientPhone = WA_REGISTERED_IDS.has(id) ? '9390406658' : persona.MobileNumber;
    r.HelplinePhone = '16176444787';
    r.TargetUrl = 'https://wa.me/16176444787';
    r.ExpectedTarget = '_blank';
    r.ExpectedText = 'wa.me';
    r.MinDimension = Number(r.MinDimension) || 24;
    if (!String(r.WhatsAppWebUrl || '').trim()) r.WhatsAppWebUrl = 'https://web.whatsapp.com/';
    r.QrWaitSeconds = id === 'TC-WA-004' || id === 'TC-WA-027' ? 90 : 0;

    if (id === 'TC-WA-003') {
      r.ViewportProfiles = 'Desktop:1920x1080,Tablet:768x1024,Mobile:375x667';
      r.ValidInputs = '1280x720';
    } else if (id === 'TC-WA-025') {
      r.ViewportProfiles = 'SmallPhone:320x568,Mobile:375x667,Tablet:768x1024,Desktop:1920x1080';
      r.ValidInputs = '1280x720';
    } else {
      r.ViewportProfiles = 'Default Desktop';
      r.ValidInputs = '1280x720';
    }

    if (id === 'TC-WA-009' || id === 'TC-WA-044') r.ExpectedLocale = 'hindi';
    else if (id === 'TC-WA-019' || id === 'TC-WA-045') r.ExpectedLocale = 'telugu';
    else if (!String(r.ExpectedLocale || '').trim()) r.ExpectedLocale = 'english';

    if (id === 'TC-WA-021') r.PatientType = 'New patient';
    else if (id === 'TC-WA-026') r.PatientType = 'Existing patient';
    else r.PatientType = WA_REGISTERED_IDS.has(id) ? 'Existing patient' : 'WhatsApp Bot';

    if (id === 'TC-WA-023') r.Languages = 'हिन्दी,తెలుగు,English';
    else if (r.ExpectedLocale === 'hindi') r.Languages = 'हिन्दी';
    else if (r.ExpectedLocale === 'telugu') r.Languages = 'తెలుగు';
    else r.Languages = 'English';

    if (id === 'TC-WA-046') {
      r.SecondaryMessage = '🚫???invalid_cmd;;menu';
      r.RecoveryExpectedKeyword = 'menu|help|sorry|understand|book';
    } else {
      r.SecondaryMessage = 'None';
      r.RecoveryExpectedKeyword = 'menu|help';
    }

    if (!String(r.InboundMessage || '').trim()) r.InboundMessage = 'hi';
    if (!String(r.ExpectedResponseKeyword || '').trim()) r.ExpectedResponseKeyword = r.ExpectedText;
    r.SubmitMethod = String(r.SubmitMethod || '').trim() || 'enter';

    const title = String(r.TestTitle || r.Scenario || '').trim();
    const isPortal = String(r.InteractionType || '').includes('Portal') || String(r.InteractionType || '').includes('Gateway') || String(r.InteractionType || '').includes('Responsive');
    r.Channel = 'WhatsApp';
    r.Submodule = r.Category || 'WhatsApp Bot Agent';
    r.TestScenario = title;
    r.Preconditions = isPortal
      ? 'Portal open on https://awh-website-booking-form.vercel.app/; floating WhatsApp helpline button (wa.me/16176444787) visible.'
      : 'WhatsApp Web paired with +1 617 644 4787 helpline chat open (90s manual QR verification window provided on launch).';

    r.TestData = [
      `Helpline=${r.HelplinePhone}`,
      `TargetUrl=${r.TargetUrl}`,
      r.QrWaitSeconds > 0 ? `QrWaitSeconds=${r.QrWaitSeconds}` : '',
      r.ViewportProfiles !== 'Default Desktop' ? `Viewports=${r.ViewportProfiles}` : '',
      r.SecondaryMessage !== 'None' ? `SecondaryMessage="${r.SecondaryMessage}"` : '',
      `Inbound="${r.InboundMessage}"`,
      `Patient=${r.PatientName} (${r.PatientPhone})`,
      `Locale=${r.ExpectedLocale}`,
      `ExpectedKeyword="${r.ExpectedResponseKeyword}"`,
    ].filter(Boolean).join(' | ');

    r.DetailedExecutionSteps = isPortal
      ? id === 'TC-WA-004' || id === 'TC-WA-027'
        ? `1. Open WhatsApp Web route (${r.WhatsAppWebUrl}) for helpline +${r.HelplinePhone}.\n` +
          `2. Wait past splash screen until active chat or QR canvas renders.\n` +
          `3. Allow up to ${r.QrWaitSeconds}s for manual QR scan pairing verification so live turns execute cleanly.`
        : `1. Open AWH Hospital booking portal.\n` +
          `2. Inspect floating WhatsApp launcher (${r.TargetUrl}, viewport "${r.ViewportProfiles}").\n` +
          `3. Verify bounds/attributes/locale persistence or popup launch cleanly.`
      : `1. Open paired WhatsApp chat with +${r.HelplinePhone}.\n` +
        `2. Send "${r.InboundMessage}" via "${r.SubmitMethod}" for patient "${r.PatientName}" (${r.PatientPhone}).\n` +
        `3. Inspect incoming reply bubble/options (${r.ExpectedLocale}) for "${r.ExpectedResponseKeyword}".`;

    r.StepExpectedResults = isPortal
      ? `1. Portal / WhatsApp Web loads past splash screen cleanly.\n` +
        `2. Manual QR pairing wait completes or official helpline CTA opens cleanly.\n` +
        `3. Main portal tab stays responsive.`
      : `1. Helpline chat is active.\n` +
        `2. Bot processes "${r.InboundMessage}" cleanly.\n` +
        `3. Reply matches "${r.ExpectedResult || 'expected WhatsApp bot behavior'}".`;

    r.OverallExpectedResult = r.ExpectedResult || r.StepExpectedResults;
    r.ExpectedResult = r.OverallExpectedResult;
    r.TestType = /invalid|fallback|unclear|expired/i.test(title)
      ? 'Negative'
      : /hindi|telugu|language/i.test(title)
      ? 'Localization'
      : /book|reschedule|cancel|menu/i.test(title)
      ? 'E2E'
      : 'Conversational';
    r.Classification = /invalid|fallback|unclear|expired/i.test(title)
      ? 'Negative & Resilience'
      : /hindi|telugu|language/i.test(title)
      ? 'Localization'
      : /book|reschedule|cancel|menu/i.test(title)
      ? 'End-to-End'
      : 'Regression';
    r.AuditStatus = 'KEEP';
    r.Priority = /book|reschedule|cancel|menu/i.test(title) ? 'P0 - Blocker' : 'P1 - Critical';

    return projectRow(r, WA_COLUMNS);
  });

  for (const s of wb.SheetNames) wb.Sheets[s] = XLSX.utils.json_to_sheet(enrichedWa, { header: WA_COLUMNS });
  XLSX.writeFile(wb, WA_XLSX);
  console.log(`Updated ${WA_XLSX} -> ${enrichedWa.length} rows (${WA_COLUMNS.length} cols)`);
}
