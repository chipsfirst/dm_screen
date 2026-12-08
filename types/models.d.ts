interface SessionLink {
  id?: string;
  title?: string;
}
interface Session {
  id: string;
  title?: string;
  html?: string;
  links?: string[];
  updated?: number;
  created?: number;
  date?: string;
  participants?: string[];
  status?: string;
  mode?: string;
  folds?: number[];
  snapshot?: { html?: string; title?: string; at?: number };
  versions?: { html?: string; title?: string; at?: number; reason?: string }[];
}
interface MapMarker {
  id: string;
  x: number;
  y: number;
  label?: string;
  color?: string;
  note?: string;
  imgKey?: string;
  img?: string;
  blockId?: string;
  conds?: string[];
  size?: number;
  hidden?: boolean;
  kind?: string;
  ac?: number | string;
  hp?: number | string;
  hpMax?: number | string;
  rot?: number;
  bestId?: string;
}
interface ShirmaMap {
  id: string;
  name?: string;
  bgKey?: string;
  bg?: string;
  baseW?: number;
  baseH?: number;
  zoom?: number;
  userZoom?: number;
  scrollX?: number;
  scrollY?: number;
  markers?: MapMarker[];
  draw?: any[];
  fog?: any;
  gridOn?: boolean;
  gridStep?: number;
  auto?: boolean;
  cellOffX?: number;
  cellOffY?: number;
  cellPx?: number;
  feetPerCell?: number;
  fogOn?: boolean;
  fogSoft?: boolean;
  props?: any;
  shape?: any;
  snap?: any;
  zones?: any[];
}
interface BlockResource {
  name: string;
  cur: number;
  max: number;
}
interface Block {
  id: string;
  type: string;
  title: string;
  collapse?: boolean;
  links?: string[];
  stats?: number[];
  props?: Record<string, any>;
  res?: BlockResource[];
  dmg?: number;
  text?: string;
  x?: number | null;
  y?: number | null;
  w?: number;
  uid?: string;
  dataKey?: string;
  data?: string;
  mdata?: any;
  srcId?: string;
  _z?: number;
  attack?: string;
  damage?: string;
  kind?: string;
  linkMeta?: any;
}
