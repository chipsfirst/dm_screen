interface Window { [key: string]: any; }
interface Element { [key: string]: any; }
interface Array<T> { [key: string]: any; }
interface EventTarget {
  closest(selector: string): Element | null;
  matches(selector: string): boolean;
  value?: any;
  dataset?: any;
  files?: any;
  hidden?: any;
  checked?: boolean;
  isContentEditable?: boolean;
  style?: any;
  tagName?: string;
  key?: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  parentElement?: any;
  textContent?: any;
  blur?(): void;
  id?: any;
}
interface Event {
  target: any;
  dataTransfer?: any;
  key?: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
}
declare var ShiraStore: any;
declare var ShiraBootData: any;
interface EventTarget { [key: string]: any; }
declare var mapSnap: any;
declare var battleOrder: any;
declare var openRulesPanel: any;

declare var ShiraHtml: any;

/* Классические части пока обращаются к ядру через window-фасад. */
declare function numField(value: any): any;
declare function crNumber(raw: any): number;
declare function crKey(raw: any): string;
declare function xpForCr(raw: any): number;
declare function encounterBudget(level: any, size: any, diff: any): number;
declare function parseHabitat(raw: any): string[];
declare function habitatMatches(raw: any, terrain: any): boolean;
declare function ruPlural(n: any, one: string, few: string, many: string): string;
declare function buildEncounter(pool: any, opts: any): any;
declare function normalizeBattleParticipant(raw: any): any;
declare function battleInitModifier(p: any): number;
declare function rollBattleInitiative(parts: any, random?: any): any;
declare function applyDeathSave(p: any, kind: any, random?: any): any;
declare function parseBattleDamage(raw: any, random?: any): any;
declare var SHIRA_SCHEMA_VERSION: number;
declare var SHIRA_SCHEMA_KEY: string;
declare function schemaVersion(): number;
declare function markSchemaVersion(): void;
declare function sanitizeSessionHtml(html: any): string;
declare function normalizeSession(raw: any): any;
declare function normalizeSessions(data: any): any[];
declare function normalizeBlockList(data: any): any[];
declare function normalizeBattleList(data: any): any[];
declare function normalizeBackupData(data: any): any;

/* Состояние данных из 01-state-data.js. */
declare var ShiraState: any;
declare var blocks: any[];
declare var activeParentId: any;
declare var collapsed: Set<any>;
declare var searchFilter: string;
declare var freeLayout: boolean;
declare var sessions: any[];
declare var battleParts: any[];
declare var battleTurn: any;
declare var battleLog: any[];
declare var maps: any[];
declare var activeMapId: any;
declare var mapLocked: boolean;
declare var mapPenOn: boolean;
declare var mapGridOn: boolean;
declare var mapGridStep: number;
declare var mapPlaceOn: boolean;
declare var selectedMarkerId: any;
declare var selectedPropId: any;
declare var mapRulerOn: boolean;
declare var mapFogMode: string;
declare var mapZoneType: string;
declare var rulerPt: any;
declare var rulerPts: any[];
declare var zoneFeet: number;

