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
        <label class="qn-row"><span>Внешность</span><textarea rows="2" id="qnLook" maxlength="80"></textarea></label>
        <label class="qn-row"><span>Голос</span><textarea rows="2" id="qnVoice" maxlength="80"></textarea></label>
        <label class="qn-row"><span>Цель</span><textarea rows="2" id="qnGoal" maxlength="80"></textarea></label>
        <label class="qn-row"><span>Привычка</span><textarea rows="2" id="qnQuirk" maxlength="80"></textarea></label>
        <label class="qn-row qn-secret"><span>Секрет</span><textarea rows="2" id="qnSecret" maxlength="120"></textarea></label>
      </div>
      <div class="qn-foot">
        <button type="button" data-qn-reroll="1">↻ Ещё вариант</button>
        <button type="button" data-qn-session="1">В сессию</button>
        <button type="button" data-qn-add="1" class="btn-primary">На ширму</button>
      </div>
    </div>`;
    document.body.appendChild(m);
    m.addEventListener('input', readNpcModal);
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
  function openQuickNpc(prefill){
    const m = ensureNpcModal();
    if(prefill && typeof prefill === 'object'){
      npcCurrent = Object.assign({ name:'', role:'', look:'', voice:'', goal:'', quirk:'', secret:'' }, prefill);
    } else if(!npcCurrent) npcCurrent = genNpc();
    fillNpcModal();
    openModal(m, document.activeElement);
  }

  /* ── 2b. Быстрая импровизация: единый генератор (14-generators.js) ── */
  function openImprov(tab){
    if(typeof window.openGenerators === 'function'){ window.openGenerators(tab); return; }
    toast('Генераторы недоступны');
  }

  /* ── 3. Слайды экрана игроков: см. 42-dm-kit-slides.js ── */

  /* ── Привязки кнопок ── */
  document.getElementById('battleXpBtn')?.addEventListener('click', () => openPartyXp());
  document.getElementById('battlePlayerScreen')?.addEventListener('click', () => openSlidePanel());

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
