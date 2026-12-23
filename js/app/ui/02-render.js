/* ════════════ Render: sidebar tree ════════════ */
/* ════════════════ Render: canvas ════════════════ */
/* Состояние холста живёт в 01-state-data.js. */
import { ShiraHtml } from '../core/00-html.js';
import { ShiraStore } from '../core/00-storage.js';

function initCanvasPrefs(){
  try{
    const v = +ShiraStore.text('shirma_canvas_cols');
    if(v >= 2 && v <= 4) canvasCols = v;
    if(ShiraStore.text('shirma_canvas_view') === 'list') canvasView = 'list';
    const sc = JSON.parse(ShiraStore.text('shirma_canvas_sections') || '[]');
    if(Array.isArray(sc)) sectionCollapsed = new Set(sc.map(String));
  }catch(e){}
}
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', initCanvasPrefs, { once:true });
} else {
  initCanvasPrefs();
}

function canvasEffectiveCols(){
  if(freeLayout) return canvasCols;
  if(canvasView === 'list') return 1;
  if(innerWidth < 900) return 1;
  if(innerWidth < 1200) return Math.min(canvasCols, 2);
  return canvasCols;
}
function saveCanvasView(){
  try{
    ShiraStore.setText('shirma_canvas_view', canvasView);
    ShiraStore.setText('shirma_canvas_sections', JSON.stringify([...sectionCollapsed]));
  }catch(e){}
}
function canvasGroups(list){
  const defs = [['pc','Персонажи'],['mob','Монстры'],['note','Заметки'],['rule','Правила'],['img','Файлы']];
  const groups = [];
  defs.forEach(([type,title])=>{
    const items = list.filter(b=> b.type === type);
    if(items.length) groups.push({ key:type, title, items });
  });
  const other = list.filter(b=> !defs.some(([t])=> b.type===t));
  if(other.length) groups.push({ key:'other', title:'Другое', items:other });
  return groups;
}
function cardMatchesQuery(b, q){
  if(!q) return true;
  const props = Object.values(b.props||{}).join(' ').toLowerCase();
  return (b.title||'').toLowerCase().includes(q) || (b.text||'').toLowerCase().includes(q) || props.includes(q);
}
function updateCanvasTools(){
  document.querySelectorAll('.canvas-cols button').forEach(b=>{
    b.classList.toggle('on', (+b.dataset.cols||0) === canvasCols);
    b.disabled = canvasView === 'list';
  });
  document.querySelectorAll('.canvas-view button').forEach(b=>{
    b.classList.toggle('on', (b.dataset.view || 'grid') === canvasView);
  });
  document.querySelectorAll('[data-type-filter]').forEach(b=>{
    b.setAttribute('aria-pressed', b.dataset.typeFilter===canvasTypeFilter ? 'true' : 'false');
  });
  const tools = document.querySelector('.canvas-tools');
  if(tools) tools.classList.toggle('mode-list', canvasView === 'list');
}
function render(){
  const canvas = document.getElementById('canvas');
  canvas.classList.toggle('free', freeLayout);
  canvas.style.setProperty('--canvas-cols', canvasEffectiveCols());
  let base = blocks;
  if(canvasTypeFilter!=='all') base=base.filter(b=>b.type===canvasTypeFilter);
  let list = searchFilter ? base.filter(matches) : (activeParentId===null ? base : base.filter(b=>b.id===activeParentId));
  const q = canvasQuery.trim().toLowerCase();
  if(q) list = list.filter(b=> cardMatchesQuery(b, q));
  const crumbEl = document.getElementById('crumbsRoot');
  if(crumbEl) crumbEl.textContent = 'Карточки'
    + (searchFilter?' · результаты поиска':'') + (q?' · фильтр: '+canvasQuery.trim():'')
    + (activeParentId===null?'':(' / '+(findBlock(activeParentId)?.title||'корень')));

  if(!list.length){
    if(q){
      canvas.innerHTML = `<div class="canvas-empty">
        <span class="ce-icon">${gi('search')}</span>
        <h3>Ничего не найдено</h3>
        <p>По фильтру «${escapeHtml(canvasQuery.trim())}» карточек нет.</p>
        <div class="ce-actions"><button type="button" data-empty-action="reset-filter">Сбросить фильтр</button></div>
      </div>`;
    } else if(canvasTypeFilter==='mob'){
      canvas.innerHTML = `<div class="canvas-empty">
        <span class="ce-icon">${gi('monsters')}</span>
        <h3>Монстров пока нет</h3>
        <p>Возьмите готового из бестиария или создайте своего по пресету.</p>
        <div class="ce-actions">
          <button type="button" data-empty-action="bestiary">${gi('book')} Бестиарий</button>
          <button type="button" data-empty-action="mob-preset">${gi('monsters')} Создать монстра</button>
        </div>
      </div>`;
    } else if(searchFilter){
      canvas.innerHTML = `<div class="canvas-empty">
        <span class="ce-icon">${gi('search')}</span>
        <h3>Ничего не найдено</h3>
        <p>Попробуйте изменить запрос или сбросить поиск.</p>
        <div class="ce-actions"><button type="button" data-empty-action="reset-filter">Сбросить поиск</button></div>
      </div>`;
    } else {
      canvas.innerHTML = `<div class="canvas-empty">
        <span class="ce-icon">${gi('character')}</span>
        <h3>Ширма пока пуста</h3>
        <p>Начните с героя или заметки. Монстров можно взять из бестиария.</p>
        <div class="ce-actions">
          <button type="button" data-empty-action="pc">${gi('character')} Создать персонажа</button>
          <button type="button" data-empty-action="note">${gi('note')} Добавить заметку</button>
          <button type="button" data-empty-action="bestiary">${gi('book')} Бестиарий</button>
        </div>
      </div>`;
    }
  } else {
    const safeCard = b => { try { return blockCard(b); } catch(e){
      return `<div class="block" data-id="${b.id}"><div class="block-head"><div class="ttl-note"><span>${escapeHtml(b.title||'Блок')}</span></div></div><div class="block-body"><div class="hint">Ошибка отображения блока: ${escapeHtml(String((e&&e.message)||e))}</div></div></div>`;
    } };
    if(freeLayout){
      canvas.innerHTML = '<svg class="canvas-links" id="canvasLinks" aria-hidden="true"></svg>' + list.map((b,idx)=>{
        const card = safeCard(b);
        const x = b.x!=null?b.x:(40 + (idx%4)*400), y = b.y!=null?b.y:(40 + Math.floor(idx/4)*280);
        b.x = x; b.y = y;
        return `<div class="canvas-free-wrap" style="position:absolute;left:${x}px;top:${y}px;width:${b.w||360}px;z-index:${b._z||0}">${card}</div>`;
      }).join('');
    } else {
      const flowCls = 'canvas-flow' + (canvasView === 'list' ? ' view-list' : '');
      {
        let html = '';
        canvasGroups(list).forEach(g=>{
          const closed = sectionCollapsed.has(g.key);
          html += `<div class="canvas-section${closed ? ' closed' : ''}" data-sec="${g.key}">`
            + `<button type="button" class="cs-toggle" data-section="${g.key}" aria-expanded="${closed ? 'false' : 'true'}" title="${closed ? 'Развернуть раздел' : 'Свернуть раздел'}">${closed ? '▸' : '▾'}</button>`
            + `<span class="cs-title">${g.title}</span><span class="cs-count">${g.items.length}</span></div>`;
          if(!closed) html += g.items.map(safeCard).join('');
        });
        canvas.innerHTML = `<div class="${flowCls}">` + html + `</div>`;
      }
    }
  }
  updateCanvasTools();
  save();
}