/* Функции рендера и UI, пока доступные классическим частям через window. */
declare function actsGroupsHtml(...args: any[]): any;
declare function alarmSound(...args: any[]): any;
declare function applyDensity(...args: any[]): any;
declare function applyTheme(...args: any[]): any;
declare function audioReady(...args: any[]): any;
declare function autoTextareaStyle(...args: any[]): any;
declare function beep(...args: any[]): any;
declare function blockCard(...args: any[]): any;
declare function blockFoot(...args: any[]): any;
declare function blockHpBarHtml(...args: any[]): any;
declare function blockHpInfo(...args: any[]): any;
declare function blockIsWide(...args: any[]): any;
declare function blockPreview(...args: any[]): any;
declare function blockSummary(...args: any[]): any;
declare function bodyHtml(...args: any[]): any;
declare function canvasEffectiveCols(...args: any[]): any;
declare function canvasGroups(...args: any[]): any;
declare function canvasZoomFactor(...args: any[]): any;
declare function cardMatchesQuery(...args: any[]): any;
declare function closeCardDrawer(...args: any[]): any;
declare function closeSoundMenu(...args: any[]): any;
declare function currentTheme(...args: any[]): any;
declare function docIcon(...args: any[]): any;
declare function escapeHtml(...args: any[]): any;
declare function findBlockRes(...args: any[]): any;
declare function highlightAct(...args: any[]): any;
declare function hpApply(...args: any[]): any;
declare function hpCurNum(...args: any[]): any;
declare function hpCurOf(...args: any[]): any;
declare function hpInputDamage(...args: any[]): any;
declare function hpMaxNum(...args: any[]): any;
declare function hpMaxOf(...args: any[]): any;
declare function initCanvasEvents(...args: any[]): any;
declare function initCanvasPrefs(...args: any[]): any;
declare function initDensity(...args: any[]): any;
declare function initSoundPrefs(...args: any[]): any;
declare function initThemeUI(...args: any[]): any;
declare function initTopCollapsed(...args: any[]): any;
declare function initUiZoom(...args: any[]): any;
declare function linkTarget(...args: any[]): any;
declare function linkedBlocksOf(...args: any[]): any;
declare function linksHtml(...args: any[]): any;
declare function mapMarkersForBlock(...args: any[]): any;
declare function mapRowHtml(...args: any[]): any;
declare function matches(...args: any[]): any;
declare function mentionsRowHtml(...args: any[]): any;
declare function mobStatBlockHtml(...args: any[]): any;
declare function modf(...args: any[]): any;
declare function onUiReady(...args: any[]): any;
declare function openCardDrawer(...args: any[]): any;
declare function paintTimer(...args: any[]): any;
declare function playSound(...args: any[]): any;
declare function refreshCardDrawer(...args: any[]): any;
declare function removeBlock(...args: any[]): any;
declare function render(...args: any[]): any;
declare function renderBlockOnly(...args: any[]): any;
declare function resourcesHtml(...args: any[]): any;
declare function saveCanvasView(...args: any[]): any;
declare function sessionsForBlock(...args: any[]): any;
declare function sessionsMentioning(...args: any[]): any;
declare function sessionsRowHtml(...args: any[]): any;
declare function setTheme(...args: any[]): any;
declare function signed(...args: any[]): any;
declare function soundBtnState(...args: any[]): any;
declare function splitAct(...args: any[]): any;
declare function startBlockDrag(...args: any[]): any;
declare function startBlockResize(...args: any[]): any;
declare function statsInput(...args: any[]): any;
declare function syncSoundUI(...args: any[]): any;
declare function themeById(...args: any[]): any;
declare function timerToggle(...args: any[]): any;
declare function toggleBlock(...args: any[]): any;
declare function uiZoomApply(...args: any[]): any;
declare function uiZoomGet(...args: any[]): any;
declare function updateCanvasTools(...args: any[]): any;
declare function woundLabel(...args: any[]): any;
declare function woundOf(...args: any[]): any;

declare var canvasCols: number;
declare var canvasQuery: string;
declare var canvasView: string;
declare var canvasTypeFilter: string;
declare var sectionCollapsed: Set<string>;

