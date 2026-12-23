import { addTokensFromBattle } from '../media/10-map-token.js';
import { battleUndo, battleUndoTurn, battleUndoReset, renderBattlePlace, setBattlePlace, loadBattleTurn, saveBattleTurn, saveBattleLog, loadBattleLog, battleLogPush, loadBattleNote, saveBattleNote, renderBattleLog, loadBattle, saveBattle, battleRollInit, battleDeathSave, battleSummary, battleSorted, renderBattle, updateBattlePickBtn, battleRoll, openStatBlock, closeStatBlock, battleNextTurn, battleSetTurn, partInitials, applyBattleDamage, battleDamagePicked, battleDamageDialog, ensureHpMax, woundState, logWoundChange, refreshBattleState, addBlockToBattle, battleAdd, battlePicked, toggleStatus, renderStatusPalette, closeStatusPalette, paletteIsOpen, dropConcentrationIfDown, battleLairUse, battleLairSet, clearBattleLair, loadBattleLair, useBattleCounter, battleMoraleCheck, battleMonsterModifier, battleStepSelected } from './13-battle.js';
function bindBattleKeyboard(){
  const pal = document.getElementById('battleStatusPalette');
  if(pal){
    pal.addEventListener('change', e=>{
      const tmp = e.target.closest('[data-temp-bid]');
      if(tmp){
        const p = battleParts.find(x=>x.id===tmp.dataset.tempBid);
        if(!p) return;
        p.tempHp = Math.max(0, Math.round(+tmp.value || 0));
        saveBattle(); renderBattle(); renderStatusPalette(p.id, null);
        return;
      }
      const acInp = e.target.closest('[data-ac-bid]');
      if(acInp){
        const p = battleParts.find(x=>x.id===acInp.dataset.acBid);
        if(!p) return;
        p.ac = numField(acInp.value);
        saveBattle();
        return;
      }
      const sel = e.target.closest('[data-turns-status]');
      if(!sel) return;
      const p = battleParts.find(x=>x.id===sel.dataset.turnsBid);
      if(!p) return;
      p.statusTurns = p.statusTurns || {};
      const n = Math.max(0, +sel.value || 0);
      if(n > 0) p.statusTurns[sel.dataset.turnsStatus] = n;
      else delete p.statusTurns[sel.dataset.turnsStatus];
      saveBattle();
      renderStatusPalette(p.id, paletteAnchor);
    });
    pal.addEventListener('click', e=>{
      e.stopPropagation();
      const bid = paletteBid;
      if(e.target.closest('[data-bp-close]')){ closeStatusPalette(); return; }
      const rmBtn = e.target.closest('[data-bp-remove]');
      if(rmBtn){
        const gone = battleParts.find(x=>x.id===rmBtn.dataset.bpRemove);
        closeStatusPalette();
        if(!gone) return;
        battleParts = battleParts.filter(x=>x.id!==gone.id);
        if(battleStatBid === gone.id) closeStatBlock();
        if(battleSelId === gone.id) battleSelId = null;
        saveBattle(); renderBattle();
        battleLogPush(`«${gone.name}» убран из боя`);
        return;
      }
      const death = e.target.closest('[data-death]');
      if(death){
        battleDeathSave(death.dataset.deathBid, death.dataset.death);
        return;
      }
      const stDel = e.target.closest('[data-status-del-pal]');
      if(stDel){
        const p = battleParts.find(x=>x.id===stDel.dataset.statusDelPal);
        if(p && Array.isArray(p.statuses)){
          p.statuses = p.statuses.filter(x=> x!==stDel.dataset.name);
          if(p.statusTurns) delete p.statusTurns[stDel.dataset.name];
          saveBattle(); renderBattle();
          renderStatusPalette(p.id, paletteAnchor);
        }
        return;
      }
      const stBtn = e.target.closest('[data-bp-stat]');
      if(stBtn){
        const p = battleParts.find(x=>x.id===stBtn.dataset.bpStat);
        closeStatusPalette();
        if(p) openStatBlock(p);
        return;
      }
      const tipBtn = e.target.closest('[data-rule-tip]');
      if(tipBtn){
        if(typeof window.showRuleTip === 'function') window.showRuleTip(tipBtn.dataset.ruleTip);
        return;
      }
      const cntBtn = e.target.closest('[data-pal-cnt]');
      if(cntBtn){
        useBattleCounter(cntBtn.dataset.bid, cntBtn.dataset.palCnt);
        renderStatusPalette(cntBtn.dataset.bid, paletteAnchor);
        return;
      }
      const cntReset = e.target.closest('[data-pal-cnt-reset]');
      if(cntReset){
        const p = battleParts.find(x=>x.id===cntReset.dataset.bid);
        if(p){
          if(cntReset.dataset.palCntReset === 'legendary') p.legendaryCur = p.legendaryMax;
          else p.reactionsCur = p.reactionsMax;
          saveBattle(); renderBattle(); renderStatusPalette(p.id, paletteAnchor);
        }
        return;
      }
      const modBtn = e.target.closest('[data-mod-mon]');
      if(modBtn){
        const p = battleParts.find(x=>x.id===modBtn.dataset.bid);
        if(p){ battleMonsterModifier(p, modBtn.dataset.modMon); renderStatusPalette(p.id, paletteAnchor); }
        return;
      }
      const moraleBtn = e.target.closest('[data-morale-bid]');
      if(moraleBtn){
        const p = battleParts.find(x=>x.id===moraleBtn.dataset.moraleBid);
        if(p){ p.moraleChecked = false; battleMoraleCheck(p); renderStatusPalette(p.id, paletteAnchor); }
        return;
      }
      if(!bid) return;
      const b = e.target.closest('[data-pst]');
      if(b){ toggleStatus(bid, b.dataset.pst); renderStatusPalette(bid, paletteAnchor); return; }
      const actBtn = e.target.closest('[data-bp-act]');
      if(actBtn){
        const p = battleParts.find(x=>x.id===bid);
        const a = p && (p.acts||[])[+actBtn.dataset.bpAct];
        if(!p || !a) return;
        const txt = (a.tag? a.tag+': ' : '') + a.text;
        battleLogPush(`«${p.name}» → ${txt}`);
        return;
      }
      const chip = e.target.closest('[data-achip]');
      if(chip){
        const p = battleParts.find(x=>x.id===chip.dataset.achip);
        if(p && Array.isArray(p.applied)){ p.applied.splice(+chip.dataset.ai,1); saveBattle(); renderBattle(); renderStatusPalette(p.id, paletteAnchor); }
        return;
      }
    });
  }

  document.addEventListener('keydown', e=>{
    if(currentTab !== 'battle') return;
    if(e.altKey || e.ctrlKey || e.metaKey) return;   // служебные сочетания — не наши
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    const typing = tag==='input' || tag==='textarea' || tag==='select' || (e.target && e.target.isContentEditable);

    if(e.key === 'Escape' && paletteIsOpen()){ closeStatusPalette(); return; }
    if(typing) return;

    if(e.key === 'n' || e.key === 'N' || e.key === 'т' || e.key === 'Т'){
      e.preventDefault(); battleNextTurn(); return;
    }

    if(paletteIsOpen() && /^[1-9]$/.test(e.key)){
      const st = BATTLE_STATUSES[+e.key - 1];
      const bid = paletteBid;
      if(st && bid){ e.preventDefault(); toggleStatus(bid, st); if(paletteIsOpen()) renderStatusPalette(bid, paletteAnchor); }
      return;
    }

    if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){
      const list = battleSorted();
      if(!list.length) return;
      e.preventDefault();
      let i = list.findIndex(p=>p.id===battleSelId);
      if(i < 0) i = e.key === 'ArrowDown' ? -1 : list.length;
      const j = e.key === 'ArrowDown' ? Math.min(list.length-1, i+1) : Math.max(0, i-1);
      battleSelId = list[j].id;
      renderBattle();
      const card = document.querySelector(`.battle-card[data-bid="${battleSelId}"]`);
      if(card) card.scrollIntoView({ block:'nearest' });
      return;
    }

    if(e.key === 'u' || e.key === 'U' || e.key === 'г' || e.key === 'Г'){
      e.preventDefault(); battleUndo(); return;
    }
    if(e.key === 'x' || e.key === 'X' || e.key === 'ч' || e.key === 'Ч'){
      e.preventDefault(); battleDamagePicked(); return;
    }

    const sel = battleSelId ? battleParts.find(p=>p.id===battleSelId) : null;
    if(!sel) return;

    if(e.key === 'Enter'){
      e.preventDefault();
      renderStatusPalette(sel.id);
      return;
    }
    if(e.key === 's' || e.key === 'S' || e.key === 'ы' || e.key === 'Ы'){
      e.preventDefault();
      renderStatusPalette(sel.id);
      return;
    }
    if(e.key === 'd' || e.key === 'D' || e.key === 'в' || e.key === 'В'){
      e.preventDefault();
      battleDamageDialog();
      return;
    }
    if(e.key === '+' || e.key === '='){
      e.preventDefault();
      battleStepSelected(1);
      return;
    }
    if(e.key === '-' || e.key === '_'){
      e.preventDefault();
      battleStepSelected(-1);
      return;
    }
    if(e.key === 'Delete' && e.shiftKey){
      e.preventDefault();
      const gone = sel;
      battleParts = battleParts.filter(x=>x.id!==sel.id);
      battleSelId = null; saveBattle(); renderBattle();
      battleLogPush(`«${gone.name}» убран из боя`);
    }
  });
}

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
  const addOpp = document.getElementById('battleAddOpp');
  const addChar = document.getElementById('battleAddChar');
  const nextBtn = document.getElementById('battleNextTurn');
  if(nextBtn) nextBtn.addEventListener('click', battleNextTurn);
  document.getElementById('battleUndo')?.addEventListener('click', battleUndo);
  document.getElementById('battleUndoTurn')?.addEventListener('click', battleUndoTurn);
  document.getElementById('battleImprovBtn')?.addEventListener('click', ()=>{ if(typeof window.openImprov === 'function') window.openImprov(); });
  const moreBtn = document.getElementById('battleMoreBtn');
  const morePanel = document.getElementById('battleMorePanel');
  if(moreBtn && morePanel){
    const setMore = open => {
      morePanel.classList.toggle('open', open);
      moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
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
  document.getElementById('battleSummary')?.addEventListener('click', battleSummary);
  document.getElementById('battleToMap')?.addEventListener('click', battleToMap);
  document.getElementById('battleToSession')?.addEventListener('click', battleToSession);
  document.getElementById('battleDamagePicked')?.addEventListener('click', battleDamagePicked);
  if(clr){
    let armed=false, timer=null;
    const disarm=()=>{ armed=false; clr.classList.remove('armed'); clr.textContent='✕ Очистить'; };
    clr.addEventListener('click', ()=>{
      if(!battleParts.length) return;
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
  const list = document.getElementById('battleList');
  if(list){
    list.addEventListener('input', e=>{
      const inp = e.target.closest('[data-field]');
      if(!inp) return;
      const p = battleParts.find(x=>x.id===inp.dataset.bid);
      if(!p) return;
      const f = inp.dataset.field;
      if(f==='name'){
        p.name = inp.value.slice(0,60);
        const chip = list.querySelector(`.bt-q-chip[data-q-bid="${p.id}"]`);
        if(chip){
          const nm = chip.querySelector('.bt-q-name'); if(nm) nm.textContent = p.name || 'Без имени';
          const av = chip.querySelector('.bt-q-av'); if(av) av.textContent = partInitials(p.name);
        }
      }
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
      if(p.init !== v){ p.init = v; saveBattle(); }
      renderBattle();
    });
    list.addEventListener('click', e=>{
      const atkRoll = e.target.closest('[data-atk-bonus][data-atk-bid]');
      if(atkRoll){
        e.preventDefault(); e.stopPropagation();
        const p = battleParts.find(x => x.id === atkRoll.dataset.atkBid);
        if(p) battleRoll(p, 'атака' + (atkRoll.dataset.actName ? ' «' + atkRoll.dataset.actName + '»' : ''), +atkRoll.dataset.atkBonus);
        return;
      }
      const qChip = e.target.closest('[data-q-bid]');
      if(qChip){ battleSetTurn(qChip.dataset.qBid); return; }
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
        if(!p) return;
        if(paletteIsOpen() && paletteBid === p.id){ closeStatusPalette(); return; }
        renderStatusPalette(p.id, detBtn);
        return;
      }
      if(card && !e.target.closest('input,button,select,textarea,label,[contenteditable]')){
        battleSelId = card.dataset.bid;
        renderBattle();
        const fresh = list.querySelector(`.battle-card[data-bid="${battleSelId}"]`);
        if(fresh) fresh.scrollIntoView({ block:'nearest' });
        return;
      }
      const del = e.target.closest('[data-del]');
      if(del){
        const gone = battleParts.find(x=>x.id===del.dataset.del);
        battleParts = battleParts.filter(x=>x.id!==del.dataset.del);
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
      const acBtn = e.target.closest('[data-ac-op]');
      if(acBtn){
        const p = battleParts.find(x=>x.id===acBtn.dataset.bid);
        if(!p) return;
        const cur = p.ac==='' ? 0 : (+p.ac||0);
        const nv = Math.max(0, acBtn.dataset.acOp==='dec' ? cur-1 : cur+1);
        p.ac = nv; saveBattle();
        const inp = list.querySelector(`[data-bid="${p.id}"][data-field="ac"]`);
        if(inp) inp.value = nv;
        return;
      }
      const dmgBtn = e.target.closest('[data-dmg-op]');
      if(dmgBtn){
        const p = battleParts.find(x=>x.id===dmgBtn.dataset.bid);
        if(!p) return;
        ensureHpMax(p);
        const woundBefore = woundState(p);
        const cur = p.hp==='' ? 0 : (+p.hp||0);
        p.hp = dmgBtn.dataset.dmgOp==='inc' ? Math.max(0, cur-1) : cur+1;
        saveBattle();
        const hpInp = list.querySelector(`[data-bid="${p.id}"][data-field="hp"]`);
        if(hpInp) hpInp.value = p.hp;
        refreshBattleState(p);
        logWoundChange(p, woundBefore);
        const dmgInp = list.querySelector(`[data-bid="${p.id}"][data-dmg]`);
        if(dmgInp) dmgInp.value = '';
        battleLogPush(dmgBtn.dataset.dmgOp==='inc'
          ? `«${p.name}» получил 1 урон → ХП ${p.hp}`
          : `«${p.name}» вылечен на 1 → ХП ${p.hp}`);
        if(dmgBtn.dataset.dmgOp==='inc' && p.hp===0 && dropConcentrationIfDown(p)) renderBattle();
        return;
      }
      const hpBtn = e.target.closest('[data-hp-op]');
      if(hpBtn){
        const p = battleParts.find(x=>x.id===hpBtn.dataset.bid);
        if(!p) return;
        ensureHpMax(p);
        const woundBefore = woundState(p);
        const cur = p.hp==='' ? 0 : (p.hp||0);
        const step = Math.max(1, Math.round(+hpBtn.dataset.hpAmount || 1));
        const nv = hpBtn.dataset.hpOp==='dec' ? Math.max(0, cur-step) : cur+step;
        p.hp = nv; saveBattle();
        logWoundChange(p, woundBefore);
        battleLogPush(`«${p.name}»: ХП ${nv}`);
        dropConcentrationIfDown(p);
        renderBattle();
        return;
      }
      const atkBtn = e.target.closest('[data-attack]');
      if(atkBtn){
        const p = battleParts.find(x=>x.id===atkBtn.dataset.bid);
        if(!p) return;
        const bonus = p.atk==='' ? 0 : (p.atk||0);
        const roll = 1+Math.floor(Math.random()*20);
        const total = roll+bonus;
        let note='';
        if(roll===20) note=' — КРИТ!';
        else if(roll===1) note=' — промах';
        else if(p.ac!=='' && p.ac!=null) note = total >= p.ac ? ' — попадание' : ' — промах';
        toast(`Атака «${p.name}»: d20 ${roll} + ${bonus} = ${total}${note}`);
        return;
      }
    });
    list.addEventListener('keydown', e=>{
      const dmg = e.target.closest('[data-dmg]');
      if(!dmg) return;
      if(e.key==='Enter'){ applyBattleDamage(dmg); e.preventDefault(); }
    });
    list.addEventListener('change', e=>{
      const dmg = e.target.closest('[data-dmg]');
      if(dmg){ applyBattleDamage(dmg); return; }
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
