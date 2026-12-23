import { ShiraStore } from '../core/00-storage.js';
import { ShiraHtml } from '../core/00-html.js';
import { battleSorted, battleNextTurn, renderBattle } from '../pages/13-battle.js';
/* ════════════ Компактный HUD «За столом» ════════════ */
function tableHud(){
  const bar = document.getElementById('tableHud');
  const btn = document.getElementById('btnTableHud');
  if(!bar || !btn) return;
  const KEY = 'shirma_table_hud_v1';
  const turnEl = document.getElementById('hudTurn');
  const timerEl = document.getElementById('hudTimer');
  const condsEl = document.getElementById('hudConds');
  const rosterEl = document.getElementById('hudRoster');
  const nextEl = document.getElementById('hudNext');
  let rosterSig = '';
  let enabled = false;
  try{ enabled = ShiraStore.text(KEY) === '1'; }catch(e){}

  function fmt(ms){
    const s=Math.max(0,Math.ceil(ms/1000));
    return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  }
  function timerText(){
    let best = null;
    const badge = document.getElementById('gameTimerBadge');
    if(badge && !badge.hidden){ best = badge.textContent; }
    try{
      const extra = JSON.parse(ShiraStore.text('shirma_extra_timers_v1')||'[]');
      if(Array.isArray(extra)){
        extra.forEach(t=>{
          if(!t || !t.running || !t.endAt) return;
          const ms = Math.max(0, t.endAt - Date.now());
          if(!best || ms < (bestMs || Infinity)){ best = fmt(ms); bestMs = ms; }
        });
      }
    }catch(e){}
    return best ? ('Таймер: '+best) : 'Таймер: —';
  }
  let bestMs = Infinity;
  function hpText(p){
    if(p.hp==='' || p.hp==null) return '—';
    const max = p.hpMax!=null && p.hpMax!=='' ? p.hpMax : p.hp;
    return String(p.hp)+'/'+String(max);
  }
  function renderRoster(){
    if(!rosterEl) return;
    let parts = [];
    try{ if(typeof battleParts!=='undefined' && battleParts.length) parts = battleSorted(); }catch(e){}
    if(!parts.length){
      rosterEl.hidden = true; rosterEl.innerHTML = ''; rosterSig = '';
      if(nextEl) nextEl.disabled = true;
      return;
    }
    if(nextEl) nextEl.disabled = false;
    const curId = (typeof battleTurn!=='undefined' && battleTurn) ? battleTurn.turnId : null;
    const sig = parts.map(p=>[p.id,p.hp,p.hpMax,p.name,p.id===curId?1:0,(p.statuses||[]).length].join('|')).join(';');
    if(sig === rosterSig){ rosterEl.hidden = false; return; }
    rosterSig = sig;
    rosterEl.hidden = false;
    rosterEl.innerHTML = parts.map(p=>{
      const cur = p.id === curId;
      const down = p.hp!=='' && p.hp!=null && +p.hp <= 0;
      const st = Array.isArray(p.statuses) && p.statuses.length ? ' · '+p.statuses.join(', ') : '';
      return `<button type="button" class="th-row${cur?' cur':''}${down?' down':''}" data-hud-bid="${ShiraHtml.esc(p.id)}" title="${ShiraHtml.esc(p.name+st)}">`+
        `<span class="th-row-name">${ShiraHtml.esc(p.name)}</span>`+
        `<span class="th-row-hp${down?' dmg':''}">${ShiraHtml.esc(hpText(p))}</span></button>`;
    }).join('');
  }
  function tick(){
    if(!enabled) return;
    let title='Бой не начат', conds=0;
    try{
      if(typeof battleParts !== 'undefined' && battleParts.length){
        const cur = typeof battleTurn !== 'undefined' ? battleParts.find(p=>p.id===battleTurn.turnId) : null;
        title = 'Раунд ' + (battleTurn && battleTurn.round || 1) + (cur ? ' · '+cur.name : '');
        conds = cur && Array.isArray(cur.statuses) ? cur.statuses.length : 0;
      }
    }catch(e){}
    turnEl.textContent = title;
    condsEl.textContent = 'Состояния: '+conds;
    bestMs = Infinity;
    timerEl.textContent = timerText();
    renderRoster();
  }
  function apply(){
    bar.hidden = !enabled;
    document.body.classList.toggle('has-table-hud', enabled);
    btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    tick();
  }
  btn.addEventListener('click', ()=>{
    enabled = !enabled;
    try{ ShiraStore.setText(KEY, enabled ? '1' : '0'); }catch(e){}
    apply();
  });
  if(turnEl) turnEl.addEventListener('click', e=>{ e.stopPropagation(); showTab('battle'); });
  if(timerEl) timerEl.addEventListener('click', e=>{ e.stopPropagation(); document.getElementById('btnGameTimer')?.click(); });
  if(document.getElementById('hudDice')) document.getElementById('hudDice').addEventListener('click', e=>{ e.stopPropagation(); document.getElementById('diceTrayToggle')?.click(); });
  if(condsEl) condsEl.addEventListener('click', e=>{ e.stopPropagation(); showTab('battle'); });
  if(nextEl) nextEl.addEventListener('click', e=>{
    e.stopPropagation();
    try{ battleNextTurn(); }catch(err){}
    tick();
  });
  if(rosterEl){
    rosterEl.addEventListener('click', e=>{
      const row = e.target.closest('[data-hud-bid]');
      if(!row) return;
      e.stopPropagation();
      battleSelId = row.dataset.hudBid;
      try{ renderBattle(); }catch(err){}
    });
    rosterEl.addEventListener('dblclick', e=>{
      const row = e.target.closest('[data-hud-bid]');
      if(!row) return;
      e.stopPropagation();
      showTab('battle');
    });
  }
  if(document.getElementById('hudClose')) document.getElementById('hudClose').addEventListener('click', ()=>{
    enabled = false; try{ ShiraStore.setText(KEY,'0'); }catch(e){} apply();
  });
  setInterval(tick, 500);
  apply();
}
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', tableHud, { once:true });
} else {
  tableHud();
}