/* Печать, сессии и карта: совместимость для классических частей. */
declare function addSessionFromTemplate(...args: any[]): any;
declare function buildBattleSheet(...args: any[]): any;
declare function buildBattleTrackerSheet(...args: any[]): any;
declare function buildCardSheet(...args: any[]): any;
declare function closePrintModal(...args: any[]): any;
declare function closeSessLinks(...args: any[]): any;
declare function distToSeg(...args: any[]): any;
declare function initMapUndo(...args: any[]): any;
declare function insertSessionCardLink(...args: any[]): any;
declare function mapApplySnapshot(...args: any[]): any;
declare function mapCalibrateReset(...args: any[]): any;
declare function mapFogRoomReset(...args: any[]): any;
declare function mapLayerMove(...args: any[]): any;
declare function mapPresentSet(...args: any[]): any;
declare function mapRedoStep(...args: any[]): any;
declare function mapStableJson(...args: any[]): any;
declare function mapUndoObserve(...args: any[]): any;
declare function mapUndoStep(...args: any[]): any;
declare var mapMultiSel: Set<any>;
declare var mapPresentOn: boolean;
declare function openMapMarker(...args: any[]): any;
declare function openPrintAllCards(...args: any[]): any;
declare function openPrintBattle(...args: any[]): any;
declare function openPrintBattleStat(...args: any[]): any;
declare function openPrintCard(...args: any[]): any;
declare function openPrintSheet(...args: any[]): any;
declare function openPrintSheets(...args: any[]): any;
declare function openSessLinks(...args: any[]): any;
declare function openSessionTemplates(...args: any[]): any;
declare function persistSessTemplates(...args: any[]): any;
declare function pointInPoly(...args: any[]): any;
declare function printSanitizeSheet(...args: any[]): any;
declare function printSheetHead(...args: any[]): any;
declare function renderSessLinksList(...args: any[]): any;
declare function renderSessTemplates(...args: any[]): any;
declare function renderSessionLinks(...args: any[]): any;
declare function roomFogShapeAt(...args: any[]): any;
declare function rotatePt(...args: any[]): any;
declare function safeSourceHtml(...args: any[]): any;
declare function sessCandidates(...args: any[]): any;
declare function sessSourcesHtml(...args: any[]): any;
declare function sessTemplateHtml(...args: any[]): any;
declare function sessTplSections(...args: any[]): any;
declare function toggleSessPick(...args: any[]): any;
declare function unrotatePt(...args: any[]): any;
declare function updateMapUndoButtons(...args: any[]): any;
declare var sessTemplates: any[];
declare var blockTemplates: any[];

/* Карточки: совместимость для классических частей. */
declare function addFromTemplate(...args: any[]): any;
declare function closeLinksDialog(...args: any[]): any;
declare function initCardTemplates(...args: any[]): any;
declare function linksCandidates(...args: any[]): any;
declare function openLinkedBlock(...args: any[]): any;
declare function openLinksDialog(...args: any[]): any;
declare function persistTemplates(...args: any[]): any;
declare function renderLinksList(...args: any[]): any;
declare function renderTemplates(...args: any[]): any;
declare function saveBlockAsTemplate(...args: any[]): any;
declare function toggleLinkPick(...args: any[]): any;
declare function tplSummary(...args: any[]): any;
declare function useBlockLinks(...args: any[]): any;
declare function openGo(...args: any[]): any;

/* Модель, HTML и org-операции сессий; эффекты монстров. */
declare function applySessionFolds(...args: any[]): any;
declare function caretAtTaskEdge(...args: any[]): any;
declare function currentHeading(...args: any[]): any;
declare function cycleHeadingTodo(...args: any[]): any;
declare function cycleSessionHeading(...args: any[]): any;
declare function ensureTaskDeleteButtons(...args: any[]): any;
declare function headingSectionNodes(...args: any[]): any;
declare function hydrateSessionHtml(...args: any[]): any;
declare function insertSessionTask(...args: any[]): any;
declare function isSessionHeading(...args: any[]): any;
declare function localIsoDate(...args: any[]): any;
declare function moveCurrentHeading(...args: any[]): any;
declare function renderMonEff(...args: any[]): any;
declare function sessionDate(...args: any[]): any;
declare function sessionModeOf(...args: any[]): any;
declare function sessionMonthLabel(...args: any[]): any;
declare function sessionPlain(...args: any[]): any;
declare function sessionStatusLabel(...args: any[]): any;
declare function sessionStatusOf(...args: any[]): any;
declare function sessionTags(...args: any[]): any;
declare function sessionTaskStats(...args: any[]): any;
declare function sessionVersionTime(...args: any[]): any;
declare function stripSessionHtml(...args: any[]): any;
declare function exportSessionMd(...args: any[]): any;

