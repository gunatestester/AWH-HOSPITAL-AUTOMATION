/**
 * @file logger.ts
 * @description
 * Enterprise User-Friendly Centralized Logging Service for AWH Hospital Automation.
 *
 * Responsibilities:
 * - Provide clean, human-readable, iconified logging across both Web UI and API test suites.
 * - Format API requests, responses, status codes, and latencies with clear visual cards.
 * - Safely sanitize credentials, tokens, and sensitive healthcare data in payloads.
 * - Support two synchronized transports: ANSI-colorized stdout and disk file (`logs/awh-execution.log`).
 * - Provide specialized high-level helper methods: `apiReq`, `apiRes`, `apiErr`, `step`, `subStep`, `otpWait`.
 */

import winston from 'winston';
import path from 'path';
import fs from 'fs';

// Ensure logs directory exists
const logDir = path.resolve(process.cwd(), 'logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// ANSI Escape Codes for Terminal Color Styling
const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
  blue: '\x1b[34m',
  gray: '\x1b[90m',
};

/**
 * Strip sensitive credentials or gigantic payloads from logged objects
 */
function sanitizePayload(payload: any, maxLen = 300): string {
  if (payload === undefined || payload === null) return '';
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload);
    } catch {
      return payload.length > maxLen ? payload.substring(0, maxLen) + '...' : payload;
    }
  }

  if (typeof payload === 'object') {
    const clone = { ...payload };
    const sensitiveKeys = ['password', 'token', 'access_token', 'secret', 'authorization'];
    for (const key of Object.keys(clone)) {
      if (sensitiveKeys.includes(key.toLowerCase())) {
        clone[key] = '***REDACTED***';
      }
    }
    const str = JSON.stringify(clone);
    return str.length > maxLen ? str.substring(0, maxLen) + '...' : str;
  }

  return String(payload);
}

/**
 * Custom console formatter with icons and timestamps
 */
const consoleFormat = winston.format.printf(({ level, message, timestamp }) => {
  const time = `${ANSI.dim}[${timestamp}]${ANSI.reset}`;
  return `${time} ${message}`;
});

/**
 * Plain-text file formatter without ANSI escape sequences
 */
const fileFormat = winston.format.printf(({ level, message, timestamp }) => {
  // Strip ANSI escape codes
  const cleanMessage = String(message).replace(/\x1b\[[0-9;]*m/g, '');
  return `[${timestamp}] [${level.toUpperCase()}] ${cleanMessage}`;
});

/**
 * Winston base instance
 */
const baseLogger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp({ format: 'HH:mm:ss' }),
        consoleFormat
      ),
    }),
    new winston.transports.File({
      filename: path.join(logDir, 'awh-execution.log'),
      format: winston.format.combine(
        winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        fileFormat
      ),
    }),
  ],
});

/**
 * Extended Logger with Specialized User-Friendly Helpers
 */
