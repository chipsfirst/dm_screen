import { ShiraStore } from '../core/00-storage.js';
/* ════════════ Вкладка «Бой» ════════════ */
const STORE_BATTLE = 'shirma_battle_v1';
const STORE_BATTLE_LOG = 'shirma_battle_log_v1';
/* battleParts и battleTurn живут в 01-state-data.js. */
const STORE_BATTLE_TURN = 'shirma_battle_turn_v1';
const STORE_BATTLE_NOTE = 'shirma_battle_note_v1';
const STORE_BATTLE_PLACE = 'shirma_battle_place_v1';
const STORE_PLAYER_SCREEN = 'shirma_player_screen_v1';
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
  try{ place = ShiraStore.text(STORE_BATTLE_PLACE) || ''; }catch(e){}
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
      hp: Math.round(+p.hp || 0), hpMax: Math.round(+p.hpMax || 0), tempHp: Math.round(+p.tempHp || 0),
      dead: p.hp !== '' && p.hp != null && (+p.hp || 0) <= 0,
      statuses: (p.statuses || []).slice(0, 5)
    })),
    log: (battleLog || []).slice(0, 8).map(e => sanitizePlayerLogText(e && e.text, battleParts.filter(p => p.side === 'opp'))).filter(Boolean)
  }, extra);
}
function publishPlayerScreen(){
  try{
    const snap = playerSnapshot();
    const json = JSON.stringify(snap);
    try{ localStorage.setItem(STORE_PLAYER_SCREEN, json); }catch(e){}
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
const PLAYER_WIN_KEY = 'shirma_player_window_v1';
function playerWindowBounds(){
  try{
    const v = JSON.parse(localStorage.getItem(PLAYER_WIN_KEY) || 'null');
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
    const cur = Object.assign({}, JSON.parse(localStorage.getItem(PLAYER_WIN_KEY) || '{}') || {}, patch || {});
    localStorage.setItem(PLAYER_WIN_KEY, JSON.stringify(cur));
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
try{ window.openPlayerScreen = openPlayerScreen; window.publishPlayerScreen = publishPlayerScreen; window.schedulePlayerPublish = schedulePlayerPublish; }catch(e){}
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
    if(d && typeof d==='object') battleTurn = { round: Math.max(1, Math.round(+d.round)||1), turnId: d.turnId || null };
  }catch(e){}
}
function saveBattleTurn(){ try{ ShiraStore.setText(STORE_BATTLE_TURN, JSON.stringify(battleTurn)); }catch(e){} schedulePlayerPublish(); }
/* battleLog живёт в 01-state-data.js. */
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

function loadBattle(){
  const data = safeParseRaw(ShiraStore.text(STORE_BATTLE), 'shirma_battle');
  if(Array.isArray(data) && data.length){
    battleParts = data.map(p => normalizeBattleParticipant(p));
    return true;
  }
  battleParts = []; return false;
}
let battleUndoStack = [];
let battleSavedSnap = '';
let battleTurnSnap = '';
let battleUndoBusy = false;
function battleSnapNow(){
  try{ return JSON.stringify({ parts: battleParts, turn: battleTurn ? { round: battleTurn.round, turnId: battleTurn.turnId } : null, log: battleLog }); }catch(e){ return ''; }
}
function battleUndoReset(){ battleUndoStack = []; battleSavedSnap = battleSnapNow(); battleTurnSnap = battleSavedSnap; }
function restoreBattleSnap(snap){
  try{
    const o = JSON.parse(snap);
    if(!o || !Array.isArray(o.parts)) return false;
    battleParts.length = 0;
    o.parts.forEach(p=>battleParts.push(p));
    if(o.turn && battleTurn){ battleTurn.round = o.turn.round; battleTurn.turnId = o.turn.turnId; }
    if(Array.isArray(o.log)){ battleLog.length = 0; o.log.forEach(e=>battleLog.push(e)); }
    return true;
  }catch(e){ return false; }
}
function saveBattle(){
  try{ ShiraStore.setText(STORE_BATTLE, JSON.stringify(battleParts)); }catch(e){}
  if(battleUndoBusy) return;
  const now = battleSnapNow();
  if(!now) return;
  if(!battleSavedSnap){ battleSavedSnap = now; return; }
  if(now !== battleSavedSnap){
    battleUndoStack.push(battleSavedSnap);
    if(battleUndoStack.length > 30) battleUndoStack.shift();
    battleSavedSnap = now;
  }
}
function battleUndo(){
  if(!battleUndoStack.length){ toast('Отменять нечего'); return false; }
  const prev = battleUndoStack.pop();
  if(!restoreBattleSnap(prev)) return false;
  battleSavedSnap = prev;
  battleUndoBusy = true;
  try{ saveBattle(); saveBattleTurn(); saveBattleLog(); }finally{ battleUndoBusy = false; }
  renderBattle(); renderBattleLog();
  toast('Последнее действие отменено');
  return true;
}
function battleUndoTurn(){
  if(!battleTurnSnap){ toast('Отменять ход нечего'); return false; }
  if(!restoreBattleSnap(battleTurnSnap)) return false;
  battleSavedSnap = battleTurnSnap;
  battleUndoBusy = true;
  try{ saveBattle(); saveBattleTurn(); saveBattleLog(); }finally{ battleUndoBusy = false; }
  renderBattle(); renderBattleLog();
  toast('Изменения текущего хода отменены');
  return true;
}
function battleRollInit(){
  if(!battleParts.length){ toast('В бою никого нет'); return; }
  rollBattleInitiative(battleParts).forEach(({ p, roll, mod, total }) => {
    battleLogPush(`«${p.name}» — инициатива: d20 ${roll} ${mod>=0?'+':''}${mod} = ${total}`);
  });
  battleTurn = { round:1, turnId:null };
  battleParts.forEach(resetTurnCounters);
  if(battleLair.max > 0){ battleLair.cur = battleLair.max; saveBattleLair(); }
  saveBattle(); saveBattleTurn(); renderBattle();
  battleTurnSnap = battleSnapNow();
  const first = battleSorted()[0];
  toast(first ? `Первый ход: ${first.name} (${first.init})` : 'Инициатива брошена');
}
function battleDeathSave(bid, kind){
  const p = battleParts.find(x => x.id === bid);
  if(!p) return;
  const result = applyDeathSave(p, kind);
  if(!result) return;
  if(result.roll !== null) battleLogPush(`«${p.name}»: спасбросок от смерти d20 ${result.roll} — ${result.roll >= 10 ? 'успех' : 'провал'}`);
  if(result.dead) battleLogPush(`«${p.name}» погибает: три провала спасбросков от смерти`);
  else if(result.stable) battleLogPush(`«${p.name}» стабилизирован: три успеха спасбросков от смерти`);
  saveBattle(); renderBattle(); renderStatusPalette(p.id, null);
}
function battleSummary(){
  const opp = battleParts.filter(p=>p.side==='opp');
  if(!opp.length){ toast('В бою нет противников'); return; }
  const defeated = opp.filter(p=>p.hp!=='' && p.hp!=null && +p.hp<=0);
  const sum = list => list.reduce((n,p)=> n + (p.xp || xpForCr(p.cr || (statBlockOf(p) && statBlockOf(p).mdata && statBlockOf(p).mdata.cr)) || 0), 0);
  const got = sum(defeated), total = sum(opp);
  const text = `Побеждено ${defeated.length} из ${opp.length}. Опыт за побеждённых: ${got} XP` + (total ? ` · всего в бою: ${total} XP` : '');
  battleLogPush('Итог боя: ' + text);
  const after = ()=>{
    if(typeof window.openPartyXp === 'function'){
      toast('Итог боя записан в журнал', { action:{ label:'Начислить опыт', onClick:()=> window.openPartyXp({ fromBattle:true }) } });
    }
  };
  if(typeof uiAlert === 'function') uiAlert(text, 'Итог боя').then(after); else { toast(text); after(); }
}
function battleSorted(){
  return battleParts.slice().sort((a,b)=>{
    const ae = a.init==='' || a.init==null, be = b.init==='' || b.init==null;
    if(ae && be) return 0;
    if(ae) return 1;   // пустая инициатива — в конец
    if(be) return -1;
    return b.init - a.init;
  });
}
const STATUS_TONES = {
  'Сбит с ног':'prone', 'Отравлен':'poison', 'Испуган':'fear', 'Оглушён':'stun',
  'Ослеплён':'blind', 'Схвачен':'grab', 'Недееспособен':'incap', 'Замедлен':'slow',
  'Концентрация':'focus', 'Горение':'fire', 'Горит':'fire', 'Очарован':'charm',
  'Парализован':'incap', 'Ошеломлён':'stun', 'Окаменел':'incap', 'Утомлён':'slow'
};
const DEFAULT_BATTLE_STATUSES = [
  'Сбит с ног','Отравлен','Испуган','Оглушён','Ослеплён','Схвачен',
  'Недееспособен','Замедлен','Концентрация','Горит','Очарован','Парализован'
];
if(!Array.isArray(BATTLE_STATUSES) || !BATTLE_STATUSES.length){
  BATTLE_STATUSES = DEFAULT_BATTLE_STATUSES.slice();
}
function statusTone(name){
  if(STATUS_TONES[name]) return STATUS_TONES[name];
  const key = String(name || '').toLowerCase();
  if(/огн|гор|жар|плам/.test(key)) return 'fire';
  if(/яд|отрав|болезн/.test(key)) return 'poison';
  if(/страх|испуг|очаров/.test(key)) return 'fear';
  if(/сбит|леж|ничком/.test(key)) return 'prone';
  if(/оглуш|ошелом|парализ|окамен|недеесп/.test(key)) return 'stun';
  if(/ослеп|тьм/.test(key)) return 'blind';
  if(/схвач|захвач|удерж/.test(key)) return 'grab';
  if(/замед|утом|ист/.test(key)) return 'slow';
  if(/концентр/.test(key)) return 'focus';
  return 'default';
}
function statusToneClass(name){
  const tone = statusTone(name);
  return tone === 'default' ? '' : ' tone-' + tone;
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
function battleHpShort(p){
  const cur = (p.hp === '' || p.hp == null) ? '—' : String(p.hp);
  const max = (p.hpMax !== '' && p.hpMax != null && +p.hpMax > 0) ? String(p.hpMax) : '';
  return max ? cur + '/' + max : cur;
}
function battleRailTagsHtml(p){
  const morale = p.morale === 'broken' ? '<span class="ri-tag bt-morale tone-fear" title="Провалил проверку морали — хочет бежать">бежит</span>' : '';
  return `${woundTag(p)}${morale}${deathTag(p)}`;
}
function battleStatusChipsHtml(p){
  const st = p.statuses || [];
  const turns = p.statusTurns || {};
  const title = escapeHtml(st.map(x => { const n = Math.max(0, +turns[x] || 0); return n ? (x + ' · ' + n + ' р.') : x; }).join(', '));
  return st.map(x => {
    const n = Math.max(0, +turns[x] || 0);
    return `<span class="bt-chip-mini${statusToneClass(x)}" title="${title}">${escapeHtml(x)}${n ? ` · ${n} р.` : ''}</span>`;
  }).join('');
}
function battleMoraleChipHtml(p){
  return p.morale === 'broken' ? '<span class="bt-chip-mini bt-morale tone-fear" title="Провалил проверку морали — хочет бежать">бежит</span>' : '';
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
  const isSel = p.id === battleSelId;
  const cls = `battle-card rail-item${p.side==='opp'?' opp':''}${isCur?' cur':''}${isSel?' sel':''}`;
  const im = Number(p.initMod) || 0;
  const initMod = (im >= 0 ? '+' : '−') + Math.abs(im);
  return `<div class="${cls}" data-bid="${p.id}" tabindex="0" role="button" aria-label="${escapeHtml(p.name)}">
    <span class="ri-init-wrap" title="Инициатива; модификатор ${initMod}">
      <input class="bt-in bt-init ri-init" data-field="init" data-bid="${p.id}" type="number" value="${p.init}" aria-label="Инициатива">
    </span>
    <span class="ri-main">
      <span class="ri-name"><span class="ri-name-text">${escapeHtml(p.name)}</span>${p.side === 'char' ? '<em class="ri-role">ПК</em>' : ''}<span class="ri-tags">${battleRailTagsHtml(p)}</span></span>
      <span class="ri-hpbar">${hpBarTag(p)}</span>
    </span>
    <span class="ri-side">
      <span class="ri-hp">${battleHpShort(p)}</span>
      <span class="ri-acts">
        <label class="ri-pick" title="Отметить для общего урона"><input type="checkbox" class="bt-pick" data-pick-bid="${p.id}"${battlePicked.has(p.id)?' checked':''} aria-label="Отметить для общего урона"></label>
        <button type="button" class="bt-mini ri-details" data-details="${p.id}" title="Статусы и действия" aria-label="Статусы и действия">+</button>
      </span>
    </span>
  </div>`;
}
function battleUpnextHtml(sorted, curId){
  if(sorted.length < 2) return '';
  const idx = sorted.findIndex(p => p.id === curId);
  let next = null, wrap = false;
  if(idx < 0){
    next = sorted[0];
  } else {
    const ni = (idx + 1) % sorted.length;
    next = sorted[ni];
    wrap = ni <= idx;
  }
  if(!next) return '';
  const init = next.init === '' || next.init == null ? '—' : String(next.init);
  const meta = wrap ? (init + ' · раунд ' + (battleTurn.round + 1)) : init;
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
      if(typeof splitAct === 'function'){ try{ sp = splitAct(txt); }catch(e){} }
      if(!sp) sp = { name: String(txt).slice(0, 60), body: '' };
      const name = String(sp.name || txt).replace(/[.\s]+$/, '').slice(0, 48) || 'Действие';
      let ab = null;
      if(typeof attackBonusOf === 'function'){ try{ ab = attackBonusOf(txt); }catch(e){} }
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
function battleHeroHtml(p, curId){
  const isCur = p.id === curId;
  const hasStat = !!(p.srcId && statBlockOf(p));
  const initial = (Array.from(String(p.name || '?').trim())[0] || '?').toUpperCase();
  const flag = isCur
    ? ('Сейчас ходит · Раунд ' + battleTurn.round)
    : (curId ? ('Выбран · Раунд ' + battleTurn.round) : ('Раунд ' + battleTurn.round));
  const chips = battleStatusChipsHtml(p);
  const morale = battleMoraleChipHtml(p);
  const statusContent = (chips || morale) ? (chips + morale) : '<span class="arena-none">нет</span>';
  return `<section class="arena-hero${p.side==='opp'?' opp':''}${isCur?' current':''}" data-bid="${p.id}" aria-label="Активный участник">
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
    <div class="arena-row arena-statuses">
      <span class="lbl">Статусы</span>
      <span class="arena-chips">${statusContent}</span>
      <button type="button" class="btn sm ghost arena-add-status" data-details="${p.id}" title="Статусы и действия">＋ Статус</button>
    </div>
    <div class="arena-row arena-counters-row">
      <span class="lbl">Счётчики</span>
      <span class="arena-counters">${battleCountersHtml(p)}</span>
    </div>
    ${battleCombatHtml(p)}
    <div class="arena-actions">
      <button type="button" class="btn primary arena-next" data-arena-next title="Следующий ход (N)">Следующий ход ▸ <kbd>N</kbd></button>
      ${hasStat ? `<button type="button" class="btn" data-stat="${p.id}" title="Открыть статблок">Статблок</button>` : ''}
      <button type="button" class="btn" data-arena-summary title="Итоги боя и опыт">Итог боя</button>
      <button type="button" class="btn" data-arena-states title="Эффекты состояний и реакции">Состояния</button>
      <button type="button" class="bt-del arena-del" data-del="${p.id}" title="Убрать из боя" aria-label="Убрать из боя">${gi('trash')}</button>
    </div>
  </section>`;
}
function renderBattle(){
  const list = document.getElementById('battleList');
  const rail = document.getElementById('battleRail');
  const body = document.getElementById('battleBody');
  if(!list) return;
  if(!battleParts.length){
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
  const curId = (battleTurn.turnId && battleParts.some(p => p.id === battleTurn.turnId)) ? battleTurn.turnId : null;
  const hero = battleParts.find(p => p.id === battleSelId) || battleParts.find(p => p.id === curId) || sorted[0];
  if(rail){
    const n = sorted.length;
    const plural = (n % 10 === 1 && n % 100 !== 11) ? 'участник' : ((n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 'участника' : 'участников');
    const chars = battleParts.filter(p => p.side !== 'opp').length;
    const opps = battleParts.filter(p => p.side === 'opp').length;
    rail.hidden = false;
    rail.innerHTML = `<div class="arena-rail-title"><span>Инициатива</span><span>${n} ${plural}</span></div>
      <div class="arena-rail-list">${sorted.map(p => battleRailItemHtml(p, curId)).join('')}</div>
      <div class="arena-rail-foot">
        <button type="button" class="rail-add" data-rail-add title="Добавить участника из партии">＋ Участник</button>
        <div class="rail-meta"><span>Партия ${chars}</span><span>Противники ${opps}</span></div>
      </div>`;
  }
  list.innerHTML = battleHeroHtml(hero, curId) + battleUpnextHtml(sorted, curId);
  battlePicked.forEach(id => { if(!battleParts.some(p => p.id === id)) battlePicked.delete(id); });
  renderBattleTurn();
  updateBattlePickBtn();
  schedulePlayerPublish();
}
function updateBattlePickBtn(){
  const btn = document.getElementById('battleDamagePicked');
  if(!btn) return;
  const n = battlePicked.size;
  btn.disabled = n === 0;
  btn.textContent = n ? `Урон выбранным (${n})` : 'Урон выбранным';
}
function renderBattleTurn(){
  const label = document.getElementById('battleRound');
  if(!label) return;
  const cur = battleParts.find(p=>p.id===battleTurn.turnId);
  label.textContent = 'Раунд ' + battleTurn.round + (cur ? ' · ' + cur.name : '');
  label.title = cur ? ('Сейчас ходит: ' + cur.name) : 'Текущий раунд';
  renderBattleLair();
}
function parseSaves(str){
  const out = [];
  String(str||'').split(/[,;]/).forEach(part=>{
    const m = part.trim().match(/^([А-Яа-яЁёA-Za-z][А-Яа-яЁёA-Za-z .\-]*?)\s*([+\-−]\s*\d+)$/);
    if(m) out.push({ label: m[1].trim(), bonus: parseInt(m[2].replace('−','-').replace(/\s/g,''),10) });
  });
  return out;
}
function attackBonusOf(text){
  const s = String(text||'');
  let m = s.match(/(?:атак[аиуе]|попаданию)\s*:?\s*([+\-−]\s*\d+)/i);
  if(!m) m = s.match(/([+\-−]\s*\d+)\s+к\s+попаданию/i);
  return m ? parseInt(m[1].replace('−','-').replace(/\s/g,''),10) : null;
}
function battleRoll(p, label, bonus){
  if(!p) return;
  const roll = doOneD20();
  const b = +bonus || 0;
  const total = roll + b;
  const mod = (b >= 0 ? '+' : '') + b;
  try{ showRollPopup(total, `d20 (${roll}) ${mod}`); }catch(e){}
  battleLogPush(`«${p.name}» — ${label}: d20 ${roll} ${mod} = ${total}`);
}
function nonEmptyValue(v){
  return v !== undefined && v !== null && String(v).trim() !== '';
}
function monsterTextActs(b){
  const text = String((b && b.text) || '').replace(/\r\n?/g, '\n');
  if(!text.trim()) return [];
  const acts = [];
  let tag = 'Действия';
  text.split('\n').forEach(raw => {
    const line = raw.replace(/\u00a0/g, ' ').replace(/\*\*/g, '').trim();
    if(!line) return;
    const clean = line.replace(/[:：]\s*$/, '').trim();
    if(/^(черты|свойства|traits)$/i.test(clean)){ tag = 'Черты'; return; }
    if(/^(действия|actions)$/i.test(clean)){ tag = 'Действия'; return; }
    if(/^(бонусные действия|bonus actions)$/i.test(clean)){ tag = 'Бонус'; return; }
    if(/^(реакции|reactions)$/i.test(clean)){ tag = 'Реакция'; return; }
    if(/^легендарные действия(?:\s*\([^)]*\))?$/i.test(clean) || /^мифические действия(?:\s*\([^)]*\))?$/i.test(clean)){ tag = 'Легендарные'; return; }
    if(line.length < 2) return;
    acts.push({ tag, text: line.slice(0, 3000) });
  });
  return acts.slice(0, 60);
}
function monsterBlockInfo(b){
  const md = (b && b.mdata && typeof b.mdata === 'object') ? b.mdata : {};
  const pr = (b && b.props && typeof b.props === 'object') ? b.props : {};
  const pick = (...vals) => {
    for(const v of vals){ if(nonEmptyValue(v)) return String(v).trim(); }
    return '';
  };
  const mdActs = Array.isArray(md.acts)
    ? md.acts.map(a => (typeof a === 'string') ? { tag:'Действия', text:a } : a)
      .filter(a => a && String(a.text || '').trim())
    : [];
  const acts = mdActs.length ? mdActs : monsterTextActs(b);
  return {
    md,
    ac: pick(md.ac, pr['КД'], pr['Броня КК'], pr['AC']),
    hp: pick(md.hp, pr['ХП'], pr['HP']),
    init: pick(md.init, pr['Иниц.'], pr['Инициат'], pr['Инициатива'], pr['Init']),
    sp: pick(md.sp, pr['Скорость'], pr['Speed']),
    cr: pick(md.cr, pr['Опасн.'], pr['ОП'], pr['Опасность'], pr['CR']),
    type: pick(md.type, pr['Тип']),
    imm: pick(md.imm),
    sav: pick(md.sav),
    acts
  };
}
function statBlockOf(p){
  if(!p || !p.srcId || typeof findBlock !== 'function') return null;
  try{
    const b = findBlock(p.srcId);
    return (b && (b.type==='pc' || b.type==='mob')) ? b : null;
  }catch(e){ return null; }
}
function modOf(v){
  v = +v;
  if(!isFinite(v)) return '';
  const m = Math.floor((v-10)/2);
  return m>=0 ? ('+' + m) : ('−' + Math.abs(m));
}
/* Состояние живёт в 01-state-data.js. */

function splitActsBalanced(acts){
  const len = a => String((typeof a==='string') ? a : ((a && a.text) || '')).length;
  const total = acts.reduce((n,a)=>n+len(a),0);
  let acc=0, i=0;
  for(; i<acts.length-1; i++){ acc += len(acts[i]); if(acc >= total/2) { i++; break; } }
  return [acts.slice(0,i), acts.slice(i)];
}
function pcStatBlockHtml(p, b){
  const pr = b.props || {};
  const val = k => (pr[k]!=null && pr[k]!=='') ? String(pr[k]) : '';
  const ac = val('Броня КК') || val('КД') || val('AC') || (p.ac!=='' && p.ac!=null ? String(p.ac) : '');
  const sp = val('Скорость') || val('Speed');
  const lvl = val('Уровень') || val('Ур.');
  const stats = Array.isArray(b.stats) ? b.stats : [];
  const names = ['СИЛ','ЛОВ','ТЕЛ','ИНТ','МДР','ХАР'];
  const hpMax = (p.hpMax!=='' && p.hpMax!=null) ? p.hpMax : (hpMaxOf(b) || val('ХП'));
  const hpVal = (p.hp==='' || p.hp==null) ? '—' : String(p.hp);
  const badges = `
      ${ac?`<div class="sc-badge"><span class="l">КД</span><span class="v">${escapeHtml(ac)}</span></div>`:''}
      <div class="sc-badge hp"><span class="l">ХП</span><span class="v">${escapeHtml(hpVal)}${(hpMax && hpVal!=='—')?`<span class="m">/${escapeHtml(String(hpMax))}</span>`:''}</span></div>
      ${lvl?`<div class="sc-badge"><span class="l">Уровень</span><span class="v">${escapeHtml(lvl)}</span></div>`:''}
      ${sp?`<div class="sc-badge wide"><span class="l">Скорость</span><span class="v small">${escapeHtml(sp)}</span></div>`:''}`;
  const abilityCells = stats.length ? stats.slice(0,6).map((v,i)=>`<div class="sc-badge ab" data-ab-roll="${names[i]||''}" data-ab-mod="${modOf(v)}" title="Проверка ${names[i]||''}"><span class="l">${names[i]||''}</span><span class="v">${escapeHtml(String(v))}<span class="m">${modOf(v)}</span></span></div>`).join('') : '';
  const topRow = `<div class="sc-top">${badges}${abilityCells}</div>`;
  const initLine = (val('Инициатива')||val('Иниц')||p.init!=='') ? `<div class="sc-line"><b>Инициатива</b> ${escapeHtml(val('Инициатива')||val('Иниц')||String(p.init))}</div>` : '';
  const hasMulti = Array.isArray(b.attacks) && b.attacks.length > 0;
  const atk = (b.attack!=null && b.attack!=='') ? String(b.attack) : (p.atk!=='' && p.atk!=null ? String(p.atk) : '');
  const dmg = (b.damage!=null) ? String(b.damage) : '';
  const atkNum = parseInt(String(atk).replace('+','').replace('−','-'),10);
  const atkBtn = isFinite(atkNum) ? ` <button type="button" class="sc-atk" data-atk-bonus="${atkNum}" data-act-name="Атака" title="Бросок атаки">d20</button>` : '';
  const multiHtml = hasMulti ? b.attacks.map((a,i)=>{
    const aAtk = String(a.attack||'');
    const aNum = parseInt(aAtk.replace('+','').replace('−','-'),10);
    const aBtn = isFinite(aNum) ? ` <button type="button" class="sc-atk" data-atk-bonus="${aNum}" data-act-name="${escapeHtml(a.name||'Атака')}" title="Бросок атаки">d20</button>` : '';
    const aDmg = String(a.damage||'');
    return `<div class="sc-line"><b>${escapeHtml(a.name||'Атака')}</b> ${aAtk?`<b class="hit-atk">${escapeHtml(aAtk)}</b>`:'—'}${aBtn}${aDmg?` <span class="sc-dot">·</span> ${highlightAct(aDmg)}`:''}</div>`;
  }).join('') : '';
  const attackLine = multiHtml || ((atk || dmg) ? `<div class="sc-line"><b>Атака</b> ${atk?`<b class="hit-atk">${escapeHtml(atk)}</b>`:'—'}${atkBtn}${dmg?` <span class="sc-dot">·</span> <b>Урон</b> ${highlightAct(dmg)}`:''}</div>` : '');
  const skip = new Set(['КД','AC','Броня КК','Скорость','Speed','Уровень','Ур.','ХП','HP','Инициатива','Иниц']);
  const propLines = Object.entries(pr).filter(([k,v])=>!skip.has(k) && String(v||'').trim()).map(([k,v])=>`<div class="sc-line"><b>${escapeHtml(k)}</b> ${escapeHtml(String(v))}</div>`).join('');
  const res = Array.isArray(b.res) && b.res.length ? `<div class="sc-sec">Ресурсы</div><div class="sc-res">${b.res.map(r=>`<span class="sc-res-chip">${escapeHtml(r.name||'Ресурс')} <b>${r.cur}/${r.max}</b></span>`).join('')}</div>` : '';
  const text = (b.text||'').trim() ? `<div class="sc-sec">Заметки</div><div class="sc-text">${escapeHtml(b.text)}</div>` : '';
  return `<div class="stat-card">${topRow}${initLine}${attackLine}${propLines}${res}${text}</div>`;
}

function statBlockHtml(p){
  const b = statBlockOf(p);
  if(b && b.type==='pc') return pcStatBlockHtml(p, b);
  const info = monsterBlockInfo(b);
  const md = info.md;
  const acts = info.acts.length ? info.acts : (Array.isArray(p.acts) ? p.acts : []);
  const stats = (b && Array.isArray(b.stats)) ? b.stats : [];
  const names = ['СИЛ','ЛОВ','ТЕЛ','ИНТ','МДР','ХАР'];
  const ac = (info.ac!=='') ? info.ac : p.ac;
  const cr = info.cr ? String(info.cr).split(/\s+/)[0] : '';
  const line = (lbl, val) => val ? `<div class="sc-line"><b>${lbl}</b> ${escapeHtml(val)}</div>` : '';
  const actionsLen = acts.reduce((n,a)=>n + String((typeof a==='string') ? a : ((a && a.text) || '')).length, 0);
  const wide = acts.length >= 2 && (acts.length >= 3 || actionsLen > 320);
  const badgesInner = `
      ${(ac!=='' && ac!=null)?`<div class="sc-badge"><span class="l">КД</span><span class="v">${escapeHtml(String(ac))}</span></div>`:''}
      <div class="sc-badge hp"><span class="l">ХП</span><span class="v">${escapeHtml(String(p.hp))}</span></div>
      ${cr?`<div class="sc-badge"><span class="l">ОП</span><span class="v">${escapeHtml(cr)}</span></div>`:''}
      ${info.sp?`<div class="sc-badge wide"><span class="l">Скорость</span><span class="v small">${escapeHtml(info.sp)}</span></div>`:''}`;
  const abilityCells = stats.length ? stats.slice(0,6).map((v,i)=>`<div class="sc-badge ab" data-ab-roll="${names[i]||''}" data-ab-mod="${modOf(v)}" title="Проверка ${names[i]||''}"><span class="l">${names[i]||''}</span><span class="v">${escapeHtml(String(v))}<span class="m">${modOf(v)}</span></span></div>`).join('') : '';
  const topRow = `<div class="sc-top">${badgesInner}${abilityCells}</div>`;
  const initLine = info.init ? `<div class="sc-line"><b>Инициатива</b> ${escapeHtml(info.init)}</div>` : '';
  const actHtml = a => {
    const txt = (typeof a==='string') ? a : ((a && a.text) || '');
    const rawTag = (a && typeof a==='object' && a.tag) ? a.tag : '';
    const tag = /^действ/i.test(rawTag) ? '' : rawTag;
    const sp = (typeof splitAct==='function') ? splitAct(txt) : {name:txt, body:''};
    const ab = attackBonusOf(txt);
    const abBtn = (ab !== null && isFinite(ab)) ? ` <button type="button" class="sc-atk" data-atk-bonus="${ab}" data-act-name="${escapeHtml(sp.name)}" title="Бросок атаки: d20 ${ab>=0?'+':''}${ab}">d20</button>` : '';
    return `<div class="act"><span class="an">${tag?escapeHtml(tag)+' — ':''}${escapeHtml(sp.name)}.</span> ${highlightAct(sp.body)}${abBtn}</div>`;
  };
  let actsBlock = '';
  if(acts.length){
    if(wide){
      const [a1,a2] = splitActsBalanced(acts);
      actsBlock = `<div class="sc-sec">Действия</div><div class="sc-cols">
        <div class="sc-col">${a1.map(actHtml).join('')}</div>
        <div class="sc-col">${a2.map(actHtml).join('')}</div>
      </div>`;
    } else {
      actsBlock = `<div class="sc-sec">Действия</div><div class="sc-acts">${acts.map(actHtml).join('')}</div>`;
    }
  }
  const saves = parseSaves(md.sav);
  const savesLine = saves.length
    ? `<div class="sc-line"><b>Спасброски</b> <span class="sc-saves">${saves.map(sv=>`<button type="button" class="sc-save" data-save-label="${escapeHtml(sv.label)}" data-save-bonus="${sv.bonus}" title="Спасбросок ${escapeHtml(sv.label)}">${escapeHtml(sv.label)} ${sv.bonus>=0?'+':''}${sv.bonus}</button>`).join('')}</span></div>`
    : line('Спасброски', md.sav);
  const meta = line('Навыки', md.sk) + line('Чувства', md.sen) + line('Языки', md.lang) + savesLine + line('Защита', md.imm);
  const hint = !b ? `<div class="hint">Участник добавлен вручную — подробного статблока нет.</div>` : '';
  const extra = meta ? `<div class="sc-extra">${meta}</div>` : '';
  if(wide) return `<div class="stat-card wide">${topRow}${initLine}${actsBlock}${extra}${hint}</div>`;
  return `<div class="stat-card">${topRow}${initLine}${actsBlock}${meta}${hint}</div>`;
}
function placeStatExtra(body){
  const cols = [...body.querySelectorAll('.sc-cols .sc-col')];
  const extra = body.querySelector('.sc-extra');
  if(cols.length < 2 || !extra) return;
  const h1 = cols[0].getBoundingClientRect().height;
  const h2 = cols[1].getBoundingClientRect().height;
  (h1 <= h2 ? cols[0] : cols[1]).appendChild(extra);
}

function openStatBlock(p){
  const box = document.getElementById('battleStat');
  const body = document.getElementById('battleStatBody');
  const title = document.getElementById('battleStatTitle');
  const sub = document.getElementById('battleStatSub');
  if(!box || !body || !title || !p) return;
  const b = statBlockOf(p);
  if(!b) return;
  const info = monsterBlockInfo(b);
  battleStatBid = p.id;
  title.textContent = p.name;
  sub.textContent = (b.type==='pc')
    ? [(b.props||{})['Раса'], (b.props||{})['Класс']].filter(Boolean).join(' · ')
    : (info.type || '');
  body.innerHTML = statBlockHtml(p);
  box.hidden = false;
  placeStatExtra(body);
}

function closeStatBlock(){
  const box = document.getElementById('battleStat');
  if(box) box.hidden = true;
  battleStatBid = null;
}

function battleTickStatuses(p){
  if(!p || !p.statusTurns) return false;
  let changed = false;
  Object.keys(p.statusTurns).forEach(name=>{
    const left = Math.max(0, (+p.statusTurns[name]||0) - 1);
    if(left > 0){ p.statusTurns[name] = left; return; }
    delete p.statusTurns[name];
    const idx = (p.statuses||[]).indexOf(name);
    if(idx >= 0) p.statuses.splice(idx,1);
    battleLogPush(`«${p.name}»: статус «${name}» закончился`);
    changed = true;
  });
  return changed;
}
/* ── Легендарные действия, реакции и логово ── */
const STORE_BATTLE_LAIR = 'shirma_battle_lair_v1';
let battleLair = { max: 0, cur: 0 };
function loadBattleLair(){
  try{
    const d = JSON.parse(ShiraStore.text(STORE_BATTLE_LAIR) || 'null');
    if(d && typeof d === 'object'){
      const max = Math.max(0, Math.min(9, Math.round(+d.max || 0)));
      battleLair = { max, cur: Math.max(0, Math.min(max, Math.round(+d.cur || 0))) };
    }
  }catch(e){ battleLair = { max: 0, cur: 0 }; }
}
function saveBattleLair(){ try{ ShiraStore.setText(STORE_BATTLE_LAIR, JSON.stringify(battleLair)); }catch(e){} }
function renderBattleLair(){
  const btn = document.getElementById('battleLair');
  if(!btn) return;
  if(battleLair.max <= 0){ btn.hidden = true; return; }
  btn.hidden = false;
  btn.textContent = 'Логово ' + battleLair.cur + '/' + battleLair.max;
  btn.classList.toggle('spent', battleLair.cur <= 0);
  btn.title = `Действия логова (инициатива 20): осталось ${battleLair.cur} из ${battleLair.max}. Клик — потратить, Shift+клик — настроить. Восстанавливаются в новом раунде.`;
}
function battleLairUse(){
  if(battleLair.max <= 0){ battleLairSet(); return; }
  if(battleLair.cur <= 0){ toast('Действия логова на этот раунд закончились — восстановятся в новом раунде'); return; }
  battleLair.cur--;
  saveBattleLair(); renderBattleLair();
  battleLogPush(`Действие логова (инициатива 20) — осталось ${battleLair.cur}/${battleLair.max}`);
}
function clearBattleLair(){
  battleLair = { max:0, cur:0 };
  saveBattleLair(); renderBattleLair();
}
function battleLairSet(){
  uiPrompt('Действия логова за раунд (0 — выключить):', String(battleLair.max || 3), { title:'Действия логова' }).then(v=>{
    if(v === null) return;
    const n = Math.max(0, Math.min(9, Math.round(+String(v).replace(',', '.')) || 0));
    battleLair = { max:n, cur:n };
    saveBattleLair(); renderBattleLair();
    if(n) battleLogPush(`Логово: ${n} действий в раунд (инициатива 20)`);
  });
}
function resetTurnCounters(p){
  if(!p) return;
  if(p.legendaryMax > 0) p.legendaryCur = p.legendaryMax;
  if(p.reactionsMax > 0) p.reactionsCur = p.reactionsMax;
}
function useBattleCounter(bid, kind){
  const p = battleParts.find(x => x.id === bid);
  if(!p) return;
  const maxKey = kind === 'legendary' ? 'legendaryMax' : 'reactionsMax';
  const curKey = kind === 'legendary' ? 'legendaryCur' : 'reactionsCur';
  const label = kind === 'legendary' ? 'легендарное действие' : 'реакция';
  if(!(p[maxKey] > 0)){ toast(kind === 'legendary' ? 'У этого участника нет легендарных действий' : 'Реакций нет'); return; }
  if((p[curKey] || 0) > 0){
    p[curKey]--;
    battleLogPush(`«${p.name}»: ${label} — осталось ${p[curKey]}/${p[maxKey]}`);
    toast(`«${p.name}»: ${label}, осталось ${p[curKey]}/${p[maxKey]}`);
  } else {
    p[curKey] = p[maxKey];
    toast(`Сброс счётчика: ${label} ${p[curKey]}/${p[maxKey]}`);
  }
  saveBattle(); renderBattle();
}
/* ── Мораль: противник на половине ХП проверяет, не дрогнул ли ── */
function battleMoraleCheck(p, opts){
  if(!p) return null;
  const o = opts || {};
  const rnd = typeof o.random === 'function' ? o.random : Math.random;
  const dc = Math.max(5, Math.min(30, Math.round(+o.dc || 10)));
  const md = (()=>{ try{ const b = statBlockOf(p); return b && b.mdata ? b.mdata : null; }catch(e){ return null; } })();
  let mod;
  const savText = String(p.sav || (md && md.sav) || '');
  const m = savText.match(/Мдр\s*([+\-−]\d+)/i);
  if(m) mod = parseInt(String(m[1]).replace('−', '-'), 10) || 0;
  else {
    const stats = p.stats || (md && md.stats) || null;
    const wis = stats && stats[4] != null ? +stats[4] : 10;
    mod = Math.floor((wis - 10) / 2);
  }
  const roll = 1 + Math.floor(rnd() * 20);
  const total = roll + mod;
  const ok = total >= dc;
  p.moraleChecked = true;
  p.morale = ok ? '' : 'broken';
  const modTxt = (mod >= 0 ? '+' : '') + mod;
  battleLogPush(`«${p.name}»: проверка морали (ХП ≤ половины) — Мдр d20 ${roll} ${modTxt} = ${total} против Сл ${dc} — ${ok ? 'держится' : 'дрогнул, хочет бежать'}`);
  saveBattle();
  try{ renderBattle(); }catch(e){}
  if(!o.silent){
    if(ok) toast(`«${p.name}» держится (${total} ≥ ${dc})`);
    else toast(`«${p.name}» дрогнул — хочет бежать`, { action:{ label:'Снять', onClick:()=>{ p.morale = ''; p.moraleChecked = true; saveBattle(); renderBattle(); } } });
  }
  return { roll, mod, total, dc, ok };
}
function battleMoraleAuto(p){
  if(!p || p.side !== 'opp' || p.moraleChecked) return null;
  if(p.hp === '' || p.hp == null || +p.hp <= 0) return null;
  return battleMoraleCheck(p, { silent:false });
}
/* ── Модификаторы монстров на лету ── */
const MONSTER_MOD_LABEL = { elite:'Элитный', chief:'Вождь', wounded:'Раненый' };
function battleMonsterModifier(p, kind){
  if(!p || !MONSTER_MOD_LABEL[kind]) return false;
  p.mods = Array.isArray(p.mods) ? p.mods : [];
  if(p.mods.includes(kind)){ toast('Модификатор «' + MONSTER_MOD_LABEL[kind] + '» уже применён'); return false; }
  ensureHpMax(p);
  const max = hpMaxNum(p.hpMax) || Math.max(0, Math.round(+p.hp || 0));
  const cur = hpCurNum(p.hp);
  if(kind === 'elite'){
    const nmax = Math.max(1, Math.round(max * 1.5));
    p.hpMax = nmax;
    if(cur !== null) p.hp = Math.min(nmax, Math.round(cur * 1.5));
    const ac = +p.ac;
    if(p.ac !== '' && p.ac != null && isFinite(ac)) p.ac = ac + 1;
    p.xp = Math.max(0, Math.round((+p.xp || 0) * 2));
    if(!Array.isArray(p.applied)) p.applied = [];
    p.applied.push('Элитный: ХП ×1.5, КД +1, опыт ×2');
    battleLogPush(`«${p.name}» — элитный вариант: ХП ${p.hp}/${p.hpMax}, КД +1, опыт ×2`);
  } else if(kind === 'chief'){
    const nmax = Math.max(1, Math.round(max * 1.25));
    p.hpMax = nmax;
    if(cur !== null) p.hp = Math.min(nmax, Math.round(cur * 1.25));
    if(p.atk !== '' && p.atk != null && isFinite(+p.atk)) p.atk = +p.atk + 2;
    if(!Array.isArray(p.acts)) p.acts = [];
    p.acts.push({ tag:'Бонус', text:'Командный клич (бонусное действие): союзники в 30 фт получают преимущество на броски атаки до начала вашего следующего хода.' });
    if(!Array.isArray(p.applied)) p.applied = [];
    p.applied.push('Вождь: ХП ×1.25, атака +2, командный клич');
    battleLogPush(`«${p.name}» — вождь: ХП ${p.hp}/${p.hpMax}, атака +2, бонус «Командный клич»`);
  } else {
    const nmax = Math.max(1, max);
    p.hpMax = nmax;
    p.hp = Math.max(1, Math.floor(nmax / 2));
    if(!Array.isArray(p.applied)) p.applied = [];
    p.applied.push('Раненый: ХП на половине');
    battleLogPush(`«${p.name}» — ранее раненый: ХП ${p.hp}/${p.hpMax}`);
  }
  p.mods.push(kind);
  saveBattle(); renderBattle();
  toast('Монстр изменён: ' + MONSTER_MOD_LABEL[kind]);
  return true;
}
function battleNextTurn(){
  if(!battleParts.length){ toast('В бою никого нет'); return; }
  const sorted = battleSorted();
  let i = sorted.findIndex(p=>p.id===battleTurn.turnId);
  i = i < 0 ? 0 : i + 1;
  if(i >= sorted.length){
    i = 0; battleTurn.round += 1;
    if(battleLair.max > 0){
      battleLair.cur = battleLair.max;
      saveBattleLair(); renderBattleLair();
      battleLogPush(`Новый раунд ${battleTurn.round}: действия логова восстановлены (${battleLair.max})`);
    }
  }
  battleTurn.turnId = sorted[i].id;
  battleSelId = sorted[i].id;
  resetTurnCounters(sorted[i]);
  battleTickStatuses(sorted[i]);
  saveBattle(); saveBattleTurn(); renderBattle();
  battleLogPush('Раунд ' + battleTurn.round + ' · ход: ' + sorted[i].name);
  battleTurnSnap = battleSnapNow();
}
function applyBattleDamage(inp){
  const p = battleParts.find(x=>x.id===inp.dataset.bid);
  if(!p) return;
  let dmg = Math.max(0, Math.round(+inp.value)||0);
  inp.value='';
  if(dmg<=0){ if(p.hp==='') return; }
  ensureHpMax(p);
  const temp = Math.max(0, Math.round(+p.tempHp || 0));
  if(dmg > 0 && temp > 0){
    const absorbed = Math.min(temp, dmg);
    p.tempHp = temp - absorbed;
    dmg -= absorbed;
    battleLogPush(`«${p.name}»: временные ХП поглотили ${absorbed}${p.tempHp ? `, осталось ${p.tempHp}` : ' — запас исчерпан'}`);
    if(dmg === 0){ saveBattle(); renderBattle(); toast(`«${p.name}»: урон поглощён временными ХП`); return; }
  }
  const woundBefore = woundState(p);
  const cur = p.hp==='' ? 0 : (p.hp||0);
  p.hp = Math.max(0, cur - dmg);
  const deathEdge = p.side === 'char' && ((cur > 0 && p.hp === 0) || (cur === 0 && p.hp > 0));
  if(p.side === 'char'){
    if(p.hp > 0){ p.deathOk = 0; p.deathFail = 0; }
    else if(cur > 0){ p.deathOk = 0; p.deathFail = 0; }
  }
  saveBattle();
  if(deathEdge) renderBattle();
  const hpInput = document.querySelector(`.battle-list [data-bid="${p.id}"][data-field="hp"]`);
  if(hpInput) hpInput.value = p.hp;
  refreshBattleState(p);
  logWoundChange(p, woundBefore);
  if(dmg>0) toast(`«${p.name}» получил ${dmg} урона → ХП ${p.hp}`);
  if(dmg>0) battleLogPush(`«${p.name}» получил ${dmg} урона → ХП ${p.hp}`);
  if(dmg>0) checkConcentration(p, dmg);
}
/* Урон/лечение по выделенной карточке одной суммой */
function applyAmountTo(p, delta){
  if(!p) return;
  const hasHp = !(p.hp==='' || p.hp==null) || (p.hpMax!=='' && +p.hpMax>0);
  ensureHpMax(p);
  if(delta < 0){
    const temp = Math.max(0, Math.round(+p.tempHp || 0));
    if(temp > 0){
      const absorbed = Math.min(temp, -delta);
      p.tempHp = temp - absorbed;
      delta += absorbed;
      battleLogPush(`«${p.name}»: временные ХП поглотили ${absorbed}${p.tempHp ? `, осталось ${p.tempHp}` : ' — запас исчерпан'}`);
    }
    if(delta === 0){ saveBattle(); refreshBattleState(p); toast(`«${p.name}»: урон поглощён временными ХП`); return; }
  }
  const woundBefore = woundState(p);
  const cur = (p.hp==='' || p.hp==null) ? 0 : (+p.hp || 0);
  const maxHp = (+p.hpMax > 0) ? +p.hpMax : 9999;
  p.hp = Math.max(0, Math.min(maxHp, cur + delta));
  const deathEdge = p.side === 'char' && ((cur > 0 && p.hp === 0) || (cur === 0 && p.hp > 0));
  if(p.side === 'char'){
    if(p.hp > 0){ p.deathOk = 0; p.deathFail = 0; }
    else if(cur > 0){ p.deathOk = 0; p.deathFail = 0; }
  }
  saveBattle();
  refreshBattleState(p);
  if(deathEdge) renderBattle();
  logWoundChange(p, woundBefore);
  if(delta < 0){
    battleLogPush(`«${p.name}» получил ${-delta} урона → ХП ${p.hp}`);
    toast(`«${p.name}»: −${-delta} → ХП ${p.hp}`);
    checkConcentration(p, -delta);
  } else {
    battleLogPush(`«${p.name}» вылечен на ${delta} → ХП ${p.hp}`);
    toast(`«${p.name}»: +${delta} → ХП ${p.hp}`);
  }
  if(!hasHp) toast('Подсказка: укажите ХП в карточке, чтобы видеть полоску здоровья');
}

function battleStepSelected(delta){
  const p = battleParts.find(x => x.id === battleSelId);
  if(!p){ toast('Сначала выберите карточку (↑↓)'); return false; }
  applyAmountTo(p, delta);
  return true;
}

function battleDamagePicked(){
  closeStatusPalette();
  const ids = [...battlePicked];
  if(!ids.length){ toast('Отметьте участников галочками'); return; }
  uiPrompt(`Урон по отмеченным (${ids.length}): 2d6+3, «+5» — лечение, «2d6+3 огонь | Лов 14» — спасбросок:`, '').then(v=>{
    if(v === null) return;
    const raw = String(v).trim();
    const parts = raw.split(/[|;]/);
    let left = parts[0].trim();
    const saveSpec = parts[1] ? parts[1].trim() : '';
    const healInput = /^\+/.test(left);
    let type = '';
    if(!healInput){
      const tm = left.match(/^(.*?)\s+([А-Яа-яЁёA-Za-z]+)$/);
      if(tm){ left = tm[1].trim(); type = tm[2].toLowerCase(); }
    }
    const parsed = parseBattleDamage(left);
    if(!parsed){ uiAlert('Не понял значение: «' + String(v) + '»'); return; }
    if(parsed.rolled) battleLogPush(`Бросок урона: ${parsed.rolled} = ${parsed.amount}`);
    let saveIdx = -1, dc = 0;
    if(saveSpec && !parsed.heal){
      const sm = saveSpec.match(/^([А-Яа-яЁёA-Za-z]+)\s*(?:СЛ|DC|сл|dc)?\s*(\d{1,2})$/);
      if(sm){ const k = sm[1].toLowerCase(); if(k in SAVE_AB){ saveIdx = SAVE_AB[k]; dc = +sm[2]; } }
    }
    ids.forEach(id => {
      const p = battleParts.find(x => x.id === id);
      if(!p) return;
      let amt = parsed.amount;
      if(!parsed.heal){
        const before = amt;
        if(type) amt = defenseAdjust(p, amt, type);
        if(amt !== before) battleLogPush(`«${p.name}»: ${amt === 0 ? 'иммунитет' : amt < before ? 'сопротивление' : 'уязвимость'} к типу «${type}» — урон ${before} → ${amt}`);
        if(saveIdx >= 0){
          const bonus = saveBonusOf(p, saveIdx);
          const roll = 1 + Math.floor(Math.random() * 20);
          const total = roll + bonus;
          const ok = total >= dc;
          battleLogPush(`«${p.name}»: спасбросок ${SAVE_LABEL[saveIdx]} d20 ${roll} ${bonus >= 0 ? '+' : ''}${bonus} = ${total} против Сл ${dc} — ${ok ? 'успех' : 'провал'}`);
          if(ok) amt = Math.floor(amt / 2);
        }
      }
      applyAmountTo(p, parsed.heal ? amt : -amt);
    });
    battlePicked.clear();
    renderBattle();
  });
}

/* Диалог быстрого урона: число, 2d6+3 или +5 для лечения */
function battleDamageDialog(){
  closeStatusPalette();
  const p = battleParts.find(x=>x.id===battleSelId);
  if(!p){ toast('Сначала выберите карточку (↑↓)'); return; }
  uiPrompt(`Урон по «${p.name}» (можно 2d6+3, «+5» — лечение):`, '').then(v=>{
    if(v===null) return;
    const parsed = parseBattleDamage(v);
    if(!parsed){ uiAlert('Не понял значение: «'+String(v)+'»'); return; }
    if(parsed.rolled){ battleLogPush(`Бросок урона: ${parsed.rolled} = ${parsed.amount}`); toast(`${parsed.rolled} → ${parsed.amount}`); }
    applyAmountTo(p, parsed.heal ? parsed.amount : -parsed.amount);
  });
}

/* Состояние живёт в 01-state-data.js. */
function ensureHpMax(p){
  if(!p) return;
  const hp = (p.hp==='' || p.hp==null) ? null : +p.hp;
  if(hp === null || !isFinite(hp)) return;
  const max = (p.hpMax==='' || p.hpMax==null) ? 0 : (+p.hpMax || 0);
  if(max <= 0 || hp > max) p.hpMax = Math.max(0, Math.round(hp));
}
function woundState(p){
  const max = hpMaxNum(p.hpMax);
  const cur = hpCurNum(p.hp);
  if(!max || cur === null) return '';
  return woundOf(Math.min(1, cur / max));
}
function woundTag(p){
  const st = woundState(p);
  if(!st) return '';
  const label = woundLabel(st);
  return st==='wounded' ? `<span class="bt-wound">${label}</span>` : `<span class="bt-wound crit">${label}</span>`;
}
function logWoundChange(p, before){
  const after = woundState(p);
  if(after===before) return;
  if(after) battleLogPush(`«${p.name}» — ${woundLabel(after)} (ХП ${p.hp}/${p.hpMax})`);
  else if(before) battleLogPush(`«${p.name}» — состояние в норме (ХП ${p.hp}/${p.hpMax})`);
  if(p.side === 'opp' && before === '' && (after === 'wounded' || after === 'critical') && !p.moraleChecked && p.hp !== '' && p.hp != null && +p.hp > 0){
    battleMoraleAuto(p);
  }
}
function hpPct(p){
  const max = hpMaxNum(p.hpMax);
  if(!max) return null;
  const cur = hpCurNum(p.hp);
  return Math.max(0, Math.min(100, Math.round((cur === null ? 0 : cur) / max * 100)));
}
function hpBarTag(p){
  const pct = hpPct(p);
  if(pct===null) return '';
  const st = woundState(p);
  const cls = (st==='critical' || st==='dead') ? ' crit' : (st==='wounded' ? ' warn' : '');
  return `<span class="bt-hpbar${cls}" title="ХП ${p.hp}/${p.hpMax}"><i style="width:${pct}%"></i></span>`;
}
function deathTag(p){
  if(!p || p.side !== 'char') return '';
  const hp = (p.hp === '' || p.hp == null) ? null : +p.hp;
  if(hp === null || hp > 0) return '';
  const ok = Math.min(3, Math.max(0, +p.deathOk || 0));
  const fail = Math.min(3, Math.max(0, +p.deathFail || 0));
  if(fail >= 3) return '<span class="bt-death dead" title="Три провала спасбросков от смерти">☠ мёртв</span>';
  if(ok >= 3) return '<span class="bt-death ok" title="Стабилизирован">＋ стабилен</span>';
  return `<span class="bt-death" title="Спасброски от смерти: ${ok}/3 успехов, ${fail}/3 провалов">☠ ${fail}✕ ${ok}✓</span>`;
}
function tempHpTag(p){
  const t = Math.max(0, Math.round(+p.tempHp || 0));
  return t ? `<span class="bt-temp" title="Временные ХП">+${t}</span>` : '';
}
function hpMaxTag(p){
  const max = (p.hpMax!=='' && p.hpMax!=null && +p.hpMax>0) ? +p.hpMax : 0;
  if(!max) return '';
  const st = woundState(p);
  const cls = (st==='critical' || st==='dead') ? ' crit' : '';
  return `<span class="bt-hpmax${cls}" title="Максимум хитов">/ ${max}</span>`;
}
function refreshBattleState(p){
  if(!p) return;
  const card = document.querySelector(`.battle-card[data-bid="${p.id}"]`);
  if(card){
    const hpEl = card.querySelector('.ri-hp');
    if(hpEl) hpEl.textContent = battleHpShort(p);
    const barEl = card.querySelector('.ri-hpbar');
    if(barEl) barEl.innerHTML = hpBarTag(p);
    const tagsEl = card.querySelector('.ri-tags');
    if(tagsEl) tagsEl.innerHTML = battleRailTagsHtml(p);
    const nameEl = card.querySelector('.ri-name-text');
    if(nameEl && nameEl.textContent !== String(p.name || '')) nameEl.textContent = p.name || '';
  }
  const hero = document.querySelector(`.arena-hero[data-bid="${p.id}"]`);
  if(hero){
    const hpInput = hero.querySelector('.bt-hp');
    if(hpInput && hpInput.value !== String(p.hp)) hpInput.value = p.hp;
    const nameInput = hero.querySelector('.bt-name');
    if(nameInput && nameInput.value !== String(p.name || '')) nameInput.value = p.name || '';
    const acInput = hero.querySelector('.bt-ac');
    if(acInput && acInput.value !== String(p.ac)) acInput.value = p.ac;
    const barEl = hero.querySelector('.arena-hp-bar');
    if(barEl) barEl.innerHTML = hpBarTag(p);
    const maxEl = hero.querySelector('.arena-hpmax');
    if(maxEl) maxEl.innerHTML = hpMaxTag(p);
    const tagsEl = hero.querySelector('.arena-hp-tags');
    if(tagsEl) tagsEl.innerHTML = tempHpTag(p) + deathTag(p);
    const woundEl = hero.querySelector('.arena-wound');
    if(woundEl) woundEl.innerHTML = woundTag(p);
  }
}

function detectLegendaryMax(acts){
  const text = (Array.isArray(acts) ? acts : []).map(a => String(typeof a === 'string' ? a : ((a && a.text) || ''))).join('\n');
  if(!/легендарн/i.test(text)) return 0;
  const m = text.match(/легендарн[^\n]{0,60}?(\d)\s*(?:за\s+раунд|в\s+раунд|\/\s*раунд)/i)
    || text.match(/легендарн[а-яё]*\s+действи[а-яё]*[^0-9]{0,12}(\d)/i);
  return m ? Math.max(1, Math.min(9, +m[1] || 3)) : 3;
}
function detectReactionsMax(acts){
  const text = (Array.isArray(acts) ? acts : []).map(a => String(typeof a === 'string' ? a : ((a && a.text) || ''))).join('\n');
  return /реакци/i.test(text) ? 1 : 0;
}
/**
 * Единая точка создания участника боя.
 * @param {Object} input
 * @returns {Object}
 */
function makeBattleParticipant(input){
  const o = input || {};
  const side = o.side === 'char' ? 'char' : 'opp';
  const hp = o.hp;
  const legendaryMax = Math.max(0, Math.min(9, Math.round(+o.legendaryMax || 0)));
  const reactionsMax = Math.max(0, Math.min(3, o.reactionsMax == null || o.reactionsMax === '' ? 1 : Math.round(+o.reactionsMax || 0)));
  return {
    id: o.id || uniq(),
    srcId: o.srcId ? String(o.srcId) : '',
    name: String(o.name || 'Участник').slice(0, 60),
    side,
    ac: numField(o.ac),
    hp: numField(hp),
    hpMax: numField(o.hpMax !== undefined ? o.hpMax : hp),
    init: numField(o.init),
    initMod: o.initMod !== undefined ? numField(o.initMod) : numField(o.init),
    tempHp: Math.max(0, Math.round(+o.tempHp || 0)),
    deathOk: 0,
    deathFail: 0,
    xp: Math.max(0, Math.round(+o.xp || 0)),
    cr: o.cr ? String(o.cr) : '',
    atk: o.atk === undefined ? '' : numField(o.atk),
    acts: Array.isArray(o.acts) ? o.acts.map(a => ({ tag:String((a && a.tag) || ''), text:String((a && a.text) || '') })) : [],
    applied: [], statuses: [], statusTurns: {},
    legendaryMax, legendaryCur: legendaryMax,
    reactionsMax, reactionsCur: reactionsMax,
    morale: '', moraleChecked: false, mods: [], xpCounted: false
  };
}
function battleParticipantFromBlock(b){
  const side = b.type === 'mob' ? 'opp' : 'char';
  const md = b.mdata || {};
  const pr = b.props || {};
  const info = monsterBlockInfo(b);
  const ac = side === 'opp' ? info.ac : (pr['Броня КК'] ?? pr['КД'] ?? pr['AC'] ?? '');
  const hp = side === 'opp' ? info.hp : (hpMaxOf(b) || (pr['ХП'] ?? pr['HP'] ?? ''));
  const init = side === 'opp' ? info.init : (pr['Инициат'] ?? pr['Иниц'] ?? '');
  const acts = side === 'opp' ? info.acts : [];
  const cr = side === 'opp' ? info.cr : (md.cr ? String(md.cr) : '');
  const rec = makeBattleParticipant({
    srcId: b.id, name: b.title || 'Участник', side,
    ac, hp, hpMax: hp, init, initMod: init,
    xp: side === 'opp' ? xpForCr(info.cr) : 0,
    cr,
    atk: side === 'opp' ? (b.attack != null ? b.attack : '') : '',
    acts,
    legendaryMax: side === 'opp' ? detectLegendaryMax(acts) : 0,
    reactionsMax: side === 'opp' ? detectReactionsMax(acts) : 1
  });
  if(side === 'opp'){
    rec.stats = Array.isArray(b.stats)
      ? b.stats.slice()
      : (Array.isArray(info.md.ab_list) ? info.md.ab_list.map(x => x && x.v) : null);
    rec.imm = info.imm || '';
    rec.sav = info.sav || '';
  }
  return rec;
}
function battleParticipantFromMonster(m, index, total){
  const name = m.n || 'Монстр';
  const rec = makeBattleParticipant({
    name: total > 1 ? `${name} ${index}` : name,
    side: 'opp', ac: m.ac, hp: m.hp, hpMax: m.hp,
    init: m.init, initMod: m.init,
    xp: xpForCr(m.cr), cr: m.cr,
    acts: m.acts || [],
    legendaryMax: detectLegendaryMax(m.acts || []),
    reactionsMax: detectReactionsMax(m.acts || [])
  });
  rec.stats = Array.isArray(m.ab_list) ? m.ab_list.map(x => x && x.v) : null;
  rec.imm = m.imm || '';
  rec.sav = m.sav || '';
  return rec;
}
const SAVE_AB = { сил:0, str:0, лов:1, dex:1, тел:2, con:2, инт:3, int:3, мдр:4, муд:4, wis:4, хар:5, cha:5 };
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
function defenseAdjust(p, amount, type){
  if(!type || !amount) return amount;
  const md = (()=>{ try{ const b = statBlockOf(p); return b && b.mdata ? b.mdata : null; }catch(e){ return null; } })();
  const text = String(p.imm || (md && md.imm) || '').toLowerCase();
  const t = String(type).toLowerCase();
  const seg = (re) => { const m = text.match(re); return m ? m[1] : ''; };
  if(seg(/иммунитет к урону:([^;.]*)/).includes(t)) return 0;
  if(seg(/сопротивлени[ея][^:]*:([^;.]*)/).includes(t)) return Math.floor(amount / 2);
  if(seg(/уязвимост[ьи][^:]*:([^;.]*)/).includes(t)) return amount * 2;
  return amount;
}
function addBlockToBattle(b, quiet){
  if(!b) return;
  const rec = battleParticipantFromBlock(b);
  battleParts.push(rec);
  saveBattle(); renderBattle();
  if(quiet !== true){
    toast('«'+rec.name+'» добавлен(а) в бой');
    showTab('battle');
  }
}
function battleAdd(side, preset){
  const base = (preset !== undefined && preset !== null && String(preset).trim())
    ? String(preset).trim()
    : (side==='opp' ? 'Противник' : 'Персонаж');
  const same = battleParts.filter(p => p.name === base || p.name.indexOf(base + ' ') === 0).length;
  const name = (same ? base + ' ' + (same + 1) : base).slice(0,60);
  const rec = makeBattleParticipant({ name, side });
  battleParts.push(rec);
  battleSelId = rec.id;
  saveBattle(); renderBattle();
  battleLogPush(`«${name}» добавлен в бой`);
  const nm = document.querySelector('.arena-hero .bt-name');
  if(nm){ nm.focus(); if(nm.select) nm.select(); }
  else { const card = document.querySelector(`.battle-card[data-bid="${rec.id}"]`); if(card) card.focus(); }
}
/* ── Быстрые статусы и клавиатура в бою ── */
/* Состояние живёт в 01-state-data.js. */
/* Состояние живёт в 01-state-data.js. */
/* Состояние живёт в 01-state-data.js. */
const battlePicked = new Set();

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

function conModOf(p){
  try{
    const b = (p && p.srcId && typeof findBlock==='function') ? findBlock(p.srcId) : null;
    if(b && Array.isArray(b.stats) && b.stats.length >= 3){
      const v = +b.stats[2];
      if(isFinite(v)) return Math.floor((v-10)/2);
    }
  }catch(e){}
  return 0;
}
function dropConcentrationIfDown(p){
  if(!p || p.hp==='' || p.hp==null) return false;
  if((+p.hp || 0) > 0) return false;
  const arr = p.statuses || [];
  const i = arr.indexOf('Концентрация');
  if(i < 0) return false;
  arr.splice(i, 1);
  saveBattle();
  battleLogPush(`«${p.name}»: ХП 0 — концентрация снята`);
  return true;
}
function checkConcentration(p, dmg){
  if(!p || !(p.statuses||[]).includes('Концентрация') || !(dmg>0)) return;
  if(p.hp!=='' && (+p.hp || 0) <= 0){
    if(dropConcentrationIfDown(p)) renderBattle();
    return;
  }
  const dc = Math.max(10, Math.floor(dmg/2));
  const mod = conModOf(p);
  const roll = 1 + Math.floor(Math.random()*20);
  const total = roll + mod;
  const ok = total >= dc;
  const modTxt = mod ? (' ' + (mod>0?'+':'') + mod) : '';
  battleLogPush(`«${p.name}»: концентрация Сл ${dc} — бросок ${roll}${modTxt} = ${total}, ${ok?'успех':'провал'}`);
  if(ok) toast(`Концентрация удержана: ${total} ≥ ${dc}`);
  else toast(`Концентрация сорвана: ${total} < ${dc}`);
  if(!ok){
    p.statuses = (p.statuses||[]).filter(x=>x!=='Концентрация');
    saveBattle();
  }
  renderBattle();
}
Object.assign(window, {
  addBlockToBattle, battleParticipantFromMonster, battleParticipantFromBlock, renderBattle, saveBattle, setBattlePlace, battleLogPush, modOf, parseSaves, attackBonusOf, makeBattleParticipant, applyBattleDamage, checkConcentration, battlePicked, battleDamagePicked, battleUndo, battleUndoTurn, publishPlayerScreen, openPlayerScreen,
  battleLairUse, battleLairSet, useBattleCounter, battleMoraleCheck, battleMoraleAuto, battleMonsterModifier, battleStepSelected, detectLegendaryMax, detectReactionsMax, resetTurnCounters, renderBattleLair, loadBattleLair
});

export { publishPlayerScreen, openPlayerScreen, battleUndo, battleUndoTurn, battleUndoReset, renderBattlePlace, setBattlePlace, loadBattleTurn, saveBattleTurn, saveBattleLog, loadBattleLog, battleLogPush, loadBattleNote, saveBattleNote, renderBattleLog, loadBattle, saveBattle, battleRollInit, battleDeathSave, battleSummary, battleSorted, renderBattle, updateBattlePickBtn, parseSaves, attackBonusOf, battleRoll, statBlockOf, modOf, openStatBlock, closeStatBlock, battleNextTurn, applyBattleDamage, battleDamagePicked, battleDamageDialog, ensureHpMax, woundState, logWoundChange, refreshBattleState, makeBattleParticipant, battleParticipantFromBlock, battleParticipantFromMonster, addBlockToBattle, battleAdd, battlePicked, toggleStatus, renderStatusPalette, closeStatusPalette, paletteIsOpen, conModOf, dropConcentrationIfDown, checkConcentration, battleLairUse, battleLairSet, clearBattleLair, loadBattleLair, renderBattleLair, useBattleCounter, battleMoraleCheck, battleMoraleAuto, battleMonsterModifier, battleStepSelected, detectLegendaryMax, detectReactionsMax, resetTurnCounters };