declare function exportSessionPdf(...args: any[]): any;

declare function downloadFile(...args: any[]): any;
declare function bindBattle(...args: any[]): any;

declare function bindBattleKeyboard(...args: any[]): any;

declare function checkConcentration(...args: any[]): any;

declare function conModOf(...args: any[]): any;

declare function dropConcentrationIfDown(...args: any[]): any;

declare function openBattleParty(...args: any[]): any;
declare var MAP_ALLOWED: any;

declare var MAP_MAX_BYTES: any;

declare var STORE_MAP: any;

declare var addZoneAtCenter: any;

declare var bindFog: any;

declare var bindZoneDialog: any;

declare var curMap: any;

declare var defaultScreenMap: any;

declare var drawFog: any;

declare var drawZones: any;

declare var fitFog: any;

declare var loadMap: any;

declare var mapViewportSize: any;

declare var mapZoom: any;

declare var normMap: any;

declare var normMarker: any;

declare var normProp: any;

declare var normStroke: any;

declare var openZoneDialog: any;

declare var placeZoneAt: any;

declare var renderMap: any;

declare var saveMap: any;

declare var syncMapControls: any;

declare var updateMapLockBtn: any;

declare var updateMapPenBtn: any;

declare var zoneRadiusPx: any;

declare var zoneShapeEl: any;

declare var mapResizeTimer: any;
declare var MAP_CONDS: any;

declare var MAP_COND_COLORS: any;

declare var MAP_COND_ICONS: any;

declare var addFullScreenMap: any;

declare var bindDraw: any;

declare var bindMapControls: any;

declare var clampMapScroll: any;

declare var createMapFromDataUrl: any;

declare var curToken: any;

declare var distToSegPts: any;

declare var drawStrokes: any;

declare var fitCanvas: any;

declare var hitShape: any;

declare var localPoint: any;

declare var mapAddFromClipboard: any;

declare var mapAddFromFile: any;

declare var mapCellPx: any;

declare var mapDrawToolValue: any;

declare var mapFitScale: any;

declare var mapMonoOn: any;

declare var mapWallsEnabled: any;

declare var markerColor: any;

declare var offsetPolygon: any;

declare var offsetPolyline: any;

declare var percent: any;

declare var pointInPolyPts: any;

declare var polyCentroid: any;

declare var renderMapTabs: any;


declare var setDrawSel: any;

declare var shapeBBox: any;

declare var shapeFromDrag: any;

declare var shapeHandles: any;

declare var snapPoint: any;

declare var syncBlockToTokens: any;

declare var syncTokenToBlock: any;

declare var tokenInitials: any;

declare var tokenToBlock: any;

declare var updateTokenPanel: any;

declare var wallPaths: any;
declare var MAP_DUNGEON_LIB: any;

declare var MAP_ROOM_LIB: any;

declare var addMapMarker: any;

declare var bindRoomLib: any;

declare var focusBlockOnScreen: any;

declare var hideMapNoteTip: any;

declare var insertMapPreset: any;

declare var mapClearDraw: any;

declare var mapDuplicate: any;

declare var mapPickModal: any;

declare var mapPickResults: any;

declare var mapPickSearch: any;

declare var mapRulerToggle: any;

declare var mapSnapPNG: any;

declare var markerLinkedBlock: any;

declare var markerNoteAction: any;

declare var openMapAddMenu: any;

declare var openMapPicker: any;

declare var openMarkerNote: any;

declare var presetBBox: any;

declare var presetColor: any;

declare var presetItems: any;

declare var presetPreview: any;

declare var renderMapPicker: any;

declare var renderRoomLib: any;

declare var showMapNoteTip: any;
declare function renameMap(...args: any[]): any;
declare var bestAll: any;

declare var acEl: any;

declare var acState: any;

declare function AC_ALIGN(...args: any[]): any;

