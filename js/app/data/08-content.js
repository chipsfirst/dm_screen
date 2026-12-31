import { ShiraHtml } from '../core/00-html.js';
import { save, makeBlock } from '../core/01-state.js';
const esc = (s) => ShiraHtml.esc(s);
function renderBlocks(){ if(typeof window.render === 'function') window.render(); }
function renderLib(){
  const q = normalizeLib(libSearch.value);
  const kind = libKind.value;
  let rows=[];
  const inKind = k => kind==='all'||kind===k;
  const matchQ = t => !q || normalizeLib(t).includes(q);

  const spells=(LIB&&LIB.spells)||[], items=(LIB&&LIB.items)||[];
  const feats=(window.SRD_FEATS&&window.SRD_FEATS.feats)||[];
  if(inKind('spell')) spells.forEach(sp=>{ if(matchQ(sp.n+' '+sp.sc)) rows.push({kind:'spell', sp}); });
  if(inKind('item'))  items.forEach(it=>{ if(matchQ(it.n)) rows.push({kind:'item', it}); });
  if(inKind('feat'))  feats.forEach(f=>{ if(matchQ((f.n||'')+' '+(f.en||'')+' '+(f.d||''))) rows.push({kind:'feat', feat:f}); });
  if(inKind('rule'))  RULES_FOR_LIB.forEach(r=>{ if(matchQ(r.title+' '+r.text)) rows.push({kind:'rule', rule:r}); });

  if(window.libFavOnly){
    rows = rows.filter(r => window.favHas && window.favHas(window.libFavKey ? window.libFavKey(r) : ''));
  }
  if(!rows.length){
    libResults.innerHTML=ShiraHtml.html`<div class="lib-empty">${window.libFavOnly ? 'В избранном пока пусто. Отметьте записи звёздочкой.' : 'Ничего не найдено. Попробуйте другое слово.'}</div>`;
    return;
  }

  const limit = 80;
  let html = rows.slice(0,limit).map((r,i)=>{
    const addBtn = `<span class="lib-add" data-add="${i}" title="Добавить на ширму">＋</span>`;
    const favKey = window.libFavKey ? window.libFavKey(r) : '';
    const favBtn = favKey ? `<button type="button" class="lib-fav${window.favHas && window.favHas(favKey) ? ' on' : ''}" data-fav="${esc(favKey)}" title="${window.favHas && window.favHas(favKey) ? 'Убрать из избранного' : 'В избранное'}">${window.favHas && window.favHas(favKey) ? '★' : '☆'}</button>` : '';
    if(r.kind==='spell'){
      const s=r.sp;
      const meta = `Ур.${s.l} · ${s.sc} · ${s.t} · ${s.r} · ${s.d}${s.c?' · '+s.c:''} · ${s.cls}`;
      return `<div class="lib-row" data-type="librow">
        <span class="lib-kind k-spell">Закл.</span>
        <div class="lib-main">
          <div class="lib-title">${esc(s.n)}</div>
          <div class="lib-meta">${esc(meta)}</div>
          ${s.desc?`<div class="lib-p">${esc(s.desc.slice(0,140))}${s.desc.length>140?'…':''}</div>`:''}
        </div>${favBtn}${addBtn}</div>`;
    }
    if(r.kind==='item'){
      const it=r.it;
      let meta = `${it.t}`;
      if(it.d1) meta += ` · Урон ${it.d1}` + (it.d2?`/${it.d2}`:'');
      if(it.v) meta += ` · ${it.v}`;
      if(it.w) meta += ` · ${it.w}`;
      if(it.p) meta += ` · ${it.p}`;
      return `<div class="lib-row" data-type="librow">
        <span class="lib-kind k-item">Предм.</span>
        <div class="lib-main">
          <div class="lib-title">${esc(it.n)}</div>
          <div class="lib-meta">${esc(meta)}</div>
        </div>${favBtn}${addBtn}</div>`;
    }
    if(r.kind==='feat'){
      const f=r.feat;
      const cat=(window.SRD_FEATS&&window.SRD_FEATS.catLabel&&window.SRD_FEATS.catLabel[f.cat])||'Черта';
      const meta=[cat, f.prereq].filter(Boolean).join(' · ');
      return `<div class="lib-row" data-type="librow">
        <span class="lib-kind k-feat">Черта</span>
        <div class="lib-main">
          <div class="lib-title">${esc(f.n)}${f.en?` <span class="lib-en">${esc(f.en)}</span>`:''}</div>
          <div class="lib-meta">${esc(meta)}</div>
          <div class="lib-p">${esc(String(f.d||'').replace(/\s+/g,' ').slice(0,140))}${String(f.d||'').length>140?'…':''}</div>
        </div>${favBtn}${addBtn}</div>`;
    }
    const rl=r.rule;
    return `<div class="lib-row" data-type="librow">
      <span class="lib-kind k-rule">Прав.</span>
      <div class="lib-main">
        <div class="lib-title">${esc(rl.title)}</div>
        <div class="lib-p">${esc(String(rl.text||'').slice(0,120))}</div>
      </div>${favBtn}${addBtn}</div>`;
  }).join('');

  if(rows.length>limit) html += `<div class="lib-empty">…ещё ${rows.length-limit} результатов. Уточните запрос.</div>`;
  libResults.innerHTML = html;

  libResults.querySelectorAll('[data-add]').forEach(btn=>{
    btn.addEventListener('click', e=>{
      e.stopPropagation();
      const idx=+btn.dataset.add;
      const r=rows[idx];
      if(r.kind==='spell') addSpellBlock(r.sp);
      else if(r.kind==='item') addItemBlock(r.it);
      else if(r.kind==='feat') addFeatBlock(r.feat);
      else if(r.kind==='rule') addRuleBlock(r.rule);
    });
  });
}

