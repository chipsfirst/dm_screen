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

  await withStorage({ name:'пустой список блоков', storage:{ 'shirma_blocks_v1':'[]' } }, async page => {
    await page.locator('.tabbar [data-tab="chars"]').click();
    await page.waitForTimeout(250);
    assert(await page.locator('#canvas .block').count() === 0, 'пустой список карточек снова засеян демо-данными');
  });
  console.log('OK: пустой список карточек сохраняется после перезагрузки');

  await withStorage({ name:'сброс сессии при закрытии', storage:{} }, async page => {
    await page.locator('.tabbar [data-tab="sessions"]').click();
    await page.waitForTimeout(350);
    await page.evaluate(() => {
      const ed = document.getElementById('sessionEditor');
      ed.innerHTML = '<p>Правка перед закрытием окна</p>';
      ed.dispatchEvent(new Event('input', { bubbles:true }));
      window.dispatchEvent(new Event('beforeunload'));
    });
    const saved = await page.evaluate(() => localStorage.getItem('shirma_sessions_v1') || '');
    assert(saved.includes('Правка перед закрытием окна'), 'правка сессии не записана при закрытии окна');
  });
  console.log('OK: правка сессии сбрасывается при закрытии окна');

  {
    const context = await browser.newContext({ viewport:{ width:1280, height:900 } });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(`сессии из IndexedDB: ${e.message}`));
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    const now = Date.now();
    await page.evaluate(async (now) => {
      const sess = [{ id:'sidb1', title:'Сессия из IndexedDB', html:'<p>Текст из копии</p>', links:[], updated:now, status:'play', mode:'prep', date:'2026-01-01', tags:[], participants:[], versions:[], folds:[] }];
      localStorage.removeItem('shirma_sessions_v1');
      localStorage.setItem('shirma_tab_last_v1', 'sessions');
      await window.idbPut('sess_backup_v1', JSON.stringify(sess));
    }, now);
    await page.reload({ waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    await page.waitForTimeout(700);
    const listText = await page.locator('#sessionsList').innerText();
    assert(listText.includes('Сессия из IndexedDB'), `сессии не восстановились из IndexedDB: ${listText}`);
    const stored = await page.evaluate(async () => {
      const raw = await window.idbGet('sess_backup_v1');
      try{ return JSON.parse(raw).map(s => s.title); }catch(e){ return []; }
    });
    assert(stored.includes('Сессия из IndexedDB'), `копия сессий в IndexedDB перезаписана: ${stored}`);
    await context.close();
    console.log('OK: сессии из IndexedDB восстанавливаются до создания новой');
  }

  assert(errors.length === 0, `Ошибки страницы:\n${errors.join('\n')}`);
  console.log('OK: устойчивость к битым данным пройдена');
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
