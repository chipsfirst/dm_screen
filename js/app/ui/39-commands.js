import { ShiraHtml } from '../core/00-html.js';
/* ═══ Единый реестр команд для меню, хаба, вкладки «Ещё» и палитры (Ctrl+K) ═══ */
(function(){
  const TARGETS = {
    library:'btnLibrary',
    rules:'btnRules',
    content:'btnContentPacks',
    bestiary:'btnBestiary',
    gen:'btnGen',
    tables:'btnTables',
    effects:'btnMonEffects',
    tips:'btnTips',
    shop:'btnShop',
    packs:'btnPacks',
    help:'btnHelp',
    print:'btnPrintKit',
    inventory:'btnInventory',
    scenes:'btnScenes',
    knowledge:'btnKnowledge',
    backup:'btnExport',
    autobackup:'btnAutoBackups',
    profiles:'btnProfiles'
  };

  function run(name){
    const id = TARGETS[name];
    const el = id ? document.getElementById(id) : null;
    if(el){ el.click(); return true; }
    return false;
  }
  window.ShiraCommands = { run, targets:Object.assign({}, TARGETS) };

  function goTab(tab){
    if(typeof showTab === 'function') showTab(tab);
  }
  function clickId(id){
    const el = document.getElementById(id);
    if(el){ el.click(); return true; }
    return false;
  }
  function baseCommands(){
    return [
      { title:'Главная', hint:'вкладка', kw:'home главная старт', run:()=>goTab('home') },
      { title:'Сессии', hint:'вкладка', kw:'sessions сессии заметки кампания', run:()=>goTab('sessions') },
      { title:'Карточки', hint:'вкладка', kw:'chars ширма карточки персонажи монстры', run:()=>goTab('chars') },
      { title:'Карта', hint:'вкладка', kw:'map карта бой токены', run:()=>goTab('map') },
      { title:'Бой', hint:'вкладка', kw:'battle бой инициатива трекер', run:()=>goTab('battle') },
      { title:'Музыка', hint:'вкладка', kw:'music музыка плеер треки', run:()=>goTab('music') },
      { title:'Мастеру: статьи и советы', hint:'вкладка', kw:'master мастеру статьи советы osr нри блог', run:()=>goTab('master') },
      { title:'Библиотека и инструменты', hint:'окно', kw:'tools инструменты библиотека книги генераторы печать данные', run:()=>{ if(typeof window.openTools === 'function') window.openTools(); } },
      { title:'Инвентарь партии', hint:'инструмент', kw:'inventory инвентарь предметы настройка заряды золото', run:()=>{ if(typeof window.openInventory === 'function') window.openInventory(); } },
      { title:'Сцены карты', hint:'инструмент', kw:'scenes сцены карта токены расстановка', run:()=>{ if(typeof window.openScenes === 'function') window.openScenes(); } },
      { title:'База знаний кампании', hint:'инструмент', kw:'knowledge база знаний нпс фракции локации тайны', run:()=>{ if(typeof window.openKnowledge === 'function') window.openKnowledge(); } },
      { title:'Хроника и таймлайн', hint:'инструмент', kw:'chronicle хроника таймлайн события', run:()=>clickId('btnChronicle') },
      { title:'Следующий ход в бою', hint:'бой', keys:'N', kw:'next turn следующий ход инициатива', run:()=>{ if(typeof battleNextTurn === 'function') battleNextTurn(); else { goTab('battle'); clickId('battleNextTurn'); } } },
      { title:'Бросить d20', hint:'кубик', kw:'roll d20 бросок кубик проверка', run:()=>{ if(typeof rollFormula === 'function') rollFormula('+0', 'check', 'Бросок d20'); } },
      { title:'Опыт партии', hint:'бой', kw:'xp опыт партия уровень награда прогресс', run:()=>{ if(typeof window.openPartyXp === 'function') window.openPartyXp(); } },
      { title:'Экран игроков: что показать', hint:'окно и слайды', kw:'player slides экран игроков слайды карта хендаут таймер', run:()=>{ if(window.ShiraDm) window.ShiraDm.openSlidePanel(); } },
      { title:'Показать игрокам: бой', hint:'экран игроков', kw:'player battle экран игроков бой', run:()=>{ if(window.ShiraDm) window.ShiraDm.setSlide('battle'); if(typeof window.openPlayerScreen === 'function') window.openPlayerScreen(); } },
      { title:'Показать игрокам: карта', hint:'экран игроков', kw:'player map экран игроков карта сцена', run:()=>{ if(window.ShiraDm) window.ShiraDm.setSlide('map'); if(typeof window.openPlayerScreen === 'function') window.openPlayerScreen(); } },
      { title:'Показать игрокам: хендаут', hint:'экран игроков', kw:'player handout экран игроков хендаут записка письмо', run:()=>{ if(window.ShiraDm) window.ShiraDm.openSlidePanel(); } },
      { title:'Показать игрокам: таймер', hint:'экран игроков', kw:'player timer экран игроков таймер', run:()=>{ if(window.ShiraDm) window.ShiraDm.setSlide('timer'); if(typeof window.openPlayerScreen === 'function') window.openPlayerScreen(); } },
      { title:'Рекап для игроков', hint:'сессии', kw:'recap рекап прошлая сессия пересказ что было в прошлый раз', run:()=>{ if(window.ShiraDm){ goTab('sessions'); setTimeout(()=> window.ShiraDm.insertPlayerRecap(), 40); } } },
      { title:'Печать: конспект сессии', hint:'печать', kw:'print pdf печать конспект сессия', run:()=>{ if(typeof window.openPrintSession === 'function') window.openPrintSession(false); } },
      { title:'Печать: конспект для игроков', hint:'печать', kw:'print pdf печать конспект игроки без пометок мастера', run:()=>{ if(typeof window.openPrintSession === 'function') window.openPrintSession(true); } },
      { title:'Печать: карточки для игроков', hint:'печать', kw:'print pdf печать карточки игроки без пометок мастера', run:()=>{ if(typeof window.openPrintPlayerCards === 'function') window.openPrintPlayerCards(); } },
      { title:'Открыть бестиарий', hint:'справочник', kw:'bestiary бестиарий монстры', run:()=>run('bestiary') },
      { title:'Конструктор боёв', hint:'бой', kw:'encounter конструктор встреча сложность', run:()=>{ goTab('battle'); setTimeout(()=>clickId('battleEncounter'), 30); } },
      { title:'Экран игроков', hint:'второе окно', kw:'player screen экран игроков игроки', run:()=>{ if(typeof window.openPlayerScreen === 'function') window.openPlayerScreen(); } },
      { title:'Новая сессия', hint:'сессии', kw:'session new новая сессия конспект', run:()=>{ goTab('sessions'); setTimeout(()=>clickId('sessionNew'), 30); } },
      { title:'Добавить персонажа', hint:'ширма', kw:'pc character персонаж герой новый', run:()=>{ goTab('chars'); setTimeout(()=>clickId('addPcTop'), 30); } },
      { title:'Кампании и профили', hint:'данные', kw:'profiles кампании профили переключить новую кампанию', run:()=>{ if(typeof window.openProfiles === 'function') window.openProfiles(); } },
      { title:'Авторезервные копии', hint:'данные', kw:'backup автокопии резервные копии восстановить', run:()=>{ if(window.ShiraAutoBackup && typeof window.ShiraAutoBackup.open === 'function') window.ShiraAutoBackup.open(); } },
      { title:'Сделать автокопию сейчас', hint:'данные', kw:'backup snapshot автокопия сохранить сейчас', run:()=>{ if(window.ShiraAutoBackup){ const r = window.ShiraAutoBackup.makeNow('manual'); Promise.resolve(r && r.promise).then(ok => { if(typeof toast === 'function') toast(ok ? 'Автокопия сохранена' : 'Не удалось сохранить автокопию'); }); } } },
      { title:'Экспорт всех данных', hint:'данные', kw:'export скачать json файл резервная копия', run:()=>clickId('btnExport') },
      { title:'Импорт резервной копии', hint:'данные', kw:'import импорт восстановить файл', run:()=>clickId('btnImport') },
      { title:'Проверка данных', hint:'данные', kw:'data check проверка связи ссылки', run:()=>clickId('btnDataCheck') },
      { title:'Печать всей ширмы', hint:'печать', kw:'print pdf печать ширма', run:()=>clickId('btnPrintAll') }
    ];
  }
  function cardCommands(){
    if(typeof blocks === 'undefined' || !Array.isArray(blocks)) return [];
    return blocks.slice(0, 300).map(b => ({
      title:'Карточка: ' + (b.title || 'Без названия'),
      hint: (typeof TYPE_LABEL !== 'undefined' ? TYPE_LABEL[b.type] : '') || '',
      kw: String([b.title, b.type, b.text].filter(Boolean).join(' ')).slice(0, 300),
      group:'Карточки',
      run:()=>{
        if(typeof openLinkedBlock === 'function') openLinkedBlock(b.id);
        else if(typeof openCardDrawer === 'function'){ goTab('chars'); setTimeout(()=>openCardDrawer(b.id), 40); }
      }
    }));
  }
  function monsterCommands(){
    const best = window.BESTIARY;
    if(!Array.isArray(best)) return [];
    return best.slice(0, 800).map(m => ({
      title:'Монстр: ' + (m.n || 'Без имени'),
      hint:'CR ' + String(m.cr || '').split(' ')[0],
      kw:String([m.n, m.en, m.type, m.cr, m.hab].filter(Boolean).join(' ')).slice(0, 300),
      group:'Монстры',
      run:()=>{
        if(typeof window.openBestiaryMonster === 'function') window.openBestiaryMonster(m);
        else run('bestiary');
      }
    }));
  }
  function libraryCommands(){
    const lib = window.LIBRARY;
    if(!lib) return [];
    const out = [];
    (Array.isArray(lib.spells) ? lib.spells : []).slice(0, 400).forEach(sp => out.push({
      title:'Заклинание: ' + (sp.n || 'Без названия'),
      hint:'ур. ' + (sp.l != null ? sp.l : ''),
      kw:String([sp.n, sp.sc, sp.cls, sp.desc].filter(Boolean).join(' ')).slice(0, 300),
      group:'Справочник',
      run:()=>openLibSearch(sp.n, 'spell')
    }));
    (Array.isArray(lib.items) ? lib.items : []).slice(0, 400).forEach(it => out.push({
      title:'Предмет: ' + (it.n || 'Без названия'),
      hint: it.t || 'предмет',
      kw:String([it.n, it.t, it.d1, it.d2].filter(Boolean).join(' ')).slice(0, 300),
      group:'Справочник',
      run:()=>openLibSearch(it.n, 'item')
    }));
    return out;
  }
  function sessionCommands(){
    if(typeof sessions === 'undefined' || !Array.isArray(sessions)) return [];
    return sessions.slice(0, 100).map(s => ({
      title:'Сессия: ' + (s.title || 'Без названия'),
      hint:'сессии',
      kw:String(s.title || '').slice(0, 200),
      group:'Сессии',
      run:()=>{ if(typeof openSessionById === 'function') openSessionById(s.id); }
    }));
  }
  function openLibSearch(q, kind){
    const btn = document.getElementById('btnLibrary');
    if(btn) btn.click();
    setTimeout(() => {
      const k = document.getElementById('libKind');
      const s = document.getElementById('libSearch');
      if(k && kind) k.value = kind;
      if(s){ s.value = q; s.dispatchEvent(new Event('input', { bubbles: true })); }
    }, 180);
  }
  function generatorCommands(){
    return [
      { title:'НПС на ходу', hint:'генератор', kw:'npc нпс случайный персонаж имя цель привычка секрет', group:'Генераторы', run:()=>{ if(typeof window.openQuickNpc === 'function') window.openQuickNpc(); } },
      { title:'Сгенерировать НПС', hint:'быстро', kw:'generate npc сгенерировать нпс случайный персонаж быстрый', group:'Генераторы', run:()=>{ if(window.ShiraGenerators && typeof window.ShiraGenerators.quick === 'function') window.ShiraGenerators.quick('npc'); else if(typeof window.openGenerators === 'function') window.openGenerators('npc'); } },
      { title:'Сгенерировать зацепку', hint:'быстро', kw:'generate hook сгенерировать зацепку сюжет идея', group:'Генераторы', run:()=>{ if(window.ShiraGenerators && typeof window.ShiraGenerators.quick === 'function') window.ShiraGenerators.quick('hook'); else if(typeof window.openGenerators === 'function') window.openGenerators('hook'); } },
      { title:'Игроки пошли не туда', hint:'импровизация', kw:'escape improv не туда импровизация нпс событие слух находка осложнение', group:'Генераторы', run:()=>{ if(typeof window.openEscapePanel === 'function') window.openEscapePanel(); else if(typeof window.openGenerators === 'function') window.openGenerators(); } },
      { title:'Генератор мастера', hint:'генератор', kw:'improv импровизация генератор случайности нпс имя зацепка лут слух дорога погода сокровища', group:'Генераторы', run:()=>{ if(typeof window.openGenerators === 'function') window.openGenerators(); else if(typeof window.openImprov === 'function') window.openImprov(); } },
      { title:'Событие в дороге', hint:'генератор', kw:'travel дорога путешествие погода событие', group:'Генераторы', run:()=>{ if(typeof window.openGenerators === 'function') window.openGenerators('travel'); else if(typeof window.openImprov === 'function') window.openImprov('travel'); } },
      { title:'Календарь кампании', hint:'мастерская', kw:'calendar календарь дата событие кампания хроника', group:'Мастерская', run:()=>{ if(typeof window.openCalendar === 'function') window.openCalendar(); } },
      { title:'Хроника кампании', hint:'мастерская', kw:'chronicle хроника таймлайн события сессии', group:'Мастерская', run:()=>{ clickId('btnChronicle'); } }
    ];
  }
  function parseQuickRoll(q){
    const raw = String(q || '').trim().toLowerCase().replace(/\s+/g, '');
    if(!raw) return null;
    if(/^[+-]\d{1,2}$/.test(raw)) return { arg: raw, kind: 'check', label: 'd20 ' + raw };
    const d20 = raw.match(/^d20([+-]\d{1,2})?$/);
    if(d20) return { arg: d20[1] || '+0', kind: 'check', label: 'd20' + (d20[1] || '') };
    const norm = raw.replace(/в/g, 'd');
    const m = norm.match(/^(\d{0,2})d(\d{1,4})([+-]\d{1,3})?$/);
    if(!m) return null;
    const count = m[1] ? +m[1] : 1;
    if(count < 1 || count > 50) return null;
    const sides = +m[2];
    if(sides < 2 || sides > 1000) return null;
    return { arg: norm, kind: 'damage', label: norm };
  }
  function allCommands(){
    return baseCommands().map(x => Object.assign({ group:'Команды' }, x))
      .concat(cardCommands(), monsterCommands(), libraryCommands(), sessionCommands(), generatorCommands());
  }
  const RECENT_KEY = 'shirma_palette_recent_v1';
  function loadRecent(){
    try{
      const st = window.ShiraStore;
      const raw = st ? st.text(RECENT_KEY) : '';
      const a = raw ? JSON.parse(raw) : [];
      return Array.isArray(a) ? a.slice(0, 5) : [];
    }catch(e){ return []; }
  }
  function rememberRecent(title){
    try{
      const st = window.ShiraStore; if(!st) return;
      const a = loadRecent().filter(t => t !== title);
      a.unshift(title);
      st.setText(RECENT_KEY, JSON.stringify(a.slice(0, 5)));
    }catch(e){}
  }
  let loadingBest = false, loadingLib = false;
  function ensureSources(q){
    if(q.length < 2) return;
    if(!Array.isArray(window.BESTIARY) && !loadingBest && typeof window.ensureBestiary === 'function'){
      loadingBest = true;
      Promise.resolve().then(() => window.ensureBestiary()).then(() => { if(pal && !pal.hidden) render(); }).catch(()=>{}).finally(() => { loadingBest = false; });
    }
    if(!window.LIBRARY && !loadingLib && typeof window.ensureLibrary === 'function'){
      loadingLib = true;
      Promise.resolve().then(() => window.ensureLibrary()).then(() => { if(pal && !pal.hidden) render(); }).catch(()=>{}).finally(() => { loadingLib = false; });
    }
  }

  let pal=null, inputEl=null, listEl=null, items=[], active=0;
  const esc = ShiraHtml.esc;
  function ensurePalette(){
    if(pal) return pal;
    const el = document.createElement('div');
    el.className = 'modal cmdk';
    el.hidden = true;
    el.innerHTML = '<div class="cmdk-panel" role="dialog" aria-modal="true" aria-label="Палитра команд">' +
      '<div class="cmdk-head"><span class="cmdk-ico" aria-hidden="true">⌘</span><input class="cmdk-input" type="search" placeholder="Команда, карточка, монстр, заклинание, сессия…" aria-label="Поиск команды" autocomplete="off" spellcheck="false"><kbd class="cmdk-kbd">Esc</kbd></div>' +
      '<div class="cmdk-list" role="listbox"></div>' +
      '<div class="cmdk-foot"><span>↑↓ — выбор</span><span>Enter — выполнить</span><span>Ctrl+K — открыть</span></div></div>';
    document.body.appendChild(el);
    el.addEventListener('mousedown', e => { if(e.target === el) close(); });
    inputEl = el.querySelector('.cmdk-input');
    listEl = el.querySelector('.cmdk-list');
    inputEl.addEventListener('input', () => { render(); });
    inputEl.addEventListener('keydown', e => {
      if(e.key === 'ArrowDown'){ e.preventDefault(); if(items.length){ active = (active + 1) % items.length; render(); } }
      else if(e.key === 'ArrowUp'){ e.preventDefault(); if(items.length){ active = (active - 1 + items.length) % items.length; render(); } }
      else if(e.key === 'Enter'){ e.preventDefault(); pick(active); }
      else if(e.key === 'Escape'){ e.preventDefault(); close(); }
    });
    pal = el;
    return el;
  }
  function filteredItems(){
    const q = String(inputEl && inputEl.value || '').trim().toLowerCase();
    if(!q){
      const all = allCommands();
      const byTitle = new Map(all.map(it => [it.title, it]));
      const recent = loadRecent().map(t => byTitle.get(t)).filter(Boolean).map(it => Object.assign({}, it, { group:'Недавние' }));
      const recentTitles = new Set(recent.map(r => r.title));
      const rest = all.filter(it => !recentTitles.has(it.title)).slice(0, 14);
      return recent.concat(rest);
    }
    if(!parseQuickRoll(q)) ensureSources(q);
    const all = allCommands();
    const words = q.split(/\s+/).filter(Boolean);
    const scored = [];
    all.forEach((it, idx) => {
      const hay = (it.title + ' ' + (it.kw || '') + ' ' + (it.hint || '')).toLowerCase();
      if(!words.every(w => hay.includes(w))) return;
      const title = it.title.toLowerCase();
      let score = 0;
      if(title.startsWith(q)) score += 4;
      else if(title.includes(q)) score += 2;
      else if(words.every(w => title.includes(w))) score += 1;
      scored.push({ it, score, idx });
    });
    scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
    const ORDER = ['Команды', 'Генераторы', 'Карточки', 'Монстры', 'Справочник', 'Сессии'];
    const out = [];
    ORDER.forEach(g => {
      scored.filter(x => (x.it.group || 'Команды') === g).slice(0, 8).forEach(x => out.push(x.it));
    });
    const quick = parseQuickRoll(q);
    const head = quick ? [{
      title: 'Бросить ' + quick.label,
      hint: 'Enter',
      group: 'Быстрый бросок',
      run: ()=>{ if(typeof rollFormula === 'function') rollFormula(quick.arg, quick.kind, 'Быстрый бросок'); }
    }] : [];
    return head.concat(out).slice(0, 40);
  }
  function render(){
    if(!pal) return;
    items = filteredItems();
    if(active >= items.length) active = 0;
    if(!items.length){
      listEl.innerHTML = '<div class="cmdk-empty">Ничего не найдено</div>';
      return;
    }
    let html = '';
    let lastGroup = '';
    items.forEach((it, i) => {
      const g = it.group || 'Команды';
      if(g !== lastGroup){
        html += `<div class="cmdk-sec">${esc(g)}</div>`;
        lastGroup = g;
      }
      html += `<button type="button" class="cmdk-item${i === active ? ' active' : ''}" role="option" aria-selected="${i === active ? 'true' : 'false'}" data-cmdk-i="${i}">
        <span class="cmdk-title">${esc(it.title)}</span>${it.hint ? `<span class="cmdk-hint">${esc(it.hint)}</span>` : ''}${it.keys ? `<kbd class="cmdk-key">${esc(it.keys)}</kbd>` : ''}</button>`;
    });
    listEl.innerHTML = html;
  }
  function pick(i){
    const it = items[i];
    if(!it) return;
    if(!it.group || it.group === 'Команды' || it.group === 'Недавние' || it.group === 'Генераторы') rememberRecent(it.title);
    close();
    try{ it.run(); }catch(e){ if(typeof toast === 'function') toast('Не удалось выполнить команду'); }
  }
  function open(q){
    const el = ensurePalette();
    el.hidden = false;
    inputEl.value = typeof q === 'string' ? q : '';
    active = 0;
    render();
    setTimeout(() => { try{ inputEl.focus(); }catch(e){} }, 20);
    if(inputEl.value.trim().length >= 2) ensureSources(inputEl.value.trim().toLowerCase());
  }
  function close(){
    if(!pal) return;
    pal.hidden = true;
  }
  function toggle(){ if(pal && !pal.hidden) close(); else open(); }

  if(pal === null){
    document.addEventListener('click', e => {
      const item = e.target && e.target.closest ? e.target.closest('[data-cmdk-i]') : null;
      if(item && pal && pal.contains(item)){ pick(+item.dataset.cmdkI); return; }
      const b = e.target && e.target.closest ? e.target.closest('#btnPalette') : null;
      if(b){ e.preventDefault(); open(); }
    });
    document.addEventListener('keydown', e => {
      if((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K' || e.key === 'л' || e.key === 'Л')){
        e.preventDefault();
        e.stopPropagation();
        toggle();
      } else if(e.key === 'Escape' && pal && !pal.hidden){ e.preventDefault(); close(); }
    }, true);
  }
  window.ShiraPalette = { open, close, toggle };
})();
