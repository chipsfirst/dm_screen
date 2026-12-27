import { modOfLabel } from '../core/02-rules.js';
import { attackBonusOf, parseSaves } from '../core/03-battle-model.js';
import { findBlock } from '../core/01-state.js';
import { escapeHtml, highlightAct, splitAct, hpMaxOf } from '../ui/02-render.js';

function nonEmptyValue(v){
  return v !== undefined && v !== null && String(v).trim() !== '';
}
function monsterTextActs(b){
  const text = String((b && b.text) || '').replace(/\r\n?/g, '\n');
  if(!text.trim()) return [];
  const acts = [];
  let tag = 'Действия';
  text.split('\n').forEach(raw => {
    const line = raw.replace(/\u00a0/g, ' ').replace(/\*\*/g, '').trim();
    if(!line) return;
    const clean = line.replace(/[:：]\s*$/, '').trim();
    if(/^(черты|свойства|traits)$/i.test(clean)){ tag = 'Черты'; return; }
    if(/^(действия|actions)$/i.test(clean)){ tag = 'Действия'; return; }
    if(/^(бонусные действия|bonus actions)$/i.test(clean)){ tag = 'Бонус'; return; }
    if(/^(реакции|reactions)$/i.test(clean)){ tag = 'Реакция'; return; }
    if(/^легендарные действия(?:\s*\([^)]*\))?$/i.test(clean) || /^мифические действия(?:\s*\([^)]*\))?$/i.test(clean)){ tag = 'Легендарные'; return; }
    if(line.length < 2) return;
    acts.push({ tag, text: line.slice(0, 3000) });
  });
  return acts.slice(0, 60);
}
function monsterBlockInfo(b){
  const md = (b && b.mdata && typeof b.mdata === 'object') ? b.mdata : {};
  const pr = (b && b.props && typeof b.props === 'object') ? b.props : {};
  const pick = (...vals) => {
    for(const v of vals){ if(nonEmptyValue(v)) return String(v).trim(); }
    return '';
  };
  const mdActs = Array.isArray(md.acts)
    ? md.acts.map(a => (typeof a === 'string') ? { tag:'Действия', text:a } : a)
      .filter(a => a && String(a.text || '').trim())
    : [];
  const acts = mdActs.length ? mdActs : monsterTextActs(b);
  return {
    md,
    ac: pick(md.ac, pr['КД'], pr['Броня КК'], pr['AC']),
    hp: pick(md.hp, pr['ХП'], pr['HP']),
    init: pick(md.init, pr['Иниц.'], pr['Инициат'], pr['Инициатива'], pr['Init']),
    sp: pick(md.sp, pr['Скорость'], pr['Speed']),
    cr: pick(md.cr, pr['Опасн.'], pr['ОП'], pr['Опасность'], pr['CR']),
    type: pick(md.type, pr['Тип']),
    imm: pick(md.imm),
    sav: pick(md.sav),
    acts
  };
}
function statBlockOf(p){
  if(!p || !p.srcId) return null;
  try{
    const b = findBlock(p.srcId);
    return (b && (b.type==='pc' || b.type==='mob')) ? b : null;
  }catch(e){ return null; }
}
function splitActsBalanced(acts){
  const len = a => String((typeof a==='string') ? a : ((a && a.text) || '')).length;
  const total = acts.reduce((n,a)=>n+len(a),0);
  let acc=0, i=0;
  for(; i<acts.length-1; i++){ acc += len(acts[i]); if(acc >= total/2) { i++; break; } }
  return [acts.slice(0,i), acts.slice(i)];
}
function pcStatBlockHtml(p, b){
  const pr = b.props || {};
  const val = k => (pr[k]!=null && pr[k]!=='') ? String(pr[k]) : '';
  const ac = val('Броня КК') || val('КД') || val('AC') || (p.ac!=='' && p.ac!=null ? String(p.ac) : '');
  const sp = val('Скорость') || val('Speed');
  const lvl = val('Уровень') || val('Ур.');
  const stats = Array.isArray(b.stats) ? b.stats : [];
  const names = ['СИЛ','ЛОВ','ТЕЛ','ИНТ','МДР','ХАР'];
  const hpMax = (p.hpMax!=='' && p.hpMax!=null) ? p.hpMax : (hpMaxOf(b) || val('ХП'));
  const hpVal = (p.hp==='' || p.hp==null) ? '—' : String(p.hp);
  const badges = `
      ${ac?`<div class="sc-badge"><span class="l">КД</span><span class="v">${escapeHtml(ac)}</span></div>`:''}
      <div class="sc-badge hp"><span class="l">ХП</span><span class="v">${escapeHtml(hpVal)}${(hpMax && hpVal!=='—')?`<span class="m">/${escapeHtml(String(hpMax))}</span>`:''}</span></div>
      ${lvl?`<div class="sc-badge"><span class="l">Уровень</span><span class="v">${escapeHtml(lvl)}</span></div>`:''}
      ${sp?`<div class="sc-badge wide"><span class="l">Скорость</span><span class="v small">${escapeHtml(sp)}</span></div>`:''}`;
  const abilityCells = stats.length ? stats.slice(0,6).map((v,i)=>`<div class="sc-badge ab" data-ab-roll="${names[i]||''}" data-ab-mod="${modOfLabel(v)}" title="Проверка ${names[i]||''}"><span class="l">${names[i]||''}</span><span class="v">${escapeHtml(String(v))}<span class="m">${modOfLabel(v)}</span></span></div>`).join('') : '';
  const topRow = `<div class="sc-top">${badges}${abilityCells}</div>`;
  const initLine = (val('Инициатива')||val('Иниц')||p.init!=='') ? `<div class="sc-line"><b>Инициатива</b> ${escapeHtml(val('Инициатива')||val('Иниц')||String(p.init))}</div>` : '';
  const hasMulti = Array.isArray(b.attacks) && b.attacks.length > 0;
  const atk = (b.attack!=null && b.attack!=='') ? String(b.attack) : (p.atk!=='' && p.atk!=null ? String(p.atk) : '');
  const dmg = (b.damage!=null) ? String(b.damage) : '';
  const atkNum = parseInt(String(atk).replace('+','').replace('−','-'),10);
  const atkBtn = isFinite(atkNum) ? ` <button type="button" class="sc-atk" data-atk-bonus="${atkNum}" data-act-name="Атака" title="Бросок атаки">d20</button>` : '';
  const multiHtml = hasMulti ? b.attacks.map((a,i)=>{
    const aAtk = String(a.attack||'');
    const aNum = parseInt(aAtk.replace('+','').replace('−','-'),10);
    const aBtn = isFinite(aNum) ? ` <button type="button" class="sc-atk" data-atk-bonus="${aNum}" data-act-name="${escapeHtml(a.name||'Атака')}" title="Бросок атаки">d20</button>` : '';
    const aDmg = String(a.damage||'');
    return `<div class="sc-line"><b>${escapeHtml(a.name||'Атака')}</b> ${aAtk?`<b class="hit-atk">${escapeHtml(aAtk)}</b>`:'—'}${aBtn}${aDmg?` <span class="sc-dot">·</span> ${highlightAct(aDmg)}`:''}</div>`;
  }).join('') : '';
  const attackLine = multiHtml || ((atk || dmg) ? `<div class="sc-line"><b>Атака</b> ${atk?`<b class="hit-atk">${escapeHtml(atk)}</b>`:'—'}${atkBtn}${dmg?` <span class="sc-dot">·</span> <b>Урон</b> ${highlightAct(dmg)}`:''}</div>` : '');
  const skip = new Set(['КД','AC','Броня КК','Скорость','Speed','Уровень','Ур.','ХП','HP','Инициатива','Иниц']);
  const propLines = Object.entries(pr).filter(([k,v])=>!skip.has(k) && String(v||'').trim()).map(([k,v])=>`<div class="sc-line"><b>${escapeHtml(k)}</b> ${escapeHtml(String(v))}</div>`).join('');
  const res = Array.isArray(b.res) && b.res.length ? `<div class="sc-sec">Ресурсы</div><div class="sc-res">${b.res.map(r=>`<span class="sc-res-chip">${escapeHtml(r.name||'Ресурс')} <b>${r.cur}/${r.max}</b></span>`).join('')}</div>` : '';
  const text = (b.text||'').trim() ? `<div class="sc-sec">Заметки</div><div class="sc-text">${escapeHtml(b.text)}</div>` : '';
  return `<div class="stat-card">${topRow}${initLine}${attackLine}${propLines}${res}${text}</div>`;
}

