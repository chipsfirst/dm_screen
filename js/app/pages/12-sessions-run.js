import { findSession, persistSessions } from './12-sessions-storage.js';
import { isSessionHeading, hydrateSessionImages } from './12-sessions-html.js';
import { syncSessionEdit } from './12-sessions-rail.js';
import { rollSessionDiceButton } from './12-sessions-blocks.js';

/* Просмотр отделён от редактора. Правки шагов проходят через штатный обработчик. */
(function(){
  const reader = document.getElementById('sessionReader');
  const editor = document.getElementById('sessionEditor');
  const content = document.getElementById('runContent');
  const menu = document.getElementById('runScenes');
  const note = document.getElementById('runNote');
  const prev = document.getElementById('runPrev');
  const next = document.getElementById('runNext');
  const drafts = new WeakMap();
  let scenes = [];
  let index = 0;
  let session;

  function splitScenes(){
    const result = [];
    for(const node of editor.childNodes){
      if(isSessionHeading(node)){
        result.push({ title:node.textContent.trim() || 'Без названия', heading:node, nodes:[] });
        continue;
      }
      if(!result.length && !node.textContent.trim() && !node.querySelector?.('img,input') && node.nodeName !== 'IMG') continue;
      if(!result.length) result.push({ title:'Вступление', nodes:[] });
      result[result.length-1].nodes.push(node);
    }
    if(!result.length) result.push({title:'Начало',nodes:[]});
    if(result.length === 1 && !result[0].heading) result[0].title = 'Вся сессия';
    return result;
  }

  function copyBlock(node){
    const copy = node.cloneNode(true);
    if(copy.nodeType !== 1) return copy;
    const controls = 'input.org-check,input.org-secret-done,button.sess-dice';
    const source = [node,...node.querySelectorAll(controls)].filter(el => el.matches(controls));
    [copy,...copy.querySelectorAll(controls)].filter(el => el.matches(controls)).forEach((el,i) => {
      const original = source[i];
      if(el.matches('input')){
        el.checked = original.checked;
        el.addEventListener('change', () => {
          if(!editor.contains(original)) return;
          original.checked = el.checked;
          original.dispatchEvent(new Event('change', {bubbles:true}));
          updatePosition();
        });
      }else{
        el.addEventListener('click', () => {
          if(!editor.contains(original)) return;
          rollSessionDiceButton(original);
          el.textContent = original.textContent;
        });
      }
    });
    for(const el of [copy,...copy.querySelectorAll('*')]){
      el.removeAttribute('id');
      el.removeAttribute('contenteditable');
      el.classList.remove('org-hidden','org-closed');
      if(el.matches('details.sess-secret')) el.open = false;
    }
    copy.querySelectorAll('.org-task-del,.org-task-grip').forEach(el => el.remove());
    return copy;
  }
  function updatePosition(){
    const tasks = content.querySelectorAll('.org-check');
    const done = content.querySelectorAll('.org-check:checked').length;
    document.getElementById('runPosition').textContent = 'Сцена ' + (index+1) + ' из ' + scenes.length +
      (tasks.length ? ' · Шаги ' + done + '/' + tasks.length : '');
  }
  function jump(to){
    index = Math.max(0, Math.min(to, scenes.length-1));
    const scene = scenes[index];
    session.runScene = {index, title:scene.title};
    persistSessions();
    menu.selectedIndex = index;
    prev.disabled = index === 0;
    next.disabled = index === scenes.length-1;
    note.value = drafts.get(session)?.get(index) || '';
    const title = document.createElement('h2');
    title.textContent = scene.title;
    content.replaceChildren(title, ...scene.nodes.map(copyBlock));
    if(!scene.nodes.length){
      const empty = document.createElement('p');
      empty.className = 'hint';
      empty.textContent = 'Запишите заметку ниже. Чтобы разделить текст на сцены, добавьте заголовки в редакторе.';
      content.append(empty);
    }
    hydrateSessionImages(content);
    content.scrollTop = 0;
    updatePosition();
  }
  function start(taskIndex){
    session = findSession(activeSessionId);
    if(!session){ toast('Создайте сессию для начала игры'); return; }
    scenes = splitScenes();
    const last = session.runScene;
    const byName = scenes.findIndex(scene => scene.title === last?.title);
    const saved = Number.isInteger(last?.index) ? last.index : 0;
    const target = scenes[saved]?.title === last?.title || byName < 0 ? saved : byName;
    menu.replaceChildren(...scenes.map((scene,i) => new Option((i+1) + '. ' + scene.title, String(i))));
    document.getElementById('runTitle').textContent = session.title || 'Сессия';
    reader.hidden = false;
    const task = Number.isInteger(taskIndex) ? editor.querySelectorAll('.org-task')[taskIndex] : null;
    const taskScene = task ? scenes.findIndex(scene => scene.nodes.some(node => node.contains(task))) : -1;
    jump(taskScene >= 0 ? taskScene : target);
    if(taskScene >= 0){
      const offset = scenes[taskScene].nodes.flatMap(node => node.nodeType === 1
        ? [node,...node.querySelectorAll('.org-task')].filter(el => el.matches('.org-task')) : []).indexOf(task);
      const row = content.querySelectorAll('.org-task')[offset];
      if(row){
        row.classList.add('run-highlight');
        row.scrollIntoView({block:'center'});
      }
    }
    menu.focus({preventScroll:true});
  }
  note.addEventListener('input', () => {
    if(!drafts.has(session)) drafts.set(session,new Map());
    drafts.get(session).set(index,note.value);
  });
  document.getElementById('runNoteForm').addEventListener('submit', event => {
    event.preventDefault();
    const text = note.value.trim();
    if(!text || session !== findSession(activeSessionId)) return;
    const boundary = scenes[index+1]?.heading;
    if(boundary && !editor.contains(boundary)){ start(); return; }
    const p = document.createElement('p');
    p.textContent = text;
    editor.insertBefore(p, boundary || null);
    syncSessionEdit();
    drafts.get(session)?.delete(index);
    scenes = splitScenes();
    jump(index);
    content.scrollTop = content.scrollHeight;
    toast('Заметка добавлена в сцену');
  });
  prev.addEventListener('click', () => jump(index-1));
  next.addEventListener('click', () => jump(index+1));
  menu.addEventListener('change', () => jump(menu.selectedIndex));
  document.getElementById('sessionRun').addEventListener('click', () => start());
  reader.addEventListener('run-task', event => start(/** @type {CustomEvent} */ (event).detail));
  document.getElementById('runEdit').addEventListener('click', () => {
    reader.hidden = true;
    const target = scenes[index].heading || editor;
    target.scrollIntoView({block:'start'});
    editor.focus({preventScroll:true});
  });
  reader.querySelectorAll('[data-run-tab]').forEach(btn => btn.addEventListener('click', () => showTab(btn.dataset.runTab)));
  document.getElementById('runDice').addEventListener('click', event => {
    event.stopPropagation();
    document.getElementById('diceTrayToggle').click();
  });
})();
