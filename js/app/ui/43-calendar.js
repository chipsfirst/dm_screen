import { ShiraStore } from '../core/00-storage.js';
/* Календарь кампании: текущая игровая дата и события по датам. */
(function initCalendar(){
  const KEY = 'shirma_campaign_calendar_v1';
  const modal = document.getElementById('calendarModal');
  const btn = document.getElementById('btnCalendar');
  if(!modal || !btn) return;
  const closeBtn = document.getElementById('calClose');
  const todayInput = document.getElementById('calToday');
  const todayRealBtn = document.getElementById('calTodayReal');
  const addForm = document.getElementById('calAddForm');
  const dateInput = document.getElementById('calDate');
  const titleInput = document.getElementById('calTitle');
  const noteInput = document.getElementById('calNote');
  const listEl = document.getElementById('calList');
  const hintEl = document.getElementById('calHint');

  function esc(v){
    return String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  }
  function todayIso(){
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function isIsoDate(v){ return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')); }
  function fmtDate(iso){
    if(!isIsoDate(iso)) return '';
    try{
      return new Date(iso + 'T00:00:00').toLocaleDateString('ru-RU', { day:'2-digit', month:'long', year:'numeric' });
    }catch(e){ return iso; }
  }
  function normalize(raw){
    const src = raw && typeof raw === 'object' ? raw : {};
    const events = Array.isArray(src.events) ? src.events.filter(e => e && isIsoDate(e.date) && String(e.title || '').trim()).map(e => ({
      id: String(e.id || ('ce' + Math.random().toString(36).slice(2, 9))),
      date: String(e.date),
      title: String(e.title).trim().slice(0, 80),
      note: String(e.note || '').trim().slice(0, 160)
    })) : [];
    return { today: isIsoDate(src.today) ? String(src.today) : '', events };
  }
  function load(){
    try{
      const raw = ShiraStore.text(KEY);
      if(raw) return normalize(JSON.parse(raw));
    }catch(e){}
    return { today:'', events:[] };
  }
  let data = load();
  function save(){
    try{ ShiraStore.setText(KEY, JSON.stringify(data)); }catch(e){}
  }
  function render(){
    if(todayInput) todayInput.value = data.today || '';
    const cur = data.today || todayIso();
    const sorted = data.events.slice().sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
    if(listEl){
      if(!sorted.length){
        listEl.innerHTML = '<div class="cal-empty">Пока нет событий. Добавьте первое — например, «Атака на мельницу» или «День рождения герцога».</div>';
      } else {
        listEl.innerHTML = sorted.map(e => {
          const cls = ['cal-row'];
          if(e.date === data.today) cls.push('today');
          if(e.date < cur) cls.push('past');
          const badge = e.date === data.today ? '<span class="cal-badge">сегодня</span>' : '';
          return `<div class="${cls.join(' ')}" data-cal-id="${esc(e.id)}">
            <div class="cal-date">${esc(fmtDate(e.date))}${badge}</div>
            <div class="cal-main">
              <div class="cal-title">${esc(e.title)}</div>
              ${e.note ? `<div class="cal-note">${esc(e.note)}</div>` : ''}
            </div>
            <button type="button" class="cal-del" data-cal-del="${esc(e.id)}" title="Удалить событие" aria-label="Удалить событие">✕</button>
          </div>`;
        }).join('');
      }
    }
    if(hintEl){
      const upcoming = sorted.find(e => e.date >= cur);
      const parts = ['Событий: ' + sorted.length];
      if(upcoming) parts.push('ближайшее: ' + fmtDate(upcoming.date) + ' — ' + upcoming.title);
      hintEl.textContent = parts.join(' · ');
    }
    if(dateInput && !dateInput.value) dateInput.value = cur;
  }
  function addEvent(){
    const date = dateInput ? dateInput.value : '';
    const title = titleInput ? titleInput.value.trim() : '';
    const note = noteInput ? noteInput.value.trim() : '';
    if(!isIsoDate(date)){ if(typeof toast === 'function') toast('Укажите дату события'); if(dateInput) dateInput.focus(); return; }
    if(!title){ if(typeof toast === 'function') toast('Напишите название события'); if(titleInput) titleInput.focus(); return; }
    data.events.push({ id:'ce' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date, title:title.slice(0, 80), note:note.slice(0, 160) });
    save();
    if(titleInput) titleInput.value = '';
    if(noteInput) noteInput.value = '';
    render();
    if(typeof toast === 'function') toast('Событие добавлено');
  }
  function open(){
    data = load();
    render();
    if(dateInput) dateInput.value = data.today || todayIso();
    if(typeof openModal === 'function') openModal(modal, document.activeElement);
    else modal.hidden = false;
  }
  btn.addEventListener('click', open);
  if(closeBtn) closeBtn.addEventListener('click', () => { if(typeof closeModal === 'function') closeModal(modal); else modal.hidden = true; });
  modal.addEventListener('click', e => { if(e.target === modal){ if(typeof closeModal === 'function') closeModal(modal); else modal.hidden = true; } });
  if(todayInput) todayInput.addEventListener('change', () => {
    const v = todayInput.value;
    data.today = isIsoDate(v) ? v : '';
    save();
    render();
  });
  if(todayRealBtn) todayRealBtn.addEventListener('click', () => {
    data.today = todayIso();
    save();
    render();
    if(dateInput) dateInput.value = data.today;
  });
  if(addForm) addForm.addEventListener('submit', e => { e.preventDefault(); addEvent(); });
  if(listEl) listEl.addEventListener('click', e => {
    const del = e.target.closest('[data-cal-del]');
    if(!del) return;
    data.events = data.events.filter(x => x.id !== del.dataset.calDel);
    save();
    render();
  });
  window.openCalendar = open;
  render();
})();
