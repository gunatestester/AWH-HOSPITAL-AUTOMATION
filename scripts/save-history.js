/**
 * @file save-history.js
 * @description
 * Copies allure-report/history to allure-results/history to preserve historical trends
 * across sequential test runs.
 */

const fs = require('fs');
const path = require('path');

const reportHistoryDir = path.resolve(process.cwd(), 'allure-report', 'history');
const resultsHistoryDir = path.resolve(process.cwd(), 'allure-results', 'history');

if (fs.existsSync(reportHistoryDir)) {
  if (!fs.existsSync(resultsHistoryDir)) {
    fs.mkdirSync(resultsHistoryDir, { recursive: true });
  }
  const files = fs.readdirSync(reportHistoryDir);
  for (const file of files) {
    fs.copyFileSync(
      path.join(reportHistoryDir, file),
      path.join(resultsHistoryDir, file)
    );
  }
  console.log(`✅ [Allure] Preserved ${files.length} history trend files from previous run.`);
} else {
  console.log('ℹ️ [Allure] No existing allure-report/history directory found. Fresh history initiated.');
}

