/* Точка старта: загрузка данных, медиа, вкладок и биндингов. */
(function(){
  function loadBlocks(){
    const r = ShiraBootData.loadBlocks({
      readBlocks, samples:SAMPLES, makeBlock, sanitizeRes, ensureBgProp
    });
    blocks = r.blocks;
    collapsed = r.collapsed;
    if(r.ok && typeof markSchemaVersion === 'function') markSchemaVersion();
    if(r.bgChanged) persistBlocks();
  }

  function migrateMedia(){
    return ShiraBootData.migrateMedia({
      blocks, maps, mediaCache, idbPut, loadAllMedia, persistBlocks, saveMap
    });
  }

  function start(){
    initCanvasEvents();
    loadBlocks();
    loadMap();
    migrateMedia()
      .catch(() => {})
      .then(() => { render(); renderMap(); });
    let savedTab = window.ShiraStore.text(KEYS.tab, 'home');
    if(typeof TAB_ORDER === 'undefined' || !TAB_ORDER.includes(savedTab)) savedTab = 'home';
    bindBattle();
    bindBattleKeyboard();
    showTab(savedTab);
    hydrateIcons();
  }

  function boot(){
    if(document.readyState === 'loading'){
      document.addEventListener('DOMContentLoaded', start, { once:true });
    } else {
      start();
    }
  }

  window.AppBoot = { start, loadBlocks };
  boot();
})();
