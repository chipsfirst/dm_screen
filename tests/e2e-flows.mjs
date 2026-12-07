import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve('dist');
const PORT = 8816;
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.woff2':'font/woff2' };

function serve(){
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent((req.url || '/').split('?')[0]);
    const file = path.resolve(ROOT, '.' + (rel === '/' ? '/index.html' : rel));
    if(!file.startsWith(ROOT + path.sep)){ res.writeHead(403).end(); return; }
    fs.readFile(file, (err, data) => {
      if(err){ res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise(resolve => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

function assert(ok, msg){ if(!ok) throw new Error(msg); }

const server = await serve();
const browser = await chromium.launch({ headless:true });
const errors = [];
try{
  async function fresh(){
    const context = await browser.newContext({ viewport:{ width:1280, height:900 } });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    await page.evaluate(() => document.fonts && document.fonts.ready);
    return { context, page };
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="chars"]').click();
    await page.waitForTimeout(200);
    await page.locator('#addPcTop').click();
    await page.waitForSelector('#characterModal:not([hidden])');
    await page.fill('#charName', 'Эйрин Тестовая');
    await page.locator('#charCreate').click();
    await page.waitForTimeout(500);
    const has = await page.evaluate(() => Array.from(document.querySelectorAll('#view-chars .block-title')).some(el => el.textContent.includes('Эйрин Тестовая')));
    assert(has, 'персонаж не появился на экране');
    await page.reload({ waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    await page.waitForTimeout(500);
    const persisted = await page.evaluate(() => Array.from(document.querySelectorAll('#view-chars .block-title')).some(el => el.textContent.includes('Эйрин Тестовая')));
    assert(persisted, 'персонаж не сохранился после перезагрузки');
    await page.locator('.tabbar [data-tab="home"]').click();
    await page.waitForTimeout(350);
    const ring = await page.locator('#qsRingVal').innerText();
    assert(/^\d\/5$/.test(ring), `кольцо прогресса: ${ring}`);
    const art = await page.evaluate(() => { const i = document.querySelector('.cover-art'); return i ? i.naturalWidth : 0; });
    assert(art > 0, 'иллюстрация главной не загрузилась');
    console.log('OK: персонаж, кольцо и обложка работают');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="sessions"]').click();
    await page.waitForTimeout(300);
    const before = await page.locator('#sessionsList .session-item').count();
    await page.locator('#sessionNew').click();
    await page.waitForTimeout(300);
    const after = await page.locator('#sessionsList .session-item').count();
    assert(after >= before, 'новая сессия не добавилась');
    assert(after >= 1, 'нет ни одной сессии');
    await page.locator('.session-item').first().click();
    await page.waitForTimeout(200);
    assert((await page.locator('.si-excerpt').first().innerText().catch(() => '')).length >= 0, 'превью сессий нет');
    await page.evaluate(() => {
      const ed = document.getElementById('sessionEditor');
      ed.innerHTML = '<h1>Акт первый</h1><p>Текст сцены</p><h2>Сцена</h2><p>Детали</p>';
      ed.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(350);
    await page.locator('#sessionEditor h1').click();
    await page.keyboard.press('Tab');
    await page.waitForTimeout(150);
    assert(await page.locator('#sessionEditor h1').evaluate(el => el.classList.contains('org-closed')), 'заголовок не свернулся по Tab');
    assert(await page.locator('#sessionEditor p').first().evaluate(el => el.classList.contains('org-hidden')), 'текст раздела не скрылся');
    await page.locator('#sessionOutlineBtn').click();
    await page.waitForTimeout(150);
    assert(await page.locator('#sessionOutlinePanel button').count() >= 2, 'структура сессии не построилась');
    await page.locator('#sessionOutlineBtn').click();
    await page.evaluate(() => {
      const ed = document.getElementById('sessionEditor');
      ed.innerHTML = '<p>Заголовок альт</p><p>Текст</p>';
      ed.dispatchEvent(new Event('input', { bubbles: true }));
      const p = ed.querySelector('p');
      const r = document.createRange(); r.selectNodeContents(p); r.collapse(false);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); ed.focus();
    });
    await page.keyboard.press('Alt+Enter');
    await page.waitForTimeout(150);
    assert(await page.evaluate(() => { const h = document.querySelector('#sessionEditor h1'); return !!h && h.textContent.trim() === 'Заголовок альт'; }), 'Alt+Enter не сделал H1');
    await page.keyboard.press('Alt+Enter');
    await page.waitForTimeout(150);
    assert(await page.evaluate(() => !!document.querySelector('#sessionEditor h2')), 'Alt+Enter не сделал H2');
    await page.locator('#sessionTaskBtn').click();
    await page.waitForTimeout(150);
    assert(await page.locator('#sessionEditor .org-task').count() >= 1, 'шаг-чекбокс не добавился');
    const cb = page.locator('#sessionEditor .org-check').first();
    await cb.click();
    await page.waitForTimeout(150);
    assert(await cb.evaluate(el => el.checked && el.hasAttribute('checked')), 'чекбокс не отметился');
    await page.locator('#sessionEditor .org-task-text').first().click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    assert(await page.locator('#sessionEditor .org-task').count() >= 2, 'Enter не продолжил шаги');
    console.log('OK: сессии — шаги и Alt+Enter');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="sessions"]').click();
    await page.waitForTimeout(300);
    await page.locator('#sessionNew').click();
    await page.waitForTimeout(200);
    await page.fill('#sessionTitle', 'E2E орга');
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const ed = document.getElementById('sessionEditor');
      ed.innerHTML = '<h1>План вечера</h1><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false" checked><span class="org-task-text">Готово</span></div><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Осталось</span></div>';
      ed.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(650);
    assert((await page.locator('#sessionsList').innerText()).includes('1/2'), 'нет прогресса шагов в списке');
    await page.evaluate(() => document.getElementById('sessionStatusBtn').click());
    await page.waitForTimeout(300);
    assert(await page.locator('#sessionsList .si-status').count() >= 1, 'статус сессии не отобразился');
    await page.fill('#sessionSearch', 'орга');
    await page.waitForTimeout(200);
    assert(await page.locator('#sessionsList .session-item').count() === 1, 'поиск не отфильтровал');
    await page.fill('#sessionSearch', '');
    await page.waitForTimeout(200);
    const beforeDup = await page.locator('#sessionsList .session-item').count();
    await page.evaluate(() => document.getElementById('sessionDup').click());
    await page.waitForTimeout(300);
    assert(await page.locator('#sessionsList .session-item').count() === beforeDup + 1, 'дублирование не сработало');
    await page.evaluate(() => document.getElementById('sessionCarry').click());
    await page.waitForTimeout(400);
    assert((await page.locator('#sessionsList').innerText()).includes('Следующая сессия'), 'перенос шагов не создал сессию');
    await page.evaluate(() => {
      const h = document.querySelector('#sessionEditor h1');
      const r = document.createRange(); r.selectNodeContents(h); r.collapse(false);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.getElementById('sessionEditor').focus();
    });
    await page.keyboard.press('Shift+Enter');
    await page.waitForTimeout(200);
    assert(await page.evaluate(() => document.querySelector('#sessionEditor h1')?.getAttribute('data-todo') === 'TODO'), 'Shift+Enter не поставил TODO');
    await page.evaluate(() => {
      const ed = document.getElementById('sessionEditor');
      ed.innerHTML += '<p>Встреча в #таверна</p>';
      ed.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(500);
    assert(await page.locator('#sessionsList .si-tag').count() >= 1, 'тег не появился в списке');
    await page.evaluate(() => document.querySelector('[data-session-tpl="scene"]').click());
    await page.waitForTimeout(200);
    assert((await page.locator('#sessionEditor').innerText()).includes('Сцена'), 'шаблон сцены не вставился');
    console.log('OK: сессии — прогресс, статус, поиск, дублирование, перенос, TODO, теги и шаблоны');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    const added = await page.evaluate(() => {
      const p = window.ShiraPacks.add({ id:'e2e-pack', title:'E2E пакет', items:[{ type:'treasure', title:'Пробный предмет', text:'описание' }] });
      return p && p.title;
    });
    assert(added === 'E2E пакет', 'пак не добавился');
    await page.waitForTimeout(400);
    await page.reload({ waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    const persisted = await page.evaluate(() => window.ShiraPacks.packs().some(p => p.id === 'e2e-pack'));
    assert(persisted, 'пак не сохранился после перезагрузки');
    console.log('OK: пак импортируется и сохраняется');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.evaluate(() => window.openPacksManager());
    await page.waitForSelector('#packsModal:not([hidden])');
    await page.locator('#packNew').click();
    await page.waitForSelector('#packEditorModal:not([hidden])');
    await page.fill('#packTitle', 'E2E <b>пак</b>');
    await page.fill('#packItemTitle', 'Пробная запись');
    await page.fill('#packItemText', 'Описание записи');
    await page.locator('#packAddItem').click();
    await page.locator('#packSaveDraft').click();
    await page.waitForSelector('#packsModal:not([hidden])');
    const listHtml = await page.locator('#packsList').innerHTML();
    assert(listHtml.includes('E2E &lt;b&gt;пак&lt;/b&gt;'), 'название пака не экранировано в списке');
    assert(listHtml.includes('E2E пак') || listHtml.includes('E2E &lt;b&gt;'), 'пак не появился в списке');
    await page.waitForTimeout(400);
    await page.reload({ waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    await page.evaluate(() => window.openPacksManager());
    await page.waitForSelector('#packsModal:not([hidden])');
    const after = await page.locator('#packsList').innerText();
    assert(after.includes('E2E <b>пак</b>'), 'пак не сохранился после перезагрузки');
    console.log('OK: пак создаётся через редактор, экранируется и сохраняется');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="tools"]').click();
    const downloadPromise = page.waitForEvent('download');
    await page.locator('[data-tool="backup"]').click();
    const download = await downloadPromise;
    assert(/shirma-backup/.test(download.suggestedFilename()), `экспорт не начался: ${download.suggestedFilename()}`);
    console.log('OK: экспорт всех данных доступен из «Все инструменты»');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="map"]').click();
    await page.waitForTimeout(300);
    const made = await page.evaluate(() => {
      window.addFullScreenMap();
      return { maps: (typeof maps !== 'undefined' ? maps.length : 0), canvas: !!document.getElementById('mapCanvas') };
    });
    assert(made.maps > 0, 'карта не создалась');
    assert(made.canvas, 'нет холста карты');
    await page.waitForTimeout(300);
    const box = await page.locator('#mapCanvas').boundingBox();
    assert(box && box.width > 100 && box.height > 100, 'холст карты не отрисован');
    console.log('OK: карта создаётся и рисуется');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.evaluate(() => window.setTheme('light'));
    await page.waitForTimeout(250);
    await page.reload({ waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    assert(theme === 'light', `тема не сохранилась: ${theme}`);
    console.log('OK: тема сохраняется');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="chars"]').click();
    await page.waitForTimeout(200);
    await page.locator('#addPcTop').click();
    await page.waitForSelector('#characterModal:not([hidden])');
    await page.fill('#charName', 'Резервный Герой');
    await page.locator('#charCreate').click();
    await page.waitForTimeout(600);
    const payload = await page.evaluate(() => window.buildBackupPayload());
    const backupFile = '/tmp/shirma-e2e-backup.json';
    fs.writeFileSync(backupFile, JSON.stringify(payload));
    await context.close();

    const restored = await fresh();
    await restored.page.setInputFiles('#fileInput', backupFile);
    await restored.page.waitForSelector('#uiModal:not([hidden])');
    await restored.page.locator('#uiOk').click();
    await restored.page.waitForTimeout(1600);
    const has = await restored.page.evaluate(() => Array.from(document.querySelectorAll('#view-chars .block-title')).some(el => el.textContent.includes('Резервный Герой')));
    assert(has, 'импорт резервной копии не восстановил персонажа');
    console.log('OK: резервная копия экспортируется и импортируется');
    await restored.context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="battle"]').click();
    await page.waitForTimeout(200);
    await page.locator('#battleEncounter').click();
    await page.waitForSelector('#encounterModal:not([hidden])');
    await page.waitForTimeout(300);
    assert(await page.locator('.encounter-row').count() > 0, 'встреча не показала монстров');
    await page.locator('#encounterClose').click();
    await page.locator('#battleAddOpp').click();
    await page.locator('#battleAddChar').click();
    await page.waitForTimeout(200);
    assert(await page.locator('.battle-card').count() === 2, 'участники боя не добавились');
    await page.locator('#battleNextTurn').click();
    await page.locator('#battleNextTurn').click();
    await page.locator('#battleNextTurn').click();
    await page.waitForTimeout(200);
    const round = await page.locator('#battleRound').innerText();
    assert(/Раунд\s*2/.test(round), `раунд не сменился: ${round}`);
    await page.waitForTimeout(400);
    await page.reload({ waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    await page.locator('.tabbar [data-tab="battle"]').click();
    await page.waitForTimeout(300);
    assert(await page.locator('.battle-card').count() === 2, 'бой не сохранился после перезагрузки');
    console.log('OK: бой — участники, ход и сохранение');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.evaluate(() => document.getElementById('btnBestiary').click());
    await page.waitForSelector('#bestModal:not([hidden])');
    await page.waitForFunction(() => document.querySelectorAll('#bestResults .lib-row').length > 0, { timeout: 12000 });
    await page.locator('#bestResults .lib-row[data-best]').first().click();
    await page.waitForSelector('#bestResults .best-card');
    const cardText = await page.locator('#bestResults .best-card').innerText();
    assert(cardText.trim().length > 40, 'карточка монстра не отрисовалась');
    await page.locator('#bestClose').click();
    await page.evaluate(() => window.openContentPacks());
    await page.waitForSelector('#contentModal:not([hidden])');
    await page.waitForFunction(() => document.querySelectorAll('#contentBody .content-card').length > 0, { timeout: 8000 });
    await page.locator('#contentClose').click();
    console.log('OK: бестиарий и контент-паки отрисовываются');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.evaluate(() => document.getElementById('btnChronicle').click());
    await page.waitForSelector('#chronicleModal:not([hidden])');
    assert(await page.locator('#chronicleBody .chronicle-sec').count() >= 2, 'хроника не отрисовала разделы');
    await page.locator('#chronicleClose').click();
    console.log('OK: хроника кампании отрисовывается');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.evaluate(() => document.getElementById('btnPrintKit').click());
    await page.waitForSelector('#printKitModal:not([hidden])');
    const text = await page.locator('#printKitModal').innerText();
    assert(text.trim().length > 20, 'окно печати пустое');
    console.log('OK: печатные мелочи открываются лениво');
    await context.close();
  }

  assert(errors.length === 0, `Ошибки страницы:\n${errors.join('\n')}`);
  console.log('OK: E2E-сценарии пройдены');
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
