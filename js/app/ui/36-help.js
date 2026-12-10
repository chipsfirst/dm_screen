import { ShiraHtml } from '../core/00-html.js';
/* ═══ Центр помощи: короткие инструкции по месту ═══ */
function initHelp(){
  const modal = document.getElementById('helpModal');
  if(!modal) return;

  const ARTICLES = [
    {
      id:'start', cat:'Начало', title:'С чего начать',
      body:`<p>Начните с одного героя и одной сессии — остальное можно добавлять по ходу игры.</p>
      <ol><li>Откройте «Ширму» и нажмите <b>Добавить персонажа</b>.</li><li>Создайте сессию и запишите план вечера.</li><li>Поставьте карту и добавьте противников в бой.</li></ol>
      <p class="help-note">Кнопка «Продолжить кампанию» на главной возвращает к последней сессии.</p>
      <div class="help-actions"><button type="button" data-help-tab="chars">Открыть Ширму</button><button type="button" data-help-tab="sessions">Открыть Сессии</button></div>`
    },
    {
      id:'data', cat:'Начало', title:'Где хранятся данные',
      body:`<p>Всё хранится локально: карточки, сессии, карты, музыка и паки не отправляются в интернет.</p>
      <p>Для переноса на другой компьютер используйте резервную копию в меню → <b>Данные</b>. Перед крупными изменениями сохраняйте копию.</p>
      <div class="help-actions"><button type="button" data-help-menu="export">Открыть меню «Данные»</button></div>`
    },
    {
      id:'cards', cat:'Ширма', title:'Карточки, связи и поиск',
      body:`<p>Карточки можно сворачивать, двигать по холсту и связывать между собой. Ссылка <code>[[Название]]</code> в тексте открывает связанную карточку.</p>
      <p><b>⌘K / Ctrl+K</b> открывает глобальный поиск по карточкам, монстрам, заклинаниям и правилам. <b>⌘Enter</b> добавляет найденное на ширму.</p>
      <p>Фильтр над холстом ищет по заголовкам и тексту; переключатель «Сетка / Список» меняет плотность.</p>`
    },
    {
      id:'import-json', cat:'Ширма', title:'Импорт персонажа или монстра',
      body:`<p>Кнопка <b>Из JSON</b> принимает один объект, массив или обёртки <code>{characters:[…]}</code>, <code>{monsters:[…]}</code>, <code>{blocks:[…]}</code>.</p>
      <p>Формат определяется по полям. Если файл не подходит, приложение покажет ошибку и не изменит текущие карточки.</p>`
    },
    {
      id:'sessions', cat:'Сессии', title:'Сессия и заметки',
      body:`<p>В «Сессиях» каждая запись — отдельный документ с заголовками, списками, картинками и ссылками на карточки.</p>
      <p>Кнопка <b>[[ ]]</b> вставляет ссылку на карточку, <b>Ещё</b> открывает цитаты, код, выравнивание и размер шрифта.</p>
      <p>Печать сессии сохраняет HTML-файл: его можно открыть в браузере и напечатать в PDF.</p>`
    },
    {
      id:'map', cat:'Карта', title:'Подготовка и игра на карте',
      body:`<p><b>Подготовка</b> — рисование, комнаты, ассеты и сетка. <b>Игра</b> — только токены, туман и линейка, чтобы не показывать лишнее игрокам.</p>
      <p>«Экран игроков» скрывает интерфейс и скрытые токены. Вернуться можно по <b>Esc</b> или кнопке выхода.</p>
      <p>Туман войны и комнаты настраиваются в меню «Сцена»; зоны AoE — в «Дополнительно».</p>`
    },
    {
      id:'battle', cat:'Бой', title:'Инициатива и ходы',
      body:`<p>Добавьте противников и персонажей, затем нажмите <b>Следующий</b>. Раунд и очередь пересчитываются автоматически.</p>
      <p>Клавиши: <b>↑↓</b> — выбор, <b>Enter</b> или <b>S</b> — статусы, <b>D</b> — урон. Статблок открывается по клику на участника.</p>`
    },
    {
      id:'print', cat:'Печать', title:'Печать и PDF',
      body:`<p>Меню → <b>Печать</b>: ширма, трекер боя, партийная шпаргалка, палатки, карточки предметов и раздатки.</p>
      <p>В диалоге macOS выберите принтер или «Сохранить как PDF». На Windows и Linux откроется системный диалог браузера.</p>
      <p class="help-note">Печать из сессий сохраняет HTML-файл — откройте его в браузере и используйте печать.</p>`
    },
    {
      id:'packs', cat:'Паки', title:'Установить и обновить пак',
      body:`<p>Меню → <b>Менеджер паков</b>. Встроенные паки уже доступны; свои можно импортировать JSON, обновить (тот же <code>id</code>) или удалить.</p>
      <p>Пак — это записи сокровищ, лута, НПС, советов или приключения. После установки они появляются в «Контент-паках» и на ширме.</p>`
    },
    {
      id:'author', cat:'Паки', title:'Создать авторский пак',
      body:`<p>В менеджере нажмите <b>Создать пак</b>: заполните название, добавьте записи и сохраните. Кнопка «Сохранить и скачать» отдаёт JSON для передачи другому мастеру.</p>
      <p>Для тонкой настройки сохраните пак, откройте JSON в редакторе и при необходимости импортируйте обратно. Идентификатор пака не меняйте, если хотите обновлять его на других устройствах.</p>
      <div class="help-actions"><button type="button" data-help-open="packs">Открыть менеджер паков</button></div>`
    },
    {
      id:'keys', cat:'Начало', title:'Горячие клавиши',
      body:`<p><b>⌘K / Ctrl+K</b> — поиск. <b>Alt+1…7</b> — вкладки. <b>Alt+←/→</b> — соседняя вкладка.</p>
      <p>В сессиях: <b>Ctrl+/</b> — команды, <b>Alt+Enter</b> — текст → H1 → H2 → H3 → текст, <b>Alt+Shift+Enter</b> — шаг, <b>Shift+Enter</b> — TODO, <b>Alt+F</b> — фокус.</p>
      <p><b>⌘Z / Ctrl+Z</b> — отменить. <b>Space</b> — играть/пауза музыку. <b>F1</b> — эта справка.</p>
      <p>Полный список — в меню → «Вид» → «? Клавиши».</p>`
    }
  ];

  const search = document.getElementById('helpSearch');
  const topics = document.getElementById('helpTopics');
  const article = document.getElementById('helpArticle');
  let current = ARTICLES[0].id;
  let query = '';

  const { html, raw } = ShiraHtml;
  function filtered(){
    const q = query.trim().toLowerCase().replace(/ё/g,'е');
    if(!q) return ARTICLES;
    return ARTICLES.filter(a => (a.title + ' ' + a.cat + ' ' + a.body.replace(/<[^>]+>/g,' ')).toLowerCase().replace(/ё/g,'е').includes(q));
  }
  function renderTopics(){
    const list = filtered();
    if(!list.some(a => a.id === current)) current = list[0] ? list[0].id : '';
    const groups = [];
    list.forEach(a => {
      let g = groups.find(x => x.cat === a.cat);
      if(!g){ g = {cat:a.cat, items:[]}; groups.push(g); }
      g.items.push(a);
    });
    topics.innerHTML = groups.length
      ? html`${groups.map(g => html`<div class="help-group"><div class="help-cat">${g.cat}</div>${g.items.map(a =>
          html`<button type="button" class="help-topic${a.id === current ? ' on' : ''}" data-help-id="${a.id}">${a.title}</button>`
        )}</div>`)}`
      : html`<div class="lib-empty">Ничего не найдено. Попробуйте «карта», «бой» или «паки».</div>`;
    renderArticle();
  }
  function renderArticle(){
    const a = ARTICLES.find(x => x.id === current);
    if(!a){ article.innerHTML = html`<div class="lib-empty">Выберите тему слева.</div>`; return; }
    article.innerHTML = html`<div class="help-kicker">${a.cat}</div><h2>${a.title}</h2>${raw(a.body)}`;
    article.scrollTop = 0;
  }
  function open(id){
    if(id) current = id;
    query = '';
    if(search) search.value = '';
    renderTopics();
    openModal(modal, document.getElementById('btnHelp') || document.activeElement);
  }
  function choose(id){
    current = id;
    renderTopics();
  }

  document.getElementById('btnHelp')?.addEventListener('click', () => open());
  document.getElementById('helpClose')?.addEventListener('click', () => closeModal(modal));
  modal.addEventListener('click', e => {
    if(e.target === modal){ closeModal(modal); return; }
    const topic = e.target.closest('[data-help-id]');
    if(topic){ choose(topic.dataset.helpId); return; }
    const tab = e.target.closest('[data-help-tab]');
    if(tab){ closeModal(modal); if(typeof showTab === 'function') showTab(tab.dataset.helpTab); return; }
    const packs = e.target.closest('[data-help-open="packs"]');
    if(packs){ closeModal(modal); document.getElementById('btnPacks')?.click(); return; }
    const menu = e.target.closest('[data-help-menu]');
    if(menu){ closeModal(modal); document.getElementById('btnMenu')?.click(); return; }
  });
  search?.addEventListener('input', () => { query = search.value; renderTopics(); });
  document.addEventListener('keydown', e => {
    if(e.key === 'F1' && !e.metaKey && !e.ctrlKey && !e.altKey){
      e.preventDefault();
      open();
    }
  });

  window.openHelp = open;
}
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', initHelp, { once:true });
} else {
  initHelp();
}
