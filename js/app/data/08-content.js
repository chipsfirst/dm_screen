/* ═══ Подстановка данных из SRD 5.2.1 (класс, вид, предыстория) ═══ */
const SRD = {
  classes: window.SRD_CLASSES || [],
  species: window.SRD_SPECIES || [],
  backgrounds: window.SRD_BACKGROUNDS || [],
};
const SRD_AB = { 'Сила':0, 'Ловкость':1, 'Телосложение':2, 'Интеллект':3, 'Мудрость':4, 'Харизма':5 };
function srdMod(b, idx){
  const v = (b.stats && b.stats[idx] != null) ? +b.stats[idx] : 10;
  return Math.floor((v - 10) / 2);
}
function srdSigned(n){ return (n >= 0 ? '+' : '') + n; }
function srdFind(list, name){
  const q = acNorm(name);
  if(!q) return null;
  return list.find(x=> acNorm(x.name) === q) || list.find(x=> acNorm(x.en) === q) || null;
}
function srdBgNames(){
  return (SRD.backgrounds || []).map(x=> x && x.name).filter(Boolean);
}
/* Предыстория есть в карточках, созданных до её появления — досоздаём поле */
function ensureBgProp(list){
  let changed = false;
  (list || blocks || []).forEach(b=>{
    if(!b || b.type !== 'pc') return;
    const props = b.props || {};
    const keys = Object.keys(props);
    if(keys.some(k=> /^(предыстор|бэкграунд)/i.test(String(k).trim()))) return;
    const out = {};
    let placed = false;
    keys.forEach(k=>{
      out[k] = props[k];
      if(!placed && /^(раса|вид|родословн)/i.test(String(k).trim())){ out['Предыстория'] = ''; placed = true; }
    });
    if(!placed) out['Предыстория'] = '';
    b.props = out;
    changed = true;
  });
  return changed;
}
function srdPlanFor(b, kind, item){
  const groups = [];
  if(kind === 'class'){
    const con = srdMod(b, 2), dex = srdMod(b, 1);
    const hp = Math.max(1, item.die + con);
    /* не заводим второй ключ хитов: обновляем существующие HP/ХП, иначе добавляем ХП */
    const hpKeys = Object.keys(b.props || {}).filter(k=> /^(хп|hp)$/i.test(k.trim()));
    const numProps = {};
    (hpKeys.length ? hpKeys : ['ХП']).forEach(k=>{ numProps[k] = String(hp); });
    numProps['Броня КК'] = String(10+dex);
    numProps['Инициат'] = srdSigned(dex);
    groups.push({
      id:'nums', title:'Числа',
      rows:['Хиты '+hp+' (кость d'+item.die+' '+srdSigned(con)+')', 'Броня КК '+(10+dex), 'Инициатива '+srdSigned(dex)],
      props:numProps,
    });
    const saves = item.saves.map(a=> a+' '+srdSigned(srdMod(b, SRD_AB[a]) + 2)).join(', ');
    const prof = [item.armor, item.weapons, item.tools].filter(Boolean).join('; ');
    if(saves || prof){
      const p = {};
      if(saves) p['Спасброски'] = saves;
      if(prof) p['Владения'] = prof;
      groups.push({
        id:'prof', title:'Спасброски и владения',
        rows:[saves ? 'Спасброски: '+saves : '', prof ? 'Владения: '+prof : ''].filter(Boolean),
        props:p,
      });
    }
    const notes = [];
    if(item.features.length) notes.push('Особенности (1 ур.): ' + item.features.join(', '));
    if(item.skills.count) notes.push('Навыки: выбрать ' + item.skills.count + ' из: ' + item.skills.list.join(', '));
    if(item.equip) notes.push('Снаряжение: ' + item.equip);
    if(notes.length) groups.push({ id:'notes', title:'Навыки, особенности, снаряжение', rows:notes, text:notes.join('\n') });
  }
  if(kind === 'species'){
    const rows = ['Размер: ' + item.size, 'Скорость: ' + item.speed + ' фт'];
    const notes = [];
    if(item.darkvision){ rows.push('Тёмное зрение: ' + item.darkvision + ' фт'); notes.push('Тёмное зрение ' + item.darkvision + ' фт'); }
    if(item.traits.length){ rows.push('Черты вида: ' + item.traits.join(', ')); notes.push('Черты вида: ' + item.traits.join(', ')); }
    groups.push({
      id:'spec', title:'Вид: ' + item.name, rows,
      props:{ 'Размер':item.size, 'Скорость':item.speed + ' фт' },
    });
    if(notes.length) groups.push({ id:'spnotes', title:'Черты вида в заметки', rows:notes, text:notes.join('\n') });
  }
  if(kind === 'background'){
    const rows = [
      'Характеристики: ' + item.abilities.join(', ') + ' (+2 и +1)',
      'Навыки: ' + item.skills.join(', '),
      item.tool ? 'Инструмент: ' + item.tool : '',
      item.feat ? 'Черта: ' + item.feat : '',
      item.equip ? 'Снаряжение: ' + item.equip : '',
    ].filter(Boolean);
    groups.push({ id:'bg', title:'Предыстория: ' + item.name, rows, text:rows.join('\n') });
  }
  return groups;
}
let srdState = null;
function srdModalEl(){ return document.getElementById('srdModal'); }
function srdShow(b, kind, item){
  const groups = srdPlanFor(b, kind, item);
  const modal = srdModalEl();
  if(!groups.length || !modal) return;
  srdState = { id:b.id, groups, chosen:new Set(groups.map(g=> g.id)) };
  const title = document.getElementById('srdTitle');
  if(title){
    title.textContent = (kind === 'class' ? 'Класс «' : kind === 'species' ? 'Вид «' : 'Предыстория «') + item.name + '» — что подставить?';
  }
  const list = document.getElementById('srdList');
  if(list){
    list.innerHTML = ShiraHtml.html`${groups.map(g=>
      ShiraHtml.html`<label class="srd-group"><input type="checkbox" data-srd-group="${g.id}" checked><span class="srd-group-main"><b>${g.title}</b>${g.rows.map(r=> ShiraHtml.html`<span class="srd-row">${r}</span>`)}</span></label>`
    )}`;
    list.querySelectorAll('[data-srd-group]').forEach(cb=>{
      cb.addEventListener('change', ()=>{
        if(!srdState) return;
        if(cb.checked) srdState.chosen.add(cb.dataset.srdGroup);
        else srdState.chosen.delete(cb.dataset.srdGroup);
      });
    });
  }
  openModal(modal, null);
}
function srdApply(){
  const st = srdState;
  const modal = srdModalEl();
  if(!st){ if(modal) closeModal(modal); return; }
  const b = findBlock(st.id);
  if(!b){ if(modal) closeModal(modal); srdState = null; return; }
  let touched = 0;
  st.groups.forEach(g=>{
    if(!st.chosen.has(g.id)) return;
    if(g.props){
      Object.keys(g.props).forEach(k=>{
        if(String(b.props[k] == null ? '' : b.props[k]).trim() !== String(g.props[k]).trim()) touched++;
        b.props[k] = g.props[k];
      });
    }
    if(g.text){
      const add = String(g.text).trim();
      if(add && (b.text || '').indexOf(add) === -1){
        b.text = (b.text ? b.text.replace(/\s+$/, '') + '\n\n' : '') + add;
        touched++;
      }
    }
  });
  save();
  if(currentTab === 'chars' || currentTab === 'monsters') render();
  else renderBlockOnly(b.id);
  if(modal) closeModal(modal);
  srdState = null;
  toast(touched ? 'Данные из SRD подставлены' : 'Уже было заполнено');
}
(function srdBind(){
  const modal = srdModalEl();
  if(!modal) return;
  const close = ()=>{ closeModal(modal); srdState = null; };
  const byClose = document.getElementById('srdClose');
  if(byClose) byClose.addEventListener('click', close);
  const byCancel = document.getElementById('srdCancel');
  if(byCancel) byCancel.addEventListener('click', close);
  const byApply = document.getElementById('srdApply');
  if(byApply) byApply.addEventListener('click', srdApply);
  modal.addEventListener('click', e=>{ if(e.target === modal) close(); });
})();
document.addEventListener('change', e=>{
  const el = e && e.target;
  if(!el || !el.matches || !el.matches('input.v[data-prop-key]')) return;
  const key = acNorm(el.dataset.propKey || '');
  const b = findBlock(el.dataset.propId);
  if(!b) return;
  let kind = null, item = null;
  if(/^класс/.test(key)){ kind = 'class'; item = srdFind(SRD.classes, el.value); }
  else if(/^(раса|вид)/.test(key)){ kind = 'species'; item = srdFind(SRD.species, el.value); }
  else if(/^(предыстор|бэкграунд|background)/.test(key)){ kind = 'background'; item = srdFind(SRD.backgrounds, el.value); }
  if(item) srdShow(b, kind, item);
});

