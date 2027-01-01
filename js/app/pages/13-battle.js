import { refreshPlanIndicator } from './13-battle-plan.js';
import { ShiraStore } from '../core/00-storage.js';
import { modOfLabel } from '../core/02-rules.js';
import { tickBattlePlan, parseSaves, attackBonusOf, detectLegendaryMax, detectReactionsMax, makeBattleParticipant, battleParticipantFromMonster, ensureHpMax } from '../core/03-battle-model.js';
import { statBlockOf, monsterBlockInfo, openStatBlock, closeStatBlock } from './13-battle-statblock.js';
import { publishPlayerScreen, openPlayerScreen } from './13-battle-player.js';
import { saveBattleLog, loadBattleLog, battleLogPush, loadBattleNote, saveBattleNote, renderBattleLog } from './13-battle-log.js';
import { renderBattlePlace, setBattlePlace, loadBattleTurn, saveBattleTurn } from './13-battle-turn.js';
import { battleSorted, battleHpShort, battleRailTagsHtml, renderBattle, updateBattlePickBtn, woundState, woundTag, hpBarTag, deathTag, tempHpTag, hpMaxTag } from './13-battle-view.js';
import { toggleStatus, renderStatusPalette, closeStatusPalette, paletteIsOpen } from './13-battle-palette.js';
import { loadBattleLair, renderBattleLair, battleLairUse, clearBattleLair, battleLairSet, battleLairResetCur, battleLairNewRound, resetTurnCounters, useBattleCounter, battleMoraleCheck, battleMoraleAuto, battleMonsterModifier } from './13-battle-tools.js';
/* ════════════ Вкладка «Бой» ════════════ */
const STORE_BATTLE = 'shirma_battle_v1';
function loadBattle(){
  const data = safeParseRaw(ShiraStore.text(STORE_BATTLE), 'shirma_battle');
  if(Array.isArray(data) && data.length){
    battleParts = data.map(p => normalizeBattleParticipant(p));
    return true;
  }
  battleParts = []; return false;
}
let battleUndoStack = [];
let battleSavedSnap = '';
let battleTurnSnap = '';
let battleUndoBusy = false;
function battleSnapNow(){
  try{ return JSON.stringify({ parts: battleParts, turn: battleTurn, log: battleLog }); }catch(e){ return ''; }
}
function battleUndoReset(){ battleUndoStack = []; battleSavedSnap = battleSnapNow(); battleTurnSnap = battleSavedSnap; }
function restoreBattleSnap(snap){
  try{
    const o = JSON.parse(snap);
    if(!o || !Array.isArray(o.parts)) return false;
    battleParts.length = 0;
    o.parts.forEach(p=>battleParts.push(p));
    if(o.turn && battleTurn){ battleTurn = o.turn; battleSelId = o.turn.turnId; }
    if(Array.isArray(o.log)){ battleLog.length = 0; o.log.forEach(e=>battleLog.push(e)); }
    return true;
  }catch(e){ return false; }
}
function saveBattle(){
  refreshPlanIndicator();
  try{ syncBattleParticipantsToSources(); }catch(e){}
  try{ ShiraStore.setText(STORE_BATTLE, JSON.stringify(battleParts)); }catch(e){}
  if(battleUndoBusy) return;
  const now = battleSnapNow();
  if(!now) return;
  if(!battleSavedSnap){ battleSavedSnap = now; return; }
  if(now !== battleSavedSnap){
    battleUndoStack.push(battleSavedSnap);
    if(battleUndoStack.length > 30) battleUndoStack.shift();
    battleSavedSnap = now;
  }
}
// Все последствия одного подтверждения отменяются одним действием.
function commitBattlePlan(change){
  battleUndoBusy = true;
  try{ change(applyAmountTo); }finally{ battleUndoBusy = false; }
  saveBattle();
  saveBattleTurn();
  renderBattle();
}
function battleUndo(){
  if(!battleUndoStack.length){ toast('Отменять нечего'); return false; }
  const {turnId, round} = battleTurn;
  const prev = battleUndoStack.pop();
  if(!restoreBattleSnap(prev)) return false;
  if(turnId !== battleTurn.turnId ||
     round !== battleTurn.round) battleTurnSnap = prev;
  battleSavedSnap = prev;
  battleUndoBusy = true;
  try{ saveBattle(); saveBattleTurn(); saveBattleLog(); }finally{ battleUndoBusy = false; }
  renderBattle(); renderBattleLog();
  toast('Последнее действие отменено');
  return true;
}
function battleUndoTurn(){
  if(!battleTurnSnap){ toast('Отменять ход нечего'); return false; }
  if(!restoreBattleSnap(battleTurnSnap)) return false;
  battleSavedSnap = battleTurnSnap;
  battleUndoBusy = true;
  try{ saveBattle(); saveBattleTurn(); saveBattleLog(); }finally{ battleUndoBusy = false; }
  renderBattle(); renderBattleLog();
  toast('Изменения текущего хода отменены');
  return true;
}
function battleRollInit(){
  if(!battleParts.length){ toast('В бою никого нет'); return; }
  rollBattleInitiative(battleParts).forEach(({ p, roll, mod, total }) => {
    battleLogPush(`«${p.name}» — инициатива: d20 ${roll} ${mod>=0?'+':''}${mod} = ${total}`);
  });
  // План сохраняем, но накопленные срабатывания прошлой инициативы сбрасываем.
  battleTurn = { round:1, turnId:null, plan:(battleTurn.plan || []).map(entry => entry.pending ? {...entry, pending:0} : entry) };
  battleParts.forEach(resetTurnCounters);
  battleLairResetCur();
  saveBattle(); saveBattleTurn(); renderBattle();
  battleTurnSnap = battleSnapNow();
  const first = battleSorted()[0];
  toast(first ? `Первый ход: ${first.name} (${first.init})` : 'Инициатива брошена');
}
function battleInitRollOne(bid){
  const p = battleParts.find(x => x.id === bid);
  if(!p) return null;
  const res = rollBattleInitiative([p])[0];
  battleLogPush(`«${p.name}» — инициатива: d20 ${res.roll} ${res.mod>=0?'+':''}${res.mod} = ${res.total}`);
  saveBattle(); renderBattle();
  return res;
}
function battleDeathSave(bid, kind){
  const p = battleParts.find(x => x.id === bid);
  if(!p) return;
  const result = applyDeathSave(p, kind);
  if(!result) return;
  if(result.roll !== null) battleLogPush(`«${p.name}»: спасбросок от смерти d20 ${result.roll} — ${result.roll >= 10 ? 'успех' : 'провал'}`);
  if(result.dead) battleLogPush(`«${p.name}» погибает: три провала спасбросков от смерти`);
  else if(result.stable) battleLogPush(`«${p.name}» стабилизирован: три успеха спасбросков от смерти`);
  saveBattle(); renderBattle(); renderStatusPalette(p.id, null);
}
function battleSummary(){
  const opp = battleParts.filter(p=>p.side==='opp');
  if(!opp.length){ toast('В бою нет противников'); return; }
  const defeated = opp.filter(p=>p.hp!=='' && p.hp!=null && +p.hp<=0);
  const sum = list => list.reduce((n,p)=> n + (p.xp || xpForCr(p.cr || (statBlockOf(p) && statBlockOf(p).mdata && statBlockOf(p).mdata.cr)) || 0), 0);
  const got = sum(defeated), total = sum(opp);
  const text = `Побеждено ${defeated.length} из ${opp.length}. Опыт за побеждённых: ${got} XP` + (total ? ` · всего в бою: ${total} XP` : '');
  battleLogPush('Итог боя: ' + text);
  const after = ()=>{
    if(typeof window.openPartyXp === 'function'){
      toast('Итог боя записан в журнал', { action:{ label:'Начислить опыт', onClick:()=> window.openPartyXp({ fromBattle:true }) } });
    }
  };
  if(typeof uiAlert === 'function') uiAlert(text, 'Итог боя').then(after); else { toast(text); after(); }
}
function battleRoll(p, label, bonus){
  if(!p) return;
  const roll = doOneD20();
  const b = +bonus || 0;
  const total = roll + b;
  const mod = (b >= 0 ? '+' : '') + b;
  try{ showRollPopup(total, `d20 (${roll}) ${mod}`); }catch(e){}
  battleLogPush(`«${p.name}» — ${label}: d20 ${roll} ${mod} = ${total}`);
}
function battleTickStatuses(p){
  if(!p || !p.statusTurns) return false;
  let changed = false;
  Object.keys(p.statusTurns).forEach(name=>{
    const left = Math.max(0, (+p.statusTurns[name]||0) - 1);
    if(left > 0){ p.statusTurns[name] = left; return; }
    delete p.statusTurns[name];
    const idx = (p.statuses||[]).indexOf(name);
    if(idx >= 0) p.statuses.splice(idx,1);
    battleLogPush(`«${p.name}»: статус «${name}» закончился`);
    changed = true;
  });
  return changed;
}
function battleNextTurn(){
  if(!battleParts.length){ toast('В бою никого нет'); return; }
  const sorted = battleSorted();
  let i = sorted.findIndex(p=>p.id===battleTurn.turnId);
  if(i >= 0) tickBattlePlan(battleTurn.plan, 'end', sorted[i].id);
  i = i < 0 ? 0 : i + 1;
  if(i >= sorted.length){
    i = 0; battleTurn.round += 1;
    battleLairNewRound(battleTurn.round);
  }
  battleTurn.turnId = sorted[i].id;
  battleSelId = sorted[i].id;
  tickBattlePlan(battleTurn.plan, 'start', sorted[i].id);
  resetTurnCounters(sorted[i]);
  battleTickStatuses(sorted[i]);
  battleLogPush('Раунд ' + battleTurn.round + ' · ход: ' + sorted[i].name);
  saveBattle(); saveBattleTurn(); renderBattle();
  battleTurnSnap = battleSnapNow();
}
function applyBattleDamage(inp){
  const p = battleParts.find(x=>x.id===inp.dataset.bid);
  if(!p) return;
  let dmg = Math.max(0, Math.round(+inp.value)||0);
  inp.value='';
  if(dmg<=0){ if(p.hp==='') return; }
  ensureHpMax(p);
  const temp = Math.max(0, Math.round(+p.tempHp || 0));
  if(dmg > 0 && temp > 0){
    const absorbed = Math.min(temp, dmg);
    p.tempHp = temp - absorbed;
    dmg -= absorbed;
    battleLogPush(`«${p.name}»: временные ХП поглотили ${absorbed}${p.tempHp ? `, осталось ${p.tempHp}` : ' — запас исчерпан'}`);
    if(dmg === 0){ saveBattle(); renderBattle(); toast(`«${p.name}»: урон поглощён временными ХП`); return; }
  }
  const woundBefore = woundState(p);
  const cur = p.hp==='' ? 0 : (p.hp||0);
  p.hp = Math.max(0, cur - dmg);
  const deathEdge = p.side === 'char' && ((cur > 0 && p.hp === 0) || (cur === 0 && p.hp > 0));
  if(p.side === 'char'){
    if(p.hp > 0){ p.deathOk = 0; p.deathFail = 0; }
    else if(cur > 0){ p.deathOk = 0; p.deathFail = 0; }
  }
  saveBattle();
  if(deathEdge) renderBattle();
  const hpInput = document.querySelector(`.battle-list [data-bid="${p.id}"][data-field="hp"]`);
  if(hpInput) hpInput.value = p.hp;
  refreshBattleState(p);
  logWoundChange(p, woundBefore);
  if(dmg>0) toast(`«${p.name}» получил ${dmg} урона → ХП ${p.hp}`);
  if(dmg>0) battleLogPush(`«${p.name}» получил ${dmg} урона → ХП ${p.hp}`);
  if(dmg>0) checkConcentration(p, dmg);
}
/* Урон/лечение по выделенной карточке одной суммой */
function applyAmountTo(p, delta){
  if(!p) return;
  const hasHp = !(p.hp==='' || p.hp==null) || (p.hpMax!=='' && +p.hpMax>0);
  ensureHpMax(p);
  if(delta < 0){
    const temp = Math.max(0, Math.round(+p.tempHp || 0));
    if(temp > 0){
      const absorbed = Math.min(temp, -delta);
      p.tempHp = temp - absorbed;
      delta += absorbed;
      battleLogPush(`«${p.name}»: временные ХП поглотили ${absorbed}${p.tempHp ? `, осталось ${p.tempHp}` : ' — запас исчерпан'}`);
    }
    if(delta === 0){ saveBattle(); refreshBattleState(p); toast(`«${p.name}»: урон поглощён временными ХП`); return; }
  }
  const woundBefore = woundState(p);
  const cur = (p.hp==='' || p.hp==null) ? 0 : (+p.hp || 0);
  const maxHp = (+p.hpMax > 0) ? +p.hpMax : 9999;
  p.hp = Math.max(0, Math.min(maxHp, cur + delta));
  const deathEdge = p.side === 'char' && ((cur > 0 && p.hp === 0) || (cur === 0 && p.hp > 0));
  if(p.side === 'char'){
    if(p.hp > 0){ p.deathOk = 0; p.deathFail = 0; }
    else if(cur > 0){ p.deathOk = 0; p.deathFail = 0; }
  }
  saveBattle();
  refreshBattleState(p);
  if(deathEdge) renderBattle();
  logWoundChange(p, woundBefore);
  if(delta < 0){
    battleLogPush(`«${p.name}» получил ${-delta} урона → ХП ${p.hp}`);
    toast(`«${p.name}»: −${-delta} → ХП ${p.hp}`);
    checkConcentration(p, -delta);
  } else {
    battleLogPush(`«${p.name}» вылечен на ${delta} → ХП ${p.hp}`);
    toast(`«${p.name}»: +${delta} → ХП ${p.hp}`);
  }
  if(!hasHp) toast('Подсказка: укажите ХП в карточке, чтобы видеть полоску здоровья');
}