/* ═══ Adding from library to canvas ═══ */
function addSpellBlock(s){
  const b=makeBlock('rule', s.n);
  let txt = `Уровень: ${s.l} (${s.sc})\nВремя: ${s.t}\nДистанция: ${s.r}\nДлительность: ${s.d}`;
  if(s.c) txt += `\n${s.c}`;
  if(s.cls) txt += `\nДоступно: ${s.cls}`;
  if(s.desc) txt += `\n\n—————\n${s.desc}`;
  b.text = txt;
  blocks.push(b);
  save(); renderBlocks();
}
function addItemBlock(it){
  let txt = `Тип: ${it.t}`;
  if(it.d1) txt += `\nУрон: ${it.d1}` + (it.d2?` / ${it.d2}`:'') + (it.dt?' ('+it.dt+')':'');
  if(it.v) txt += `\nЦена: ${it.v}`;
  if(it.w) txt += `\nВес: ${it.w}`;
  if(it.p) txt += `\nСвойства: ${it.p}`;
  if(it.d) txt += `\n\n${it.d}`;
  addRuleBlock({ title:it.n, text:txt.trim() });
}
function addRuleBlock(r){
  const b=makeBlock('rule', r.title);
  b.text = r.text||'';
  blocks.push(b);
  save(); renderBlocks();
}
function addFeatBlock(f){
  if(!f) return;
  const meta = window.SRD_FEATS || {};
  const cat = (meta.catLabel && meta.catLabel[f.cat]) || 'Черта';
  let txt = `Категория: ${cat}`;
  if(f.prereq) txt += `\nТребование: ${f.prereq}`;
  if(f.en) txt += `\nОригинал: ${f.en}`;
  txt += `\n\n${f.d||''}`;
  txt += `\n\nИсточник: ${meta.source||'SRD 5.2.1 (CC-BY-4.0)'}`;
  addRuleBlock({ title:'Черта: '+f.n, text:txt });
}

