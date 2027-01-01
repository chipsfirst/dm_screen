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

    // Вне боя главный блок — сцена, бой не занимает колонку.
    assert.equal(await page.locator('#tdBattleCard').isVisible(), false, 'вне боя блок боя не скрыт');
    assert.equal(await page.locator('#tdSceneCard.collapsed').count(), 0, 'сцена вне боя не должна быть свёрнута');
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
    assert(await page.locator('[data-td-start-battle]').isVisible(), 'нет компактной кнопки «Начать бой»');
    assert.match(await page.innerText('[data-td-start-battle]'), /Начать бой/);
    assert.equal(await page.locator('[data-td-action="escape"]').count(), 1, 'кнопка «Не туда» должна быть рядом со сценой');

    await click('[data-td-start-battle]');
    await page.waitForSelector('#battlePreparedModal:not([hidden])');
    await click('#preparedClose');
    await page.waitForSelector('#battlePreparedModal', { state:'hidden' });

    await page.selectOption('#tdSceneSelect', '1');
    await page.waitForSelector('#tdSceneBody:has-text("Винтовая лестница")');
    assert.match(await page.innerText('#tdScenePos'), /Сцена 2 из 2/);
    await click('#tdPrev');
    await page.waitForSelector('#tdSceneBody:has-text("Старый причал")');

    // Инструменты собраны в одном месте, поиск и музыка — компактно в шапке.
    await click('#tdToolsBtn');
    await page.waitForSelector('#tdToolsPanel', { state:'visible' });
    await click('[data-td-action="dice"]');
    await page.waitForSelector('#tdToolsPanel', { state:'hidden' });
    await page.waitForSelector('#diceTrayPanel', { state:'visible' });
    await click('#diceTrayClose');
    await page.waitForSelector('#diceTrayPanel', { state:'hidden' });

    await click('#tdToolsBtn');
    await page.waitForSelector('#tdToolsPanel', { state:'visible' });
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

    // В бою главный блок — текущий ход; сцена сворачивается до названия и карты.
    await page.evaluate(() => {
      const boss = makeBattleParticipant({ id:'boss', name:'Страж маяка', side:'opp', hp:24, hpMax:30, ac:14, init:18 });
      boss.statuses = ['Горит'];
      const goblin = makeBattleParticipant({ id:'goblin', name:'Гоблин', side:'opp', hp:7, hpMax:7, ac:15, init:12 });
      const hero = makeBattleParticipant({ id:'hero', name:'Тарион', side:'char', hp:17, hpMax:25, ac:16, init:15 });
      battleParts.push(boss, goblin, hero);
      battleTurn = { round:2, turnId:'boss', plan:[] };
      saveBattle(); saveBattleTurn(); renderBattle();
    });
    await page.waitForSelector('#tdBattleCard', { state:'visible' });
    assert.equal(await page.locator('#tdSceneCard.collapsed').count(), 1, 'сцена не свернулась в бою');
    assert.equal(await page.locator('#tdSceneBody').isVisible(), false, 'текст сцены занимает место в бою');
    assert(await page.locator('#tdSceneLinks .td-scene-map').isVisible(), 'у свёрнутой сцены нет кнопки карты');
    assert.match(await page.innerText('#tdBattleNow'), /Страж маяка/);
    assert.match(await page.innerText('#tdBattleNow'), /Горит/);
    assert.match(await page.innerText('#tdBattleNext'), /Тарион/);
    assert.match(await page.innerText('#tdBattleRound'), /Раунд 2/);

    await click('#tdQueue summary');
    await page.waitForSelector('#tdBattleList .td-b-row', { state:'visible' });
    assert.equal(await page.locator('#tdBattleList .td-b-row').count(), 3);
    assert.equal(await page.locator('#tdBattleList .td-b-row.cur').count(), 1);

    // Реплика игрока: «Гоблин получает 8 урона» — без вкладки «Бой».
    await page.selectOption('#tdTarget', 'goblin');
    await page.waitForSelector('#tdTargetInfo:has-text("Гоблин")');
    await page.fill('#tdHpAmount', '8');
    await page.locator('#tdHpAmount').press('Enter');
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => battleParts.find(p => p.id === 'goblin').hp), 0, 'урон по гоблину не применился');
    assert.match(await page.innerText('#tdBattleResult'), /Гоблин.*8 урона/);
    assert.match(await page.innerText('#tdTargetInfo'), /0\/7/);
    assert.equal(await page.evaluate(() => battleTurn.turnId), 'boss', 'урон сбил текущий ход');
    assert.match(await page.innerText('#tdBattleNow'), /Страж маяка/);

    await page.selectOption('#tdTarget', 'boss');
    await click('#tdStatusBtn');
    await page.waitForSelector('#battleStatusPalette', { state:'visible' });
    await click('#battleStatusPalette [data-pst="Отравлен"]');
    await page.waitForTimeout(200);
    assert(await page.evaluate(() => battleParts.find(p => p.id === 'boss').statuses.includes('Отравлен')), 'быстрый статус не применился');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#battleStatusPalette', { state:'hidden' });
    await page.waitForSelector('#tdBattleNow:has-text("Отравлен")');

    await click('#tdNextTurn');
    await page.waitForSelector('#tdBattleNow:has-text("Тарион")');
    assert.equal(await page.evaluate(() => battleTurn.turnId), 'hero');
    assert.match(await page.innerText('#tdBattleNext'), /Гоблин/);
    assert.equal(await page.evaluate(() => document.body.classList.contains('table-mode')), true, 'режим стола закрылся после завершения хода');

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