declare function AC_CLASS(...args: any[]): any;

declare function AC_LANGS(...args: any[]): any;

declare function AC_LIMIT(...args: any[]): any;

declare function AC_RACE(...args: any[]): any;

declare function AC_SENSES(...args: any[]): any;

declare function AC_SIZE(...args: any[]): any;

declare function AC_TYPES(...args: any[]): any;

declare function acAttach(...args: any[]): any;

declare function acBox(...args: any[]): any;

declare function acClose(...args: any[]): any;

declare function acDraw(...args: any[]): any;

declare function acMarkup(...args: any[]): any;

declare function acNorm(...args: any[]): any;

declare function acPick(...args: any[]): any;

declare function acPropBase(...args: any[]): any;

declare function acPropItems(...args: any[]): any;

declare function acPropUsed(...args: any[]): any;

declare function acUniq(...args: any[]): any;

declare function addBlockToMap(...args: any[]): any;

declare function addMarkerFromMonster(...args: any[]): any;

declare function addMonsterBlock(...args: any[]): any;

declare function bestModal(...args: any[]): any;

declare function bestResultClose(...args: any[]): any;

declare function bestResults(...args: any[]): any;

declare function bestSearch(...args: any[]): any;

declare function bestSearchDebounced(...args: any[]): any;

declare function blockCombatStats(...args: any[]): any;

declare function ensureBestiary(...args: any[]): any;

declare function libSearchDebounced(...args: any[]): any;

declare function mergeWowBestiary(...args: any[]): any;

declare function normalizeLib(...args: any[]): any;

declare function renderBestMonster(...args: any[]): any;

declare function renderBestiary(...args: any[]): any;

declare function safeArr(...args: any[]): any;

declare function shortCr(...args: any[]): any;

declare function syncHomeBestiaryCount(...args: any[]): any;
declare var battleStatBid: any;

declare var paletteBid: any;

declare var paletteAnchor: any;

declare var battleSelId: any;

declare var BATTLE_STATUSES: any;

declare function STORE_BATTLE(...args: any[]): any;

declare function STORE_BATTLE_LOG(...args: any[]): any;

declare function STORE_BATTLE_NOTE(...args: any[]): any;

declare function STORE_BATTLE_PLACE(...args: any[]): any;

declare function STORE_BATTLE_TURN(...args: any[]): any;

declare function addBlockToBattle(...args: any[]): any;

declare function applyAmountTo(...args: any[]): any;

declare function applyBattleDamage(...args: any[]): any;

declare function attackBonusOf(...args: any[]): any;

declare function battleAdd(...args: any[]): any;

declare function battleDamageDialog(...args: any[]): any;

declare function battleDamagePicked(...args: any[]): any;

declare function battleDeathSave(...args: any[]): any;

declare function battleLogPush(...args: any[]): any;

declare function battleNextTurn(...args: any[]): any;

declare function battleParticipantFromBlock(...args: any[]): any;

declare function battleParticipantFromMonster(...args: any[]): any;

declare function syncBattleParticipantToSource(...args: any[]): any;

declare function syncBattleParticipantsToSources(...args: any[]): any;

declare var battlePicked: Set<any>;

declare function battleRoll(...args: any[]): any;

declare function battleRollInit(...args: any[]): any;

declare function battleSorted(...args: any[]): any;

declare function battleSummary(...args: any[]): any;

declare function battleTickStatuses(...args: any[]): any;

declare function closeStatBlock(...args: any[]): any;

declare function closeStatusPalette(...args: any[]): any;

declare function deathTag(...args: any[]): any;

declare function ensureHpMax(...args: any[]): any;

declare function hpBarTag(...args: any[]): any;

declare function hpMaxTag(...args: any[]): any;

declare function hpPct(...args: any[]): any;

declare function loadBattle(...args: any[]): any;

declare function loadBattleLog(...args: any[]): any;

declare function loadBattleNote(...args: any[]): any;

declare function loadBattleTurn(...args: any[]): any;

