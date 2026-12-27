/* ── Отмена и повтор действий на карте ── */
let mapUndoStack = [], mapRedoStack = [], mapLastFull = null, mapUndoBypass = false;
const MAP_UNDO_MAX = 30;
function mapStableJson(json){
  try{
    const arr = JSON.parse(json);
    if(Array.isArray(arr)) arr.forEach(m=>{ delete m.zoom; delete m.userZoom; delete m.scrollX; delete m.scrollY; });
    return JSON.stringify(arr);
  }catch(e){ return json; }
}
function updateMapUndoButtons(){
  const u = document.getElementById('mapUndo'), r = document.getElementById('mapRedo');
  if(u) u.disabled = !mapUndoStack.length;
  if(r) r.disabled = !mapRedoStack.length;
}
function mapUndoObserve(){
  if(mapUndoBypass) return;
  let cur; try{ cur = JSON.stringify(maps); }catch(e){ return; }
  if(mapLastFull === null){ mapLastFull = cur; updateMapUndoButtons(); return; }
  if(mapStableJson(cur) !== mapStableJson(mapLastFull)){
    mapUndoStack.push(mapLastFull);
    while(mapUndoStack.length > MAP_UNDO_MAX) mapUndoStack.shift();
    mapRedoStack.length = 0;
  }
  mapLastFull = cur;
  updateMapUndoButtons();
}
function mapApplySnapshot(json){
  let arr; try{ arr = JSON.parse(json); }catch(e){ return false; }
  if(!Array.isArray(arr)) return false;
  maps = arr;
  if(!maps.some(m=> m.id === activeMapId)) activeMapId = maps[0] ? maps[0].id : null;
  mapUndoBypass = true;
  try{ saveMap(); } finally { mapUndoBypass = false; }
  mapLastFull = JSON.stringify(maps);
  if(typeof selectedMarkerId !== 'undefined') selectedMarkerId = null;
  if(typeof selectedPropId !== 'undefined') selectedPropId = null;
  if(typeof rulerPts !== 'undefined') rulerPts = [];
  renderMap();
  updateMapUndoButtons();
  return true;
}
function mapUndoStep(){
  if(!mapUndoStack.length){ toast('Нечего отменять на карте'); return; }
  mapRedoStack.push(JSON.stringify(maps));
  const prev = mapUndoStack.pop();
  mapApplySnapshot(prev);
  toast('Действие на карте отменено');
}
function mapRedoStep(){
  if(!mapRedoStack.length) return;
  mapUndoStack.push(JSON.stringify(maps));
  const next = mapRedoStack.pop();
  mapApplySnapshot(next);
  toast('Действие повторено');
}
function initMapUndo(){
  mapLastFull = JSON.stringify(maps);
  const u = document.getElementById('mapUndo'), r = document.getElementById('mapRedo');
  if(u) u.addEventListener('click', mapUndoStep);
  if(r) r.addEventListener('click', mapRedoStep);
  document.addEventListener('keydown', e=>{
    if(typeof currentTab === 'undefined' || currentTab !== 'map') return;
    if(!(e.ctrlKey || e.metaKey)) return;
    const k = String(e.key || '').toLowerCase();
    if(e.shiftKey && k === 'z'){ e.preventDefault(); mapRedoStep(); return; }
    if(k === 'y'){ e.preventDefault(); mapRedoStep(); }
  });
  updateMapUndoButtons();
}
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', initMapUndo, { once:true });
} else {
  initMapUndo();
}

export { mapUndoObserve, mapUndoStep, updateMapUndoButtons };
