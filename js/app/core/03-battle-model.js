import { numField, xpForCr } from './02-rules.js';

/* Чистые переходы состояния боя: загрузка, инициатива, смерть, разбор урона. */

/**
 * Приводит эффект с напоминанием к актуальной форме.
 * @param {Object} raw
 * @returns {Object|null}
 */
function normalizeBattleEffect(raw){
  if(!raw || typeof raw !== 'object') return null;
  const label = String(raw.label || '').trim().slice(0, 120);
  if(!label) return null;
  const when = ['start','end','rounds','manual'].includes(raw.when) ? raw.when : 'manual';
  const rounds = Math.max(1, Math.min(99, Math.round(+raw.rounds || 1)));
  return {
    id: String(raw.id || ('ef' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36))),
    label,
    when,
    rounds,
    left: when === 'rounds' ? Math.max(0, Math.min(rounds, Math.round(+raw.left) || 0)) : 0,
    done: !!raw.done,
    prompt: !!raw.prompt
  };
}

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
    statuses: Array.isArray(p.statuses) ? p.statuses.slice(0, 20).map(x => String(x).slice(0, 40)) : [],
    statusTurns: (p.statusTurns && typeof p.statusTurns === 'object')
      ? Object.fromEntries(Object.entries(p.statusTurns).filter(([, v]) => typeof v === 'number' && v > 0).slice(0, 20).map(([k, v]) => [String(k).slice(0, 40), v]))
      : {},
    legendaryMax: Math.max(0, Math.min(9, Math.round(+p.legendaryMax || 0))),
    legendaryCur: Math.max(0, Math.min(9, Math.round(+p.legendaryCur || 0))),
    reactionsMax: Math.max(0, Math.min(3, p.reactionsMax == null || p.reactionsMax === '' ? 1 : Math.round(+p.reactionsMax || 0))),
    reactionsCur: Math.max(0, Math.min(3, p.reactionsCur == null || p.reactionsCur === '' ? 1 : Math.round(+p.reactionsCur || 0))),
    morale: p.morale === 'broken' ? 'broken' : '',
    moraleChecked: !!p.moraleChecked,
    mods: Array.isArray(p.mods) ? p.mods.slice(0, 6).map(x => String(x).slice(0, 40)) : [],
    xpCounted: !!p.xpCounted,
    acts: Array.isArray(p.acts) ? p.acts.slice(0, 40).map(a => ({ tag: String((a && a.tag) || ''), text: String((a && a.text) || '') })) : [],
    sp: p.sp ? String(p.sp).slice(0, 120) : '',
    stats: Array.isArray(p.stats) ? p.stats.slice(0, 6).map(x => Math.max(0, Math.round(+x) || 0)) : null,
    imm: p.imm ? String(p.imm).slice(0, 300) : '',
    sav: p.sav ? String(p.sav).slice(0, 300) : '',
    applied: Array.isArray(p.applied) ? p.applied.slice(0, 40).map(x => String(x)) : [],
    srcId: p.srcId ? String(p.srcId) : '',
    collapsed: !!p.collapsed,
    detailsOpen: !!p.detailsOpen,
    skipped: !!p.skipped,
    initRolled: !!p.initRolled,
    effects: Array.isArray(p.effects) ? p.effects.map(normalizeBattleEffect).filter(Boolean).slice(0, 30) : []
  };
}

/** Участник выбыл: максимум ХП известен, текущие ХП опустились до нуля. */
function battleParticipantDown(p){
  if(!p || p.hp === '' || p.hp == null || p.hpMax === '' || p.hpMax == null) return false;
  const hp = +p.hp, max = +p.hpMax;
  return Number.isFinite(hp) && Number.isFinite(max) && max > 0 && hp <= 0;
}

