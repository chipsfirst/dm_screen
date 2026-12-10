/* Доступ к состоянию карт и точка перерисовки.
   Разрывает циклические связи: модули карт не импортируют 10-map.js,
   а просят перерисовку через requestRender(). */
import { ShiraStore } from '../core/00-storage.js';

const STORE_MAP = KEYS.map;
export const MAP_KEY = STORE_MAP;
const MAP_MAX_BYTES = 8*1024*1024;
const MAP_ALLOWED = ['image/png','image/jpeg','image/webp'];

let renderer = null;
let undoObserver = null;

export function setMapRenderer(fn){ renderer = typeof fn === 'function' ? fn : null; }
export function requestRender(){ if(renderer){ try{ renderer(); }catch(e){} } }
export function setMapUndoObserver(fn){ undoObserver = typeof fn === 'function' ? fn : null; }

export function curMap(){ return maps.find(m=>m.id===activeMapId) || null; }

export function saveMap(){
  if(undoObserver){ try{ undoObserver(); }catch(e){} }
  try{ ShiraStore.setText(STORE_MAP, JSON.stringify(maps)); }catch(e){}
}

/* Размер видимой области под карту (с учётом отступов .map-canvas) */
export function mapViewportSize(){
  const mc=document.getElementById('mapCanvas');
  const pad=24;
  const w=Math.max(320, (mc && mc.clientWidth ? mc.clientWidth : window.innerWidth) - pad);
  const h=Math.max(240, (mc && mc.clientHeight ? mc.clientHeight : window.innerHeight-140) - pad);
  return { w:Math.round(w), h:Math.round(h) };
}

/* Карта по умолчанию: квадратная сетка на всё доступное пространство */
export function defaultScreenMap(name){
  const v=mapViewportSize();
  return { id:'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),
    name:name||'Карта 1', bgKey:null, bg:null, auto:true, shape:'square', snap:false,
    cellPx:40, feetPerCell:5, baseW:v.w, baseH:v.h,
    zoom:1, userZoom:1, scrollX:0, scrollY:0, markers:[], draw:[], fog:[], zones:[] };
}

export { MAP_MAX_BYTES, MAP_ALLOWED };
