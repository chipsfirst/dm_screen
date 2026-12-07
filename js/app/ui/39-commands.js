/* ═══ Единый реестр команд для меню, хаба и вкладки «Ещё» ═══ */
(function(){
  const TARGETS = {
    library:'btnLibrary',
    rules:'btnRules',
    content:'btnContentPacks',
    bestiary:'btnBestiary',
    gen:'btnGen',
    tables:'btnTables',
    effects:'btnMonEffects',
    tips:'btnTips',
    shop:'btnShop',
    packs:'btnPacks',
    help:'btnHelp',
    print:'btnPrintKit',
    backup:'btnExport'
  };

  function run(name){
    const id = TARGETS[name];
    const el = id ? document.getElementById(id) : null;
    if(el){ el.click(); return true; }
    return false;
  }

  window.ShiraCommands = { run, targets:Object.assign({}, TARGETS) };
})();
