import { ShiraStore } from '../core/00-storage.js';
import { modOf, signed } from '../core/02-rules.js';
import { hpMaxOf, hpCurOf } from './02-render-hp.js';
import { splitAct, highlightAct, ACT_TAG_ORDER } from './02-render-statblock.js';
import { escapeHtml, autoTextareaStyle, firstVal, propInputKey, propKeyOf, propInline, sheetTextHtml } from './02-render-fields.js';
/* ═══ Листы персонажа и монстра: разметка полей, чипы, ресурсы, атаки ═══ */
const ABIL_NAMES=['Сила','Ловкость','Телосложение','Интеллект','Мудрость','Харизма'];
const SAVE_ALIASES={ 'сила':0,'сил':0,'стр':0,'ловкость':1,'лов':1,'телосложение':2,'тел':2,'интеллект':3,'инт':3,'мудрость':4,'муд':4,'харизма':5,'хар':5 };
const SKILL_ABIL={
  'атлетика':0,
  'акробатика':1,'ловкость рук':1,'скрытность':1,
  'аркана':3,'история':3,'анализ':3,'природа':3,'религия':3,
  'внимательность':4,'выживание':4,'медицина':4,'проницательность':4,'уход за животными':4,
  'убеждение':5,'обман':5,'запугивание':5,'выступление':5
};
function pcProfBonus(b){
  const p=b.props||{};
  const raw=firstVal(p['БМ'],p['Бонус мастерства']);
  if(raw){
    const n=parseInt(raw.replace('−','-'),10);
    if(!isNaN(n)) return n;
  }
  const m=String(p['Класс']||'').match(/(\d+)\s*$/);
  const lvl=Math.max(1,Math.min(20,m?+m[1]:1));
  return 2+Math.floor((lvl-1)/4);
}
function checkChipHtml(label, bonus, rollLabel){
  if(bonus==null) return `<span class="sng-chip plain">${escapeHtml(label)}</span>`;
  return `<span class="sng-chip" role="button" tabindex="0" data-roll="${signed(bonus)}" data-kind="check" data-roll-label="${escapeHtml(rollLabel)}" title="Бросить d20 ${signed(bonus)}"><b>${escapeHtml(label)}</b> ${signed(bonus)}</span>`;
}
function pcSaveChips(b, text){
  const pb=pcProfBonus(b);
  const stats=b.stats||[];
  return String(text||'').split(',').map(x=>x.trim()).filter(Boolean).map(name=>{
    const idx=SAVE_ALIASES[name.toLowerCase()];
    if(idx==null) return checkChipHtml(name, null);
    return checkChipHtml(name, modOf(+stats[idx]||10)+pb, 'Спасбросок '+(ABIL_NAMES[idx]||name));
  }).join('');
}
function pcSkillChips(b, text){
  const pb=pcProfBonus(b);
  const stats=b.stats||[];
  const seen=new Set();
  return String(text||'').split(/[;,]/).map(x=>x.trim()).filter(Boolean).map(name=>{
    const key=name.toLowerCase();
    if(seen.has(key)) return '';
    seen.add(key);
    const idx=SKILL_ABIL[key];
    if(idx==null) return checkChipHtml(name, null);
    return checkChipHtml(name, modOf(+stats[idx]||10)+pb, 'Проверка: '+name);
  }).filter(Boolean).join('');
}
function bonusChipsHtml(text){
  return String(text||'').split(/[;,]/).map(x=>x.trim()).filter(Boolean).map(part=>{
    const m=part.match(/^(.+?)\s*([+\-−]\s*\d+)$/);
    if(!m) return checkChipHtml(part, null);
    const bonus=parseInt(m[2].replace('−','-').replace(/\s/g,''),10)||0;
    const name=m[1].trim();
    return checkChipHtml(name, bonus, name);
  }).join('');
}
let pcSpellLibLoading = null;
function pcRequestSpellLibrary(){
  if(window.LIBRARY || pcSpellLibLoading) return;
  if(typeof window.ensureLibrary !== 'function') return;
  pcSpellLibLoading = Promise.resolve().then(() => window.ensureLibrary()).then(() => {
    pcSpellLibLoading = null;
    if(typeof window.refreshOpenCardDrawers === 'function') window.refreshOpenCardDrawers();
  }).catch(() => { pcSpellLibLoading = null; });
}
function pcSpellMeta(s){
  const lvl=Number(s && s.l)||0;
  return [
    lvl===0?'Заговор':(lvl+'-й круг'),
    s&&s.sc?s.sc:'',
    s&&s.t?'Время: '+s.t:'',
    s&&s.r?'Дистанция: '+s.r:'',
    s&&s.c?'Компоненты: '+s.c:'',
    s&&s.d?'Длительность: '+s.d:''
  ].filter(Boolean).join(' · ');
}
function pcSpellRecords(b){
  if(Array.isArray(b && b.spells) && b.spells.length){
    return b.spells.filter(s=>s && s.n).map(s=>({
      n:String(s.n), l:Number(s.l)||0, sc:String(s.sc||''), t:String(s.t||''),
      r:String(s.r||''), c:String(s.c||''), d:String(s.d||''), desc:String(s.desc||'')
    }));
  }
  const m=String((b && b.text)||'').match(/^\s*Выбранные заклинания:\s*(.+)$/mi);
  const line=m ? String(m[1]||'').trim() : '';
  if(!line || line==='—') return [];
  if(!window.LIBRARY || !Array.isArray(window.LIBRARY.spells)){ pcRequestSpellLibrary(); return []; }
  const lib=window.LIBRARY.spells;
  const names=[];
  line.split(';').forEach(chunk=>{
    const ix=chunk.indexOf('—');
    const body=ix>=0 ? chunk.slice(ix+1) : chunk;
    body.split(',').forEach(n=>{ const v=n.trim(); if(v && v!=='—') names.push(v); });
  });
  const seen=new Set();
  const out=[];
  names.forEach(n=>{
    if(seen.has(n)) return;
    seen.add(n);
    const sp=lib.find(x=>x && x.n===n);
    if(sp) out.push(sp);
  });
  return out;
}
function pcLoadoutHtml(b){
  const text=String((b && b.text)||'');
  const pick=re=>{ const m=text.match(re); return m && String(m[1]||'').trim() && String(m[1]).trim()!=='—' ? String(m[1]).trim() : ''; };
  const hasAtk = Array.isArray(b && b.attacks) && b.attacks.length > 0;
  const weapon = hasAtk ? '' : pick(/^\s*Оружие:\s*(.+)$/mi);
  const spellLine = pick(/^\s*Выбранные заклинания:\s*(.+)$/mi);
  const gear = pick(/^\s*Выбранное снаряжение:\s*(.+)$/mi);
  const spells = pcSpellRecords(b);
  const parts=[];
  if(weapon) parts.push(`<div class="sl-row"><i>Оружие</i><span>${escapeHtml(weapon)}</span></div>`);
  if(spells.length){
    parts.push('<div class="sl-spells"><div class="sl-spells-head">Заклинания</div>'+spells.map(s=>{
      const meta=pcSpellMeta(s);
      return '<div class="sl-spell"><b>'+escapeHtml(s.n||'Заклинание')+'</b>'+
        (meta?'<span class="sl-spell-meta">'+escapeHtml(meta)+'</span>':'')+
        (s.desc?'<p>'+escapeHtml(s.desc)+'</p>':'')+'</div>';
    }).join('')+'</div>');
  } else if(spellLine){
    parts.push(`<div class="sl-row"><i>Заклинания</i><span>${escapeHtml(spellLine)}</span></div>`);
  }
  if(gear) parts.push(`<div class="sl-row"><i>Снаряжение</i><span>${escapeHtml(gear)}</span></div>`);
  if(!parts.length) return '';
  return `<div class="sheet-loadout">`+parts.join('')+`</div>`;
}
function pcNotesHtml(b){
  const raw=String(b.text||'').trim();
  if(!raw) return '';
  const lines=raw.split(/\r?\n/).map(l=>l.trim()).filter(Boolean)
    .filter(l=>!/^(Оружие|Выбранные заклинания|Выбранное снаряжение):/i.test(l));
  return `<div class="sheet-notes">`+lines.map(line=>{
    if(line==='—'||line==='-'||line==='---') return '<div class="sn-hr"></div>';
    const sm=line.match(/^Спасброски\s*:\s*(.+)$/i);
    if(sm) return `<div class="sn-line sn-checks"><b>Спасброски</b><span class="sng-wrap">${pcSaveChips(b, sm[1])}</span></div>`;
    const km=line.match(/^Навыки\s*:\s*(.+)$/i);
    if(km) return `<div class="sn-line sn-checks"><b>Навыки</b><span class="sng-wrap">${pcSkillChips(b, km[1])}</span></div>`;
    const m=line.match(/^([^:]{2,28}):\s*(.+)$/);
    if(m) return `<div class="sn-line"><b>${escapeHtml(m[1])}:</b> ${escapeHtml(m[2])}</div>`;
    return `<div class="sn-line">${escapeHtml(line)}</div>`;
  }).join('')+`</div>`;
}
function sheetNotesViewHtml(b){
  const view = b.type==='pc' ? pcNotesHtml(b) : sheetTextHtml(b && b.text);
  return view || '<span class="sn-empty">Заметок пока нет — нажмите ✎</span>';
}
function sheetNotesHtml(b, viewHtml){
  return `<div class="sheet-notes-wrap" data-notes-wrap="${b.id}">
    <div class="sheet-notes-view" data-notes-view="${b.id}">${viewHtml || sheetNotesViewHtml(b)}</div>
    <button type="button" class="sn-editbtn" data-notes-edit="${b.id}" title="Редактировать заметки" aria-label="Редактировать заметки">✎</button>
    <textarea class="sn-editarea" data-field="text" data-id="${b.id}" hidden placeholder="Заметки…" style="${autoTextareaStyle(b.text)}">${escapeHtml(b.text)}</textarea>
  </div>`;
}
function sheetResHtml(b){
  const list=b.res||[];
  const resHtml = list.length ? list.map((r,i)=>{
    const rec = (r.rec === 'short' || r.rec === 'long') ? r.rec : (typeof defaultResRest === 'function' ? defaultResRest(r.name) : 'long');
    return `<span class="res-chip${r.cur<=0?' empty':''}" data-res-chip="${b.id}" data-res-i="${i}">
    <button class="res-btn" data-res-op="dec" data-res-id="${b.id}" data-res-i="${i}" aria-label="Минус один" title="Минус один">−</button>
    <span class="res-name" contenteditable="true" spellcheck="false" data-res-name="${b.id}" data-res-i="${i}" title="Переименовать">${escapeHtml(r.name||'Ресурс')}</span>
    <span class="res-val" data-res-val="${b.id}" data-res-i="${i}">${r.cur}/${r.max}</span>
    <button class="res-btn" data-res-op="inc" data-res-id="${b.id}" data-res-i="${i}" aria-label="Плюс один" title="Плюс один">+</button>
    <button type="button" class="res-rec${rec==='short'?' short':''}" data-res-rec="${b.id}" data-res-i="${i}" title="${rec==='short'?'Восстанавливается после короткого отдыха':'Восстанавливается после длинного отдыха'}">${rec==='short'?'К':'Д'}</button>
    <button class="res-x" data-res-del="${b.id}" data-res-i="${i}" title="Удалить ресурс" aria-label="Удалить ресурс">✕</button>
  </span>`;
  }).join('') : '';
  const invHtml = (() => {
    try{
      const inv = JSON.parse(ShiraStore.text('shirma_party_inventory_v1') || '{}');
      const items = (Array.isArray(inv.items) ? inv.items : []).filter(it => it && it.owner === b.id);
      if(!items.length) return '';
      return `<div class="sheet-inv"><span class="si-lbl">Инвентарь</span>${items.map(it => `<span class="si-item">${escapeHtml(it.name || 'Предмет')}${+it.qty > 1 ? ' ×' + it.qty : ''}${it.attuned ? ' · настройка' : ''}</span>`).join('')}<button type="button" class="si-open" data-inv-open="1">Открыть инвентарь</button></div>`;
    }catch(e){ return ''; }
  })();
  return `<div class="sheet-res">${resHtml}<button type="button" class="res-add" data-res-add="${b.id}" title="Добавить ресурс">＋ Ресурс</button></div>
  ${invHtml}
  <div class="sheet-rest" data-rest-bar="${b.id}">
    <button type="button" data-rest="short" data-rest-id="${b.id}" title="Восстановить ресурсы короткого отдыха и потратить одну кость хитов на лечение">Короткий отдых</button>
    <button type="button" data-rest="long" data-rest-id="${b.id}" title="Полностью восстановить хиты, все ресурсы и снизить истощение на 1">Длинный отдых</button>
  </div>`;
}
function sheetStatsHtml(b, readonly){
  if(!Array.isArray(b.stats) || b.stats.length < 6) return '';
  return `<div class="stats sheet-stats">`+b.stats.slice(0,6).map((v,i)=>{
    const val = readonly
      ? `<div class="val">${v}</div>`
      : `<input class="val" type="number" min="1" max="30" value="${v}" data-stat-index="${i}" data-stats-id="${b.id}" aria-label="${ITEMS_FOR_9[i]||''}">`;
    return `<div class="stat">
    <div class="lbl">${ITEMS_FOR_9[i]||''}</div>
    ${val}
    <div class="mod" data-roll-stat="${ITEMS_FOR_9[i]||''}" data-roll-id="${b.id}" title="Бросить d20 + модификатор">${signed(modOf(v))}</div>
  </div>`;}).join('')+`</div>`;
}
function sheetVital(label, inputHtml){
  return `<div class="vital"><span class="vk">${escapeHtml(label)}</span><b>${inputHtml}</b></div>`;
}
function sheetHpBlockHtml(b){
  const hpMax=hpMaxOf(b);
  if(!hpMax) return '';
  const p=b.props||{};
  const hpKey=(Object.prototype.hasOwnProperty.call(p,'HP') && !Object.prototype.hasOwnProperty.call(p,'ХП')) ? 'HP' : 'ХП';
  const cur=hpCurOf(b);
  const pct=Math.max(0,Math.min(100,Math.round(cur/hpMax*100)));
  const dead=cur<=0;
  return `<div class="vital vital-hp${dead?' dead':''}">
    <span class="vk">ХП${dead?' <span class="hv-dead">☠ выбыл</span>':''}</span>
    <b class="hp-num"><span class="hp-cur">${cur}</span> / ${propInputKey(b, hpKey, 'sv-hp-max', 'Максимум ХП')}</b>
    <i class="vbar"><i style="width:${pct}%"></i></i>
    <div class="hp-ctl">
      <button type="button" data-hp-op="d1" data-hp-id="${b.id}" title="Нанести 1 урон">−1</button>
      <button type="button" data-hp-op="h1" data-hp-id="${b.id}" title="Вылечить 1">+1</button>
      <input class="hp-dmg-in sheet-hp-dmg" type="number" min="1" data-hp-in="${b.id}" placeholder="урон ⏎" aria-label="Нанести урон">
    </div>
  </div>`;
}
function sheetExtraProps(b, known){
  const p=b.props||{};
  const items=Object.entries(p).filter(([k,v])=>!known.has(k) && String(v==null?'':v).trim()!=='');
  if(!items.length) return '';
  return `<div class="sheet-extra">`+items.map(([k])=>`<span class="se-item"><i>${escapeHtml(k)}</i> ${propInputKey(b, k, 'sv-extra-in', k)}</span>`).join('')+`</div>`;
}
function sheetAtkHtml(b){
  if(Array.isArray(b.attacks) && b.attacks.length){
    return `<div class="sheet-atk-list">${b.attacks.map((a,i)=>`<div class="sheet-atk-row" data-atk-row="${i}">
      <input class="sv-in atk-name" type="text" data-atk-name="${b.id}" data-atk-i="${i}" value="${escapeHtml(a.name||'')}" placeholder="Атака" aria-label="Название атаки" title="Название атаки">
      <span class="sa-field"><input class="sv-in sheet-atk-in" type="text" data-atk-field="attack" data-atk-i="${i}" data-atk-id="${b.id}" value="${escapeHtml(a.attack||'')}" placeholder="+0" aria-label="Бонус атаки" title="Бонус атаки; Enter — бросок"><button type="button" class="sa-roll" data-sheet-roll="attack" data-roll-id="${b.id}" data-atk-i="${i}" title="Бросить атаку" aria-label="Бросить атаку">🎲</button></span>
      <span class="sa-field"><input class="sv-in sheet-atk-in dmg" type="text" data-atk-field="damage" data-atk-i="${i}" data-atk-id="${b.id}" value="${escapeHtml(a.damage||'')}" placeholder="1d8+3" aria-label="Урон" title="Урон; Enter — бросок"><button type="button" class="sa-roll" data-sheet-roll="damage" data-roll-id="${b.id}" data-atk-i="${i}" title="Бросить урон" aria-label="Бросить урон">🎲</button></span>
      <button type="button" class="atk-del" data-atk-del="${b.id}" data-atk-i="${i}" title="Убрать атаку" aria-label="Убрать атаку">✕</button>
    </div>`).join('')}<button type="button" class="atk-add" data-atk-add="${b.id}" title="Добавить атаку">＋ Атака</button></div>`;
  }
  const atk=String(b.attack==null?'':b.attack);
  const dmg=String(b.damage==null?'':b.damage);
  if(!atk && !dmg && b.type!=='pc') return '';
  return `<div class="sheet-atk">
    <span class="sa-lbl">Атака</span>
    <span class="sa-field"><input class="sv-in sheet-atk-in" type="text" data-attack="${b.id}" value="${escapeHtml(atk)}" placeholder="+0" aria-label="Бонус атаки" title="Значение атаки; Enter — бросок"><button type="button" class="sa-roll" data-sheet-roll="attack" data-roll-id="${b.id}" title="Бросить атаку" aria-label="Бросить атаку">🎲</button></span>
    <span class="sa-lbl">Урон</span>
    <span class="sa-field"><input class="sv-in sheet-atk-in dmg" type="text" data-damage="${b.id}" value="${escapeHtml(dmg)}" placeholder="1d8+3" aria-label="Урон" title="Кубик урона; Enter — бросок"><button type="button" class="sa-roll" data-sheet-roll="damage" data-roll-id="${b.id}" title="Бросить урон" aria-label="Бросить урон">🎲</button></span>
    <button type="button" class="atk-add" data-atk-add="${b.id}" title="Добавить ещё атаку">＋ Атака</button>
  </div>`;
}
function pcSheetRead(b){
  const known=new Set(['Класс','Раса','Предыстория','HP','ХП','Броня КК','КД','AC','Инициат','Инициатива','Init','БМ','Бонус мастерства']);
  const props=b.props||{};
  const metaFields=[['Класс',['Класс']],['Раса',['Раса','Вид']],['Предыстория',['Предыстория','Бэкграунд']]].map(([label,cands])=>{
    const key=propKeyOf(b,cands);
    const val=String(props[key]==null?'':props[key]).trim();
    const width=Math.max(3,Math.min(16,val.length+1));
    return `<span class="sv-prop"><span class="sv-lbl">${label}</span>${propInputKey(b,key,'sv-meta-in'+(val?'':' sv-meta-empty'),label,`width:${width}ch`,val?'':'—')}</span>`;
  });
  const meta = `<div class="sheet-meta">${metaFields.join('')}</div>`;
  const bmStorageKey=Object.prototype.hasOwnProperty.call(props,'Бонус мастерства') && !Object.prototype.hasOwnProperty.call(props,'БМ') ? 'Бонус мастерства' : 'БМ';
  const bmVal=firstVal(props['БМ'],props['Бонус мастерства']) || signed(pcProfBonus(b));
  const bmInput=`<input class="sv-in v sv-vital-in" type="text" data-prop-key="${escapeHtml(bmStorageKey)}" data-prop-id="${b.id}" value="${escapeHtml(bmVal)}" aria-label="Бонус мастерства" title="Бонус мастерства" spellcheck="false">`;
  return `${meta}
    <div class="sheet-vitals">
      ${sheetVital('КД', propInline(b,['Броня КК','КД','AC'],'sv-vital-in','КД'))}
      ${sheetVital('Инициатива', propInline(b,['Инициат','Инициатива','Init'],'sv-vital-in','Инициатива'))}
      ${sheetVital('БМ', bmInput)}
      ${sheetHpBlockHtml(b)}
    </div>
    ${sheetStatsHtml(b)}
    ${sheetAtkHtml(b)}
    ${sheetResHtml(b)}
    ${pcLoadoutHtml(b)}
    ${sheetExtraProps(b, known)}`;
}
function mobSheetRead(b){
  const known=new Set(['Опасность','ОП','Опасн.','CR','КД','Броня КК','AC','ХП','HP','Инициат','Инициатива','Иниц.','Init','Скорость','Speed','Тип']);
  return `${String((b.props||{})['Тип']||'')?`<div class="sheet-meta">${escapeHtml(String(b.props['Тип']))}</div>`:''}
    <div class="sheet-vitals">
      ${sheetVital('Опасность', propInline(b,['Опасность','ОП','Опасн.','CR'],'sv-vital-in','Опасность'))}
      ${sheetVital('КД', propInline(b,['КД','Броня КК','AC'],'sv-vital-in','КД'))}
      ${sheetVital('Инициатива', propInline(b,['Инициат','Инициатива','Иниц.','Init'],'sv-vital-in','Инициатива'))}
      ${sheetVital('Скорость', propInline(b,['Скорость','Speed'],'sv-vital-in','Скорость'))}
      ${sheetHpBlockHtml(b)}
    </div>
    ${sheetStatsHtml(b)}
    ${sheetAtkHtml(b)}
    ${sheetExtraProps(b, known)}`;
}
function actsSheetHtml(d){
  const groups={};
  (d.acts||[]).forEach(a=>{ const tag=a.tag||'Действия'; (groups[tag]=groups[tag]||[]).push(a.text); });
  const order=(typeof ACT_TAG_ORDER!=='undefined' && Array.isArray(ACT_TAG_ORDER)) ? ACT_TAG_ORDER : [];
  let html='', shown=new Set();
  const section=(tag, list)=>{
    if(!list || !list.length) return;
    shown.add(tag);
    html += `<details class="sheet-sec" open><summary class="ss-title">${escapeHtml(tag)}</summary><div class="ss-body">`;
    list.forEach(txt=>{
      const {name, body}=splitAct(txt);
      html += `<div class="ss-act">${name?`<b>${escapeHtml(name)}.</b> `:''}${highlightAct(body)}</div>`;
    });
    html += `</div></details>`;
  };
  order.forEach(tag=> section(tag, groups[tag]));
  Object.keys(groups).forEach(tag=>{ if(!shown.has(tag)) section(tag, groups[tag]); });
  return html;
}
function mobDataSheetRead(b){
  const d=b.mdata||{};
  const abShort={Str:'Сил',Dex:'Лов',Con:'Тел',Int:'Инт',Wis:'Муд',Cha:'Хар'};
  const crText=d.cr!=null ? String(d.cr).split(' ')[0] : '';
  const vitals=[
    ['КД', firstVal(d.ac)],
    ['Скорость', firstVal(d.sp)],
    ['Инициатива', firstVal(d.init)],
    ['Опасность', firstVal(crText)]
  ];
  const abList=(d.ab_list||[]);
  const stats = abList.length ? `<div class="stats sheet-stats">`+abList.map(a=>`<div class="stat">
      <div class="lbl">${abShort[a.k]||a.k||''}</div>
      <div class="val">${a.v}</div>
      <div class="mod">${a.m>=0?'+'+a.m:a.m}${a.s&&a.s!==(a.m>=0?'+'+a.m:a.m)?` <span class="ss-save">(${escapeHtml(String(a.s))})</span>`:''}</div>
    </div>`).join('')+`</div>` : '';
  const lines=[
    ['Спасброски', d.sav, true],
    ['Навыки', d.sk, true],
    ['Чувства', d.sen, false],
    ['Языки', d.lang, false],
    ['Защита', d.imm, false]
  ].filter(([l,v])=>v!=null&&String(v).trim()!=='').map(([l,v,chips])=>{
    if(chips) return `<div class="sn-line sn-checks"><b>${l}</b><span class="sng-wrap">${bonusChipsHtml(v)}</span></div>`;
    return `<div class="sn-line"><b>${l}:</b> ${escapeHtml(String(v))}</div>`;
  }).join('');
  const acts=actsSheetHtml(d) || `<div class="sheet-sec"><div class="ss-title">Действия</div><div class="ss-act muted">В источнике нет описания действий — допишите их в заметке мастера.</div></div>`;
  return `${d.type?`<div class="sheet-meta">${escapeHtml(d.type)}</div>`:''}
    <div class="sheet-vitals">${sheetVitalsStaticHtml(vitals)}${sheetHpBlockHtml(b) || (d.hp?`<div class="vital vital-hp"><span class="vk">ХП</span><b>${escapeHtml(String(d.hp))}</b></div>`:'')}</div>
    ${stats}
    ${lines?`<div class="sheet-lines">${lines}</div>`:''}
    ${acts}`;
}
function mobPreviewSheetHtml(m){
  const d=m||{};
  const blk={ type:'mob', id:'best-preview', title:d.n||d.name||'', props:{}, text:'',
    mdata:{ type:d.type, cr:d.cr, ac:d.ac, hp:d.hp, sp:d.sp, init:d.init,
      ab_list:Array.isArray(d.ab_list)?d.ab_list:[], sk:d.sk||'', sen:d.sen||'', lang:d.lang||'', sav:d.sav||'', imm:d.imm||'',
      acts:Array.isArray(d.acts)?d.acts:[] } };
  return mobDataSheetRead(blk);
}
function sheetVitalsStaticHtml(pairs){
  const out=[];
  pairs.forEach(([k,v])=>{ if(v) out.push(`<div class="vital"><span class="vk">${escapeHtml(k)}</span><b>${escapeHtml(v)}</b></div>`); });
  return out.join('');
}
function sheetActionsHtml(b){
  const rollAll = b.type==='pc'
    ? `<button type="button" class="sa-btn" data-action="rollAll" data-roll-id="${b.id}" title="Бросить d20 по всем характеристикам">🎲 Все</button>`
    : '';
  const editMob = b.type==='mob'
    ? `<button type="button" class="sa-btn" data-action="edit-mob" data-mob-id="${b.id}" title="Открыть монстра в конструкторе">${gi('monsters')} Редактировать</button>`
    : '';
  return `<div class="sheet-actions">
    <button type="button" class="sa-btn primary" data-action="battle" data-battle-id="${b.id}" title="Добавить в бой">${gi('battle')} В бой</button>
    <button type="button" class="sa-btn" data-action="map" data-map-id="${b.id}" title="Поставить на карту">${gi('map')} На карту</button>
    ${rollAll}
    ${editMob}
    <details class="sa-more">
      <summary title="Ещё">⋯</summary>
      <div class="sa-menu">
        <button type="button" data-action="print" data-print-id="${b.id}">${gi('export')} Печать</button>
        <button type="button" data-action="tpl" data-tpl-id="${b.id}">В шаблон</button>
        <label class="sa-width">Ширина <input class="resize-input" type="number" min="200" max="1600" step="20" value="${b.w||820}" data-width="${b.id}" title="Ширина блока, px"></label>
        <button type="button" class="del" data-action="delete">Удалить блок</button>
      </div>
    </details>
  </div>`;
}

export { sheetNotesViewHtml, sheetNotesHtml, pcNotesHtml, pcSheetRead, mobSheetRead, mobDataSheetRead, mobPreviewSheetHtml, sheetActionsHtml, sheetResHtml, sheetStatsHtml, sheetHpBlockHtml, actsSheetHtml, sheetAtkHtml, bonusChipsHtml };
