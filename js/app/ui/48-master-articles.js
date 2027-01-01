import { ShiraHtml } from '../core/00-html.js';
import { ruPlural } from '../core/02-rules.js';
/* Вкладка «Мастеру»: справочник ведущего — статьи, советы и правила. */
(function(){
  const view = document.getElementById('view-master');
  if(!view) return;
  const $ = id => document.getElementById(id);
  const esc = ShiraHtml.esc;
  const listEl = $('maList');
  const readerEl = $('maReader');
  const mainEl = $('maMain');
  const sideEl = $('maSide');
  const searchEl = $('maSearch');
  const countEl = $('maCount');
  const bodyEl = $('maBody');
  const readInfoEl = $('maReadInfo');
  const resetEl = $('maResetFilters');
  const footHintEl = $('maFootHint');
  const READ_KEY = 'shirma_master_read_v1';
  const RULE_FAV_KEY = 'shirma_rules_fav_v1';
  const RULES = Array.isArray(window.RULES_DATA) ? window.RULES_DATA : [];
  const RULE_CATS = Array.isArray(window.RULES_CATEGORIES) ? window.RULES_CATEGORIES : [];
  const ruleById = new Map(RULES.map(r => [r.id, r]));
  const ruleCatById = new Map(RULE_CATS.map(c => [c.id, c]));
  const FOOT_SOURCE = footHintEl ? footHintEl.innerHTML : '';
  const RULE_REF_SOURCE = '＋ — на ширму · встроенный справочник';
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
  let sortMode = 'default';
  let unreadOnly = false;
  let tipCat = 'all';
  let toc = [];
  let listScroll = 0;
  let ruleCat = 'all';
  let ruleSelected = null;
  let ruleFavs = new Set();
  let ruleScroll = 0;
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

  function loadRuleFavs(){
    const saved = window.ShiraStore ? window.ShiraStore.json(RULE_FAV_KEY, []) : [];
    ruleFavs = new Set(Array.isArray(saved) ? saved.filter(id => typeof id === 'string' && ruleById.has(id)) : []);
  }
  function saveRuleFavs(){
    if(window.ShiraStore) window.ShiraStore.setJson(RULE_FAV_KEY, [...ruleFavs]);
  }
  function ruleCatLabel(id){
    const c = ruleCatById.get(id);
    return c ? c.label : 'Правила';
  }
  function filteredRules(){
    let list = RULES;
    if(ruleCat === 'fav') list = list.filter(r => ruleFavs.has(r.id));
    else if(ruleCat !== 'all') list = list.filter(r => r.cat === ruleCat);
    const q = norm(query);
    if(q) list = list.filter(r => norm([r.title, r.short, r.body, r.tags, ruleCatLabel(r.cat)].join(' ')).includes(q));
    return list;
  }
  function ruleHeadingLine(s){
    return s.length <= 48 && !/[.!?…]$/.test(s) && /[А-ЯЁA-Z]/.test(s) && !/[а-яёa-z]/.test(s);
  }
  function ruleBodyHtml(text){
    const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.trim());
    let out = '', buf = [], list = null;
    const flushP = () => { if(buf.length){ out += '<p>' + buf.map(esc).join('<br>') + '</p>'; buf = []; } };
    const flushL = () => { if(list){ out += '<ul>' + list.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>'; list = null; } };
    for(const line of lines){
      if(!line){ flushP(); flushL(); continue; }
      if(line.startsWith('•')){ flushP(); if(!list) list = []; list.push(line.replace(/^•\s*/, '')); continue; }
      flushL();
      if(ruleHeadingLine(line)){ flushP(); out += '<h4>' + esc(line) + '</h4>'; continue; }
      buf.push(line);
    }
    flushP(); flushL();
    return out;
  }
  function ruleProgressHtml(r){
    if(r.cat !== 'classes') return '';
    const key = r.id.replace(/^class-/, '');
    const p = window.CLASS_PROGRESS && window.CLASS_PROGRESS[key];
    if(!p) return '';
    const rows = Object.entries(p.features || {}).filter(([lvl]) => Number(lvl) >= 6);
    const sub = p.subclass;
    return '<div class="ref-progress">' +
      '<div class="ref-progress-title">Уровни 6–20</div>' +
      '<div class="ref-levels">' + rows.map(([lvl, text]) => '<span class="ref-lvl">' + esc(lvl) + '</span><span>' + esc(text) + '</span>').join('') + '</div>' +
      (sub ? '<div class="ref-subclass"><b>' + esc(sub.name_ru || sub.name) + '</b>' + (sub.name_ru ? ' <span class="ref-sub-en">' + esc(sub.name) + '</span>' : '') +
        '<div class="ref-sub-levels">' + Object.entries(sub.features || {}).map(([lvl, text]) => esc(lvl) + ' — ' + esc(text)).join(' · ') + '</div></div>' : '') +
    '</div>';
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
  function tipArticle(t){
    return t && t.src ? articleById(t.src) : null;
  }
  function minutesOf(a){
    const n = parseInt(a.minutes, 10);
    return Number.isFinite(n) ? n : 0;
  }
  function ofCount(n, few, many){
    const x = Math.abs(Math.round(+n) || 0);
    return (x % 10 === 1 && x % 100 !== 11) ? few : many;
  }
  function dateValue(a){
    const m = /(\d{1,2})\s+([а-яё]+)\s+(\d{4})/i.exec(a.date || '');
    if(!m) return 0;
    const month = MONTHS[m[2].toLowerCase()];
    if(month == null) return 0;
    return new Date(+m[3], month, +m[1]).getTime();
  }
  function authorList(){
    if(!data || !Array.isArray(data.articles)) return [];
    return [...new Set(data.articles.map(a => a.author).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  }
  function authorCounts(){
    const m = {};
    (data.articles || []).forEach(a => { if(a.author) m[a.author] = (m[a.author] || 0) + 1; });
    return m;
  }
  function tipCategories(){
    if(!data || !Array.isArray(data.tips)) return [];
    return [...new Set(data.tips.map(t => t.cat || 'Совет').filter(Boolean))];
  }

  function filteredArticles(){
    if(!data || !Array.isArray(data.articles)) return [];
    const q = norm(query);
    const list = data.articles.filter(a => {
      if(authorFilter && a.author !== authorFilter) return false;
      if(unreadOnly && readIds.has(a.id)) return false;
      if(q && !norm([a.title, a.author, a.desc, a.date].join(' ')).includes(q)) return false;
      return true;
    });
    if(sortMode === 'new') list.sort((a, b) => dateValue(b) - dateValue(a));
    else if(sortMode === 'short') list.sort((a, b) => minutesOf(a) - minutesOf(b));
    return list;
  }
  function searchTips(q, cat){
    if(!data || !Array.isArray(data.tips)) return [];
    const s = norm(q);
    return data.tips.filter(t => {
      if(cat && (t.cat || 'Совет') !== cat) return false;
      if(s && !norm([t.text, t.cat, (tipArticle(t) || {}).title || ''].join(' ')).includes(s)) return false;
      return true;
    });
  }
  function filteredTips(){
    return searchTips(query, tipCat === 'all' ? '' : tipCat);
  }

  function renderReadInfo(){
    if(footHintEl) footHintEl.innerHTML = tab === 'rules' ? RULE_REF_SOURCE : FOOT_SOURCE;
    if(tab === 'rules'){
      if(readInfoEl) readInfoEl.textContent = RULES.length + ' ' + ruPlural(RULES.length, 'правило', 'правила', 'правил');
      return;
    }
    if(!readInfoEl || !data || !Array.isArray(data.articles)) return;
    const total = data.articles.length;
    const read = data.articles.reduce((n, a) => n + (readIds.has(a.id) ? 1 : 0), 0);
    readInfoEl.textContent = 'Прочитано ' + read + ' из ' + total;
  }

  function renderSide(){
    if(!sideEl) return;
    if(tab === 'rules'){
      const counts = { all: RULES.length, fav: ruleFavs.size };
      for(const c of RULE_CATS) counts[c.id] = RULES.filter(r => r.cat === c.id).length;
      const nav = (id, label, n) => '<button type="button" class="ma-navbtn' + (ruleCat === id ? ' on' : '') + '" data-ma-rcat="' + esc(id) + '" aria-pressed="' + (ruleCat === id) + '">' + esc(label) + ' <span class="count">' + n + '</span></button>';
      const quick = RULES.filter(r => r.quick);
      sideEl.innerHTML =
        (ruleSelected ? '<button type="button" class="ma-back-all" data-ma-rback="1">← Все правила</button>' : '') +
        '<h3>Разделы</h3>' +
        nav('all', 'Все правила', counts.all) +
        nav('fav', 'Избранное', counts.fav) +
        RULE_CATS.map(c => nav(c.id, c.label, counts[c.id] || 0)).join('') +
        (quick.length
          ? '<div class="ma-side-quick"><div class="ma-side-sep"></div><h3>Быстрые ответы</h3>' +
            quick.map(r => '<button type="button" class="ma-navbtn" data-ma-rquick="' + esc(r.id) + '">' + esc(r.title) + '</button>').join('') +
            '</div>'
          : '');
      return;
    }
    const a = selectedId ? articleById(selectedId) : null;
    if(a){
      sideEl.innerHTML =
        '<button type="button" class="ma-back-all" data-ma-back="1">← Все статьи</button>' +
        '<h3>Содержание</h3>' +
        (toc.length
          ? toc.map(t => '<button type="button" class="ma-toc-item' + (t.level === 3 ? ' lvl3' : '') + '" data-ma-toc="' + esc(t.id) + '">' + esc(t.text) + '</button>').join('')
          : '<div class="ma-side-empty">В этой статье нет подзаголовков</div>');
      return;
    }
    if(tab === 'articles'){
      const authors = authorList();
      const counts = authorCounts();
      const unread = data.articles.reduce((n, x) => n + (readIds.has(x.id) ? 0 : 1), 0);
      const sortBtn = (mode, label) =>
        '<button type="button" class="ma-navbtn' + (sortMode === mode ? ' on' : '') + '" data-ma-sort="' + mode + '">' + label + '</button>';
      sideEl.innerHTML =
        '<h3>Автор</h3>' +
        '<button type="button" class="ma-navbtn' + (authorFilter === '' ? ' on' : '') + '" data-ma-author="">Все авторы <span class="count">' + data.articles.length + '</span></button>' +
        authors.map(name =>
          '<button type="button" class="ma-navbtn' + (authorFilter === name ? ' on' : '') + '" data-ma-author="' + esc(name) + '">' + esc(name) + ' <span class="count">' + (counts[name] || 0) + '</span></button>'
        ).join('') +
        '<div class="ma-side-sep"></div>' +
        '<h3>Сортировка</h3>' +
        sortBtn('default', 'По порядку') + sortBtn('new', 'Сначала новые') + sortBtn('short', 'Сначала короткие') +
        '<div class="ma-side-sep"></div>' +
        '<h3>Показывать</h3>' +
        '<button type="button" class="ma-navbtn' + (unreadOnly ? ' on' : '') + '" data-ma-unread="1">Только непрочитанные <span class="count">' + unread + '</span></button>';
    } else {
      const base = searchTips(query, '');
      const counts = {};
      base.forEach(t => { const c = t.cat || 'Совет'; counts[c] = (counts[c] || 0) + 1; });
      sideEl.innerHTML =
        '<h3>Раздел</h3>' +
        '<button type="button" class="ma-navbtn' + (tipCat === 'all' ? ' on' : '') + '" data-ma-cat="all">Все советы <span class="count">' + base.length + '</span></button>' +
        tipCategories().map(c =>
          '<button type="button" class="ma-navbtn' + (tipCat === c ? ' on' : '') + '" data-ma-cat="' + esc(c) + '">' + esc(c) + ' <span class="count">' + (counts[c] || 0) + '</span></button>'
        ).join('');
    }
  }

  function renderRulesList(){
    const list = filteredRules();
    const q = query.trim();
    const title = q ? 'Поиск' : ruleCat === 'all' ? 'Правила' : ruleCat === 'fav' ? 'Избранное' : ruleCatLabel(ruleCat);
    if(countEl) countEl.textContent = list.length === RULES.length ? RULES.length + ' ' + ruPlural(RULES.length, 'правило', 'правила', 'правил') : list.length + ' из ' + RULES.length + ' ' + ofCount(RULES.length, 'правила', 'правил');
    if(!list.length){
      listEl.innerHTML = '<div class="ma-page"><div class="ma-list-head"><h2>' + esc(title) + '</h2><span>' + list.length + ' из ' + RULES.length + '</span></div>' +
        '<div class="ma-empty">Ничего не найдено. Попробуйте «укрытие», «концентрация» или «воин».</div></div>';
      return;
    }
    listEl.innerHTML = '<div class="ma-page">' +
      '<div class="ma-list-head"><h2>' + esc(title) + '</h2><span>' + list.length + ' ' + ruPlural(list.length, 'правило', 'правила', 'правил') + '</span></div>' +
      '<div class="ma-rows">' + list.map(r =>
        '<button type="button" class="ma-card" data-ma-ropen="' + esc(r.id) + '">' +
          '<span class="ma-card-title">' + esc(r.title) + '</span>' +
          '<span class="ma-card-meta">' + esc(ruleCatLabel(r.cat)) + '</span>' +
          (r.short ? '<span class="ma-card-desc">' + esc(r.short) + '</span>' : '') +
        '</button>').join('') + '</div></div>';
  }

  function renderList(){
    if(!data) return;
    if(tab === 'articles'){
      const list = filteredArticles();
      if(countEl) countEl.textContent = list.length + ' из ' + data.articles.length + ' ' + ofCount(data.articles.length, 'статьи', 'статей');
      if(!list.length){
        listEl.innerHTML = '<div class="ma-page"><div class="ma-list-head"><h2>Статьи</h2><span>' + list.length + ' из ' + data.articles.length + '</span></div>' +
          '<div class="ma-empty">Ничего не найдено. Измените запрос или фильтр автора.</div></div>';
        return;
      }
      listEl.innerHTML = '<div class="ma-page">' +
        '<div class="ma-list-head"><h2>Статьи</h2><span>' + list.length + ' из ' + data.articles.length + '</span></div>' +
        '<div class="ma-rows">' + list.map(a => {
          const read = readIds.has(a.id);
          const meta = [];
          if(a.author) meta.push(esc(a.author));
          if(a.minutes) meta.push('≈ ' + esc(a.minutes) + ' мин');
          if(a.date) meta.push(esc(a.date));
          if(read) meta.push('<span class="read">✓</span>');
          return '<button type="button" class="ma-card' + (read ? ' is-read' : '') + (a.id === selectedId ? ' on' : '') + '" data-ma-open="' + esc(a.id) + '">' +
            '<span class="ma-card-title">' + esc(a.title) + '</span>' +
            '<span class="ma-card-meta">' + meta.join(' · ') + '</span>' +
            (a.desc ? '<span class="ma-card-desc">' + esc(a.desc) + '</span>' : '') +
          '</button>';
        }).join('') + '</div></div>';
    } else {
      const list = filteredTips();
      if(countEl) countEl.textContent = list.length + ' из ' + data.tips.length + ' ' + ofCount(data.tips.length, 'совета', 'советов');
      if(!list.length){
        listEl.innerHTML = '<div class="ma-page"><div class="ma-list-head"><h2>Советы</h2><span>' + list.length + ' из ' + data.tips.length + '</span></div>' +
          '<div class="ma-empty">Ничего не найдено. Попробуйте «подготовка», «бой» или «НПС».</div></div>';
        return;
      }
      listEl.innerHTML = '<div class="ma-page">' +
        '<div class="ma-list-head"><h2>Советы</h2><span>' + list.length + ' из ' + data.tips.length + '</span></div>' +
        list.map(t => {
          const src = tipArticle(t);
          return '<div class="ma-tip">' +
            '<div class="ma-tip-top"><span class="ma-tip-cat">' + esc(t.cat || 'Совет') + '</span>' +
              (src ? '<button type="button" class="ma-tip-src" data-ma-open="' + esc(src.id) + '">' + esc(src.title) + ' →</button>' : '') +
            '</div>' +
            '<p class="ma-tip-text">' + esc(t.text) + '</p>' +
          '</div>';
        }).join('') + '</div>';
    }
  }

  function buildToc(root){
    const heads = Array.from(root.querySelectorAll('h2, h3'));
    heads.forEach((h, i) => { h.id = 'ma-sec-' + i; });
    return heads.map((h, i) => ({
      id: 'ma-sec-' + i,
      text: (h.textContent || '').trim(),
      level: h.tagName === 'H3' ? 3 : 2
    }));
  }

  function renderRuleReader(){
    const r = ruleSelected ? ruleById.get(ruleSelected) : null;
    if(!r){
      readerEl.hidden = true;
      readerEl.innerHTML = '';
      if(listEl) listEl.hidden = false;
      if(bodyEl) bodyEl.classList.remove('ma-reading');
      return;
    }
    const list = filteredRules();
    let idx = list.findIndex(x => x.id === r.id);
    const pagerList = idx >= 0 ? list : RULES;
    if(idx < 0) idx = RULES.findIndex(x => x.id === r.id);
    const prev = idx > 0 ? pagerList[idx - 1] : null;
    const next = idx >= 0 && idx < pagerList.length - 1 ? pagerList[idx + 1] : null;
    const isFav = ruleFavs.has(r.id);
    readerEl.hidden = false;
    if(listEl) listEl.hidden = true;
    if(bodyEl) bodyEl.classList.add('ma-reading');
    if(countEl) countEl.textContent = RULES.length + ' ' + ruPlural(RULES.length, 'правило', 'правила', 'правил');
    readerEl.innerHTML =
      '<article class="ma-page">' +
        '<button type="button" class="ma-back-all ma-back-mob" data-ma-rback="1">← К списку</button>' +
        '<div class="ma-crumbs">Правила / <b>' + esc(ruleCatLabel(r.cat)) + '</b></div>' +
        '<h1 class="ma-title">' + esc(r.title) + '</h1>' +
        (r.short ? '<p class="ma-lead">' + esc(r.short) + '</p>' : '') +
        '<div class="ma-meta">' +
          '<span>' + esc(ruleCatLabel(r.cat)) + '</span>' +
          '<span class="ma-rule-actions">' +
            '<button type="button" class="ma-rule-fav' + (isFav ? ' on' : '') + '" data-ma-rfav="' + esc(r.id) + '" aria-pressed="' + isFav + '">' + (isFav ? '★ В избранном' : '☆ В избранное') + '</button>' +
            '<button type="button" class="ma-add" data-ma-radd="' + esc(r.id) + '">＋ На ширму</button>' +
          '</span>' +
        '</div>' +
        '<div class="ma-rule-body">' + ruleBodyHtml(r.body || r.short || '') + '</div>' +
        ruleProgressHtml(r) +
        '<nav class="ma-pager" aria-label="Соседние правила">' +
          '<button type="button" data-ma-rgo="' + (prev ? esc(prev.id) : '') + '"' + (prev ? '' : ' disabled') + '><i>← Предыдущее</i><b>' + (prev ? esc(prev.title) : '—') + '</b></button>' +
          '<button type="button" class="next" data-ma-rgo="' + (next ? esc(next.id) : '') + '"' + (next ? '' : ' disabled') + '><i>Следующее →</i><b>' + (next ? esc(next.title) : '—') + '</b></button>' +
        '</nav>' +
      '</article>';
  }

  function renderReader(){
    const a = selectedId ? articleById(selectedId) : null;
    if(!a){
      readerEl.hidden = true;
      readerEl.innerHTML = '';
      toc = [];
      if(listEl) listEl.hidden = false;
      if(bodyEl) bodyEl.classList.remove('ma-reading');
      return;
    }
    const list = filteredArticles();
    const idx = list.findIndex(x => x.id === a.id);
    const prev = idx > 0 ? list[idx - 1] : null;
    const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;
    const isRead = readIds.has(a.id);
    readerEl.hidden = false;
    if(listEl) listEl.hidden = true;
    if(bodyEl) bodyEl.classList.add('ma-reading');
    readerEl.innerHTML =
      '<article class="ma-page">' +
        '<button type="button" class="ma-back-all ma-back-mob" data-ma-back="1">← К списку</button>' +
        '<div class="ma-crumbs">Статьи / <b>' + esc(a.author || 'Мастеру') + '</b></div>' +
        '<h1 class="ma-title">' + esc(a.title) + '</h1>' +
        '<div class="ma-meta">' +
          (a.author ? '<span>' + esc(a.author) + '</span>' : '') +
          (a.minutes ? '<span>≈ ' + esc(a.minutes) + ' мин</span>' : '') +
          (a.date ? '<span>' + esc(a.date) + '</span>' : '') +
          (isRead ? '<span class="ma-read-tag">✓ прочитано</span>' : '') +
          (a.url ? '<a class="ma-source" href="' + esc(a.url) + '" target="_blank" rel="noopener">Оригинал ↗</a>' : '') +
          '<button type="button" class="ma-add" data-ma-add="' + esc(a.id) + '">＋ На ширму</button>' +
        '</div>' +
        (a.desc ? '<p class="ma-lead">' + esc(a.desc) + '</p>' : '') +
        '<div class="ma-article" id="maArticle">' + (a.html || '') + '</div>' +
        '<nav class="ma-pager" aria-label="Соседние статьи">' +
          '<button type="button" data-ma-go="' + (prev ? esc(prev.id) : '') + '"' + (prev ? '' : ' disabled') + '><i>← Предыдущая</i><b>' + (prev ? esc(prev.title) : '—') + '</b></button>' +
          '<button type="button" class="next" data-ma-go="' + (next ? esc(next.id) : '') + '"' + (next ? '' : ' disabled') + '><i>Следующая →</i><b>' + (next ? esc(next.title) : '—') + '</b></button>' +
        '</nav>' +
      '</article>';
    const art = $('maArticle');
    if(art){
      const isCaption = el => /^(Видео|Источник|Аудио|Слушать|Подкаст|Ссылка|Оригинал|Перевод)\s*:/i.test((el.textContent || '').trim());
      const firstBodyP = root => {
        for(const el of Array.from(root.children)){
          if(el.tagName === 'P' && !el.classList.contains('ma-media') && !isCaption(el)) return el;
          if(el.tagName === 'DETAILS' && el.open){
            const inD = firstBodyP(el);
            if(inD) return inD;
          }
        }
        return null;
      };
      const firstP = firstBodyP(art);
      if(firstP) firstP.classList.add('ma-dropcap');
    }
    toc = art ? buildToc(art) : [];
  }

  function syncTabs(){
    view.querySelectorAll('[data-ma-tab]').forEach(b => {
      const on = b.getAttribute('data-ma-tab') === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if(searchEl){
      searchEl.placeholder = tab === 'rules' ? 'Проверка, укрытие, класс…' : 'Поиск по статьям и советам…';
      searchEl.setAttribute('aria-label', tab === 'rules' ? 'Поиск по правилам' : 'Поиск по статьям и советам');
    }
  }

  function activeFilterCount(){
    if(tab === 'articles'){
      return (authorFilter ? 1 : 0) + (sortMode !== 'default' ? 1 : 0) + (unreadOnly ? 1 : 0);
    }
    if(tab === 'rules') return ruleCat !== 'all' ? 1 : 0;
    return tipCat !== 'all' ? 1 : 0;
  }
  function syncReset(){
    if(!resetEl) return;
    const n = activeFilterCount();
    resetEl.hidden = n === 0;
    resetEl.textContent = n ? 'Сбросить (' + n + ')' : 'Сбросить';
  }

  function updateTocActive(){
    if(!selectedId || !toc.length || !mainEl || !sideEl) return;
    const mainTop = mainEl.getBoundingClientRect().top;
    let activeId = toc[0].id;
    for(const item of toc){
      const h = readerEl.querySelector('#' + item.id);
      if(!h) continue;
      if(h.getBoundingClientRect().top - mainTop <= 100) activeId = item.id;
      else break;
    }
    sideEl.querySelectorAll('[data-ma-toc]').forEach(b => {
      b.classList.toggle('on', b.getAttribute('data-ma-toc') === activeId);
    });
  }
  let tocRaf = 0;
  function scheduleTocActive(){
    if(!selectedId) return;
    if(typeof requestAnimationFrame !== 'function'){ updateTocActive(); return; }
    if(!tocRaf) tocRaf = requestAnimationFrame(()=>{ tocRaf = 0; updateTocActive(); });
  }

  function render(){
    syncTabs();
    syncReset();
    renderReadInfo();
    if(tab === 'rules'){
      if(!RULES.length){
        if(sideEl) sideEl.innerHTML = '';
        if(readerEl){ readerEl.hidden = true; readerEl.innerHTML = ''; }
        if(listEl){ listEl.hidden = false; listEl.innerHTML = '<div class="ma-page"><div class="ma-empty">Справочник правил не загружен.</div></div>'; }
        if(bodyEl) bodyEl.classList.remove('ma-reading');
        return;
      }
      if(ruleSelected && !ruleById.has(ruleSelected)) ruleSelected = null;
      if(ruleSelected){
        renderRuleReader();
        renderSide();
      } else {
        if(readerEl){ readerEl.hidden = true; readerEl.innerHTML = ''; }
        if(listEl) listEl.hidden = false;
        if(bodyEl) bodyEl.classList.remove('ma-reading');
        renderSide();
        renderRulesList();
      }
      return;
    }
    if(!data){
      if(sideEl) sideEl.innerHTML = '';
      if(readerEl){ readerEl.hidden = true; readerEl.innerHTML = ''; }
      if(bodyEl) bodyEl.classList.remove('ma-reading');
      if(listEl){
        listEl.hidden = false;
        listEl.setAttribute('aria-busy', 'true');
        listEl.innerHTML = '<div class="ma-page">' +
          '<div class="ma-list-head"><h2>' + (tab === 'articles' ? 'Статьи' : 'Советы') + '</h2></div>' +
          Array.from({ length: 6 }, () =>
            '<div class="ma-skel" aria-hidden="true">' +
              '<span class="ma-skel-line t"></span><span class="ma-skel-line"></span><span class="ma-skel-line s"></span>' +
            '</div>'
          ).join('') + '</div>';
      }
      if(countEl) countEl.textContent = 'Загрузка…';
      return;
    }
    if(listEl) listEl.removeAttribute('aria-busy');
    if(selectedId && !articleById(selectedId)) selectedId = null;
    if(selectedId){
      renderReader();
      renderSide();
    } else {
      if(readerEl){ readerEl.hidden = true; readerEl.innerHTML = ''; }
      if(listEl) listEl.hidden = false;
      if(bodyEl) bodyEl.classList.remove('ma-reading');
      toc = [];
      renderSide();
      renderList();
    }
    if(selectedId) updateTocActive();
  }

  function openArticle(id){
    const a = articleById(id);
    if(!a) return;
    if(!selectedId && mainEl) listScroll = mainEl.scrollTop;
    selectedId = a.id;
    markRead(a.id);
    render();
    if(mainEl) mainEl.scrollTop = 0;
    updateTocActive();
  }

  function showList(){
    selectedId = null;
    toc = [];
    render();
    if(mainEl) mainEl.scrollTop = 0;
  }

  function openRule(id){
    const r = ruleById.get(id);
    if(!r) return;
    if(!ruleSelected && mainEl) ruleScroll = mainEl.scrollTop;
    ruleSelected = r.id;
    render();
    if(mainEl) mainEl.scrollTop = 0;
  }

  function addRuleToScreen(id){
    const r = ruleById.get(id);
    if(!r) return;
    if(typeof window.addRuleBlock === 'function'){
      window.addRuleBlock({ title: r.title, text: r.body || r.short || '' });
      if(typeof window.toast === 'function') window.toast('Правило добавлено на ширму');
    }
  }

  function openRules(target){
    if(typeof showTab === 'function') showTab('master');
    else show();
    tab = 'rules';
    selectedId = null;
    toc = [];
    ruleSelected = null;
    ruleCat = 'all';
    query = '';
    if(searchEl) searchEl.value = '';
    if(target && target !== 'all'){
      if(ruleCatById.has(target)) ruleCat = target;
      else if(ruleById.has(target)) ruleSelected = target;
    }
    render();
    if(mainEl) mainEl.scrollTop = 0;
  }

  function addToScreen(id){
    const a = articleById(id);
    if(!a) return;
    if(typeof window.addRuleBlock === 'function'){
      window.addRuleBlock({ title: a.title, text: (a.desc ? a.desc + '\n\n' : '') + a.url });
      if(typeof window.toast === 'function') window.toast('Статья добавлена на ширму');
    }
  }

  view.addEventListener('click', e => {
    const t = e.target;
    if(!t || !t.closest) return;
    const tabBtn = t.closest('[data-ma-tab]');
    if(tabBtn){
      tab = tabBtn.getAttribute('data-ma-tab') || 'articles';
      query = '';
      if(searchEl) searchEl.value = '';
      selectedId = null;
      ruleSelected = null;
      toc = [];
      showList();
      return;
    }
    const rcatBtn = t.closest('[data-ma-rcat]');
    if(rcatBtn){
      ruleCat = rcatBtn.getAttribute('data-ma-rcat') || 'all';
      ruleSelected = null;
      render();
      if(mainEl) mainEl.scrollTop = 0;
      return;
    }
    const rbackBtn = t.closest('[data-ma-rback]');
    if(rbackBtn){
      ruleSelected = null;
      render();
      if(mainEl) mainEl.scrollTop = ruleScroll;
      return;
    }
    const rquickBtn = t.closest('[data-ma-rquick]');
    if(rquickBtn){
      const id = rquickBtn.getAttribute('data-ma-rquick');
      query = '';
      if(searchEl) searchEl.value = '';
      ruleCat = 'all';
      if(id) openRule(id);
      return;
    }
    const ropenBtn = t.closest('[data-ma-ropen]');
    if(ropenBtn){
      openRule(ropenBtn.getAttribute('data-ma-ropen'));
      return;
    }
    const rgoBtn = t.closest('[data-ma-rgo]');
    if(rgoBtn){
      const id = rgoBtn.getAttribute('data-ma-rgo');
      if(id) openRule(id);
      return;
    }
    const raddBtn = t.closest('[data-ma-radd]');
    if(raddBtn){
      if(raddBtn.classList.contains('is-done')) return;
      addRuleToScreen(raddBtn.getAttribute('data-ma-radd'));
      raddBtn.classList.add('is-done');
      raddBtn.textContent = '✓ На ширме';
      raddBtn.disabled = true;
      return;
    }
    const rfavBtn = t.closest('[data-ma-rfav]');
    if(rfavBtn){
      const id = rfavBtn.getAttribute('data-ma-rfav');
      if(!id) return;
      if(ruleFavs.has(id)){ ruleFavs.delete(id); if(typeof window.toast === 'function') window.toast('Убрано из избранного'); }
      else { ruleFavs.add(id); if(typeof window.toast === 'function') window.toast('Добавлено в избранное'); }
      saveRuleFavs();
      const st = mainEl ? mainEl.scrollTop : 0;
      render();
      if(mainEl) mainEl.scrollTop = st;
      return;
    }
    const backBtn = t.closest('[data-ma-back]');
    if(backBtn){
      selectedId = null;
      toc = [];
      render();
      if(mainEl) mainEl.scrollTop = listScroll;
      return;
    }
    const openBtn = t.closest('[data-ma-open]');
    if(openBtn){
      openArticle(openBtn.getAttribute('data-ma-open'));
      return;
    }
    const goBtn = t.closest('[data-ma-go]');
    if(goBtn){
      const id = goBtn.getAttribute('data-ma-go');
      if(id) openArticle(id);
      return;
    }
    const authorBtn = t.closest('[data-ma-author]');
    if(authorBtn){
      authorFilter = authorBtn.getAttribute('data-ma-author') || '';
      selectedId = null;
      render();
      if(mainEl) mainEl.scrollTop = 0;
      return;
    }
    const sortBtn = t.closest('[data-ma-sort]');
    if(sortBtn){
      sortMode = sortBtn.getAttribute('data-ma-sort') || 'default';
      selectedId = null;
      render();
      if(mainEl) mainEl.scrollTop = 0;
      return;
    }
    const unreadBtn = t.closest('[data-ma-unread]');
    if(unreadBtn){
      unreadOnly = !unreadOnly;
      selectedId = null;
      render();
      if(mainEl) mainEl.scrollTop = 0;
      return;
    }
    const catBtn = t.closest('[data-ma-cat]');
    if(catBtn){
      tipCat = catBtn.getAttribute('data-ma-cat') || 'all';
      selectedId = null;
      render();
      if(mainEl) mainEl.scrollTop = 0;
      return;
    }
    const tocBtn = t.closest('[data-ma-toc]');
    if(tocBtn){
      const head = readerEl.querySelector('#' + tocBtn.getAttribute('data-ma-toc'));
      if(head && mainEl){
        const top = head.getBoundingClientRect().top - mainEl.getBoundingClientRect().top + mainEl.scrollTop - 18;
        mainEl.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        sideEl.querySelectorAll('[data-ma-toc]').forEach(b => b.classList.toggle('on', b === tocBtn));
      }
      return;
    }
    const addBtn = t.closest('[data-ma-add]');
    if(addBtn){
      if(addBtn.classList.contains('is-done')) return;
      addToScreen(addBtn.getAttribute('data-ma-add'));
      addBtn.classList.add('is-done');
      addBtn.textContent = '✓ На ширме';
      setTimeout(() => {
        if(addBtn.isConnected){ addBtn.classList.remove('is-done'); addBtn.textContent = '＋ На ширму'; }
      }, 1800);
      return;
    }
  });

  searchEl?.addEventListener('input', e => {
    query = e.target.value || '';
    selectedId = null;
    toc = [];
    render();
    if(mainEl) mainEl.scrollTop = 0;
  });
  resetEl?.addEventListener('click', () => {
    authorFilter = '';
    sortMode = 'default';
    unreadOnly = false;
    tipCat = 'all';
    ruleCat = 'all';
    ruleSelected = null;
    selectedId = null;
    toc = [];
    render();
    if(mainEl) mainEl.scrollTop = 0;
  });
  mainEl?.addEventListener('scroll', scheduleTocActive, { passive: true });

  function show(){
    render();
    ensureData().then(d => {
      data = d;
      render();
    }).catch(() => {
      if(tab === 'rules') return;
      if(listEl){
        listEl.removeAttribute('aria-busy');
        listEl.innerHTML = '<div class="ma-empty">Не удалось загрузить статьи. Откройте вкладку ещё раз.</div>';
      }
      if(countEl) countEl.textContent = '';
    });
  }

  if(typeof window.hydrateIcons === 'function') window.hydrateIcons(view);
  loadRead();
  loadRuleFavs();
  window.ShiraMaster = { show, openRules };
  window.openRulesPanel = openRules;
  window.openMasterArticles = function(){
    if(typeof showTab === 'function') showTab('master');
    else show();
  };
})();
