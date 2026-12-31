/* HTML-подготовка сессий: медиа, старые свёртки и кнопки шагов. */
function stripSessionHtml(html){
  if(!html) return html || '';
  const d = document.createElement('div'); d.innerHTML = html;
  d.querySelectorAll('img[data-mkey]').forEach(img => img.removeAttribute('src'));
  d.querySelectorAll('.org-hidden,.org-closed').forEach(el => {
    el.classList.remove('org-hidden', 'org-closed');
    if(!el.className) el.removeAttribute('class');
  });
  return d.innerHTML;
}
function wrapLooseSessionText(root){
  if(!root) return false;
  let changed = false;
  [...root.childNodes].forEach(node => {
    if(node.nodeType === 3 && node.nodeValue && node.nodeValue.trim() !== ''){
      const p = document.createElement('p');
      root.insertBefore(p, node);
      p.appendChild(node);
      changed = true;
    }
  });
  return changed;
}
function hydrateSessionHtml(html){
  if(!html) return html || '';
  const d = document.createElement('div'); d.innerHTML = html;
  let changed = wrapLooseSessionText(d);
  d.querySelectorAll('.org-task,.sess-secret-state').forEach(row => {
    const task = row.classList.contains('org-task');
    if(row.querySelector('input[type=checkbox]')) return;
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.className = task ? 'org-check' : 'org-secret-done';
    check.defaultChecked = !task && row.closest('.sess-secret')?.dataset.revealed === '1';
    row.prepend(check);
    changed = true;
  });
  d.querySelectorAll('.org-check,.org-secret-done,.sess-dice,.sess-secret-state,.org-task-grip').forEach(el => {
    el.contentEditable = 'false';
    changed = true;
  });
  d.querySelectorAll('.sess-collapse').forEach(w => {
    const head = w.querySelector('.sess-collapse-head');
    const body = w.querySelector('.sess-collapse-body');
    const h = head ? head.querySelector('h1,h2,h3,h4') : null;
    if(!h) return;
    head.querySelectorAll('.sess-collapse-btn').forEach(b => b.remove());
    const frag = document.createDocumentFragment();
    frag.appendChild(h);
    if(body){ while(body.firstChild) frag.appendChild(body.firstChild); }
    w.parentNode.insertBefore(frag, w);
    w.remove();
    changed = true;
  });
  d.querySelectorAll('.sess-collapse-btn').forEach(b => { b.remove(); changed = true; });
  d.querySelectorAll('[data-sess-collapsed]').forEach(el => { el.removeAttribute('data-sess-collapsed'); changed = true; });
  d.querySelectorAll('.sess-folded').forEach(el => { el.classList.remove('sess-folded'); changed = true; });
  d.querySelectorAll('img[data-mkey]').forEach(img => {
    const k = img.getAttribute('data-mkey');
    const src = (k && mediaCache[k]) || '';
    if(src){ img.setAttribute('src', src); changed = true; }
  });
  return changed ? d.innerHTML : (html || '');
}
function isSessionHeading(el){
  return !!(el && el.nodeType === 1 && /^H[1-3]$/.test(el.tagName));
}
function applySessionFolds(){
  const ed = document.getElementById('sessionEditor'); if(!ed) return;
  ed.querySelectorAll('.org-hidden').forEach(el => el.classList.remove('org-hidden'));
  ed.querySelectorAll('h1.org-closed,h2.org-closed,h3.org-closed').forEach(h => {
    const lvl = +h.tagName[1];
    let n = h.nextElementSibling;
    while(n && !(isSessionHeading(n) && +n.tagName[1] <= lvl)){
      n.classList.add('org-hidden');
      n = n.nextElementSibling;
    }
  });
}
function hydrateSessionImages(root){
  if(!root) return;
  root.querySelectorAll('img[data-mkey]').forEach(img => {
    const k = img.getAttribute('data-mkey');
    if(!k || img.getAttribute('src')) return;
    if(typeof mediaCache !== 'undefined' && mediaCache[k]){ img.setAttribute('src', mediaCache[k]); return; }
    if(typeof mediaEnsure === 'function'){
      mediaEnsure(k).then(src => { if(src) img.setAttribute('src', src); });
    }
  });
}
function ensureTaskDeleteButtons(ed){
  if(!ed) return;
  ed.querySelectorAll('.org-task').forEach(task => {
    if(!task.querySelector('.org-task-grip')){
      const g = document.createElement('span');
      g.className = 'org-task-grip'; g.contentEditable = 'false'; g.draggable = true;
      g.setAttribute('aria-hidden', 'true'); g.title = 'Перетащить шаг';
      g.textContent = '⠿';
      task.insertBefore(g, task.firstChild);
    }
    if(task.querySelector('.org-task-del')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'org-task-del'; b.contentEditable = 'false';
    b.setAttribute('aria-label', 'Удалить шаг'); b.title = 'Удалить шаг';
    task.appendChild(b);
  });
}


export { stripSessionHtml, hydrateSessionHtml, hydrateSessionImages, wrapLooseSessionText, isSessionHeading, applySessionFolds, ensureTaskDeleteButtons };
