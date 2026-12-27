#!/usr/bin/env node
/* Обновляет версию приложения в местах, которые читают сборка и тесты.
   Использование: node packaging/set-version.mjs 1.12.0 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raw = String(process.argv[2] || '').trim().replace(/^v/, '');
if(!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(raw)){
  console.error('Укажите версию, например: node packaging/set-version.mjs 1.12.0');
  process.exit(1);
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function edit(rel, fn, check){
  const p = path.join(root, rel);
  const before = fs.readFileSync(p, 'utf8');
  const after = fn(before);
  if(!check(after)) throw new Error('Не удалось обновить версию в ' + rel);
  if(after !== before) fs.writeFileSync(p, after);
  console.log('OK: ' + rel);
}

edit('src-tauri/tauri.conf.json', s => {
  const d = JSON.parse(s);
  d.version = raw;
  return JSON.stringify(d, null, 2) + '\n';
}, s => {
  try{ return JSON.parse(s).version === raw; }catch(e){ return false; }
});

edit('index.html', s => s.replace(/(<span id="appVersion">)[^<]*(<\/span>)/, '$1' + raw + '$2'), s => s.includes('<span id="appVersion">' + raw + '</span>'));

edit('js/app/ui/06-modals.js', s => s.replace(/(const DATA_VER\s*=\s*')[^']*(')/, '$1' + raw + '$2'), s => s.includes("const DATA_VER = '" + raw + "'"));

console.log('Версия приложения: ' + raw);
