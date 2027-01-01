/* ═══ Ленивая загрузка конструктора персонажей ═══ */
(function(){
  const SRC = 'js/app/ui/27-character.js';
  const MODAL_HTML = `<div class="modal" id="characterModal" hidden>
  <div class="modal-box char-modal-box">
    <div class="modal-head">
      <strong>Новый персонаж — билдер D&amp;D 5.5</strong>
      <button class="modal-close" id="characterClose" type="button" aria-label="Закрыть">✕</button>
    </div>
    <div class="char-builder">
      <div class="char-name-row">
        <label class="char-field char-wide"><span>Имя</span><input id="charName" maxlength="60" placeholder="Имя героя"></label>
        <button type="button" id="charRandomName" class="char-mini-btn" title="Случайное имя по культуре вида">🎲 Имя</button>
        <button type="button" id="charRandom" class="char-mini-btn char-random-btn" title="Случайный герой: вид, предыстория, класс и характеристики">🎲 Случайный герой</button>
      </div>
      <div class="char-grid">
        <label class="char-field"><span>Вид</span><select id="charSpecies"></select></label>
        <label class="char-field"><span>Предыстория</span><select id="charBackground"></select></label>
        <label class="char-field"><span>Класс</span><select id="charClass"></select></label>
        <label class="char-field"><span>Уровень</span><select id="charLevel"></select></label>
      </div>
      <div class="char-row-2 char-extra-row">
        <label class="char-field"><span>Источник данных</span><select id="charSource">
          <option value="srd">SRD 5.2.1 (рус.)</option>
          <option value="xphb">5e.tools — PHB 2024 / EFA (рус.)</option>
        </select></label>
        <label class="char-field"><span>Подкласс</span><select id="charSubclass"></select></label>
      </div>
      <div class="char-multi">
        <div class="char-multi-head">
          <span class="char-loadout-title">Мультиклассирование</span>
          <span class="hint" id="charMultiHint"></span>
        </div>
        <div class="char-multi-list" id="charMultiList"></div>
        <div class="char-row-2">
          <button type="button" id="charMultiAdd" class="char-mini-btn">＋ Добавить класс</button>
        </div>
      </div>
      <div class="char-grid char-grid-3 char-extra-row">
        <label class="char-field"><span>Игрок</span><input id="charPlayer" maxlength="60" placeholder="Имя игрока"></label>
        <label class="char-field"><span>Мировоззрение</span><input id="charAlign" maxlength="40" placeholder="Например, нейтрально-добрый"></label>
        <label class="char-field"><span>Опыт</span><input id="charXp" maxlength="20" placeholder="0"></label>
      </div>
      <div class="char-grid char-grid-3">
        <label class="char-field"><span>Характеристики</span><select id="charMethod">
          <option value="standard">Стандартный набор (15…8)</option>
          <option value="roll">Случайный бросок 4к6</option>
          <option value="pointbuy">Покупка очков (27)</option>
          <option value="manual">Вручную</option>
        </select></label>
        <label class="char-field"><span>Бонус предыстории +2</span><select id="charBonus2" aria-label="Бонус +2 к характеристике"></select></label>
        <label class="char-field"><span>Бонус предыстории +1</span><select id="charBonus1" aria-label="Бонус +1 к характеристике"></select></label>
      </div>
      <div class="char-abil-grid">
        <label class="char-abil"><span>Сила <i data-mod="str"></i></span><input type="number" id="charStr" data-abil="str" min="8" max="18" value="8"></label>
        <label class="char-abil"><span>Ловкость <i data-mod="dex"></i></span><input type="number" id="charDex" data-abil="dex" min="8" max="18" value="8"></label>
        <label class="char-abil"><span>Телосложение <i data-mod="con"></i></span><input type="number" id="charCon" data-abil="con" min="8" max="18" value="8"></label>
        <label class="char-abil"><span>Интеллект <i data-mod="int"></i></span><input type="number" id="charInt" data-abil="int" min="8" max="18" value="8"></label>
        <label class="char-abil"><span>Мудрость <i data-mod="wis"></i></span><input type="number" id="charWis" data-abil="wis" min="8" max="18" value="8"></label>
        <label class="char-abil"><span>Харизма <i data-mod="cha"></i></span><input type="number" id="charCha" data-abil="cha" min="8" max="18" value="8"></label>
      </div>
      <div class="char-row-2">
        <label class="char-field"><span>Доспех</span><select id="charArmor">
          <option value="none">Без брони (10 + Лов)</option>
          <option value="light">Лёгкий (11 + Лов)</option>
          <option value="medium">Средний (12 + Лов, макс 2)</option>
          <option value="heavy">Тяжёлый (16)</option>
        </select></label>
        <label class="char-shield-check"><input type="checkbox" id="charShield"> Щит (+2 КД)</label>
        <button type="button" id="charRollStats" class="char-mini-btn" title="Бросить характеристики 4к6 (лучшие три из четырёх)">🎲 Перебросить характеристики</button>
        <span class="char-points" id="charPoints" hidden></span>
      </div>
      <div class="char-loadout">
        <div class="char-loadout-head">Оружие, заклинания и снаряжение</div>
        <div class="char-loadout-grid">
          <div class="char-loadout-col">
            <div class="char-loadout-title">Оружие</div>
            <div class="char-pick-list" id="charWeapons"></div>
          </div>
          <div class="char-loadout-col">
            <div class="char-loadout-title">Снаряжение и мелочи</div>
            <input id="charGearSearch" class="char-pick-search" aria-label="Поиск снаряжения" maxlength="60" placeholder="Поиск снаряжения">
            <div class="char-pick-list" id="charGear"></div>
            <input id="charGearExtra" class="char-pick-search" aria-label="Своё снаряжение через запятую" maxlength="160" placeholder="Своё снаряжение через запятую">
          </div>
        </div>
        <div class="char-loadout-col">
          <div class="char-loadout-title">Заклинания</div>
          <div class="char-spell-filters">
            <select id="charSpellScope" aria-label="Область заклинаний">
              <option value="class">Только класса</option>
              <option value="all">Все заклинания</option>
            </select>
            <select id="charSpellLevel" aria-label="Уровень заклинания">
              <option value="">Все уровни</option>
              <option value="0">Заговоры</option>
              <option value="1">1-й круг</option>
              <option value="2">2-й круг</option>
              <option value="3">3-й круг</option>
              <option value="4">4-й круг</option>
              <option value="5">5-й круг</option>
              <option value="6">6-й круг</option>
              <option value="7">7-й круг</option>
              <option value="8">8-й круг</option>
              <option value="9">9-й круг</option>
            </select>
            <input id="charSpellSearch" class="char-pick-search" aria-label="Поиск заклинания" maxlength="60" placeholder="Поиск заклинания">
          </div>
          <div class="char-pick-list char-pick-list-spells" id="charSpells"></div>
          <div class="char-spell-hint hint" id="charSpellHint"></div>
        </div>
      </div>
      <div class="char-preview" id="charPreview"></div>
      <div class="char-levels" id="charLevels"></div>
      <div class="char-actions">
        <button type="button" id="charCreate" class="btn-primary">Создать карточку</button>
        <button type="button" id="charExportPdf">Лист персонажа (PDF)</button>
        <button type="button" id="charBlank">Пустая карточка</button>
        <span class="hint" id="charHint">Классический лист D&amp;D (A4): печать или сохранение в PDF.</span>
      </div>
    </div>
  </div>
</div>`;
  let loading = null;

  const mount = document.getElementById('characterModalMount');
  if(mount) mount.outerHTML = MODAL_HTML;

  function isLoaded(){
    return typeof window.openCharacterBuilder === 'function' && window.openCharacterBuilder !== facade;
  }
  function load(){
    if(isLoaded()) return Promise.resolve();
    if(loading) return loading;
    if(window.__SHIRMA_LAZY_LOAD && window.__SHIRMA_LAZY_LOAD(SRC)) return Promise.resolve();
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.type = 'module';
      const av = document.getElementById('appVersion');
      const fallbackVer = (av && av.textContent && av.textContent.trim()) || '0';
      script.src = SRC + '?v=' + (typeof DATA_VER !== 'undefined' ? DATA_VER : (window.DATA_VER || fallbackVer));
      script.onload = () => resolve();
      script.onerror = () => {
        loading = null;
        reject(new Error('не удалось загрузить конструктор персонажа'));
      };
      document.head.appendChild(script);
    });
    return loading;
  }
  function facade(){
    load().then(() => {
      const open = window.openCharacterBuilder;
      if(typeof open === 'function' && open !== facade) open();
      else if(typeof toast === 'function') toast('Не удалось загрузить конструктор персонажа');
    }).catch(() => {
      if(typeof toast === 'function') toast('Не удалось загрузить конструктор персонажа');
    });
  }

  window.openCharacterBuilder = facade;
  window.ShiraLazyCharacter = { load, open: facade };
  document.addEventListener('click', e => {
    const t = e.target;
    if(!t || !t.closest || isLoaded()) return;
    const btn = t.closest('#addPcTop, #addPc');
    if(!btn) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    facade();
  }, true);
})();
