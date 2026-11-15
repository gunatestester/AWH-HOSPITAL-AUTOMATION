const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

const REAL_PHONE = '9390406658';

// ============================================================================
// 1. WEBSITE TEST DATA (New Patient & Existing Patient)
// ============================================================================
const websiteHeaders = [
  'TestCaseId', 'Module', 'Feature', 'ScenarioDescription', 'TestType',
  'PatientType', 'FullName', 'Email', 'DOB', 'Gender', 'State', 'City',
  'Pincode', 'MobileNumber', 'CarePackage', 'ExpectedResult'
];

const websiteRows = [
  // New Patient Validations
  {
    TestCaseId: 'TC-NP-001',
    Module: 'Website Booking',
    Feature: 'Landing & Navigation',
    ScenarioDescription: 'Verify patient options and new patient intake form loading',
    TestType: 'Positive',
    PatientType: 'new',
    FullName: 'Ramesh Kumar',
    Email: 'ramesh.kumar@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '9845110001',
    CarePackage: 'Silver',
    ExpectedResult: 'New patient intake form displayed'
  },
  {
    TestCaseId: 'TC-NP-002-NAME-NUM',
    Module: 'Website Booking',
    Feature: 'Full Name Validation',
    ScenarioDescription: 'Disallow numbers/digits in Full Name',
    TestType: 'Negative',
    PatientType: 'new',
    FullName: '12345',
    Email: 'ramesh.kumar@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '9845110002',
    CarePackage: 'Silver',
    ExpectedResult: 'Full name error hint displayed or input rejected'
  },
  {
    TestCaseId: 'TC-NP-002-EMAIL',
    Module: 'Website Booking',
    Feature: 'Email Validation',
    ScenarioDescription: 'Validate standard email format (user@domain.com)',
    TestType: 'Negative',
    PatientType: 'new',
    FullName: 'Ramesh Kumar',
    Email: 'invalid-email',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '9845110007',
    CarePackage: 'Silver',
    ExpectedResult: 'Email format validation error displayed'
  },
  {
    TestCaseId: 'TC-NP-002-PHONE',
    Module: 'Website Booking',
    Feature: 'Mobile Number Validation',
    ScenarioDescription: 'Require exactly 10 digits or disable Send OTP',
    TestType: 'Boundary',
    PatientType: 'new',
    FullName: 'Ramesh Kumar',
    Email: 'ramesh.kumar@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '98765',
    CarePackage: 'Silver',
    ExpectedResult: 'Send OTP button disabled for short phone'
  },
  {
    TestCaseId: 'TC-NP-005-BOOKING',
    Module: 'Website Booking',
    Feature: 'New Patient Full Booking',
    ScenarioDescription: 'Complete new patient booking lifecycle with real OTP buffer',
    TestType: 'End-to-End',
    PatientType: 'new',
    FullName: 'Gunasekher P',
    Email: 'guna.np@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: REAL_PHONE,
    CarePackage: 'Platinum',
    ExpectedResult: 'Appointment confirmed successfully'
  },

  // Existing Patient Validations & Lifecycle (TC-EP-001 to TC-EP-016)
  {
    TestCaseId: 'TC-EP-001',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'Empty mobile number keeps Send OTP disabled',
    TestType: 'Boundary',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep01@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '',
    CarePackage: 'Platinum',
    ExpectedResult: 'Send OTP button disabled'
  },
  {
    TestCaseId: 'TC-EP-002',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'Single-digit mobile input ("9") keeps Send OTP disabled',
    TestType: 'Boundary',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep02@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '9',
    CarePackage: 'Platinum',
    ExpectedResult: 'Send OTP button disabled'
  },
  {
    TestCaseId: 'TC-EP-003',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: '5-digit mobile input ("98451") keeps Send OTP disabled',
    TestType: 'Boundary',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep03@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '98451',
    CarePackage: 'Platinum',
    ExpectedResult: 'Send OTP button disabled'
  },
  {
    TestCaseId: 'TC-EP-004',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: '9-digit boundary input ("984512345") keeps Send OTP disabled',
    TestType: 'Boundary',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep04@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '984512345',
    CarePackage: 'Platinum',
    ExpectedResult: 'Send OTP button disabled'
  },
  {
    TestCaseId: 'TC-EP-005',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'Special characters (!@#$%^&*()) sanitized or keep Send OTP disabled',
    TestType: 'Format',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep05@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '!@#$%^&*()',
    CarePackage: 'Platinum',
    ExpectedResult: 'Input sanitized or Send OTP disabled'
  },
  {
    TestCaseId: 'TC-EP-006',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'Alphabetic letters (abcdefghij) sanitized or keep Send OTP disabled',
    TestType: 'Format',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep06@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: 'abcdefghij',
    CarePackage: 'Platinum',
    ExpectedResult: 'Input sanitized or Send OTP disabled'
  },
  {
    TestCaseId: 'TC-EP-007',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'Mixed alphanumeric (9845abc123) sanitized or keeps Send OTP disabled',
    TestType: 'Format',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep07@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '9845abc123',
    CarePackage: 'Platinum',
    ExpectedResult: 'Non-digits filtered or Send OTP disabled'
  },
  {
    TestCaseId: 'TC-EP-008',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'Whitespace-only input keeps Send OTP disabled',
    TestType: 'Format',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep08@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '          ',
    CarePackage: 'Platinum',
    ExpectedResult: 'Send OTP button disabled'
  },
  {
    TestCaseId: 'TC-EP-009',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'All-zeros mobile number (0000000000) rejected or disabled',
    TestType: 'Boundary',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep09@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '0000000000',
    CarePackage: 'Platinum',
    ExpectedResult: 'Rejected or Send OTP disabled'
  },
  {
    TestCaseId: 'TC-EP-010',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'Invalid prefix number (1234567890) rejected or disabled',
    TestType: 'Boundary',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep10@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '1234567890',
    CarePackage: 'Platinum',
    ExpectedResult: 'Rejected or Send OTP disabled'
  },
  {
    TestCaseId: 'TC-EP-011',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'Unregistered mobile number (9845110001) triggers validation error',
    TestType: 'Account',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep11@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '9845110001',
    CarePackage: 'Platinum',
    ExpectedResult: 'Error displayed or modal retained'
  },
  {
    TestCaseId: 'TC-EP-012',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'Entering valid 10 digits enables Send OTP; clearing re-disables it',
    TestType: 'UI State',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep12@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: REAL_PHONE,
    CarePackage: 'Platinum',
    ExpectedResult: '10 digits enables Send OTP; clear disables it'
  },
  {
    TestCaseId: 'TC-EP-013',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'Dismissal via Close / Back button restores booking landing page',
    TestType: 'Modal Lifecycle',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep13@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '',
    CarePackage: 'Platinum',
    ExpectedResult: 'Modal closes, landing page restored'
  },
  {
    TestCaseId: 'TC-EP-014',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'Dismissal via keyboard Escape key restores booking landing page',
    TestType: 'Modal Lifecycle',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep14@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '',
    CarePackage: 'Platinum',
    ExpectedResult: 'Modal closes on Escape key'
  },
  {
    TestCaseId: 'TC-EP-015',
    Module: 'Website Booking',
    Feature: 'Existing Patient Modal',
    ScenarioDescription: 'Close modal, switch to New Patient option, verify intake form renders',
    TestType: 'Modal Lifecycle',
    PatientType: 'existing',
    FullName: 'Existing Patient',
    Email: 'ep15@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: '',
    CarePackage: 'Platinum',
    ExpectedResult: 'Switches cleanly to New Patient form'
  },
  {
    TestCaseId: 'TC-EP-016',
    Module: 'Website Booking',
    Feature: 'Existing Patient Master Lifecycle',
    ScenarioDescription: 'Full real patient booking with phone 9390406658, dynamic slot, reschedule & cancel (Zero doctor selection)',
    TestType: 'End-to-End Master',
    PatientType: 'existing',
    FullName: 'Guna',
    Email: 'guna.ep16@example.com',
    DOB: '15-05-1995',
    Gender: 'Male',
    State: 'Andhra Pradesh',
    City: 'Tirupati',
    Pincode: '517541',
    MobileNumber: REAL_PHONE,
    CarePackage: 'Platinum',
    ExpectedResult: 'Full booking, dynamic slot, reschedule and cancel confirmed'
  }
];

