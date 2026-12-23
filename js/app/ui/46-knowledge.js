import { ShiraStore } from '../core/00-storage.js';
/* База знаний кампании: НПС, фракции, локации и тайны с отметкой раскрытия игрокам. */
(function(){
  const KEY = 'shirma_kb_revealed_v1';
  const modal = document.getElementById('kbModal');
  const body = document.getElementById('kbBody');
  const closeBtn = document.getElementById('kbClose');
  if(!modal || !body) return;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const CAT_LABEL = { npc:'НПС', faction:'Фракция', location:'Локация', secret:'Тайна', other:'Заметка' };
  function loadRevealed(){
    try{ const d = JSON.parse(ShiraStore.text(KEY) || '{}'); return (d && typeof d === 'object') ? d : {}; }catch(e){ return {}; }
  }
  let revealed = loadRevealed();
  let filter = 'all';
  let query = '';
  function saveRevealed(){ try{ ShiraStore.setText(KEY, JSON.stringify(revealed)); }catch(e){} }
  function list(){ return (typeof blocks !== 'undefined' ? blocks : []).filter(b => b && b.type !== 'img'); }
  function category(b){
    const s = ((b.title || '') + ' ' + ((b.props || {})['Тип'] || '') + ' ' + (b.text || '')).toLowerCase();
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
  function filtered(){
    const q = query.trim().toLowerCase().replace(/ё/g, 'е');
    return list().filter(b => {
      const cat = category(b);
      if(filter !== 'all' && cat !== filter) return false;
      if(!q) return true;
      return ((b.title || '') + ' ' + (b.text || '') + ' ' + Object.values(b.props || {}).join(' ')).toLowerCase().replace(/ё/g, 'е').includes(q);
    });
  }
  function render(){
    const items = filtered();
    const sessList = (typeof sessions !== 'undefined' && Array.isArray(sessions)) ? sessions : [];
    const rows = items.length ? items.map(b => {
      const cat = category(b);
      const on = !!revealed[b.id];
      const linked = sessList.filter(s => Array.isArray(s.links) && s.links.includes(b.id));
      const linkedHtml = linked.length ? `<div class="kb-links"><span class="kb-links-lbl">В сессиях:</span>${linked.map(s => `<button type="button" class="chr-chip" data-kb-session="${esc(s.id)}">${esc(s.title || 'Сессия')}</button>`).join('')}</div>` : '';
      return `<div class="kb-item" data-kb-item="${esc(b.id)}">
        <div class="kb-top">
          <button type="button" class="kb-title" data-kb-open="${esc(b.id)}">${esc(b.title || 'Без названия')}</button>
          <span class="kb-cat kb-cat-${cat}">${CAT_LABEL[cat] || 'Заметка'}</span>
          <label class="kb-rev" title="Показывать запись в материалах для игроков"><input type="checkbox" data-kb-reveal="${esc(b.id)}"${on ? ' checked' : ''}> раскрыто игрокам</label>
        </div>
        <p>${esc(excerpt(b))}</p>
        ${linkedHtml}
      </div>`;
    }).join('') : '<div class="inv-empty">Записей не найдено. Добавьте заметку или карточку — она появится в базе знаний.</div>';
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
      <button type="button" data-kb-filter="secret"${filter === 'secret' ? ' class="active"' : ''}>Тайны</button>
    </div>
    <div class="kb-list">${rows}</div>`;
  }
  function open(){
    revealed = loadRevealed();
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
  body.addEventListener('click', e => {
    const flt = e.target.closest('[data-kb-filter]');
    if(flt){ filter = flt.dataset.kbFilter || 'all'; render(); return; }
    const op = e.target.closest('[data-kb-open]');
    if(op){
      const id = op.dataset.kbOpen;
      close();
      if(typeof openLinkedBlock === 'function') openLinkedBlock(id);
      else if(typeof showTab === 'function'){ showTab('chars'); }
      return;
    }
    const sessBtn = e.target.closest('[data-kb-session]');
    if(sessBtn){
      const id = sessBtn.dataset.kbSession;
      close();
      if(typeof openSessionById === 'function') openSessionById(id);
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
    if(e.target && e.target.id === 'kbSearch'){ query = e.target.value || ''; render(); const inp = document.getElementById('kbSearch'); if(inp){ inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } }
  });
  body.addEventListener('change', e => {
    const cb = e.target.closest && e.target.closest('[data-kb-reveal]');
    if(!cb) return;
    const id = cb.dataset.kbReveal;
    if(cb.checked) revealed[id] = true; else delete revealed[id];
    saveRevealed();
  });
  closeBtn?.addEventListener('click', close);
  modal.addEventListener('click', e => { if(e.target === modal) close(); });
  document.getElementById('btnKnowledge')?.addEventListener('click', open);
  window.openKnowledge = open;
})();
