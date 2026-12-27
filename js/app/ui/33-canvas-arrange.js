/* ═══ Свободный холст: раскладка и выравнивание карточек ═══ */
import { render } from './02-render.js';
import { toast, save, pushUndo, findBlock } from '../core/01-state.js';

const CanvasArrange = (() => {
  function create(ctx){
    const { canvas, selected, fitAll, scheduleLinks } = ctx;

    function arrangeCanvas(mode){
      const list=blocks.filter(b=>b && b.type!=='frame');
      if(!list.length) return;
      if(typeof pushUndo === 'function') pushUndo('раскладка карточек');
      const pos=(b,x,y)=>{ b.x=Math.round(x); b.y=Math.round(y); };
      if(mode==='type'){
        const groups={};
        list.forEach(b=>{ (groups[b.type]=groups[b.type]||[]).push(b); });
        let col=0;
        Object.keys(groups).forEach(k=>{
          groups[k].sort((a,b)=>String(a.title||'').localeCompare(String(b.title||''),'ru'));
          groups[k].forEach((b,i)=> pos(b,40+col*400,40+i*170));
          col++;
        });
      } else if(mode==='links'){
        const byId=new Map(list.map(b=>[b.id,b]));
        const byTitle=new Map(list.map(b=>[String(b.title||''),b]));
        const incoming=new Map(list.map(b=>[b.id,0]));
        list.forEach(b=> (b.links||[]).forEach(l=>{
          const t=byId.get(String(l))||byTitle.get(String(l));
          if(t && incoming.has(t.id)) incoming.set(t.id,incoming.get(t.id)+1);
        }));
        const roots=list.filter(b=>(incoming.get(b.id)||0)===0);
        const order=[], seen=new Set();
        const queue=roots.length?roots.slice():[list[0]];
        while(queue.length){ const b=queue.shift(); if(!b||seen.has(b.id)) continue; seen.add(b.id); order.push(b);
          (b.links||[]).forEach(l=>{ const t=byId.get(String(l))||byTitle.get(String(l)); if(t&&!seen.has(t.id)) queue.push(t); });
          list.forEach(o=>{ if(!seen.has(o.id) && (o.links||[]).some(l=>String(l)===b.id||l===b.title)) queue.push(o); });
        }
        list.forEach(b=>{ if(!seen.has(b.id)) order.push(b); });
        const depth=new Map(); roots.forEach(b=>depth.set(b.id,0));
        order.forEach(b=>{ if(!depth.has(b.id)) depth.set(b.id,0); const d=depth.get(b.id); (b.links||[]).forEach(l=>{ const t=byId.get(String(l))||byTitle.get(String(l)); if(t&&!depth.has(t.id)) depth.set(t.id,d+1); }); });
        const rows={};
        order.forEach(b=>{ const d=depth.get(b.id)||0; rows[d]=rows[d]||[]; rows[d].push(b); });
        Object.keys(rows).forEach(d=> rows[d].forEach((b,i)=> pos(b,40+(+d)*410,40+i*170)));
      } else {
        const cols=Math.max(2,Math.floor((canvas.getBoundingClientRect().width-20)/400));
        list.slice().sort((a,b)=> (a.type===b.type? String(a.title||'').localeCompare(String(b.title||''),'ru') : String(a.type).localeCompare(String(b.type)))).forEach((b,i)=>{
          pos(b,40+(i%cols)*400,40+Math.floor(i/cols)*180);
        });
      }
      save();
      render();
      setTimeout(fitAll,80);
      toast('Карточки разложены');
    }
    function alignSelected(kind){
      const items=[...selected].map(id=>{
        const b=findBlock(id); const el=canvas.querySelector('.block[data-id="'+id+'"]'); return b&&el?{b,el,wrap:el.parentElement}:null;
      }).filter(Boolean);
      if(items.length<2) return;
      if(typeof pushUndo === 'function') pushUndo('выравнивание карточек');
      const minX=Math.min(...items.map(i=>i.b.x||0)), maxX=Math.max(...items.map(i=>(i.b.x||0)+(i.b.w||i.wrap.offsetWidth)));
      const minY=Math.min(...items.map(i=>i.b.y||0)), maxY=Math.max(...items.map(i=>(i.b.y||0)+i.wrap.offsetHeight));
      items.forEach(i=>{
        if(kind==='left') i.b.x=minX;
        else if(kind==='right') i.b.x=maxX-(i.b.w||i.wrap.offsetWidth);
        else if(kind==='center') i.b.x=(minX+maxX)/2-(i.b.w||i.wrap.offsetWidth)/2;
        else if(kind==='top') i.b.y=minY;
        else if(kind==='bottom') i.b.y=maxY-i.wrap.offsetHeight;
        else if(kind==='middle') i.b.y=(minY+maxY)/2-i.wrap.offsetHeight/2;
        i.wrap.style.left=i.b.x+'px'; i.wrap.style.top=i.b.y+'px';
      });
      save(); scheduleLinks();
    }

    return { arrangeCanvas, alignSelected };
  }
  return { create };
})();

export { CanvasArrange };
