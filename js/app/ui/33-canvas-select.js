/* ═══ Свободный холст: выделение карточек рамкой ═══ */
const CanvasSelect = (() => {
  function create(ctx){
    const { canvas, selected, getZoom } = ctx;

    function applySelection(){
      canvas.querySelectorAll('.canvas-free-wrap').forEach(w=>{
        const el = w.querySelector('.block[data-id]');
        w.classList.toggle('selected', !!(el && selected.has(el.dataset.id)));
      });
      const bar=document.getElementById('canvasAlignBar');
      if(bar) bar.hidden = selected.size < 2;
    }
    function startMarquee(e){
      const cr=canvas.getBoundingClientRect();
      const x1=(e.clientX-cr.left)/getZoom()+canvas.scrollLeft, y1=(e.clientY-cr.top)/getZoom()+canvas.scrollTop;
      const box=document.createElement('div'); box.className='canvas-marquee';
      box.style.left=x1+'px'; box.style.top=y1+'px'; canvas.appendChild(box);
      const base=e.shiftKey ? new Set(selected) : new Set();
      if(!e.shiftKey){ selected.clear(); applySelection(); }
      const move=ev=>{
        const x2=(ev.clientX-cr.left)/getZoom()+canvas.scrollLeft, y2=(ev.clientY-cr.top)/getZoom()+canvas.scrollTop;
        const l=Math.min(x1,x2), t=Math.min(y1,y2), w=Math.abs(x2-x1), h=Math.abs(y2-y1);
        box.style.left=l+'px'; box.style.top=t+'px'; box.style.width=w+'px'; box.style.height=h+'px';
        selected.clear(); base.forEach(id=>selected.add(id));
        canvas.querySelectorAll('.canvas-free-wrap').forEach(wrap=>{
          const rx=wrap.offsetLeft, ry=wrap.offsetTop, rw=wrap.offsetWidth, rh=wrap.offsetHeight;
          if(rx < l+w && rx+rw > l && ry < t+h && ry+rh > t){
            const el=wrap.querySelector('.block[data-id]'); if(el) selected.add(el.dataset.id);
          }
        });
        applySelection();
      };
      const up=()=>{
        box.remove();
        document.removeEventListener('pointermove',move);
        document.removeEventListener('pointerup',up);
        document.removeEventListener('pointercancel',up);
      };
      document.addEventListener('pointermove',move);
      document.addEventListener('pointerup',up);
      document.addEventListener('pointercancel',up);
    }

    return { applySelection, startMarquee };
  }
  return { create };
})();

export { CanvasSelect };
