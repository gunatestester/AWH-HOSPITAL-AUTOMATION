/**
 * @file send-email-report.js
 * @description
 * Executive Post-Execution HTML Email Notification & Microsoft Word (.docx) Defect Report Generator
 * for AWH Hospital Test Automation.
 *
 * Implements the exact corporate QA Defect Report document standard:
 * - Cover / Summary Page with Build Title, Subtitle, Reported Timestamp (IST), and Area Defect Summary Table.
 * - Detailed Test Cases Execution Breakdown table listing every individual loop and workflow scenario.
 * - Suite-by-Suite performance breakdown (Smoke Test Suite, New Patient Suite, Existing Patient Suite, WhatsApp Support Suite, Asha AI Chatbot Suite).
 * - Clear PageBreaks separating the Summary Page and each Defect Ticket.
 * - Visible solid grid borders (size: 6, color: #8EA9DB / #1B365D) and cell padding (120-160 dxa).
 * - Standard 2-column Attribute Tables (Build, Module, Sub Module, Feature, Priority, Severity, Status, Reported Date & IST Time, Assigned To).
 * - Clean human-readable QA sections: Issue Description, Steps to Reproduce (numbered), Expected Result, Actual Result, Test Data (bullets), Testing Evidence.
 * - Embedded High-Resolution Failure Screenshots (SS) under Testing Evidence.
 * - Word Document Header/Footer with Page Numbering ("Defect Report | Page X").
 * - Outlook & Gmail hardened HTML email with inline CID screenshots and attached Word (.docx) report.
 */

const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const XLSX = require('xlsx');
const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  ImageRun,
  HeadingLevel,
  AlignmentType,
  WidthType,
  BorderStyle,
  Header,
  Footer,
  PageNumber,
  PageBreak
} = require('docx');
require('dotenv').config();

/**
 * Formats duration in milliseconds to human-readable string (e.g. "1m 24s" or "850ms").
 *
 * @param {number} ms - Duration in milliseconds.
 * @returns {string} Formatted duration string.
 */
function formatDuration(ms) {
  if (!ms || isNaN(ms)) return '0s';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  if (totalSeconds > 0) {
    return `${(ms / 1000).toFixed(1)}s`;
  }
  return `${ms}ms`;
}

/**
 * Formats a Date instance to standard document format: DD-MMM-YYYY (e.g. 10-Oct-2026).
 *
 * @param {Date} date - Date instance to format.
 * @returns {string} Formatted date string.
 */
function formatReportDate(date) {
  try {
    const d = date instanceof Date ? date : new Date(date);
    const day = String(d.getDate()).padStart(2, '0');
    const month = d.toLocaleString('en-US', { month: 'short' });
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch {
    return '11-Nov-2026';
  }
}

/**
 * Formats a Date instance to full readable time string with exact IST timestamp.
 * (e.g. 11-Nov-2026, 09:30:00 AM IST).
 *
 * @param {Date|string|number} date - Date instance to format.
 * @returns {string} Formatted date time string in IST.
 */
function formatDateTimeIST(date) {
  try {
    const d = date instanceof Date ? date : new Date(date || Date.now());
    if (isNaN(d.getTime())) return '11-Nov-2026, 09:30:00 AM IST';
    const day = String(d.getDate()).padStart(2, '0');
    const month = d.toLocaleString('en-US', { month: 'short' });
    const year = d.getFullYear();

    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const hoursStr = String(hours).padStart(2, '0');

    return `${day}-${month}-${year}, ${hoursStr}:${minutes}:${seconds} ${ampm} IST`;
  } catch {
    return new Date().toISOString() + ' IST';
  }
}

/**
 * Normalizes raw Playwright suite/file titles into executive category names.
 *
 * @param {string} rawSuite - Raw suite name from Playwright runner.
 * @param {string} [filePath] - Optional file path for additional context.
 * @returns {string} Clean, executive-ready suite name.
 */
function cleanSuiteName(rawSuite, filePath = '') {
  const combined = ((rawSuite || '') + ' ' + (filePath || '')).toLowerCase();
  if (combined.includes('01-health-and-auth-flow') || combined.includes('flow 01')) {
    return 'Flow 01 - Health & Authentication Verification';
  }
  if (combined.includes('02-portal-public-booking-api') || combined.includes('flow 02')) {
    return 'Flow 02 - Public Booking Portal API Suite';
  }
  if (combined.includes('03-hms-master-catalog-api') || combined.includes('flow 03')) {
    return 'Flow 03 - HMS Master Catalog & Scheduling API';
  }
  if (combined.includes('04-hms-patient-booking-workflow') || combined.includes('flow 04')) {
    return 'Flow 04 - HMS Patient & Chained Booking Workflow API';
  }
  if (combined.includes('05-hms-admin-governance-api') || combined.includes('flow 05')) {
    return 'Flow 05 - HMS Admin, RBAC, Governance & Analytics API';
  }
  if (combined.includes('06-hms-negative-security-boundary') || combined.includes('flow 06')) {
    return 'Flow 06 - HMS Negative, Security, Boundary & SLA Suite';
  }
  if (combined.includes('07-whatsapp-cloud-webhooks-api') || combined.includes('flow 07')) {
    return 'Flow 07 - WhatsApp Cloud Webhooks, Bots & Messaging API';
  }
  if (combined.includes('08-orch-ai-voice-agents-api') || combined.includes('flow 08')) {
    return 'Flow 08 - ORCH AI, RAG, Voice, Telephony & Conversational Agents';
  }
  if (combined.includes('08-advanced') || combined.includes('advanced real-world booking') || combined.includes('tc-adv')) {
    return 'Advanced Booking Scenarios Suite';
  }
  if (combined.includes('09-appointment') || combined.includes('confirmation deep-audit') || combined.includes('tc-conf')) {
    return 'Appointment Confirmation Audit Suite';
  }
  if (combined.includes('10-portal') || combined.includes('portal navigation') || combined.includes('tc-ui')) {
    return 'Portal Navigation & Responsive UI Suite';
  }
  if (combined.includes('11-multi-package') || combined.includes('calendar edge') || combined.includes('tc-edge')) {
    return 'Multi-Package Calendar Edge Cases Suite';
  }
  if (combined.includes('12-corner') || combined.includes('every-corner') || combined.includes('tc-corner')) {
    return 'Every-Corner Deep Edge Coverage Suite';
  }
  if (combined.includes('e2e-business') || combined.includes('01-e2e') || combined.includes('15-step')) {
    return 'Master E2E Business Flow Suite';
  }
  if (combined.includes('existing-patient') || combined.includes('existing patient') || combined.includes('02-existing') || combined.includes('existing_patient')) {
    return 'Existing Patient Suite';
  }
  if (combined.includes('new-patient') || combined.includes('new patient') || combined.includes('03-new') || combined.includes('new_patient')) {
    return 'New Patient Suite';
  }
  if (combined.includes('scheduling') || combined.includes('04-scheduling') || combined.includes('reschedule') || combined.includes('cancellation')) {
    return 'Scheduling & Rescheduling Lifecycle Suite';
  }
  if (combined.includes('multilingual') || combined.includes('05-multilingual') || combined.includes('localization')) {
    return 'Multilingual Localization Suite';
  }
  if (combined.includes('13-chatbot') || combined.includes('chatbot') || combined.includes('06-chatbot') || combined.includes('asha')) {
    return 'Asha AI Chatbot Suite';
  }
  if (combined.includes('14-whatsapp') || combined.includes('whatsapp') || combined.includes('07-whatsapp')) {
    return combined.includes('api') ? 'WhatsApp Integration API Suite' : 'WhatsApp Web Support Suite';
  }
  if (combined.includes('hms-complete') || combined.includes('03-hms-complete')) {
    return 'HMS Complete Endpoints API Suite';
  }
  if (combined.includes('website-form-api') || combined.includes('01-website-form')) {
    return 'Website Form API Suite';
  }
  if (combined.includes('hms-admin') || combined.includes('governance')) {
    return 'HMS Admin Governance API Suite';
  }
  if (combined.includes('orch-ai-voice') || combined.includes('02-orch-ai')) {
    return 'Orchestration AI Voice API Suite';
  }
  if (combined.includes('whatsapp-chatbot') || combined.includes('03-whatsapp-chatbot')) {
    return 'WhatsApp Conversational Bot API Suite';
  }
  if (combined.includes('smoke') || combined.includes('01-smoke')) {
    return 'Smoke Test Suite';
  }
  return rawSuite ? rawSuite.replace(/^AWH Hospital\s*-\s*/i, '').trim() : 'E2E Booking Suite';
}

/**
 * Returns suite metadata including display badge color and icon.
 *
 * @param {string} suiteName - Normalized suite name.
 * @returns {object} Badge styling metadata.
 */
function getSuiteBadgeStyle(suiteName) {
  const s = (suiteName || '').toLowerCase();
  if (s.includes('smoke')) {
    return { icon: '⚡', color: '#6D28D9', bg: '#EDE9FE', border: '#C4B5FD', label: 'Smoke Suite' };
  }
  if (s.includes('new patient')) {
    return { icon: '👤', color: '#1D4ED8', bg: '#DBEAFE', border: '#93C5FD', label: 'New Patient' };
  }
  if (s.includes('existing')) {
    return { icon: '🔄', color: '#0F766E', bg: '#CCFBF1', border: '#5EEAD4', label: 'Existing Patient' };
  }
  if (s.includes('whatsapp')) {
    return { icon: '💬', color: '#15803D', bg: '#DCFCE7', border: '#86EFAC', label: 'WhatsApp' };
  }
  if (s.includes('chatbot') || s.includes('asha')) {
    return { icon: '🤖', color: '#B45309', bg: '#FEF3C7', border: '#FCD34D', label: 'Asha Chatbot' };
  }
  if (s.includes('advanced') || s.includes('edge') || s.includes('corner') || s.includes('scheduling') || s.includes('confirmation')) {
    return { icon: '📅', color: '#4338CA', bg: '#E0E7FF', border: '#A5B4FC', label: 'Scheduling & Booking' };
  }
  if (s.includes('multilingual') || s.includes('navigation') || s.includes('portal')) {
    return { icon: '🌐', color: '#0E7490', bg: '#CFFAFE', border: '#67E8F9', label: 'Portal UI & Locale' };
  }
  if (s.includes('api')) {
    return { icon: '🔌', color: '#0369A1', bg: '#E0F2FE', border: '#7DD3FC', label: 'Backend API' };
  }
  return { icon: '📋', color: '#374151', bg: '#F3F4F6', border: '#D1D5DB', label: suiteName };
}

/**
 * Formats Playwright step title into clean human QA steps (removing raw noisy tokens).
 *
 * @param {string} rawTitle - Raw step title from Playwright.
 * @returns {string} Clean human-readable step title.
 */
function cleanStepTitle(rawTitle) {
  if (!rawTitle) return '';
  return rawTitle
    .replace(/^▶\s*/, '')
    .replace(/^STEP:\s*/i, '')
    .replace(/\s*\(.*?ms\)/g, '')
    .trim();
}

let _cachedWebScenarioMap = null;
let _cachedApiScenarioMap = null;
function loadExcelScenarioMap(isApiReport = false) {
  if (isApiReport && _cachedApiScenarioMap) return _cachedApiScenarioMap;
  if (!isApiReport && _cachedWebScenarioMap) return _cachedWebScenarioMap;
  const map = {};
  const candidates = isApiReport
    ? [
        path.join(__dirname, '..', 'sample', 'api', 'hms_api_testdata.xlsx'),
        path.join(__dirname, '..', 'sample', 'api', 'whatsapp_api_testdata.xlsx')
      ]
    : [
        path.join(__dirname, '..', 'sample', 'web', 'website_booking_testdata.xlsx'),
        path.join(__dirname, '..', 'sample', 'web', 'chatbot_testdata.xlsx'),
        path.join(__dirname, '..', 'sample', 'web', 'whatsapp_testdata.xlsx')
      ];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const wb = XLSX.readFile(filePath);
      for (const sheetName of wb.SheetNames) {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName]);
        for (const r of rows) {
          const idCandidates = [
            String(r.TestCaseId || r.Scenario || r['TC ID'] || '').trim().toUpperCase(),
            String(r.EndpointKey || '').trim().toUpperCase()
          ].filter(Boolean);
          for (const id of idCandidates) {
            if (!map[id]) {
              map[id] = r;
            }
          }
        }
      }
    } catch (e) {}
  }
  if (isApiReport) _cachedApiScenarioMap = map;
  else _cachedWebScenarioMap = map;
  return map;
}

