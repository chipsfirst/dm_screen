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
    const targetInfo = () => page.evaluate(() => {
      const c = document.getElementById('runContent');
      const el = [...c.querySelectorAll('[data-run-anchor]')].find(e => e.dataset.runAnchor === 'Старый причал#0:5');
      return el ? { top: el.getBoundingClientRect().top - c.getBoundingClientRect().top, scroll: c.scrollTop } : null;
    });
    await page.goto(url);
    await page.evaluate(dark => {
      ShiraStore.setText('shirma_theme_v1',dark ? 'dark' : 'light');
      ShiraStore.setText('shirma_session_last_v1','voyage');
      ShiraStore.setJson('shirma_sessions_v1', [
        {id:'other',title:'Другая сессия',html:'<p>Иная история</p>'},
        {id:'voyage',title:'Маяк на краю моря',date:'2026-12-31',html:
        '<h1>Старый причал</h1><blockquote>Сквозь туман пробивается свет маяка. На воде нет ни одной лодки.</blockquote>'+
        '<p>У стойки пахнет дымом и рыбным супом.</p>'+
        '<p>За дальним столом сидит человек в мокром плаще. Он не поднимает глаз.</p>'+
        '<p>Хозяин таверны протирает кружку и кивает на лестницу.</p>'+
        '<p>Где-то наверху скрипнула половица.</p>'+
        '<p>Ветер бьёт в ставни, и свечи на столах дрожат.</p>'+
        '<p>На стене висит старая карта с отмеченным мысом.</p>'+
        '<div class="org-task"><input class="org-check" type="checkbox"><span class="org-task-text">Разыскать смотрителя</span></div>'+
        '<details class="sess-secret" open><summary>Секрет мастера</summary><p>Ключ спрятан под колоколом</p></details>'+
        '<button class="sess-dice" data-dice="1d20">Бросить 1d20</button>'+
        '<h2>Винтовая лестница</h2><p>Камень под ногами дрожит.</p><p>Наверху слышен звон.</p>'+
        '<h2>Сигнальный огонь</h2><p>Маяк мигает три раза.</p>'}
      ]);
    },width===390);
    await page.reload();
    await page.waitForSelector('#campaignDesk');
    assert.equal(await page.innerText('#homeTitle'),'Маяк на краю моря');
    await shot('desk');

    // Открываем сессию сразу на чтении: ни «Вести», ни выбора сцены не требуется.
    await click('#coverContinue');
    await page.waitForSelector('#runContent .run-scene h2');
    await shot('run');
    assert(!await page.isVisible('#sessionEditor'), 'открытие сессии должно показывать историю, а не редактор');
    assert.equal(await page.locator('#runToc .run-toc-btn').count(), 3, 'нет компактного оглавления всех сцен');
    assert.equal(await page.locator('#runContent .run-scene').count(), 3, 'история должна быть на одной странице');
    assert.equal(await page.locator('#runContent h2').first().innerText(), 'Старый причал');
    const allText = await page.innerText('#runContent');
    assert(allText.includes('Камень под ногами дрожит.'), 'вторая сцена не читается на той же странице');
    assert(allText.includes('Маяк мигает три раза.'), 'третья сцена не читается на той же странице');
    assert(!await page.isVisible('#runContent details p'), 'секрет мастера не должен быть раскрыт по умолчанию');

    await click('#runContent .org-check');
    assert(await page.isChecked('#runContent .org-check'), 'шаг не отметился в режиме чтения');
    await click('#runContent .sess-dice');
    assert.match(await page.innerText('#runContent .sess-dice'), /\d+ = \d+/, 'бросок кубика не сработал в режиме чтения');

    // Черновик заметки под сценой и чтение до карты и обратно.
    await click('#runContent [data-run-note-open="0"]');
    await page.fill('#runContent [data-run-note-input="0"]', 'Обнаружен медный ключ');
    await page.evaluate(() => {
      const c = document.getElementById('runContent');
      const target = [...c.querySelectorAll('[data-run-anchor]')].find(e => e.dataset.runAnchor === 'Старый причал#0:5');
      const top = target.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop;
      c.scrollTop = Math.max(0, top - 18);
      return new Promise(resolve => setTimeout(resolve, 260));
    });
    const beforeMap = await targetInfo();
    assert(beforeMap && beforeMap.scroll > 0, 'не удалось прокрутить описание таверны');
    await click('[data-run-tab=map]');
    await page.waitForTimeout(180);
    assert(!await page.isVisible('#view-sessions'), 'карта не открылась');
    await click('#tab-sessions');
    await page.waitForTimeout(280);
    const afterMap = await targetInfo();
    assert(afterMap && Math.abs(afterMap.top - beforeMap.top) <= 3, `после карты история не на той же фразе: было ${beforeMap.top}, стало ${afterMap && afterMap.top}`);

    // Перезапуск: тот же абзац и черновик заметки на месте.
    await page.reload();
    await page.waitForSelector('.tabbar [role="tab"]');
    await click('#tab-home');
    await page.waitForSelector('#campaignDesk');
    await click('#coverContinue');
    await page.waitForSelector('#runContent .run-scene h2');
    await page.waitForTimeout(280);
    const afterReload = await targetInfo();
    assert(afterReload && Math.abs(afterReload.top - beforeMap.top) <= 3, `после перезапуска история не на той же фразе: было ${beforeMap.top}, стало ${afterReload && afterReload.top}`);
    assert.equal(await page.inputValue('#runContent [data-run-note-input="0"]'), 'Обнаружен медный ключ', 'черновик заметки не пережил перезапуск');

    // Заметка записывается под сценой и попадает в редактор.
    await click('#runContent [data-run-note-form="0"] button[type=submit]');
    await page.waitForSelector('#runContent .run-scene[data-run-scene-index="0"] p:has-text("Обнаружен медный ключ")');
    assert.equal(await page.locator('#runContent [data-run-note-input="0"]').count(), 0, 'форма заметки не закрылась после записи');

    await click('#runToc [data-run-goto="1"]');
    await page.waitForTimeout(120);
    assert.match(await page.innerText('#runPosition'), /Сцена 2 из 3/);
    await click('#runEdit');
    await page.waitForSelector('#sessionEditor', { state:'visible' });
    assert((await page.innerText('#sessionEditor')).includes('Обнаружен медный ключ'), 'заметка не попала в редактор');
    assert.equal(await page.locator('#sessionEditor h2').first().evaluate(h => h.previousElementSibling.textContent), 'Обнаружен медный ключ');

    // Закрыть сессию можно в любой момент, а открытие другой снова показывает чтение.
    await click('#sessionReadBtn');
    await page.waitForSelector('#runContent .run-scene h2');
    await click('#runClose');
    await page.waitForSelector('#sessionEditor', { state:'visible' });
    assert(!await page.isVisible('#sessionReader'), 'сессия не закрылась');
    await page.evaluate(() => selectSession('other'));
    await page.waitForSelector('#runContent p');
    assert.equal(await page.innerText('#runContent p'), 'Иная история');
    assert(await page.locator('#runToc').isHidden(), 'оглавление не нужно для одной сцены');
    await click('#tab-home');
    await page.waitForSelector('#campaignDesk');
    assert.equal(await page.innerText('#homeTitle'), 'Другая сессия');
    assert.deepEqual(errors, []);
    console.log('OK', width);
    await page.close();
  }));
} finally { await browser.close(); }
