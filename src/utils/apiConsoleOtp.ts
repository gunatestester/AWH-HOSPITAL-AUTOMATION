/**
 * @file apiConsoleOtp.ts
 * @description
 * Interactive OS-terminal SMS OTP prompt for API verification suites.
 * Pauses cleanly with a clear human instruction and configurable 60-second (1 minute) wait
 * when live backend endpoints deliver OTPs via SMS without exposing dev OTP codes in JSON.
 * Classifies expired waits as explicit `BLOCKED (Env)` rather than false application defects.
 */

import fs from 'fs';
import readline from 'readline';
import { logger } from './logger';

/**
 * Prompts the QA engineer at the live OS terminal to enter the SMS OTP delivered to their phone.
 *
 * @param {string} phone - Masked or formatted mobile number receiving the SMS OTP.
 * @param {number} [waitSeconds=60] - Wait window in seconds (defaults to 60 seconds / 1 minute).
 * @returns {Promise<string>} Valid trimmed OTP entered by the user.
 */
export async function promptConsoleForApiOtp(phone: string, waitSeconds: number = 60): Promise<string> {
  const timeoutSec = Number.isFinite(waitSeconds) && waitSeconds > 0 ? Math.floor(waitSeconds) : 60;
  const timeoutMs = timeoutSec * 1000;

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    let openedFd: number | null = null;
    let inputStream: NodeJS.ReadableStream = process.stdin;

    try {
      if (process.platform === 'win32') {
        try {
          openedFd = fs.openSync('CONIN$', 'r');
        } catch {
          openedFd = fs.openSync('\\\\.\\CON', 'r');
        }
        inputStream = fs.createReadStream(null as any, { fd: openedFd, autoClose: false });
      } else {
        openedFd = fs.openSync('/dev/tty', 'r');
        inputStream = fs.createReadStream(null as any, { fd: openedFd, autoClose: false });
      }
    } catch {
      inputStream = process.stdin;
    }

    const cleanup = () => {
      try {
        rl.close();
      } catch {}
      if (openedFd !== null) {
        try {
          fs.closeSync(openedFd);
        } catch {}
        openedFd = null;
      }
    };

    logger.otpWait(timeoutSec, phone);
    const banner =
      '\n================================================================================\n' +
      `📲 OTP sent to your mobile (${phone}).\n` +
      `👉 Please enter the 6-digit OTP on your side within ${timeoutSec} seconds (1 minute) and press Enter:\n` +
      '================================================================================\n';
    process.stdout.write(banner);

    const rl = readline.createInterface({
      input: inputStream,
      output: process.stdout,
      terminal: false,
    });

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(
        new Error(
          `BLOCKED (Env): Manual API OTP was not entered within ${timeoutSec}s for mobile ${phone}. Please enter the SMS OTP on your side within ${timeoutSec}s.`
        )
      );
    }, timeoutMs);

    const onLine = (line: string) => {
      const cleaned = String(line || '').trim();
      if (!cleaned) {
        console.log(`⚠️ Empty input received. Please enter the OTP for ${phone} and press Enter:`);
        return;
      }
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(cleaned);
    };

    rl.on('line', onLine);
    rl.on('error', () => {
      // Fall through cleanly to timeout error if console stream cannot be read
    });
  });
}