/* ═══ Tabs ═══ */
/* currentTab живёт в 01-state-data.js. */
KEYS.tab = 'shirma_tab_last_v1';
const tabs = {};
document.querySelectorAll('.tabview[id^="view-"]').forEach(view => {
  tabs[view.id.replace(/^view-/, '')] = view;
});
/* «Все инструменты» — теперь модалка, а не вкладка; старое значение вкладки переносим на главную */
const LEGACY_TABS = { tools: 'home' };
function showTab(name){
  if(LEGACY_TABS[name]) name = LEGACY_TABS[name];
  if(name==='monsters'){ name='chars'; if(typeof canvasTypeFilter!=='undefined') canvasTypeFilter='mob'; }
  const known = Object.prototype.hasOwnProperty.call(tabs, name);
  if(!known) name = 'home';
  currentTab = name;
  document.body.dataset.tab = name;
  window.ShiraStore.setText(KEYS.tab, name);
  document.querySelectorAll('.tab').forEach(t=>{
    const on = t.dataset.tab===name;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
    if(on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    t.tabIndex = on ? 0 : -1;
  });
  const viewName = name;
  const activeView = tabs[viewName];
  Object.values(tabs).forEach(view => { view.hidden = true; });
  if(activeView) activeView.hidden = false;
  if(name==='home'){
    window.renderHomeDashboard?.();
  } else if(name==='chars'){
    renderBlocks();
  } else if(name==='sessions'){
    ensureSessions();
  } else if(name==='map'){
    renderMap();
  } else if(name==='battle'){
    renderBattle();
  } else if(name==='music'){
    if(window.ShiraMusic) window.ShiraMusic.ensure();
    if(typeof musicRenderAll === 'function') musicRenderAll();
  } else if(name==='master'){
    if(window.ShiraMaster) window.ShiraMaster.show();
  }
  if(activeView) activeView.setAttribute('aria-labelledby', 'tab-'+name);
  save();
}
document.querySelectorAll('.tab').forEach(t=> t.addEventListener('click', ()=> showTab(t.dataset.tab)));
/* Сворачивание бокового меню на десктопе */
(function sideNavToggle(){
  const btn = document.getElementById('sideNavToggle');
  if(!btn) return;
  const KEY = 'shirma_side_nav_collapsed';
  let collapsed = false;
  try{ collapsed = window.ShiraStore.text(KEY) === '1'; }catch(e){}
  const apply = () => {
    document.body.classList.toggle('nav-collapsed', collapsed);
    btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    const t = collapsed ? 'Развернуть меню' : 'Свернуть меню';
    btn.title = t; btn.setAttribute('aria-label', t);
    btn.textContent = collapsed ? '»' : '«';
  };
  apply();
  btn.addEventListener('click', () => {
    collapsed = !collapsed;
    try{ window.ShiraStore.setText(KEY, collapsed ? '1' : '0'); }catch(e){}
    apply();
  });
})();
/* Клавиатурная навигация по вкладкам */
(function(){
  const bar=document.querySelector('.tabbar');
  if(!bar) return;
  bar.addEventListener('keydown', e=>{
    if(e.altKey || e.ctrlKey || e.metaKey) return;
    const list=[...bar.querySelectorAll('[role="tab"]')].filter(el => el.offsetParent !== null);
    const i=list.indexOf(document.activeElement);
    if(i<0) return;
    let n=i;
    if(e.key==='ArrowRight') n=(i+1)%list.length;
    else if(e.key==='ArrowLeft') n=(i-1+list.length)%list.length;
    else if(e.key==='Home') n=0;
    else if(e.key==='End') n=list.length-1;
    else return;
    e.preventDefault();
    list[n].focus();
    list[n].click();
  });
})();

/* ════════════ Карты ════════════ */
/* Быстрое переключение вкладок: Alt+1…7, Alt+←/→ */
/* Номер цифровой клавиши независимо от раскладки и модификаторов (macOS Option+1 = «¡») */
function digitFromEvent(e){
  const code = e.code || '';
  let m = /^Digit([0-9])$/.exec(code) || /^Numpad([0-9])$/.exec(code);
  if(m) return +m[1];
  if(e.keyCode >= 48 && e.keyCode <= 57) return e.keyCode - 48;   // запасной путь
  const k = String(e.key || '');
  if(/^[0-9]$/.test(k)) return +k;
  const map = { '¡':'1','™':'2','£':'3','¢':'4','∞':'5','§':'6','¶':'7','•':'8','ª':'9','º':'0',
                '!':'1','@':'2','#':'3','$':'4','%':'5','^':'6','&':'7','*':'8','(':'9',')':'0' };
  return map[k] || 0;
}

const TAB_ORDER = [...document.querySelectorAll('.tabbar [data-tab]')].map(b => b.dataset.tab);
document.addEventListener('keydown', e=>{
  const tag = (e.target && e.target.tagName || '').toLowerCase();
  if(tag==='input' || tag==='textarea' || tag==='select' || (e.target && e.target.isContentEditable)) return;
  if(e.altKey && e.ctrlKey) return;                  // Ctrl+Alt+цифра — карты

  const byAlt = e.altKey && !e.metaKey;
  const byCtrl = e.ctrlKey && !e.altKey && !e.metaKey;
  if(!byAlt && !byCtrl) return;

  const d = digitFromEvent(e);
  if(d >= 1 && d <= TAB_ORDER.length){
    e.preventDefault();
    showTab(TAB_ORDER[d - 1]);
    return;
  }
  if(byAlt && (e.key==='ArrowLeft' || e.key==='ArrowRight')){
    e.preventDefault();
    const i = TAB_ORDER.indexOf(currentTab);
    const n = TAB_ORDER.length;
    const j = e.key==='ArrowRight' ? (i+1+n)%n : (i-1+n)%n;
    showTab(TAB_ORDER[j]);
  }
});

Object.assign(window, {
  SRD, SRD_AB, srdMod, srdSigned, srdFind, srdBgNames, ensureBgProp, srdPlanFor, srdModalEl, srdShow, srdApply, renderLib, addSpellBlock, addItemBlock, addRuleBlock, addFeatBlock, tabs, showTab, digitFromEvent, TAB_ORDER
});

export { showTab, TAB_ORDER };