function battleStepSelected(delta){
  const p = battleParts.find(x => x.id === battleSelId);
  if(!p){ toast('Сначала выберите карточку (↑↓)'); return false; }
  applyAmountTo(p, delta);
  return true;
}

function battleDamagePicked(){
  closeStatusPalette();
  const ids = [...battlePicked];
  if(!ids.length){ toast('Отметьте участников галочками'); return; }
  uiPrompt(`Урон по отмеченным (${ids.length}): 2d6+3, «+5» — лечение, «2d6+3 огонь | Лов 14» — спасбросок:`, '').then(v=>{
    if(v === null) return;
    const raw = String(v).trim();
    const parts = raw.split(/[|;]/);
    let left = parts[0].trim();
    const saveSpec = parts[1] ? parts[1].trim() : '';
    const healInput = /^\+/.test(left);
    let type = '';
    if(!healInput){
      const tm = left.match(/^(.*?)\s+([А-Яа-яЁёA-Za-z]+)$/);
      if(tm){ left = tm[1].trim(); type = tm[2].toLowerCase(); }
    }
    const parsed = parseBattleDamage(left);
    if(!parsed){ uiAlert('Не понял значение: «' + String(v) + '»'); return; }
    if(parsed.rolled) battleLogPush(`Бросок урона: ${parsed.rolled} = ${parsed.amount}`);
    let saveIdx = -1, dc = 0;
    if(saveSpec && !parsed.heal){
      const sm = saveSpec.match(/^([А-Яа-яЁёA-Za-z]+)\s*(?:СЛ|DC|сл|dc)?\s*(\d{1,2})$/);
      if(sm){ const k = sm[1].toLowerCase(); if(k in SAVE_AB){ saveIdx = SAVE_AB[k]; dc = +sm[2]; } }
    }
    ids.forEach(id => {
      const p = battleParts.find(x => x.id === id);
      if(!p) return;
      let amt = parsed.amount;
      if(!parsed.heal){
        const before = amt;
        if(type) amt = defenseAdjust(p, amt, type);
        if(amt !== before) battleLogPush(`«${p.name}»: ${amt === 0 ? 'иммунитет' : amt < before ? 'сопротивление' : 'уязвимость'} к типу «${type}» — урон ${before} → ${amt}`);
        if(saveIdx >= 0){
          const bonus = saveBonusOf(p, saveIdx);
          const roll = 1 + Math.floor(Math.random() * 20);
          const total = roll + bonus;
          const ok = total >= dc;
          battleLogPush(`«${p.name}»: спасбросок ${SAVE_LABEL[saveIdx]} d20 ${roll} ${bonus >= 0 ? '+' : ''}${bonus} = ${total} против Сл ${dc} — ${ok ? 'успех' : 'провал'}`);
          if(ok) amt = Math.floor(amt / 2);
        }
      }
      applyAmountTo(p, parsed.heal ? amt : -amt);
    });
    battlePicked.clear();
    renderBattle();
  });
}

