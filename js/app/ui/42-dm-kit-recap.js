import { ShiraHtml } from '../core/00-html.js';
/* ═══ Инструменты мастера: рекап для игроков ═══ */
function sessionRecapHtml(prev){
  if(!prev) return '';
  const d = document.createElement('div');
  d.innerHTML = prev.html || '';
  const clean = v => String(v || '').replace(/\s+/g, ' ').trim();
  const lines = [];
  const done = [...d.querySelectorAll('.org-task')].filter(t => {
    const cb = t.querySelector('input[type=checkbox]');
    return cb && (cb.checked || cb.hasAttribute('checked'));
  }).map(t => clean(t.textContent)).filter(Boolean);
  const summary = [];
  [...d.querySelectorAll('h1,h2,h3')].forEach(h => {
    if(!/итог|итоги|результат/i.test(h.textContent || '')) return;
    let n = h.nextElementSibling;
    while(n && !/^H[1-3]$/.test(n.tagName)){
      const txt = clean(n.textContent);
      if(txt) summary.push(txt);
      n = n.nextElementSibling;
    }
  });
  const secrets = [...d.querySelectorAll('details.sess-secret')]
    .filter(det => det.getAttribute('data-revealed') === '1')
    .map(det => { const s = det.querySelector('summary'); return clean(s ? s.textContent : det.textContent); })
    .filter(Boolean);
  if(summary.length) summary.slice(0, 5).forEach(t => lines.push(t));
  if(done.length) lines.push('Сделано: ' + done.slice(0, 8).join('; ') + '.');
  if(secrets.length) lines.push('Раскрыто: ' + secrets.slice(0, 5).join('; ') + '.');
  if(!lines.length){
    const plain = clean(d.textContent);
    if(plain) lines.push(plain.slice(0, 420) + (plain.length > 420 ? '…' : ''));
  }
  if(!lines.length) return '';
  const dateTxt = prev.date ? ' · ' + ShiraHtml.esc(prev.date) : '';
  return `<h2>Что было в прошлый раз</h2><p><i>«${ShiraHtml.esc(prev.title || 'Прошлая сессия')}»${dateTxt}</i></p><ul>${lines.map(t => '<li>' + ShiraHtml.esc(t) + '</li>').join('')}</ul>`;
}
function prevSessionForRecap(){
  if(typeof sessions === 'undefined' || !Array.isArray(sessions)) return null;
  const cur = sessions.find(s => s.id === activeSessionId);
  const others = sessions.filter(s => s !== cur);
  if(!others.length) return null;
  const dateKey = s => String(s.date || '') || new Date(s.updated || s.created || 0).toISOString().slice(0, 10);
  others.sort((a, b) => dateKey(b).localeCompare(dateKey(a)) || ((b.updated || b.created || 0) - (a.updated || a.created || 0)));
  if(cur){
    const curKey = dateKey(cur);
    const earlier = others.find(s => dateKey(s) < curKey);
    if(earlier) return earlier;
    const curStamp = cur.created || cur.updated || 0;
    const prevByTime = others.find(s => (s.updated || s.created || 0) <= curStamp);
    if(prevByTime) return prevByTime;
  }
  return others[0];
}
function insertPlayerRecap(){
  const ed = document.getElementById('sessionEditor');
  if(!ed || typeof activeSessionId === 'undefined' || !activeSessionId){ toast('Сначала откройте сессию'); return false; }
  const prev = prevSessionForRecap();
  if(!prev){ toast('Нет прошлой сессии для рекапа'); return false; }
  const html = sessionRecapHtml(prev);
  if(!html){ toast('В прошлой сессии не нашлось итогов для рекапа'); return false; }
  ed.insertAdjacentHTML('beforeend', html);
  ed.dispatchEvent(new Event('input', { bubbles:true }));
  toast('Рекап из «' + (prev.title || 'прошлой сессии') + '» добавлен');
  return true;
}

window.ShiraRecap = { sessionRecapHtml, prevSessionForRecap, insertPlayerRecap };

export { sessionRecapHtml, prevSessionForRecap, insertPlayerRecap };
