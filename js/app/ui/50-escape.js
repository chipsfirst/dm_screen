import { ShiraHtml } from '../core/00-html.js';
import { GenTables } from '../pages/14-generators-tables.js';
import { GenImprov } from '../pages/14-generators-improv.js';

/* Импровизация в одну кнопку: НПС, событие, слух, находка и осложнение. */
(function(){
  const modal = document.getElementById('escapeModal');
  const body = document.getElementById('escapeBody');
  const closeBtn = document.getElementById('escapeClose');
  const refreshBtn = document.getElementById('escapeRefresh');
  if(!modal || !body) return;
  const esc = ShiraHtml.esc;
  const ORDER = ['npc', 'event', 'rumor', 'find', 'complication'];
  const LABELS = { npc:'НПС', event:'Событие', rumor:'Слух', find:'Находка', complication:'Осложнение' };
  const EVENTS = [
    'В дверь стучит запыхавшийся посыльный: за помощью пришли из соседней деревни.',
    'На улице поднимается шум — кто-то уводит лошадь со двора.',
    'Из-за угла выходит старый знакомый, которого все считали погибшим.',
    'Небо резко темнеет, начинается ливень; дорога превращается в грязь.',
    'Стражник останавливает партию и требует объяснить, что они делают в этом месте.',
    'Вдалеке звучит колокол: в городе объявили тревогу.',
    'Из окна соседнего дома вылетает записка, привязанная к камню.',
    'Земля под ногами дрожит — где-то обвалился подземный ход.',
    'Среди прохожих мелькает фигура в плаще, старательно отводящая взгляд.',
    'Кто-то поспешно закрывает дверь, и за ней слышится торопливый шёпот.',
    'Над крышами поднимается столб дыма — горит дальний склад.',
    'Внезапно гаснут все фонари на улице, и в темноте раздаётся смех.'
  ];
  const COMPLICATIONS = [
    'На выполнение неожиданно остаётся мало времени — через час сюда придёт стража.',
    'Нужен человек, который согласится помочь, но у него есть своё условие.',
    'Проход перекрыт, и придётся искать обход через опасное место.',
    'За партией увязывается хвост — кто-то следит издалека.',
    'Подходящий предмет или ключ оказывается сломан.',
    'Союзник узнаёт партию, но делает вид, что не рад встрече.',
    'Погода портит план: видимость падает, следы смывает.',
    'Кто-то из местных узнаёт героя и требует объяснений при всех.',
    'Цена или услуга оказывается выше ожидаемой — нужен новый козырь.',
    'В дело вмешивается третья сторона со своими интересами.',
    'Вместо нужной цели партия находит ложный след и теряет время.',
    'Один из спутников случайно выдаёт лишнюю деталь плана.'
  ];
  function pick(list){ return list[Math.floor(Math.random() * list.length)]; }
  function stripPrefix(text, re){ return String(text || '').replace(re, '').trim(); }
  function generate(kind){
    if(kind === 'npc'){
      const r = GenTables.npc();
      return { label:LABELS.npc, text:r.text };
    }
    if(kind === 'event') return { label:LABELS.event, text:pick(EVENTS) };
    if(kind === 'rumor'){
      const r = GenImprov.rumor();
      return { label:LABELS.rumor, text:stripPrefix(r.text, /^Слух:\s*/) };
    }
    if(kind === 'find'){
      const r = GenImprov.loot();
      return { label:LABELS.find, text:stripPrefix(r.text, /^(?:Добыча|Находка):\s*/) };
    }
    return { label:LABELS.complication, text:pick(COMPLICATIONS) };
  }
  let rolls = {};
  function rollAll(){ ORDER.forEach(kind => { rolls[kind] = generate(kind); }); }
  function render(){
    body.innerHTML = ORDER.map(kind => {
      const item = rolls[kind];
      const wide = kind === 'npc' ? ' escape-card-wide' : '';
      return `<article class="escape-card${wide}" data-escape-kind="${kind}">
        <div class="escape-card-head">
          <span class="escape-kind">${esc(item.label)}</span>
          <button type="button" class="escape-reroll" data-escape-reroll="${kind}" title="Сгенерировать другой вариант">Другое</button>
        </div>
        <p>${esc(item.text)}</p>
        <button type="button" class="escape-save" data-escape-save="${kind}">В текущую сцену</button>
      </article>`;
    }).join('');
  }
  function openEscape(){
    rollAll();
    render();
    if(typeof openModal === 'function') openModal(modal, document.activeElement);
    else modal.hidden = false;
  }
  function closeEscape(){
    if(typeof closeModal === 'function') closeModal(modal);
    else modal.hidden = true;
  }
  body.addEventListener('click', e => {
    const reroll = e.target.closest('[data-escape-reroll]');
    if(reroll){
      const kind = reroll.dataset.escapeReroll;
      if(ORDER.includes(kind)){
        rolls[kind] = generate(kind);
        render();
      }
      return;
    }
    const save = e.target.closest('[data-escape-save]');
    if(save){
      const kind = save.dataset.escapeSave;
      const item = rolls[kind];
      if(!item) return;
      const ok = !!(window.ShiraRun && typeof window.ShiraRun.append === 'function' && window.ShiraRun.append(item.text, item.label));
      if(ok){
        save.textContent = 'Добавлено';
        save.disabled = true;
        toast('Добавлено в текущую сцену: ' + item.label);
      }else{
        toast('Сначала откройте сессию и сцену');
      }
    }
  });
  refreshBtn?.addEventListener('click', () => { rollAll(); render(); });
  closeBtn?.addEventListener('click', closeEscape);
  modal.addEventListener('click', e => { if(e.target === modal) closeEscape(); });
  window.openEscapePanel = openEscape;
  window.closeEscapePanel = closeEscape;
})();
