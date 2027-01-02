import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const url = pathToFileURL(path.resolve(process.argv[2] || 'dist', 'index.html')).href;
const browser = await chromium.launch();
try {
  await Promise.all([390, 1440].map(async width => {
    const mobile = width < 500;
    const context = await browser.newContext({ viewport:{ width, height: mobile ? 844 : 900 }, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    const click = selector => mobile ? page.tap(selector) : page.click(selector);

    await page.goto(url);
    await page.evaluate(() => ShiraStore.setText('shirma_theme_v1', 'light'));
    await page.reload();
    await page.waitForSelector('.tabbar [role="tab"]');

    await page.keyboard.press('Control+K');
    await page.waitForSelector('.cmdk', { state:'visible' });
    await page.fill('.cmdk-input', 'не туда');
    await page.waitForSelector('.cmdk-item:has-text("Игроки пошли не туда")');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#escapeModal', { state:'visible' });

    assert.equal(await page.locator('.escape-card').count(), 5, 'в панели не пять вариантов');
    assert.equal(await page.locator('.escape-card-wide').count(), 1, 'карточка НПС должна занимать всю строку');
    assert.deepEqual(await page.locator('.escape-card').evaluateAll(els => els.map(el => el.dataset.escapeKind)),
      ['npc','event','rumor','find','complication']);
    for(const kind of ['npc','event','rumor','find','complication']){
      const text = (await page.locator(`[data-escape-kind="${kind}"] p`).innerText()).trim();
      assert.ok(text.length > 5, `пустой вариант для ${kind}`);
    }
    await click('[data-escape-reroll="event"]');
    assert.ok((await page.locator('[data-escape-kind="event"] p').innerText()).trim().length > 5);
    assert.equal(await page.locator('#escapeModal [data-escape-save]').count(), 0, 'сохранение в текущую сцену должно быть убрано');

    await click('#escapeClose');
    await page.waitForSelector('#escapeModal', { state:'hidden' });

    await page.keyboard.press('Control+K');
    await page.waitForSelector('.cmdk', { state:'visible' });
    await page.fill('.cmdk-input', 'не туда');
    await page.waitForSelector('.cmdk-item:has-text("Игроки пошли не туда")');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#escapeModal', { state:'visible' });
    await click('#escapeRefresh');
    assert.equal(await page.locator('.escape-card').count(), 5);
    await click('#escapeClose');
    await page.waitForSelector('#escapeModal', { state:'hidden' });

    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'горизонтальное переполнение');
    assert.deepEqual(errors, []);
    console.log('OK', width);
    await context.close();
  }));
} finally { await browser.close(); }