function statBlockHtml(p){
  const b = statBlockOf(p);
  if(b && b.type==='pc') return pcStatBlockHtml(p, b);
  const info = monsterBlockInfo(b);
  const md = info.md;
  const acts = info.acts.length ? info.acts : (Array.isArray(p.acts) ? p.acts : []);
  const stats = (b && Array.isArray(b.stats)) ? b.stats : [];
  const names = ['СИЛ','ЛОВ','ТЕЛ','ИНТ','МДР','ХАР'];
  const ac = (info.ac!=='') ? info.ac : p.ac;
  const cr = info.cr ? String(info.cr).split(/\s+/)[0] : '';
  const line = (lbl, val) => val ? `<div class="sc-line"><b>${lbl}</b> ${escapeHtml(val)}</div>` : '';
  const actionsLen = acts.reduce((n,a)=>n + String((typeof a==='string') ? a : ((a && a.text) || '')).length, 0);
  const wide = acts.length >= 2 && (acts.length >= 3 || actionsLen > 320);
  const badgesInner = `
      ${(ac!=='' && ac!=null)?`<div class="sc-badge"><span class="l">КД</span><span class="v">${escapeHtml(String(ac))}</span></div>`:''}
      <div class="sc-badge hp"><span class="l">ХП</span><span class="v">${escapeHtml(String(p.hp))}</span></div>
      ${cr?`<div class="sc-badge"><span class="l">ОП</span><span class="v">${escapeHtml(cr)}</span></div>`:''}
      ${info.sp?`<div class="sc-badge wide"><span class="l">Скорость</span><span class="v small">${escapeHtml(info.sp)}</span></div>`:''}`;
  const abilityCells = stats.length ? stats.slice(0,6).map((v,i)=>`<div class="sc-badge ab" data-ab-roll="${names[i]||''}" data-ab-mod="${modOfLabel(v)}" title="Проверка ${names[i]||''}"><span class="l">${names[i]||''}</span><span class="v">${escapeHtml(String(v))}<span class="m">${modOfLabel(v)}</span></span></div>`).join('') : '';
  const topRow = `<div class="sc-top">${badgesInner}${abilityCells}</div>`;
  const initLine = info.init ? `<div class="sc-line"><b>Инициатива</b> ${escapeHtml(info.init)}</div>` : '';
  const actHtml = a => {
    const txt = (typeof a==='string') ? a : ((a && a.text) || '');
    const rawTag = (a && typeof a==='object' && a.tag) ? a.tag : '';
    const tag = /^действ/i.test(rawTag) ? '' : rawTag;
    const sp = splitAct(txt);
    const ab = attackBonusOf(txt);
    const abBtn = (ab !== null && isFinite(ab)) ? ` <button type="button" class="sc-atk" data-atk-bonus="${ab}" data-act-name="${escapeHtml(sp.name)}" title="Бросок атаки: d20 ${ab>=0?'+':''}${ab}">d20</button>` : '';
    return `<div class="act"><span class="an">${tag?escapeHtml(tag)+' — ':''}${escapeHtml(sp.name)}.</span> ${highlightAct(sp.body)}${abBtn}</div>`;
  };
  let actsBlock = '';
  if(acts.length){
    if(wide){
      const [a1,a2] = splitActsBalanced(acts);
      actsBlock = `<div class="sc-sec">Действия</div><div class="sc-cols">
        <div class="sc-col">${a1.map(actHtml).join('')}</div>
        <div class="sc-col">${a2.map(actHtml).join('')}</div>
      </div>`;
    } else {
      actsBlock = `<div class="sc-sec">Действия</div><div class="sc-acts">${acts.map(actHtml).join('')}</div>`;
    }
  }
  const saves = parseSaves(md.sav);
  const savesLine = saves.length
    ? `<div class="sc-line"><b>Спасброски</b> <span class="sc-saves">${saves.map(sv=>`<button type="button" class="sc-save" data-save-label="${escapeHtml(sv.label)}" data-save-bonus="${sv.bonus}" title="Спасбросок ${escapeHtml(sv.label)}">${escapeHtml(sv.label)} ${sv.bonus>=0?'+':''}${sv.bonus}</button>`).join('')}</span></div>`
    : line('Спасброски', md.sav);
  const meta = line('Навыки', md.sk) + line('Чувства', md.sen) + line('Языки', md.lang) + savesLine + line('Защита', md.imm);
  const hint = !b ? `<div class="hint">Участник добавлен вручную — подробного статблока нет.</div>` : '';
  const extra = meta ? `<div class="sc-extra">${meta}</div>` : '';
  if(wide) return `<div class="stat-card wide">${topRow}${initLine}${actsBlock}${extra}${hint}</div>`;
  return `<div class="stat-card">${topRow}${initLine}${actsBlock}${meta}${hint}</div>`;
}
function placeStatExtra(body){
  const cols = [...body.querySelectorAll('.sc-cols .sc-col')];
  const extra = body.querySelector('.sc-extra');
  if(cols.length < 2 || !extra) return;
  const h1 = cols[0].getBoundingClientRect().height;
  const h2 = cols[1].getBoundingClientRect().height;
  (h1 <= h2 ? cols[0] : cols[1]).appendChild(extra);
}

