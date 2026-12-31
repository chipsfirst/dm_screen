/* Экран игроков: слайды «Бой», «Карта», «Хендаут», «Таймер». */
(function(){
  const KEY = 'shirma_player_screen_v1';
  const ENEMY_HP_KEY = 'shirma_player_enemy_hp';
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
  const hudEl = document.getElementById('psHud');
  const SLIDE_LABEL = { battle:'Бой', map:'Карта', handout:'Хендаут', timer:'Таймер' };
  /* Окно игроков открывается отдельной страницей без модулей приложения,
     поэтому доступ к localStorage держим в одном месте и не роняем экран при отказе. */
  function storeGet(key){ try{ return localStorage.getItem(key); }catch(e){ return null; } }
  let last = '';
  let lastSnap = null;
  let showEnemyHp = false;
  showEnemyHp = storeGet(ENEMY_HP_KEY) === '1';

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
  const STATUS_TONES = {
    'Сбит с ног':'prone', 'Отравлен':'poison', 'Испуган':'fear', 'Оглушён':'stun',
    'Ослеплён':'blind', 'Схвачен':'grab', 'Недееспособен':'incap', 'Замедлен':'slow',
    'Концентрация':'focus', 'Горение':'fire', 'Горит':'fire', 'Очарован':'charm',
    'Парализован':'incap', 'Ошеломлён':'stun', 'Окаменел':'incap', 'Утомлён':'slow'
  };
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
  function rowHtml(p, curId){
    const max = Math.max(0, +p.hpMax || 0);
    const hp = Math.max(0, +p.hp || 0);
    const pct = max > 0 ? Math.max(0, Math.min(100, Math.round(hp / max * 100))) : (hp > 0 ? 100 : 0);
    const cls = ['row'];
    if(p.id === curId) cls.push('cur');
    if(p.dead) cls.push('dead');
    if(!p.dead && ((pct > 0 && pct <= 25) || p.condition === 'при смерти')) cls.push('crit');
    else if(!p.dead && ((max > 0 && pct <= 50) || p.condition === 'ранен')) cls.push('low');
    if(p.side === 'opp') cls.push('opp');
    const hideHp = p.side === 'opp' && !showEnemyHp;
    const hpText = hideHp ? (p.dead ? 'пал' : (p.condition || '')) : (max > 0 ? (p.dead ? 'пал' : `${hp} / ${max}${p.tempHp ? ` (+${p.tempHp})` : ''}`) : (p.dead ? 'пал' : ''));
    const st = Array.isArray(p.statuses) && p.statuses.length ? `<div class="st">${p.statuses.map(s => `<span class="st-chip tone-${statusTone(s)}">${esc(s)}</span>`).join('')}</div>` : '';
    return `<div class="${cls.join(' ')}">
      <div class="row-top"><span class="row-name">${esc(p.name)}</span><span class="row-hp">${esc(hpText)}</span></div>
      ${hideHp ? '' : `<div class="bar"><i style="width:${pct}%"></i></div>`}${st}
    </div>`;
  }

  function polyCentroid(pts){
    let x = 0, y = 0;
    pts.forEach(p => { x += p[0]; y += p[1]; });
    return [x / pts.length, y / pts.length];
  }
  function offsetPolygon(pts, cx, cy, d){
    return pts.map(p => {
      const dx = p[0] - cx, dy = p[1] - cy, len = Math.hypot(dx, dy) || 1;
      return [p[0] + dx / len * d, p[1] + dy / len * d];
    });
  }
  function offsetPolyline(pts, d, sign){
    if(!Array.isArray(pts) || pts.length < 2) return null;
    const out = [];
    for(let i = 0; i < pts.length; i++){
      const prev = pts[Math.max(0, i - 1)], cur = pts[i], next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next[0] - prev[0], dy = next[1] - prev[1];
      const len = Math.hypot(dx, dy) || 1;
      out.push([cur[0] - dy / len * d * sign, cur[1] + dx / len * d * sign]);
    }
    return out;
  }
  function wallPaths(s, d){
    const outer = new Path2D(), inner = new Path2D();
    let bb = null;
    if(s.type === 'rect' || s.type === 'corridor'){
      outer.rect(s.x - d, s.y - d, s.w + 2 * d, s.h + 2 * d);
      inner.rect(s.x + d, s.y + d, Math.max(1, s.w - 2 * d), Math.max(1, s.h - 2 * d));
      bb = { x:s.x - d, y:s.y - d, w:s.w + 2 * d, h:s.h + 2 * d };
    } else if(s.type === 'ellipse'){
      const cx = s.x + s.w / 2, cy = s.y + s.h / 2, rx = Math.max(1, s.w / 2), ry = Math.max(1, s.h / 2);
      outer.ellipse(cx, cy, rx + d, ry + d, 0, 0, Math.PI * 2);
      inner.ellipse(cx, cy, Math.max(1, rx - d), Math.max(1, ry - d), 0, 0, Math.PI * 2);
      bb = { x:cx - rx - d, y:cy - ry - d, w:2 * (rx + d), h:2 * (ry + d) };
    } else if(s.type === 'poly' && s.pts && s.pts.length >= 3){
      const c = polyCentroid(s.pts);
      const op = offsetPolygon(s.pts, c[0], c[1], d), ip = offsetPolygon(s.pts, c[0], c[1], -d);
      op.forEach((p, i) => i ? outer.lineTo(p[0], p[1]) : outer.moveTo(p[0], p[1])); outer.closePath();
      ip.forEach((p, i) => i ? inner.lineTo(p[0], p[1]) : inner.moveTo(p[0], p[1])); inner.closePath();
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      op.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
      bb = { x:x0, y:y0, w:x1 - x0, h:y1 - y0 };
    }
    return bb ? { outer, inner, bb } : null;
  }
  function shapeBBox(s){
    if(s.type === 'rect' || s.type === 'corridor' || s.type === 'ellipse') return { x:s.x, y:s.y, w:s.w, h:s.h };
    const pts = s.pts || [];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    pts.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    if(!pts.length) return { x:0, y:0, w:1, h:1 };
    return { x:x0, y:y0, w:Math.max(1, x1 - x0), h:Math.max(1, y1 - y0) };
  }
  function drawStrokes(ctx, map){
    if(!ctx) return;
    const mw = Math.max(1, +map.w || 800), mh = Math.max(1, +map.h || 600);
    const canvas = ctx.canvas;
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    const cw = Math.max(1, Math.round(rect && rect.width ? rect.width : mw));
    const ch = Math.max(1, Math.round(rect && rect.height ? rect.height : mh));
    if(canvas.width !== cw || canvas.height !== ch){ canvas.width = cw; canvas.height = ch; }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(canvas.width / mw, canvas.height / mh);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    (map.draw || []).forEach(s => {
      const rot = +s.rot || 0;
      if(rot){
        const bb = shapeBBox(s);
        const rcx = bb.x + bb.w / 2, rcy = bb.y + bb.h / 2;
        ctx.save();
        ctx.translate(rcx, rcy); ctx.rotate(rot * Math.PI / 180); ctx.translate(-rcx, -rcy);
      }
      try{
        if(s.type === 'cpath'){
          const cpts = s.pts || [], ct = Math.max(4, +s.w || 0);
          if(cpts.length >= 2 && ct > 0){
            const cww = Math.max(6, (+s.width || 2) * 3);
            ctx.save(); ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
            ctx.strokeStyle = s.fill || 'rgba(0,0,0,.06)'; ctx.lineWidth = ct;
            ctx.beginPath(); cpts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
            [1, -1].forEach(sgn => {
              const op = offsetPolyline(cpts, ct / 2, sgn);
              if(!op || op.length < 2) return;
              ctx.beginPath(); op.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
              ctx.strokeStyle = '#111'; ctx.lineWidth = cww; ctx.stroke();
              ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, cww - 3); ctx.stroke();
            });
            ctx.restore();
          }
          return;
        }
        const col = s.color || '#111';
        const isShape = s.type === 'rect' || s.type === 'ellipse' || s.type === 'corridor' || s.type === 'poly';
        if(isShape){
          const fill = s.fill || (s.type === 'corridor' ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.5)');
          if(s.wall === false){
            ctx.beginPath();
            if(s.type === 'rect' || s.type === 'corridor') ctx.rect(s.x, s.y, s.w, s.h);
            else if(s.type === 'ellipse') ctx.ellipse(s.x + s.w / 2, s.y + s.h / 2, Math.max(1, s.w / 2), Math.max(1, s.h / 2), 0, 0, Math.PI * 2);
            else if(s.type === 'poly' && s.pts && s.pts.length >= 3){ s.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }
            else return;
            ctx.fillStyle = fill; ctx.fill();
            if(s.type !== 'corridor'){ ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, +s.width || 2); ctx.stroke(); }
            return;
          }
          const ww = Math.max(6, (+s.width || 2) * 3);
          const wp = wallPaths(s, ww / 2);
          if(!wp) return;
          const openEnds = s.type === 'corridor';
          const horiz = s.w >= s.h;
          ctx.fillStyle = fill;
          if(openEnds) ctx.fillRect(s.x, s.y, s.w, s.h); else ctx.fill(wp.inner);
          ctx.save();
          let hatchBB;
          if(openEnds){
            const band = new Path2D();
            band.rect(s.x, s.y, s.w, s.h);
            band.rect(s.x + ww, s.y + ww, Math.max(1, s.w - 2 * ww), Math.max(1, s.h - 2 * ww));
            ctx.clip(band, 'evenodd');
            const strips = new Path2D();
            if(horiz){
              const sx = s.x + ww, sw = Math.max(1, s.w - 2 * ww);
              strips.rect(sx, s.y, sw, ww); strips.rect(sx, s.y + s.h - ww, sw, ww);
            } else {
              const sy = s.y + ww, sh = Math.max(1, s.h - 2 * ww);
              strips.rect(s.x, sy, ww, sh); strips.rect(s.x + s.w - ww, sy, ww, sh);
            }
            ctx.clip(strips);
            hatchBB = { x:s.x, y:s.y, w:s.w, h:s.h };
          } else {
            const band = new Path2D(); band.addPath(wp.outer); band.addPath(wp.inner);
            ctx.clip(band, 'evenodd');
            hatchBB = wp.bb;
          }
          ctx.fillStyle = '#fff'; ctx.fillRect(hatchBB.x, hatchBB.y, hatchBB.w, hatchBB.h);
          ctx.strokeStyle = '#111'; ctx.lineWidth = 1;
          ctx.beginPath();
          const step = 6, x0 = hatchBB.x, y0 = hatchBB.y, x1 = x0 + hatchBB.w, y1 = y0 + hatchBB.h;
          for(let q = x0 - y1; q < x1; q += step){ ctx.moveTo(q, y0); ctx.lineTo(q + (y1 - y0), y1); }
          ctx.stroke();
          ctx.restore();
          ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
          if(openEnds){
            ctx.beginPath();
            if(horiz){
              const a = s.y, b = s.y + ww, c = s.y + s.h - ww, d = s.y + s.h;
              const x1 = s.x + ww, x2 = Math.max(x1, s.x + s.w - ww);
              ctx.moveTo(x1, a); ctx.lineTo(x2, a); ctx.moveTo(x1, b); ctx.lineTo(x2, b);
              ctx.moveTo(x1, c); ctx.lineTo(x2, c); ctx.moveTo(x1, d); ctx.lineTo(x2, d);
            } else {
              const a = s.x, b = s.x + ww, c = s.x + s.w - ww, d = s.x + s.w;
              const y1 = s.y + ww, y2 = Math.max(y1, s.y + s.h - ww);
              ctx.moveTo(a, y1); ctx.lineTo(a, y2); ctx.moveTo(b, y1); ctx.lineTo(b, y2);
              ctx.moveTo(c, y1); ctx.lineTo(c, y2); ctx.moveTo(d, y1); ctx.lineTo(d, y2);
            }
            ctx.stroke();
          } else {
            ctx.stroke(wp.outer); ctx.stroke(wp.inner);
          }
          return;
        }
        if(!s.pts || s.pts.length < 2) return;
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.5, +s.width || 2);
        ctx.beginPath();
        s.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        ctx.stroke();
      } finally {
        if(rot) ctx.restore();
      }
    });
    ctx.restore();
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
            [z.x, z.y - W / 2], [z.x + L, z.y - W / 2],
            [z.x + L, z.y + W / 2], [z.x, z.y + W / 2]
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
      el.setAttribute('fill', z.type === 'difficult' ? 'rgba(201,162,39,.28)' : z.type === 'cover' ? 'rgba(106,196,201,.25)' : fill);
      el.setAttribute('stroke', z.type === 'cover' ? '#6ac4c9' : stroke);
      el.setAttribute('stroke-width', '3');
      const g = document.createElementNS(ns, 'g');
      g.setAttribute('transform', 'rotate(' + (+z.rot || 0) + ' ' + z.x + ' ' + z.y + ')');
      g.appendChild(el);
      const feet = Math.max(5, Math.round(+z.feet || 20));
      if((+z.feet || 0) > 0){
        const tx = document.createElementNS(ns, 'text');
        tx.setAttribute('class', 'ps-zone-lbl');
        let lx = z.x, ly = z.y + 5;
        if(z.type === 'line'){ lx = z.x + z.r * 0.5; ly = z.y - Math.max(10, z.r * 0.08); }
        else if(z.type === 'cone'){ lx = z.x + z.r * 0.45; ly = z.y - Math.max(8, z.r * 0.06); }
        tx.setAttribute('x', String(lx)); tx.setAttribute('y', String(ly));
        tx.setAttribute('text-anchor', 'middle');
        tx.textContent = z.type === 'difficult' ? 'трудная местность · ' + feet + ' фт'
          : z.type === 'cover' ? 'укрытие · ' + feet + ' фт' : feet + ' фт';
        g.appendChild(tx);
      }
      svg.appendChild(g);
    });
    return svg;
  }
  function drawFog(canvas, map){
    if(!canvas) return;
    const ctx = canvas.getContext('2d');
    if(!ctx) return;
    const mw = Math.max(1, +map.w || 800), mh = Math.max(1, +map.h || 600);
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    const cw = Math.max(1, Math.round(rect && rect.width ? rect.width : mw));
    const ch = Math.max(1, Math.round(rect && rect.height ? rect.height : mh));
    if(canvas.width !== cw || canvas.height !== ch){ canvas.width = cw; canvas.height = ch; }
    const sx = canvas.width / mw, sy = canvas.height / mh;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if(!map.fogOn || !Array.isArray(map.fog) || !map.fog.length) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.filter = map.fogSoft ? 'blur(3px)' : 'none';
    map.fog.forEach(s => {
      if(!s || !Array.isArray(s.pts) || !s.pts.length) return;
      const reveal = s.mode === 'reveal';
      ctx.globalCompositeOperation = reveal ? 'destination-out' : 'source-over';
      ctx.strokeStyle = reveal ? 'rgba(0,0,0,1)' : 'rgba(10,12,16,0.94)';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = Math.max(1, +s.width || 60);
      ctx.beginPath();
      if(s.type === 'fill' && s.pts.length >= 3){
        s.pts.forEach((p, i) => i ? ctx.lineTo(p[0] * sx, p[1] * sy) : ctx.moveTo(p[0] * sx, p[1] * sy));
        ctx.closePath(); ctx.fill();
      } else if(s.pts.length === 1){
        ctx.arc(s.pts[0][0] * sx, s.pts[0][1] * sy, Math.max(3, ctx.lineWidth / 2 * Math.min(sx, sy)), 0, Math.PI * 2);
        ctx.fill();
      } else {
        s.pts.forEach((p, i) => i ? ctx.lineTo(p[0] * sx, p[1] * sy) : ctx.moveTo(p[0] * sx, p[1] * sy));
        ctx.stroke();
      }
    });
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-over';
  }
  function fitMapBox(w, h){
    if(!mapEl) return;
    const wrap = mapEl.parentElement;
    const r = wrap && wrap.getBoundingClientRect ? wrap.getBoundingClientRect() : null;
    const availW = Math.max(200, (r && r.width) || window.innerWidth - 68);
    const availH = Math.max(180, (r && r.height) || window.innerHeight - 220);
    const ratio = Math.max(0.1, (w || 800) / Math.max(1, h || 600));
    const width = Math.min(availW, availH * ratio);
    const height = Math.max(1, Math.round(width / ratio));
    mapEl.style.width = Math.round(width) + 'px';
    mapEl.style.height = height + 'px';
    mapEl.style.aspectRatio = 'auto';
  }
  function renderMap(map){
    if(!mapEl) return;
    mapEl.innerHTML = '';
    if(!map){
      fitMapBox(800, 600);
      mapEl.classList.remove('bg');
      mapEl.style.backgroundImage = '';
      mapEl.innerHTML = '<div class="ps-map-empty">Карта пока не выбрана</div>';
      if(mapTitle) mapTitle.textContent = '';
      return;
    }
    const mw = Math.max(100, +map.w || 800), mh = Math.max(100, +map.h || 600);
    fitMapBox(mw, mh);
    const cell = Math.max(8, +map.cell || 36);
    const boxR0 = mapEl.getBoundingClientRect();
    const boxW0 = Math.max(1, boxR0.width || mw), boxH0 = Math.max(1, boxR0.height || mh);
    const scale0 = Math.min(boxW0 / mw, boxH0 / mh);
    mapEl.classList.toggle('shape-square', map.shape === 'square');
    mapEl.classList.toggle('shape-hex', map.shape !== 'square');
    mapEl.classList.toggle('no-bg', !map.bg);
    mapEl.style.setProperty('--cell', (cell * scale0).toFixed(2) + 'px');
    mapEl.style.setProperty('--cell-h', (cell * Math.sqrt(3) * scale0).toFixed(2) + 'px');
    mapEl.style.setProperty('--gx', ((+map.cellOffX || 0) * scale0).toFixed(2) + 'px');
    mapEl.style.setProperty('--gy', ((+map.cellOffY || 0) * scale0).toFixed(2) + 'px');
    if(map.bg){
      mapEl.classList.add('bg');
      mapEl.style.backgroundImage = 'url("' + String(map.bg).replace(/"/g, '%22') + '")';
    } else {
      mapEl.classList.remove('bg');
      mapEl.style.backgroundImage = '';
    }
    // Слой стен и рисунков (под токенами и зонами)
    const drawLayer = document.createElement('canvas');
    drawLayer.className = 'ps-map-draw';
    mapEl.appendChild(drawLayer);
    drawStrokes(drawLayer.getContext('2d'), map);

    // Зоны AoE
    const svg = zoneSvg(map);
    if(svg) mapEl.appendChild(svg);

    // Ассеты (props)
    (map.props || []).forEach(pr => {
      if(!pr || !pr.file) return;
      const img = document.createElement('img');
      img.className = 'ps-prop';
      img.src = 'assets/tiles/' + pr.file;
      img.alt = '';
      img.draggable = false;
      img.style.left = (Math.max(0, Math.min(100, pr.x / mw * 100))) + '%';
      img.style.top = (Math.max(0, Math.min(100, pr.y / mh * 100))) + '%';
      const d = Math.max(8, (+pr.w || 1) * cell);
      img.style.width = (Math.max(1, d) / mw * 100) + '%';
      img.style.height = (Math.max(1, d) / mh * 100) + '%';
      img.style.transform = 'translate(-50%,-50%) rotate(' + (+pr.rot || 0) + 'deg)' + (pr.flip ? ' scaleX(-1)' : '');
      mapEl.appendChild(img);
    });

    // Маркеры и токены
    const boxR = mapEl.getBoundingClientRect();
    const boxW = Math.max(1, boxR.width || mw), boxH = Math.max(1, boxR.height || mh);
    const unit = Math.min((cell * 0.92) / mw * boxW, (cell * 0.92) / mh * boxH);
    (map.markers || []).forEach(k => {
      const tok = document.createElement('div');
      tok.className = 'ps-tok' + (k.kind === 'mob' ? ' mob' : '') + (k.kind === 'marker' ? ' ps-marker' : '');
      const size = k.size === 2 ? 1.8 : 0.92;
      const px = k.kind === 'marker' ? Math.max(16, Math.min(30, unit * 0.42)) : Math.max(18, Math.min(76, unit * size));
      const wPct = px / boxW * 100;
      tok.style.width = wPct + '%';
      tok.style.height = 'auto';
      tok.style.aspectRatio = '1';
      tok.style.left = (Math.max(0, Math.min(100, k.x / mw * 100))) + '%';
      tok.style.top = (Math.max(0, Math.min(100, k.y / mh * 100))) + '%';
      tok.style.background = k.kind === 'pc' ? (k.color || '#7fb3e6') : k.kind === 'mob' ? '#c0564f' : (k.color || '#e8b85c');
      if(k.kind !== 'marker') tok.style.fontSize = Math.max(9, Math.min(22, px * 0.42)) + 'px';
      if(k.kind !== 'marker') tok.textContent = initials(k.label);
      if(k.kind === 'pc' || k.kind === 'mob'){
        if(k.hpMax && k.hp != null && !(k.kind === 'mob' && !showEnemyHp)){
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
      if(k.kind === 'marker' && k.label){
        const lbl = document.createElement('div');
        lbl.className = 'ps-tok-lbl';
        lbl.textContent = k.label;
        tok.appendChild(lbl);
      }
      if(Array.isArray(k.conds) && k.conds.length){
        const cb = document.createElement('div');
        cb.className = 'ps-tok-conds';
        k.conds.slice(0, 4).forEach(c => {
          const sp = document.createElement('span');
          sp.className = 'cond-dot tone-' + statusTone(c);
          sp.title = c;
          cb.appendChild(sp);
        });
        tok.appendChild(cb);
      }
      mapEl.appendChild(tok);
    });

    // Туман войны (выше токенов)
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
  function sanitizePlayerLogText(text, opponents){
    let t = String(text || '');
    if(!t) return '';
    const names = (opponents || []).map(p => String(p && p.name || '').trim()).filter(Boolean);
    if(!names.some(n => t.includes(n))) return t.slice(0, 200);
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
  let lastSlide = '';
  let lastMapKey = '';
  function initiativeOrder(parts){
    return parts.slice().sort((a, b) => {
      const ae = a.init == null || a.init === '' || !isFinite(+a.init);
      const be = b.init == null || b.init === '' || !isFinite(+b.init);
      if(ae && be) return 0;
      if(ae) return 1;
      if(be) return -1;
      return (+b.init) - (+a.init);
    });
  }
  function renderHud(parts, snap){
    if(!hudEl) return;
    if(!Array.isArray(parts) || !parts.length){ hudEl.hidden = true; hudEl.innerHTML = ''; return; }
    const ordered = initiativeOrder(parts);
    const chips = ordered.map(p => {
      const cls = ['ps-hud-chip'];
      if(p.side === 'opp') cls.push('opp');
      if(p.dead) cls.push('dead');
      if(p.id === snap.turnId) cls.push('cur');
      const hasInit = !(p.init == null || p.init === '' || !isFinite(+p.init));
      const initTxt = hasInit ? `<span class="i">${esc(p.init)}</span>` : '';
      return `<div class="${cls.join(' ')}"><span class="n">${esc(p.name)}</span>${initTxt}</div>`;
    }).join('');
    hudEl.innerHTML = `<span class="ps-hud-title">Инициатива</span>${chips}`;
    hudEl.hidden = false;
  }
  function render(snap){
    if(!snap || typeof snap !== 'object') return;
    const slide = SLIDE_LABEL[snap.slide] ? snap.slide : 'battle';
    let keySnap = Object.assign({}, snap, { _hide: showEnemyHp, t: 0 });
    if(slide === 'timer' && snap.timer && typeof snap.timer === 'object'){
      const tm = snap.timer;
      keySnap.timer = {
        label: tm.label, running: !!tm.running, mode: tm.mode, done: !!tm.done,
        endAt: (tm.running && tm.mode === 'down') ? (tm.endAt || 0) : 0,
        text: (tm.running && tm.mode === 'down') ? '' : tm.text
      };
    }
    const cacheKey = JSON.stringify(keySnap);
    lastSnap = snap;
    if(cacheKey === last) return;
    last = cacheKey;
    const parts = Array.isArray(snap.parts) ? snap.parts : [];
    const changed = slide !== lastSlide;
    if(changed){
      if(slideBattle) slideBattle.hidden = slide !== 'battle';
      if(slideMap) slideMap.hidden = slide !== 'map';
      if(slideHandout) slideHandout.hidden = slide !== 'handout';
      if(slideTimer) slideTimer.hidden = slide !== 'timer';
      const activeSlide = document.getElementById(slide === 'battle' ? 'psSlideBattle' : slide === 'map' ? 'psSlideMap' : slide === 'handout' ? 'psSlideHandout' : 'psSlideTimer');
      if(activeSlide && lastSlide){
        activeSlide.classList.remove('ps-enter');
        void activeSlide.offsetWidth;
        activeSlide.classList.add('ps-enter');
      }
      lastSlide = slide;
    }
    if(slideTag) slideTag.textContent = SLIDE_LABEL[slide];
    const isBattle = slide === 'battle';
    document.body.classList.toggle('battle-slide', isBattle);
    renderHud(isBattle ? parts : null, snap);
    if(roundEl) roundEl.hidden = !isBattle;
    if(turnEl) turnEl.hidden = !isBattle;
    if(sessionEl) sessionEl.textContent = snap.session ? String(snap.session) : '';
    if(placeEl) placeEl.textContent = snap.place ? String(snap.place) : '';
    if(isBattle){
      if(roundEl) roundEl.textContent = 'Раунд ' + (Math.round(+snap.round) || 1);
      if(turnEl){
        const ordered = initiativeOrder(parts);
        const at = ordered.findIndex(p => p.id === snap.turnId);
        const next = ordered.length > 1 || at < 0 ? ordered[(at+1) % ordered.length] : null;
        const now = snap.turnName ? `Сейчас ходит: <b>${esc(snap.turnName)}</b>` : '';
        const after = next ? `<span class="ps-next">${at < 0 ? 'Первым ходит' : 'Далее'} · <b>${esc(next.name)}</b>${at === ordered.length-1 ? ' · новый раунд' : ''}</span>` : '';
        turnEl.innerHTML = now + after;
      }
      const party = parts.filter(p => p.side !== 'opp');
      const opps = parts.filter(p => p.side === 'opp');
      if(partyEl) partyEl.innerHTML = party.length ? party.map(p => rowHtml(p, snap.turnId)).join('') : '<div class="empty">В бою пока нет героев.</div>';
      if(oppsEl) oppsEl.innerHTML = opps.length ? opps.map(p => rowHtml(p, snap.turnId)).join('') : '<div class="empty">Противников нет.</div>';
      const log = Array.isArray(snap.log) ? snap.log : [];
      const oppParts = parts.filter(p => p.side === 'opp');
      const publicLog = log.map(t => sanitizePlayerLogText(t, oppParts)).filter(Boolean);
      if(logEl) logEl.innerHTML = publicLog.length ? publicLog.map(t => `<div>${esc(t)}</div>`).join('') : '<div class="empty">Событий пока нет.</div>';
    } else if(slide === 'map'){
      const mapKey = JSON.stringify(snap.map || null);
      if(mapKey !== lastMapKey){ lastMapKey = mapKey; renderMap(snap.map || null); }
      else fitMapBox((snap.map && snap.map.w) || 800, (snap.map && snap.map.h) || 600);
    } else if(slide === 'handout'){
      renderHandout(snap.handout || null);
    } else if(slide === 'timer'){
      renderTimer(snap.timer || null);
    }
  }
  let mapResizeTimer = 0;
  window.addEventListener('resize', () => {
    if(!lastSnap || lastSnap.slide !== 'map') return;
    clearTimeout(mapResizeTimer);
    mapResizeTimer = setTimeout(() => {
      lastMapKey = '';
      renderMap(lastSnap.map || null);
    }, 120);
  });
  function load(){
    const enemy = storeGet(ENEMY_HP_KEY) === '1';
    if(enemy !== showEnemyHp){ showEnemyHp = enemy; last = ''; }
    try{
      const raw = storeGet(KEY);
      if(raw) render(JSON.parse(raw));
    }catch(e){}
  }
  window.addEventListener('storage', e => {
    if(e.key === ENEMY_HP_KEY){ load(); return; }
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
  /* Локальный тик таймера, пока идёт обратный отсчёт */
  setInterval(() => {
    if(document.hidden) return;
    if(lastSnap && lastSnap.slide === 'timer' && lastSnap.timer && lastSnap.timer.running && lastSnap.timer.mode === 'down'){
      const d = timerDisplay(lastSnap.timer);
      if(timerText) timerText.textContent = d.text;
      if(timerBox) timerBox.classList.toggle('done', d.done);
    }
  }, 250);
  load();
  setInterval(() => { if(!document.hidden) load(); }, 1000);
  document.addEventListener('visibilitychange', () => { if(!document.hidden) load(); });
})();