// Write Website Test Data
const wbWebsite = XLSX.utils.book_new();
const wsWebsite = XLSX.utils.json_to_sheet(websiteRows, { header: websiteHeaders });
XLSX.utils.book_append_sheet(wbWebsite, wsWebsite, 'WebsiteBooking');
const websiteXlsx = path.resolve(__dirname, '../sample/website_booking_testdata.xlsx');
XLSX.writeFile(wbWebsite, websiteXlsx);
fs.writeFileSync(path.resolve(__dirname, '../sample/website_booking_testdata.json'), JSON.stringify(websiteRows, null, 2), 'utf-8');
console.log(`✅ Generated ${websiteXlsx} & JSON (${websiteRows.length} rows)`);

// ============================================================================
// 2. CHATBOT TEST DATA (Asha AI Virtual Assistant)
// ============================================================================
const chatbotHeaders = [
  'TestCaseId', 'Module', 'Feature', 'InteractionType', 'UserMessage',
  'QuickActionButton', 'Language', 'ExpectedBotResponse', 'ExpectedResult'
];

const chatbotRows = [
  {
    TestCaseId: 'TC-CHAT-001',
    Module: 'Chatbot',
    Feature: 'Widget Header & Branding',
    InteractionType: 'Widget Launch',
    UserMessage: '',
    QuickActionButton: '',
    Language: 'English',
    ExpectedBotResponse: 'Namaste / Asha Care Companion greeting',
    ExpectedResult: 'FAB opens widget with title Asha and subtitle Care Companion'
  },
  {
    TestCaseId: 'TC-CHAT-002',
    Module: 'Chatbot',
    Feature: 'Suggested Quick Action',
    InteractionType: 'Click Bot Prompt',
    UserMessage: '',
    QuickActionButton: 'Our doctors',
    Language: 'English',
    ExpectedBotResponse: 'Specialist doctors and departments list',
    ExpectedResult: 'Bot generates doctor specialties reply inside chat bubble'
  },
  {
    TestCaseId: 'TC-CHAT-003',
    Module: 'Chatbot',
    Feature: 'Suggested Quick Action',
    InteractionType: 'Click Bot Prompt',
    UserMessage: '',
    QuickActionButton: 'About hospital',
    Language: 'English',
    ExpectedBotResponse: 'AWH Hospital overview and clinical services summary',
    ExpectedResult: 'Bot generates hospital overview reply inside chat bubble'
  },
  {
    TestCaseId: 'TC-CHAT-004',
    Module: 'Chatbot',
    Feature: 'In-Chat Booking Prompt',
    InteractionType: 'Click Bot Prompt (In-Widget)',
    UserMessage: '',
    QuickActionButton: 'Book appointment',
    Language: 'English',
    ExpectedBotResponse: 'Booking guidance and consultation triage in chat',
    ExpectedResult: 'Bot replies with booking guidance inside chat (Zero clicks on website)'
  },
  {
    TestCaseId: 'TC-CHAT-005',
    Module: 'Chatbot',
    Feature: 'Free-Text General Inquiry',
    InteractionType: 'Type & Enter',
    UserMessage: 'What are the visiting hours?',
    QuickActionButton: '',
    Language: 'English',
    ExpectedBotResponse: 'Visiting hours schedule and caregiver policy',
    ExpectedResult: 'Bot generates visiting hours reply inside chat'
  },
  {
    TestCaseId: 'TC-CHAT-006',
    Module: 'Chatbot',
    Feature: 'Free-Text Clinical Inquiry',
    InteractionType: 'Type & Send Button',
    UserMessage: 'Do you have cardiology services?',
    QuickActionButton: '',
    Language: 'English',
    ExpectedBotResponse: 'Cardiology specialty and diagnostic facilities overview',
    ExpectedResult: 'Bot generates cardiology clinical reply inside chat'
  },
  {
    TestCaseId: 'TC-CHAT-007',
    Module: 'Chatbot',
    Feature: 'Input Boundary Validation',
    InteractionType: 'Empty & Whitespace Input',
    UserMessage: '     ',
    QuickActionButton: '',
    Language: 'English',
    ExpectedBotResponse: 'Send button disabled / empty message blocked',
    ExpectedResult: 'Send button disabled; pure whitespace prevented'
  },
  {
    TestCaseId: 'TC-CHAT-008',
    Module: 'Chatbot',
    Feature: 'In-Widget Multilingual',
    InteractionType: 'Language Selector',
    UserMessage: '',
    QuickActionButton: '',
    Language: 'Hindi, Telugu, English',
    ExpectedBotResponse: 'Language toggle across Hindi, Telugu and English',
    ExpectedResult: 'Widget language updates without refreshing page'
  },
  {
    TestCaseId: 'TC-CHAT-009',
    Module: 'Chatbot',
    Feature: 'Widget Dismissal',
    InteractionType: 'Close Button & Escape',
    UserMessage: '',
    QuickActionButton: '',
    Language: 'English',
    ExpectedBotResponse: 'Drawer collapses cleanly',
    ExpectedResult: 'Widget closes cleanly on Close button and Escape key'
  }
];

