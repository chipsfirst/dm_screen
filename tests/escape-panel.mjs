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

    await context.addInitScript(data => {
      for(const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
    }, {
      shirma_theme_v1: 'light',
      shirma_sessions_v1: JSON.stringify([
        { id:'beach', title:'Маяк на краю моря', date:'2026-12-31', links:[],
          html:'<h1>Старый причал</h1><blockquote>Сквозь туман пробивается свет маяка.</blockquote><h1>Винтовая лестница</h1><p>Камень под ногами дрожит.</p>' }
      ]),
      shirma_session_last_v1: 'beach'
    });
    await page.goto(url);
    await page.waitForSelector('#btnTableMode', { state:'attached' });
    await page.evaluate(() => document.getElementById('btnTableMode').click());
    await page.waitForSelector('#tableDesk', { state:'visible' });
    await page.waitForSelector('#tdSceneBody:has-text("Старый причал")');

    assert.equal(await page.locator('[data-td-action="escape"]').count(), 1, 'нет кнопки «Игроки пошли не туда» на экране стола');
    assert.match(await page.innerText('[data-td-action="escape"]'), /Игроки пошли не туда/);
    await click('[data-td-action="escape"]');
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

    const npcText = (await page.locator('[data-escape-kind="npc"] p').innerText()).trim();
    const npcLine = npcText.split('\n')[0].slice(0, 14);
    await click('[data-escape-kind="npc"] [data-escape-save]');
    await page.waitForSelector('[data-escape-kind="npc"] [data-escape-save]:disabled');
    assert.equal(await page.innerText('[data-escape-kind="npc"] [data-escape-save]'), 'Добавлено');
    await page.waitForTimeout(120);
    assert.ok((await page.innerText('#tdSceneBody')).includes(npcLine), 'сохранённый НПС не появился в текущей сцене');
    assert.ok((await page.evaluate(() => document.getElementById('sessionEditor').textContent)).includes(npcLine), 'НПС не попал в редактор сессии');

    const eventText = (await page.locator('[data-escape-kind="event"] p').innerText()).trim();
    const eventPart = eventText.slice(0, 16);
    await click('[data-escape-kind="event"] [data-escape-save]');
    await page.waitForSelector('[data-escape-kind="event"] [data-escape-save]:disabled');
    await page.waitForTimeout(120);
    assert.ok((await page.innerText('#tdSceneBody')).includes(eventPart), 'сохранённое событие не появилось в сцене');
    assert.ok((await page.evaluate(() => window.ShiraRun.snapshot().html)).includes('Событие'), 'подпись события не попала в сцену');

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
    await click('#tableExit');
    await page.waitForSelector('#tableDesk', { state:'hidden' });
    assert.deepEqual(errors, []);
    console.log('OK', width);
    await context.close();
  }));
} finally { await browser.close(); }
