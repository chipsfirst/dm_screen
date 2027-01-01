import { findSession, persistSessions, scheduleSaveSessions } from './12-sessions-storage.js';
import { isSessionHeading, hydrateSessionImages } from './12-sessions-html.js';
import { syncSessionEdit } from './12-sessions-rail.js';
import { rollSessionDiceButton } from './12-sessions-blocks.js';
import { ShiraStore } from '../core/00-storage.js';
import { ShiraHtml } from '../core/00-html.js';
import { loadPreparedBattles, startPreparedBattle } from './13-battle-prepared.js';

/* Просмотр отделён от редактора. Правки шагов проходят через штатный обработчик. */
(function(){
  const reader = document.getElementById('sessionReader');
  const editor = document.getElementById('sessionEditor');
  const content = document.getElementById('runContent');
  const menu = document.getElementById('runScenes');
  const note = document.getElementById('runNote');
  const prev = document.getElementById('runPrev');
  const next = document.getElementById('runNext');
  const sceneLinksBox = document.getElementById('runSceneLinks');
  const sceneToolsModal = document.getElementById('sceneToolsModal');
  const DRAFT_KEY = 'shirma_session_run_drafts_v1';
  const MAP_SCENES_KEY = 'shirma_map_scenes_v1';
  const AMBIENCE_NAMES = { tavern:'Таверна', rain:'Дождь', forest:'Лес', cave:'Пещера' };
  const esc = ShiraHtml.esc;
  let drafts = loadDrafts();
  let scenes = [];
  let index = 0;
  let session;
  let appliedSceneKey = '';

  function loadDrafts(){
    const saved = ShiraStore.json(DRAFT_KEY, {});
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  }
  function draftText(sessionId, sceneIndex){
    const list = drafts[sessionId];
    return list && typeof list[sceneIndex] === 'string' ? list[sceneIndex] : '';
  }
  function setDraft(sessionId, sceneIndex, text){
    if(!sessionId) return;
    const list = drafts[sessionId] && typeof drafts[sessionId] === 'object' ? drafts[sessionId] : {};
    if(text) list[sceneIndex] = text;
    else delete list[sceneIndex];
    if(Object.keys(list).length) drafts[sessionId] = list;
    else delete drafts[sessionId];
    ShiraStore.setJson(DRAFT_KEY, drafts);
  }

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

  /* ── Привязанные к сцене инструменты ── */
  function sceneKey(idx){
    const title = scenes[idx]?.title || '';
    let occurrence = 0;
    for(let i = 0; i < idx; i++) if((scenes[i]?.title || '') === title) occurrence++;
    return title + '#' + occurrence;
  }
  function loadMapScenes(){
    try{
      const list = JSON.parse(ShiraStore.text(MAP_SCENES_KEY) || '[]');
      return Array.isArray(list) ? list.filter(s => s && typeof s === 'object' && s.id && s.snapshot).slice(0, 20) : [];
    }catch(e){ return []; }
  }
  /**
   * @param {*} raw
   * @returns {{mapSceneId:string, preparedBattleId:string, ambience:string, cast:string}|null}
   */
  function cleanSceneLink(raw){
    if(!raw || typeof raw !== 'object') return null;
    const mapSceneId = String(raw.mapSceneId || '').slice(0, 80);
    const preparedBattleId = String(raw.preparedBattleId || '').slice(0, 80);
    const ambience = AMBIENCE_NAMES[raw.ambience] ? raw.ambience : '';
    const cast = String(raw.cast || '').trim().slice(0, 400);
    if(!mapSceneId && !preparedBattleId && !ambience && !cast) return null;
    return { mapSceneId, preparedBattleId, ambience, cast };
  }
  /**
   * @param {number} idx
   * @returns {{mapSceneId:string, preparedBattleId:string, ambience:string, cast:string}|null}
   */
  function getSceneLink(idx){
    const all = session && session.sceneLinks && typeof session.sceneLinks === 'object' && !Array.isArray(session.sceneLinks) ? session.sceneLinks : {};
    return cleanSceneLink(all[sceneKey(idx)]);
  }
  function setSceneLink(idx, link){
    if(!session) return;
    if(!session.sceneLinks || typeof session.sceneLinks !== 'object' || Array.isArray(session.sceneLinks)) session.sceneLinks = {};
    const clean = cleanSceneLink(link);
    const key = sceneKey(idx);
    if(clean) session.sceneLinks[key] = clean;
    else delete session.sceneLinks[key];
    session.updated = Date.now();
    scheduleSaveSessions();
  }
  function applySceneTools(link){
    if(!link) return;
    if(link.mapSceneId && typeof window.applyMapScene === 'function') window.applyMapScene(link.mapSceneId, { quiet:true, battle:false });
    if(link.ambience && window.ShiraAmbience && typeof window.ShiraAmbience.applyPreset === 'function'){
      window.ShiraAmbience.applyPreset(link.ambience);
    }
  }
  function renderSceneLinks(){
    if(!sceneLinksBox) return;
    const link = getSceneLink(index);
    const maps = loadMapScenes();
    const prepared = loadPreparedBattles();
    const chips = [];
    if(link?.mapSceneId){
      const m = maps.find(x => x.id === link.mapSceneId);
      chips.push(`<button type="button" class="run-scene-chip" data-run-map="${esc(link.mapSceneId)}" title="${m ? 'Переключить карту сцены' : 'Карта сцены не найдена'}">Карта: ${esc(m?.name || 'не найдена')}</button>`);
    }
    if(link?.preparedBattleId){
      const b = prepared.find(x => x.id === link.preparedBattleId);
      chips.push(`<button type="button" class="run-scene-chip run-scene-battle" data-run-battle="${esc(link.preparedBattleId)}" title="${b ? 'Начать подготовленное сражение' : 'Сражение не найдено'}"${b ? '' : ' disabled'}>В бой: ${esc(b?.name || 'не найдено')}${b ? ' · ' + b.parts.length : ''}</button>`);
    }
    if(link?.ambience){
      chips.push(`<button type="button" class="run-scene-chip" data-run-amb="${esc(link.ambience)}" title="Включить атмосферу сцены">${esc(AMBIENCE_NAMES[link.ambience] || link.ambience)}</button>`);
    }
    if(link?.cast) chips.push(`<span class="run-scene-cast" title="${esc(link.cast)}">НПС: ${esc(link.cast)}</span>`);
    if(!chips.length) chips.push('<span class="run-scene-empty">Сцена без привязок</span>');
    chips.push('<button type="button" class="run-scene-chip run-scene-setup" id="runSceneSetup">⚙ Связи</button>');
    sceneLinksBox.innerHTML = chips.join('');
  }
  function fillSceneTools(){
    if(!sceneToolsModal) return;
    const link = getSceneLink(index) || { mapSceneId:'', preparedBattleId:'', ambience:'', cast:'' };
    const maps = loadMapScenes();
    const prepared = loadPreparedBattles();
    const mapSel = document.getElementById('sceneToolMap');
    const battleSel = document.getElementById('sceneToolBattle');
    const ambSel = document.getElementById('sceneToolAmb');
    const castInp = document.getElementById('sceneToolCast');
    const label = document.getElementById('sceneToolsScene');
    if(label) label.textContent = 'Сцена ' + (index+1) + ' из ' + scenes.length + ': ' + (scenes[index]?.title || 'Без названия');
    if(mapSel){
      const opts = maps.map(s => `<option value="${esc(s.id)}">${esc(s.name || 'Карта')}</option>`).join('');
      const missing = link.mapSceneId && !maps.some(s => s.id === link.mapSceneId)
        ? `<option value="${esc(link.mapSceneId)}">Карта не найдена</option>` : '';
      mapSel.innerHTML = '<option value="">Не привязывать</option>' + opts + missing;
      mapSel.value = link.mapSceneId || '';
    }
    if(battleSel){
      const opts = prepared.map(b => `<option value="${esc(b.id)}">${esc(b.name)} · ${b.parts.length}</option>`).join('');
      const missing = link.preparedBattleId && !prepared.some(b => b.id === link.preparedBattleId)
        ? `<option value="${esc(link.preparedBattleId)}">Сражение не найдено</option>` : '';
      battleSel.innerHTML = '<option value="">Не привязывать</option>' + opts + missing;
      battleSel.value = link.preparedBattleId || '';
    }
    if(ambSel) ambSel.value = link.ambience || '';
    if(castInp) castInp.value = link.cast || '';
  }
  function openSceneTools(){
    if(!sceneToolsModal) return;
    fillSceneTools();
    const trigger = document.getElementById('runSceneSetup') || sceneLinksBox;
    if(typeof openModal === 'function') openModal(sceneToolsModal, trigger);
    else sceneToolsModal.hidden = false;
  }
  function closeSceneTools(){
    if(!sceneToolsModal) return;
    if(typeof closeModal === 'function') closeModal(sceneToolsModal);
    else sceneToolsModal.hidden = true;
  }
  sceneLinksBox?.addEventListener('click', e => {
    if(e.target.closest('#runSceneSetup')){ openSceneTools(); return; }
    const mapBtn = e.target.closest('[data-run-map]');
    if(mapBtn){
      const ok = typeof window.applyMapScene === 'function' && window.applyMapScene(mapBtn.dataset.runMap, { quiet:false, battle:false });
      toast(ok ? 'Карта сцены переключена' : 'Карта сцены не найдена');
      return;
    }
    const battleBtn = e.target.closest('[data-run-battle]');
    if(battleBtn){ startPreparedBattle(battleBtn.dataset.runBattle); return; }
    const ambBtn = e.target.closest('[data-run-amb]');
    if(ambBtn){
      const ok = window.ShiraAmbience && typeof window.ShiraAmbience.applyPreset === 'function'
        && window.ShiraAmbience.applyPreset(ambBtn.dataset.runAmb);
      if(!ok) toast('Атмосфера недоступна');
    }
  });
  document.getElementById('sceneToolsForm')?.addEventListener('submit', event => {
    event.preventDefault();
    const link = cleanSceneLink({
      mapSceneId: document.getElementById('sceneToolMap')?.value || '',
      preparedBattleId: document.getElementById('sceneToolBattle')?.value || '',
      ambience: document.getElementById('sceneToolAmb')?.value || '',
      cast: document.getElementById('sceneToolCast')?.value || ''
    });
    setSceneLink(index, link);
    closeSceneTools();
    renderSceneLinks();
    appliedSceneKey = '';
    applySceneTools(link);
    appliedSceneKey = sceneKey(index);
    notifyRunChanged();
    toast(link ? 'Связи сцены сохранены' : 'Связи сцены очищены');
  });
  document.getElementById('sceneToolsClear')?.addEventListener('click', () => {
    setSceneLink(index, null);
    closeSceneTools();
    renderSceneLinks();
    toast('Связи сцены очищены');
  });
  document.getElementById('sceneToolsClose')?.addEventListener('click', closeSceneTools);
  sceneToolsModal?.addEventListener('click', event => { if(event.target === sceneToolsModal) closeSceneTools(); });

  function jump(to){
    index = Math.max(0, Math.min(to, scenes.length-1));
    const scene = scenes[index];
    session.runScene = {index, title:scene.title};
    persistSessions();
    menu.selectedIndex = index;
    prev.disabled = index === 0;
    next.disabled = index === scenes.length-1;
    note.value = draftText(session.id, index);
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
    renderSceneLinks();
    const key = sceneKey(index);
    if(key !== appliedSceneKey){
      appliedSceneKey = key;
      applySceneTools(getSceneLink(index));
    }
    notifyRunChanged();
  }
  function start(taskIndex, quiet){
    session = findSession(activeSessionId);
    if(!session){ if(quiet !== true) toast('Создайте сессию для начала игры'); return; }
    scenes = splitScenes();
    appliedSceneKey = '';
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
    if(quiet !== true) menu.focus({preventScroll:true});
  }
  function readOnlySceneHtml(){
    const clone = content.cloneNode(true);
    clone.querySelectorAll('input').forEach(el => {
      const mark = document.createElement('span');
      mark.className = 'td-mark';
      mark.textContent = el.checked ? '☑' : '☐';
      el.replaceWith(mark);
    });
    clone.querySelectorAll('button').forEach(btn => {
      const span = document.createElement('span');
      span.className = 'td-inline-dice';
      span.textContent = btn.textContent;
      btn.replaceWith(span);
    });
    clone.querySelectorAll('details').forEach(details => { details.open = true; });
    clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    return clone.innerHTML;
  }
  function sceneSnapshot(){
    if(!session || !scenes.length) return null;
    const link = getSceneLink(index);
    const map = link?.mapSceneId ? loadMapScenes().find(x => x.id === link.mapSceneId) : null;
    const battle = link?.preparedBattleId ? loadPreparedBattles().find(x => x.id === link.preparedBattleId) : null;
    return {
      sessionId: session.id,
      sessionTitle: session.title || 'Сессия',
      index,
      total: scenes.length,
      title: scenes[index]?.title || 'Сцена',
      titles: scenes.map(s => s.title),
      canPrev: index > 0,
      canNext: index < scenes.length - 1,
      html: readOnlySceneHtml(),
      links: {
        mapSceneId: link?.mapSceneId || '',
        mapName: map?.name || (link?.mapSceneId ? 'не найдена' : ''),
        preparedBattleId: link?.preparedBattleId || '',
        battleName: battle?.name || (link?.preparedBattleId ? 'не найдено' : ''),
        battleCount: battle?.parts.length || 0,
        ambience: link?.ambience || '',
        ambienceName: link?.ambience ? (AMBIENCE_NAMES[link.ambience] || link.ambience) : '',
        cast: link?.cast || ''
      }
    };
  }
  function notifyRunChanged(){
    try{ window.dispatchEvent(new CustomEvent('shirma:run-changed', { detail: sceneSnapshot() })); }catch(e){}
  }
  function ensureRun(){
    const active = findSession(activeSessionId);
    if(!active) return false;
    if(session && session.id === active.id && scenes.length) return true;
    start(undefined, true);
    return !!session && session.id === active.id;
  }
  function moveScene(delta){
    if(!ensureRun()) return false;
    const target = index + delta;
    if(target < 0 || target >= scenes.length) return false;
    jump(target);
    return true;
  }
  function jumpToScene(target){
    if(!ensureRun()) return false;
    const i = Number(target);
    if(!Number.isInteger(i) || i < 0 || i >= scenes.length) return false;
    jump(i);
    return true;
  }
  function appendToCurrentScene(text, label){
    const clean = String(text || '').trim();
    if(!clean || !ensureRun()) return false;
    const boundary = scenes[index+1]?.heading;
    const p = document.createElement('p');
    if(label){
      const strong = document.createElement('strong');
      strong.textContent = String(label).trim() + ': ';
      p.append(strong);
    }
    clean.split('\n').forEach((line, i) => {
      if(i) p.append(document.createElement('br'));
      p.append(document.createTextNode(line));
    });
    editor.insertBefore(p, boundary || null);
    syncSessionEdit();
    scenes = splitScenes();
    jump(index);
    return true;
  }
  window.ShiraRun = {
    open: () => start(),
    ensure: ensureRun,
    snapshot: sceneSnapshot,
    next: () => moveScene(1),
    prev: () => moveScene(-1),
    jump: jumpToScene,
    append: appendToCurrentScene
  };
  note.addEventListener('input', () => {
    if(session) setDraft(session.id, index, note.value);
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
    setDraft(session.id, index, '');
    scenes = splitScenes();
    jump(index);
    content.scrollTop = content.scrollHeight;
    toast('Заметка добавлена в сцену');
  });
  prev.addEventListener('click', () => jump(index-1));
  next.addEventListener('click', () => jump(index+1));
  menu.addEventListener('change', () => jump(menu.selectedIndex));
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