/**
 * Extracts genuine high-level Playwright `test.step` execution trace records recursively.
 * Skips internal POM micro-actions ("Entering ", "Clicking ", etc.) and framework hooks.
 */
function extractRealTestSteps(rawSteps, acc = []) {
  if (!Array.isArray(rawSteps)) return acc;
  const pomMicroPrefix =
    /^(Checking |Ensuring |Opening |Switching |Reading |Verifying |Blurring |Pressing |Closing |Entering |Clicking |Selecting |Waiting |Navigating |Hovering |Clearing |Focusing |Typing |Submitting )/i;
  for (const s of rawSteps) {
    const title = cleanStepTitle(s.title || '');
    const isHookOrLowLevel = /^(Before Hooks|After Hooks|fixture:|pw:api)/i.test(title) || pomMicroPrefix.test(title);
    if (title && !isHookOrLowLevel && (s.category === 'test.step' || !s.category)) {
      acc.push({
        title,
        duration: s.duration || 0,
        failed: Boolean(s.error)
      });
    } else if (Array.isArray(s.steps) && s.steps.length > 0 && isHookOrLowLevel) {
      extractRealTestSteps(s.steps, acc);
    }
  }
  return acc;
}

/**
 * Formats actual executed reproduction steps cleanly (never injects fake hardcoded steps).
 *
 * @param {string} specTitle - Test scenario title
 * @param {string} currentSuiteTitle - Test suite module title
 * @param {Array} realSteps - Actual executed step traces from Playwright
 * @returns {Array} Clean formatted step list with status
 */
function generateClearReproductionSteps(specTitle, currentSuiteTitle, realSteps) {
  if (Array.isArray(realSteps) && realSteps.length > 0) {
    return realSteps;
  }
  return [
    {
      title: `Execute test case "${cleanStepTitle(specTitle)}" under suite "${currentSuiteTitle || 'QA Suite'}"`,
      duration: 0,
      failed: true
    }
  ];
}

/**
 * Extracts all execution artifacts (screenshot, video, trace) for a test scenario.
 * Searches both Playwright test result attachments and the test-results/ directory.
 *
 * @param {object} spec - Playwright spec object.
 * @param {object} testItem - Playwright test item.
 * @param {object} lastResult - Latest result record for testItem.
 * @param {string} scenarioId - Normalized Scenario ID (e.g. "TC-001", "CHAT-002").
 * @returns {{ screenshotPath: string|null, videoPath: string|null, tracePath: string|null }}
 */
