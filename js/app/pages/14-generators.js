import { d, pick, esc, money, hoard, individual } from './14-generators-treasure.js';
import { GenTables } from './14-generators-tables.js';
import { GenInjury } from './14-generators-injury.js';
import { GenImprov } from './14-generators-improv.js';
/* ════════════ Генераторы: сокровища, травмы, критические эффекты, бой ════════════ */
(function(){
  const modal = document.getElementById('genModal');
  if(!modal) return;
  const body = document.getElementById('genBody');
  const tabs = Array.prototype.slice.call(modal.querySelectorAll('[data-gen]'));
  let tab = 'treasure';
  let lastText = '', lastPicks = [], lastKind = 'treasure';
  const st = { band:'0-4', mode:'hoard', level:5, count:4, diff:'medium', habitat:'all', kind:'mixed', nameCulture:'slavic', advKind:'all' };
  const { quest, npc, dungeon, traps, achievements } = GenTables;
  const { injury, crit } = GenInjury;
  const { hook, loot, rumor, travel } = GenImprov;
  const TAB_KEY = 'shirma_gen_tab_v1';
  const HIST_KEY = 'shirma_gen_history_v1';
  const store = () => window.ShiraStore || null;
  const KIND_LABEL = { treasure:'Сокровища', injury:'Травмы', crit:'Крит. попадание', fumble:'Крит. промах', battle:'Бой', quest:'Квест', npc:'НПС', names:'Имена', hook:'Зацепка', loot:'Лут', rumor:'Слух', travel:'Дорога', dungeon:'Подземелье', trap:'Ловушка', ach:'Достижение' };
  const kindLabel = k => KIND_LABEL[k] || 'Генератор';
  const tabSearchEl = document.getElementById('genTabSearch');
  let history = (function(){
    try{
      const s = store(); const raw = s ? s.text(HIST_KEY) : '';
      const a = raw ? JSON.parse(raw) : [];
      return Array.isArray(a) ? a.filter(x => x && typeof x.text === 'string' && x.text).slice(0,5) : [];
    }catch(e){ return []; }
  })();
  function saveHistory(){
    try{ const s = store(); if(s) s.setText(HIST_KEY, JSON.stringify(history.slice(0,5))); }catch(e){}
  }
  function pushHistory(kind, text){
    if(!text) return;
    const t = String(text).slice(0, 2000);
    history = history.filter(x => !(x.kind === kind && x.text === t));
    history.unshift({ kind, text:t, at:Date.now() });
    history = history.slice(0,5);
    saveHistory();
    renderHistory();
  }
  function showHistoryItem(i){
    const h = history[i];
    if(!h) return;
    lastKind = h.kind;
    lastText = h.text;
    out('<div class="gen-block"><b>' + esc(kindLabel(h.kind)) + ' · из истории</b><div class="gen-history-full">' + esc(h.text).replace(/\n/g,'<br>') + '</div></div>', true);
  }
  function renderHistory(){
    const box = document.getElementById('genHistory');
    if(!box) return;
    if(!history.length){ box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = '<div class="gen-history-head"><b>Последние генерации</b><button type="button" class="gen-history-clear" data-hist-clear="1">Очистить</button></div>' +
      history.map((h,i) => {
        const first = (h.text.split('\n')[0] || '').slice(0, 100);
        return '<div class="gen-history-row">' +
          '<button type="button" class="gen-history-item" data-hist-open="' + i + '" title="Показать результат">' +
          '<span class="gen-history-kind">' + esc(kindLabel(h.kind)) + '</span><span class="gen-history-text">' + esc(first) + '</span></button>' +
          '<button type="button" class="gen-history-add" data-hist-add="' + i + '" title="Добавить на ширму" aria-label="Добавить на ширму">＋</button></div>';
      }).join('');
  }
  function filterTabs(q){
    const query = String(q || '').trim().toLowerCase();
    tabs.forEach(b => {
      const match = !query || (b.textContent || '').toLowerCase().includes(query);
      b.hidden = !match;
      b.style.display = match ? '' : 'none';
    });
  }
  function copyText(txt){
    if(!txt){ toast('Нечего копировать'); return; }
    const done = () => toast('Скопировано');
    const fallback = () => {
      try{
        const ta = document.createElement('textarea');
        ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); ta.remove(); done();
      }catch(e){ toast('Не удалось скопировать'); }
    };
    try{
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(txt).then(done, fallback);
        return;
      }
    }catch(e){}
    fallback();
  }
  function insertToSession(){
    if(!lastText){ toast('Сначала сгенерируйте результат'); return; }
    const ed = document.getElementById('sessionEditor');
    if(!ed || typeof activeSessionId === 'undefined' || !activeSessionId){ toast('Сначала откройте сессию'); return; }
    const html = '<h3>' + esc(kindLabel(lastKind)) + '</h3>' + lastText.split('\n').map(l => '<p>' + esc(l) + '</p>').join('');
    ed.insertAdjacentHTML('beforeend', html);
    ed.dispatchEvent(new Event('input', { bubbles:true }));
    toast('Добавлено в сессию');
  }
  function parseNpc(txt){
    const o = { name:'', role:'', look:'', voice:'', goal:'', quirk:'', secret:'' };
    String(txt || '').split('\n').forEach(line => {
      const i = line.indexOf(':');
      if(i < 0) return;
      const k = line.slice(0, i).trim(), v = line.slice(i + 1).trim();
      if(k === 'НПС') o.name = v;
      else if(k === 'Кто') o.role = v;
      else if(k === 'Внешность') o.look = v;
      else if(k === 'Манера') o.voice = v;
      else if(k === 'Хочет') o.goal = v;
      else if(k === 'Зацепка') o.quirk = v;
      else if(k === 'Секрет') o.secret = v;
    });
    return o;
  }

  /* ── безделушки (d100) ── */
  const TRINKETS = ['Мумифицированная рука гоблина','Кусок хрусталя, светящийся в темноте','Золотая монета несуществующего королевства','Дневник безумца с обрывками карт','Кольцо с фальшивым камнем','Ключ без замка','Пёрышко, которое не сминается','Стеклянный глаз','Кость с вырезанными рунами','Колода карт с одним тузом','Медный медальон с чужим именем','Записная книжка с вырванными страницами','Прядь серебряных волос','Камешек, который всегда тёплый','Флакон с мутной жидкостью','Кусок мыла с запахом лаванды','Деревянная свистулька','Кожаный ремешок с зубом','Старая театральная маска','Карта поместья без подписи','Глиняная фигурка кошки','Ножницы с позолотой','Перо ворона','Клубок шерсти с иглой','Кольцо из конского волоса','Катушка чёрной нити','Мешочек с сушёными грибами','Моток медной проволоки','Квадратный камень с дырой','Футляр для свитков','Огарок свечи с запахом воска','Гребень с двумя зубьями','Монета с дыркой','Стеклянная бусина','Маленький компас без стрелки','Обломок меча','Значок гильдии','Кусочек мела','Пузырёк чернил','Стальное перо','Игральная кость с двумя шестёрками','Платок с вышитым гербом','Ржавый ключ','Кусок угля','Роговая ложка','Глиняная трубка','Фляга с гравировкой','Пластина доспеха','Перчатка без пары','Мешочек с песком','Маленький колокольчик','Седло для мыши','Кусок верёвки с узлом','Флакон духов','Зеркальце в оправе','Деревянный гребень','Каменный шарик','Письмо без адреса','Шёлковая лента','Монета с профилем','Кусок воска','Булавка с жемчужиной','Носовой платок','Свиток с каракулями','Кожаный браслет','Деревянная дудочка','Кольцо с гравировкой','Кость с насечками','Мешочек с семенами','Стеклянный флакон','Каменная печатка','Лента с гербом','Маленький молоток','Гвоздь из белого металла','Пряжка от пояса','Клок волос','Кусок пергамента','Чернильница','Кисть художника','Глиняная чашка','Осколок зеркала','Медная цепочка','Замочная скважина в дереве','Пустая шкатулка','Стеклянная сфера','Каменный диск','Лоскут шёлка','Кожаный мешочек','Кость животного','Пёрышко сойки','Медная монета','Кусок коры','Кремень и огниво','Письменный прибор','Мелкий колокольчик','Глиняная свинья','Деревянный меч','Платок с вышивкой','Детская погремушка','Кусок слюды','Шнурок с бусиной','Металлическая урна с прахом героя'];

  function trinket(){
    const r = d(100);
    return {
      html: '<div class="gen-big">d100 = '+r+'</div><div class="gen-block"><b>Безделушка</b><div>'+esc(TRINKETS[r-1])+'</div></div>',
      text: 'Безделушка (d100='+r+'): '+TRINKETS[r-1]
    };
  }
  function treasure(){
    if(st.mode === 'individual') return individual(st.band);
    if(st.mode === 'trinket') return trinket();
    return hoard(st.band);
  }

  /* ── бой ── */
  function mult(n){ return n<=1?1 : n===2?1.5 : n<=6?2 : n<=10?2.5 : 3; }
  function habitats(){
    const set = {};
    (window.BESTIARY||[]).forEach(m => {
      if(m._src === 'CoS') return;
      String(m.hab||'').split(', ').forEach(h => { if(h) set[h] = 1; });
    });
    return Object.keys(set).sort();
  }
  function fillHabitats(){
    const sel = body.querySelector('[data-st="habitat"]');
    if(!sel) return;
    const hs = habitats();
    if(!hs.length) return;
    const cur = sel.value || st.habitat || 'all';
    sel.innerHTML = '<option value="all">Любая</option>' + hs.map(h => '<option value="'+esc(h)+'">'+esc(h)+'</option>').join('');
    sel.value = (cur === 'all' || hs.indexOf(cur) >= 0) ? cur : 'all';
  }
  function poolFor(){
    const hab = st.habitat;
    return (window.BESTIARY||[])
      .filter(m => m._src !== 'CoS')
      .map(m => ({ m, cr: crNumber(m.cr), hab: String(m.hab||''), xp: xpForCr(m.cr) }))
      .filter(x => x.xp && parseFloat(x.cr) <= st.level + 3)
      .filter(x => hab === 'all' || !x.hab ? hab === 'all' : (x.hab.split(', ').indexOf(hab) >= 0 || x.hab.indexOf('Любая') >= 0))
      .map(x => ({ m: x.m, cr: x.cr, xp: x.xp }));
  }
  function pickCr(pool, min, max){
    const c = pool.filter(x => parseFloat(x.cr) >= min && parseFloat(x.cr) <= max);
    return c.length ? pick(c) : null;
  }
  function encounter(){
    const pool = poolFor();
    if(!pool.length) return null;
    const lvl = Math.max(1, Math.min(20, st.level));
    const c = Math.max(1, Math.min(8, st.count));
    const target = encounterBudget(lvl, c, st.diff);
    let best = null;
    for(let a=0; a<400; a++){
      const picks = [];
      if(st.kind === 'boss'){
        const b = pickCr(pool, lvl, lvl+3) || pickCr(pool, Math.max(0, lvl-1), lvl+3);
        if(b) picks.push(b);
      } else if(st.kind === 'boss_minions'){
        const b = pickCr(pool, Math.max(0, lvl-1), lvl+3);
        if(b) picks.push(b);
        const n = 2 + d(5);
        for(let i=0;i<n;i++){ const m = pickCr(pool, 0, Math.max(0.25, lvl-3)); if(m) picks.push(m); }
      } else if(st.kind === 'horde'){
        const n = 4 + d(7);
        for(let i=0;i<n;i++){ const m = pickCr(pool, 0, Math.max(0.25, lvl-3)); if(m) picks.push(m); }
      } else if(st.kind === 'pair'){
        const n = 2 + d(2);
        for(let i=0;i<n;i++){ const m = pickCr(pool, Math.max(0.5, lvl-2), lvl+1); if(m) picks.push(m); }
      } else {
        const size = 1 + d(6);
        for(let i=0;i<size;i++){ const cand = pool.filter(x => x.xp <= target); if(!cand.length) break; picks.push(pick(cand)); }
      }
      if(!picks.length) continue;
      const raw = picks.reduce((s,x)=>s+x.xp, 0);
      const k = mult(picks.length);
      const score = Math.abs(target - raw*k);
      if(!best || score < best.score) best = { score, picks, raw, k, target };
    }
    return best;
  }
  function battle(){
    const r = encounter();
    if(!r) return { html: '<div class="lib-empty">Бестиарий ещё не загружен или под фильтр не подошёл ни один монстр.</div>', text: '' };
    lastPicks = r.picks;
    const groups = {};
    r.picks.forEach(x => {
      const k = x.m.n;
      if(!groups[k]) groups[k] = { n:k, cr:x.cr, xp:x.xp, c:0, idx: lastPicks.indexOf(x) };
      groups[k].c++;
    });
    let html = '<div class="gen-block"><b>Порог сложности</b><div>'+money(r.target)+' опыта · множитель ×'+r.k+' · итог '+money(Math.round(r.raw*r.k))+'</div></div>';
    const lines = [];
    Object.keys(groups).forEach(k => {
      const g = groups[k];
      html += '<div class="lib-row"><span class="lib-kind">ПО '+esc(g.cr)+'</span><div class="lib-main"><div class="lib-title">'+esc(g.n)+(g.c>1?' × '+g.c:'')+'</div><div class="lib-meta">'+money(g.xp*g.c)+' опыта</div></div><span class="lib-add" data-add-monster="'+g.idx+'" title="Добавить на ширму">＋</span></div>';
      lines.push(g.n+(g.c>1?' × '+g.c:'')+' (ПО '+g.cr+')');
    });
    return { html, text: 'Бой ('+st.kind+', среда: '+(st.habitat==='all'?'любая':st.habitat)+')\n'+lines.join('\n')+'\nПорог: '+money(r.target)+' опыта' };
  }

  /* ── отрисовка ── */
  let advRows = [];
  function names(){
    const tables = window.NAME_TABLES || {};
    const key = st.nameCulture || 'slavic';
    const c = tables[key] || tables.slavic || { label:'Имена', male:['Арин'], female:['Арина'], last:['Тихий'] };
    const list = [];
    for(let i=0;i<10;i++){
      const male = Math.random() < 0.5;
      list.push(pick(male ? c.male : c.female) + ' ' + pick(c.last));
    }
    return {
      html: '<div class="gen-block"><b>'+esc(c.label)+'</b><div>'+list.map(esc).join('<br>')+'</div></div>',
      text: 'Имена ('+c.label+'):\n'+list.join('\n')
    };
  }
  function renderAdvList(){
    const box = document.getElementById('advList'); if(!box) return;
    const data = (window.ADVENTURE_CAST && window.ADVENTURE_CAST.list) || [];
    const qEl = document.getElementById('advSearch');
    const q = ((qEl && qEl.value) || '').trim().toLowerCase();
    advRows = data.filter(x => (st.advKind==='all' || x.kind===st.advKind) &&
      (!q || (x.n+' '+x.role+' '+x.adv).toLowerCase().includes(q)));
    if(!advRows.length){ box.innerHTML = '<div class="lib-empty">Ничего не найдено.</div>'; return; }
    box.innerHTML = advRows.map((x,i)=>'<div class="lib-row">'+
      '<span class="lib-kind'+(x.kind==='monster'?' k-feat':'')+'">'+(x.kind==='monster'?'Монстр':'НПС')+'</span>'+
      '<div class="lib-main"><div class="lib-title">'+esc(x.n)+'</div><div class="lib-meta">'+esc(x.role)+' · '+esc(x.adv)+'</div></div>'+
      '<button type="button" class="lib-add" data-adv-add="'+i+'" title="Добавить карточку на ширму">＋</button></div>').join('')+
      '<div class="hint" style="padding:8px 12px">'+esc((window.ADVENTURE_CAST && window.ADVENTURE_CAST.note) || '')+'</div>';
  }
  function addAdventureCard(x){
    if(!x) return;
    const kind = x.kind==='monster' ? 'Монстр' : 'НПС';
    const text = 'Имя: '+x.n+'\nРоль: '+x.role+'\nИсточник: '+x.adv+'\n\nСтатблок: в книге приключения (в свободную лицензию не входит).';
    addRuleBlock({ title: kind+': '+x.n, text });
    toast('Карточка «'+x.n+'» добавлена');
  }

  function render(){
    tabs.forEach(b => b.classList.toggle('on', b.dataset.gen === tab));
    if(tab === 'treasure'){
      body.innerHTML = '<div class="gen-row"><label>Класс опасности</label>'+
        '<select data-st="band">'+['0-4','5-10','11-16','17+'].map(b=>'<option value="'+b+'"'+(b===st.band?' selected':'')+'>'+b+'</option>').join('')+'</select>'+
        '<label>Что</label><select data-st="mode">'+
        [['hoard','Клад'],['individual','Индивидуальная добыча'],['trinket','Безделушка']].map(([v,t])=>'<option value="'+v+'"'+(v===st.mode?' selected':'')+'>'+t+'</option>').join('')+
        '</select><button class="btn" data-gen-roll="treasure">Сгенерировать</button></div><div id="genOut" class="gen-out"><div class="gen-hint">Нажмите «Сгенерировать».</div></div>';
    } else if(tab === 'injury'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="injury">Бросить d20</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'crit'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="crit">Критическое попадание</button>'+
        '<button class="btn" data-gen-roll="fumble">Критический промах</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'quest'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="quest">Сгенерировать квест</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'npc'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="npc">Сгенерировать НПС</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'names'){
      const tables = window.NAME_TABLES || {};
      body.innerHTML = '<div class="gen-row"><label>Культура</label><select data-st="nameCulture">'+
        Object.keys(tables).map(k=>'<option value="'+k+'"'+(k===st.nameCulture?' selected':'')+'>'+esc(tables[k].label)+'</option>').join('')+
        '</select><button class="btn" data-gen-roll="names">10 имён</button></div>'+
        '<div id="genOut" class="gen-out"><div class="gen-hint">Выберите культуру и нажмите «10 имён».</div></div>';
    } else if(tab === 'hook'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="hook">Сгенерировать зацепку</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'loot'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="loot">Сгенерировать добычу</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'rumor'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="rumor">Сгенерировать слух</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'travel'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="travel">Сгенерировать дорогу</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'adv'){
      body.innerHTML = '<div class="gen-row"><input id="advSearch" type="search" placeholder="Поиск: имя, роль, приключение" style="flex:1;min-width:180px">'+
        '<select data-st="advKind">'+[['all','Все'],['npc','НПС'],['monster','Монстры']].map(([v,t])=>'<option value="'+v+'"'+(v===st.advKind?' selected':'')+'>'+t+'</option>').join('')+'</select></div>'+
        '<div class="gen-out" id="genOut"><div id="advList"></div></div>';
      renderAdvList();
    } else if(tab === 'dungeon'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="dungeon">Сгенерировать подземелье</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'trap'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="trap">Сгенерировать ловушку</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'ach'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="ach">Сгенерировать достижение</button></div><div id="genOut" class="gen-out"></div>';
    } else {
      const habs = habitats();
      body.innerHTML = '<div class="gen-row"><label>Уровень</label><input type="number" min="1" max="20" value="'+st.level+'" data-st="level">'+
        '<label>Персонажей</label><input type="number" min="1" max="8" value="'+st.count+'" data-st="count">'+
        '<select data-st="diff">'+[['easy','Легко'],['medium','Средне'],['hard','Сложно'],['deadly','Смертельно']].map(([v,t])=>'<option value="'+v+'"'+(v===st.diff?' selected':'')+'>'+t+'</option>').join('')+'</select></div>'+
        '<div class="gen-row"><label>Среда</label><select data-st="habitat"><option value="all"'+ (st.habitat==='all'?' selected':'') +'>Любая</option>'+
        habs.map(h=>'<option value="'+esc(h)+'"'+(h===st.habitat?' selected':'')+'>'+esc(h)+'</option>').join('')+'</select>'+
        '<label>Тип встречи</label><select data-st="kind">'+
        [['mixed','Смешанная'],['boss','Один босс'],['boss_minions','Босс и миньоны'],['horde','Орда'],['pair','Пара/тройка']].map(([v,t])=>'<option value="'+v+'"'+(v===st.kind?' selected':'')+'>'+t+'</option>').join('')+'</select>'+
        '<button class="btn" data-gen-roll="battle">Подобрать бой</button></div><div id="genOut" class="gen-out"></div>';
    }
    renderHistory();
  }
  function out(html, withAdd){
    const el = document.getElementById('genOut');
    if(!el) return;
    let actions = '';
    if(lastText){
      actions = '<div class="gen-row gen-actions">' +
        '<button class="btn" data-gen-reroll="' + esc(lastKind) + '">↻ Ещё вариант</button>' +
        '<button class="btn" data-copy-last="1">Скопировать</button>' +
        (withAdd ? '<button class="btn" data-add-last="1">Добавить на ширму</button>' : '') +
        (lastKind === 'npc' ? '<button class="btn" data-gen-edit-npc="1">Редактировать в «НПС на ходу»</button>' : '') +
        '<button class="btn" data-gen-session="1">В сессию</button></div>';
    }
    el.innerHTML = html + actions;
  }
  function computeRoll(kind){
    if(kind === 'treasure') return { o: treasure(), add: true };
    if(kind === 'injury') return { o: injury(), add: true };
    if(kind === 'battle') return { o: battle(), add: false };
    if(kind === 'quest') return { o: quest(), add: true };
    if(kind === 'npc') return { o: npc(), add: true };
    if(kind === 'names') return { o: names(), add: true };
    if(kind === 'dungeon') return { o: dungeon(), add: true };
    if(kind === 'trap') return { o: traps(), add: true };
    if(kind === 'ach') return { o: achievements(), add: true };
    if(kind === 'hook') return { o: hook(), add: true };
    if(kind === 'loot') return { o: loot(), add: true };
    if(kind === 'rumor') return { o: rumor(), add: true };
    if(kind === 'travel') return { o: travel(), add: true };
    return { o: crit(kind), add: true };
  }
  function runRoll(kind){
    const r = computeRoll(kind);
    lastKind = kind;
    lastText = r.o.text || '';
    out(r.o.html, r.add);
    pushHistory(kind, lastText);
    return r.o;
  }
  function revealActiveTab(){
    const wrap = modal.querySelector('.gen-tabs');
    const active = tabs.find(b => b.dataset.gen === tab);
    if(!wrap || !active || active.hidden || !wrap.clientWidth) return;
    const wr = wrap.getBoundingClientRect();
    const ar = active.getBoundingClientRect();
    if(!ar.width) return;
    const pad = 14;
    if(ar.left < wr.left + pad) wrap.scrollLeft += ar.left - wr.left - pad;
    else if(ar.right > wr.right - pad) wrap.scrollLeft += ar.right - wr.right + pad;
  }
  function setTab(next){
    tab = next;
    try{ const s = store(); if(s) s.setText(TAB_KEY, tab); }catch(e){}
    requestAnimationFrame(revealActiveTab);
  }

  modal.addEventListener('click', e=>{
    const t = e.target.closest('[data-gen]');
    if(t){
      setTab(t.dataset.gen);
      render();
      if(tab === 'battle') ensureBestiary().then(()=>{ if(tab==='battle') fillHabitats(); }).catch(()=>{});
      return;
    }
    const adv = e.target.closest('[data-adv-add]');
    if(adv){
      const x = advRows[+adv.dataset.advAdd];
      if(x){ addAdventureCard(x); adv.textContent='✓'; }
      return;
    }
    const rr = e.target.closest('[data-gen-reroll]');
    if(rr){ runRoll(rr.dataset.genReroll); return; }
    if(e.target.closest('[data-copy-last]')){ copyText(lastText); return; }
    if(e.target.closest('[data-gen-session]')){ insertToSession(); return; }
    if(e.target.closest('[data-gen-edit-npc]')){
      const data = parseNpc(lastText);
      if(typeof window.openQuickNpc === 'function') window.openQuickNpc(data);
      else toast('НПС на ходу недоступен');
      return;
    }
    const ho = e.target.closest('[data-hist-open]');
    if(ho){ showHistoryItem(+ho.dataset.histOpen); return; }
    const ha = e.target.closest('[data-hist-add]');
    if(ha){
      const h = history[+ha.dataset.histAdd];
      if(h){ addRuleBlock({ title:'Генератор — ' + kindLabel(h.kind), text:h.text }); toast('Добавлено на ширму'); }
      return;
    }
    if(e.target.closest('[data-hist-clear]')){ history = []; saveHistory(); renderHistory(); return; }
    const a = e.target.closest('[data-add-last],[data-add-monster]');
    if(a){
      if(a.dataset.addLast !== undefined){
        if(lastText){ addRuleBlock({ title:'Генератор', text:lastText }); toast('Добавлено на ширму'); }
      } else {
        const x = lastPicks[+a.dataset.addMonster];
        if(x){ addMonsterBlock(x.m); toast('Монстр добавлен на ширму'); }
      }
      return;
    }
    const r = e.target.closest('[data-gen-roll]');
    if(r){ runRoll(r.dataset.genRoll); return; }
  });
  modal.addEventListener('change', e=>{
    const el = e.target.closest('[data-st]');
    if(!el) return;
    const k = el.dataset.st;
    st[k] = (k==='level'||k==='count') ? (parseInt(el.value,10)||1) : el.value;
    if(k==='habitat' || k==='kind' || k==='diff') render();
    if(k==='advKind') renderAdvList();
  });

  const TAB_ALIAS = { name:'names', names:'names', npc:'npc', hook:'hook', loot:'loot', rumor:'rumor', travel:'travel' };
  function openGenerators(which, anchor){
    const target = which ? (TAB_ALIAS[which] || which) : null;
    let want = target;
    if(!want){
      try{ const s = store(); const saved = s ? s.text(TAB_KEY) : ''; if(saved && tabs.some(b => b.dataset.gen === saved)) want = saved; }catch(e){}
    }
    if(want && tabs.some(b => b.dataset.gen === want)) tab = want;
    if(tabSearchEl){ tabSearchEl.value = ''; filterTabs(''); }
    render();
    if(tab === 'battle') ensureBestiary().then(()=>{ if(tab==='battle') fillHabitats(); }).catch(()=>{});
    openModal(modal, anchor || document.activeElement);
    requestAnimationFrame(revealActiveTab);
  }
  function quick(kind){
    const k = TAB_ALIAS[kind] || kind;
    if(!tabs.some(b => b.dataset.gen === k)) return null;
    const r = computeRoll(k);
    lastKind = k;
    lastText = r.o.text || '';
    pushHistory(k, lastText);
    const line = (lastText.split('\n')[0] || kindLabel(k)).slice(0, 110);
    toast(line, { action: { label: 'На ширму', onClick: () => {
      if(lastText){ addRuleBlock({ title:'Генератор — ' + kindLabel(k), text:lastText }); toast('Добавлено на ширму'); }
    } } });
    return { text: lastText, html: r.o.html };
  }
  window.ShiraGenerators = { quick, kindLabel, history: () => history.slice() };
  window.openGenerators = openGenerators;
  const openBtn = document.getElementById('btnGen');
  if(openBtn) openBtn.addEventListener('click', ()=> openGenerators(null, openBtn));
  const closeBtn = document.getElementById('genClose');
  if(closeBtn) closeBtn.addEventListener('click', ()=> closeModal(modal));
  modal.addEventListener('click', e=>{ if(e.target === modal) closeModal(modal); });
  modal.addEventListener('input', e=>{
    if(e.target && e.target.id === 'advSearch') renderAdvList();
    else if(e.target && e.target.id === 'genTabSearch') filterTabs(e.target.value);
  });
  if(tabSearchEl) tabSearchEl.addEventListener('keydown', e=>{
    if(e.key !== 'Enter') return;
    e.preventDefault();
    filterTabs(tabSearchEl.value);
    const first = tabs.find(b => b.style.display !== 'none');
    if(first){
      setTab(first.dataset.gen);
      tabSearchEl.value = '';
      filterTabs('');
      render();
      if(tab === 'battle') ensureBestiary().then(()=>{ if(tab==='battle') fillHabitats(); }).catch(()=>{});
    }
  });
})();


