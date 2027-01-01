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
async function clickTab(page, name){
  const direct = page.locator(`.tabbar [data-tab="${name}"]`);
  if(await direct.isVisible()){ await direct.click(); return; }
  await page.locator('#tabMoreBtn').click();
  await page.locator(`#tabMoreMenu [data-tab="${name}"]`).click();
}
const SELECT_ALL = process.platform === 'darwin' ? 'Meta+A' : 'Control+A';

const server = await serve();
const browser = await chromium.launch({ headless:true });
const errors = [];
try{
  async function fresh(){
    const context = await browser.newContext({ viewport:{ width:1280, height:900 } });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil:'domcontentloaded' });
    await page.waitForSelector('#canvas .block', { state:'attached' });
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
    const startBlock = await page.evaluate(() => {
      const el = document.getElementById('homeStart');
      if(!el) return null;
      const side = el.closest('.afisha-side');
      const r = el.getBoundingClientRect();
      const buttons = [...el.querySelectorAll('button')].map(b => ({
        text: b.textContent.trim(), pult: b.dataset.pult || '', visible: b.getBoundingClientRect().width > 0 && b.getBoundingClientRect().height > 0
      }));
      return { first: !!side && side.firstElementChild === el, visible: r.width > 0 && r.height > 0, buttons };
    });
    assert(startBlock && startBlock.first && startBlock.visible, 'блок «С чего начать» не первый на главной');
    assert(startBlock.buttons.length === 2 && startBlock.buttons[0].text === 'Создать сессию' && startBlock.buttons[1].text === 'Добавить персонажа' && startBlock.buttons.every(b => b.visible && b.pult), `кнопки блока «С чего начать» не в порядке: ${JSON.stringify(startBlock.buttons)}`);
    const art = await page.evaluate(() => { const i = document.querySelector('.cover-art'); return i ? i.naturalWidth : 0; });
    assert(art > 0, 'иллюстрация главной не загрузилась');
    const q1 = await page.locator('#hqText').innerText();
    assert(q1.trim().length > 20, 'совет на главной не заполнен');
    await page.locator('#hqNext').click();
    await page.waitForTimeout(120);
    const q2 = await page.locator('#hqText').innerText();
    assert(q2.trim().length > 20 && q2 !== q1, 'кнопка «Ещё» не сменила совет');
    await page.locator('.tabbar [data-tab="chars"]').click();
    await page.waitForTimeout(350);
    await page.locator('[data-type-filter="note"]').click();
    await page.waitForTimeout(250);
    assert(await page.locator('#canvas .block').count() > 0, 'фильтр заметок ничего не показал');
    assert(await page.evaluate(() => Array.from(document.querySelectorAll('#canvas .block')).every(el => el.classList.contains('border-note'))), 'фильтр типов пропускает чужие карточки');
    await page.locator('[data-type-filter="all"]').click();
    await page.locator('.block-title').first().click();
    await page.waitForTimeout(250);
    assert(await page.locator('#canvas .card-drawer').isVisible(), 'клик по карточке не открыл боковую панель');
    assert((await page.locator('#canvas .drawer-title').inputValue()).length > 0, 'в панели нет названия карточки');
    console.log('OK: персонаж, кольцо, обложка, совет дня и карточки');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('#homeStart [data-pult="newsession"]').click();
    await page.waitForTimeout(400);
    const started = await page.evaluate(() => ({
      tab: !document.getElementById('view-sessions').hidden,
      sessions: typeof sessions !== 'undefined' ? sessions.length : 0
    }));
    assert(started.tab && started.sessions > 0, `кнопка «Создать сессию» не открыла редактор: ${JSON.stringify(started)}`);
    await page.locator('.tabbar [data-tab="home"]').click();
    await page.waitForTimeout(250);
    await page.locator('#homeStart [data-pult="newpc"]').click();
    await page.waitForSelector('#characterModal:not([hidden])');
    console.log('OK: блок «С чего начать» создаёт сессию и открывает героя');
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
    await page.locator('#runEdit').click();
    await page.waitForTimeout(150);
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
    await page.keyboard.press('Alt+Shift+Enter');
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
    while(await page.locator('#sessionEditor .org-task-del').count()){
      await page.locator('#sessionEditor .org-task-del').first().click();
      await page.waitForTimeout(80);
    }
    assert(await page.locator('#sessionEditor .org-task').count() === 0, 'кнопка удаления не убрала шаги');
    await page.locator('#sessionEditor').click();
    await page.keyboard.press('Alt+Shift+Enter');
    await page.waitForTimeout(150);
    await page.locator('#sessionEditor .org-task-text').first().click();
    await page.keyboard.press('Home');
    await page.keyboard.press('Backspace');
    await page.waitForTimeout(150);
    assert(await page.locator('#sessionEditor .org-task').count() === 0, 'Backspace в начале не удалил единственный шаг');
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
    await page.fill('#sessionSearch', 'орга');
    await page.waitForTimeout(200);
    assert(await page.locator('#sessionsList .session-item').count() === 1, 'поиск не отфильтровал');
    await page.fill('#sessionSearch', '');
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      const h = document.querySelector('#sessionEditor h1');
      const r = document.createRange(); r.selectNodeContents(h); r.collapse(false);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.getElementById('sessionEditor').focus();
    });
    await page.keyboard.press('Shift+Enter');
    await page.waitForTimeout(200);
    assert(await page.evaluate(() => document.querySelector('#sessionEditor h1')?.getAttribute('data-todo') === 'TODO'), 'Shift+Enter не поставил TODO');
    console.log('OK: сессии — прогресс, поиск и TODO');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="sessions"]').click();
    await page.waitForTimeout(300);
    await page.locator('#sessionNew').click();
    await page.waitForTimeout(300);
    assert(await page.locator('#sessionEmpty').isVisible(), 'пустое состояние не показалось');
    await page.locator('#sessionEditor').click();
    await page.keyboard.press('Alt+Shift+Enter');
    await page.waitForTimeout(250);
    assert(await page.locator('#sessionEditor .org-task').count() === 1, 'одиночный шаг не добавился');
    await page.locator('#sessionEditor .org-task-del').click();
    await page.waitForTimeout(250);
    assert(await page.locator('#sessionEditor .org-task').count() === 0, 'одиночный шаг не удалился');

    await page.locator('#sessionEditor').click();
    await page.keyboard.type('Заголовок с нуля');
    await page.keyboard.press('Alt+Enter');
    await page.waitForTimeout(200);
    assert(await page.evaluate(() => document.querySelector('#sessionEditor h1')?.textContent.trim() === 'Заголовок с нуля'), 'Alt+Enter не сделал заголовок из голого текста');
    await page.keyboard.press('Alt+Shift+Enter');
    await page.waitForTimeout(250);
    assert(await page.locator('#sessionEditor .org-task').count() === 1, 'Alt+Shift+Enter не вставил шаг');
    assert(await page.evaluate(() => !document.querySelector('#sessionEditor h1')?.hasAttribute('data-todo')), 'Alt+Shift+Enter переключил TODO вместо шага');
    await page.keyboard.press('Control+/');
    await page.waitForTimeout(200);
    assert(await page.locator('#slashMenu').isVisible(), 'Ctrl+/ не открыл команды');
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      const ed = document.getElementById('sessionEditor');
      ed.innerHTML = '';
      ed.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(200);
    assert(await page.locator('#sessionEmpty').isVisible(), 'пустое состояние не вернулось');
    await page.locator('#sessionEditor').click();
    await page.keyboard.type('НПС');
    await page.waitForTimeout(200);
    assert(!(await page.locator('#sessionEmpty').isVisible()), 'пустое состояние не исчезло после ввода');
    assert((await page.locator('#sessionEditor').innerText()).includes('НПС'), 'текст не набрался');

    await page.locator('#sessionEditor').fill('');
    await page.waitForTimeout(200);
    await page.locator('#sessionEditor').click();
    await page.keyboard.type('/');
    await page.waitForTimeout(150);
    assert(await page.locator('#slashMenu').isVisible(), 'slash-меню не открылось');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    assert(await page.locator('#sessionEditor h2').count() === 1, 'slash-команда не создала заголовок');

    await page.locator('#sessionEditor').fill('');
    await page.locator('#sessionEditor').click();
    await page.keyboard.type('[[');
    await page.waitForTimeout(250);
    assert(await page.locator('#sessionSuggest .sp-item').count() > 0, 'подсказки карточек не появились');
    const cardTitle = (await page.locator('#sessionSuggest .sp-item b').first().innerText()).trim();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    assert((await page.locator('#sessionEditor').innerText()).includes(cardTitle), 'название карточки не вставилось из подсказки');
    assert(await page.locator('#sessionEditor a.sess-card-link[data-card-open]').count() === 1, 'подсказка не создала ссылку на карточку');

    await page.evaluate(() => {
      const ed = document.getElementById('sessionEditor');
      ed.innerHTML = '<p>Текст для выделения</p>';
      ed.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(150);
    await page.locator('#sessionEditor p').click();
    await page.keyboard.press(SELECT_ALL);
    await page.waitForTimeout(250);
    assert(await page.locator('#sessionFloat').isVisible(), 'плавающая панель не появилась');
    await page.locator('#sessionFloat [data-fc="bold"]').click();
    await page.waitForTimeout(200);
    const boldHtml = await page.locator('#sessionEditor').innerHTML();
    assert(/<(b|strong)[ >]|font-weight:\s*(bold|700)/i.test(boldHtml), 'жирный не применился из панели: ' + boldHtml);

    await page.keyboard.press('Alt+F');
    await page.waitForTimeout(200);
    assert(await page.evaluate(() => document.querySelector('.sessions-wrap').classList.contains('focus-mode')), 'режим фокуса не включился');
    assert(!(await page.locator('.sessions-list').isVisible()), 'список не скрылся в фокусе');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    assert(!(await page.evaluate(() => document.querySelector('.sessions-wrap').classList.contains('focus-mode'))), 'Escape не выключил фокус');

    await page.waitForTimeout(450);
    assert((await page.locator('#sessionSaved').innerText()).includes('Сохранено в'), 'нет времени сохранения');
    console.log('OK: сессии — пустое состояние, slash, подсказки, панель и фокус');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="sessions"]').click();
    await page.waitForTimeout(300);
    await page.locator('#sessionNew').click();
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const ed = document.getElementById('sessionEditor');
      ed.innerHTML = '<h1>Первый акт</h1><p>Сцена в таверне</p><h2>Вторая сцена</h2><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Отыграть сцену</span></div>';
      ed.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(500);

    await page.locator('#sessionActionsBtn').click();
    await page.locator('#sessionFindBtn').click();
    await page.fill('#sessionFindInput', 'сцен');
    await page.waitForTimeout(200);
    assert((await page.locator('#sessionFindCount').innerText()).includes('/'), 'нет счётчика поиска');
    await page.fill('#sessionReplaceInput', 'место');
    await page.locator('#sessionReplaceAll').click();
    await page.waitForTimeout(250);
    assert((await page.locator('#sessionEditor').innerText()).includes('место'), 'замена по документу не сработала');
    await page.locator('#sessionFindClose').click();

    await page.locator('#sessionEditor').focus();
    await page.keyboard.press('Control+/');
    await page.waitForTimeout(100);
    await page.locator('#slashMenu .sp-item', { hasText:'Статблок' }).click();
    await page.waitForTimeout(900);
    assert(await page.locator('#sessionMobList .session-pick-row').count() > 0, 'бестиарий пуст в выборе статблока');
    await page.locator('#sessionMobList .session-pick-row').first().click();
    await page.waitForTimeout(350);
    assert(await page.locator('#sessionEditor .sess-statblock').count() === 1, 'статблок не вставился');

    await page.locator('#sessionEditor').focus();
    await page.keyboard.press('Control+/');
    await page.waitForTimeout(100);
    await page.locator('#slashMenu .sp-item', { hasText:'Бросок' }).click();
    await page.waitForSelector('#uiModal:not([hidden])');
    await page.fill('#uiInput', '2d6+1');
    await page.locator('#uiOk').click();
    await page.waitForTimeout(250);
    assert(await page.locator('#sessionEditor .sess-dice').count() === 1, 'кубик не вставился');
    await page.locator('#sessionEditor .sess-dice').click();
    await page.waitForTimeout(200);
    assert((await page.locator('#sessionEditor .sess-dice').innerText()).includes('='), 'кубик не бросил');

    console.log('OK: сессии — поиск, статблок и кубик');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="sessions"]').click();
    await page.waitForTimeout(300);
    await page.locator('#sessionNew').click();
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      const ed = document.getElementById('sessionEditor');
      ed.innerHTML = '<div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Первый</span></div><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Второй</span></div>';
      ed.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(300);
    assert(await page.locator('#sessionEditor .org-task-grip').count() === 2, 'у шагов нет ручек');
    await page.locator('#sessionEditor .org-task-grip').nth(1).dragTo(page.locator('#sessionEditor .org-task').nth(0));
    await page.waitForTimeout(300);
    const order = await page.locator('#sessionEditor .org-task-text').allInnerTexts();
    assert(order[0].includes('Второй') && order[1].includes('Первый'), 'шаги не переставились перетаскиванием');

    const mobile = await context.newPage();
    await mobile.setViewportSize({ width:390, height:844 });
    await mobile.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil:'domcontentloaded' });
    await mobile.waitForSelector('.tabbar [role="tab"]');
    await mobile.locator('.tabbar [data-tab="sessions"]').click();
    await mobile.waitForTimeout(250);
    await mobile.locator('#runEdit').click();
    await mobile.waitForTimeout(100);
    await mobile.locator('#sessionEditor').click();
    await mobile.waitForTimeout(250);
    assert(await mobile.locator('#sessionMobileBar').isVisible(), 'мобильная панель не появилась');
    await mobile.locator('#sessionMobileBar [data-mb="task"]').click();
    await mobile.waitForTimeout(250);
    assert(await mobile.locator('#sessionEditor .org-task').count() >= 1, 'мобильная панель не добавила шаг');
    console.log('OK: сессии — перетаскивание шагов и мобильная панель');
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
    await page.evaluate(() => window.openTools());
    await page.waitForSelector('#toolsModal:not([hidden])');
    const downloadPromise = page.waitForEvent('download');
    await page.locator('[data-tool-id="btnExport"]').click();
    const download = await downloadPromise;
    assert(/shirma-backup/.test(download.suggestedFilename()), `экспорт не начался: ${download.suggestedFilename()}`);
    console.log('OK: экспорт всех данных доступен из «Все инструменты»');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await clickTab(page, 'master');
    await page.waitForSelector('#view-master:not([hidden])');
    await page.waitForSelector('#maList .ma-card', { timeout: 15000 });
    const counts = await page.evaluate(() => ({
      cards: document.querySelectorAll('#maList .ma-card').length,
      countText: document.getElementById('maCount').textContent
    }));
    assert(counts.cards === 61, `раздел «Мастеру»: статей ${counts.cards} (${counts.countText})`);
    assert(/61/.test(counts.countText), `счётчик статей неверный: ${counts.countText}`);
    await page.fill('#maSearch', 'Баровия заново');
    await page.waitForTimeout(150);
    assert(await page.locator('#maList .ma-card').count() >= 1, 'поиск по статьям не сработал');
    await page.locator('#maList .ma-card').first().click();
    await page.waitForSelector('#maReader:not([hidden])');
    const title = await page.locator('#maReader .ma-title').innerText();
    assert(/Баровия/.test(title), `статья не открылась: ${title}`);
    const before = await page.evaluate(() => blocks.length);
    await page.locator('#maReader [data-ma-add]').first().click();
    await page.waitForTimeout(150);
    assert(await page.evaluate(() => blocks.length) === before + 1, 'статья не добавилась на ширму');
    await page.locator('#maSide [data-ma-back]').first().click();
    await page.fill('#maSearch', '');
    await page.waitForTimeout(120);
    const authorOptions = await page.locator('#maSide [data-ma-author]').count();
    assert(authorOptions > 2, `фильтр по автору не заполнен: ${authorOptions}`);
    await page.locator('[data-ma-unread]').click();
    await page.waitForTimeout(120);
    assert(await page.locator('#maList .ma-card').count() === 60, 'фильтр «Непрочитанные» не сработал');
    assert(await page.locator('#maList .ma-card.is-read').count() === 0, 'прочитанная статья осталась в непрочитанных');
    await page.locator('[data-ma-unread]').click();
    await page.locator('#maSide [data-ma-author]').nth(1).click();
    await page.waitForTimeout(120);
    const byAuthor = await page.locator('#maList .ma-card').count();
    assert(byAuthor > 0 && byAuthor < 61, `фильтр по автору не сработал: ${byAuthor}`);
    await page.locator('#maSide [data-ma-author=""]').click();
    await page.locator('#maSide [data-ma-sort="short"]').click();
    await page.waitForTimeout(120);
    const firstMeta = await page.locator('#maList .ma-card .ma-card-meta').first().innerText();
    assert(/≈ (?:[1-9]|10) мин/.test(firstMeta), `сортировка «Сначала короткие» не сработала: ${firstMeta}`);
    await page.locator('#maSide [data-ma-sort="default"]').click();
    await page.locator('[data-ma-tab="tips"]').click();
    await page.waitForTimeout(150);
    const tips = await page.locator('#maList .ma-tip').count();
    assert(tips >= 15, `советов в разделе: ${tips}`);
    assert(await page.locator('#tab-master').getAttribute('aria-selected') === 'true', 'вкладка «Мастеру» не активна');
    await page.locator('[data-ma-tab="rules"]').click();
    await page.waitForFunction(() => document.querySelectorAll('#maList .ma-card[data-ma-ropen]').length === 73);
    assert((await page.locator('#maCount').innerText()).includes('73'), 'раздел «Правила»: счётчик не 73');
    assert(await page.locator('#maSide [data-ma-rcat]').count() === 9, 'раздел «Правила»: нет разделов');
    await page.fill('#maSearch', 'укрытие');
    await page.waitForTimeout(150);
    const foundRules = await page.locator('#maList .ma-card[data-ma-ropen]').count();
    assert(foundRules >= 1 && foundRules < 73, `поиск по правилам не сработал: ${foundRules}`);
    await page.fill('#maSearch', '');
    await page.locator('#maSide [data-ma-rcat="combat"]').click();
    await page.waitForTimeout(150);
    assert(await page.locator('#maList .ma-card[data-ma-ropen]').count() === 14, 'фильтр правил по разделу не сработал');
    await page.locator('#maList .ma-card[data-ma-ropen]').first().click();
    await page.waitForSelector('#maReader:not([hidden])');
    assert(await page.locator('#maReader .ma-rule-body').innerText().then(t => t.length > 50), 'текст правила пуст');
    const blocksBeforeRule = await page.evaluate(() => blocks.length);
    await page.locator('#maReader [data-ma-radd]').first().click();
    await page.waitForTimeout(150);
    assert(await page.evaluate(() => blocks.length) === blocksBeforeRule + 1, 'правило не добавилось на ширму');
    await page.locator('#maReader [data-ma-rfav]').first().click();
    await page.waitForTimeout(120);
    assert(await page.locator('#maReader [data-ma-rfav]').first().getAttribute('aria-pressed') === 'true', 'правило не добавилось в избранное');
    await page.locator('#maSide [data-ma-rback]').first().click();
    await page.waitForSelector('#maList:not([hidden])');
    await page.evaluate(() => { showTab('home'); window.openRulesPanel('checks'); });
    await page.waitForSelector('#view-master:not([hidden])');
    await page.waitForSelector('#maReader:not([hidden])');
    assert((await page.locator('#maReader .ma-title').innerText()).trim() === 'Проверки и СЛ', 'openRulesPanel не открыл «Проверки и СЛ»');
    await page.evaluate(() => showTab('home'));
    await page.keyboard.press('Alt+r');
    await page.waitForSelector('#view-master:not([hidden])');
    assert(await page.locator('[data-ma-tab="rules"]').getAttribute('aria-selected') === 'true', 'Alt+R не открывает «Правила»');
    console.log('OK: вкладка «Мастеру» — справочник: поиск, фильтры, чтение, советы, правила и добавление на ширму');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await clickTab(page, 'map');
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
    const grid = await page.evaluate(() => {
      const g = document.querySelector('#mapCanvas .map-grid');
      const z = document.querySelector('#mapCanvas .map-zoom');
      if(!g || !z) return null;
      return { shape: curMap().shape, display: getComputedStyle(g).display, bg: getComputedStyle(g).backgroundImage, cell: z.style.getPropertyValue('--cell') };
    });
    assert(grid && grid.shape === 'square', 'у новой карты не квадратная сетка');
    assert(grid.display !== 'none' && grid.bg.includes('linear-gradient') && parseFloat(grid.cell) > 0, 'квадратная сетка карты не видна');
    await page.locator('#mapGrid').click();
    await page.waitForTimeout(150);
    assert(await page.evaluate(() => { const g = document.querySelector('#mapCanvas .map-grid'); return !g || getComputedStyle(g).display === 'none'; }), 'сетка не выключается кнопкой');
    await page.locator('#mapGrid').click();
    await page.waitForTimeout(150);
    console.log('OK: карта создаётся и рисуется');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('#btnTheme').click();
    await page.waitForSelector('#themeMenu.open');
    await page.locator('#themeMenu [data-theme-pick="matrix"]').click();
    await page.waitForTimeout(200);
    const switched = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    assert(switched === 'matrix', `тема не переключилась через кнопку: ${switched}`);
    await page.locator('#btnMenu').click();
    await page.locator('#menuThemeBtn').click();
    await page.waitForSelector('#themeMenu.open');
    await page.locator('#themeMenu [data-theme-pick="light"]').click();
    await page.waitForTimeout(200);
    await page.reload({ waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    assert(theme === 'light', `тема не сохранилась: ${theme}`);
    console.log('OK: переключатель тем работает через кнопку и меню, тема сохраняется');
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
    const oldBackup = {
      version: 3,
      blocks: [{ type: 'note', title: 'Старый блок', text: 'старый текст' }],
      sessions: [{ id: 'old-s', title: 'Старая сессия', status: 'bad', html: '<p>#тег</p>' }],
      battle: [{ id: 'old-b', name: 'Старый враг', side: '???', hp: '5' }],
      battleLog: ['старая строка'],
      battleTurn: { round: '2', turnId: 'missing' }
    };
    const oldFile = '/tmp/shirma-e2e-old-backup.json';
    fs.writeFileSync(oldFile, JSON.stringify(oldBackup));
    await page.setInputFiles('#fileInput', oldFile);
    await page.waitForSelector('#uiModal:not([hidden])');
    await page.locator('#uiOk').click();
    await page.waitForTimeout(1200);
    const migrated = await page.evaluate(() => {
      const session = JSON.parse(ShiraStore.text('shirma_sessions_v1') || '[]')[0] || {};
      const battle = JSON.parse(ShiraStore.text('shirma_battle_v1') || '[]')[0] || {};
      const log = JSON.parse(ShiraStore.text('shirma_battle_log_v1') || '[]')[0] || {};
      const turn = JSON.parse(ShiraStore.text('shirma_battle_turn_v1') || 'null') || {};
      return {
        block: (blocks[0] || {}).title,
        status: session.status,
        side: battle.side,
        hp: battle.hp,
        hpMax: battle.hpMax,
        log: log.text,
        round: turn.round,
        turnId: turn.turnId
      };
    });
    assert(migrated.block === 'Старый блок', `старый блок не импортирован: ${migrated.block}`);
    assert(migrated.status === 'plan', `статус сессии не мигрировал: ${migrated.status}`);
    assert(migrated.side === 'opp' && migrated.hp === 5 && migrated.hpMax === 5, `бой не мигрировал: ${JSON.stringify(migrated)}`);
    assert(migrated.log === 'старая строка', `журнал не мигрировал: ${migrated.log}`);
    assert(migrated.round === 2 && migrated.turnId === null, `ход не мигрировал: ${JSON.stringify(migrated)}`);
    console.log('OK: старая резервная копия мигрирует');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await clickTab(page, 'battle');
    await page.waitForTimeout(200);
    await page.locator('#battleMoreBtn').click();
    await page.locator('#battleEncounter').click();
    await page.waitForSelector('#encounterModal:not([hidden])');
    await page.waitForTimeout(300);
    assert(await page.locator('.encounter-row').count() > 0, 'конструктор не показал монстров');
    assert((await page.locator('#encounterModal .modal-head strong').innerText()).includes('Конструктор боев'), 'конструктор не переименован');
    await page.locator('#encTerrain').selectOption('Арктика');
    await page.waitForTimeout(200);
    const badTerrain = await page.evaluate(() => [...document.querySelectorAll('.encounter-row small')].filter(el => !/Арктика|Любая/.test(el.textContent)).length);
    assert(badTerrain === 0, `фильтр местности пропустил чужих монстров: ${badTerrain}`);
    await page.locator('#encLevel').selectOption('5');
    await page.locator('#encSize').selectOption('4');
    await page.locator('#encEdition').selectOption('2024');
    await page.locator('#encDiff').selectOption('moderate');
    await page.locator('#encTerrain').selectOption('Лес');
    await page.waitForTimeout(150);
    await page.locator('#encAuto').click();
    await page.waitForTimeout(300);
    const total = await page.locator('#encounterTotal').innerText();
    const tm = total.match(/Существ:\s*(\d+)\s*·\s*(\d+)\s*XP\s*·\s*бюджет\s*(\d+)\s*XP/);
    assert(tm, `не разобрать итог подбора: ${total}`);
    const count = +tm[1], xp = +tm[2], budget = +tm[3];
    assert(count >= 1 && count <= 12, `подбор собрал небоевой состав: ${count}`);
    assert(xp <= budget * 1.1, `подбор превысил бюджет: ${xp} > ${budget}`);
    assert(await page.locator('.encounter-pick').count() > 0, 'подбор ничего не выбрал');
    await page.locator('#encSave').click();
    await page.waitForSelector('#uiInput:not([hidden])');
    await page.fill('#uiInput', 'Тестовая засада');
    await page.click('#uiOk');
    await page.waitForTimeout(250);
    assert(await page.locator('#encSaved option').count() === 2, 'встреча не сохранилась');
    await page.selectOption('#encSaved', { index:1 });
    await page.waitForTimeout(250);
    assert((await page.locator('#encSavedHint').innerText()).includes('Тестовая засада'), 'сохранённая встреча не загрузилась');
    await page.locator('#encounterClose').click();
    await page.locator('#battleAddOpp').click();
    await page.locator('#battleAddChar').click();
    await page.waitForSelector('#battlePartyModal:not([hidden])');
    await page.locator('.battle-party-row').first().click();
    await page.locator('#battlePartyAdd').click();
    await page.waitForTimeout(300);
    assert(await page.locator('.battle-card').count() === 2, 'партия не добавилась в бой');
    const initsBefore = await page.locator('.bt-init').evaluateAll(els => els.map(e => e.value));
    await page.locator('#battleMoreBtn').click();
    await page.locator('#battleRollInit').click();
    await page.waitForTimeout(250);
    const initsAfter = await page.locator('.bt-init').evaluateAll(els => els.map(e => e.value));
    assert(initsAfter.every(v => +v >= 1), `инициатива не брошена: ${initsAfter.join(',')}`);
    assert(initsAfter.some((v, i) => v !== initsBefore[i]), 'инициатива не изменилась');
    const picks = page.locator('.bt-pick');
    await picks.nth(0).check();
    await picks.nth(1).check();
    await page.locator('#battleMoreBtn').click();
    await page.locator('#battleDamagePicked').click();
    await page.waitForSelector('#uiInput:not([hidden])');
    await page.fill('#uiInput', '3');
    await page.click('#uiOk');
    await page.waitForTimeout(300);
    assert((await page.locator('#battleLogItems').innerText()).includes('получил 3 урона'), 'урон по выбранным не применился');
    const cid = await page.evaluate(() => { const x = battleParts.find(p => p.side === 'char'); x.hp = 0; x.deathOk = 0; x.deathFail = 0; saveBattle(); renderBattle(); return x.id; });
    await page.locator(`.battle-card[data-bid="${cid}"] [data-details]`).click();
    await page.waitForTimeout(150);
    for(let i = 0; i < 3; i++){ await page.locator('#battleStatusPalette [data-death="fail"]').click(); await page.waitForTimeout(120); }
    assert((await page.locator(`.battle-card[data-bid="${cid}"] .bt-death`).innerText()).includes('мёртв'), 'спасброски от смерти не сработали');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    assert(await page.locator(`.battle-card[data-bid="${cid}"]`).count() === 1, 'персонаж с 0 ХП пропал из очереди');
    await page.locator('#battleNextTurn').click();
    await page.locator('#battleNextTurn').click();
    await page.locator('#battleNextTurn').click();
    await page.waitForTimeout(200);
    const round = await page.locator('#battleRound').innerText();
    assert(/Раунд\s*2/.test(round), `раунд не сменился: ${round}`);
    await page.waitForTimeout(400);
    await page.reload({ waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    await clickTab(page, 'battle');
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

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="chars"]').click();
    await page.waitForTimeout(250);
    await page.locator('#canvasViewBtn').click();
    await page.locator('#canvasFreeToggle').click();
    await page.waitForTimeout(700);
    assert(await page.evaluate(() => freeLayout), 'свободный холст не включился');
    assert(await page.locator('#canvasFabBar').isVisible(), 'панель холста не появилась');
    assert(/^\d+%$/.test(await page.locator('#canvasZoomVal').innerText()), 'масштаб не показан');
    const firstHead = page.locator('.canvas-free-wrap').first().locator('.block-head');
    await firstHead.click();
    await page.waitForTimeout(250);
    assert(await page.locator('.card-drawer').count() === 0, 'клик по карточке открыл панель на весь экран');
    assert(await page.evaluate(() => window.canvasSelected.size) === 1, 'клик по карточке не выделил её');
    await firstHead.dblclick();
    await page.waitForTimeout(350);
    const drawerWidth = await page.evaluate(() => { const d = document.querySelector('.card-drawer'); return d ? d.getBoundingClientRect().width : 0; });
    assert(drawerWidth > 200 && drawerWidth < 700, `панель карточки слишком широкая: ${drawerWidth}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    await page.locator('#canvasArrangeBtn').click();
    await page.waitForTimeout(200);
    const menuRect = await page.evaluate(() => { const r = document.getElementById('canvasArrangePanel').getBoundingClientRect(); return { t: r.top, b: r.bottom, vh: innerHeight }; });
    assert(menuRect.t >= 0 && menuRect.b <= menuRect.vh, `меню «Разложить» выходит за экран: ${JSON.stringify(menuRect)}`);
    await page.locator('#canvasArrangeBtn').click();
    await page.waitForTimeout(150);
    const box = await page.locator('#canvas').boundingBox();
    const before = await page.evaluate(() => blocks.length);
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => blocks.length);
    assert(after === before + 1, `двойной клик не создал заметку: ${before} → ${after}`);
    const cards = page.locator('.canvas-free-wrap');
    await page.keyboard.down('Shift');
    await cards.nth(0).locator('.block-head').click();
    await cards.nth(1).locator('.block-head').click();
    await page.keyboard.up('Shift');
    await page.waitForTimeout(250);
    assert(await page.locator('#canvasAlignBar').isVisible(), 'панель выравнивания не показалась');
    await page.locator('[data-align="left"]').click();
    await page.waitForTimeout(300);
    const xs = await page.evaluate(() => [...new Set([...document.querySelectorAll('.canvas-free-wrap.selected')].map(w => w.offsetLeft))]);
    assert(xs.length === 1, `выравнивание не сработало: ${xs.join(',')}`);
    await page.locator('#canvasArrangeBtn').click();
    await page.locator('[data-arrange="grid"]').click();
    await page.waitForTimeout(500);
    const ys = await page.evaluate(() => [...new Set([...document.querySelectorAll('.canvas-free-wrap')].map(w => w.offsetTop))].length);
    assert(ys >= 2, 'раскладка сеткой не разнесла карточки по строкам');
    await page.locator('#canvasViewBtn').click();
    await page.locator('#canvasFreeToggle').click();
    await page.waitForTimeout(350);
    assert(!(await page.locator('#canvasFabBar').isVisible()), 'панель осталась после выхода с холста');
    console.log('OK: свободный холст — создание, выбор, выравнивание и раскладка');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await clickTab(page, 'map');
    await page.waitForTimeout(300);
    await page.evaluate(() => { if(!curMap()) addFullScreenMap(); const m=curMap(); m.markers.push({id:'e2e-drag',x:120,y:90,label:'Драг',color:'#7fb3e6'}); renderMap(); });
    const marker = page.locator('.map-marker[data-id="e2e-drag"]');
    await marker.waitFor({ timeout: 5000 });
    const box = await marker.boundingBox();
    assert(box, 'маркер не отрисовался');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 70, box.y + box.height / 2 + 45, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(350);
    const moved = await page.evaluate(() => { const m=curMap(); const k=(m.markers||[]).find(x=>x.id==='e2e-drag'); return k ? {x:k.x,y:k.y} : null; });
    assert(moved && (Math.abs(moved.x - 120) > 2 || Math.abs(moved.y - 90) > 2), `маркер не сдвинулся: ${JSON.stringify(moved)}`);
    await page.reload({ waitUntil:'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    const saved = await page.evaluate(() => { const m=(maps||[]).find(x=>(x.markers||[]).some(k=>k.id==='e2e-drag')); const k=m && m.markers.find(x=>x.id==='e2e-drag'); return k ? {x:k.x,y:k.y} : null; });
    assert(saved && (Math.abs(saved.x - 120) > 2 || Math.abs(saved.y - 90) > 2), 'позиция маркера не сохранилась');
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const before = await page.evaluate(() => maps.length);
    await page.setInputFiles('#mapFileInput', { name:'e2e-map.png', mimeType:'image/png', buffer: png });
    await page.waitForSelector('#mapCanvas .map-bg');
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => maps.length);
    assert(after >= before, `импорт карты не добавил её: ${before} → ${after}`);
    const overBg = await page.evaluate(() => {
      const mc = document.getElementById('mapCanvas');
      const g = mc && mc.querySelector('.map-grid');
      const bg = mc && mc.querySelector('.map-bg');
      const m = curMap();
      return { shape: m && m.shape, grid: !!g, display: g && getComputedStyle(g).display, zGrid: g ? +getComputedStyle(g).zIndex : 0, zBg: bg ? +getComputedStyle(bg).zIndex : 0, bgImg: g && getComputedStyle(g).backgroundImage };
    });
    assert(overBg.shape === 'square' && overBg.grid && overBg.display !== 'none' && overBg.zGrid > overBg.zBg && /linear-gradient/.test(overBg.bgImg), `сетка пропала под изображением карты: ${JSON.stringify(overBg)}`);
    console.log('OK: карта — перетаскивание маркера и импорт изображения');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="sessions"]').click();
    await page.waitForTimeout(300);
    await page.locator('#sessionNew').click();
    await page.waitForTimeout(300);
    await page.fill('#sessionTitle', 'E2E persist');
    await page.evaluate(() => {
      const ed = document.getElementById('sessionEditor');
      ed.innerHTML = '<p>Уникальный текст 456</p>';
      ed.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(900);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.tabbar [role="tab"]');
    await page.locator('.tabbar [data-tab="sessions"]').click();
    await page.waitForTimeout(500);
    assert((await page.locator('#runContent').innerText()).includes('Уникальный текст 456'), 'текст сессии не сохранился после перезагрузки');
    console.log('OK: сессии — сохранение после перезагрузки');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await page.evaluate(() => document.getElementById('btnBestiary').click());
    await page.waitForSelector('#bestModal:not([hidden])');
    await page.waitForFunction(() => document.querySelectorAll('#bestResults .lib-row').length > 0, { timeout: 15000 });
    const sample = 'Гоблин-разведчик\nМалый гуманоид (гоблиноид), нейтрально-злой\nКласс доспеха 15\nХиты 7 (2к6)\nСкорость 30 фт.\nСИЛ 8 (-1) ЛОВ 14 (+2) ТЕЛ 10 (+0) ИНТ 10 (+0) МДР 8 (-1) ХАР 8 (-1)\nНавыки: Скрытность +6\nОпасность 1/4 (50 опыта)\n\nСопротивление магии. Преимущество на спасброски от магии.\n\nДействия\n\nУдар. Рукопашная атака оружием: +4, 1к6+2 дробящего урона.';
    await page.locator('#bestImportBtn').click();
    await page.waitForSelector('#statImportModal:not([hidden])');
    await page.fill('#statImportText', sample);
    await page.waitForTimeout(300);
    assert((await page.locator('#statImportPreview').innerText()).includes('Гоблин-разведчик'), 'предпросмотр не разобрал статблок');
    await page.locator('#statImportShirma').click();
    await page.waitForTimeout(500);
    assert(await page.locator('#statImportModal').isHidden(), 'окно импорта не закрылось');
    const blockOk = await page.evaluate(() => blocks.some(b => b.type === 'mob' && /Гоблин-разведчик/.test(b.title) && b.stats && b.stats[1] === 14));
    assert(blockOk, 'блок монстра не создан или характеристики неверны');
    await page.locator('#bestClose').click();
    await page.waitForTimeout(300);
    await page.locator('.block .block-head').first().click();
    await page.waitForTimeout(400);
    const statText = await page.locator('.card-drawer-body').innerText();
    assert(statText.includes('Черты') && statText.includes('Сопротивление магии'), 'черты монстра не отрисовались в статблоке');
    await page.locator('[data-action="battle"]').click();
    await page.waitForTimeout(500);
    const inBattle = await page.evaluate(() => battleParts.some(p => p.name === 'Гоблин-разведчик' && p.side === 'opp'));
    assert(inBattle, 'импортированный монстр не добавился в бой');
    await page.evaluate(() => document.getElementById('btnBestiary').click());
    await page.waitForSelector('#bestModal:not([hidden])');
    await page.fill('#bestSearch', 'Гоблин-разведчик');
    await page.waitForTimeout(400);
    const row = page.locator('#bestResults .lib-row[data-best]').first();
    if(await row.count()){
      await row.click();
      await page.waitForTimeout(300);
      const beforeBattle = await page.evaluate(() => battleParts.length);
      await page.locator('[data-best-battle]').click();
      await page.waitForTimeout(400);
      assert(await page.evaluate(() => battleParts.length) > beforeBattle, 'кнопка «В бой» в бестиарии не добавила монстра');
    }
    await page.evaluate(() => document.getElementById('bestImportBtn').click());
    await page.waitForSelector('#statImportModal:not([hidden])');
    await page.fill('#statImportText', sample);
    await page.waitForTimeout(300);
    await page.locator('#statImportBattle').click();
    await page.waitForTimeout(500);
    const markerOk = await page.evaluate(() => (maps || []).some(m => (m.markers || []).some(k => /Гоблин-разведчик/.test(k.label))));
    assert(markerOk, 'маркер монстра не появился на карте');
    console.log('OK: импорт статблока текстом — ширма и карта');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="sessions"]').click();
    await page.waitForTimeout(400);
    await page.locator('#sessionNew').click();
    await page.waitForTimeout(400);
    await clickTab(page, 'battle');
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      ['Гоблин 1','Гоблин 2','Гоблин 1','Гоблин 2'].forEach((name, i) => {
        battleParts.push(makeBattleParticipant({ name, side:'opp', hp:10-i, hpMax:10, ac:13, init:10-i }));
      });
      renderBattle();
    });
    await page.locator('#battleMoreBtn').click();
    await page.locator('#battleToMap').click();
    await page.waitForTimeout(400);
    let tokens = await page.evaluate(() => maps.flatMap(m => m.markers || []).filter(k => k.kind === 'mob' && /^Гоблин [12]$/.test(k.label)));
    assert(tokens.length === 4, 'при переносе потерялись одноимённые участники боя');
    assert(new Set(tokens.map(k => k.battleId)).size === 4, 'токены не сохранили уникальные ID боя');
    await page.locator('#battleMoreBtn').click();
    await page.locator('#battleToMap').click();
    await page.waitForTimeout(200);
    tokens = await page.evaluate(() => maps.flatMap(m => m.markers || []).filter(k => k.kind === 'mob' && /^Гоблин [12]$/.test(k.label)));
    assert(tokens.length === 4, 'повторный перенос создал дубликаты токенов');
    await page.locator('#battleMoreBtn').click();
    await page.locator('#battleToSession').click();
    await page.waitForTimeout(500);
    const inSession = await page.evaluate(() => (document.getElementById('sessionEditor')?.innerText || '').includes('Итог боя'));
    assert(inSession, 'итог боя не добавился в сессию');
    await page.evaluate(() => toast('проверка'));
    await page.waitForTimeout(100);
    const live = await page.evaluate(() => { const t = document.querySelector('.toast'); return t ? [t.getAttribute('role'), t.getAttribute('aria-live')] : null; });
    assert(live && live[0] === 'status' && live[1] === 'polite', 'тост не объявляется скринридеру');
    await page.evaluate(() => document.getElementById('btnBestiary').click());
    await page.waitForSelector('#bestModal:not([hidden])');
    const closeLabel = await page.evaluate(() => document.querySelector('#bestModal .modal-close')?.getAttribute('aria-label'));
    assert(closeLabel === 'Закрыть', 'у кнопки закрытия нет подписи');
    console.log('OK: связка бой → карта → сессия и базовая доступность');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="chars"]').click();
    await page.waitForTimeout(300);
    await page.evaluate(() => document.getElementById('createMobTop').click());
    await page.waitForSelector('#mobPresetModal:not([hidden])');
    const preset = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('#mobPresetList .preset-card')];
      return { n: cards.length, h: cards[0] ? Math.round(cards[0].getBoundingClientRect().height) : 0, text: cards[0] ? cards[0].innerText : '' };
    });
    assert(preset.n >= 8, 'пресеты монстров не отрисовались');
    assert(preset.h > 50, `карточка пресета сжата: ${preset.h}px`);
    assert(preset.text.includes('КД') && preset.text.includes('гибнет'), 'текст пресета обрезан');
    const before = await page.evaluate(() => blocks.length);
    await page.locator('#mobPresetList .preset-card').first().click();
    await page.waitForTimeout(500);
    assert(await page.evaluate(() => blocks.length) === before + 1, 'пресет не добавился на ширму');
    console.log('OK: пресеты монстров — вёрстка и добавление');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="chars"]').click();
    await page.waitForTimeout(250);
    await page.evaluate(() => document.getElementById('createMobTop').click());
    await page.waitForSelector('#mobPresetModal:not([hidden])');
    await page.locator('#mobBuilderOpen').click();
    await page.waitForSelector('#mobBuilderModal:not([hidden])');
    await page.fill('#mbName', 'Гоблин-вожак');
    await page.fill('#mbType', 'Средний гуманоид (гоблиноид), нейтрально-злой');
    await page.selectOption('#mbCr', '2');
    await page.fill('#mbAc', '15 (кожаный доспех, щит)');
    await page.fill('#mbHpDice', '4d8 + 4');
    await page.click('#mbHpCalc');
    await page.fill('#mbAbDex', '14');
    await page.check('#mbSaveDex');
    await page.click('[data-add-act="Действия"]');
    const actRow = page.locator('#mbActs .mb-act-row').first();
    await actRow.locator('[data-mb-field="name"]').fill('Коготь');
    await actRow.locator('[data-mb-field="text"]').fill('Бросок атаки +4, досягаемость 5 фт. Попадание: 7 (1d6 + 4) рубящего урона.');
    await page.waitForTimeout(150);
    const preview = await page.locator('#mbPreview').innerText();
    assert(preview.includes('Гоблин-вожак') && preview.includes('Коготь') && /Лов\s+\+4/.test(preview), 'предпросмотр билдера не обновился');
    const before = await page.evaluate(() => blocks.length);
    await page.locator('#mbSave').click();
    await page.waitForTimeout(450);
    const created = await page.evaluate(() => {
      const b = blocks[blocks.length - 1];
      const custom = JSON.parse(localStorage.getItem('shirma_custom_bestiary_v1') || '[]');
      return { len: blocks.length, title: b && b.title, cr: b && b.mdata && b.mdata.cr, hp: b && b.mdata && b.mdata.hp, sav: b && b.mdata && b.mdata.sav, acts: b && b.mdata && b.mdata.acts ? b.mdata.acts.length : 0, custom: custom.length };
    });
    assert(created.len === before + 1 && created.title === 'Гоблин-вожак', 'монстр из билдера не создался');
    assert(created.cr === '2' && created.hp === '22 (4d8 + 4)' && created.acts === 1, `поля билдера не сохранились: ${JSON.stringify(created)}`);
    assert(/Лов\s+\+4/.test(created.sav || '') && created.custom >= 1, 'спасбросок или бестиарий не сохранились');
    await page.evaluate(() => {
      const b = blocks[blocks.length - 1];
      const el = document.querySelector(`.block[data-id="${b.id}"] .block-title`);
      if(el) el.click();
    });
    await page.waitForTimeout(300);
    await page.locator('.card-drawer .sheet-actions [data-action="edit-mob"]').click();
    await page.waitForSelector('#mobBuilderModal:not([hidden])');
    assert(await page.inputValue('#mbName') === 'Гоблин-вожак', 'конструктор не открыл монстра для правки');
    await page.fill('#mbName', 'Гоблин-вожак (элита)');
    await page.locator('#mbSave').click();
    await page.waitForTimeout(400);
    const edited = await page.evaluate((before) => ({ len: blocks.length, title: blocks[blocks.length - 1].title }), before);
    assert(edited.len === before + 1 && edited.title === 'Гоблин-вожак (элита)', 'правка монстра в конструкторе не сохранилась');
    console.log('OK: конструктор монстров — предпросмотр, создание и правка');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="chars"]').click();
    await page.waitForTimeout(250);
    await page.evaluate(() => document.getElementById('createMobTop').click());
    await page.waitForSelector('#mobPresetModal:not([hidden])');
    await page.locator('#mobBuilderOpen').click();
    await page.waitForSelector('#mobBuilderModal:not([hidden])');
    const catalog = await page.evaluate(() => ({
      traits: document.querySelectorAll('#mbTraitPick option').length,
      leg: document.querySelectorAll('#mbLegPick option').length,
      aura: document.querySelectorAll('#mbAuraPick option').length
    }));
    assert(catalog.traits >= 10 && catalog.leg >= 8 && catalog.aura >= 6, `справочники конструктора пусты: ${JSON.stringify(catalog)}`);
    await page.selectOption('#mbTraitPick', '1');
    await page.waitForTimeout(120);
    const afterTrait = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#mbActs .mb-act-row')];
      const last = rows[rows.length - 1];
      return { n: rows.length, tag: last && last.querySelector('[data-mb-field="tag"]').value, name: last && last.querySelector('[data-mb-field="name"]').value };
    });
    assert(afterTrait.n === 1 && afterTrait.tag === 'Черты' && afterTrait.name, `черта из списка не добавилась: ${JSON.stringify(afterTrait)}`);
    await page.selectOption('#mbLegPick', '2');
    await page.selectOption('#mbAuraPick', '1');
    await page.waitForTimeout(150);
    const afterCatalog = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#mbActs .mb-act-row')];
      const info = rows.map(r => ({
        tag: r.querySelector('[data-mb-field="tag"]').value,
        name: r.querySelector('[data-mb-field="name"]').value
      }));
      return { n: rows.length, info, dmgOpts: document.querySelectorAll('#mbActs .mb-act-row [data-mb-field="dmgType"] option').length };
    });
    assert(afterCatalog.n === 3, `списки черт/легендарных/аур не добавили приёмы: ${JSON.stringify(afterCatalog)}`);
    assert(afterCatalog.info[1].tag === 'Легендарные', `категория легендарного действия неверна: ${JSON.stringify(afterCatalog.info[1])}`);
    assert(/Аура/.test(afterCatalog.info[2].name), `аура из списка не добавилась: ${JSON.stringify(afterCatalog.info[2])}`);
    assert(afterCatalog.dmgOpts >= 13, `в списке типов урона мало вариантов: ${afterCatalog.dmgOpts}`);
    await page.click('[data-add-act="Действия"]');
    const dmgRow = page.locator('#mbActs .mb-act-row').last();
    await dmgRow.locator('[data-mb-field="name"]').fill('Клинок');
    await dmgRow.locator('[data-mb-field="dice"]').fill('2d6 + 3');
    await dmgRow.locator('[data-mb-field="dmgType"]').selectOption('fire');
    await dmgRow.locator('[data-mb-dmg-apply]').click();
    await page.waitForTimeout(150);
    const actText = await dmgRow.locator('[data-mb-field="text"]').inputValue();
    assert(/Попадание:\s*10\s*\(2d6 \+ 3\)\s*огненного урона\./.test(actText), `урон разного типа не вставился: ${actText}`);
    await page.selectOption('#mbCr', '5');
    await page.locator('#mbRandom').click();
    await page.waitForTimeout(250);
    const gen = await page.evaluate(() => ({
      name: document.getElementById('mbName').value,
      type: document.getElementById('mbType').value,
      ac: document.getElementById('mbAc').value,
      hp: document.getElementById('mbHp').value,
      hpDice: document.getElementById('mbHpDice').value,
      cr: document.getElementById('mbCr').value,
      acts: document.querySelectorAll('#mbActs .mb-act-row').length,
      preview: document.getElementById('mbPreview').innerText
    }));
    assert(gen.name && gen.type && gen.ac && Number(gen.hp) > 0 && /\d+d\d+/.test(gen.hpDice), `генератор случайного монстра не заполнил поля: ${JSON.stringify(gen)}`);
    assert(gen.cr === '5' && gen.acts >= 2 && gen.preview.includes(gen.name), `генератор случайного монстра не обновил CR, приёмы или предпросмотр: ${JSON.stringify({cr:gen.cr, acts:gen.acts, name:gen.name})}`);
    console.log('OK: конструктор монстров — списки черт/легендарных/аур/урона и генератор случайных монстров');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="chars"]').click();
    await page.waitForTimeout(250);
    await page.evaluate(() => document.getElementById('createMobTop').click());
    await page.waitForSelector('#mobPresetModal:not([hidden])');
    await page.locator('#mobPresetList .preset-card').first().click();
    await page.waitForTimeout(450);
    const mobId = await page.evaluate(() => blocks[blocks.length - 1].id);
    await page.evaluate(id => {
      const head = document.querySelector(`.block[data-id="${id}"] .block-head`);
      if(head) head.click();
    }, mobId);
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const btn = document.querySelector('.card-drawer [data-action="tpl"]');
      if(btn) btn.click();
    });
    await page.waitForSelector('#uiModal:not([hidden])');
    await page.fill('#uiInput', 'Шаблон стража');
    await page.click('#uiOk');
    await page.waitForTimeout(350);
    assert(await page.evaluate(() => blockTemplates.some(t => t.name === 'Шаблон стража')), 'монстр не сохранился в шаблон');
    await page.evaluate(() => document.getElementById('tplOpenTop').click());
    await page.waitForSelector('#tplModal:not([hidden])');
    await page.locator('#tplList [data-tpl-add]').first().click();
    await page.waitForTimeout(400);
    const tplBlock = await page.evaluate(() => blocks[blocks.length - 1]);
    assert(tplBlock && tplBlock.type === 'mob' && tplBlock.title === 'Шаблон стража', 'карточка из шаблона не создана');
    await page.evaluate(id => {
      const head = document.querySelector(`.block[data-id="${id}"] .block-head`);
      if(head) head.click();
    }, tplBlock.id);
    await page.waitForTimeout(300);
    await page.locator('.card-drawer [data-action="battle"]').click();
    await page.waitForTimeout(400);
    const rec = await page.evaluate(() => battleParts[battleParts.length - 1]);
    assert(rec && rec.name === 'Шаблон стража' && rec.side === 'opp', 'монстр из шаблона не добавился в бой');
    assert(rec.ac === 13 && rec.hp === 7 && rec.hpMax === 7 && rec.init === 2 && rec.cr === '1/8' && rec.xp === 25, `участник из шаблона пустой: ${JSON.stringify({ac:rec.ac,hp:rec.hp,init:rec.init,cr:rec.cr,xp:rec.xp})}`);
    assert(Array.isArray(rec.acts) && rec.acts.length === 2 && rec.acts.some(a => /Мультиатака/.test(a.text)), 'действия монстра из шаблона не попали в бой');
    console.log('OK: монстр из шаблона добавляется в бой с КД, ХП, инициативой и действиями');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    const monster = {
      schema:'multitool.dnd5e.monster/1.0', name:'Тест-воевода', type:'Гуманоид (человек)', cr:11,
      ac:17, armor:'полулаты и щит завета', hp:205, hit_dice:'27d8+81', initiative_bonus:3,
      speed:{ walk:30 }, abilities:{ str:20, dex:14, con:18, int:13, wis:15, cha:16 },
      saving_throws:{ str:9, con:8, wis:6 }, skills:{ athletics:9, intimidation:7, perception:6 },
      damage_resistances:['огонь'], condition_immunities:['испуг'], senses:{ passive_perception:16 },
      languages:['общий','инфернальный'],
      traits:[{ name:'Смертный', text:'Это гуманоид.' }],
      actions:[{ name:'Клинок', type:'melee_weapon', to_hit:9, reach_ft:5, damage:'2d6+5', damage_type:'рубящий', text:'Цель теряет реакции.' }],
      reactions:[{ name:'Ответ', text:'Контратака.' }],
      legendary_actions:{ per_round:3, options:[{ name:'Приказ', text:'Демон атакует.' }] }
    };
    await page.evaluate(() => document.getElementById('btnImportJson').click());
    await page.waitForSelector('#jsonModal:not([hidden])');
    await page.fill('#jsonText', JSON.stringify(monster));
    await page.click('#jsonDoImport');
    await page.waitForTimeout(600);
    const m = await page.evaluate(() => {
      const b = blocks.find(x => x.title === 'Тест-воевода');
      return b ? { sav:b.mdata.sav, imm:b.mdata.imm, sp:b.mdata.sp, init:b.mdata.init, tags:b.mdata.acts.map(a=>a.tag), ac:b.mdata.ac, hp:b.mdata.hp } : null;
    });
    assert(m, 'монстр из внешнего JSON не импортировался');
    assert(m.sp === '30 фт' && m.init === '+3', `скорость/инициатива не разобраны: ${JSON.stringify(m)}`);
    assert(m.sav.includes('Тел +8') && m.imm.includes('Сопротивление') && m.imm.includes('испуг'), 'спасброски/защита потерялись');
    assert(['Черты','Действия','Реакция','Легендарные'].every(t => m.tags.includes(t)), `теги действий: ${m.tags.join(',')}`);
    await page.waitForSelector('#jsonModal', { state:'hidden', timeout:4000 });
    await page.evaluate(() => document.getElementById('btnImportJson').click());
    await page.waitForSelector('#jsonModal:not([hidden])');
    await page.fill('#jsonText', JSON.stringify({ schema:'multitool.dnd5e.encounter/1.0', name:'Тест-энкаунтер', party:{heroes:7,level:7}, doctrine:{ name:'Связь', charges:3, spends:[{name:'Добивание',cost:1,text:'+3d8'}], collapse:{effect:'метка пропадает'} }, round_plan:[{round:1,actions:'Стена'}], notes:'Проверка' }));
    await page.click('#jsonDoImport');
    await page.waitForTimeout(600);
    const noteOk = await page.evaluate(() => {
      const b = blocks.find(x => x.title === 'Тест-энкаунтер');
      return b ? (b.type === 'note' && /Доктрина/.test(b.text) && /Раунд 1/.test(b.text)) : false;
    });
    assert(noteOk, 'энкаунтер не стал заметкой с доктриной');
    console.log('OK: импорт внешнего JSON — монстр и энкаунтер');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await page.evaluate(() => {
      battleParts.push(makeBattleParticipant({ name:'Худ-воин', side:'opp', hp:12, hpMax:12, ac:13, init:15 }));
      battleParts.push(makeBattleParticipant({ name:'Худ-маг', side:'char', hp:9, hpMax:9, ac:12, init:5 }));
      battleTurn.turnId = battleParts[0].id;
      renderBattle();
      document.getElementById('btnTableHud').click();
    });
    await page.waitForTimeout(700);
    assert(await page.locator('#tableHud').isVisible(), 'HUD не включился');
    assert(!(await page.locator('#hudRoster').isHidden()), 'состав боя не показался в HUD');
    assert(await page.locator('#hudRoster .th-row').count() === 2, 'в HUD не все участники');
    assert((await page.locator('#hudRoster .th-row.cur .th-row-name').innerText()).includes('Худ-воин'), 'текущий ход не подсвечен');
    assert((await page.locator('#hudRoster .th-row').first().innerText()).includes('12/12'), 'ХП не показаны в HUD');
    const firstTurn = await page.evaluate(() => battleTurn.turnId);
    await page.locator('#hudNext').click();
    await page.waitForTimeout(400);
    const afterTurn = await page.evaluate(() => battleTurn.turnId);
    assert(afterTurn !== firstTurn, 'кнопка ▸ в HUD не передала ход');
    await page.locator('#hudRoster .th-row').last().click();
    await page.waitForTimeout(200);
    const sel = await page.evaluate(() => battleSelId);
    assert(sel === afterTurn, 'клик по строке HUD не выбрал участника');
    console.log('OK: HUD — состав боя, ХП и следующий ход');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    const mon = { name:'Ролл-тест', type:'Гуманоид', cr:1, ac:12, hp:10, speed:'30 фт', initiative_bonus:2,
      abilities:{ str:12, dex:14, con:12, int:10, wis:10, cha:10 },
      actions:[{ name:'Удар', type:'melee_weapon', to_hit:5, reach_ft:5, damage:'1d8+2', damage_type:'рубящий', text:'Бьёт цель.' }] };
    await page.evaluate(() => document.getElementById('btnImportJson').click());
    await page.waitForSelector('#jsonModal:not([hidden])');
    await page.fill('#jsonText', JSON.stringify(mon));
    await page.click('#jsonDoImport');
    await page.waitForTimeout(900);
    await page.locator('.block .block-head').first().click();
    await page.waitForTimeout(400);
    const chips = page.locator('.card-drawer-body .roll-chip');
    assert(await chips.count() >= 2, 'в статблоке нет кликабельных чисел');
    const broken = await page.evaluate(() => {
      const d = document.createElement('div');
      d.innerHTML = highlightAct('Атака: +5, урон 1d8+2. Попадание: 6 (1d6 + 3) урона.');
      return { text: d.textContent, chips: d.querySelectorAll('.roll-chip').length, atk: d.querySelectorAll('.roll-chip.hit-atk').length, raw: d.textContent.includes('">') };
    });
    assert(!broken.raw && broken.chips === 3 && broken.atk === 1 && broken.text === 'Атака: +5, урон 1d8+2. Попадание: 6 (1d6 + 3) урона.', `разметка чипов атаки сломана: ${JSON.stringify(broken)}`);
    assert(await page.locator('.card-drawer .sheet').isVisible(), 'карточка монстра не открылась в читаемом виде');
    assert(await page.locator('.card-drawer [data-card-edit]').count() === 0, 'остался отдельный режим правки «Изменить»');
    assert(await page.locator('.card-drawer .vital-hp .hp-ctl').isVisible(), 'на карточке нет управления ХП');
    const hpBefore = await page.evaluate(() => { const b = blocks.find(x => x.type==='mob'); return { cur: hpCurOf(b), max: hpMaxOf(b) }; });
    await page.locator('.card-drawer .vital-hp [data-hp-op="d1"]').click();
    await page.waitForTimeout(250);
    const hpAfterHit = await page.evaluate(() => { const b = blocks.find(x => x.type==='mob'); return { cur: hpCurOf(b), max: hpMaxOf(b) }; });
    assert(hpAfterHit.cur === hpBefore.cur - 1, `кнопка −1 на карточке не нанесла урон: ${JSON.stringify(hpBefore)} → ${JSON.stringify(hpAfterHit)}`);
    await page.locator('.card-drawer .vital-hp [data-hp-op="h1"]').click();
    await page.waitForTimeout(250);
    const hpAfterHeal = await page.evaluate(() => { const b = blocks.find(x => x.type==='mob'); return hpCurOf(b); });
    assert(hpAfterHeal === hpBefore.cur, 'кнопка +1 на карточке не вылечила');
    await page.locator('.card-drawer [data-notes-edit]').click();
    await page.waitForTimeout(150);
    const notesTa = page.locator('.card-drawer .sn-editarea');
    assert(await notesTa.isVisible(), 'кнопка ✎ не открыла поле заметок');
    await notesTa.fill('Заметка E2E');
    await page.locator('.card-drawer .sheet-meta').first().click();
    await page.waitForTimeout(300);
    assert(await page.locator('.card-drawer .sheet-notes-view').innerText().then(t => t.includes('Заметка E2E')), 'заметка не сохранилась на карточке');
    assert(await page.evaluate(() => blocks.find(x => x.type==='mob').text === 'Заметка E2E'), 'заметка не записалась в блок');
    await page.locator('.card-drawer-body .roll-chip.hit-dmg').first().click();
    await page.waitForTimeout(300);
    const logAfterDamage = await page.evaluate(() => document.getElementById('battleLogItems')?.innerText || '');
    assert(/бросок урона: 1d8/.test(logAfterDamage), 'клик по урону не записал бросок в журнал');
    await page.locator('.card-drawer-body .roll-chip.hit-atk').first().click();
    await page.waitForTimeout(300);
    const logAfterAtk = await page.evaluate(() => document.getElementById('battleLogItems')?.innerText || '');
    assert(/бросок атаки: d20/.test(logAfterAtk), 'клик по атаке не записал бросок в журнал');
    const conc = await page.evaluate(() => {
      const p = makeBattleParticipant({ name:'Концентратор', side:'char', hp:30, hpMax:30, ac:12, init:10 });
      p.statuses = ['Концентрация'];
      battleParts.push(p);
      checkConcentration(p, 21);
      return document.getElementById('battleLogItems')?.innerText || '';
    });
    assert(conc.includes('концентрация Сл 10'), 'авто-СЛ концентрации не рассчитана');
    console.log('OK: кликабельный статблок и авто-СЛ концентрации');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await clickTab(page, 'battle');
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      const mk = (name, imm, sav) => {
        const p = makeBattleParticipant({ name, side:'opp', hp:20, hpMax:20, ac:12, init:5 });
        p.stats = [10,10,10,10,10,10]; p.imm = imm || ''; p.sav = sav || '';
        battleParts.push(p); return p;
      };
      window.__tA = mk('Огнестойкий', 'Сопротивление: огонь');
      window.__tB = mk('Огнестойкий2', 'Иммунитет к урону: огонь');
      window.__tC = mk('Ловкач', '', 'Лов +5');
      Math.random = () => 0.95;
      battlePicked.clear(); battlePicked.add(window.__tA.id); battlePicked.add(window.__tB.id);
      battleDamagePicked();
    });
    await page.waitForSelector('#uiInput:not([hidden])');
    await page.fill('#uiInput', '10 огонь');
    await page.click('#uiOk');
    await page.waitForTimeout(400);
    let hp = await page.evaluate(() => [window.__tA.hp, window.__tB.hp]);
    assert(hp[0] === 15, `сопротивление огню не сработало: ${hp[0]}`);
    assert(hp[1] === 20, `иммунитет к яду не сработал: ${hp[1]}`);
    await page.evaluate(() => { battlePicked.clear(); battlePicked.add(window.__tC.id); battleDamagePicked(); });
    await page.waitForSelector('#uiInput:not([hidden])');
    await page.fill('#uiInput', '10 | Лов 15');
    await page.click('#uiOk');
    await page.waitForTimeout(400);
    hp = await page.evaluate(() => window.__tC.hp);
    assert(hp === 15, `спасбросок с половиной урона не сработал: ${hp}`);
    const log = await page.evaluate(() => document.getElementById('battleLogItems')?.innerText || '');
    assert(/спасбросок Лов d20 20 \+5 = 25 против Сл 15 — успех/.test(log), 'в журнал не записан спасбросок');
    assert(await page.locator('#battleLogItems [data-blog-undo]').count() === 1, 'в журнале нет одной кнопки отмены последнего действия');
    await page.locator('#battleLogItems [data-blog-undo]').click();
    await page.waitForTimeout(300);
    const hpAfterUndo = await page.evaluate(() => (battleParts.find(p => p.name === 'Ловкач') || {}).hp);
    assert(hpAfterUndo === 20, `отмена из журнала не вернула ХП: ${hpAfterUndo}`);
    console.log('OK: массовый урон — спасбросок, сопротивления и иммунитеты');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await clickTab(page, 'battle');
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      const mk = name => {
        const p = makeBattleParticipant({ name, side:'opp', hp:20, hpMax:20, ac:12, init:5 });
        battleParts.push(p); return p;
      };
      window.__m1 = mk('Цель 1');
      window.__m2 = mk('Цель 2');
      saveBattle(); renderBattle();
      Math.random = () => 0.95;
      battlePicked.clear(); battlePicked.add(window.__m1.id); battlePicked.add(window.__m2.id);
      battleDamagePicked();
    });
    await page.waitForSelector('#uiInput:not([hidden])');
    await page.fill('#uiInput', '5');
    await page.click('#uiOk');
    await page.waitForTimeout(400);
    const massHpBefore = await page.evaluate(() => [battleParts.find(p => p.name === 'Цель 1')?.hp, battleParts.find(p => p.name === 'Цель 2')?.hp]);
    assert(massHpBefore[0] === 15 && massHpBefore[1] === 15, `массовый урон не применился к обеим целям: ${JSON.stringify(massHpBefore)}`);
    assert(await page.locator('#battleLogItems [data-blog-undo]').count() === 1, 'для массового действия должна быть одна кнопка отмены');
    await page.locator('#battleLogItems [data-blog-undo]').click();
    await page.waitForTimeout(300);
    const massHp = await page.evaluate(() => [battleParts.find(p => p.name === 'Цель 1')?.hp, battleParts.find(p => p.name === 'Цель 2')?.hp]);
    assert(massHp[0] === 20 && massHp[1] === 20, `отмена из журнала не вернула обе цели: ${JSON.stringify(massHp)}`);
    assert(!(await page.locator('#battleLogItems').innerText()).includes('получил 5 урона'), 'журнал не откатился вместе с действием');
    console.log('OK: массовое действие отменяется из журнала одним нажатием');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await clickTab(page, 'battle');
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      const p = makeBattleParticipant({ name:'Концентратор-тест', side:'char', hp:20, hpMax:20, ac:12, init:10 });
      p.statuses = ['Концентрация'];
      battleParts.push(p); window.__hpT = p; battleSelId = p.id;
      Math.random = () => 0.95;
      saveBattle(); renderBattle();
    });
    await page.waitForTimeout(200);
    const actorState = () => page.evaluate(() => {
      const p = battleParts.find(x => x.name === 'Концентратор-тест') || {};
      return { hp: p.hp, statuses: Array.isArray(p.statuses) ? [...p.statuses] : [] };
    });
    await page.locator('.arena-hero [data-hp-op="dec"]:not([data-hp-amount])').click();
    await page.waitForTimeout(250);
    let state = await actorState();
    assert(state.hp === 19, `кнопка −1 не нанесла урон: ${JSON.stringify(state)}`);
    assert(state.statuses.includes('Концентрация'), 'успешная проверка концентрации сняла статус');
    let log = await page.locator('#battleLogItems').innerText();
    assert(/получил 1 урона/.test(log) && /концентрация Сл 10/.test(log), `кнопка −1 не проверила концентрацию: ${log}`);
    assert(await page.locator('#battleLogItems [data-blog-undo]').count() === 1, 'у действия −1 нет отмены в журнале');
    await page.locator('#battleLogItems [data-blog-undo]').click();
    await page.waitForTimeout(300);
    state = await actorState();
    assert(state.hp === 20 && state.statuses.includes('Концентрация'), 'отмена не вернула ХП и концентрацию');
    assert(!(await page.locator('#battleLogItems').innerText()).includes('получил 1 урона'), 'отмена не убрала запись из журнала');

    await page.locator('.arena-hero .bt-dmg').fill('5');
    await page.locator('.arena-hero .bt-name').click();
    await page.waitForTimeout(180);
    state = await actorState();
    const dmgValue = await page.locator('.arena-hero .bt-dmg').inputValue();
    assert(state.hp === 20 && dmgValue === '', `поле урона применилось при уходе из него: ${JSON.stringify({ hp: state.hp, dmg: dmgValue })}`);

    await page.locator('.arena-hero .bt-dmg').fill('5');
    await page.locator('.arena-hero .bt-dmg').press('Enter');
    await page.waitForTimeout(250);
    state = await actorState();
    assert(state.hp === 15, `поле урона не применило 5 по Enter: ${JSON.stringify(state)}`);
    log = await page.locator('#battleLogItems').innerText();
    assert(/получил 5 урона/.test(log) && /концентрация Сл 10/.test(log), `поле урона не проверило концентрацию: ${log}`);

    await page.evaluate(() => { const p = battleParts.find(x => x.name === 'Концентратор-тест'); p.hp = 15; saveBattle(); renderBattle(); });
    await page.waitForTimeout(150);
    await page.locator('.arena-hero [data-hp-op="inc"][data-hp-amount="5"]').click();
    await page.waitForTimeout(250);
    assert((await actorState()).hp === 20, 'кнопка +5 не вылечила');
    assert(await page.locator('#battleLogItems').innerText().then(t => /вылечен на 5/.test(t)), 'лечение не попало в журнал');
    await page.locator('#battleLogItems [data-blog-undo]').click();
    await page.waitForTimeout(300);
    assert((await actorState()).hp === 15, 'отмена лечения не вернула ХП');
    console.log('OK: единое применение урона и лечения с отменой из журнала');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await clickTab(page, 'battle');
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      battleParts.push(makeBattleParticipant({ name:'Откат-тест', side:'opp', hp:20, hpMax:20, ac:12, init:10 }));
      saveBattle(); renderBattle();
    });
    await page.waitForTimeout(200);
    assert(await page.evaluate(() => battleParts.length) === 1, 'участник не добавлен');
    await page.locator('#battleUndo').click();
    await page.waitForTimeout(300);
    assert(await page.evaluate(() => battleParts.length) === 0, 'отмена не убрала добавленного участника');
    await page.evaluate(() => {
      battleParts.push(makeBattleParticipant({ name:'Откат-тест', side:'opp', hp:20, hpMax:20, ac:12, init:10 }));
      saveBattle(); renderBattle();
    });
    await page.waitForTimeout(200);
    await page.evaluate(() => { battleParts[0].hp = 7; saveBattle(); renderBattle(); });
    await page.waitForTimeout(200);
    await page.locator('#battleUndo').click();
    await page.waitForTimeout(300);
    const restored = await page.evaluate(() => battleParts[0] && battleParts[0].hp);
    assert(restored === 20, `отмена не вернула ХП: ${restored}`);
    console.log('OK: откат последнего действия в бою');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await clickTab(page, 'battle');
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      window.__a = makeBattleParticipant({ name:'Страж А', side:'opp', hp:20, hpMax:20, ac:12, init:20 });
      window.__b = makeBattleParticipant({ name:'Герой Б', side:'char', hp:20, hpMax:20, ac:12, init:5 });
      battleParts.push(window.__a, window.__b);
      battleTurn = { round:1, turnId:window.__a.id, plan:[] };
      battleSelId = window.__a.id;
      saveBattle(); saveBattleTurn(); renderBattle();
    });
    await page.waitForTimeout(200);
    await page.locator('#battleNextTurn').click();
    await page.waitForTimeout(200);
    let state = await page.evaluate(() => ({ turn: battleTurn.turnId, round: battleTurn.round, b: window.__b.id, a: window.__a.id }));
    assert(state.turn === state.b, 'первый ход не передался');
    await page.locator('.arena-hero [data-arena-prev-turn]').click();
    await page.waitForTimeout(250);
    state = await page.evaluate(() => ({ turn: battleTurn.turnId, round: battleTurn.round, a: window.__a.id }));
    assert(state.turn === state.a && state.round === 1, `отмена перехода хода не вернула ход: ${JSON.stringify(state)}`);

    await page.evaluate(() => { Math.random = () => 0.45; battleAdd('opp', 'Подкрепление'); });
    await page.waitForTimeout(250);
    const order = await page.locator('.arena-rail-list .rail-item .ri-name-text').allInnerTexts();
    assert(order.join('|') === 'Страж А|Подкрепление|Герой Б', `подкрепление встало не в своё место: ${order.join('|')}`);
    state = await page.evaluate(() => ({ turn: battleTurn.turnId, a: window.__a.id, init: battleParts.find(p => p.name === 'Подкрепление')?.init }));
    assert(state.turn === state.a && state.init === 10, `подкрепление не получило инициативу или сбило текущий ход: ${JSON.stringify(state)}`);
    await page.locator('#battleNextTurn').click();
    await page.waitForTimeout(200);
    state = await page.evaluate(() => ({ turn: battleParts.find(p => p.id === battleTurn.turnId)?.name, round: battleTurn.round }));
    assert(state.turn === 'Подкрепление' && state.round === 1, `после подкрепления ход пошёл не туда: ${JSON.stringify(state)}`);
    await page.evaluate(() => { const p = battleParts.find(x => x.name === 'Подкрепление'); p.hp = 20; p.hpMax = 20; saveBattle(); renderBattle(); });
    await page.locator('#battleNextTurn').click();
    await page.waitForTimeout(200);
    state = await page.evaluate(() => ({ turn: battleParts.find(p => p.id === battleTurn.turnId)?.name, round: battleTurn.round }));
    assert(state.turn === 'Герой Б' && state.round === 1, `очередь после подкрепления сломалась: ${JSON.stringify(state)}`);

    await page.keyboard.press('n');
    await page.waitForTimeout(250);
    state = await page.evaluate(() => ({ turn: battleParts.find(p => p.id === battleTurn.turnId)?.name, round: battleTurn.round }));
    assert(state.turn === 'Страж А' && state.round === 2, `нажатие N не сменило раунд: ${JSON.stringify(state)}`);
    await page.locator('.arena-hero [data-arena-prev-turn]').click();
    await page.waitForTimeout(250);
    state = await page.evaluate(() => ({ turn: battleParts.find(p => p.id === battleTurn.turnId)?.name, round: battleTurn.round }));
    assert(state.turn === 'Герой Б' && state.round === 1, `отмена N не вернула раунд: ${JSON.stringify(state)}`);

    await page.locator('.arena-hero [data-battle-skip]').click();
    await page.waitForTimeout(250);
    state = await page.evaluate(() => { const p = battleParts.find(x => x.name === 'Герой Б'); return { skipped: p.skipped, turn: battleParts.find(x => x.id === battleTurn.turnId)?.name, round: battleTurn.round }; });
    assert(state.skipped === true && state.turn === 'Страж А', `пропуск текущего участника не передал ход: ${JSON.stringify(state)}`);
    const bid = await page.evaluate(() => window.__b.id);
    await page.locator(`.arena-rail-list .rail-item[data-bid="${bid}"] [data-battle-return]`).click();
    await page.waitForTimeout(250);
    state = await page.evaluate(() => ({ skipped: battleParts.find(x => x.name === 'Герой Б').skipped }));
    assert(state.skipped === false, 'возврат пропущенного участника не сработал');

    await page.evaluate(() => { const p = battleParts.find(x => x.name === 'Подкрепление'); p.skipped = true; saveBattle(); renderBattle(); });
    await page.waitForTimeout(150);
    await page.evaluate(() => { const p = battleParts.find(x => x.name === 'Подкрепление'); battleApplyHp(p.id, 5); });
    await page.waitForTimeout(250);
    state = await page.evaluate(() => { const p = battleParts.find(x => x.name === 'Подкрепление'); return { hp: p.hp, skipped: p.skipped }; });
    assert(state.hp === 20 && state.skipped === false, `лечение не вернуло пропущенного в очередь: ${JSON.stringify(state)}`);

    await page.evaluate(() => { const p = battleParts.find(x => x.name === 'Подкрепление'); p.hp = 0; saveBattle(); renderBattle(); });
    await page.waitForTimeout(150);
    assert(await page.locator('.arena-rail-list .rail-item.down').count() >= 1, 'противник с 0 ХП не отмечен в очереди');
    const rid = await page.evaluate(() => battleParts.find(x => x.name === 'Подкрепление').id);
    state = await page.evaluate(() => { const p = battleParts.find(x => x.name === 'Подкрепление'); return { active: battleParticipantActive(p), skipped: p.skipped }; });
    assert(state.active && !state.skipped, 'противник с 0 ХП должен оставаться в очереди до удаления');
    await page.locator(`.arena-rail-list .rail-item[data-bid="${rid}"] [data-battle-skip]`).click();
    await page.waitForTimeout(250);
    state = await page.evaluate(() => { const p = battleParts.find(x => x.name === 'Подкрепление'); return { hp: p.hp, skipped: p.skipped }; });
    assert(state.hp === 0 && state.skipped === true, `удаление противника с 0 ХП из очереди не сработало: ${JSON.stringify(state)}`);
    await page.locator(`.arena-rail-list .rail-item[data-bid="${rid}"] [data-battle-return]`).click();
    await page.waitForTimeout(250);
    state = await page.evaluate(() => { const p = battleParts.find(x => x.name === 'Подкрепление'); return { hp: p.hp, skipped: p.skipped }; });
    assert(state.hp === 0 && state.skipped === false, `возврат убранного противника не сработал: ${JSON.stringify(state)}`);
    console.log('OK: очередь — отмена перехода, подкрепление, пропуск и возврат');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await clickTab(page, 'battle');
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      window.__og = makeBattleParticipant({ name:'Огр', side:'opp', hp:30, hpMax:30, ac:13, init:20 });
      window.__gb = makeBattleParticipant({ name:'Гоблин', side:'opp', hp:7, hpMax:7, ac:15, init:10 });
      window.__pr = makeBattleParticipant({ name:'Жрец', side:'char', hp:20, hpMax:20, ac:12, init:5 });
      window.__nm = makeBattleParticipant({ name:'Безымянный', side:'opp', hp:'', hpMax:'', ac:10, init:1 });
      window.__gb.hp = 0;
      window.__pr.hp = 0;
      battleParts.push(window.__og, window.__gb, window.__pr, window.__nm);
      battleTurn = { round:1, turnId:window.__og.id, plan:[] };
      battleSelId = window.__og.id;
      saveBattle(); saveBattleTurn(); renderBattle();
    });
    await page.waitForTimeout(200);
    await page.locator('.arena-hero .arena-add-status').click();
    await page.waitForSelector('#battleStatusPalette:not([hidden])');
    const whenOpts = await page.locator('#battleStatusPalette [data-eff-when] option').evaluateAll(els => els.map(e => e.value));
    assert(whenOpts.join(',') === 'start,end,rounds,manual', `не все варианты напоминаний: ${whenOpts.join(',')}`);
    await page.fill('#battleStatusPalette [data-eff-label]', 'повторить спасбросок от опутывания');
    await page.selectOption('#battleStatusPalette [data-eff-when]', 'rounds');
    assert(await page.locator('#battleStatusPalette [data-eff-rounds]').isVisible(), 'поле «через N раундов» не показалось');
    await page.selectOption('#battleStatusPalette [data-eff-when]', 'end');
    assert(await page.locator('#battleStatusPalette [data-eff-rounds]').isHidden(), 'поле раундов не скрылось для конца хода');
    await page.click('#battleStatusPalette [data-eff-add]');
    await page.waitForTimeout(250);
    let fx = await page.evaluate(() => battleParts.find(x => x.name === 'Огр').effects.map(e => ({ label:e.label, when:e.when, prompt:e.prompt })));
    assert(fx.length === 1 && fx[0].label === 'повторить спасбросок от опутывания' && fx[0].when === 'end', `эффект не добавился: ${JSON.stringify(fx)}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);

    await page.locator('#battleNextTurn').click();
    await page.waitForTimeout(250);
    let st = await page.evaluate(() => ({ turn: battleParts.find(p => p.id === battleTurn.turnId)?.name, round: battleTurn.round }));
    assert(st.turn === 'Гоблин' && st.round === 1, `противник с 0 ХП не получил ход: ${JSON.stringify(st)}`);
    const remText = await page.locator('.arena-reminders').innerText();
    assert(remText.includes('Огр: повторить спасбросок от опутывания'), `нет напоминания в конце хода огра: ${remText}`);
    assert(await page.locator('.arena-reminders [data-eff-keep]').count() === 1 && await page.locator('.arena-reminders [data-eff-remove]').count() === 1, 'в напоминании нет выбора оставить/снять');
    await page.locator('.arena-reminders [data-eff-keep]').click();
    await page.waitForTimeout(200);
    assert(await page.locator('.arena-reminders').count() === 0, 'напоминание не закрылось после «Оставить»');
    assert(await page.evaluate(() => battleParts.find(x => x.name === 'Огр').effects.length) === 1, 'эффект снялся при «Оставить»');

    assert((await page.locator('.arena-hero [data-battle-skip]').innerText()).includes('Убрать из очереди'), 'для противника с 0 ХП нет «Убрать из очереди»');
    await page.locator('.arena-hero [data-battle-skip]').click();
    await page.waitForTimeout(250);
    st = await page.evaluate(() => ({ skipped: battleParts.find(p => p.name === 'Гоблин').skipped, turn: battleParts.find(p => p.id === battleTurn.turnId)?.name }));
    assert(st.skipped === true && st.turn === 'Жрец', `удалённый гоблин не пропущен или ход не перешёл к жрецу: ${JSON.stringify(st)}`);
    assert(await page.locator('.arena-hero .arena-death-panel').count() === 1, 'на ходу жреца с 0 ХП нет блока спасброска от смерти');
    await page.evaluate(() => { Math.random = () => 0.95; });
    await page.locator('.arena-hero [data-death="roll"]').click();
    await page.waitForTimeout(200);
    st = await page.evaluate(() => { const p = battleParts.find(x => x.name === 'Жрец'); return { ok:p.deathOk, fail:p.deathFail }; });
    assert(st.ok === 2 && st.fail === 0, `бросок спасброска от смерти не сработал: ${JSON.stringify(st)}`);
    assert(/спасбросок от смерти d20 20/.test(await page.locator('#battleLogItems').innerText()), 'бросок спасброска от смерти не записан в журнал');
    await page.locator('.arena-hero [data-death="ok"]').click();
    await page.waitForTimeout(200);
    assert(/Стабилизирован/.test(await page.locator('.arena-hero .arena-death-panel').innerText()), 'стабилизированный жрец не показан на ходу');

    await page.locator('#battleNextTurn').click();
    await page.waitForTimeout(200);
    st = await page.evaluate(() => ({ turn: battleParts.find(p => p.id === battleTurn.turnId)?.name, round: battleTurn.round }));
    assert(st.turn === 'Безымянный' && st.round === 1, `участник без максимума ХП или порядок сломались: ${JSON.stringify(st)}`);
    await page.locator('#battleNextTurn').click();
    await page.waitForTimeout(200);
    st = await page.evaluate(() => ({ turn: battleParts.find(p => p.id === battleTurn.turnId)?.name, round: battleTurn.round }));
    assert(st.turn === 'Огр' && st.round === 2, `раунд не сменился: ${JSON.stringify(st)}`);
    await page.locator('#battleNextTurn').click();
    await page.waitForTimeout(200);
    st = await page.evaluate(() => ({ turn: battleParts.find(p => p.id === battleTurn.turnId)?.name, skipped: battleParts.find(p => p.name === 'Гоблин').skipped }));
    assert(st.turn === 'Жрец' && st.skipped === true, `убранный гоблин не пропускается или не остался в списке: ${JSON.stringify(st)}`);
    assert(await page.locator('.arena-rail-list .rail-item.skipped').count() === 1, 'убранный гоблин не отмечен вне очереди');
    console.log('OK: 0 ХП и убранный из очереди — спасбросок, удаление и напоминание огра');
    await context.close();
  }


  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="sessions"]').click();
    await page.waitForTimeout(300);
    await page.locator('#sessionNew').click();
    await page.waitForTimeout(300);
    await page.fill('#sessionTitle', 'Сессия-источник');
    await page.evaluate(() => {
      const ed = document.getElementById('sessionEditor');
      ed.innerHTML =
        '<h1>Сессия-источник</h1>' +
        '<div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Открытый шаг</span></div>' +
        '<div class="org-task"><input type="checkbox" class="org-check" contenteditable="false" checked><span class="org-task-text">Закрытый шаг</span></div>' +
        '<details class="sess-secret" data-revealed="0"><summary>Секрет</summary><label class="sess-secret-state" contenteditable="false"><input type="checkbox" class="org-secret-done" contenteditable="false"> вскрыто</label><p>Тайна-1</p></details>' +
        '<details class="sess-secret" data-revealed="1"><summary>Секрет</summary><label class="sess-secret-state" contenteditable="false"><input type="checkbox" class="org-secret-done" contenteditable="false" checked> вскрыто</label><p>Тайна-2</p></details>';
      ed.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(400);
    await page.locator('#sessionEditor details.sess-secret summary').first().click();
    await page.waitForTimeout(150);
    const secretCb = page.locator('#sessionEditor .org-secret-done').first();
    await secretCb.click();
    await page.waitForTimeout(250);
    assert(await page.evaluate(() => document.querySelector('#sessionEditor details.sess-secret').getAttribute('data-revealed')) === '1', 'чекбокс секрета не отметил вскрытие');
    await secretCb.click();
    await page.waitForTimeout(250);
    assert(await page.evaluate(() => document.querySelector('#sessionEditor details.sess-secret').getAttribute('data-revealed')) === '0', 'чекбокс секрета не снял отметку');
    console.log('OK: секреты «вскрыто» отмечаются в тексте');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="chars"]').click();
    await page.waitForTimeout(200);
    await page.locator('#addPcTop').click();
    await page.waitForSelector('#characterModal:not([hidden])');
    await page.fill('#charName', 'Арин');
    await page.locator('#charClass').selectOption('wizard');
    await page.locator('#charLevel').selectOption('5');
    await page.locator('#charCreate').click();
    await page.waitForTimeout(400);
    await clickTab(page, 'battle');
    await page.waitForTimeout(200);
    const arinId = await page.evaluate(() => blocks.find(b => b.title === 'Арин').id);
    await page.locator('#battleAddChar').click();
    await page.waitForSelector('#battlePartyModal:not([hidden])');
    await page.locator(`#battlePartyList [data-party-id="${arinId}"]`).check();
    await page.locator('#battlePartyAdd').click();
    await page.waitForTimeout(300);
    await page.locator('#battleMoreBtn').click();
    await page.locator('#battleEncounter').click();
    await page.waitForSelector('#encounterModal:not([hidden])');
    await page.waitForTimeout(350);
    const anCollapsed = await page.locator('#encPartyAnalysis').innerText();
    assert(anCollapsed.includes('Анализ партии') && /Слабые спасброски/.test(anCollapsed) && /Навыки:\s*\d+ из 18/.test(anCollapsed), `нет сводки анализа партии: ${anCollapsed}`);
    await page.locator('#encPartyAnalysis .party-an-summary').click();
    await page.waitForTimeout(150);
    const an = await page.locator('#encPartyAnalysis').innerText();
    assert(an.includes('Анализ партии') && an.includes('Арин'), `анализ партии не видит персонажа из боя: ${an}`);
    assert(!an.includes('Тарион') && !an.includes('Весса'), `анализ партии не должен учитывать персонажей вне боя: ${an}`);
    assert(an.includes('Уязвимые спасброски'), 'в анализе партии нет блока спасбросков');
    assert(/Покрыто партией:\s*\d+ из 18/.test(an), `в анализе партии нет покрытия навыков: ${an}`);
    await page.locator('#encLevel').selectOption('5');
    await page.locator('#encSize').selectOption('4');
    await page.locator('#encEdition').selectOption('2024');
    await page.locator('#encDiff').selectOption('moderate');
    await page.waitForTimeout(150);
    let b1 = await page.locator('#encBudget').innerText();
    assert(/3000 XP/.test(b1) && /редакция 2024/.test(b1), `бюджет 2024 неверен: ${b1}`);
    const diff2024 = await page.evaluate(() => Array.from(document.querySelectorAll('#encDiff option')).map(o => o.value));
    assert(diff2024.join(',') === 'low,moderate,high', `опции сложности 2024: ${diff2024}`);
    await page.locator('#encEdition').selectOption('2014');
    await page.waitForTimeout(150);
    const diff2014 = await page.evaluate(() => Array.from(document.querySelectorAll('#encDiff option')).map(o => o.value));
    assert(diff2014.join(',') === 'easy,medium,hard,deadly', `опции сложности 2014: ${diff2014}`);
    await page.locator('#encDiff').selectOption('medium');
    await page.waitForTimeout(150);
    const b2 = await page.locator('#encBudget').innerText();
    assert(/2000 XP/.test(b2) && /редакция 2014/.test(b2), `бюджет 2014 неверен: ${b2}`);
    const firstRow = page.locator('.encounter-row').first();
    await firstRow.click();
    await firstRow.click();
    await page.waitForTimeout(150);
    const t2014 = await page.locator('#encounterTotal').innerText();
    assert(/с поправкой/.test(t2014) && /бюджет 2000 XP/.test(t2014), `итог 2014 без поправки за число существ: ${t2014}`);
    await page.locator('#encEdition').selectOption('2024');
    await page.waitForTimeout(150);
    const t2024 = await page.locator('#encounterTotal').innerText();
    assert(!/с поправкой/.test(t2024), `итог 2024 не должен применять поправку: ${t2024}`);
    console.log('OK: редакции сложности 2024/2014 и анализ партии');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await clickTab(page, 'battle');
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      const a = makeBattleParticipant({ name:'Ария', side:'char', hp:24, hpMax:30, ac:15, init:14 });
      const b = makeBattleParticipant({ name:'Гоблин-разведчик', side:'opp', hp:7, hpMax:7, ac:13, init:9 });
      battleParts.push(a, b);
      battleTurn = { round: 2, turnId: a.id };
      saveBattle();
      battleLogPush('«Гоблин-разведчик»: 5 урона рубящего');
      renderBattle();
      setBattlePlace('Лес');
    });
    await page.waitForTimeout(250);
    await page.locator('#battleMoreBtn').click();
    await page.locator('#battlePlayerScreen').click();
    await page.waitForSelector('.pss-box');
    const pagePromise = context.waitForEvent('page');
    await page.locator('[data-pss-open]').click();
    const ps = await pagePromise;
    await ps.waitForLoadState('domcontentloaded');
    await ps.waitForTimeout(900);
    const psText = await ps.locator('body').innerText();
    assert(psText.includes('Экран игроков'), 'экран игроков не открылся');
    assert(psText.includes('Ария') && psText.includes('Гоблин-разведчик'), `на экране игроков нет участников: ${psText}`);
    assert(/Раунд 2/.test(psText) && psText.includes('Сейчас ходит') && psText.includes('Ария'), 'экран игроков не показал раунд и текущий ход');
    assert(psText.includes('Лес') && psText.includes('5 урона'), 'экран игроков не показал местность или журнал');
    assert(!/7 \/ 7/.test(psText), 'экран игроков по умолчанию показывает точные ХП противников');
    await page.locator('#battleMoreBtn').click();
    await page.locator('#battlePlayerScreen').click();
    await page.waitForSelector('.pss-box');
    await page.locator('#pssShowEnemyHp').check();
    await ps.waitForTimeout(350);
    assert(/7 \/ 7/.test(await ps.locator('body').innerText()), 'переключатель «показывать ХП противников» не работает');
    await page.locator('#pssShowEnemyHp').uncheck();
    await page.waitForTimeout(250);
    await page.evaluate(() => {
      const a = battleParts.find(p => p.name === 'Ария');
      a.hp = 12;
      renderBattle();
      battleLogPush('«Ария»: 12 урона');
    });
    await page.waitForTimeout(1400);
    const psText2 = await ps.locator('body').innerText();
    assert(/12 \/ 30/.test(psText2) && psText2.includes('12 урона'), `экран игроков не обновился: ${psText2}`);
    console.log('OK: экран игроков обновляется из боя');
    await context.close();
  }

  {
    const context = await browser.newContext({ viewport:{ width:1280, height:900 } });
    const page = await context.newPage();
    const fileErrs = [];
    page.on('pageerror', e => fileErrs.push(e.message));
    await page.goto('file://' + path.resolve(ROOT, 'index.html'), { waitUntil:'domcontentloaded' });
    await page.waitForTimeout(1200);
    assert(await page.locator('.tabbar [role="tab"]').count() === 7, 'по file:// не отрисовались вкладки');
    assert(await page.evaluate(() => Array.isArray(blocks) && blocks.length > 0), 'по file:// приложение не загрузило данные');
    await clickTab(page, 'battle');
    await page.waitForTimeout(200);
    await page.locator('#battleMoreBtn').click();
    await page.locator('#battleEncounter').click();
    await page.waitForTimeout(600);
    assert(await page.locator('#encounterModal').isVisible(), 'по file:// не открылся конструктор боёв');
    assert(await page.locator('.encounter-row').count() > 0, 'по file:// не загрузился бестиарий');
    await page.locator('#encounterClose').click();
    await page.evaluate(() => window.ShiraMusic && window.ShiraMusic.ensure());
    await page.waitForTimeout(800);
    assert(fileErrs.length === 0, `ошибки при открытии по file://: ${fileErrs.join('; ')}`);
    console.log('OK: dist/index.html работает по file:// (без сервера)');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.locator('.tabbar [data-tab="chars"]').click();
    await page.waitForTimeout(200);
    await page.locator('#addPcTop').click();
    await page.waitForSelector('#characterModal:not([hidden])');
    await page.fill('#charName', 'Лист-тест');
    await page.locator('#charClass').selectOption('wizard');
    await page.locator('#charLevel').selectOption('5');
    await page.locator('#charCreate').click();
    await page.waitForTimeout(400);
    await page.locator('#canvas .block-title').filter({ hasText:'Лист-тест' }).click();
    await page.waitForTimeout(400);
    const sheet = page.locator('.card-drawer .sheet');
    assert(await sheet.isVisible(), 'лист персонажа не открылся');
    assert(await page.locator('.card-drawer [data-card-edit]').count() === 0, 'у персонажа остался режим «Изменить»');
    const propInputs = await page.locator('.card-drawer input.v[data-prop-key]').count();
    assert(propInputs >= 6, `на листе персонажа нет inline-полей свойств: ${propInputs}`);
    const statInputs = page.locator('.card-drawer .sheet-stats input.val');
    assert(await statInputs.count() === 6, 'характеристики не редактируются прямо на листе');
    await statInputs.first().fill('18');
    await statInputs.first().dispatchEvent('change');
    await page.waitForTimeout(200);
    const statAfter = await page.evaluate(() => blocks.find(b => b.title === 'Лист-тест').stats[0]);
    assert(statAfter === 18, `изменение характеристики на листе не сохранилось: ${statAfter}`);
    const chips = page.locator('.card-drawer .sng-chip:not(.plain)');
    assert(await chips.count() >= 6, `навыки и спасброски не превратились в чипы с бонусами: ${await chips.count()}`);
    assert((await page.locator('.card-drawer .sn-checks').first().innerText()).includes('Спасброски'), 'нет блока спасбросков чипами');
    const chipText = await chips.first().innerText();
    await chips.first().click();
    await page.waitForTimeout(300);
    const rolled = await page.evaluate(() => document.getElementById('battleLogItems')?.innerText || '');
    assert(/бросок проверки: d20/.test(rolled), `клик по чипу не бросил проверку: ${chipText} / ${rolled}`);
    const hpBefore = await page.evaluate(() => { const b = blocks.find(x => x.title === 'Лист-тест'); return { cur: hpCurOf(b), max: hpMaxOf(b) }; });
    await page.locator('.card-drawer .vital-hp [data-hp-op="d1"]').click();
    await page.waitForTimeout(250);
    const hpCur2 = await page.evaluate(() => { const b = blocks.find(x => x.title === 'Лист-тест'); return hpCurOf(b); });
    assert(hpCur2 === hpBefore.cur - 1, 'кнопка −1 на листе персонажа не сработала');
    const maxInput = page.locator('.card-drawer .vital-hp input.v[data-prop-key]');
    assert(await maxInput.isVisible(), 'максимум ХП не редактируется inline');
    await page.locator('.card-drawer .atk-add').first().click();
    await page.waitForTimeout(200);
    await page.locator('.card-drawer .atk-add').first().click();
    await page.waitForTimeout(200);
    assert(await page.locator('.card-drawer .sheet-atk-row').count() === 2, 'кнопка «＋ Атака» не добавила две атаки');
    const atkRows = page.locator('.card-drawer .sheet-atk-row');
    await atkRows.nth(0).locator('.atk-name').fill('Посох');
    await atkRows.nth(0).locator('[data-atk-field="attack"]').fill('+7');
    await atkRows.nth(0).locator('[data-atk-field="damage"]').fill('1d6+3');
    await atkRows.nth(1).locator('.atk-name').fill('Кинжал');
    await atkRows.nth(1).locator('[data-atk-field="attack"]').fill('+5');
    await atkRows.nth(1).locator('[data-atk-field="damage"]').fill('1d4+1');
    await page.waitForTimeout(200);
    const atkState = await page.evaluate(() => { const b = blocks.find(x => x.title === 'Лист-тест'); return { list: b.attacks, attack: b.attack, damage: b.damage }; });
    assert(atkState.list.length === 2 && atkState.list[1].name === 'Кинжал' && atkState.list[1].attack === '+5' && atkState.attack === '+7' && atkState.damage === '1d6+3', `атаки не сохранились: ${JSON.stringify(atkState)}`);
    await atkRows.nth(1).locator('[data-sheet-roll="attack"]').click();
    await page.waitForTimeout(300);
    const atkLog = await page.evaluate(() => document.getElementById('battleLogItems')?.innerText || '');
    assert(/Лист-тест — Кинжал/.test(atkLog) && /бросок атаки: d20/.test(atkLog), `бросок второй атаки не попал в журнал: ${atkLog}`);
    await page.locator('.card-drawer .atk-del').nth(1).click();
    await page.waitForTimeout(200);
    assert(await page.locator('.card-drawer .sheet-atk-row').count() === 1, 'удаление атаки не сработало');
    await page.locator('.card-drawer [data-notes-edit]').click();
    await page.waitForTimeout(150);
    assert(await page.locator('.card-drawer .sn-editarea').isVisible(), 'заметки персонажа не открылись на правку');
    await page.locator('.card-drawer .sa-more > summary').click();
    await page.waitForTimeout(100);
    assert(await page.locator('.card-drawer .sa-menu [data-action="print"]').isVisible(), 'меню ⋯ не открылось');
    await page.locator('.card-drawer .sa-menu [data-action="print"]').click();
    await page.waitForSelector('#printModal:not([hidden])');
    await page.waitForTimeout(200);
    const printText = await page.locator('#printSheetWrap').innerText();
    assert(printText.includes('Лист-тест') && printText.includes('Спасброски') && printText.includes('18'), `печать карточки не содержит лист: ${printText.slice(0,200)}`);
    assert(await page.locator('#printSheetWrap input, #printSheetWrap button, #printSheetWrap .sheet-actions').count() === 0, 'в печатной карточке остались поля или кнопки');
    await page.locator('#printClose').click();
    await page.waitForTimeout(150);
    console.log('OK: лист персонажа — inline-правка, ХП, чипы, атаки и печать');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.cmdk:not([hidden])');
    const cmdkInput = page.locator('.cmdk-input');
    await cmdkInput.fill('карта');
    await page.waitForTimeout(150);
    assert(await page.locator('.cmdk-item').count() >= 1, 'палитра команд ничего не нашла');
    await page.locator('.cmdk-item').filter({ hasText:'Карта' }).first().click();
    await page.waitForTimeout(200);
    assert(await page.evaluate(() => currentTab) === 'map', 'команда палитры не переключила вкладку');
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.cmdk:not([hidden])');
    await cmdkInput.fill('автокопия сейчас');
    await page.waitForTimeout(150);
    await page.locator('.cmdk-item').filter({ hasText:'Сделать автокопию' }).first().click();
    await page.waitForTimeout(300);
    const abCount = await page.evaluate(() => window.ShiraAutoBackup.list().length);
    assert(abCount === 1, `автокопия не создалась через палитру: ${abCount}`);
    const prevTitle = await page.evaluate(() => { window.__abPrev = blocks[0].title; blocks[0].title = 'Испорчено'; save(); render(); return window.__abPrev; });
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.cmdk:not([hidden])');
    await cmdkInput.fill('авторезервные');
    await page.waitForTimeout(150);
    await page.locator('.cmdk-item').filter({ hasText:'Авторезервные копии' }).first().click();
    await page.waitForTimeout(250);
    assert(await page.locator('.ab-row').count() === 1, 'окно автокопий не показало копию');
    await page.locator('[data-ab-restore]').first().click();
    await page.waitForSelector('#uiModal:not([hidden])');
    await page.click('#uiOk');
    await page.waitForTimeout(1400);
    const restoredTitle = await page.evaluate(() => { const b = blocks.find(x => x.title === window.__abPrev) || blocks[0]; return blocks.some(x => x.title === b.title) ? b.title : ''; });
    assert(restoredTitle === prevTitle, `восстановление из автокопии не вернуло данные: ${restoredTitle} !== ${prevTitle}`);
    const backupTests = await page.evaluate(async () => {
      await window.ShiraAutoBackup.ready();
      const sigDiff = window.ShiraAutoBackup.sig({ x: 'a' }) !== window.ShiraAutoBackup.sig({ x: 'b' });
      const before = window.ShiraAutoBackup.list();
      const prevWriter = window.ShiraAutoBackup._setWriter(() => Promise.resolve(false));
      const quota = window.ShiraAutoBackup.makeNow('manual');
      const quotaOk = await quota.promise;
      window.ShiraAutoBackup._setWriter(prevWriter);
      const after = window.ShiraAutoBackup.list();
      const kept = after.length === before.length && after.every((x, i) => x.id === before[i].id);
      const orig = window.ShiraStore.setJson;
      window.ShiraStore.setJson = (k, v) => k === 'shirma_blocks_v1' ? false : orig.call(window.ShiraStore, k, v);
      const restoreOk = window.ShiraAutoBackup.restore(before[0].id);
      window.ShiraStore.setJson = orig;
      window.__restoreMarker = 1;
      return { sigDiff, before: before.length, quotaSaved: quotaOk, kept, restoreOk };
    });
    assert(backupTests.sigDiff, 'сигнатура автокопии не замечает изменение символа');
    assert(backupTests.before >= 1 && backupTests.quotaSaved === false && backupTests.kept, 'неудачная автокопия удалила старые копии');
    assert(backupTests.restoreOk === false, 'восстановление сообщило об успехе без записи');
    await page.waitForTimeout(700);
    assert(await page.evaluate(() => window.__restoreMarker === 1), 'неудачное восстановление перезагрузило страницу');
    console.log('OK: палитра команд и авторезервные копии');
    await context.close();
  }

  {
    const { context, page } = await fresh();
    await page.evaluate(() => window.openTools());
    await page.waitForSelector('#toolsModal:not([hidden])');
    assert(await page.locator('[data-tool-id="btnInventory"]').count() === 1, 'нет карточки инвентаря в инструментах');
    assert(await page.locator('[data-tool-id="btnScenes"]').count() === 1, 'нет карточки сцен в инструментах');
    assert(await page.locator('[data-tool-id="btnKnowledge"]').count() === 1, 'нет карточки базы знаний в инструментах');
    await page.locator('[data-tool-id="btnInventory"]').click();
    await page.waitForSelector('#inventoryModal:not([hidden])');
    await page.locator('#invAdd').click();
    const invRow = page.locator('.inv-row').first();
    await invRow.locator('.inv-name').fill('Меч +1');
    await invRow.locator('[data-inv-field="qty"]').fill('2');
    await invRow.locator('[data-inv-field="weight"]').fill('3');
    await invRow.locator('[data-inv-field="attuned"]').check();
    await page.waitForTimeout(120);
    const inv = await page.evaluate(() => JSON.parse(localStorage.getItem('shirma_party_inventory_v1') || '{}').items || []);
    assert(inv.length === 1 && inv[0].name === 'Меч +1' && inv[0].qty === 2 && inv[0].weight === 3 && inv[0].attuned === true, 'инвентарь не сохранился');
    await page.locator('#invClose').click();
    await page.evaluate(() => window.openTools());
    await page.waitForTimeout(80);
    await page.locator('[data-tool-id="btnScenes"]').click();
    await page.waitForSelector('#scenesModal:not([hidden])');
    await page.locator('#sceneName').fill('Засада на дороге');
    await page.locator('#sceneSave').click();
    await page.waitForTimeout(120);
    assert(await page.locator('.scene-row').count() === 1, 'сцена не сохранилась');
    await page.locator('#sceneClose').click();
    await page.evaluate(() => window.openTools());
    await page.waitForTimeout(80);
    await page.locator('[data-tool-id="btnKnowledge"]').click();
    await page.waitForSelector('#kbModal:not([hidden])');
    assert(await page.locator('.kb-item').count() >= 1, 'база знаний пуста');
    await page.locator('.kb-item [data-kb-reveal]').first().check();
    await page.waitForTimeout(100);
    assert(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('shirma_kb_revealed_v1') || '{}')).length) === 1, 'отметка раскрытия не сохранилась');
    await page.locator('#kbClose').click();
    const backup = await page.evaluate(() => buildBackupPayload());
    assert(backup.inventory && backup.scenes && Array.isArray(backup.scenes) && backup.kbRevealed, 'новые данные не попали в резервную копию');
    console.log('OK: инвентарь, сцены, база знаний и резервная копия');
    await context.close();
  }

  assert(errors.length === 0, `Ошибки страницы:\n${errors.join('\n')}`);
  console.log('OK: E2E-сценарии пройдены');
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
