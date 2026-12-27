import { ShiraHtml } from '../core/00-html.js';
import { getPartyXp, addPartyXp, openPartyXp, awardBattleXp, partySize, levelForXp, xpProgress } from './42-dm-kit-xp.js';
import { showRuleTip, renderRollHistory } from './42-dm-kit-tips.js';
import { sessionRecapHtml, insertPlayerRecap } from './42-dm-kit-recap.js';
import { playerExtra, setSlide, getSlideState, openSlidePanel, mapSnapshotForPlayers } from './42-dm-kit-slides.js';
/* ═══ Инструменты мастера: опыт партии, NPC на ходу, слайды экрана игроков,
       рекап для игроков, подсказки правил и история бросков ═══ */
(function(){
  const esc = ShiraHtml.esc;

  /* ── 1. Трекер опыта партии: см. 42-dm-kit-xp.js ── */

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

  /* ── 2b. Быстрая импровизация: НПС, имя, зацепка, лут, слух ── */
  const IMPROV = {
    hooks: [
      'Хозяин таверны просит найти дочь, которая ушла к старой мельнице и не вернулась.',
      'На городской стене появилась надпись на неизвестном языке — к утру её уже переписывают.',
      'Купцу нужны провожатые: его повозка с «обычным товаром» слишком часто ломается.',
      'Сторож колодца уверяет, что из глубины кто-то называет имена жителей.',
      'В гильдии недосчитываются одного архива, а виноват во всём назначен новый ученик.',
      'На кладбище по ночам горит один и тот же фонарь, хотя туда никто не ходит.',
      'Из порта ушло судно без команды, но с полным трюмом пассажиров.',
      'Сын мельника нашёл в реке кольцо с гербом барона, которого считают пропавшим.',
      'Дети видели в лесу рыцаря без головы, который просит передать письмо.',
      'В городе открылась лавка, где покупают воспоминания — и платят слишком щедро.',
      'Священник просит охранять ночную службу: на прошлой неделе свечи погасли сами.',
      'Картограф предлагает купить карту подземелья, которое ещё никому не удалось найти.'
    ],
    loot: [
      'Потемневший ключ с гравировкой «не открывай третью дверь».',
      'Серебряная монета, на которой с каждой стороны выбит орёл.',
      'Флакон чернил: любое написанное им слово нельзя стереть водой.',
      'Обрывок карты с одной отмеченной точкой и подписью «здесь».',
      'Платок с вышитым девизом исчезнувшего дома.',
      'Кожаный браслет с тремя пустыми гнёздами для камней.',
      'Дневник на незнакомом языке; последняя страница вырвана.',
      'Медальон с портретом человека, которого никто из партии не узнаёт.',
      'Странная свеча: горит синим и не уменьшается.',
      'Деревянная фигурка ворона с маленьким тайником в основании.',
      'Приглашение на закрытый бал без указанного дома.',
      'Осколок зеркала: в нём отражается не всё, что есть в комнате.'
    ],
    travelWeather: [
      'Ясное небо, лёгкий ветер с востока',
      'Низкие серые тучи, моросит мелкий дождь',
      'Густой туман, видно не дальше десяти шагов',
      'Резкий холодный ветер, к ночи ждут заморозки',
      'Душно и тихо перед грозой',
      'Снежная крупа, дорога скользкая',
      'Палящее солнце, пыль столбом',
      'Тёплый вечер, светлячки над травой'
    ],
    travelTime: [
      'Раннее утро, солнце только встаёт',
      'Полдень, деревни и трактиры на пути',
      'Сумерки, пора искать ночлег',
      'Глубокая ночь, факелы едва освещают дорогу',
      'Послеполуденная жара, путники то и дело просят привал'
    ],
    travelEvents: [
      'На обочине лежит перевёрнутая повозка, следы уходят в лес.',
      'У моста стоит стражник и просит «дорожный сбор» — по виду разбойник.',
      'Впереди слышен колокольчик: бродячий торговец ведёт мула с товарами.',
      'На дороге — свежие следы крупного зверя, уходящие к ручью.',
      'У костра сидит старик и предлагает рассказать судьбу за одну монету.',
      'Дорогу перекопали: крестьяне чинят мост и просят помочь за ужин.',
      'Из тумана выходит заблудившийся путник и просит проводить до деревни.',
      'На указателе кто-то дописал название деревни, которой нет на карте.',
      'Стая ворон кружит над одиноким амбаром в стороне от тракта.',
      'На привале кто-то оставил тёплый костёр и свежие следы — люди ушли недавно.',
      'У ручья сидит ребёнок и говорит, что его семья ушла в пещеру и не вернулась.',
      'Караван нагоняет партию и предлагает идти вместе до следующего города.'
    ],
    rumors: [
      'Говорят, старый трактирщик знает, кто на самом деле платит за ночные патрули.',
      'Крестьяне шепчутся, что в новый месяц на дороге снова появится серый всадник.',
      'В гильдии считают, что пропавшие корабли не тонут, а уходят в другое море.',
      'Говорят, в подвале ратуши есть дверь, которую замуровали после большого пожара.',
      'Служанка в замке рассказывает, что по ночам в часовне кто-то переставляет стулья.',
      'Старый охотник уверяет, что волки в этом году боятся заходить в восточный лес.',
      'В порту судачат, что капитан с чёрными парусами платит золотом, а не серебром.',
      'Говорят, лекарь продаёт одно и то же снадобье и бедным, и знатным — и всем помогает.',
      'В таверне спорят, чей герб был на щите, найденном у разбитого моста.',
      'Говорят, колокол на старой башне звонит сам в ту ночь, когда кто-то нарушает клятву.',
      'В лавке травника уверяют, что цветок с северного болота исполняет одно желание — но не говорит какое.',
      'Дети поют песенку о короле, который спит под холмом и ждёт, когда его разбудят.'
    ]
  };
  const IMPROV_TABS = { npc:'НПС', name:'Имя', hook:'Зацепка', loot:'Лут', rumor:'Слух', travel:'Дорога' };
  let improvModal = null;
  let improvTab = 'npc';
  let improvCurrent = null;

  function improvEntry(tab){
    if(tab === 'npc'){
      const n = genNpc();
      return {
        title: n.name, subtitle: n.role,
        lines: [
          ['Внешность', n.look], ['Голос', n.voice], ['Цель', n.goal],
          ['Привычка', n.quirk], ['Секрет мастера', n.secret]
        ],
        text: 'НПС: ' + n.name + ' (' + n.role + ')\n' + npcText(n),
        blockTitle: 'НПС: ' + n.name
      };
    }
    if(tab === 'name'){
      const name = rnd(NPC.m) + ' ' + rnd(NPC.last);
      return {
        title: name, subtitle: 'Имя для НПС',
        lines: [], text: 'Имя: ' + name, blockTitle: 'Имя: ' + name
      };
    }
    if(tab === 'hook'){
      const v = rnd(IMPROV.hooks);
      return { title: v, subtitle: 'Зацепка для сцены', lines: [], text: 'Зацепка: ' + v, blockTitle: 'Зацепка: ' + v.slice(0, 44) };
    }
    if(tab === 'loot'){
      const v = rnd(IMPROV.loot);
      return { title: v, subtitle: 'Необычная добыча', lines: [], text: 'Добыча: ' + v, blockTitle: 'Добыча: ' + v.slice(0, 44) };
    }
    if(tab === 'travel'){
      const weather = rnd(IMPROV.travelWeather), time = rnd(IMPROV.travelTime), event = rnd(IMPROV.travelEvents);
      return {
        title: weather, subtitle: 'Дорога и погода',
        lines: [['Время', time], ['Погода', weather], ['Событие в пути', event]],
        text: 'Дорога\nПогода: ' + weather + '\nВремя: ' + time + '\nСобытие: ' + event,
        blockTitle: 'Дорога: ' + weather.slice(0, 36)
      };
    }
    const v = rnd(IMPROV.rumors);
    return { title: v, subtitle: 'Слух для таверны', lines: [], text: 'Слух: ' + v, blockTitle: 'Слух: ' + v.slice(0, 44) };
  }

  function ensureImprovModal(){
    if(improvModal && document.body.contains(improvModal)) return improvModal;
    const m = document.createElement('div');
    m.className = 'modal';
    m.hidden = true;
    m.innerHTML = `<div class="modal-box improv-box" role="dialog" aria-modal="true" aria-label="Импровизация">
      <div class="modal-head"><strong>Импровизация</strong><button type="button" class="modal-close" data-improv-close="1" aria-label="Закрыть">✕</button></div>
      <div class="improv-tabs" role="tablist" aria-label="Что придумать">
        ${Object.keys(IMPROV_TABS).map(k => `<button type="button" role="tab" data-improv-tab="${k}">${IMPROV_TABS[k]}</button>`).join('')}
      </div>
      <div class="improv-result" data-improv-result="1" aria-live="polite"></div>
      <div class="improv-foot">
        <button type="button" data-improv-copy="1" title="Скопировать текст в буфер обмена">Скопировать</button>
        <button type="button" data-improv-reroll="1">↻ Ещё вариант</button>
        <button type="button" data-improv-add="1" class="btn-primary">На ширму</button>
      </div>
    </div>`;
    document.body.appendChild(m);
    m.addEventListener('click', e => {
      if(e.target === m){ closeModal(m); return; }
      const t = e.target;
      if(!t || !t.closest) return;
      if(t.closest('[data-improv-close]')){ closeModal(m); return; }
      const tabBtn = t.closest('[data-improv-tab]');
      if(tabBtn){ improvTab = tabBtn.dataset.improvTab; improvCurrent = improvEntry(improvTab); renderImprov(); return; }
      if(t.closest('[data-improv-reroll]')){ improvCurrent = improvEntry(improvTab); renderImprov(); return; }
      if(t.closest('[data-improv-copy]')){
        const text = (improvCurrent && improvCurrent.text) || '';
        if(!text) return;
        const done = () => toast('Скопировано в буфер');
        try{
          if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(()=>{ toast('Не удалось скопировать'); });
          else { toast('Буфер обмена недоступен'); }
        }catch(err){ toast('Не удалось скопировать'); }
        return;
      }
      if(t.closest('[data-improv-add]')){
        const cur = improvCurrent;
        if(!cur) return;
        if(typeof makeBlock === 'function' && Array.isArray(blocks)){
          const b = makeBlock('note', cur.blockTitle || 'Импровизация');
          b.text = cur.text || '';
          blocks.push(b);
          save(); render();
          toast('Добавлено на ширму');
        }
      }
    });
    improvModal = m;
    return m;
  }

  function renderImprov(){
    const m = improvModal;
    if(!m || !improvCurrent) return;
    m.querySelectorAll('[data-improv-tab]').forEach(b => {
      const on = b.dataset.improvTab === improvTab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const box = m.querySelector('[data-improv-result]');
    if(!box) return;
    const c = improvCurrent;
    const lines = (c.lines || []).map(([k, v]) => `<div class="improv-line"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
    box.innerHTML = `<div class="improv-kicker">${esc(c.subtitle || '')}</div>
      <div class="improv-title">${esc(c.title || '')}</div>
      ${lines ? `<div class="improv-lines">${lines}</div>` : ''}`;
  }

  function openImprov(tab){
    const m = ensureImprovModal();
    if(tab && IMPROV_TABS[tab]) improvTab = tab;
    improvCurrent = improvEntry(improvTab);
    renderImprov();
    openModal(m, document.activeElement);
  }

  /* ── 3. Слайды экрана игроков: см. 42-dm-kit-slides.js ── */

  /* ── Привязки кнопок ── */
  document.getElementById('battleXpBtn')?.addEventListener('click', () => openPartyXp());
  document.getElementById('battlePlayerScreen')?.addEventListener('click', () => openSlidePanel());
  document.getElementById('sessionRecapBtn')?.addEventListener('click', () => insertPlayerRecap());

  window.ShiraDm = {
    getPartyXp, addPartyXp, openPartyXp, awardBattleXp, partySize, levelForXp, xpProgress,
    genNpc, openQuickNpc, npcText,
    openImprov,
    playerExtra, setSlide, getSlideState, openSlidePanel, mapSnapshotForPlayers,
    insertPlayerRecap, sessionRecapHtml, showRuleTip, renderRollHistory
  };
  Object.assign(window, { openPartyXp, openQuickNpc, openImprov, showRuleTip, renderRollHistory });
})();
export {};
