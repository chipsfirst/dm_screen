import { d, pick, esc, money, hoard, individual } from './14-generators-treasure.js';
import { GenTables } from './14-generators-tables.js';
import { GenInjury } from './14-generators-injury.js';
/* ════════════ Генераторы: сокровища, травмы, критические эффекты, бой ════════════ */
(function(){
  const modal = document.getElementById('genModal');
  if(!modal) return;
  const body = document.getElementById('genBody');
  const tabs = Array.prototype.slice.call(modal.querySelectorAll('[data-gen]'));
  let tab = 'treasure';
  let lastText = '', lastPicks = [];
  const st = { band:'0-4', mode:'hoard', level:5, count:4, diff:'medium', habitat:'all', kind:'mixed', nameCulture:'slavic', advKind:'all' };
  const { quest, npc, dungeon, traps, achievements } = GenTables;
  const { injury, crit } = GenInjury;

  /* ── безделушки (d100) ── */
  const TRINKETS = ['Мумифицированная рука гоблина','Кусок хрусталя, светящийся в темноте','Золотая монета несуществующего королевства','Дневник безумца с обрывками карт','Кольцо с фальшивым камнем','Ключ без замка','Пёрышко, которое не сминается','Стеклянный глаз','Кость с вырезанными рунами','Колода карт с одним тузом','Медный медальон с чужим именем','Записная книжка с вырванными страницами','Прядь серебряных волос','Камешек, который всегда тёплый','Флакон с мутной жидкостью','Кусок мыла с запахом лаванды','Деревянная свистулька','Кожаный ремешок с зубом','Старая театральная маска','Карта поместья без подписи','Глиняная фигурка кошки','Ножницы с позолотой','Перо ворона','Клубок шерсти с иглой','Кольцо из конского волоса','Катушка чёрной нити','Мешочек с сушёными грибами','Моток медной проволоки','Квадратный камень с дырой','Футляр для свитков','Огарок свечи с запахом воска','Гребень с двумя зубьями','Монета с дыркой','Стеклянная бусина','Маленький компас без стрелки','Обломок меча','Значок гильдии','Кусочек мела','Пузырёк чернил','Стальное перо','Игральная кость с двумя шестёрками','Платок с вышитым гербом','Ржавый ключ','Кусок угля','Роговая ложка','Глиняная трубка','Фляга с гравировкой','Пластина доспеха','Перчатка без пары','Мешочек с песком','Маленький колокольчик','Седло для мыши','Кусок верёвки с узлом','Флакон духов','Зеркальце в оправе','Деревянный гребень','Каменный шарик','Письмо без адреса','Шёлковая лента','Монета с профилем','Кусок воска','Булавка с жемчужиной','Носовой платок','Свиток с каракулями','Кожаный браслет','Деревянная дудочка','Кольцо с гравировкой','Кость с насечками','Мешочек с семенами','Стеклянный флакон','Каменная печатка','Лента с гербом','Маленький молоток','Гвоздь из белого металла','Пряжка от пояса','Клок волос','Кусок пергамента','Чернильница','Кисть художника','Глиняная чашка','Осколок зеркала','Медная цепочка','Замочная скважина в дереве','Пустая шкатулка','Стеклянная сфера','Каменный диск','Лоскут шёлка','Кожаный мешочек','Кость животного','Пёрышко сойки','Медная монета','Кусок коры','Кремень и огниво','Письменный прибор','Мелкий колокольчик','Глиняная свинья','Деревянный меч','Платок с вышивкой','Детская погремушка','Кусок слюды','Шнурок с бусиной','Металлическая урна с прахом героя'];

  function trinket(){
    const r = d(100);
    return {
      html: '<div class="gen-big">d100 = '+r+'</div><div class="gen-block"><b>Безделушка</b><div>'+esc(TRINKETS[r-1])+'</div></div>',
      text: 'Безделушка (d100='+r+'): '+TRINKETS[r-1]
    };
  }
  function treasure(){
    if(st.mode === 'individual') return individual(st.band);
    if(st.mode === 'trinket') return trinket();
    return hoard(st.band);
  }

  /* ── бой ── */
  function mult(n){ return n<=1?1 : n===2?1.5 : n<=6?2 : n<=10?2.5 : 3; }
  function habitats(){
    const set = {};
    (window.BESTIARY||[]).forEach(m => {
      if(m._src === 'CoS') return;
      String(m.hab||'').split(', ').forEach(h => { if(h) set[h] = 1; });
    });
    return Object.keys(set).sort();
  }
  function fillHabitats(){
    const sel = body.querySelector('[data-st="habitat"]');
    if(!sel) return;
    const hs = habitats();
    if(!hs.length) return;
    const cur = sel.value || st.habitat || 'all';
    sel.innerHTML = '<option value="all">Любая</option>' + hs.map(h => '<option value="'+esc(h)+'">'+esc(h)+'</option>').join('');
    sel.value = (cur === 'all' || hs.indexOf(cur) >= 0) ? cur : 'all';
  }
  function poolFor(){
    const hab = st.habitat;
    return (window.BESTIARY||[])
      .filter(m => m._src !== 'CoS')
      .map(m => ({ m, cr: crNumber(m.cr), hab: String(m.hab||''), xp: xpForCr(m.cr) }))
      .filter(x => x.xp && parseFloat(x.cr) <= st.level + 3)
      .filter(x => hab === 'all' || !x.hab ? hab === 'all' : (x.hab.split(', ').indexOf(hab) >= 0 || x.hab.indexOf('Любая') >= 0))
      .map(x => ({ m: x.m, cr: x.cr, xp: x.xp }));
  }
  function pickCr(pool, min, max){
    const c = pool.filter(x => parseFloat(x.cr) >= min && parseFloat(x.cr) <= max);
    return c.length ? pick(c) : null;
  }
  function encounter(){
    const pool = poolFor();
    if(!pool.length) return null;
    const lvl = Math.max(1, Math.min(20, st.level));
    const c = Math.max(1, Math.min(8, st.count));
    const target = encounterBudget(lvl, c, st.diff);
    let best = null;
    for(let a=0; a<400; a++){
      const picks = [];
      if(st.kind === 'boss'){
        const b = pickCr(pool, lvl, lvl+3) || pickCr(pool, Math.max(0, lvl-1), lvl+3);
        if(b) picks.push(b);
      } else if(st.kind === 'boss_minions'){
        const b = pickCr(pool, Math.max(0, lvl-1), lvl+3);
        if(b) picks.push(b);
        const n = 2 + d(5);
        for(let i=0;i<n;i++){ const m = pickCr(pool, 0, Math.max(0.25, lvl-3)); if(m) picks.push(m); }
      } else if(st.kind === 'horde'){
        const n = 4 + d(7);
        for(let i=0;i<n;i++){ const m = pickCr(pool, 0, Math.max(0.25, lvl-3)); if(m) picks.push(m); }
      } else if(st.kind === 'pair'){
        const n = 2 + d(2);
        for(let i=0;i<n;i++){ const m = pickCr(pool, Math.max(0.5, lvl-2), lvl+1); if(m) picks.push(m); }
      } else {
        const size = 1 + d(6);
        for(let i=0;i<size;i++){ const cand = pool.filter(x => x.xp <= target); if(!cand.length) break; picks.push(pick(cand)); }
      }
      if(!picks.length) continue;
      const raw = picks.reduce((s,x)=>s+x.xp, 0);
      const k = mult(picks.length);
      const score = Math.abs(target - raw*k);
      if(!best || score < best.score) best = { score, picks, raw, k, target };
    }
    return best;
  }
  function battle(){
    const r = encounter();
    if(!r) return { html: '<div class="lib-empty">Бестиарий ещё не загружен или под фильтр не подошёл ни один монстр.</div>', text: '' };
    lastPicks = r.picks;
    const groups = {};
    r.picks.forEach(x => {
      const k = x.m.n;
      if(!groups[k]) groups[k] = { n:k, cr:x.cr, xp:x.xp, c:0, idx: lastPicks.indexOf(x) };
      groups[k].c++;
    });
    let html = '<div class="gen-block"><b>Порог сложности</b><div>'+money(r.target)+' опыта · множитель ×'+r.k+' · итог '+money(Math.round(r.raw*r.k))+'</div></div>';
    const lines = [];
    Object.keys(groups).forEach(k => {
      const g = groups[k];
      html += '<div class="lib-row"><span class="lib-kind">ПО '+esc(g.cr)+'</span><div class="lib-main"><div class="lib-title">'+esc(g.n)+(g.c>1?' × '+g.c:'')+'</div><div class="lib-meta">'+money(g.xp*g.c)+' опыта</div></div><span class="lib-add" data-add-monster="'+g.idx+'" title="Добавить на ширму">＋</span></div>';
      lines.push(g.n+(g.c>1?' × '+g.c:'')+' (ПО '+g.cr+')');
    });
    return { html, text: 'Бой ('+st.kind+', среда: '+(st.habitat==='all'?'любая':st.habitat)+')\n'+lines.join('\n')+'\nПорог: '+money(r.target)+' опыта' };
  }

  /* ── отрисовка ── */
  let advRows = [];
  function names(){
    const tables = window.NAME_TABLES || {};
    const key = st.nameCulture || 'slavic';
    const c = tables[key] || tables.slavic || { label:'Имена', male:['Арин'], female:['Арина'], last:['Тихий'] };
    const list = [];
    for(let i=0;i<10;i++){
      const male = Math.random() < 0.5;
      list.push(pick(male ? c.male : c.female) + ' ' + pick(c.last));
    }
    return {
      html: '<div class="gen-block"><b>'+esc(c.label)+'</b><div>'+list.map(esc).join('<br>')+'</div></div>',
      text: 'Имена ('+c.label+'):\n'+list.join('\n')
    };
  }
  function renderAdvList(){
    const box = document.getElementById('advList'); if(!box) return;
    const data = (window.ADVENTURE_CAST && window.ADVENTURE_CAST.list) || [];
    const qEl = document.getElementById('advSearch');
    const q = ((qEl && qEl.value) || '').trim().toLowerCase();
    advRows = data.filter(x => (st.advKind==='all' || x.kind===st.advKind) &&
      (!q || (x.n+' '+x.role+' '+x.adv).toLowerCase().includes(q)));
    if(!advRows.length){ box.innerHTML = '<div class="lib-empty">Ничего не найдено.</div>'; return; }
    box.innerHTML = advRows.map((x,i)=>'<div class="lib-row">'+
      '<span class="lib-kind'+(x.kind==='monster'?' k-feat':'')+'">'+(x.kind==='monster'?'Монстр':'НПС')+'</span>'+
      '<div class="lib-main"><div class="lib-title">'+esc(x.n)+'</div><div class="lib-meta">'+esc(x.role)+' · '+esc(x.adv)+'</div></div>'+
      '<button type="button" class="lib-add" data-adv-add="'+i+'" title="Добавить карточку на ширму">＋</button></div>').join('')+
      '<div class="hint" style="padding:8px 12px">'+esc((window.ADVENTURE_CAST && window.ADVENTURE_CAST.note) || '')+'</div>';
  }
  function addAdventureCard(x){
    if(!x) return;
    const kind = x.kind==='monster' ? 'Монстр' : 'НПС';
    const text = 'Имя: '+x.n+'\nРоль: '+x.role+'\nИсточник: '+x.adv+'\n\nСтатблок: в книге приключения (в свободную лицензию не входит).';
    addRuleBlock({ title: kind+': '+x.n, text });
    toast('Карточка «'+x.n+'» добавлена');
  }

  function render(){
    tabs.forEach(b => b.classList.toggle('on', b.dataset.gen === tab));
    if(tab === 'treasure'){
      body.innerHTML = '<div class="gen-row"><label>Класс опасности</label>'+
        '<select data-st="band">'+['0-4','5-10','11-16','17+'].map(b=>'<option value="'+b+'"'+(b===st.band?' selected':'')+'>'+b+'</option>').join('')+'</select>'+
        '<label>Что</label><select data-st="mode">'+
        [['hoard','Клад'],['individual','Индивидуальная добыча'],['trinket','Безделушка']].map(([v,t])=>'<option value="'+v+'"'+(v===st.mode?' selected':'')+'>'+t+'</option>').join('')+
        '</select><button class="btn" data-gen-roll="treasure">Сгенерировать</button></div><div id="genOut" class="gen-out">Нажмите «Сгенерировать».</div>';
    } else if(tab === 'injury'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="injury">Бросить d20</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'crit'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="crit">Критическое попадание</button>'+
        '<button class="btn" data-gen-roll="fumble">Критический промах</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'quest'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="quest">Сгенерировать квест</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'npc'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="npc">Сгенерировать НПС</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'names'){
      const tables = window.NAME_TABLES || {};
      body.innerHTML = '<div class="gen-row"><label>Культура</label><select data-st="nameCulture">'+
        Object.keys(tables).map(k=>'<option value="'+k+'"'+(k===st.nameCulture?' selected':'')+'>'+esc(tables[k].label)+'</option>').join('')+
        '</select><button class="btn" data-gen-roll="names">10 имён</button></div>'+
        '<div id="genOut" class="gen-out">Выберите культуру и нажмите «10 имён».</div>';
    } else if(tab === 'adv'){
      body.innerHTML = '<div class="gen-row"><input id="advSearch" type="search" placeholder="Поиск: имя, роль, приключение" style="flex:1;min-width:180px">'+
        '<select data-st="advKind">'+[['all','Все'],['npc','НПС'],['monster','Монстры']].map(([v,t])=>'<option value="'+v+'"'+(v===st.advKind?' selected':'')+'>'+t+'</option>').join('')+'</select></div>'+
        '<div class="gen-out" id="genOut"><div id="advList"></div></div>';
      renderAdvList();
    } else if(tab === 'dungeon'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="dungeon">Сгенерировать подземелье</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'trap'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="trap">Сгенерировать ловушку</button></div><div id="genOut" class="gen-out"></div>';
    } else if(tab === 'ach'){
      body.innerHTML = '<div class="gen-row"><button class="btn" data-gen-roll="ach">Сгенерировать достижение</button></div><div id="genOut" class="gen-out"></div>';
    } else {
      const habs = habitats();
      body.innerHTML = '<div class="gen-row"><label>Уровень</label><input type="number" min="1" max="20" value="'+st.level+'" data-st="level">'+
        '<label>Персонажей</label><input type="number" min="1" max="8" value="'+st.count+'" data-st="count">'+
        '<select data-st="diff">'+[['easy','Легко'],['medium','Средне'],['hard','Сложно'],['deadly','Смертельно']].map(([v,t])=>'<option value="'+v+'"'+(v===st.diff?' selected':'')+'>'+t+'</option>').join('')+'</select></div>'+
        '<div class="gen-row"><label>Среда</label><select data-st="habitat"><option value="all"'+ (st.habitat==='all'?' selected':'') +'>Любая</option>'+
        habs.map(h=>'<option value="'+esc(h)+'"'+(h===st.habitat?' selected':'')+'>'+esc(h)+'</option>').join('')+'</select>'+
        '<label>Тип встречи</label><select data-st="kind">'+
        [['mixed','Смешанная'],['boss','Один босс'],['boss_minions','Босс и миньоны'],['horde','Орда'],['pair','Пара/тройка']].map(([v,t])=>'<option value="'+v+'"'+(v===st.kind?' selected':'')+'>'+t+'</option>').join('')+'</select>'+
        '<button class="btn" data-gen-roll="battle">Подобрать бой</button></div><div id="genOut" class="gen-out"></div>';
    }
  }
  function out(html, withAdd){
    const el = document.getElementById('genOut');
    if(!el) return;
    el.innerHTML = html + (withAdd ? '<div class="gen-row"><button class="btn" data-add-last="1">Добавить на ширму</button></div>' : '');
  }

  modal.addEventListener('click', e=>{
    const t = e.target.closest('[data-gen]');
    if(t){ tab = t.dataset.gen; render(); if(tab==='battle') ensureBestiary().then(()=>{ if(tab==='battle') fillHabitats(); }).catch(()=>{}); return; }
    const adv = e.target.closest('[data-adv-add]');
    if(adv){
      const x = advRows[+adv.dataset.advAdd];
      if(x){ addAdventureCard(x); adv.textContent='✓'; }
      return;
    }
    const a = e.target.closest('[data-add-last],[data-add-monster]');
    if(a){
      if(a.dataset.addLast !== undefined){
        if(lastText){ addRuleBlock({ title:'Генератор', text:lastText }); toast('Добавлено на ширму'); }
      } else {
        const x = lastPicks[+a.dataset.addMonster];
        if(x){ addMonsterBlock(x.m); toast('Монстр добавлен на ширму'); }
      }
      return;
    }
    const r = e.target.closest('[data-gen-roll]');
    if(r){
      const kind = r.dataset.genRoll;
      if(kind === 'treasure'){ const o = treasure(); lastText = o.text; out(o.html, true); }
      else if(kind === 'injury'){ const o = injury(); lastText = o.text; out(o.html, true); }
      else if(kind === 'battle'){ const o = battle(); lastText = o.text; out(o.html, false); }
      else if(kind === 'quest'){ const o = quest(); lastText = o.text; out(o.html, true); }
      else if(kind === 'npc'){ const o = npc(); lastText = o.text; out(o.html, true); }
      else if(kind === 'names'){ const o = names(); lastText = o.text; out(o.html, true); }
      else if(kind === 'dungeon'){ const o = dungeon(); lastText = o.text; out(o.html, true); }
      else if(kind === 'trap'){ const o = traps(); lastText = o.text; out(o.html, true); }
      else if(kind === 'ach'){ const o = achievements(); lastText = o.text; out(o.html, true); }
      else { const o = crit(kind); lastText = o.text; out(o.html, true); }
      return;
    }
  });
  modal.addEventListener('change', e=>{
    const el = e.target.closest('[data-st]');
    if(!el) return;
    const k = el.dataset.st;
    st[k] = (k==='level'||k==='count') ? (parseInt(el.value,10)||1) : el.value;
    if(k==='habitat' || k==='kind' || k==='diff') render();
    if(k==='advKind') renderAdvList();
  });

  const openBtn = document.getElementById('btnGen');
  if(openBtn) openBtn.addEventListener('click', ()=>{
    render();
    if(tab === 'battle') ensureBestiary().then(()=>{ if(tab==='battle') fillHabitats(); }).catch(()=>{});
    openModal(modal, openBtn);
  });
  const closeBtn = document.getElementById('genClose');
  if(closeBtn) closeBtn.addEventListener('click', ()=> closeModal(modal));
  modal.addEventListener('click', e=>{ if(e.target === modal) closeModal(modal); });
  modal.addEventListener('input', e=>{ if(e.target && e.target.id==='advSearch') renderAdvList(); });
})();


