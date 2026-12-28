/* ═══ Ленивая загрузка печатных мелочей ═══ */
(function(){
  const MODAL_HTML = `<div class="modal" id="printKitModal" hidden>
  <div class="modal-box printkit-box">
    <div class="modal-head">
      <strong id="printKitTitle">Печатные мелочи</strong>
      <button class="modal-close" id="printKitClose" type="button" aria-label="Закрыть">✕</button>
    </div>
    <div class="pk-tabs" role="tablist" aria-label="Что печатаем">
      <button type="button" role="tab" data-pk-tab="party" aria-selected="true">Партия</button>
      <button type="button" role="tab" data-pk-tab="init" aria-selected="false">Инициатива</button>
      <button type="button" role="tab" data-pk-tab="npc" aria-selected="false">НПС</button>
      <button type="button" role="tab" data-pk-tab="items" aria-selected="false">Предметы</button>
      <button type="button" role="tab" data-pk-tab="states" aria-selected="false">Состояния</button>
    </div>
    <div class="pk-body">
      <section class="pk-pane" data-pk-pane="party">
        <p class="hint">КД, хиты, инициатива, спасброски, пассивные Внимательность, Анализ и Проницательность. Одна карточка на героя.</p>
        <div class="pk-toolbar">
          <button type="button" data-pk-all="party">Выбрать всех</button>
          <span class="hint" id="pkPartyCount"></span>
        </div>
        <div class="pk-list" id="pkPartyList"></div>
      </section>
      <section class="pk-pane" data-pk-pane="init" hidden>
        <p class="hint">Палатки со сгибом: номер, имя и поля для инициативы, КД, хитов и состояний. Если бой пуст, берутся персонажи с ширмы.</p>
        <div class="pk-toolbar">
          <button type="button" data-pk-all="init">Выбрать всех</button>
          <label class="pk-check"><input type="checkbox" id="pkInitStats" checked> Заполнять КД и ХП</label>
          <label class="pk-check">Пустых палаток
            <select id="pkInitBlank" aria-label="Сколько пустых палаток добавить">
              <option value="0">0</option>
              <option value="2">2</option>
              <option value="4" selected>4</option>
              <option value="6">6</option>
              <option value="8">8</option>
            </select>
          </label>
          <span class="hint" id="pkInitCount"></span>
        </div>
        <div class="pk-list" id="pkInitList"></div>
      </section>
      <section class="pk-pane" data-pk-pane="npc" hidden>
        <p class="hint">Палатки для имён НПС из заметок. На сгибе — имя, ниже первая строка описания.</p>
        <div class="pk-toolbar">
          <button type="button" data-pk-all="npc">Выбрать всех</button>
          <span class="hint" id="pkNpcCount"></span>
        </div>
        <div class="pk-list" id="pkNpcList"></div>
      </section>
      <section class="pk-pane" data-pk-pane="items" hidden>
        <p class="hint">Карточки магических предметов SRD 5.2.1: название, редкость и краткое описание.</p>
        <div class="pk-toolbar">
          <input id="pkItemSearch" type="search" placeholder="Поиск предмета…" aria-label="Поиск предмета">
          <button type="button" id="pkItemClear">Снять выбор</button>
          <span class="hint" id="pkItemCount"></span>
        </div>
        <div class="pk-list pk-items-list" id="pkItemList"></div>
      </section>
      <section class="pk-pane" data-pk-pane="states" hidden>
        <p class="hint">15 состояний D&amp;D 2024. Карточки — для стола, жетоны — на миниатюры и инициативу.</p>
        <div class="pk-toolbar">
          <label class="pk-check"><input type="checkbox" id="pkStateCards" checked> Карточки</label>
          <label class="pk-check"><input type="checkbox" id="pkStateTokens" checked> Жетоны состояний</label>
          <label class="pk-check"><input type="checkbox" id="pkInitTokens" checked> Номера 1–20</label>
          <button type="button" data-pk-all="states">Выбрать все</button>
          <span class="hint" id="pkStateCount"></span>
        </div>
        <div class="pk-list pk-cond-list" id="pkStateList"></div>
      </section>
    </div>
    <div class="pk-foot">
      <span class="hint" id="pkHint"></span>
      <button type="button" id="pkPrint">Печать / PDF</button>
    </div>
  </div>
</div>`;
  const mount = document.getElementById('printKitModalMount');
  if(mount) mount.outerHTML = MODAL_HTML;
  let loading = null;

  function load(){
    if(window.openPrintKit) return Promise.resolve(window.openPrintKit);
    if(loading) return loading;
    if(window.__SHIRMA_LAZY_LOAD && window.__SHIRMA_LAZY_LOAD('js/app/ui/34-print-kit.js')) return Promise.resolve(window.openPrintKit);
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.type = 'module';
      const av = document.getElementById('appVersion');
      const fallbackVer = (av && av.textContent && av.textContent.trim()) || '0';
      script.src = 'js/app/ui/34-print-kit.js?v=' + (typeof DATA_VER !== 'undefined' ? DATA_VER : (window.DATA_VER || fallbackVer));
      script.onload = () => resolve(window.openPrintKit);
      script.onerror = () => {
        loading = null;
        reject(new Error('не удалось загрузить модуль печати'));
      };
      document.head.appendChild(script);
    });
    return loading;
  }

  function open(kind){
    load().then(() => {
      if(typeof window.openPrintKit === 'function') window.openPrintKit(kind);
    }).catch(() => {
      if(typeof toast === 'function') toast('Не удалось загрузить печатные мелочи');
    });
  }

  document.addEventListener('click', e => {
    const btn = e.target && e.target.closest ? e.target.closest('#btnPrintKit, #btnPartySheet') : null;
    if(!btn || typeof window.openPrintKit === 'function') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    open(btn.id === 'btnPartySheet' ? 'party' : undefined);
  }, true);

  window.ShiraLazyPrint = { load, open };
})();