function extractTestArtifacts(spec, testItem, lastResult, scenarioId, isFailedTest = false) {
  let screenshotPath = null;
  let videoPath = null;
  let tracePath = null;

  // 1. Check lastResult.attachments belonging to this test execution first
  if (lastResult.attachments && Array.isArray(lastResult.attachments)) {
    const pngAttachments = [];
    for (const a of lastResult.attachments) {
      if (!a.path || !fs.existsSync(a.path)) continue;
      const lowerName = (a.name || '').toLowerCase();
      const lowerType = (a.contentType || '').toLowerCase();
      const lowerPath = a.path.toLowerCase();

      if (lowerName.includes('screenshot') || lowerType.includes('image/png') || lowerPath.endsWith('.png')) {
        pngAttachments.push({ name: lowerName, path: a.path, isFailedImg: /test-failed/i.test(lowerPath) || lowerName === 'screenshot' });
      }
      if (!videoPath && (lowerName.includes('video') || lowerType.includes('video') || lowerPath.endsWith('.webm') || lowerPath.endsWith('.mp4'))) {
        videoPath = a.path;
      }
      if (!tracePath && (lowerName.includes('trace') || lowerPath.endsWith('trace.zip') || lowerPath.endsWith('.zip'))) {
        tracePath = a.path;
      }
    }

    if (pngAttachments.length > 0) {
      if (isFailedTest) {
        const defectTagged = pngAttachments.find(p => /defect|bug|violation|mismatch|policy/i.test(p.name));
        const failedCapture = pngAttachments.find(p => p.isFailedImg);
        screenshotPath = (defectTagged || failedCapture || pngAttachments[pngAttachments.length - 1]).path;
      } else {
        screenshotPath = pngAttachments[pngAttachments.length - 1].path;
      }
    }
  }

  // 2. Scan test-results directory if any artifact is still missing
  const testResultsDir = path.join(__dirname, '..', 'test-results');
  if (fs.existsSync(testResultsDir) && (!screenshotPath || !videoPath || !tracePath)) {
    try {
      const specBaseName = spec.file ? path.basename(spec.file, '.spec.ts').toLowerCase().replace(/[^a-z0-9]/g, '') : '';
      const scenarioClean = (scenarioId || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const titleClean = (spec.title || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const titleWords = (spec.title || '').toLowerCase().replace(/[^a-z0-9]/g, ' ').split(/\s+/).filter(w => w.length >= 4);

      // Collect subdirectories sorted by last modified descending
      const dirs = fs.readdirSync(testResultsDir)
        .map(d => {
          const full = path.join(testResultsDir, d);
          try {
            const stat = fs.statSync(full);
            return stat.isDirectory() ? { name: d, path: full, mtime: stat.mtimeMs } : null;
          } catch {
            return null;
          }
        })
        .filter(Boolean)
        .sort((a, b) => b.mtime - a.mtime);

      // Score candidates to find the best matching directory
      let bestDir = null;
      let highestScore = 0;

      for (const d of dirs) {
        const dClean = d.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        let score = 0;
        if (scenarioClean && dClean.includes(scenarioClean)) score += 60;
        if (specBaseName && dClean.includes(specBaseName)) score += 25;
        if (titleClean && (dClean.includes(titleClean.substring(0, 20)) || titleClean.includes(dClean.substring(0, 20)))) score += 20;
        for (const w of titleWords) {
          if (dClean.includes(w)) score += 5;
        }

        if (score > highestScore) {
          highestScore = score;
          bestDir = d;
        }
      }

      if (bestDir && highestScore > 0) {
        const files = fs.readdirSync(bestDir.path);
        if (!screenshotPath) {
          const failCandidate = path.join(bestDir.path, 'test-failed-1.png');
          const finishCandidate = path.join(bestDir.path, 'test-finished-1.png');
          const anyPng = files.find(f => f.endsWith('.png'));
          if (fs.existsSync(failCandidate)) screenshotPath = failCandidate;
          else if (fs.existsSync(finishCandidate)) screenshotPath = finishCandidate;
          else if (anyPng) screenshotPath = path.join(bestDir.path, anyPng);
        }
        if (!videoPath) {
          const webmFile = files.find(f => f.endsWith('.webm') || f.endsWith('.mp4'));
          if (webmFile) videoPath = path.join(bestDir.path, webmFile);
        }
        if (!tracePath) {
          const zipFile = files.find(f => f.endsWith('trace.zip') || f.endsWith('.zip'));
          if (zipFile) tracePath = path.join(bestDir.path, zipFile);
        }
      }
    } catch (scanErr) {
      // Non-fatal scanning fallback
    }
  }

  return { screenshotPath, videoPath, tracePath };
}

/**
 * Recursively parses Playwright suites and specs from test-results.json.
 * Unpacks structured test.step executions into individual test case records so every format loop,
 * mandatory field check, and package workflow is reported as an individual test case.
 *
 * @param {object} pwData - Root JSON data from test-results.json.
 * @returns {object} Extracted statistics, suite summaries, spec breakdown list, defect cards, and time metrics.
 */
function parseTestResults(pwData, isApiReport = false) {
  const testCaseStats = { total: 0, passed: 0, failed: 0, blocked: 0, error: 0, skipped: 0, duration: 0 };
  const stepStats = { total: 0, passed: 0, failed: 0, skipped: 0, duration: 0 };
  const stats = testCaseStats; // Primary executive stats point strictly to Test Case counts
  const testList = [];
  const defects = [];
  const suiteMap = {};
  let bugCounter = 1;

  let startTime = null;
  if (pwData.stats && pwData.stats.startTime) {
    startTime = new Date(pwData.stats.startTime);
  } else {
    startTime = new Date(Date.now() - (pwData.stats?.duration || 15000));
  }
  const totalDurationMs = pwData.stats?.duration || 0;
  const endTime = new Date(startTime.getTime() + totalDurationMs);

  function countAllSteps(steps) {
    if (!steps || !Array.isArray(steps)) return;
    for (const s of steps) {
      stepStats.total++;
      stepStats.duration += (s.duration || 0);
      if (s.error) {
        stepStats.failed++;
      } else {
        stepStats.passed++;
      }
      if (s.steps && s.steps.length > 0) {
        countAllSteps(s.steps);
      }
    }
  }

  function traverseSuite(suite, parentTitle = '', filePath = '') {
    const rawSuite = suite.title || parentTitle || 'General';
    const currentFilePath = suite.file || filePath || '';
    const currentSuiteTitle = cleanSuiteName(rawSuite, currentFilePath);

    if (!suiteMap[currentSuiteTitle]) {
      suiteMap[currentSuiteTitle] = {
        name: currentSuiteTitle,
        total: 0,
        passed: 0,
        failed: 0,
        skipped: 0,
        duration: 0,
        tests: []
      };
    }

    if (suite.specs && Array.isArray(suite.specs)) {
      suite.specs.forEach(spec => {
        if (spec.tests && Array.isArray(spec.tests)) {
          spec.tests.forEach(testItem => {
            const results = testItem.results || [];
            const lastResult = results[results.length - 1] || {};
            const duration = lastResult.duration || 0;

            // Count execution steps cleanly (real test.step entries only, matching console)
            const realSteps = extractRealTestSteps(lastResult.steps || []);
            realSteps.forEach(rs => {
              stepStats.total++;
              stepStats.duration += rs.duration || 0;
              if (rs.failed) stepStats.failed++;
              else stepStats.passed++;
            });

            const match = spec.title.match(/(?:\[|^|\s)((?:TC|SM|EP|NP|SCHED|ML|WA|CHAT|HMS|ORCH)-[A-Z0-9-]+)(?:\]|:|\s|$)/i);
            const scenarioId = match ? match[1].toUpperCase() : `TC-${String(testCaseStats.total + 1).padStart(3, '0')}`;

            const isSkipped = testItem.status === 'skipped' || lastResult.status === 'skipped';
            const hasErrors = !isSkipped && ((lastResult.errors && lastResult.errors.length > 0) || !!lastResult.error || testItem.status === 'unexpected' || lastResult.status === 'failed' || lastResult.status === 'timedOut');

            // Extract all execution artifacts (screenshot, video, trace) for this test
            const artifacts = extractTestArtifacts(spec, testItem, lastResult, scenarioId, hasErrors);
            const screenshotPath = artifacts.screenshotPath;
            const videoPath = artifacts.videoPath;
            const tracePath = artifacts.tracePath;

            // Test Case Level Accounting
            testCaseStats.total++;
            suiteMap[currentSuiteTitle].total++;
            testCaseStats.duration += duration;
            suiteMap[currentSuiteTitle].duration += duration;

            let status = 'passed';
            if (isSkipped) {
              status = 'skipped';
              testCaseStats.skipped++;
              suiteMap[currentSuiteTitle].skipped++;
            } else if (!hasErrors) {
              status = 'passed';
              testCaseStats.passed++;
              suiteMap[currentSuiteTitle].passed++;
            } else {
              suiteMap[currentSuiteTitle].failed++;

              const errorMsg = (lastResult.error && lastResult.error.message)
                ? lastResult.error.message
                : ((lastResult.errors && lastResult.errors[0]?.message) || 'Test assertion or timeout failure');

              const cleanError = errorMsg.split('\n')[0].replace(/\u001b\[\d+m/g, '').trim();

              // Strictly separate Blocked (Env/Network/OTP/Bot-Silence) vs Automation Error (Locator/Timeout) vs Real Application Defect
              let failureClassification = 'Application Defect';
              if (/EACCES|ENOTFOUND|ECONNREFUSED|ERR_CONNECTION|net::|502|503|gateway timeout|Blocked \(Env\)|BLOCKED_CONFIG|BLOCKED_OTP|Connection lost|unpaired|not paired|QR .* expired|Manual .* OTP|OTP was not entered|SMS OTP must advance|did not reply|Agent reply must not be empty|rate-limit|session cooldown|API host unreachable/i.test(errorMsg)) {
                failureClassification = 'Blocked (Environment / Network)';
                status = 'blocked';
                testCaseStats.blocked++;
              } else if (/TimeoutError|waiting for locator|strict mode violation|browserType\.launch|Target (?:page, context or browser has been )?closed|frame was detached/i.test(errorMsg)) {
                failureClassification = 'Automation / Locator Error';
                status = 'automation_error';
                testCaseStats.error++;
              } else {
                failureClassification = 'Application Defect';
                status = 'defect';
                testCaseStats.failed++;
              }

              // Retrieve test input and ExpectedResult directly from Excel datasets (strictly isolated API vs Web)
              const excelMap = loadExcelScenarioMap(isApiReport);
              const rec = excelMap[scenarioId] || excelMap[scenarioId.replace(/^TC-/, '')] || excelMap[scenarioId.replace(/^TC-(HMS|ORCH|WA)-/, '')] || null;
              let testInput = 'N/A';
              let expectedResult = (rec && (rec.ExpectedResult || rec.ExpectedResponse || rec.Description || rec.ScenarioName))
                ? String(rec.ExpectedResult || rec.ExpectedResponse || rec.Description || rec.ScenarioName)
                : 'The application should behave according to functional specification and pass all assertions.';

              if (rec) {
                const realUserMsg =
                  rec.UserMessage && !/^(no chat prompt for ui test|n\/a|none|-)$/i.test(String(rec.UserMessage).trim())
                    ? String(rec.UserMessage).trim()
                    : '';
                const realInbound =
                  rec.InboundMessage && !/^(n\/a|none|-)$/i.test(String(rec.InboundMessage).trim())
                    ? String(rec.InboundMessage).trim()
                    : '';
                const inputParts = [
                  rec.PatientType ? `PatientType="${rec.PatientType}"` : '',
                  rec.FullName ? `Name="${rec.FullName}"` : '',
                  rec.MobileNumber ? `Mobile="${rec.MobileNumber}"` : '',
                  rec.CarePackage ? `Package="${rec.CarePackage}"` : '',
                  rec.AllowedDays ? `AllowedDays="${rec.AllowedDays}"` : '',
                  rec.ExpectedSlotWindow ? `SlotWindow="${rec.ExpectedSlotWindow}"` : '',
                  rec.TimeSlot ? `TimeSlot="${rec.TimeSlot}"` : '',
                  rec.FieldName ? `Field="${rec.FieldName}"` : '',
                  realUserMsg ? `Msg="${realUserMsg}"` : '',
                  realInbound ? `Inbound="${realInbound}"` : '',
                  rec.SamplePayload ? `Payload=${rec.SamplePayload}` : ''
                ].filter(Boolean);
                if (inputParts.length > 0) {
                  testInput = inputParts.join(', ');
                } else if (rec.RoutePath) {
                  testInput = `${rec.HttpMethod || 'GET'} ${rec.RoutePath} ${rec.SamplePayload || ''}`.trim();
                }
              }

              const actualResult = cleanError;

              let area = 'Web Application';
              const subModule = currentSuiteTitle;
              if (currentSuiteTitle.includes('WhatsApp') || currentSuiteTitle.includes('Chatbot') || currentSuiteTitle.includes('Asha')) {
                area = 'Omnichannel & AI Virtual Assistant';
              } else if (currentSuiteTitle.toLowerCase().includes('api')) {
                area = 'Backend REST & AI Orchestration APIs';
              }

              defects.push({
                bugId: `BUG-${String(bugCounter++).padStart(3, '0')}`,
                testCaseId: scenarioId,
                area,
                module: area,
                subModule,
                suite: currentSuiteTitle,
                feature: spec.title,
                testInput,
                failureClassification,
                priority: failureClassification === 'Application Defect' ? 'P2 - High' : 'P1 - Review',
                severity: failureClassification === 'Application Defect' ? 'High' : 'Medium',
                status: failureClassification === 'Application Defect' ? 'Open Defect' : failureClassification,
                reportedDate: formatDateTimeIST(new Date()),
                assignedTo: failureClassification === 'Application Defect' ? 'Development Team' : 'QA / DevOps Team',
                title: spec.title,
                issueDescription: `${scenarioId}: ${cleanError}`,
                fullError: errorMsg.replace(/\u001b\[\d+m/g, ''),
                expectedResult,
                actualResult,
                duration: formatDuration(duration),
                steps: generateClearReproductionSteps(spec.title, currentSuiteTitle, realSteps),
                screenshotPath: screenshotPath,
                videoPath: videoPath,
                tracePath: tracePath
              });
            }

            const stdoutText = Array.isArray(lastResult.stdout)
              ? lastResult.stdout.map(x => (typeof x === 'string' ? x : (x && x.text ? x.text : ''))).join('\n')
              : '';
            const reqMatch = stdoutText.match(/API REQUEST ➔ \[(GET|POST|PUT|PATCH|DELETE|HEAD)\]\s+([^\r\n]+)/);
            const resMatch = stdoutText.match(/API RESPONSE ➔ (\d{3}) \((\d+)ms\)/);
            const expMatch = stdoutText.match(/Expected Status:\s*([^\r\n|]+)/);
            const errMsgLine = hasErrors
              ? ((lastResult.error && lastResult.error.message)
                ? lastResult.error.message.split('\n')[0].replace(/\u001b\[\d+m/g, '').trim()
                : ((lastResult.errors && lastResult.errors[0]?.message) || 'Failed').split('\n')[0])
              : '';

            const testObj = {
              suite: currentSuiteTitle,
              scenarioId,
              title: spec.title,
              status,
              startTimeMs: lastResult.startTime ? new Date(lastResult.startTime).getTime() : 0,
              duration: formatDuration(duration),
              durationMs: duration,
              httpMethod: reqMatch ? reqMatch[1] : '',
              endpointUrl: reqMatch ? reqMatch[2].trim() : '',
              expectedStatus: expMatch ? expMatch[1].trim() : '',
              actualStatus: resMatch ? resMatch[1] : '',
              errorMessage: errMsgLine,
              screenshotPath: screenshotPath,
              videoPath: videoPath,
              tracePath: tracePath
            };

            testList.push(testObj);
            suiteMap[currentSuiteTitle].tests.push(testObj);
          });
        }
      });
    }

    if (suite.suites && Array.isArray(suite.suites)) {
      suite.suites.forEach(child => traverseSuite(child, currentSuiteTitle, currentFilePath));
    }
  }

  if (pwData.suites && Array.isArray(pwData.suites)) {
    pwData.suites.forEach(s => traverseSuite(s));
  }

  testList.sort((a, b) => (a.startTimeMs || 0) - (b.startTimeMs || 0));
  const suiteSummaries = Object.values(suiteMap).filter(s => s.total > 0);
  suiteSummaries.forEach(s => s.tests.sort((a, b) => (a.startTimeMs || 0) - (b.startTimeMs || 0)));
  const timeMetrics = {
    startTime: startTime.toISOString(),
    endTime: endTime.toISOString(),
    startTimeFormatted: formatDateTimeIST(startTime),
    endTimeFormatted: formatDateTimeIST(endTime),
    totalDuration: formatDuration(totalDurationMs),
    totalDurationMs: totalDurationMs
  };

  return { stats: testCaseStats, stepStats, testList, defects, suiteSummaries, timeMetrics };
}

/**
 * Builds the corporate Microsoft Word (.docx) document matching the executive template.
 *
 * @param {object} stats - Execution metrics.
 * @param {Array} testList - Test cases list.
 * @param {Array} defects - Defect list with screenshots.
 * @param {Array} suiteSummaries - Summary of each test suite.
 * @param {object} timeMetrics - Formatted IST execution time metrics.
 * @returns {Promise<Buffer>} Generated .docx buffer.
 */
async function generateWordDefectDocument(stats, testList, defects, suiteSummaries, timeMetrics) {
  const buildName = process.env.BUILD_NAME || (process.env.BUILD_NUMBER ? `Build ${process.env.BUILD_NUMBER}` : 'Build 8');
  const reportDateStr = timeMetrics?.startTimeFormatted || formatDateTimeIST(new Date());

  const totalNonPass = stats.failed + stats.error + stats.blocked;
  const passRateStr = stats.total > 0 ? ((stats.passed / stats.total) * 100).toFixed(1) : '100.0';
  const docChildren = [];

  // -------------------------------------------------------------
  // COVER / HEADER SECTION (FORGEBYTE QA STANDARD)
  // -------------------------------------------------------------
  docChildren.push(
    new Paragraph({
      children: [
        new TextRun({ text: `FORGEBYTE | ${buildName.toUpperCase()} QA AUTOMATION`, bold: true, size: 24, font: 'Cambria', color: '1B365D' })
      ],
      spacing: { before: 100, after: 0 }
    }),
    new Paragraph({
      children: [
        new TextRun({ text: "ENTERPRISE CLINICAL QA TEST & DEFECT REPORT", bold: true, size: 22, font: 'Cambria', color: '1B365D' }),
        new TextRun({ text: "  |  Prepared by: Guna Sekhar (ForgeByte)", size: 18, font: 'Cambria', color: '595959', italic: true })
      ],
      spacing: { before: 0, after: 300 }
    }),
    new Paragraph({
      children: [
        new TextRun({ text: "AWH Hospital — Appointment Booking Application", bold: true, size: 36, font: 'Cambria', color: '000000' })
      ],
      alignment: AlignmentType.CENTER,
      spacing: { before: 200, after: 100 }
    }),
    new Paragraph({
      children: [
        new TextRun({ text: "Web Booking Portal • New Patient • Existing Patient • Scheduling • WhatsApp • Asha AI Chatbot", size: 21, font: 'Cambria', color: '595959' })
      ],
      alignment: AlignmentType.CENTER,
      spacing: { before: 50, after: 100 }
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Execution Timestamp: ${reportDateStr}`, size: 20, font: 'Cambria', color: '1F4E78', bold: true })
      ],
      alignment: AlignmentType.CENTER,
      spacing: { before: 50, after: 50 }
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `Total Test Cases: ${testList.length} | Passed: ${stats.passed} | Failed: ${totalNonPass} (App Defects: ${stats.failed}, Auto Errors: ${stats.error}, Blocked: ${stats.blocked}) | Skipped: ${stats.skipped} | Pass Rate: ${passRateStr}%`, size: 19, font: 'Cambria', color: '595959' })
      ],
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 400 }
    })
  );

  // -------------------------------------------------------------
  // SUITE PERFORMANCE SUMMARY SECTION
  // -------------------------------------------------------------
  docChildren.push(
    new Paragraph({
      children: [
        new TextRun({ text: "SUITE EXECUTION & DEFECT SUMMARY", bold: true, size: 26, font: 'Cambria', color: '1F4E78' })
      ],
      spacing: { before: 200, after: 120 }
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `${buildName} automated testing summary categorized by functional test suite. Covers Smoke verification, New Patient registration, Form validations, Care Packages, Existing Patient authentication, WhatsApp integration, and Asha AI Chatbot.`,
          size: 21,
          font: 'Cambria',
          color: '262626'
        })
      ],
      spacing: { before: 50, after: 200 }
    })
  );

  const solidTableBorders = {
    top: { style: BorderStyle.SINGLE, size: 8, color: "1B365D" },
    bottom: { style: BorderStyle.SINGLE, size: 8, color: "1B365D" },
    left: { style: BorderStyle.SINGLE, size: 8, color: "1B365D" },
    right: { style: BorderStyle.SINGLE, size: 8, color: "1B365D" },
    insideHorizontal: { style: BorderStyle.SINGLE, size: 6, color: "8EA9DB" },
    insideVertical: { style: BorderStyle.SINGLE, size: 6, color: "8EA9DB" }
  };

  const cellMargins = { top: 120, bottom: 120, left: 160, right: 160 };

  const summaryRows = [
    new TableRow({
      children: [
        new TableCell({
          shading: { fill: "1B365D" },
          margins: cellMargins,
          children: [new Paragraph({ children: [new TextRun({ text: "Test Suite", bold: true, color: "FFFFFF", font: 'Cambria', size: 21 })] })]
        }),
        new TableCell({
          shading: { fill: "1B365D" },
          margins: cellMargins,
          children: [new Paragraph({ children: [new TextRun({ text: "Total", bold: true, color: "FFFFFF", font: 'Cambria', size: 21 })] })]
        }),
        new TableCell({
          shading: { fill: "1B365D" },
          margins: cellMargins,
          children: [new Paragraph({ children: [new TextRun({ text: "Passed", bold: true, color: "FFFFFF", font: 'Cambria', size: 21 })] })]
        }),
        new TableCell({
          shading: { fill: "1B365D" },
          margins: cellMargins,
          children: [new Paragraph({ children: [new TextRun({ text: "Defects", bold: true, color: "FFFFFF", font: 'Cambria', size: 21 })] })]
        }),
        new TableCell({
          shading: { fill: "1B365D" },
          margins: cellMargins,
          children: [new Paragraph({ children: [new TextRun({ text: "Pass Rate", bold: true, color: "FFFFFF", font: 'Cambria', size: 21 })] })]
        })
      ]
    })
  ];

  suiteSummaries.forEach(s => {
    const rate = s.total > 0 ? `${((s.passed / s.total) * 100).toFixed(0)}%` : '100%';
    summaryRows.push(
      new TableRow({
        children: [
          new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: s.name, font: 'Cambria', size: 20 })] })] }),
          new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: String(s.total), font: 'Cambria', size: 20 })] })] }),
          new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: String(s.passed), font: 'Cambria', size: 20, color: '008000' })] })] }),
          new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: String(s.failed), font: 'Cambria', size: 20, color: s.failed > 0 ? 'C00000' : '000000', bold: s.failed > 0 })] })] }),
          new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: rate, font: 'Cambria', size: 20, bold: true })] })] })
        ]
      })
    );
  });

  summaryRows.push(
    new TableRow({
      children: [
        new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: "Total Execution Aggregate", bold: true, font: 'Cambria', size: 20 })] })] }),
        new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: String(testList.length), bold: true, font: 'Cambria', size: 20 })] })] }),
        new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: String(stats.passed), bold: true, font: 'Cambria', size: 20, color: '008000' })] })] }),
        new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: String(totalNonPass), bold: true, font: 'Cambria', size: 20, color: totalNonPass > 0 ? 'C00000' : '000000' })] })] }),
        new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: `${passRateStr}%`, bold: true, font: 'Cambria', size: 20 })] })] })
      ]
    })
  );

  const summaryTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: solidTableBorders,
    rows: summaryRows
  });

  docChildren.push(summaryTable);

  // -------------------------------------------------------------
  // DETAILED TEST CASES EXECUTION BREAKDOWN TABLE IN WORD
  // -------------------------------------------------------------
  docChildren.push(
    new Paragraph({
      children: [
        new TextRun({ text: "DETAILED TEST CASES EXECUTION BREAKDOWN", bold: true, size: 26, font: 'Cambria', color: '1F4E78' })
      ],
      spacing: { before: 300, after: 120 }
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Comprehensive execution log of all ${testList.length} automated test scenarios, validation loops, and clinical booking workflows executed during this test run.`,
          size: 21,
          font: 'Cambria',
          color: '262626'
        })
      ],
      spacing: { before: 50, after: 200 }
    })
  );

  const testCaseTableRows = [
    new TableRow({
      children: [
        new TableCell({
          width: { size: 5, type: WidthType.PERCENTAGE },
          shading: { fill: "1B365D" },
          margins: cellMargins,
          children: [new Paragraph({ children: [new TextRun({ text: "#", bold: true, color: "FFFFFF", font: 'Cambria', size: 20 })] })]
        }),
        new TableCell({
          width: { size: 20, type: WidthType.PERCENTAGE },
          shading: { fill: "1B365D" },
          margins: cellMargins,
          children: [new Paragraph({ children: [new TextRun({ text: "Scenario ID", bold: true, color: "FFFFFF", font: 'Cambria', size: 20 })] })]
        }),
        new TableCell({
          width: { size: 40, type: WidthType.PERCENTAGE },
          shading: { fill: "1B365D" },
          margins: cellMargins,
          children: [new Paragraph({ children: [new TextRun({ text: "Test Case Title / Flow", bold: true, color: "FFFFFF", font: 'Cambria', size: 20 })] })]
        }),
        new TableCell({
          width: { size: 11, type: WidthType.PERCENTAGE },
          shading: { fill: "1B365D" },
          margins: cellMargins,
          children: [new Paragraph({ children: [new TextRun({ text: "Duration", bold: true, color: "FFFFFF", font: 'Cambria', size: 20 })] })]
        }),
        new TableCell({
          width: { size: 10, type: WidthType.PERCENTAGE },
          shading: { fill: "1B365D" },
          margins: cellMargins,
          children: [new Paragraph({ children: [new TextRun({ text: "Status", bold: true, color: "FFFFFF", font: 'Cambria', size: 20 })] })]
        }),
        new TableCell({
          width: { size: 14, type: WidthType.PERCENTAGE },
          shading: { fill: "1B365D" },
          margins: cellMargins,
          children: [new Paragraph({ children: [new TextRun({ text: "Evidence", bold: true, color: "FFFFFF", font: 'Cambria', size: 20 })] })]
        })
      ]
    })
  ];

  testList.forEach((t, tIdx) => {
    const isPass = t.status === 'passed';
    const statusText =
      isPass
        ? 'PASS'
        : t.status === 'skipped'
          ? 'SKIPPED'
          : t.status === 'automation_error'
            ? 'AUTO ERROR'
            : t.status === 'blocked'
              ? 'BLOCKED'
              : 'DEFECT';
    const statusColor =
      isPass
        ? '008000'
        : t.status === 'skipped'
          ? '64748B'
          : t.status === 'automation_error'
            ? '1D4ED8'
            : t.status === 'blocked'
              ? 'B45309'
              : 'C00000';
    const scenarioIdText = t.scenarioId || `TC-${String(tIdx + 1).padStart(3, '0')}`;
    const evidenceItems = [];
    if (t.screenshotPath) evidenceItems.push("SS");
    if (t.videoPath) evidenceItems.push("Video");
    if (t.tracePath) evidenceItems.push("Trace");
    const evidenceText = evidenceItems.length > 0 ? evidenceItems.join(" | ") : "—";

    testCaseTableRows.push(
      new TableRow({
        children: [
          new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: String(tIdx + 1), font: 'Cambria', size: 19 })] })] }),
          new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: scenarioIdText, font: 'Cambria', size: 19, bold: true })] })] }),
          new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: t.title, font: 'Cambria', size: 19 })] })] }),
          new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: t.duration, font: 'Cambria', size: 19 })] })] }),
          new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: statusText, font: 'Cambria', size: 19, bold: true, color: statusColor })] })] }),
          new TableCell({ margins: cellMargins, children: [new Paragraph({ children: [new TextRun({ text: evidenceText, font: 'Cambria', size: 18, color: '595959' })] })] })
        ]
      })
    );
  });

  const testCaseTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: solidTableBorders,
    rows: testCaseTableRows
  });

  docChildren.push(testCaseTable);

  // -------------------------------------------------------------
  // PAGE BREAK BEFORE DEFECTS SECTION
  // -------------------------------------------------------------
  docChildren.push(
    new Paragraph({
      children: [new PageBreak()]
    })
  );

  // -------------------------------------------------------------
  // INDIVIDUAL DEFECT CARDS (WITH VISIBLE GRIDS & SCREENSHOTS)
  // -------------------------------------------------------------
  if (defects.length > 0) {
    let currentSuiteHeading = '';

    for (let i = 0; i < defects.length; i++) {
      const d = defects[i];

      if (i > 0) {
        docChildren.push(
          new Paragraph({
            children: [new PageBreak()]
          })
        );
      }

      if (d.suite !== currentSuiteHeading) {
        currentSuiteHeading = d.suite;
        docChildren.push(
          new Paragraph({
            children: [
              new TextRun({ text: `${currentSuiteHeading.toUpperCase()} DEFECTS`, bold: true, size: 26, font: 'Cambria', color: '1F4E78' })
            ],
            spacing: { before: 100, after: 150 }
          })
        );
      }

      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({ text: d.bugId, bold: true, size: 23, font: 'Cambria', color: '1F4E78' })
          ],
          spacing: { before: 100, after: 100 }
        })
      );

      const attrTableBorders = {
        top: { style: BorderStyle.SINGLE, size: 6, color: "8EA9DB" },
        bottom: { style: BorderStyle.SINGLE, size: 6, color: "8EA9DB" },
        left: { style: BorderStyle.SINGLE, size: 6, color: "8EA9DB" },
        right: { style: BorderStyle.SINGLE, size: 6, color: "8EA9DB" },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 6, color: "8EA9DB" },
        insideVertical: { style: BorderStyle.SINGLE, size: 6, color: "8EA9DB" }
      };

      const attrTable = new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: attrTableBorders,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 28, type: WidthType.PERCENTAGE },
                shading: { fill: "D9E1F2" },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: "Build", font: 'Cambria', size: 20 })] })]
              }),
              new TableCell({
                width: { size: 72, type: WidthType.PERCENTAGE },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: buildName, font: 'Cambria', size: 20 })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                shading: { fill: "D9E1F2" },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: "Module", font: 'Cambria', size: 20 })] })]
              }),
              new TableCell({
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: d.module, font: 'Cambria', size: 20 })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                shading: { fill: "D9E1F2" },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: "Sub Module", font: 'Cambria', size: 20 })] })]
              }),
              new TableCell({
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: d.subModule, font: 'Cambria', size: 20 })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                shading: { fill: "D9E1F2" },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: "Feature", font: 'Cambria', size: 20 })] })]
              }),
              new TableCell({
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: d.feature, font: 'Cambria', size: 20 })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                shading: { fill: "D9E1F2" },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: "Test Case ID", font: 'Cambria', size: 20 })] })]
              }),
              new TableCell({
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: d.testCaseId || 'N/A', font: 'Cambria', size: 20, bold: true })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                shading: { fill: "D9E1F2" },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: "Test Input", font: 'Cambria', size: 20 })] })]
              }),
              new TableCell({
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: d.testInput || 'N/A', font: 'Cambria', size: 20 })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                shading: { fill: "D9E1F2" },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: "Failure Classification", font: 'Cambria', size: 20 })] })]
              }),
              new TableCell({
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: d.failureClassification || 'Application Defect', font: 'Cambria', size: 20, bold: true, color: d.failureClassification === 'Application Defect' ? 'C00000' : '1F4E78' })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                shading: { fill: "D9E1F2" },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: "Priority", font: 'Cambria', size: 20 })] })]
              }),
              new TableCell({
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: d.priority, font: 'Cambria', size: 20 })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                shading: { fill: "D9E1F2" },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: "Severity", font: 'Cambria', size: 20 })] })]
              }),
              new TableCell({
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: d.severity, font: 'Cambria', size: 20 })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                shading: { fill: "D9E1F2" },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: "Status", font: 'Cambria', size: 20 })] })]
              }),
              new TableCell({
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: d.status, font: 'Cambria', size: 20 })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                shading: { fill: "D9E1F2" },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: "Reported Timestamp", font: 'Cambria', size: 20 })] })]
              }),
              new TableCell({
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: d.reportedDate, font: 'Cambria', size: 20 })] })]
              })
            ]
          }),
          new TableRow({
            children: [
              new TableCell({
                shading: { fill: "D9E1F2" },
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: "Assigned To", font: 'Cambria', size: 20 })] })]
              }),
              new TableCell({
                margins: cellMargins,
                children: [new Paragraph({ children: [new TextRun({ text: d.assignedTo, font: 'Cambria', size: 20 })] })]
              })
            ]
          })
        ]
      });

      docChildren.push(attrTable);

      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({ text: "Issue Description", bold: true, size: 22, font: 'Cambria', color: '1F4E78' })
          ],
          spacing: { before: 180, after: 60 }
        }),
        new Paragraph({
          children: [
            new TextRun({ text: d.issueDescription, font: 'Cambria', size: 21, color: '262626' })
          ],
          spacing: { before: 0, after: 120 }
        })
      );

      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({ text: "Steps to Reproduce", bold: true, size: 22, font: 'Cambria', color: '1F4E78' })
          ],
          spacing: { before: 120, after: 60 }
        })
      );

      if (d.steps && d.steps.length > 0) {
        d.steps.forEach((s, sIdx) => {
          docChildren.push(
            new Paragraph({
              children: [
                new TextRun({ text: `${sIdx + 1}. `, bold: true, font: 'Cambria', size: 20 }),
                new TextRun({ text: `${s.title}`, font: 'Cambria', size: 20, color: s.failed ? 'C00000' : '262626', bold: s.failed })
              ],
              spacing: { before: 20, after: 20 }
            })
          );
        });
      }

      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({ text: "Expected Result", bold: true, size: 22, font: 'Cambria', color: '1F4E78' })
          ],
          spacing: { before: 120, after: 60 }
        }),
        new Paragraph({
          children: [
            new TextRun({ text: d.expectedResult, font: 'Cambria', size: 20, color: '262626' })
          ],
          spacing: { after: 100 }
        })
      );

      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({ text: "Actual Result", bold: true, size: 22, font: 'Cambria', color: '1F4E78' })
          ],
          spacing: { before: 120, after: 60 }
        }),
        new Paragraph({
          children: [
            new TextRun({ text: d.actualResult, font: 'Cambria', size: 20, color: '262626' })
          ],
          spacing: { after: 100 }
        })
      );

      // Complete Evidence Section in Word (SS, Video, Trace)
      docChildren.push(
        new Paragraph({
          children: [
            new TextRun({ text: "Testing Evidence (Failure Screenshot, Video & Trace)", bold: true, size: 22, font: 'Cambria', color: '1F4E78' })
          ],
          spacing: { before: 140, after: 60 }
        })
      );

      if (d.videoPath && fs.existsSync(d.videoPath)) {
        docChildren.push(
          new Paragraph({
            children: [
              new TextRun({ text: "🎬 Execution Video: ", bold: true, font: 'Cambria', size: 20 }),
              new TextRun({ text: d.videoPath, font: 'Cambria', size: 19, color: '1F4E78' })
            ],
            spacing: { before: 30, after: 30 }
          })
        );
      }

      if (d.tracePath && fs.existsSync(d.tracePath)) {
        docChildren.push(
          new Paragraph({
            children: [
              new TextRun({ text: "🔍 Playwright Trace: ", bold: true, font: 'Cambria', size: 20 }),
              new TextRun({ text: d.tracePath, font: 'Cambria', size: 19, color: '1F4E78' }),
              new TextRun({ text: `  [Terminal Command: npx playwright show-trace "${d.tracePath}"]`, italic: true, font: 'Cambria', size: 18, color: '595959' })
            ],
            spacing: { before: 30, after: 60 }
          })
        );
      }

      if (d.screenshotPath && fs.existsSync(d.screenshotPath)) {
        try {
          const imgBuffer = fs.readFileSync(d.screenshotPath);
          docChildren.push(
            new Paragraph({
              children: [
                new TextRun({ text: "📸 High-Resolution Visual Artifact (SS):", bold: true, font: 'Cambria', size: 20, color: '1F4E78' })
              ],
              spacing: { before: 60, after: 40 }
            }),
            new Paragraph({
              children: [
                new ImageRun({
                  data: imgBuffer,
                  transformation: { width: 520, height: 290 }
                })
              ],
              alignment: AlignmentType.CENTER,
              spacing: { before: 50, after: 200 }
            })
          );
        } catch (imgErr) {
          console.warn(`[send-email-report] Could not embed screenshot: ${imgErr.message}`);
        }
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              bottom: 720,
              left: 720,
              right: 720
            }
          }
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: `${buildName} | QA Execution & Defect Report`, size: 18, color: '7F7F7F', font: 'Cambria' })
                ],
                alignment: AlignmentType.RIGHT
              })
            ]
          })
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: `${buildName} Defect Report | Page `, size: 18, color: '7F7F7F', font: 'Cambria' }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '7F7F7F', font: 'Cambria' })
                ],
                alignment: AlignmentType.CENTER
              })
            ]
          })
        },
        children: docChildren
      }
    ]
  });

  return await Packer.toBuffer(doc);
}

