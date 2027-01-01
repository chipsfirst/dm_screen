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
      shirma_blocks_v1: JSON.stringify([
        { id:'npc1', type:'note', title:'Староста Мирон', text:'Староста деревни, должен героям 50 золотых. НПС.', props:{}, stats:[10,10,10,10,10,10] },
        { id:'quest1', type:'note', title:'Квест: Вернуть долг', text:'Помочь старосте разобраться с разбойниками.', props:{}, stats:[10,10,10,10,10,10] }
      ]),
      shirma_sessions_v1: JSON.stringify([
        { id:'s1', title:'Сбор у мельницы', date:'2026-12-01', links:['npc1'], html:'<p>Встреча у мельницы</p>' },
        { id:'s2', title:'Возвращение в деревню', date:'2026-12-15', links:['npc1'], html:'<p>Староста снова просит помощи</p>' },
        { id:'s3', title:'Пещера контрабандистов', date:'2026-12-20', links:[], html:'<p>Пещера</p>' }
      ]),
      shirma_kb_revealed_v1: '{}',
      shirma_kb_notes_v1: '{}'
    });
    await page.goto(url);
    await page.waitForSelector('#btnKnowledge', { state:'attached' });
    await page.evaluate(() => window.openKnowledge());
    await page.waitForSelector('#kbModal', { state:'visible' });
    assert.equal(await page.locator('.kb-item').count(), 2);
    assert.equal(await page.locator('[data-kb-filter="quest"]').count(), 1, 'нет фильтра квестов');
    assert.equal(await page.locator('.kb-cat-quest').count(), 1, 'квест не распознан');
    await click('[data-kb-filter="quest"]');
    await page.waitForSelector('.kb-item[data-kb-item="quest1"]');
    assert.equal(await page.locator('.kb-item').count(), 1);
    await click('[data-kb-filter="all"]');
    await page.waitForSelector('.kb-item[data-kb-item="npc1"]');

    await click('.kb-item[data-kb-item="npc1"] [data-kb-open]');
    await page.waitForSelector('.kb-detail');
    let timeline = await page.locator('.kb-timeline').innerText();
    assert.match(timeline, /Сбор у мельницы[\s\S]*Возвращение в деревню/, 'встречи не упорядочены по датам');
    assert.equal(await page.locator('.kb-timeline-row').count(), 2);

    await page.selectOption('#kbLinkSession', 's3');
    await click('[data-kb-link]');
    await page.waitForSelector('.kb-timeline-row:nth-child(3)');
    assert.match(await page.locator('.kb-timeline').innerText(), /Пещера контрабандистов/);
    assert.equal(await page.evaluate(() => sessions.find(s => s.id === 's3').links.includes('npc1')), true);

    await page.fill('#kbPromiseInput', 'Обещал заплатить 50 золотых');
    await click('[data-kb-add-promise]');
    await page.waitForSelector('.kb-detail:has-text("Обещал заплатить 50 золотых")');
    assert.equal(await page.locator('[data-kb-promise-done]').count(), 1);
    await page.locator('[data-kb-promise-done]').check();
    await page.waitForTimeout(80);
    const promiseDone = await page.evaluate(() => ShiraStore.json('shirma_kb_notes_v1', {}).npc1.promises[0].done);
    assert.equal(promiseDone, true, 'отметка выполнения обещания не сохранилась');

    await page.fill('#kbSecretInput', 'Староста — тайный контрабандист');
    await click('[data-kb-add-secret]');
    await page.waitForSelector('.kb-detail:has-text("Староста — тайный контрабандист")');
    assert.match(await page.locator('.kb-detail').innerText(), /не раскрыто: 1/);
    await page.locator('[data-kb-secret-revealed]').check();
    await page.waitForSelector('.kb-detail:has-text("все раскрыты")');
    const secretRevealed = await page.evaluate(() => ShiraStore.json('shirma_kb_notes_v1', {}).npc1.secrets[0].revealed);
    assert.equal(secretRevealed, true, 'отметка раскрытия тайны не сохранилась');

    await click('[data-kb-unlink="s3"]');
    await page.waitForFunction(() => document.querySelectorAll('.kb-timeline-row').length === 2);
    assert.equal(await page.evaluate(() => sessions.find(s => s.id === 's3').links.includes('npc1')), false);

    await click('[data-kb-back]');
    await page.waitForSelector('.kb-list .kb-item');
    const cardText = await page.locator('.kb-item[data-kb-item="npc1"]').innerText();
    assert.match(cardText, /Встречи: 2/);
    assert.match(cardText, /Обещания: 1/);
    assert.match(cardText, /Тайны: 1/);
    const backup = await page.evaluate(() => normalizeBackupData(buildBackupPayload()));
    assert.ok(backup.kbNotes && backup.kbNotes.npc1 && backup.kbNotes.npc1.promises.length === 1, 'заметки книги не попали в резервную копию');

    await click('#kbClose');
    await page.waitForSelector('#kbModal', { state:'hidden' });
    assert.deepEqual(errors, []);
    console.log('OK', width);
    await context.close();
  }));
} finally { await browser.close(); }