function blockIsWide(b){
  let len = String(b.text||'').length;
  if(b.type==='mob' && b.mdata && Array.isArray(b.mdata.acts)){
    b.mdata.acts.forEach(a=>{ len += String((a&&a.text)||'').length; });
  }
  return len > 800;
}

function blockSummary(b){
  const p = b.props||{};
  const pick = b.type==='mob'
    ? [['Опасн.','ОП'],['КД','КД'],['ХП','ХП']]
    : (b.type==='pc' ? [['Класс','Класс'],['Броня КК','КД']] : []);
  const parts = pick.map(([k,lbl])=>{
    const v = p[k];
    return (v!=null && String(v).trim()!=='') ? lbl+': '+String(v) : '';
  }).filter(Boolean);
  if(b.type==='pc'){
    const max = hpMaxOf(b);
    if(max) parts.push(`ХП ${hpCurOf(b)}/${max}`);
    const attack = String(b.text || '').split('\n').map(s => s.trim()).find(s => /^[•\-–]\s+\S/.test(s));
    if(attack) parts.push(attack.replace(/^[•\-–]\s+/, '').slice(0, 48));
  }
  return parts.slice(0,4).join(' · ');
}
/* ═══ Связи между карточками ═══ */
function linkTarget(v){
  if(v==null) return null;
  const s=String(v);
  return blocks.find(b=>b.id===s) || blocks.find(b=>b.title===s) || null;
}
function linkedBlocksOf(b){
  if(!b) return [];
  const out=[], seen=new Set([b.id]);
  const push=t=>{ if(t && !seen.has(t.id)){ seen.add(t.id); out.push(t); } };
  (Array.isArray(b.links)?b.links:[]).forEach(v=> push(linkTarget(v)));
  blocks.forEach(o=>{
    if(seen.has(o.id)) return;
    const arr=Array.isArray(o.links)?o.links:[];
    if(arr.some(v=> v===b.id || v===b.title)) push(o);
  });
  return out.sort((a,c)=> String(a.title||'').localeCompare(String(c.title||''),'ru'));
}
let sessionsPeeked = false;
function sessionsForBlock(b){
  if(!b) return [];
  try{
    if(typeof sessions === 'undefined' || !Array.isArray(sessions)) return [];
    if(!sessionsPeeked){
      sessionsPeeked = true;
      if(!sessionsInited && !sessions.length && typeof loadSessions === 'function') loadSessions();
    }
    return sessions.filter(s=> Array.isArray(s.links) && s.links.includes(b.id));
  }catch(e){ return []; }
}
function mapMarkersForBlock(b){
  try{
    if(typeof maps === 'undefined' || !Array.isArray(maps)) return [];
    const out=[];
    maps.forEach(m=> (m.markers||[]).forEach(k=>{
      if(k && k.blockId===b.id) out.push({map:m, marker:k});
    }));
    return out;
  }catch(e){ return []; }
}
function mapRowHtml(b){
  const list=mapMarkersForBlock(b);
  if(!list.length) return '';
  return `<div class="card-links card-map"><span class="cl-lbl">На карте</span>${list.map(({map,marker})=>`<button type="button" class="cl-chip" data-map-open="${map.id}" data-map-marker="${marker.id}" title="Перейти к метке на карте">${escapeHtml(map.name||'Карта')}: ${escapeHtml(marker.label||'метка')}</button>`).join('')}</div>`;
}
function sessionsMentioning(b){
  const title=String(b && b.title || '').trim();
  if(!title) return [];
  try{
    if(typeof sessions === 'undefined' || !Array.isArray(sessions)) return [];
    const re=new RegExp('\\[\\['+title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\]\\]', 'i');
    return sessions.filter(s=> re.test(String(s.html||'')));
  }catch(e){ return []; }
}
function mentionsRowHtml(b){
  const list=sessionsMentioning(b);
  if(!list.length) return '';
  return `<div class="card-links card-mentions"><span class="cl-lbl">Упоминается в</span>${list.map(s=>`<button type="button" class="cl-chip" data-session-open="${s.id}" title="Открыть сессию">${escapeHtml(s.title||'Сессия')}</button>`).join('')}</div>`;
}
function sessionsRowHtml(b){
  const list = sessionsForBlock(b);
  if(!list.length) return '';
  return `<div class="card-links card-sessions"><span class="cl-lbl">Сессии</span>${list.map(s=>`<button type="button" class="cl-chip" data-session-open="${s.id}" title="Открыть сессию">${escapeHtml(s.title||'Сессия')}</button>`).join('')}</div>`;
}
function linksHtml(b){
  const list = linkedBlocksOf(b);
  const chips = list.map(t=>{
    const title = t.title || '(без названия)';
    return `<button type="button" class="cl-chip" data-link-open="${t.id}" title="${escapeHtml((TYPE_LABEL[t.type]||'Карточка')+': '+title)}"><span>${escapeHtml(title)}</span></button>`;
  }).join('');
  return `<div class="card-links">
    <span class="cl-lbl">Связи</span>${chips}
    <button type="button" class="cl-add" data-link-edit="${b.id}" title="Добавить или убрать связи">＋ Связь</button>
  </div>` + sessionsRowHtml(b) + mentionsRowHtml(b) + mapRowHtml(b);
}
function blockPreview(b){
  const txt=String(b.text||'').replace(/\s+/g,' ').trim();
  if(txt) return txt.slice(0,140);
  if(b.type==='img') return 'Файл';
  if(b.type==='mob') return 'Монстр';
  return 'Пустая карточка';
}
function blockCard(b){
  const border = 'border-'+b.type;
  const ttype = TYPE_LABEL[b.type];
  const w = b.w || 820;
  const wide = blockIsWide(b) ? ' block-wide' : '';
  const summary = blockSummary(b) || blockPreview(b);
  const sessList = sessionsForBlock(b);
  const sessBadge = sessList.length
    ? `<button type="button" class="sess-badge" data-session-open="${sessList[0].id}" title="${escapeHtml(sessList.map(s=>s.title||'Сессия').join(', '))}">◈ ${sessList.length}</button>`
    : '';
  const mapList = mapMarkersForBlock(b);
  const mapBadge = mapList.length
    ? `<button type="button" class="sess-badge map-badge" data-map-open="${mapList[0].map.id}" data-map-marker="${mapList[0].marker.id}" title="${escapeHtml(mapList.map(x=>x.map.name||'Карта').join(', '))}">⌖ ${mapList.length}</button>`
    : '';
  const widthStyle = (typeof freeLayout !== 'undefined' && freeLayout) ? ` style="width:${w}px"` : '';
  return `<div class="block ${border}${wide}" data-id="${b.id}"${widthStyle}>
    <div class="block-head" data-toggle>
      <span class="collapse">›</span>
      <div class="block-main">
        <div class="block-title-row">
          <span class="block-title" data-title="${b.id}" contenteditable="false" spellcheck="false" title="Открыть карточку">${escapeHtml(b.title||'(без названия)')}</span>
          <span class="type-tag ${b.type}">${ttype}</span>
          ${(b.type==='pc' || b.type==='mob') ? blockHpBarHtml(b) : ''}
        </div>
        ${summary ? `<div class="block-sub" title="${escapeHtml(summary)}">${escapeHtml(summary)}</div>` : ''}
      </div>
      <span class="block-badges">${sessBadge}${mapBadge}</span>
    </div>
    <div class="resize-handle" data-resize="${b.id}" title="Изменить размер"></div>
  </div>`;
}

