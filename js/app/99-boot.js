import { loadBlocks, migrateMedia } from './core/05-boot-data.js';
import { markSchemaVersion } from './core/04-schema.js';
import { readBlocks, makeBlock, sanitizeRes, persistBlocks, mediaCache, idbPut, loadAllMedia, hydrateIcons } from './core/01-state.js';
import { render } from './ui/02-render.js';
import { initCanvasEvents } from './ui/03-ui.js';
import { ensureBgProp } from './data/08-content-srd.js';
import { showTab, TAB_ORDER } from './data/08-content.js';
import { loadMap, saveMap, renderMap } from './media/10-map.js';
import { bindBattle, bindBattleKeyboard } from './pages/13-battle-ui.js';
import { ShiraStore } from './core/00-storage.js';
/* Точка старта: загрузка данных, медиа, вкладок и биндингов. */
(function(){
  function applyBlocks(){
    const r = loadBlocks({
      readBlocks, samples:SAMPLES, makeBlock, sanitizeRes, ensureBgProp
    });
    blocks = r.blocks;
    collapsed = r.collapsed;
    if(r.ok && typeof markSchemaVersion === 'function') markSchemaVersion();
    if(r.bgChanged) persistBlocks();
  }

  function applyMedia(){
    return migrateMedia({
      blocks, maps, mediaCache, idbPut, loadAllMedia, persistBlocks, saveMap
    });
  }

  function start(){
    initCanvasEvents();
    applyBlocks();
    loadMap();
    applyMedia()
      .catch(() => {})
      .then(() => { render(); renderMap(); });
    let savedTab = ShiraStore.text(KEYS.tab, 'home');
    if(!TAB_ORDER.includes(savedTab)) savedTab = 'home';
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
