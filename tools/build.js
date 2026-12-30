// node tools/build.js — dist/index.html (всё в одном файле) + dist/teftelya.zip; прогоняет smoke по собранному файлу.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), DIST = path.join(ROOT, 'dist');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const m = html.match(/<!-- src -->([\s\S]*?)<!-- \/src -->/);
if (!m) throw new Error('index.html: нет маркеров <!-- src --> … <!-- /src -->');
const files = [...m[1].matchAll(/<script src="src\/([^"]+)"><\/script>/g)].map(x => x[1]);
const code = files.map(f => {
  const p = path.join(ROOT, 'src', f);
  if (!fs.existsSync(p)) throw new Error('нет файла ' + p);
  return '// ---- ' + f + ' ----\n' + fs.readFileSync(p, 'utf8').replace(/^'use strict';\r?\n/, '');
}).join('\n');
function bundle(template, source) {
  return template.replace(m[0], () => '<script>\n(() => {\n\'use strict\';\n' + source + '\n})();\n</script>');
}
const out = bundle(html, code);
fs.mkdirSync(DIST, { recursive: true });
fs.writeFileSync(path.join(DIST, 'index.html'), out);
fs.copyFileSync(path.join(ROOT, 'biomes.html'), path.join(DIST, 'biomes.html'));
execSync('node tools/smoke.js --dist', { cwd: ROOT, stdio: 'inherit' });
fs.rmSync(path.join(DIST, 'assets'), { recursive: true, force: true });
if (fs.existsSync(path.join(ROOT, 'assets'))) fs.cpSync(path.join(ROOT, 'assets'), path.join(DIST, 'assets'), { recursive: true }); // картинки арта рядом с index.html
fs.rmSync(path.join(DIST, 'teftelya.zip'), { force: true });
execSync('cd dist && zip -q -r teftelya.zip index.html biomes.html' + (fs.existsSync(path.join(DIST, 'assets')) ? ' assets' : ''), { cwd: ROOT, stdio: 'inherit' });
// Отдельная локальная примерочная. В архив площадки входит только обычная игра.
const sdkTag = '<script src="/sdk.js" async></script>';
if (!html.includes(sdkTag)) throw new Error('Для примерочной нужен шаблон без SDK');
const preview = html.replace(sdkTag, '').replace('<title>Тефтеля</title>', '<title>Примерочная Тефы · пробные монеты</title>');
const previewCode = 'window.__TEFT_CFG = {manualBoot:true};\n' + code + `
YG.init = async () => {}; // Оставляем локальную заглушку без доступа к хранилищу.
biomePreview = () => 1;   // Как в галерее биомов, прогресс не читается и не сохраняется.
startBoot().then(() => {
  save.earned = Object.values(TAILOR_PRICES).reduce((sum,price)=>sum+price,0);
  openShop('looks'); selectShelf(1); shopSelected='dragon'; draw();
});
`;
fs.writeFileSync(path.join(DIST, 'shop-preview.html'), bundle(preview, previewCode));
// Try every cosmetic award on an isolated profile, then play with the outfit.
const outfitPreview = preview.replace('Примерочная Тефы · пробные монеты','Тефтеля · все награды для примерки');
const outfitCode = 'window.__TEFT_CFG = {manualBoot:true};\n' + code + `
YG.init = async () => {};
biomePreview = () => 16;
startBoot().then(() => {
  const outfit = {head:'berryCrown',eyes:'starSpecs',mouth:'royalWhiskers',trail:'trailStars',landing:'landSugar'};
  Object.assign(save,migrate({v:SAVE_VERSION,worldSeed:42,tower:16,up:{meat:1,crust:2},
    skins:Object.keys(TAILOR_PRICES),skin:outfit.head,outfit,bestFood:89,
    daily:{20501:5500,20502:5460,20503:5234,20504:5412,20505:5311,20506:5200,20507:5100},
    log:{5:{r:'S',t:71},10:{r:'S',t:105},15:{r:'S',t:144}}}));
  startTower(16,0);
  openWardrobe();
  draw();
});
`;
fs.writeFileSync(path.join(DIST,'outfit-preview.html'),bundle(outfitPreview,outfitCode));
// Isolated practice example, excluded from the platform archive like the fitting room.
const examPreview = preview.replace('Примерочная Тефы · пробные монеты','Тефтеля · пробная пересдача');
const examCode = 'window.__TEFT_CFG = {manualBoot:true};\n' + code + `
YG.init = async () => {};
biomePreview = () => 6;
startBoot().then(() => {
  save.log[5] = {r:'A',t:81};
  save.cp = 1;
  startTower(6,save.cp);
  openExams();
  draw();
});
`;
fs.writeFileSync(path.join(DIST,'exam-preview.html'),bundle(examPreview,examCode));
const kb = f => (fs.statSync(path.join(DIST, f)).size / 1024).toFixed(1) + ' КБ';
console.log('dist/index.html ' + kb('index.html') + ', dist/teftelya.zip ' + kb('teftelya.zip'));
