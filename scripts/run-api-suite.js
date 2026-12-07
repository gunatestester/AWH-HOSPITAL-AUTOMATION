/**
 * Executes an API Playwright command directly via Playwright's Node CLI (preserving pipes in --grep-invert
 * and inherited console I/O for 60s SMS OTP prompts), then builds Allure + API HTML/Word reports.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

async function main() {
  const args = process.argv.slice(2);
  const root = path.join(__dirname, '..');
  const isListOnly = args.includes('--list');
  const runStartMs = Date.now();

  const allureDir = path.join(root, 'allure-results');
  if (!isListOnly) {
    try {
      fs.rmSync(allureDir, { recursive: true, force: true });
    } catch {}
    for (const cacheName of ['.hms-auth-run-cache.json', '.orch-auth-run-cache.json', '.hms-runtime-vars-cache.json', '.hms-runtime-state.json']) {
      try {
        const cacheFile = path.join(root, 'test-results', cacheName);
        if (fs.existsSync(cacheFile)) fs.unlinkSync(cacheFile);
      } catch {}
    }
  }

  const pwCli = require.resolve('@playwright/test/cli');
  const pwArgs = [pwCli, 'test', '--config=playwright.api.config.ts', ...args];
  const pwResult = spawnSync(process.execPath, pwArgs, { cwd: root, stdio: 'inherit', shell: false });

  if (isListOnly) {
    process.exit(typeof pwResult.status === 'number' ? pwResult.status : 0);
  }

  const apiJsonPath = path.join(root, 'test-results-api.json');
  const apiHtmlPath = path.join(root, 'output', 'api-report-summary.html');
  const reportAlreadyFresh =
    fs.existsSync(apiHtmlPath) && fs.statSync(apiHtmlPath).mtimeMs >= runStartMs;

  if (fs.existsSync(apiJsonPath) && !reportAlreadyFresh) {
    try {
      const { sendEmailReport } = require('./send-email-report');
      await sendEmailReport(apiJsonPath);
    } catch (err) {
      console.warn('API HTML/Word summary warning:', err && err.message ? err.message : err);
    }
  }

  if (fs.existsSync(allureDir) && fs.readdirSync(allureDir).length > 0) {
    spawnSync('npx', ['allure', 'generate', 'allure-results', '--clean', '-o', 'allure-report'], {
      cwd: root,
      stdio: 'inherit',
      shell: true,
    });
  }

  process.exit(typeof pwResult.status === 'number' ? pwResult.status : 1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
