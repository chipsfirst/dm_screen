import { ShiraStore } from '../core/00-storage.js';
import { ShiraHtml } from '../core/00-html.js';
/* Книга кампании: НПС, фракции, локации, квесты и тайны с живыми связями. */
(function(){
  const KEY = 'shirma_kb_revealed_v1';
  const NOTES_KEY = 'shirma_kb_notes_v1';
  const modal = document.getElementById('kbModal');
  const body = document.getElementById('kbBody');
  const closeBtn = document.getElementById('kbClose');
  if(!modal || !body) return;
  const esc = ShiraHtml.esc;
  const CAT_LABEL = { npc:'НПС', faction:'Фракция', location:'Локация', quest:'Квест', secret:'Тайна', other:'Заметка' };
  function loadRevealed(){
    try{ const d = JSON.parse(ShiraStore.text(KEY) || '{}'); return (d && typeof d === 'object' && !Array.isArray(d)) ? d : {}; }catch(e){ return {}; }
  }
  function cleanList(value, flag){
    if(!Array.isArray(value)) return [];
    return value.slice(0, 40).map(x => ({
      id: String((x && x.id) || ('k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6))),
      text: String((x && x.text) || '').trim().slice(0, 300),
      [flag]: !!(x && x[flag])
    })).filter(x => x.text);
  }
  function loadNotes(){
    try{
      const d = JSON.parse(ShiraStore.text(NOTES_KEY) || '{}');
      if(!d || typeof d !== 'object' || Array.isArray(d)) return {};
      const out = {};
      Object.entries(d).slice(0, 200).forEach(([id, value]) => {
        if(!value || typeof value !== 'object' || Array.isArray(value)) return;
        const promises = cleanList(value.promises, 'done');
        const secrets = cleanList(value.secrets, 'revealed');
        if(promises.length || secrets.length) out[String(id).slice(0, 80)] = { promises, secrets };
      });
      return out;
    }catch(e){ return {}; }
  }
  let revealed = loadRevealed();
  let notes = loadNotes();
  let filter = 'all';
  let query = '';
  let selectedId = null;

  function saveRevealed(){ try{ ShiraStore.setText(KEY, JSON.stringify(revealed)); }catch(e){} }
  function saveNotes(){ try{ ShiraStore.setText(NOTES_KEY, JSON.stringify(notes)); }catch(e){} }
  function list(){ return (typeof blocks !== 'undefined' ? blocks : []).filter(b => b && b.type !== 'img'); }
  function category(b){
    const s = ((b.title || '') + ' ' + ((b.props || {})['Тип'] || '') + ' ' + (b.text || '')).toLowerCase();
    if(/(квест|задани|поручени|мисси|зацепк)/.test(s)) return 'quest';
    if(/(секрет|тайна|заговор|скрыт)/.test(s)) return 'secret';
    if(/(фракц|орден|гильд|культ|клан|совет|легион|дом\s)/.test(s)) return 'faction';
    if(/(локац|город|дерев|лес|гор|река|замок|таверн|руин|остров|пещер|башн|храм|мост|порт)/.test(s)) return 'location';
    if(b.type === 'mob' || b.type === 'pc' || /(нпс|npc)/.test(s)) return 'npc';
    return 'other';
  }
  function excerpt(b){
    const txt = String(b.text || '').replace(/\s+/g, ' ').trim();
    if(txt) return txt.slice(0, 180);
    return Object.values(b.props || {}).filter(Boolean).slice(0, 4).join(' · ');
  }
  function sessionDateLabel(s){
    try{
      if(typeof sessionDate === 'function'){ const v = sessionDate(s); if(v) return v; }
    }catch(e){}
    return (s && s.date) ? String(s.date) : 'Без даты';
  }
  function allSessions(){
    return (typeof sessions !== 'undefined' && Array.isArray(sessions)) ? sessions : [];
  }
  function linkedSessions(blockId){
    return allSessions().filter(s => Array.isArray(s.links) && s.links.includes(blockId)).slice()
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || ((a.updated || 0) - (b.updated || 0)));
  }
  function noteOf(id){ return notes[id] || { promises:[], secrets:[] }; }
  function ensureNote(id){
    if(!notes[id]) notes[id] = { promises:[], secrets:[] };
    return notes[id];
  }
  function saveNote(id){
    const note = notes[id];
    if(note && !note.promises.length && !note.secrets.length) delete notes[id];
    saveNotes();
  }
  function persistSessionLinks(){
    try{
      if(typeof persistSessions === 'function') persistSessions();
      else if(typeof scheduleSaveSessions === 'function') scheduleSaveSessions();
      if(typeof renderSessionsList === 'function') renderSessionsList();
    }catch(e){}
  }
  function filtered(){
    const q = query.trim().toLowerCase().replace(/ё/g, 'е');
    return list().filter(b => {
      const cat = category(b);
      if(filter !== 'all' && cat !== filter) return false;
      if(!q) return true;
      return ((b.title || '') + ' ' + (b.text || '') + ' ' + Object.values(b.props || {}).join(' ')).toLowerCase().replace(/ё/g, 'е').includes(q);
    });
  }
  function statsHtml(b){
    const note = noteOf(b.id);
    const linked = linkedSessions(b.id);
    const hiddenSecrets = note.secrets.filter(x => !x.revealed).length;
    return `<div class="kb-stats">
      <span class="kb-stat">Встречи: ${linked.length}</span>
      <span class="kb-stat">Обещания: ${note.promises.length}</span>
      <span class="kb-stat">Тайны: ${note.secrets.length}${hiddenSecrets ? ' · скрыто ' + hiddenSecrets : ''}</span>
    </div>`;
  }
  function renderList(){
    const items = filtered();
    const rows = items.length ? items.map(b => {
      const cat = category(b);
      const on = !!revealed[b.id];
      const linked = linkedSessions(b.id);
      const linkedHtml = linked.length ? `<div class="kb-links"><span class="kb-links-lbl">В сессиях:</span>${linked.map(s => `<button type="button" class="chr-chip" data-kb-session="${esc(s.id)}">${esc(s.title || 'Сессия')}</button>`).join('')}</div>` : '';
      return `<div class="kb-item" data-kb-item="${esc(b.id)}">
        <div class="kb-top">
          <button type="button" class="kb-title" data-kb-open="${esc(b.id)}">${esc(b.title || 'Без названия')}</button>
          <span class="kb-cat kb-cat-${cat}">${CAT_LABEL[cat] || 'Заметка'}</span>
          <label class="kb-rev" title="Показывать запись в материалах для игроков"><input type="checkbox" data-kb-reveal="${esc(b.id)}"${on ? ' checked' : ''}> раскрыто игрокам</label>
        </div>
        <p>${esc(excerpt(b))}</p>
        ${statsHtml(b)}
        ${linkedHtml}
      </div>`;
    }).join('') : '<div class="inv-empty">Записей не найдено. Добавьте заметку или карточку — она появится в книге кампании.</div>';
    body.innerHTML = `<div class="kb-toolbar">
      <input id="kbSearch" type="search" placeholder="Поиск по НПС, локациям, фракциям и тайнам…" aria-label="Поиск по базе знаний" value="${esc(query)}">
      <button type="button" class="btn-primary" id="kbAdd">＋ Запись</button>
      <button type="button" id="kbExport" title="Скачать Markdown только с раскрытыми игрокам записями">Раздатка игрокам</button>
    </div>
    <div class="kb-chips" role="group" aria-label="Категории базы знаний">
      <button type="button" data-kb-filter="all"${filter === 'all' ? ' class="active"' : ''}>Все</button>
      <button type="button" data-kb-filter="npc"${filter === 'npc' ? ' class="active"' : ''}>НПС</button>
      <button type="button" data-kb-filter="faction"${filter === 'faction' ? ' class="active"' : ''}>Фракции</button>
      <button type="button" data-kb-filter="location"${filter === 'location' ? ' class="active"' : ''}>Локации</button>
      <button type="button" data-kb-filter="quest"${filter === 'quest' ? ' class="active"' : ''}>Квесты</button>
      <button type="button" data-kb-filter="secret"${filter === 'secret' ? ' class="active"' : ''}>Тайны</button>
    </div>
    <div class="kb-list">${rows}</div>`;
  }
  function renderDetail(b){
    const cat = category(b);
    const note = noteOf(b.id);
    const linked = linkedSessions(b.id);
    const linkedIds = new Set(linked.map(s => s.id));
    const available = allSessions().filter(s => !linkedIds.has(s.id));
    const on = !!revealed[b.id];
    const hiddenSecrets = note.secrets.filter(x => !x.revealed).length;
    const sessionRows = linked.length ? linked.map(s => `<div class="kb-timeline-row">
        <div class="kb-timeline-main"><b>${esc(s.title || 'Сессия')}</b><small>${esc(sessionDateLabel(s))}</small></div>
        <button type="button" class="kb-small-btn" data-kb-session="${esc(s.id)}">Открыть</button>
        <button type="button" class="kb-small-btn kb-unlink" data-kb-unlink="${esc(s.id)}" title="Открепить карточку от сессии">✕</button>
      </div>`).join('') : '<p class="kb-none">Карточка ещё не привязана ни к одной сессии.</p>';
    const linkControls = `<div class="kb-link-add">
      <select id="kbLinkSession" aria-label="Сессия для привязки">
        ${available.length ? available.map(s => `<option value="${esc(s.id)}">${esc((s.title || 'Сессия') + ' · ' + sessionDateLabel(s))}</option>`).join('') : '<option value="">Нет доступных сессий</option>'}
      </select>
      <button type="button" class="kb-small-btn" data-kb-link="1"${available.length ? '' : ' disabled'}>Привязать к сессии</button>
    </div>`;
    const promisesHtml = note.promises.length ? note.promises.map(p => `<div class="kb-check-row">
        <label><input type="checkbox" data-kb-promise-done="${esc(p.id)}"${p.done ? ' checked' : ''}> <span${p.done ? ' class="kb-done"' : ''}>${esc(p.text)}</span></label>
        <button type="button" class="kb-small-btn kb-del" data-kb-del-promise="${esc(p.id)}" title="Удалить обещание" aria-label="Удалить обещание">✕</button>
      </div>`).join('') : '<p class="kb-none">Пока ничего не обещали.</p>';
    const secretsHtml = note.secrets.length ? note.secrets.map(s => `<div class="kb-check-row">
        <label><input type="checkbox" data-kb-secret-revealed="${esc(s.id)}"${s.revealed ? ' checked' : ''}> <span${s.revealed ? ' class="kb-done"' : ''}>${esc(s.text)}</span></label>
        <button type="button" class="kb-small-btn kb-del" data-kb-del-secret="${esc(s.id)}" title="Удалить тайну" aria-label="Удалить тайну">✕</button>
      </div>`).join('') : '<p class="kb-none">Тайн пока нет.</p>';
    body.innerHTML = `<div class="kb-detail">
      <button type="button" class="kb-back" data-kb-back="1">← К книге кампании</button>
      <div class="kb-detail-head">
        <h3>${esc(b.title || 'Без названия')}</h3>
        <span class="kb-cat kb-cat-${cat}">${CAT_LABEL[cat] || 'Заметка'}</span>
        <label class="kb-rev" title="Показывать запись в материалах для игроков"><input type="checkbox" data-kb-reveal="${esc(b.id)}"${on ? ' checked' : ''}> раскрыто игрокам</label>
      </div>
      <p class="kb-detail-text">${esc(String(b.text || '').trim() || excerpt(b))}</p>
      <div class="kb-detail-actions">
        <button type="button" class="btn-primary" data-kb-card-open="${esc(b.id)}">Открыть карточку</button>
      </div>
      <section class="kb-panel">
        <h4>Когда встречали <span class="kb-count">${linked.length}</span></h4>
        <div class="kb-timeline">${sessionRows}</div>
        ${linkControls}
      </section>
      <section class="kb-panel">
        <h4>Обещания <span class="kb-count">${note.promises.length}</span></h4>
        <div class="kb-checks">${promisesHtml}</div>
        <div class="kb-add-row">
          <input id="kbPromiseInput" type="text" maxlength="300" placeholder="Что обещали героям…" aria-label="Новое обещание">
          <button type="button" class="kb-small-btn" data-kb-add-promise="1">Добавить</button>
        </div>
      </section>
      <section class="kb-panel">
        <h4>Тайны <span class="kb-count">${hiddenSecrets ? 'не раскрыто: ' + hiddenSecrets : 'все раскрыты'}</span></h4>
        <div class="kb-checks">${secretsHtml}</div>
        <div class="kb-add-row">
          <input id="kbSecretInput" type="text" maxlength="300" placeholder="Тайна, которую ещё предстоит раскрыть…" aria-label="Новая тайна">
          <button type="button" class="kb-small-btn" data-kb-add-secret="1">Добавить</button>
        </div>
      </section>
    </div>`;
  }
  function render(){
    const b = selectedId ? list().find(x => x.id === selectedId) : null;
    if(selectedId && !b){ selectedId = null; }
    if(b) renderDetail(b);
    else renderList();
  }
  function rerenderKeepScroll(){
    const top = body.scrollTop;
    render();
    body.scrollTop = top;
  }
  function open(){
    revealed = loadRevealed();
    notes = loadNotes();
    selectedId = null;
    render();
    if(typeof openModal === 'function') openModal(modal, document.activeElement);
    else modal.hidden = false;
  }
  function close(){
    if(typeof closeModal === 'function') closeModal(modal);
    else modal.hidden = true;
  }
  function exportHandout(){
    const chosen = list().filter(b => !!revealed[b.id]);
    if(!chosen.length){ toast('Отметьте хотя бы одну запись как раскрытую игрокам'); return; }
    const lines = ['# Материалы для игроков', ''];
    chosen.forEach(b => {
      lines.push(`## ${b.title || 'Без названия'}`, '', String(b.text || '').trim() || excerpt(b), '');
    });
    const name = 'materialy-dlya-igrokov.md';
    const text = lines.join('\n').replace(/\n{3,}/g, '\n\n');
    if(typeof downloadFile === 'function') downloadFile(name, text, 'text/markdown;charset=utf-8');
    else if(typeof saveFile === 'function') saveFile(name, text, 'text/markdown');
    else toast('Экспорт недоступен');
  }
  function addPromise(){
    const inp = document.getElementById('kbPromiseInput');
    const text = String(inp && inp.value || '').trim().slice(0, 300);
    if(!text || !selectedId) return;
    ensureNote(selectedId).promises.push({ id: 'kp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text, done: false });
    saveNote(selectedId);
    rerenderKeepScroll();
  }
  function addSecret(){
    const inp = document.getElementById('kbSecretInput');
    const text = String(inp && inp.value || '').trim().slice(0, 300);
    if(!text || !selectedId) return;
    ensureNote(selectedId).secrets.push({ id: 'ks' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text, revealed: false });
    saveNote(selectedId);
    rerenderKeepScroll();
  }
  body.addEventListener('click', e => {
    const flt = e.target.closest('[data-kb-filter]');
    if(flt){ filter = flt.dataset.kbFilter || 'all'; selectedId = null; render(); return; }
    const back = e.target.closest('[data-kb-back]');
    if(back){ selectedId = null; render(); return; }
    const op = e.target.closest('[data-kb-open]');
    if(op){ selectedId = op.dataset.kbOpen || null; render(); body.scrollTop = 0; return; }
    const card = e.target.closest('[data-kb-card-open]');
    if(card){
      const id = card.dataset.kbCardOpen;
      close();
      if(typeof openLinkedBlock === 'function') openLinkedBlock(id);
      else if(typeof showTab === 'function') showTab('chars');
      return;
    }
    const sessBtn = e.target.closest('[data-kb-session]');
    if(sessBtn){
      const id = sessBtn.dataset.kbSession;
      close();
      if(typeof openSessionById === 'function') openSessionById(id);
      return;
    }
    if(e.target.closest('[data-kb-link]')){
      if(!selectedId) return;
      const sel = document.getElementById('kbLinkSession');
      const sid = sel ? sel.value : '';
      const s = allSessions().find(x => x.id === sid);
      if(s){
        s.links = Array.isArray(s.links) ? s.links : [];
        if(!s.links.includes(selectedId)) s.links.push(selectedId);
        s.updated = Date.now();
        persistSessionLinks();
        rerenderKeepScroll();
        toast('Карточка привязана к сессии');
      }
      return;
    }
    const unlinkBtn = e.target.closest('[data-kb-unlink]');
    if(unlinkBtn){
      if(!selectedId) return;
      const s = allSessions().find(x => x.id === unlinkBtn.dataset.kbUnlink);
      if(s && Array.isArray(s.links)){
        s.links = s.links.filter(id => id !== selectedId);
        s.updated = Date.now();
        persistSessionLinks();
        rerenderKeepScroll();
        toast('Карточка откреплена от сессии');
      }
      return;
    }
    if(e.target.closest('[data-kb-add-promise]')){ addPromise(); return; }
    if(e.target.closest('[data-kb-add-secret]')){ addSecret(); return; }
    const delPromise = e.target.closest('[data-kb-del-promise]');
    if(delPromise && selectedId){
      ensureNote(selectedId).promises = ensureNote(selectedId).promises.filter(p => p.id !== delPromise.dataset.kbDelPromise);
      saveNote(selectedId);
      rerenderKeepScroll();
      return;
    }
    const delSecret = e.target.closest('[data-kb-del-secret]');
    if(delSecret && selectedId){
      ensureNote(selectedId).secrets = ensureNote(selectedId).secrets.filter(s => s.id !== delSecret.dataset.kbDelSecret);
      saveNote(selectedId);
      rerenderKeepScroll();
      return;
    }
    if(e.target.closest('#kbAdd')){
      const b = makeBlock('note', 'Новая запись');
      if(typeof freeCascadePos === 'function') Object.assign(b, freeCascadePos());
      blocks.push(b); save(); render();
      const inp = body.querySelector('[data-kb-search], #kbSearch'); if(inp) inp.focus();
      return;
    }
    if(e.target.closest('#kbExport')){ exportHandout(); }
  });
  body.addEventListener('input', e => {
    if(e.target && e.target.id === 'kbSearch'){
      query = e.target.value || '';
      render();
      const inp = document.getElementById('kbSearch');
      if(inp){ inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    }
  });
  body.addEventListener('keydown', e => {
    if(e.key !== 'Enter') return;
    if(e.target && e.target.id === 'kbPromiseInput'){ e.preventDefault(); addPromise(); }
    else if(e.target && e.target.id === 'kbSecretInput'){ e.preventDefault(); addSecret(); }
  });
  body.addEventListener('change', e => {
    const cb = e.target.closest && e.target.closest('[data-kb-reveal]');
    if(cb){
      const id = cb.dataset.kbReveal;
      if(cb.checked) revealed[id] = true; else delete revealed[id];
      saveRevealed();
      return;
    }
    if(!selectedId) return;
    const promiseCb = e.target.closest && e.target.closest('[data-kb-promise-done]');
    if(promiseCb){
      const p = ensureNote(selectedId).promises.find(x => x.id === promiseCb.dataset.kbPromiseDone);
      if(p){ p.done = !!promiseCb.checked; saveNote(selectedId); rerenderKeepScroll(); }
      return;
    }
    const secretCb = e.target.closest && e.target.closest('[data-kb-secret-revealed]');
    if(secretCb){
      const s = ensureNote(selectedId).secrets.find(x => x.id === secretCb.dataset.kbSecretRevealed);
      if(s){ s.revealed = !!secretCb.checked; saveNote(selectedId); rerenderKeepScroll(); }
    }
  });
  closeBtn?.addEventListener('click', close);
  modal.addEventListener('click', e => { if(e.target === modal) close(); });
  document.getElementById('btnKnowledge')?.addEventListener('click', open);
  window.openKnowledge = open;
})();
