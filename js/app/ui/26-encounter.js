import { crNumber, encounterBudget, habitatMatches, xpForCr, buildEncounter, ruPlural } from '../core/02-rules.js';
import { ShiraHtml } from '../core/00-html.js';
import { ShiraStore } from '../core/00-storage.js';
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
  const addBtn = document.getElementById('encounterToBattle');
  const savedSel = document.getElementById('encSaved');
  const savedHint = document.getElementById('encSavedHint');
  const SAVED_KEY = 'shirma_encounters_v1';
  let saved = [];
  let all = [];
  let selected = new Map();
  let loaded = false;
  function partyLevel(){ return Math.max(1, Math.min(20, +document.getElementById('encLevel').value || 5)); }
  function partySize(){ return Math.max(1, Math.min(8, +document.getElementById('encSize').value || 4)); }
  function budget(){
    return encounterBudget(partyLevel(), partySize(), document.getElementById('encDiff').value || 'medium');
  }
  function updateBudget(){
    const el = document.getElementById('encBudget');
    if(el) el.textContent = `Бюджет: ${budget()} XP`;
  }
  function fillParty(){
    const lvl = document.getElementById('encLevel');
    const size = document.getElementById('encSize');
    if(lvl && !lvl.options.length) lvl.innerHTML = ShiraHtml.html`${Array.from({length:20},(_,i)=>ShiraHtml.html`<option value="${i+1}"${i+1===5?' selected':''}>${i+1}</option>`)}`;
    if(size && !size.options.length) size.innerHTML = ShiraHtml.html`${Array.from({length:8},(_,i)=>ShiraHtml.html`<option value="${i+1}"${i+1===4?' selected':''}>${i+1}</option>`)}`;
    updateBudget();
  }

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
      listEl.innerHTML = '<div class="lib-empty">Ничего не найдено.</div>';
      return;
    }
    listEl.innerHTML = ShiraHtml.html`${rows.map((m, i) => ShiraHtml.html`<button type="button" class="encounter-row" data-enc-i="${i}">
      <b>${m.n || 'Без имени'}</b><em>CR ${String(m.cr || '').split(' ')[0]}</em>
      <small>${[m.type || '', m.hab || '', `${xpForCr(m.cr) || '—'} XP`].filter(Boolean).join(' · ')}</small>
    </button>`)}`;
  }
  function renderPicked(){
    if(!selected.size){
      pickedEl.innerHTML = '<div class="lib-empty">Добавьте монстров из списка.</div>';
      totalEl.textContent = 'Встреча пуста';
      addBtn.disabled = true;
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
    totalEl.textContent = `Существ: ${count} · ${xp} XP · бюджет ${budget()} XP`;
    addBtn.disabled = false;
  }
  function terrainLabel(v){
    if(!v || v === 'all') return 'Любая местность';
    if(v === 'any-plan') return 'Иные планы';
    return v;
  }
  function diffLabel(v){
    return ({ easy:'Легко', medium:'Средне', hard:'Сложно', deadly:'Смертельно' })[v] || 'Средне';
  }
  function loadSaved(){
    try{
      const d = JSON.parse(ShiraStore.text(SAVED_KEY) || '[]');
      saved = Array.isArray(d) ? d.filter(x => x && x.id && Array.isArray(x.picks)).slice(0, 30) : [];
    }catch(e){ saved = []; }
  }
  function persistSaved(){
    try{ ShiraStore.setText(SAVED_KEY, JSON.stringify(saved.slice(0, 30))); }catch(e){}
  }
  function renderSaved(selectedId){
    if(!savedSel) return;
    savedSel.innerHTML = '<option value="">Сохранённые встречи…</option>' + saved.map(e => {
      const n = e.picks.reduce((sum, x) => sum + Math.max(1, +x.count || 1), 0);
      return `<option value="${escapeHtml(e.id)}">${escapeHtml(e.name || 'Встреча')} · ${n} сущ.</option>`;
    }).join('');
    if(selectedId) savedSel.value = selectedId;
  }
  function saveEncounter(){
    if(!selected.size){ if(savedHint) savedHint.textContent = 'Сначала подберите или выберите монстров.'; return; }
    const def = `${terrainLabel(terrainSel ? terrainSel.value : 'all')} · ${partyLevel()} ур. · ${diffLabel(document.getElementById('encDiff').value)}`;
    uiPrompt('Название встречи:', def).then(name => {
      if(name === null) return;
      const picks = Array.from(selected.values()).map(it => ({ name: it.m.n, count: it.count }));
      const rec = {
        id: (typeof uniq === 'function' ? uniq() : 'e' + Date.now()),
        name: String(name || '').trim().slice(0, 80) || def,
        terrain: terrainSel ? terrainSel.value : 'all',
        level: partyLevel(), size: partySize(),
        diff: document.getElementById('encDiff').value || 'medium',
        picks, ts: Date.now()
      };
      saved.unshift(rec);
      saved = saved.slice(0, 30);
      persistSaved(); renderSaved(rec.id);
      if(savedHint) savedHint.textContent = `Сохранено: ${rec.name}`;
    });
  }
  function loadEncounter(id){
    const rec = saved.find(x => String(x.id) === String(id));
    if(!rec) return;
    if(!all.length){ if(savedHint) savedHint.textContent = 'Бестиарий ещё загружается — попробуйте через секунду.'; return; }
    const lvl = document.getElementById('encLevel');
    const size = document.getElementById('encSize');
    const diff = document.getElementById('encDiff');
    if(lvl) lvl.value = String(Math.max(1, Math.min(20, +rec.level || 5)));
    if(size) size.value = String(Math.max(1, Math.min(8, +rec.size || 4)));
    if(diff) diff.value = ['easy','medium','hard','deadly'].includes(rec.diff) ? rec.diff : 'medium';
    if(terrainSel){
      const v = rec.terrain || 'all';
      terrainSel.value = Array.from(terrainSel.options).some(o => o.value === v) ? v : 'all';
    }
    selected = new Map();
    let missing = 0;
    rec.picks.forEach(it => {
      const m = all.find(x => x.n === it.name);
      if(!m){ missing++; return; }
      selected.set(m.n, { m, count: Math.max(1, Math.min(30, +it.count || 1)) });
    });
    updateBudget(); renderPicked();
    if(savedHint) savedHint.textContent = `Загружено: ${rec.name}` + (missing ? ` · ${missing} не найдено` : '');
  }
  function deleteEncounter(){
    const id = savedSel ? savedSel.value : '';
    if(!id){ if(savedHint) savedHint.textContent = 'Выберите встречу для удаления.'; return; }
    const rec = saved.find(x => String(x.id) === String(id));
    if(!rec) return;
    uiConfirm(`Удалить встречу «${rec.name}»?`).then(ok => {
      if(!ok) return;
      saved = saved.filter(x => String(x.id) !== String(id));
      persistSaved(); renderSaved();
      if(savedHint) savedHint.textContent = 'Встреча удалена.';
    });
  }
  function autoPick(){
    const pool = filtered(false);
    const terrain = terrainSel ? terrainSel.value : 'all';
    const result = buildEncounter(pool, {
      level: partyLevel(), size: partySize(),
      diff: document.getElementById('encDiff').value || 'medium',
      terrain, random: Math.random
    });
    selected = new Map();
    result.picks.forEach(it => selected.set(it.m.n || 'Монстр', { m: it.m, count: it.count }));
    renderPicked();
    if(!result.count){
      hint.textContent = 'Под эту местность и CR не подошёл ни один монстр. Выберите «Любая местность».';
      return;
    }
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
        .catch(() => { hint.textContent = 'Не удалось загрузить бестиарий.'; });
    } else {
      all = (window.BESTIARY || []).slice();
      render();
    }
  }
  function open(){
    fillParty();
    selected = new Map();
    search.value = '';
    crSel.value = 'all';
    if(terrainSel) terrainSel.value = 'all';
    if(savedHint) savedHint.textContent = '';
    loadSaved(); renderSaved();
    hint.textContent = 'Выберите монстров — они добавятся в трекер боя.';
    if(all.length) render(); else { listEl.innerHTML = '<div class="lib-empty">Загрузка бестиария…</div>'; load(); }
    openModal(modal, btn);
    setTimeout(() => search.focus(), 40);
  }

  btn.addEventListener('click', open);
  document.getElementById('encounterClose')?.addEventListener('click', () => closeModal(modal));
  modal.addEventListener('click', e => { if(e.target === modal) closeModal(modal); });
  search.addEventListener('input', renderList);
  crSel.addEventListener('change', renderList);
  terrainSel?.addEventListener('change', renderList);
  ['encLevel','encSize','encDiff'].forEach(id => document.getElementById(id)?.addEventListener('change', ()=>{
    updateBudget();
    if(selected.size) renderPicked();
  }));
  document.getElementById('encAuto')?.addEventListener('click', autoPick);
  document.getElementById('encSave')?.addEventListener('click', saveEncounter);
  document.getElementById('encDel')?.addEventListener('click', deleteEncounter);
  savedSel?.addEventListener('change', ()=> { if(savedSel.value) loadEncounter(savedSel.value); });
  listEl.addEventListener('click', e => {
    const row = e.target.closest('[data-enc-i]');
    if(!row) return;
    const m = filtered()[+row.dataset.encI];
    if(!m) return;
    const key = m.n || 'Монстр';
    const cur = selected.get(key) || { m, count: 0 };
    cur.count++;
    selected.set(key, cur);
    renderPicked();
  });
  pickedEl.addEventListener('click', e => {
    const inc = e.target.closest('[data-pick-inc]');
    const dec = e.target.closest('[data-pick-dec]');
    const del = e.target.closest('[data-pick-del]');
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
        battleParts.push(battleParticipantFromMonster(m, count > 1 ? i + 1 : 0, count));
        added++;
      }
    });
    saveBattle();
    if(typeof renderBattle === 'function') renderBattle();
    const place = terrainSel && terrainSel.value !== 'all'
      ? (terrainSel.value === 'any-plan' ? 'Иные планы' : terrainSel.value)
      : '';
    if(typeof setBattlePlace === 'function') setBattlePlace(place);
    closeModal(modal);
    if(typeof showTab === 'function') showTab('battle');
    toast(`Встреча добавлена: ${added}`);
  });
})();
