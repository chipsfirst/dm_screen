import { refreshPlanIndicator } from './13-battle-plan.js';
import { gi } from '../core/01-state.js';
import { attackBonusOf, battleParticipantActive, battleParticipantDown } from '../core/03-battle-model.js';
import { ruPlural } from '../core/02-rules.js';
import { escapeHtml, splitAct } from '../ui/02-render.js';
import { woundState, woundTag, hpPct, hpBarTag, deathTag, tempHpTag, hpMaxTag } from './13-battle-tags.js';
import { statusTone, statusToneClass, battleHpShort, battleRailTagsHtml, battleStatusChipsHtml, battleMoraleChipHtml } from './13-battle-statuses.js';
import { statBlockOf, monsterBlockInfo } from './13-battle-statblock.js';
import { schedulePlayerPublish } from './13-battle-player.js';

function battleSorted(){
  return window.battleParts.slice().sort((a,b)=>{
    const ae = a.init==='' || a.init==null, be = b.init==='' || b.init==null;
    if(ae && be) return 0;
    if(ae) return 1;   // пустая инициатива — в конец
    if(be) return -1;
    return b.init - a.init;
  });
}
function battleInitModLabel(p){
  const v = p && p.initMod;
  if(v === '' || v == null || !isFinite(+v)) return '—';
  const n = Math.round(+v);
  return (n >= 0 ? '+' : '−') + Math.abs(n);
}
function battleSpeedLabel(p){
  const b = statBlockOf(p);
  if(p.side === 'char'){
    const pr = (b && b.props) || {};
    return String(pr['Скорость'] || pr['Speed'] || '—');
  }
  const info = monsterBlockInfo(b);
  return info.sp ? String(info.sp) : '—';
}
const SAVE_LABEL = ['Сил','Лов','Тел','Инт','Мдр','Хар'];
function saveBonusOf(p, idx){
  const md = (()=>{ try{ const b = statBlockOf(p); return b && b.mdata ? b.mdata : null; }catch(e){ return null; } })();
  const text = String(p.sav || (md && md.sav) || '');
  const m = text.match(new RegExp('(?:' + SAVE_LABEL[idx] + '|' + SAVE_LABEL[idx].toUpperCase() + '\\w{0,2})\\s*([+\\-−]\\d+)'));
  if(m) return parseInt(String(m[1]).replace('−','-'),10) || 0;
  const stats = p.stats || (md && md.stats) || null;
  const v = stats && stats[idx] != null ? +stats[idx] : 10;
  return Math.floor((v - 10) / 2);
}
function battleSavesHtml(p){
  const saves = SAVE_LABEL.map((label, idx) => {
    const bonus = saveBonusOf(p, idx);
    const txt = (bonus >= 0 ? '+' : '−') + Math.abs(bonus);
    return `<button type="button" class="arena-save" data-save-roll="${idx}" data-save-label="${label}" data-save-bonus="${bonus}" data-save-bid="${escapeHtml(p.id)}" title="Спасбросок ${label}: d20 ${txt}">${label} <b>${txt}</b></button>`;
  }).join('');
  return `<div class="arena-row arena-saves-row"><span class="lbl">Спасброски</span><div class="arena-saves" aria-label="Спасброски">${saves}</div></div>`;
}
function battleHeroSubtitle(p){
  const b = statBlockOf(p);
  if(p.side === 'char'){
    const pr = (b && b.props) || {};
    const parts = [];
    const cls = pr['Класс'] || pr['Раса'] || '';
    if(cls) parts.push(String(cls));
    const lvl = pr['Уровень'] || pr['Ур.'];
    if(lvl) parts.push(/^\d+$/.test(String(lvl).trim()) ? (String(lvl).trim() + ' уровень') : String(lvl));
    parts.push('ПК');
    return parts.join(' · ');
  }
  const info = monsterBlockInfo(b);
  const parts = [];
  if(info.type) parts.push(String(info.type));
  const cr = info.cr || p.cr;
  if(cr) parts.push('ОП ' + String(cr).split(/\s+/)[0]);
  if(!parts.length) parts.push('Противник');
  return parts.join(' · ');
}
function battleCountersHtml(p){
  const st = p.statuses || [];
  const hasConc = st.some(x => /концентр/i.test(String(x)));
  return [
    `<button type="button" class="bt-cnt cx${hasConc?' on':''}" data-quick="concentration" data-bid="${p.id}" title="${hasConc ? 'Концентрация активна — клик снимает статус' : 'Быстро включить статус «Концентрация»'}">К концентрация</button>`,
    (p.legendaryMax > 0) ? `<button type="button" class="bt-cnt ld${(p.legendaryCur||0)<=0?' spent':''}" data-counter="legendary" data-bid="${p.id}" title="Легендарные действия: ${p.legendaryCur||0}/${p.legendaryMax}. Клик — потратить; когда закончились — сброс на новый раунд.">Л ${p.legendaryCur||0}/${p.legendaryMax}</button>` : '',
    (p.reactionsMax > 0) ? `<button type="button" class="bt-cnt rx${(p.reactionsCur||0)<=0?' spent':''}" data-counter="reactions" data-bid="${p.id}" title="Реакции: ${p.reactionsCur||0}/${p.reactionsMax}. Клик — потратить; когда закончились — сброс на новый раунд.">Р ${p.reactionsCur||0}/${p.reactionsMax}</button>` : ''
  ].join('');
}
function battleRailItemHtml(p, curId){
  const isCur = p.id === curId;
  const isSel = p.id === window.battleSelId;
  const out = !battleParticipantActive(p);
  const down = battleParticipantDown(p);
  const cls = `battle-card rail-item${p.side==='opp'?' opp':''}${isCur?' cur':''}${isSel?' sel':''}${out?' out':''}${p.skipped?' skipped':''}${down?' down':''}`;
  const im = Number(p.initMod) || 0;
  const initMod = (im >= 0 ? '+' : '−') + Math.abs(im);
  const skipTitle = down && p.side === 'opp' ? 'Убрать из очереди' : 'Пропустить ходы участника';
  const queueBtn = out
    ? `<button type="button" class="bt-mini ri-skip ri-return" data-battle-return="${p.id}" title="Вернуть в очередь" aria-label="Вернуть в очередь">↩</button>`
    : `<button type="button" class="bt-mini ri-skip" data-battle-skip="${p.id}" title="${skipTitle}" aria-label="${skipTitle}">⏭</button>`;
  return `<div class="${cls}" data-bid="${p.id}" tabindex="0" role="button" aria-label="${escapeHtml(p.name)}">
    <span class="ri-init-wrap" title="Инициатива; модификатор ${initMod}">
      <input class="bt-in bt-init ri-init" data-field="init" data-bid="${p.id}" type="number" value="${p.init}" aria-label="Инициатива">
    </span>
    <span class="ri-main">
      <span class="ri-name"><span class="ri-name-text">${escapeHtml(p.name)}</span>${p.side === 'char' ? '<em class="ri-role">ПК</em>' : ''}<span class="ri-tags">${battleRailTagsHtml(p)}${battleStatusChipsHtml(p)}</span></span>
      <span class="ri-hpbar">${hpBarTag(p)}</span>
    </span>
    <span class="ri-side">
      <span class="ri-hp">${battleHpShort(p)}</span>
      <span class="ri-acts">
        <label class="ri-pick" title="Отметить для общего урона"><input type="checkbox" class="bt-pick" data-pick-bid="${p.id}"${window.battlePicked.has(p.id)?' checked':''} aria-label="Отметить для общего урона"></label>
        ${queueBtn}
        <button type="button" class="bt-mini ri-details" data-details="${p.id}" title="Статусы и действия" aria-label="Статусы и действия">+</button>
      </span>
    </span>
  </div>`;
}
function battleUpnextHtml(sorted, curId){
  const active = sorted.filter(battleParticipantActive);
  if(active.length < 2) return '';
  const idx = active.findIndex(p => p.id === curId);
  let next = null, wrap = false;
  if(idx < 0){
    next = active[0];
  } else {
    const ni = (idx + 1) % active.length;
    next = active[ni];
    wrap = ni <= idx;
  }
  if(!next) return '';
  const init = next.init === '' || next.init == null ? '—' : String(next.init);
  const meta = wrap ? (init + ' · раунд ' + (window.battleTurn.round + 1)) : init;
  return `<div class="arena-upnext" aria-label="Следующий ход"><span class="lbl">Далее</span><button type="button" class="upchip${next.side==='opp'?' opp':''}${wrap?' cur':''}" data-arena-pick="${next.id}" title="Показать в карточке: ${escapeHtml(next.name)}"><span class="upchip-name">${escapeHtml(next.name)}</span> <small>${escapeHtml(meta)}</small></button></div>`;
}
function battleCombatHtml(p){
  const b = statBlockOf(p);
  const rows = [];
  if(b && b.type === 'pc'){
    const list = Array.isArray(b.attacks) ? b.attacks : [];
    list.forEach(a => {
      if(!a) return;
      const name = String(a.name || 'Атака').trim();
      const atk = a.attack != null ? String(a.attack) : '';
      const dmg = a.damage != null ? String(a.damage) : '';
      const num = parseInt(atk.replace('+', '').replace('−', '-'), 10);
      if(name || atk || dmg) rows.push({ name: name || 'Атака', atk, dmg, body: '', bonus: isFinite(num) ? num : null });
    });
    if(!rows.length){
      const atk = (b.attack != null && b.attack !== '') ? String(b.attack) : (p.atk !== '' && p.atk != null ? String(p.atk) : '');
      const dmg = b.damage != null ? String(b.damage) : '';
      if(atk || dmg){
        const num = parseInt(atk.replace('+', '').replace('−', '-'), 10);
        rows.push({ name:'Атака', atk, dmg, body:'', bonus: isFinite(num) ? num : null });
      }
    }
  } else {
    const info = monsterBlockInfo(b);
    const acts = info.acts.length ? info.acts : (Array.isArray(p.acts) ? p.acts : []);
    acts.slice(0, 8).forEach(a => {
      const txt = (typeof a === 'string') ? a : ((a && a.text) || '');
      if(!String(txt || '').trim()) return;
      const rawTag = (a && typeof a === 'object' && a.tag) ? String(a.tag) : '';
      let sp = null;
      try{ sp = splitAct(txt); }catch(e){}
      if(!sp) sp = { name: String(txt).slice(0, 60), body: '' };
      const name = String(sp.name || txt).replace(/[.\s]+$/, '').slice(0, 48) || 'Действие';
      let ab = null;
      try{ ab = attackBonusOf(txt); }catch(e){}
      rows.push({ name, atk:'', dmg:'', body:String(sp.body || ''), tag: /^действ/i.test(rawTag) ? '' : rawTag, bonus: (ab !== null && ab !== undefined && isFinite(ab)) ? ab : null });
    });
    if(!rows.length && p.atk !== '' && p.atk != null){
      const atk = String(p.atk);
      const num = parseInt(atk.replace('+', '').replace('−', '-'), 10);
      rows.push({ name:'Атака', atk, dmg:'', body:'', bonus: isFinite(num) ? num : null });
    }
  }
  if(!rows.length) return '';
  const rowHtml = r => {
    const meta = [];
    if(r.tag) meta.push(`<span class="arena-atk-tag">${escapeHtml(r.tag)}</span>`);
    if(r.atk) meta.push(`<span class="hit-atk">${escapeHtml(r.atk)}</span>`);
    if(r.dmg) meta.push(escapeHtml(r.dmg));
    const btn = (r.bonus !== null && r.bonus !== undefined)
      ? ` <button type="button" class="sc-atk arena-atk-d20" data-atk-bonus="${r.bonus}" data-atk-bid="${p.id}" data-act-name="${escapeHtml(r.name)}" title="Бросок атаки">d20</button>` : '';
    const body = r.body ? ` <span class="arena-atk-body">${escapeHtml(String(r.body))}</span>` : '';
    return `<div class="arena-atk-row"><b>${escapeHtml(r.name)}</b>${meta.length ? ' ' + meta.join(' · ') : ''}${btn}${body}</div>`;
  };
  return `<div class="arena-combat" aria-label="Атаки и действия"><div class="arena-combat-head">Атаки и действия</div><div class="arena-combat-list">${rows.map(rowHtml).join('')}</div></div>`;
}
function battleRemindersHtml(){
  const rows = [];
  window.battleParts.forEach(p => (p.effects || []).forEach(e => {
    if(!e.prompt) return;
    rows.push(`<div class="arena-reminder" data-eff-id="${escapeHtml(e.id)}" data-bid="${escapeHtml(p.id)}">
      <span class="ar-text"><b>${escapeHtml(p.name)}</b>: ${escapeHtml(e.label)}</span>
      <span class="ar-btns">
        <button type="button" class="btn sm" data-eff-keep="${escapeHtml(e.id)}" data-bid="${escapeHtml(p.id)}" title="Оставить эффект">Оставить</button>
        <button type="button" class="btn sm" data-eff-remove="${escapeHtml(e.id)}" data-bid="${escapeHtml(p.id)}" title="Снять эффект">Снять эффект</button>
      </span>
    </div>`);
  }));
  if(!rows.length) return '';
  return `<div class="arena-reminders" aria-label="Напоминания">${rows.join('')}</div>`;
}
function battleDeathPanelHtml(p){
  if(p.side !== 'char' || !battleParticipantDown(p)) return '';
  const ok = Math.min(3, Math.max(0, +p.deathOk || 0));
  const fail = Math.min(3, Math.max(0, +p.deathFail || 0));
  if(fail >= 3){
    return `<div class="arena-death-panel dead" data-death-panel="${p.id}"><b>Погиб</b><span>Три провала спасбросков от смерти.</span></div>`;
  }
  if(ok >= 3){
    return `<div class="arena-death-panel ok" data-death-panel="${p.id}"><b>Стабилизирован</b><span>Спасброски от смерти не требуются — 3 успеха.</span><button type="button" class="btn sm ghost" data-death="reset" data-death-bid="${p.id}">Сбросить</button></div>`;
  }
  return `<div class="arena-death-panel" data-death-panel="${p.id}">
    <div class="ad-head"><span class="lbl">Спасбросок от смерти</span><span class="ad-count">✕ ${fail}/3 · ✓ ${ok}/3</span></div>
    <div class="ad-btns">
      <button type="button" class="btn sm" data-death="ok" data-death-bid="${p.id}" title="Отметить успех вручную">Успех</button>
      <button type="button" class="btn sm" data-death="fail" data-death-bid="${p.id}" title="Отметить провал вручную">Провал</button>
      <button type="button" class="btn sm" data-death="roll" data-death-bid="${p.id}" title="Бросить d20 в приложении">Бросить d20</button>
      <button type="button" class="btn sm ghost" data-death="reset" data-death-bid="${p.id}" title="Сбросить счётчики">Сброс</button>
    </div>
  </div>`;
}
function battleHeroHtml(p, curId){
  const isCur = p.id === curId;
  const hasStat = !!(p.srcId && statBlockOf(p));
  const out = !battleParticipantActive(p);
  const down = battleParticipantDown(p);
  const canBack = typeof window.battleCanUndoTurn === 'function' && window.battleCanUndoTurn();
  const queueAction = out
    ? `<button type="button" class="btn arena-skip" data-battle-return="${p.id}" title="Вернуть в очередь">↩ Вернуть в очередь</button>`
    : (down && p.side === 'opp'
      ? `<button type="button" class="btn arena-skip" data-battle-skip="${p.id}" title="Убрать из очереди; можно вернуть одним нажатием">⏭ Убрать из очереди</button>`
      : `<button type="button" class="btn arena-skip" data-battle-skip="${p.id}" title="Временно пропустить ходы; вернуть можно кнопкой">⏭ Пропустить</button>`);
  const initial = (Array.from(String(p.name || '?').trim())[0] || '?').toUpperCase();
  const flag = isCur
    ? ('Сейчас ходит · Раунд ' + window.battleTurn.round)
    : (curId ? ('Выбран · Раунд ' + window.battleTurn.round) : ('Раунд ' + window.battleTurn.round));
  const chips = battleStatusChipsHtml(p);
  const morale = battleMoraleChipHtml(p);
  const statusContent = (chips || morale) ? (chips + morale) : '<span class="arena-none">нет</span>';
  return `<section class="arena-hero${p.side==='opp'?' opp':''}${isCur?' current':''}${out?' out':''}" data-bid="${p.id}" aria-label="Активный участник">
    <span class="arena-hero-flag">${escapeHtml(flag)}</span>
    <div class="arena-hero-top">
      <span class="arena-ava${p.side==='opp'?' opp':''}" aria-hidden="true">${escapeHtml(initial)}</span>
      <div class="arena-hero-name">
        <div class="arena-name-wrap">
          <input class="bt-name" data-field="name" data-bid="${p.id}" value="${escapeHtml(p.name)}" spellcheck="false" aria-label="Имя">
          <span class="arena-wound">${woundTag(p)}</span>
        </div>
        <p>${escapeHtml(battleHeroSubtitle(p))}</p>
      </div>
      <div class="arena-stats">
        <label class="arena-stat" title="Класс доспеха"><input class="bt-in bt-ac" data-field="ac" data-bid="${p.id}" type="number" value="${p.ac}" aria-label="КД"><span>КД</span></label>
        <div class="arena-stat" title="Модификатор инициативы"><b>${escapeHtml(battleInitModLabel(p))}</b><span>Иниц.</span></div>
        <div class="arena-stat" title="Скорость"><b>${escapeHtml(battleSpeedLabel(p))}</b><span>Скорость</span></div>
      </div>
    </div>
    <div class="arena-hpbox">
      <div class="arena-hp-line">
        <span class="lbl">Хиты</span>
        <span class="val"><input class="bt-in bt-hp" data-field="hp" data-bid="${p.id}" type="number" value="${p.hp}" aria-label="ХП"><span class="arena-hpmax">${hpMaxTag(p)}</span></span>
        <span class="arena-hp-tags">${tempHpTag(p)}${deathTag(p)}</span>
      </div>
      <div class="arena-hp-bar">${hpBarTag(p)}</div>
      <div class="arena-hp-ctl">
        <button type="button" class="btn sm" data-hp-op="dec" data-hp-amount="5" data-bid="${p.id}" title="Нанести 5 урона">−5</button>
        <button type="button" class="btn sm" data-hp-op="dec" data-bid="${p.id}" title="−1 ХП">−1</button>
        <input class="bt-in bt-dmg" data-dmg data-bid="${p.id}" type="number" placeholder="Урон ⏎" title="Введите урон и нажмите Enter" aria-label="Урон">
        <button type="button" class="btn sm" data-hp-op="inc" data-bid="${p.id}" title="+1 ХП">+1</button>
        <button type="button" class="btn sm" data-hp-op="inc" data-hp-amount="5" data-bid="${p.id}" title="Вылечить 5">+5</button>
        <span class="arena-spacer"></span>
        <button type="button" class="btn sm ghost" data-details="${p.id}" title="Временные ХП и статусы">Временные ХП</button>
      </div>
    </div>
    ${battleDeathPanelHtml(p)}
    <div class="arena-row arena-statuses">
      <span class="lbl">Статусы</span>
      <span class="arena-chips">${statusContent}</span>
      <button type="button" class="btn sm ghost arena-add-status" data-details="${p.id}" title="Статусы и действия">＋ Статус</button>
    </div>
    <div class="arena-row arena-counters-row">
      <span class="lbl">Счётчики</span>
      <span class="arena-counters">${battleCountersHtml(p)}</span>
    </div>
    ${battleSavesHtml(p)}
    ${battleCombatHtml(p)}
    <div class="arena-actions">
      <button type="button" class="btn primary arena-next" data-arena-next title="Следующий ход (N)">Следующий ход ▸ <kbd>N</kbd></button>
      <button type="button" class="btn arena-back" data-arena-prev-turn title="Отменить последний переход хода"${canBack ? '' : ' disabled'}>↶ Назад</button>
      ${queueAction}
      ${hasStat ? `<button type="button" class="btn" data-stat="${p.id}" title="Открыть статблок">Статблок</button>` : ''}
      <button type="button" class="btn" data-arena-summary title="Итоги боя и опыт">Итог боя</button>
      <button type="button" class="btn" data-arena-states title="Эффекты состояний и реакции">Состояния</button>
      <button type="button" class="bt-del arena-del" data-del="${p.id}" title="Убрать из боя" aria-label="Убрать из боя">${gi('trash')}</button>
    </div>
  </section>`;
}
function renderBattle(){
  refreshPlanIndicator();
  const list = document.getElementById('battleList');
  const rail = document.getElementById('battleRail');
  const body = document.getElementById('battleBody');
  if(!list) return;
  if(!window.battleParts.length){
    renderBattleTurn();
    schedulePlayerPublish();
    if(rail){ rail.hidden = true; rail.innerHTML = ''; }
    if(body) body.classList.add('no-rail');
    list.innerHTML = `<div class="battle-empty">
      <div class="battle-empty-ico" aria-hidden="true">${gi('battle')}</div>
      <div class="battle-empty-text">Бой пуст. Добавьте участников — они сортируются по инициативе (по убыванию).</div>
      <div class="battle-empty-actions">
        <button type="button" class="btn-primary" data-battle-empty="battleAddChar">Партия</button>
        <button type="button" data-battle-empty="battleAddOpp">Противник</button>
        <button type="button" data-battle-empty="battleEncounter">Конструктор боёв</button>
      </div>
    </div>`;
    return;
  }
  if(body) body.classList.remove('no-rail');
  const sorted = battleSorted();
  const curId = (window.battleTurn.turnId && window.battleParts.some(p => p.id === window.battleTurn.turnId)) ? window.battleTurn.turnId : null;
  const hero = window.battleParts.find(p => p.id === window.battleSelId) || window.battleParts.find(p => p.id === curId) || sorted[0];
  if(rail){
    const n = sorted.length;
    const plural = ruPlural(n, 'участник', 'участника', 'участников');
    const chars = window.battleParts.filter(p => p.side !== 'opp').length;
    const opps = window.battleParts.filter(p => p.side === 'opp').length;
    rail.hidden = false;
    rail.innerHTML = `<div class="arena-rail-title"><span>Очередь ходов</span><span>${n} ${plural}</span></div>
      <div class="arena-rail-list">${sorted.map(p => battleRailItemHtml(p, curId)).join('')}</div>
      <div class="arena-rail-foot">
        <button type="button" class="rail-add" data-rail-add title="Добавить участника из партии">＋ Участник</button>
        <div class="rail-meta"><span>Партия ${chars}</span><span>Противники ${opps}</span></div>
      </div>`;
  }
  list.innerHTML = battleRemindersHtml() + battleHeroHtml(hero, curId) + battleUpnextHtml(sorted, curId);
  window.battlePicked.forEach(id => { if(!window.battleParts.some(p => p.id === id)) window.battlePicked.delete(id); });
  renderBattleTurn();
  updateBattlePickBtn();
  schedulePlayerPublish();
}
function updateBattlePickBtn(){
  const btn = document.getElementById('battleDamagePicked');
  if(!btn) return;
  const n = window.battlePicked.size;
  btn.disabled = n === 0;
  btn.textContent = n ? `Урон выбранным (${n})` : 'Урон выбранным';
}
function renderBattleTurn(){
  const label = document.getElementById('battleRound');
  if(!label) return;
  const cur = window.battleParts.find(p=>p.id===window.battleTurn.turnId);
  label.textContent = 'Раунд ' + window.battleTurn.round + (cur ? ' · ' + cur.name : '');
  label.title = cur ? ('Сейчас ходит: ' + cur.name) : 'Текущий раунд';
  if(typeof window.renderBattleLair === 'function') window.renderBattleLair();
}
Object.assign(window, {
  battleSorted, statusTone, statusToneClass, battleHpShort, battleRailTagsHtml,
  renderBattle, updateBattlePickBtn, renderBattleTurn, saveBonusOf, SAVE_LABEL,
  woundState, woundTag, hpPct, hpBarTag, deathTag, tempHpTag, hpMaxTag
});

export {
  battleSorted, statusTone, statusToneClass, battleHpShort, battleRailTagsHtml,
  renderBattle, updateBattlePickBtn, renderBattleTurn, saveBonusOf, SAVE_LABEL,
  woundState, woundTag, hpPct, hpBarTag, deathTag, tempHpTag, hpMaxTag
};
