/* Собирает ES-модули js/app в один классический бандл, чтобы dist/index.html
   открывался двойным кликом (file://), где браузер блокирует module-скрипты из-за CORS. */
import fs from 'node:fs';
import path from 'node:path';

const out = process.argv[2] || 'dist';
const htmlPath = path.join(out, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const version = (html.match(/<span id="appVersion">([^<]+)<\/span>/) || [])[1] || Date.now().toString(36);
const q = '?v=' + encodeURIComponent(version);

const tags = [];
const re = /<script type="module" src="([^"?]+\.js)(?:\?[^"]*)?"><\/script>\s*/g;
let m;
while((m = re.exec(html))) tags.push({ full:m[0], src:m[1] });
if(!tags.length) throw new Error('bundle-app: в index.html не найдены module-скрипты');

function resolveRel(fromRel, spec){
  const clean = String(spec).split('?')[0].split('#')[0];
  const base = path.posix.dirname(fromRel);
  return path.posix.normalize(path.posix.join(base, clean));
}
function listNames(list){
  return list.split(',').map(x => x.trim()).filter(Boolean).map(x => x.replace(/\s+as\s+/, ':'));
}
function parseModule(rel){
  let src = fs.readFileSync(path.join(out, rel), 'utf8');
  const exportsMap = {};
  const imports = [];
  src = src.replace(/^import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"];?/gm, (all, list, spec) => {
    const target = resolveRel(rel, spec);
    const names = listNames(list);
    imports.push(names.length ? `const { ${names.join(', ')} } = __mod('${target}');` : `__mod('${target}');`);
    return '';
  });
  src = src.replace(/^import\s*['"]([^'"]+)['"];?/gm, (all, spec) => {
    imports.push(`__mod('${resolveRel(rel, spec)}');`);
    return '';
  });
  src = src.replace(/^export\s*\{([\s\S]*?)\}\s*;?/gm, (all, list) => {
    listNames(list).forEach(item => {
      const [local, exported] = item.split(':').map(x => x.trim());
      exportsMap[exported || local] = local;
    });
    return '';
  });
  src = src.replace(/^export\s+(async\s+function|function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm, (all, kind, name) => {
    exportsMap[name] = name;
    return `${kind} ${name}`;
  });
  if(/^\s*export\s/m.test(src)) throw new Error(`bundle-app: не удалось разобрать export в ${rel}`);
  if(/^\s*import\s/m.test(src)) throw new Error(`bundle-app: не удалось разобрать import в ${rel}`);
  const exp = Object.entries(exportsMap).map(([k, v]) => `${JSON.stringify(k)}: ${v}`).join(', ');
  return `/* ${rel} */\n__mods[${JSON.stringify(rel)}] = (function(){\n${imports.join('\n')}\n${src}\nreturn { ${exp} };\n})();\n`;
}

const ordered = [];
const seen = new Set();
function visit(rel){
  if(seen.has(rel)) return;
  seen.add(rel);
  const src = fs.readFileSync(path.join(out, rel), 'utf8');
  const deps = [];
  const impRe = /^import\s*(?:\{[\s\S]*?\}\s*from\s*)?['"]([^'"]+)['"]/gm;
  let im;
  while((im = impRe.exec(src))) deps.push(resolveRel(rel, im[1]));
  deps.forEach(visit);
  ordered.push(rel);
}
tags.forEach(t => visit(t.src));
const LAZY_ENTRIES = JSON.parse(fs.readFileSync(new URL('./lazy-entries.json', import.meta.url), 'utf8'));
const lazy = [];
const lazySeen = new Set();
function visitLazy(rel){
  if(seen.has(rel) || lazySeen.has(rel)) return;
  lazySeen.add(rel);
  const src = fs.readFileSync(path.join(out, rel), 'utf8');
  const deps = [];
  const impRe = /^import\s*(?:\{[\s\S]*?\}\s*from\s*)?['"]([^'"]+)['"]/gm;
  let im;
  while((im = impRe.exec(src))) deps.push(resolveRel(rel, im[1]));
  deps.forEach(visitLazy);
  lazy.push(rel);
}
LAZY_ENTRIES.forEach(rel => { if(fs.existsSync(path.join(out, rel))) visitLazy(rel); });
function parseLazy(rel){
  const wrapped = parseModule(rel);
  const body = wrapped.replace(/^\/\*[^\n]*\*\/\n__mods\[[^\]\n]+\] = /, 'return ');
  if(!body.startsWith('return ')) throw new Error('bundle-app: не удалось обернуть ленивый модуль ' + rel);
  return `window.__SHIRMA_LAZY[${JSON.stringify(rel)}] = function(){ ${body} };\n`;
}
const bundle = `(function(){\n'use strict';\nconst __mods = window.__SHIRMA_MODULES = window.__SHIRMA_MODULES || {};\nwindow.__SHIRMA_LAZY = window.__SHIRMA_LAZY || {};\nfunction __mod(name){\n  if(name in __mods) return __mods[name];\n  const f = window.__SHIRMA_LAZY[name];\n  if(f){ __mods[name] = f(); return __mods[name]; }\n  throw new Error('Модуль не собран: ' + name);\n}\nwindow.__SHIRMA_LAZY_LOAD = function(name){ try{ __mod(name); return true; }catch(e){ return false; } };\n` +
  ordered.map(rel => parseModule(rel)).join('\n') +
  (lazy.length ? '\n' + lazy.map(parseLazy).join('\n') : '') + `\n})();\n`;

fs.mkdirSync(path.join(out, 'js'), { recursive: true });
fs.writeFileSync(path.join(out, 'js/app.bundle.js'), bundle);

let firstTag = true;
html = html.replace(re, () => {
  if(firstTag){ firstTag = false; return `<script src="js/app.bundle.js${q}"></script>\n`; }
  return '';
});
fs.writeFileSync(htmlPath, html);
console.log(`Классический бандл: js/app.bundle.js (${ordered.length} модулей + ${lazy.length} ленивых, ${(bundle.length / 1024).toFixed(0)} КБ)`);