function autoTextareaStyle(text){
  const lines = String(text || '').split('\n');
  const est = lines.reduce((n, line)=> n + Math.max(1, Math.ceil(line.length / 70)), 0);
  const h = Math.max(72, Math.min(460, est * 21 + 14));
  return `min-height:${h}px; height:${h}px`;
}
function blockFoot(b){
  const rollAll = b.type==='pc'
    ? `<button data-action="rollAll" data-roll-id="${b.id}" title="Бросить d20 по всем характеристикам">Бросок всех</button>`
    : '';
  const battleMap = (b.type==='pc'||b.type==='mob')
    ? `<button data-action="battle" data-battle-id="${b.id}" title="Добавить во вкладку «Бой»">${gi('battle')} В бой</button><button data-action="map" data-map-id="${b.id}" title="Поставить на карту">${gi('map')} На карту</button>`
    : '';
  const tplBtn = b.type!=='img'
    ? `<button data-action="tpl" data-tpl-id="${b.id}" title="Сохранить карточку как шаблон">В шаблон</button>`
    : '';
  const printBtn = `<button data-action="print" data-print-id="${b.id}" title="Печать карточки или сохранение в PDF">${gi('export')} Печать</button>`;
  return `<div class="block-foot">
        ${rollAll}
        ${battleMap}
        ${tplBtn}
        ${printBtn}
        <span class="size-info" title="Ширина карточки">↔ <input class="resize-input" type="number" min="200" max="1600" step="20" value="${b.w||820}" data-width="${b.id}" title="Ширина блока, px"></span>
        <button class="del" data-action="delete">Удалить блок</button>
      </div>`;
}
function firstVal(){
  for(let i=0;i<arguments.length;i++){
    const v=arguments[i];
    if(v!=null && String(v).trim()!=='') return String(v);
  }
  return '';
}
function propKeyOf(b, cands){
  const p=b.props||{};
  for(const k of cands){ if(Object.prototype.hasOwnProperty.call(p,k)) return k; }
  return cands[0]||'';
}
function propInputKey(b, key, cls, label){
  const p=b.props||{};
  const val=p[key];
  return `<input class="sv-in v ${cls||''}" type="text" data-prop-key="${escapeHtml(key)}" data-prop-id="${b.id}" value="${escapeHtml(String(val==null?'':val))}" aria-label="${escapeHtml(label||key)}" title="${escapeHtml(label||key)}" spellcheck="false">`;
}
function propInline(b, cands, cls, label){
  return propInputKey(b, propKeyOf(b, cands), cls, label);
}
function sheetTextHtml(text){
  const raw=String(text||'').trim();
  if(!raw) return '';
  const lines=raw.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  return `<div class="sheet-notes">`+lines.map(line=>{
    if(line==='—'||line==='-'||line==='---') return '<div class="sn-hr"></div>';
    const m=line.match(/^([^:]{2,28}):\s*(.+)$/);
    if(m) return `<div class="sn-line"><b>${escapeHtml(m[1])}:</b> ${escapeHtml(m[2])}</div>`;
    return `<div class="sn-line">${escapeHtml(line)}</div>`;
  }).join('')+`</div>`;
}
const ABIL_NAMES=['Сила','Ловкость','Телосложение','Интеллект','Мудрость','Харизма'];
const SAVE_ALIASES={ 'сила':0,'сил':0,'стр':0,'ловкость':1,'лов':1,'телосложение':2,'тел':2,'интеллект':3,'инт':3,'мудрость':4,'муд':4,'харизма':5,'хар':5 };
const SKILL_ABIL={
  'атлетика':0,
  'акробатика':1,'ловкость рук':1,'скрытность':1,
  'аркана':3,'история':3,'анализ':3,'природа':3,'религия':3,
  'внимательность':4,'выживание':4,'медицина':4,'проницательность':4,'уход за животными':4,
  'убеждение':5,'обман':5,'запугивание':5,'выступление':5
};
function pcProfBonus(b){
  const p=b.props||{};
  const raw=firstVal(p['БМ'],p['Бонус мастерства']);
  if(raw){
    const n=parseInt(raw.replace('−','-'),10);
    if(!isNaN(n)) return n;
  }
  const m=String(p['Класс']||'').match(/(\d+)\s*$/);
  const lvl=Math.max(1,Math.min(20,m?+m[1]:1));
  return 2+Math.floor((lvl-1)/4);
}
function checkChipHtml(label, bonus, rollLabel){
  if(bonus==null) return `<span class="sng-chip plain">${escapeHtml(label)}</span>`;
  return `<span class="sng-chip" role="button" tabindex="0" data-roll="${signed(bonus)}" data-kind="check" data-roll-label="${escapeHtml(rollLabel)}" title="Бросить d20 ${signed(bonus)}"><b>${escapeHtml(label)}</b> ${signed(bonus)}</span>`;
}
function pcSaveChips(b, text){
  const pb=pcProfBonus(b);
  const stats=b.stats||[];
  return String(text||'').split(',').map(x=>x.trim()).filter(Boolean).map(name=>{
    const idx=SAVE_ALIASES[name.toLowerCase()];
    if(idx==null) return checkChipHtml(name, null);
    return checkChipHtml(name, modf(+stats[idx]||10)+pb, 'Спасбросок '+(ABIL_NAMES[idx]||name));
  }).join('');
}
function pcSkillChips(b, text){
  const pb=pcProfBonus(b);
  const stats=b.stats||[];
  const seen=new Set();
  return String(text||'').split(/[;,]/).map(x=>x.trim()).filter(Boolean).map(name=>{
    const key=name.toLowerCase();
    if(seen.has(key)) return '';
    seen.add(key);
    const idx=SKILL_ABIL[key];
    if(idx==null) return checkChipHtml(name, null);
    return checkChipHtml(name, modf(+stats[idx]||10)+pb, 'Проверка: '+name);
  }).filter(Boolean).join('');
}
function bonusChipsHtml(text){
  return String(text||'').split(/[;,]/).map(x=>x.trim()).filter(Boolean).map(part=>{
    const m=part.match(/^(.+?)\s*([+\-−]\s*\d+)$/);
    if(!m) return checkChipHtml(part, null);
    const bonus=parseInt(m[2].replace('−','-').replace(/\s/g,''),10)||0;
    const name=m[1].trim();
    return checkChipHtml(name, bonus, name);
  }).join('');
}
function pcNotesHtml(b){
  const raw=String(b.text||'').trim();
  if(!raw) return '';
  const lines=raw.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  return `<div class="sheet-notes">`+lines.map(line=>{
    if(line==='—'||line==='-'||line==='---') return '<div class="sn-hr"></div>';
    const sm=line.match(/^Спасброски\s*:\s*(.+)$/i);
    if(sm) return `<div class="sn-line sn-checks"><b>Спасброски</b><span class="sng-wrap">${pcSaveChips(b, sm[1])}</span></div>`;
    const km=line.match(/^Навыки\s*:\s*(.+)$/i);
    if(km) return `<div class="sn-line sn-checks"><b>Навыки</b><span class="sng-wrap">${pcSkillChips(b, km[1])}</span></div>`;
    const m=line.match(/^([^:]{2,28}):\s*(.+)$/);
    if(m) return `<div class="sn-line"><b>${escapeHtml(m[1])}:</b> ${escapeHtml(m[2])}</div>`;
    return `<div class="sn-line">${escapeHtml(line)}</div>`;
  }).join('')+`</div>`;
}
function sheetNotesViewHtml(b){
  const view = b.type==='pc' ? pcNotesHtml(b) : sheetTextHtml(b && b.text);
  return view || '<span class="sn-empty">Заметок пока нет — нажмите ✎</span>';
}
function sheetNotesHtml(b, viewHtml){
  return `<div class="sheet-notes-wrap" data-notes-wrap="${b.id}">
    <div class="sheet-notes-view" data-notes-view="${b.id}">${viewHtml || sheetNotesViewHtml(b)}</div>
    <button type="button" class="sn-editbtn" data-notes-edit="${b.id}" title="Редактировать заметки" aria-label="Редактировать заметки">✎</button>
    <textarea class="sn-editarea" data-field="text" data-id="${b.id}" hidden placeholder="Заметки…" style="${autoTextareaStyle(b.text)}">${escapeHtml(b.text)}</textarea>
  </div>`;
}
function sheetResHtml(b){
  const list=b.res||[];
  const resHtml = list.length ? list.map((r,i)=>{
    const rec = (r.rec === 'short' || r.rec === 'long') ? r.rec : (typeof defaultResRest === 'function' ? defaultResRest(r.name) : 'long');
    return `<span class="res-chip${r.cur<=0?' empty':''}" data-res-chip="${b.id}" data-res-i="${i}">
    <button class="res-btn" data-res-op="dec" data-res-id="${b.id}" data-res-i="${i}" aria-label="Минус один" title="Минус один">−</button>
    <span class="res-name" contenteditable="true" spellcheck="false" data-res-name="${b.id}" data-res-i="${i}" title="Переименовать">${escapeHtml(r.name||'Ресурс')}</span>
    <span class="res-val" data-res-val="${b.id}" data-res-i="${i}">${r.cur}/${r.max}</span>
    <button class="res-btn" data-res-op="inc" data-res-id="${b.id}" data-res-i="${i}" aria-label="Плюс один" title="Плюс один">+</button>
    <button type="button" class="res-rec${rec==='short'?' short':''}" data-res-rec="${b.id}" data-res-i="${i}" title="${rec==='short'?'Восстанавливается после короткого отдыха':'Восстанавливается после длинного отдыха'}">${rec==='short'?'К':'Д'}</button>
    <button class="res-x" data-res-del="${b.id}" data-res-i="${i}" title="Удалить ресурс" aria-label="Удалить ресурс">✕</button>
  </span>`;
  }).join('') : '';
  const invHtml = (() => {
    try{
      const inv = JSON.parse(ShiraStore.text('shirma_party_inventory_v1') || '{}');
      const items = (Array.isArray(inv.items) ? inv.items : []).filter(it => it && it.owner === b.id);
      if(!items.length) return '';
      return `<div class="sheet-inv"><span class="si-lbl">Инвентарь</span>${items.map(it => `<span class="si-item">${escapeHtml(it.name || 'Предмет')}${+it.qty > 1 ? ' ×' + it.qty : ''}${it.attuned ? ' · настройка' : ''}</span>`).join('')}<button type="button" class="si-open" data-inv-open="1">Открыть инвентарь</button></div>`;
    }catch(e){ return ''; }
  })();
  return `<div class="sheet-res">${resHtml}<button type="button" class="res-add" data-res-add="${b.id}" title="Добавить ресурс">＋ Ресурс</button></div>
  ${invHtml}
  <div class="sheet-rest" data-rest-bar="${b.id}">
    <button type="button" data-rest="short" data-rest-id="${b.id}" title="Восстановить ресурсы короткого отдыха и потратить одну кость хитов на лечение">Короткий отдых</button>
    <button type="button" data-rest="long" data-rest-id="${b.id}" title="Полностью восстановить хиты, все ресурсы и снизить истощение на 1">Длинный отдых</button>
  </div>`;
}
function sheetStatsHtml(b, readonly){
  if(!Array.isArray(b.stats) || b.stats.length < 6) return '';
  return `<div class="stats sheet-stats">`+b.stats.slice(0,6).map((v,i)=>{
    const val = readonly
      ? `<div class="val">${v}</div>`
      : `<input class="val" type="number" min="1" max="30" value="${v}" data-stat-index="${i}" data-stats-id="${b.id}" aria-label="${ITEMS_FOR_9[i]||''}">`;
    return `<div class="stat">
    <div class="lbl">${ITEMS_FOR_9[i]||''}</div>
    ${val}
    <div class="mod" data-roll-stat="${ITEMS_FOR_9[i]||''}" data-roll-id="${b.id}" title="Бросить d20 + модификатор">${signed(modf(v))}</div>
  </div>`;}).join('')+`</div>`;
}
function sheetVital(label, inputHtml){
  return `<div class="vital"><span class="vk">${escapeHtml(label)}</span><b>${inputHtml}</b></div>`;
}
function sheetHpBlockHtml(b){
  const hpMax=hpMaxOf(b);
  if(!hpMax) return '';
  const p=b.props||{};
  const hpKey=(Object.prototype.hasOwnProperty.call(p,'HP') && !Object.prototype.hasOwnProperty.call(p,'ХП')) ? 'HP' : 'ХП';
  const cur=hpCurOf(b);
  const pct=Math.max(0,Math.min(100,Math.round(cur/hpMax*100)));
  const dead=cur<=0;
  return `<div class="vital vital-hp${dead?' dead':''}">
    <span class="vk">ХП${dead?' <span class="hv-dead">☠ выбыл</span>':''}</span>
    <b class="hp-num"><span class="hp-cur">${cur}</span> / ${propInputKey(b, hpKey, 'sv-hp-max', 'Максимум ХП')}</b>
    <i class="vbar"><i style="width:${pct}%"></i></i>
    <div class="hp-ctl">
      <button type="button" data-hp-op="d1" data-hp-id="${b.id}" title="Нанести 1 урон">−1</button>
      <button type="button" data-hp-op="h1" data-hp-id="${b.id}" title="Вылечить 1">+1</button>
      <input class="hp-dmg-in sheet-hp-dmg" type="number" min="1" data-hp-in="${b.id}" placeholder="урон ⏎" aria-label="Нанести урон">
    </div>
  </div>`;
}
function sheetExtraProps(b, known){
  const p=b.props||{};
  const items=Object.entries(p).filter(([k,v])=>!known.has(k) && String(v==null?'':v).trim()!=='');
  if(!items.length) return '';
  return `<div class="sheet-extra">`+items.map(([k])=>`<span class="se-item"><i>${escapeHtml(k)}</i> ${propInputKey(b, k, 'sv-extra-in', k)}</span>`).join('')+`</div>`;
}
function sheetAtkHtml(b){
  if(Array.isArray(b.attacks) && b.attacks.length){
    return `<div class="sheet-atk-list">${b.attacks.map((a,i)=>`<div class="sheet-atk-row" data-atk-row="${i}">
      <input class="sv-in atk-name" type="text" data-atk-name="${b.id}" data-atk-i="${i}" value="${escapeHtml(a.name||'')}" placeholder="Атака" aria-label="Название атаки" title="Название атаки">
      <span class="sa-field"><input class="sv-in sheet-atk-in" type="text" data-atk-field="attack" data-atk-i="${i}" data-atk-id="${b.id}" value="${escapeHtml(a.attack||'')}" placeholder="+0" aria-label="Бонус атаки" title="Бонус атаки; Enter — бросок"><button type="button" class="sa-roll" data-sheet-roll="attack" data-roll-id="${b.id}" data-atk-i="${i}" title="Бросить атаку" aria-label="Бросить атаку">🎲</button></span>
      <span class="sa-field"><input class="sv-in sheet-atk-in dmg" type="text" data-atk-field="damage" data-atk-i="${i}" data-atk-id="${b.id}" value="${escapeHtml(a.damage||'')}" placeholder="1d8+3" aria-label="Урон" title="Урон; Enter — бросок"><button type="button" class="sa-roll" data-sheet-roll="damage" data-roll-id="${b.id}" data-atk-i="${i}" title="Бросить урон" aria-label="Бросить урон">🎲</button></span>
      <button type="button" class="atk-del" data-atk-del="${b.id}" data-atk-i="${i}" title="Убрать атаку" aria-label="Убрать атаку">✕</button>
    </div>`).join('')}<button type="button" class="atk-add" data-atk-add="${b.id}" title="Добавить атаку">＋ Атака</button></div>`;
  }
  const atk=String(b.attack==null?'':b.attack);
  const dmg=String(b.damage==null?'':b.damage);
  if(!atk && !dmg && b.type!=='pc') return '';
  return `<div class="sheet-atk">
    <span class="sa-lbl">Атака</span>
    <span class="sa-field"><input class="sv-in sheet-atk-in" type="text" data-attack="${b.id}" value="${escapeHtml(atk)}" placeholder="+0" aria-label="Бонус атаки" title="Значение атаки; Enter — бросок"><button type="button" class="sa-roll" data-sheet-roll="attack" data-roll-id="${b.id}" title="Бросить атаку" aria-label="Бросить атаку">🎲</button></span>
    <span class="sa-lbl">Урон</span>
    <span class="sa-field"><input class="sv-in sheet-atk-in dmg" type="text" data-damage="${b.id}" value="${escapeHtml(dmg)}" placeholder="1d8+3" aria-label="Урон" title="Кубик урона; Enter — бросок"><button type="button" class="sa-roll" data-sheet-roll="damage" data-roll-id="${b.id}" title="Бросить урон" aria-label="Бросить урон">🎲</button></span>
    <button type="button" class="atk-add" data-atk-add="${b.id}" title="Добавить ещё атаку">＋ Атака</button>
  </div>`;
}
function pcSheetRead(b){
  const known=new Set(['Класс','Раса','Предыстория','HP','ХП','Броня КК','КД','AC','Инициат','Инициатива','Init','БМ','Бонус мастерства']);
  const meta = `<div class="sheet-meta">
    <span class="sv-prop"><span class="sv-lbl">Класс</span>${propInline(b,['Класс'],'sv-meta-in','Класс')}</span>
    <span class="sv-dot">·</span>
    <span class="sv-prop"><span class="sv-lbl">Раса</span>${propInline(b,['Раса','Вид'],'sv-meta-in','Раса')}</span>
    <span class="sv-dot">·</span>
    <span class="sv-prop"><span class="sv-lbl">Предыстория</span>${propInline(b,['Предыстория','Бэкграунд'],'sv-meta-in','Предыстория')}</span>
  </div>`;
  return `${meta}
    <div class="sheet-vitals">
      ${sheetVital('КД', propInline(b,['Броня КК','КД','AC'],'sv-vital-in','КД'))}
      ${sheetVital('Инициатива', propInline(b,['Инициат','Инициатива','Init'],'sv-vital-in','Инициатива'))}
      ${sheetVital('БМ', propInline(b,['БМ','Бонус мастерства'],'sv-vital-in','Бонус мастерства'))}
      ${sheetHpBlockHtml(b)}
    </div>
    ${sheetStatsHtml(b)}
    ${sheetAtkHtml(b)}
    ${sheetResHtml(b)}
    ${sheetExtraProps(b, known)}`;
}
function mobSheetRead(b){
  const known=new Set(['Опасность','ОП','Опасн.','CR','КД','Броня КК','AC','ХП','HP','Инициат','Инициатива','Иниц.','Init','Скорость','Speed','Тип']);
  return `${String((b.props||{})['Тип']||'')?`<div class="sheet-meta">${escapeHtml(String(b.props['Тип']))}</div>`:''}
    <div class="sheet-vitals">
      ${sheetVital('Опасность', propInline(b,['Опасность','ОП','Опасн.','CR'],'sv-vital-in','Опасность'))}
      ${sheetVital('КД', propInline(b,['КД','Броня КК','AC'],'sv-vital-in','КД'))}
      ${sheetVital('Инициатива', propInline(b,['Инициат','Инициатива','Иниц.','Init'],'sv-vital-in','Инициатива'))}
      ${sheetVital('Скорость', propInline(b,['Скорость','Speed'],'sv-vital-in','Скорость'))}
      ${sheetHpBlockHtml(b)}
    </div>
    ${sheetStatsHtml(b)}
    ${sheetAtkHtml(b)}
    ${sheetExtraProps(b, known)}`;
}
function actsSheetHtml(d){
  const groups={};
  (d.acts||[]).forEach(a=>{ const tag=a.tag||'Действия'; (groups[tag]=groups[tag]||[]).push(a.text); });
  const order=(typeof ACT_TAG_ORDER!=='undefined' && Array.isArray(ACT_TAG_ORDER)) ? ACT_TAG_ORDER : [];
  let html='', shown=new Set();
  const section=(tag, list)=>{
    if(!list || !list.length) return;
    shown.add(tag);
    html += `<details class="sheet-sec" open><summary class="ss-title">${escapeHtml(tag)}</summary><div class="ss-body">`;
    list.forEach(txt=>{
      const {name, body}=splitAct(txt);
      html += `<div class="ss-act">${name?`<b>${escapeHtml(name)}.</b> `:''}${highlightAct(body)}</div>`;
    });
    html += `</div></details>`;
  };
  order.forEach(tag=> section(tag, groups[tag]));
  Object.keys(groups).forEach(tag=>{ if(!shown.has(tag)) section(tag, groups[tag]); });
  return html;
}
function mobDataSheetRead(b){
  const d=b.mdata||{};
  const abShort={Str:'Сил',Dex:'Лов',Con:'Тел',Int:'Инт',Wis:'Муд',Cha:'Хар'};
  const crText=d.cr!=null ? String(d.cr).split(' ')[0] : '';
  const vitals=[
    ['КД', firstVal(d.ac)],
    ['Скорость', firstVal(d.sp)],
    ['Инициатива', firstVal(d.init)],
    ['Опасность', firstVal(crText)]
  ];
  const abList=(d.ab_list||[]);
  const stats = abList.length ? `<div class="stats sheet-stats">`+abList.map(a=>`<div class="stat">
      <div class="lbl">${abShort[a.k]||a.k||''}</div>
      <div class="val">${a.v}</div>
      <div class="mod">${a.m>=0?'+'+a.m:a.m}${a.s&&a.s!==(a.m>=0?'+'+a.m:a.m)?` <span class="ss-save">(${escapeHtml(String(a.s))})</span>`:''}</div>
    </div>`).join('')+`</div>` : '';
  const lines=[
    ['Спасброски', d.sav, true],
    ['Навыки', d.sk, true],
    ['Чувства', d.sen, false],
    ['Языки', d.lang, false],
    ['Защита', d.imm, false]
  ].filter(([l,v])=>v!=null&&String(v).trim()!=='').map(([l,v,chips])=>{
    if(chips) return `<div class="sn-line sn-checks"><b>${l}</b><span class="sng-wrap">${bonusChipsHtml(v)}</span></div>`;
    return `<div class="sn-line"><b>${l}:</b> ${escapeHtml(String(v))}</div>`;
  }).join('');
  const acts=actsSheetHtml(d) || `<div class="sheet-sec"><div class="ss-title">Действия</div><div class="ss-act muted">В источнике нет описания действий — допишите в заметке мастера.</div></div>`;
  return `${d.type?`<div class="sheet-meta">${escapeHtml(d.type)}</div>`:''}
    <div class="sheet-vitals">${sheetVitalsStaticHtml(vitals)}${sheetHpBlockHtml(b) || (d.hp?`<div class="vital vital-hp"><span class="vk">ХП</span><b>${escapeHtml(String(d.hp))}</b></div>`:'')}</div>
    ${stats}
    ${lines?`<div class="sheet-lines">${lines}</div>`:''}
    ${acts}`;
}
function mobPreviewSheetHtml(m){
  const d=m||{};
  const blk={ type:'mob', id:'best-preview', title:d.n||d.name||'', props:{}, text:'',
    mdata:{ type:d.type, cr:d.cr, ac:d.ac, hp:d.hp, sp:d.sp, init:d.init,
      ab_list:Array.isArray(d.ab_list)?d.ab_list:[], sk:d.sk||'', sen:d.sen||'', lang:d.lang||'', sav:d.sav||'', imm:d.imm||'',
      acts:Array.isArray(d.acts)?d.acts:[] } };
  return mobDataSheetRead(blk);
}
function sheetVitalsStaticHtml(pairs){
  const out=[];
  pairs.forEach(([k,v])=>{ if(v) out.push(`<div class="vital"><span class="vk">${escapeHtml(k)}</span><b>${escapeHtml(v)}</b></div>`); });
  return out.join('');
}
function sheetActionsHtml(b){
  const rollAll = b.type==='pc'
    ? `<button type="button" class="sa-btn" data-action="rollAll" data-roll-id="${b.id}" title="Бросить d20 по всем характеристикам">🎲 Все</button>`
    : '';
  return `<div class="sheet-actions">
    <button type="button" class="sa-btn primary" data-action="battle" data-battle-id="${b.id}" title="Добавить в бой">${gi('battle')} В бой</button>
    <button type="button" class="sa-btn" data-action="map" data-map-id="${b.id}" title="Поставить на карту">${gi('map')} На карту</button>
    ${rollAll}
    <details class="sa-more">
      <summary title="Ещё">⋯</summary>
      <div class="sa-menu">
        <button type="button" data-action="print" data-print-id="${b.id}">${gi('export')} Печать</button>
        <button type="button" data-action="tpl" data-tpl-id="${b.id}">В шаблон</button>
        <label class="sa-width">Ширина <input class="resize-input" type="number" min="200" max="1600" step="20" value="${b.w||820}" data-width="${b.id}" title="Ширина блока, px"></label>
        <button type="button" class="del" data-action="delete">Удалить блок</button>
      </div>
    </details>
  </div>`;
}
function bodyHtml(b){
  if(b.type==='mob' && b.mdata){
    return `<div class="block-body"><div class="sheet">${sheetActionsHtml(b)}${mobDataSheetRead(b)}${sheetNotesHtml(b, sheetTextHtml(b.text))}</div>${linksHtml(b)}</div>`;
  }
  if(b.type==='pc' || b.type==='mob'){
    const read = b.type==='pc' ? pcSheetRead(b) : mobSheetRead(b);
    const notes = b.type==='pc' ? pcNotesHtml(b) : sheetTextHtml(b.text);
    return `<div class="block-body"><div class="sheet">${sheetActionsHtml(b)}${read}${sheetNotesHtml(b, notes)}</div>${linksHtml(b)}</div>`;
  }
  let inner='';
  if(b.type==='img'){
    const src = safeMediaSrc(mediaFor(b));
    if(src && b.kind==='image'){
      inner += `<div class="block-img-prev"><img src="${escapeHtml(src)}" alt="${escapeHtml(b.fileName||'')}"></div>`;
    } else if(src && b.kind==='doc'){
      inner += `<div class="block-doc"><span class="doc-ico">${docIcon(b.fileName)}</span>
        <span class="doc-name">${escapeHtml(b.fileName||'документ')}</span>
        <span class="doc-size">${escapeHtml(b.sizeLabel||'')}</span>
        <a class="doc-open" href="${escapeHtml(src)}" download="${escapeHtml(b.fileName||'doc')}">Скачать</a>
        <a class="doc-open" href="${escapeHtml(src)}" target="_blank" rel="noopener noreferrer">Открыть</a>
      </div>`;
    }
  }
  inner += `<textarea data-field="text" data-id="${b.id}" style="${autoTextareaStyle(b.text)}">${escapeHtml(b.text)}</textarea>`;
  return `<div class="block-body">${inner}${linksHtml(b)}</div>
    ${blockFoot(b)}`;
}
/* ═══ Ресурсы (ячейки, патроны, вдохновение и т.п.) ═══ */
function findBlockRes(id, i){ const b=findBlock(id); if(!b) return null; return (b.res||[])[i]; }
/* ═══ ХП и урон на листе ПК ═══ */
/* ═══ Общая шкала здоровья: лист ПК и карточка боя ═══ */
function hpMaxNum(v){
  const n = +v;
  return (v !== '' && v != null && n > 0) ? n : 0;
}
function hpCurNum(v){
  return (v === '' || v == null) ? null : Math.max(0, Math.round(+v) || 0);
}
function woundOf(ratio){
  if(ratio === null) return '';
  if(ratio <= 0) return 'dead';
  if(ratio <= 0.1) return 'critical';
  if(ratio <= 0.5) return 'wounded';
  return '';
}
function woundLabel(st){
  return st === 'dead' ? '☠ выбыл' : st === 'critical' ? 'окровавлен' : st === 'wounded' ? 'потрёпан' : '';
}
function hpMaxOf(b){ return Math.max(0, parseInt(b.props && b.props['ХП'] || b.props && b.props['HP']) || 0); }
function hpCurOf(b){
  const max=hpMaxOf(b);
  return Math.max(0, Math.min(max, max - Math.max(0, Math.round(+b.dmg)||0)));
}
function blockHpInfo(b){
  const max = hpMaxOf(b);
  if(!max) return null;
  const cur = hpCurOf(b);
  return { max, cur, state: woundOf(cur / max) };
}
function blockHpBarHtml(b){
  const info = blockHpInfo(b);
  if(!info) return '';
  const pct = Math.max(0, Math.min(100, Math.round(info.cur/info.max*100)));
  const crit = (info.state==='critical' || info.state==='dead');
  const cls = crit ? ' crit' : (info.state==='wounded' ? ' warn' : '');
  const label = woundLabel(info.state);
  return `<span class="bt-hpbar${cls}" title="ХП ${info.cur}/${info.max}"><i style="width:${pct}%"></i></span>` +
         (label ? `<span class="bt-wound${crit?' crit':''}">${label}</span>` : '');
}
function blockHitDie(b){
  const cls = String((b.props && (b.props['Класс'] || b.props['Class'])) || '').toLowerCase();
  if(/варвар|barbarian/.test(cls)) return 12;
  if(/воин|паладин|следопыт|fighter|paladin|ranger/.test(cls)) return 10;
  if(/волшебник|чародей|wizard|sorcerer/.test(cls)) return 6;
  if(/бард|жрец|друид|монах|плут|колдун|bard|cleric|druid|monk|rogue|warlock/.test(cls)) return 8;
  return 8;
}
function blockRest(id, kind){
  const b=findBlock(id); if(!b || b.type!=='pc') return false;
  const list=Array.isArray(b.res)?b.res:[];
  if(kind==='long'){
    list.forEach(r=>{
      if(!r) return;
      if(/истощ/i.test(String(r.name||''))){
        r.cur = Math.max(0, (Math.round(+r.cur)||0) - 1);
      } else {
        r.cur = Math.max(0, Math.round(+r.max)||0);
      }
    });
    b.dmg = 0;
    if(typeof syncBlockToTokens==='function') syncBlockToTokens(b);
    save(); renderBlockOnly(b.id);
    if(typeof currentTab!=='undefined' && currentTab==='map' && typeof renderMap==='function') renderMap();
    toast('Длинный отдых: хиты и ресурсы восстановлены');
    return true;
  }
  if(kind==='short'){
    let restored=0;
    list.forEach(r=>{
      if(!r) return;
      const rec=(r.rec==='short'||r.rec==='long') ? r.rec : (typeof defaultResRest==='function' ? defaultResRest(r.name) : 'long');
      if(rec==='short' && r.cur < r.max){ r.cur = r.max; restored++; }
    });
    const max=hpMaxOf(b), cur=hpCurOf(b), missing=Math.max(0, max-cur);
    const hd=list.find(r=>/кост[иь].*хит|hit dice/i.test(String(r.name||'')));
    let healed=0;
    if(missing>0 && hd && hd.cur>0){
      hd.cur = Math.max(0, hd.cur - 1);
      const con = Math.floor((((b.stats && b.stats[2]) || 10) - 10) / 2);
      const roll = 1 + Math.floor(Math.random() * blockHitDie(b));
      healed = Math.max(1, Math.min(missing, roll + con));
      b.dmg = Math.max(0, Math.round(+b.dmg || 0) - healed);
    }
    if(typeof syncBlockToTokens==='function') syncBlockToTokens(b);
    save(); renderBlockOnly(b.id);
    if(typeof currentTab!=='undefined' && currentTab==='map' && typeof renderMap==='function') renderMap();
    const parts=[];
    if(restored) parts.push('восстановлено ресурсов: '+restored);
    if(healed) parts.push('потрачена 1 кость хитов, +'+healed+' ХП');
    toast('Короткий отдых' + (parts.length ? ': ' + parts.join(', ') : ''));
    return true;
  }
  return false;
}
function hpApply(bid, op){
  const b=findBlock(bid); if(!b) return;
  const hpMax=hpMaxOf(b);
  let cur=hpCurOf(b);
  if(op==='d5') cur-=5;
  else if(op==='d1') cur-=1;
  else if(op==='h1') cur+=1;
  else if(op==='h5') cur+=5;
  else if(op==='healFull'){ cur=hpMax; }
  cur=Math.max(0, Math.min(hpMax, cur));
  b.dmg = hpMax - cur;
  if(syncBlockToTokens(b) && currentTab==='map') renderMap();
  const el=document.querySelector('[data-hp-val="'+b.id+'"]');
  if(el){
    el.textContent = String(cur);
    el.classList.toggle('knocked', cur<=0 && hpMax>0);
    const row=el.closest('.hp-row');
    const tag=row && row.querySelector('.hp-dead');
    if(tag) tag.remove();
    if(cur<=0 && hpMax>0 && row){
      const s=document.createElement('span'); s.className='hint hp-dead'; s.style.color='var(--danger)'; s.textContent='☠ выбыл';
      row.appendChild(s);
    }
  }
  save();
  renderBlockOnly(b.id);
}
function hpInputDamage(inEl){
  const b=findBlock(inEl.dataset.hpIn); if(!b) return;
  const n=Math.round(+inEl.value)||0;
  if(n>0){
    const hpMax=hpMaxOf(b);
    b.dmg = Math.min(hpMax, Math.max(0, Math.round(+b.dmg||0) + n));
    save();
  }
  inEl.value='';
  hpApply(inEl.dataset.hpIn, 'refresh'); // перерисовать значение/метку
}
function mobStatBlockHtml(b){
  const d=b.mdata||{};
  const AB_RU={Str:'СИЛ',Dex:'ЛОВ',Con:'ТЕЛ',Int:'ИНТ',Wis:'МУД',Cha:'ХАР'};
  const abRow = (d.ab_list||[]).map(a=>`
    <div class="mob-ab"><div class="mob-ab-k">${AB_RU[a.k]||a.k}</div>
      <div class="mob-ab-v">${a.v}</div>
      <div class="mob-ab-m">${a.m>=0?'+'+a.m:a.m}${a.s&&a.s!==(a.m>=0?'+'+a.m:a.m)?' ('+a.s+')':''}</div>
    </div>`).join('');
  const actsHtml = (d.acts && d.acts.length)
    ? actsGroupsHtml(d)
    : '<div class="mob-section"><div class="mob-sec-title">Действия</div><div class="mob-act muted">В источнике нет описания действий — допишите их в заметке ниже.</div></div>';
  return `<div class="card-cols">
      <div class="card-col-left">
        <div class="mob-type">${escapeHtml(d.type||'')}</div>
        <div class="mob-meta-row">
          <span>КД <b>${escapeHtml(d.ac||'—')}</b></span>
          <span>ХП <b>${escapeHtml(d.hp||'—')}</b></span>
          <span>Скорость <b>${escapeHtml(d.sp||'—')}</b></span>
        </div>
        <div class="mob-ab-row">${abRow}</div>
        ${d.sk?`<div class="mob-line"><b>Навыки</b> ${escapeHtml(d.sk)}</div>`:''}
        ${d.sen?`<div class="mob-line"><b>Чувства</b> ${escapeHtml(d.sen)}</div>`:''}
        ${d.lang?`<div class="mob-line"><b>Языки</b> ${escapeHtml(d.lang)}</div>`:''}
        ${d.sav?`<div class="mob-line"><b>Спасброски</b> ${escapeHtml(d.sav)}</div>`:''}
        ${d.imm?`<div class="mob-line"><b>Защита</b> ${escapeHtml(d.imm)}</div>`:''}
        <div class="mob-line"><b>Опасность</b> ${escapeHtml(shortCr(d.cr))}</div>
        <div class="mob-line"><b>Инициатива</b> ${escapeHtml(d.init||'—')}</div>
      </div>
      <div class="card-col-right">
        ${actsHtml}
      </div>
    </div>`;
}
/* Общий разбор действия монстра: «Название. Текст» */
function rollChip(text, formula, kind){
  const f = String(formula||'').replace(/\s+/g,'').replace(/−/g,'-');
  const cls = kind==='attack' ? 'hit-atk' : 'hit-dmg';
  const title = kind==='attack' ? ('Бросить атаку '+f) : ('Бросить урон '+f);
  return `<span class="roll-chip ${cls}" role="button" tabindex="0" data-roll="${escapeHtml(f)}"${kind==='attack'?' data-kind="attack"':''} title="${escapeHtml(title)}">${text}</span>`;
}
function highlightAct(text){
  const src = escapeHtml(String(text||''));
  const re = /\d+\s*\(\s*\d+d\d+(?:\s*[+\-−]\s*\d+)?\s*\)|\d+d\d+(?:\s*[+\-−]\s*\d+)?|((?:атак[а-я]*|попаданию)\s*:\s*)([+\-−]\s*\d+)|([+\-−]\s*\d+)(\s+к\s+попаданию)|(атак[а-я]*|бросок атаки)(\s+)([+\-−]\s*\d+)/gi;
  return src.replace(re, (m, p1, p2, n3, post3, w4, sp4, n4)=>{
    if(p1) return p1 + rollChip(p2, p2, 'attack');
    if(n3) return rollChip(n3, n3, 'attack') + post3;
    if(w4) return w4 + sp4 + rollChip(n4, n4, 'attack');
    const inner = m.match(/\d+d\d+(?:\s*[+\-−]\s*\d+)?/);
    return rollChip(m, inner ? inner[0] : m, 'damage');
  });
}
function splitAct(txt){
  const s=String(txt||''); const ci=s.indexOf('. ');
  return ci>0 ? { name:s.slice(0,ci), body:s.slice(ci+2) } : { name:'', body:s };
}
/* Группировка действий по тегам, порядок фиксированный */
const ACT_TAG_ORDER=['Черты','Действия','Бонус','Реакция','Легендарные'];
function actsGroupsHtml(d){
  const groups={};
  (d.acts||[]).forEach(a=>{ (groups[a.tag]=groups[a.tag]||[]).push(a.text); });
  let html='';
  const shown=new Set();
  const section=(tag, list)=>{
    if(!list || !list.length) return;
    shown.add(tag);
    html += `<div class="mob-section"><div class="mob-sec-title">${escapeHtml(tag)}</div>`;
    list.forEach(txt=>{
      const {name, body}=splitAct(txt);
      html += `<div class="mob-act"><b>${escapeHtml(name)}</b> ${highlightAct(body)}</div>`;
    });
    html += `</div>`;
  };
  ACT_TAG_ORDER.forEach(tag=> section(tag, groups[tag]));
  Object.keys(groups).forEach(tag=>{ if(!shown.has(tag)) section(tag, groups[tag]); });
  return html;
}
function docIcon(name){
  const n=(name||'').toLowerCase();
  if(n.endsWith('.pdf')||n.endsWith('.docx')||n.endsWith('.doc')) return gi('book');
  return gi('note');
}

