import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const root = path.resolve(new URL('..', import.meta.url).pathname);
/* Части приложения подключаются в этом порядке в index.html — здесь тот же порядок. */
const APP_PARTS = [
  'js/app/ui/00-modals-markup.js',
  'js/app/core/00-storage.js',
  'js/app/core/00-html.js',
  'js/app/core/01-state-data.js',
  'js/app/core/01-backup.js',
  'js/app/core/01-campaign-data.js',
  'js/app/core/01-state.js',
  'js/app/core/01-profiles.js',
  'js/app/core/02-rules.js',
  'js/app/core/03-battle-model.js',
  'js/app/core/04-schema.js',
  'js/app/core/05-boot-data.js',
  'js/app/ui/02-render-hp.js',
  'js/app/ui/02-render-fields.js',
  'js/app/ui/02-render-statblock.js',
  'js/app/ui/02-render-sheet.js',
  'js/app/ui/02-render-links.js',
  'js/app/ui/02-render-canvas-prefs.js',
  'js/app/ui/02-render.js',
  'js/app/ui/03-ui-settings.js',
  'js/app/ui/03-ui-sound.js',
  'js/app/ui/03-ui-blocks.js',
  'js/app/ui/03-ui.js',
  'js/app/ui/04-import-json.js',
  'js/app/ui/04-events.js',
  'js/app/data/05-rules.js',
  'js/app/ui/06-modals.js',
  'js/app/data/07-bestiary.js',
  'js/app/data/08-content-srd.js',
  'js/app/data/08-content.js',
  'js/app/data/08-content-dice.js',
  'js/app/data/08-content-shop.js',
  'js/app/media/08-music-loader.js',
  'js/app/media/10-map-model.js',
  'js/app/media/10-map.js',
  'js/app/media/10-map-fog.js',
  'js/app/media/10-map-draw.js',
  'js/app/media/10-map-token.js',
  'js/app/media/10-map-files.js',
  'js/app/media/10-map-ui.js',
  'js/app/media/10-map-picker.js',
  'js/app/media/10-map-rooms.js',
  'js/app/media/10-map-ext.js',
  'js/app/ui/11-search.js',
  'js/app/pages/12-sessions-model.js',
  'js/app/pages/12-sessions-html.js',
  'js/app/pages/12-sessions-org.js',
  'js/app/pages/12-sessions-find.js',
  'js/app/pages/12-sessions-history.js',
  'js/app/pages/12-sessions-blocks.js',
  'js/app/pages/12-sessions-rail-mobile.js',
  'js/app/pages/12-sessions-editor-keys.js',
  'js/app/pages/12-sessions-controls.js',
  'js/app/pages/12-sessions-ux.js',
  'js/app/pages/12-sessions-storage.js',
  'js/app/pages/12-sessions-list.js',
  'js/app/pages/12-sessions-list-ui.js',
  'js/app/pages/12-sessions-rail.js',
  'js/app/pages/12-sessions.js',
  'js/app/pages/12-sessions-run.js',
  'js/app/pages/12-sessions-export.js',
  'js/app/pages/13-battle-statblock.js',
  'js/app/pages/13-battle-player.js',
  'js/app/pages/13-battle-log.js',
  'js/app/pages/13-battle-turn.js',
  'js/app/pages/13-battle-plan.js',
  'js/app/pages/13-battle-tags.js',
  'js/app/pages/13-battle-statuses.js',
  'js/app/pages/13-battle-view.js',
  'js/app/pages/13-battle-palette.js',
  'js/app/pages/13-battle-tools.js',
  'js/app/pages/13-battle.js',
  'js/app/pages/13-battle-prepared.js',
  'js/app/pages/13-battle-keys.js',
  'js/app/pages/13-battle-ui.js',
  'js/app/pages/13-battle-effects.js',
  'js/app/pages/14-generators-treasure.js',
  'js/app/pages/14-generators-tables.js',
  'js/app/pages/14-generators-injury.js',
  'js/app/pages/14-generators-improv.js',
  'js/app/pages/14-generators.js',
  'js/app/pages/14-generator-tips.js',
  'js/app/ui/15-cards.js',
  'js/app/ui/16-print.js',
  'js/app/ui/17-sessions-ext.js',
  'js/app/ui/18-map-undo.js',
  'js/app/ui/18-map-fog-room.js',
  'js/app/ui/18-map-ext.js',
  'js/app/ui/19-polish.js',
  'js/app/ui/20-timer.js',
  'js/app/ui/21-favorites.js',
  'js/app/ui/22-hud.js',
  'js/app/ui/23-smoke.js',
  'js/app/ui/24-reference.js',
  'js/app/ui/26-encounter-saved.js',
  'js/app/ui/26-encounter-party.js',
  'js/app/ui/26-encounter-setup.js',
  'js/app/ui/26-encounter.js',
  'js/app/ui/27-character-loader.js',
  'js/app/ui/27-character.js',
  'js/app/ui/27-mob-builder-loader.js',
  'js/app/ui/27-mob-builder.js',
  'js/app/ui/28-home-dashboard.js',
  'js/app/ui/29-table-desk.js',
  'js/app/ui/29-table-mode.js',
  'js/app/media/30-ambience.js',
  'js/app/ui/31-handouts.js',
  'js/app/ui/32-chronicle.js',
  'js/app/ui/33-canvas-minimap.js',
  'js/app/ui/33-canvas-links.js',
  'js/app/ui/33-canvas-arrange.js',
  'js/app/ui/33-canvas-select.js',
  'js/app/ui/33-canvas.js',
  'js/app/ui/34-print-kit.js',
  'js/app/ui/35-content-import.js',
  'js/app/ui/35-content.js',
  'js/app/ui/36-help.js',
  'js/app/ui/37-packs.js',
  'js/app/ui/38-tools.js',
  'js/app/ui/39-commands.js',
  'js/app/ui/40-lazy-print.js',
  'js/app/ui/41-home-quote.js',
  'js/app/ui/42-dm-kit-xp.js',
  'js/app/ui/42-dm-kit-tips.js',
  'js/app/ui/42-dm-kit-recap.js',
  'js/app/ui/42-dm-kit-slides.js',
  'js/app/ui/42-dm-kit.js',
  'js/app/ui/43-calendar.js',
  'js/app/ui/44-inventory.js',
  'js/app/ui/45-scenes.js',
  'js/app/ui/46-knowledge.js',
  'js/app/ui/47-after-battle.js',
  'js/app/ui/48-master-articles.js',
  'js/app/ui/49-afisha.js',
  'js/app/ui/50-escape.js',
  'js/app/ui/51-profiles.js',
  'js/app/99-boot.js',
];
const files = [
  'tests/dom-stub.js',
  'js/data/shop-data.js',
  'js/data/shop-catalog-data.js',
  'js/data/app-data.js',
  'js/data/rules-data.js',
  'js/data/class-progress-data.js',
  'js/data/books-data.js',
  'js/data/srd-data.js',
  'js/data/srd-chars-data.js',
  'js/data/class-levels-ru.js',
  'js/data/subclasses-ru.js',
  'js/data/xphb-chars-data.js',
  'js/data/artificer-ru.js',
  'js/data/conditions-data.js',
  'js/data/content-packs.js',
  'js/data/content-packs-extra.js',
  'js/data/content-packs-more.js',
  'js/data/content-packs-court-academy.js',
  'js/icons.js',
  ...APP_PARTS,
];

