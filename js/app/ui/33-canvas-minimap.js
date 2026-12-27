/* ═══ Свободный холст: мини-карта ═══ */
const CanvasMinimap = (() => {
  function create(ctx){
    const { canvas, minimap, miniCards, miniView, isFree } = ctx;

    function drawMinimap(){
      if(!minimap) return;
      if(!isFree()){ minimap.hidden = true; return; }
      const wraps = [...canvas.querySelectorAll('.canvas-free-wrap')];
      if(!wraps.length){ minimap.hidden = true; return; }
      const sw = Math.max(1, canvas.scrollWidth), sh = Math.max(1, canvas.scrollHeight);
      if(miniCards){
        miniCards.innerHTML = wraps.map(w=>{
          const el = w.querySelector('.block[data-id]');
          const t = el ? (['pc','note','rule','mob','img'].find(k=>el.classList.contains('border-'+k)) || '') : '';
          return `<span class="cm-card${t ? ' t-'+t : ''}" style="left:${w.offsetLeft/sw*100}%;top:${w.offsetTop/sh*100}%;width:${Math.max(3,w.offsetWidth/sw*100)}%;height:${Math.max(3,w.offsetHeight/sh*100)}%"></span>`;
        }).join('');
      }
      if(miniView){
        miniView.style.left = (canvas.scrollLeft/sw*100)+'%';
        miniView.style.top = (canvas.scrollTop/sh*100)+'%';
        miniView.style.width = Math.min(100,canvas.clientWidth/sw*100)+'%';
        miniView.style.height = Math.min(100,canvas.clientHeight/sh*100)+'%';
      }
      minimap.hidden = false;
    }
    function jumpMini(e){
      if(!minimap) return;
      const r = minimap.getBoundingClientRect();
      if(!r.width || !r.height) return;
      canvas.scrollLeft = ((e.clientX-r.left)/r.width) * canvas.scrollWidth - canvas.clientWidth/2;
      canvas.scrollTop = ((e.clientY-r.top)/r.height) * canvas.scrollHeight - canvas.clientHeight/2;
      drawMinimap();
    }

    return { drawMinimap, jumpMini };
  }
  return { create };
})();

export { CanvasMinimap };
