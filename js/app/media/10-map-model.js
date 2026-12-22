/* Нормализация сохранённых карт, маркеров и штрихов. */
function normProp(p){
  return {
    id:String(p.id||('p'+Math.random().toString(36).slice(2,7))),
    file:String(p.file||''),
    x:+p.x||0, y:+p.y||0,
    w:Math.max(0.25, Math.min(4, +p.w||1)),
    rot:(((+p.rot||0)%360)+360)%360,
    flip:!!p.flip
  };
}
function normMap(m){
  return {
    id:String(m.id||('m'+Math.random().toString(36).slice(2,7))),
    name:String(m.name||'Карта').slice(0,40),
    bgKey:m.bgKey||null, bg:m.bg||null,
    baseW:Math.max(100, +m.baseW||800), baseH:Math.max(100, +m.baseH||600),
    zoom: (+m.zoom>0? +m.zoom : 1),
    userZoom: Math.min(6, Math.max(0.4, +m.userZoom || 1)),
    scrollX:+m.scrollX||0, scrollY:+m.scrollY||0,
    shape: m.shape==='square'? 'square' : 'hex',
    auto: !!m.auto,
    snap: !!m.snap,
    cellPx: Math.max(12, Math.min(160, +m.cellPx || 34.641)),
    cellOffX: Math.max(-240, Math.min(240, +m.cellOffX || 0)),
    cellOffY: Math.max(-240, Math.min(240, +m.cellOffY || 0)),
    feetPerCell: Math.max(1, Math.min(60, +m.feetPerCell || 5)),
    fogOn: !!m.fogOn,
    fogSoft: !!m.fogSoft,
    fog: Array.isArray(m.fog)? m.fog.map(s=>({ mode: s.mode==='hide'?'hide':'reveal',
      type: s.type==='fill'? 'fill' : 'stroke',
      width: Math.max(0, +s.width||60), pts: Array.isArray(s.pts)? s.pts.map(p=>[+p[0],+p[1]]) : [] })) : [],
    zones: Array.isArray(m.zones)? m.zones.map(z=>({ id:String(z.id||('z'+Math.random().toString(36).slice(2,7))),
      type: ['circle','cone','line','cube','difficult','cover'].includes(z.type)? z.type : 'circle',
      x:+z.x||0, y:+z.y||0, r:Math.max(8, +z.r||60), rot:+z.rot||0,
      feet: Math.max(5, Math.min(240, Math.round((+z.feet || 20) / 5) * 5)),
      color: z.color||'#c0564f' })) : [],
    markers: Array.isArray(m.markers)? m.markers.map(normMarker) : [],
    draw: Array.isArray(m.draw)? m.draw.map(normStroke) : [],
    props: Array.isArray(m.props)? m.props.map(normProp) : []
  };
}
function normMarker(t){
  const num = v => (v===undefined||v===null||v==='')? null : Math.max(0, Math.round(+v));
  return { id:String(t.id||('k'+Math.random().toString(36).slice(2,7))),
    x:+t.x||0, y:+t.y||0, label:String(t.label||'Маркер').slice(0,40), color:t.color||'#7fb3e6',
    kind: (t.kind==='pc'||t.kind==='mob')? t.kind : 'marker',
    size: (+t.size===2? 2 : 1),
    rot: (+t.rot===45? 45 : 0),
    hp: num(t.hp), hpMax: num(t.hpMax),
    ac: (t.ac===undefined||t.ac===null||t.ac==='')? '' : String(t.ac).slice(0,6),
    conds: Array.isArray(t.conds)? t.conds.filter(c=>typeof c==='string').slice(0,8) : [],
    hidden: !!t.hidden,
    blockId: t.blockId||null, bestId: t.bestId||null };
}
function normStroke(s){
  const base={ color:s.color||'#c9a227', width:+s.width||2, wall:!!s.wall, rot:+s.rot||0 };
  if(s.type==='rect' || s.type==='ellipse' || s.type==='corridor'){
    return Object.assign(base, { type:s.type,
      x:Math.max(0,+s.x||0), y:Math.max(0,+s.y||0),
      w:Math.max(1,+s.w||1), h:Math.max(1,+s.h||1) });
  }
  if(s.type==='cpath'){
    return Object.assign(base, { type:'cpath', w:Math.max(2,+s.w||20),
      pts: Array.isArray(s.pts)? s.pts.map(p=>[+p[0],+p[1]]) : [] });
  }
  if(s.type==='poly'){
    return Object.assign(base, { type:'poly',
      pts: Array.isArray(s.pts)? s.pts.map(p=>[+p[0],+p[1]]) : [] });
  }
  return Object.assign(base, { pts: Array.isArray(s.pts)? s.pts.map(p=>[+p[0],+p[1]]) : [] });
}

export { normProp, normMap, normMarker, normStroke };
