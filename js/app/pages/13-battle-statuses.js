import { escapeHtml } from '../ui/02-render.js';
import { woundTag, deathTag } from './13-battle-tags.js';

const STATUS_TONES = {
  'Сбит с ног':'prone', 'Отравлен':'poison', 'Испуган':'fear', 'Оглушён':'stun',
  'Ослеплён':'blind', 'Схвачен':'grab', 'Недееспособен':'incap', 'Замедлен':'slow',
  'Концентрация':'focus', 'Горение':'fire', 'Горит':'fire', 'Очарован':'charm',
  'Парализован':'incap', 'Ошеломлён':'stun', 'Окаменел':'incap', 'Утомлён':'slow'
};
const DEFAULT_BATTLE_STATUSES = [
  'Сбит с ног','Отравлен','Испуган','Оглушён','Ослеплён','Схвачен',
  'Недееспособен','Замедлен','Концентрация','Горит','Очарован','Парализован'
];
if(!Array.isArray(window.BATTLE_STATUSES) || !window.BATTLE_STATUSES.length){
  window.BATTLE_STATUSES = DEFAULT_BATTLE_STATUSES.slice();
}

function statusTone(name){
  if(STATUS_TONES[name]) return STATUS_TONES[name];
  const key = String(name || '').toLowerCase();
  if(/огн|гор|жар|плам/.test(key)) return 'fire';
  if(/яд|отрав|болезн/.test(key)) return 'poison';
  if(/страх|испуг|очаров/.test(key)) return 'fear';
  if(/сбит|леж|ничком/.test(key)) return 'prone';
  if(/оглуш|ошелом|парализ|окамен|недеесп/.test(key)) return 'stun';
  if(/ослеп|тьм/.test(key)) return 'blind';
  if(/схвач|захвач|удерж/.test(key)) return 'grab';
  if(/замед|утом|ист/.test(key)) return 'slow';
  if(/концентр/.test(key)) return 'focus';
  return 'default';
}

function statusToneClass(name){
  const tone = statusTone(name);
  return tone === 'default' ? '' : ' tone-' + tone;
}

function battleHpShort(p){
  const cur = (p.hp === '' || p.hp == null) ? '—' : String(p.hp);
  const max = (p.hpMax !== '' && p.hpMax != null && +p.hpMax > 0) ? String(p.hpMax) : '';
  return max ? cur + '/' + max : cur;
}

function battleRailTagsHtml(p){
  const morale = p.morale === 'broken' ? '<span class="ri-tag bt-morale tone-fear" title="Провалил проверку морали — хочет бежать">бежит</span>' : '';
  return `${woundTag(p)}${morale}${deathTag(p)}`;
}

function battleStatusChipsHtml(p){
  const st = p.statuses || [];
  const turns = p.statusTurns || {};
  const title = escapeHtml(st.map(x => { const n = Math.max(0, +turns[x] || 0); return n ? (x + ' · ' + n + ' р.') : x; }).join(', '));
  return st.map(x => {
    const n = Math.max(0, +turns[x] || 0);
    return `<span class="bt-chip-mini${statusToneClass(x)}" title="${title}">${escapeHtml(x)}${n ? ` · ${n} р.` : ''}</span>`;
  }).join('');
}

function battleMoraleChipHtml(p){
  return p.morale === 'broken' ? '<span class="bt-chip-mini bt-morale tone-fear" title="Провалил проверку морали — хочет бежать">бежит</span>' : '';
}

export { statusTone, statusToneClass, battleHpShort, battleRailTagsHtml, battleStatusChipsHtml, battleMoraleChipHtml };
