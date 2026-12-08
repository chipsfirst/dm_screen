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

    eq('crNumber 1/8', crNumber('1/8'), 0.125);
    eq('crNumber 4 ПO', crNumber('4 (1 100 ПО; БУ +2)'), 4);
    eq('crKey 0.125', crKey('0.125'), '1/8');
    eq('xpForCr 1/4', xpForCr('1/4 (50 ПО)'), 50);
    eq('xpForCr 10 логово', xpForCr('10 (5 900 или 7 200 ПО в логове)'), 5900);
    eq('xpForCr fallback', xpForCr('12'), 8400);
    eq('encounterBudget', encounterBudget(5, 4, 'medium'), 2000);
    eq('encounterBudget easy', encounterBudget(1, 1, 'easy'), 25);
    eq('parseHabitat', parseHabitat('Лес, Луга'), ['Лес', 'Луга']);
    eq('habitatMatches Любая', habitatMatches('Любая', 'Лес'), true);
    eq('habitatMatches чужая', habitatMatches('Подземье', 'Лес'), false);
    eq('habitatMatches план', habitatMatches('План: Бездна', 'any-plan'), true);
    eq('ruPlural 1', ruPlural(1, 'существо', 'существа', 'существ'), 'существо');
    eq('ruPlural 2', ruPlural(2, 'существо', 'существа', 'существ'), 'существа');
    eq('ruPlural 5', ruPlural(5, 'существо', 'существа', 'существ'), 'существ');
    eq('ruPlural 11', ruPlural(11, 'существо', 'существа', 'существ'), 'существ');
    eq('ruPlural 21', ruPlural(21, 'существо', 'существа', 'существ'), 'существо');
    const sample = buildEncounter([
      { n:'A', cr:'1', hab:'Лес' },
      { n:'B', cr:'1/2', hab:'Лес' },
      { n:'C', cr:'2', hab:'Любая' }
    ], { level:5, size:1, diff:'medium', terrain:'Лес', random:() => 0 });
    eq('buildEncounter target', sample.target, 500);
    eq('buildEncounter count', sample.count, 3);
    eq('buildEncounter xp', sample.xp, 500);
    eq('buildEncounter picks', sample.picks.map(x => x.m.n + '×' + x.count), ['A×2', 'B×1']);

    eq('numField empty', numField(''), '');
    eq('numField signed', numField('+3 (13)'), 3);
    const participant = makeBattleParticipant({ name:'Тест', side:'char', ac:'15', hp:'20', init:'+3', xp:50 });
    eq('participant fields', [participant.side, participant.ac, participant.hp, participant.init, participant.initMod, participant.xp], ['char',15,20,3,3,50]);
    eq('participant defaults', [participant.tempHp, participant.deathOk, participant.deathFail, participant.cr], [0,0,0,'']);
    const monster = battleParticipantFromMonster({ n:'Гоблин', ac:'15', hp:'7', init:'+2', cr:'1/4 (50 ПО)', acts:[{tag:'Действия',text:'Скимитар'}] }, 2, 3);
    eq('monster participant', [monster.name, monster.side, monster.xp, monster.initMod, monster.acts[0].tag], ['Гоблин 2','opp',50,2,'Действия']);
    const pc = battleParticipantFromBlock({ id:'pc1', type:'pc', title:'Арин', props:{ 'Броня КК':'15', 'ХП':'24', 'Инициат':'+3' } });
    eq('pc participant', [pc.srcId, pc.side, pc.name, pc.ac, pc.hp, pc.hpMax, pc.init], ['pc1','char','Арин',15,24,24,3]);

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