const CORE_MODULES = [
  'js/app/ui/00-modals-markup.js',
  'js/app/pages/12-sessions-list-ui.js',
  'js/app/pages/12-sessions-rail.js',
  'js/app/pages/12-sessions-storage.js',
  'js/app/media/10-map-model.js',
  'js/app/data/08-content-srd.js',
  'js/app/media/10-map-files.js',
  'js/app/pages/12-sessions-list.js',
  'js/app/ui/03-ui-sound.js',
  'js/app/data/08-content-dice.js',
  'js/app/data/08-content-shop.js',
  'js/app/media/10-map-fog.js',
  'js/app/media/10-map-token.js',
  'js/app/media/10-map-draw.js',
  'js/app/ui/03-ui-settings.js',
  'js/app/media/10-map-picker.js',
  'js/app/media/10-map-rooms.js',
  'js/app/pages/12-sessions-rail-mobile.js',
  'js/app/pages/12-sessions-editor-keys.js',
  'js/app/pages/12-sessions-controls.js',
  'js/app/pages/12-sessions-ux.js',
  'js/app/pages/12-sessions-history.js',
  'js/app/pages/12-sessions-blocks.js',
  'js/app/pages/12-sessions-find.js',
  'js/app/core/01-campaign-data.js',
  'js/app/core/01-state.js',
  'js/app/data/05-rules.js',
  'js/app/ui/06-modals.js',
  'js/app/data/08-content.js',
  'js/app/pages/12-sessions.js',
  'js/app/pages/12-sessions-run.js',
  'js/app/pages/13-battle-statblock.js',
  'js/app/pages/13-battle-player.js',
  'js/app/pages/13-battle-log.js',
  'js/app/pages/13-battle-turn.js',
  'js/app/pages/13-battle-plan.js',
  'js/app/pages/13-battle-tags.js',
  'js/app/pages/13-battle-statuses.js',
  'js/app/pages/13-battle-view.js',
  'js/app/pages/13-battle-palette.js',
  'js/app/pages/13-battle-tools.js',
  'js/app/pages/13-battle.js',
  'js/app/pages/13-battle-prepared.js',
  'js/app/pages/13-battle-keys.js',
  'js/app/data/07-bestiary.js',
  'js/app/media/10-map-ext.js',
  'js/app/media/10-map-ui.js',
  'js/app/media/10-map.js',
  'js/app/pages/13-battle-ui.js',
  'js/app/pages/14-generators-treasure.js',
  'js/app/pages/14-generators-tables.js',
  'js/app/pages/14-generators-injury.js',
  'js/app/pages/14-generators-improv.js',
  'js/app/pages/14-generators.js',
  'js/app/pages/14-generator-tips.js',
  'js/app/media/08-music-loader.js',
  'js/app/pages/12-sessions-export.js',
  'js/app/99-boot.js',
  'js/app/pages/12-sessions-model.js',
  'js/app/pages/12-sessions-html.js',
  'js/app/pages/12-sessions-org.js',
  'js/app/pages/13-battle-effects.js',
  'js/app/ui/11-search.js',
  'js/app/ui/38-tools.js',
  'js/app/ui/39-commands.js',
  'js/app/ui/40-lazy-print.js',
  'js/app/ui/41-home-quote.js',
  'js/app/ui/42-dm-kit-xp.js',
  'js/app/ui/42-dm-kit-tips.js',
  'js/app/ui/42-dm-kit-recap.js',
  'js/app/ui/42-dm-kit-slides.js',
  'js/app/ui/42-dm-kit.js',
  'js/app/ui/15-cards.js',
  'js/app/ui/33-canvas-minimap.js',
  'js/app/ui/33-canvas-links.js',
  'js/app/ui/33-canvas-arrange.js',
  'js/app/ui/33-canvas-select.js',
  'js/app/ui/33-canvas.js',
  'js/app/ui/16-print.js',
  'js/app/ui/17-sessions-ext.js',
  'js/app/ui/18-map-undo.js',
  'js/app/ui/18-map-fog-room.js',
  'js/app/ui/18-map-ext.js',
  'js/app/ui/20-timer.js',
  'js/app/core/00-storage.js',
  'js/app/core/00-html.js',
  'js/app/core/01-state-data.js',
  'js/app/core/01-backup.js',
  'js/app/core/01-profiles.js',
  'js/app/core/02-rules.js',
  'js/app/core/03-battle-model.js',
  'js/app/core/04-schema.js',
  'js/app/core/05-boot-data.js',
  'js/app/ui/02-render-hp.js',
  'js/app/ui/02-render-fields.js',
  'js/app/ui/02-render-statblock.js',
  'js/app/ui/02-render-sheet.js',
  'js/app/ui/02-render-links.js',
  'js/app/ui/02-render-canvas-prefs.js',
  'js/app/ui/02-render.js',
  'js/app/ui/03-ui-blocks.js',
  'js/app/ui/03-ui.js',
  'js/app/ui/04-import-json.js',
  'js/app/ui/04-events.js',
  'js/app/ui/19-polish.js',
  'js/app/ui/21-favorites.js',
  'js/app/ui/23-smoke.js',
  'js/app/ui/24-reference.js',
  'js/app/media/30-ambience.js',
  'js/app/ui/22-hud.js',
  'js/app/ui/26-encounter-saved.js',
  'js/app/ui/26-encounter-party.js',
  'js/app/ui/26-encounter-setup.js',
  'js/app/ui/26-encounter.js',
  'js/app/ui/27-character-loader.js',
  'js/app/ui/27-mob-builder-loader.js',
  'js/app/ui/28-home-dashboard.js',
  'js/app/ui/29-table-desk.js',
  'js/app/ui/29-table-mode.js',
  'js/app/ui/31-handouts.js',
  'js/app/ui/32-chronicle.js',
  'js/app/ui/43-calendar.js',
  'js/app/ui/44-inventory.js',
  'js/app/ui/45-scenes.js',
  'js/app/ui/46-knowledge.js',
  'js/app/ui/47-after-battle.js',
  'js/app/ui/48-master-articles.js',
  'js/app/ui/49-afisha.js',
  'js/app/ui/50-escape.js',
  'js/app/ui/51-profiles.js',
  'js/app/ui/35-content-import.js',
  'js/app/ui/35-content.js',
  'js/app/ui/36-help.js',
  'js/app/ui/37-packs.js',
];
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const f of CORE_MODULES) {
  if (!indexHtml.includes(`type="module" src="${f}`)) {
    console.error(`МОДУЛЬ не подключён как module: ${f}`);
    process.exit(1);
  }
}