declare function logWoundChange(...args: any[]): any;

declare function makeBattleParticipant(...args: any[]): any;

declare function modOf(...args: any[]): any;

declare function openStatBlock(...args: any[]): any;

declare function paletteBox(...args: any[]): any;

declare function paletteIsOpen(...args: any[]): any;

declare function parseSaves(...args: any[]): any;

declare function pcStatBlockHtml(...args: any[]): any;

declare function placeStatExtra(...args: any[]): any;

declare function refreshBattleState(...args: any[]): any;

declare function renderBattle(...args: any[]): any;

declare function renderBattleLog(...args: any[]): any;

declare function renderBattlePlace(...args: any[]): any;

declare function renderBattleTurn(...args: any[]): any;

declare function renderStatusPalette(...args: any[]): any;

declare function saveBattle(...args: any[]): any;

declare function saveBattleLog(...args: any[]): any;

declare function saveBattleNote(...args: any[]): any;

declare function saveBattleTurn(...args: any[]): any;

declare function setBattlePlace(...args: any[]): any;

declare function splitActsBalanced(...args: any[]): any;

declare function statBlockHtml(...args: any[]): any;

declare function statBlockOf(...args: any[]): any;

declare function tempHpTag(...args: any[]): any;

declare function toggleStatus(...args: any[]): any;

declare function updateBattlePickBtn(...args: any[]): any;

declare function woundState(...args: any[]): any;

declare function woundTag(...args: any[]): any;
declare var LIB: any;

declare var currentTab: any;

declare var activeSessionId: any;

declare var sessionsInited: any;

declare var BOOKS: any;

declare var BOOKS_CREATURES: any;

declare var BOOKS_SPELLS: any;

declare var DATA_VER: any;

declare var ITEMS_FOR_9: any;

declare var KEYS: any;

declare var MEDIA_DB: any;

declare var MEDIA_STORE: any;

declare var MOB_PRESETS: any;

declare var MODAL_FOCUSABLE: any;

declare var RULES_FOR_LIB: any;

declare var SAVE_DIR_KEY: any;

declare var SESS_IDB_KEY: any;

declare var SHOP: any;

declare var SHOP_FILTER_KEY: any;

declare var SRD: any;

declare var SRD_AB: any;

declare var STORE_KEY: any;

declare var STORE_SESSIONS: any;

declare var TAB_ORDER: any;

declare var TYPES: any;

declare var TYPE_LABEL: any;

declare var UNDO_BYTES: any;

declare var UNDO_KEY: any;

declare var UNDO_MAX: any;

declare function addFeatBlock(...args: any[]): any;

declare function addItemBlock(...args: any[]): any;

declare function addPresetBlock(...args: any[]): any;

declare function addRuleBlock(...args: any[]): any;

declare function addSpellBlock(...args: any[]): any;

declare function allSessionTags(...args: any[]): any;

declare function applyDieUI(...args: any[]): any;

declare function applyInlineStyle(...args: any[]): any;

declare function applySavedFolds(...args: any[]): any;

declare function applySessionMode(...args: any[]): any;

declare function applyWowData(...args: any[]): any;

declare function bindSessionControls(...args: any[]): any;

declare function bindSessionFind(...args: any[]): any;

declare function bindSessionToolbar(...args: any[]): any;

declare function bindSessionUX(...args: any[]): any;

declare function booksLibMerged(...args: any[]): any;

declare function buildBackupPayload(...args: any[]): any;

declare function carryOverTasks(...args: any[]): any;

declare function carrySingleTask(...args: any[]): any;

declare function clearSessionFindHighlights(...args: any[]): any;

declare function closeModal(...args: any[]): any;

declare function closeSessionFind(...args: any[]): any;

declare function collectSessionFindRanges(...args: any[]): any;

declare function debounce(...args: any[]): any;

declare function deleteSessionTask(...args: any[]): any;

declare var dieCustom: any;

declare var dieSel: any;

