import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve('dist');
const PORT = 8819;
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.woff2':'font/woff2' };
const WIDTH = 1440, HEIGHT = 900;
const RUNS = 3;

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

function median(a){
  const b = [...a].sort((x,y)=>x-y);
  return b[Math.floor(b.length/2)];
}

const BUDGET = { dcl: 2000, load: 3000, tab: 400, lazy: 1500, heap: 260 * 1024 * 1024 };

const server = await serve();
const browser = await chromium.launch({ headless:true });
try{
  const loads = [], tabs = { home:[], chars:[], map:[], battle:[], tools:[] }, lazy = { music:[], print:[] }, heaps = [];
  for(let run=0; run<RUNS; run++){
    const context = await browser.newContext({ viewport:{ width:WIDTH, height:HEIGHT } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const t0 = Date.now();
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil:'load', timeout:15000 });
    loads.push(Date.now() - t0);
    await page.waitForSelector('.tabbar [role="tab"]');
    await page.evaluate(() => document.fonts && document.fonts.ready);

    const nav = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0] || {};
      const fcp = (performance.getEntriesByType('paint').find(p => p.name === 'first-contentful-paint') || {}).startTime || 0;
      return { dcl:n.domContentLoadedEventEnd || 0, load:n.loadEventEnd || 0, fcp };
    });
    loads[loads.length-1] = Math.round(nav.load || loads[loads.length-1]);

    for(const tab of ['home','chars','map','battle','tools']){
      const start = Date.now();
      await page.evaluate((t) => window.showTab(t), tab);
      await page.waitForFunction((t) => {
        const btn = document.querySelector(`.tabbar [data-tab="${t}"]`);
        const panel = document.getElementById(btn && btn.getAttribute('aria-controls'));
        if(!panel || panel.hidden || getComputedStyle(panel).display === 'none') return false;
        return panel.getBoundingClientRect().height > 1;
      }, tab, { timeout: 5000 });
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      tabs[tab].push(Date.now() - start);
    }

    for(const [key, sel] of [['music','.tabbar [data-tab="music"]'], ['print','#printKitModal']]){
      const start = Date.now();
      if(key === 'music') await page.locator(sel).click();
      else await page.evaluate(() => document.getElementById('btnPrintKit').click());
      await page.waitForFunction((k) => k === 'music' ? typeof window.musicInit === 'function' : !!document.querySelector('#printKitModal:not([hidden])'), key);
      lazy[key].push(Date.now() - start);
    }

    const mem = await page.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : 0);
    if(mem) heaps.push(mem);
    if(errors.length) throw new Error(`Ошибки страницы: ${errors.join('; ')}`);
    await context.close();
  }

  const report = {
    load: median(loads),
    tabs: Object.fromEntries(Object.entries(tabs).map(([k,v]) => [k, median(v)])),
    lazy: Object.fromEntries(Object.entries(lazy).map(([k,v]) => [k, median(v)])),
    heapMB: heaps.length ? +(median(heaps)/1024/1024).toFixed(1) : null,
  };
  console.log(`Загрузка (load): ${report.load} мс`);
  console.log(`Переключение вкладок: ${Object.entries(report.tabs).map(([k,v])=>`${k} ${v}`).join(' · ')} мс`);
  console.log(`Ленивая загрузка: музыка ${report.lazy.music} мс · печать ${report.lazy.print} мс`);
  if(report.heapMB) console.log(`JS heap: ${report.heapMB} МБ`);

  const fails = [];
  if(report.load > BUDGET.load) fails.push(`load ${report.load} > ${BUDGET.load}`);
  for(const [k,v] of Object.entries(report.tabs)) if(v > BUDGET.tab) fails.push(`вкладка ${k} ${v} > ${BUDGET.tab}`);
  for(const [k,v] of Object.entries(report.lazy)) if(v > BUDGET.lazy) fails.push(`ленивая ${k} ${v} > ${BUDGET.lazy}`);
  if(report.heapMB && heaps[0] > BUDGET.heap) fails.push(`heap > ${BUDGET.heap/1024/1024} МБ`);
  if(fails.length) throw new Error(`Выход за бюджет: ${fails.join(', ')}`);
  console.log(`OK: показатели в бюджете (load ≤ ${BUDGET.load} мс, вкладка ≤ ${BUDGET.tab} мс, ленивая ≤ ${BUDGET.lazy} мс)`);
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
