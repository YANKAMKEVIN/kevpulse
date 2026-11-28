import { defineConfig, devices } from '@playwright/test';

// Serveur toujours lancé par Playwright (jamais réutilisé : un autre jeu peut occuper le port).
// Navigateur préinstallé éventuel (environnements sans téléchargement) : PW_CHROMIUM=/chemin/chrome
const PORT = Number(process.env.PW_PORT ?? 4173);
const launchOptions = process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {};

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.ts',
  timeout: 240_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'off', launchOptions },
  webServer: { command: `npx vite preview --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: false, timeout: 60_000 },
  projects: [
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 }, launchOptions }, testIgnore: /mobile\.spec/ },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true, launchOptions }, testMatch: /mobile\.spec/ },
  ],
});