const ctx = vm.createContext({ console, process });
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const ESM_PARTS = new Set([...CORE_MODULES, 'js/app/media/09-music.js', 'js/app/media/09-music-data.js', 'js/app/media/09-music-player.js', 'js/app/media/09-music-ui.js']);
const stripModule = (src) => src
  .replace(/^import\s+[^;]+;\s*$/gm, '')
  .replace(/^export\s*\{[^}]*\};\s*$/gm, '')
  .replace(/^export\s+(?=(?:const|let|var|function|class)\b)/gm, '');
const readVm = (f) => stripModule(read(f));

/* 1. Каждая часть должна быть синтаксически целой сама по себе. */
for (const f of APP_PARTS) {
  try {
    new vm.Script(readVm(f), { filename: f });
  } catch (err) {
    console.error(`СИНТАКСИС в ${f}: ${err && err.message}`);
    process.exit(1);
  }
}

/* 2. Поведение проверяем на склейке в том же порядке, что и в index.html. */
for (const f of files.filter((f) => !APP_PARTS.includes(f))) {
  try {
    vm.runInContext(read(f), ctx, { filename: f });
  } catch (err) {
    console.error(`ОШИБКА при загрузке ${f}: ${err && err.message}`);
    process.exit(1);
  }
}
try {
  const CONCAT_PARTS = (() => { const parts = APP_PARTS.slice(); const j = parts.indexOf('js/app/pages/12-sessions.js'); if (j >= 0) parts.splice(j, 0, 'js/app/pages/12-sessions-core.js');
  const k = parts.indexOf('js/app/data/07-bestiary.js'); if (k >= 0) parts.splice(k, 0, 'js/app/data/09-statblock-import.js');
  const h = parts.indexOf('js/app/pages/12-sessions-storage.js'); if (h >= 0) parts.splice(h, 0, 'js/app/pages/12-sessions-hooks.js');
  const i = parts.indexOf('js/app/media/10-map-model.js'); parts.splice(i < 0 ? 0 : i, 0, 'js/app/media/10-map-state.js');
  const w = parts.indexOf('js/app/ui/35-content.js'); if (w >= 0) parts.splice(w, 0, 'js/app/ui/35-content-data.js');
  const pk = parts.indexOf('js/app/ui/34-print-kit.js'); if (pk >= 0) { parts.splice(pk, 0, 'js/app/ui/34-print-kit-sheets.js'); parts.splice(pk, 0, 'js/app/ui/34-print-kit-tents.js'); } return parts; })();
vm.runInContext(CONCAT_PARTS.map(readVm).join(''), ctx, { filename: 'app.js' });
} catch (err) {
  console.error(`ОШИБКА при загрузке приложения: ${err && err.message}`);
  process.exit(1);
}

