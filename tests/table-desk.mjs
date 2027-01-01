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
    await page.evaluate(() => {
      ShiraStore.setText('shirma_theme_v1', 'light');
      ShiraStore.setJson('shirma_sessions_v1', [{
        id:'beach', title:'Маяк на краю моря', date:'2026-12-31',
        sceneLinks:{ 'Старый причал#0': { preparedBattleId:'pb-desk', cast:'Смотритель' } },
        html:'<h1>Старый причал</h1><blockquote>Сквозь туман пробивается свет маяка.</blockquote>' +
          '<div class="org-task"><input class="org-check" type="checkbox"><span class="org-task-text">Разыскать смотрителя</span></div>' +
          '<details class="sess-secret"><summary>Секрет мастера</summary><p>Ключ спрятан под колоколом</p></details>' +
          '<button type="button" class="sess-dice" data-dice="1d20">Бросить 1d20</button>' +
          '<h1>Винтовая лестница</h1><p>Камень под ногами дрожит.</p>'
      }]);
      ShiraStore.setText('shirma_session_last_v1', 'beach');
      ShiraStore.setJson('shirma_battle_v1', [
        { id:'boss', side:'opp', name:'Страж маяка', hp:24, hpMax:30, ac:14, init:18, statuses:['Горит'] },
        { id:'hero', side:'char', name:'Тарион', hp:17, hpMax:25, ac:16, init:15 }
      ]);
      ShiraStore.setJson('shirma_battle_turn_v1', { round:2, turnId:'boss', plan:[] });
      ShiraStore.setJson('shirma_battle_prepared_v1', [{
        id:'pb-desk', name:'Стража маяка', place:'', savedAt:Date.now(), plan:[],
        parts:[{ id:'g1', side:'opp', name:'Гоблин', hp:7, hpMax:7, ac:15, init:12 }]
      }]);
    });
    await page.reload();
    await page.waitForSelector('#btnTableMode', { state:'attached' });
    await page.evaluate(() => document.getElementById('btnTableMode').click());
    await page.waitForSelector('#tableDesk', { state:'visible' });
    await page.waitForSelector('#tdSceneBody:has-text("Старый причал")');
    await page.waitForSelector('#tdBattleList .td-b-row');

    assert.equal(await page.locator('#tdSceneSelect option').count(), 2);
    assert.equal(await page.inputValue('#tdSceneSelect'), '0');
    assert.match(await page.innerText('#tdScenePos'), /Сцена 1 из 2/);
    assert(await page.evaluate(() => [...document.querySelectorAll('.tabview')].every(v => getComputedStyle(v).display === 'none')), 'обычные вкладки не скрыты');
    assert.match(await page.innerText('#tdSceneBody'), /Секрет мастера/);
    assert.match(await page.innerText('#tdSceneBody'), /Ключ спрятан под колоколом/);
    assert.equal(await page.locator('#tdSceneBody details').first().getAttribute('open'), '', 'секрет в режиме стола должен быть раскрыт');
    assert.equal(await page.locator('#tdSceneBody input, #tdSceneBody button').count(), 0, 'в тексте сцены остались интерактивные элементы');
    assert.equal(await page.locator('#tdSceneBody .td-mark').count(), 1);
    assert.equal(await page.locator('#tdSceneBody .td-inline-dice').count(), 1);
    const linksText = await page.innerText('#tdSceneLinks');
    assert.match(linksText, /Стража маяка/);
    assert.match(linksText, /Смотритель/);

    assert.match(await page.innerText('#tdBattleRound'), /Раунд 2/);
    assert.equal(await page.locator('#tdBattleList .td-b-row').count(), 2);
    assert.equal(await page.locator('#tdBattleList .td-b-row.cur').count(), 1);
    assert.match(await page.innerText('#tdBattleNow'), /Страж маяка/);
    await click('#tdNextTurn');
    await page.waitForSelector('#tdBattleNow:has-text("Тарион")');
    assert.equal(await page.evaluate(() => battleTurn.turnId), 'hero');

    await click('[data-td-action="dice"]');
    await page.waitForSelector('#diceTrayPanel', { state:'visible' });
    await click('#diceTrayClose');
    await page.waitForSelector('#diceTrayPanel', { state:'hidden' });

    await click('[data-td-action="rules"]');
    await page.waitForSelector('#tdRulesPanel', { state:'visible' });
    assert.ok(await page.locator('#tdRulesList .td-rule').count() > 0, 'справочник пуст');
    await page.fill('#tdRulesSearch', 'концентрац');
    await page.waitForTimeout(80);
    assert.ok(await page.locator('#tdRulesList .td-rule').count() > 0, 'поиск по правилам ничего не нашёл');
    await click('#tdRulesClose');
    await page.waitForSelector('#tdRulesPanel', { state:'hidden' });

    await click('[data-td-action="search"]');
    await page.waitForSelector('.cmdk', { state:'visible' });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.cmdk', { state:'hidden' });

    await page.evaluate(() => {
      document.getElementById('mbTitleText').textContent = 'Проверочный трек';
      window.ShiraTableDesk.refresh();
    });
    await page.waitForSelector('#tdMusicTitle:has-text("Проверочный трек")');
    await page.evaluate(() => {
      window.__mbPrevClicks = 0;
      document.getElementById('mbPrev').addEventListener('click', () => { window.__mbPrevClicks++; });
    });
    await click('#tdMusicPrev');
    assert.equal(await page.evaluate(() => window.__mbPrevClicks), 1, 'кнопка музыки не связана с плеером');

    await page.selectOption('#tdSceneSelect', '1');
    await page.waitForSelector('#tdSceneBody:has-text("Винтовая лестница")');
    assert.match(await page.innerText('#tdScenePos'), /Сцена 2 из 2/);
    await click('#tdPrev');
    await page.waitForSelector('#tdSceneBody:has-text("Старый причал")');

    await click('#tdOpenBattle');
    await page.waitForSelector('#view-battle', { state:'visible' });
    assert.equal(await page.evaluate(() => document.body.classList.contains('table-mode')), true, 'режим стола закрылся при переходе в бой');
    await click('#tableBar [data-tm-tab="desk"]');
    await page.waitForSelector('#tableDesk', { state:'visible' });
    assert.equal(await page.evaluate(() => document.body.classList.contains('table-desk-on')), true);

    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'горизонтальное переполнение экрана стола');
    await click('#tableExit');
    await page.waitForSelector('#tableDesk', { state:'hidden' });
    assert.equal(await page.evaluate(() => document.body.classList.contains('table-mode')), false);
    assert.deepEqual(errors, []);
    console.log('OK', width);
    await context.close();
  }));
} finally { await browser.close(); }
