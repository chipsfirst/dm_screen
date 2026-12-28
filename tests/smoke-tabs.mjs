import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve('dist');
const PORT = 8766;
const TABS = ['home', 'sessions', 'chars', 'map', 'battle', 'music', 'master'];
const WIDTHS = [390, 768, 1440];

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
    const raw = decodeURIComponent((req.url || '/').split('?')[0]);
    const rel = raw === '/' ? '/index.html' : raw;
    const file = path.resolve(ROOT, '.' + rel);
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
async function clickTab(page, name){
  const direct = page.locator(`.tabbar [data-tab="${name}"]`);
  if(await direct.isVisible()){ await direct.click(); return; }
  await page.locator('#tabMoreBtn').click();
  await page.locator(`#tabMoreMenu [data-tab="${name}"]`).click();
}

const server = await serve();
const browser = await chromium.launch({ headless: true });
const errors = [];

try {
  for (const width of WIDTHS) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.on('pageerror', (err) => errors.push(`[${width}px] ${err.message}`));
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');

    const tabs = await page.locator('.tabbar [role="tab"]').count();
    assert(tabs === TABS.length, `[${width}px] вкладок ${tabs}, ожидалось ${TABS.length}`);
    const selected = await page.locator('.tabbar [aria-selected="true"]').count();
    assert(selected === 1, `[${width}px] выбрано вкладок: ${selected}`);

    for (const name of TABS) {
      await clickTab(page, name);
      await page.waitForTimeout(80);
      const state = await page.evaluate((tab) => {
        const btn = document.querySelector(`.tabbar [data-tab="${tab}"]`);
        const panel = document.getElementById(btn.getAttribute('aria-controls'));
        const rect = panel.getBoundingClientRect();
        return {
          selected: btn.getAttribute('aria-selected'),
          hidden: panel.hidden,
          display: getComputedStyle(panel).display,
          width: rect.width,
          height: rect.height,
          text: (panel.innerText || '').trim().length,
          labelledby: panel.getAttribute('aria-labelledby'),
        };
      }, name);
      assert(state.selected === 'true', `[${width}px] ${name}: aria-selected не true`);
      assert(!state.hidden && state.display !== 'none', `[${width}px] ${name}: панель скрыта`);
      assert(state.width > 1 && state.height > 1, `[${width}px] ${name}: панель ${state.width}×${state.height}`);
      assert(state.text > 5, `[${width}px] ${name}: панель пустая`);
      assert(state.labelledby === `tab-${name}`, `[${width}px] ${name}: aria-labelledby=${state.labelledby}`);
    }

    if (width === 1440) {
      await page.locator('#tab-home').focus();
      await page.keyboard.press('ArrowRight');
      const active = await page.evaluate(() => document.activeElement?.id);
      assert(active === 'tab-sessions', `клавиатура: после ArrowRight фокус ${active}`);
    }

    console.log(`OK: ${width}px — ${TABS.length} вкладок, панели видимы и связаны`);
    await page.close();
  }

  const persisted = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await persisted.addInitScript(() => localStorage.setItem('shirma_tab_last_v1', 'map'));
  await persisted.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded' });
  await persisted.waitForSelector('.tabbar [role="tab"]');
  await persisted.waitForTimeout(120);
  assert(await persisted.locator('#view-map').isVisible(), 'вкладка map не восстановилась после перезапуска');
  assert(await persisted.evaluate(() => typeof window.musicInit) === 'undefined', 'музыка загрузилась сразу, а не лениво');
  await clickTab(persisted, 'music');
  for(let i=0;i<50;i++){
    if(await persisted.evaluate(() => typeof window.musicInit === 'function')) break;
    await persisted.waitForTimeout(100);
  }
  assert(await persisted.locator('#view-music').isVisible(), 'вкладка music не открылась после ленивой загрузки');
  assert(await persisted.evaluate(() => typeof window.openPrintKit) === 'undefined', 'печатные мелочи загрузились сразу, а не лениво');
  await persisted.evaluate(() => document.getElementById('btnPrintKit').click());
  await persisted.waitForSelector('#printKitModal:not([hidden])');
  assert(await persisted.evaluate(() => typeof window.openPrintKit) === 'function', 'ленивый модуль печати не загрузился');
  await persisted.locator('#printKitClose').click();
  const safeSource = await persisted.evaluate(() => safeSourceHtml('<b>ok</b><img src=x onerror="alert(1)"><script>alert(1)</script><i>it</i>'));
  assert(safeSource.includes('<b>ok</b>') && safeSource.includes('<i>it</i>'), 'allowlist санитайзера сломан');
  assert(!safeSource.includes('<img') && !safeSource.includes('<script'), 'санитайзер пропустил опасный тег');
  await persisted.close();

  assert(errors.length === 0, `Ошибки страницы:\n${errors.join('\n')}`);
  console.log('OK: браузерный smoke пройден на 390/768/1440 px');
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
