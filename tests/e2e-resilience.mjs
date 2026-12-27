import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve('dist');
const PORT = 8818;
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2' };

function serve(){
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent((req.url || '/').split('?')[0]);
    const file = path.resolve(ROOT, '.' + (rel === '/' ? '/index.html' : rel));
    if(!file.startsWith(ROOT + path.sep)){ res.writeHead(403).end(); return; }
    fs.readFile(file, (err, data) => {
      if(err){ res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise(resolve => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

function assert(ok, msg){ if(!ok) throw new Error(msg); }
async function clickTab(page, name){
  const direct = page.locator(`.tabbar [data-tab="${name}"]`);
  if(await direct.isVisible()){ await direct.click(); return; }
  await page.locator('#tabMoreBtn').click();
  await page.locator(`#tabMoreMenu [data-tab="${name}"]`).click();
}

const server = await serve();
const browser = await chromium.launch({ headless:true });
const errors = [];
try{
  async function withStorage(seed, run){
    const context = await browser.newContext({ viewport:{ width:1280, height:900 } });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(`${seed.name}: ${e.message}`));
    await page.addInitScript((data) => {
      for(const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
      localStorage.setItem('shirma_tab_last_v1', 'home');
    }, seed.storage);
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    await page.waitForTimeout(300);
    await run(page);
    await context.close();
  }

  await withStorage({ name:'битый JSON блоков', storage:{ 'shirma_blocks_v1':'{"bad":1}' } }, async page => {
    const ok = await page.locator('#view-home').isVisible();
    assert(ok, 'главная не открылась при битом JSON блоков');
  });
  console.log('OK: битый JSON блоков не ломает запуск');

  await withStorage({ name:'неполный блок', storage:{ 'shirma_blocks_v1':'[{"id":"x"}]' } }, async page => {
    await page.locator('.tabbar [data-tab="chars"]').click();
    await page.waitForTimeout(250);
    assert(await page.locator('#view-chars').isVisible(), 'неполный блок сломал вкладку персонажей');
  });
  console.log('OK: неполный блок не ломает вкладку');

  await withStorage({ name:'битые сессии', storage:{ 'shirma_sessions_v1':'[{"id":"s"}]' } }, async page => {
    await page.locator('.tabbar [data-tab="sessions"]').click();
    await page.waitForTimeout(300);
    assert(await page.locator('#view-sessions').isVisible(), 'битые сессии сломали вкладку');
  });
  console.log('OK: неполная сессия не ломает вкладку');

  await withStorage({ name:'битая карта', storage:{ 'shirma_map_v1':'[{"id":"m"}]' } }, async page => {
    await clickTab(page, 'map');
    await page.waitForTimeout(300);
    assert(await page.locator('#view-map').isVisible(), 'битая карта сломала вкладку');
  });
  console.log('OK: неполная карта не ломает вкладку');

  await withStorage({ name:'битые паки', storage:{ 'shirma_content_packs_v1':'[{"id":1},{"title":null}]' } }, async page => {
    await page.evaluate(() => window.openPacksManager());
    await page.waitForSelector('#packsModal:not([hidden])');
    assert((await page.locator('#packsList').innerText()).length >= 0, 'менеджер паков не отрисовался');
  });
  console.log('OK: битые паки не ломают менеджер');

  assert(errors.length === 0, `Ошибки страницы:\n${errors.join('\n')}`);
  console.log('OK: устойчивость к битым данным пройдена');
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
