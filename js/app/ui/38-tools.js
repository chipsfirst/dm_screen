/* ═══ Окно «Библиотека и инструменты» ═══ */
(function(){
  const modal = document.getElementById('toolsModal');
  const body = document.getElementById('toolsBody');
  if(!modal || !body) return;

  const GROUPS = [
    { id:'library', title:'Библиотека', items:[
      { id:'btnLibrary', icon:'book', title:'Заклинания и предметы', sub:'PHB, SRD, WoW и домашние' },
      { id:'btnRules', icon:'shield', title:'Правила', sub:'Проверки, бой и классы' },
      { id:'btnBestiary', icon:'monsters', title:'Бестиарий', sub:'Монстры и статблоки' },
      { id:'btnContentPacks', icon:'folder', title:'Контент-паки', sub:'Сокровища, лут, НПС и идеи' },
      { id:'btnShop', icon:'shop', title:'Магазин', sub:'Снаряжение и цены' }
    ] },
    { id:'master', title:'Мастеру', items:[
      { id:'btnGen', icon:'dice', title:'Генераторы', sub:'Сокровища, НПС и события' },
      { id:'btnTables', icon:'tables', title:'Таблицы', sub:'Случайные идеи за столом' },
      { id:'btnMonEffects', icon:'effects', title:'Эффекты монстров', sub:'Состояния и тактики' },
      { id:'btnTips', icon:'note', title:'Советы мастеру', sub:'80 коротких приёмов' },
      { id:'btnPrintKit', icon:'export', title:'Печатные карточки', sub:'Палатки инициативы и НПС, предметы' },
      { id:'btnAutoBackups', icon:'shield', title:'Авторезервные копии', sub:'Восстановление из локальных копий' },
      { id:'btnExport', icon:'export', title:'Экспорт всех данных', sub:'Резервная копия кампании в JSON' },
      { id:'btnPacks', icon:'folder', title:'Менеджер паков', sub:'Установка, экспорт и авторские паки' },
      { id:'btnHelp', icon:'book', title:'Центр помощи', sub:'Короткие инструкции и поиск' }
    ] }
  ];

  function esc(v){
    return String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  }
  const SEARCH = {
    btnLibrary:'заклинания предметы библиотека',
    btnRules:'правила справочник',
    btnBestiary:'бестиарий монстры статблоки',
    btnContentPacks:'контент паки паки',
    btnShop:'магазин снаряжение цены покупки',
    btnGen:'генераторы случайное',
    btnTables:'таблицы случайные идеи',
    btnMonEffects:'эффекты монстров состояния тактики',
    btnTips:'советы мастеру',
    btnPrintKit:'печать pdf палатки инициативы нпс предметы раздатки',
    btnAutoBackups:'бэкап резервные копии восстановление',
    btnExport:'экспорт резервная копия бэкап данные',
    btnPacks:'менеджер паков установка паки',
    btnHelp:'центр помощи справка инструкции'
  };
  function cardHtml(item){
    return `<button type="button" class="tool-card" data-tool-id="${esc(item.id)}" data-search="${esc(SEARCH[item.id] || '')}"><span class="gi" data-gi="${esc(item.icon)}"></span><span><b>${esc(item.title)}</b><small>${esc(item.sub || '')}</small></span><em>→</em></button>`;
  }
  function render(){
    const chips = ['all'].concat(GROUPS.map(g => g.id));
    const chipLabels = { all:'Все' };
    GROUPS.forEach(g => { chipLabels[g.id] = g.title; });
    const chipsHtml = chips.map(id => `<button type="button" class="tool-chip${id === 'all' ? ' active' : ''}" data-tool-group="${id}" aria-pressed="${id === 'all' ? 'true' : 'false'}">${esc(chipLabels[id])}</button>`).join('');
    const groupsHtml = GROUPS.map(g => `<section class="tools-group" data-tools-group="${g.id}">
      <h2>${esc(g.title)}</h2>
      <div class="tools-grid">${g.items.map(cardHtml).join('')}</div>
    </section>`).join('');
    body.innerHTML = `<div class="tools-page">
      <div class="tools-search"><span class="gi" data-gi="search"></span><input id="toolsSearch" type="search" placeholder="Найти инструмент: паки, печать, генератор…" aria-label="Поиск по инструментам" autocomplete="off"><button type="button" class="tools-search-go" id="toolsSearchGo" title="Искать по библиотеке: заклинания, предметы, правила, монстры и сессии">Поиск по библиотеке</button></div>
      <div class="tools-chips" role="group" aria-label="Категории инструментов">${chipsHtml}</div>
      ${groupsHtml}
      <div class="tools-empty" id="toolsEmpty" hidden>Среди инструментов ничего не найдено. Попробуйте «паки», «печать» или нажмите «Поиск по библиотеке».</div>
    </div>`;
    if(typeof hydrateIcons === 'function') hydrateIcons(body);

    const search = document.getElementById('toolsSearch');
    const empty = document.getElementById('toolsEmpty');
    const searchGo = document.getElementById('toolsSearchGo');
    const chipBtns = [...body.querySelectorAll('.tool-chip')];
    const groupEls = [...body.querySelectorAll('[data-tools-group]')];
    let activeGroup = 'all';

    function filter(){
      const q = String(search && search.value || '').toLowerCase().replace(/ё/g, 'е').trim();
      const effectiveGroup = q ? 'all' : activeGroup;
      let visible = 0;
      body.querySelectorAll('.tool-card').forEach(card => {
        const hay = (card.textContent + ' ' + (card.dataset.search || '')).toLowerCase().replace(/ё/g, 'е');
        const hit = !q || hay.includes(q);
        card.hidden = !hit;
        if(hit) visible++;
      });
      groupEls.forEach(group => {
        const byChip = effectiveGroup === 'all' || effectiveGroup === group.dataset.toolsGroup;
        const hasCards = !!group.querySelector('.tool-card:not([hidden])');
        group.hidden = !byChip || !hasCards;
      });
      if(empty) empty.hidden = visible > 0;
    }
    chipBtns.forEach(b => b.addEventListener('click', () => {
      activeGroup = b.dataset.toolGroup;
      if(search) search.value = '';
      chipBtns.forEach(x => {
        const on = x === b;
        x.classList.toggle('active', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      filter();
    }));
    function runGo(){
      const q = String(search && search.value || '').trim();
      close();
      if(typeof openGo === 'function') openGo(q || undefined);
    }
    searchGo?.addEventListener('click', runGo);
    search?.addEventListener('keydown', e => {
      if(e.key === 'Enter' && !body.querySelector('.tool-card:not([hidden])')){ e.preventDefault(); runGo(); }
    });
    search?.addEventListener('input', filter);
    filter();
  }

  function open(){
    render();
    if(typeof openModal === 'function') openModal(modal, document.activeElement);
    else modal.hidden = false;
    const search = document.getElementById('toolsSearch');
    if(search) setTimeout(() => search.focus(), 30);
  }
  function close(){
    if(typeof closeModal === 'function') closeModal(modal);
    else modal.hidden = true;
  }
  function run(id){
    close();
    const el = id ? document.getElementById(id) : null;
    if(el) el.click();
  }

  body.addEventListener('click', e => {
    const card = e.target.closest('.tool-card');
    if(!card) return;
    run(card.dataset.toolId);
  });
  document.getElementById('btnToolsAll')?.addEventListener('click', open);
  document.getElementById('btnLibraryTop')?.addEventListener('click', open);
  document.getElementById('toolsClose')?.addEventListener('click', close);
  modal.addEventListener('click', e => { if(e.target === modal) close(); });
  document.getElementById('coverTools')?.addEventListener('click', open);

  window.openTools = open;
  window.runTool = run;
})();