/* ════════════ Helpers ════════════ */
function modf(s){ return Math.floor((s-10)/2); }
function signed(n){ return (n>=0?'+':'')+n; }
function escapeHtml(s){ return ShiraHtml.esc(s); }
function matches(b){
  if(!searchFilter) return true;
  const q = searchFilter.toLowerCase();
  const props = Object.values(b.props||{}).join(' ').toLowerCase();
  const resNames = Array.isArray(b.res) ? b.res.map(r=>(r&&r.name)||'').join(' ') : '';
  return (b.title||'').toLowerCase().includes(q) || (b.text||'').toLowerCase().includes(q)
    || props.includes(q) || resNames.toLowerCase().includes(q);
}


/* Панель «Ширма»: тип-фильтры и компактные меню «Вид / Ещё» */
(function(){
  document.querySelectorAll('[data-type-filter]').forEach(b=>{
    b.addEventListener('click', ()=>{
      canvasTypeFilter=b.dataset.typeFilter||'all';
      render();
    });
  });
  const pairs=[['canvasViewBtn','canvasViewPanel'],['canvasMoreBtn','canvasMorePanel']];
  const closeAll=(except)=>{
    pairs.forEach(([bid,pid])=>{
      const panel=document.getElementById(pid); const btn=document.getElementById(bid);
      if(panel && panel!==except){ panel.classList.remove('open'); btn?.setAttribute('aria-expanded','false'); }
    });
  };
  pairs.forEach(([bid,pid])=>{
    const btn=document.getElementById(bid); const panel=document.getElementById(pid);
    if(!btn || !panel) return;
    btn.addEventListener('click', e=>{
      e.stopPropagation();
      const on=!panel.classList.contains('open');
      closeAll(panel);
      panel.classList.toggle('open',on);
      btn.setAttribute('aria-expanded',on?'true':'false');
    });
    panel.addEventListener('click', e=>{
      if(e.target.closest('button') && !e.target.closest('.canvas-zoom')){
        panel.classList.remove('open'); btn.setAttribute('aria-expanded','false');
      }
    });
  });
  document.addEventListener('click', e=>{
    if(!e.target.closest('#canvasViewPanel') && !e.target.closest('#canvasMorePanel') && !e.target.closest('#canvasViewBtn') && !e.target.closest('#canvasMoreBtn')) closeAll();
  });
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeAll(); });
})();

Object.assign(window, {
  saveCanvasView, render, blockSummary, linkTarget, linkedBlocksOf, blockCard, bodyHtml, sheetNotesViewHtml, mobPreviewSheetHtml, findBlockRes, hpMaxNum, hpCurNum, woundOf, woundLabel, hpMaxOf, hpCurOf, hpApply, hpInputDamage, blockRest, blockHitDie, mobStatBlockHtml, highlightAct, splitAct, modf, signed, escapeHtml, matches
});

export { render, escapeHtml, blockSummary, blockCard, bodyHtml, sheetNotesViewHtml, mobPreviewSheetHtml, hpMaxOf, hpCurOf, mobStatBlockHtml, highlightAct, modf, signed, matches };
