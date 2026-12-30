import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { chromium } from 'playwright';

const ROOT = path.resolve('dist');
const PORT = 8811;
const MODE = process.argv[2];
const FILE = process.argv[3] || 'tests/style-baseline.json.gz';
function readBaseline(file){
  const raw = fs.readFileSync(file);
  const text = file.endsWith('.gz') ? zlib.gunzipSync(raw).toString('utf8') : raw.toString('utf8');
  return JSON.parse(text);
}
function writeBaseline(file, data){
  fs.mkdirSync(path.dirname(file), { recursive:true });
  const text = JSON.stringify(data);
  if(file.endsWith('.gz')) fs.writeFileSync(file, zlib.gzipSync(text));
  else fs.writeFileSync(file, text);
}
const WIDTHS = [390, 768, 1440];
const TABS = ['home', 'sessions', 'chars', 'map', 'battle', 'music', 'master'];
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

async function waitTabReady(page, tab){
  if(tab === 'music'){
    for(let i=0;i<50;i++){
      if(await page.evaluate(() => typeof window.musicInit === 'function')) break;
      await page.waitForTimeout(100);
    }
  }
  if(tab === 'master'){
    for(let i=0;i<50;i++){
      if(await page.evaluate(() => !!document.querySelector('#maList .ma-card'))) break;
      await page.waitForTimeout(100);
    }
  }
}

// Ширина/высота и отступы зависят от метрик шрифта и различаются между macOS и Linux,
// поэтому сравниваем только платформенно-стабильные свойства.
const PROPS = ['display','position','padding-top','padding-right','padding-bottom','padding-left','font-size','line-height','font-weight','color','background-color','background-image','border-top-width','border-left-width','border-radius','overflow-x','overflow-y','flex-direction','justify-content','align-items','gap','opacity','visibility','z-index','text-align','white-space','box-shadow'];

async function captureTab(page){
  return page.evaluate((PROPS) => {
    // «Совет дня» меняется каждый день; фиксируем его скрытым, чтобы baseline не зависел от текста.
    const quote = document.getElementById('homeQuote');
    if(quote) quote.style.display = 'none';
    const skip = el => el.id === 'qsBar' || el.closest('#gameTimer,.toast,#musicTime,#musicTotal') || ['CANVAS','SCRIPT','STYLE','LINK','META'].includes(el.tagName);
    const pathOf = el => {
      const parts = [];
      let n = el;
      while(n && n !== document.body){
        let i = 0, p = n;
        while((p = p.previousElementSibling)) i++;
        parts.unshift(n.tagName.toLowerCase() + ':' + i);
        n = n.parentElement;
      }
      return parts.join('/');
    };
    return [...document.querySelectorAll('body *')].filter(el => !skip(el)).map(el => {
      const cs = getComputedStyle(el);
      const st = {};
      for(const p of PROPS) st[p] = cs.getPropertyValue(p);
      return { path: pathOf(el), tag: el.tagName, id: el.id, cls: typeof el.className === 'string' ? el.className : '', st };
    });
  }, PROPS);
}

function num(v){
  const m = String(v).match(/^(-?[\d.]+)px$/);
  return m ? parseFloat(m[1]) : null;
}

function diffSnapshots(a, b){
  const map = new Map(a.map(n => [n.path, n]));
  const out = [];
  for(const n of b){
    const prev = map.get(n.path);
    if(!prev){ out.push({ path:n.path, tag:n.tag, id:n.id, cls:n.cls, prop:'(нет в базе)', from:'', to:'' }); continue; }
    for(const p of Object.keys(n.st)){
      // У нативных полей ввода системный цвет по умолчанию свой в каждой ОС.
      if(p === 'color' && ['INPUT','SELECT','TEXTAREA'].includes(n.tag)) continue;
      const x = prev.st[p], y = n.st[p];
      if(x === y) continue;
      const nx = num(x), ny = num(y);
      if(nx !== null && ny !== null && Math.abs(nx - ny) <= 0.5) continue;
      out.push({ path:n.path, tag:n.tag, id:n.id, cls:n.cls, prop:p, from:x, to:y });
    }
  }
  return out;
}

