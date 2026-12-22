/* Экран игроков: слайды «Бой», «Карта», «Хендаут», «Таймер». */
(function(){
  const KEY = 'shirma_player_screen_v1';
  const placeEl = document.getElementById('psPlace');
  const sessionEl = document.getElementById('psSession');
  const roundEl = document.getElementById('psRound');
  const turnEl = document.getElementById('psTurn');
  const partyEl = document.getElementById('psParty');
  const oppsEl = document.getElementById('psOpps');
  const logEl = document.getElementById('psLog');
  const slideTag = document.getElementById('psSlideTag');
  const slideBattle = document.getElementById('psSlideBattle');
  const slideMap = document.getElementById('psSlideMap');
  const slideHandout = document.getElementById('psSlideHandout');
  const slideTimer = document.getElementById('psSlideTimer');
  const mapEl = document.getElementById('psMap');
  const mapTitle = document.getElementById('psMapTitle');
  const handoutTitle = document.getElementById('psHandoutTitle');
  const handoutText = document.getElementById('psHandoutText');
  const timerBox = document.getElementById('psTimerBox');
  const timerLabel = document.getElementById('psTimerLabel');
  const timerText = document.getElementById('psTimerText');
  const showEnemyCb = document.getElementById('psShowEnemyHp');
  const SLIDE_LABEL = { battle:'Бой', map:'Карта', handout:'Хендаут', timer:'Таймер' };
  let last = '';
  let lastSnap = null;
  let showEnemyHp = false;
  try{ showEnemyHp = localStorage.getItem('shirma_player_enemy_hp') === '1'; }catch(e){}
  if(showEnemyCb) showEnemyCb.checked = showEnemyHp;

  function esc(v){
    return String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  }
  function fmtMs(ms){
    const s = Math.max(0, Math.ceil(ms / 1000));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function initials(name){
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if(!parts.length) return '?';
    if(parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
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

  function zoneSvg(map){
    const zones = Array.isArray(map.zones) ? map.zones : [];
    if(!zones.length) return '';
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'ps-map-svg');
    svg.setAttribute('viewBox', '0 0 ' + map.w + ' ' + map.h);
    svg.setAttribute('preserveAspectRatio', 'none');
    zones.forEach(z => {
      const fill = (z.color || '#c0564f') + '55';
      const stroke = z.color || '#c0564f';
      let el = null;
      if(z.type === 'circle'){
        el = document.createElementNS(ns, 'circle');
        el.setAttribute('cx', z.x); el.setAttribute('cy', z.y); el.setAttribute('r', z.r);
      } else if(z.type === 'line' || z.type === 'cone'){
        if(z.type === 'line'){
          const L = z.r, W = z.r * 0.12;
          el = document.createElementNS(ns, 'polygon');
          el.setAttribute('points', [
            [z.x - W / 2, z.y], [z.x + L - W / 2, z.y],
            [z.x + L + W / 2, z.y], [z.x + W / 2, z.y]
          ].map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '));
        } else {
          const half = Math.PI * 53 / 180 / 2;
          const x1 = z.x + Math.cos(-half) * z.r, y1 = z.y + Math.sin(-half) * z.r;
          const x2 = z.x + Math.cos(half) * z.r, y2 = z.y + Math.sin(half) * z.r;
          el = document.createElementNS(ns, 'path');
          el.setAttribute('d', `M ${z.x} ${z.y} L ${x1} ${y1} A ${z.r} ${z.r} 0 0 1 ${x2} ${y2} Z`);
        }
      } else {
        const d = z.r;
        el = document.createElementNS(ns, 'rect');
        el.setAttribute('x', z.x - d / 2); el.setAttribute('y', z.y - d / 2);
        el.setAttribute('width', d); el.setAttribute('height', d);
        if(z.type === 'difficult' || z.type === 'cover') el.setAttribute('stroke-dasharray', '8 5');
      }
      if(!el) return;
      el.setAttribute('fill', z.type === 'difficult' ? 'rgba(201,162,39,.22)' : fill);
      el.setAttribute('stroke', z.type === 'cover' ? '#7fb3e6' : stroke);
      el.setAttribute('stroke-width', '3');
      el.setAttribute('transform', 'rotate(' + (+z.rot || 0) + ' ' + z.x + ' ' + z.y + ')');
      svg.appendChild(el);
    });
    return svg;
  }
  function drawFog(canvas, map){
    if(!canvas) return;
    const ctx = canvas.getContext('2d');
    if(!ctx) return;
    canvas.width = Math.max(1, Math.round(map.w));
    canvas.height = Math.max(1, Math.round(map.h));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if(!map.fogOn || !Array.isArray(map.fog) || !map.fog.length) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    map.fog.forEach(s => {
      if(!s || !Array.isArray(s.pts) || !s.pts.length) return;
      const reveal = s.mode === 'reveal';
      ctx.globalCompositeOperation = reveal ? 'destination-out' : 'source-over';
      ctx.strokeStyle = reveal ? 'rgba(0,0,0,1)' : 'rgba(10,12,16,0.94)';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = Math.max(1, +s.width || 60);
      ctx.beginPath();
      if(s.type === 'fill' && s.pts.length >= 3){
        s.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        ctx.closePath(); ctx.fill();
      } else if(s.pts.length === 1){
        ctx.arc(s.pts[0][0], s.pts[0][1], Math.max(3, ctx.lineWidth / 2), 0, Math.PI * 2);
        ctx.fill();
      } else {
        s.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        ctx.stroke();
      }
    });
    ctx.globalCompositeOperation = 'source-over';
  }
  function renderMap(map){
    if(!mapEl) return;
    mapEl.innerHTML = '';
    if(!map){
      mapEl.style.aspectRatio = '4 / 3';
      mapEl.classList.remove('bg');
      mapEl.style.backgroundImage = '';
      mapEl.innerHTML = '<div class="ps-map-empty">Карта пока не выбрана</div>';
      if(mapTitle) mapTitle.textContent = '';
      return;
    }
    mapEl.style.aspectRatio = map.w + ' / ' + map.h;
    if(map.bg){
      mapEl.classList.add('bg');
      mapEl.style.backgroundImage = 'url("' + String(map.bg).replace(/"/g, '%22') + '")';
    } else {
      mapEl.classList.remove('bg');
      mapEl.style.backgroundImage = '';
      const empty = document.createElement('div');
      empty.className = 'ps-map-empty';
      empty.textContent = map.name || 'Карта';
      mapEl.appendChild(empty);
    }
    const svg = zoneSvg(map);
    if(svg) mapEl.appendChild(svg);
    const cell = Math.max(8, +map.cell || 36);
    (map.markers || []).forEach(k => {
      const tok = document.createElement('div');
      tok.className = 'ps-tok' + (k.kind === 'mob' ? ' mob' : '');
      const size = k.size === 2 ? 1.8 : 0.92;
      const wPct = Math.min(60, Math.max(3, cell * size / Math.max(1, map.w) * 100));
      tok.style.width = wPct + '%';
      tok.style.aspectRatio = '1';
      tok.style.left = (Math.max(0, Math.min(100, k.x / Math.max(1, map.w) * 100))) + '%';
      tok.style.top = (Math.max(0, Math.min(100, k.y / Math.max(1, map.h) * 100))) + '%';
      tok.style.background = k.kind === 'pc' ? (k.color || '#7fb3e6') : '#c0564f';
      tok.style.fontSize = Math.max(9, Math.min(22, wPct * 0.45)) + 'cqw';
      tok.textContent = initials(k.label);
      if(k.kind === 'pc' || k.kind === 'mob'){
        if(k.hpMax && k.hp != null){
          const bar = document.createElement('div');
          bar.className = 'ps-tok-hp';
          const fill = document.createElement('i');
          fill.style.width = Math.max(0, Math.min(100, Math.round(k.hp / Math.max(1, k.hpMax) * 100))) + '%';
          bar.appendChild(fill); tok.appendChild(bar);
        }
        if(k.label){
          const lbl = document.createElement('div');
          lbl.className = 'ps-tok-lbl';
          lbl.textContent = k.label;
          tok.appendChild(lbl);
        }
      }
      mapEl.appendChild(tok);
      if(k.kind !== 'pc' && k.kind !== 'mob' && k.label){
        const lbl = document.createElement('div');
        lbl.className = 'ps-tok-lbl';
        lbl.style.top = 'calc(100% - 2px)';
        lbl.textContent = k.label;
        tok.appendChild(lbl);
      }
    });
    const fog = document.createElement('canvas');
    fog.className = 'ps-map-fog';
    mapEl.appendChild(fog);
    drawFog(fog, map);
    if(mapTitle) mapTitle.textContent = map.name || '';
  }
  function renderHandout(h){
    if(handoutTitle) handoutTitle.textContent = (h && h.title) || 'Записка';
    if(handoutText) handoutText.textContent = (h && h.text) || 'Мастер пока не вывел хендаут.';
  }
  function timerDisplay(t){
    if(!t) return { text:'--:--', label:'Таймер', done:false };
    let text = String(t.text || '--:--');
    if(t.running && t.mode === 'down' && t.endAt){
      text = fmtMs(Math.max(0, t.endAt - Date.now()));
    }
    return { text, label: t.label || 'Таймер', done: !!(t.running === false && t.mode === 'down' && t.text === '00:00') };
  }
  function renderTimer(t){
    const d = timerDisplay(t);
    if(timerLabel) timerLabel.textContent = d.label;
    if(timerText) timerText.textContent = d.text;
    if(timerBox) timerBox.classList.toggle('done', d.done);
  }
  function render(snap){
    if(!snap || typeof snap !== 'object') return;
    const cacheKey = JSON.stringify(Object.assign({}, snap, { _hide: showEnemyHp }));
    if(cacheKey === last) return;
    last = cacheKey;
    const parts = Array.isArray(snap.parts) ? snap.parts : [];
    lastSnap = snap;
    const slide = SLIDE_LABEL[snap.slide] ? snap.slide : 'battle';
    if(slideBattle) slideBattle.hidden = slide !== 'battle';
    if(slideMap) slideMap.hidden = slide !== 'map';
    if(slideHandout) slideHandout.hidden = slide !== 'handout';
    if(slideTimer) slideTimer.hidden = slide !== 'timer';
    if(slideTag) slideTag.textContent = SLIDE_LABEL[slide];
    const isBattle = slide === 'battle';
    if(roundEl) roundEl.hidden = !isBattle;
    if(turnEl) turnEl.hidden = !isBattle;
    if(sessionEl) sessionEl.textContent = snap.session ? String(snap.session) : '';
    if(placeEl) placeEl.textContent = snap.place ? String(snap.place) : '';
    if(isBattle){
      if(roundEl) roundEl.textContent = 'Раунд ' + (Math.round(+snap.round) || 1);
      if(turnEl) turnEl.innerHTML = snap.turnName ? `Сейчас ходит: <b>${esc(snap.turnName)}</b>` : '';
      const party = parts.filter(p => p.side !== 'opp');
      const opps = parts.filter(p => p.side === 'opp');
      if(partyEl) partyEl.innerHTML = party.length ? party.map(p => rowHtml(p, snap.turnId)).join('') : '<div class="empty">В бою пока нет героев.</div>';
      if(oppsEl) oppsEl.innerHTML = opps.length ? opps.map(p => rowHtml(p, snap.turnId)).join('') : '<div class="empty">Противников нет.</div>';
      const log = Array.isArray(snap.log) ? snap.log : [];
      if(logEl) logEl.innerHTML = log.length ? log.map(t => `<div>${esc(t)}</div>`).join('') : '<div class="empty">Событий пока нет.</div>';
    } else if(slide === 'map'){
      renderMap(snap.map || null);
    } else if(slide === 'handout'){
      renderHandout(snap.handout || null);
    } else if(slide === 'timer'){
      renderTimer(snap.timer || null);
    }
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
  /* Локальный тик таймера, пока идёт обратный отсчёт */
  setInterval(() => {
    if(lastSnap && lastSnap.slide === 'timer' && lastSnap.timer && lastSnap.timer.running && lastSnap.timer.mode === 'down'){
      const d = timerDisplay(lastSnap.timer);
      if(timerText) timerText.textContent = d.text;
      if(timerBox) timerBox.classList.toggle('done', d.done);
    }
  }, 250);
  load();
  setInterval(load, 1000);
})();
