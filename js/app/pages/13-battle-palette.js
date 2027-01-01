import { escapeHtml, highlightAct } from '../ui/02-render.js';
import { statBlockOf } from './13-battle-statblock.js';
import { renderBattle, statusToneClass } from './13-battle-view.js';
import { battleLogPush } from './13-battle-log.js';
import { battleEffectWhenLabel } from './13-battle-statuses.js';

const MONSTER_MOD_LABEL = { elite:'Элитный', chief:'Вождь', wounded:'Раненый' };

function toggleStatus(bid, name){
  const p = battleParts.find(x=>x.id===bid);
  if(!p) return;
  if(!Array.isArray(p.statuses)) p.statuses = [];
  const i = p.statuses.indexOf(name);
  if(i>=0){ p.statuses.splice(i,1); if(p.statusTurns) delete p.statusTurns[name]; }
  else p.statuses.push(name);
  saveBattle(); renderBattle();
  battleLogPush(`«${p.name}»: ${i>=0?'снят статус':'статус'} «${name}»`);
}

function paletteBox(){
  const box = document.getElementById('battleStatusPalette');
  if(box && box.parentElement !== document.body) document.body.appendChild(box);
  return box;
}

function renderStatusPalette(bid, anchor){
  const box = paletteBox();
  if(!box) return;
  const p = battleParts.find(x=>x.id===bid);
  if(!p) return;
  if(anchor && !anchor.isConnected) anchor = null;
  if(!anchor){
    const card = document.querySelector(`.battle-card[data-bid="${bid}"]`);
    if(card) anchor = card.querySelector('[data-details]');
  }
  paletteBid = bid; paletteAnchor = anchor || null;
  const on = Array.isArray(p.statuses) ? p.statuses : [];
  const acts = Array.isArray(p.acts) ? p.acts : [];
  const applied = Array.isArray(p.applied) ? p.applied : [];
  box.innerHTML = `
    <div class="bp-head"><span>${escapeHtml(p.name)}</span>${p.srcId && statBlockOf(p) ? `<button type="button" class="bp-stat" data-bp-stat="${p.id}" title="Открыть статблок">статблок</button>` : ''}<button type="button" class="bp-x" data-bp-close title="Закрыть" aria-label="Закрыть">✕</button></div>
    <div class="bp-grid">
      ${BATTLE_STATUSES.map((st,i)=>`<button type="button" class="${on.includes(st)?'on':''}${statusToneClass(st)}" data-pst="${escapeHtml(st)}"><span class="num">${i+1}</span>${escapeHtml(st)}</button>`).join('')}
    </div>
    <div class="bp-vitals"><label>Временные ХП <input type="number" min="0" value="${Math.max(0, Math.round(+p.tempHp || 0))}" data-temp-bid="${p.id}" aria-label="Временные ХП"></label></div>
    ${(p.legendaryMax > 0 || p.reactionsMax > 0) ? `<div class="bp-counters">
      ${p.legendaryMax > 0 ? `<span class="bp-cnt">Легендарные <b>${p.legendaryCur || 0}/${p.legendaryMax}</b><button type="button" data-pal-cnt="legendary" data-bid="${p.id}" title="Потратить легендарное действие">−1</button><button type="button" data-pal-cnt-reset="legendary" data-bid="${p.id}" title="Сбросить счётчик">↺</button></span>` : ''}
      ${p.reactionsMax > 0 ? `<span class="bp-cnt">Реакции <b>${p.reactionsCur || 0}/${p.reactionsMax}</b><button type="button" data-pal-cnt="reactions" data-bid="${p.id}" title="Потратить реакцию">−1</button><button type="button" data-pal-cnt-reset="reactions" data-bid="${p.id}" title="Сбросить счётчик">↺</button></span>` : ''}
    </div>` : ''}
    ${p.side === 'opp' ? `<div class="bp-sub">Монстр на лету</div><div class="bp-mods">
      ${['elite','chief','wounded'].map(k => `<button type="button" data-mod-mon="${k}" data-bid="${p.id}" ${(p.mods || []).includes(k) ? 'disabled' : ''}>${(p.mods || []).includes(k) ? '✓ ' : ''}${MONSTER_MOD_LABEL[k]}</button>`).join('')}
      <button type="button" data-morale-bid="${p.id}" title="Проверка Мудрости Сл 10: при провале враг хочет бежать">Мораль: ${p.morale === 'broken' ? 'бежит' : (p.moraleChecked ? 'держится' : 'проверить')}</button>
    </div>` : ''}
    ${p.side === 'char' && p.hp !== '' && p.hp != null && +p.hp <= 0 ? `<div class="bp-sub">Спасброски от смерти</div>
      <div class="bp-death">
        <span>Провалы: <b>${Math.min(3, Math.max(0, +p.deathFail || 0))}</b>/3 · Успехи: <b>${Math.min(3, Math.max(0, +p.deathOk || 0))}</b>/3</span>
        <button type="button" data-death="fail" data-death-bid="${p.id}">Провал</button>
        <button type="button" data-death="ok" data-death-bid="${p.id}">Успех</button>
        <button type="button" data-death="roll" data-death-bid="${p.id}">d20</button>
        <button type="button" data-death="reset" data-death-bid="${p.id}">Сброс</button>
        <button type="button" data-rule-tip="death" title="Правила спасбросков от смерти">Правила</button>
      </div>` : ''}
    <div class="bp-sub">Эффекты с напоминанием</div>
    <div class="bp-effects">
      ${(p.effects || []).length ? (p.effects || []).map(e => `<div class="bp-effect-row">
        <span>${escapeHtml(e.label)} <small>${escapeHtml(battleEffectWhenLabel(e))}${e.when === 'rounds' && !e.done ? ' · осталось ' + Math.max(0, e.left || 0) : ''}${e.done ? ' · оставлен' : ''}</small></span>
        <button type="button" class="bp-effect-del" data-eff-del="${escapeHtml(e.id)}" data-bid="${p.id}" title="Снять эффект" aria-label="Снять эффект">✕</button>
      </div>`).join('') : '<div class="bp-effect-empty">Эффектов пока нет</div>'}
      <div class="bp-effect-add">
        <input type="text" data-eff-label="${p.id}" placeholder="Например, повторить спасбросок от опутывания" maxlength="120" aria-label="Название эффекта">
        <select data-eff-when="${p.id}" aria-label="Когда напоминать">
          <option value="start">В начале хода</option>
          <option value="end">В конце хода</option>
          <option value="rounds">Через N раундов</option>
          <option value="manual">Снять вручную</option>
        </select>
        <input type="number" class="bp-eff-rounds" data-eff-rounds="${p.id}" min="1" max="99" value="1" aria-label="Число раундов" hidden>
        <button type="button" class="bp-effect-btn" data-eff-add="${p.id}">Добавить</button>
      </div>
    </div>
    ${on.length ? `<div class="bp-sub">Активные</div><div class="bp-active">${on.map(st=>{
      const turns = p.statusTurns || {};
      const t = Math.max(0, +turns[st] || 0);
      const base = [0,1,2,3,4,5,10];
      const opts = base.includes(t) ? base : base.concat([t]).sort((a,b)=>a-b);
      return `<span class="bt-status${statusToneClass(st)}">${escapeHtml(st)}
        <select class="bt-turns" data-turns-bid="${p.id}" data-turns-status="${escapeHtml(st)}" title="Осталось раундов; ∞ — до снятия">
          ${opts.map(n=>`<option value="${n}"${n===t?' selected':''}>${n===0?'∞':n+' р.'}</option>`).join('')}
        </select>
        <button type="button" class="bt-status-del" data-status-del-pal="${p.id}" data-name="${escapeHtml(st)}" title="Снять статус">✕</button>
      </span>`;
    }).join('')}</div>` : ''}
    ${acts.length ? `<div class="bp-sub">Действия</div><div class="bp-acts">${acts.map((a,i)=>`<button type="button" class="bp-act-row" data-bp-act="${i}" title="${escapeHtml(a.text)}">${a.tag?`<span class="bp-tag">${escapeHtml(a.tag)}</span>`:''}<span class="bp-act-txt">${highlightAct(a.text)}</span><span class="bp-act-go" aria-hidden="true">📝</span></button>`).join('')}</div>` : ''}
    ${applied.length ? `<div class="bp-sub">Эффекты</div><div class="bp-chips">${applied.map((t,i)=>`<span class="bt-chip">${escapeHtml(t)}<button type="button" class="bt-chip-del" data-achip="${p.id}" data-ai="${i}" title="Убрать">✕</button></span>`).join('')}</div>` : ''}
    <div class="bp-sub">Правила за столом</div>
    <div class="bp-rules">
      <button type="button" data-rule-tip="grapple">Захват</button>
      <button type="button" data-rule-tip="cover">Укрытие</button>
      <button type="button" data-rule-tip="death">Спасбросок от смерти</button>
      <button type="button" data-rule-tip="concentration">Концентрация</button>
    </div>
  `;
  box.hidden = false;
  box.style.position = 'fixed';
  box.style.width = 'min(360px, calc(100vw - 16px))';
  box.style.left = '0px'; box.style.top = '0px';
  const bw = box.offsetWidth, bh = box.offsetHeight;
  const el = anchor || document.getElementById('battleList');
  const r = el ? el.getBoundingClientRect() : { right: innerWidth - 12, bottom: 90, top: 60 };
  let left = Math.round(r.right - bw);
  left = Math.max(8, Math.min(left, innerWidth - bw - 8));
  let top = Math.round(r.bottom + 6);
  if(top + bh > innerHeight - 8) top = Math.max(8, Math.round(r.top - bh - 6));
  box.style.left = left + 'px';
  box.style.top = top + 'px';
}

function closeStatusPalette(){
  const box = document.getElementById('battleStatusPalette');
  if(box) box.hidden = true;
  paletteBid = null; paletteAnchor = null;
}

function paletteIsOpen(){
  const box = document.getElementById('battleStatusPalette');
  return !!(box && !box.hidden);
}

export { toggleStatus, paletteBox, renderStatusPalette, closeStatusPalette, paletteIsOpen, MONSTER_MOD_LABEL };
