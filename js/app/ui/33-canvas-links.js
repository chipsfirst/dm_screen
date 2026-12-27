/* ═══ Свободный холст: стрелки связей и редактор подписи связи ═══ */
import { openModal, closeModal } from './06-modals.js';
import { render } from './02-render.js';
import { save } from '../core/01-state.js';

const CanvasLinks = (() => {
  function create(ctx){
    const { canvas, isFree, getZoom, applySelection, drawMinimap, linkModal, linkLabel, linkType } = ctx;
    let linkEdit = null;

    function drawLinks(){
      const svg = document.getElementById('canvasLinks');
      if(!svg || !isFree() || typeof blocks === 'undefined') return;
      const wraps = [...canvas.querySelectorAll('.canvas-free-wrap')];
      const byId = new Map();
      wraps.forEach(w=>{
        const el = w.querySelector('.block[data-id]');
        if(el) byId.set(el.dataset.id, w);
      });
      let maxX = 800, maxY = 600;
      wraps.forEach(w=>{
        maxX = Math.max(maxX, w.offsetLeft + w.offsetWidth + 200);
        maxY = Math.max(maxY, w.offsetTop + w.offsetHeight + 200);
      });
      svg.setAttribute('width', String(maxX));
      svg.setAttribute('height', String(maxY));
      svg.innerHTML = '';
      const ns = 'http://www.w3.org/2000/svg';
      const defs = document.createElementNS(ns, 'defs');
      defs.innerHTML = '<marker id="canvasArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z"/></marker>';
      svg.appendChild(defs);
      const byTitle = new Map();
      blocks.forEach(b=>{ if(b.title) byTitle.set(String(b.title), b); });
      const targetWrap = (id)=>{
        const b = blocks.find(x=>String(x.id) === String(id)) || byTitle.get(String(id));
        return b ? byId.get(String(b.id)) : null;
      };
      const seen = new Set();
      blocks.forEach(b=>{
        (Array.isArray(b.links) ? b.links : []).forEach(id=>{
          const a = byId.get(String(b.id));
          const c = targetWrap(id);
          if(!a || !c) return;
          const key = [String(b.id), String(id)].sort().join('|');
          if(seen.has(key)) return;
          seen.add(key);
          const ay = a.offsetTop + Math.min(32, a.offsetHeight / 3);
          const by = c.offsetTop + Math.min(32, c.offsetHeight / 3);
          const aright = (a.offsetLeft + a.offsetWidth / 2) <= (c.offsetLeft + c.offsetWidth / 2);
          const ax = aright ? a.offsetLeft + a.offsetWidth : a.offsetLeft;
          const bx = aright ? c.offsetLeft : c.offsetLeft + c.offsetWidth;
          const dx = Math.max(50, Math.abs(bx - ax) * 0.4);
          const path = document.createElementNS(ns, 'path');
          path.setAttribute('d', `M ${ax} ${ay} C ${ax + (aright ? dx : -dx)} ${ay}, ${bx + (aright ? -dx : dx)} ${by}, ${bx} ${by}`);
          const meta = (b.linkMeta && b.linkMeta[String(id)]) || {};
          const type = meta.type || 'link';
          path.setAttribute('marker-end', 'url(#canvasArrow)');
          path.setAttribute('data-type', type);
          path.dataset.src = String(b.id);
          path.dataset.link = String(id);
          svg.appendChild(path);
          if(meta.label){
            const tx = document.createElementNS(ns, 'text');
            tx.setAttribute('x', String((ax + bx) / 2));
            tx.setAttribute('y', String((ay + by) / 2 - 5));
            tx.setAttribute('text-anchor', 'middle');
            tx.setAttribute('class', 'canvas-link-label');
            tx.setAttribute('data-type', type);
            tx.textContent = meta.label;
            svg.appendChild(tx);
          }
        });
      });
    }
    function decoratePorts(){
      if(!isFree()) return;
      canvas.querySelectorAll('.canvas-free-wrap').forEach(w=>{
        const block = w.querySelector('.block[data-id]');
        if(!block || block.querySelector('.canvas-port')) return;
        ['in', 'out'].forEach(side=>{
          const port = document.createElement('span');
          port.className = 'canvas-port ' + side;
          port.dataset.port = side;
          port.title = side === 'out' ? 'Потяните, чтобы создать связь' : 'Входящая связь';
          block.appendChild(port);
        });
      });
      applySelection();
    }
    function addLink(sourceId, targetId){
      const b = blocks.find(x=>String(x.id) === String(sourceId));
      const t = blocks.find(x=>String(x.id) === String(targetId));
      if(!b || !t || b === t) return;
      if(!Array.isArray(b.links)) b.links = [];
      if(b.links.some(x=>String(x) === String(targetId) || x === t.title)) return;
      b.links.push(t.id);
      if(typeof save === 'function') save();
      if(typeof render === 'function') render();
    }
    function startLink(e, port){
      const block = port.closest('.block');
      const sourceId = block && block.dataset.id;
      const svg = document.getElementById('canvasLinks');
      if(!sourceId || !svg) return;
      const z = getZoom();
      const ns = 'http://www.w3.org/2000/svg';
      const temp = document.createElementNS(ns, 'path');
      temp.setAttribute('class', 'canvas-link-temp');
      svg.appendChild(temp);
      const cr = canvas.getBoundingClientRect();
      const pr = port.getBoundingClientRect();
      const x1 = (pr.left + pr.width / 2 - cr.left) / z + canvas.scrollLeft;
      const y1 = (pr.top + pr.height / 2 - cr.top) / z + canvas.scrollTop;
      const move = ev=>{
        const x2 = (ev.clientX - cr.left) / z + canvas.scrollLeft;
        const y2 = (ev.clientY - cr.top) / z + canvas.scrollTop;
        const dx = Math.max(40, Math.abs(x2 - x1) * 0.4);
        temp.setAttribute('d', `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`);
      };
      const up = ev=>{
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        temp.remove();
        const hit = document.elementFromPoint(ev.clientX, ev.clientY);
        const target = hit && hit.closest('.canvas-free-wrap');
        const targetEl = target && target.querySelector('.block[data-id]');
        if(targetEl) addLink(sourceId, targetEl.dataset.id);
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    }
    function scheduleLinks(){ decoratePorts(); drawLinks(); drawMinimap(); requestAnimationFrame(()=>{ decoratePorts(); drawLinks(); drawMinimap(); }); }

    function openLinkEditor(src, link){
      const b = blocks.find(x=>String(x.id) === String(src));
      if(!b || !linkModal) return;
      linkEdit = { b, link:String(link) };
      const meta = (b.linkMeta && b.linkMeta[String(link)]) || {};
      if(linkLabel) linkLabel.value = meta.label || '';
      if(linkType) linkType.value = meta.type || 'link';
      openModal(linkModal, document.activeElement);
    }
    function saveLinkEditor(){
      if(!linkEdit) return;
      if(!linkEdit.b.linkMeta) linkEdit.b.linkMeta = {};
      const label = linkLabel ? linkLabel.value.trim().slice(0,48) : '';
      const type = linkType ? linkType.value : 'link';
      if(label || type !== 'link') linkEdit.b.linkMeta[linkEdit.link] = { label, type };
      else delete linkEdit.b.linkMeta[linkEdit.link];
      if(typeof save === 'function') save();
      closeModal(linkModal);
      render();
    }
    function deleteLinkEditor(){
      if(!linkEdit) return;
      linkEdit.b.links = (linkEdit.b.links || []).filter(x=>String(x) !== linkEdit.link);
      if(linkEdit.b.linkMeta) delete linkEdit.b.linkMeta[linkEdit.link];
      if(typeof save === 'function') save();
      closeModal(linkModal);
      render();
    }

    return { drawLinks, decoratePorts, addLink, startLink, scheduleLinks, openLinkEditor, saveLinkEditor, deleteLinkEditor };
  }
  return { create };
})();

export { CanvasLinks };
