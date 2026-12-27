/* ═══ Ленивая загрузка печатных мелочей ═══ */
(function(){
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
