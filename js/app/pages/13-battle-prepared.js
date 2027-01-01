import { normalizeBattlePlan, normalizeBattleParticipant } from '../core/03-battle-model.js';
import { ShiraStore } from '../core/00-storage.js';
import { ShiraHtml } from '../core/00-html.js';
import { saveBattle, renderBattle, battleRollInit, battleUndoReset } from './13-battle.js';
import { saveBattleTurn, setBattlePlace } from './13-battle-turn.js';

/* Подготовленные сражения: несколько сохранённых составов боя с тактикой и местностью. */
const PREPARED_KEY = 'shirma_battle_prepared_v1';

function preparedId(){
  return 'pb' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function freshPreparedParts(parts){
  return (Array.isArray(parts) ? parts : []).filter(p => p && typeof p === 'object').slice(0, 60).map(p => {
    const copy = normalizeBattleParticipant(JSON.parse(JSON.stringify(p)));
    const max = (copy.hpMax === '' || copy.hpMax == null) ? null : Math.round(+copy.hpMax);
    if(max !== null){
      copy.hpMax = max;
      copy.hp = max;
    }
    copy.tempHp = 0;
    copy.deathOk = 0;
    copy.deathFail = 0;
    copy.skipped = false;
    copy.effects = [];
    copy.statuses = [];
    copy.statusTurns = {};
    copy.legendaryCur = copy.legendaryMax;
    copy.reactionsCur = copy.reactionsMax;
    copy.morale = '';
    copy.moraleChecked = false;
    copy.mods = [];
    copy.applied = [];
    copy.xpCounted = false;
    copy.collapsed = false;
    copy.detailsOpen = false;
    return copy;
  });
}
function freshPreparedPlan(plan){
  return normalizeBattlePlan(plan).map(entry => {
    if(entry.kind === 'wave') return entry;
    if(entry.kind === 'phase') return { ...entry, active: false };
    return { ...entry, pending: 0 };
  });
}
function normalizePreparedBattle(raw){
  if(!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const parts = freshPreparedParts(raw.parts);
  if(!parts.length) return null;
  return {
    id: String(raw.id || preparedId()),
    name: String(raw.name || 'Сражение').trim().slice(0, 80) || 'Сражение',
    parts,
    plan: freshPreparedPlan(raw.plan),
    place: String(raw.place || '').slice(0, 80),
    savedAt: Number.isFinite(+raw.savedAt) ? +raw.savedAt : Date.now()
  };
}
function loadPreparedBattles(){
  try{
    const data = JSON.parse(ShiraStore.text(PREPARED_KEY) || '[]');
    return Array.isArray(data) ? data.map(normalizePreparedBattle).filter(Boolean).slice(0, 20) : [];
  }catch(e){ return []; }
}
function savePreparedBattles(list){
  const clean = (Array.isArray(list) ? list : []).map(normalizePreparedBattle).filter(Boolean).slice(0, 20);
  try{ ShiraStore.setText(PREPARED_KEY, JSON.stringify(clean)); }catch(e){ toast('Не удалось сохранить сражение: хранилище заполнено'); return false; }
  return true;
}
function capturePreparedBattle(name){
  const parts = (typeof battleParts !== 'undefined' && Array.isArray(battleParts)) ? battleParts : [];
  if(!parts.length) return null;
  let place = '';
  try{ place = ShiraStore.text('shirma_battle_place_v1') || ''; }catch(e){}
  const plan = (typeof battleTurn !== 'undefined' && battleTurn && Array.isArray(battleTurn.plan)) ? battleTurn.plan : [];
  const rec = normalizePreparedBattle({
    id: preparedId(),
    name,
    parts: JSON.parse(JSON.stringify(parts)),
    plan: JSON.parse(JSON.stringify(plan)),
    place,
    savedAt: Date.now()
  });
  if(!rec) return null;
  const list = loadPreparedBattles();
  list.unshift(rec);
  savePreparedBattles(list);
  return rec;
}
function applyPreparedBattle(rec, opts){
  if(!rec || !Array.isArray(rec.parts) || !rec.parts.length) return false;
  const parts = freshPreparedParts(rec.parts);
  battleParts.length = 0;
  parts.forEach(p => battleParts.push(p));
  battleTurn = { round: 1, turnId: null, plan: freshPreparedPlan(rec.plan) };
  if(typeof battleSelId !== 'undefined') battleSelId = parts[0]?.id || null;
  setBattlePlace(rec.place || '');
  battleUndoReset();
  saveBattle();
  saveBattleTurn();
  renderBattle();
  if(opts && opts.roll){
    battleRollInit();
    if(typeof battleLogPush === 'function') battleLogPush('Начато подготовленное сражение: ' + rec.name);
  }
  return true;
}
async function confirmReplace(rec){
  const current = (typeof battleParts !== 'undefined' && Array.isArray(battleParts)) ? battleParts : [];
  if(!current.length) return true;
  if(typeof uiConfirm !== 'function') return true;
  return await uiConfirm(`Заменить текущий бой подготовленным сражением «${rec.name}»?`, { ok: 'Заменить' });
}
async function startPreparedBattle(id, opts){
  const rec = loadPreparedBattles().find(x => String(x.id) === String(id));
  if(!rec) return false;
  if(!(opts && opts.confirm === false) && !(await confirmReplace(rec))) return false;
  if(!applyPreparedBattle(rec, { roll: true })) return false;
  if(typeof showTab === 'function') showTab('battle');
  if(!(opts && opts.silent)) toast('Бой начат: ' + rec.name);
  return true;
}
async function loadPreparedBattle(id, opts){
  const rec = loadPreparedBattles().find(x => String(x.id) === String(id));
  if(!rec) return false;
  if(!(opts && opts.confirm === false) && !(await confirmReplace(rec))) return false;
  if(!applyPreparedBattle(rec, { roll: false })) return false;
  if(typeof showTab === 'function') showTab('battle');
  if(!(opts && opts.silent)) toast('Сражение загружено: ' + rec.name);
  return true;
}

(function bindPreparedUi(){
  if(typeof document === 'undefined') return;
  const modal = document.getElementById('battlePreparedModal');
  const listEl = document.getElementById('preparedList');
  const openBtn = document.getElementById('battlePreparedBtn');
  if(!modal || !listEl || !openBtn) return;
  const esc = ShiraHtml.esc;
  function fmt(ts){
    try{ return new Date(ts).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' }); }
    catch(e){ return ''; }
  }
  function renderPreparedList(){
    const list = loadPreparedBattles();
    if(!list.length){
      listEl.innerHTML = '<div class="lib-empty">Сражений пока нет. Соберите бой во вкладке «Бой» и сохраните его здесь.</div>';
      return;
    }
    listEl.innerHTML = list.map(rec => {
      const opp = rec.parts.filter(p => p.side === 'opp').length;
      const chars = rec.parts.length - opp;
      const meta = [`${rec.parts.length} участн.`, opp ? `противников: ${opp}` : '', chars ? `героев: ${chars}` : '',
        rec.plan.length ? `тактика: ${rec.plan.length}` : '', rec.place || '', fmt(rec.savedAt)].filter(Boolean).join(' · ');
      return `<div class="prepared-row" data-prepared-row="${esc(rec.id)}">
        <div class="prepared-main"><b>${esc(rec.name)}</b><small>${esc(meta)}</small></div>
        <div class="prepared-btns">
          <button type="button" data-prepared-load="${esc(rec.id)}" title="Загрузить состав в бой без броска инициативы">Загрузить</button>
          <button type="button" class="btn-primary" data-prepared-start="${esc(rec.id)}" title="Загрузить и бросить инициативу">Начать бой</button>
          <button type="button" class="prepared-del" data-prepared-del="${esc(rec.id)}" title="Удалить сражение" aria-label="Удалить сражение">✕</button>
        </div>
      </div>`;
    }).join('');
  }
  function openPrepared(){
    renderPreparedList();
    if(typeof openModal === 'function') openModal(modal, openBtn);
    else modal.hidden = false;
  }
  function closePrepared(){
    if(typeof closeModal === 'function') closeModal(modal);
    else modal.hidden = true;
  }
  openBtn.addEventListener('click', openPrepared);
  document.getElementById('preparedClose')?.addEventListener('click', closePrepared);
  modal.addEventListener('click', e => { if(e.target === modal) closePrepared(); });
  document.getElementById('preparedSaveCurrent')?.addEventListener('click', () => {
    const parts = (typeof battleParts !== 'undefined' && Array.isArray(battleParts)) ? battleParts : [];
    if(!parts.length){ toast('В бою пока никого нет — сначала добавьте участников'); return; }
    const input = document.getElementById('preparedName');
    const fallback = parts.find(p => p.side === 'opp')?.name || parts[0]?.name || 'Сражение';
    const name = String(input?.value || '').trim().slice(0, 80) || fallback;
    const rec = capturePreparedBattle(name);
    if(!rec){ toast('Не удалось сохранить сражение'); return; }
    if(input) input.value = '';
    renderPreparedList();
    toast('Сражение сохранено: ' + rec.name);
  });
  document.getElementById('preparedBuilder')?.addEventListener('click', () => {
    closePrepared();
    document.getElementById('battleEncounter')?.click();
  });
  listEl.addEventListener('click', async e => {
    const startBtn = e.target.closest('[data-prepared-start]');
    if(startBtn){
      if(await startPreparedBattle(startBtn.dataset.preparedStart)) closePrepared();
      return;
    }
    const loadBtn = e.target.closest('[data-prepared-load]');
    if(loadBtn){
      if(await loadPreparedBattle(loadBtn.dataset.preparedLoad)) closePrepared();
      return;
    }
    const delBtn = e.target.closest('[data-prepared-del]');
    if(delBtn){
      const id = delBtn.dataset.preparedDel;
      const rec = loadPreparedBattles().find(x => x.id === id);
      if(!rec) return;
      const ok = typeof uiConfirm === 'function' ? await uiConfirm(`Удалить сражение «${rec.name}»?`, { ok: 'Удалить' }) : true;
      if(!ok) return;
      savePreparedBattles(loadPreparedBattles().filter(x => x.id !== id));
      renderPreparedList();
      toast('Сражение удалено');
    }
  });
})();

Object.assign(window, {
  ShiraPreparedBattles: { list: loadPreparedBattles, capture: capturePreparedBattle, start: startPreparedBattle, load: loadPreparedBattle }
});

export { PREPARED_KEY, loadPreparedBattles, savePreparedBattles, normalizePreparedBattle, freshPreparedParts, capturePreparedBattle, applyPreparedBattle, startPreparedBattle, loadPreparedBattle };
