import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const url = pathToFileURL(path.resolve(process.argv[2] || 'dist', 'index.html')).href;
const browser = await chromium.launch();
try {
  await Promise.all([390, 1440].map(async width => {
    const mobile = width < 500;
    const context = await browser.newContext({ viewport:{ width, height: mobile ? 844 : 900 }, isMobile:mobile, hasTouch:mobile });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    const click = selector => mobile ? page.tap(selector) : page.click(selector);
    const confirmReplace = async () => {
      await page.waitForSelector('#uiModal:not([hidden])', { timeout: 3000 });
      await click('#uiOk');
      await page.waitForSelector('#uiModal', { state:'hidden' });
    };

    await page.goto(url);
    await page.evaluate(() => {
      ShiraStore.setJson('shirma_battle_v1', [
        { id:'gob1', side:'opp', name:'Гоблин 1', hp:7, hpMax:7, ac:15, init:14, initMod:2 },
        { id:'gob2', side:'opp', name:'Гоблин 2', hp:7, hpMax:7, ac:15, init:12, initMod:2 }
      ]);
      ShiraStore.setJson('shirma_map_v1', [{
        id:'manor-map', name:'Усадьба', markers:[], draw:[], fog:[], zones:[],
        shape:'square', cellPx:40, feetPerCell:5, snap:false
      }]);
      ShiraStore.setJson('shirma_map_scenes_v1', [{
        id:'manor-hall', name:'Гостиная', mapId:'manor-map', mapName:'Усадьба', savedAt:Date.now(),
        snapshot:{ markers:[{ id:'k1', kind:'marker', x:40, y:40, name:'Свечи' }], draw:[], fog:[], zones:[], shape:'square', cellPx:40, feetPerCell:5, snap:false }
      }]);
      ShiraStore.setJson('shirma_sessions_v1', [{
        id:'manor', title:'Усадьба Аргиновоста', date:'2026-12-31',
        html:'<h1>Ворота</h1><blockquote>За воротами тишина.</blockquote><h1>Гостиная</h1><p>Пахнет воском.</p>'
      }]);
      ShiraStore.setText('shirma_session_last_v1', 'manor');
    });
    await page.reload();
    await page.waitForSelector('#battlePreparedBtn', { state:'attached' });
    await page.evaluate(() => showTab('battle'));
    await page.waitForSelector('#battlePreparedBtn');

    await click('#battlePreparedBtn');
    await page.waitForSelector('#battlePreparedModal:not([hidden])');
    await page.fill('#preparedName', 'Засада у мельницы');
    await click('#preparedSaveCurrent');
    await page.waitForSelector('#preparedList .prepared-row');
    let saved = await page.evaluate(() => ShiraStore.json('shirma_battle_prepared_v1', []));
    assert.equal(saved.length, 1);
    assert.equal(saved[0].name, 'Засада у мельницы');
    assert.equal(saved[0].parts.length, 2);
    assert.equal(saved[0].parts[0].hp, 7);
    assert.equal(saved[0].parts[0].hpMax, 7);
    const firstId = saved[0].id;

    await page.evaluate(() => {
      battleParts.length = 0;
      battleParts.push(makeBattleParticipant({ name:'Волк', side:'opp', hp:11, hpMax:11, ac:13, init:15 }));
      saveBattle();
      renderBattle();
    });
    await page.fill('#preparedName', 'Волчья стая');
    await click('#preparedSaveCurrent');
    await page.waitForSelector('#preparedList .prepared-row:nth-child(2)');
    saved = await page.evaluate(() => ShiraStore.json('shirma_battle_prepared_v1', []));
    assert.equal(saved.length, 2);
    const wolfId = saved[0].id;

    await click(`[data-prepared-load="${firstId}"]`);
    await confirmReplace();
    await page.waitForSelector('#battlePreparedModal', { state:'hidden' });
    assert.deepEqual(await page.evaluate(() => battleParts.map(p => p.name)), ['Гоблин 1', 'Гоблин 2']);
    assert.equal(await page.evaluate(() => battleTurn.round), 1);
    assert.equal(await page.evaluate(() => battleParts[0].init), 14, 'загрузка без старта не должна бросать инициативу');

    await click('#battlePreparedBtn');
    await click(`[data-prepared-start="${wolfId}"]`);
    await confirmReplace();
    await page.waitForSelector('#battlePreparedModal', { state:'hidden' });
    assert.deepEqual(await page.evaluate(() => battleParts.map(p => p.name)), ['Волк']);
    assert.equal(await page.evaluate(() => battleParts[0].hp), 11);
    assert.equal(await page.evaluate(() => battleTurn.round), 1);

    await page.evaluate(() => {
      battleParts.length = 0;
      saveBattle();
      renderBattle();
      showTab('sessions');
    });
    await page.waitForTimeout(250);
    await page.waitForSelector('#runContent h2');
    assert.equal(await page.locator('#runContent h2').first().innerText(), 'Ворота');
    await click('[data-run-scene-setup="0"]');
    await page.waitForSelector('#sceneToolsModal:not([hidden])');
    await page.selectOption('#sceneToolMap', 'manor-hall');
    await page.selectOption('#sceneToolBattle', wolfId);
    await page.selectOption('#sceneToolAmb', 'rain');
    await page.fill('#sceneToolCast', 'Староста, два гоблина');
    await click('#sceneToolsForm button[type=submit]');
    await page.waitForSelector('#sceneToolsModal', { state:'hidden' });

    const linksHtml = await page.innerText('#runContent [data-run-scene-links="0"]');
    assert.match(linksHtml, /Гостиная/);
    assert.match(linksHtml, /Волчья стая/);
    assert.match(linksHtml, /Дождь/);
    assert.match(linksHtml, /Староста, два гоблина/);
    assert.equal(await page.evaluate(() => activeMapId), 'manor-map');
    assert.equal(await page.evaluate(() => maps[0].markers.length), 1);
    assert.equal(await page.evaluate(() => ShiraStore.json('shirma_ambience_v1').levels.rain), 75);

    await click('#runToc [data-run-goto="1"]');
    assert.match(await page.innerText('#runPosition'), /Сцена 2 из 2/);
    assert.equal(await page.locator('#runContent .run-scene[data-run-scene-index="1"] h2').innerText(), 'Гостиная');
    assert(await page.locator('#runContent [data-run-scene-links="1"]').isHidden(), 'у сцены без привязок не должно быть пустой строки связей');
    await click('#runToc [data-run-goto="0"]');
    await page.waitForSelector('#runContent [data-run-scene-links="0"]:has-text("Волчья стая")');
    await page.waitForTimeout(400);
    const stored = await page.evaluate(() => JSON.parse(ShiraStore.text('shirma_sessions_v1')).find(s => s.id === 'manor').sceneLinks);
    assert.ok(stored && Object.values(stored).some(l => l.mapSceneId === 'manor-hall' && l.preparedBattleId === wolfId), 'связи сцены не сохранились в сессию');

    await click(`#runContent [data-run-battle="${wolfId}"]`);
    await page.waitForSelector('#view-battle', { state:'visible' });
    assert.deepEqual(await page.evaluate(() => battleParts.map(p => p.name)), ['Волк']);

    if(!mobile){
      await page.reload();
      await page.waitForSelector('#sessionEditor', { state:'attached' });
      await page.evaluate(() => showTab('sessions'));
      await page.waitForSelector('#runContent .run-scene h2');
      assert.match(await page.innerText('#runContent [data-run-scene-links="0"]'), /Гостиная/);
    }
    assert.deepEqual(errors, []);
    console.log('OK', width);
    await context.close();
  }));
} finally { await browser.close(); }
