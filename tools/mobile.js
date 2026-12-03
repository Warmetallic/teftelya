// Два отдельных браузерных профиля игры. Профили и движки лежат внутри node_modules.
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
process.env.PLAYWRIGHT_BROWSERS_PATH ??= '0';
const { devices, chromium, webkit } = require('playwright');

const root = path.resolve(__dirname, '..');
const profiles = {
  android: {engine: chromium, device: devices['Pixel 7']},
  iphone: {engine: webkit, device: devices['iPhone 13']},
};
const draft = 'https://yandex.ru/games/app/659492?draft=true&lang=ru';
const entry = path.join(root, 'dist/index.html');

async function openMobile(args) {
  const platform = args.find(arg => arg !== '--draft') || 'android';
  if (args.some(arg => arg !== '--draft' && !Object.hasOwn(profiles, arg)) || args.filter(arg=>arg!=='--draft').length > 1)
    throw new Error('npm run mobile -- [android|iphone] [--draft]');
  const online = args.includes('--draft');
  if (!online && !fs.existsSync(entry)) throw new Error('Сначала соберите игру: npm run build');
  const {engine,device} = profiles[platform];
  const dir = path.join(root,'node_modules/.cache/teft-mobile/profiles',platform);
  const context = await engine.launchPersistentContext(dir,{...device,headless:false,locale:'ru-RU'});
  try {
    const page = context.pages()[0] || await context.newPage();
    await page.goto(online ? draft : pathToFileURL(entry).href,{waitUntil:'domcontentloaded'});
    console.log(platform, device.viewport, online ? 'Закрытый черновик Яндекс Игр' : 'Локальная сборка');
  } catch (error) {
    await context.close();
    throw error;
  }
}

module.exports = {profiles,root};
if (require.main===module) openMobile(process.argv.slice(2)).catch(error=>{
  console.error(error.message); process.exitCode=1;
});
