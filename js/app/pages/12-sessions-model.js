/* Модель сессии: даты, статусы, теги и статистика шагов. */
function localIsoDate(ts){
  const d = new Date(ts);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function sessionDate(s){
  if(s && s.date){
    const d = new Date(s.date + 'T00:00:00');
    if(!Number.isNaN(+d)) return d.toLocaleDateString('ru-RU', { day:'2-digit', month:'short' });
  }
  const ts = (s && (s.updated || s.created)) || 0;
  return ts ? new Date(ts).toLocaleDateString('ru-RU', { day:'2-digit', month:'short' }) : '';
}
function sessionStatusOf(s){
  const st = s && s.status;
  return st === 'done' ? 'done' : st === 'play' ? 'play' : 'plan';
}
function sessionStatusLabel(st){
  return st === 'done' ? 'проведена' : st === 'play' ? 'идёт' : 'запланирована';
}
function sessionModeOf(s){
  return s && (s.mode === 'play' || s.mode === 'recap') ? s.mode : 'prep';
}
function sessionMonthLabel(s){
  const raw = s && s.date ? s.date + 'T00:00:00' : null;
  const d = raw ? new Date(raw) : new Date((s && (s.updated || s.created)) || Date.now());
  if(Number.isNaN(+d)) return 'Без даты';
  return d.toLocaleDateString('ru-RU', { month:'long', year:'numeric' });
}
function sessionPlain(s){
  const d = document.createElement('div');
  d.innerHTML = (s && s.html) || '';
  d.querySelectorAll('h1,h2,h3,p,li,blockquote,pre,.org-task,summary,a,.sess-dice').forEach(el => el.append(' '));
  return (d.textContent || '').replace(/\s+/g, ' ').trim();
}
function sessionTaskStats(s){
  const d = document.createElement('div');
  d.innerHTML = (s && s.html) || '';
  const tasks = [...d.querySelectorAll('.org-task')];
  let done = 0;
  tasks.forEach(t => {
    const cb = t.querySelector('input[type=checkbox]');
    if(cb && (cb.checked || cb.hasAttribute('checked'))) done++;
  });
  return { total:tasks.length, done };
}
function sessionTags(s){
  const text = sessionPlain(s);
  const out = [];
  const seen = new Set();
  const re = /(?:^|\s)#([\wа-яёА-ЯЁ-]{2,})/g;
  let m;
  while((m = re.exec(text))){
    const t = m[1].toLowerCase();
    if(!seen.has(t)){ seen.add(t); out.push(t); }
  }
  return out.slice(0, 4);
}
function sessionVersionTime(ts){
  const d = new Date(ts || Date.now());
  return d.toLocaleDateString('ru-RU', { day:'2-digit', month:'short' }) + ' ' + d.toLocaleTimeString('ru-RU', { hour:'2-digit', minute:'2-digit' });
}

Object.assign(window, {
  localIsoDate, sessionDate, sessionStatusOf, sessionStatusLabel, sessionModeOf, sessionMonthLabel, sessionPlain, sessionTaskStats, sessionTags, sessionVersionTime
});

export {};