// Write Chatbot Test Data
const wbChatbot = XLSX.utils.book_new();
const wsChatbot = XLSX.utils.json_to_sheet(chatbotRows, { header: chatbotHeaders });
XLSX.utils.book_append_sheet(wbChatbot, wsChatbot, 'Chatbot');
const chatbotXlsx = path.resolve(__dirname, '../sample/chatbot_testdata.xlsx');
XLSX.writeFile(wbChatbot, chatbotXlsx);
fs.writeFileSync(path.resolve(__dirname, '../sample/chatbot_testdata.json'), JSON.stringify(chatbotRows, null, 2), 'utf-8');
console.log(`✅ Generated ${chatbotXlsx} & JSON (${chatbotRows.length} rows)`);

// ============================================================================
// 3. WHATSAPP TEST DATA (Omnichannel UI Side & WhatsApp Bot API)
// ============================================================================
const whatsappHeaders = [
  'TestCaseId', 'Module', 'Feature', 'InteractionType', 'SenderPhone',
  'MessageType', 'ButtonReplyId', 'ListReplyId', 'Payload', 'ExpectedResult'
];

const whatsappUiRows = [
  // WhatsApp Conversational Chatbot UI & Portal Integration Tests
  {
    TestCaseId: 'TC-WA-001',
    Module: 'WhatsApp Chatbot UI',
    Feature: 'Profile & Header Inspection',
    InteractionType: 'Launch Chatbot',
    SenderPhone: REAL_PHONE,
    MessageType: 'header_verify',
    ButtonReplyId: '',
    ListReplyId: '',
    Payload: 'Verified Profile Check',
    ExpectedResult: 'Header displays AWH Hospital Concierge, verified badge, online status & helpline (+1 617 644 4787)'
  },
  {
    TestCaseId: 'TC-WA-002',
    Module: 'WhatsApp Chatbot UI',
    Feature: 'Interactive Button Reply',
    InteractionType: 'Clicks What Bot Requests',
    SenderPhone: REAL_PHONE,
    MessageType: 'interactive.button_reply',
    ButtonReplyId: 'btn_book_visit',
    ListReplyId: '',
    Payload: '📅 Book Visit button click',
    ExpectedResult: 'Patient clicks "Book Visit" -> Bot responds with department selection list'
  },
  {
    TestCaseId: 'TC-WA-003',
    Module: 'WhatsApp Chatbot UI',
    Feature: 'Interactive List Menu Selection',
    InteractionType: 'Clicks What Bot Requests',
    SenderPhone: REAL_PHONE,
    MessageType: 'interactive.list_reply',
    ButtonReplyId: '',
    ListReplyId: 'dept_cardiology',
    Payload: 'Cardiology (Heart Care) selection',
    ExpectedResult: 'Patient selects "Cardiology" -> Bot assigns Dr. KVNN Santhosh Murthy and displays available slot'
  },
  {
    TestCaseId: 'TC-WA-004',
    Module: 'WhatsApp Chatbot UI',
    Feature: 'Free-Text General Inquiry',
    InteractionType: 'Patient Types Message via Send Button',
    SenderPhone: REAL_PHONE,
    MessageType: 'text',
    ButtonReplyId: '',
    ListReplyId: '',
    Payload: 'What are the visiting hours?',
    ExpectedResult: 'Patient types question and clicks Send -> Bot replies with visiting hours schedule'
  },
  {
    TestCaseId: 'TC-WA-005',
    Module: 'WhatsApp Chatbot UI',
    Feature: 'Free-Text Clinical Inquiry',
    InteractionType: 'Patient Types Message via Enter Key',
    SenderPhone: REAL_PHONE,
    MessageType: 'text',
    ButtonReplyId: '',
    ListReplyId: '',
    Payload: 'Do you have cardiology services?',
    ExpectedResult: 'Patient types clinical question and presses Enter -> Bot replies with cardiology department overview'
  },
  {
    TestCaseId: 'TC-WA-006',
    Module: 'WhatsApp Chatbot UI',
    Feature: 'Interactive Appointment Confirmation',
    InteractionType: 'End-to-End Chat Booking',
    SenderPhone: REAL_PHONE,
    MessageType: 'flow_confirm',
    ButtonReplyId: 'confirm_booking',
    ListReplyId: '',
    Payload: '✅ Confirm Appointment button click',
    ExpectedResult: 'Appointment confirmed with Token ID, doctor name, and Care Package summary'
  },
  {
    TestCaseId: 'TC-WA-007',
    Module: 'WhatsApp UI Integration',
    Feature: 'Hospital Portal Floating Launcher',
    InteractionType: 'Portal Integration Check',
    SenderPhone: REAL_PHONE,
    MessageType: 'portal_link',
    ButtonReplyId: '',
    ListReplyId: '',
    Payload: 'https://wa.me/16176444787',
    ExpectedResult: 'Portal floating WhatsApp button links to wa.me/16176444787 with target _blank'
  }
];

