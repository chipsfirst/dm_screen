import { normalizeBattlePlan } from '../core/03-battle-model.js';
import { ShiraStore } from '../core/00-storage.js';
import { schedulePlayerPublish } from './13-battle-player.js';

const STORE_BATTLE_TURN = 'shirma_battle_turn_v1';
const STORE_BATTLE_PLACE = 'shirma_battle_place_v1';

function renderBattlePlace(){
  schedulePlayerPublish();
  const el = document.getElementById('battlePlace');
  if(!el) return;
  let v = '';
  try{ v = ShiraStore.text(STORE_BATTLE_PLACE) || ''; }catch(e){}
  el.textContent = v;
  el.hidden = !v;
  el.title = v ? 'Местность боя: ' + v : '';
}
function setBattlePlace(v){
  try{ ShiraStore.setText(STORE_BATTLE_PLACE, String(v || '')); }catch(e){}
  renderBattlePlace();
}
function loadBattleTurn(){
  try{
    const d = JSON.parse(ShiraStore.text(STORE_BATTLE_TURN)||'null');
    if(d && typeof d==='object') battleTurn = { plan:normalizeBattlePlan(d.plan), round: Math.max(1, Math.round(+d.round)||1), turnId: d.turnId || null };
  }catch(e){}
}
function saveBattleTurn(){
  try{ ShiraStore.setText(STORE_BATTLE_TURN, JSON.stringify(battleTurn)); }catch(e){}
  schedulePlayerPublish();
}

Object.assign(window, { renderBattlePlace, setBattlePlace, loadBattleTurn, saveBattleTurn });

export { renderBattlePlace, setBattlePlace, loadBattleTurn, saveBattleTurn };
