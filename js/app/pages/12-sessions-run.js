import { findSession, scheduleSaveSessions } from './12-sessions-storage.js';
import { isSessionHeading, hydrateSessionImages } from './12-sessions-html.js';
import { syncSessionEdit } from './12-sessions-rail.js';
import { rollSessionDiceButton } from './12-sessions-blocks.js';
import { ShiraStore } from '../core/00-storage.js';
import { ShiraHtml } from '../core/00-html.js';
import { loadPreparedBattles, startPreparedBattle } from './13-battle-prepared.js';

/* Чтение отделено от редактора: вся история идёт одной прокручиваемой страницей. */
(function(){
  const reader = document.getElementById('sessionReader');
  if(!reader) return;
  const editor = document.getElementById('sessionEditor');
  const content = document.getElementById('runContent');
  const toc = document.getElementById('runToc');
  const sceneToolsModal = document.getElementById('sceneToolsModal');
  const DRAFT_KEY = 'shirma_session_run_drafts_v1';
  const POS_KEY = 'shirma_session_read_pos_v1';
  const MAP_SCENES_KEY = 'shirma_map_scenes_v1';
  const AMBIENCE_NAMES = { tavern:'Таверна', rain:'Дождь', forest:'Лес', cave:'Пещера' };
  const esc = ShiraHtml.esc;
  let drafts = loadDrafts();
  let positions = loadPositions();
  let scenes = [];
  let index = 0;
  let session = null;
  let setupIndex = 0;
  let restoring = false;
  let scrollRaf = 0;
  let posTimer = 0;
  let jumpLock = 0;

  function loadDrafts(){
    const saved = ShiraStore.json(DRAFT_KEY, {});
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  }
  function loadPositions(){
    const saved = ShiraStore.json(POS_KEY, {});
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
  function positionFor(sessionId){
    const pos = positions[sessionId];
    return pos && typeof pos === 'object' ? pos : null;
  }

  function splitScenes(){
    const result = [];
    for(const node of editor.childNodes){
      if(isSessionHeading(node)){
        result.push({ title:node.textContent.trim() || 'Без названия', heading:node, nodes:[] });
        continue;
      }
      if(!result.length && !node.textContent.trim() && !node.querySelector?.('img,input') && node.nodeName !== 'IMG') continue;
      if(!result.length) result.push({ title:'Вступление', heading:null, nodes:[] });
      result[result.length-1].nodes.push(node);
    }
    if(!result.length) result.push({title:'Начало',heading:null,nodes:[]});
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
  function sceneHeading(scene){
    if(!scene?.heading) return null;
    const source = copyBlock(scene.heading);
    const title = document.createElement('h2');
    title.className = 'run-scene-title';
    while(source.firstChild) title.appendChild(source.firstChild);
    return title;
  }
  function updatePosition(){
    const pos = document.getElementById('runPosition');
    if(!pos) return;
    if(!scenes.length){ pos.textContent = ''; return; }
    const tasks = content.querySelectorAll('.org-check');
    const done = content.querySelectorAll('.org-check:checked').length;
    pos.textContent = 'Сцена ' + (index+1) + ' из ' + scenes.length +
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
  function sceneLinkHtml(link){
    const maps = loadMapScenes();
    const prepared = loadPreparedBattles();
    const chips = [];
    if(link?.mapSceneId){
      const m = maps.find(x => x.id === link.mapSceneId);
      chips.push(`<button type="button" class="run-scene-chip" data-run-map="${esc(link.mapSceneId)}" title="${m ? 'Открыть карту сцены' : 'Карта сцены не найдена'}">Карта: ${esc(m?.name || 'не найдена')}</button>`);
    }
    if(link?.preparedBattleId){
      const b = prepared.find(x => x.id === link.preparedBattleId);
      chips.push(`<button type="button" class="run-scene-chip run-scene-battle" data-run-battle="${esc(link.preparedBattleId)}" title="${b ? 'Начать подготовленное сражение' : 'Сражение не найдено'}"${b ? '' : ' disabled'}>В бой: ${esc(b?.name || 'не найдено')}${b ? ' · ' + b.parts.length : ''}</button>`);
    }
    if(link?.ambience){
      chips.push(`<button type="button" class="run-scene-chip" data-run-amb="${esc(link.ambience)}" title="Включить атмосферу сцены">${esc(AMBIENCE_NAMES[link.ambience] || link.ambience)}</button>`);
    }
    if(link?.cast) chips.push(`<span class="run-scene-cast" title="${esc(link.cast)}">НПС: ${esc(link.cast)}</span>`);
    return chips.join('');
  }
  function updateSceneLinks(idx){
    const box = content.querySelector('.run-scene-links[data-run-scene-links="' + idx + '"]');
    if(!box) return;
    const html = sceneLinkHtml(getSceneLink(idx));
    box.innerHTML = html;
    box.hidden = !html;
  }
  function fillSceneTools(idx){
    if(!sceneToolsModal) return;
    const link = getSceneLink(idx) || { mapSceneId:'', preparedBattleId:'', ambience:'', cast:'' };
    const maps = loadMapScenes();
    const prepared = loadPreparedBattles();
    const mapSel = document.getElementById('sceneToolMap');
    const battleSel = document.getElementById('sceneToolBattle');
    const ambSel = document.getElementById('sceneToolAmb');
    const castInp = document.getElementById('sceneToolCast');
    const label = document.getElementById('sceneToolsScene');
    if(label) label.textContent = 'Сцена ' + (idx+1) + ' из ' + scenes.length + ': ' + (scenes[idx]?.title || 'Без названия');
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
  function openSceneTools(idx, trigger){
    if(!sceneToolsModal) return;
    setupIndex = Math.max(0, Math.min(Number.isInteger(idx) ? idx : index, scenes.length-1));
    fillSceneTools(setupIndex);
    if(typeof openModal === 'function') openModal(sceneToolsModal, trigger || content);
    else sceneToolsModal.hidden = false;
  }
  function closeSceneTools(){
    if(!sceneToolsModal) return;
    if(typeof closeModal === 'function') closeModal(sceneToolsModal);
    else sceneToolsModal.hidden = true;
  }

  /* ── Заметки под сценой ── */
  function noteAreaHtml(idx){
    const text = draftText(session?.id, idx);
    if(text){
      return `<form class="run-note-form" data-run-note-form="${idx}">
        <input class="run-note-input" data-run-note-input="${idx}" aria-label="Заметка к сцене ${esc(scenes[idx]?.title || '')}" placeholder="Заметка к сцене…" maxlength="1500" autocomplete="off" value="${esc(text)}">
        <button type="submit" class="btn-primary">Записать</button>
        <button type="button" data-run-note-cancel="${idx}">Отмена</button>
      </form>`;
    }
    return `<button type="button" class="run-note-add" data-run-note-open="${idx}">＋ Заметка</button>`;
  }
  function refreshNoteBox(idx){
    const box = content.querySelector('.run-scene-notes[data-run-scene-notes="' + idx + '"]');
    if(box) box.innerHTML = noteAreaHtml(idx);
  }
  function openNoteForm(idx){
    const box = content.querySelector('.run-scene-notes[data-run-scene-notes="' + idx + '"]');
    if(!box) return;
    const text = draftText(session?.id, idx);
    box.innerHTML = `<form class="run-note-form" data-run-note-form="${idx}">
      <input class="run-note-input" data-run-note-input="${idx}" aria-label="Заметка к сцене ${esc(scenes[idx]?.title || '')}" placeholder="Заметка к сцене…" maxlength="1500" autocomplete="off" value="${esc(text)}">
      <button type="submit" class="btn-primary">Записать</button>
      <button type="button" data-run-note-cancel="${idx}">Отмена</button>
    </form>`;
    box.querySelector('input')?.focus();
  }
  function saveNote(idx, text){
    if(!session || session !== findSession(activeSessionId)) return false;
    const clean = String(text || '').trim();
    if(!clean) return false;
    const boundary = scenes[idx+1]?.heading;
    if(boundary && !editor.contains(boundary)){ scenes = splitScenes(); return false; }
    const pos = capturePosition() || { anchor: sceneKey(idx) + ':head', sceneIndex: idx, delta: 0 };
    const p = document.createElement('p');
    p.textContent = clean;
    editor.insertBefore(p, boundary || null);
    syncSessionEdit();
    setDraft(session.id, idx, '');
    scenes = splitScenes();
    renderReader(pos);
    toast('Заметка добавлена в сцену');
    return true;
  }

  /* ── Оглавление и отрисовка всей истории ── */
  function renderToc(){
    if(!toc) return;
    if(scenes.length <= 1){ toc.hidden = true; toc.innerHTML = ''; return; }
    toc.hidden = false;
    toc.innerHTML = scenes.map((scene, i) =>
      `<button type="button" class="run-toc-btn${i === index ? ' active' : ''}" data-run-goto="${i}"${i === index ? ' aria-current="location"' : ''}>${i+1}. ${esc(scene.title)}</button>`
    ).join('');
  }
  function markToc(){
    if(!toc) return;
    toc.querySelectorAll('[data-run-goto]').forEach(btn => {
      const on = Number(btn.dataset.runGoto) === index;
      btn.classList.toggle('active', on);
      if(on) btn.setAttribute('aria-current', 'location'); else btn.removeAttribute('aria-current');
    });
  }
  function renderReader(pos){
    if(!session) return;
    const frag = document.createDocumentFragment();
    scenes.forEach((scene, i) => {
      const key = sceneKey(i);
      const section = document.createElement('section');
      section.className = 'run-scene';
      section.dataset.runSceneIndex = String(i);
      section.dataset.runSceneKey = key;
      if(scene.heading){
        const head = document.createElement('div');
        head.className = 'run-scene-head';
        head.dataset.runAnchor = key + ':head';
        const title = sceneHeading(scene);
        if(title) head.append(title);
        const setup = document.createElement('button');
        setup.type = 'button';
        setup.className = 'run-scene-setup';
        setup.dataset.runSceneSetup = String(i);
        setup.title = 'Связи сцены';
        setup.setAttribute('aria-label', 'Связи сцены: ' + scene.title);
        setup.textContent = '⚙';
        head.append(setup);
        section.append(head);
      }
      const links = document.createElement('div');
      links.className = 'run-scene-links';
      links.dataset.runSceneLinks = String(i);
      const linkHtml = sceneLinkHtml(getSceneLink(i));
      if(linkHtml){ links.innerHTML = linkHtml; } else { links.hidden = true; }
      section.append(links);
      scene.nodes.forEach((node, ni) => {
        const copy = copyBlock(node);
        if(copy.nodeType === 3 && copy.nodeValue?.trim()){
          const p = document.createElement('p');
          p.textContent = copy.nodeValue;
          p.dataset.runAnchor = key + ':' + ni;
          section.append(p);
          return;
        }
        if(copy.nodeType === 1) copy.dataset.runAnchor = key + ':' + ni;
        section.append(copy);
      });
      const notes = document.createElement('div');
      notes.className = 'run-scene-notes';
      notes.dataset.runSceneNotes = String(i);
      notes.innerHTML = noteAreaHtml(i);
      section.append(notes);
      frag.append(section);
    });
    content.replaceChildren(frag);
    hydrateSessionImages(content);
    renderToc();
    updatePosition();
    markToc();
    restoring = true;
    if(pos && readerVisible()) restorePosition(pos);
    else if(!pos) content.scrollTop = 0;
    restoring = false;
    updatePosition();
    markToc();
    notifyRunChanged();
  }

  /* ── Позиция чтения ── */
  function readerVisible(){
    const view = document.getElementById('view-sessions');
    return !reader.hidden && !(view && view.hidden) && content.getClientRects().length > 0;
  }
  function capturePosition(){
    if(!session || !readerVisible()) return null;
    const anchors = [...content.querySelectorAll('[data-run-anchor]')];
    if(!anchors.length) return null;
    const box = content.getBoundingClientRect();
    const scrollTop = content.scrollTop;
    let chosen = anchors[0];
    for(const el of anchors){
      const top = el.getBoundingClientRect().top - box.top + scrollTop;
      if(top <= scrollTop + 16) chosen = el;
      else break;
    }
    const chosenTop = chosen.getBoundingClientRect().top - box.top + scrollTop;
    const sceneIndex = Math.max(0, Math.min(index, scenes.length - 1));
    return {
      anchor: chosen.dataset.runAnchor || '',
      delta: scrollTop - chosenTop,
      sceneIndex,
      sceneTitle: scenes[sceneIndex]?.title || '',
      sceneKey: scenes[sceneIndex] ? sceneKey(sceneIndex) : ''
    };
  }
  function rememberPosition(){
    const pos = capturePosition();
    if(!pos || !session) return;
    positions[session.id] = Object.assign(pos, { updated: Date.now() });
    const ids = Object.keys(positions);
    if(ids.length > 120){
      ids.sort((a,b) => (positions[a]?.updated || 0) - (positions[b]?.updated || 0));
      ids.slice(0, ids.length - 120).forEach(id => delete positions[id]);
    }
    try{ ShiraStore.setJson(POS_KEY, positions); }catch(e){}
  }
  function savePositionSoon(){
    if(posTimer) return;
    posTimer = setTimeout(() => { posTimer = 0; rememberPosition(); }, 150);
  }
  function findAnchor(pos){
    if(!pos) return null;
    if(pos.anchor){
      for(const el of content.querySelectorAll('[data-run-anchor]')) if(el.dataset.runAnchor === pos.anchor) return el;
    }
    if(pos.sceneKey){
      for(const sec of content.querySelectorAll('.run-scene')){
        if(sec.dataset.runSceneKey === pos.sceneKey) return sec.querySelector('[data-run-anchor]') || sec;
      }
    }
    const idx = Number(pos.sceneIndex);
    if(Number.isInteger(idx) && idx >= 0){
      const sec = content.querySelector('.run-scene[data-run-scene-index="' + idx + '"]');
      if(sec) return sec.querySelector('[data-run-anchor]') || sec;
    }
    return null;
  }
  function restorePosition(pos){
    const target = findAnchor(pos);
    if(!target){ content.scrollTop = 0; return; }
    const box = content.getBoundingClientRect();
    const top = target.getBoundingClientRect().top - box.top + content.scrollTop;
    const delta = Number.isFinite(+pos?.delta) ? +pos.delta : 0;
    content.scrollTop = Math.max(0, top + delta);
  }
  function restoreSavedPosition(){
    if(!session || !readerVisible()) return;
    const pos = positionFor(session.id);
    if(pos && Number.isInteger(+pos.sceneIndex)) index = Math.max(0, Math.min(+pos.sceneIndex, scenes.length - 1));
    restoring = true;
    if(pos) restorePosition(pos); else content.scrollTop = 0;
    restoring = false;
    updatePosition();
    markToc();
  }
  function activeSceneAtScroll(){
    if(!readerVisible()) return index;
    const sections = content.querySelectorAll('.run-scene');
    if(!sections.length) return 0;
    const box = content.getBoundingClientRect();
    const y = content.scrollTop + 24;
    let found = 0;
    for(const sec of sections){
      const top = sec.getBoundingClientRect().top - box.top + content.scrollTop;
      if(top <= y) found = Number(sec.dataset.runSceneIndex) || 0;
      else break;
    }
    return found;
  }
  function syncIndexFromScroll(){
    const next = activeSceneAtScroll();
    if(next === index) return;
    index = next;
    updatePosition();
    markToc();
    notifyRunChanged();
  }
  function onContentScroll(){
    if(restoring || scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      if(restoring || Date.now() < jumpLock || !readerVisible()) return;
      syncIndexFromScroll();
      savePositionSoon();
    });
  }

  /* ── Переходы и внешние вызовы ── */
  function goToScene(target, smooth){
    if(!scenes.length) return false;
    const i = Number(target);
    if(!Number.isInteger(i) || i < 0 || i >= scenes.length) return false;
    index = i;
    jumpLock = Date.now() + 250;
    updatePosition();
    markToc();
    if(readerVisible()){
      const section = content.querySelector('.run-scene[data-run-scene-index="' + i + '"]');
      if(section){
        const top = section.getBoundingClientRect().top - content.getBoundingClientRect().top + content.scrollTop;
        content.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
      }
    }
    notifyRunChanged();
    savePositionSoon();
    return true;
  }
  function openReader(taskIndex, quiet){
    const active = findSession(activeSessionId);
    if(!active){ if(quiet !== true) toast('Создайте сессию для чтения'); return; }
    const keep = session && session.id === active.id ? capturePosition() : null;
    session = active;
    scenes = splitScenes();
    if(!scenes.length) return;
    const saved = positionFor(session.id);
    let target = 0;
    if(Number.isInteger(taskIndex)){
      const task = editor.querySelectorAll('.org-task')[taskIndex];
      const taskScene = task ? scenes.findIndex(scene => scene.nodes.some(node => node.contains(task))) : -1;
      if(taskScene >= 0) target = taskScene;
    }else if(keep && Number.isInteger(+keep.sceneIndex)){
      target = Math.max(0, Math.min(+keep.sceneIndex, scenes.length-1));
    }else if(saved && Number.isInteger(+saved.sceneIndex)){
      target = Math.max(0, Math.min(+saved.sceneIndex, scenes.length-1));
    }
    index = target;
    document.getElementById('runTitle').textContent = session.title || 'Сессия';
    reader.hidden = false;
    renderReader(Number.isInteger(taskIndex) ? null : (keep || saved));
    if(Number.isInteger(taskIndex)){
      const row = content.querySelectorAll('.org-task')[taskIndex];
      if(row){
        row.classList.add('run-highlight');
        jumpLock = Date.now() + 250;
        row.scrollIntoView({block:'center'});
        updatePosition();
        markToc();
      }
    }
    if(quiet !== true) content.focus({preventScroll:true});
  }
  function ensureRun(){
    const active = findSession(activeSessionId);
    if(!active) return false;
    if(session && session.id === active.id && scenes.length) return true;
    session = active;
    scenes = splitScenes();
    const saved = positionFor(session.id);
    index = saved && Number.isInteger(+saved.sceneIndex) ? Math.max(0, Math.min(+saved.sceneIndex, scenes.length-1)) : 0;
    document.getElementById('runTitle').textContent = session.title || 'Сессия';
    reader.hidden = false;
    renderReader(saved);
    return !!session && session.id === active.id;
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
      html: readOnlySceneHtml(index),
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
  function readOnlySceneHtml(idx){
    const scene = scenes[idx];
    if(!scene) return '';
    const box = document.createElement('div');
    const title = sceneHeading(scene);
    if(title) box.append(title);
    scene.nodes.forEach(node => box.append(copyBlock(node)));
    box.querySelectorAll('input').forEach(el => {
      const mark = document.createElement('span');
      mark.className = 'td-mark';
      mark.textContent = el.checked ? '☑' : '☐';
      el.replaceWith(mark);
    });
    box.querySelectorAll('button').forEach(btn => {
      const span = document.createElement('span');
      span.className = 'td-inline-dice';
      span.textContent = btn.textContent;
      btn.replaceWith(span);
    });
    box.querySelectorAll('details').forEach(details => { details.open = true; });
    box.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    return box.innerHTML;
  }
  function notifyRunChanged(){
    try{ window.dispatchEvent(new CustomEvent('shirma:run-changed', { detail: sceneSnapshot() })); }catch(e){}
  }
  function moveScene(delta){
    if(!ensureRun()) return false;
    const target = index + delta;
    if(target < 0 || target >= scenes.length) return false;
    return goToScene(target);
  }
  function jumpToScene(target){
    if(!ensureRun()) return false;
    return goToScene(target);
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
    const pos = capturePosition();
    scenes = splitScenes();
    renderReader(pos || positionFor(session.id));
    return true;
  }

  /* ── События ── */
  content.addEventListener('click', e => {
    const setup = e.target.closest('[data-run-scene-setup]');
    if(setup){ openSceneTools(Number(setup.dataset.runSceneSetup), setup); return; }
    const mapBtn = e.target.closest('[data-run-map]');
    if(mapBtn){
      rememberPosition();
      const ok = typeof window.applyMapScene === 'function' && window.applyMapScene(mapBtn.dataset.runMap, { quiet:false, battle:false });
      toast(ok ? 'Карта сцены переключена' : 'Карта сцены не найдена');
      return;
    }
    const battleBtn = e.target.closest('[data-run-battle]');
    if(battleBtn){ rememberPosition(); startPreparedBattle(battleBtn.dataset.runBattle); return; }
    const ambBtn = e.target.closest('[data-run-amb]');
    if(ambBtn){
      const ok = window.ShiraAmbience && typeof window.ShiraAmbience.applyPreset === 'function'
        && window.ShiraAmbience.applyPreset(ambBtn.dataset.runAmb);
      if(!ok) toast('Атмосфера недоступна');
      return;
    }
    const noteOpen = e.target.closest('[data-run-note-open]');
    if(noteOpen){ openNoteForm(Number(noteOpen.dataset.runNoteOpen)); return; }
    const noteCancel = e.target.closest('[data-run-note-cancel]');
    if(noteCancel){
      const i = Number(noteCancel.dataset.runNoteCancel);
      if(session) setDraft(session.id, i, '');
      refreshNoteBox(i);
    }
  });
  content.addEventListener('input', e => {
    const input = e.target.closest('[data-run-note-input]');
    if(input && session) setDraft(session.id, Number(input.dataset.runNoteInput), input.value);
  });
  content.addEventListener('submit', e => {
    const form = e.target.closest('[data-run-note-form]');
    if(!form) return;
    e.preventDefault();
    const idx = Number(form.dataset.runNoteForm);
    const input = form.querySelector('[data-run-note-input]');
    if(saveNote(idx, input?.value || '')) return;
    if(!String(input?.value || '').trim()) toast('Напишите заметку');
  });
  toc?.addEventListener('click', e => {
    const btn = e.target.closest('[data-run-goto]');
    if(btn) goToScene(Number(btn.dataset.runGoto));
  });
  content.addEventListener('scroll', onContentScroll, { passive:true });

  document.getElementById('sceneToolsForm')?.addEventListener('submit', event => {
    event.preventDefault();
    const link = cleanSceneLink({
      mapSceneId: document.getElementById('sceneToolMap')?.value || '',
      preparedBattleId: document.getElementById('sceneToolBattle')?.value || '',
      ambience: document.getElementById('sceneToolAmb')?.value || '',
      cast: document.getElementById('sceneToolCast')?.value || ''
    });
    setSceneLink(setupIndex, link);
    closeSceneTools();
    updateSceneLinks(setupIndex);
    applySceneTools(link);
    notifyRunChanged();
    toast(link ? 'Связи сцены сохранены' : 'Связи сцены очищены');
  });
  document.getElementById('sceneToolsClear')?.addEventListener('click', () => {
    setSceneLink(setupIndex, null);
    closeSceneTools();
    updateSceneLinks(setupIndex);
    notifyRunChanged();
    toast('Связи сцены очищены');
  });
  document.getElementById('sceneToolsClose')?.addEventListener('click', closeSceneTools);
  sceneToolsModal?.addEventListener('click', event => { if(event.target === sceneToolsModal) closeSceneTools(); });

  window.ShiraRun = {
    open: () => openReader(undefined, true),
    ensure: ensureRun,
    snapshot: sceneSnapshot,
    next: () => moveScene(1),
    prev: () => moveScene(-1),
    jump: jumpToScene,
    append: appendToCurrentScene,
    remember: rememberPosition
  };
  reader.addEventListener('run-task', event => openReader(/** @type {CustomEvent} */ (event).detail));
  document.getElementById('runEdit').addEventListener('click', () => {
    rememberPosition();
    reader.hidden = true;
    const target = scenes[index]?.heading || editor;
    target?.scrollIntoView?.({ block:'start' });
    editor.focus({preventScroll:true});
  });
  document.getElementById('runClose')?.addEventListener('click', () => {
    rememberPosition();
    reader.hidden = true;
  });
  document.getElementById('sessionReadBtn')?.addEventListener('click', () => openReader());
  reader.querySelectorAll('[data-run-tab]').forEach(btn => btn.addEventListener('click', () => {
    rememberPosition();
    showTab(btn.dataset.runTab);
  }));
  document.getElementById('runDice').addEventListener('click', event => {
    event.stopPropagation();
    document.getElementById('diceTrayToggle').click();
  });

  const sessionsView = document.getElementById('view-sessions');
  if(sessionsView && window.MutationObserver){
    new MutationObserver(() => { if(!sessionsView.hidden) restoreSavedPosition(); }).observe(sessionsView, { attributes:true, attributeFilter:['hidden'] });
  }
  document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {
    if(session && readerVisible()) rememberPosition();
  }, true));
  window.addEventListener('beforeunload', rememberPosition);
  window.addEventListener('pagehide', rememberPosition);
  document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') rememberPosition(); });
})();