const whatsappApiRows = [
  // WhatsApp Conversational Chatbot & API Backend Tests
  {
    TestCaseId: 'TC-WA-BOT-001',
    Module: 'WhatsApp Chatbot API',
    Feature: 'Free-Text Inbound Message',
    InteractionType: 'Patient Types Message',
    SenderPhone: REAL_PHONE,
    MessageType: 'text',
    ButtonReplyId: '',
    ListReplyId: '',
    Payload: 'Hello, I want to book an appointment at AWH Hospital.',
    ExpectedResult: 'Webhook acknowledges 200/204 and initiates conversation'
  },
  {
    TestCaseId: 'TC-WA-BOT-002',
    Module: 'WhatsApp Chatbot API',
    Feature: 'Interactive Button Click',
    InteractionType: 'Clicks What Bot Requests',
    SenderPhone: REAL_PHONE,
    MessageType: 'interactive.button_reply',
    ButtonReplyId: 'btn_book_visit',
    ListReplyId: '',
    Payload: 'Book Visit button click',
    ExpectedResult: 'Webhook processes button reply and transitions to booking flow'
  },
  {
    TestCaseId: 'TC-WA-BOT-003',
    Module: 'WhatsApp Chatbot API',
    Feature: 'Interactive Menu Selection',
    InteractionType: 'Clicks What Bot Requests',
    SenderPhone: REAL_PHONE,
    MessageType: 'interactive.list_reply',
    ButtonReplyId: '',
    ListReplyId: 'dept_cardiology',
    Payload: 'Cardiology (Heart Care) selection',
    ExpectedResult: 'Webhook processes specialty choice and prompts doctor slot'
  },
  {
    TestCaseId: 'TC-WA-BOT-004',
    Module: 'WhatsApp Chatbot API',
    Feature: 'Interactive WhatsApp Flow Screen',
    InteractionType: 'Submits Bot Request',
    SenderPhone: REAL_PHONE,
    MessageType: 'flow_exchange',
    ButtonReplyId: '',
    ListReplyId: '',
    Payload: 'Encrypted patient intake flow data',
    ExpectedResult: 'Flow exchange endpoint validates structured screen response'
  },
  {
    TestCaseId: 'TC-WA-BOT-005',
    Module: 'WhatsApp Chatbot API',
    Feature: 'AI Platform Conversational Brain',
    InteractionType: 'Direct AI Query',
    SenderPhone: REAL_PHONE,
    MessageType: 'ai_chat',
    ButtonReplyId: '',
    ListReplyId: '',
    Payload: 'Visiting hours and cardiology packages query',
    ExpectedResult: 'AI engine returns structured conversational reply payload'
  },
  {
    TestCaseId: 'TC-WA-BOT-006',
    Module: 'WhatsApp Chatbot API',
    Feature: 'Outbound Bot Message & History',
    InteractionType: 'Bot Dispatches Message',
    SenderPhone: REAL_PHONE,
    MessageType: 'text_outbound',
    ButtonReplyId: '',
    ListReplyId: '',
    Payload: 'Appointment confirmation dispatch to 9390406658',
    ExpectedResult: 'Outbound message status verified and message thread audited'
  }
];

