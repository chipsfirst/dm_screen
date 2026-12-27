/* ═══ Печатные мелочи: разбор листов персонажа ═══ */
const ABBR = ['Сил','Лов','Тел','Инт','Муд','Хар'];
const ALIASES = [
  ['сила','сил','str','strength'],
  ['ловкость','лов','dex','dexterity'],
  ['телосложение','тел','con','constitution'],
  ['интеллект','инт','int','intelligence'],
  ['мудрость','муд','wis','wisdom'],
  ['харизма','хар','cha','charisma']
];
const SPECIES_SPEED = { 'голиаф':35 };

function norm(v){
  return String(v == null ? '' : v).toLowerCase().replace(/ё/g, 'е').trim();
}
function abilityIndex(token){
  const t = norm(token);
  return ALIASES.findIndex(list => list.some(a => t === a || t.indexOf(a + ' ') === 0 || t.indexOf(a + ':') === 0));
}
function prop(b, names){
  const p = (b && b.props) || {};
  for(const name of names){
    const q = norm(name);
    const key = Object.keys(p).find(k => norm(k) === q);
    if(key && String(p[key]).trim() !== '') return String(p[key]).trim();
  }
  return '';
}
function line(b, re){
  return String((b && b.text) || '').split(/\n/).find(l => re.test(l)) || '';
}
function afterColon(s){
  return String(s || '').replace(/^[^:]*:/, '').trim();
}
function statScore(b, i){
  const arr = Array.isArray(b && b.stats) ? b.stats : [];
  return Math.max(1, Math.min(30, Number(arr[i]) || 10));
}
function mod(score){ return Math.floor((score - 10) / 2); }
function sign(n){ return (n >= 0 ? '+' : '') + n; }
function levelOf(b){
  const cls = prop(b, ['Класс','Class']);
  const m = String(cls).match(/(\d+)\s*$/);
  const raw = m ? m[1] : prop(b, ['Уровень','Level']);
  return Math.max(1, Math.min(20, Number(raw) || 1));
}
function profBonus(b){ return 2 + Math.floor((levelOf(b) - 1) / 4); }
function numProp(b, names){
  const v = prop(b, names);
  const m = String(v).match(/-?\d+/);
  return m ? m[0] : '';
}
function initiativeOf(b){
  const v = prop(b, ['Инициат','Инициатива','Init','Initiative']);
  if(v){
    if(/^[+-]?\d+$/.test(v)) return sign(Number(v));
    return v;
  }
  return sign(mod(statScore(b, 1)));
}
function speedOf(b){
  const v = prop(b, ['Скорость','Speed']);
  if(v) return /фт|ft|клет/i.test(v) ? v : v + ' фт';
  const all = String((b && b.text) || '') + ' ' + Object.values((b && b.props) || {}).join(' ');
  const m = all.match(/Скорость[:\s]+(\d+)\s*(фт|клет)?/i);
  if(m) return m[1] + ' фт';
  const race = norm(prop(b, ['Раса','Вид','Species']));
  return (SPECIES_SPEED[race] || 30) + ' фт';
}
function savesOf(b){
  const raw = afterColon(line(b, /^\s*Спасброски\s*:/i)) || prop(b, ['Спасброски','Saves']);
  if(!raw) return '';
  const out = [];
  raw.split(/[,;]/).map(s => s.trim()).filter(Boolean).forEach(part => {
    const idx = abilityIndex(part);
    if(idx < 0) return;
    const explicit = part.match(/([+-]\d+)\s*$/);
    const val = explicit ? explicit[1] : sign(mod(statScore(b, idx)) + profBonus(b));
    out.push(ABBR[idx] + ' ' + val);
  });
  return out.join(' · ');
}
function skillSource(b){
  const chunks = [];
  String((b && b.text) || '').split(/\n/).forEach(l => {
    if(/^\s*(Навыки|Владения|Навыки и владения)\s*:/i.test(l)) chunks.push(l);
  });
  ['Навыки','Владения'].forEach(k => {
    const v = prop(b, [k]);
    if(v) chunks.push(v);
  });
  return norm(chunks.join(' '));
}
function hasSkill(b, aliases){
  const s = skillSource(b);
  return aliases.some(a => s.indexOf(norm(a)) >= 0);
}
function passiveOf(b, idx, aliases){
  return String(10 + mod(statScore(b, idx)) + (hasSkill(b, aliases) ? profBonus(b) : 0));
}
function languagesOf(b){
  const raw = afterColon(line(b, /^\s*Языки\s*:/i)) || prop(b, ['Языки','Languages']);
  return raw.length > 72 ? raw.slice(0, 71).replace(/\s+\S*$/, '') + '…' : raw;
}
function darkvisionOf(b){
  const all = String((b && b.text) || '') + ' ' + Object.values((b && b.props) || {}).join(' ');
  const m = all.match(/Тёмное зрение\s*(\d+)/i);
  return m ? m[1] + ' фт' : '';
}
function attackOf(b){
  const a = String((b && b.attack) || '').trim();
  const d = String((b && b.damage) || '').trim();
  return [a ? 'атака ' + a : '', d ? 'урон ' + d : ''].filter(Boolean).join(' · ');
}
function partyData(b){
  return {
    id:b.id,
    name:(b && b.title) || 'Без имени',
    sub:[prop(b, ['Класс']), prop(b, ['Раса','Вид']), prop(b, ['Предыстория'])].filter(Boolean).join(' · '),
    ac:numProp(b, ['Броня КК','КД','AC']) || '—',
    hp:numProp(b, ['HP','ХП','Хиты']) || '—',
    init:initiativeOf(b),
    speed:speedOf(b) || '—',
    saves:savesOf(b),
    passive:{
      perc:passiveOf(b, 4, ['Внимательность','Восприятие','Perception']),
      inv:passiveOf(b, 3, ['Анализ','Расследование','Investigation']),
      ins:passiveOf(b, 4, ['Проницательность','Insight'])
    },
    languages:languagesOf(b),
    darkvision:darkvisionOf(b),
    attack:attackOf(b)
  };
}

export {
  ABBR, ALIASES, SPECIES_SPEED,
  norm, abilityIndex, prop, line, afterColon, statScore, mod, sign, levelOf, profBonus,
  numProp, initiativeOf, speedOf, savesOf, skillSource, hasSkill, passiveOf,
  languagesOf, darkvisionOf, attackOf, partyData
};
