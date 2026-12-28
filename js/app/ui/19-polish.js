import { ShiraStore } from '../core/00-storage.js';
/* ════════════ Полировка интерфейса: быстрый старт, пустые состояния, режимы карты ════════════ */
function quickStart(){
  const card = document.getElementById('homeQuickStart');
  const list = document.getElementById('qsList');
  if(!card || !list) return;
  const lead = document.getElementById('qsLead');
  const doneMsg = document.getElementById('qsDone');

  function readSessions(){
    if(typeof sessions !== 'undefined' && sessionsInited) return sessions.length;
    try{
      const a = JSON.parse(ShiraStore.text('shirma_sessions_v1') || '[]');
      return Array.isArray(a) ? a.length : 0;
    }catch(e){ return 0; }
  }
  function isSample(title){
    try{ return typeof SAMPLES !== 'undefined' && SAMPLES.some(s=> s.title === title); }
    catch(e){ return false; }
  }
  function data(){
    const bs = (typeof blocks !== 'undefined' && Array.isArray(blocks)) ? blocks : [];
    const ms = (typeof maps !== 'undefined' && Array.isArray(maps)) ? maps : [];
    const bp = (typeof battleParts !== 'undefined' && Array.isArray(battleParts)) ? battleParts : [];
    return {
      pc: bs.some(b=> b.type==='pc' && !isSample(b.title)),
      mob: bs.some(b=> b.type==='mob'),
      session: readSessions() > 0,
      map: ms.length > 0,
      battle: bp.length > 0
    };
  }
  const STEPS = [
    { key:'pc', title:'Создайте героя', hint:'Карточка персонажа: характеристики, ХП, атаки.', act:'Создать' },
    { key:'mob', title:'Добавьте монстра', hint:'Из бестиария или готового пресета.', act:'Добавить' },
    { key:'session', title:'Заведите сессию', hint:'План вечера, сцены и заметки.', act:'Создать' },
    { key:'map', title:'Поставьте карту', hint:'Сетка, туман войны и токены.', act:'Добавить' },
    { key:'battle', title:'Соберите бой', hint:'Инициатива, хиты и статусы.', act:'Собрать' }
  ];

  function render(){
    const d = data();
    const n = STEPS.filter(s=> d[s.key]).length;
    const done = n === STEPS.length;
    if(typeof window.homeDashboardSet === 'function') window.homeDashboardSet(true);
    card.hidden = false;

    const firstOpen = STEPS.findIndex(s => !d[s.key]);
    list.innerHTML = STEPS.map((s,i)=>{
      const on = !!d[s.key];
      return `<li class="qs-step${on ? ' done' : ''}${i === firstOpen ? ' current' : ''}">
        <span class="qs-check" aria-hidden="true">${on ? '✓' : (i+1)}</span>
        <span class="qs-body"><b>${s.title}</b><small>${s.hint}</small></span>
        <button type="button" class="qs-act" data-qs-act="${s.key}">${on ? 'Открыть' : s.act}</button>
      </li>`;
    }).join('');
    const ring = document.getElementById('qsRing');
    if(ring) ring.style.setProperty('--p', String(n/STEPS.length));
    const rv = document.getElementById('qsRingVal');
    if(rv) rv.textContent = n + '/' + STEPS.length;
    if(lead) lead.textContent = done
      ? 'Всё готово: можно вести игру.'
      : `Осталось шагов: ${STEPS.length-n} из ${STEPS.length}.`;
    if(doneMsg) doneMsg.hidden = !done;
  }

  function act(key){
    const d = data();
    if(key==='pc'){
      if(d.pc){ showTab('chars'); return; }
      showTab('chars');
      const pcBtn = document.getElementById('addPcTop');
      if(pcBtn) pcBtn.click();
    } else if(key==='mob'){
      const b = document.getElementById('btnBestiary'); if(b) b.click();
    } else if(key==='session'){
      showTab('sessions');
      if(!d.session){
        const b = document.getElementById('sessionNew');
        if(b) b.click();
      }
    } else if(key==='map'){
      showTab('map');
      if(!d.map && typeof addFullScreenMap==='function') addFullScreenMap();
    } else if(key==='battle'){
      showTab('battle');
      if(!d.battle){
        const b = document.getElementById('battleAddOpp');
        if(b) b.click();
      }
    }
    setTimeout(render, 300);
  }

  if(typeof document !== 'undefined' && document.addEventListener){
    let qsTimer = null;
    const refreshSoon = () => { clearTimeout(qsTimer); qsTimer = setTimeout(render, 350); };
    document.addEventListener('shirma:data-changed', refreshSoon);
    if(typeof window !== 'undefined') window.addEventListener('storage', refreshSoon);
  }
  list.addEventListener('click', e=>{
    const b = e.target.closest('[data-qs-act]');
    if(b) act(b.dataset.qsAct);
  });
  document.querySelectorAll('.tab').forEach(t=>{
    if(t.dataset.tab==='home') t.addEventListener('click', ()=> setTimeout(render, 40));
  });
  window.startQuickStart = ()=>{
    card.open = true;
    render();
  };
  render();
  window.renderQuickStart = render;
}
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', quickStart, { once:true });
} else {
  quickStart();
}