declare function digitFromEvent(...args: any[]): any;

declare function doOneD20(...args: any[]): any;

declare function doRoll(...args: any[]): any;

declare function duplicateSession(...args: any[]): any;

declare function ensureBgProp(...args: any[]): any;

declare function ensureEditorCaret(...args: any[]): any;

declare function ensureLibrary(...args: any[]): any;

declare function ensureSessions(...args: any[]): any;

declare function ensureWow(...args: any[]): any;

declare function fillShopCats(...args: any[]): any;

declare function findSession(...args: any[]): any;

declare function freeCascadePos(...args: any[]): any;

declare function gi(...args: any[]): any;

declare function hydrateIcons(...args: any[]): any;

declare function idbDel(...args: any[]): any;

declare function idbGet(...args: any[]): any;

declare function idbPut(...args: any[]): any;

declare function importFile(...args: any[]): any;

declare function initModalA11y(...args: any[]): any;

declare function insertHtmlAtCaret(...args: any[]): any;

declare function insertImageIntoSession(...args: any[]): any;

declare function insertMobStatblock(...args: any[]): any;

declare function insertSessionBlock(...args: any[]): any;

declare function insertSessionEncounter(...args: any[]): any;

declare function insertSessionLoot(...args: any[]): any;

declare function insertSessionSecret(...args: any[]): any;

declare function insertSessionTemplate(...args: any[]): any;

declare function isInBlock(...args: any[]): any;

declare var libKind: any;

declare var libModal: any;

declare var libResults: any;

declare function loadAllMedia(...args: any[]): any;

declare function loadSessions(...args: any[]): any;

declare function makeBlock(...args: any[]): any;

declare var mediaCache: any;

declare function mediaFor(...args: any[]): any;

declare function mediaEnsure(...args: any[]): any;

declare function mergeBooksRules(...args: any[]): any;

declare function mergeWowShop(...args: any[]): any;

declare function mergeWowSpells(...args: any[]): any;

declare function mobPresetCard(...args: any[]): any;

declare function modalFocusables(...args: any[]): any;

declare function modalLabelOf(...args: any[]): any;

declare function newSession(...args: any[]): any;

declare function openMediaDB(...args: any[]): any;

declare function openModal(...args: any[]): any;

declare function openSessionById(...args: any[]): any;

declare function openSessionFind(...args: any[]): any;

declare function openSessionHistory(...args: any[]): any;

declare function openSessionMobPicker(...args: any[]): any;

declare function paintSessionFind(...args: any[]): any;

declare function persistBlocks(...args: any[]): any;

declare var persistBlocksDebounced: any;

declare var persistSessions: any;

declare function pointerDrag(...args: any[]): any;

declare function prepareCanvasForAdd(...args: any[]): any;

declare function pushSessionVersion(...args: any[]): any;

declare function pushUndo(...args: any[]): any;

declare function railScrollTo(...args: any[]): any;

declare function readBlocks(...args: any[]): any;

declare function releaseModalTrap(...args: any[]): any;

declare function renderLib(...args: any[]): any;

declare function renderMobPresets(...args: any[]): any;

declare var renderSearchDebounced: any;

declare function renderSessionHistory(...args: any[]): any;

declare function renderSessionMobList(...args: any[]): any;

declare function renderSessionOutline(...args: any[]): any;

declare function renderSessionRail(...args: any[]): any;

declare function renderSessionsList(...args: any[]): any;

declare function renderShop(...args: any[]): any;

declare function replaceSessionFind(...args: any[]): any;

declare function reportError(...args: any[]): any;

declare function resolveDie(...args: any[]): any;

declare function rollSessionDiceButton(...args: any[]): any;

declare function safeMediaSrc(...args: any[]): any;

declare function safeParseRaw(...args: any[]): any;

declare function sanitizeBlocks(...args: any[]): any;

declare function sanitizeRes(...args: any[]): any;

declare function saveSessionFolds(...args: any[]): any;

