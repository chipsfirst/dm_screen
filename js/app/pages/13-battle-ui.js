import { bindBattlePlan } from './13-battle-plan.js';
import { addTokensFromBattle } from '../media/10-map-token.js';
import { commitBattlePlan, battleUndo, battleUndoTurn, battleUndoReset, renderBattlePlace, setBattlePlace, loadBattleTurn, saveBattleTurn, saveBattleLog, loadBattleLog, battleLogPush, loadBattleNote, saveBattleNote, renderBattleLog, loadBattle, saveBattle, battleRollInit, battleInitRollOne, battleSummary, renderBattle, updateBattlePickBtn, battleRoll, statBlockOf, openStatBlock, closeStatBlock, battleNextTurn, battleToggleSkip, battleReturnToQueue, battleDeathSave, battleResolveEffect, applyBattleDamage, battleApplyHp, battleDamagePicked, ensureHpMax, refreshBattleState, addBlockToBattle, battleAdd, battlePicked, toggleStatus, renderStatusPalette, closeStatusPalette, paletteIsOpen, dropConcentrationIfDown, battleLairUse, battleLairSet, clearBattleLair, loadBattleLair, useBattleCounter } from './13-battle.js';
import { bindBattleKeyboard } from './13-battle-keys.js';
import { battleSorted } from './13-battle-view.js';
import { battleInitModifier } from '../core/03-battle-model.js';
/* Модификатор Телосложения участника: из карточки-источника, если она есть */
/* ХП на нуле → концентрация снимается без броска */
function openBattleParty(){
  const modal = document.getElementById('battlePartyModal');
  const list = document.getElementById('battlePartyList');
  const count = document.getElementById('battlePartyCount');
  const add = document.getElementById('battlePartyAdd');
  if(!modal || !list) return;
  const pcs = (typeof blocks !== 'undefined' && Array.isArray(blocks)) ? blocks.filter(b => b && b.type === 'pc') : [];
  const busy = new Set(battleParts.filter(p => p.side === 'char' && p.srcId).map(p => p.srcId));
  if(add) add.disabled = true;
  function render(){
    if(!pcs.length){
      list.innerHTML = '<div class="lib-empty">На «Ширме» пока нет персонажей. Создайте героя и вернитесь.</div>';
      if(add) add.disabled = true;
      if(count) count.textContent = '';
      return;
    }
    list.innerHTML = pcs.map(b => {
      const pr = b.props || {};
      const sub = [pr['Класс'], pr['Раса'], pr['Уровень'] ? 'ур. ' + pr['Уровень'] : ''].filter(Boolean).join(' · ');
      const ac = pr['Броня КК'] || pr['КД'] || pr['AC'] || '—';
      const hp = (typeof hpMaxOf === 'function' ? hpMaxOf(b) : 0) || '—';
      const used = busy.has(b.id);
      return `<label class="battle-party-row${used ? ' in-battle' : ''}">
        <input type="checkbox" data-party-id="${b.id}"${used ? ' disabled' : ''}>
        <span><b>${escapeHtml(b.title || 'Без имени')}</b><small>${escapeHtml(sub || 'Персонаж')}</small></span>
        <span class="bp-meta">КД ${escapeHtml(String(ac))} · ХП ${escapeHtml(String(hp))}${used ? ' · уже в бою' : ''}</span>
      </label>`;
    }).join('');
    if(add) add.disabled = false;
    updateCount();
  }
  function updateCount(){
    if(!count) return;
    const n = list.querySelectorAll('[data-party-id]:checked').length;
    count.textContent = `Выбрано: ${n}`;
    if(add) add.disabled = n === 0;
  }
  list.onchange = updateCount;
  const all = document.getElementById('battlePartyAll');
  if(all) all.onclick = () => {
    const boxes = [...list.querySelectorAll('[data-party-id]:not(:disabled)')];
    const on = boxes.some(x => !x.checked);
    boxes.forEach(x => { x.checked = on; });
    updateCount();
  };
  if(add) add.onclick = () => {
    const ids = [...list.querySelectorAll('[data-party-id]:checked')].map(x => x.dataset.partyId);
    if(!ids.length) return;
    ids.forEach(id => {
      const b = findBlock(id);
      if(b) addBlockToBattle(b, true);
    });
    closeModal(modal);
    showTab('battle');
    toast(`В бой добавлено: ${ids.length}`);
  };
  const close = document.getElementById('battlePartyClose');
  if(close) close.onclick = () => closeModal(modal);
  modal.onclick = e => { if(e.target === modal) closeModal(modal); };
  render();
  openModal(modal, document.getElementById('battleAddChar'));
}