/* Диалог быстрого урона: число, 2d6+3 или +5 для лечения */
function battleDamageDialog(){
  closeStatusPalette();
  const p = battleParts.find(x=>x.id===battleSelId);
  if(!p){ toast('Сначала выберите карточку (↑↓)'); return; }
  uiPrompt(`Урон по «${p.name}» (можно 2d6+3, «+5» — лечение):`, '').then(v=>{
    if(v===null) return;
    const parsed = parseBattleDamage(v);
    if(!parsed){ uiAlert('Не понял значение: «'+String(v)+'»'); return; }
    if(parsed.rolled){ battleLogPush(`Бросок урона: ${parsed.rolled} = ${parsed.amount}`); toast(`${parsed.rolled} → ${parsed.amount}`); }
    applyAmountTo(p, parsed.heal ? parsed.amount : -parsed.amount);
  });
}

/* Состояние живёт в 01-state-data.js. */
function logWoundChange(p, before){
  const after = woundState(p);
  if(after===before) return;
  if(after) battleLogPush(`«${p.name}» — ${woundLabel(after)} (ХП ${p.hp}/${p.hpMax})`);
  else if(before) battleLogPush(`«${p.name}» — состояние в норме (ХП ${p.hp}/${p.hpMax})`);
  if(p.side === 'opp' && before === '' && (after === 'wounded' || after === 'critical') && !p.moraleChecked && p.hp !== '' && p.hp != null && +p.hp > 0){
    battleMoraleAuto(p);
  }
}
function refreshBattleState(p){
  if(!p) return;
  const card = document.querySelector(`.battle-card[data-bid="${p.id}"]`);
  if(card){
    const hpEl = card.querySelector('.ri-hp');
    if(hpEl) hpEl.textContent = battleHpShort(p);
    const barEl = card.querySelector('.ri-hpbar');
    if(barEl) barEl.innerHTML = hpBarTag(p);
    const tagsEl = card.querySelector('.ri-tags');
    if(tagsEl) tagsEl.innerHTML = battleRailTagsHtml(p);
    const nameEl = card.querySelector('.ri-name-text');
    if(nameEl && nameEl.textContent !== String(p.name || '')) nameEl.textContent = p.name || '';
  }
  const hero = document.querySelector(`.arena-hero[data-bid="${p.id}"]`);
  if(hero){
    const hpInput = hero.querySelector('.bt-hp');
    if(hpInput && hpInput.value !== String(p.hp)) hpInput.value = p.hp;
    const nameInput = hero.querySelector('.bt-name');
    if(nameInput && nameInput.value !== String(p.name || '')) nameInput.value = p.name || '';
    const acInput = hero.querySelector('.bt-ac');
    if(acInput && acInput.value !== String(p.ac)) acInput.value = p.ac;
    const barEl = hero.querySelector('.arena-hp-bar');
    if(barEl) barEl.innerHTML = hpBarTag(p);
    const maxEl = hero.querySelector('.arena-hpmax');
    if(maxEl) maxEl.innerHTML = hpMaxTag(p);
    const tagsEl = hero.querySelector('.arena-hp-tags');
    if(tagsEl) tagsEl.innerHTML = tempHpTag(p) + deathTag(p);
    const woundEl = hero.querySelector('.arena-wound');
    if(woundEl) woundEl.innerHTML = woundTag(p);
  }
}