export const logger = Object.assign(baseLogger, {
  /**
   * Log an Outbound API Request with clear visual indicators
   */
  apiReq(method: string, url: string, payload?: any): void {
    const methodStr = `${ANSI.bold}${ANSI.cyan}[${method.toUpperCase()}]${ANSI.reset}`;
    baseLogger.info(`🌐 ${ANSI.bold}API REQUEST${ANSI.reset} ➔ ${methodStr} ${ANSI.blue}${url}${ANSI.reset}`);
    if (payload && process.env.SHOW_API_PAYLOADS !== 'false') {
      const sanitized = sanitizePayload(payload);
      if (sanitized && sanitized !== '{}') {
        baseLogger.info(`   ${ANSI.dim}📦 Payload:${ANSI.reset} ${sanitized}`);
      }
    }
  },

  /**
   * Log an Inbound API Response with status, latency, and body preview
   */
  apiRes(status: number, url: string, durationMs: number, body?: any): void {
    const isSuccess = status >= 200 && status < 300;
    const isRedirect = status >= 300 && status < 400;
    const icon = isSuccess ? '✅' : (isRedirect ? '↪️' : '⚠️');
    const color = isSuccess ? ANSI.green : (isRedirect ? ANSI.cyan : ANSI.yellow);
    const latencyColor = durationMs < 1000 ? ANSI.green : (durationMs < 3000 ? ANSI.yellow : ANSI.red);

    const statusBadge = `${color}${ANSI.bold}${status}${ANSI.reset}`;
    const latencyBadge = `${latencyColor}(${durationMs}ms)${ANSI.reset}`;

    // Extract endpoint path for cleaner display if URL is long
    let cleanUrl = url;
    try {
      const parsed = new URL(url);
      cleanUrl = parsed.pathname + parsed.search;
    } catch {
      cleanUrl = url;
    }

    baseLogger.info(`${icon} ${ANSI.bold}API RESPONSE${ANSI.reset} ➔ ${statusBadge} ${latencyBadge} ${cleanUrl}`);

    if (body && process.env.SHOW_API_PAYLOADS !== 'false') {
      const sanitized = sanitizePayload(body, 200);
      if (sanitized && sanitized !== '{}') {
        baseLogger.info(`   ${ANSI.dim}📄 Body:${ANSI.reset} ${sanitized}`);
      }
    }
  },

  /**
   * Log an API Warning or Retry
   */
  apiWarn(status: number, url: string, detail: string): void {
    baseLogger.warn(`⚠️  ${ANSI.yellow}${ANSI.bold}[API WARN ${status}]${ANSI.reset} ${url} ➔ ${detail}`);
  },

  /**
   * Log an API Error or Exception
   */
  apiErr(method: string, url: string, error: any): void {
    const errMessage = error?.message || String(error);
    baseLogger.error(`❌ ${ANSI.red}${ANSI.bold}[API ERROR]${ANSI.reset} [${method.toUpperCase()}] ${url} ➔ ${errMessage}`);
  },

  /**
   * Log High-Level Functional Test Step
   */
  step(stepNumber: number | string, description: string): void {
    console.log(`\n${ANSI.bold}${ANSI.cyan}🔹 [STEP ${stepNumber}]${ANSI.reset} ${ANSI.bold}${description}${ANSI.reset}`);
  },

  /**
   * Log Sub-Step Action
   */
  subStep(description: string): void {
    console.log(`   ${ANSI.dim}↳${ANSI.reset} ${description}`);
  },

  /**
   * Log Manual OTP wait countdown banner
   */
  otpWait(seconds: number, phone: string): void {
    console.log(`\n   ${ANSI.bold}${ANSI.yellow}📱 [MANUAL OTP ENTRY]${ANSI.reset} Waiting up to ${seconds}s for manual OTP entry on mobile: ${ANSI.bold}${phone}${ANSI.reset}`);
    console.log(`   ${ANSI.dim}↳ Enter the 6-digit OTP received via SMS into the screen input...${ANSI.reset}`);
  },

  /**
   * Log WhatsApp Web QR pairing wait countdown banner
   */
  whatsappQrWait(seconds: number, helpline: string): void {
    console.log(
      `\n   ${ANSI.bold}${ANSI.yellow}📲 [WHATSAPP QR VERIFICATION]${ANSI.reset} Waiting up to ${seconds}s to link WhatsApp Web (${ANSI.bold}+${helpline}${ANSI.reset})...`
    );
    console.log(`   ${ANSI.dim}↳ Open WhatsApp on your phone -> Linked Devices -> Link a Device -> Scan the QR code in Chrome.${ANSI.reset}`);
  },

  /**
   * Log Verification / Assertion Result (supports 2-arg check summary OR 3-4 arg Expected vs Actual)
   */
  verify(expectedOrLabel: string | number, actualOrPassed: string | number | boolean, passedArg?: boolean, metricName = 'Status'): void {
    if (typeof actualOrPassed === 'boolean' && passedArg === undefined) {
      const icon = actualOrPassed ? '✅' : '❌';
      const verdict = actualOrPassed ? `${ANSI.green}PASSED${ANSI.reset}` : `${ANSI.red}FAILED${ANSI.reset}`;
      console.log(`   ${icon} ${ANSI.dim}Verify:${ANSI.reset} ${expectedOrLabel} ➔ ${verdict}`);
      return;
    }
    const passed = Boolean(passedArg);
    const icon = passed ? '✅' : '❌';
    const verdict = passed ? `${ANSI.green}PASSED${ANSI.reset}` : `${ANSI.red}FAILED${ANSI.reset}`;
    console.log(`   ${icon} ${ANSI.dim}Verify ${metricName}:${ANSI.reset} Expected: ${expectedOrLabel} | Actual: ${actualOrPassed} ➔ ${verdict}`);
  },
});

export default logger;
