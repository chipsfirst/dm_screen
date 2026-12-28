import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'packaging/set-version.mjs'), 'utf8');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shirma-set-version-'));
function write(rel, text){
  const p = path.join(tmp, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, text);
}
try {
  write('packaging/set-version.mjs', script);
  write('src-tauri/tauri.conf.json', JSON.stringify({ version: '1.0.0' }, null, 2) + '\n');
  write('src-tauri/Cargo.toml', '[package]\r\nname = "shirma-master"\r\nversion = "1.0.0"\r\n');
  write('src-tauri/Cargo.lock', '[[package]]\r\nname = "shirma-master"\r\nversion = "1.0.0"\r\ndependencies = []\r\n');
  write('index.html', '<span id="appVersion">1.0.0</span>\r\n<script src="js/data/app-data.js?v=1.0.0"></script>\r\n');
  write('player.html', '<script src="js/player-screen.js?v=1.0.0"></script>\r\n');
  write('js/app/ui/06-modals.js', "const DATA_VER = '1.0.0';\r\n");

  execFileSync(process.execPath, [path.join(tmp, 'packaging/set-version.mjs'), '2.3.4'], { encoding: 'utf8' });

  const lock = fs.readFileSync(path.join(tmp, 'src-tauri/Cargo.lock'), 'utf8');
  const toml = fs.readFileSync(path.join(tmp, 'src-tauri/Cargo.toml'), 'utf8');
  const html = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
  const player = fs.readFileSync(path.join(tmp, 'player.html'), 'utf8');
  const modals = fs.readFileSync(path.join(tmp, 'js/app/ui/06-modals.js'), 'utf8');
  const conf = JSON.parse(fs.readFileSync(path.join(tmp, 'src-tauri/tauri.conf.json'), 'utf8'));

  if (conf.version !== '2.3.4') throw new Error('tauri.conf.json: версия не обновилась');
  if (!/name = "shirma-master"\r\nversion = "2\.3\.4"/.test(lock)) throw new Error('Cargo.lock: CRLF-версия не обновилась');
  if (!/^version = "2\.3\.4"/m.test(toml)) throw new Error('Cargo.toml: версия не обновилась');
  if (!lock.includes('\r\n') || !toml.includes('\r\n')) throw new Error('CRLF в Cargo-файлах потерян');
  if (!html.includes('<span id="appVersion">2.3.4</span>') || !html.includes('js/data/app-data.js?v=2.3.4')) throw new Error('index.html: версия или ?v= не обновились');
  if (!player.includes('js/player-screen.js?v=2.3.4')) throw new Error('player.html: версия ?v= не обновилась');
  if (modals !== "const DATA_VER = '2.3.4';\r\n") throw new Error('06-modals.js: версия не обновилась');
  console.log('OK: set-version.mjs обновляет версию и сохраняет CRLF');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
