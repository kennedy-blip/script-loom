import { defineConfig } from '@playwright/test';
const local = process.env.LOOM_TEST_ORIGIN;
export default defineConfig({
  testDir:'tests/browser', workers:1, timeout:45000,
  use:{
    browserName:'chromium',baseURL:local||'http://localhost:4173', reducedMotion:'reduce',
    viewport:{width:1366,height:820},
    launchOptions: process.env.CHROMIUM_PATH?{
      executablePath:process.env.CHROMIUM_PATH,
      args:['--disable-gpu-compositing','--enable-unsafe-swiftshader','--no-sandbox']
    }:{}
  },
  webServer:local?undefined:{ command:'npm run preview -- --strictPort', url:'http://localhost:4173', reuseExistingServer:false }
});
