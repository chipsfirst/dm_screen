import fs from 'node:fs';
import path from 'node:path';

const out = process.argv[2] || 'dist';
const htmlPath = path.join(out, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const version = (html.match(/<span id="appVersion">([^<]+)<\/span>/) || [])[1] || Date.now().toString(36);
const q = '?v=' + encodeURIComponent(version);

html = html.replace(/(<script type="module" src="[^"?]+\.js)(["'])/g, `$1${q}$2`);

function stampDir(dir){
  for(const name of fs.readdirSync(dir)){
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if(stat.isDirectory()){ stampDir(full); continue; }
    if(!name.endsWith('.js')) continue;
    const src = fs.readFileSync(full, 'utf8');
    const next = src.replace(/(from\s+['"][^'"]+\.js)(["'])/g, `$1${q}$2`);
    if(next !== src) fs.writeFileSync(full, next);
  }
}
stampDir(path.join(out, 'js/app'));
fs.writeFileSync(htmlPath, html);
console.log(`Модули проштампованы: ${q}`);
