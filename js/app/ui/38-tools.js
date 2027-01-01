import { ShiraStore } from '../core/00-storage.js';
import { ShiraHtml } from '../core/00-html.js';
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
      { id:'btnGen', icon:'dice', title:'Генератор мастера', sub:'Сокровища, НПС, зацепки, дорога и бой' },
      { id:'btnTables', icon:'tables', title:'Таблицы', sub:'Случайные идеи за столом' },
      { id:'btnMonEffects', icon:'effects', title:'Эффекты монстров', sub:'Состояния и тактики' },
      { id:'btnTips', icon:'note', title:'Советы мастеру', sub:'80 коротких приёмов' },
      { id:'btnInventory', icon:'shop', title:'Инвентарь партии', sub:'Предметы, настройка, заряды и вес' },
      { id:'btnScenes', icon:'map', title:'Сцены карты', sub:'Сохранённые расстановки токенов и зон' },
      { id:'btnKnowledge', icon:'book', title:'База знаний', sub:'НПС, фракции, локации и тайны' },
      { id:'btnProfiles', icon:'folder', title:'Кампании и профили', sub:'Отдельные кампании, переключение и резервные копии' },
      { id:'btnAutoBackups', icon:'shield', title:'Авторезервные копии', sub:'Восстановление из локальных копий' },
      { id:'btnExport', icon:'export', title:'Экспорт всех данных', sub:'Все кампании и резервная копия в JSON' },
      { id:'btnPacks', icon:'folder', title:'Менеджер паков', sub:'Установка, экспорт и авторские паки' },
      { id:'btnHelp', icon:'book', title:'Центр помощи', sub:'Короткие инструкции и поиск' }
    ] },
    { id:'print', title:'Печать и календарь', items:[
      { id:'btnPrintAll', icon:'export', title:'Печать ширмы', sub:'Карточки ширмы и сохранение в PDF' },
      { id:'btnPrintBattle', icon:'battle', title:'Печать боя', sub:'Трекер боя и сохранение в PDF' },
      { id:'btnPartySheet', icon:'character', title:'Партийная шпаргалка', sub:'КД, хиты и спасброски группы' },
      { id:'btnPrintKit', icon:'note', title:'Печатные мелочи', sub:'Палатки инициативы и НПС, предметы' },
      { id:'btnHandouts', icon:'note', title:'Раздатки', sub:'Письма, розыскные листы и записки' },
      { id:'btnChronicle', icon:'book', title:'Хроника кампании', sub:'Сессии и журнал боя' },
      { id:'btnCalendar', icon:'sessions', title:'Календарь кампании', sub:'Игровая дата и события по датам' }
    ] }
  ];

  const esc = ShiraHtml.esc;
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
    btnPrintAll:'печать pdf ширма карточки',
    btnPrintBattle:'печать pdf бой трекер',
    btnPartySheet:'печать pdf партийная шпаргалка кд хиты спасброски',
    btnPrintKit:'печать pdf палатки инициативы нпс предметы',
    btnHandouts:'печать раздатки письма розыскные листы меню таверны записки',
    btnChronicle:'хроника кампании таймлайн события сессий журнал боя',
    btnCalendar:'календарь кампании даты события',
    btnInventory:'инвентарь партии предметы настройка заряды вес золото склад',
    btnScenes:'сцены карты расстановка токенов встреча',
    btnKnowledge:'база знаний нпс фракции локации тайны раздатка',
    btnProfiles:'кампании профили переключение новая кампания профиль',
    btnAutoBackups:'бэкап резервные копии восстановление',
    btnExport:'экспорт резервная копия бэкап данные',
    btnPacks:'менеджер паков установка паки',
    btnHelp:'центр помощи справка инструкции'
  };
  const FAV_KEY = 'shirma_tool_favorites_v1';
  const stored = ShiraStore.json(FAV_KEY, []);
  const favorites = new Set(Array.isArray(stored) ? stored : []);
  function cardHtml(item){
    return `<div class="tool-entry"><button type="button" class="tool-card" data-tool-id="${esc(item.id)}" data-search="${esc(SEARCH[item.id] || '')}"><span class="gi" data-gi="${esc(item.icon)}"></span><span><b>${esc(item.title)}</b><small>${esc(item.sub || '')}</small></span></button>
      <button type="button" class="tool-star" aria-label="В избранное — ${esc(item.title)}" aria-pressed="${favorites.has(item.id)}" data-star="${esc(item.id)}">★</button></div>`;
  }
  function render(){
    const chips = ['all','favorites'].concat(GROUPS.map(g => g.id));
    const chipLabels = { all:'Все', favorites:'★ Избранное' };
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

    const noMatches = empty.textContent;
    body.querySelectorAll('.tool-star').forEach(star => star.addEventListener('click', () => {
      const id = star.dataset.star;
      if(favorites.has(id)) favorites.delete(id);
      else favorites.add(id);
      star.setAttribute('aria-pressed', String(favorites.has(id)));
      if(!ShiraStore.setJson(FAV_KEY, Array.from(favorites))) toast('Избранное доступно до перезагрузки');
      filter();
      if(star.closest('.tool-entry').hidden) body.querySelector('.tool-chip.active').focus();
    }));
    function filter(){
      const q = String(search && search.value || '').toLowerCase().replace(/ё/g, 'е').trim();
      const effectiveGroup = q && activeGroup !== 'favorites' ? 'all' : activeGroup;
      let visible = 0;
      body.querySelectorAll('.tool-card').forEach(card => {
        const hay = (card.textContent + ' ' + (card.dataset.search || '')).toLowerCase().replace(/ё/g, 'е');
        const hit = (!q || hay.includes(q)) && (effectiveGroup !== 'favorites' || favorites.has(card.dataset.toolId));
        card.closest('.tool-entry').hidden = !hit;
        card.hidden = !hit;
        if(hit) visible++;
      });
      groupEls.forEach(group => {
        const byChip = effectiveGroup === 'favorites' || effectiveGroup === 'all' || effectiveGroup === group.dataset.toolsGroup;
        const hasCards = !!group.querySelector('.tool-card:not([hidden])');
        group.hidden = !byChip || !hasCards;
      });
      empty.hidden = visible > 0;
      empty.textContent = effectiveGroup === 'favorites' && !q
        ? 'Нажмите звезду рядом с инструментом в разделе «Все», чтобы добавить его сюда.' : noMatches;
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

  window.openTools = open;
  window.runTool = run;
})();