/* ════════════ Пустые состояния: действия ════════════ */
(function emptyStates(){
  const canvas = document.getElementById('canvas');
  if(canvas) canvas.addEventListener('click', e=>{
    const b = e.target.closest('[data-empty-action]');
    if(!b) return;
    const act = b.dataset.emptyAction;
    if(act==='pc'){ addBlock('pc'); return; }
    if(act==='note'){ addBlock('note'); return; }
    if(act==='bestiary'){ const t=document.getElementById('btnBestiary'); if(t) t.click(); return; }
    if(act==='mob-preset'){ const t=document.getElementById('createMobTop'); if(t) t.click(); return; }
    if(act==='reset-filter'){
      canvasQuery = '';
      searchFilter = null;
      const inp = document.getElementById('canvasFilter');
      if(inp) inp.value = '';
      render();
    }
  });
  document.addEventListener('click', e=>{
    const b = e.target.closest('[data-map-empty]');
    if(!b) return;
    if(b.dataset.mapEmpty==='blank'){ if(typeof addFullScreenMap==='function') addFullScreenMap(); return; }
    if(b.dataset.mapEmpty==='file'){ const f=document.getElementById('mapFileInput'); if(f) f.click(); }
  });
})();

/* ════════════ Режимы карты: подготовка и игра ════════════ */
function mapModes(){
  const view = document.getElementById('view-map');
  const box = document.getElementById('mapMode');
  const bar = document.getElementById('mapPlayBar');
  if(!view || !box || !bar) return;
  const KEY = 'shirma_map_mode_v1';
  function apply(next, persist){
    const mode = next === 'play' ? 'play' : 'prep';
    view.classList.toggle('map-play', mode === 'play');
    box.querySelectorAll('[data-map-mode]').forEach(b=>{
      const on = b.dataset.mapMode === mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    bar.hidden = mode !== 'play';
    if(mode === 'play'){
      const tool = document.getElementById('mapDrawTool');
      if(tool && tool.value !== 'none'){
        tool.value = 'none';
        tool.dispatchEvent(new Event('change', { bubbles:true }));
      }
      const hint = document.getElementById('mapPlaceHint');
      if(hint) hint.hidden = true;
    }
    if(persist){
      try{ ShiraStore.setText(KEY, mode); }catch(e){}
    }
  }
  box.addEventListener('click', e=>{
    const b = e.target.closest('[data-map-mode]');
    if(b) apply(b.dataset.mapMode, true);
  });
  bar.addEventListener('click', e=>{
    const b = e.target.closest('[data-play-act]');
    if(!b) return;
    const act = b.dataset.playAct;
    if(act === 'improv'){ if(typeof window.openImprov === 'function') window.openImprov(); return; }
    if(act === 'player'){ if(window.ShiraDm && typeof window.ShiraDm.openSlidePanel === 'function') window.ShiraDm.openSlidePanel(); return; }
    const map = {
      token:'mapAddToken', marker:'mapAddMarker', ruler:'mapRuler',
      'fog-hide':'mapFogHideAll', 'fog-show':'mapFogShowAll', 'fog-room':'mapFogRoom',
      present:'mapPresent'
    };
    const el = document.getElementById(map[act]);
    if(el) el.click();
  });
  let saved = 'prep';
  try{ saved = ShiraStore.text(KEY) || 'prep'; }catch(e){}
  apply(saved, false);
}
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', mapModes, { once:true });
} else {
  mapModes();
}

/* ════════════ Меню редактора сессий ════════════ */
(function sessionMenus(){
  const pairs = [
    ['sessionMoreBtn','sessionMorePanel'],
    ['sessionOutlineBtn','sessionOutlinePanel'],
    ['sessionActionsBtn','sessionActionsPanel']
  ].map(([b,p]) => [document.getElementById(b), document.getElementById(p)])
   .filter(([b,p]) => b && p);
  if(!pairs.length) return;
  const closeAll = (except) => {
    for(const [b,p] of pairs){
      if(p === except) continue;
      p.classList.remove('open');
      b.setAttribute('aria-expanded','false');
    }
  };
  for(const [btn,panel] of pairs){
    btn.addEventListener('click', e=>{
      e.stopPropagation();
      const open = panel.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if(open) closeAll(panel);
    });
    panel.addEventListener('click', e=>{
      if(e.target.closest('button')) closeAll(null);
    });
  }
  document.addEventListener('click', e=>{
    const wrap = e.target.closest('.menu-wrap');
    if(wrap && pairs.some(([,p]) => wrap.contains(p))) return;
    closeAll(null);
  });
  document.addEventListener('keydown', e=>{
    if(e.key === 'Escape') closeAll(null);
  });
})();

/* ════════════ Дайс-трей ════════════ */
(function diceTray(){
  const box = document.getElementById('diceTray');
  const btn = document.getElementById('diceTrayToggle');
  const panel = document.getElementById('diceTrayPanel');
  const topBtn = document.getElementById('btnDiceTop');
  if(!box || !btn || !panel) return;
  function syncTop(){
    if(topBtn) topBtn.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
  }
  function close(){
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    box.classList.remove('open');
    syncTop();
  }
  btn.addEventListener('click', e=>{
    e.stopPropagation();
    const open = panel.hidden;
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    box.classList.toggle('open', open);
    syncTop();
  });
  if(topBtn) topBtn.addEventListener('click', e=>{
    e.stopPropagation();
    btn.click();
  });
  document.addEventListener('click', e=>{
    if(panel.hidden) return;
    if(box.contains(/** @type {Node} */ (e.target))) return;
    close();
  });
  document.addEventListener('keydown', e=>{
    if(e.key === 'Escape' && !panel.hidden) close();
  });
})();

/* ════════════ Быстрый выбор кости в трее ════════════ */
(function diceTrayChips(){
  const panel = document.getElementById('diceTrayPanel');
  const sel = document.getElementById('dieSel');
  const custom = document.getElementById('dieCustom');
  const toggle = document.getElementById('diceTrayToggle');
  const close = document.getElementById('diceTrayClose');
  if(!panel || !sel) return;
  const chips = [...panel.querySelectorAll('[data-die]')];
  function sync(){
    chips.forEach(b=> b.classList.toggle('active', b.dataset.die === sel.value));
  }
  chips.forEach(b=> b.addEventListener('click', ()=>{
    sel.value = b.dataset.die;
    sel.dispatchEvent(new Event('change', { bubbles:true }));
    sync();
    if(b.dataset.die === 'custom' && custom) setTimeout(()=> custom.focus(), 0);
  }));
  sel.addEventListener('change', sync);
  if(close) close.addEventListener('click', ()=>{
    panel.hidden = true;
    if(toggle) toggle.setAttribute('aria-expanded','false');
    const box=document.getElementById('diceTray'); if(box) box.classList.remove('open');
    const topBtn=document.getElementById('btnDiceTop'); if(topBtn) topBtn.setAttribute('aria-expanded','false');
  });
  sync();
})();

/* ════════════ Мобильные инструменты в меню ☰ ════════════ */
(function mobileMenuTools(){
  const pairs = [
    ['menuHistoryBtn', 'rollHistBtn'],
    ['menuTimerBtn', 'btnGameTimer'],
    ['menuThemeBtn', 'btnTheme'],
    ['menuFullscreenBtn', 'btnFullscreen']
  ];
  pairs.forEach(([menuId, targetId])=>{
    const menuBtn = document.getElementById(menuId);
    if(!menuBtn) return;
    menuBtn.addEventListener('click', ()=>{
      const target = document.getElementById(targetId);
      if(target) setTimeout(()=> target.click(), 0);
    });
  });
})();
