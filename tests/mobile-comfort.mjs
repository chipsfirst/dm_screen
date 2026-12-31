import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const url = pathToFileURL(path.resolve(process.argv[2] || 'dist', 'index.html')).href;
const browser = await chromium.launch();
try {
  for (const [width, height] of [[320,667], [390,844]]) {
    const page = await browser.newPage({ viewport:{width,height}, isMobile:true, hasTouch:true });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const shot = async name => {
      if (process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS, width + name + '.png')});
    };
    const tap = selector => page.locator(selector).first().tap();
    const openEncounter = async () => {
      await tap('#battleMoreBtn');
      await tap('#battleEncounter');
    };
    await page.goto(url);
    await page.waitForSelector('#canvas .block', {state:'attached'});
    if (width === 390) {
      await tap('#btnMenu');
      await tap('#menuThemeBtn');
      await tap('[data-theme-pick=dark]');
    }
    await tap('#tab-sessions');
    await page.waitForSelector('#sessionEmpty .se-touch');
    await shot('session');
    await tap('#tabMoreBtn');
    await tap('#tabMoreMenu [data-tab=battle]');
    await shot('battle');
    assert(await page.locator('#battleToolbar').evaluate(el => el.scrollWidth <= el.clientWidth));
    await openEncounter();
    await page.waitForSelector('.encounter-row');
    await shot('list');
    assert((await page.locator('#encounterList').boundingBox()).height > 250);
    assert(await page.locator('.encounter-row b').evaluateAll(names => names.every(el => el.scrollWidth <= el.clientWidth + 1)));
    assert(await page.locator('.encounter-row').first().evaluate(row =>
      row.querySelector('small').getBoundingClientRect().top >= row.querySelector('b').getBoundingClientRect().bottom));
    await tap('.encounter-row');
    await tap('[data-enc-page=party]');
    await shot('party');
    await tap('[data-enc-page=review]');
    await shot('review');
    await tap('[data-pick-inc]');
    await tap('#encounterClose');
    await openEncounter();
    assert.equal(await page.innerText('#encCount'), '2');
    await tap('#encounterToBattle');
    assert.equal(await page.evaluate(() => battleParts.length), 2);
    await openEncounter();
    assert.equal(await page.innerText('#encCount'), '0');
    await tap('#encounterClose');
    await page.evaluate(() => window.openQuickNpc());
    await page.fill('#qnGoal', 'Спасти пропавшего друга и найти дорогу домой');
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.openQuickNpc());
    assert.equal(await page.inputValue('#qnGoal'), 'Спасти пропавшего друга и найти дорогу домой');
    await shot('npc');
    await tap('[data-qn-close]');
    await page.setViewportSize({width:1280, height:900});
    await page.waitForSelector('#battleToolbar > #battleAddChar');
    await page.setViewportSize({width,height});
    await page.waitForSelector('#battleMorePanel #battleAddChar', {state:'attached'});
    await tap('#tabMoreBtn');
    await tap('.prep-edit');
    await tap('#tabMoreMenu input[value=master]');
    await tap('#tabMoreMenu input[value=battle]');
    await shot('settings');
    await tap('#tabMoreMenu div button');
    await page.waitForSelector('#tab-battle');
    await tap('#btnLibraryTop');
    await tap('[data-star=btnInventory]');
    await tap('[data-tool-group=favorites]');
    await shot('favorites');
    assert.equal(await page.locator('.tool-card:visible').count(), 1);
    await page.reload();
    await page.waitForSelector('#tab-battle');
    await tap('#btnLibraryTop');
    await tap('[data-tool-group=favorites]');
    await tap('[data-tool-id=btnInventory]');
    await page.waitForSelector('#inventoryModal');
    assert.deepEqual(errors, []);
    await page.close();
    console.log('OK',width,height);
  }
} finally {
  await browser.close();
}