/**
 * Builds the executive, Outlook-hardened responsive HTML email body with crystal clear Suite breakdown & IST Timestamps.
 *
 * @param {object} stats - Aggregate execution statistics.
 * @param {Array} testList - List of all executed tests.
 * @param {Array} defects - List of defect breakdown objects.
 * @param {Array} suiteSummaries - Summary counts per test suite.
 * @param {object} timeMetrics - Formatted IST execution time metrics.
 * @returns {string} Fully styled HTML email string.
 */
function buildHtmlEmail(stats, testList, defects, suiteSummaries, timeMetrics, isApiRun = false) {
  const passRate = stats.total > 0 ? ((stats.passed / stats.total) * 100).toFixed(1) : '100.0';
  const totalNonPass = stats.failed + stats.error + stats.blocked;
  const isAllPassed = totalNonPass === 0 && stats.total > 0;
  const buildName = process.env.BUILD_NAME || (process.env.BUILD_NUMBER ? `Build ${process.env.BUILD_NUMBER}` : 'Build 8');
  const docxFileName = `${buildName.replace(/\s+/g, '_')}_${isApiRun ? 'API_Report' : 'Booking'}.docx`;

  const statusBg = isAllPassed ? '#ECFDF5' : '#FEF2F2';
  const statusBorder = isAllPassed ? '#10B981' : '#EF4444';
  const statusColor = isAllPassed ? '#065F46' : '#991B1B';
  const statusIcon = isAllPassed ? '✅' : '⚠️';
  const statusHeading = isAllPassed
    ? 'All Automated Test Scenarios Passed'
    : `${stats.failed} App Defect(s), ${stats.error} Auto Error(s), ${stats.blocked} Blocked`;
  const executedSuiteNames = (suiteSummaries || []).map(s => s.name).join(', ') || 'E2E Suites';
  const statusSubtext = isAllPassed
    ? `100% of executed test workflows (${testList.length} scenario(s) across ${executedSuiteNames}) verified successfully.`
    : `Defect triage cards, step traces, and failure screenshots (SS) are embedded below and in the attached Word Document (${docxFileName}).`;

  // -------------------------------------------------------------
  // SUITE PERFORMANCE SUMMARY TABLE ROWS
  // -------------------------------------------------------------
  const suiteSummaryRowsHtml = (suiteSummaries || []).map((s, idx) => {
    const sRate = s.total > 0 ? ((s.passed / s.total) * 100).toFixed(0) : '100';
    const isSuitePass = s.failed === 0;
    const badge = getSuiteBadgeStyle(s.name);
    const healthBg = isSuitePass ? '#DEF7EC' : '#FDE8E8';
    const healthColor = isSuitePass ? '#03543F' : '#9B1C1C';
    const healthText = isSuitePass ? '✓ 100% PASS' : `⚠️ ${s.failed} FAILED`;
    const rowBg = idx % 2 === 0 ? '#FFFFFF' : '#F9FAFB';

    return `
      <tr style="background-color: ${rowBg}; border-bottom: 1px solid #E5E7EB;">
        <td style="padding: 10px 14px; font-size: 13px; font-weight: 700; color: #1E293B;">
          <span style="display: inline-block; background-color: ${badge.bg}; color: ${badge.color}; border: 1px solid ${badge.border}; padding: 2px 8px; border-radius: 4px; font-size: 11px; margin-right: 6px;">
            ${badge.icon} ${badge.label}
          </span>
          ${s.name}
        </td>
        <td style="padding: 10px 10px; font-size: 13px; color: #0F172A; text-align: center; font-weight: bold;">
          ${s.total}
        </td>
        <td style="padding: 10px 10px; font-size: 13px; color: #059669; text-align: center; font-weight: bold;">
          ${s.passed}
        </td>
        <td style="padding: 10px 10px; font-size: 13px; color: ${s.failed > 0 ? '#DC2626' : '#6B7280'}; text-align: center; font-weight: bold;">
          ${s.failed}
        </td>
        <td style="padding: 10px 10px; font-size: 12px; color: #4B5563; text-align: center; white-space: nowrap;">
          ${formatDuration(s.duration)}
        </td>
        <td style="padding: 10px 10px; font-size: 13px; font-weight: bold; color: ${isSuitePass ? '#059669' : '#DC2626'}; text-align: center;">
          ${sRate}%
        </td>
        <td style="padding: 10px 14px; text-align: center; white-space: nowrap;">
          <span style="display: inline-block; padding: 3px 8px; font-size: 11px; font-weight: 700; border-radius: 9999px; background-color: ${healthBg}; color: ${healthColor};">
            ${healthText}
          </span>
        </td>
      </tr>
    `;
  }).join('');

  // -------------------------------------------------------------
  // TEST SCENARIOS TABLE ROWS (WITH COMPLETE EVIDENCE PILLS)
  // -------------------------------------------------------------
  const testRowsHtml = testList.map((t, idx) => {
    const isPass = t.status === 'passed';
    const isSkip = t.status === 'skipped';
    const isAutoErr = t.status === 'automation_error';
    const isBlocked = t.status === 'blocked';
    const badgeBg = isPass ? '#DEF7EC' : isSkip ? '#F1F5F9' : isAutoErr ? '#DBEAFE' : isBlocked ? '#FEF3C7' : '#FDE8E8';
    const badgeColor = isPass ? '#03543F' : isSkip ? '#475569' : isAutoErr ? '#1E40AF' : isBlocked ? '#92400E' : '#9B1C1C';
    const badgeIcon = isPass ? '✓ PASS' : isSkip ? '○ SKIP' : isAutoErr ? '⚙️ AUTO ERR' : isBlocked ? '🚧 BLOCKED' : '🐞 DEFECT';
    const rowBg = idx % 2 === 0 ? '#FFFFFF' : '#F9FAFB';
    const suiteBadge = getSuiteBadgeStyle(t.suite);

    let evidenceBadges = [];
    if (t.screenshotPath && fs.existsSync(t.screenshotPath)) {
      const normPath = t.screenshotPath.replace(/\\/g, '/');
      evidenceBadges.push(`<a href="file:///${normPath}" target="_blank" title="View Screenshot: ${normPath}" style="text-decoration: none; display: inline-block; padding: 2px 7px; margin: 1px 2px; border-radius: 4px; font-size: 11px; font-weight: 700; background-color: #EFF6FF; color: #1D4ED8; border: 1px solid #BFDBFE;">📸 SS</a>`);
    }
    if (t.videoPath && fs.existsSync(t.videoPath)) {
      const normPath = t.videoPath.replace(/\\/g, '/');
      evidenceBadges.push(`<a href="file:///${normPath}" target="_blank" title="Watch Video: ${normPath}" style="text-decoration: none; display: inline-block; padding: 2px 7px; margin: 1px 2px; border-radius: 4px; font-size: 11px; font-weight: 700; background-color: #FDF2F8; color: #BE185D; border: 1px solid #FBCFE8;">🎬 Video</a>`);
    }
    if (t.tracePath && fs.existsSync(t.tracePath)) {
      const normPath = t.tracePath.replace(/\\/g, '/');
      evidenceBadges.push(`<a href="file:///${normPath}" target="_blank" title="Playwright Trace: ${normPath}&#10;Terminal: npx playwright show-trace &quot;${normPath}&quot;" style="text-decoration: none; display: inline-block; padding: 2px 7px; margin: 1px 2px; border-radius: 4px; font-size: 11px; font-weight: 700; background-color: #F5F3FF; color: #6D28D9; border: 1px solid #DDD6FE;">🔍 Trace</a>`);
    }
    const evidenceHtml = evidenceBadges.length > 0 ? evidenceBadges.join('') : '<span style="color: #9CA3AF; font-size: 11px;">—</span>';

    return `
      <tr style="background-color: ${rowBg}; border-bottom: 1px solid #E5E7EB;">
        <td style="padding: 9px 8px; font-size: 12px; color: #6B7280; text-align: center; width: 35px; font-weight: bold;">
          ${idx + 1}
        </td>
        <td style="padding: 9px 12px; font-size: 13px; color: #111827;">
          <span style="display: inline-block; background-color: #EFF6FF; color: #1D4ED8; border: 1px solid #BFDBFE; padding: 1px 6px; border-radius: 4px; font-size: 11px; font-weight: bold; margin-right: 6px;">
            ${t.scenarioId || 'TC'}
          </span>
          <strong>${t.title}</strong>
        </td>
        <td style="padding: 9px 12px; font-size: 11px; white-space: nowrap;">
          <span style="display: inline-block; padding: 2px 7px; border-radius: 4px; font-weight: 600; background-color: ${suiteBadge.bg}; color: ${suiteBadge.color}; border: 1px solid ${suiteBadge.border};">
            ${suiteBadge.icon} ${suiteBadge.label}
          </span>
        </td>
        <td style="padding: 9px 12px; font-size: 12px; color: #4B5563; text-align: center; white-space: nowrap;">
          ${t.duration}
        </td>
        <td style="padding: 9px 12px; text-align: center; white-space: nowrap;">
          <span style="display: inline-block; padding: 3px 8px; font-size: 11px; font-weight: 700; border-radius: 9999px; background-color: ${badgeBg}; color: ${badgeColor};">
            ${badgeIcon}
          </span>
        </td>
        <td style="padding: 9px 10px; text-align: center; white-space: nowrap;">
          ${evidenceHtml}
        </td>
      </tr>
    `;
  }).join('');

  // -------------------------------------------------------------
  // DEFECT BREAKDOWN CARDS
  // -------------------------------------------------------------
  let defectsHtml = '';
  if (defects.length > 0) {
    defectsHtml = `
      <div style="margin-top: 30px;">
        <div style="border-left: 4px solid #1F4E78; padding-left: 12px; margin-bottom: 16px;">
          <h3 style="margin: 0; font-size: 18px; color: #1F4E78; font-weight: 700;">🐞 DEFECT & ROOT CAUSE BREAKDOWN (${defects.length})</h3>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #6B7280;">
            Actionable defect summaries with failure screenshots (SS), step traces, and assertion discrepancies.
          </p>
        </div>
        ${defects.map((d, idx) => `
          <div style="background-color: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 8px; margin-bottom: 24px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05);">
            
            <div style="background-color: #1F4E78; padding: 12px 16px;">
              <span style="background-color: #FFFFFF; color: #1F4E78; font-size: 11px; font-weight: bold; padding: 3px 8px; border-radius: 4px; margin-right: 8px;">${d.bugId}</span>
              <strong style="color: #FFFFFF; font-size: 14px;">${d.title}</strong>
            </div>

            <div style="padding: 16px;">
              <table width="100%" cellpadding="0" cellspacing="0" border="1" bordercolor="#8EA9DB" style="border-collapse: collapse; font-size: 13px; margin-bottom: 16px;">
                <tr>
                  <td width="30%" bgcolor="#D9E1F2" style="background-color: #D9E1F2; padding: 8px 12px; font-weight: bold; color: #1E293B;">Build</td>
                  <td style="padding: 8px 12px; color: #1E293B;">${buildName}</td>
                </tr>
                <tr>
                  <td bgcolor="#D9E1F2" style="background-color: #D9E1F2; padding: 8px 12px; font-weight: bold; color: #1E293B;">Module</td>
                  <td style="padding: 8px 12px; color: #1E293B;">${d.module}</td>
                </tr>
                <tr>
                  <td bgcolor="#D9E1F2" style="background-color: #D9E1F2; padding: 8px 12px; font-weight: bold; color: #1E293B;">Sub Module</td>
                  <td style="padding: 8px 12px; color: #1E293B;">${d.subModule}</td>
                </tr>
                <tr>
                  <td bgcolor="#D9E1F2" style="background-color: #D9E1F2; padding: 8px 12px; font-weight: bold; color: #1E293B;">Feature</td>
                  <td style="padding: 8px 12px; color: #1E293B;">${d.feature}</td>
                </tr>
                <tr>
                  <td bgcolor="#D9E1F2" style="background-color: #D9E1F2; padding: 8px 12px; font-weight: bold; color: #1E293B;">Test Case ID</td>
                  <td style="padding: 8px 12px; color: #1E293B; font-weight: bold;">${d.testCaseId || 'N/A'}</td>
                </tr>
                <tr>
                  <td bgcolor="#D9E1F2" style="background-color: #D9E1F2; padding: 8px 12px; font-weight: bold; color: #1E293B;">Test Input</td>
                  <td style="padding: 8px 12px; color: #1E293B; font-family: monospace;">${d.testInput || 'N/A'}</td>
                </tr>
                <tr>
                  <td bgcolor="#D9E1F2" style="background-color: #D9E1F2; padding: 8px 12px; font-weight: bold; color: #1E293B;">Failure Classification</td>
                  <td style="padding: 8px 12px; font-weight: bold; color: ${d.failureClassification === 'Application Defect' ? '#DC2626' : '#1D4ED8'};">${d.failureClassification || 'Application Defect'}</td>
                </tr>
                <tr>
                  <td bgcolor="#D9E1F2" style="background-color: #D9E1F2; padding: 8px 12px; font-weight: bold; color: #1E293B;">Priority</td>
                  <td style="padding: 8px 12px; color: #1E293B;">${d.priority}</td>
                </tr>
                <tr>
                  <td bgcolor="#D9E1F2" style="background-color: #D9E1F2; padding: 8px 12px; font-weight: bold; color: #1E293B;">Severity</td>
                  <td style="padding: 8px 12px; color: #1E293B;">${d.severity}</td>
                </tr>
                <tr>
                  <td bgcolor="#D9E1F2" style="background-color: #D9E1F2; padding: 8px 12px; font-weight: bold; color: #1E293B;">Status</td>
                  <td style="padding: 8px 12px; color: #1E293B;">${d.status}</td>
                </tr>
                <tr>
                  <td bgcolor="#D9E1F2" style="background-color: #D9E1F2; padding: 8px 12px; font-weight: bold; color: #1E293B;">Reported Timestamp</td>
                  <td style="padding: 8px 12px; color: #1E293B;">${d.reportedDate}</td>
                </tr>
                <tr>
                  <td bgcolor="#D9E1F2" style="background-color: #D9E1F2; padding: 8px 12px; font-weight: bold; color: #1E293B;">Assigned To</td>
                  <td style="padding: 8px 12px; color: #1E293B;">${d.assignedTo}</td>
                </tr>
              </table>

              <div style="margin-bottom: 12px;">
                <strong style="color: #1F4E78; font-size: 13px; display: block; margin-bottom: 4px;">Issue Description:</strong>
                <p style="margin: 0; font-size: 13px; color: #262626; line-height: 1.5;">${d.issueDescription}</p>
              </div>

              <div style="margin-bottom: 12px;">
                <strong style="color: #1F4E78; font-size: 13px; display: block; margin-bottom: 4px;">Steps to Reproduce:</strong>
                <ol style="margin: 0; padding-left: 20px; font-size: 12px; color: #374151;">
                  ${d.steps.map(s => `<li style="margin-bottom: 3px; ${s.failed ? 'color: #DC2626; font-weight: bold;' : ''}">${s.title} ${s.failed ? '❌ [FAILED HERE]' : '✅'}</li>`).join('')}
                </ol>
              </div>

              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 14px; font-size: 13px;">
                <tr>
                  <td style="padding: 4px 0; color: #1F4E78; font-weight: bold; width: 25%;">Expected Result:</td>
                  <td style="padding: 4px 0; color: #059669;">${d.expectedResult}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #1F4E78; font-weight: bold;">Actual Result:</td>
                  <td style="padding: 4px 0; color: #DC2626;">${d.actualResult}</td>
                </tr>
              </table>

              <div style="margin-top: 14px; border-top: 1px dashed #CBD5E1; padding-top: 14px;">
                <strong style="color: #1F4E78; font-size: 13px; display: block; margin-bottom: 8px;">🎯 Complete Testing Evidence (SS / Video / Trace):</strong>
                
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 12px; font-size: 12px; background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 6px; padding: 10px;">
                  ${d.screenshotPath ? `
                    <tr>
                      <td style="padding: 4px 8px; width: 28%; font-weight: bold; color: #1E293B; vertical-align: top;">📸 Failure Screenshot (SS):</td>
                      <td style="padding: 4px 8px;"><a href="file:///${d.screenshotPath.replace(/\\/g, '/')}" target="_blank" style="color: #1D4ED8; font-weight: 600; text-decoration: underline;">${path.basename(d.screenshotPath)}</a> <span style="color: #64748B; font-size: 11px;">(${d.screenshotPath.replace(/\\/g, '/')})</span></td>
                    </tr>
                  ` : ''}
                  ${d.videoPath ? `
                    <tr>
                      <td style="padding: 4px 8px; font-weight: bold; color: #1E293B; vertical-align: top;">🎬 Execution Video:</td>
                      <td style="padding: 4px 8px;"><a href="file:///${d.videoPath.replace(/\\/g, '/')}" target="_blank" style="color: #BE185D; font-weight: 600; text-decoration: underline;">${path.basename(d.videoPath)}</a> <span style="color: #64748B; font-size: 11px;">(${d.videoPath.replace(/\\/g, '/')})</span></td>
                    </tr>
                  ` : ''}
                  ${d.tracePath ? `
                    <tr>
                      <td style="padding: 4px 8px; font-weight: bold; color: #1E293B; vertical-align: top;">🔍 Playwright Trace:</td>
                      <td style="padding: 4px 8px;"><a href="file:///${d.tracePath.replace(/\\/g, '/')}" target="_blank" style="color: #6D28D9; font-weight: 600; text-decoration: underline;">${path.basename(d.tracePath)}</a> &nbsp;|&nbsp; <em>Run in terminal:</em> <code style="background-color: #EEF2F6; padding: 2px 6px; border-radius: 4px; font-size: 11px;">npx playwright show-trace "${d.tracePath.replace(/\\/g, '/')}"</code></td>
                    </tr>
                  ` : ''}
                </table>

                ${d.screenshotPath && fs.existsSync(d.screenshotPath) ? `
                  <div style="text-align: center; background-color: #0F172A; padding: 10px; border-radius: 6px;">
                    <div style="color: #94A3B8; font-size: 11px; margin-bottom: 6px; text-align: left;">📸 High-Resolution Failure Screenshot:</div>
                    <img src="cid:defect_ss_${idx + 1}" alt="${d.bugId} Failure Screenshot" style="max-width: 100%; height: auto; border-radius: 4px; display: block; margin: 0 auto;" />
                  </div>
                ` : ''}
              </div>

            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AWH Hospital Automation Execution Report - ${buildName}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F3F4F6; font-family: Cambria, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="max-width: 820px; margin: 20px auto; background-color: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08); border: 1px solid #E5E7EB;">
    
    <!-- Enterprise Hospital Header (#1B365D) with Clean Logo -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#1B365D" style="background-color: #1B365D; background: #1B365D; width: 100%;">
      <tr>
        <td style="padding: 24px 32px; color: #FFFFFF; font-family: Cambria, Arial, sans-serif;">
          <table cellpadding="0" cellspacing="0" border="0" style="width: 100%;">
            <tr>
              <td style="vertical-align: middle; width: 44px; padding-right: 14px;">
                <!-- Hospital Cross Logo Badge -->
                <div style="width: 40px; height: 40px; background-color: #2563EB; border-radius: 8px; text-align: center; line-height: 40px; font-size: 22px;">
                  🏥
                </div>
              </td>
              <td style="vertical-align: middle;">
                <div style="display: inline-block; background-color: #2563EB; padding: 3px 10px; border-radius: 12px; font-size: 10px; font-weight: bold; color: #FFFFFF; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px;">
                  ${isApiRun ? 'Enterprise Backend API, Portal & AI Platform' : 'Clinical Appointment Booking Platform'} • ${buildName}
                </div>
                <h1 style="margin: 2px 0 0 0; font-size: 22px; font-weight: 800; color: #FFFFFF; font-family: Cambria, Arial, sans-serif;">
                  AWH Hospital — ${isApiRun ? 'API Automation' : 'QA Automation'} Execution Report
                </h1>
                <p style="margin: 4px 0 0 0; font-size: 13px; color: #BFDBFE; font-family: Cambria, Arial, sans-serif;">
                  ${isApiRun ? 'Health & Auth • Portal Public API • HMS Core & Governance • WhatsApp Cloud • ORCH AI & Voice' : 'Smoke • New Patient • Existing Patient • WhatsApp • Asha AI Chatbot'}
                </p>
              </td>
            </tr>
          </table>
          <div style="margin-top: 14px; display: inline-block; background-color: rgba(255, 255, 255, 0.12); padding: 4px 12px; border-radius: 6px; font-size: 12px; color: #F1F5F9;">
            ⏰ Execution Window: <strong>${timeMetrics?.startTimeFormatted || formatDateTimeIST(new Date())}</strong>
          </div>
        </td>
      </tr>
    </table>

    <!-- Main Content Container -->
    <div style="padding: 24px 32px;">

      <!-- Status Banner -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${statusBg}" style="background-color: ${statusBg}; border: 1px solid ${statusBorder}; border-radius: 8px; margin-bottom: 24px;">
        <tr>
          <td style="padding: 16px 20px; font-family: Cambria, Arial, sans-serif;">
            <table width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="36" style="font-size: 24px; vertical-align: top; line-height: 1;">
                  ${statusIcon}
                </td>
                <td style="vertical-align: top; padding-left: 8px;">
                  <h2 style="margin: 0; font-size: 16px; color: ${statusColor}; font-weight: bold;">${statusHeading}</h2>
                  <p style="margin: 4px 0 0 0; font-size: 13px; color: ${statusColor}; line-height: 1.4;">
                    ${statusSubtext}
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Executive Metric KPI Table -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 24px; border-collapse: separate; border-spacing: 8px 0;">
        <tr>
          <td width="25%" align="center" bgcolor="#F8FAFC" style="background-color: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 8px; padding: 12px 8px; text-align: center;">
            <div style="font-size: 11px; font-weight: bold; color: #475569; text-transform: uppercase;">TOTAL SCENARIOS</div>
            <div style="font-size: 24px; font-weight: 800; color: #0F172A; margin-top: 4px;">${testList.length}</div>
          </td>
          <td width="25%" align="center" bgcolor="#ECFDF5" style="background-color: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 8px; padding: 12px 8px; text-align: center;">
            <div style="font-size: 11px; font-weight: bold; color: #065F46; text-transform: uppercase;">PASSED</div>
            <div style="font-size: 24px; font-weight: 800; color: #059669; margin-top: 4px;">${stats.passed}</div>
          </td>
          <td width="25%" align="center" bgcolor="#FEF2F2" style="background-color: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px; padding: 12px 8px; text-align: center;">
            <div style="font-size: 11px; font-weight: bold; color: #991B1B; text-transform: uppercase;">FAILED TOTAL</div>
            <div style="font-size: 24px; font-weight: 800; color: #DC2626; margin-top: 4px;">${totalNonPass}</div>
            <div style="font-size: 10px; color: #991B1B; margin-top: 2px;">${stats.failed} Defect · ${stats.error} Auto · ${stats.blocked} Blocked</div>
          </td>
          <td width="25%" align="center" bgcolor="#FFFBEB" style="background-color: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px; padding: 12px 8px; text-align: center;">
            <div style="font-size: 11px; font-weight: bold; color: #92400E; text-transform: uppercase;">SKIPPED</div>
            <div style="font-size: 24px; font-weight: 800; color: #D97706; margin-top: 4px;">${stats.skipped}</div>
          </td>
        </tr>
      </table>

      <!-- Pass Rate Progress Bar -->
      <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F8FAFC" style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; margin-bottom: 24px;">
        <tr>
          <td style="padding: 14px 16px;">
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 8px;">
              <tr>
                <td style="font-size: 12px; font-weight: bold; color: #334155; text-transform: uppercase;">PASS RATE SCORE</td>
                <td align="right" style="font-size: 14px; font-weight: 800; color: ${isAllPassed ? '#059669' : '#DC2626'};">${passRate}%</td>
              </tr>
            </table>
            <div style="background-color: #E2E8F0; height: 10px; border-radius: 5px; overflow: hidden;">
              <div style="background-color: ${isAllPassed ? '#10B981' : '#EF4444'}; width: ${passRate}%; height: 100%;"></div>
            </div>
          </td>
        </tr>
      </table>

      <!-- Suite Breakdown Section -->
      <div style="margin-bottom: 24px;">
        <h3 style="margin: 0 0 12px 0; font-size: 14px; font-weight: bold; color: #111827; text-transform: uppercase; letter-spacing: 0.5px;">
          📊 TEST SUITES SUMMARY
        </h3>
        <div style="border: 1px solid #E5E7EB; border-radius: 8px; overflow: hidden;">
          <table style="width: 100%; border-collapse: collapse; text-align: left;">
            <thead>
              <tr style="background-color: #F3F4F6; border-bottom: 2px solid #E5E7EB;">
                <th style="padding: 10px 14px; font-size: 12px; font-weight: bold; color: #4B5563;">Suite Name</th>
                <th style="padding: 10px 10px; font-size: 12px; font-weight: bold; color: #4B5563; text-align: center;">Total</th>
                <th style="padding: 10px 10px; font-size: 12px; font-weight: bold; color: #4B5563; text-align: center;">Passed</th>
                <th style="padding: 10px 10px; font-size: 12px; font-weight: bold; color: #4B5563; text-align: center;">Failed</th>
                <th style="padding: 10px 10px; font-size: 12px; font-weight: bold; color: #4B5563; text-align: center;">Duration</th>
                <th style="padding: 10px 10px; font-size: 12px; font-weight: bold; color: #4B5563; text-align: center;">Pass Rate</th>
                <th style="padding: 10px 14px; font-size: 12px; font-weight: bold; color: #4B5563; text-align: center;">Health</th>
              </tr>
            </thead>
            <tbody>
              ${suiteSummaryRowsHtml}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Detailed Test Scenarios Breakdown Table -->
      <div style="margin-top: 24px;">
        <h3 style="margin: 0 0 12px 0; font-size: 14px; font-weight: bold; color: #111827; text-transform: uppercase; letter-spacing: 0.5px;">
          📋 DETAILED TEST SCENARIOS BREAKDOWN (${testList.length})
        </h3>
        <div style="border: 1px solid #E5E7EB; border-radius: 8px; overflow: hidden;">
          <table style="width: 100%; border-collapse: collapse; text-align: left;">
            <thead>
              <tr style="background-color: #F3F4F6; border-bottom: 2px solid #E5E7EB;">
                <th style="padding: 10px 8px; font-size: 12px; font-weight: bold; color: #4B5563; text-align: center; width: 35px;">#</th>
                <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #4B5563;">Test Scenario / Flow</th>
                <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #4B5563;">Suite</th>
                <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #4B5563; text-align: center;">Duration</th>
                <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #4B5563; text-align: center;">Status</th>
                <th style="padding: 10px 12px; font-size: 12px; font-weight: bold; color: #4B5563; text-align: center;">Evidence (SS / Video / Trace)</th>
              </tr>
            </thead>
            <tbody>
              ${testRowsHtml}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Defect Cards Section -->
      ${defectsHtml}

    </div>

    <!-- Footer -->
    <div style="background-color: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 16px 32px; font-size: 11px; color: #64748B; text-align: center;">
      Generated automatically by AWH Hospital Enterprise Automation Suite • ${timeMetrics?.startTimeFormatted || formatDateTimeIST(new Date())}
    </div>

  </div>
</body>
</html>
  `;
}

/**
 * Compiles and dispatches the post-execution email report.
 */
async function sendEmailReport(preferredJsonPath) {
  const candidatePaths = [
    preferredJsonPath,
    path.join(__dirname, '..', 'test-results.json'),
    path.join(__dirname, '..', 'test-results-web.json'),
    path.join(__dirname, '..', 'test-results-api.json')
  ].filter(Boolean);
  let jsonPath = null;
  for (let i = 0; i < 25; i++) {
    if (preferredJsonPath && fs.existsSync(preferredJsonPath)) {
      jsonPath = preferredJsonPath;
      break;
    }
    const existing = candidatePaths
      .filter(p => fs.existsSync(p))
      .map(p => ({ p, mtime: fs.statSync(p).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime);
    if (existing.length > 0) {
      jsonPath = existing[0].p;
      break;
    }
    await new Promise(r => setTimeout(r, 200));
  }
  if (!jsonPath) {
    console.warn(`[send-email-report] No test-results.json found. Skipping report.`);
    return false;
  }

  let pwData = {};
  try {
    pwData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  } catch (err) {
    console.error(`❌ Failed to parse test results JSON: ${err.message}`);
    return false;
  }

  const isApiRun = path.basename(jsonPath).toLowerCase().includes('api') ||
    JSON.stringify(pwData?.config || '').toLowerCase().includes('api');
  const { stats, testList, defects, suiteSummaries, timeMetrics } = parseTestResults(pwData, isApiRun);
  const passRate = stats.total > 0 ? ((stats.passed / stats.total) * 100).toFixed(1) : '100.0';
  const htmlBody = buildHtmlEmail(stats, testList, defects, suiteSummaries, timeMetrics, isApiRun);

  // 1. Ensure output and runs directory exist strictly inside output/
  const outputDir = path.join(__dirname, '..', 'output');
  const runsDir = path.join(outputDir, 'runs');
  if (!fs.existsSync(outputDir)) {
    try {
      fs.mkdirSync(outputDir, { recursive: true });
    } catch (e) {}
  }
  if (!fs.existsSync(runsDir)) {
    try {
      fs.mkdirSync(runsDir, { recursive: true });
    } catch (e) {}
  }

  // Generate ISO-friendly timestamp for versioned archive (e.g., 2026-11-16_12-15-30)
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const runTimestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;

  // 2. Save latest HTML Report strictly into output/ and preserve timestamped run copy in output/runs/ (API isolated from Web)
  const htmlBase = isApiRun ? 'api-report-summary' : 'test-report-summary';
  const latestHtmlPath = path.join(outputDir, `${htmlBase}.html`);
  const archiveHtmlPath = path.join(runsDir, `${htmlBase}_${runTimestamp}.html`);
  try {
    fs.writeFileSync(latestHtmlPath, htmlBody, 'utf8');
    fs.writeFileSync(archiveHtmlPath, htmlBody, 'utf8');
    console.log(`📊 Generated Latest HTML Test Report: ${latestHtmlPath}`);
    console.log(`📁 Preserved Run Archive HTML Report: ${archiveHtmlPath}`);
  } catch (htmlErr) {
    console.warn(`⚠️ Could not save local HTML report: ${htmlErr.message}`);
  }

  // 3. Generate Microsoft Word (.docx) Defect Document strictly into output/ and preserve timestamped run copy in output/runs/
  let wordDocBuffer = null;
  const buildName = process.env.BUILD_NAME || (process.env.BUILD_NUMBER ? `Build ${process.env.BUILD_NUMBER}` : 'Build 8');
  const docxBaseName = `${buildName.replace(/\s+/g, '_')}_${isApiRun ? 'API_Report' : 'Booking'}`;
  const docxFileName = `${docxBaseName}.docx`;
  const latestDocxPath = path.join(outputDir, `${docxBaseName}.docx`);
  const archiveDocxPath = path.join(runsDir, `${docxBaseName}_${runTimestamp}.docx`);
  try {
    wordDocBuffer = await generateWordDefectDocument(stats, testList, defects, suiteSummaries, timeMetrics);
    fs.writeFileSync(latestDocxPath, wordDocBuffer);
    fs.writeFileSync(archiveDocxPath, wordDocBuffer);
    console.log(`📄 Generated Latest Microsoft Word Defect Document: ${latestDocxPath}`);
    console.log(`📁 Preserved Run Archive Word Document: ${archiveDocxPath}`);
  } catch (docErr) {
    console.warn(`⚠️ Failed to generate Word document: ${docErr.message}`);
  }

  // 3b. Generate Actual Excel Execution Report strictly for API runs
  if (isApiRun) {
    try {
      const wb = XLSX.utils.book_new();
      const summarySheetData = [
        { Metric: 'Build Name', Value: buildName },
        { Metric: 'Execution Timestamp (IST)', Value: formatDateTimeIST(new Date()) },
        { Metric: 'Start Time (ISO)', Value: timeMetrics.startTime },
        { Metric: 'End Time (ISO)', Value: timeMetrics.endTime },
        { Metric: 'Total Duration', Value: formatDuration(stats.duration) },
        { Metric: 'Total Executed Scenarios', Value: stats.total },
        { Metric: 'Passed', Value: stats.passed },
        { Metric: 'Failed (Defects)', Value: stats.failed },
        { Metric: 'Blocked (Env / Auth / Host)', Value: stats.blocked },
        { Metric: 'Skipped', Value: stats.skipped },
        { Metric: 'Pass Rate (%)', Value: `${passRate}%` },
        { Metric: 'HMS Base URL', Value: process.env.API_BASE_URL || '' },
        { Metric: 'ORCH Base URL', Value: process.env.ORCH_BASE_URL || '' },
        { Metric: 'Portal Base URL', Value: process.env.BASE_URL || '' },
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summarySheetData), 'Summary');

      const scenarioMetaMap = {};
      let inventoryRows = [];
      let dependencyRows = [];
      for (const wbName of ['hms_api_testdata.xlsx', 'whatsapp_api_testdata.xlsx']) {
        try {
          const wbPath = path.join(__dirname, '..', 'sample', 'api', wbName);
          if (fs.existsSync(wbPath)) {
            const metaWb = XLSX.readFile(wbPath);
            if (metaWb.Sheets['TestCases']) {
              for (const row of XLSX.utils.sheet_to_json(metaWb.Sheets['TestCases'])) {
                if (row.TestCaseId) scenarioMetaMap[String(row.TestCaseId).trim().toUpperCase()] = row;
              }
            }
            if (inventoryRows.length === 0 && metaWb.Sheets['EndpointInventory']) {
              inventoryRows = XLSX.utils.sheet_to_json(metaWb.Sheets['EndpointInventory']);
            }
            if (dependencyRows.length === 0 && metaWb.Sheets['DependencyMap']) {
              dependencyRows = XLSX.utils.sheet_to_json(metaWb.Sheets['DependencyMap']);
            }
          }
        } catch {}
      }

      const resultsRows = testList.map((t, i) => {
        const key = String(t.scenarioId || '').trim().toUpperCase();
        const meta = scenarioMetaMap[key] || {};
        return {
          No: i + 1,
          ScenarioId: t.scenarioId,
          ModuleName: meta.Module || t.suite || '',
          ScenarioTitle: t.title,
          ScenarioCategory: meta.ScenarioCategory || '',
          BusinessObjective: meta.BusinessObjective || '',
          Preconditions: meta.Preconditions || '',
          TestData: meta.Payload || meta.QueryParams || '',
          ApiEndpointsInvolved: `${t.httpMethod || meta.HttpMethod || ''} ${t.endpointUrl || meta.Endpoint || ''}`.trim(),
          ExecutionSteps: meta.ExecutionSteps || '',
          ExpectedResult: meta.ExpectedResult || (t.expectedStatus ? `HTTP ${t.expectedStatus}` : ''),
          ActualResult: t.actualStatus ? `HTTP ${t.actualStatus}` : (t.status === 'passed' ? 'Matched expected contract' : (t.errorMessage || '')),
          Status: String(t.status || '').toUpperCase(),
          DefectDetails: t.errorMessage || (t.status === 'passed' ? 'None' : ''),
          DurationMs: t.durationMs || 0,
        };
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(resultsRows), 'TestResults');

      const categoryAgg = {};
      for (const r of resultsRows) {
        const cat = r.ScenarioCategory || 'Uncategorized';
        if (!categoryAgg[cat]) categoryAgg[cat] = { ScenarioCategory: cat, Total: 0, Passed: 0, Failed: 0, Blocked: 0, Skipped: 0 };
        categoryAgg[cat].Total++;
        if (r.Status === 'PASSED') categoryAgg[cat].Passed++;
        else if (r.Status === 'BLOCKED') categoryAgg[cat].Blocked++;
        else if (r.Status === 'SKIPPED') categoryAgg[cat].Skipped++;
        else categoryAgg[cat].Failed++;
      }
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(Object.values(categoryAgg)), 'CategoryCoverage');
      if (inventoryRows.length > 0) {
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(inventoryRows), 'EndpointInventory');
      }
      if (dependencyRows.length > 0) {
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dependencyRows), 'DependencyMap');
      }

      const blockerRows = defects.map(d => ({
        BugId: d.bugId,
        ScenarioId: d.testCaseId,
        Suite: d.suite,
        Classification: d.failureClassification,
        Feature: d.feature,
        ExpectedResult: d.expectedResult,
        ActualResult: d.actualResult,
        Duration: d.duration,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(blockerRows), 'Defects_and_Blockers');

      const latestXlsxPath = path.join(outputDir, 'api-execution-report.xlsx');
      const archiveXlsxPath = path.join(runsDir, `api-execution-report_${runTimestamp}.xlsx`);
      XLSX.writeFile(wb, latestXlsxPath);
      XLSX.writeFile(wb, archiveXlsxPath);
      console.log(`📗 Generated Latest Excel Execution Report: ${latestXlsxPath}`);
      console.log(`📁 Preserved Run Archive Excel Report: ${archiveXlsxPath}`);
    } catch (xlsxErr) {
      console.warn(`⚠️ Failed to generate API Excel Execution Report: ${xlsxErr.message}`);
    }
  }

  // 3. Dispatch Email if enabled
  if (process.env.SEND_EMAIL_REPORT !== 'true') {
    console.log('ℹ️ Email dispatch skipped (SEND_EMAIL_REPORT != "true"). HTML and Word reports generated successfully on disk.');
    return true;
  }

  const emailTo = process.env.EMAIL_TO || 'Gunasekhar.Puttu@Tekisho.ai';
  const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
  const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
  const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
  const smtpPort = parseInt(process.env.SMTP_PORT || '465', 10);

  if (!smtpUser || !smtpPass) {
    console.warn('⚠️ SMTP credentials not configured. Skipping email dispatch.');
    return false;
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass
    },
    connectionTimeout: 10000
  });

  const attachments = [];
  if (wordDocBuffer) {
    attachments.push({
      filename: docxFileName,
      content: wordDocBuffer,
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  }

  defects.forEach((d, idx) => {
    if (d.screenshotPath && fs.existsSync(d.screenshotPath)) {
      attachments.push({
        filename: `${d.bugId}-screenshot.png`,
        path: d.screenshotPath,
        cid: `defect_ss_${idx + 1}`
      });
    }
  });

  const totalNonPass = stats.failed + stats.error + stats.blocked;
  const subject = `[${buildName}] AWH Hospital Automated QA Report - ${passRate}% Pass Rate (${stats.passed} Passed, ${totalNonPass} Failed: ${stats.failed} Defects/${stats.error} AutoErr/${stats.blocked} Blocked)`;

  try {
    const info = await transporter.sendMail({
      from: `"AWH Hospital QA Automation" <${smtpUser}>`,
      to: emailTo,
      subject: subject,
      html: htmlBody,
      attachments: attachments
    });
    console.log(`✅ Executive Email report with Word Doc (${docxFileName}) & Screenshots sent successfully to ${emailTo}!`);
    console.log(`   Message ID: ${info.messageId}`);
    console.log(`   Summary: Total=${testList.length}, Passed=${stats.passed}, Failed=${totalNonPass} (Defects=${stats.failed}, AutoErr=${stats.error}, Blocked=${stats.blocked}), Skipped=${stats.skipped} (${passRate}% Pass Rate)`);
    return true;
  } catch (mailErr) {
    if (mailErr.code === 'ENOTFOUND' || mailErr.code === 'ETIMEDOUT' || mailErr.code === 'ECONNREFUSED') {
      console.log(`ℹ️ Email dispatch skipped: unable to connect to ${smtpHost} (${mailErr.message}). Executive Word & HTML reports are preserved under output/.`);
    } else {
      console.warn(`⚠️ Email dispatch notice: ${mailErr.message}`);
    }
    return false;
  }
}

module.exports = {
  sendEmailReport,
  parseTestResults,
  buildHtmlEmail,
  generateWordDefectDocument
};

if (require.main === module) {
  sendEmailReport();
}
