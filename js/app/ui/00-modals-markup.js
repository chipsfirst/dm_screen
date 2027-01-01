/* Ранняя вставка разметки модалок, вынесенных из index.html. */
{
  const html = `<div class="modal" id="handoutModal" hidden>
  <div class="modal-box handout-box">
    <div class="modal-head">
      <strong><span class="gi" data-gi="note"></span> Мастерская раздаток</strong>
      <button class="modal-close" id="handoutClose">✕</button>
    </div>
    <div class="handout-layout">
      <div class="handout-form">
        <label>Шаблон
          <select id="handoutTemplate">
            <option value="letter">Письмо</option>
            <option value="wanted">Розыскной лист</option>
            <option value="menu">Меню таверны</option>
            <option value="note">Записка</option>
            <option value="item">Карточка предмета</option>
          </select>
        </label>
        <label>Заголовок<input id="handoutTitle" maxlength="80"></label>
        <label>Подзаголовок<input id="handoutSubtitle" maxlength="120"></label>
        <label>Текст<textarea id="handoutBody" rows="10"></textarea></label>
        <label>Подпись<input id="handoutFooter" maxlength="100"></label>
        <div class="handout-actions">
          <span class="hint">Печать или «Сохранить как PDF» в диалоге.</span>
          <button type="button" id="handoutPrint">Печать / PDF</button>
        </div>
      </div>
      <div class="handout-preview" id="handoutPreview" aria-live="polite"></div>
    </div>
  </div>
</div>`;
  const mount = document.getElementById('handoutModalMount');
  if(mount) mount.outerHTML = html;
}
{
  const html = `<div class="modal" id="toolsModal" hidden>
  <div class="modal-box tools-modal-box">
    <div class="modal-head">
      <strong><span class="gi" data-gi="book"></span> Библиотека и инструменты</strong>
      <button class="modal-close" id="toolsClose" aria-label="Закрыть">✕</button>
    </div>
    <div class="tools-launchers" hidden>
      <button type="button" id="btnLibrary">Заклинания и предметы</button>
      <button type="button" id="btnRules">Правила</button>
      <button type="button" id="btnContentPacks">Контент-паки</button>
      <button type="button" id="btnShop">Магазин</button>
      <button type="button" id="btnGen">Генераторы</button>
      <button type="button" id="btnTables">Таблицы</button>
      <button type="button" id="btnMonEffects">Эффекты монстров</button>
      <button type="button" id="btnTips">Советы мастеру</button>
      <button type="button" id="btnPacks">Менеджер паков</button>
      <button type="button" id="btnHelp">Центр помощи</button>
      <button type="button" id="btnPrintAll">Печать ширмы</button>
      <button type="button" id="btnPrintBattle">Печать боя</button>
      <button type="button" id="btnPartySheet">Партийная шпаргалка</button>
      <button type="button" id="btnPrintKit">Печатные мелочи</button>
      <button type="button" id="btnHandouts">Раздатки</button>
      <button type="button" id="btnChronicle">Хроника</button>
      <button type="button" id="btnCalendar">Календарь</button>
      <button type="button" id="btnInventory">Инвентарь партии</button>
      <button type="button" id="btnScenes">Сцены карты</button>
      <button type="button" id="btnKnowledge">База знаний</button>
    </div>
    <div class="tools-body" id="toolsBody"></div>
  </div>
</div>`;
  const mount = document.getElementById('toolsModalMount');
  if(mount) mount.outerHTML = html;
}
{
  const html = `<div class="modal" id="statesModal" hidden>
  <div class="modal-box modal-lg">
    <div class="modal-head">
      <strong>Состояния: потрёпан / окровавлен / выбыл</strong>
      <button class="modal-close" id="statesClose">✕</button>
    </div>
    <div class="states-wrap">
      <h3>Базовые эффекты</h3>
      <table class="states-table">
        <thead><tr><th>Состояние</th><th>Условие</th><th>Эффекты</th></tr></thead>
        <tbody>
          <tr><td><span class="bt-wound">потрёпан</span></td><td>ХП ≤ 50% от максимума</td><td>Ранение: −1 к КД и к проверкам характеристик.</td></tr>
          <tr><td><span class="bt-wound crit">окровавлен</span></td><td>ХП ≤ 10% от максимума</td><td>Кровотечение: в начале своего хода теряет 1 ХП; помеха на спасброски Телосложения.</td></tr>
          <tr><td><span class="bt-wound crit">☠ выбыл</span></td><td>ХП = 0</td><td>Выведен из боя: не действует, пока не стабилизирован или не вылечен.</td></tr>
        </tbody>
      </table>

      <h3>Реакции и усиления монстров</h3>
      <p class="hint">Официальные свойства «Bloodied» из Monster Manual 2024 срабатывают при ХП ≤ 50%. Для «окровавлен» (≤ 10%) — домашние варианты.</p>
      <table class="states-table">
        <thead><tr><th>Монстр / пример</th><th>Состояние</th><th>Усиление / реакция</th></tr></thead>
        <tbody>
          <tr><td>Кабан, гигантский кабан, кваггот</td><td>потрёпан</td><td><b>Bloodied Fury:</b> преимущество на броски атаки.</td></tr>
          <tr><td>Берсерк, командир берсерков</td><td>потрёпан</td><td><b>Bloodied Frenzy:</b> преимущество на атаки и спасброски.</td></tr>
          <tr><td>Глиняный / мясной голем</td><td>потрёпан</td><td><b>Berserk:</b> в начале хода бросает 1d6; на 6 — атакует ближайшее существо.</td></tr>
          <tr><td>Чёрный пудинг, охра-желе</td><td>потрёпан</td><td><b>Split:</b> при 10+ ХП делится на два новых существа.</td></tr>
          <tr><td>Гноллы, гигантская гиена</td><td>потрёпан</td><td><b>Rampage:</b> после урона по уже раненому — движение на полскорости и атака.</td></tr>
          <tr><td>Рои (крысы, летучие мыши, змеи и др.)</td><td>потрёпан</td><td>Наносит половинный урон (сокращается численность).</td></tr>
          <tr><td>Любой монстр (домашнее)</td><td>окровавлен</td><td><b>Последний рывок:</b> +1d6 урона и +10 фт скорости, но −2 КД.</td></tr>
          <tr><td>Любой монстр (домашнее)</td><td>окровавлен</td><td><b>Отчаяние:</b> в начале хода спасбросок Мудрости DC 10, иначе пытается отступить.</td></tr>
        </tbody>
      </table>
      <p class="hint">Домашнее правило: эффекты и реакции не применяются автоматически — учитывайте их вручную.</p>
    </div>
  </div>
</div>`;
  const mount = document.getElementById('statesModalMount');
  if(mount) mount.outerHTML = html;
}
{
  const html = `<div class="modal" id="genModal" hidden>
  <div class="modal-box modal-lg">
    <div class="modal-head">
      <strong><span class="gi" data-gi="dice"></span> Генератор мастера</strong>
      <button class="modal-close" id="genClose">✕</button>
    </div>
    <div class="modal-search gen-tab-search-wrap">
      <input id="genTabSearch" type="search" placeholder="Найти генератор…" aria-label="Поиск по генераторам">
    </div>
    <div class="modal-search gen-tabs">
      <button class="gen-tab on" data-gen="treasure">Сокровища</button>
      <button class="gen-tab" data-gen="injury">Травмы</button>
      <button class="gen-tab" data-gen="crit">Критические эффекты</button>
      <button class="gen-tab" data-gen="battle">Бой</button>
      <button class="gen-tab" data-gen="quest">Квесты</button>
      <button class="gen-tab" data-gen="npc">НПС</button>
      <button class="gen-tab" data-gen="names">Имена</button>
      <button class="gen-tab" data-gen="hook">Зацепка</button>
      <button class="gen-tab" data-gen="loot">Лут</button>
      <button class="gen-tab" data-gen="rumor">Слух</button>
      <button class="gen-tab" data-gen="travel">Дорога</button>
      <button class="gen-tab" data-gen="adv">Приключения</button>
      <button class="gen-tab" data-gen="dungeon">Подземелья</button>
      <button class="gen-tab" data-gen="trap">Ловушки</button>
      <button class="gen-tab" data-gen="ach">Достижения</button>
    </div>
    <div class="modal-results" id="genBody"></div>
    <div class="gen-history" id="genHistory" hidden></div>
  </div>
</div>`;
  const mount = document.getElementById('genModalMount');
  if(mount) mount.outerHTML = html;
}
{
  const html = `<div class="modal" id="jsonModal" hidden>
  <div class="modal-box">
    <div class="modal-head">
      <strong>Импорт персонажа / монстра из JSON</strong>
      <button class="modal-close" id="jsonClose">✕</button>
    </div>
    <div class="json-import">
      <div class="json-row">
        <label class="hint" for="jsonFile">Файл .json:</label>
        <input type="file" id="jsonFile" accept=".json,application/json">
      </div>
      <textarea id="jsonText" aria-label="JSON для импорта" spellcheck="false" placeholder="…или вставьте JSON сюда"></textarea>
      <div class="json-actions">
        <button id="jsonDoImport">Импортировать</button>
        <button id="jsonFillExample">Вставить пример</button>
        <span class="hint" id="jsonStatus"></span>
      </div>
      <details class="json-help">
        <summary>Поддерживаемые форматы</summary>
        <p class="hint">Можно импортировать один объект, массив или обёртки <code>{blocks:[…]}</code>, <code>{characters:[…]}</code>, <code>{monsters:[…]}</code>. Формат определяется по полям.</p>
        <pre>{
  "type": "character",
  "name": "Арин",
  "class": "Плут", "race": "Полурослик", "level": 3,
  "hp": 24, "ac": 15, "initiative": "+3",
  "abilities": { "str": 10, "dex": 16, "con": 12, "int": 13, "wis": 11, "cha": 14 },
  "attack": "+5",
  "resources": [{ "name": "Вдохновение", "cur": 1, "max": 1 }],
  "notes": "Любит тени и золото."
}</pre>
        <pre>{
  "type": "monster",
  "name": "Гоблин",
  "cr": "1/4", "ac": 15, "hp": "7 (2d6)", "speed": "30 фт",
  "abilities": { "str": 8, "dex": 14, "con": 10, "int": 10, "wis": 8, "cha": 8 },
  "skills": "Скрытность +6", "senses": "Тёмное зрение 60 фт",
  "languages": "Общий, Гоблинский", "initiative": "+2",
  "actions": [ { "tag": "Действия", "name": "Скимитар", "text": "+4 к попаданию, 1d6+2 рубящего урона." } ]
}</pre>
        <p class="hint">Также принимается нативный блок ширмы: <code>{"type":"pc"|"mob","title","stats":[6 чисел],"props":{…},"res":[…],"text","mdata":{…}}</code>.</p>
      </details>
    </div>
  </div>
</div>`;
  const mount = document.getElementById('jsonModalMount');
  if(mount) mount.outerHTML = html;
}
{
  const html = `<div class="modal" id="encounterModal" hidden>
  <div class="modal-box modal-lg encounter-box">
    <div class="modal-head">
      <strong>Конструктор боев</strong>
      <button class="modal-close" id="encounterClose" type="button" aria-label="Закрыть">✕</button>
    </div>
    <nav class="enc-pages" aria-label="Разделы конструктора">
      <button type="button" data-enc-page="party">Партия</button>
      <button type="button" data-enc-page="list">Монстры</button>
      <button type="button" data-enc-page="review">Состав <span id="encCount" aria-live="polite">0</span></button>
    </nav>
    <div class="encounter-toolbar encounter-filters">
      <input id="encounterSearch" type="search" placeholder="Поиск монстра…" aria-label="Поиск монстра">
      <select id="encounterCr" aria-label="Фильтр по CR">
        <option value="all">Все CR</option>
        <option value="0">CR 0</option>
        <option value="1/8">CR 1/8</option>
        <option value="1/4">CR 1/4</option>
        <option value="1/2">CR 1/2</option>
        <option value="1-4">CR 1–4</option>
        <option value="5-10">CR 5–10</option>
        <option value="11+">CR 11+</option>
      </select>
      <select id="encTerrain" aria-label="Местность сражения">
        <option value="all">Любая местность</option>
        <option value="Лес">Лес</option>
        <option value="Луга">Луга</option>
        <option value="Холмы">Холмы</option>
        <option value="Горы">Горы</option>
        <option value="Пустыня">Пустыня</option>
        <option value="Болото">Болото</option>
        <option value="Побережье">Побережье</option>
        <option value="Под водой">Под водой</option>
        <option value="Подземье">Подземье</option>
        <option value="Арктика">Арктика</option>
        <option value="Город">Город</option>
        <option value="any-plan">Иные планы</option>
      </select>
    </div>
    <div class="encounter-toolbar encounter-party">
      <label>Уровень <select id="encLevel"></select></label>
      <label>Игроков <select id="encSize"></select></label>
      <label>Редакция <select id="encEdition" title="Редакция правил расчёта сложности"><option value="2024" selected>2024</option><option value="2014">2014</option></select></label>
      <label>Сложность <select id="encDiff"><option value="low">Низкая</option><option value="moderate" selected>Умеренная</option><option value="high">Высокая</option></select></label>
      <span id="encBudget" class="encounter-budget"></span>
      <button id="encAuto" type="button" class="btn-primary">Подобрать</button>
    </div>
    <div class="enc-meter" id="encMeter" hidden><span id="encMeterFill"></span></div>
    <div id="encPartyAnalysis" class="party-an"></div>
    <div class="encounter-toolbar encounter-saved-row">
      <select id="encSaved" aria-label="Сохранённые встречи"><option value="">Сохранённые встречи…</option></select>
      <button id="encSave" type="button" title="Сохранить текущий состав">Сохранить</button>
      <button id="encDel" type="button" title="Удалить выбранную встречу" aria-label="Удалить выбранную встречу">✕</button>
      <span id="encSavedHint" class="hint"></span>
    </div>
    <div class="encounter-grid">
      <div id="encounterList" class="encounter-list"></div>
      <div class="encounter-picked">
        <div id="encounterPicked" class="encounter-picked-list"></div>
        <div id="encounterTotal" class="encounter-total"></div>
      </div>
    </div>
    <div class="encounter-actions">
      <button id="encounterToBattle" type="button" class="btn-primary">Добавить в бой</button>
      <span id="encounterHint" class="hint"></span>
    </div>
  </div>
</div>`;
  const mount = document.getElementById('encounterModalMount');
  if(mount) mount.outerHTML = html;
}