function battleParticipantFromBlock(b){
  const side = b.type === 'mob' ? 'opp' : 'char';
  const md = b.mdata || {};
  const pr = b.props || {};
  const info = monsterBlockInfo(b);
  const ac = side === 'opp' ? info.ac : (pr['Броня КК'] ?? pr['КД'] ?? pr['AC'] ?? '');
  const hp = side === 'opp' ? info.hp : (hpMaxOf(b) || (pr['ХП'] ?? pr['HP'] ?? ''));
  const init = side === 'opp' ? info.init : (pr['Инициат'] ?? pr['Иниц'] ?? '');
  const acts = side === 'opp' ? info.acts : [];
  const cr = side === 'opp' ? info.cr : (md.cr ? String(md.cr) : '');
  const rec = makeBattleParticipant({
    srcId: b.id, name: b.title || 'Участник', side,
    ac, hp, hpMax: hp, init, initMod: init,
    sp: side === 'opp' ? (info.sp || md.sp || '') : (pr['Скорость'] || ''),
    xp: side === 'opp' ? xpForCr(info.cr) : 0,
    cr,
    atk: side === 'opp' ? (b.attack != null ? b.attack : '') : '',
    acts,
    legendaryMax: side === 'opp' ? detectLegendaryMax(acts) : 0,
    reactionsMax: side === 'opp' ? detectReactionsMax(acts) : 1
  });
  if(side === 'opp'){
    rec.stats = Array.isArray(b.stats)
      ? b.stats.slice()
      : (Array.isArray(info.md.ab_list) ? info.md.ab_list.map(x => x && x.v) : null);
    rec.imm = info.imm || '';
    rec.sav = info.sav || '';
  }
  return rec;
}
/* Синхронизация участника боя с карточкой на ширме и токеном на карте */
function syncBattleParticipantToSource(p){
  if(!p || !p.srcId) return false;
  let b = null;
  try{ if(typeof findBlock === 'function') b = findBlock(p.srcId); }catch(e){ b = null; }
  let changed = false;
  if(b){
    const pr = b.props || (b.props = {});
    const max = (+p.hpMax > 0) ? Math.round(+p.hpMax) : 0;
    if(max > 0 && Number(hpMaxOf(b)) !== max){
      if(b.type === 'mob' && pr['ХП'] == null && pr['HP'] != null) pr['HP'] = String(max);
      else pr['ХП'] = String(max);
      changed = true;
    }
    const cur = (p.hp === '' || p.hp == null) ? null : Math.max(0, Math.round(+p.hp));
    if(cur !== null && max > 0){
      const dmg = Math.max(0, max - Math.min(max, cur));
      if(Math.round(+b.dmg || 0) !== dmg){ b.dmg = dmg; changed = true; }
    }
    if(p.ac !== '' && p.ac != null){
      const key = b.type === 'mob' ? 'КД' : 'Броня КК';
      if(String(pr[key] == null ? '' : pr[key]) !== String(p.ac)){ pr[key] = String(p.ac); changed = true; }
    }
    if(changed && typeof save === 'function') save();
  }
  let tokenChanged = false;
  try{
    if(Array.isArray(maps)){
      maps.forEach(m => {
        (m.markers || []).forEach(k => {
          if(!k || (k.kind !== 'pc' && k.kind !== 'mob')) return;
          const linked = (p.srcId && k.blockId === p.srcId) || (k.battleId && k.battleId === p.id);
          if(!linked) return;
          const max = (+p.hpMax > 0) ? Math.round(+p.hpMax) : null;
          const cur = (p.hp === '' || p.hp == null) ? null : Math.max(0, Math.round(+p.hp));
          if(max !== null && k.hpMax !== max){ k.hpMax = max; tokenChanged = true; }
          if(cur !== null && k.hp !== cur){ k.hp = cur; tokenChanged = true; }
        });
      });
    }
  }catch(e){}
  if(tokenChanged){
    try{ if(typeof saveMap === 'function') saveMap(); }catch(e){}
    try{ if(typeof currentTab !== 'undefined' && currentTab === 'map' && typeof renderMap === 'function') renderMap(); }catch(e){}
  }
  return changed || tokenChanged;
}
function syncBattleParticipantsToSources(){
  let any = false;
  if(!Array.isArray(battleParts)) return false;
  battleParts.forEach(p => { if(syncBattleParticipantToSource(p)) any = true; });
  return any;
}
const SAVE_AB = { сил:0, str:0, лов:1, dex:1, тел:2, con:2, инт:3, int:3, мдр:4, муд:4, wis:4, хар:5, cha:5 };
const SAVE_LABEL = ['Сил','Лов','Тел','Инт','Мдр','Хар'];
function saveBonusOf(p, idx){
  const md = (()=>{ try{ const b = statBlockOf(p); return b && b.mdata ? b.mdata : null; }catch(e){ return null; } })();
  const text = String(p.sav || (md && md.sav) || '');
  const m = text.match(new RegExp('(?:' + SAVE_LABEL[idx] + '|' + SAVE_LABEL[idx].toUpperCase() + '\\w{0,2})\\s*([+\\-−]\\d+)'));
  if(m) return parseInt(String(m[1]).replace('−','-'),10) || 0;
  const stats = p.stats || (md && md.stats) || null;
  const v = stats && stats[idx] != null ? +stats[idx] : 10;
  return Math.floor((v - 10) / 2);
}
function defenseAdjust(p, amount, type){
  if(!type || !amount) return amount;
  const md = (()=>{ try{ const b = statBlockOf(p); return b && b.mdata ? b.mdata : null; }catch(e){ return null; } })();
  const text = String(p.imm || (md && md.imm) || '').toLowerCase();
  const t = String(type).toLowerCase();
  const seg = (re) => { const m = text.match(re); return m ? m[1] : ''; };
  if(seg(/иммунитет к урону:([^;.]*)/).includes(t)) return 0;
  if(seg(/сопротивлени[ея][^:]*:([^;.]*)/).includes(t)) return Math.floor(amount / 2);
  if(seg(/уязвимост[ьи][^:]*:([^;.]*)/).includes(t)) return amount * 2;
  return amount;
}
function addBlockToBattle(b, quiet){
  if(!b) return;
  const rec = battleParticipantFromBlock(b);
  battleParts.push(rec);
  saveBattle(); renderBattle();
  if(quiet !== true){
    toast('«'+rec.name+'» добавлен(а) в бой');
    showTab('battle');
  }
}
function battleAdd(side, preset){
  const base = (preset !== undefined && preset !== null && String(preset).trim())
    ? String(preset).trim()
    : (side==='opp' ? 'Противник' : 'Персонаж');
  const same = battleParts.filter(p => p.name === base || p.name.indexOf(base + ' ') === 0).length;
  const name = (same ? base + ' ' + (same + 1) : base).slice(0,60);
  const rec = makeBattleParticipant({ name, side });
  battleParts.push(rec);
  battleSelId = rec.id;
  saveBattle(); renderBattle();
  battleLogPush(`«${name}» добавлен в бой`);
  const nm = document.querySelector('.arena-hero .bt-name');
  if(nm){ nm.focus(); if(nm.select) nm.select(); }
  else { const card = document.querySelector(`.battle-card[data-bid="${rec.id}"]`); if(card) card.focus(); }
}
/* ── Быстрые статусы и клавиатура в бою ── */
/* Состояние живёт в 01-state-data.js. */
/* Состояние живёт в 01-state-data.js. */
/* Состояние живёт в 01-state-data.js. */
const battlePicked = new Set();