const whatsappRows = [...whatsappUiRows, ...whatsappApiRows];

// Write WhatsApp Test Data
const wbWhatsapp = XLSX.utils.book_new();
const wsWhatsapp = XLSX.utils.json_to_sheet(whatsappRows, { header: whatsappHeaders });
XLSX.utils.book_append_sheet(wbWhatsapp, wsWhatsapp, 'WhatsApp');
const whatsappXlsx = path.resolve(__dirname, '../sample/whatsapp_testdata.xlsx');
XLSX.writeFile(wbWhatsapp, whatsappXlsx);
fs.writeFileSync(path.resolve(__dirname, '../sample/whatsapp_testdata.json'), JSON.stringify(whatsappRows, null, 2), 'utf-8');
console.log(`✅ Generated ${whatsappXlsx} & JSON (${whatsappRows.length} rows)`);

// ============================================================================
// 4. MULTI-SHEET MASTER WORKBOOK (sample/booking.xlsx with 3 Segregated Sheets)
// ============================================================================
const wbMaster = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wbMaster, wsWebsite, 'WebsiteBooking');
XLSX.utils.book_append_sheet(wbMaster, wsChatbot, 'Chatbot');
XLSX.utils.book_append_sheet(wbMaster, wsWhatsapp, 'WhatsApp');

