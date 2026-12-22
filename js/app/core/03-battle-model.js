import { numField } from './02-rules.js';

/* Чистые переходы состояния боя: загрузка, инициатива, смерть, разбор урона. */

/**
 * Приводит сохранённого участника к актуальной форме.
 * @param {Object} raw
 * @returns {Object}
 */
function normalizeBattleParticipant(raw){
  const p = raw || {};
  const side = p.side === 'char' ? 'char' : 'opp';
  return {
    id: String(p.id || (typeof uniq === 'function' ? uniq() : 'b' + Date.now())),
    name: String(p.name || 'Участник').slice(0, 60),
    side,
    ac: numField(p.ac),
    hp: numField(p.hp),
    hpMax: numField(p.hpMax !== undefined && p.hpMax !== '' ? p.hpMax : p.hp),
    init: numField(p.init),
    atk: p.atk === undefined ? '' : numField(p.atk),
    initMod: p.initMod !== undefined ? numField(p.initMod) : (p.init !== undefined && p.init !== '' ? numField(p.init) : ''),
    tempHp: Math.max(0, Math.round(+p.tempHp || 0)),
    deathOk: Math.max(0, Math.min(3, Math.round(+p.deathOk || 0))),
    deathFail: Math.max(0, Math.min(3, Math.round(+p.deathFail || 0))),
    xp: Math.max(0, Math.round(+p.xp || 0)),
    cr: p.cr ? String(p.cr) : '',
    statuses: Array.isArray(p.statuses) ? p.statuses.slice(0, 20).map(x => String(x)) : [],
    statusTurns: (p.statusTurns && typeof p.statusTurns === 'object')
      ? Object.fromEntries(Object.entries(p.statusTurns).filter(([, v]) => typeof v === 'number' && v > 0).slice(0, 20))
      : {},
    legendaryMax: Math.max(0, Math.min(9, Math.round(+p.legendaryMax || 0))),
    legendaryCur: Math.max(0, Math.min(9, Math.round(+p.legendaryCur || 0))),
    reactionsMax: Math.max(0, Math.min(3, p.reactionsMax == null || p.reactionsMax === '' ? 1 : Math.round(+p.reactionsMax || 0))),
    reactionsCur: Math.max(0, Math.min(3, p.reactionsCur == null || p.reactionsCur === '' ? 1 : Math.round(+p.reactionsCur || 0))),
    morale: p.morale === 'broken' ? 'broken' : '',
    moraleChecked: !!p.moraleChecked,
    mods: Array.isArray(p.mods) ? p.mods.slice(0, 6).map(x => String(x)) : [],
    xpCounted: !!p.xpCounted,
    acts: Array.isArray(p.acts) ? p.acts.slice(0, 40).map(a => ({ tag: String((a && a.tag) || ''), text: String((a && a.text) || '') })) : [],
    applied: Array.isArray(p.applied) ? p.applied.slice(0, 40).map(x => String(x)) : [],
    srcId: p.srcId ? String(p.srcId) : '',
    collapsed: !!p.collapsed,
    detailsOpen: !!p.detailsOpen
  };
}

/** @param {Object} p @returns {number} */
function battleInitModifier(p){
  if(!p) return 0;
  const mod = Number(p.initMod);
  if(p.initMod !== '' && p.initMod != null && isFinite(mod)) return mod;
  const cur = Number(p.init);
  return isFinite(cur) ? cur : 0;
}

/**
 * Бросает инициативу всем участникам и меняет их местами в состоянии.
 * @param {Array<Object>} parts
 * @param {Function} [random]
 * @returns {Array<{p:Object,roll:number,mod:number,total:number}>}
 */
function rollBattleInitiative(parts, random){
  const rnd = typeof random === 'function' ? random : Math.random;
  const rolls = [];
  (parts || []).forEach(p => {
    const mod = battleInitModifier(p);
    const roll = 1 + Math.floor(rnd() * 20);
    p.initMod = mod;
    p.init = roll + mod;
    rolls.push({ p, roll, mod, total:p.init });
  });
  return rolls;
}

/**
 * Ручной или брошенный спасбросок от смерти.
 * @param {Object} p
 * @param {'ok'|'fail'|'roll'|'reset'} kind
 * @param {Function} [random]
 * @returns {{roll:number|null,dead:boolean,stable:boolean}|null}
 */
function applyDeathSave(p, kind, random){
  if(!p || p.side !== 'char') return null;
  const rnd = typeof random === 'function' ? random : Math.random;
  p.deathOk = Math.max(0, Math.min(3, +p.deathOk || 0));
  p.deathFail = Math.max(0, Math.min(3, +p.deathFail || 0));
  let roll = null;
  if(kind === 'reset'){ p.deathOk = 0; p.deathFail = 0; }
  else if(kind === 'ok'){ p.deathOk = Math.min(3, p.deathOk + 1); }
  else if(kind === 'fail'){ p.deathFail = Math.min(3, p.deathFail + 1); }
  else if(kind === 'roll'){
    roll = 1 + Math.floor(rnd() * 20);
    if(roll === 20) p.deathOk = Math.min(3, p.deathOk + 2);
    else if(roll === 1) p.deathFail = Math.min(3, p.deathFail + 2);
    else if(roll >= 10) p.deathOk = Math.min(3, p.deathOk + 1);
    else p.deathFail = Math.min(3, p.deathFail + 1);
  }
  let dead = false, stable = false;
  if(p.deathFail >= 3){
    dead = true;
    p.deathOk = 0;
    p.statuses = Array.isArray(p.statuses) ? p.statuses : [];
    if(!p.statuses.includes('Без сознания')) p.statuses.push('Без сознания');
  } else if(p.deathOk >= 3){
    stable = true;
    p.deathOk = 3;
    p.statuses = Array.isArray(p.statuses) ? p.statuses : [];
    if(!p.statuses.includes('Стабилен')) p.statuses.push('Стабилен');
  }
  return { roll, dead, stable };
}

/**
 * Разбор значения урона: 7, 2d6+3, +5 — лечение.
 * @param {*} raw
 * @param {Function} [random]
 * @returns {{amount:number,heal:boolean,rolled?:string}|null}
 */
function parseBattleDamage(raw, random){
  const text = String(raw || '').replace(/\s+/g, '');
  if(!text) return null;
  if(/^\+\d+$/.test(text)) return { amount: parseInt(text.replace(/\D/g, ''), 10), heal: true };
  if(/^-?\d+$/.test(text)){
    const n = parseInt(text, 10);
    return n < 0 ? { amount: -n, heal: true } : { amount: n, heal: false };
  }
  const m = /^(\d+)d(\d+)(?:([+-])(\d+))?$/i.exec(text);
  if(!m) return null;
  const rnd = typeof random === 'function' ? random : Math.random;
  const n = Math.min(100, +m[1]), d = Math.min(1000, +m[2]);
  let total = 0;
  for(let i = 0; i < n; i++) total += 1 + Math.floor(rnd() * d);
  total += (m[3] === '-' ? -1 : 1) * (+m[4] || 0);
  return { amount: Math.max(0, total), heal: false, rolled: text };
}

/* Пилот ES-модуля: переходы боя доступны классическому коду через window. */
Object.assign(window, {
  normalizeBattleParticipant, rollBattleInitiative, applyDeathSave, parseBattleDamage
});

export {
  normalizeBattleParticipant, battleInitModifier, rollBattleInitiative,
  applyDeathSave, parseBattleDamage
};
