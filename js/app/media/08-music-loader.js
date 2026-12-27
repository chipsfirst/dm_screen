/* ═══ Ленивая загрузка музыки ═══ */
(function(){
  const av = document.getElementById('appVersion');
  const fallbackVer = (av && av.textContent && av.textContent.trim()) || '0';
  const SRC = 'js/app/media/09-music.js?v=' + (typeof DATA_VER !== 'undefined' ? DATA_VER : (window.DATA_VER || fallbackVer));
  let loading = null;
  function ensure(){
    if(typeof window.musicInit === 'function') return Promise.resolve();
    if(loading) return loading;
    if(window.__SHIRMA_LAZY_LOAD && window.__SHIRMA_LAZY_LOAD('js/app/media/09-music.js')){
      try{ if(typeof window.musicInit === 'function') window.musicInit(); }catch(e){}
      return Promise.resolve();
    }
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.type = 'module';
      script.src = SRC;
      script.onload = () => {
        try{ if(typeof window.musicInit === 'function') window.musicInit(); }catch(e){}
        resolve();
      };
      script.onerror = () => { loading = null; reject(new Error('не удалось загрузить музыку')); };
      document.head.appendChild(script);
    });
    loading.catch(() => {});
    return loading;
  }
  window.ShiraMusic = { ensure };
  const open = () => ensure().catch(() => {
    if(typeof toast === 'function') toast('Не удалось загрузить музыку');
  });
  document.addEventListener('click', e => {
    const t = e.target;
    if(!t || !t.closest || typeof window.musicInit === 'function') return;
    if(t.closest('[data-tab="music"]') || t.closest('#view-music') ||
       t.closest('#mbPlay,#mbPrev,#mbNext,#mbMute,#mbTitle,#mbVol')) open();
  }, true);
})();
