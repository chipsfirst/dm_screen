import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const url = pathToFileURL(path.resolve(process.argv[2] || 'dist', 'index.html')).href;
const browser = await chromium.launch();
try {
  await Promise.all([1440, 390].map(async width => {
    const mobile = width < 500;
    const context = await browser.newContext({ viewport:{ width, height: mobile ? 844 : 900 }, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    await context.addInitScript(() => { try{ localStorage.setItem('shirma_theme_v1', 'light'); }catch(e){} });

    const click = selector => mobile ? page.tap(selector) : page.click(selector);
    const waitReload = () => page.waitForNavigation({ waitUntil:'load' }).catch(() => {});
    const openModal = async () => {
      await click('#coverProfiles');
      await page.waitForSelector('#profilesModal', { state:'visible' });
      await page.waitForSelector('#pfList .pf-row');
    };

    await page.goto(url);
    await page.waitForSelector('#coverProfiles', { state:'visible' });
    await openModal();
    assert.equal(await page.locator('#pfList .pf-row').count(), 1, 'должна быть одна кампания по умолчанию');
    assert.equal((await page.evaluate(() => ShiraProfiles.active().name)), 'Моя кампания');
    assert(await page.evaluate(() => !!ShiraStore.json('shirma_campaign_profiles_v1', null)), 'реестр профилей не сохранён');

    await page.fill('#pfNewName', 'Пещеры Севера');
    let nav = waitReload();
    await click('#pfCreate');
    await page.waitForSelector('#uiModal', { state:'visible' });
    await click('#uiOk');
    await nav;
    await page.waitForSelector('#coverProfiles', { state:'visible' });
    assert.equal(await page.evaluate(() => ShiraProfiles.active().name), 'Пещеры Севера');
    assert.equal(await page.evaluate(() => blocks.length), 0, 'новая кампания должна быть пустой');

    await page.evaluate(() => { blocks.push(makeBlock('note', 'Заметка Севера')); save(); });
    await page.waitForTimeout(450);
    const backupRec = await page.evaluate(async () => {
      const r = window.ShiraAutoBackup.makeNow('manual');
      const ok = await r.promise;
      return { saved:r.saved, ok, id:r.id, count:window.ShiraAutoBackup.list().length };
    });
    assert.equal(backupRec.saved, true, 'не удалось создать автокопию');
    assert.equal(backupRec.ok, true, 'автокопия не записалась');
    assert.ok(backupRec.id, 'у автокопии нет id');
    if(width === 1440){
      await page.waitForTimeout(2300);
      const autoSaved = await page.evaluate(async () => {
        const snap = await ShiraProfiles._idb.get(ShiraProfiles.activeId());
        return !!(snap && Array.isArray(snap.blocks) && snap.blocks.some(b => b.title === 'Заметка Севера'));
      });
      assert.equal(autoSaved, true, 'автосохранение профиля не сработало');
    }

    await openModal();
    assert.equal(await page.locator('#pfList .pf-row').count(), 2, 'после создания должно быть две кампании');
    const defaultSwitch = page.locator('#pfList .pf-row:not(.active) [data-pf-switch]').first();
    nav = waitReload();
    await (mobile ? defaultSwitch.tap() : defaultSwitch.click());
    await page.waitForSelector('#uiModal', { state:'visible' });
    await click('#uiOk');
    await nav;
    await page.waitForSelector('#coverProfiles', { state:'visible' });
    assert.equal(await page.evaluate(() => ShiraProfiles.active().name), 'Моя кампания');
    assert.equal(await page.evaluate(() => blocks.some(b => b.title === 'Заметка Севера')), false, 'карточка чужой кампании попала в текущую');
    assert.equal(await page.evaluate(id => window.ShiraAutoBackup.list().some(x => x.id === id), backupRec.id), false, 'автокопия другой кампании видна в текущей');
    assert.equal(await page.evaluate(id => window.ShiraAutoBackup.restore(id), backupRec.id), false, 'можно восстановить автокопию другой кампании');

    await openModal();
    const backBtn = page.locator('#pfList .pf-row', { hasText:'Пещеры Севера' }).locator('[data-pf-switch]');
    nav = waitReload();
    await (mobile ? backBtn.tap() : backBtn.click());
    await page.waitForSelector('#uiModal', { state:'visible' });
    await click('#uiOk');
    await nav;
    await page.waitForSelector('#coverProfiles', { state:'visible' });
    assert.equal(await page.evaluate(() => ShiraProfiles.active().name), 'Пещеры Севера');
    assert.equal(await page.evaluate(() => blocks.some(b => b.title === 'Заметка Севера')), true, 'карточка кампании не восстановлена');
    assert.equal(await page.evaluate(id => window.ShiraAutoBackup.list().some(x => x.id === id), backupRec.id), true, 'автокопия кампании потерялась после переключения');

    await openModal();
    const renameBtn = page.locator('#pfList .pf-row.active [data-pf-rename]');
    await (mobile ? renameBtn.tap() : renameBtn.click());
    await page.waitForSelector('#uiInput:not([hidden])');
    await page.fill('#uiInput', 'Ледяные пещеры');
    await click('#uiOk');
    await page.waitForSelector('#pfList .pf-row.active:has-text("Ледяные пещеры")');

    const downloadPromise = page.waitForEvent('download');
    await click('#pfExport');
    const download = await downloadPromise;
    const backupPath = `/tmp/shirma-profiles-${width}.json`;
    await download.saveAs(backupPath);
    const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
    assert.ok(backup.profiles && Array.isArray(backup.profiles.list) && backup.profiles.list.length === 2, 'экспорт не содержит все кампании');
    assert.ok(backup.profiles.list.some(p => p.name === 'Ледяные пещеры' && p.data && p.data.blocks.length === 1), 'в экспорте нет данных активной кампании');
    assert.ok(backup.profiles.list.some(p => p.name === 'Моя кампания' && p.data && p.data.blocks.length > 0), 'в экспорте нет данных второй кампании');
    assert.ok(!('media' in backup.profiles.list[0].data), 'медиа не должно дублироваться в профилях');

    await openModal();
    const delBtn = page.locator('#pfList .pf-row:not(.active) [data-pf-del]');
    await (mobile ? delBtn.tap() : delBtn.click());
    await page.waitForSelector('#uiModal', { state:'visible' });
    await click('#uiOk');
    await page.waitForSelector('#uiModal', { state:'hidden' });
    await page.waitForFunction?.(() => true).catch?.(() => {});
    assert.equal(await page.evaluate(() => ShiraProfiles.list().length), 1, 'удаление второй кампании не сработало');
    await click('[data-pf-close]');
    await page.waitForSelector('#profilesModal', { state:'hidden' });

    nav = waitReload();
    await page.setInputFiles('#fileInput', backupPath);
    await page.waitForSelector('#uiModal', { state:'visible' });
    await click('#uiOk');
    await nav;
    await page.waitForTimeout(1000);
    await page.waitForSelector('#coverProfiles', { state:'visible' });
    assert.equal(await page.evaluate(() => ShiraProfiles.list().length), 2, 'импорт не восстановил профили');
    assert.equal(await page.evaluate(() => ShiraProfiles.active().name), 'Ледяные пещеры');
    assert.equal(await page.evaluate(() => blocks.some(b => b.title === 'Заметка Севера')), true, 'импорт не восстановил активную кампанию');

    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'горизонтальное переполнение');
    assert.deepEqual(errors, []);
    console.log('OK', width);
    await context.close();
  }));
} finally { await browser.close(); }
