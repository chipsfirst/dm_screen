/* ═══ Состояние данных приложения, общее для классических частей ═══ */
const state = {
  blocks: [],
  activeParentId: null,
  collapsed: new Set(),
  searchFilter: '',
  freeLayout: false,
  sessions: [],
  battleParts: [],
  battleTurn: { round: 1, turnId: null },
  battleLog: [],
  battleStatBid: null,
  paletteBid: null,
  paletteAnchor: null,
  battleSelId: null,
  BATTLE_STATUSES: [],
  canvasCols: 3,
  canvasQuery: '',
  canvasView: 'grid',
  canvasTypeFilter: 'all',
  sessTemplates: [],
  blockTemplates: [],
  rollHistory: [],
  LIB: null,
  currentTab: 'chars',
  activeSessionId: null,
  sessionsInited: false,
  sessionFilter: 'all',
  sessionTagFilterValue: '',
  sessionSortNewest: true,
  bestAll: [],
  acEl: null,
  acState: { input:null, all:[], items:[], idx:0 },
  sectionCollapsed: new Set(),
  maps: [],
  activeMapId: null,
  mapLocked: false,
  mapPenOn: false,
  mapGridOn: false,
  mapGridStep: 18,
  mapResizeTimer: null,
  mapPlaceOn: false,
  selectedMarkerId: null,
  selectedPropId: null,
  mapRulerOn: false,
  mapFogMode: 'off',
  mapZoneType: 'none',
  rulerPt: null,
  rulerPts: [],
  zoneFeet: 20
};

/* Классические скрипты продолжают видеть эти имена как глобальные. */
Object.keys(state).forEach(key => {
  Object.defineProperty(window, key, {
    configurable: true,
    enumerable: true,
    get: () => state[key],
    set: value => { state[key] = value; }
  });
});

const keys = new Set(Object.keys(state));
function get(key){ return state[key]; }
function set(key, value){
  if(!keys.has(key)) throw new Error('Неизвестный ключ состояния: ' + key);
  state[key] = value;
  return value;
}
function update(key, fn){ return set(key, fn(get(key))); }

window.ShiraState = { get, set, update, data:state };

export { state, get, set, update };
