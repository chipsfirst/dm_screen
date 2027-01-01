import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const url = pathToFileURL(path.resolve(process.argv[2] || 'dist', 'index.html')).href;
const browser = await chromium.launch();
try {
  await Promise.all([320,390,1440].map(async width => {
    const mobile = width < 500;
    const context = await browser.newContext({ viewport:{ width,height:width === 320 ? 667 : mobile ? 844 : 900 }, isMobile:mobile, hasTouch:mobile });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    const click = selector => mobile ? page.tap(selector) : page.click(selector);
    const shot = async name => {
      if(!process.env.SHOTS) return;
      await page.waitForTimeout(200);
      await page.screenshot({path:path.join(process.env.SHOTS,width + name + '.png')});
    };
    const plan = () => click('#battlePlanBtn');
    const close = () => click('#planClose');
    const next = () => click('#battleNextTurn');
    const add = async title => {
      await page.fill('#planLabel',title);
      await click('#planAdd');
    };
    await page.goto(url);
    await page.evaluate(dark => {
      ShiraStore.setText('shirma_theme_v1',dark ? 'dark' : 'light');
      ShiraStore.setJson('shirma_battle_v1',[
        {id:'boss',side:'opp',name:'Страж маяка',init:18,hp:32,hpMax:40,tempHp:2,ac:14,statuses:['Горит'],statusTurns:{'Горит':3}},
        {id:'hero',side:'char',name:'Тарион',init:15,hp:17,hpMax:25,ac:16}
      ]);
      showTab('battle');
    },width===390);
    await page.reload();
    await plan();
    await page.selectOption('#planTarget','boss');
    await page.selectOption('#planAction','damage');
    await page.fill('#planAmount','8');
    await page.fill('#planTimes','2');
    await shot('effect');
    await add('Горящие угли');
    await page.selectOption('#planAction','note');
    await page.selectOption('#planWhen','end');
    await page.fill('#planTimes','1');
    await add('Тайный сигнал');
    await click('[data-plan-kind=phase]');
    await page.fill('#planThreshold','26');
    await page.fill('#planAc','18');
    await add('Буря на башне');
    await click('[data-plan-kind=wave]');
    await page.fill('#planLabel','Теневой волк');
    await shot('wave');
    await click('#planAdd');
    await close();
    await next();
    await shot('combat');
    assert.equal(await page.evaluate(()=>battleTurn.plan[0].pending),1);
    await plan();
    await click('[data-apply-plan="0"]');
    assert.deepEqual(await page.evaluate(()=>[battleParts[0].hp,battleParts[0].tempHp]),[26,0]);
    await shot('phase');
    await click('[data-apply-plan="2"]');
    assert.equal(await page.evaluate(()=>battleParts[0].ac),18);
    await close();
    await click('#battleUndo');
    assert.equal(await page.evaluate(()=>battleParts[0].ac),14);
    await plan();
    await click('[data-apply-plan="2"]');
    await close();
    await next();
    await plan();
    await click('[data-skip-plan="1"]');
    await close();
    await next();
    await page.reload();
    await plan();
    await shot('due');
    assert.equal(await page.locator('#planDue .plan-item').count(),2);
    const snapshot = await page.evaluate(()=>{
      publishPlayerScreen();
      return ShiraStore.json('shirma_player_screen_v1');
    });
    assert.equal(snapshot.parts[0].hp,undefined);
    assert(!JSON.stringify(snapshot).includes('Буря на башне'));
    assert(!JSON.stringify(snapshot).includes('Теневой волк'));
    assert.equal(snapshot.parts[0].statuses[0],'Горит · 1');
    await click('[data-apply-plan="2"]');
    await click('[data-apply-plan="0"]');
    await close();
    assert.deepEqual(await page.evaluate(()=>[battleParts.length,battleParts[0].hp,battleTurn.plan.length]),[4,18,1]);
    await click('#battleUndo');
    await click('#battleUndo');
    assert.deepEqual(await page.evaluate(()=>[battleParts.length,battleParts[0].hp,battleTurn.plan.length]),[2,26,3]);
    const backup = await page.evaluate(()=> normalizeBackupData(buildBackupPayload()));
    assert.equal(backup.battleTurn.plan.length,3);
    if(!mobile){
      await page.evaluate(()=> publishPlayerScreen());
      const player = await page.context().newPage();
      await player.goto(new URL('player.html',url).href);
      await player.waitForSelector('#psTurn .ps-next',{timeout:5000});
      assert.match(await player.innerText('#psTurn'),/Далее · Тарион/);
      assert(!await player.isVisible('#psOpps .bar'));
      if(process.env.SHOTS) await player.screenshot({path: path.join(process.env.SHOTS,'player19.png')});
      await player.close();

      await page.evaluate(() => {
        ShiraStore.setJson('shirma_battle_turn_v1', {
          round:3, turnId:'boss',
          plan:[
            null,
            { kind:'bogus', label:'bad' },
            { kind:'start', target:'boss', label:'  Яд  ', remaining:200, pending:999, delta:-99999 },
            { kind:'wave', label:'Волк', round:0, count:99, unit:{ name:'Волк', side:'opp', hp:5, hpMax:5, ac:12, init:10 } }
          ]
        });
      });
      await page.reload();
      await page.waitForFunction(() => typeof battleTurn !== 'undefined' && battleTurn.plan && battleTurn.plan.length === 2);
      const normalized = await page.evaluate(() => battleTurn.plan.map(r => ({
        kind:r.kind, label:r.label, remaining:r.remaining, pending:r.pending,
        delta:r.delta, round:r.round, count:r.count, unit:r.unit && r.unit.name
      })));
      assert.equal(normalized.length,2,'битый план не отфильтровался');
      assert.equal(normalized[0].kind,'start');
      assert.equal(normalized[0].label,'Яд');
      assert.equal(normalized[0].remaining,99);
      assert.equal(normalized[0].pending,99);
      assert.equal(normalized[0].delta,-9999);
      assert.equal(normalized[1].kind,'wave');
      assert.equal(normalized[1].round,1);
      assert.equal(normalized[1].count,20);
      assert.equal(normalized[1].unit,'Волк');
      await page.click('#battleMoreBtn');
      await page.click('#battleRollInit');
      assert.equal(await page.evaluate(() => battleTurn.plan[0].pending),0,'переброс инициативы не сбросил срабатывания плана');
    }
    assert.deepEqual(errors,[]);
    console.log('OK',width);
    await page.context().close();
  }));
} finally { await browser.close(); }