/* Плашка свойства целиком ставит курсор в своё поле (в т.ч. если кликнули по подписи) */
document.addEventListener('click', e=>{
  const el = e && e.target;
  const prop = el && el.closest ? el.closest('.prop') : null;
  if(!prop) return;
  const input = prop.querySelector('input.v');
  if(input && document.activeElement !== input) input.focus();
});

/* Клик мимо списка закрывает подсказки раньше, чем сработает соседнее поле */
document.addEventListener('mousedown', e=>{
  if(!acState.input) return;
  const t = e && e.target;
  if(!t) return;
  if(acEl && acEl.contains(t)) return;
  if(t === acState.input) return;
  acClose();
}, true);

/* Поля свойств пересоздаются при каждом рендере — цепляем подсказки по фокусу */
document.addEventListener('focusin', e=>{
  const el = e && e.target;
  if(!el || !el.matches || !el.matches('input.v[data-prop-key]')) return;
  const key = el.dataset ? el.dataset.propKey : '';
  acAttach(el, ()=> acPropItems(key));
});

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
    const favBtn = favKey ? `<button type="button" class="lib-fav${window.favHas && window.favHas(favKey) ? ' on' : ''}" data-fav="${escapeHtml(favKey)}" title="${window.favHas && window.favHas(favKey) ? 'Убрать из избранного' : 'В избранное'}">${window.favHas && window.favHas(favKey) ? '★' : '☆'}</button>` : '';
    if(r.kind==='spell'){
      const s=r.sp;
      const meta = `Ур.${s.l} · ${s.sc} · ${s.t} · ${s.r} · ${s.d}${s.c?' · '+s.c:''} · ${s.cls}`;
      return `<div class="lib-row" data-type="librow">
        <span class="lib-kind k-spell">Закл.</span>
        <div class="lib-main">
          <div class="lib-title">${escapeHtml(s.n)}</div>
          <div class="lib-meta">${escapeHtml(meta)}</div>
          ${s.desc?`<div class="lib-p">${escapeHtml(s.desc.slice(0,140))}${s.desc.length>140?'…':''}</div>`:''}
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
          <div class="lib-title">${escapeHtml(it.n)}</div>
          <div class="lib-meta">${escapeHtml(meta)}</div>
        </div>${favBtn}${addBtn}</div>`;
    }
    if(r.kind==='feat'){
      const f=r.feat;
      const cat=(window.SRD_FEATS&&window.SRD_FEATS.catLabel&&window.SRD_FEATS.catLabel[f.cat])||'Черта';
      const meta=[cat, f.prereq].filter(Boolean).join(' · ');
      return `<div class="lib-row" data-type="librow">
        <span class="lib-kind k-feat">Черта</span>
        <div class="lib-main">
          <div class="lib-title">${escapeHtml(f.n)}${f.en?` <span class="lib-en">${escapeHtml(f.en)}</span>`:''}</div>
          <div class="lib-meta">${escapeHtml(meta)}</div>
          <div class="lib-p">${escapeHtml(String(f.d||'').replace(/\s+/g,' ').slice(0,140))}${String(f.d||'').length>140?'…':''}</div>
        </div>${favBtn}${addBtn}</div>`;
    }
    const rl=r.rule;
    return `<div class="lib-row" data-type="librow">
      <span class="lib-kind k-rule">Прав.</span>
      <div class="lib-main">
        <div class="lib-title">${escapeHtml(rl.title)}</div>
        <div class="lib-p">${escapeHtml(String(rl.text||'').slice(0,120))}</div>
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
  save(); render();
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
  save(); render();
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

/* ═══ Dice ═══ */
let currentDie='d20';
let rollHistory=[];
const dieSel=document.getElementById('dieSel');
const dieCustom=document.getElementById('dieCustom');
function resolveDie(){
  if(dieSel && dieSel.value==='custom'){
    const n=parseInt(dieCustom && dieCustom.value)||0;
    return n>=2 ? `d${n}` : null;
  }
  return dieSel ? `d${dieSel.value}` : currentDie;
}
function applyDieUI(){
  if(!dieSel) return;
  const custom = dieSel.value==='custom';
  if(dieCustom) dieCustom.style.display = custom ? '' : 'none';
  const d=resolveDie();
  currentDie = d || currentDie;
}
if(dieSel){
  dieSel.addEventListener('change', applyDieUI);
}
if(dieCustom){
  dieCustom.addEventListener('input', ()=>{ currentDie=resolveDie()||currentDie; });
}
document.getElementById('btnRoll').addEventListener('click', ()=>{
   doRoll(currentDie, parseInt(document.getElementById('dieCount').value)||1, null);
 });
 const btnRollShort=document.getElementById('btnRollShort');
 if(btnRollShort) btnRollShort.addEventListener('click', ()=>{
   doRoll(currentDie, parseInt(document.getElementById('dieCount').value)||1, null);
 });
/* Всплывающее значение броска */
let rollPopupTimer = null;
function showRollPopup(total, detail){
  const pop = document.getElementById('rollPopup');
  if(!pop) return;
  const b = pop.querySelector('b');
  const sp = pop.querySelector('span');
  if(b) b.textContent = String(total);
  if(sp) sp.textContent = detail || '';
  pop.hidden = false;
  pop.classList.remove('show');
  void pop.offsetWidth;
  pop.classList.add('show');
  if(rollPopupTimer) clearTimeout(rollPopupTimer);
  rollPopupTimer = setTimeout(()=>{
    pop.classList.remove('show');
    setTimeout(()=>{ pop.hidden = true; }, 220);
  }, 1400);
}
function doRoll(die,count,modLabel){
  const n=parseInt(die.slice(1)); const cnt=count||1;
  const rolls=Array.from({length:cnt},()=>1+Math.floor(Math.random()*n));
  const sum=rolls.reduce((a,b)=>a+b,0);
  const label= ` (${rolls.join('+')})` + (modLabel?` ${modLabel}`:'');
  document.getElementById('rollResult').textContent = `${die}${cnt>1?`×${cnt}`:''} ➜ ${sum}`;
  document.getElementById('rollLog').textContent = label;

  const detail = [
    `${die}${cnt>1?`×${cnt}`:''}`,
    cnt>1 ? `(${rolls.join(' + ')})` : '',
    modLabel ? String(modLabel) : ''
  ].filter(Boolean).join(' ');
  showRollPopup(sum, detail);

  rollHistory.push(`${die}${cnt>1?`×${cnt}`:''} = ${sum}${label}`);
  if(rollHistory.length>8) rollHistory.shift();
  try{
    battleLogPush(`Бросок: ${die}${cnt>1?`×${cnt}`:''} = ${sum}${label}`);
  }catch(e){}
}
function doOneD20(){ return 1+Math.floor(Math.random()*20); }
document.getElementById('btnExport').addEventListener('click', ()=>{
  const payload = buildBackupPayload();
  const stamp = new Date().toISOString().slice(0,10);
  saveFile('shirma-backup-'+stamp+'.json', JSON.stringify(payload,null,2), 'application/json');
});
document.getElementById('btnImport').addEventListener('click', ()=> document.getElementById('fileInput').click());
document.getElementById('fileInput').addEventListener('change', e=>{
  const f=e.target.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=async ()=>{
    try{
      let data=JSON.parse(String(r.result));
      if(typeof normalizeBackupData==='function') data=normalizeBackupData(data);
      let arr, media=null;
      if(Array.isArray(data)) arr=data;                                  // старый формат: просто массив блоков
      else if(data && Array.isArray(data.blocks)){ arr=data.blocks; media=data.media; } // v2: блоки + медиа
      else { uiAlert('Неизвестный формат файла'); return; }
      arr = sanitizeBlocks(arr);
      if(!arr.length){ uiAlert('В файле нет корректных блоков'); return; }
      const full = data && !Array.isArray(data) && ['sessions','map','battle','music'].some(k=> data[k] !== undefined);
      const ok = await uiConfirm(full
        ? `Импорт заменит карточки (${arr.length}) и данные кампании: сессии, карту, бой, музыку и шаблоны. Сначала сохраните резервную копию. Продолжить?`
        : `Импорт заменит карточки (${arr.length}). Продолжить?`, {ok:'Импортировать'});
      if(!ok) return;
      pushUndo('импорт из файла');
      if(media && typeof media==='object'){
        Object.entries(media).forEach(([k,v])=>{
          if(typeof k==='string' && typeof v==='string' && /^data:/.test(v)){ mediaCache[k]=v; idbPut(k,v); }
        });
      }
      blocks=arr; collapsed=new Set(); activeParentId=null; save(); render();
      toast('Импортировано блоков: '+arr.length);
      if(data && !Array.isArray(data)){
        let extra=false;
        if(data.sessions!==undefined){
          try{
            const cleanSessions = (typeof normalizeSessions === 'function') ? normalizeSessions(data.sessions) : data.sessions;
            ShiraStore.setText('shirma_sessions_v1', JSON.stringify(cleanSessions));
            extra=true;
          }catch(e){}
        }
        if(data.map!==undefined){ try{ ShiraStore.setText('shirma_map_v1', JSON.stringify(data.map)); extra=true; }catch(e){} }
        if(data.battle!==undefined){ try{ ShiraStore.setText('shirma_battle_v1', JSON.stringify(data.battle)); extra=true; }catch(e){} }
        if(Array.isArray(data.battleLog)){ try{ ShiraStore.setText('shirma_battle_log_v1', JSON.stringify(data.battleLog.slice(0,200))); battleLog=data.battleLog.slice(0,200); extra=true; }catch(e){} }
        if(data.battleTurn && typeof data.battleTurn==='object'){ try{ ShiraStore.setText('shirma_battle_turn_v1', JSON.stringify(data.battleTurn)); battleTurn=data.battleTurn; extra=true; }catch(e){} }
        if(data.music && typeof data.music==='object' && musicMetaRestore(data.music)) extra=true;
        if(data.ambience!==undefined){ try{ ShiraStore.setText('shirma_ambience_v1', JSON.stringify(data.ambience)); extra=true; }catch(e){} }
        if(Array.isArray(data.templates)){
          try{
            const okTypes=['pc','mob','note','rule','img'];
            const tpls=data.templates.slice(0,60).filter(t=> t && typeof t==='object' && t.name).map(t=>({
              id:'t'+Math.random().toString(36).slice(2,9),
              name:String(t.name||'Шаблон').slice(0,80),
              type:okTypes.includes(t.type)?t.type:'note',
              props:(t.props && typeof t.props==='object') ? Object.fromEntries(Object.entries(t.props).slice(0,30).map(([k,v])=>[String(k).slice(0,60),String(v==null?'':v).slice(0,200)])) : {},
              stats:Array.isArray(t.stats) && t.stats.length===6 ? t.stats.map(v=>Math.max(1,Math.min(30,Math.round(+v)||10))) : [10,10,10,10,10,10],
              res:Array.isArray(t.res) ? t.res.slice(0,20).map(r=>({ name:String(r&&r.name||'').slice(0,40), cur:Math.max(0,Math.round(+(r&&r.cur))||0), max:Math.max(0,Math.round(+(r&&r.max))||0) })) : [],
              attack:String(t.attack||'').slice(0,20),
              damage:String(t.damage||'').slice(0,40),
              mdata:(t.mdata && typeof t.mdata==='object') ? t.mdata : null,
              text:String(t.text||'').slice(0,5000),
              w:Math.max(200,Math.min(1600,+t.w||820)),
              created:+t.created||Date.now()
            }));
            ShiraStore.setText('shirma_templates_v1', JSON.stringify(tpls));
            if(typeof blockTemplates!=='undefined') blockTemplates=tpls;
            if(tpls.length) extra=true;
          }catch(e){}
        }
        if(Array.isArray(data.sessionTemplates)){
          try{
            const st=data.sessionTemplates.slice(0,20).filter(t=> t && typeof t==='object' && t.name).map(t=>({
              id:'st'+Math.random().toString(36).slice(2,9),
              name:String(t.name).slice(0,80),
              html:(typeof sanitizeSessionHtml==='function' ? sanitizeSessionHtml(t.html||'') : String(t.html||'')).slice(0,200000),
              created:+t.created||Date.now()
            }));
            ShiraStore.setText('shirma_session_templates_v1', JSON.stringify(st));
            if(typeof sessTemplates!=='undefined') sessTemplates=st;
            extra=true;
          }catch(e){}
        }
        if(Array.isArray(data.contentPacks)){
          try{
            const packs = typeof window.sanitizeContentPacks === 'function'
              ? window.sanitizeContentPacks(data.contentPacks)
              : data.contentPacks;
            ShiraStore.setText('shirma_content_packs_v1', JSON.stringify(packs));
            if(packs.length) extra=true;
          }catch(e){}
        }
        if(extra){ toast('Восстановлены сессии/карта/бой — применяю…'); setTimeout(()=>location.reload(), 700); }
      }
    }catch(err){ uiAlert('Ошибка чтения файла'); }
  };
  r.readAsText(f); e.target.value='';
});
document.getElementById('btnReset').addEventListener('click', ()=>{
  uiConfirm('Перезаписать все данные демо-версией?').then(ok=>{ if(ok){ pushUndo('сброс к демо-данным'); seed(); } });
});

/* ═══ Shop ═══ */
const SHOP = (window.SHOP || []).concat(window.SHOP_CATALOG || []);
const shopModal = document.getElementById('shopModal');
const shopSearch = document.getElementById('shopSearch');
const shopCat = document.getElementById('shopCat');
const shopResults = document.getElementById('shopResults');

function shopCats(){
  const seen=[];
  SHOP.forEach(i=>{ if(!seen.includes(i.c)) seen.push(i.c); });
  return seen;
}
function renderShop(){
  const q = normalizeLib(shopSearch.value);
  const cat = shopCat.value;
  let list = SHOP.filter(i=>{
    if(cat!=='all' && i.c!==cat) return false;
    if(q && !normalizeLib(i.n+' '+i.c+' '+(i.g||'')+' '+(i.d||'')).includes(q)) return false;
    return true;
  });
  if(!list.length){ shopResults.innerHTML='<div class="lib-empty">Ничего не найдено.</div>'; return; }
  const limit=120;
  let html = list.slice(0,limit).map((i, idx)=>{
    const meta = [i.c, i.g, i.d, i.w ? i.w+' фнт' : ''].filter(Boolean).join(' · ');
    const alt = i.vc||i.ve ? `<span class="shop-alt" title="дешёвая / дорогая цена">${escapeHtml(i.vc||'—')} / ${escapeHtml(i.ve||'—')}</span>` : '';
    const rare = i.l ? '<span class="shop-rare" title="ограниченный запас">редко</span>' : '';
    return `
    <div class="lib-row"><span class="lib-kind k-item">${escapeHtml(i.c.split(' ')[0])}</span>
      <div class="lib-main">
        <div class="lib-title">${escapeHtml(i.n)}${rare}</div>
        <div class="lib-meta">${escapeHtml(meta)}</div>
      </div>
      <span class="shop-price"><b>${escapeHtml(i.v)}</b>${alt}</span>
      <span class="lib-add" data-shop-add="${idx}" title="Добавить на ширму" aria-label="Добавить на ширму">＋</span>
    </div>`;
  }).join('');
  if(list.length>limit) html += `<div class="lib-empty">…ещё ${list.length-limit} — уточните запрос.</div>`;
  shopResults.innerHTML = html;
  shopResults.querySelectorAll('[data-shop-add]').forEach(el=>{
    el.addEventListener('click', e=>{
      e.stopPropagation();
      const it = list[+el.dataset.shopAdd];
      if(!it) return;
      addItemBlock({ n: it.n, t: it.c, v: it.v, w: it.w, d: it.d });
      toast('Предмет добавлен на ширму');
    });
  });
}
function fillShopCats(){
  const cats=shopCats();
  const prev=shopCat.value;
  shopCat.innerHTML = ShiraHtml.html`<option value="all">Все категории</option>${cats.map(c=>ShiraHtml.html`<option value="${c}">${c}</option>`)}`;
  if(prev && Array.from(shopCat.options).some(o=>o.value===prev)) shopCat.value=prev;
}
document.getElementById('btnShop').addEventListener('click', ()=>{
  shopSearch.value=''; shopCat.value='all';
  fillShopCats();
  openModal(shopModal, document.getElementById('btnShop')); renderShop();
  // догружаем WoW и обновляем категории/список, если модалка ещё открыта
  ensureWow().then(()=>{
    if(shopModal.hidden) return;
    fillShopCats(); renderShop();
  }).catch(()=>{});
});
document.getElementById('shopClose').addEventListener('click', ()=> closeModal(shopModal));
shopModal.addEventListener('click', e=>{ if(e.target===shopModal) closeModal(shopModal); });
const shopSearchDebounced = debounce(renderShop, 180);
shopSearch.addEventListener('input', ()=> shopSearchDebounced());
shopCat.addEventListener('change', renderShop);
const SHOP_FILTER_KEY = 'shirma_shop_filter_v1';
function saveShopFilter(){
  try{ ShiraStore.setText(SHOP_FILTER_KEY, JSON.stringify({ q: shopSearch.value, cat: shopCat.value })); }catch(err){}
}
document.addEventListener('input', e=>{ if(e.target===shopSearch) saveShopFilter(); });
document.addEventListener('change', e=>{ if(e.target===shopCat) saveShopFilter(); });
setTimeout(()=>{
  try{
    const f = JSON.parse(ShiraStore.text(SHOP_FILTER_KEY)||'null');
    if(!f) return;
    if(f.q) shopSearch.value = f.q;
    if(f.cat && Array.from(shopCat.options).some(o=>o.value===f.cat)) shopCat.value = f.cat;
    if(f.q || f.cat) renderShop();
  }catch(err){}
}, 600);

/* ═══ Tabs ═══ */
let currentTab = 'chars';
let blocksTab = 'chars'; // 'chars' | 'monsters'
KEYS.tab = 'shirma_tab_last_v1';
const tabs = {};
document.querySelectorAll('.tabview[id^="view-"]').forEach(view => {
  tabs[view.id.replace(/^view-/, '')] = view;
});
function showTab(name){
  if(name==='monsters'){ name='chars'; if(typeof canvasTypeFilter!=='undefined') canvasTypeFilter='mob'; }
  currentTab = name;
  document.body.dataset.tab = name;
  window.ShiraStore.setText(KEYS.tab, name);
  document.querySelectorAll('.tab').forEach(t=>{
    const on = t.dataset.tab===name;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
    t.tabIndex = on ? 0 : -1;
  });
  const viewName = name;
  const activeView = tabs[viewName];
  Object.values(tabs).forEach(view => { view.hidden = true; });
  if(activeView) activeView.hidden = false;
  if(name==='chars'){
    blocksTab = 'chars';
    render();
  } else if(name==='sessions'){
    ensureSessions();
  } else if(name==='map'){
    renderMap();
  } else if(name==='battle'){
    renderBattle();
  } else if(name==='music'){
    if(window.ShiraMusic) window.ShiraMusic.ensure();
    if(typeof musicRenderAll === 'function') musicRenderAll();
  }
  if(activeView) activeView.setAttribute('aria-labelledby', 'tab-'+name);
  save();
}
document.querySelectorAll('.tab').forEach(t=> t.addEventListener('click', ()=> showTab(t.dataset.tab)));
/* Клавиатурная навигация по вкладкам */
(function(){
  const bar=document.querySelector('.tabbar');
  if(!bar) return;
  bar.addEventListener('keydown', e=>{
    if(e.altKey || e.ctrlKey || e.metaKey) return;
    const list=[...bar.querySelectorAll('[role="tab"]')];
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

