/* ═══ Печатные мелочи: партия, инициатива, НПС, предметы ═══ */
import { norm, partyData } from './34-print-kit-data.js';
import { PrintKitSheets } from './34-print-kit-sheets.js';
import { PrintKitTents } from './34-print-kit-tents.js';

(function(){
  const modal = document.getElementById('printKitModal');
  if(!modal) return;

  const esc = v => ShiraHtml.esc(v);
  const CONDITIONS = Array.isArray(window.CONDITIONS_2024) ? window.CONDITIONS_2024 : [];
  const selected = { party:new Set(), init:new Set(), npc:new Set(), items:new Set(), states:new Set() };
  let activeTab = 'party';
  const {
    buildPartySheets, buildTentSheets, initCandidates, npcCandidates, npcNote,
    itemData, itemMeta, buildItemSheets,
    buildConditionSheets, buildStateTokenSheets, buildInitTokenSheets, buildStatePrintSheets
  } = PrintKitSheets;
  const { pcBlocks, initBlankCount, initTents, npcTents } = PrintKitTents.create({
    selected, initCandidates, npcCandidates, npcNote
  });

  const listParty = document.getElementById('pkPartyList');
  const listInit = document.getElementById('pkInitList');
  const listNpc = document.getElementById('pkNpcList');
  const listItems = document.getElementById('pkItemList');
  const listStates = document.getElementById('pkStateList');
  const countParty = document.getElementById('pkPartyCount');
  const countInit = document.getElementById('pkInitCount');
  const countNpc = document.getElementById('pkNpcCount');
  const countItems = document.getElementById('pkItemCount');
  const countStates = document.getElementById('pkStateCount');
  const hint = document.getElementById('pkHint');
  const printBtn = document.getElementById('pkPrint');

  function refreshCounts(){
    const pcs = pcBlocks();
    const init = initCandidates();
    const notes = npcCandidates();
    const blanks = initBlankCount();
    countParty.textContent = `Выбрано: ${selected.party.size} из ${pcs.length}`;
    countInit.textContent = `Выбрано: ${selected.init.size} из ${init.length}` + (blanks ? ` · пустых: ${blanks}` : '');
    countNpc.textContent = `Выбрано: ${selected.npc.size} из ${notes.length}`;
    countStates.textContent = `Выбрано: ${selected.states.size} из ${CONDITIONS.length}`;
  }

  function pickRow(kind, id, title, meta, checked){
    const attr = kind === 'party' ? 'data-pk-pc' : kind === 'init' ? 'data-pk-init' : 'data-pk-npc';
    return `<label class="pk-pick"><input type="checkbox" ${attr}="${esc(id)}" ${checked ? 'checked' : ''}>
      <span class="pk-pick-main"><b>${esc(title)}</b>${meta ? `<span>${esc(meta)}</span>` : ''}</span></label>`;
  }
  function renderParty(){
    const items = pcBlocks();
    listParty.innerHTML = items.length
      ? items.map(b => {
          const p = partyData(b);
          return pickRow('party', b.id, p.name, [p.sub, 'КД ' + p.ac, 'ХП ' + p.hp].filter(Boolean).join(' · '), selected.party.has(b.id));
        }).join('')
      : '<div class="lib-empty">На ширме нет персонажей. Создайте карточку ПК.</div>';
    countParty.textContent = `Выбрано: ${selected.party.size} из ${items.length}`;
  }
  function renderInit(){
    const items = initCandidates();
    listInit.innerHTML = items.length
      ? items.map(x => pickRow('init', x.id, x.name, `Иниц. ${x.init} · КД ${x.ac} · ХП ${x.hp}`, selected.init.has(x.id))).join('')
      : '<div class="lib-empty">В бою никого нет, и на ширме нет персонажей.</div>';
    const blanks = initBlankCount();
    countInit.textContent = `Выбрано: ${selected.init.size} из ${items.length}` + (blanks ? ` · пустых: ${blanks}` : '');
  }
  function renderNpc(){
    const items = npcCandidates();
    listNpc.innerHTML = items.length
      ? items.map(b => pickRow('npc', b.id, b.title || 'НПС', npcNote(b) || 'Заметка', selected.npc.has(b.id))).join('')
      : '<div class="lib-empty">Нет заметок. Добавьте НПС заметкой на ширму.</div>';
    countNpc.textContent = `Выбрано: ${selected.npc.size} из ${items.length}`;
  }
  function itemQuery(){
    const input = document.getElementById('pkItemSearch');
    return norm(input ? input.value : '');
  }
  function filteredItems(){
    const q = itemQuery();
    return itemData().map((it, i) => ({ it, i }))
      .filter(x => !q || norm([x.it.n, x.it.type, x.it.rarity].join(' ')).indexOf(q) >= 0)
      .slice(0, 80);
  }
  function renderItems(){
    const rows = filteredItems();
    listItems.innerHTML = rows.length
      ? rows.map(({ it, i }) => {
          const key = String(i);
          return `<label class="pk-pick"><input type="checkbox" data-pk-item="${key}" ${selected.items.has(key) ? 'checked' : ''}>
            <span class="pk-pick-main"><b>${esc(it.n || 'Предмет')}</b><span>${esc(itemMeta(it))}</span></span></label>`;
        }).join('')
      : '<div class="lib-empty">Ничего не найдено.</div>';
    countItems.textContent = `Выбрано: ${selected.items.size}${rows.length === 80 ? ' · показаны первые 80' : ''}`;
  }
  function renderStates(){
    listStates.innerHTML = CONDITIONS.length
      ? CONDITIONS.map(c => `<label class="pk-pick"><input type="checkbox" data-pk-state="${esc(c.id)}" ${selected.states.has(c.id) ? 'checked' : ''}>
          <span class="pk-pick-main"><b>${esc(c.name)}</b><span>${esc(c.brief || '')}</span></span></label>`).join('')
      : '<div class="lib-empty">Нет данных состояний.</div>';
    countStates.textContent = `Выбрано: ${selected.states.size} из ${CONDITIONS.length}`;
  }
  function stateOptions(){
    return {
      cards:!!document.getElementById('pkStateCards')?.checked,
      tokens:!!document.getElementById('pkStateTokens')?.checked,
      init:!!document.getElementById('pkInitTokens')?.checked
    };
  }
  function stateSummary(){
    const o = stateOptions();
    const parts = [];
    if(o.cards && selected.states.size) parts.push('карточки: ' + selected.states.size);
    if(o.tokens && selected.states.size) parts.push('жетоны: ' + selected.states.size * 2);
    if(o.init) parts.push('номера: 20');
    return parts.join(' · ');
  }
  function tabCount(){
    if(activeTab === 'party') return selected.party.size;
    if(activeTab === 'init') return selected.init.size + initBlankCount();
    if(activeTab === 'npc') return selected.npc.size;
    if(activeTab === 'states'){
      const o = stateOptions();
      return ((o.cards || o.tokens) ? selected.states.size : 0) + (o.init ? 20 : 0);
    }
    return selected.items.size;
  }
  function updateFoot(){
    const n = tabCount();
    if(!n) hint.textContent = 'Ничего не выбрано.';
    else if(activeTab === 'states') hint.textContent = `К печати: ${stateSummary()}. В диалоге печати выберите принтер или «Сохранить как PDF».`;
    else hint.textContent = `К печати: ${n}. В диалоге печати выберите принтер или «Сохранить как PDF».`;
    printBtn.disabled = n === 0;
  }
  function setTab(tab){
    activeTab = tab;
    modal.querySelectorAll('[data-pk-tab]').forEach(btn => {
      const on = btn.dataset.pkTab === tab;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    modal.querySelectorAll('[data-pk-pane]').forEach(pane => {
      pane.hidden = pane.dataset.pkPane !== tab;
    });
    const title = document.getElementById('printKitTitle');
    if(title){
      title.textContent = tab === 'party' ? 'Партийная шпаргалка'
        : tab === 'states' ? 'Состояния и жетоны'
        : 'Печатные мелочи';
    }
    updateFoot();
  }
  function renderAll(){
    renderParty();
    renderInit();
    renderNpc();
    renderItems();
    renderStates();
  }
  function open(tab){
    selected.party = new Set(pcBlocks().map(b => b.id));
    selected.init = new Set(initCandidates().map(x => x.id));
    selected.npc = new Set(npcCandidates().map(b => b.id));
    selected.states = new Set(CONDITIONS.map(c => c.id));
    selected.items = new Set();
    ['pkStateCards','pkStateTokens','pkInitTokens'].forEach(id => {
      const el = document.getElementById(id);
      if(el) el.checked = true;
    });
    const blank = document.getElementById('pkInitBlank');
    if(blank) blank.value = '4';
    const stats = document.getElementById('pkInitStats');
    if(stats) stats.checked = true;
    const search = document.getElementById('pkItemSearch');
    if(search) search.value = '';
    renderAll();
    setTab(tab || 'party');
    openModal(modal, document.getElementById(tab === 'init' || tab === 'states' ? 'btnPrintKit' : 'btnPartySheet') || document.activeElement);
  }
  function printActive(){
    let sheets = [];
    let title = 'Печать';
    if(activeTab === 'party'){
      sheets = buildPartySheets([...selected.party]);
      title = 'Партийная шпаргалка';
    } else if(activeTab === 'init'){
      sheets = buildTentSheets(initTents(), 'Инициатива', 'Палатки со сгибом · номер, имя и поля для характеристик');
      title = 'Палатки инициативы';
    } else if(activeTab === 'npc'){
      sheets = buildTentSheets(npcTents(), 'НПС', 'Палатки со сгибом · имя и первая строка описания');
      title = 'Палатки НПС';
    } else if(activeTab === 'items'){
      sheets = buildItemSheets([...selected.items]);
      title = 'Карточки предметов';
    } else {
      const o = stateOptions();
      sheets = buildStatePrintSheets({ ids:[...selected.states], cards:o.cards, tokens:o.tokens, init:o.init });
      title = 'Состояния и жетоны';
    }
    if(!sheets.length){ toast('Нечего печатать: выберите хотя бы одну запись'); return; }
    closeModal(modal);
    if(typeof openPrintSheets === 'function') openPrintSheets(sheets, title);
    else toast('Печать недоступна');
  }

  document.getElementById('btnPartySheet')?.addEventListener('click', () => open('party'));
  document.getElementById('btnPrintKit')?.addEventListener('click', () => open('init'));
  document.getElementById('printKitClose')?.addEventListener('click', () => closeModal(modal));
  modal.addEventListener('click', ev => {
    if(ev.target === modal){ closeModal(modal); return; }
    const tabBtn = ev.target.closest('[data-pk-tab]');
    if(tabBtn){ setTab(tabBtn.dataset.pkTab); return; }
    const allBtn = ev.target.closest('[data-pk-all]');
    if(allBtn){
      const kind = allBtn.dataset.pkAll;
      if(kind === 'party') selected.party = new Set(pcBlocks().map(b => b.id));
      if(kind === 'init') selected.init = new Set(initCandidates().map(x => x.id));
      if(kind === 'npc') selected.npc = new Set(npcCandidates().map(b => b.id));
      if(kind === 'states') selected.states = new Set(CONDITIONS.map(c => c.id));
      renderAll();
      updateFoot();
    }
  });
  modal.addEventListener('change', ev => {
    const t = ev.target;
    if(t.matches('[data-pk-pc]')){
      t.checked ? selected.party.add(t.dataset.pkPc) : selected.party.delete(t.dataset.pkPc);
    } else if(t.matches('[data-pk-init]')){
      t.checked ? selected.init.add(t.dataset.pkInit) : selected.init.delete(t.dataset.pkInit);
    } else if(t.matches('[data-pk-npc]')){
      t.checked ? selected.npc.add(t.dataset.pkNpc) : selected.npc.delete(t.dataset.pkNpc);
    } else if(t.matches('[data-pk-item]')){
      t.checked ? selected.items.add(t.dataset.pkItem) : selected.items.delete(t.dataset.pkItem);
      renderItems();
    } else if(t.matches('[data-pk-state]')){
      t.checked ? selected.states.add(t.dataset.pkState) : selected.states.delete(t.dataset.pkState);
    }
    refreshCounts();
    updateFoot();
  });
  document.getElementById('pkInitStats')?.addEventListener('change', updateFoot);
  document.getElementById('pkInitBlank')?.addEventListener('change', () => { renderInit(); updateFoot(); });
  ['pkStateCards','pkStateTokens','pkInitTokens'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', updateFoot);
  });
  document.getElementById('pkItemSearch')?.addEventListener('input', renderItems);
  document.getElementById('pkItemClear')?.addEventListener('click', () => {
    selected.items.clear();
    renderItems();
    updateFoot();
  });
  printBtn?.addEventListener('click', printActive);
  document.addEventListener('keydown', ev => {
    if(ev.key === 'Escape' && !modal.hidden){ ev.preventDefault(); closeModal(modal); }
  });

  window.openPrintKit = open;
  window.buildPartySheets = buildPartySheets;
  window.buildTentSheets = buildTentSheets;
  window.buildItemSheets = buildItemSheets;
  window.buildConditionSheets = buildConditionSheets;
  window.buildStateTokenSheets = buildStateTokenSheets;
  window.buildInitTokenSheets = buildInitTokenSheets;
  window.buildStatePrintSheets = buildStatePrintSheets;
})();