function fail(msg) {
  console.error(`ОШИБКА: ${msg}`);
  process.exit(1);
}

try {
  const blocks = vm.runInContext('blocks.length', ctx);
  const presets = vm.runInContext('MOB_PRESETS.length', ctx);
  console.log(`OK: приложение загрузилось, блоков ${blocks}, пресетов ${presets}`);

const storeApi = vm.runInContext("typeof window.ShiraStore === 'object' && typeof window.ShiraStore.text === 'function' && typeof window.ShiraStore.setJson === 'function'", ctx);
if (!storeApi) fail('не загрузилось единое хранилище ShiraStore');
console.log('OK: единое хранилище ShiraStore подключено');
} catch (err) {
  fail(`приложение не инициализировалось: ${err && err.message}`);
}

/* ── Вкладки: кнопки и экраны в разметке ── */
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const tabButtons = [...html.matchAll(/data-tab="([a-z]+)"/g)].map((m) => m[1]);
const views = [...html.matchAll(/id="view-([a-z]+)"/g)].map((m) => m[1]);
const tabOrder = [...new Set(tabButtons)];

/* «Монстры» и «Ширма» делят один экран #view-chars */
const VIEW_ALIAS = { monsters: 'chars' };
const viewOf = (tab) => VIEW_ALIAS[tab] || tab;

