import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve('dist');
const PORT = 8808;
const WIDTHS = [390, 768, 1024, 1280, 1360, 1440];
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.woff2':'font/woff2' };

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
function inside(rect, width, height){
  return rect && rect.x >= -1 && rect.y >= -1 && rect.x + rect.width <= width + 1 && rect.y + rect.height <= height + 1;
}

async function headerBoxes(page){
  return page.evaluate(() => {
    const ids = ['.topbar-left','.topbar-search','.musicbar','#btnGameTimer','#btnMenu'];
    return ids.map(sel => {
      const el = document.querySelector(sel);
      if(!el || el.offsetParent === null) return null;
      const r = el.getBoundingClientRect();
      return { sel, x:r.x, y:r.y, w:r.width, h:r.height };
    }).filter(Boolean);
  });
}
function assertNoOverlap(boxes, width, label){
  for(let i=0;i<boxes.length;i++) for(let j=i+1;j<boxes.length;j++){
    const a=boxes[i], b=boxes[j];
    const vertical = Math.min(a.y+a.h,b.y+b.h) - Math.max(a.y,b.y) > 1;
    const horizontal = Math.min(a.x+a.w,b.x+b.w) - Math.max(a.x,b.x) > 1;
    assert(!(vertical && horizontal), `[${width}] ${label}: пересекаются ${a.sel} и ${b.sel}`);
  }
}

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
  for(const width of WIDTHS){
    const page = await browser.newPage({ viewport:{ width, height:900 } });
    page.on('pageerror', e => errors.push(`[${width}] ${e.message}`));
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    await page.waitForFunction(() => {
      const img = document.querySelector('.cover-art');
      return img && img.complete;
    }, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(180);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(overflow <= 1, `[${width}] горизонтальное переполнение страницы: ${overflow}px`);

    assertNoOverlap(await headerBoxes(page), width, 'home');

    const cover = await page.evaluate(() => {
      const art = document.querySelector('.cover-art');
      const copy = document.querySelector('.cover-copy');
      if(!art || !copy) return null;
      const a = art.getBoundingClientRect(), c = copy.getBoundingClientRect();
      const shown = getComputedStyle(art).display !== 'none';
      const overlap = shown && Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1;
      return { nw: art.naturalWidth, shown, overlap };
    });
    if(width >= 1100){
      assert(cover && cover.shown, `[${width}] иллюстрация главной скрыта`);
      assert(cover.nw > 0, `[${width}] иллюстрация главной не загрузилась`);
      // обложка — фон под текстом, пересечение ожидаемо; важны загрузка и видимость
    }

    for(const tab of ['home','chars','map','battle']){
      await clickTab(page, tab);
      await page.waitForTimeout(80);
      const h = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert(h <= 1, `[${width}] ${tab}: переполнение ${h}px`);
      assertNoOverlap(await headerBoxes(page), width, tab);
    }

    await page.evaluate(() => window.openHelp());
    await page.waitForSelector('#helpModal:not([hidden])');
    const helpRect = await page.locator('#helpModal .modal-box').boundingBox();
    assert(inside(helpRect,width,900), `[${width}] справка выходит за экран`);
    await page.locator('#helpClose').click();

    await page.evaluate(() => window.openPacksManager());
    await page.waitForSelector('#packsModal:not([hidden])');
    const packsRect = await page.locator('#packsModal .modal-box').boundingBox();
    assert(inside(packsRect,width,900), `[${width}] менеджер паков выходит за экран`);
    await page.locator('#packNew').click();
    await page.waitForSelector('#packEditorModal:not([hidden])');
    const editorRect = await page.locator('#packEditorModal .modal-box').boundingBox();
    assert(inside(editorRect,width,900), `[${width}] редактор пака выходит за экран`);
    await page.locator('#packEditorClose').click();

    await page.locator('#btnMenu').click();
    await page.waitForTimeout(80);
    const menuRect = await page.locator('#menuPanel').boundingBox();
    assert(inside(menuRect,width,900), `[${width}] меню выходит за экран`);
    await page.keyboard.press('Escape');

    console.log(`OK: ${width}px — без переполнений и пересечений, модалки в экране`);
    await page.close();
  }
  assert(errors.length === 0, `Ошибки страницы:\n${errors.join('\n')}`);
  console.log('OK: визуальный smoke пройден');
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