function conModOf(p){
  try{
    const b = (p && p.srcId && typeof findBlock==='function') ? findBlock(p.srcId) : null;
    if(b && Array.isArray(b.stats) && b.stats.length >= 3){
      const v = +b.stats[2];
      if(isFinite(v)) return Math.floor((v-10)/2);
    }
  }catch(e){}
  return 0;
}
function dropConcentrationIfDown(p){
  if(!p || p.hp==='' || p.hp==null) return false;
  if((+p.hp || 0) > 0) return false;
  const arr = p.statuses || [];
  const i = arr.indexOf('Концентрация');
  if(i < 0) return false;
  arr.splice(i, 1);
  saveBattle();
  battleLogPush(`«${p.name}»: ХП 0 — концентрация снята`);
  return true;
}
function checkConcentration(p, dmg){
  if(!p || !(p.statuses||[]).includes('Концентрация') || !(dmg>0)) return;
  if(p.hp!=='' && (+p.hp || 0) <= 0){
    if(dropConcentrationIfDown(p)) renderBattle();
    return;
  }
  const dc = Math.max(10, Math.floor(dmg/2));
  const mod = conModOf(p);
  const roll = 1 + Math.floor(Math.random()*20);
  const total = roll + mod;
  const ok = total >= dc;
  const modTxt = mod ? (' ' + (mod>0?'+':'') + mod) : '';
  battleLogPush(`«${p.name}»: концентрация Сл ${dc} — бросок ${roll}${modTxt} = ${total}, ${ok?'успех':'провал'}`);
  if(ok) toast(`Концентрация удержана: ${total} ≥ ${dc}`);
  else toast(`Концентрация сорвана: ${total} < ${dc}`);
  if(!ok){
    p.statuses = (p.statuses||[]).filter(x=>x!=='Концентрация');
    saveBattle();
  }
  renderBattle();
}
Object.assign(window, {
  addBlockToBattle, battleParticipantFromMonster, battleParticipantFromBlock, syncBattleParticipantToSource, syncBattleParticipantsToSources, renderBattle, saveBattle, setBattlePlace, battleLogPush, modOfLabel, parseSaves, attackBonusOf, makeBattleParticipant, applyBattleDamage, checkConcentration, battlePicked, battleDamagePicked, battleUndo, battleUndoTurn, publishPlayerScreen, openPlayerScreen,
  battleLairUse, battleLairSet, useBattleCounter, battleMoraleCheck, battleMoraleAuto, battleMonsterModifier, battleStepSelected, detectLegendaryMax, detectReactionsMax, resetTurnCounters, renderBattleLair, loadBattleLair
});