const missingView = tabOrder.filter((t) => !views.includes(viewOf(t)));
const extraView = views.filter((t) => !tabOrder.some((tab) => viewOf(tab) === t));

if (missingView.length) fail(`нет экрана view-*: ${missingView.join(', ')}`);
if (extraView.length) fail(`экран без кнопки вкладки: ${extraView.join(', ')}`);
console.log(`OK: вкладки совпадают — ${tabOrder.join(', ')}`);

/* ── Экраны вкладок: прямые потомки .main, без вложенности и пустых экранов ── */
const divStack = [];
const structuralTags = /<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<\/?(?:div|main)\b[^>]*>/gi;
for (const m of html.matchAll(structuralTags)) {
  const tag = m[0];
  if (tag.startsWith('<!--') || /^<(script|style)\b/i.test(tag)) continue;
  if (/^<\/(?:div|main)\b/i.test(tag)) { divStack.pop(); continue; }
  const cls = (tag.match(/class="([^"]*)"/) || [])[1] || '';
  const classes = cls.split(/\s+/).filter(Boolean);
  const id = (tag.match(/id="([^"]*)"/) || [])[1] || '';
  if (classes.includes('tabview')) {
    const parent = divStack[divStack.length - 1];
    if (!parent || !parent.classes.includes('main')) fail(`экран ${id} должен быть прямым потомком .main`);
  }
  divStack.push({ classes, id });
}
if (divStack.length) fail(`в index.html не закрыто div/main: ${divStack.length}`);
const viewBlocks = [...html.matchAll(/<div class="tabview(?:\s+[^"]*)?" id="view-([a-z]+)"[^>]*>/g)];
for (let i = 0; i < viewBlocks.length; i++) {
  const start = viewBlocks[i].index;
  const end = i + 1 < viewBlocks.length ? viewBlocks[i + 1].index : html.length;
  const text = html.slice(start, end).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (text.length < 20) fail(`экран view-${viewBlocks[i][1]} пустой`);
}
if (viewBlocks.length !== views.length) fail(`экранов tabview ${viewBlocks.length}, а view-* ${views.length}`);
console.log(`OK: экраны вкладок — прямые потомки .main, не пустые (${viewBlocks.length})`);

