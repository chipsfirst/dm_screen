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
const rawRe = raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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

edit('index.html', s => s
  .replace(/(<span id="appVersion">)[^<]*(<\/span>)/, '$1' + raw + '$2')
  .replace(/(\?v=)[^"'&\s>]+/g, '$1' + raw), s => {
  if(!s.includes('<span id="appVersion">' + raw + '</span>')) return false;
  const versions = [...s.matchAll(/[?&]v=([^"'&\s>]+)/g)].map(m => m[1]);
  return versions.length > 0 && versions.every(v => v === raw);
});

edit('player.html', s => s.replace(/(\?v=)[^"'&\s>]+/g, '$1' + raw), s => {
  const versions = [...s.matchAll(/[?&]v=([^"'&\s>]+)/g)].map(m => m[1]);
  return versions.length > 0 && versions.every(v => v === raw);
});

edit('js/app/ui/06-modals.js', s => s.replace(/(const DATA_VER\s*=\s*')[^']*(')/, '$1' + raw + '$2'), s => s.includes("const DATA_VER = '" + raw + "'"));

edit('src-tauri/Cargo.toml', s => s.replace(/(^\[package\][\s\S]*?\r?\nversion\s*=\s*")[^"]*(")/m, '$1' + raw + '$2'), s => new RegExp('^\\[package\\][\\s\\S]*?\\r?\\nversion\\s*=\\s*"' + rawRe + '"', 'm').test(s));

edit('src-tauri/Cargo.lock', s => s.replace(/(\[\[package\]\]\r?\nname = "shirma-master"\r?\nversion = ")[^"]*(")/, '$1' + raw + '$2'), s => new RegExp('\\[\\[package\\]\\]\\r?\\nname = "shirma-master"\\r?\\nversion = "' + rawRe + '"').test(s));

console.log('Версия приложения: ' + raw);
