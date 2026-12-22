import { ShiraStore } from '../core/00-storage.js';
/* ═══ Инструменты мастера: опыт партии, NPC на ходу, слайды экрана игроков,
       рекап для игроков, подсказки правил и история бросков ═══ */
(function(){
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  function readJson(key, def){
    try{ const raw = ShiraStore.text(key); return raw ? JSON.parse(raw) : def; }catch(e){ return def; }
  }
  function writeJson(key, val){ try{ ShiraStore.setText(key, JSON.stringify(val)); }catch(e){} }

  /* ── 1. Трекер опыта партии ── */
  const XP_KEY = 'shirma_party_xp_v1';
  const LEVEL_XP = [0,300,900,2700,6500,14000,23000,34000,48000,64000,85000,100000,120000,140000,165000,195000,225000,265000,305000,355000];
  function getPartyXp(){
    const d = readJson(XP_KEY, null);
    if(!d || typeof d !== 'object') return { total:0, awards:[] };
    return { total:Math.max(0, Math.round(+d.total || 0)), awards:Array.isArray(d.awards) ? d.awards.slice(0, 60) : [] };
  }
  function savePartyXp(d){ writeJson(XP_KEY, d); }
  function partySize(){
    try{
      if(typeof blocks !== 'undefined' && Array.isArray(blocks)){
        const n = blocks.filter(b => b && b.type === 'pc').length;
        if(n) return n;
      }
    }catch(e){}
    try{
      const bp = (window.battleParts || []).filter(p => p && p.side === 'char');
      if(bp.length) return bp.length;
    }catch(e){}
    return 1;
  }
  function levelForXp(xp){
    const per = Math.max(0, Math.round(+xp || 0));
    let lvl = 1;
    for(let i = 1; i < LEVEL_XP.length; i++){ if(per >= LEVEL_XP[i]) lvl = i + 1; else break; }
    return lvl;
  }
  function xpProgress(xp){
    const per = Math.max(0, Math.round(+xp || 0));
    const lvl = levelForXp(per);
    const cur = LEVEL_XP[lvl - 1];
    if(lvl >= 20) return { level:20, cur, next:null, pct:100 };
    const next = LEVEL_XP[lvl];
    const pct = Math.max(0, Math.min(100, Math.round((per - cur) / (next - cur) * 100)));
    return { level:lvl, cur, next, pct };
  }
  function addPartyXp(xp, note){
    const n = Math.max(0, Math.round(+xp || 0));
    if(!n) return false;
    const d = getPartyXp();
    d.total += n;
    d.awards.unshift({ t:Date.now(), xp:n, note:String(note || '').slice(0, 80) });
    d.awards = d.awards.slice(0, 60);
    savePartyXp(d);
    if(typeof battleLogPush === 'function') battleLogPush(`Опыт партии: +${n} XP (${note || 'награда'}) — всего ${d.total}, на персонажа ${Math.floor(d.total / partySize())}`);
    return true;
  }
  function defeatedBattleXp(){
    const parts = window.battleParts || [];
    const opp = parts.filter(p => p && p.side === 'opp');
    const defeated = opp.filter(p => !p.xpCounted && p.hp !== '' && p.hp != null && +p.hp <= 0);
    const xp = defeated.reduce((n, p) => n + Math.max(0, Math.round(+p.xp || 0)), 0);
    return { xp, defeated };
  }
  let xpModal = null;
  function ensureXpModal(){
    if(xpModal && document.body.contains(xpModal)) return xpModal;
    const m = document.createElement('div');
    m.className = 'modal';
    m.hidden = true;
    m.innerHTML = `<div class="modal-box modal-md xp-box" role="dialog" aria-modal="true" aria-label="Опыт партии">
      <div class="modal-head"><strong>Опыт партии</strong><button type="button" class="modal-close" data-xp-close="1" aria-label="Закрыть">✕</button></div>
      <div class="xp-body" data-xp-body="1"></div>
      <div class="xp-foot">
        <input type="number" id="xpAmount" min="0" step="25" placeholder="XP" aria-label="Сколько опыта начислить">
        <input type="text" id="xpNote" maxlength="80" placeholder="За что: итог боя, квест…" aria-label="Заметка к опыту">
        <button type="button" class="btn-primary" data-xp-add="1">Начислить</button>
      </div>
      <div class="xp-foot2">
        <button type="button" data-xp-battle="1" title="Сложить опыт побеждённых противников и начислить его партии">За побеждённых из боя</button>
        <button type="button" data-xp-clear="1" class="btn-danger" title="Сбросить счётчик опыта партии">Сбросить</button>
      </div>
    </div>`;
    document.body.appendChild(m);
    m.addEventListener('click', e => {
      if(e.target === m){ closeModal(m); return; }
      const t = e.target;
      if(!t || !t.closest) return;
      if(t.closest('[data-xp-close]')){ closeModal(m); return; }
      if(t.closest('[data-xp-add]')){
        const amt = document.getElementById('xpAmount');
        const note = document.getElementById('xpNote');
        const n = Math.max(0, Math.round(+((amt && amt.value) || 0)));
        if(!n){ toast('Укажите количество XP'); return; }
        addPartyXp(n, (note && note.value.trim()) || 'Награда');
        if(amt) amt.value = '';
        if(note) note.value = '';
        renderXpBody();
        toast(`Начислено ${n} XP — всего ${getPartyXp().total}`);
        return;
      }
      if(t.closest('[data-xp-battle]')){ awardBattleXp(); return; }
      if(t.closest('[data-xp-clear]')){
        uiConfirm('Сбросить счётчик опыта партии?').then(ok => {
          if(ok){ savePartyXp({ total:0, awards:[] }); renderXpBody(); toast('Счётчик опыта сброшен'); }
        });
      }
    });
    xpModal = m;
    return m;
  }
  function renderXpBody(){
    const m = xpModal;
    if(!m) return;
    const body = m.querySelector('[data-xp-body]');
    if(!body) return;
    const d = getPartyXp();
    const size = partySize();
    const per = Math.floor(d.total / Math.max(1, size));
    const pr = xpProgress(per);
    const left = pr.next == null ? 'максимальный уровень' : `до ${pr.level + 1} уровня: ${(pr.next - per).toLocaleString('ru-RU')} XP`;
    body.innerHTML = `
      <div class="xp-stats">
        <div class="xp-stat"><span>Всего опыта</span><b>${d.total.toLocaleString('ru-RU')} XP</b></div>
        <div class="xp-stat"><span>На персонажа (${size})</span><b>${per.toLocaleString('ru-RU')} XP</b></div>
        <div class="xp-stat"><span>Уровень</span><b>${pr.level}</b></div>
      </div>
      <div class="xp-bar" title="${pr.pct}% до следующего уровня"><i style="width:${pr.pct}%"></i></div>
      <div class="xp-sub">${esc(left)} · порог ${pr.next == null ? '—' : pr.next.toLocaleString('ru-RU') + ' XP'}</div>
      <div class="bp-sub">История начислений</div>
      <div class="xp-awards">${d.awards.length
        ? d.awards.slice(0, 12).map(a => `<div class="xp-award"><b>+${(+a.xp || 0).toLocaleString('ru-RU')} XP</b><span>${esc(a.note || '')}</span><small>${new Date(a.t || Date.now()).toLocaleDateString('ru-RU', { day:'2-digit', month:'short' })}</small></div>`).join('')
        : '<div class="hint">Пока пусто. Начислите опыт за бой или вручную.</div>'}</div>`;
  }
  function awardBattleXp(){
    const res = defeatedBattleXp();
    if(!res.defeated.length){ toast('Нет новых побеждённых противников'); return; }
    if(!res.xp){ toast('У побеждённых не указан опыт (CR)'); return; }
    addPartyXp(res.xp, 'Итог боя');
    res.defeated.forEach(p => { p.xpCounted = true; });
    if(typeof saveBattle === 'function') saveBattle();
    if(xpModal) renderXpBody();
    toast(`Начислено ${res.xp} XP за ${res.defeated.length} противников`);
  }
  function openPartyXp(opts){
    const m = ensureXpModal();
    renderXpBody();
    if(opts && opts.fromBattle){
      const res = defeatedBattleXp();
      const amt = document.getElementById('xpAmount');
      const note = document.getElementById('xpNote');
      if(amt && res.xp) amt.value = String(res.xp);
      if(note) note.value = res.defeated.length ? ('Итог боя: ' + res.defeated.length + ' противн.') : '';
    }
    openModal(m, document.activeElement);
  }

  /* ── 2. NPC на ходу ── */
  const NPC = {
    m:['Брандт','Гаррик','Освальд','Тобиас','Марло','Фенн','Дорн','Кайл','Альберт','Свен','Рюк','Эдвин','Тарн','Люций','Гром','Ян'],
    f:['Мира','Эльза','Агата','Лисса','Нора','Велда','Ирма','Сельма','Тэсса','Вьюга','Орла','Дана','Рута','Ясна','Кира','Майя'],
    last:['Камнелом','Тихий','Медвежья Лапа','Ржавый Ключ','Пепельный','Длинная Тень','Седой','Кривой Мост','Три Пера','Хромой','Совиный','Красный Клинок','Туманный','Железный Зуб','Полынь','Сухой Камыш'],
    roles:['трактирщик','стражник','купец','писарь','лекарь','кузнец','жрица','разбойник','бард','алхимик','гробовщик','староста','коробейник','наёмник','картограф','пастух','контрабандист','смотритель маяка'],
    looks:['шрам через бровь','недостаёт двух пальцев','слишком яркий плащ','всегда в перчатках','крашеные волосы','огромные усы','хромает на левую ногу','пахнет дымом и травами','золотая серьга в ухе','обгоревшая шляпа'],
    voices:['говорит быстро и глотает слова','шепчет, будто боится стен','сыплет пословицами','называет всех «друг мой»','заикается, когда врёт','говорит медленно и веско'],
    goals:['расплатиться с долгами','найти пропавшую сестру','выкупить семейную реликвию','стать главой гильдии','отомстить за старую обиду','уехать из города до зимы','собрать деньги на лечение','вернуть доброе имя','разузнать, кто убил его брата','получить место в страже'],
    quirks:['всегда торгуется до последней монеты','коллекционирует старые ключи','даёт советы, о которых не просили','боится собак','никогда не смотрит в глаза','каждый вечер ходит на кладбище','постоянно что-то жуёт','верит в приметы','записывает чужие слова в блокнот','засыпает на ходу'],
    secrets:['на самом деле служит другой фракции','видел, кто на самом деле устроил пожар','прячет в подвале беглеца','подделывает документы для богатых','его имя — фальшивка','болен неизлечимо и ищет лекарство','должен крупную сумму криминальному авторитету','слышит голос из колодца и боится его','украл реликвию у собственного ордена','знает, где спрятан клад, но не может туда вернуться']
  };
  function rnd(arr){ return arr[Math.floor(Math.random() * arr.length)]; }
  function genNpc(){
    const sex = Math.random() < 0.5 ? 'm' : 'f';
    return {
      name: rnd(NPC[sex]) + ' ' + rnd(NPC.last),
      role: rnd(NPC.roles),
      look: rnd(NPC.looks),
      voice: rnd(NPC.voices),
      goal: rnd(NPC.goals),
      quirk: rnd(NPC.quirks),
      secret: rnd(NPC.secrets)
    };
  }
  function npcText(n){
    return [
      'Кто: ' + n.role,
      'Внешность: ' + n.look,
      'Голос: ' + n.voice,
      'Цель: ' + n.goal,
      'Привычка: ' + n.quirk,
      'Секрет (только мастеру): ' + n.secret
    ].join('\n');
  }
  let npcModal = null;
  let npcCurrent = null;
  function fillNpcModal(){
    if(!npcModal || !npcCurrent) return;
    const set = (id, v) => { const el = document.getElementById(id); if(el) el.value = v; };
    set('qnName', npcCurrent.name);
    set('qnRole', npcCurrent.role);
    set('qnLook', npcCurrent.look);
    set('qnVoice', npcCurrent.voice);
    set('qnGoal', npcCurrent.goal);
    set('qnQuirk', npcCurrent.quirk);
    set('qnSecret', npcCurrent.secret);
  }
  function readNpcModal(){
    const get = id => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
    npcCurrent = {
      name: get('qnName') || 'Безымянный', role: get('qnRole'), look: get('qnLook'), voice: get('qnVoice'),
      goal: get('qnGoal'), quirk: get('qnQuirk'), secret: get('qnSecret')
    };
    return npcCurrent;
  }
  function ensureNpcModal(){
    if(npcModal && document.body.contains(npcModal)) return npcModal;
    const m = document.createElement('div');
    m.className = 'modal';
    m.hidden = true;
    m.innerHTML = `<div class="modal-box modal-md qn-box" role="dialog" aria-modal="true" aria-label="НПС на ходу">
      <div class="modal-head"><strong>НПС на ходу</strong><button type="button" class="modal-close" data-qn-close="1" aria-label="Закрыть">✕</button></div>
      <div class="qn-body">
        <label class="qn-row"><span>Имя</span><input type="text" id="qnName" maxlength="60"></label>
        <label class="qn-row"><span>Кто</span><input type="text" id="qnRole" maxlength="60"></label>
        <label class="qn-row"><span>Внешность</span><input type="text" id="qnLook" maxlength="80"></label>
        <label class="qn-row"><span>Голос</span><input type="text" id="qnVoice" maxlength="80"></label>
        <label class="qn-row"><span>Цель</span><input type="text" id="qnGoal" maxlength="80"></label>
        <label class="qn-row"><span>Привычка</span><input type="text" id="qnQuirk" maxlength="80"></label>
        <label class="qn-row qn-secret"><span>Секрет</span><input type="text" id="qnSecret" maxlength="120"></label>
      </div>
      <div class="qn-foot">
        <button type="button" data-qn-reroll="1">↻ Ещё вариант</button>
        <button type="button" data-qn-session="1">В сессию</button>
        <button type="button" data-qn-add="1" class="btn-primary">На ширму</button>
      </div>
    </div>`;
    document.body.appendChild(m);
    m.addEventListener('click', e => {
      if(e.target === m){ closeModal(m); return; }
      const t = e.target;
      if(!t || !t.closest) return;
      if(t.closest('[data-qn-close]')){ closeModal(m); return; }
      if(t.closest('[data-qn-reroll]')){ npcCurrent = genNpc(); fillNpcModal(); return; }
      if(t.closest('[data-qn-add]')){
        const n = readNpcModal();
        if(typeof makeBlock === 'function' && Array.isArray(blocks)){
          const b = makeBlock('note', 'НПС: ' + n.name);
          b.text = npcText(n);
          blocks.push(b);
          save(); render();
          closeModal(m);
          toast('НПС «' + n.name + '» добавлен на ширму');
        }
        return;
      }
      if(t.closest('[data-qn-session]')){
        const n = readNpcModal();
        const ed = document.getElementById('sessionEditor');
        if(!ed || typeof activeSessionId === 'undefined' || !activeSessionId){ toast('Сначала откройте сессию'); return; }
        const html = `<h2>НПС: ${esc(n.name)}</h2>` +
          `<div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">${esc(n.role)} — ${esc(n.goal)}</span></div>` +
          `<div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Привычка: ${esc(n.quirk)}</span></div>` +
          `<p><b>Внешность:</b> ${esc(n.look)}. <b>Голос:</b> ${esc(n.voice)}.</p>` +
          `<details class="sess-secret"><summary>Секрет мастера</summary><p>${esc(n.secret)}</p></details>`;
        ed.insertAdjacentHTML('beforeend', html);
        ed.dispatchEvent(new Event('input', { bubbles:true }));
        closeModal(m);
        toast('НПС «' + n.name + '» добавлен в сессию');
      }
    });
    npcModal = m;
    return m;
  }
  function openQuickNpc(){
    const m = ensureNpcModal();
    if(!npcCurrent) npcCurrent = genNpc();
    fillNpcModal();
    openModal(m, document.activeElement);
  }

  /* ── 3. Слайды экрана игроков ── */
  const SLIDE_KEY = 'shirma_player_slide_v1';
  const SLIDE_LABEL = { battle:'Бой', map:'Карта', handout:'Хендаут', timer:'Таймер' };
  function getSlideState(){
    const d = readJson(SLIDE_KEY, null);
    const slide = d && SLIDE_LABEL[d.slide] ? d.slide : 'battle';
    const h = d && d.handout && typeof d.handout === 'object' ? d.handout : null;
    return { slide, handout: h ? { title:String(h.title || '').slice(0, 80), text:String(h.text || '').slice(0, 4000) } : { title:'Записка', text:'' } };
  }
  function saveSlideState(st){ writeJson(SLIDE_KEY, st); }
  function timerSnapshot(){
    try{ if(window.ShiraTimer && typeof window.ShiraTimer.get === 'function') return window.ShiraTimer.get(); }catch(e){}
    return { text:'--:--', label:'Таймер', running:false, mode:'down' };
  }
  function mapSnapshotForPlayers(){
    let m = null;
    try{ m = (typeof curMap === 'function') ? curMap() : null; }catch(e){}
    if(!m) return null;
    let bg = (m.bgKey && window.mediaCache && window.mediaCache[m.bgKey]) || m.bg || '';
    if(typeof bg !== 'string' || bg.length > 1500000) bg = '';
    return {
      name: String(m.name || 'Карта').slice(0, 60),
      bg, w: Math.max(100, +m.baseW || 800), h: Math.max(100, +m.baseH || 600),
      shape: m.shape === 'square' ? 'square' : 'hex',
      feet: Math.max(1, +m.feetPerCell || 5),
      cell: Math.max(8, +((typeof window.mapCellPx === 'function' ? window.mapCellPx(m) : m.cellPx) || 36)),
      markers: (m.markers || []).filter(k => k && !k.hidden).map(k => ({
        id:String(k.id || ''), x:+k.x || 0, y:+k.y || 0, label:String(k.label || '').slice(0, 40),
        kind:(k.kind === 'pc' || k.kind === 'mob') ? k.kind : 'marker',
        color:k.color || '#7fb3e6', size:(+k.size === 2 ? 2 : 1),
        hp:k.hp != null ? +k.hp : null, hpMax:k.hpMax != null ? +k.hpMax : null,
        conds:Array.isArray(k.conds) ? k.conds.slice(0, 4) : []
      })),
      zones: (m.zones || []).map(z => ({ type:z.type, x:+z.x || 0, y:+z.y || 0, r:+z.r || 60, rot:+z.rot || 0, color:z.color || '#c0564f', feet:+z.feet || 0 })),
      fogOn: !!m.fogOn,
      fogSoft: !!m.fogSoft,
      fog: (m.fog || []).map(s => ({ mode:s.mode === 'reveal' ? 'reveal' : 'hide', type:s.type === 'fill' ? 'fill' : 'stroke', width:+s.width || 60, pts:(s.pts || []).map(p => [+p[0], +p[1]]) }))
    };
  }
  function playerExtra(){
    const st = getSlideState();
    const out = { slide:st.slide, slideLabel:SLIDE_LABEL[st.slide] };
    if(st.slide === 'map') out.map = mapSnapshotForPlayers();
    if(st.slide === 'handout') out.handout = st.handout;
    if(st.slide === 'timer') out.timer = timerSnapshot();
    return out;
  }
  function publishSlides(){
    try{ if(typeof window.publishPlayerScreen === 'function') window.publishPlayerScreen(); }catch(e){}
  }
  function setSlide(slide, handout){
    if(!SLIDE_LABEL[slide]) slide = 'battle';
    const st = getSlideState();
    st.slide = slide;
    if(handout && typeof handout === 'object'){
      st.handout = { title:String(handout.title || '').slice(0, 80), text:String(handout.text || '').slice(0, 4000) };
    }
    saveSlideState(st);
    publishSlides();
    return st;
  }
  let slideModal = null;
  function ensureSlideModal(){
    if(slideModal && document.body.contains(slideModal)) return slideModal;
    const m = document.createElement('div');
    m.className = 'modal';
    m.hidden = true;
    m.innerHTML = `<div class="modal-box modal-md pss-box" role="dialog" aria-modal="true" aria-label="Экран игроков: что показать">
      <div class="modal-head"><strong>Экран игроков: что показать</strong><button type="button" class="modal-close" data-pss-close="1" aria-label="Закрыть">✕</button></div>
      <div class="pss-body">
        <div class="pss-slides" role="group" aria-label="Слайд">
          <button type="button" data-pss-slide="battle">Бой</button>
          <button type="button" data-pss-slide="map">Карта</button>
          <button type="button" data-pss-slide="handout">Хендаут</button>
          <button type="button" data-pss-slide="timer">Таймер</button>
        </div>
        <div class="pss-handout" id="pssHandoutBox">
          <label>Заголовок <input type="text" id="pssHandoutTitle" maxlength="80" placeholder="Письмо, записка, надпись…"></label>
          <label>Текст <textarea id="pssHandoutText" rows="5" maxlength="4000" placeholder="Текст, который увидят игроки"></textarea></label>
          <label>Взять из заметки <select id="pssHandoutFrom"><option value="">— выбрать заметку —</option></select></label>
        </div>
        <div class="pss-hint hint" id="pssHint"></div>
      </div>
      <div class="pss-foot">
        <button type="button" data-pss-open="1">Открыть окно игроков</button>
        <button type="button" class="btn-primary" data-pss-apply="1">Показать игрокам</button>
      </div>
    </div>`;
    document.body.appendChild(m);
    const sync = () => {
      const st = getSlideState();
      m.querySelectorAll('[data-pss-slide]').forEach(b => {
        const on = b.dataset.pssSlide === st.slide;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      const box = m.querySelector('#pssHandoutBox');
      if(box) box.hidden = st.slide !== 'handout';
      const hint = m.querySelector('#pssHint');
      if(hint){
        hint.textContent = st.slide === 'battle' ? 'Игроки видят состав боя, раунд и последние события.'
          : st.slide === 'map' ? 'Игроки видят текущую карту с токенами, зонами и туманом.'
          : st.slide === 'handout' ? 'Игроки видят текст хендаута крупным шрифтом.'
          : 'Игроки видят таймер.';
      }
    };
    const saveHandoutFields = () => {
      const title = document.getElementById('pssHandoutTitle');
      const text = document.getElementById('pssHandoutText');
      return { title:(title && title.value.trim()) || 'Записка', text:(text && text.value) || '' };
    };
    m.addEventListener('click', e => {
      if(e.target === m){ closeModal(m); return; }
      const t = e.target;
      if(!t || !t.closest) return;
      if(t.closest('[data-pss-close]')){ closeModal(m); return; }
      const slideBtn = t.closest('[data-pss-slide]');
      if(slideBtn){
        const slide = slideBtn.dataset.pssSlide;
        if(slide === 'handout'){
          const h = saveHandoutFields();
          setSlide('handout', h);
        } else setSlide(slide);
        sync();
        return;
      }
      if(t.closest('[data-pss-apply]')){
        const st = getSlideState();
        if(st.slide === 'handout'){
          const h = saveHandoutFields();
          if(!h.text.trim()){ toast('Введите текст хендаута'); return; }
          setSlide('handout', h);
        } else publishSlides();
        closeModal(m);
        toast('Слайд «' + SLIDE_LABEL[getSlideState().slide] + '» отправлен на экран игроков');
        return;
      }
      if(t.closest('[data-pss-open]')){
        saveHandoutFieldsForOpen();
        if(typeof window.openPlayerScreen === 'function') window.openPlayerScreen();
      }
    });
    m.addEventListener('change', e => {
      const sel = e.target;
      if(!sel || sel.id !== 'pssHandoutFrom') return;
      const b = Array.isArray(blocks) ? blocks.find(x => x && x.id === sel.value) : null;
      if(!b) return;
      const title = document.getElementById('pssHandoutTitle');
      const text = document.getElementById('pssHandoutText');
      if(title) title.value = b.title || 'Записка';
      if(text) text.value = String(b.text || '').replace(/<[^>]+>/g, '').slice(0, 4000);
    });
    function saveHandoutFieldsForOpen(){
      const st = getSlideState();
      if(st.slide === 'handout'){
        const h = saveHandoutFields();
        if(h.text.trim()) setSlide('handout', h);
      }
    }
    slideModal = m;
    slideModal.__sync = sync;
    return m;
  }
  function openSlidePanel(){
    const m = ensureSlideModal();
    const st = getSlideState();
    const title = document.getElementById('pssHandoutTitle');
    const text = document.getElementById('pssHandoutText');
    if(title) title.value = st.handout.title || '';
    if(text) text.value = st.handout.text || '';
    const sel = document.getElementById('pssHandoutFrom');
    if(sel){
      const notes = (Array.isArray(blocks) ? blocks : []).filter(b => b && b.type === 'note');
      sel.innerHTML = '<option value="">— выбрать заметку —</option>' + notes.map(b => `<option value="${esc(b.id)}">${esc(b.title || 'Заметка')}</option>`).join('');
      sel.value = '';
    }
    if(m.__sync) m.__sync();
    openModal(m, document.activeElement);
  }

  /* ── 4. Рекап для игроков ── */
  function sessionRecapHtml(prev){
    if(!prev) return '';
    const d = document.createElement('div');
    d.innerHTML = prev.html || '';
    const clean = v => String(v || '').replace(/\s+/g, ' ').trim();
    const lines = [];
    const done = [...d.querySelectorAll('.org-task')].filter(t => {
      const cb = t.querySelector('input[type=checkbox]');
      return cb && (cb.checked || cb.hasAttribute('checked'));
    }).map(t => clean(t.textContent)).filter(Boolean);
    const summary = [];
    [...d.querySelectorAll('h1,h2,h3')].forEach(h => {
      if(!/итог|итоги|результат/i.test(h.textContent || '')) return;
      let n = h.nextElementSibling;
      while(n && !/^H[1-3]$/.test(n.tagName)){
        const txt = clean(n.textContent);
        if(txt) summary.push(txt);
        n = n.nextElementSibling;
      }
    });
    const secrets = [...d.querySelectorAll('details.sess-secret')]
      .filter(det => det.getAttribute('data-revealed') === '1')
      .map(det => { const s = det.querySelector('summary'); return clean(s ? s.textContent : det.textContent); })
      .filter(Boolean);
    if(summary.length) summary.slice(0, 5).forEach(t => lines.push(t));
    if(done.length) lines.push('Сделано: ' + done.slice(0, 8).join('; ') + '.');
    if(secrets.length) lines.push('Раскрыто: ' + secrets.slice(0, 5).join('; ') + '.');
    if(!lines.length){
      const plain = clean(d.textContent);
      if(plain) lines.push(plain.slice(0, 420) + (plain.length > 420 ? '…' : ''));
    }
    if(!lines.length) return '';
    const dateTxt = prev.date ? ' · ' + esc(prev.date) : '';
    return `<h2>Что было в прошлый раз</h2><p><i>«${esc(prev.title || 'Прошлая сессия')}»${dateTxt}</i></p><ul>${lines.map(t => '<li>' + esc(t) + '</li>').join('')}</ul>`;
  }
  function prevSessionForRecap(){
    if(typeof sessions === 'undefined' || !Array.isArray(sessions)) return null;
    const cur = sessions.find(s => s.id === activeSessionId);
    const others = sessions.filter(s => s !== cur);
    if(!others.length) return null;
    const dateKey = s => String(s.date || '') || new Date(s.updated || s.created || 0).toISOString().slice(0, 10);
    others.sort((a, b) => dateKey(b).localeCompare(dateKey(a)) || ((b.updated || b.created || 0) - (a.updated || a.created || 0)));
    if(cur){
      const curKey = dateKey(cur);
      const earlier = others.find(s => dateKey(s) < curKey);
      if(earlier) return earlier;
      const curStamp = cur.created || cur.updated || 0;
      const prevByTime = others.find(s => (s.updated || s.created || 0) <= curStamp);
      if(prevByTime) return prevByTime;
    }
    return others[0];
  }
  function insertPlayerRecap(){
    const ed = document.getElementById('sessionEditor');
    if(!ed || typeof activeSessionId === 'undefined' || !activeSessionId){ toast('Сначала откройте сессию'); return false; }
    const prev = prevSessionForRecap();
    if(!prev){ toast('Нет прошлой сессии для рекапа'); return false; }
    const html = sessionRecapHtml(prev);
    if(!html){ toast('В прошлой сессии не нашлось итогов для рекапа'); return false; }
    ed.insertAdjacentHTML('beforeend', html);
    ed.dispatchEvent(new Event('input', { bubbles:true }));
    toast('Рекап из «' + (prev.title || 'прошлой сессии') + '» добавлен');
    return true;
  }

  /* ── 5. Подсказки правил ── */
  let ruleTipModal = null;
  function showRuleTip(id){
    const data = Array.isArray(window.RULES_DATA) ? window.RULES_DATA : [];
    const r = data.find(x => x && x.id === id);
    if(!r){ toast('Статья правил не найдена'); return; }
    if(!ruleTipModal || !document.body.contains(ruleTipModal)){
      const m = document.createElement('div');
      m.className = 'modal';
      m.hidden = true;
      m.innerHTML = `<div class="modal-box modal-md rule-tip-box" role="dialog" aria-modal="true" aria-label="Подсказка правил">
        <div class="modal-head"><strong data-rt-title="1">Правило</strong><button type="button" class="modal-close" data-rt-close="1" aria-label="Закрыть">✕</button></div>
        <div class="rt-body"><div class="rt-short" data-rt-short="1"></div><div class="rt-full" data-rt-full="1"></div></div>
        <div class="rt-foot"><button type="button" data-rt-more="1">Открыть в справочнике</button><button type="button" class="btn-primary" data-rt-ok="1">Понятно</button></div>
      </div>`;
      document.body.appendChild(m);
      m.addEventListener('click', e => {
        if(e.target === m){ closeModal(m); return; }
        const t = e.target;
        if(!t || !t.closest) return;
        if(t.closest('[data-rt-close]') || t.closest('[data-rt-ok]')){ closeModal(m); return; }
        if(t.closest('[data-rt-more]')){
          const rid = m.dataset.ruleId || '';
          closeModal(m);
          if(typeof window.openRulesPanel === 'function') window.openRulesPanel(rid);
        }
      });
      ruleTipModal = m;
    }
    ruleTipModal.dataset.ruleId = r.id;
    ruleTipModal.querySelector('[data-rt-title]').textContent = r.title || 'Правило';
    ruleTipModal.querySelector('[data-rt-short]').textContent = r.short || '';
    const full = String(r.body || '').split('\n\n').slice(0, 3).join('\n\n');
    ruleTipModal.querySelector('[data-rt-full]').textContent = full.length > 900 ? full.slice(0, 900) + '…' : full;
    openModal(ruleTipModal, document.activeElement);
  }

  /* ── 6. История последних бросков в шапке ── */
  function renderRollHistory(){
    const panel = document.getElementById('rollHistPanel');
    const cnt = document.getElementById('rollHistCount');
    if(!panel) return;
    const arr = Array.isArray(rollHistory) ? rollHistory.slice(-10).reverse() : [];
    panel.innerHTML = arr.length
      ? arr.map(t => `<div class="rh-item">${esc(t)}</div>`).join('')
      : '<div class="rh-empty">Пока нет бросков. Бросьте кости или введите в палитру «2d6+3».</div>';
    if(cnt){ cnt.hidden = !arr.length; cnt.textContent = String(arr.length); }
  }
  (function bindRollHistory(){
    const btn = document.getElementById('rollHistBtn');
    const panel = document.getElementById('rollHistPanel');
    if(!btn || !panel) return;
    renderRollHistory();
    btn.addEventListener('click', e => {
      e.stopPropagation();
      renderRollHistory();
      const open = !panel.classList.contains('open');
      panel.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', e => {
      if(!panel.classList.contains('open')) return;
      if(panel.contains(/** @type {Node} */ (e.target)) || btn.contains(/** @type {Node} */ (e.target))) return;
      panel.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
    });
    document.addEventListener('keydown', e => {
      if(e.key === 'Escape' && panel.classList.contains('open')){
        panel.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  })();

  /* ── Привязки кнопок ── */
  document.getElementById('battleXpBtn')?.addEventListener('click', () => openPartyXp());
  document.getElementById('battleSlidesBtn')?.addEventListener('click', () => openSlidePanel());
  document.getElementById('sessionRecapBtn')?.addEventListener('click', () => insertPlayerRecap());

  window.ShiraDm = {
    getPartyXp, addPartyXp, openPartyXp, awardBattleXp, partySize, levelForXp, xpProgress,
    genNpc, openQuickNpc, npcText,
    playerExtra, setSlide, getSlideState, openSlidePanel, mapSnapshotForPlayers,
    insertPlayerRecap, sessionRecapHtml, showRuleTip, renderRollHistory
  };
  Object.assign(window, { openPartyXp, openQuickNpc, showRuleTip, renderRollHistory });
})();
export {};