/* ── ARIA-вкладки: роль, связи и ровно одна выбранная ── */
const tabTags = [...html.matchAll(/<button[^>]*data-tab="([a-z]+)"[^>]*>/g)];
const badTabs = tabTags.filter((m) => !/role="tab"/.test(m[0]) || !/aria-controls="view-/.test(m[0]) || !/aria-selected="(?:true|false)"/.test(m[0]));
if (badTabs.length) fail(`вкладки без ARIA: ${badTabs.map((m) => m[1]).join(', ')}`);
const selectedTabs = tabTags.filter((m) => /aria-selected="true"/.test(m[0]));
if (selectedTabs.length !== 1) fail(`выбранных вкладок ${selectedTabs.length}, ожидалась одна`);
const badPanels = viewBlocks.filter((m) => !/role="tabpanel"/.test(m[0]) || !/aria-labelledby="tab-/.test(m[0]));
if (badPanels.length) fail(`панели без ARIA: ${badPanels.map((m) => m[1]).join(', ')}`);
console.log(`OK: ARIA-вкладки — ${tabTags.length} кнопок, одна выбрана, панели связаны`);

/* ── Музыка: элементы, без которых плеер молча не работает ── */
const musicIds = [
  'musicAudio', 'musicBar', 'mbPrev', 'mbPlay', 'mbNext', 'mbTitle', 'mbTitleText', 'mbMute', 'mbVol',
  'musicImport', 'musicFileInput', 'musicNewList', 'musicPlayAll', 'musicShuffle', 'musicRepeat',
  'musicLists', 'musicTracks', 'musicListTitle', 'musicListCount', 'musicRename', 'musicDelete',
  'musicAddFromLib', 'musicStorage', 'musicPickModal', 'musicPickList', 'musicPickSearch', 'musicPickAdd', 'musicPickClose',
];
const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
const lostIds = musicIds.filter((id) => !htmlIds.has(id));
if (lostIds.length) fail(`во вкладке «Музыка» нет элементов: ${lostIds.join(', ')}`);
console.log(`OK: элементы плеера на месте (${musicIds.length})`);

/* ── Экспорт: музыка входит в резервную копию, аудио — нет ── */
const appSrc = APP_PARTS.map(read).join('');
const exportLine = appSrc.split('\n').find((l) => l.includes('version:5') && l.includes('return {'));
if (!exportLine) fail('в экспорте нет version:5');
if (!exportLine.includes('musicMetaSnapshot()')) fail('в экспорте нет описания плейлистов');
if (/music:\s*music\b/.test(exportLine)) fail('в экспорт попали сами треки, а не описание');
console.log('OK: резервная копия v5 с плейлистами и без аудио');

/* ── Версии: appVersion, tauri.conf.json и Cargo.toml должны совпадать ── */
const appVersion = (html.match(/id="appVersion"[^>]*>([^<]+)</) || [])[1];
const tauriConf = JSON.parse(fs.readFileSync(path.join(root, 'src-tauri/tauri.conf.json'), 'utf8'));
const cargo = fs.readFileSync(path.join(root, 'src-tauri/Cargo.toml'), 'utf8');
const cargoVersion = (cargo.match(/^version\s*=\s*"([^"]+)"/m) || [])[1];
if (!appVersion) fail('в index.html нет #appVersion');
if (appVersion !== tauriConf.version) fail(`appVersion ${appVersion} ≠ tauri.conf.json ${tauriConf.version}`);
if (appVersion !== cargoVersion) fail(`appVersion ${appVersion} ≠ Cargo.toml ${cargoVersion}`);
const assetVersions = [...new Set([...html.matchAll(/[?&]v=([^"&]+)/g)].map((m) => m[1]))];
const badVersions = assetVersions.filter((v) => v !== appVersion);
if (badVersions.length) fail(`версии ассетов не совпадают: ${badVersions.join(', ')}`);
const modalsSrc = fs.readFileSync(path.join(root, 'js/app/ui/06-modals.js'), 'utf8');
const dataVer = (modalsSrc.match(/const DATA_VER\s*=\s*'([^']+)'/) || [])[1];
if (!dataVer) fail('в js/app/ui/06-modals.js нет DATA_VER');
if (dataVer !== appVersion) fail(`DATA_VER ${dataVer} ≠ appVersion ${appVersion}`);
const lazyPrintSrc = fs.readFileSync(path.join(root, 'js/app/ui/40-lazy-print.js'), 'utf8');
if (/1\.11\.4/.test(lazyPrintSrc)) fail('в js/app/ui/40-lazy-print.js остался устаревший fallback версии');
console.log(`OK: версия совпадает везде — ${appVersion} (${assetVersions.length} версия ассетов)`);
console.log('OK: DATA_VER совпадает с appVersion');

if (/fonts\.googleapis|fonts\.gstatic/.test(html)) fail('внешние Google Fonts нарушают офлайн-режим');
if (!tauriConf.app || !tauriConf.app.security || !tauriConf.app.security.csp) fail('в tauri.conf.json не задан CSP');
const metaCsp = (html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/) || [])[1] || '';
if (!metaCsp) fail('в index.html нет meta CSP для веб-версии');
if (/script-src[^;]*(unsafe-inline|unsafe-eval)/.test(metaCsp)) fail('meta CSP разрешает inline/eval скрипты');
console.log('OK: шрифты локальные, CSP задан');

/* ── wow-data.js грузится лениво, но обязан попасть в сборку ── */
if (/<script[^>]+wow-data\.js/.test(html)) fail('wow-data.js снова подключён тегом script — старт станет тяжелее');
const packSrc = fs.readFileSync(path.join(root, 'packaging/pack_web.sh'), 'utf8');
if (!packSrc.includes('js/data')) fail('pack_web.sh не копирует js/data — данные не попадут в сборку');
if (!fs.existsSync(path.join(root, 'js/data/wow-data.js'))) fail('нет js/data/wow-data.js — ленивая загрузка сломается');
if (!fs.existsSync(path.join(root, 'js/data/master-articles-data.js'))) fail('нет js/data/master-articles-data.js — раздел «Мастеру» не загрузится');
console.log('OK: wow-data.js не грузится на старте и копируется в сборку');

/* ── Модалки: у каждой должна быть текстовая метка для скринридера ── */
const modalStarts = [...html.matchAll(/<div class="modal" id="([^"]+)"[^>]*>/g)];
const noLabel = modalStarts.filter((m, i) => {
  const start = m.index;
  const next = modalStarts[i + 1];
  const seg = html.slice(start, next ? next.index : html.length);
  if (/aria-label(?:ledby)?=/.test(m[0])) return false;
  const head = (seg.match(/<div class="modal-head">([\s\S]*?)<\/div>/) || [])[1];
  const text = head ? head.replace(/<[^>]+>/g, '').replace(/✕/g, '').trim() : '';
  return text.length < 2 && !/aria-label=/.test(seg.slice(0, 1200));
});
if (noLabel.length) fail(`модалки без текстовой метки: ${noLabel.map((m) => m[1]).join(', ')}`);
console.log(`OK: у всех модалок есть метка (${modalStarts.length})`);

/* ── getElementById: новые опечатки в id не должны проходить незамеченными ── */
const declaredIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
const dynamicIds = new Set([...appSrc.matchAll(/(?:\bid=|\.id\s*=)\s*\\?["']([A-Za-z][\w-]*)\\?["']/g)].map((m) => m[1]));
const legacyIds = new Set([
  'btnRollShort', 'btnSound', 'btnTimer', 'crumbsRoot', 'mapAddMarker', 'mapDup', 'mapGrid',
  'mapGridStep', 'mapLock', 'mapPen', 'mapPenClear', 'mapPlaceHint', 'markerColor', 'markerCtl',
  'markerDel', 'markerDone', 'markerName', 'markerRename', 'search',
  'btnTheme', 'soundMenu', 'homeSaveDirStatus', 'homeCheatList', 'homeAbout',
  'dashTraining', 'pultChronicle', 'pultTableMode',
]);
const usedIds = new Set([...appSrc.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]));
const unknownIds = [...usedIds].filter((id) => !declaredIds.has(id) && !dynamicIds.has(id) && !legacyIds.has(id));
if (unknownIds.length) fail(`getElementById ищет несуществующие id: ${unknownIds.join(', ')}`);
console.log(`OK: все id из кода существуют (${usedIds.size}, известных легаси — ${legacyIds.size})`);

/* ── Новые модули: справочник, прогрессия, встречи, персонаж, печать и Пульт ── */
const rules = vm.runInContext('RULES_DATA', ctx);
if(!Array.isArray(rules) || rules.length < 50) fail(`справочник: статей ${rules && rules.length}, ожидалось не меньше 50`);
const ruleCats = vm.runInContext('RULES_CATEGORIES.length', ctx);
if(ruleCats < 6) fail(`справочник: категорий ${ruleCats}, ожидалось не меньше 6`);

/* ── Бестиарий: инициатива сверяется с локальным исходником ── */
const bestiary = (() => {
  const c = { window:{} };
  vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/data/bestiary-data.js'), 'utf8'), c);
  return Array.isArray(c.window.BESTIARY) ? c.window.BESTIARY : [];
})();
const monsterSource = JSON.parse(fs.readFileSync(path.join(root, 'data/monsters2024.json'), 'utf8'));
const sourceByEn = new Map(monsterSource.map(m => [m.name, m]));
const normInit = v => String(v || '').replace(/[–—−]/g, '-').replace(/\s+/g, ' ').trim();
const initDiffs = bestiary.filter(m => {
  const src = sourceByEn.get(m.en);
  return src && src.initiative && normInit(m.init) !== normInit(src.initiative);
});
if(initDiffs.length) fail(`бестиарий: инициатива расходится с data/monsters2024.json — ${initDiffs.map(m => `${m.n}: ${m.init} ≠ ${sourceByEn.get(m.en).initiative}`).join('; ')}`);
console.log(`OK: бестиарий — инициатива сверена с исходником (${bestiary.length} записей)`);

const progress = vm.runInContext('CLASS_PROGRESS', ctx);
const classes = Object.keys(progress || {});
if(classes.length !== 12) fail(`прогрессия: классов ${classes.length}, ожидалось 12`);
for(const [name, cls] of Object.entries(progress || {})){
  const levels = Object.keys(cls.features || {});
  if(levels.length !== 20 || levels[0] !== '1' || levels[19] !== '20') {
    fail(`прогрессия: у класса ${name} не 20 уровней`);
  }
  if(!cls.subclass || !cls.subclass.name_ru) fail(`прогрессия: у класса ${name} нет подкласса`);
}

for(const name of ['openRulesPanel','openCharacterBuilder','openPrintAllCards','buildBattleTrackerSheet','openPrintBattle','renderHomeDashboard','buildConditionSheets','buildStateTokenSheets','buildInitTokenSheets','openContentPacks']){
  if(typeof vm.runInContext(name, ctx) !== 'function') fail(`не загружена функция ${name}`);
}
const conditionCount = vm.runInContext('CONDITIONS_2024.length', ctx);
if(conditionCount !== 15) fail(`состояния: ${conditionCount}, ожидалось 15`);
const packPresets = vm.runInContext('CONTENT_PACK_PRESETS', ctx);
if(!Array.isArray(packPresets) || packPresets.length < 7) fail(`контент-паки: паков ${packPresets && packPresets.length}, ожидалось не меньше 7`);
const packItems = packPresets.reduce((n,p)=> n + (p.items || []).length, 0);
if(packItems < 270) fail(`контент-паки: записей ${packItems}, ожидалось не меньше 270`);

const backup = vm.runInContext('buildBackupPayload()', ctx);
if(!backup || backup.version !== 5) fail('резервная копия: неверная версия');
for(const key of ['blocks','media','sessions','map','battle','battleLog','battleTurn','music','ambience','templates','sessionTemplates']){
  if(!(key in backup)) fail(`резервная копия: нет поля ${key}`);
}
console.log(`OK: новые модули загружены — статей ${rules.length}, классов ${classes.length}, бэкап v${backup.version}`);

const ambienceFiles = ['rain.mp3','wind.ogg','fire.m4a','tavern.ogg','cave.ogg'];
for(const file of ambienceFiles){
  if(!fs.existsSync(path.join(root, 'assets/ambience', file))) fail(`нет атмосферного звука: ${file}`);
}
console.log(`OK: атмосферные звуки на месте (${ambienceFiles.length})`);

/* ── HTML: уникальные id и все app-скрипты в тестовом списке ── */
const allIds = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const seenIds = new Set();
const duplicateIds = new Set();
allIds.forEach((id) => {
  if(seenIds.has(id)) duplicateIds.add(id);
  else seenIds.add(id);
});
if(duplicateIds.size) fail(`дубли id: ${[...duplicateIds].join(', ')}`);

const appScripts = [...html.matchAll(/<script[^>]+src="(js\/app\/[^"?]+)(?:\?[^"]*)?"/g)].map((m) => m[1]);
const missingFromTests = appScripts.filter((f) => !APP_PARTS.includes(f));
const lazyParts = JSON.parse(fs.readFileSync(new URL('../packaging/lazy-entries.json', import.meta.url), 'utf8'));
const extraInTests = APP_PARTS.filter((f) => !appScripts.includes(f) && !lazyParts.includes(f));
if(missingFromTests.length) fail(`скрипты не проверяются: ${missingFromTests.join(', ')}`);
if(extraInTests.length) fail(`в тестах лишние скрипты: ${extraInTests.join(', ')}`);
console.log(`OK: id уникальны (${allIds.length}), все app-скрипты в тестах (${appScripts.length})`);

/* ── Прямой localStorage допустим только в слое хранилища и окне игроков ── */
function collectAppJs(dir){
  const out = [];
  for(const name of fs.readdirSync(dir)){
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if(stat.isDirectory()) out.push(...collectAppJs(full));
    else if(name.endsWith('.js')) out.push(full);
  }
  return out;
}
const storageAllowed = new Set([path.join(root, 'js/app/core/00-storage.js')]);
const directStorage = collectAppJs(path.join(root, 'js/app'))
  .filter((file) => !storageAllowed.has(file))
  .filter((file) => /localStorage\./.test(fs.readFileSync(file, 'utf8')))
  .map((file) => path.relative(root, file));
if(directStorage.length) fail(`прямой localStorage вне ShiraStore: ${directStorage.join(', ')}`);
console.log('OK: localStorage используется только через ShiraStore');

/* ── Реестр ключей shirma_*: незнакомые ключи ловим до релиза ── */
const storageRegistry = JSON.parse(fs.readFileSync(new URL('../packaging/storage-keys.json', import.meta.url), 'utf8'));
const currentKeys = storageRegistry.current || [];
const legacyKeys = storageRegistry.legacy || [];
const registryKeys = new Set([...currentKeys, ...legacyKeys]);
if(registryKeys.size !== currentKeys.length + legacyKeys.length) fail('в реестре storage-keys.json есть дубли ключей');
const usedStorageKeys = new Set();
for(const file of collectAppJs(path.join(root, 'js/app')).concat(path.join(root, 'js/player-screen.js'))){
  const src = fs.readFileSync(file, 'utf8');
  for(const m of src.matchAll(/['"](shirma_[a-z0-9_]+)['"]/g)) usedStorageKeys.add(m[1]);
}
const unknownKeys = [...usedStorageKeys].filter((key) => !registryKeys.has(key));
if(unknownKeys.length) fail(`неизвестные ключи хранилища: ${unknownKeys.join(', ')}`);
console.log(`OK: реестр ключей хранилища — ${registryKeys.size} ключей (${legacyKeys.length} legacy), неизвестных нет`);
