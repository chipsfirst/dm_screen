/* ═══ Печать карточки и статблока ═══ */

/* Клон карточки/статблока для печати: без кнопок, полей ввода и подвала */
function printSanitizeSheet(root){
  root.querySelectorAll('.cl-chip').forEach(btn=>{
    const s = document.createElement('span');
    s.className = 'ps-link';
    s.textContent = (btn.textContent || '').trim();
    btn.replaceWith(s);
  });
  root.querySelectorAll('.cl-add').forEach(el=> el.remove());
  root.querySelectorAll('.card-links').forEach(row=>{
    if(!row.querySelector('.ps-link')) row.remove();
  });
  root.querySelectorAll('.sheet-actions, .sn-editbtn, .sn-editarea, .hp-ctl, .sa-roll, .sn-empty, .res-btn, .res-x, .res-add, .resize-handle, .block-foot, .del').forEach(el=> el.remove());
  root.querySelectorAll('details').forEach(d=>{ d.open = true; });
  root.querySelectorAll('button').forEach(el=> el.remove());
  root.querySelectorAll('input, textarea').forEach(el=>{
    const isArea = el.tagName === 'TEXTAREA';
    const inSheet = !!el.closest('.sheet');
    const val = (el.value !== undefined && el.value !== null) ? el.value : (el.textContent || '');
    const out = document.createElement(isArea ? 'div' : 'span');
    const empty = String(val).trim() === '';
    if(el.matches('.val') && inSheet) out.className = 'ps-val ps-statval';
    else out.className = 'ps-val' + (isArea ? ' ps-pre' : '');
    out.textContent = isArea ? val : (empty ? (inSheet ? '' : '—') : val);
    if(empty && inSheet && !isArea) out.classList.add('ps-empty');
    el.replaceWith(out);
  });
  root.querySelectorAll('[contenteditable]').forEach(el=> el.removeAttribute('contenteditable'));
  return root;
}
function printSheetHead(title, sub){
  const sheet = document.createElement('article');
  sheet.className = 'print-sheet';
  const h = document.createElement('h1');
  h.className = 'ps-title';
  h.textContent = title || 'Карточка';
  sheet.appendChild(h);
  if(sub){
    const s = document.createElement('div');
    s.className = 'ps-sub';
    s.textContent = sub;
    sheet.appendChild(s);
  }
  return sheet;
}
function buildCardSheet(b){
  if(!b) return null;
  const sub = [TYPE_LABEL[b.type] || '', blockSummary(b)].filter(Boolean).join(' · ');
  const sheet = printSheetHead(b.title || 'Карточка', sub);
  const tmp = document.createElement('div');
  tmp.innerHTML = (typeof bodyHtml === 'function') ? bodyHtml(b) : '';
  const body = tmp.querySelector('.block-body') || tmp;
  if(body) sheet.appendChild(printSanitizeSheet(body));
  return sheet;
}
function buildBattleSheet(){
  if(!battleStatBid) return null;
  const body = document.getElementById('battleStatBody');
  if(!body) return null;
  const title = document.getElementById('battleStatTitle');
  const sub = document.getElementById('battleStatSub');
  const sheet = printSheetHead(title ? title.textContent : 'Статблок', sub ? sub.textContent : '');
  sheet.appendChild(printSanitizeSheet(body.cloneNode(true)));
  return sheet;
}
function openPrintSheets(sheets, title){
  const list = (Array.isArray(sheets) ? sheets : []).filter(Boolean);
  const wrap = document.getElementById('printSheetWrap');
  if(!wrap){ toast('Печать недоступна'); return; }
  if(!list.length){ toast('Нет данных для печати'); return; }
  wrap.innerHTML = '';
  list.forEach(s => wrap.appendChild(s));
  const t = document.getElementById('printTitle');
  if(t) t.textContent = title || 'Печать';
  const m = document.getElementById('printModal');
  if(m) openModal(m, document.activeElement);
}
function openPrintSheet(sheet, title){
  openPrintSheets(sheet ? [sheet] : [], title);
}
function buildBattleTrackerSheet(){
  const parts = (typeof battleParts !== 'undefined' && Array.isArray(battleParts)) ? battleParts.slice() : [];
  if(!parts.length) return null;
  let ordered = parts;
  try{ if(typeof battleOrder === 'function') ordered = battleOrder(); }catch(e){}
  const round = (typeof battleTurn !== 'undefined' && battleTurn && battleTurn.round) || 1;
  const sheet = printSheetHead('Бой', 'Раунд ' + round + ' · участников: ' + ordered.length);
  const table = document.createElement('table');
  table.className = 'print-table';
  const head = document.createElement('thead');
  const hr = document.createElement('tr');
  ['Иниц.', 'Участник', 'ХП', 'КД', 'Состояния'].forEach(h=>{
    const th = document.createElement('th');
    th.textContent = h;
    hr.appendChild(th);
  });
  head.appendChild(hr);
  table.appendChild(head);
  const body = document.createElement('tbody');
  ordered.forEach(p=>{
    const tr = document.createElement('tr');
    const hp = (p.hp !== '' && p.hp != null ? p.hp : '—') + (p.hpMax ? '/' + p.hpMax : '');
    const vals = [
      p.init !== '' && p.init != null ? p.init : '—',
      p.name || 'Участник',
      hp,
      p.ac !== '' && p.ac != null ? p.ac : '—',
      (Array.isArray(p.statuses) ? p.statuses.join(', ') : '') || '—'
    ];
    vals.forEach((v,i)=>{
      const td = document.createElement('td');
      td.textContent = String(v);
      if(i === 1) td.className = 'pt-name';
      tr.appendChild(td);
    });
    body.appendChild(tr);
  });
  table.appendChild(body);
  sheet.appendChild(table);
  return sheet;
}
/* ═══ Выбор карточек для печати ширмы (выбор запоминается) ═══ */
const PRINT_PICK_KEY = 'shirma_print_pick_v1';
let printPickEl = null;
function loadPrintPick(){
  try{
    const st = window.ShiraStore;
    const raw = st ? st.text(PRINT_PICK_KEY) : localStorage.getItem(PRINT_PICK_KEY);
    const a = raw ? JSON.parse(raw) : null;
    return Array.isArray(a) ? a : null;
  }catch(e){ return null; }
}
function savePrintPick(ids){
  try{
    const val = JSON.stringify(ids);
    const st = window.ShiraStore;
    if(st) st.setText(PRINT_PICK_KEY, val); else localStorage.setItem(PRINT_PICK_KEY, val);
  }catch(e){}
}
function ensurePrintPick(){
  if(printPickEl && document.body.contains(printPickEl)) return printPickEl;
  const m = document.createElement('div');
  m.className = 'modal';
  m.hidden = true;
  m.innerHTML = `<div class="modal-box modal-md print-pick-box">
    <div class="modal-head"><strong>Печать ширмы</strong><button type="button" class="modal-close" data-pp-close="1" aria-label="Закрыть">✕</button></div>
    <div class="pp-body">
      <div class="pp-tools"><button type="button" data-pp-all="1">Все</button><button type="button" data-pp-none="1">Снять все</button><span class="hint" data-pp-count="1"></span></div>
      <div class="pp-list" data-pp-list="1"></div>
    </div>
    <div class="print-foot">
      <span class="hint">Выбор запомнится для следующей печати.</span>
      <button type="button" class="btn-primary" data-pp-print="1">Печать выбранных</button>
    </div>
  </div>`;
  document.body.appendChild(m);
  m.addEventListener('click', e => {
    if(e.target === m){ closePrintPick(); return; }
    const t = e.target;
    if(!t || !t.closest) return;
    if(t.closest('[data-pp-close]')){ closePrintPick(); return; }
    if(t.closest('[data-pp-all]')){ m.querySelectorAll('[data-pp-id]').forEach(b => { b.checked = true; }); updatePrintPickCount(); return; }
    if(t.closest('[data-pp-none]')){ m.querySelectorAll('[data-pp-id]').forEach(b => { b.checked = false; }); updatePrintPickCount(); return; }
    if(t.closest('[data-pp-print]')){ printSelectedFromPick(); return; }
  });
  m.addEventListener('change', e => { if(e.target && e.target.matches && e.target.matches('[data-pp-id]')) updatePrintPickCount(); });
  printPickEl = m;
  return m;
}
function updatePrintPickCount(){
  const m = printPickEl; if(!m) return;
  const boxes = Array.from(m.querySelectorAll('[data-pp-id]'));
  const n = boxes.filter(b => b.checked).length;
  const cnt = m.querySelector('[data-pp-count]');
  if(cnt) cnt.textContent = `Выбрано: ${n} из ${boxes.length}`;
  const btn = m.querySelector('[data-pp-print]');
  if(btn) btn.disabled = n === 0;
}
function renderPrintPick(){
  const m = ensurePrintPick();
  const list = m.querySelector('[data-pp-list]');
  const saved = loadPrintPick();
  const useSaved = Array.isArray(saved);
  const ids = new Set(useSaved ? saved : []);
  list.innerHTML = blocks.map(b => {
    const on = useSaved ? ids.has(b.id) : true;
    return `<label class="pp-row"><input type="checkbox" data-pp-id="${escapeHtml(b.id)}"${on ? ' checked' : ''}><span class="pp-title">${escapeHtml(b.title || 'Без названия')}</span><span class="pp-type">${escapeHtml(TYPE_LABEL[b.type] || '')}</span></label>`;
  }).join('');
  updatePrintPickCount();
}
function closePrintPick(){
  if(!printPickEl) return;
  if(typeof closeModal === 'function') closeModal(printPickEl); else printPickEl.hidden = true;
}
function printSelectedFromPick(){
  const m = printPickEl; if(!m) return;
  const ids = Array.from(m.querySelectorAll('[data-pp-id]')).filter(x => x.checked).map(x => x.dataset.ppId);
  if(!ids.length){ toast('Выберите хотя бы одну карточку'); return; }
  savePrintPick(ids);
  closePrintPick();
  const set = new Set(ids);
  if(typeof collapsed !== 'undefined' && collapsed.size){
    collapsed.clear();
    if(typeof render === 'function') render();
  }
  const sheets = [];
  blocks.forEach(b=>{
    if(!b || !b.id || !set.has(b.id)) return;
    const s = buildCardSheet(b);
    if(s) sheets.push(s);
  });
  if(!sheets.length){ toast('Нечего печатать'); return; }
  openPrintSheets(sheets, 'Печать ширмы: ' + sheets.length);
}
function openPrintAllCards(){
  if(typeof blocks === 'undefined' || !Array.isArray(blocks) || !blocks.length){
    toast('На ширме пока нет карточек'); return;
  }
  const m = ensurePrintPick();
  renderPrintPick();
  if(typeof openModal === 'function') openModal(m, document.activeElement);
  else m.hidden = false;
}
function openPrintBattle(){
  const sheet = buildBattleTrackerSheet();
  if(!sheet){ toast('В бою никого нет'); return; }
  openPrintSheet(sheet, 'Печать боя');
}
function openPrintCard(b){
  openPrintSheet(buildCardSheet(b), 'Печать: ' + ((b && b.title) || 'карточка'));
}
function openPrintBattleStat(){
  openPrintSheet(buildBattleSheet(), 'Печать статблока');
}
function closePrintModal(){
  const m = document.getElementById('printModal');
  if(m) closeModal(m);
}