async function clickTab(page, name){
  const direct = page.locator(`.tabbar [data-tab="${name}"]`);
  if(await direct.isVisible()){ await direct.click(); return; }
  await page.locator('#tabMoreBtn').click();
  await page.locator(`#tabMoreMenu [data-tab="${name}"]`).click();
}
const server = await serve();
const browser = await chromium.launch({ headless:true });
try{
  if(MODE === '--record'){
    const result = [];
    for(const width of WIDTHS){
      const page = await browser.newPage({ viewport:{ width, height:900 } });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil:'domcontentloaded' });
      await page.waitForSelector('.tabbar [role="tab"]');
      await page.evaluate(() => document.fonts && document.fonts.ready);
      for(const tab of TABS){
        await clickTab(page, tab);
        await waitTabReady(page, tab);
        await page.waitForTimeout(220);
        result.push({ width, tab, nodes: await captureTab(page) });
      }
      if(errors.length) throw new Error(`[${width}] ${errors.join('; ')}`);
      await page.close();
      console.log(`record ${width}px`);
    }
    writeBaseline(FILE, result);
    console.log(`OK: базовый снимок ${FILE} (${result.length} состояний)`);
  } else if(MODE === '--check'){
    const base = readBaseline(FILE);
    const origCss = ['style.css','features.css'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
    const baseMap = new Map(base.map(x => [x.width + '|' + x.tab, x.nodes]));
    let total = 0;
    const samples = [];
    const allKeys = new Map();
    const restore = new Map();
    for(const width of WIDTHS){
      const page = await browser.newPage({ viewport:{ width, height:900 } });
      await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil:'domcontentloaded' });
      await page.waitForSelector('.tabbar [role="tab"]');
      await page.evaluate(() => document.fonts && document.fonts.ready);
      for(const tab of TABS){
        await clickTab(page, tab);
        await waitTabReady(page, tab);
        await page.waitForTimeout(220);
        const nodes = await captureTab(page);
        const changes = diffSnapshots(baseMap.get(width + '|' + tab) || [], nodes);
        if(changes.length){
          const matched = await page.evaluate(({ changes, origCss }) => {
            const byPath = (path) => {
              let el = document.body;
              for(const part of path.split('/')){
                const idx = +part.split(':')[1];
                el = el && el.children[idx];
              }
              return el;
            };
            const out = [];
            const sheet = new CSSStyleSheet();
            sheet.replaceSync(origCss);
            for(const c of changes){
              const el = byPath(c.path);
              if(!el) continue;
              {
                const walk = (list) => {
                  for(const r of list){
                    if(r.cssRules && !r.selectorText){ walk(r.cssRules); continue; }
                    if(!r.selectorText || !r.style) continue;
                    let m = false; try{ m = el.matches(r.selectorText); }catch(e){}
                    if(!m) continue;
                    if(r.style.getPropertyPriority(c.prop) === 'important') out.push([r.selectorText, c.prop]);
                  }
                };
                walk(sheet.cssRules);
              }
            }
            return out;
          }, { changes, origCss });
          for(const [sel, prop] of matched) restore.set(sel + '|' + prop, (restore.get(sel + '|' + prop) || 0) + 1);
        }
        total += changes.length;
        for(const c of changes){
          samples.push({ width, tab, ...c });
          const key = `${c.tag}${c.id?'#'+c.id:''}${c.cls?'.'+c.cls.split(/\s+/).join('.'):''}`;
          const rec = allKeys.get(key) || { key, props:new Set(), states:new Set() };
          rec.props.add(c.prop); rec.states.add(`${width}/${tab}`);
          allKeys.set(key, rec);
        }
        if(changes.length) console.log(`[${width}px/${tab}] отличий: ${changes.length}`);
      }
      await page.close();
    }
    if(total){
      console.log(`ВСЕГО ОТЛИЧИЙ: ${total}`);
      const uniq = [...allKeys.values()].sort((a,b) => b.states.size - a.states.size);
      for(const r of uniq) console.log(`  ${r.key} | ${[...r.props].join(',')} | ${r.states.size} сост.`);
      const maxDelta = new Map();
      for(const c of samples){
        if(!/^-?[\d.]+px$/.test(c.from) || !/^-?[\d.]+px$/.test(c.to)) continue;
        const d = Math.abs(parseFloat(c.from) - parseFloat(c.to));
        const cur = maxDelta.get(c.prop);
        if(!cur || d > cur.max) maxDelta.set(c.prop, { max:d, from:c.from, to:c.to, at:`${c.width}/${c.tab} ${c.path}` });
      }
      for(const [prop, s] of maxDelta) console.log(`  MAX ${prop}: ${s.max}px (${s.from} -> ${s.to}) ${s.at}`);
      console.log('Примеры отличий:');
      for(const c of samples.slice(0, 30)) console.log(`  [${c.width}/${c.tab}] ${c.path} ${c.tag}${c.id?'#'+c.id:''}${c.cls?'.'+c.cls.split(/\s+/).join('.'):''} ${c.prop}: "${c.from}" -> "${c.to}"`);
      fs.mkdirSync('test-results', { recursive:true });
      fs.writeFileSync('test-results/style-diff.json', JSON.stringify(samples, null, 1));
      fs.writeFileSync('test-results/restore.json', JSON.stringify([...restore.keys()], null, 1));
      console.log(`Правил на восстановление: ${restore.size}`);
      process.exitCode = 1;
    } else {
      console.log('OK: computed-стили совпадают с базой');
    }
  } else {
    console.error('Usage: node tests/style-regression.mjs --record <file> | --check <file>');
    process.exitCode = 2;
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