export { commitBattlePlan, publishPlayerScreen, openPlayerScreen, battleUndo, battleUndoTurn, battleUndoReset, renderBattlePlace, setBattlePlace, loadBattleTurn, saveBattleTurn, saveBattleLog, loadBattleLog, battleLogPush, loadBattleNote, saveBattleNote, renderBattleLog, loadBattle, saveBattle, battleRollInit, battleInitRollOne, battleDeathSave, battleSummary, battleSorted, renderBattle, updateBattlePickBtn, parseSaves, attackBonusOf, battleRoll, statBlockOf, modOfLabel, openStatBlock, closeStatBlock, battleNextTurn, applyBattleDamage, battleDamagePicked, battleDamageDialog, ensureHpMax, woundState, logWoundChange, refreshBattleState, makeBattleParticipant, battleParticipantFromBlock, battleParticipantFromMonster, syncBattleParticipantToSource, syncBattleParticipantsToSources, addBlockToBattle, battleAdd, battlePicked, toggleStatus, renderStatusPalette, closeStatusPalette, paletteIsOpen, conModOf, dropConcentrationIfDown, checkConcentration, battleLairUse, battleLairSet, clearBattleLair, loadBattleLair, renderBattleLair, useBattleCounter, battleMoraleCheck, battleMoraleAuto, battleMonsterModifier, battleStepSelected, detectLegendaryMax, detectReactionsMax, resetTurnCounters };
