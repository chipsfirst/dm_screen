import { ShiraHtml } from '../core/00-html.js';
import { gi } from '../core/01-state.js';
/* ═══ Отрисовка статблока монстра и разбор действий ═══ */
function mobStatBlockHtml(b){
  const d=b.mdata||{};
  const AB_RU={Str:'СИЛ',Dex:'ЛОВ',Con:'ТЕЛ',Int:'ИНТ',Wis:'МУД',Cha:'ХАР'};
  const abRow = (d.ab_list||[]).map(a=>`
    <div class="mob-ab"><div class="mob-ab-k">${AB_RU[a.k]||a.k}</div>
      <div class="mob-ab-v">${a.v}</div>
      <div class="mob-ab-m">${a.m>=0?'+'+a.m:a.m}${a.s&&a.s!==(a.m>=0?'+'+a.m:a.m)?' ('+a.s+')':''}</div>
    </div>`).join('');
  const actsHtml = (d.acts && d.acts.length)
    ? actsGroupsHtml(d)
    : '<div class="mob-section"><div class="mob-sec-title">Действия</div><div class="mob-act muted">В источнике нет описания действий — допишите их в заметке ниже.</div></div>';
  return `<div class="card-cols">
      <div class="card-col-left">
        <div class="mob-type">${ShiraHtml.esc(d.type||'')}</div>
        <div class="mob-meta-row">
          <span>КД <b>${ShiraHtml.esc(d.ac||'—')}</b></span>
          <span>ХП <b>${ShiraHtml.esc(d.hp||'—')}</b></span>
          <span>Скорость <b>${ShiraHtml.esc(d.sp||'—')}</b></span>
        </div>
        <div class="mob-ab-row">${abRow}</div>
        ${d.sk?`<div class="mob-line"><b>Навыки</b> ${ShiraHtml.esc(d.sk)}</div>`:''}
        ${d.sen?`<div class="mob-line"><b>Чувства</b> ${ShiraHtml.esc(d.sen)}</div>`:''}
        ${d.lang?`<div class="mob-line"><b>Языки</b> ${ShiraHtml.esc(d.lang)}</div>`:''}
        ${d.sav?`<div class="mob-line"><b>Спасброски</b> ${ShiraHtml.esc(d.sav)}</div>`:''}
        ${d.imm?`<div class="mob-line"><b>Защита</b> ${ShiraHtml.esc(d.imm)}</div>`:''}
        <div class="mob-line"><b>Опасность</b> ${ShiraHtml.esc(shortCr(d.cr))}</div>
        <div class="mob-line"><b>Инициатива</b> ${ShiraHtml.esc(d.init||'—')}</div>
      </div>
      <div class="card-col-right">
        ${actsHtml}
      </div>
    </div>`;
}
/* Общий разбор действия монстра: «Название. Текст» */
function rollChip(text, formula, kind){
  const f = String(formula||'').replace(/\s+/g,'').replace(/−/g,'-');
  const cls = kind==='attack' ? 'hit-atk' : 'hit-dmg';
  const title = kind==='attack' ? ('Бросить атаку '+f) : ('Бросить урон '+f);
  return `<span class="roll-chip ${cls}" role="button" tabindex="0" data-roll="${ShiraHtml.esc(f)}"${kind==='attack'?' data-kind="attack"':''} title="${ShiraHtml.esc(title)}">${text}</span>`;
}
function highlightAct(text){
  const src = ShiraHtml.esc(String(text||''));
  const re = /\d+\s*\(\s*\d+d\d+(?:\s*[+\-−]\s*\d+)?\s*\)|\d+d\d+(?:\s*[+\-−]\s*\d+)?|((?:атак[а-я]*|попаданию)\s*:\s*)([+\-−]\s*\d+)|([+\-−]\s*\d+)(\s+к\s+попаданию)|(атак[а-я]*|бросок атаки)(\s+)([+\-−]\s*\d+)/gi;
  return src.replace(re, (m, p1, p2, n3, post3, w4, sp4, n4)=>{
    if(p1) return p1 + rollChip(p2, p2, 'attack');
    if(n3) return rollChip(n3, n3, 'attack') + post3;
    if(w4) return w4 + sp4 + rollChip(n4, n4, 'attack');
    const inner = m.match(/\d+d\d+(?:\s*[+\-−]\s*\d+)?/);
    return rollChip(m, inner ? inner[0] : m, 'damage');
  });
}
function splitAct(txt){
  const s=String(txt||''); const ci=s.indexOf('. ');
  return ci>0 ? { name:s.slice(0,ci), body:s.slice(ci+2) } : { name:'', body:s };
}
/* Группировка действий по тегам, порядок фиксированный */
const ACT_TAG_ORDER=['Черты','Действия','Бонус','Реакция','Легендарные'];
function actsGroupsHtml(d){
  const groups={};
  (d.acts||[]).forEach(a=>{ (groups[a.tag]=groups[a.tag]||[]).push(a.text); });
  let html='';
  const shown=new Set();
  const section=(tag, list)=>{
    if(!list || !list.length) return;
    shown.add(tag);
    html += `<div class="mob-section"><div class="mob-sec-title">${ShiraHtml.esc(tag)}</div>`;
    list.forEach(txt=>{
      const {name, body}=splitAct(txt);
      html += `<div class="mob-act"><b>${ShiraHtml.esc(name)}</b> ${highlightAct(body)}</div>`;
    });
    html += `</div>`;
  };
  ACT_TAG_ORDER.forEach(tag=> section(tag, groups[tag]));
  Object.keys(groups).forEach(tag=>{ if(!shown.has(tag)) section(tag, groups[tag]); });
  return html;
}
function docIcon(name){
  const n=(name||'').toLowerCase();
  if(n.endsWith('.pdf')||n.endsWith('.docx')||n.endsWith('.doc')) return gi('book');
  return gi('note');
}

Object.assign(window, { mobStatBlockHtml, rollChip, highlightAct, splitAct, actsGroupsHtml, docIcon });

export { mobStatBlockHtml, rollChip, highlightAct, splitAct, actsGroupsHtml, docIcon, ACT_TAG_ORDER };
