import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir:'./test',
  testMatch:'**/*.spec.js',
  use:{
    baseURL:'http://127.0.0.1:18787',
    launchOptions:{executablePath:process.env.SATL_CHROMIUM || undefined}
  },
  webServer:{command:'npm start',url:'http://127.0.0.1:18787/health/ready',env:{DB_PATH:':memory:',PORT:'18787'}}
});
