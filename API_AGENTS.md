# AWH Hospital API Automation — Enterprise Framework Rules

> **Core Principles ("Real Data Driven", "Parameter Reusability", "Clear Stops & Business Flows", "Dual HTML + Allure Evidence", & "Zero Web Disruption"):**
> Every API test executes real end-to-end HTTP contracts driven 100% by `.env` + `sample/api/*.xlsx`, chains real runtime IDs cleanly across steps, prompts the tester for live SMS OTPs with a 60-second interactive wait when SMS delivery is active, attaches complete Request/Response evidence to both Playwright HTML and Allure reports, cleans up created QA resources, and leaves the 200-case Web automation suite completely untouched.

---

## 1. Web Isolation Boundary (Strict Protection Rule)

1. **Zero Web Disruption:**
   - Never modify `AGENTS.md`, `src/pages/*`, `src/tests/web/*`, `sample/web/*`, `playwright.web.config.ts`, or `scripts/validate-200-testcases.js` while working on API automation.
   - Keep API JSON outputs (`test-results-api.json`), Playwright HTML output (`playwright-report/api/`), Executive API HTML (`output/api-report-summary.html`), and Executive API Word reports (`output/<BuildName>_API_Report.docx`) strictly isolated from Web deliverables (`test-results.json`, `playwright-report/`, `output/test-report-summary.html`, `output/<BuildName>_Booking.docx`).

---

## 2. Layer 1 — Shared API Core, Evidence Attachment & Interactive OTP (`src/api/core/*`, `src/utils/*`)

1. **Generic HTTP Engine (`ApiClient.ts`) — Parameter Reusability & Audit Proof:**
   - All API suites route HTTP calls (`get`, `post`, `put`, `patch`, `delete`) exclusively through `ApiClient` — zero raw `fetch`/`axios`/inline `request` hacks inside specs.
   - Every executed request captures exact start-to-finish latency (ms), masks sensitive tokens/passwords safely, logs structured request/response cards in the console, and attaches **both Request (Method, URL, Query/Payload) and Response (Status Code, Latency, Headers, Body JSON/Text)** to Playwright `testInfo` and Allure steps so HTML and Allure reports show exact proof for every feature.
2. **Strict Configuration & Zero Stale Fallbacks (`env.ts`, `AuthHelper.ts`, `DynamicEntityResolver.ts`):**
   - Never hardcode stale IPs (such as `13.205.179.0`) or `|| '...'` dummy credentials in `AuthHelper.ts`, `HmsConfig.ts`, `WhatsAppConfig.ts`, or spec files.
   - Base URLs (`API_BASE_URL` for HMS Core, `ORCH_BASE_URL` for AWH AI/WhatsApp Orchestrator), admin credentials (`API_EMAIL`, `API_PASSWORD`), and verified tester profile details (`TEST_PHONE`, `TEST_PATIENT_NAME`) come strictly from active `.env` + `Config` Excel sheets. Missing required config must fail fast.
3. **Strict Real-Value Response Verification (`ResponseValidator.ts`):**
   - Validate exact expected HTTP status code(s) for the specific scenario (e.g., `200`/`201` for positive creation, `400`/`422` for validation failures, `401`/`403` for security rejections). **Never** mask broken APIs using multi-category lists like `[200, 201, 400, 409]` or `[200, 204, 403]` on positive tests.
   - Validate three levels on every functional endpoint:
     1. **Transport & SLA:** Exact status code + latency within Excel/endpoint SLA + `Content-Type`.
     2. **Contract Schema:** Structural validation via `src/api/schemas/*` (Zod schemas) — zero crashes on non-JSON errors.
     3. **Real Business Output Values:** Assert actual returned field values against sent Excel inputs and chained runtime IDs (matching patient name/mobile, doctor/department assignment, package price/day policy rules, booking state transitions, persisted updates on read-back).
4. **Live 60-Second Interactive Console OTP Verification (`src/utils/*`):**
   - For positive patient OTP verification endpoints (Send Verification OTP -> Confirm Verification OTP, and Standalone OTP Send -> Verify):
     - If the backend returns a test/dev OTP or `LIVE_TEST_OTP` is set in `.env`, use it directly.
     - Otherwise, pause with a direct OS-terminal console reader (`\\\\.\\CON` on Windows, `/dev/tty` on Unix) for **60 seconds (1 minute)** (`API_OTP_WAIT_SECONDS`, default `60`) displaying a clear prompt sentence containing the target mobile number (e.g., `"📲 OTP sent to your mobile (<phone>). Please enter the 6-digit OTP on your side within 60 seconds and press Enter:"`).
     - Never silently substitute `'000000'` in a positive verification test case. Reserve `'000000'`, `'ABCDEF'`, missing fields, and expired OTPs strictly for dedicated Negative OTP test cases.
     - If no OTP is entered within 60 seconds, fail with an explicit `BLOCKED (Env)` OTP timeout message so reporting buckets it under Blocked rather than an Application Defect.

