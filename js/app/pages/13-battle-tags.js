/* ═══ Бой: метки ран, ХП и спасбросков от смерти ═══ */
import { hpMaxNum, hpCurNum, woundOf, woundLabel } from '../ui/02-render.js';

function woundState(p){
  const max = hpMaxNum(p.hpMax);
  const cur = hpCurNum(p.hp);
  if(!max || cur === null) return '';
  return woundOf(Math.min(1, cur / max));
}
function woundTag(p){
  const st = woundState(p);
  if(!st) return '';
  const label = woundLabel(st);
  return st==='wounded' ? `<span class="bt-wound">${label}</span>` : `<span class="bt-wound crit">${label}</span>`;
}
function hpPct(p){
  const max = hpMaxNum(p.hpMax);
  if(!max) return null;
  const cur = hpCurNum(p.hp);
  return Math.max(0, Math.min(100, Math.round((cur === null ? 0 : cur) / max * 100)));
}
function hpBarTag(p){
  const pct = hpPct(p);
  if(pct===null) return '';
  const st = woundState(p);
  const cls = (st==='critical' || st==='dead') ? ' crit' : (st==='wounded' ? ' warn' : '');
  return `<span class="bt-hpbar${cls}" title="ХП ${p.hp}/${p.hpMax}"><i style="width:${pct}%"></i></span>`;
}
function deathTag(p){
  if(!p || p.side !== 'char') return '';
  const hp = (p.hp === '' || p.hp == null) ? null : +p.hp;
  if(hp === null || hp > 0) return '';
  const ok = Math.min(3, Math.max(0, +p.deathOk || 0));
  const fail = Math.min(3, Math.max(0, +p.deathFail || 0));
  if(fail >= 3) return '<span class="bt-death dead" title="Три провала спасбросков от смерти">☠ мёртв</span>';
  if(ok >= 3) return '<span class="bt-death ok" title="Стабилизирован">＋ стабилен</span>';
  return `<span class="bt-death" title="Спасброски от смерти: ${ok}/3 успехов, ${fail}/3 провалов">☠ ${fail}✕ ${ok}✓</span>`;
}
function tempHpTag(p){
  const t = Math.max(0, Math.round(+p.tempHp || 0));
  return t ? `<span class="bt-temp" title="Временные ХП">+${t}</span>` : '';
}
function hpMaxTag(p){
  const max = (p.hpMax!=='' && p.hpMax!=null && +p.hpMax>0) ? +p.hpMax : 0;
  if(!max) return '';
  const st = woundState(p);
  const cls = (st==='critical' || st==='dead') ? ' crit' : '';
  return `<span class="bt-hpmax${cls}" title="Максимум хитов">/ ${max}</span>`;
}

export { woundState, woundTag, hpPct, hpBarTag, deathTag, tempHpTag, hpMaxTag };
