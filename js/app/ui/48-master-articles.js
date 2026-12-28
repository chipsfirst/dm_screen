import { ShiraHtml } from '../core/00-html.js';
/* Вкладка «Мастеру»: статьи и советы с сайта osr.agapov-one.workers.dev. */
(function(){
  const view = document.getElementById('view-master');
  if(!view) return;
  const $ = id => document.getElementById(id);
  const esc = ShiraHtml.esc;
  const listEl = $('maList');
  const readerEl = $('maReader');
  const searchEl = $('maSearch');
  const countEl = $('maCount');
  const bodyEl = $('maBody');
  const authorEl = $('maAuthor');
  const timeEl = $('maTime');
  const sortEl = $('maSort');
  const unreadEl = $('maUnread');
  const readInfoEl = $('maReadInfo');
  const resetEl = $('maResetFilters');
  const READ_KEY = 'shirma_master_read_v1';
  const MONTHS = {
    'января': 0, 'февраля': 1, 'марта': 2, 'апреля': 3, 'мая': 4, 'июня': 5,
    'июля': 6, 'августа': 7, 'сентября': 8, 'октября': 9, 'ноября': 10, 'декабря': 11
  };

  let data = null;
  let loading = null;
  let tab = 'articles';
  let query = '';
  let selectedId = null;
  let authorFilter = '';
  let timeFilter = '';
  let sortMode = 'default';
  let unreadOnly = false;
  let listScroll = 0;
  let readIds = new Set();

  function loadRead(){
    const saved = window.ShiraStore ? window.ShiraStore.json(READ_KEY, []) : [];
    readIds = new Set(Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : []);
  }
  function markRead(id){
    if(!id || readIds.has(id)) return;
    readIds.add(id);
    if(window.ShiraStore) window.ShiraStore.setJson(READ_KEY, [...readIds].slice(-500));
  }

  function ensureData(){
    if(window.MASTER_ARTICLES) return Promise.resolve(window.MASTER_ARTICLES);
    if(loading) return loading;
    loading = new Promise((resolve, reject)=>{
      const s = document.createElement('script');
      const ver = window.DATA_VER || (document.getElementById('appVersion')?.textContent || '').trim();
      s.src = 'js/data/master-articles-data.js' + (ver ? '?v=' + ver : '');
      s.onload = ()=>{
        if(window.MASTER_ARTICLES) resolve(window.MASTER_ARTICLES);
        else { loading = null; reject(new Error('данные не загрузились')); }
      };
      s.onerror = ()=>{ loading = null; reject(new Error('не удалось загрузить данные')); };
      document.head.appendChild(s);
    });
    return loading;
  }

  function norm(s){
    return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  }
  function articleById(id){
    return data && Array.isArray(data.articles) ? data.articles.find(a => a.id === id) : null;
  }
  function articleTitle(id){
    const a = articleById(id);
    return a ? a.title : '';
  }
  function minutesOf(a){
    const n = parseInt(a.minutes, 10);
    return Number.isFinite(n) ? n : 0;
  }
  function dateValue(a){
    const m = /(\d{1,2})\s+([а-яё]+)\s+(\d{4})/i.exec(a.date || '');
    if(!m) return 0;
    const month = MONTHS[m[2].toLowerCase()];
    if(month == null) return 0;
    return new Date(+m[3], month, +m[1]).getTime();
  }
  function fillAuthors(){
    if(!authorEl || !data || !Array.isArray(data.articles)) return;
    const authors = [...new Set(data.articles.map(a => a.author).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
    authorEl.innerHTML = '<option value="">Все авторы</option>' +
      authors.map(a => '<option value="' + esc(a) + '">' + esc(a) + '</option>').join('');
    if(authors.includes(authorFilter)) authorEl.value = authorFilter;
    else authorFilter = '';
  }
  function filteredArticles(){
    if(!data || !Array.isArray(data.articles)) return [];
    const q = norm(query);
    const list = data.articles.filter(a => {
      if(authorFilter && a.author !== authorFilter) return false;
      const m = minutesOf(a);
      if(timeFilter === 'short' && m > 10) return false;
      if(timeFilter === 'mid' && (m <= 10 || m > 20)) return false;
      if(timeFilter === 'long' && m <= 20) return false;
      if(unreadOnly && readIds.has(a.id)) return false;
      if(q && !norm([a.title, a.author, a.desc, a.date].join(' ')).includes(q)) return false;
      return true;
    });
    if(sortMode === 'new') list.sort((a, b) => dateValue(b) - dateValue(a));
    else if(sortMode === 'short') list.sort((a, b) => minutesOf(a) - minutesOf(b));
    else if(sortMode === 'long') list.sort((a, b) => minutesOf(b) - minutesOf(a));
    else if(sortMode === 'title') list.sort((a, b) => String(a.title).localeCompare(String(b.title), 'ru'));
    return list;
  }
  function filteredTips(){
    if(!data || !Array.isArray(data.tips)) return [];
    const q = norm(query);
    if(!q) return data.tips;
    return data.tips.filter(t => norm([t.text, t.cat, articleTitle(t.src)].join(' ')).includes(q));
  }
  function metaLine(a){
    const parts = [];
    if(a.author) parts.push(a.author);
    if(a.minutes) parts.push('≈ ' + a.minutes + ' мин');
    if(a.date) parts.push(a.date);
    return parts.join(' · ');
  }

  function renderReadInfo(){
    if(!readInfoEl || !data || !Array.isArray(data.articles)) return;
    const total = data.articles.length;
    const read = data.articles.reduce((n, a) => n + (readIds.has(a.id) ? 1 : 0), 0);
    readInfoEl.textContent = 'Прочитано ' + read + ' из ' + total;
  }

  function renderList(){
    if(!data) return;
    if(tab === 'articles'){
      const list = filteredArticles();
      if(countEl) countEl.textContent = list.length + ' из ' + data.articles.length + ' статей';
      if(!list.length){
        listEl.innerHTML = '<div class="ma-empty">Ничего не найдено. Измените запрос или фильтры.</div>';
        return;
      }
      listEl.innerHTML = list.map(a => {
        const read = readIds.has(a.id);
        return '<button type="button" class="ma-card' + (a.id === selectedId ? ' on' : '') + (read ? ' is-read' : '') + '" data-ma-open="' + esc(a.id) + '">' +
          '<span class="ma-card-title">' + esc(a.title) + '</span>' +
          '<span class="ma-card-desc">' + esc(a.desc || '') + '</span>' +
          '<span class="ma-card-meta"><span>' + esc(metaLine(a)) + '</span>' +
            (read ? '<span class="ma-read-tag">✓ прочитано</span>' : '') +
          '</span>' +
        '</button>';
      }).join('');
    } else {
      const list = filteredTips();
      if(countEl) countEl.textContent = list.length + ' из ' + data.tips.length + ' советов';
      if(!list.length){
        listEl.innerHTML = '<div class="ma-empty">Ничего не найдено. Попробуйте «подготовка», «бой» или «НПС».</div>';
        return;
      }
      listEl.innerHTML = list.map(t =>
        '<div class="ma-tip">' +
          '<div class="ma-tip-cat">' + esc(t.cat || 'Совет') + '</div>' +
          '<div class="ma-tip-text">' + esc(t.text) + '</div>' +
          (t.src && articleById(t.src) ? '<button type="button" class="ma-tip-src" data-ma-tip-src="' + esc(t.src) + '">' + esc(articleTitle(t.src)) + '</button>' : '') +
        '</div>'
      ).join('');
    }
  }

  function buildArticle(a){
    const holder = document.createElement('div');
    holder.innerHTML = a.html || '';
    const heads = Array.from(holder.querySelectorAll('h2, h3'));
    let toc = '';
    if(heads.length >= 4){
      const links = heads.map((h, i) => {
        const id = 'ma-h-' + i;
        h.id = id;
        return '<button type="button" class="ma-toc-link' + (h.tagName === 'H3' ? ' ma-toc-l3' : '') + '" data-ma-toc="' + id + '">' + esc(h.textContent || '') + '</button>';
      }).join('');
      toc = '<details class="ma-toc"><summary>Содержание · ' + heads.length + '</summary>' +
        '<nav class="ma-toc-list" aria-label="Содержание статьи">' + links + '</nav></details>';
    }
    return { html: holder.innerHTML, toc };
  }

  function renderReader(){
    const a = selectedId ? articleById(selectedId) : null;
    if(!a){
      readerEl.hidden = true;
      readerEl.innerHTML = '';
      if(bodyEl) bodyEl.classList.remove('ma-reading');
      return;
    }
    const isRead = readIds.has(a.id);
    const built = buildArticle(a);
    readerEl.hidden = false;
    if(bodyEl) bodyEl.classList.add('ma-reading');
    readerEl.innerHTML =
      '<div class="ma-reader-in">' +
        '<div class="ma-reader-head">' +
          '<button type="button" class="ma-back" data-ma-back="1">← К списку</button>' +
          '<div class="ma-reader-tools">' +
            '<a class="ma-source" href="' + esc(a.url) + '" target="_blank" rel="noopener">Открыть на сайте ↗</a>' +
            '<button type="button" class="btn-primary ma-add-top" data-ma-add="' + esc(a.id) + '">＋ На ширму</button>' +
          '</div>' +
        '</div>' +
        '<h2 class="ma-title">' + esc(a.title) + '</h2>' +
        '<div class="ma-meta">' + esc(metaLine(a)) + (isRead ? ' · <span class="ma-read-tag">✓ прочитано</span>' : '') + '</div>' +
        (a.desc ? '<p class="ma-lead">' + esc(a.desc) + '</p>' : '') +
        built.toc +
        '<div class="ma-article">' + built.html + '</div>' +
        '<div class="ma-reader-actions"><button type="button" class="ma-back" data-ma-back="1">← К списку</button>' +
        '<button type="button" data-ma-add="' + esc(a.id) + '">＋ На ширму</button></div>' +
      '</div>';
  }

  function syncTabs(){
    view.querySelectorAll('[data-ma-tab]').forEach(b => {
      const on = b.getAttribute('data-ma-tab') === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    view.classList.toggle('ma-tips', tab === 'tips');
  }

  function activeFilterCount(){
    return (authorFilter ? 1 : 0) + (timeFilter ? 1 : 0) + (sortMode !== 'default' ? 1 : 0) + (unreadOnly ? 1 : 0);
  }
  function syncFilterUi(){
    if(!resetEl) return;
    const n = activeFilterCount();
    resetEl.hidden = n === 0;
    resetEl.textContent = n ? 'Сбросить (' + n + ')' : 'Сбросить';
  }
  let progressRaf = 0;
  function updateProgress(){
    progressRaf = 0;
    if(readerEl.hidden) return;
    const scroller = (window.matchMedia && window.matchMedia('(max-width:800px)').matches) ? bodyEl : readerEl;
    if(!scroller) return;
    const max = scroller.scrollHeight - scroller.clientHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, scroller.scrollTop / max)) : 0;
    readerEl.style.setProperty('--ma-progress', p.toFixed(3));
  }
  function scheduleProgress(){
    if(typeof requestAnimationFrame !== 'function'){ updateProgress(); return; }
    if(!progressRaf) progressRaf = requestAnimationFrame(updateProgress);
  }

  function render(){
    syncTabs();
    syncFilterUi();
    renderReadInfo();
    if(!data){
      if(listEl){
        listEl.setAttribute('aria-busy', 'true');
        listEl.innerHTML = Array.from({ length: 6 }, () =>
          '<div class="ma-skel" aria-hidden="true">' +
            '<span class="ma-skel-line t"></span><span class="ma-skel-line"></span><span class="ma-skel-line s"></span>' +
          '</div>'
        ).join('');
      }
      if(countEl) countEl.textContent = 'Загрузка…';
      return;
    }
    if(listEl) listEl.removeAttribute('aria-busy');
    renderList();
    renderReader();
    scheduleProgress();
  }

  function openArticle(id){
    if(!id) return;
    if(bodyEl) listScroll = bodyEl.scrollTop;
    selectedId = id;
    markRead(id);
    render();
    if(bodyEl) bodyEl.scrollTop = 0;
    if(readerEl){
      readerEl.scrollTop = 0;
      readerEl.style.setProperty('--ma-progress', '0');
    }
    scheduleProgress();
  }

  function addToScreen(kind, id){
    if(kind === 'article'){
      const a = articleById(id);
      if(!a) return;
      if(typeof window.addRuleBlock === 'function'){
        window.addRuleBlock({ title: a.title, text: (a.desc ? a.desc + '\n\n' : '') + a.url });
        if(typeof toast === 'function') toast('Статья добавлена на ширму');
      }
    } else {
      const t = (data && data.tips || []).find(x => x.text === id);
      if(!t) return;
      const src = articleById(t.src);
      if(typeof window.addRuleBlock === 'function'){
        window.addRuleBlock({ title: 'Совет Мастеру', text: t.text + (src ? '\n\n' + src.title + ' — ' + src.url : '') });
        if(typeof toast === 'function') toast('Совет добавлен на ширму');
      }
    }
  }

  view.addEventListener('click', e => {
    const t = e.target;
    if(!t || !t.closest) return;
    const tabBtn = t.closest('[data-ma-tab]');
    if(tabBtn){
      tab = tabBtn.getAttribute('data-ma-tab') || 'articles';
      selectedId = null;
      if(bodyEl) bodyEl.scrollTop = 0;
      if(listEl) listEl.scrollTop = 0;
      render();
      return;
    }
    const tocBtn = t.closest('[data-ma-toc]');
    if(tocBtn){
      const head = readerEl.querySelector('#' + tocBtn.getAttribute('data-ma-toc'));
      if(head) head.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const openBtn = t.closest('[data-ma-open]');
    if(openBtn){
      openArticle(openBtn.getAttribute('data-ma-open'));
      return;
    }
    const tipSrc = t.closest('[data-ma-tip-src]');
    if(tipSrc){
      tab = 'articles';
      openArticle(tipSrc.getAttribute('data-ma-tip-src'));
      return;
    }
    if(t.closest('[data-ma-back]')){
      selectedId = null;
      render();
      if(bodyEl) bodyEl.scrollTop = listScroll;
      return;
    }
    const addBtn = t.closest('[data-ma-add]');
    if(addBtn){ addToScreen('article', addBtn.getAttribute('data-ma-add')); return; }
  });
  searchEl?.addEventListener('input', e => {
    query = e.target.value || '';
    selectedId = null;
    render();
  });
  authorEl?.addEventListener('change', e => { authorFilter = e.target.value || ''; selectedId = null; render(); });
  timeEl?.addEventListener('change', e => { timeFilter = e.target.value || ''; selectedId = null; render(); });
  sortEl?.addEventListener('change', e => { sortMode = e.target.value || 'default'; selectedId = null; render(); });
  unreadEl?.addEventListener('change', e => { unreadOnly = e.target.checked; selectedId = null; render(); });
  resetEl?.addEventListener('click', () => {
    authorFilter = '';
    timeFilter = '';
    sortMode = 'default';
    unreadOnly = false;
    if(authorEl) authorEl.value = '';
    if(timeEl) timeEl.value = '';
    if(sortEl) sortEl.value = 'default';
    if(unreadEl) unreadEl.checked = false;
    selectedId = null;
    render();
  });
  readerEl?.addEventListener('scroll', scheduleProgress, { passive: true });
  bodyEl?.addEventListener('scroll', scheduleProgress, { passive: true });
  window.addEventListener('resize', scheduleProgress);

  function show(){
    render();
    ensureData().then(d => {
      data = d;
      fillAuthors();
      render();
    }).catch(() => {
      if(listEl) listEl.innerHTML = '<div class="ma-empty">Не удалось загрузить статьи. Откройте вкладку ещё раз.</div>';
    });
  }

  loadRead();
  window.ShiraMaster = { show };
  window.openMasterArticles = function(){
    if(typeof showTab === 'function') showTab('master');
    else show();
  };
})();