// Consolidated sheet for backward compatibility
const allRows = [
  ...websiteRows.map(r => ({ ...r, Scenario: r.TestCaseId })),
  ...chatbotRows.map(r => ({ ...r, Scenario: r.TestCaseId })),
  ...whatsappRows.map(r => ({ ...r, Scenario: r.TestCaseId }))
];
const wsAll = XLSX.utils.json_to_sheet(allRows);
XLSX.utils.book_append_sheet(wbMaster, wsAll, 'BookingData');

const masterXlsx = path.resolve(__dirname, '../sample/booking.xlsx');
XLSX.writeFile(wbMaster, masterXlsx);
console.log(`✅ Generated multi-sheet master ${masterXlsx} (WebsiteBooking, Chatbot, WhatsApp, BookingData)`);

// Sync sample/booking.json
const masterJsonPath = path.resolve(__dirname, '../sample/booking.json');
let existingJson = {};
if (fs.existsSync(masterJsonPath)) {
  try {
    existingJson = JSON.parse(fs.readFileSync(masterJsonPath, 'utf-8'));
  } catch (e) {
    existingJson = {};
  }
}
existingJson.application = existingJson.application || {
  url: 'http://13.205.179.0',
  title: 'AWH Hospital',
  languages: {
    english: 'English',
    hindi: 'हिन्दी',
    telugu: 'తెలుగు'
  }
};
existingJson.records = allRows.map(r => ({
  Scenario: r.TestCaseId || r.Scenario,
  PatientType: r.PatientType || 'existing',
  FullName: r.FullName || 'Patient',
  Email: r.Email || 'patient@example.com',
  DOB: r.DOB || '15-05-1995',
  Gender: r.Gender || 'Male',
  State: r.State || 'Andhra Pradesh',
  City: r.City || 'Tirupati',
  Pincode: r.Pincode || '517541',
  MobileNumber: r.MobileNumber || r.SenderPhone || REAL_PHONE,
  OTP: r.OTP || '123456',
  Doctor: r.Doctor || 'Dr.KVNN.Santhosh Murthy',
  Month: r.Month || 'November',
  AppointmentDate: r.AppointmentDate || '15',
  TimeSlot: r.TimeSlot || 'first',
  CarePackage: r.CarePackage || 'Platinum',
  Category: r.Module || r.Category || '',
  TestTitle: r.ScenarioDescription || r.Feature || '',
  ExpectedResult: r.ExpectedResult || ''
}));
existingJson.websiteBooking = websiteRows;
existingJson.chatbot = chatbotRows;
existingJson.whatsapp = whatsappRows;