function openStatBlock(p){
  const box = document.getElementById('battleStat');
  const body = document.getElementById('battleStatBody');
  const title = document.getElementById('battleStatTitle');
  const sub = document.getElementById('battleStatSub');
  if(!box || !body || !title || !p) return;
  const b = statBlockOf(p);
  if(!b) return;
  const info = monsterBlockInfo(b);
  window.battleStatBid = p.id;
  title.textContent = p.name;
  sub.textContent = (b.type==='pc')
    ? [(b.props||{})['Раса'], (b.props||{})['Класс']].filter(Boolean).join(' · ')
    : (info.type || '');
  body.innerHTML = statBlockHtml(p);
  box.hidden = false;
  placeStatExtra(body);
}

function closeStatBlock(){
  const box = document.getElementById('battleStat');
  if(box) box.hidden = true;
  window.battleStatBid = null;
}

Object.assign(window, {
  nonEmptyValue, monsterTextActs, monsterBlockInfo, statBlockOf, splitActsBalanced,
  pcStatBlockHtml, statBlockHtml, placeStatExtra, openStatBlock, closeStatBlock
});

export {
  nonEmptyValue, monsterTextActs, monsterBlockInfo, statBlockOf, splitActsBalanced,
  pcStatBlockHtml, statBlockHtml, placeStatExtra, openStatBlock, closeStatBlock
};