/** Участник получает ходы, пока его явно не убрали из очереди. 0 ХП место сохраняет. */
function battleParticipantActive(p){
  return !!p && !p.skipped;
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
    p.initRolled = true;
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

/**
 * Спасброски из строки «Сил +5, Лов −2; Тел 3».
 * @param {*} str
 * @returns {Array<{label:string,bonus:number}>}
 */
function parseSaves(str){
  const out = [];
  String(str||'').split(/[,;]/).forEach(part=>{
    const m = part.trim().match(/^([А-Яа-яЁёA-Za-z][А-Яа-яЁёA-Za-z .\-]*?)\s*([+\-−]\s*\d+)$/);
    if(m) out.push({ label: m[1].trim(), bonus: parseInt(m[2].replace('−','-').replace(/\s/g,''),10) });
  });
  return out;
}

/**
 * Бонус атаки из текста статблока.
 * @param {*} text
 * @returns {number|null}
 */
function attackBonusOf(text){
  const s = String(text||'');
  let m = s.match(/(?:атак[аиуе]|попаданию)\s*:?\s*([+\-−]\s*\d+)/i);
  if(!m) m = s.match(/([+\-−]\s*\d+)\s+к\s+попаданию/i);
  return m ? parseInt(m[1].replace('−','-').replace(/\s/g,''),10) : null;
}

/** @param {*} acts @returns {number} */
function detectLegendaryMax(acts){
  const text = (Array.isArray(acts) ? acts : []).map(a => String(typeof a === 'string' ? a : ((a && a.text) || ''))).join('\n');
  if(!/легендарн/i.test(text)) return 0;
  const m = text.match(/легендарн[^\n]{0,60}?(\d)\s*(?:за\s+раунд|в\s+раунд|\/\s*раунд)/i)
    || text.match(/легендарн[а-яё]*\s+действи[а-яё]*[^0-9]{0,12}(\d)/i);
  return m ? Math.max(1, Math.min(9, +m[1] || 3)) : 3;
}

/** @param {*} acts @returns {number} */
function detectReactionsMax(acts){
  const text = (Array.isArray(acts) ? acts : []).map(a => String(typeof a === 'string' ? a : ((a && a.text) || ''))).join('\n');
  return /реакци/i.test(text) ? 1 : 0;
}

/**
 * Единая точка создания участника боя.
 * @param {Object} input
 * @returns {Object}
 */
function makeBattleParticipant(input){
  const o = input || {};
  const side = o.side === 'char' ? 'char' : 'opp';
  const hp = o.hp;
  const legendaryMax = Math.max(0, Math.min(9, Math.round(+o.legendaryMax || 0)));
  const reactionsMax = Math.max(0, Math.min(3, o.reactionsMax == null || o.reactionsMax === '' ? 1 : Math.round(+o.reactionsMax || 0)));
  return {
    id: o.id || (typeof uniq === 'function' ? uniq() : 'b' + Date.now()),
    srcId: o.srcId ? String(o.srcId) : '',
    name: String(o.name || 'Участник').slice(0, 60),
    side,
    ac: numField(o.ac),
    hp: numField(hp),
    hpMax: numField(o.hpMax !== undefined ? o.hpMax : hp),
    init: numField(o.init),
    initMod: o.initMod !== undefined ? numField(o.initMod) : numField(o.init),
    tempHp: Math.max(0, Math.round(+o.tempHp || 0)),
    deathOk: 0,
    deathFail: 0,
    xp: Math.max(0, Math.round(+o.xp || 0)),
    cr: o.cr ? String(o.cr) : '',
    atk: o.atk === undefined ? '' : numField(o.atk),
    acts: Array.isArray(o.acts) ? o.acts.map(a => ({ tag:String((a && a.tag) || ''), text:String((a && a.text) || '') })) : [],
    sp: o.sp ? String(o.sp).slice(0, 120) : '',
    stats: Array.isArray(o.stats) ? o.stats.slice(0, 6).map(x => Math.max(0, Math.round(+x) || 0)) : null,
    imm: o.imm ? String(o.imm).slice(0, 300) : '',
    sav: o.sav ? String(o.sav).slice(0, 300) : '',
    applied: [], statuses: [], statusTurns: {},
    legendaryMax, legendaryCur: legendaryMax,
    reactionsMax, reactionsCur: reactionsMax,
    morale: '', moraleChecked: false, mods: [], xpCounted: false,
    skipped: false, initRolled: !!o.initRolled, effects: []
  };
}

/**
 * Участник боя из записи бестиария.
 * @param {Object} m
 * @param {number} index
 * @param {number} total
 * @returns {Object}
 */
function battleParticipantFromMonster(m, index, total){
  const name = m.n || 'Монстр';
  const rec = makeBattleParticipant({
    name: total > 1 ? `${name} ${index}` : name,
    side: 'opp', ac: m.ac, hp: m.hp, hpMax: m.hp,
    sp: m.sp || m.speed || '',
    init: m.init, initMod: m.init,
    xp: xpForCr(m.cr), cr: m.cr,
    acts: m.acts || [],
    legendaryMax: detectLegendaryMax(m.acts || []),
    reactionsMax: detectReactionsMax(m.acts || [])
  });
  rec.stats = Array.isArray(m.ab_list) ? m.ab_list.map(x => x && x.v) : null;
  rec.imm = m.imm || '';
  rec.sav = m.sav || '';
  return rec;
}

/* Пилот ES-модуля: переходы боя доступны классическому коду через window. */
function ensureHpMax(p){
  if(!p) return;
  const hp = (p.hp==='' || p.hp==null) ? null : +p.hp;
  if(hp === null || !isFinite(hp)) return;
  const max = (p.hpMax==='' || p.hpMax==null) ? 0 : (+p.hpMax || 0);
  if(max <= 0 || hp > max) p.hpMax = Math.max(0, Math.round(hp));
}

// План мастера хранится с раундом, отдельно от публичного списка участников.
function normalizeBattlePlan(raw){
  if(!Array.isArray(raw)) return [];
  const limit = (v, min, max) => Math.min(max, Math.max(min, Math.round(Number(v)) || 0));
  return raw.slice(0,60).filter(r => r && ['start','end','phase','wave'].includes(r.kind)).map(r => {
    const item = {kind:r.kind, label:String(r.label || '').trim().slice(0,80)};
    if(r.kind === 'wave'){
      return {...item, round:limit(r.round,1,9999), count:limit(r.count,1,20),
        unit:normalizeBattleParticipant(r.unit)};
    }
    const target = String(r.target || '');
    if(r.kind === 'phase'){
      return {...item, target, threshold:limit(r.threshold,0,99999), active:!!r.active,
        ac:limit(r.ac,0,99), hp:limit(r.hp,0,99999)};
    }
    const remaining = limit(r.remaining,1,99);
    return {...item, target, remaining, pending:limit(r.pending,0,remaining), delta:limit(r.delta,-9999,9999)};
  });
}
function tickBattlePlan(plan, kind, id){
  if(!id) return;
  for(const entry of plan || []){
    if(entry.kind === kind && entry.target === id && entry.pending < entry.remaining) entry.pending++;
  }
}
function battlePlanDue(entry, parts, round){
  if(entry.kind === 'wave') return round >= entry.round;
  const target = parts.find(p => p.id === entry.target);
  if(!target) return false;
  if(entry.kind === 'phase') return !entry.active && target.hp !== '' && target.hp != null && +target.hp <= entry.threshold;
  return entry.pending > 0;
}

Object.assign(window, {
  normalizeBattleParticipant, normalizeBattleEffect, rollBattleInitiative, applyDeathSave, parseBattleDamage,
  parseSaves, attackBonusOf, detectLegendaryMax, detectReactionsMax,
  makeBattleParticipant, battleParticipantFromMonster, ensureHpMax,
  battleParticipantDown, battleParticipantActive
});

export {
  normalizeBattlePlan, tickBattlePlan, battlePlanDue, normalizeBattleParticipant, normalizeBattleEffect, battleInitModifier, rollBattleInitiative,
  applyDeathSave, parseBattleDamage, parseSaves, attackBonusOf,
  detectLegendaryMax, detectReactionsMax, makeBattleParticipant,
  battleParticipantFromMonster, ensureHpMax, battleParticipantDown, battleParticipantActive
};