(function initPrint(){
  const modal = document.getElementById('printModal');
  if(!modal) return;
  const close = document.getElementById('printClose');
  if(close) close.addEventListener('click', closePrintModal);
  modal.addEventListener('click', e=>{ if(e.target === modal) closePrintModal(); });
  const doBtn = document.getElementById('printDo');
  if(doBtn) doBtn.addEventListener('click', ()=>{
    try{ window.print(); }
    catch(e){ toast('Печать недоступна в этом окне — используйте браузерную версию'); }
  });
  document.addEventListener('keydown', e=>{
    if(e.key === 'Escape' && !modal.hidden){ e.preventDefault(); closePrintModal(); }
  });
  const battleBtn = document.getElementById('battleStatPrint');
  if(battleBtn) battleBtn.addEventListener('click', openPrintBattleStat);
  const allBtn = document.getElementById('btnPrintAll');
  if(allBtn) allBtn.addEventListener('click', openPrintAllCards);
  document.getElementById('homePrint')?.addEventListener('click', openPrintAllCards);
  const trackerBtn = document.getElementById('btnPrintBattle');
  if(trackerBtn) trackerBtn.addEventListener('click', openPrintBattle);
})();

Object.assign(window, {
  openPrintSheets, buildBattleTrackerSheet, openPrintAllCards, openPrintBattle, openPrintCard
});
