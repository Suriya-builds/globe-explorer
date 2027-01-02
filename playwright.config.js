import { defineConfig, devices } from '@playwright/test';

/*
 * Browser tests on the real site build (the one GitHub Pages serves), with the
 * real 3D globe. WebGL runs in software (SwiftShader), so no graphics card is
 * needed. CHROMIUM_PATH can point at a local Chromium when Playwright's own
 * browser download isn't available.
 */
const swiftshader = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const launchOptions = process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH, args: [...swiftshader, '--no-sandbox', '--in-process-gpu', '--no-zygote'] }
  : { args: swiftshader };

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.js',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173/',
    launchOptions,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, launchOptions }, testIgnore: '**/phone.e2e.js' },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, launchOptions }, testMatch: '**/phone.e2e.js' },
  ],
  webServer: {
    command: 'npm run build:site && npx vite preview --mode demo --outDir dist-demo --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
