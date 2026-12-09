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
  maps: [],
  activeMapId: null,
  mapLocked: false,
  mapPenOn: false,
  mapGridOn: false,
  mapGridStep: 18,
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

window.ShiraState = state;

export { state };
