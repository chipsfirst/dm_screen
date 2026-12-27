import { ShiraStore } from '../core/00-storage.js';
import { escapeHtml } from '../ui/02-render.js';
import { schedulePlayerPublish } from './13-battle-player.js';

const STORE_BATTLE_LOG = 'shirma_battle_log_v1';
const STORE_BATTLE_NOTE = 'shirma_battle_note_v1';

function saveBattleLog(){ try{ ShiraStore.setText(STORE_BATTLE_LOG, JSON.stringify(battleLog.slice(0,200))); }catch(e){} }
function loadBattleLog(){ try{ const d=JSON.parse(ShiraStore.text(STORE_BATTLE_LOG)||'[]'); battleLog=Array.isArray(d)?d.slice(0,200):[]; }catch(e){ battleLog=[]; } }
function battleLogPush(text){
  battleLog.unshift({ t:Date.now(), text:String(text||'') });
  if(battleLog.length>200) battleLog.length=200;
  saveBattleLog();
  renderBattleLog();
}
function loadBattleNote(){
  let v=''; try{ v=ShiraStore.text(STORE_BATTLE_NOTE)||''; }catch(e){}
  const el=document.getElementById('battleQuickNote'); if(el) el.value=v;
}
function saveBattleNote(v){ try{ ShiraStore.setText(STORE_BATTLE_NOTE, String(v||'')); }catch(e){} }
function renderBattleLog(){
  const box = document.getElementById('battleLogItems');
  schedulePlayerPublish();
  if(!box) return;
  if(!battleLog.length){ box.innerHTML = '<div class="battle-log-empty">Пока пусто. Здесь будут урон, лечение, действия и порядок ходов.</div>'; return; }
  box.innerHTML = battleLog.map(e=>{
    const d = new Date(e.t);
    const hh = String(d.getHours()).padStart(2,'0'), mm = String(d.getMinutes()).padStart(2,'0');
    return `<div class="battle-log-item"><span class="lt">${hh}:${mm}</span>${escapeHtml(e.text)}</div>`;
  }).join('');
}

Object.assign(window, { saveBattleLog, loadBattleLog, battleLogPush, loadBattleNote, saveBattleNote, renderBattleLog });

export { saveBattleLog, loadBattleLog, battleLogPush, loadBattleNote, saveBattleNote, renderBattleLog };
