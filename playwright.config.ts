import { defineConfig, devices } from '@playwright/test';

// Navigateur préinstallé éventuel (environnements sans téléchargement) : PW_CHROMIUM=/chemin/chrome
const launchOptions = process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {};

export default defineConfig({
  testDir: 'e2e',
  timeout: 240_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:4173', trace: 'off', launchOptions },
  webServer: { command: 'npm run preview', port: 4173, reuseExistingServer: !process.env.CI, timeout: 60_000 },
  projects: [
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 }, launchOptions }, testIgnore: /mobile\.spec/ },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true, launchOptions }, testMatch: /mobile\.spec/ },
  ],
});
