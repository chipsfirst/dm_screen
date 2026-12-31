import { ShiraStore } from '../core/00-storage.js';

const BATTLE_PLACE_KEY = 'shirma_battle_place_v1';
const STORE_PLAYER_SCREEN = 'shirma_player_screen_v1';
const PLAYER_WIN_KEY = 'shirma_player_window_v1';
let playerScreenChannel = null;
let playerPublishTimer = 0;

function sanitizePlayerLogText(text, opponents){
  let t = String(text || '');
  if(!t) return '';
  const names = (opponents || []).map(p => String(p && p.name || '').trim()).filter(Boolean);
  const mentionsOpp = names.some(n => t.includes(n));
  if(!mentionsOpp) return t.slice(0, 200);
  if(/морал/i.test(t)) return '';
  t = t.replace(/\s*→\s*ХП\s*\d+/gi, '');
  t = t.replace(/\(\s*ХП\s*[^)]*\)/gi, '');
  t = t.replace(/ХП\s*\d+\s*\/\s*\d+/gi, '');
  t = t.replace(/ХП\s*\d+/gi, '');
  t = t.replace(/временные ХП поглотили\s*\d+(?:,\s*осталось\s*\d+)?/gi, 'временные ХП поглотили урон');
  t = t.replace(/осталось\s+\d+\s*\/\s*\d+/gi, 'осталось скрыто');
  t = t.replace(/осталось\s+\d+/gi, 'осталось скрыто');
  t = t.replace(/\s+—\s+—\s+/g, ' — ');
  t = t.replace(/:\s*,\s*/g, ': ');
  t = t.replace(/,\s*,/g, ',');
  t = t.replace(/\(\s*\)/g, '');
  t = t.replace(/\s{2,}/g, ' ').replace(/\s+([.,;:])/g, '$1').replace(/:\s*—\s*/g, ': ');
  t = t.replace(/:\s*$/, '').trim();
  return t.slice(0, 200);
}
function playerSnapshot(){
  let place = '';
  try{ place = ShiraStore.text(BATTLE_PLACE_KEY) || ''; }catch(e){}
  const showHp = ShiraStore.text('shirma_player_enemy_hp') === '1';
  const cur = battleParts.find(p => p.id === battleTurn.turnId);
  let session = '';
  try{
    if(typeof sessions !== 'undefined' && Array.isArray(sessions)){
      const ss = sessions.find(s => s.id === activeSessionId);
      if(ss) session = ss.title || '';
    }
  }catch(e){}
  let extra = {};
  try{ if(window.ShiraDm && typeof window.ShiraDm.playerExtra === 'function') extra = window.ShiraDm.playerExtra() || {}; }catch(e){}
  return Object.assign({
    v: 2, t: Date.now(), place, session,
    round: Math.max(1, Math.round(+battleTurn.round) || 1),
    turnId: battleTurn.turnId || null,
    turnName: cur ? cur.name : '',
    parts: battleParts.map(p => ({
      id: p.id, name: p.name || 'Без имени', side: p.side === 'opp' ? 'opp' : 'char',
      init: (p.init === '' || p.init == null) ? null : (Math.round(+p.init) || 0),
      ...(p.side === 'opp' && !showHp ? {
        condition: !+p.hpMax || p.hp === '' ? '' : +p.hp <= 0 ? 'пал' : +p.hp <= p.hpMax/4 ? 'при смерти' : +p.hp <= p.hpMax/2 ? 'ранен' : 'в строю'
      } : {hp: Math.round(+p.hp || 0), hpMax: Math.round(+p.hpMax || 0), tempHp: Math.round(+p.tempHp || 0)}),
      dead: p.hp !== '' && p.hp != null && (+p.hp || 0) <= 0,
      statuses: (p.statuses || []).slice(0, 5).map(name =>
        +p.statusTurns?.[name] > 0 ? name + ' · ' + p.statusTurns[name] : name)
    })),
    log: (battleLog || []).slice(0, 8).map(e => sanitizePlayerLogText(e && e.text, battleParts.filter(p => p.side === 'opp'))).filter(Boolean)
  }, extra);
}
function publishPlayerScreen(){
  try{
    const snap = playerSnapshot();
    const json = JSON.stringify(snap);
    try{ ShiraStore.setText(STORE_PLAYER_SCREEN, json); }catch(e){}
    if(!playerScreenChannel && typeof BroadcastChannel === 'function'){
      try{ playerScreenChannel = new BroadcastChannel('shirma-player-screen'); }catch(e){ playerScreenChannel = null; }
    }
    if(playerScreenChannel){ try{ playerScreenChannel.postMessage(json); }catch(e){} }
    const T = window.__TAURI__;
    if(T && T.event && typeof T.event.emit === 'function'){ try{ T.event.emit('player-screen-sync', json).catch(()=>{}); }catch(e){} }
  }catch(e){}
}
function schedulePlayerPublish(){
  if(playerPublishTimer) return;
  playerPublishTimer = setTimeout(()=>{ playerPublishTimer = 0; publishPlayerScreen(); }, 40);
}
function playerWindowBounds(){
  try{
    const raw = ShiraStore.text(PLAYER_WIN_KEY);
    const v = raw ? JSON.parse(raw) : null;
    if(v && typeof v === 'object'){
      const out = {};
      ['width','height','x','y'].forEach(k => { const n = Math.round(+v[k]); if(isFinite(n) && n > 0) out[k] = n; });
      if(out.width) out.width = Math.min(3840, Math.max(640, out.width));
      if(out.height) out.height = Math.min(2160, Math.max(480, out.height));
      return out;
    }
  }catch(e){}
  return null;
}
function savePlayerWindowBounds(patch){
  try{
    const raw = ShiraStore.text(PLAYER_WIN_KEY) || '{}';
    const cur = Object.assign({}, JSON.parse(raw) || {}, patch || {});
    ShiraStore.setJson(PLAYER_WIN_KEY, cur);
  }catch(e){}
}
async function openPlayerScreen(){
  publishPlayerScreen();
  const T = window.__TAURI__;
  if(T && T.webviewWindow && typeof T.webviewWindow.WebviewWindow === 'function'){
    try{
      const listed = typeof T.webviewWindow.getAllWebviewWindows === 'function' ? await T.webviewWindow.getAllWebviewWindows() : [];
      const all = Array.isArray(listed) ? listed : [];
      const existing = all.find(w => w && w.label === 'player-screen');
      if(existing){
        if(typeof existing.show === 'function') Promise.resolve(existing.show()).catch(()=>{});
        if(typeof existing.setFocus === 'function') Promise.resolve(existing.setFocus()).catch(()=>{});
        publishPlayerScreen();
        return;
      }
      const saved = playerWindowBounds();
      const sizes = Object.assign({ width: 1100, height: 760, minWidth: 640, minHeight: 480 }, saved || {});
      const opts = Object.assign({ url: 'player.html', title: 'Экран игроков' }, sizes, { center: !(saved && saved.x != null && saved.y != null) });
      const w = new T.webviewWindow.WebviewWindow('player-screen', opts);
      if(w){
        if(typeof w.once === 'function') w.once('tauri://created', ()=> publishPlayerScreen());
        try{ w.onMoved(e => { const p = (e && e.payload) || {}; savePlayerWindowBounds({ x: Math.round(+p.x || 0), y: Math.round(+p.y || 0) }); }); }catch(e){}
        try{ w.onResized(e => { const p = (e && e.payload) || {}; savePlayerWindowBounds({ width: Math.round(+p.width || 0), height: Math.round(+p.height || 0) }); }); }catch(e){}
      }
      return;
    }catch(e){}
  }
  try{
    const saved = playerWindowBounds();
    const feats = ['width=' + (saved && saved.width ? saved.width : 1100), 'height=' + (saved && saved.height ? saved.height : 760)];
    if(saved && saved.x != null && saved.y != null){ feats.push('left=' + saved.x, 'top=' + saved.y); }
    const win = window.open('player.html', 'shirma-player-screen', feats.join(','));
    if(win && typeof win.focus === 'function') win.focus();
    else if(typeof toast === 'function') toast('Разрешите всплывающие окна, чтобы открыть экран игроков');
  }catch(e){}
}

Object.assign(window, {
  openPlayerScreen, publishPlayerScreen, schedulePlayerPublish
});

export { openPlayerScreen, publishPlayerScreen, schedulePlayerPublish, sanitizePlayerLogText };