function battleToMap(){
  if(!battleParts.length){ toast('В бою нет участников'); return; }
  const added = addTokensFromBattle(battleParts);
  toast(added ? `На карту добавлено: ${added}` : 'Все участники уже на карте');
}
function battleToSession(){
  const ed=document.getElementById('sessionEditor');
  if(!ed || !activeSessionId){ toast('Сначала откройте сессию'); return; }
  const opp=battleParts.filter(p=>p.side==='opp');
  const chars=battleParts.filter(p=>p.side==='char');
  const down=list=>list.filter(p=>p.hp!=='' && p.hp!=null && +p.hp<=0).length;
  const round=(document.getElementById('battleRound')||{}).textContent||'Раунд 1';
  const html='<h2>Итог боя</h2><p>'+escapeHtml(round)+'. Побеждено противников: '+down(opp)+' из '+opp.length+'. Персонажи без сознания: '+down(chars)+' из '+chars.length+'.</p>';
  ed.insertAdjacentHTML('beforeend', html);
  ed.dispatchEvent(new Event('input', { bubbles:true }));
  toast('Итог боя добавлен в сессию');
}

function bindBattle(){
  bindBattlePlan(commitBattlePlan);
  const addOpp = document.getElementById('battleAddOpp');
  const addChar = document.getElementById('battleAddChar');
  const nextBtn = document.getElementById('battleNextTurn');
  if(nextBtn) nextBtn.addEventListener('click', battleNextTurn);
  document.getElementById('battleUndo')?.addEventListener('click', battleUndo);
  document.getElementById('battleUndoTurn')?.addEventListener('click', battleUndoTurn);
  document.getElementById('battleImprovBtn')?.addEventListener('click', e=>{
    if(typeof window.openGenerators === 'function') window.openGenerators(null, e.currentTarget);
    else if(typeof window.openImprov === 'function') window.openImprov();
  });
  const moreBtn = document.getElementById('battleMoreBtn');
  const morePanel = document.getElementById('battleMorePanel');
  if(moreBtn && morePanel){
    // На узком экране главные действия тоже уезжают в «Ещё»; второстепенные там всегда.
    const compact = window.matchMedia('(max-width:700px)');
    const actions = ['battleAddOpp','battleAddChar','battleStatesBtn'].map(id => {
      const button = document.getElementById(id);
      return { button, next:button.nextSibling };
    });
    const setMore = open => {
      morePanel.classList.toggle('open', open);
      moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    function arrangeActions(){
      setMore(false);
      if(compact.matches){
        document.getElementById('battleRollInit').before(...actions.map(item => item.button));
      }else{
        for(const { button, next } of actions.slice().reverse()) next.before(button);
      }
    }
    compact.addEventListener('change', arrangeActions);
    if(compact.matches) arrangeActions();
    moreBtn.addEventListener('click', e => {
      e.stopPropagation();
      setMore(!morePanel.classList.contains('open'));
    });
    morePanel.addEventListener('click', e => {
      if(e.target.closest('button')) setMore(false);
    });
    document.addEventListener('click', e => {
      if(!morePanel.classList.contains('open')) return;
      if(morePanel.contains(/** @type {Node} */ (e.target)) || moreBtn.contains(/** @type {Node} */ (e.target))) return;
      setMore(false);
    });
    document.addEventListener('keydown', e => { if(e.key === 'Escape') setMore(false); });
  }
  const clr = document.getElementById('battleClear');
  if(addOpp) addOpp.addEventListener('click', ()=> battleAdd('opp'));
  if(addChar) addChar.addEventListener('click', openBattleParty);
  document.getElementById('battleList')?.addEventListener('click', e => {
    const b = e.target.closest ? e.target.closest('[data-battle-empty]') : null;
    if(!b) return;
    const target = document.getElementById(b.dataset.battleEmpty);
    if(target) target.click();
  });
  document.getElementById('battleRollInit')?.addEventListener('click', battleRollInit);
  const initBtn = document.getElementById('battleInitBtn');
  const initModal = document.getElementById('battleInitModal');
  const initList = document.getElementById('battleInitList');
  if(initBtn && initModal && initList){
    const initModTxt = p => {
      const im = battleInitModifier(p);
      return (im >= 0 ? '+' : '−') + Math.abs(im);
    };
    const renderInitRows = () => {
      const sorted = battleSorted();
      if(!sorted.length){
        initList.innerHTML = '<div class="lib-empty">В бою пока никого нет. Добавьте участников — и введите инициативу.</div>';
        return;
      }
      initList.innerHTML = sorted.map(p => {
        const m = initModTxt(p);
        const initial = (Array.from(String(p.name || '?').trim())[0] || '?').toUpperCase();
        return `<div class="bi-row${p.side === 'opp' ? ' opp' : ''}" data-bid="${p.id}">
          <span class="bi-initial" aria-hidden="true">${escapeHtml(initial)}</span>
          <span class="bi-who"><b>${escapeHtml(p.name)}</b><small>${p.side === 'char' ? 'ПК' : 'Противник'} · иниц. мод. ${escapeHtml(m)}</small></span>
          <button type="button" class="bi-roll" data-bi-roll="${p.id}" title="Бросок d20 ${escapeHtml(m)}">d20 ${escapeHtml(m)}</button>
          <input class="bi-in" data-bi-input="${p.id}" type="number" inputmode="numeric" value="${p.init}" aria-label="Инициатива: ${escapeHtml(p.name)}">
        </div>`;
      }).join('');
    };
    const syncInitInputs = () => {
      initList.querySelectorAll('[data-bi-input]').forEach(inp => {
        const p = battleParts.find(x => x.id === inp.dataset.biInput);
        if(p) inp.value = p.init;
      });
    };
    const openBattleInit = () => {
      renderInitRows();
      openModal(initModal, initBtn);
      setTimeout(() => {
        const first = initList.querySelector('[data-bi-input]');
        if(first && !initModal.hidden){ try{ first.focus(); first.select(); }catch(e){} }
      }, 70);
    };
    initBtn.addEventListener('click', openBattleInit);
    document.getElementById('battleInitClose')?.addEventListener('click', () => closeModal(initModal));
    document.getElementById('battleInitDone')?.addEventListener('click', () => closeModal(initModal));
    document.getElementById('battleInitRollAll')?.addEventListener('click', () => {
      battleRollInit();
      syncInitInputs();
    });
    initList.addEventListener('click', e => {
      const btn = e.target.closest ? e.target.closest('[data-bi-roll]') : null;
      if(!btn) return;
      const res = battleInitRollOne(btn.dataset.biRoll);
      if(!res) return;
      const inp = initList.querySelector('[data-bi-input="' + btn.dataset.biRoll + '"]');
      if(inp) inp.value = res.total;
      toast(`«${res.p.name}»: d20 ${res.roll} ${res.mod >= 0 ? '+' : ''}${res.mod} = ${res.total}`);
    });
    initList.addEventListener('input', e => {
      const inp = e.target.closest ? e.target.closest('[data-bi-input]') : null;
      if(!inp) return;
      const p = battleParts.find(x => x.id === inp.dataset.biInput);
      if(!p) return;
      const v = numField(inp.value);
      if(p.init !== v){
        // пустой initMod трактуется как «модификатор = init»; фиксируем текущий, чтобы ручной ввод не стал модом при броске
        if(p.initMod === '' || p.initMod == null) p.initMod = battleInitModifier(p);
        p.init = v; p.initRolled = true; saveBattle(); renderBattle();
      }
    });
    initList.addEventListener('keydown', e => {
      if(e.key !== 'Enter') return;
      const inp = e.target.closest ? e.target.closest('[data-bi-input]') : null;
      if(!inp) return;
      e.preventDefault();
      const inputs = Array.from(initList.querySelectorAll('[data-bi-input]'));
      const next = inputs[inputs.indexOf(inp) + 1];
      if(next){ next.focus(); next.select(); }
      else inp.blur();
    });
  }
  document.getElementById('battleSummary')?.addEventListener('click', battleSummary);
  document.getElementById('battleToMap')?.addEventListener('click', battleToMap);
  document.getElementById('battleToSession')?.addEventListener('click', battleToSession);
  document.getElementById('battleDamagePicked')?.addEventListener('click', battleDamagePicked);
  if(clr){
    let armed=false, timer=null;
    const disarm=()=>{ armed=false; clr.classList.remove('armed'); clr.textContent='✕ Очистить'; };
    clr.addEventListener('click', ()=>{
      if(!battleParts.length && !battleTurn.plan?.length) return;
      if(!armed){
        armed=true; clr.classList.add('armed'); clr.textContent='Точно очистить?';
        timer=setTimeout(disarm, 3000);
        return;
      }
      clearTimeout(timer); disarm();
      battleParts=[]; battleTurn={round:1, turnId:null}; battlePicked.clear(); closeStatBlock(); saveBattle(); saveBattleTurn(); renderBattle(); setBattlePlace(''); battleLogPush('Бой очищен');
      clearBattleLair();
    });
  }
  const lairBtn = document.getElementById('battleLair');
  if(lairBtn){
    lairBtn.addEventListener('click', e => { if(e.shiftKey){ battleLairSet(); return; } battleLairUse(); });
    lairBtn.addEventListener('contextmenu', e => { e.preventDefault(); battleLairSet(); });
  }
  const list = document.getElementById('battleBody') || document.getElementById('battleList');
  if(list){
    list.addEventListener('input', e=>{
      const inp = e.target.closest('[data-field]');
      if(!inp) return;
      const p = battleParts.find(x=>x.id===inp.dataset.bid);
      if(!p) return;
      const f = inp.dataset.field;
      if(f==='name'){ p.name = inp.value.slice(0,60); const rn = document.querySelector(`.battle-card[data-bid="${p.id}"] .ri-name-text`); if(rn) rn.textContent = p.name; }
      else { p[f] = numField(inp.value); }
      if(f==='hp'){ ensureHpMax(p); if(dropConcentrationIfDown(p)) renderBattle(); refreshBattleState(p); }
      saveBattle();
    });
    /* порядок пересобираем только когда ввод закончен: иначе карточка
       переезжает на первом же символе и поле теряет фокус */
    list.addEventListener('change', e=>{
      const pick = e.target.closest('[data-pick-bid]');
      if(pick){
        if(pick.checked) battlePicked.add(pick.dataset.pickBid); else battlePicked.delete(pick.dataset.pickBid);
        updateBattlePickBtn();
        return;
      }
      const inp = e.target.closest('[data-field="init"]');
      if(!inp) return;
      const p = battleParts.find(x=>x.id===inp.dataset.bid);
      if(!p) return;
      const v = numField(inp.value);
      if(p.init !== v){ p.init = v; p.initRolled = true; saveBattle(); renderBattle(); }
    });
    list.addEventListener('click', e=>{
      const deathBtn = e.target.closest('[data-death][data-death-bid]');
      if(deathBtn){
        e.preventDefault(); e.stopPropagation();
        battleDeathSave(deathBtn.dataset.deathBid, deathBtn.dataset.death);
        return;
      }
      const effKeep = e.target.closest('[data-eff-keep]');
      if(effKeep){
        e.preventDefault(); e.stopPropagation();
        battleResolveEffect(effKeep.dataset.bid, effKeep.dataset.effKeep, false);
        return;
      }
      const effRemove = e.target.closest('[data-eff-remove]');
      if(effRemove){
        e.preventDefault(); e.stopPropagation();
        battleResolveEffect(effRemove.dataset.bid, effRemove.dataset.effRemove, true);
        return;
      }
      const skipBtn = e.target.closest('[data-battle-skip]');
      if(skipBtn){
        e.preventDefault(); e.stopPropagation();
        battleToggleSkip(skipBtn.dataset.battleSkip);
        return;
      }
      const returnBtn = e.target.closest('[data-battle-return]');
      if(returnBtn){
        e.preventDefault(); e.stopPropagation();
        battleReturnToQueue(returnBtn.dataset.battleReturn);
        return;
      }
      const prevTurnBtn = e.target.closest('[data-arena-prev-turn]');
      if(prevTurnBtn){
        e.preventDefault(); e.stopPropagation();
        battleUndoTurn();
        return;
      }
      const atkRoll = e.target.closest('[data-atk-bonus][data-atk-bid]');
      if(atkRoll){
        e.preventDefault(); e.stopPropagation();
        const p = battleParts.find(x => x.id === atkRoll.dataset.atkBid);
        if(p) battleRoll(p, 'атака' + (atkRoll.dataset.actName ? ' «' + atkRoll.dataset.actName + '»' : ''), +atkRoll.dataset.atkBonus);
        return;
      }
      const saveRoll = e.target.closest('[data-save-roll][data-save-bid]');
      if(saveRoll){
        e.preventDefault(); e.stopPropagation();
        const p = battleParts.find(x => x.id === saveRoll.dataset.saveBid);
        if(p) battleRoll(p, 'спасбросок ' + saveRoll.dataset.saveLabel, +saveRoll.dataset.saveBonus);
        return;
      }
      const arenaNext = e.target.closest('[data-arena-next]');
      if(arenaNext){ e.preventDefault(); battleNextTurn(); return; }
      const arenaSummary = e.target.closest('[data-arena-summary]');
      if(arenaSummary){ e.preventDefault(); battleSummary(); return; }
      const arenaStates = e.target.closest('[data-arena-states]');
      if(arenaStates){ e.preventDefault(); const sb = document.getElementById('battleStatesBtn'); if(sb) sb.click(); return; }
      const arenaPick = e.target.closest('[data-arena-pick]');
      if(arenaPick){ e.preventDefault(); battleSelId = arenaPick.dataset.arenaPick; renderBattle(); return; }
      const railAdd = e.target.closest('[data-rail-add]');
      if(railAdd){ e.preventDefault(); openBattleParty(); return; }
      const card = e.target.closest('.battle-card');
      if(card){ battleSelId = card.dataset.bid; }
      const quickBtn = e.target.closest('[data-quick]');
      if(quickBtn){
        e.stopPropagation();
        const quickPart = battleParts.find(x => x.id === quickBtn.dataset.bid);
        if(quickPart && quickBtn.dataset.quick === 'concentration') toggleStatus(quickPart.id, 'Концентрация');
        return;
      }
      const counterBtn = e.target.closest('[data-counter]');
      if(counterBtn){ e.stopPropagation(); useBattleCounter(counterBtn.dataset.bid, counterBtn.dataset.counter); return; }
      const statBtn = e.target.closest('[data-stat]');
      if(statBtn){
        const p = battleParts.find(x=>x.id===statBtn.dataset.stat);
        if(p) openStatBlock(p);
        return;
      }
      const detBtn = e.target.closest('[data-details]');
      if(detBtn){
        const p = battleParts.find(x=>x.id===detBtn.dataset.details);
        if(p) renderStatusPalette(p.id, detBtn);
        return;
      }
      if(card && !e.target.closest('input,button,select,textarea,label,[contenteditable]')){
        if(card.classList.contains('rail-item')){ renderBattle(); return; }
        const p = battleParts.find(x=>x.id===card.dataset.bid);
        if(p && statBlockOf(p)) openStatBlock(p);
        else if(battleStatBid) closeStatBlock();
      }
      const del = e.target.closest('[data-del]');
      if(del){
        const gone = battleParts.find(x=>x.id===del.dataset.del);
        battleParts = battleParts.filter(x=>x.id!==del.dataset.del);
        if(battleTurn.plan){
          battleTurn.plan = battleTurn.plan.filter(entry => entry.target !== del.dataset.del);
          saveBattleTurn();
        }
        if(battleStatBid === del.dataset.del) closeStatBlock();
        if(battleSelId === del.dataset.del) battleSelId = null;
        if(typeof paletteBid !== 'undefined' && paletteBid === del.dataset.del) closeStatusPalette();
        saveBattle(); renderBattle();
        if(gone) battleLogPush(`«${gone.name}» убран из боя`);
        return;
      }
      const chip = e.target.closest('[data-achip]');
      if(chip){
        const p = battleParts.find(x=>x.id===chip.dataset.achip);
        if(p && Array.isArray(p.applied)){ p.applied.splice(+chip.dataset.ai,1); saveBattle(); renderBattle(); }
        return;
      }
      const stDel = e.target.closest('[data-status-del]');
      if(stDel){
        const p = battleParts.find(x=>x.id===stDel.dataset.statusDel);
        if(p && Array.isArray(p.statuses)){
          const removed = p.statuses[+stDel.dataset.si];
          p.statuses.splice(+stDel.dataset.si,1);
          saveBattle(); renderBattle();
          if(removed) battleLogPush(`«${p.name}» — снят статус: ${removed}`);
        }
        return;
      }
      const hpBtn = e.target.closest('[data-hp-op]');
      if(hpBtn){
        const p = battleParts.find(x=>x.id===hpBtn.dataset.bid);
        if(!p) return;
        const step = Math.max(1, Math.round(+hpBtn.dataset.hpAmount || 1));
        battleApplyHp(p.id, hpBtn.dataset.hpOp==='dec' ? -step : step);
        return;
      }
    });
    list.addEventListener('keydown', e=>{
      const dmg = e.target.closest('[data-dmg]');
      if(!dmg) return;
      if(e.key==='Enter'){ applyBattleDamage(dmg); e.preventDefault(); }
    });
    list.addEventListener('focusout', e=>{
      const dmg = e.target.closest('[data-dmg]');
      if(dmg && dmg.value !== '') dmg.value = '';
    });
  }
  loadBattle();
  renderBattlePlace();
  loadBattleTurn();
  loadBattleLair();
  loadBattleLog();
  battleUndoReset();
  renderBattleLog();
  const logClear = document.getElementById('battleLogClear');
  if(logClear) logClear.addEventListener('click', ()=>{ battleLog=[]; saveBattleLog(); renderBattleLog(); });
  const logBox = document.getElementById('battleLogItems');
  if(logBox) logBox.addEventListener('click', e=>{
    const btn = e.target.closest ? e.target.closest('[data-blog-undo]') : null;
    if(!btn) return;
    e.preventDefault();
    battleUndo();
  });
  loadBattleNote();
  const qn=document.getElementById('battleQuickNote');
  const qa=document.getElementById('battleQuickNoteAdd');
  if(qn){
    qn.addEventListener('input', ()=> saveBattleNote(qn.value));
    const pushNote=()=>{
      const v=qn.value.trim(); if(!v) return;
      battleLogPush('📝 '+v);
      qn.value=''; saveBattleNote('');
    };
    qn.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); pushNote(); } });
    if(qa) qa.addEventListener('click', pushNote);
  }
  const statBodyEl = document.getElementById('battleStatBody');
  if(statBodyEl) statBodyEl.addEventListener('click', e=>{
    const p = battleParts.find(x=>x.id === battleStatBid);
    if(!p) return;
    const ab = e.target.closest('[data-ab-roll]');
    if(ab){ battleRoll(p, 'проверка ' + ab.dataset.abRoll, +ab.dataset.abMod); return; }
    const sv = e.target.closest('[data-save-bonus]');
    if(sv){ battleRoll(p, 'спасбросок ' + sv.dataset.saveLabel, +sv.dataset.saveBonus); return; }
    const at = e.target.closest('[data-atk-bonus]');
    if(at){ battleRoll(p, 'атака' + (at.dataset.actName ? ' «' + at.dataset.actName + '»' : ''), +at.dataset.atkBonus); return; }
  });
  const statBox = document.getElementById('battleStat');
  if(statBox){
    const statClose = document.getElementById('battleStatClose');
    const statGrow = document.getElementById('battleStatGrow');
    if(statClose) statClose.addEventListener('click', closeStatBlock);
    if(statGrow) statGrow.addEventListener('click', ()=>{
      statBox.classList.toggle('grow');
      statGrow.textContent = statBox.classList.contains('grow') ? '⤡' : '⤢';
      statGrow.title = statBox.classList.contains('grow') ? 'Свернуть по высоте' : 'Развернуть по высоте';
    });
  }
  document.addEventListener('click', e=>{
    if(!paletteIsOpen()) return;
    if(e.target.closest('#battleStatusPalette') || e.target.closest('[data-details]')) return;
    closeStatusPalette();
  });
}


export { bindBattle, bindBattleKeyboard };
