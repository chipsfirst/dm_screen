/* ═══ Контент-паки: импорт CSV и JSON, шаблон ═══ */
const ContentImport = (() => {
  function create(ctx){
    const { parseCsv, headerMap, sanitizeItem, sanitizePacks, clean, TYPE_ORDER, getUserPacks, setSelectedPack, setStatus, savePacks, renderImport, renderPackSelect, setTab } = ctx;

    function importCsv(text, filename){
      const rows = parseCsv(text).filter(r => {
        const first = String((r && r[0]) || '').trim().replace(/^\ufeff/, '');
        return !first.startsWith('#');
      });
      if(rows.length < 2){ setStatus('В CSV нет строк с данными.'); renderImport(); return; }
      const map = headerMap(rows[0]);
      if(map.type === undefined || map.title === undefined){
        setStatus('Нужны колонки type и title (или «тип» и «название»).');
        renderImport(); return;
      }
      const items = [];
      rows.slice(1).forEach(r => {
        const raw = {};
        Object.keys(map).forEach(k => { raw[k] = r[map[k]]; });
        const it = sanitizeItem(raw);
        if(it) items.push(it);
      });
      if(!items.length){ setStatus('Не найдено ни одной корректной записи. Проверьте type.'); renderImport(); return; }
      const pack = {
        id:'user-' + Date.now().toString(36),
        title:clean(filename.replace(/\.csv$/i, ''), 80) || 'Мой пак',
        description:'Импорт из CSV',
        license:'Пользовательский контент',
        builtin:false,
        items
      };
      /** @type {any} */ (getUserPacks()).push(pack);
      savePacks();
      setSelectedPack(pack.id);
      setStatus(`Импортировано ${items.length} записей в пак «${pack.title}».`);
      renderPackSelect();
      setTab(items[0].type);
      toast('Контент-пак загружен: ' + items.length);
    }
    function importJson(text, filename){
      let data;
      try{ data = JSON.parse(text); }
      catch(e){ setStatus('JSON не прочитан: проверьте синтаксис.'); renderImport(); return; }
      const userPacks = getUserPacks();
      const raw = Array.isArray(data) ? data : (data && Array.isArray(data.packs) ? data.packs : [data]);
      const packs = sanitizePacks(raw);
      if(!packs.length){ setStatus('В JSON нет паков с корректными записями.'); renderImport(); return; }
      let added = 0, updated = 0;
      packs.forEach(p => {
        p.private = true;
        const i = userPacks.findIndex(x => x.id === p.id);
        if(i >= 0){ userPacks[i] = p; updated++; }
        else { userPacks.push(p); added++; }
      });
      savePacks();
      const first = packs[0];
      setSelectedPack(first.id);
      const n = packs.reduce((sum, p) => sum + p.items.length, 0);
      setStatus(`Импортировано ${n} записей. Новых паков: ${added}, обновлено: ${updated}.`);
      renderPackSelect();
      setTab(first.kind === 'adventure' ? 'adventure' : (TYPE_ORDER.includes(first.items[0] && first.items[0].type) ? first.items[0].type : 'treasure'));
      toast('Приватный пак загружен: ' + n);
    }
    function downloadTemplate(){
      const headers = ['type','title','tags','tier','rarity','text','hook','role','want','fear','secret','quirk','voice','moment','example','chapter','clue','danger','reward','bestiary'];
      const comments = [
        ['# Шаблон контент-пака. Строки, начинающиеся с #, при импорте пропускаются.'],
        ['# type: treasure | loot | npc | advice | hook | location | scene | monster.'],
        ['# title: название; tags: теги через ; (например, город;таверна).'],
        ['# tier: полоса уровней для сокровищ; rarity: редкость для лута.'],
        ['# text: основной текст; hook: зацепка для сокровища или лута.'],
        ['# role, want, fear, secret, quirk, voice: поля НПС.'],
        ['# moment, example: когда уместен совет и пример.'],
        ['# chapter: глава приключения; clue: улика; danger: опасность; reward: награда.'],
        ['# bestiary: точное имя статблока в бестиарии для type=monster.'],
        ['# Пустые поля оставляйте пустыми. Строку заголовков ниже не меняйте.']
      ];
      const rows = [
        ['treasure','Кошелёк карманника','город;улица','1–4','','4d6 см и 1d6 зм.','Монета — жетон гильдии.','','','','','','','','','','','','',''],
        ['loot','Ключ с тремя бородками','город;ключ','','обычный','Подходит к трём замкам.','Один замок — в доме союзника.','','','','','','','','','','','','',''],
        ['npc','Барнабас Толстый','таверна','','','','','трактирщик','Купить соседнюю таверну','Пожара','Продаёт слухи','Протирает кружку','Громкий, добродушный','','','','','',''],
        ['advice','Одна привычка — уже характер','нпс;отыгрыш','','','Дайте НПС одну привычку.','','','','','','','','Перед сессией','Трактирщик протирает кружку, когда лжёт.','','','','',''],
        ['hook','Письмо без подписи','Баровия;начало','','','Письмо приглашает в Баровию.','','','','','','','','','','Начало','Печать на письме совпадает с гербом замка.','','',''],
        ['location','Старая мельница','Баровия;локация','','','Кто здесь живёт и что можно узнать.','','','','','','','','','','Баровия','','Стража или хозяин','Что найдёт группа',''],
        ['scene','Похороны без слёз','Баровия;сцена','','','Что происходит и кто вовлечён.','','','','','','','','','','Баровия','','Кто сорвёт сцену','Что получат герои',''],
        ['monster','Страд фон Зарович','Баровия;финал','','','Как использовать в сцене, не копируя статблок.','','','','','','','','','','Замок Равенлофт','','Он не должен убивать сразу','Разговор вместо боя','Страд фон Зарович']
      ];
      const csv = '\ufeff' + [...comments, headers, ...rows].map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\r\n');
      if(typeof saveFile === 'function') saveFile('content-pack-template.csv', csv, 'text/csv');
      else toast('Шаблон недоступен: нет сохранения файла');
    }

    return { importCsv, importJson, downloadTemplate };
  }
  return { create };
})();

export { ContentImport };
