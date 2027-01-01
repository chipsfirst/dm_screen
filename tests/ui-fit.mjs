import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const url = pathToFileURL(path.resolve(process.argv[2] || 'dist', 'index.html')).href;
const browser = await chromium.launch();
try {
  await Promise.all([320, 390, 768, 1440].map(async width => {
    const mobile = width < 500;
    const context = await browser.newContext({ viewport:{ width, height:mobile ? (width === 320 ? 667 : 844) : 900 }, isMobile:mobile, hasTouch:mobile });
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
    await context.addInitScript(() => {
      try{
        localStorage.setItem('shirma_theme_v1', 'light');
        localStorage.setItem('shirma_sessions_v1', JSON.stringify([{ id:'s1', title:'Маяк на краю моря', date:'2026-12-31', status:'play', mode:'prep', tags:['море'], links:[], participants:[], sceneLinks:{},
          html:'<h1>Старый причал</h1><p>Сквозь туман пробивается свет маяка.</p><div class="org-task"><input type="checkbox" class="org-check"><span class="org-task-text">Разыскать смотрителя</span></div><h1>Винтовая лестница</h1><p>Камень дрожит.</p>' }]));
        localStorage.setItem('shirma_session_last_v1','s1');
      }catch(e){}
    });
    await page.goto(url);
    await page.waitForSelector('#coverProfiles', { state:'visible' });
    await page.waitForTimeout(300);

    const inspect = () => {
      const isVisible = el => {
        if(!(el instanceof HTMLElement)) return false;
        const s = getComputedStyle(el);
        if(s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      };
      const clipped = [];
      const outside = [];
      for(const el of document.querySelectorAll('body *')){
        if(!isVisible(el)) continue;
        const r = el.getBoundingClientRect();
        if(r.right <= 0 || r.left >= window.innerWidth) continue;
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        const s = getComputedStyle(el);
        if(text && el.children.length === 0 && (s.overflowX === 'hidden' || s.overflowX === 'clip' || s.whiteSpace === 'nowrap') && el.scrollWidth > el.clientWidth + 1){
          clipped.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${String(el.className || '').split(/\s+/)[0]} «${text.slice(0,40)}»`);
        }
      }
      return { overflow: document.documentElement.scrollWidth - window.innerWidth, clipped };
    };

    for(const tab of ['home', 'sessions', 'chars', 'map', 'battle', 'master']){
      await page.evaluate(name => { if(typeof showTab === 'function') showTab(name); }, tab);
      await page.waitForTimeout(tab === 'master' ? 700 : 350);
      const res = await page.evaluate(inspect);
      assert(res.overflow <= 1, `[${width}] ${tab}: горизонтальное переполнение ${res.overflow}px`);
      assert.deepEqual(res.clipped, [], `[${width}] ${tab}: обрезанные подписи: ${res.clipped.join('; ')}`);
    }

    if(width <= 390){
      for(const name of ['profiles', 'tools', 'knowledge', 'inventory']){
        await page.evaluate(name => {
          if(name === 'profiles' && typeof window.openProfiles === 'function') window.openProfiles();
          if(name === 'tools' && typeof window.openTools === 'function') window.openTools();
          if(name === 'knowledge' && typeof window.openKnowledge === 'function') window.openKnowledge();
          if(name === 'inventory' && typeof window.openInventory === 'function') window.openInventory();
        }, name);
        await page.waitForTimeout(250);
        const box = await page.evaluate(() => {
          const m = [...document.querySelectorAll('.modal:not([hidden])')].pop();
          if(!m) return null;
          const r = (m.querySelector('.modal-box') || m).getBoundingClientRect();
          return { left:r.left, top:r.top, right:r.right, bottom:r.bottom, vw:window.innerWidth, vh:window.innerHeight };
        });
        assert(box, `[${width}] окно ${name} не открылось`);
        assert(box.left >= -1 && box.top >= -1 && box.right <= box.vw + 1 && box.bottom <= box.vh + 1,
          `[${width}] окно ${name} выходит за экран: ${JSON.stringify(box)}`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(100);
      }
    }
    assert.deepEqual(errors, []);
    console.log('OK', width);
    await context.close();
  }));
} finally { await browser.close(); }
