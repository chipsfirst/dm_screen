import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve('dist');
const PORT = 8817;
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

const server = await serve();
const browser = await chromium.launch({ headless:true });
try{
  const page = await browser.newPage({ viewport:{ width:1200, height:900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil:'domcontentloaded' });
  await page.waitForSelector('.tabbar [role="tab"]');
  await page.evaluate(() => window.ShiraMusic.ensure());
  await page.waitForFunction(() => typeof musicFmtTime === 'function');

  const results = await page.evaluate(() => {
    const out = [];
    const eq = (name, actual, expected) => out.push({ name, ok: JSON.stringify(actual) === JSON.stringify(expected), actual, expected });

    eq('modOf(10)', modOf(10), '+0');
    eq('modOf(15)', modOf(15), '+2');
    eq('modOf(8)', modOf(8), '−1');
    eq('modOf("abc")', modOf('abc'), '');

    eq('parseSaves', parseSaves('Сил +5, Лов −2; Тел 3'), [{ label:'Сил', bonus:5 }, { label:'Лов', bonus:-2 }]);
    eq('attackBonusOf', attackBonusOf('Атака: +7, 1d8+3'), 7);
    eq('attackBonusOf без бонуса', attackBonusOf('1d8+3'), null);

    eq('musicFmtTime(90)', musicFmtTime(90), '1:30');
    eq('musicFmtTime(-5)', musicFmtTime(-5), '0:00');
    eq('musicFilesWord(1)', musicFilesWord(1), 'файл');
    eq('musicFilesWord(2)', musicFilesWord(2), 'файла');
    eq('musicFilesWord(5)', musicFilesWord(5), 'файлов');
    eq('musicFilesWord(11)', musicFilesWord(11), 'файлов');
    eq('musicFilesWord(21)', musicFilesWord(21), 'файл');
    eq('musicFmtBytes(1536)', musicFmtBytes(1536), '2 КБ');

    eq('escapeHtml', escapeHtml('<b>&"\''), '&lt;b&gt;&amp;&quot;&#39;');
    eq('ShiraHtml.esc', ShiraHtml.esc('<>&"\''), '&lt;&gt;&amp;&quot;&#39;');
    eq('ShiraHtml.attrs', ShiraHtml.attrs({ a:'x"y', b:null, c:true }), ' a="x&quot;y" c=""');
    eq('html.esc', String(ShiraHtml.html`<b>${'<x>'}</b>`), '<b>&lt;x&gt;</b>');
    eq('html.array', String(ShiraHtml.html`${['<a>','<b>']}`), '&lt;a&gt;&lt;b&gt;');
    eq('html.nested', String(ShiraHtml.html`${ShiraHtml.html`<i>${'&'}</i>`}`), '<i>&amp;</i>');
    eq('html.raw', String(ShiraHtml.html`${ShiraHtml.raw('<u>')}`), '<u>');
    eq('safeSourceHtml', safeSourceHtml('<b>ok</b><img src=x onerror="alert(1)"><script>alert(1)</script><i>it</i>'), '<b>ok</b><i>it</i>');

    return out;
  });

  let failed = 0;
  for(const r of results){
    if(!r.ok){ failed++; console.error(`FAIL ${r.name}: получили ${JSON.stringify(r.actual)}, ждали ${JSON.stringify(r.expected)}`); }
  }
  if(failed) throw new Error(`Провалено проверок: ${failed}`);
  if(errors.length) throw new Error(`Ошибки страницы: ${errors.join('; ')}`);
  console.log(`OK: доменные функции — ${results.length} проверок`);
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
