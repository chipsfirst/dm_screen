/* Чистые правила D&D: CR/опыт, бюджет встречи, местности и состав боя. */
const DND_CR_XP = Object.freeze({
  '0':10, '1/8':25, '1/4':50, '1/2':100,
  '1':200, '2':450, '3':700, '4':1100, '5':1800, '6':2300, '7':2900, '8':3900, '9':5000, '10':5900,
  '11':7200, '12':8400, '13':10000, '14':11500, '15':13000, '16':15000, '17':18000, '18':20000,
  '19':22000, '20':25000, '21':33000, '22':41000, '23':50000, '24':62000, '25':75000, '26':90000,
  '27':105000, '28':120000, '29':135000, '30':155000
});
const DND_ENCOUNTER_XP = Object.freeze({
  1:[25,50,75,100], 2:[50,100,150,200], 3:[75,150,225,400], 4:[125,250,375,500],
  5:[250,500,750,1100], 6:[300,600,900,1400], 7:[350,750,1100,1700], 8:[450,900,1400,2100],
  9:[550,1100,1600,2400], 10:[600,1200,1900,2800], 11:[800,1600,2400,3600], 12:[1000,2000,3000,4500],
  13:[1100,2200,3400,5100], 14:[1250,2500,3800,5700], 15:[1400,2800,4300,6400], 16:[1600,3200,4800,7200],
  17:[2000,3900,5900,8800], 18:[2100,4200,6300,9500], 19:[2400,4900,7300,10900], 20:[2800,5700,8500,12700]
});
const DND_DIFFICULTY = Object.freeze({ easy:0, medium:1, hard:2, deadly:3 });
/* Редакция 2024 (SRD 5.2.1): бюджет XP на персонажа, низкая / умеренная / высокая, без множителя за число существ. */
const DND_2024_BUDGET = Object.freeze({
  1:[50,75,100], 2:[100,150,200], 3:[150,225,400], 4:[250,375,500],
  5:[500,750,1100], 6:[600,1000,1400], 7:[750,1300,1700], 8:[1000,1700,2100],
  9:[1300,2000,2600], 10:[1600,2300,3100], 11:[1900,2900,4100], 12:[2200,3700,4700],
  13:[2600,4200,5400], 14:[2900,4900,6200], 15:[3300,5400,7800], 16:[3800,6100,9800],
  17:[4500,7200,11700], 18:[5000,8700,14200], 19:[5500,10700,17200], 20:[6400,13200,22000]
});
const DND_2024_DIFFICULTY = Object.freeze({ low:0, moderate:1, high:2 });
/** Множитель опыта за число существ по редакции 2014. @param {*} count @returns {number} */
function encounterMultiplier(count){
  const n = Math.max(1, Math.round(+count) || 1);
  if(n <= 1) return 1;
  if(n === 2) return 1.5;
  if(n <= 6) return 2;
  if(n <= 10) return 2.5;
  if(n <= 14) return 3;
  return 4;
}
/**
 * Модификатор характеристики: Math.floor((score - 10) / 2).
 * @param {*} value
 * @returns {number}
 */
function modOf(value){
  const n = Number(value);
  if(!Number.isFinite(n)) return 0;
  return Math.floor((n - 10) / 2);
}
/**
 * Число со знаком: +2, -1, +0.
 * @param {*} value
 * @returns {string}
 */
function signed(value){
  const n = Number(value);
  if(!Number.isFinite(n)) return '';
  return (n >= 0 ? '+' : '') + n;
}
/**
 * Модификатор для показа в интерфейсе: +2, −1; для нечислового значения — ''.
 * @param {*} value
 * @returns {string}
 */
function modOfLabel(value){
  const n = Number(value);
  if(!Number.isFinite(n)) return '';
  const m = Math.floor((n - 10) / 2);
  return m >= 0 ? ('+' + m) : ('−' + Math.abs(m));
}

/**
 * Число из поля карточки: пустое или нечисловое значение остаётся ''.
 * @param {*} value
 * @returns {number|''}
 */
function numField(value){
  const n = parseFloat(value);
  return isNaN(n) ? '' : n;
}
/**
 * Числовое значение CR: «1/8», «4 (1 100 ПО)», «12».
 * @param {*} raw
 * @returns {number}
 */
