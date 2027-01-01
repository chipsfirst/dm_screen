import { ShiraStore } from '../core/00-storage.js';
import { ensureHpMax } from '../core/03-battle-model.js';
import { statBlockOf } from './13-battle-statblock.js';
import { renderBattle } from './13-battle-view.js';
import { battleLogPush } from './13-battle-log.js';
import { MONSTER_MOD_LABEL } from './13-battle-palette.js';

/* ── Легендарные действия, реакции, логово, мораль и модификаторы монстров ── */
const STORE_BATTLE_LAIR = 'shirma_battle_lair_v1';
let battleLair = { max: 0, cur: 0 };
function loadBattleLair(){
  try{
    const d = JSON.parse(ShiraStore.text(STORE_BATTLE_LAIR) || 'null');
    if(d && typeof d === 'object'){
      const max = Math.max(0, Math.min(9, Math.round(+d.max || 0)));
      battleLair = { max, cur: Math.max(0, Math.min(max, Math.round(+d.cur || 0))) };
    }
  }catch(e){ battleLair = { max: 0, cur: 0 }; }
}
function saveBattleLair(){ try{ ShiraStore.setText(STORE_BATTLE_LAIR, JSON.stringify(battleLair)); }catch(e){} }
function renderBattleLair(){
  const btn = document.getElementById('battleLair');
  if(!btn) return;
  if(battleLair.max <= 0){ btn.hidden = true; return; }
  btn.hidden = false;
  btn.textContent = 'Логово ' + battleLair.cur + '/' + battleLair.max;
  btn.classList.toggle('spent', battleLair.cur <= 0);
  btn.title = `Действия логова (инициатива 20): осталось ${battleLair.cur} из ${battleLair.max}. Клик — потратить, Shift+клик — настроить. Восстанавливаются в новом раунде.`;
}
function battleLairUse(){
  if(battleLair.max <= 0){ battleLairSet(); return; }
  if(battleLair.cur <= 0){ toast('Действия логова на этот раунд закончились — восстановятся в новом раунде'); return; }
  battleLair.cur--;
  saveBattleLair(); renderBattleLair();
  battleLogPush(`Действие логова (инициатива 20) — осталось ${battleLair.cur}/${battleLair.max}`);
}
function clearBattleLair(){
  battleLair = { max:0, cur:0 };
  saveBattleLair(); renderBattleLair();
}
function battleLairSnapshot(){
  return { max: battleLair.max, cur: battleLair.cur };
}
function restoreBattleLairSnapshot(snap){
  if(!snap || typeof snap !== 'object') return;
  const max = Math.max(0, Math.min(9, Math.round(+snap.max || 0)));
  battleLair = { max, cur: Math.max(0, Math.min(max, Math.round(+snap.cur || 0))) };
  saveBattleLair(); renderBattleLair();
}
function battleLairSet(){
  uiPrompt('Действия логова за раунд (0 — выключить):', String(battleLair.max || 3), { title:'Действия логова' }).then(v=>{
    if(v === null) return;
    const n = Math.max(0, Math.min(9, Math.round(+String(v).replace(',', '.')) || 0));
    battleLair = { max:n, cur:n };
    saveBattleLair(); renderBattleLair();
    if(n) battleLogPush(`Логово: ${n} действий в раунд (инициатива 20)`);
  });
}
function battleLairResetCur(){
  if(battleLair.max > 0){ battleLair.cur = battleLair.max; saveBattleLair(); }
}
function battleLairNewRound(round){
  if(battleLair.max > 0){
    battleLair.cur = battleLair.max;
    saveBattleLair(); renderBattleLair();
    battleLogPush(`Новый раунд ${round}: действия логова восстановлены (${battleLair.max})`);
  }
}
function resetTurnCounters(p){
  if(!p) return;
  if(p.legendaryMax > 0) p.legendaryCur = p.legendaryMax;
  if(p.reactionsMax > 0) p.reactionsCur = p.reactionsMax;
}
function useBattleCounter(bid, kind){
  const p = battleParts.find(x => x.id === bid);
  if(!p) return;
  const maxKey = kind === 'legendary' ? 'legendaryMax' : 'reactionsMax';
  const curKey = kind === 'legendary' ? 'legendaryCur' : 'reactionsCur';
  const label = kind === 'legendary' ? 'легендарное действие' : 'реакция';
  if(!(p[maxKey] > 0)){ toast(kind === 'legendary' ? 'У этого участника нет легендарных действий' : 'Реакций нет'); return; }
  if((p[curKey] || 0) > 0){
    p[curKey]--;
    battleLogPush(`«${p.name}»: ${label} — осталось ${p[curKey]}/${p[maxKey]}`);
    toast(`«${p.name}»: ${label}, осталось ${p[curKey]}/${p[maxKey]}`);
  } else {
    p[curKey] = p[maxKey];
    toast(`Сброс счётчика: ${label} ${p[curKey]}/${p[maxKey]}`);
  }
  saveBattle(); renderBattle();
}
/* ── Мораль: противник на половине ХП проверяет, не дрогнул ли ── */
function battleMoraleCheck(p, opts){
  if(!p) return null;
  const o = opts || {};
  const rnd = typeof o.random === 'function' ? o.random : Math.random;
  const dc = Math.max(5, Math.min(30, Math.round(+o.dc || 10)));
  const md = (()=>{ try{ const b = statBlockOf(p); return b && b.mdata ? b.mdata : null; }catch(e){ return null; } })();
  let mod;
  const savText = String(p.sav || (md && md.sav) || '');
  const m = savText.match(/Мдр\s*([+\-−]\d+)/i);
  if(m) mod = parseInt(String(m[1]).replace('−', '-'), 10) || 0;
  else {
    const stats = p.stats || (md && md.stats) || null;
    const wis = stats && stats[4] != null ? +stats[4] : 10;
    mod = Math.floor((wis - 10) / 2);
  }
  const roll = 1 + Math.floor(rnd() * 20);
  const total = roll + mod;
  const ok = total >= dc;
  p.moraleChecked = true;
  p.morale = ok ? '' : 'broken';
  const modTxt = (mod >= 0 ? '+' : '') + mod;
  battleLogPush(`«${p.name}»: проверка морали (ХП ≤ половины) — Мдр d20 ${roll} ${modTxt} = ${total} против Сл ${dc} — ${ok ? 'держится' : 'дрогнул, хочет бежать'}`);
  saveBattle();
  try{ renderBattle(); }catch(e){}
  if(!o.silent){
    if(ok) toast(`«${p.name}» держится (${total} ≥ ${dc})`);
    else toast(`«${p.name}» дрогнул — хочет бежать`, { action:{ label:'Снять', onClick:()=>{ p.morale = ''; p.moraleChecked = true; saveBattle(); renderBattle(); } } });
  }
  return { roll, mod, total, dc, ok };
}
function battleMoraleAuto(p){
  if(!p || p.side !== 'opp' || p.moraleChecked) return null;
  if(p.hp === '' || p.hp == null || +p.hp <= 0) return null;
  return battleMoraleCheck(p, { silent:false });
}
/* ── Модификаторы монстров на лету ── */
function battleMonsterModifier(p, kind){
  if(!p || !MONSTER_MOD_LABEL[kind]) return false;
  p.mods = Array.isArray(p.mods) ? p.mods : [];
  if(p.mods.includes(kind)){ toast('Модификатор «' + MONSTER_MOD_LABEL[kind] + '» уже применён'); return false; }
  ensureHpMax(p);
  const max = hpMaxNum(p.hpMax) || Math.max(0, Math.round(+p.hp || 0));
  const cur = hpCurNum(p.hp);
  if(kind === 'elite'){
    const nmax = Math.max(1, Math.round(max * 1.5));
    p.hpMax = nmax;
    if(cur !== null) p.hp = Math.min(nmax, Math.round(cur * 1.5));
    const ac = +p.ac;
    if(p.ac !== '' && p.ac != null && isFinite(ac)) p.ac = ac + 1;
    p.xp = Math.max(0, Math.round((+p.xp || 0) * 2));
    if(!Array.isArray(p.applied)) p.applied = [];
    p.applied.push('Элитный: ХП ×1.5, КД +1, опыт ×2');
    battleLogPush(`«${p.name}» — элитный вариант: ХП ${p.hp}/${p.hpMax}, КД +1, опыт ×2`);
  } else if(kind === 'chief'){
    const nmax = Math.max(1, Math.round(max * 1.25));
    p.hpMax = nmax;
    if(cur !== null) p.hp = Math.min(nmax, Math.round(cur * 1.25));
    if(p.atk !== '' && p.atk != null && isFinite(+p.atk)) p.atk = +p.atk + 2;
    if(!Array.isArray(p.acts)) p.acts = [];
    p.acts.push({ tag:'Бонус', text:'Командный клич (бонусное действие): союзники в 30 фт получают преимущество на броски атаки до начала вашего следующего хода.' });
    if(!Array.isArray(p.applied)) p.applied = [];
    p.applied.push('Вождь: ХП ×1.25, атака +2, командный клич');
    battleLogPush(`«${p.name}» — вождь: ХП ${p.hp}/${p.hpMax}, атака +2, бонус «Командный клич»`);
  } else {
    const nmax = Math.max(1, max);
    p.hpMax = nmax;
    p.hp = Math.max(1, Math.floor(nmax / 2));
    if(!Array.isArray(p.applied)) p.applied = [];
    p.applied.push('Раненый: ХП на половине');
    battleLogPush(`«${p.name}» — ранее раненый: ХП ${p.hp}/${p.hpMax}`);
  }
  p.mods.push(kind);
  saveBattle(); renderBattle();
  toast('Монстр изменён: ' + MONSTER_MOD_LABEL[kind]);
  return true;
}

export { loadBattleLair, saveBattleLair, renderBattleLair, battleLairUse, clearBattleLair, battleLairSet, battleLairResetCur, battleLairNewRound, battleLairSnapshot, restoreBattleLairSnapshot, resetTurnCounters, useBattleCounter, battleMoraleCheck, battleMoraleAuto, battleMonsterModifier };
