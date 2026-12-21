import { crNumber, encounterBudget, encounterMultiplier, habitatMatches, xpForCr, buildEncounter, ruPlural } from '../core/02-rules.js';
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
  const meter = document.getElementById('encMeter');
  const meterFill = document.getElementById('encMeterFill');
  const addBtn = document.getElementById('encounterToBattle');
  const savedSel = document.getElementById('encSaved');
  const savedHint = document.getElementById('encSavedHint');
  const SAVED_KEY = 'shirma_encounters_v1';
  let saved = [];
  let all = [];
  let selected = new Map();
  let loaded = false;
  let partyAnOpen = false;
  function partyLevel(){ return Math.max(1, Math.min(20, +document.getElementById('encLevel').value || 5)); }
  function partySize(){ return Math.max(1, Math.min(8, +document.getElementById('encSize').value || 4)); }
  const DIFF_OPTS = {
    '2024': [['low','Низкая'],['moderate','Умеренная'],['high','Высокая']],
    '2014': [['easy','Легко'],['medium','Средне'],['hard','Сложно'],['deadly','Смертельно']]
  };
  function edition(){
    const sel = document.getElementById('encEdition');
    return sel && sel.value === '2014' ? '2014' : '2024';
  }
  function setDiffOptions(ed, keep){
    const diff = document.getElementById('encDiff');
    if(!diff) return;
    const opts = DIFF_OPTS[ed] || DIFF_OPTS['2024'];
    const cur = keep != null ? keep : diff.value;
    diff.innerHTML = opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
    diff.value = opts.some(([v]) => v === cur) ? cur : (ed === '2014' ? 'medium' : 'moderate');
  }
  function budget(){
    return encounterBudget(partyLevel(), partySize(), document.getElementById('encDiff').value, edition());
  }
  function updateBudget(){
    const el = document.getElementById('encBudget');
    if(el) el.textContent = `Бюджет: ${budget()} XP · редакция ${edition()}`;
  }
  const ABIL = ['Сила','Ловкость','Телосложение','Интеллект','Мудрость','Харизма'];
  const SKILLS = ['Акробатика','Атлетика','Аркана','Анализ','Внимательность','Выживание','Запугивание','История','Ловкость рук','Медицина','Обман','Природа','Проницательность','Религия','Скрытность','Убеждение','Выступление','Уход за животными'];
  function pcInfo(b){
    const props = b.props || {};
    const stats = Array.isArray(b.stats) && b.stats.length >= 6 ? b.stats : [10,10,10,10,10,10];
    const text = String(b.text || '');
    const cls = String(props['Класс'] || '');
    const lvlFromCls = (cls.match(/(\d+)\s*$/) || [])[1];
    const level = Math.max(1, Math.min(20, +String(props['Уровень'] || props['Ур.'] || lvlFromCls || partyLevel()) || partyLevel()));
    const pbRaw = parseInt(String(props['БМ'] || '').replace('−', '-'), 10);
    const pb = isNaN(pbRaw) ? 2 + Math.floor((level - 1) / 4) : pbRaw;
    const saveLine = (text.match(/Спасброски\s*:\s*([^\n]*)/i) || [])[1] || '';
    const skillLine = (text.match(/Навыки\s*:\s*([^\n]*)/i) || [])[1] || '';
    const profSaves = saveLine.split(/[,;]/).map(x => x.trim().toLowerCase()).filter(Boolean);
    const saves = stats.slice(0, 6).map((v, i) => {
      const mod = Math.floor((+v - 10) / 2);
      const prof = profSaves.includes(ABIL[i].toLowerCase());
      return { mod, prof, bonus: mod + (prof ? pb : 0) };
    });
    const skills = skillLine.split(/[,;]/).map(x => x.trim()).filter(Boolean);
    return { name: b.title || 'Без имени', level, pb, saves, skills, hasSaves: profSaves.length > 0, meta: [cls, props['Раса']].filter(Boolean).join(', ') };
  }
  function partyFromBattle(){
    const all = Array.isArray(blocks) ? blocks : [];
    const parts = (typeof battleParts !== 'undefined' && Array.isArray(battleParts)) ? battleParts : [];
    const seen = new Set();
    const out = [];
    parts.filter(p => p && p.side === 'char').forEach(p => {
      const src = String(p.srcId || '');
      const byId = src ? all.find(b => b && b.id === src) : null;
      const name = String(p.name || '').trim();
      const b = byId || (name ? all.find(x => x && x.type === 'pc' && String(x.title || '').trim() === name) : null);
      if(!b || seen.has(b)) return;
      seen.add(b);
      out.push(Object.assign(pcInfo(b), { name: String(p.name || b.title || 'Без имени') }));
    });
    return out;
  }
  function renderPartyAnalysis(){
    const el = document.getElementById('encPartyAnalysis');
    if(!el) return;
    const pcs = partyFromBattle();
    if(!pcs.length){
      el.innerHTML = '<div class="party-an-title">Анализ партии</div><div class="party-an-empty">В бой не добавлены персонажи — добавьте героев в бой, и здесь появятся их слабые спасброски и пробелы в навыках.</div>';
      return;
    }
    const n = pcs.length;
    const bySave = ABIL.map((name, i) => {
      const vals = pcs.map(p => p.saves[i].bonus);
      const avg = vals.reduce((a, b) => a + b, 0) / n;
      return { i, name, avg, weak: pcs.filter((p, k) => p.saves[i].bonus <= 0).map(p => p.name), noProf: pcs.filter(p => !p.saves[i].prof).map(p => p.name), prof: pcs.filter(p => p.saves[i].prof).length };
    });
    const rank = bySave.slice().sort((a, b) => a.avg - b.avg || a.noProf.length - b.noProf.length);
    const weakSaves = rank.slice(0, 2);
    const known = pcs.flatMap(p => p.skills);
    const knownLower = known.map(x => x.toLowerCase());
    const missing = SKILLS.filter(sk => !knownLower.some(k => k === sk.toLowerCase() || k.includes(sk.toLowerCase())));
    const covered = SKILLS.length - missing.length;
    const pcRows = pcs.map(p => {
      const order = p.saves.map((sv, i) => ({ i, bonus: sv.bonus, prof: sv.prof })).sort((a, b) => a.bonus - b.bonus);
      const worst = order[0], best = order[order.length - 1];
      return `<li><b>${escapeHtml(p.name)}</b>${p.meta ? ` <span>${escapeHtml(p.meta)}</span>` : ''} · БМ +${p.pb}
        <span class="party-an-save">слабее: ${ABIL[worst.i]} ${signed(worst.bonus)}${worst.prof ? ' (влад.)' : ''} · сильнее: ${ABIL[best.i]} ${signed(best.bonus)}</span>
        ${p.hasSaves ? '' : ' <em>спасброски не указаны — считаю только модификатор</em>'}</li>`;
    }).join('');
    const weakSum = weakSaves.map(w => `${w.name} ${signed(Math.round(w.avg * 10) / 10)}`).join(', ');
    el.innerHTML = `<details class="party-an-details"${partyAnOpen ? ' open' : ''}>
      <summary class="party-an-summary">
        <span class="party-an-title">Анализ партии <span>${n} ${ruPlural(n, 'герой', 'героя', 'героев')}</span></span>
        <span class="party-an-sum">Слабые спасброски: ${weakSum} · Навыки: ${covered} из ${SKILLS.length}</span>
        <span class="party-an-caret" aria-hidden="true">▸</span>
      </summary>
      <div class="party-an-body">
      <div class="party-an-grid">
        <div class="party-an-col">
          <b>Уязвимые спасброски</b>
          ${weakSaves.map(w => `<div class="party-an-line"><span class="party-an-tag">${w.name} ${signed(Math.round(w.avg * 10) / 10)}</span>
            владение у ${w.prof} из ${n}${w.noProf.length ? ` · без владения: ${escapeHtml(w.noProf.slice(0, 5).join(', '))}${w.noProf.length > 5 ? '…' : ''}` : ''}${w.weak.length ? ` · ≤ 0: ${escapeHtml(w.weak.join(', '))}` : ''}</div>`).join('')}
        </div>
        <div class="party-an-col">
          <b>Навыки</b>
          <div class="party-an-line">Покрыто партией: <span class="party-an-tag">${covered} из ${SKILLS.length}</span></div>
          ${missing.length ? `<div class="party-an-line">Ни у кого нет: ${escapeHtml(missing.join(', '))}</div>` : '<div class="party-an-line ok">Все ключевые навыки у кого-то есть.</div>'}
        </div>
      </div>
      <ul class="party-an-list">${pcRows}</ul>
      </div>
    </details>`;
  }
  function fillParty(){
    const lvl = document.getElementById('encLevel');
    const size = document.getElementById('encSize');
    if(lvl && !lvl.options.length) lvl.innerHTML = ShiraHtml.html`${Array.from({length:20},(_,i)=>ShiraHtml.html`<option value="${i+1}"${i+1===5?' selected':''}>${i+1}</option>`)}`;
    if(size && !size.options.length) size.innerHTML = ShiraHtml.html`${Array.from({length:8},(_,i)=>ShiraHtml.html`<option value="${i+1}"${i+1===4?' selected':''}>${i+1}</option>`)}`;
    const edSel = document.getElementById('encEdition');
    if(edSel && !edSel.dataset.init){
      edSel.dataset.init = '1';
      edSel.value = ShiraStore.text('shirma_enc_edition') === '2014' ? '2014' : '2024';
    }
    setDiffOptions(edition());
    updateBudget();
    renderPartyAnalysis();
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
      pickedEl.innerHTML = '<div class="lib-empty">Пока пусто. Нажмите «Подобрать» или кликните по монстру в списке слева.</div>';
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
  function terrainLabel(v){
    if(!v || v === 'all') return 'Любая местность';
    if(v === 'any-plan') return 'Иные планы';
    return v;
  }
  function diffLabel(v){
    return ({ low:'Низкая', moderate:'Умеренная', high:'Высокая', easy:'Легко', medium:'Средне', hard:'Сложно', deadly:'Смертельно' })[v] || 'Умеренная';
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
    const def = `${terrainLabel(terrainSel ? terrainSel.value : 'all')} · ${partyLevel()} ур. · ${diffLabel(document.getElementById('encDiff').value)} · ${edition()}`;
    uiPrompt('Название встречи:', def).then(name => {
      if(name === null) return;
      const picks = Array.from(selected.values()).map(it => ({ name: it.m.n, count: it.count }));
      const rec = {
        id: (typeof uniq === 'function' ? uniq() : 'e' + Date.now()),
        name: String(name || '').trim().slice(0, 80) || def,
        terrain: terrainSel ? terrainSel.value : 'all',
        level: partyLevel(), size: partySize(),
        diff: document.getElementById('encDiff').value || 'moderate',
        edition: edition(),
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
    if(lvl) lvl.value = String(Math.max(1, Math.min(20, +rec.level || 5)));
    if(size) size.value = String(Math.max(1, Math.min(8, +rec.size || 4)));
    const recEd = rec.edition === '2024' ? '2024' : '2014';
    const edSel = document.getElementById('encEdition');
    if(edSel) edSel.value = recEd;
    setDiffOptions(recEd, ['low','moderate','high','easy','medium','hard','deadly'].includes(rec.diff) ? rec.diff : null);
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
      diff: document.getElementById('encDiff').value,
      edition: edition(),
      terrain, random: Math.random
    });
    selected = new Map();
    result.picks.forEach(it => selected.set(it.m.n || 'Монстр', { m: it.m, count: it.count }));
    renderPicked();
    if(pickedEl){
      pickedEl.classList.remove('enc-flash');
      void pickedEl.offsetWidth;
      pickedEl.classList.add('enc-flash');
    }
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
    renderPartyAnalysis();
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
    toast(`Встреча добавлена: ${added}`, { action:{ label:'Отменить', onClick:()=>{ if(typeof battleUndo === 'function') battleUndo(); } } });
  });
})();