function crNumber(raw){
  const text = String(raw || '').trim();
  const frac = text.match(/^(\d+)\s*\/\s*(\d+)/);
  if(frac && +frac[2]) return +frac[1] / +frac[2];
  const num = text.match(/^(\d+(?:[.,]\d+)?)/);
  return num ? Number(String(num[1]).replace(',', '.')) : 0;
}
/** @param {*} raw @returns {string} */
function crKey(raw){
  const n = crNumber(raw);
  if(n === 0.125) return '1/8';
  if(n === 0.25) return '1/4';
  if(n === 0.5) return '1/2';
  if(Number.isInteger(n)) return String(n);
  return '';
}
/** @param {*} raw @returns {number} */
function xpForCr(raw){
  const text = String(raw || '');
  const paren = text.match(/\(([^)]*)\)/);
  if(paren && /(?:ПО|XP|опыт)/i.test(paren[1])){
    const first = paren[1].split(/или/i)[0];
    const hit = first.match(/(\d[\d\s]*)/);
    if(hit){
      const n = Number(hit[1].replace(/\s/g, ''));
      if(n) return n;
    }
  }
  return DND_CR_XP[crKey(text)] || 0;
}
/**
 * @param {*} level @param {*} size @param {string} diff @param {string} [edition] '2024' (по умолчанию) или '2014'
 * @returns {number}
 */
function encounterBudget(level, size, diff, edition){
  const lvl = Math.max(1, Math.min(20, Math.round(+level) || 1));
  const party = Math.max(1, Math.min(8, Math.round(+size) || 1));
  if(edition === '2014'){
    const idx = Object.prototype.hasOwnProperty.call(DND_DIFFICULTY, diff) ? DND_DIFFICULTY[diff] : 1;
    return DND_ENCOUNTER_XP[lvl][idx] * party;
  }
  const map = { low:0, easy:0, moderate:1, medium:1, high:2, hard:2, deadly:2 };
  const idx = Object.prototype.hasOwnProperty.call(map, diff) ? map[diff] : 1;
  return DND_2024_BUDGET[lvl][idx] * party;
}
/** @param {*} raw @returns {string[]} */
function parseHabitat(raw){
  return String(raw || '').split(',').map(x => x.trim()).filter(Boolean);
}
/** @param {*} raw @param {string} terrain @returns {boolean} */
function habitatMatches(raw, terrain){
  if(!terrain || terrain === 'all') return true;
  const list = parseHabitat(raw);
  if(terrain === 'any-plan') return list.some(h => h.startsWith('План:') || h === 'Страна Фей');
  return list.includes(terrain) || list.includes('Любая');
}
/** @param {number} n @param {string} one @param {string} few @param {string} many @returns {string} */
function ruPlural(n, one, few, many){
  const x = Math.abs(Math.round(+n) || 0);
  if(x % 10 === 1 && x % 100 !== 11) return one;
  if(x % 10 >= 2 && x % 10 <= 4 && (x % 100 < 12 || x % 100 > 14)) return few;
  return many;
}
/**
 * @param {Array<Object>} pool
 * @param {{level?:*,size?:*,diff?:string,edition?:string,terrain?:string,target?:number,random?:Function}} opts
 * @returns {{picks:Array<{m:Object,count:number}>,target:number,xp:number,count:number,terrain:string}}
 */
