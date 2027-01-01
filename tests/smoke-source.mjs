import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = 8821;
const TABS = ['home', 'sessions', 'chars', 'map', 'battle', 'music', 'master'];
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

function serve() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent((req.url || '/').split('?')[0]);
    const file = path.resolve(ROOT, '.' + (rel === '/' ? '/index.html' : rel));
    if (!file.startsWith(ROOT + path.sep) && file !== ROOT) {
      res.writeHead(403).end('forbidden');
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404).end('not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const server = await serve();
const browser = await chromium.launch({ headless: true });
const errors = [];
async function clickTab(page, name){
  const direct = page.locator(`.tabbar [data-tab="${name}"]`);
  if(await direct.isVisible()){ await direct.click(); return; }
  await page.locator('#tabMoreBtn').click();
  await page.locator(`#tabMoreMenu [data-tab="${name}"]`).click();
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.tabbar [role="tab"]', { timeout: 15000 });
  await page.evaluate(() => document.fonts && document.fonts.ready);

  const tabs = await page.locator('.tabbar [role="tab"]').count();
  assert(tabs === TABS.length, `в исходниках найдено вкладок: ${tabs}, ожидалось ${TABS.length}`);
  const helpersReady = await page.evaluate(() => typeof window.modOf === 'function' && !!window.ShiraStore);
  assert(helpersReady, 'ESM-модули ядра не загрузились');
  const campaignReady = await page.evaluate(() => {
    try{
      const payload = window.ShiraData && window.ShiraData.build();
      return !!payload && payload.version === 5 && typeof window.ShiraAutoBackup.ready === 'function';
    }catch(e){ return false; }
  });
  assert(campaignReady, 'модуль данных кампании не загрузился в ESM-режиме');

  for (const tab of TABS) {
    await clickTab(page, tab);
    const panelId = await page.locator(`.tabbar [data-tab="${tab}"]`).getAttribute('aria-controls');
    await page.locator(`#${panelId}`).waitFor({ state: 'visible', timeout: 5000 });
  }
  await page.waitForTimeout(200);
  assert(errors.length === 0, `Ошибки страницы в ESM-режиме:\n${errors.join('\n')}`);
  console.log(`OK: исходные ESM-модули загружаются, все ${TABS.length} вкладок переключаются`);
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
