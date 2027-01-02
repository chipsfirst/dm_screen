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
  await page.waitForSelector('#canvas .block', { state:'attached' });
  await page.evaluate(() => window.ShiraMusic.ensure());
  for(let i=0;i<50;i++){
    if(await page.evaluate(() => typeof window.musicFmtTime === 'function')) break;
    await page.waitForTimeout(100);
  }

  const results = await page.evaluate(() => {
    const out = [];
    const eq = (name, actual, expected) => out.push({ name, ok: JSON.stringify(actual) === JSON.stringify(expected), actual, expected });

    eq('modOf(10)', modOf(10), 0);
    eq('modOf(15)', modOf(15), 2);
    eq('modOf(8)', modOf(8), -1);
    eq('modOf("abc")', modOf('abc'), 0);
    eq('signed(-2)', signed(-2), '-2');
    eq('modOfLabel(10)', modOfLabel(10), '+0');
    eq('modOfLabel(15)', modOfLabel(15), '+2');
    eq('modOfLabel(8)', modOfLabel(8), '−1');
    eq('modOfLabel("abc")', modOfLabel('abc'), '');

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
    eq('encounterBudget 2024 moderate', encounterBudget(5, 4, 'moderate'), 3000);
    eq('encounterBudget 2024 low', encounterBudget(1, 1, 'low'), 50);
    eq('encounterBudget 2024 high lvl 20', encounterBudget(20, 4, 'high'), 88000);
    eq('encounterBudget 2014 medium', encounterBudget(5, 4, 'medium', '2014'), 2000);
    eq('encounterBudget 2014 easy', encounterBudget(1, 1, 'easy', '2014'), 25);
    eq('encounterMultiplier 1', encounterMultiplier(1), 1);
    eq('encounterMultiplier 2', encounterMultiplier(2), 1.5);
    eq('encounterMultiplier 6', encounterMultiplier(6), 2);
    eq('encounterMultiplier 10', encounterMultiplier(10), 2.5);
    eq('encounterMultiplier 14', encounterMultiplier(14), 3);
    eq('encounterMultiplier 15', encounterMultiplier(15), 4);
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
    ], { level:5, size:1, diff:'medium', edition:'2014', terrain:'Лес', random:() => 0 });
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
    const mobTpl = battleParticipantFromBlock({
      id:'mob-tpl1', type:'mob', title:'Стражник',
      props:{ 'Опасн.':'1/2', 'КД':'14 (кольчужная рубаха, щит)', 'ХП':'22 (4d8 + 4)', 'Иниц.':'+1 (11)', 'Скорость':'30 фт' },
      stats:[13,12,12,10,11,10], attack:'+3',
      text:'Действия\nКопьё. Бросок атаки +3, досягаемость 5 фт, одна цель. Попадание: 6 (1d8 + 2) колющего урона.'
    });
    eq('mob template participant fallback', [mobTpl.side, mobTpl.ac, mobTpl.hp, mobTpl.hpMax, mobTpl.init, mobTpl.initMod, mobTpl.cr, mobTpl.xp], ['opp',14,22,22,1,1,'1/2',100]);
    eq('mob template actions', [mobTpl.acts.length, mobTpl.acts[0].tag, mobTpl.acts[0].text.includes('Копьё')], [1,'Действия',true]);
    eq('mob template stats', mobTpl.stats, [13,12,12,10,11,10]);

    const normalized = normalizeBattleParticipant({ id:'x', name:'Очень длинное имя '.repeat(8), side:'???', ac:'15', hp:'7', tempHp:-4, deathOk:9, deathFail:-2, statuses:['Оглох'], statusTurns:{ 'Оглох':2, bad:'x' } });
    eq('normalize side', normalized.side, 'opp');
    eq('normalize bounds', [normalized.tempHp, normalized.deathOk, normalized.deathFail, normalized.statusTurns['Оглох']], [0,3,0,2]);
    eq('normalize name limit', normalized.name.length, 60);
    const p1 = { name:'A', initMod:3, init:3 };
    const p2 = { name:'B', initMod:-1, init:-1 };
    const rolls = rollBattleInitiative([p1, p2], () => 0);
    eq('initiative rolls', rolls.map(r => [r.roll, r.mod, r.total]), [[1,3,4],[1,-1,0]]);
    const dead = { side:'char', name:'X', deathOk:0, deathFail:2, statuses:[] };
    eq('death fail', applyDeathSave(dead, 'fail'), { roll:null, dead:true, stable:false });
    eq('death statuses', dead.statuses, ['Без сознания']);
    const stable = { side:'char', name:'Y', deathOk:2, deathFail:0, statuses:[] };
    eq('death stable', applyDeathSave(stable, 'ok'), { roll:null, dead:false, stable:true });
    eq('damage parse dice', parseBattleDamage('2d6+3', () => 0), { amount:5, heal:false, rolled:'2d6+3' });
    eq('damage parse heal', parseBattleDamage('+5'), { amount:5, heal:true });
    eq('damage parse bad', parseBattleDamage('abc'), null);

    eq('normalizeSession invalid', normalizeSession(null), null);
    const ns = normalizeSession({ id:'s1', title:'Игра', status:'bad', mode:'bad', sceneLinks:{old:true}, links:['a',2,'a'], tags:['x',3], participants:['p',null], versions:'x' });
    eq('normalizeSession fields', [ns.id, ns.status, ns.links, ns.tags, ns.participants, ns.versions], ['s1','plan',['a','a'],['x'],['p'],[]]);
    eq('normalizeSession drops legacy fields', ['mode' in ns, 'sceneLinks' in ns], [false,false]);
    eq('normalizeSessions filter', normalizeSessions([{ id:'a' }, null, 'bad', { id:'b' }]).map(x => x.id), ['a','b']);
    const nb = normalizeBlockList([
      { type:'note', title:'A', stats:[99,1,10,10,10,10], links:['x','x',''] },
      { type:'bad', title:'B' },
      null
    ]);
    eq('normalizeBlockList', nb.length, 1);
    eq('normalizeBlock bounds', [nb[0].stats[0], nb[0].stats[1], nb[0].links], [30,1,['x']]);
    const kept = normalizeBlockList([
      { id:'keep0001', uid:'u-keep-1', type:'note', title:'K' },
      { id:'keep0001', type:'note', title:'Dup' },
      { id:'bad id!"', type:'note', title:'Unsafe' }
    ]);
    eq('normalizeBlock keeps id/uid', [kept[0].id, kept[0].uid], ['keep0001','u-keep-1']);
    eq('normalizeBlock dedups ids', kept[1].id !== kept[0].id && kept[1].id.length > 0, true);
    eq('normalizeBlock rejects unsafe id', kept[2].id !== 'bad id!"', true);
    markSchemaVersion();
    eq('schema version', schemaVersion(), SHIRA_SCHEMA_VERSION);

    const dirty = '<p onclick="x">ok</p><script>alert(1)</script><img src="javascript:x" onerror="x"><a href="javascript:alert(1)" target="_blank">bad</a><span style="font-size:14px;background:url(http://evil)">t</span><a data-card-open="c1">card</a>';
    const clean = sanitizeSessionHtml(dirty);
    eq('sanitize script', /script|onclick|onerror|javascript:/i.test(clean), false);
    eq('sanitize style', /background|url\(/i.test(clean), false);
    eq('sanitize keeps formatting', /font-size:14px/.test(clean), true);
    eq('sanitize keeps card link', /data-card-open="c1"/.test(clean), true);
    eq('sanitize rel', /rel="noopener noreferrer"/.test(clean), true);
    eq('sanitize protocol-relative', /href="\/\/evil"/.test(sanitizeSessionHtml('<a href="//evil">x</a>')), false);
    const clobber = sanitizeSessionHtml('<p id="x" name="y" contenteditable="true">ok</p><base href="https://evil">');
    eq('sanitize clobber attrs', /id="x"|name="y"|contenteditable|<base/i.test(clobber), false);
    eq('sanitize keeps text', clobber.includes('ok'), true);
    eq('safeMediaSrc html', safeMediaSrc('data:text/html,<script>alert(1)</script>'), '');
    eq('safeMediaSrc svg', safeMediaSrc('data:image/svg+xml,<svg/>'), '');
    eq('safeMediaSrc png', safeMediaSrc('data:image/png;base64,AAA'), 'data:image/png;base64,AAA');
    eq('session html cap', normalizeSession({ id:'long', html:'<p>x</p>'.repeat(80000) }).html.length <= 500000, true);
    const square = [[0,0],[10,0],[10,10],[0,10]];
    eq('pointInPolyPts inside', pointInPolyPts([5,5], square), true);
    eq('pointInPolyPts outside', pointInPolyPts([15,5], square), false);
    eq('pointInPoly inside', pointInPoly(5,5, square), true);
    eq('distToSegPts', distToSegPts([0,5],[0,0],[10,0]), 5);
    eq('distToSeg', distToSeg(0,5,0,0,10,0), 5);
    const sb = parseStatblock('Гоблин\nМалый гуманоид (гоблиноид), нейтрально-злой\nКласс доспеха 15 (кожаный доспех, щит)\nХиты 7 (2к6)\nСкорость 30 фт.\nСИЛ 8 (-1) ЛОВ 14 (+2) ТЕЛ 10 (+0) ИНТ 10 (+0) МДР 8 (-1) ХАР 8 (-1)\nНавыки: Скрытность +6\nЧувства: тёмное зрение 60 фт.\nЯзыки: общий, гоблинский\nОпасность 1/4 (50 опыта)\n\nДействия\n\nУдар. Рукопашная атака оружием: +4.');
    eq('statblock name', sb.n, 'Гоблин');
    eq('statblock ac/hp/cr', [sb.ac, sb.hp, sb.cr], ['15','7','1/4']);
    eq('statblock abilities', sb.ab_list.map(x=>x.v), [8,14,10,10,8,8]);
    eq('statblock init', sb.init, '+2');
    eq('statblock action', sb.acts.length >= 1 && /Рукопашная/.test(sb.acts[0].text), true);
    const sb2 = parseStatblock('Владыка склепа\nСредний нежить\nКласс Доспеха 17\nХиты 133 (14d8 + 70)\nСИЛ 24 (+7) ЛОВ 19 (+4) ТЕЛ 20 (+5) ИНТ 24 (+7) МДР 17 (+3) ХАР 10 (+0)\nОпасность 12\n\nМогильный холод. Бонусным действием создаёт ауру холода.\n\nСопротивление магии. Преимущество на спасброски от магии.\n\nДействия\n\nЧёрный клинок. Рукопашная атака: +11.');
    eq('statblock loose traits', sb2.acts.filter(a=>a.tag==='Черты').length, 2);
    eq('statblock english', parseStatblock('Goblin\nSmall humanoid, neutral evil\nAC 15\nHP 7\nSpeed 30 ft.\nSTR 8 (-1) DEX 14 (+2) CON 10 (+0) INT 10 (+0) WIS 8 (-1) CHA 8 (-1)\nCR 1/4').ac, '15');
    const md = htmlToMarkdown('<h2>Заголовок</h2><p>Текст <b>жирный</b></p><script>alert(1)</script>');
    eq('session markdown heading', md.includes('## Заголовок'), true);
    eq('session markdown bold', md.includes('**жирный**'), true);
    eq('session markdown no script', md.includes('alert(1)'), false);
    eq('safeFileName', safeFileName('a/b:c*'), 'a_b_c_');
    eq('session status', [sessionStatusOf({status:'done'}), sessionStatusOf({status:'bad'}), sessionStatusLabel('play')], ['done','plan','идёт']);
    eq('session date', localIsoDate(new Date(2026, 0, 5)), '2026-01-05');
    eq('session tags', sessionTags({ html:'<p>План #Лес и #бой, ещё #лес</p>' }), ['лес','бой']);
    eq('session task stats', sessionTaskStats({ html:'<div class="org-task"><input type="checkbox" checked></div><div class="org-task"><input type="checkbox"></div>' }), { total:2, done:1 });
    eq('strip session html', /data-mkey="m" src=/.test(stripSessionHtml('<p class="org-closed">x</p><img data-mkey="m" src="blob:x">')), false);
    mediaCache['m'] = 'data:image/png;base64,AAA';
    eq('hydrate session media', /src="data:image\/png/.test(hydrateSessionHtml('<img data-mkey="m">')), true);
    const taskBox = document.createElement('div');
    taskBox.innerHTML = '<div class="org-task">шаг</div>';
    ensureTaskDeleteButtons(taskBox);
    eq('task controls', [!!taskBox.querySelector('.org-task-grip'), !!taskBox.querySelector('.org-task-del')], [true,true]);
    const backup = normalizeBackupData({
      version:5,
      blocks:[{ type:'note', title:'A' }, { type:'bad' }],
      sessions:[{ id:'s1', status:'bad' }, null],
      battle:[{ id:'b1', name:'X', side:'char', hp:'10' }],
      battleLog:['old line', { t:1, text:'entry' }],
      battleTurn:{ round:'2', turnId:'b1' }
    });
    eq('backup schema', backup.schema, SHIRA_SCHEMA_VERSION);
    eq('backup blocks', backup.blocks.length, 1);
    eq('backup sessions', backup.sessions.map(x => x.id), ['s1']);
    eq('backup battle', backup.battle[0].side, 'char');
    eq('backup log', backup.battleLog.length, 2);
    eq('backup turn', backup.battleTurn, { round:2, turnId:'b1' });
    eq('backup battle list', normalizeBattleList([{ side:'???', name:'Y' }, null]).length, 1);
    const h2 = document.createElement('h2');
    const hp1 = document.createElement('p');
    const h3 = document.createElement('h3');
    const hp2 = document.createElement('p');
    const hbox = document.createElement('div');
    hbox.append(h2, hp1, h3, hp2);
    eq('heading section nodes', headingSectionNodes(h2).length, 4);
    h2.setAttribute('data-todo', 'TODO');
    cycleHeadingTodo(h2);
    eq('heading todo cycle', h2.getAttribute('data-todo'), 'WAIT');
    eq('is session heading', [isSessionHeading(h2), isSessionHeading(hp1)], [true,false]);
    eq('app boot API', [typeof window.AppBoot, typeof AppBoot.start, typeof AppBoot.loadBlocks], ['object','function','function']);
    eq('rules module facade', [typeof window.numField, typeof window.DND_CR_XP, window.numField('7')], ['function','object',7]);
    eq('battle/schema module facade', [typeof window.normalizeBattleParticipant, typeof window.normalizeBattleList, window.SHIRA_SCHEMA_VERSION], ['function','function',2]);
    const savedBlocks = blocks, token = [];
    blocks = token;
    const stateLive = window.ShiraState.get('blocks') === token;
    blocks = savedBlocks;
    eq('state module live binding', [typeof window.ShiraState, Array.isArray(blocks), collapsed instanceof Set, stateLive], ['object', true, true, true]);
    eq('session/battle state live', [Array.isArray(sessions), Array.isArray(battleParts), Array.isArray(battleLog), battleTurn.round], [true, true, true, 1]);
    eq('map state live', [Array.isArray(maps), mapGridStep, typeof mapFogMode], [true, 18, 'string']);
    eq('core modules loaded', [typeof window.ShiraStore.text, typeof window.ShiraHtml.html], ['function', 'function']);

    return out;
  });

  results.push(...await page.evaluate(async () => {
    const out = [];
    const eq = (name, actual, expected) => out.push({ name, ok: JSON.stringify(actual) === JSON.stringify(expected), actual, expected });

    const stored = [{ id:'x' }];
    const existing = ShiraBootData.loadBlocks({
      readBlocks: () => ({ ok:true, blocks:stored }),
      samples: [],
      makeBlock: () => ({ id:'new' }),
      sanitizeRes: x => x,
      ensureBgProp: list => list === stored
    });
    eq('boot data existing', [existing.ok, existing.blocks === stored, existing.collapsed.has('x'), existing.bgChanged], [true, true, true, true]);

    const created = [];
    const empty = ShiraBootData.loadBlocks({
      readBlocks: () => ({ ok:false, blocks:[] }),
      samples: [{ type:'note', title:'S', links:['l'], stats:[1], props:{a:1}, res:[], text:'t' }],
      makeBlock: (type, title, extra) => { const b = Object.assign({ id:'n', type, title }, extra); created.push(b); return b; },
      sanitizeRes: x => x,
      ensureBgProp: () => false
    });
    eq('boot data seeded', [empty.ok, empty.blocks.length, created[0].title, created[0].links, empty.collapsed.has('n'), empty.bgChanged], [false, 1, 'S', ['l'], true, false]);

    const mediaBlocks = [
      { id:'i1', kind:'image', data:'data:image/png;base64,x' },
      { id:'d1', kind:'doc', data:'abc' },
      { id:'n1', kind:'note', data:'x' }
    ];
    const mediaMaps = [{ id:'m1', bg:'bgdata' }, { id:'m2', bgKey:'k' }];
    const cache = {}, puts = [];
    let persisted = 0, saved = 0;
    const migrated = await ShiraBootData.migrateMedia({
      blocks: mediaBlocks,
      maps: mediaMaps,
      mediaCache: cache,
      idbPut: (k, v) => puts.push([k, v]),
      loadAllMedia: () => Promise.resolve(),
      persistBlocks: () => persisted++,
      saveMap: () => saved++
    });
    eq('boot media migrated', [
      migrated, mediaBlocks[0].dataKey, mediaBlocks[0].data, mediaBlocks[1].dataKey,
      mediaBlocks[2].data, mediaMaps[0].bgKey, mediaMaps[0].bg,
      Object.keys(cache).sort(), puts.map(x => x[0]), persisted, saved
    ], [
      true, 'media_i1', '', 'media_d1', 'x', 'mapbg_m1', '',
      ['mapbg_m1', 'media_d1', 'media_i1'], ['media_i1', 'media_d1', 'mapbg_m1'], 1, 1
    ]);

    const prevBlocksRaw = localStorage.getItem('shirma_blocks_v1');
    localStorage.setItem('shirma_blocks_v1', '[]');
    const savedEmpty = readBlocks();
    localStorage.setItem('shirma_blocks_v1', '[{"type":"note","title":"Проба"}]');
    const savedOne = readBlocks();
    if(prevBlocksRaw == null) localStorage.removeItem('shirma_blocks_v1'); else localStorage.setItem('shirma_blocks_v1', prevBlocksRaw);
    eq('readBlocks: пустой сохранённый список', [savedEmpty.ok, savedEmpty.blocks.length], [true, 0]);
    eq('readBlocks: один сохранённый блок', [savedOne.ok, savedOne.blocks.length], [true, 1]);

    return out;
  }));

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
