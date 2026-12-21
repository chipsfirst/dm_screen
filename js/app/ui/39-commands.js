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
    backup:'btnExport',
    autobackup:'btnAutoBackups'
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
      { title:'Ширма', hint:'вкладка', kw:'chars ширма карточки персонажи монстры', run:()=>goTab('chars') },
      { title:'Карта', hint:'вкладка', kw:'map карта бой токены', run:()=>goTab('map') },
      { title:'Бой', hint:'вкладка', kw:'battle бой инициатива трекер', run:()=>goTab('battle') },
      { title:'Музыка', hint:'вкладка', kw:'music музыка плеер треки', run:()=>goTab('music') },
      { title:'Все инструменты', hint:'вкладка', kw:'tools ещё инструменты', run:()=>goTab('tools') },
      { title:'Следующий ход в бою', hint:'бой', kw:'next turn следующий ход инициатива', run:()=>{ if(typeof battleNextTurn === 'function') battleNextTurn(); else { goTab('battle'); clickId('battleNextTurn'); } } },
      { title:'Бросить d20', hint:'кубик', kw:'roll d20 бросок кубик проверка', run:()=>{ if(typeof rollFormula === 'function') rollFormula('+0', 'check', 'Бросок d20'); } },
      { title:'Открыть бестиарий', hint:'справочник', kw:'bestiary бестиарий монстры', run:()=>run('bestiary') },
      { title:'Конструктор боёв', hint:'бой', kw:'encounter конструктор встреча сложность', run:()=>{ goTab('battle'); setTimeout(()=>clickId('battleEncounter'), 30); } },
      { title:'Экран игроков', hint:'второе окно', kw:'player screen экран игроков игроки', run:()=>{ if(typeof openPlayerScreen === 'function') openPlayerScreen(); } },
      { title:'Новая сессия', hint:'сессии', kw:'session new новая сессия конспект', run:()=>{ goTab('sessions'); setTimeout(()=>clickId('sessionNew'), 30); } },
      { title:'Добавить персонажа', hint:'ширма', kw:'pc character персонаж герой новый', run:()=>{ goTab('chars'); setTimeout(()=>clickId('addPcTop'), 30); } },
      { title:'Авторезервные копии', hint:'данные', kw:'backup автокопии резервные копии восстановить', run:()=>{ if(window.ShiraAutoBackup && typeof window.ShiraAutoBackup.open === 'function') window.ShiraAutoBackup.open(); } },
      { title:'Сделать автокопию сейчас', hint:'данные', kw:'backup snapshot автокопия сохранить сейчас', run:()=>{ if(window.ShiraAutoBackup){ const r = window.ShiraAutoBackup.makeNow('manual'); if(typeof toast === 'function') toast(r && r.saved ? 'Автокопия сохранена' : 'Не удалось сохранить автокопию'); } } },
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
      run:()=>{
        if(typeof openLinkedBlock === 'function') openLinkedBlock(b.id);
        else if(typeof openCardDrawer === 'function'){ goTab('chars'); setTimeout(()=>openCardDrawer(b.id), 40); }
      }
    }));
  }

  let pal=null, inputEl=null, listEl=null, items=[], active=0;
  function esc(v){
    return String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  }
  function ensurePalette(){
    if(pal) return pal;
    const el = document.createElement('div');
    el.className = 'modal cmdk';
    el.hidden = true;
    el.innerHTML = '<div class="cmdk-panel" role="dialog" aria-modal="true" aria-label="Палитра команд">' +
      '<div class="cmdk-head"><span class="cmdk-ico" aria-hidden="true">⌘</span><input class="cmdk-input" type="search" placeholder="Команда или карточка…" aria-label="Поиск команды" autocomplete="off" spellcheck="false"><kbd class="cmdk-kbd">Esc</kbd></div>' +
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
    const all = baseCommands().concat(cardCommands());
    if(!q) return all.slice(0, 16);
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
    return scored.slice(0, 20).map(x => x.it);
  }
  function render(){
    if(!pal) return;
    items = filteredItems();
    if(active >= items.length) active = 0;
    if(!items.length){
      listEl.innerHTML = '<div class="cmdk-empty">Ничего не найдено</div>';
      return;
    }
    listEl.innerHTML = items.map((it, i) => `<button type="button" class="cmdk-item${i === active ? ' active' : ''}" role="option" aria-selected="${i === active ? 'true' : 'false'}" data-cmdk-i="${i}">
      <span class="cmdk-title">${esc(it.title)}</span>${it.hint ? `<span class="cmdk-hint">${esc(it.hint)}</span>` : ''}</button>`).join('');
  }
  function pick(i){
    const it = items[i];
    if(!it) return;
    close();
    try{ it.run(); }catch(e){ if(typeof toast === 'function') toast('Не удалось выполнить команду'); }
  }
  function open(){
    const el = ensurePalette();
    el.hidden = false;
    inputEl.value = '';
    active = 0;
    render();
    setTimeout(() => { try{ inputEl.focus(); }catch(e){} }, 20);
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
