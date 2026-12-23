import { ShiraHtml } from '../core/00-html.js';
import { ShiraStore } from '../core/00-storage.js';
/* Хроника и таймлайн кампании: сессии, календарь, бои и карточки в одной ленте. */
function initChronicle(){
  const modal = document.getElementById('chronicleModal');
  const btn = document.getElementById('btnChronicle');
  if(!modal || !btn) return;
  const body = document.getElementById('chronicleBody');
  const closeBtn = document.getElementById('chronicleClose');
  const exportBtn = document.getElementById('chronicleExport');
  const playersCheck = document.getElementById('chroniclePlayers');

  const { html, raw } = ShiraHtml;
  function esc(v){ return ShiraHtml.esc(v); }
  function sessionsList(){
    try{
      if(typeof sessions !== 'undefined' && Array.isArray(sessions)) return sessions;
      const a = JSON.parse(ShiraStore.text('shirma_sessions_v1') || '[]');
      return Array.isArray(a) ? a : [];
    }catch(e){ return []; }
  }
  function logItems(){
    try{
      if(typeof battleLog !== 'undefined' && Array.isArray(battleLog)) return battleLog;
      const a = JSON.parse(ShiraStore.text('shirma_battle_log_v1') || '[]');
      return Array.isArray(a) ? a : [];
    }catch(e){ return []; }
  }
  function calendarData(){
    try{
      const raw = JSON.parse(ShiraStore.text('shirma_campaign_calendar_v1') || '{}');
      const events = Array.isArray(raw.events) ? raw.events.filter(e => e && e.date && e.title) : [];
      return { today: raw.today || '', events };
    }catch(e){ return { today:'', events:[] }; }
  }
  function blocksList(){
    try{ return (typeof blocks !== 'undefined' && Array.isArray(blocks)) ? blocks : []; }
    catch(e){ return []; }
  }
  function cleanHtml(source){
    return (typeof sanitizeSessionHtml === 'function') ? sanitizeSessionHtml(source || '') : (source || '');
  }
  function text(htmlText, playerView){
    const d = document.createElement('div');
    d.innerHTML = cleanHtml(htmlText);
    if(playerView){
      d.querySelectorAll('.sess-secret, .sess-secret-state, .sess-tip, .sess-gm, .sess-statblock, [data-secret], [data-gm-only]').forEach(el => el.remove());
    }
    return (d.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 260);
  }
  function date(ts){
    if(!ts) return '';
    try{
      const d = typeof ts === 'number' ? new Date(ts) : new Date(String(ts) + (String(ts).length === 10 ? 'T00:00:00' : ''));
      if(isNaN(d.getTime())) return '';
      return d.toLocaleDateString('ru-RU', { day:'2-digit', month:'short', year:'numeric' });
    }catch(e){ return ''; }
  }
  function dayKey(ts){
    try{
      const d = typeof ts === 'number' ? new Date(ts) : new Date(String(ts) + (String(ts).length === 10 ? 'T00:00:00' : ''));
      return isNaN(d.getTime()) ? 0 : d.getTime();
    }catch(e){ return 0; }
  }
  function isPlayers(){ return !!(playersCheck && playersCheck.checked); }

  function sessionEntries(list, playerView){
    return list.map(s=>{
      const summary = text(s.html, playerView) || 'Нет заметок.';
      const linked = (Array.isArray(s.links) ? s.links : [])
        .map(id => blocksList().find(b => b && b.id === id)).filter(Boolean);
      const day = s.date || (s.updated ? new Date(s.updated) : null);
      return {
        kind:'session', ts: dayKey(day) || (+s.updated || 0), date: s.date ? date(s.date) : date(s.updated),
        title: s.title || 'Без названия', summary, linked, id: s.id
      };
    });
  }
  function calendarEntries(data){
    return data.events.map(e=>({
      kind:'calendar', ts: dayKey(e.date), date: date(e.date), title: e.title || 'Событие', summary: e.note || '', id: e.id
    }));
  }
  function battleEntries(log, playerView){
    if(playerView) return [];
    const byDay = new Map();
    log.forEach(x=>{
      const ts = (x && typeof x === 'object' && x.t) ? x.t : 0;
      const key = ts ? new Date(ts).toISOString().slice(0, 10) : 'unknown';
      if(!byDay.has(key)) byDay.set(key, { ts, date: ts ? date(ts) : 'Без даты', lines: [] });
      const line = (typeof x === 'string') ? x : (x && x.text) || '';
      if(line) byDay.get(key).lines.push(line);
    });
    return [...byDay.values()].map(g=>({
      kind:'battle', ts:g.ts, date:g.date, title:'События боя', summary:g.lines.slice(0,3).join(' · '), count:g.lines.length, id:'battle'
    }));
  }
  function timelineMarkup(entries, playerView){
    if(!entries.length){
      return '<p class="hint">Пока нет событий: добавьте сессию, событие календаря или проведите бой.</p>';
    }
    return '<div class="chr-timeline">' + entries.map(e=>{
      const kindLabel = e.kind === 'session' ? 'Сессия' : e.kind === 'calendar' ? 'Календарь' : 'Бой';
      const linked = (e.linked && e.linked.length) ? `<div class="chr-linked"><span class="chr-linked-lbl">Карточки</span>${e.linked.map(b=>`<button type="button" class="chr-chip" data-chr-card="${esc(b.id)}">${esc(b.title || TYPE_LABEL[b.type] || 'Карточка')}</button>`).join('')}</div>` : '';
      return `<article class="chr-item chr-entry chr-kind-${e.kind}" data-chr-kind="${e.kind}">
        <div class="chr-top"><span class="chr-kind">${kindLabel}</span><b>${esc(e.title)}</b><span>${esc(e.date || '')}</span></div>
        <p>${esc(e.summary || '')}</p>
        ${linked}
        <div class="chr-actions">
          ${e.kind === 'session' ? `<button type="button" class="chr-act" data-chr-session="${esc(e.id)}">Открыть сессию</button>` : ''}
          ${e.kind === 'calendar' ? `<button type="button" class="chr-act" data-chr-calendar="1">Календарь</button>` : ''}
          ${e.kind === 'battle' ? `<button type="button" class="chr-act" data-chr-battle="1">Открыть бой</button>` : ''}
          ${e.kind === 'session' ? `<button type="button" class="chr-act" data-chr-map="1">Карта</button>` : ''}
        </div>
      </article>`;
    }).join('') + '</div>';
  }
  function cardsMarkup(playerView){
    const cards = blocksList().filter(b=>b && (b.type === 'pc' || b.type === 'mob' || (!playerView && b.type === 'note'))).slice(0, 60);
    if(!cards.length) return '<p class="hint">Карточек и НПС пока нет.</p>';
    return `<div class="chr-cards">${cards.map(b=>`<button type="button" class="chr-chip chr-card-chip" data-chr-card="${esc(b.id)}"><span class="chr-card-kind">${esc(TYPE_LABEL[b.type] || 'Карточка')}</span>${esc(b.title || 'Без названия')}</button>`).join('')}</div>`;
  }
  function build(){
    const playerView = isPlayers();
    const list = sessionsList();
    const cal = calendarData();
    const log = logItems().slice(-80);
    const entries = [
      ...sessionEntries(list, playerView),
      ...calendarEntries(cal),
      ...battleEntries(log, playerView)
    ].sort((a,b) => (b.ts || 0) - (a.ts || 0));
    const timelineHtml = timelineMarkup(entries, playerView);
    const cardsHtml = cardsMarkup(playerView);
    body.innerHTML = html`<section class="chronicle-sec"><h3>Таймлайн кампании</h3>${raw(timelineHtml)}</section>
      <section class="chronicle-sec"><h3>Карточки и НПС</h3>${raw(cardsHtml)}</section>`;
  }
  function open(){
    build();
    openModal(modal, document.activeElement);
  }
  function exportMd(){
    const playerView = isPlayers();
    const list = sessionsList().slice().sort((a,b)=> (+a.updated||0) - (+b.updated||0));
    const cal = calendarData();
    const md = [playerView ? '# Хроника кампании для игроков' : '# Хроника кампании', ''];
    if(cal.events.length){
      md.push('## Календарь кампании', '');
      cal.events.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).forEach(e=>{
        md.push(`- ${date(e.date)} — ${e.title}${e.note ? ': ' + e.note : ''}`);
      });
      md.push('');
    }
    md.push('## Сессии', '');
    list.forEach(s=>{
      md.push(`### ${s.title || 'Без названия'}${s.date ? ' (' + date(s.date) + ')' : ''}`, '', text(s.html, playerView) || '', '');
    });
    if(!playerView){
      const log = logItems().slice(-30).reverse();
      if(log.length){
        md.push('## События боя', '');
        log.forEach(x=>{
          const line = (typeof x === 'string') ? x : (x && x.text) || '';
          if(line) md.push(`- ${x && x.t ? date(x.t) + ' — ' : ''}${line}`);
        });
        md.push('');
      }
    }
    const cards = blocksList().filter(b=>b && (b.type === 'pc' || b.type === 'mob' || (!playerView && b.type === 'note')));
    if(cards.length){
      md.push('## Карточки и НПС', '');
      cards.forEach(b=> md.push(`- ${b.title || 'Без названия'} (${TYPE_LABEL[b.type] || 'Карточка'})`));
      md.push('');
    }
    const name = playerView ? 'hronika-dlya-igrokov.md' : 'hronika-kampanii.md';
    const content = md.join('\n').replace(/\n{3,}/g, '\n\n');
    if(typeof downloadFile === 'function') downloadFile(name, content, 'text/markdown;charset=utf-8');
    else if(typeof saveFile === 'function') saveFile(name, content, 'text/markdown');
    else toast('Экспорт недоступен');
  }
  function navigate(action, id){
    closeModal(modal);
    if(action === 'session' && typeof openSessionById === 'function') openSessionById(id);
    else if(action === 'calendar' && typeof window.openCalendar === 'function') window.openCalendar();
    else if(action === 'battle' && typeof showTab === 'function') showTab('battle');
    else if(action === 'map' && typeof showTab === 'function') showTab('map');
    else if(action === 'card' && typeof openLinkedBlock === 'function') openLinkedBlock(id);
  }
  btn.addEventListener('click', open);
  if(closeBtn) closeBtn.addEventListener('click', ()=> closeModal(modal));
  modal.addEventListener('click', e=>{ if(e.target === modal) closeModal(modal); });
  if(exportBtn) exportBtn.addEventListener('click', exportMd);
  if(playersCheck) playersCheck.addEventListener('change', build);
  body.addEventListener('click', e=>{
    const act = e.target.closest('[data-chr-session],[data-chr-calendar],[data-chr-battle],[data-chr-map],[data-chr-card]');
    if(!act) return;
    if(act.dataset.chrSession) navigate('session', act.dataset.chrSession);
    else if(act.dataset.chrCalendar) navigate('calendar');
    else if(act.dataset.chrBattle) navigate('battle');
    else if(act.dataset.chrMap) navigate('map');
    else if(act.dataset.chrCard) navigate('card', act.dataset.chrCard);
  });
  window.renderChronicle = build;
}
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', initChronicle, { once:true });
} else {
  initChronicle();
}
