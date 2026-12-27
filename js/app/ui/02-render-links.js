/* ═══ Render: связи между карточками ═══ */
import { escapeHtml } from './02-render-fields.js';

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

export { linkTarget, linkedBlocksOf, sessionsForBlock, mapMarkersForBlock, mapRowHtml, sessionsMentioning, mentionsRowHtml, sessionsRowHtml, linksHtml, blockPreview };