---

## 3. Layer 2 — Domain Clients, Endpoints, Schemas & Excel Loaders (`src/api/endpoints/*`, `src/api/hms/*`, `src/api/whatsapp/*`, `src/api/schemas/*`, `src/utils/*TestData.ts`)

1. **Single Source of Route Constants & Parameter Builders (`HmsEndpoints.ts`, `OrchEndpoints.ts`):**
   - Define every static route and parameterized path builder once (`HMS.*`, `ORCH.*`). Specs must never concatenate hardcoded URI strings.
2. **Complete Domain Service Clients (`HmsClient.ts`, `WhatsAppClient.ts`, and AI/Voice `OrchClient.ts`):**
   - Every endpoint family across both HMS Core (Health, Auth, Roles, Permissions, Departments, Doctors, Consultation Services, Packages, Availability/Schedules/Overrides/Closures, Calendar, Walk-in, Patients, OTP/Consents, Bookings/Reschedule/Check-in/Queue, Reception, Reports, Search, Enquiries, Audit, Notifications/Templates, Organizations, Users, Invites, Feature Flags) and AI/WhatsApp/Voice Orchestrator (Auth, AI Chat, SSE Stream, Knowledge Base RAG, Memory, Workflows, MCP, Chatbot Builder, Meta Webhooks/Flows, Bots, Conversations, Messages, Template Config, Voice Sessions/Agents/Calls/Telephony) must have clean reusable methods accepting parameterized inputs from Excel + runtime IDs.
3. **Runtime Chaining Stores (`HmsTokenStore.ts`, `WhatsAppTokenStore`):**
   - Capture real IDs at runtime (`accessToken`, `orgId`, `userId`, `departmentId`, `doctorId`, `packageId`, `patientId`, `bookingId`, `queueId`, `scheduleId`, `botId`, `conversationId`, `voiceSessionId`, `voiceAgentId`). Never substitute synthetic UUIDs or mock IDs like `'mock-dyn-uuid-01'`.
4. **Pure Excel Data Loaders (`hmsTestData.ts`, `whatsappTestData.ts`):**
   - Load every scenario row (`EndpointKey`/`TestCaseId`, `HttpMethod`, `RoutePath`, `RequestPayload`, `QueryParams`, `PathParamMap`, `ExpectedStatus`, `ExpectedResponseKeys`, `ExpectedBusinessAssertions`, `MaxLatencyMs`) cleanly from `sample/api/hms_api_testdata.xlsx` and `sample/api/whatsapp_api_testdata.xlsx`.
   - Eliminate per-test inline fallback objects once all Excel rows are populated — missing Excel scenario IDs or invalid JSON payloads must fail fast as test data configuration errors.

---

## 4. Layer 3 — API Specs (`src/tests/api/**/*.spec.ts`) & Master Excel Workbooks (`sample/api/*.xlsx`)

1. **100% Real Test Data & Personal Patient Profile in Excel (Zero Pre-Baked Fake Results):**
   - Store Gunasekher P's verified QA patient profile (`TEST_PATIENT_NAME`, `TEST_PHONE`, verified email, city/state/pincode, preferred doctor `Dr. KVNN. Santhosh Murthy`) cleanly in `Config` + scenario rows across `sample/api/hms_api_testdata.xlsx` and `sample/api/whatsapp_api_testdata.xlsx` (synchronized with `.env` overrides).
   - Excel sheets must represent **real test specifications and real test data only** — remove all pre-filled fake execution results (`ActualStatusCode: "200 OK (Verified)"`, `"id": "mock-dyn-uuid-01"`, `"Zero Defects Detected"`). Real results are produced exclusively by live Playwright runs.
