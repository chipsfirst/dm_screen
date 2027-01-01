import { ShiraHtml } from '../core/00-html.js';
import { battleNextTurn, battleSorted } from '../pages/13-battle.js';
import { openPlayerScreen } from '../pages/13-battle-player.js';

/* Компактный рабочий экран «За столом»: текущая сцена, активный бой и быстрые действия. */
(function(){
  const desk = document.getElementById('tableDesk');
  if(!desk) return;
  const esc = ShiraHtml.esc;
  const scenePos = document.getElementById('tdScenePos');
  const sceneSelect = document.getElementById('tdSceneSelect');
  const sceneBody = document.getElementById('tdSceneBody');
  const sceneLinks = document.getElementById('tdSceneLinks');
  const prevBtn = document.getElementById('tdPrev');
  const nextBtn = document.getElementById('tdNext');
  const battleRound = document.getElementById('tdBattleRound');
  const battleNow = document.getElementById('tdBattleNow');
  const battleList = document.getElementById('tdBattleList');
  const battleNext = document.getElementById('tdNextTurn');
  const openBattleBtn = document.getElementById('tdOpenBattle');
  const musicTitle = document.getElementById('tdMusicTitle');
  const musicPrev = document.getElementById('tdMusicPrev');
  const musicPlay = document.getElementById('tdMusicPlay');
  const musicNext = document.getElementById('tdMusicNext');
  const actionsCard = desk.querySelector('.td-actions');
  const rulesPanel = document.getElementById('tdRulesPanel');
  const rulesSearch = document.getElementById('tdRulesSearch');
  const rulesList = document.getElementById('tdRulesList');
  const rulesClose = document.getElementById('tdRulesClose');
  let isOpen = false;
  let sceneSig = '';
  let battleSig = '';
  let musicSig = '';
  let musicLoaded = false;

  function openFull(tab){
    close();
    if(typeof showTab === 'function') showTab(tab);
    window.dispatchEvent(new CustomEvent('shirma:table-desk', { detail:{ open:false } }));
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
      out.push(`<button type="button" class="td-chip" data-td-map="${esc(links.mapSceneId)}"${links.mapName ? '' : ' disabled'}>Карта: ${esc(label)}</button>`);
    }
    if(links.preparedBattleId){
      const label = links.battleName || 'не найдено';
      out.push(`<button type="button" class="td-chip td-chip-battle" data-td-battle="${esc(links.preparedBattleId)}"${links.battleName ? '' : ' disabled'}>В бой: ${esc(label)}${links.battleName ? ' · ' + links.battleCount : ''}</button>`);
    }
    if(links.ambience){
      out.push(`<button type="button" class="td-chip" data-td-amb="${esc(links.ambience)}">${esc(links.ambienceName)}</button>`);
    }
    if(links.cast) out.push(`<span class="td-cast" title="${esc(links.cast)}">НПС: ${esc(links.cast)}</span>`);
    sceneLinks.innerHTML = out.length ? out.join('') : '<span class="td-empty-inline">Сцена без привязок</span>';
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
  function refreshBattle(){
    let parts = [];
    try{ if(typeof battleParts !== 'undefined' && Array.isArray(battleParts)) parts = battleSorted(); }catch(e){ parts = []; }
    const round = (typeof battleTurn !== 'undefined' && battleTurn && battleTurn.round) || 1;
    const curId = (typeof battleTurn !== 'undefined' && battleTurn) ? battleTurn.turnId : null;
    const sig = parts.map(p => [p.id, p.name, p.hp, p.hpMax, p.side, p.id === curId ? 1 : 0, (p.statuses || []).join(',')].join('|')).join(';') + '#' + round;
    if(sig === battleSig) return;
    battleSig = sig;
    if(!parts.length){
      battleRound.textContent = '';
      battleNow.innerHTML = '';
      battleList.innerHTML = '<div class="td-empty td-empty-battle">Бой не начат. Подготовьте сражение или добавьте участников на вкладке «Бой».<br><button type="button" class="td-inline-btn" data-td-open-prepared>Подготовленные сражения</button></div>';
      battleNext.disabled = true;
      return;
    }
    const cur = parts.find(p => p.id === curId);
    battleRound.textContent = 'Раунд ' + round;
    battleNow.innerHTML = `<span class="td-now-label">${cur ? 'Сейчас ходит' : 'Ход не выбран'}</span><b>${esc(cur ? cur.name : '—')}</b>`;
    battleList.innerHTML = parts.map(p => {
      const down = p.hp !== '' && p.hp != null && +p.hp <= 0;
      const statuses = Array.isArray(p.statuses) && p.statuses.length ? ' · ' + p.statuses.slice(0, 3).join(', ') : '';
      return `<div class="td-b-row${p.id === curId ? ' cur' : ''}${down ? ' down' : ''}${p.side === 'opp' ? ' opp' : ''}">
        <span class="td-b-name">${esc(p.name)}</span>
        <span class="td-b-meta">${p.side === 'char' ? 'ПК' : 'Противник'}${esc(statuses)}</span>
        <b class="td-b-hp${down ? ' dmg' : ''}">${esc(hpText(p))}</b>
      </div>`;
    }).join('');
    battleNext.disabled = false;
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
    musicTitle.textContent = title || 'Нет треков';
    musicPlay.textContent = playing ? '❚❚' : '▶';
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
    refreshAll();
    loadSessionData();
    window.dispatchEvent(new CustomEvent('shirma:table-desk', { detail:{ open:true } }));
  }
  function close(){
    if(!isOpen) return;
    isOpen = false;
    desk.hidden = true;
    document.body.classList.remove('table-desk-on');
    window.dispatchEvent(new CustomEvent('shirma:table-desk', { detail:{ open:false } }));
  }

  sceneSelect.addEventListener('change', () => {
    if(window.ShiraRun && typeof window.ShiraRun.jump === 'function') window.ShiraRun.jump(Number(sceneSelect.value));
  });
  prevBtn.addEventListener('click', () => { if(window.ShiraRun) window.ShiraRun.prev(); });
  nextBtn.addEventListener('click', () => { if(window.ShiraRun) window.ShiraRun.next(); });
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
    const ambBtn = e.target.closest('[data-td-amb]');
    if(ambBtn){
      const ok = window.ShiraAmbience && typeof window.ShiraAmbience.applyPreset === 'function' && window.ShiraAmbience.applyPreset(ambBtn.dataset.tdAmb);
      if(!ok && typeof toast === 'function') toast('Атмосфера недоступна');
    }
  });
  battleNext.addEventListener('click', () => {
    const has = (typeof battleParts !== 'undefined' && Array.isArray(battleParts) && battleParts.length);
    if(!has){ if(typeof toast === 'function') toast('В бою пока никого нет'); return; }
    try{ battleNextTurn(); }catch(e){}
    refreshBattle();
  });
  openBattleBtn.addEventListener('click', () => openFull('battle'));
  battleList.addEventListener('click', e => {
    if(e.target.closest('[data-td-open-prepared]')) document.getElementById('battlePreparedBtn')?.click();
  });
  musicPrev.addEventListener('click', () => document.getElementById('mbPrev')?.click());
  musicPlay.addEventListener('click', () => document.getElementById('mbPlay')?.click());
  musicNext.addEventListener('click', () => document.getElementById('mbNext')?.click());
  actionsCard?.addEventListener('click', e => {
    const btn = e.target.closest('[data-td-action]');
    if(!btn) return;
    const action = btn.dataset.tdAction;
    if(action === 'dice'){ e.stopPropagation(); document.getElementById('diceTrayToggle')?.click(); return; }
    if(action === 'rules'){ openRulesSheet(); return; }
    if(action === 'search'){
      if(window.ShiraPalette && typeof window.ShiraPalette.open === 'function') window.ShiraPalette.open();
      else document.getElementById('btnPalette')?.click();
      return;
    }
    if(action === 'map'){ openFull('map'); return; }
    if(action === 'escape'){
      if(typeof window.openEscapePanel === 'function') window.openEscapePanel();
      return;
    }
    if(action === 'improv'){
      if(typeof window.openImprov === 'function') window.openImprov();
      else if(typeof window.openGenerators === 'function') window.openGenerators();
      return;
    }
    if(action === 'timer'){ document.getElementById('btnGameTimer')?.click(); return; }
    if(action === 'player'){ if(typeof openPlayerScreen === 'function') openPlayerScreen(); return; }
    if(action === 'sessions') openFull('sessions');
  });
  rulesSearch?.addEventListener('input', renderRules);
  rulesClose?.addEventListener('click', closeRulesSheet);
  rulesPanel?.addEventListener('click', e => { if(e.target === rulesPanel) closeRulesSheet(); });
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape' && rulesPanel && !rulesPanel.hidden){ e.preventDefault(); closeRulesSheet(); }
  });
  window.addEventListener('shirma:run-changed', () => { if(isOpen) refreshScene(); });
  setInterval(() => { if(isOpen) refreshAll(); }, 800);
  window.ShiraTableDesk = { open, close, isOpen: () => isOpen, refresh: refreshAll };
  if(document.body.classList.contains('table-mode')) open();
})();
