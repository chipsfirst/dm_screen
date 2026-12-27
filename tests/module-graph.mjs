import fs from 'node:fs';
import path from 'node:path';

const root = 'js/app';
const files = [];
(function walk(dir){
  for(const name of fs.readdirSync(dir)){
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if(stat.isDirectory()) walk(full);
    else if(name.endsWith('.js')) files.push(full);
  }
})(root);

const graph = new Map();
const unresolved = [];
for(const file of files){
  const deps = [];
  const src = fs.readFileSync(file, 'utf8');
  for(const m of src.matchAll(/from\s+['"]([^'"]+)['"]/g)){
    if(!m[1].startsWith('.')) continue;
    const dep = path.normalize(path.join(path.dirname(file), m[1].split('?')[0]));
    if(!fs.existsSync(dep)) unresolved.push(`${file} -> ${m[1]}`);
    else deps.push(dep);
  }
  graph.set(file, deps);
}

const color = new Map();
const cycles = [];
const stack = [];
function dfs(node){
  color.set(node, 1);
  stack.push(node);
  for(const dep of graph.get(node) || []){
    if(color.get(dep) === 1){
      const i = stack.indexOf(dep);
      cycles.push(stack.slice(i).concat(dep));
    } else if(!color.get(dep)) dfs(dep);
  }
  stack.pop();
  color.set(node, 2);
}
for(const file of files) if(!color.get(file)) dfs(file);

const html = fs.readFileSync('index.html', 'utf8');
const entries = [...html.matchAll(/<script type="module" src="([^"?]+)"/g)].map(m => path.normalize(m[1]));
const lazy = JSON.parse(fs.readFileSync(new URL('../packaging/lazy-entries.json', import.meta.url), 'utf8'));
const reachable = new Set();
function mark(file){
  if(reachable.has(file)) return;
  reachable.add(file);
  for(const dep of graph.get(file) || []) mark(dep);
}
for(const entry of entries) mark(entry);
for(const file of lazy) mark(path.normalize(file));
const orphans = files.filter(file => !reachable.has(path.normalize(file)));

const fail = (msg) => { console.error('ОШИБКА: ' + msg); process.exitCode = 1; };
if(unresolved.length) fail('неразрешённые импорты:\n  ' + unresolved.join('\n  '));
if(cycles.length) fail('циклы импортов:\n  ' + cycles.map(c => c.join(' -> ')).join('\n  '));
if(orphans.length) fail('модули вне графа:\n  ' + orphans.join('\n  '));

function layerOf(file){
  const rel = path.relative(root, file);
  const parts = rel.split(path.sep);
  return parts.length > 1 ? parts[0] : 'root';
}
const layeringViolations = [];
for(const file of files){
  const from = layerOf(file);
  for(const dep of graph.get(file) || []){
    const to = layerOf(dep);
    const bad = (from === 'core' && to !== 'core')
      || (from === 'data' && ['pages', 'ui', 'media'].includes(to))
      || (from === 'media' && ['data', 'pages', 'ui'].includes(to));
    if(bad) layeringViolations.push(`${path.relative(root, file)} -> ${path.relative(root, dep)}`);
  }
}
if(layeringViolations.length) fail('нарушения слоёв:\n  ' + layeringViolations.join('\n  '));
if(!process.exitCode){
  console.log(`OK: граф модулей — ${files.length} файлов, ${[...graph.values()].reduce((n, d) => n + d.length, 0)} импортов, 0 циклов`);
  console.log('OK: слои соблюдены — core не зависит от UI/страниц, data и media не тянут страницы/UI');
}