declare function saveShopFilter(...args: any[]): any;

declare function scheduleDirSave(...args: any[]): any;

declare function scheduleSaveSessions(...args: any[]): any;

declare function scheduleSessionRail(...args: any[]): any;

declare function scrollSessionFindCurrent(...args: any[]): any;

declare var searchEl: any;

declare function seed(...args: any[]): any;

declare function selRange(...args: any[]): any;

declare function selectSession(...args: any[]): any;

declare function sessionMobEntries(...args: any[]): any;

declare function sessionParticipants(...args: any[]): any;

declare function sessionQuery(...args: any[]): any;

declare function sessionRollFormula(...args: any[]): any;

declare function sessionSavedLabel(...args: any[]): any;

declare function sessionsFromIdb(...args: any[]): any;

declare function setSessionMode(...args: any[]): any;

declare function setSessionStatus(...args: any[]): any;

declare var shopCat: any;

declare function shopCats(...args: any[]): any;

declare var shopModal: any;

declare var shopResults: any;

declare var shopSearch: any;

declare var shopSearchDebounced: any;

declare function showRollPopup(...args: any[]): any;

declare function showTab(...args: any[]): any;

declare function srdApply(...args: any[]): any;

declare function srdBgNames(...args: any[]): any;

declare function srdFind(...args: any[]): any;

declare function srdMod(...args: any[]): any;

declare function srdModalEl(...args: any[]): any;

declare function srdPlanFor(...args: any[]): any;

declare function srdShow(...args: any[]): any;

declare function srdSigned(...args: any[]): any;

declare function stripPastedColors(...args: any[]): any;

declare var supportsDirPick: any;

declare function syncSessionEdit(...args: any[]): any;

declare var tabs: any;

declare function textNodesInRange(...args: any[]): any;

declare function toast(...args: any[]): any;

declare function toggleSessionFold(...args: any[]): any;

declare function toggleSessionStatus(...args: any[]): any;

declare function trapModal(...args: any[]): any;

declare function uiAlert(...args: any[]): any;

declare function uiConfirm(...args: any[]): any;

declare function uiDialog(...args: any[]): any;

declare function uiPrompt(...args: any[]): any;

declare function undoLast(...args: any[]): any;
declare function battleUndo(...args: any[]): any;

declare function undoStack(...args: any[]): any;

declare function uniq(...args: any[]): any;

declare function updateHistoryButtons(...args: any[]): any;

declare function updateSaveDirStatus(...args: any[]): any;

declare function updateSessionEmpty(...args: any[]): any;

declare function updateSessionFind(...args: any[]): any;

declare function updateSessionFindCount(...args: any[]): any;

declare function updateSessionMeta(...args: any[]): any;

declare function updateSessionStats(...args: any[]): any;

declare function updateSessionTagOptions(...args: any[]): any;

declare function updateStatusBtn(...args: any[]): any;

declare function addBlock(...args: any[]): any;

declare function chooseSaveDir(...args: any[]): any;

declare function findBlock(...args: any[]): any;

declare function initSaveDir(...args: any[]): any;

declare function insertSessionDice(...args: any[]): any;

declare function load(...args: any[]): any;

declare function restoreSessionVersion(...args: any[]): any;

declare function save(...args: any[]): any;

declare function saveFile(...args: any[]): any;

declare function writeBackupToDir(...args: any[]): any;
declare var libSearch: any;

declare var rollHistory: any;
declare var sessionFilter: any;

declare var sessionTagFilterValue: any;

declare var sessionSortNewest: any;
declare function placeMarkerAt(...args: any[]): any;
declare function musicMetaRestore(...args: any[]): any;

declare function musicRenderAll(...args: any[]): any;
declare function musicMetaSnapshot(...args: any[]): any;
declare function rollFormula(expr: any, kind?: any, label?: any): number | null;

declare function sheetNotesViewHtml(b: any): string;

declare function openPlayerScreen(): any;
declare var defaultResRest: any;
declare var blockRest: any;
