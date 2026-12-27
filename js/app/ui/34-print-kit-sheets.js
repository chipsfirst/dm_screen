/* ═══ Печатные мелочи: построение листов партии, палаток, предметов и состояний ═══ */
import { ShiraHtml } from '../core/00-html.js';
import { partyData } from './34-print-kit-data.js';

const PrintKitSheets = (() => {
  const esc = v => ShiraHtml.esc(v);
  const CONDITIONS = Array.isArray(window.CONDITIONS_2024) ? window.CONDITIONS_2024 : [];

  function pcBlocks(){
    return (typeof blocks !== 'undefined' && Array.isArray(blocks))
      ? blocks.filter(b => b && b.type === 'pc')
      : [];
  }
  function chunk(arr, n){
    const out = [];
    for(let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
    return out;
  }
  function sheet(html){
    const el = document.createElement('article');
    el.className = 'print-sheet pk-sheet';
    el.innerHTML = html;
    return el;
  }
  function short(v, n){
    const s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s;
  }

  function partyCard(b){
    const p = partyData(b);
    const lines = [];
    if(p.saves) lines.push(`<div class="pk-line"><i>Спасброски</i><span>${esc(p.saves)}</span></div>`);
    lines.push(`<div class="pk-line"><i>Пассивно</i><span>Внимательность ${esc(p.passive.perc)} · Анализ ${esc(p.passive.inv)} · Проницательность ${esc(p.passive.ins)}</span></div>`);
    if(p.languages) lines.push(`<div class="pk-line"><i>Языки</i><span>${esc(p.languages)}</span></div>`);
    if(p.darkvision) lines.push(`<div class="pk-line"><i>Тёмное зрение</i><span>${esc(p.darkvision)}</span></div>`);
    if(p.attack) lines.push(`<div class="pk-line"><i>Атака</i><span>${esc(p.attack)}</span></div>`);
    return `<article class="pk-pc">
      <div class="pk-pc-head"><b>${esc(p.name)}</b>${p.sub ? `<span>${esc(p.sub)}</span>` : ''}</div>
      <div class="pk-nums">
        <span><i>КД</i><b>${esc(p.ac)}</b></span>
        <span><i>ХП</i><b>${esc(p.hp)}</b></span>
        <span><i>Иниц.</i><b>${esc(p.init)}</b></span>
        <span><i>Скор.</i><b>${esc(p.speed)}</b></span>
      </div>
      ${lines.join('')}
    </article>`;
  }
  function buildPartySheets(ids){
    const wanted = Array.isArray(ids) ? new Set(ids) : null;
    const chosen = pcBlocks().filter(b => !wanted || wanted.has(b.id));
    if(!chosen.length) return [];
    const cards = chosen.map(partyCard);
    const pages = chunk(cards, 8);
    return pages.map((group, i) => sheet(
      `<h1 class="ps-title">Партия</h1>
       <div class="ps-sub">Шпаргалка мастера · персонажей: ${chosen.length}${pages.length > 1 ? ` · лист ${i + 1} из ${pages.length}` : ''} · пассивные проверки без черт и предметов</div>
       <div class="pk-party-grid">${group.join('')}</div>`
    ));
  }

  function initiativeTentCard(t, fallbackNum){
    const num = t.number || fallbackNum;
    const name = t.name ? esc(t.name) : '<span class="pk-write-line"></span>';
    const val = v => v ? esc(v) : '<span class="pk-write-line short"></span>';
    const front = `<div class="pk-init-number">${esc(num)}</div><div class="pk-init-name">${name}</div>`;
    const back = `<div class="pk-init-head"><span class="pk-init-number small">${esc(num)}</span><b>${name}</b></div>
      <div class="pk-init-fields">
        <span><i>Иниц.</i><b>${val(t.init)}</b></span>
        <span><i>КД</i><b>${val(t.ac)}</b></span>
        <span><i>ХП</i><b>${val(t.hp)}</b></span>
      </div>
      <div class="pk-init-notes"><i>Состояния</i><span class="pk-write-line"></span></div>`;
    return `<div class="pk-tent pk-tent-init"><div class="pk-tent-half top">${front}</div><div class="pk-tent-half">${back}</div></div>`;
  }
  function tentCard(t, i){
    if(t.variant === 'init') return initiativeTentCard(t, i + 1);
    const half = `<b>${esc(t.name)}</b>${t.meta ? `<span>${esc(t.meta)}</span>` : ''}${t.note ? `<small>${esc(t.note)}</small>` : ''}`;
    return `<div class="pk-tent"><div class="pk-tent-half top">${half}</div><div class="pk-tent-half">${half}</div></div>`;
  }
  function buildTentSheets(items, title, subtitle){
    if(!items.length) return [];
    const cards = items.map((t, i) => tentCard(t, i));
    const pages = chunk(cards, 8);
    return pages.map((group, i) => sheet(
      `<h1 class="ps-title">${esc(title)}</h1>
       <div class="ps-sub">${esc(subtitle)}${pages.length > 1 ? ` · лист ${i + 1} из ${pages.length}` : ''}</div>
       <div class="pk-tents">${group.join('')}</div>`
    ));
  }

  function initCandidates(){
    const parts = (typeof battleParts !== 'undefined' && Array.isArray(battleParts)) ? battleParts : [];
    if(parts.length){
      let ordered = parts;
      try{ if(typeof battleOrder === 'function') ordered = battleOrder(); }catch(e){}
      return ordered.map(p => ({
        id:'b:' + p.id,
        name:p.name || 'Участник',
        init:p.init !== '' && p.init != null ? String(p.init) : '—',
        ac:p.ac !== '' && p.ac != null ? String(p.ac) : '—',
        hp:(p.hp !== '' && p.hp != null ? String(p.hp) : '—') + (p.hpMax ? '/' + p.hpMax : '')
      }));
    }
    return pcBlocks().map(b => {
      const p = partyData(b);
      return { id:'pc:' + b.id, name:p.name, init:p.init, ac:p.ac, hp:p.hp };
    });
  }
  function npcCandidates(){
    return (typeof blocks !== 'undefined' && Array.isArray(blocks))
      ? blocks.filter(b => b && b.type === 'note')
      : [];
  }
  function npcNote(b){
    return short(String((b && b.text) || '').split(/\n/).map(s => s.trim()).filter(Boolean)[0] || '', 90);
  }

  function itemData(){
    return (window.SRD_ITEMS && Array.isArray(window.SRD_ITEMS.items)) ? window.SRD_ITEMS.items : [];
  }
  function itemMeta(it){
    return [it.type, it.rarity, it.att ? 'настройка' : ''].filter(Boolean).join(' · ');
  }
  function itemCard(it){
    return `<article class="pk-item">
      <div class="pk-item-kicker">${esc([it.type, it.rarity].filter(Boolean).join(' · '))}</div>
      <h3>${esc(it.n || 'Предмет')}</h3>
      <div class="pk-item-desc">${esc(short(it.d, 330))}</div>
      <div class="pk-item-foot"><span>${it.att ? 'Требует настройки' : 'Магический предмет'}</span><span>SRD 5.2.1</span></div>
    </article>`;
  }
  function buildItemSheets(indices){
    const all = itemData();
    const chosen = (Array.isArray(indices) ? indices : []).map(i => all[Number(i)]).filter(Boolean);
    if(!chosen.length) return [];
    const cards = chosen.map(itemCard);
    const pages = chunk(cards, 9);
    return pages.map((group, i) => sheet(
      `<h1 class="ps-title">Предметы</h1>
       <div class="ps-sub">Карточки для игроков · ${chosen.length} шт.${pages.length > 1 ? ` · лист ${i + 1} из ${pages.length}` : ''}</div>
       <div class="pk-items">${group.join('')}</div>`
    ));
  }

  function conditionCard(c){
    return `<article class="pk-cond">
      <div class="pk-cond-kicker">Состояние</div>
      <h3>${esc(c.name)}</h3>
      <ul>${(c.effects || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="pk-cond-foot">D&amp;D 2024</div>
    </article>`;
  }
  function buildConditionSheets(ids){
    const wanted = Array.isArray(ids) ? new Set(ids) : null;
    const chosen = CONDITIONS.filter(c => !wanted || wanted.has(c.id));
    if(!chosen.length) return [];
    const cards = chosen.map(conditionCard);
    const pages = chunk(cards, 9);
    return pages.map((group, i) => sheet(
      `<h1 class="ps-title">Состояния</h1>
       <div class="ps-sub">Карточки для стола · ${chosen.length} шт.${pages.length > 1 ? ` · лист ${i + 1} из ${pages.length}` : ''}</div>
       <div class="pk-conditions">${group.join('')}</div>`
    ));
  }
  function stateToken(c){
    return `<div class="pk-token"><span>СОСТОЯНИЕ</span><b>${esc(c.token || c.name)}</b></div>`;
  }
  function buildStateTokenSheets(ids){
    const wanted = Array.isArray(ids) ? new Set(ids) : null;
    const chosen = CONDITIONS.filter(c => !wanted || wanted.has(c.id));
    if(!chosen.length) return [];
    const tokens = [];
    chosen.forEach(c => { tokens.push(stateToken(c), stateToken(c)); });
    const pages = chunk(tokens, 30);
    return pages.map((group, i) => sheet(
      `<h1 class="ps-title">Жетоны состояний</h1>
       <div class="ps-sub">По две копии каждого · ${chosen.length * 2} шт.${pages.length > 1 ? ` · лист ${i + 1} из ${pages.length}` : ''}</div>
       <div class="pk-tokens">${group.join('')}</div>`
    ));
  }
  function buildInitTokenSheets(){
    const tokens = Array.from({length:20}, (_, i) =>
      `<div class="pk-token pk-token-num"><span>ИНИЦИАТИВА</span><b>${i + 1}</b></div>`
    );
    return [sheet(
      `<h1 class="ps-title">Номера инициативы</h1>
       <div class="ps-sub">Жетоны 1–20 · для очереди хода и меток на карте</div>
       <div class="pk-tokens pk-init-tokens">${tokens.join('')}</div>`
    )];
  }
  function buildStatePrintSheets(opts){
    const o = opts || {};
    const ids = Array.isArray(o.ids) ? o.ids : [];
    const out = [];
    if(o.cards) out.push(...buildConditionSheets(ids));
    if(o.tokens) out.push(...buildStateTokenSheets(ids));
    if(o.init) out.push(...buildInitTokenSheets());
    return out;
  }

  return {
    buildPartySheets, buildTentSheets, initCandidates, npcCandidates, npcNote,
    itemData, itemMeta, buildItemSheets,
    buildConditionSheets, buildStateTokenSheets, buildInitTokenSheets, buildStatePrintSheets
  };
})();

export { PrintKitSheets };
