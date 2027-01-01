import { crNumber, encounterMultiplier, habitatMatches, xpForCr, buildEncounter, ruPlural } from '../core/02-rules.js';
import { ShiraHtml } from '../core/00-html.js';
import { ShiraStore } from '../core/00-storage.js';
import { EncounterSaved } from './26-encounter-saved.js';
import { EncounterParty } from './26-encounter-party.js';
import { EncounterSetup } from './26-encounter-setup.js';
/* Конструктор боев: подбор сражения из бестиария по бюджету и местности. */
(function(){
  const modal = document.getElementById('encounterModal');
  const btn = document.getElementById('battleEncounter');
  if(!modal || !btn) return;
  const search = document.getElementById('encounterSearch');
  const crSel = document.getElementById('encounterCr');
  const terrainSel = document.getElementById('encTerrain');
  const listEl = document.getElementById('encounterList');
  const pickedEl = document.getElementById('encounterPicked');
  const totalEl = document.getElementById('encounterTotal');
  const hint = document.getElementById('encounterHint');
  const meter = document.getElementById('encMeter');
  const meterFill = document.getElementById('encMeterFill');
  const addBtn = document.getElementById('encounterToBattle');
  const savedSel = document.getElementById('encSaved');
  const savedHint = document.getElementById('encSavedHint');
  const compact = window.matchMedia('(max-width:700px)');
  const pages = modal.querySelectorAll('[data-enc-page]');
  const countLabel = document.getElementById('encCount');
  function showPage(page){
    modal.dataset.page = page;
    pages.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.encPage === page)));
    modal.querySelector('.encounter-box').scrollTop = 0;
  }
  pages.forEach(button => button.addEventListener('click', () => showPage(button.dataset.encPage)));
  let all = [];
  let selected = new Map();
  let loaded = false;
  let partyAnOpen = false;
  const encounterSetup = EncounterSetup.create();
  const { partyLevel, partySize, edition, setDiffOptions, budget, updateBudget, fillParty } = encounterSetup;
  const encounterParty = EncounterParty.create({
    getPartyLevel: partyLevel,
    isPartyAnOpen: () => partyAnOpen
  });
  const { partyFromBattle, renderPartyAnalysis } = encounterParty;

  function matchesCr(cr){
    const v = crNumber(cr);
    if(crSel.value === 'all') return true;
    if(crSel.value === '0') return v === 0;
    if(crSel.value === '1/8' || crSel.value === '1/4' || crSel.value === '1/2') return Math.abs(v - crNumber(crSel.value)) < 0.001;
    if(crSel.value === '1-4') return v >= 1 && v <= 4;
    if(crSel.value === '5-10') return v >= 5 && v <= 10;
    return v >= 11;
  }
  function filtered(limit = true){
    const q = String(search.value || '').trim().toLowerCase();
    const rows = all.filter(m => {
      if(!matchesCr(m.cr)) return false;
      if(terrainSel && !habitatMatches(m.hab, terrainSel.value)) return false;
      if(!q) return true;
      return ((m.n || '') + ' ' + (m.en || '') + ' ' + (m.type || '') + ' ' + (m.cr || '') + ' ' + (m.hab || '')).toLowerCase().includes(q);
    });
    return limit ? rows.slice(0, 120) : rows;
  }
  function renderList(){
    const rows = filtered();
    if(!rows.length){
      listEl.innerHTML = '<div class="lib-empty">Ничего не найдено. <button type="button" class="btn-ghost enc-reset" data-enc-reset="1">Сбросить фильтры</button></div>';
      return;
    }
    listEl.innerHTML = ShiraHtml.html`${rows.map((m, i) => ShiraHtml.html`<button type="button" class="encounter-row" data-enc-i="${i}">
      <b>${m.n || 'Без имени'}</b><em>CR ${String(m.cr || '').split(' ')[0]}</em>
      <small>${[m.type || '', m.hab || '', `${xpForCr(m.cr) || '—'} XP`].filter(Boolean).join(' · ')}</small>
    </button>`)}`;
  }
  function renderPicked(){
    if(!selected.size){
      countLabel.textContent = '0';
      pickedEl.innerHTML = '<div class="lib-empty">Пока пусто. Выберите монстров в каталоге или нажмите «Подобрать» в настройках партии.</div>';
      totalEl.textContent = 'Встреча пуста';
      addBtn.disabled = true;
      if(meter) meter.hidden = true;
      return;
    }
    let count = 0, xp = 0;
    pickedEl.innerHTML = ShiraHtml.html`${Array.from(selected.entries()).map(([name, it]) => {
      count += it.count;
      xp += xpForCr(it.m.cr) * it.count;
      return ShiraHtml.html`<div class="encounter-pick"><b>${name}</b>
        <div class="encounter-pick-ctl">
          <button type="button" data-pick-dec="${name}">−</button>
          <span>${it.count}</span>
          <button type="button" data-pick-inc="${name}">＋</button>
          <button type="button" data-pick-del="${name}" title="Убрать">✕</button>
        </div></div>`;
    })}`;
    countLabel.textContent = String(count);
    const adj = edition() === '2014' ? Math.round(xp * encounterMultiplier(count)) : xp;
    const eff = edition() === '2014' ? adj : xp;
    const target = budget();
    const left = target - eff;
    const tail = left >= 0 ? `осталось ${left} XP` : `перебор ${-left} XP`;
    totalEl.textContent = edition() === '2014'
      ? `Существ: ${count} · ${xp} XP (с поправкой ${adj} XP) · бюджет ${target} XP · ${tail}`
      : `Существ: ${count} · ${xp} XP · бюджет ${target} XP · ${tail}`;
    if(meter && meterFill){
      const ratio = target > 0 ? eff / target : 1;
      meter.hidden = false;
      meterFill.style.width = Math.round(Math.min(1, ratio) * 100) + '%';
      meter.dataset.state = ratio > 1.15 ? 'over' : (ratio > 1 ? 'warn' : 'ok');
      meter.title = `${eff} XP из ${target} XP`;
    }
    addBtn.disabled = false;
  }
  const encounterSaved = EncounterSaved.create({
    savedSel, savedHint, terrainSel,
    getSelected: () => selected,
    setSelected: (map) => { selected = map; },
    getAll: () => all,
    partyLevel, partySize, edition, setDiffOptions, updateBudget, renderPicked
  });
  const { loadSaved, renderSaved, saveEncounter, loadEncounter, deleteEncounter } = encounterSaved;
  function autoPick(){
    const pool = filtered(false);
    const terrain = terrainSel ? terrainSel.value : 'all';
    const result = buildEncounter(pool, {
      level: partyLevel(), size: partySize(),
      diff: document.getElementById('encDiff').value,
      edition: edition(),
      terrain, random: Math.random
    });
    if(!result.count){
      toast('Нет подходящих монстров. Измените фильтры или бюджет.');
      return;
    }
    selected = new Map();
    result.picks.forEach(it => selected.set(it.m.n || 'Монстр', { m: it.m, count: it.count }));
    renderPicked();
    if(pickedEl){
      pickedEl.classList.remove('enc-flash');
      void pickedEl.offsetWidth;
      pickedEl.classList.add('enc-flash');
    }
    showPage('review');
    const parts = Array.from(selected.values()).map(it => `${it.count} × ${it.m.n}`).join(', ');
    const place = terrain === 'all' ? 'любая местность' : (terrain === 'any-plan' ? 'иные планы' : terrain);
    hint.textContent = `${parts} — ${result.count} ${ruPlural(result.count, 'существо', 'существа', 'существ')}, ${result.xp} XP из ${result.target} · ${place}.`;
  }
  function render(){ renderList(); renderPicked(); }
  function load(){
    if(loaded) return;
    loaded = true;
    if(typeof ensureBestiary === 'function'){
      ensureBestiary().then(() => { all = (window.BESTIARY || []).slice(); render(); })
        .catch(() => { loaded = false; listEl.textContent = 'Бестиарий недоступен. Закройте и откройте конструктор повторно.'; });
    } else {
      all = (window.BESTIARY || []).slice();
      render();
    }
  }
  function open(){
    // Сохраняем незавершённый состав до добавления в бой или перезагрузки.
    if(!selected.size){
      fillParty(renderPartyAnalysis, partyFromBattle());
      search.value = '';
      crSel.value = 'all';
      if(terrainSel) terrainSel.value = 'all';
    } else renderPartyAnalysis();
    showPage(selected.size ? 'review' : 'list');
    if(savedHint) savedHint.textContent = '';
    loadSaved(); renderSaved();
    hint.textContent = '';
    if(all.length) render(); else { listEl.innerHTML = '<div class="lib-empty">Загрузка бестиария…</div>'; load(); }
    openModal(modal, document.getElementById('battleMoreBtn'));
    if(!compact.matches) search.focus();
  }

  document.getElementById('encPartyAnalysis')?.addEventListener('toggle', e => {
    if(e.target && e.target.classList && e.target.classList.contains('party-an-details')) partyAnOpen = !!e.target.open;
  }, true);
  btn.addEventListener('click', open);
  document.getElementById('encounterClose')?.addEventListener('click', () => closeModal(modal));
  modal.addEventListener('click', e => { if(e.target === modal) closeModal(modal); });
  search.addEventListener('input', renderList);
  crSel.addEventListener('change', renderList);
  terrainSel?.addEventListener('change', renderList);
  ['encLevel','encSize','encDiff'].forEach(id => document.getElementById(id)?.addEventListener('change', ()=>{
    updateBudget();
    if(selected.size) renderPicked();
    if(id === 'encLevel') renderPartyAnalysis();
  }));
  document.getElementById('encEdition')?.addEventListener('change', ()=>{
    const ed = edition();
    try{ ShiraStore.setText('shirma_enc_edition', ed); }catch(e){}
    setDiffOptions(ed);
    updateBudget();
    if(selected.size) renderPicked();
  });
  document.getElementById('encAuto')?.addEventListener('click', autoPick);
  document.getElementById('encSave')?.addEventListener('click', saveEncounter);
  document.getElementById('encDel')?.addEventListener('click', deleteEncounter);
  savedSel?.addEventListener('change', ()=> { if(savedSel.value) loadEncounter(savedSel.value); });
  listEl.addEventListener('click', e => {
    if(e.target.closest('[data-enc-reset]')){
      search.value = '';
      crSel.value = 'all';
      if(terrainSel) terrainSel.value = 'all';
      renderList();
      return;
    }
    const row = e.target.closest('[data-enc-i]');
    if(!row) return;
    const m = filtered()[+row.dataset.encI];
    if(!m) return;
    const key = m.n || 'Монстр';
    const cur = selected.get(key) || { m, count: 0 };
    cur.count++;
    selected.set(key, cur);
    hint.textContent = '';
    renderPicked();
  });
  pickedEl.addEventListener('click', e => {
    const inc = e.target.closest('[data-pick-inc]');
    const dec = e.target.closest('[data-pick-dec]');
    const del = e.target.closest('[data-pick-del]');
    hint.textContent = '';
    if(inc){ const it = selected.get(inc.dataset.pickInc); if(it) it.count++; }
    if(dec){ const it = selected.get(dec.dataset.pickDec); if(it){ it.count--; if(it.count <= 0) selected.delete(dec.dataset.pickDec); } }
    if(del){ selected.delete(del.dataset.pickDel); }
    renderPicked();
  });
  addBtn.addEventListener('click', () => {
    if(!selected.size) return;
    if(typeof battleParts === 'undefined' || typeof saveBattle !== 'function' || typeof battleParticipantFromMonster !== 'function'){ hint.textContent = 'Трекер боя недоступен.'; return; }
    let added = 0;
    selected.forEach(({ m, count }) => {
      for(let i = 0; i < count; i++){
        const rec = battleParticipantFromMonster(m, count > 1 ? i + 1 : 0, count);
        if(typeof window.battleJoinNewcomer === 'function') window.battleJoinNewcomer(rec);
        else battleParts.push(rec);
        added++;
      }
    });
    saveBattle();
    selected.clear();
    if(typeof renderBattle === 'function') renderBattle();
    const place = terrainSel && terrainSel.value !== 'all'
      ? (terrainSel.value === 'any-plan' ? 'Иные планы' : terrainSel.value)
      : '';
    if(typeof setBattlePlace === 'function') setBattlePlace(place);
    closeModal(modal);
    if(typeof showTab === 'function') showTab('battle');
    toast(`Встреча добавлена: ${added}`, { action:{ label:'Отменить', onClick:()=>{ if(typeof battleUndo === 'function') battleUndo(); } } });
  });
})();