fs.writeFileSync(masterJsonPath, JSON.stringify(existingJson, null, 2), 'utf-8');
console.log(`✅ Synced master JSON ${masterJsonPath} with all segregated domains`);

// ============================================================================
// 5. SYNC TO SEGREGATED FOLDERS: sample/web and sample/api
// ============================================================================
const webDir = path.resolve(__dirname, '../sample/web');
const apiDir = path.resolve(__dirname, '../sample/api');
if (!fs.existsSync(webDir)) fs.mkdirSync(webDir, { recursive: true });
if (!fs.existsSync(apiDir)) fs.mkdirSync(apiDir, { recursive: true });

// Copy Web test data to sample/web/
XLSX.writeFile(wbWebsite, path.join(webDir, 'website_booking_testdata.xlsx'));
fs.writeFileSync(path.join(webDir, 'website_booking_testdata.json'), JSON.stringify(websiteRows, null, 2), 'utf-8');

XLSX.writeFile(wbChatbot, path.join(webDir, 'chatbot_testdata.xlsx'));
fs.writeFileSync(path.join(webDir, 'chatbot_testdata.json'), JSON.stringify(chatbotRows, null, 2), 'utf-8');

// Write WhatsApp UI test data to sample/web/
const wbWhatsappUi = XLSX.utils.book_new();
const wsWhatsappUi = XLSX.utils.json_to_sheet(whatsappUiRows, { header: whatsappHeaders });
XLSX.utils.book_append_sheet(wbWhatsappUi, wsWhatsappUi, 'WhatsAppUI');
XLSX.writeFile(wbWhatsappUi, path.join(webDir, 'whatsapp_testdata.xlsx'));
fs.writeFileSync(path.join(webDir, 'whatsapp_testdata.json'), JSON.stringify(whatsappUiRows, null, 2), 'utf-8');

XLSX.writeFile(wbMaster, path.join(webDir, 'booking.xlsx'));
fs.writeFileSync(path.join(webDir, 'booking.json'), JSON.stringify(existingJson, null, 2), 'utf-8');

// Write WhatsApp API test data to sample/api/
const wbWhatsappApi = XLSX.utils.book_new();
const wsWhatsappApi = XLSX.utils.json_to_sheet(whatsappApiRows, { header: whatsappHeaders });
XLSX.utils.book_append_sheet(wbWhatsappApi, wsWhatsappApi, 'WhatsAppAPI');
XLSX.writeFile(wbWhatsappApi, path.join(apiDir, 'whatsapp_testdata.xlsx'));
fs.writeFileSync(path.join(apiDir, 'whatsapp_testdata.json'), JSON.stringify(whatsappApiRows, null, 2), 'utf-8');

console.log(`✅ Successfully mirrored all segregated datasets to sample/web/ and sample/api/`);