2. **Clear Flow Order & Clear Blocker/Cleanup Stops:**
   - Structure execution with explicit, predictable checkpoints:
     - **Gate 1 — Connectivity & Authentication Stop:** Probe `/health`, `/readiness`, and login JWT once in `beforeAll`. If the API host is offline (`ECONNREFUSED`/`ENOTFOUND`/`502`/`503`) or `.env` credentials fail before functional tests begin, emit `BLOCKED (Env)` cleanly instead of running downstream steps blindly.
     - **Gate 2 — Master Data & Availability Discovery:** Dynamically resolve real `departmentId`, `doctorId`, `packageId`, `locationId`, and genuinely open upcoming `date`/`slotTime` (honoring Silver/Gold/Platinum day and schedule rules).
     - **Gate 3 — Patient Intake & Live 60s OTP Authentication:** Run duplicate check -> patient create/lookup -> interactive 60-second OTP verify flow -> consents & communication preferences read-back verification.
     - **Gate 4 — Appointment Lifecycle & Read-Back Proof:** Create booking -> GET booking by ID & verify exact sent values -> Reschedule & confirm slot changed -> Check-in -> Queue progression (Call / Done) -> Attendance/Completion or Cancellation -> Final GET verification.
     - **Gate 5 — Omnichannel AI, RAG, WhatsApp & Voice Verification:** Execute real Meta webhook handshakes, protected-template deletion guardrails (all 13 live production templates strictly read-only / never deleted), AI Chat & RAG search semantic relevance checks, Chatbot Builder, and Voice Session/Call contracts.
     - **Gate 6 — Mandatory Resource Teardown Stop:** Clean up every temporary booking, test patient draft, QA invite, closure, test bot, or test template created by automation inside cleanup hooks/steps (`try/finally` or dedicated teardown tests) so QA environments stay spotless.
3. **Full Testing Pillars Across All Endpoints (Zero `test.skip` Hiding):**
   - Cover Functional Happy-Path E2E, Negative Validation (`400`/`404`/`422`), Auth/Security/RBAC (`401`/`403`, BOLA/IDOR, Mass Assignment, SQLi/XSS/Injection, Protected-Resource Guardrails), Boundary/Unicode (`9390406658` formatting, Telugu/Hindi UTF-8, pagination), Concurrency/Idempotency, and Schema + Performance SLA tests cleanly.
   - Never hide missing seeded records or unimplemented routes behind silent `test.skip`; either dynamically create + clean up prerequisite records via API or assert the honest expected state.

---

## 5. Reporting Completeness (Playwright HTML, Allure, Console, Executive Word/HTML)

1. **Zero Missing Features in Playwright HTML & Allure (`playwright.api.config.ts`, `allureSetup.ts`):**
   - Every API spec initializes `setupAllureEnvironment('api')` so Allure displays **HMS API Base URL**, **ORCH AI Base URL**, **Target Environment**, **Build Metadata**, and **API Failure Categories** (`Contract / Product Defect`, `Blocked (Network / Server Unavailable / OTP Timeout)`, `Automation Error`).
   - Every test attaches clean step-level Request & Response JSON/text payloads to both `testInfo` (for `playwright-report/api/index.html`) and `allure` (for `allure-report/index.html`), alongside Zod schema and SLA latency timing results.
2. **Accurate Console & Deliverable Separation (`ConsoleStepReporter.ts`, `globalTeardown.ts`, `send-email-report.js`):**
   - Clear stale `test-results-api.json` cleanly at the start of API runs (leaving Web's `test-results.json` untouched).
   - Display the live API URLs in the console header banner (not the Web booking form URL), tag channels clearly (`HMS API`, `ORCH AI API`, `WhatsApp API`), print clickable `file:line:column` navigation links for any failed/blocked API test, and save API Word/HTML summary deliverables under distinct API filenames inside `output/` (never overwriting Web reports).
   - Strictly classify `ECONNREFUSED`/`502`/`503`/OTP-60s-timeout as `🚧 BLOCKED (ENV)`, status/schema/business mismatches as `🐞 DEFECT`, and Playwright runner/test bugs as `⚙️ AUTO ERR`.

---

## 6. Verification Checklist (After Any API Framework Update)

1. `npx tsc --noEmit` exits `0`.
2. Static compliance confirms zero `|| '...'` dummy defaults in updated API clients/specs, zero hardcoded `13.205.179.0` literals, zero `test.skip`, and zero silent multi-category `[200, 400, 409]` assertions.
3. `npx playwright test --config=playwright.api.config.ts --list` discovers every API scenario cleanly with Excel data parity.
4. **Web Non-Disruption Check:** `npx playwright test --config=playwright.web.config.ts --project=chrome --list` still lists exact `200 tests in 14 files`, and `node scripts/validate-200-testcases.js` passes unchanged.
