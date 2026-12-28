/* ═══ Ленивая загрузка конструктора монстров ═══ */
(function(){
  const SRC = 'js/app/ui/27-mob-builder.js';
  const MODAL_HTML = `<div class="modal" id="mobBuilderModal" hidden>
  <div class="modal-box mob-builder-box">
    <div class="modal-head">
      <strong><span class="gi" data-gi="monsters"></span> <span id="mobBuilderTitle">Конструктор монстров</span></strong>
      <button class="modal-close" id="mobBuilderClose" type="button" aria-label="Закрыть">✕</button>
    </div>
    <div class="mb-body" id="mbBody">
      <div class="mb-form">
        <section class="mb-section">
          <h3>Основное</h3>
          <div class="mb-grid mb-grid-2">
            <label class="mb-field mb-span"><span>Название</span><input id="mbName" type="text" maxlength="80" placeholder="Например, Гоблин-вожак" autocomplete="off"></label>
            <label class="mb-field mb-span"><span>Тип, размер и мировоззрение</span><input id="mbType" type="text" maxlength="160" placeholder="Средний гуманоид (гоблиноид), нейтрально-злой" autocomplete="off"></label>
            <label class="mb-field"><span>Опасность (CR)</span><select id="mbCr"></select></label>
            <div class="mb-field"><span>Опыт и бонус мастерства</span><div class="mb-cr-info" id="mbCrInfo">CR 0 · 10 XP · БМ +2</div></div>
          </div>
        </section>

        <section class="mb-section">
          <h3>Защита и движение</h3>
          <div class="mb-grid mb-grid-2">
            <label class="mb-field"><span>КД</span><input id="mbAc" type="text" maxlength="80" placeholder="15 (кожаный доспех, щит)" autocomplete="off"></label>
            <label class="mb-field"><span>Скорость</span><input id="mbSp" type="text" maxlength="80" placeholder="30 фт, лазание 30 фт" autocomplete="off"></label>
            <label class="mb-field"><span>Хиты (среднее)</span><input id="mbHp" type="number" min="1" max="9999" placeholder="22"></label>
            <label class="mb-field"><span>Кости хитов</span>
              <div class="mb-inline"><input id="mbHpDice" type="text" maxlength="60" placeholder="4d8 + 4" autocomplete="off"><button type="button" id="mbHpCalc" title="Посчитать среднее по костям и модификатору">Среднее</button></div>
            </label>
            <label class="mb-field mb-span"><span>Инициатива</span><input id="mbInit" type="text" maxlength="40" placeholder="+1 (11)" autocomplete="off"><small class="hint">Рассчитывается по Ловкости; можно вписать своё значение.</small></label>
          </div>
        </section>

        <section class="mb-section">
          <h3>Характеристики и спасброски</h3>
          <div class="mb-ab-grid">
            <div class="mb-ab"><div class="mb-ab-head"><span>Сила</span><b id="mbModStr">+0</b></div><input id="mbAbStr" data-ab="Str" type="number" min="1" max="30" value="10" aria-label="Сила"><label class="mb-save-row"><input type="checkbox" id="mbSaveStr"> спас <b id="mbSaveValStr">+0</b></label></div>
            <div class="mb-ab"><div class="mb-ab-head"><span>Ловкость</span><b id="mbModDex">+0</b></div><input id="mbAbDex" data-ab="Dex" type="number" min="1" max="30" value="10" aria-label="Ловкость"><label class="mb-save-row"><input type="checkbox" id="mbSaveDex"> спас <b id="mbSaveValDex">+0</b></label></div>
            <div class="mb-ab"><div class="mb-ab-head"><span>Телосложение</span><b id="mbModCon">+0</b></div><input id="mbAbCon" data-ab="Con" type="number" min="1" max="30" value="10" aria-label="Телосложение"><label class="mb-save-row"><input type="checkbox" id="mbSaveCon"> спас <b id="mbSaveValCon">+0</b></label></div>
            <div class="mb-ab"><div class="mb-ab-head"><span>Интеллект</span><b id="mbModInt">+0</b></div><input id="mbAbInt" data-ab="Int" type="number" min="1" max="30" value="10" aria-label="Интеллект"><label class="mb-save-row"><input type="checkbox" id="mbSaveInt"> спас <b id="mbSaveValInt">+0</b></label></div>
            <div class="mb-ab"><div class="mb-ab-head"><span>Мудрость</span><b id="mbModWis">+0</b></div><input id="mbAbWis" data-ab="Wis" type="number" min="1" max="30" value="10" aria-label="Мудрость"><label class="mb-save-row"><input type="checkbox" id="mbSaveWis"> спас <b id="mbSaveValWis">+0</b></label></div>
            <div class="mb-ab"><div class="mb-ab-head"><span>Харизма</span><b id="mbModCha">+0</b></div><input id="mbAbCha" data-ab="Cha" type="number" min="1" max="30" value="10" aria-label="Харизма"><label class="mb-save-row"><input type="checkbox" id="mbSaveCha"> спас <b id="mbSaveValCha">+0</b></label></div>
          </div>
        </section>

        <section class="mb-section">
          <h3>Навыки, чувства и защита</h3>
          <div class="mb-grid mb-grid-2">
            <label class="mb-field"><span>Навыки</span><input id="mbSkill" type="text" maxlength="240" placeholder="Скрытность +6, Внимательность +4" autocomplete="off"></label>
            <label class="mb-field"><span>Чувства</span><input id="mbSenses" type="text" maxlength="200" placeholder="Тёмное зрение 60 фт, пассивная Внимательность 12" autocomplete="off"></label>
            <label class="mb-field"><span>Языки</span><input id="mbLangs" type="text" maxlength="200" placeholder="Общий, гоблинский" autocomplete="off"></label>
            <label class="mb-field"><span>Защита и иммунитеты</span><input id="mbImm" type="text" maxlength="240" placeholder="Сопротивление яду; иммунитет к «отравлен»" autocomplete="off"></label>
          </div>
        </section>

        <section class="mb-section">
          <h3>Черты и действия</h3>
          <div class="mb-catalog">
            <label class="mb-field"><span>Черта из справочника</span><select id="mbTraitPick" data-mb-catalog="trait" aria-label="Выбрать черту из справочника"></select></label>
            <label class="mb-field"><span>Легендарное действие</span><select id="mbLegPick" data-mb-catalog="leg" aria-label="Выбрать легендарное действие"></select></label>
            <label class="mb-field"><span>Аура</span><select id="mbAuraPick" data-mb-catalog="aura" aria-label="Выбрать ауру"></select></label>
          </div>
          <div class="mb-add-acts">
            <button type="button" data-add-act="Черты">＋ Черта</button>
            <button type="button" data-add-act="Действия">＋ Действие</button>
            <button type="button" data-add-act="Бонус">＋ Бонусное</button>
            <button type="button" data-add-act="Реакция">＋ Реакция</button>
            <button type="button" data-add-act="Легендарные">＋ Легендарное</button>
            <button type="button" data-add-act="Логово">＋ Логово</button>
          </div>
          <div class="mb-acts" id="mbActs"></div>
        </section>

        <section class="mb-section">
          <h3>Заметки мастера</h3>
          <label class="mb-field"><span>Описание, тактика или зацепка</span><textarea id="mbNotes" rows="3" maxlength="3000" placeholder="Как монстр ведёт себя в бою, чем полезен, что скрывает…"></textarea></label>
        </section>
      </div>

      <aside class="mb-side">
        <div class="mb-preview-head"><span>Предпросмотр статблока</span><span class="hint">Обновляется на лету</span></div>
        <div class="mb-preview sheet" id="mbPreview"></div>
      </aside>
    </div>
    <div class="mb-actions">
      <label class="mb-check"><input type="checkbox" id="mbToBestiary" checked> В мой бестиарий</label>
      <button type="button" id="mbRandom" title="Сгенерировать случайного монстра для выбранной опасности (CR)">🎲 Случайный монстр</button>
      <button type="button" class="btn-primary" id="mbSave">Создать карточку</button>
      <button type="button" id="mbCancel">Отмена</button>
      <span class="hint">Монстр появится на «Ширме» и будет доступен в бою и на карте.</span>
    </div>
  </div>
</div>`;
  let loading = null;

  const mount = document.getElementById('mobBuilderModalMount');
  if(mount) mount.outerHTML = MODAL_HTML;

  function isLoaded(){
    return typeof window.openMonsterBuilder === 'function' && window.openMonsterBuilder !== facade;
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
        reject(new Error('не удалось загрузить конструктор монстров'));
      };
      document.head.appendChild(script);
    });
    return loading;
  }
  function facade(opts){
    load().then(() => {
      const open = window.openMonsterBuilder;
      if(typeof open === 'function' && open !== facade) open(opts);
      else if(typeof toast === 'function') toast('Не удалось загрузить конструктор монстров');
    }).catch(() => {
      if(typeof toast === 'function') toast('Не удалось загрузить конструктор монстров');
    });
  }

  window.openMonsterBuilder = facade;
  window.ShiraMobBuilder = { open: facade };
  document.addEventListener('click', e => {
    const t = e.target;
    if(!t || !t.closest || isLoaded()) return;
    const btn = t.closest('#mobBuilderTop, #mobBuilderOpen');
    if(!btn) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if(btn.id === 'mobBuilderOpen'){
      const pm = document.getElementById('mobPresetModal');
      if(pm && typeof closeModal === 'function') closeModal(pm);
    }
    facade({ anchor: btn });
  }, true);
})();
