const path = require('node:path');
const os = require('node:os');
const { defineConfig, devices } = require('@playwright/test');

const port = process.env.TEMPLAR_TEST_PORT || 4173;
const origin = `http://127.0.0.1:${port}`;
const chromiumExecutable = process.env.TEMPLAR_CHROMIUM_PATH;

module.exports = defineConfig({
  testDir: '.',
  outputDir: process.env.TEMPLAR_TEST_OUTPUT || path.join(os.tmpdir(), 'templar-playwright-results'),
  timeout: 35000,
  expect: { timeout: 7000 },
  workers: 1,
  use: {
    baseURL: origin,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `python3 -m http.server ${port} --bind 127.0.0.1`,
    cwd: path.resolve(__dirname, '..'),
    url: origin,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['iPad Pro 11 landscape'],
        browserName: 'chromium',
        defaultBrowserType: 'chromium',
        launchOptions: chromiumExecutable ? { executablePath: chromiumExecutable } : undefined,
      },
    },
    {
      name: 'webkit',
      use: { ...devices['iPad Pro 11 landscape'], browserName: 'webkit' },
    },
  ],
});
