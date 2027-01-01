import { ShiraHtml } from '../core/00-html.js';
import { battleNextTurn, battleSorted, battleApplyHp, battleResolveEffect } from '../pages/13-battle.js';
import { renderStatusPalette, closeStatusPalette, paletteIsOpen } from '../pages/13-battle-palette.js';
import { battleParticipantActive, battleParticipantDown } from '../core/03-battle-model.js';
import { openPlayerScreen } from '../pages/13-battle-player.js';

/* Рабочий экран «За столом»: сцена вне боя и текущий ход в бою. */
(function(){
  const desk = document.getElementById('tableDesk');
  if(!desk) return;
  const tableBar = document.getElementById('tableBar');
  const esc = ShiraHtml.esc;
  const sceneCard = document.getElementById('tdSceneCard');
  const scenePos = document.getElementById('tdScenePos');
  const sceneSelect = document.getElementById('tdSceneSelect');
  const sceneBody = document.getElementById('tdSceneBody');
  const sceneLinks = document.getElementById('tdSceneLinks');
  const sceneToggle = document.getElementById('tdSceneToggle');
  const prevBtn = document.getElementById('tdPrev');
  const nextBtn = document.getElementById('tdNext');
  const battleCard = document.getElementById('tdBattleCard');
  const battleRound = document.getElementById('tdBattleRound');
  const battleNow = document.getElementById('tdBattleNow');
  const battleNextLine = document.getElementById('tdBattleNext');
  const remindersEl = document.getElementById('tdReminders');
  const targetSelect = document.getElementById('tdTarget');
  const targetInfo = document.getElementById('tdTargetInfo');
  const hpAmount = document.getElementById('tdHpAmount');
  const damageBtn = document.getElementById('tdDamageBtn');
  const healBtn = document.getElementById('tdHealBtn');
  const statusBtn = document.getElementById('tdStatusBtn');
  const resultEl = document.getElementById('tdBattleResult');
  const battleList = document.getElementById('tdBattleList');
  const battleNext = document.getElementById('tdNextTurn');
  const queueCount = document.getElementById('tdQueueCount');
  const openBattleBtn = document.getElementById('tdOpenBattle');
  const musicTitle = document.getElementById('tdMusicTitle');
  const musicPrev = document.getElementById('tdMusicPrev');
  const musicPlay = document.getElementById('tdMusicPlay');
  const musicNext = document.getElementById('tdMusicNext');
  const toolsBtn = document.getElementById('tdToolsBtn');
  const toolsPanel = document.getElementById('tdToolsPanel');
  const toolsClose = document.getElementById('tdToolsClose');
  const rulesPanel = document.getElementById('tdRulesPanel');
  const rulesSearch = document.getElementById('tdRulesSearch');
  const rulesList = document.getElementById('tdRulesList');
  const rulesClose = document.getElementById('tdRulesClose');
  let isOpen = false;
  let sceneSig = '';
  let battleSig = '';
  let musicSig = '';
  let musicLoaded = false;
  let selectedTargetId = '';
  let lastCurId = '';
  let lastResult = '';

  function openFull(tab){
    close();
    if(typeof showTab === 'function') showTab(tab);
    window.dispatchEvent(new CustomEvent('shirma:table-desk', { detail:{ open:false } }));
  }
  function closeToolsSheet(){
    if(toolsPanel) toolsPanel.hidden = true;
  }
  function emptyScene(message){
    scenePos.textContent = '';
    sceneSelect.innerHTML = '<option value="">Нет сцены</option>';
    sceneSelect.disabled = true;
    sceneBody.innerHTML = `<p class="td-empty">${esc(message)}</p>`;
    sceneLinks.innerHTML = '';
    prevBtn.disabled = true;
    nextBtn.disabled = true;
    sceneSig = 'empty:' + message;
  }
  function renderSceneLinks(links){
    const out = [];
    if(links.mapSceneId){
      const label = links.mapName || 'не найдена';
      out.push(`<button type="button" class="td-chip td-scene-map" data-td-map="${esc(links.mapSceneId)}"${links.mapName ? '' : ' disabled'}>Карта: ${esc(label)}</button>`);
    }else{
      out.push('<button type="button" class="td-chip td-scene-map" data-td-action="map" title="Открыть карту">Карта</button>');
    }
    if(links.preparedBattleId){
      const label = links.battleName || 'не найдено';
      out.push(`<button type="button" class="td-chip td-chip-battle" data-td-battle="${esc(links.preparedBattleId)}"${links.battleName ? '' : ' disabled'}>В бой: ${esc(label)}${links.battleName ? ' · ' + links.battleCount : ''}</button>`);
    }
    if(links.ambience){
      out.push(`<button type="button" class="td-chip" data-td-amb="${esc(links.ambience)}">${esc(links.ambienceName)}</button>`);
    }
    if(links.cast) out.push(`<span class="td-cast" title="${esc(links.cast)}">НПС: ${esc(links.cast)}</span>`);
    out.push('<button type="button" class="td-chip td-chip-start" data-td-start-battle title="Начать бой: подготовленное сражение или вкладка «Бой»">Начать бой</button>');
    sceneLinks.innerHTML = out.join('');
  }
  function refreshScene(){
    const run = window.ShiraRun;
    if(!run || typeof run.snapshot !== 'function'){ emptyScene('Ридер сцен недоступен.'); return; }
    if(typeof run.ensure === 'function') run.ensure();
    const snap = run.snapshot();
    if(!snap){ emptyScene('Нет активной сессии. Откройте вкладку «Сессии» и запустите игру.'); return; }
    const sig = snap.sessionId + '|' + snap.index + '|' + snap.title + '|' + snap.titles.join('\u0001') + '|' + snap.html +
      '|' + snap.links.mapSceneId + '|' + snap.links.preparedBattleId + '|' + snap.links.ambience + '|' + snap.links.cast;
    if(sig === sceneSig) return;
    sceneSig = sig;
    scenePos.textContent = `Сцена ${snap.index + 1} из ${snap.total}`;
    sceneSelect.disabled = !snap.total;
    sceneSelect.innerHTML = snap.titles.map((title, i) => `<option value="${i}">${esc(title || 'Без названия')}</option>`).join('');
    sceneSelect.value = String(snap.index);
    prevBtn.disabled = !snap.canPrev;
    nextBtn.disabled = !snap.canNext;
    sceneBody.innerHTML = snap.html || '<p class="td-empty">В этой сцене пока нет текста.</p>';
    renderSceneLinks(snap.links);
  }
  function hpText(p){
    if(p.hp === '' || p.hp == null) return '—';
    return String(p.hp) + '/' + String(p.hpMax != null && p.hpMax !== '' ? p.hpMax : p.hp);
  }
  function deathSummary(p){
    if(!p || p.side !== 'char' || !battleParticipantDown(p)) return '';
    const ok = Math.min(3, Math.max(0, +p.deathOk || 0));
    const fail = Math.min(3, Math.max(0, +p.deathFail || 0));
    if(fail >= 3) return 'Погиб';
    if(ok >= 3) return 'Стабилизирован';
    return `Спасбросок от смерти: ✕ ${fail}/3 · ✓ ${ok}/3`;
  }
  function nextBattleInfo(parts, curId){
    const active = parts.filter(battleParticipantActive);
    if(!active.length) return { next:null, wrap:false };
    const idx = active.findIndex(p => p.id === curId);
    if(idx < 0) return { next:active[0], wrap:false };
    const ni = (idx + 1) % active.length;
    return { next:active[ni], wrap: ni <= idx };
  }
  function setResult(text){
    lastResult = String(text || '');
    if(resultEl){
      resultEl.textContent = lastResult;
      resultEl.hidden = !lastResult;
    }
  }
  function refreshBattle(){
    let parts = [];
    try{ if(typeof battleParts !== 'undefined' && Array.isArray(battleParts)) parts = battleSorted(); }catch(e){ parts = []; }
    const round = (typeof battleTurn !== 'undefined' && battleTurn && battleTurn.round) || 1;
    const curId = (typeof battleTurn !== 'undefined' && battleTurn) ? battleTurn.turnId : null;
    const hasBattle = parts.length > 0;
    desk.dataset.battle = hasBattle ? '1' : '0';
    if(sceneCard) sceneCard.classList.toggle('collapsed', hasBattle);
    if(sceneToggle) sceneToggle.hidden = !hasBattle;
    if(!hasBattle){
      if(sceneCard && sceneCard.classList.contains('scene-open')){
        sceneCard.classList.remove('scene-open');
        if(sceneToggle){ sceneToggle.setAttribute('aria-expanded', 'false'); sceneToggle.textContent = 'Показать сцену'; }
      }
      if(battleCard) battleCard.hidden = true;
      battleSig = '';
      lastResult = '';
      return;
    }
    if(battleCard) battleCard.hidden = false;
    if(sceneCard && !sceneCard.classList.contains('scene-open') && sceneToggle){
      sceneToggle.setAttribute('aria-expanded', 'false');
      sceneToggle.textContent = 'Показать сцену';
    }
    if(curId !== lastCurId){
      lastCurId = curId || '';
      if(curId && parts.some(p => p.id === curId)) selectedTargetId = curId;
      else if(!parts.some(p => p.id === selectedTargetId)) selectedTargetId = parts[0].id;
    }
    if(!parts.some(p => p.id === selectedTargetId)) selectedTargetId = (curId && parts.some(p => p.id === curId)) ? curId : parts[0].id;
    const cur = parts.find(p => p.id === curId) || null;
    const nextInfo = nextBattleInfo(parts, curId);
    const sel = parts.find(p => p.id === selectedTargetId) || cur || parts[0];
    const sig = JSON.stringify([
      round, curId, selectedTargetId, lastResult,
      parts.map(p => [p.id, p.name, p.hp, p.hpMax, p.side, p.skipped ? 1 : 0, p.deathOk, p.deathFail,
        (p.statuses || []).join(','),
        (p.effects || []).map(e => [e.id, e.label, e.prompt ? 1 : 0, e.left, e.done ? 1 : 0].join('~')).join(';')])
    ]);
    if(sig === battleSig) return;
    battleSig = sig;

    battleRound.textContent = 'Раунд ' + round;
    if(queueCount) queueCount.textContent = '· ' + parts.length;
    const curStatuses = cur && Array.isArray(cur.statuses) && cur.statuses.length ? cur.statuses.join(', ') : '';
    const curEffects = cur && Array.isArray(cur.effects) && cur.effects.length ? cur.effects.map(e => e.label).join(', ') : '';
    const deathLine = cur ? deathSummary(cur) : '';
    battleNow.innerHTML = `<span class="td-now-label">${cur ? 'Сейчас ходит' : 'Ход не выбран'}</span>
      <div class="td-now-main"><b>${esc(cur ? cur.name : '—')}</b><span class="td-now-hp">${esc(cur ? hpText(cur) : '')}</span></div>
      ${cur ? `<div class="td-now-tags">${cur.side === 'char' ? 'ПК' : 'Противник'}${curStatuses ? ' · ' + esc(curStatuses) : ''}${curEffects ? ' · Эффекты: ' + esc(curEffects) : ''}${deathLine ? ' · ' + esc(deathLine) : ''}</div>` : ''}`;

    const remRows = [];
    parts.forEach(p => (p.effects || []).forEach(e => {
      if(!e.prompt) return;
      remRows.push(`<div class="td-reminder" data-td-eff-id="${esc(e.id)}" data-td-bid="${esc(p.id)}">
        <span><b>${esc(p.name)}</b>: ${esc(e.label)}</span>
        <span class="td-rem-btns">
          <button type="button" data-td-eff-keep="${esc(e.id)}" data-bid="${esc(p.id)}">Оставить</button>
          <button type="button" data-td-eff-remove="${esc(e.id)}" data-bid="${esc(p.id)}">Снять эффект</button>
        </span>
      </div>`);
    }));
    if(remindersEl){
      remindersEl.hidden = !remRows.length;
      remindersEl.innerHTML = remRows.join('');
    }
    if(battleNextLine){
      battleNextLine.textContent = nextInfo.next
        ? `Следующий: ${nextInfo.next.name}${nextInfo.wrap ? ' · новый раунд' : ''}`
        : 'В очереди нет активных участников';
    }
    if(targetSelect){
      targetSelect.innerHTML = parts.map(p => `<option value="${esc(p.id)}">${esc(p.name)} — ${esc(hpText(p))}${p.id === curId ? ' · ход' : ''}${p.skipped ? ' · вне очереди' : ''}</option>`).join('');
      targetSelect.value = selectedTargetId;
    }
    if(targetInfo && sel){
      const tStatuses = Array.isArray(sel.statuses) && sel.statuses.length ? ' · ' + sel.statuses.join(', ') : '';
      const tEffects = Array.isArray(sel.effects) && sel.effects.length ? ' · Эффекты: ' + sel.effects.map(e => e.label).join(', ') : '';
      targetInfo.textContent = `Цель: ${sel.name} · ХП ${hpText(sel)}${sel.skipped ? ' · вне очереди' : ''}${tStatuses}${tEffects}`;
    }
    if(resultEl){
      resultEl.textContent = lastResult;
      resultEl.hidden = !lastResult;
    }
    if(battleList){
      battleList.innerHTML = parts.map(p => {
        const down = battleParticipantDown(p);
        const statuses = Array.isArray(p.statuses) && p.statuses.length ? ' · ' + p.statuses.slice(0, 3).join(', ') : '';
        const fx = Array.isArray(p.effects) && p.effects.length ? ' · Эффекты: ' + p.effects.slice(0, 2).map(e => e.label).join(', ') : '';
        return `<button type="button" class="td-b-row${p.id === curId ? ' cur' : ''}${down ? ' down' : ''}${p.side === 'opp' ? ' opp' : ''}${p.id === selectedTargetId ? ' picked' : ''}${p.skipped ? ' skipped' : ''}" data-td-bid="${esc(p.id)}">
          <span class="td-b-name">${esc(p.name)}</span>
          <span class="td-b-meta">${p.side === 'char' ? 'ПК' : 'Противник'}${p.skipped ? ' · вне очереди' : ''}${esc(statuses)}${esc(fx)}</span>
          <b class="td-b-hp${down ? ' dmg' : ''}">${esc(hpText(p))}</b>
        </button>`;
      }).join('');
    }
    if(battleNext) battleNext.disabled = !parts.length || !parts.some(battleParticipantActive);
  }
  function refreshMusic(){
    if(!musicLoaded){
      musicLoaded = true;
      try{ if(window.ShiraMusic && typeof window.ShiraMusic.ensure === 'function') window.ShiraMusic.ensure(); }catch(e){}
    }
    const hiddenTitle = document.getElementById('mbTitleText');
    const title = hiddenTitle ? hiddenTitle.textContent.trim() : '';
    const audio = document.getElementById('musicAudio');
    const playing = !!(audio && audio.src && !audio.paused);
    const sig = (title || 'Нет треков') + '|' + (playing ? 'on' : 'off');
    if(sig === musicSig) return;
    musicSig = sig;
    if(musicTitle){
      musicTitle.textContent = title || 'Нет треков';
      musicTitle.title = title || 'Нет треков';
    }
    if(musicPlay) musicPlay.textContent = playing ? '❚❚' : '▶';
  }
  function refreshAll(){
    refreshScene();
    refreshBattle();
    refreshMusic();
  }
  function renderRules(){
    if(!rulesList) return;
    const data = Array.isArray(window.RULES_DATA) ? window.RULES_DATA : [];
    const q = String(rulesSearch && rulesSearch.value || '').trim().toLowerCase().replace(/ё/g, 'е');
    const rows = data.filter(r => {
      if(!r) return false;
      if(!q) return true;
      return ((r.title || '') + ' ' + (r.short || '') + ' ' + (r.body || '')).toLowerCase().replace(/ё/g, 'е').includes(q);
    });
    if(!rows.length){
      rulesList.innerHTML = '<p class="td-empty">Ничего не найдено.</p>';
      return;
    }
    rulesList.innerHTML = rows.slice(0, 100).map(r => `<details class="td-rule">
      <summary>${esc(r.title || 'Правило')}</summary>
      <div class="td-rule-body">${esc(r.body || r.short || '')}</div>
    </details>`).join('');
  }
  function openRulesSheet(){
    if(!rulesPanel) return;
    renderRules();
    rulesPanel.hidden = false;
    setTimeout(() => { try{ rulesSearch?.focus(); }catch(e){} }, 20);
  }
  function closeRulesSheet(){
    if(rulesPanel) rulesPanel.hidden = true;
  }
  function applyQuickHp(kind){
    const id = (targetSelect && targetSelect.value) || selectedTargetId;
    if(!id){ setResult('Сначала выберите участника'); return; }
    const amount = Math.max(0, Math.round(+((hpAmount && hpAmount.value) || 0)));
    if(!amount){
      setResult('Укажите количество ХП');
      try{ hpAmount?.focus(); }catch(e){}
      return;
    }
    if(typeof battleSelId !== 'undefined') battleSelId = id;
    selectedTargetId = id;
    const ok = battleApplyHp(id, kind === 'heal' ? amount : -amount);
    if(hpAmount) hpAmount.value = '';
    if(ok){
      const recent = (typeof battleLog !== 'undefined' && Array.isArray(battleLog) && battleLog[0] && battleLog[0].text) || '';
      lastResult = recent || (kind === 'heal' ? `+${amount} ХП` : `−${amount} ХП`);
    }else{
      lastResult = 'ХП не изменились';
    }
    refreshBattle();
  }
  function handleActionClick(e){
    const btn = e.target.closest ? e.target.closest('[data-td-action]') : null;
    if(!btn) return;
    const action = btn.dataset.tdAction;
    if(!action) return;
    e.preventDefault();
    e.stopPropagation();
    if(action === 'dice'){ closeToolsSheet(); document.getElementById('diceTrayToggle')?.click(); return; }
    if(action === 'rules'){ closeToolsSheet(); openRulesSheet(); return; }
    if(action === 'search'){
      closeToolsSheet();
      if(window.ShiraPalette && typeof window.ShiraPalette.open === 'function') window.ShiraPalette.open();
      else document.getElementById('btnPalette')?.click();
      return;
    }
    if(action === 'map'){ closeToolsSheet(); openFull('map'); return; }
    if(action === 'escape'){
      closeToolsSheet();
      if(typeof window.openEscapePanel === 'function') window.openEscapePanel();
      return;
    }
    if(action === 'improv'){
      closeToolsSheet();
      if(typeof window.openImprov === 'function') window.openImprov();
      else if(typeof window.openGenerators === 'function') window.openGenerators();
      return;
    }
    if(action === 'timer'){ closeToolsSheet(); document.getElementById('btnGameTimer')?.click(); return; }
    if(action === 'player'){ closeToolsSheet(); if(typeof openPlayerScreen === 'function') openPlayerScreen(); return; }
    if(action === 'sessions'){ closeToolsSheet(); openFull('sessions'); }
  }
  async function loadSessionData(){
    try{ if(typeof ensureSessions === 'function') await ensureSessions(); }catch(e){}
    if(!isOpen) return;
    try{ if(window.ShiraRun && typeof window.ShiraRun.ensure === 'function') window.ShiraRun.ensure(); }catch(e){}
    refreshAll();
  }
  function open(){
    if(!desk) return;
    isOpen = true;
    desk.hidden = false;
    document.body.classList.add('table-desk-on');
    sceneSig = '';
    battleSig = '';
    closeToolsSheet();
    closeRulesSheet();
    refreshAll();
    loadSessionData();
    window.dispatchEvent(new CustomEvent('shirma:table-desk', { detail:{ open:true } }));
  }
  function close(){
    if(!isOpen) return;
    isOpen = false;
    desk.hidden = true;
    closeToolsSheet();
    closeRulesSheet();
    try{ closeStatusPalette(); }catch(e){}
    document.body.classList.remove('table-desk-on');
    window.dispatchEvent(new CustomEvent('shirma:table-desk', { detail:{ open:false } }));
  }

  sceneSelect.addEventListener('change', () => {
    if(window.ShiraRun && typeof window.ShiraRun.jump === 'function') window.ShiraRun.jump(Number(sceneSelect.value));
  });
  prevBtn.addEventListener('click', () => { if(window.ShiraRun) window.ShiraRun.prev(); });
  nextBtn.addEventListener('click', () => { if(window.ShiraRun) window.ShiraRun.next(); });
  sceneToggle?.addEventListener('click', () => {
    if(!sceneCard) return;
    const open = sceneCard.classList.toggle('scene-open');
    sceneToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    sceneToggle.textContent = open ? 'Свернуть сцену' : 'Показать сцену';
  });
  sceneLinks.addEventListener('click', e => {
    const mapBtn = e.target.closest('[data-td-map]');
    if(mapBtn){
      const ok = typeof window.applyMapScene === 'function' && window.applyMapScene(mapBtn.dataset.tdMap, { quiet:true, battle:false });
      if(typeof toast === 'function') toast(ok ? 'Карта сцены переключена' : 'Карта сцены не найдена');
      return;
    }
    const battleBtn = e.target.closest('[data-td-battle]');
    if(battleBtn){
      if(window.ShiraPreparedBattles && typeof window.ShiraPreparedBattles.start === 'function') window.ShiraPreparedBattles.start(battleBtn.dataset.tdBattle);
      return;
    }
    const startBtn = e.target.closest('[data-td-start-battle]');
    if(startBtn){
      let hasPrepared = false;
      try{ hasPrepared = !!(window.ShiraPreparedBattles && typeof window.ShiraPreparedBattles.list === 'function' && window.ShiraPreparedBattles.list().length); }catch(err){}
      if(hasPrepared){ document.getElementById('battlePreparedBtn')?.click(); }
      else openFull('battle');
      return;
    }
    const ambBtn = e.target.closest('[data-td-amb]');
    if(ambBtn){
      const ok = window.ShiraAmbience && typeof window.ShiraAmbience.applyPreset === 'function' && window.ShiraAmbience.applyPreset(ambBtn.dataset.tdAmb);
      if(!ok && typeof toast === 'function') toast('Атмосфера недоступна');
    }
  });
  battleNext.addEventListener('click', () => {
    const has = (typeof battleParts !== 'undefined' && Array.isArray(battleParts) && battleParts.length);
    if(!has){ if(typeof toast === 'function') toast('В бою пока никого нет'); return; }
    lastResult = '';
    try{ battleNextTurn(); }catch(e){}
    refreshBattle();
  });
  openBattleBtn.addEventListener('click', () => openFull('battle'));
  battleList.addEventListener('click', e => {
    const row = e.target.closest('.td-b-row[data-td-bid]');
    if(!row) return;
    selectedTargetId = row.dataset.tdBid;
    if(typeof battleSelId !== 'undefined') battleSelId = selectedTargetId;
    lastResult = '';
    refreshBattle();
  });
  targetSelect?.addEventListener('change', () => {
    selectedTargetId = targetSelect.value;
    if(typeof battleSelId !== 'undefined') battleSelId = selectedTargetId;
    lastResult = '';
    refreshBattle();
  });
  damageBtn?.addEventListener('click', () => applyQuickHp('damage'));
  healBtn?.addEventListener('click', () => applyQuickHp('heal'));
  hpAmount?.addEventListener('keydown', e => {
    if(e.key === 'Enter'){ e.preventDefault(); applyQuickHp('damage'); }
  });
  statusBtn?.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    closeToolsSheet();
    const id = (targetSelect && targetSelect.value) || selectedTargetId;
    if(!id){ setResult('Сначала выберите участника'); return; }
    if(typeof battleSelId !== 'undefined') battleSelId = id;
    renderStatusPalette(id, statusBtn);
  });
  remindersEl?.addEventListener('click', e => {
    const keep = e.target.closest('[data-td-eff-keep]');
    const remove = e.target.closest('[data-td-eff-remove]');
    if(!keep && !remove) return;
    const btn = keep || remove;
    const bid = btn.dataset.bid;
    const eid = keep ? btn.dataset.tdEffKeep : btn.dataset.tdEffRemove;
    battleResolveEffect(bid, eid, !!remove);
    refreshBattle();
  });
  toolsBtn?.addEventListener('click', () => {
    if(!toolsPanel) return;
    toolsPanel.hidden = !toolsPanel.hidden;
  });
  toolsClose?.addEventListener('click', closeToolsSheet);
  toolsPanel?.addEventListener('click', e => { if(e.target === toolsPanel) closeToolsSheet(); });
  tableBar?.addEventListener('click', handleActionClick);
  desk.addEventListener('click', handleActionClick);
  musicPrev.addEventListener('click', () => document.getElementById('mbPrev')?.click());
  musicPlay.addEventListener('click', () => document.getElementById('mbPlay')?.click());
  musicNext.addEventListener('click', () => document.getElementById('mbNext')?.click());
  rulesSearch?.addEventListener('input', renderRules);
  rulesClose?.addEventListener('click', closeRulesSheet);
  rulesPanel?.addEventListener('click', e => { if(e.target === rulesPanel) closeRulesSheet(); });
  document.addEventListener('keydown', e => {
    if(e.key !== 'Escape') return;
    if(paletteIsOpen()){ e.preventDefault(); closeStatusPalette(); return; }
    if(toolsPanel && !toolsPanel.hidden){ e.preventDefault(); closeToolsSheet(); return; }
    if(rulesPanel && !rulesPanel.hidden){ e.preventDefault(); closeRulesSheet(); }
  });
  window.addEventListener('shirma:run-changed', () => { if(isOpen) refreshScene(); });
  setInterval(() => { if(isOpen) refreshAll(); }, 800);
  window.ShiraTableDesk = { open, close, isOpen: () => isOpen, refresh: refreshAll };
  if(document.body.classList.contains('table-mode')) open();
})();
