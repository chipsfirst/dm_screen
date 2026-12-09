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
