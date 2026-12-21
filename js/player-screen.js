/* Экран игроков: второе окно с составом боя, раундом, ходом и последними событиями. */
(function(){
  const KEY = 'shirma_player_screen_v1';
  const placeEl = document.getElementById('psPlace');
  const sessionEl = document.getElementById('psSession');
  const showEnemyCb = document.getElementById('psShowEnemyHp');
  const roundEl = document.getElementById('psRound');
  const turnEl = document.getElementById('psTurn');
  const partyEl = document.getElementById('psParty');
  const oppsEl = document.getElementById('psOpps');
  const logEl = document.getElementById('psLog');
  let last = '';
  let lastSnap = null;
  let showEnemyHp = false;
  try{ showEnemyHp = localStorage.getItem('shirma_player_enemy_hp') === '1'; }catch(e){}
  if(showEnemyCb) showEnemyCb.checked = showEnemyHp;

  function rowHtml(p, curId){
    const max = Math.max(0, +p.hpMax || 0);
    const hp = Math.max(0, +p.hp || 0);
    const pct = max > 0 ? Math.max(0, Math.min(100, Math.round(hp / max * 100))) : (hp > 0 ? 100 : 0);
    const cls = ['row'];
    if(p.id === curId) cls.push('cur');
    if(p.dead) cls.push('dead');
    if(!p.dead && pct > 0 && pct <= 25) cls.push('crit');
    else if(!p.dead && pct <= 50) cls.push('low');
    if(p.side === 'opp') cls.push('opp');
    const hideHp = p.side === 'opp' && !showEnemyHp;
    const hpText = hideHp ? (p.dead ? 'пал' : '') : (max > 0 ? (p.dead ? 'пал' : `${hp} / ${max}${p.tempHp ? ` (+${p.tempHp})` : ''}`) : (p.dead ? 'пал' : ''));
    const st = Array.isArray(p.statuses) && p.statuses.length ? `<div class="st">${p.statuses.map(s => `<span>${esc(s)}</span>`).join('')}</div>` : '';
    return `<div class="${cls.join(' ')}">
      <div class="row-top"><span class="row-name">${esc(p.name)}</span><span class="row-hp">${esc(hpText)}</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>${st}
    </div>`;
  }
  function esc(v){
    return String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  }
  function render(snap){
    if(!snap || typeof snap !== 'object') return;
    const cacheKey = JSON.stringify(Object.assign({}, snap, { _hide: showEnemyHp }));
    if(cacheKey === last) return;
    last = cacheKey;
    const parts = Array.isArray(snap.parts) ? snap.parts : [];
    lastSnap = snap;
    if(sessionEl) sessionEl.textContent = snap.session ? String(snap.session) : '';
    placeEl.textContent = snap.place ? String(snap.place) : '';
    roundEl.textContent = 'Раунд ' + (Math.round(+snap.round) || 1);
    turnEl.innerHTML = snap.turnName ? `Сейчас ходит: <b>${esc(snap.turnName)}</b>` : '';
    const party = parts.filter(p => p.side !== 'opp');
    const opps = parts.filter(p => p.side === 'opp');
    partyEl.innerHTML = party.length ? party.map(p => rowHtml(p, snap.turnId)).join('') : '<div class="empty">В бою пока нет героев.</div>';
    oppsEl.innerHTML = opps.length ? opps.map(p => rowHtml(p, snap.turnId)).join('') : '<div class="empty">Противников нет.</div>';
    const log = Array.isArray(snap.log) ? snap.log : [];
    logEl.innerHTML = log.length ? log.map(t => `<div>${esc(t)}</div>`).join('') : '<div class="empty">Событий пока нет.</div>';
  }
  function load(){
    try{
      const raw = localStorage.getItem(KEY);
      if(raw) render(JSON.parse(raw));
    }catch(e){}
  }
  window.addEventListener('storage', e => {
    if(e.key !== KEY || !e.newValue) return;
    try{ render(JSON.parse(e.newValue)); }catch(err){}
  });
  if(typeof BroadcastChannel === 'function'){
    try{
      const ch = new BroadcastChannel('shirma-player-screen');
      ch.onmessage = e => { try{ render(typeof e.data === 'string' ? JSON.parse(e.data) : e.data); }catch(err){} };
    }catch(e){}
  }
  const T = window.__TAURI__;
  if(T && T.event && typeof T.event.listen === 'function'){
    try{
      T.event.listen('player-screen-sync', e => {
        try{ render(typeof e.payload === 'string' ? JSON.parse(e.payload) : e.payload); }catch(err){}
      }).catch(()=>{});
    }catch(e){}
  }
  if(showEnemyCb){
    showEnemyCb.addEventListener('change', () => {
      showEnemyHp = !!showEnemyCb.checked;
      try{ localStorage.setItem('shirma_player_enemy_hp', showEnemyHp ? '1' : '0'); }catch(e){}
      last = '';
      if(lastSnap) render(lastSnap); else load();
    });
  }
  load();
  setInterval(load, 1000);
})();
