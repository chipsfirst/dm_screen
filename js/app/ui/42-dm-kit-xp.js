import { ShiraStore } from '../core/00-storage.js';
import { ShiraHtml } from '../core/00-html.js';
/* ═══ Инструменты мастера: трекер опыта партии ═══ */
function readJson(key, def){
  try{ const raw = ShiraStore.text(key); return raw ? JSON.parse(raw) : def; }catch(e){ return def; }
}
function writeJson(key, val){ try{ ShiraStore.setText(key, JSON.stringify(val)); }catch(e){} }

const XP_KEY = 'shirma_party_xp_v1';
const LEVEL_XP = [0,300,900,2700,6500,14000,23000,34000,48000,64000,85000,100000,120000,140000,165000,195000,225000,265000,305000,355000];
function getPartyXp(){
  const d = readJson(XP_KEY, null);
  if(!d || typeof d !== 'object') return { total:0, awards:[] };
  return { total:Math.max(0, Math.round(+d.total || 0)), awards:Array.isArray(d.awards) ? d.awards.slice(0, 60) : [] };
}
function savePartyXp(d){ writeJson(XP_KEY, d); }
function partySize(){
  try{
    if(typeof blocks !== 'undefined' && Array.isArray(blocks)){
      const n = blocks.filter(b => b && b.type === 'pc').length;
      if(n) return n;
    }
  }catch(e){}
  try{
    const bp = (window.battleParts || []).filter(p => p && p.side === 'char');
    if(bp.length) return bp.length;
  }catch(e){}
  return 1;
}
function levelForXp(xp){
  const per = Math.max(0, Math.round(+xp || 0));
  let lvl = 1;
  for(let i = 1; i < LEVEL_XP.length; i++){ if(per >= LEVEL_XP[i]) lvl = i + 1; else break; }
  return lvl;
}
function xpProgress(xp){
  const per = Math.max(0, Math.round(+xp || 0));
  const lvl = levelForXp(per);
  const cur = LEVEL_XP[lvl - 1];
  if(lvl >= 20) return { level:20, cur, next:null, pct:100 };
  const next = LEVEL_XP[lvl];
  const pct = Math.max(0, Math.min(100, Math.round((per - cur) / (next - cur) * 100)));
  return { level:lvl, cur, next, pct };
}
function addPartyXp(xp, note){
  const n = Math.max(0, Math.round(+xp || 0));
  if(!n) return false;
  const d = getPartyXp();
  d.total += n;
  d.awards.unshift({ t:Date.now(), xp:n, note:String(note || '').slice(0, 80) });
  d.awards = d.awards.slice(0, 60);
  savePartyXp(d);
  if(typeof battleLogPush === 'function') battleLogPush(`Опыт партии: +${n} XP (${note || 'награда'}) — всего ${d.total}, на персонажа ${Math.floor(d.total / partySize())}`);
  return true;
}
function defeatedBattleXp(){
  const parts = window.battleParts || [];
  const opp = parts.filter(p => p && p.side === 'opp');
  const defeated = opp.filter(p => !p.xpCounted && p.hp !== '' && p.hp != null && +p.hp <= 0);
  const xp = defeated.reduce((n, p) => n + Math.max(0, Math.round(+p.xp || 0)), 0);
  return { xp, defeated };
}
let xpModal = null;
function ensureXpModal(){
  if(xpModal && document.body.contains(xpModal)) return xpModal;
  const m = document.createElement('div');
  m.className = 'modal';
  m.hidden = true;
  m.innerHTML = `<div class="modal-box modal-md xp-box" role="dialog" aria-modal="true" aria-label="Опыт партии">
    <div class="modal-head"><strong>Опыт партии</strong><button type="button" class="modal-close" data-xp-close="1" aria-label="Закрыть">✕</button></div>
    <div class="xp-body" data-xp-body="1"></div>
    <div class="xp-foot">
      <input type="number" id="xpAmount" min="0" step="25" placeholder="XP" aria-label="Сколько опыта начислить">
      <input type="text" id="xpNote" maxlength="80" placeholder="За что: итог боя, квест…" aria-label="Заметка к опыту">
      <button type="button" class="btn-primary" data-xp-add="1">Начислить</button>
    </div>
    <div class="xp-foot2">
      <button type="button" data-xp-battle="1" title="Сложить опыт побеждённых противников и начислить его партии">За побеждённых из боя</button>
      <button type="button" data-xp-clear="1" class="btn-danger" title="Сбросить счётчик опыта партии">Сбросить</button>
    </div>
  </div>`;
  document.body.appendChild(m);
  m.addEventListener('click', e => {
    if(e.target === m){ closeModal(m); return; }
    const t = e.target;
    if(!t || !t.closest) return;
    if(t.closest('[data-xp-close]')){ closeModal(m); return; }
    if(t.closest('[data-xp-add]')){
      const amt = document.getElementById('xpAmount');
      const note = document.getElementById('xpNote');
      const n = Math.max(0, Math.round(+((amt && amt.value) || 0)));
      if(!n){ toast('Укажите количество XP'); return; }
      addPartyXp(n, (note && note.value.trim()) || 'Награда');
      if(amt) amt.value = '';
      if(note) note.value = '';
      renderXpBody();
      toast(`Начислено ${n} XP — всего ${getPartyXp().total}`);
      return;
    }
    if(t.closest('[data-xp-battle]')){ awardBattleXp(); return; }
    if(t.closest('[data-xp-clear]')){
      uiConfirm('Сбросить счётчик опыта партии?').then(ok => {
        if(ok){ savePartyXp({ total:0, awards:[] }); renderXpBody(); toast('Счётчик опыта сброшен'); }
      });
    }
  });
  xpModal = m;
  return m;
}
function renderXpBody(){
  const m = xpModal;
  if(!m) return;
  const body = m.querySelector('[data-xp-body]');
  if(!body) return;
  const d = getPartyXp();
  const size = partySize();
  const per = Math.floor(d.total / Math.max(1, size));
  const pr = xpProgress(per);
  const left = pr.next == null ? 'максимальный уровень' : `до ${pr.level + 1} уровня: ${(pr.next - per).toLocaleString('ru-RU')} XP`;
  body.innerHTML = `
    <div class="xp-stats">
      <div class="xp-stat"><span>Всего опыта</span><b>${d.total.toLocaleString('ru-RU')} XP</b></div>
      <div class="xp-stat"><span>На персонажа (${size})</span><b>${per.toLocaleString('ru-RU')} XP</b></div>
      <div class="xp-stat"><span>Уровень</span><b>${pr.level}</b></div>
    </div>
    <div class="xp-bar" title="${pr.pct}% до следующего уровня"><i style="width:${pr.pct}%"></i></div>
    <div class="xp-sub">${ShiraHtml.esc(left)} · порог ${pr.next == null ? '—' : pr.next.toLocaleString('ru-RU') + ' XP'}</div>
    <div class="bp-sub">История начислений</div>
    <div class="xp-awards">${d.awards.length
      ? d.awards.slice(0, 12).map(a => `<div class="xp-award"><b>+${(+a.xp || 0).toLocaleString('ru-RU')} XP</b><span>${ShiraHtml.esc(a.note || '')}</span><small>${new Date(a.t || Date.now()).toLocaleDateString('ru-RU', { day:'2-digit', month:'short' })}</small></div>`).join('')
      : '<div class="hint">Пока пусто. Начислите опыт за бой или вручную.</div>'}</div>`;
}
function awardBattleXp(){
  const res = defeatedBattleXp();
  if(!res.defeated.length){ toast('Нет новых побеждённых противников'); return; }
  if(!res.xp){ toast('У побеждённых не указан опыт (CR)'); return; }
  addPartyXp(res.xp, 'Итог боя');
  res.defeated.forEach(p => { p.xpCounted = true; });
  if(typeof saveBattle === 'function') saveBattle();
  if(xpModal) renderXpBody();
  toast(`Начислено ${res.xp} XP за ${res.defeated.length} противников`);
}
function openPartyXp(opts){
  const m = ensureXpModal();
  renderXpBody();
  if(opts && opts.fromBattle){
    const res = defeatedBattleXp();
    const amt = document.getElementById('xpAmount');
    const note = document.getElementById('xpNote');
    if(amt && res.xp) amt.value = String(res.xp);
    if(note) note.value = res.defeated.length ? ('Итог боя: ' + res.defeated.length + ' противн.') : '';
  }
  openModal(m, document.activeElement);
}

window.ShiraDmXp = { getPartyXp, addPartyXp, openPartyXp, awardBattleXp, partySize, levelForXp, xpProgress };
Object.assign(window, { openPartyXp });

export { getPartyXp, savePartyXp, partySize, levelForXp, xpProgress, addPartyXp, defeatedBattleXp, ensureXpModal, renderXpBody, awardBattleXp, openPartyXp };
