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
interface EventTarget { [key: string]: any; }
declare var mapSnap: any;
declare var battleOrder: any;
declare var openRulesPanel: any;

declare var ShiraHtml: any;