function buildEncounter(pool, opts){
  const o = opts || {};
  const random = typeof o.random === 'function' ? o.random : Math.random;
  const terrain = o.terrain || 'all';
  const edition = o.edition === '2014' ? '2014' : '2024';
  const target = Math.max(1, Math.round(+o.target || encounterBudget(o.level, o.size, o.diff, edition)));
  const valid = (Array.isArray(pool) ? pool : []).filter(m => m && xpForCr(m.cr) > 0);
  const result = { picks:[], target, xp:0, count:0, terrain };
  if(!valid.length) return result;
  const specific = terrain === 'all' ? [] : valid.filter(m => {
    const hs = parseHabitat(m.hab);
    if(terrain === 'any-plan') return hs.some(h => h.startsWith('План:') || h === 'Страна Фей');
    return hs.includes(terrain);
  });
  const autoPool = specific.length >= 3 ? specific : valid;
  const diff = o.diff || 'medium';
  const size = Math.max(1, Math.min(8, Math.round(+o.size) || 4));
  const maxCount = Math.max(2, Math.min(12, size + 4));
  let desired = ({ low:2, moderate:3, high:4, easy:2, medium:3, hard:4, deadly:5 }[diff] || 3) + (size >= 5 ? 1 : 0);
  desired = Math.min(maxCount, desired);
  const selected = new Map();
  const pick = list => list[Math.floor(random() * list.length)];
  const count = () => { let n = 0; selected.forEach(it => { n += it.count; }); return n; };
  const xp = () => { let n = 0; selected.forEach(it => { n += xpForCr(it.m.cr) * it.count; }); return n; };
  const species = m => { const it = selected.get(m.n || 'Монстр'); return it ? it.count : 0; };
  const add = m => {
    const key = m.n || 'Монстр';
    const it = selected.get(key) || { m, count:0 };
    it.count++;
    selected.set(key, it);
  };
  const removeLast = () => {
    const entries = Array.from(selected.entries());
    for(let i = entries.length - 1; i >= 0; i--){
      const [key, it] = entries[i];
      if(it.count > 1){ it.count--; return; }
      selected.delete(key); return;
    }
  };
  const affordable = autoPool.filter(m => xpForCr(m.cr) <= target);
  if(!affordable.length){
    add(autoPool.slice().sort((a, b) => xpForCr(a.cr) - xpForCr(b.cr))[0]);
  } else {
    const anchors = affordable.filter(m => xpForCr(m.cr) >= target * 0.35 && xpForCr(m.cr) <= target * 0.75);
    const anchor = anchors.length
      ? pick(anchors)
      : affordable.slice().sort((a, b) => Math.abs(xpForCr(a.cr) - target * 0.5) - Math.abs(xpForCr(b.cr) - target * 0.5))[0];
    add(anchor);
    let guard = 0;
    while(count() < desired && guard < 12){
      const left = target - xp();
      if(left <= 0) break;
      const slots = Math.max(1, desired - count());
      const per = left / slots;
      let cands = autoPool.filter(m => xpForCr(m.cr) <= left && species(m) < Math.max(2, Math.ceil(desired / 2)));
      if(!cands.length) cands = autoPool.filter(m => xpForCr(m.cr) <= left);
      if(!cands.length) break;
      cands.sort((a, b) => Math.abs(xpForCr(a.cr) - per) - Math.abs(xpForCr(b.cr) - per));
      add(pick(cands.slice(0, Math.min(4, cands.length))));
      guard++;
    }
    guard = 0;
    while(xp() < target * 0.65 && count() < maxCount && guard < 24){
      const left = target - xp();
      const cands = autoPool.filter(m => xpForCr(m.cr) <= left);
      if(!cands.length) break;
      cands.sort((a, b) => xpForCr(b.cr) - xpForCr(a.cr));
      add(pick(cands.slice(0, Math.min(3, cands.length))));
      guard++;
    }
    guard = 0;
    while(xp() > target * 1.1 && count() > 1 && guard < 20){ removeLast(); guard++; }
  }
  result.picks = Array.from(selected.values()).map(it => ({ m:it.m, count:it.count }));
  result.xp = xp();
  result.count = count();
  return result;
}

/* Пилот ES-модуля: правила живут в области модуля, классический код получает их через window. */
Object.assign(window, {
  DND_CR_XP, modOf, signed, modOfLabel, numField, crNumber, crKey, xpForCr, encounterBudget, encounterMultiplier, parseHabitat, habitatMatches, ruPlural, buildEncounter
});

export {
  DND_CR_XP, DND_ENCOUNTER_XP, DND_DIFFICULTY, DND_2024_BUDGET, DND_2024_DIFFICULTY,
  modOf, signed, modOfLabel, numField, crNumber, crKey, xpForCr, encounterBudget, encounterMultiplier,
  parseHabitat, habitatMatches, ruPlural, buildEncounter
};
