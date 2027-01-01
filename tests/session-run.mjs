import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const url = pathToFileURL(path.resolve(process.argv[2] || 'dist', 'index.html')).href;
const browser = await chromium.launch();
try {
  await Promise.all([320,390,1440].map(async width => {
    const mobile = width < 500;
    const page = await browser.newPage({ viewport:{ width,height:width === 320 ? 667 : mobile ? 844 : 900 }, isMobile:mobile, hasTouch:mobile });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    const click = selector => mobile ? page.tap(selector) : page.click(selector);
    const shot = async name => {
      if(!process.env.SHOTS) return;
      await page.waitForTimeout(220);
      await page.screenshot({path:path.join(process.env.SHOTS,width + name + '.png')});
    };
    await page.goto(url);
    await page.evaluate(dark => {
      ShiraStore.setText('shirma_theme_v1',dark ? 'dark' : 'light');
      ShiraStore.setText('shirma_session_last_v1','voyage');
      ShiraStore.setJson('shirma_sessions_v1', [
        {id:'other',title:'Другая сессия',html:'<p>Иная история</p>'},
        {id:'voyage',title:'Маяк на краю моря',date:'2026-12-31',html:
        '<h1>Старый причал</h1><blockquote>Сквозь туман пробивается свет маяка. На воде нет ни одной лодки.</blockquote>'+
        '<div class="org-task"><input class="org-check" type="checkbox"><span class="org-task-text">Разыскать смотрителя</span></div>'+
        '<details class="sess-secret" open><summary>Секрет мастера</summary><p>Ключ спрятан под колоколом</p></details>'+
        '<button class="sess-dice" data-dice="1d20">Бросить 1d20</button>'+
        '<h2>Винтовая лестница</h2><p>Камень под ногами дрожит.</p><h2>Сигнальный огонь</h2>'}
      ]);
    },width===390);
    await page.reload();
    await page.waitForSelector('#campaignDesk');
    assert.equal(await page.innerText('#homeTitle'),'Маяк на краю моря');
    await shot('desk');
    await click('#deskTasks button');
    await page.waitForSelector('#runContent .run-highlight');
    await click('#runDice');
    await page.waitForSelector('#diceTrayPanel');
    await page.keyboard.press('Escape');
    await click('#tab-home');
    await click('#coverContinue');
    await page.waitForSelector('#runContent h2');
    await shot('run');
    assert.equal(await page.locator('#runScenes option').count(),3);
    assert(!await page.isVisible('#sessionEditor'));
    assert(!await page.isVisible('#runContent details p'));
    await click('#runContent .org-check');
    await click('#runContent .sess-dice');
    assert.match(await page.innerText('#runContent .sess-dice'),/=/);
    await page.fill('#runNote','Обнаружен медный ключ');
    await page.reload();
    await click('#tab-home');
    await page.waitForSelector('#campaignDesk');
    await click('#coverContinue');
    await page.waitForSelector('#runContent h2');
    assert.equal(await page.inputValue('#runNote'),'Обнаружен медный ключ','черновик заметки не пережил перезагрузку');
    await click('#runNext');
    await click('#runPrev');
    assert.equal(await page.inputValue('#runNote'),'Обнаружен медный ключ');
    await click('#runNoteForm button');
    await click('#runNext');
    await click('[data-run-tab=map]');
    await click('#tab-sessions');
    await page.waitForSelector('#runContent h2');
    assert.equal(await page.innerText('#runContent h2'),'Винтовая лестница');
    await page.reload();
    await click('#tab-home');
    await click('#coverContinue');
    await page.waitForSelector('#runContent h2');
    assert.equal(await page.innerText('#runContent h2'),'Винтовая лестница');
    await click('#runPrev');
    assert(await page.isChecked('#runContent .org-check'));
    assert((await page.innerText('#runContent')).includes('Обнаружен медный ключ'));
    assert.equal(await page.inputValue('#runNote'),'','черновик не очистился после записи');
    await click('#runEdit');
    assert(await page.isVisible('#sessionEditor'));
    assert.equal(await page.locator('#sessionEditor h2').first().evaluate(h=>h.previousElementSibling.textContent),'Обнаружен медный ключ');
    await page.evaluate(() => selectSession('other'));
    await page.evaluate(() => window.ShiraRun.open());
    assert.equal(await page.locator('#runScenes option').count(),1);
    assert.equal(await page.innerText('#runContent p'),'Иная история');
    await click('#tab-home');
    await page.waitForSelector('#campaignDesk');
    assert.equal(await page.innerText('#homeTitle'),'Другая сессия');
    assert.deepEqual(errors,[]);
    console.log('OK',width);
    await page.close();
  }));
} finally { await browser.close(); }
