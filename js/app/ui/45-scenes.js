import { normalizeBattlePlan } from '../core/03-battle-model.js';
import { ShiraStore } from '../core/00-storage.js';
import { ShiraHtml } from '../core/00-html.js';
/* Сцены карты: сохранение карты, расстановки токенов, боя и привязки к сессии. */
(function(){
  const KEY = 'shirma_map_scenes_v1';
  const modal = document.getElementById('scenesModal');
  const body = document.getElementById('scenesBody');
  const closeBtn = document.getElementById('sceneClose');
  if(!modal || !body) return;
  const esc = ShiraHtml.esc;
  function load(){
    try{
      const a = JSON.parse(ShiraStore.text(KEY) || '[]');
      return Array.isArray(a) ? a.filter(s => s && typeof s === 'object' && s.id && s.snapshot).slice(0, 20) : [];
    }catch(e){ return []; }
  }
  let scenes = load();
  function save(){ try{ ShiraStore.setText(KEY, JSON.stringify(scenes.slice(0, 20))); }catch(e){ toast('Не удалось сохранить сцену: хранилище заполнено'); } }
  function current(){ return (typeof curMap === 'function') ? curMap() : null; }
  function sessionsList(){
    try{ return (typeof sessions !== 'undefined' && Array.isArray(sessions)) ? sessions : []; }
    catch(e){ return []; }
  }
  function battleList(){
    try{ return (typeof battleParts !== 'undefined' && Array.isArray(battleParts)) ? battleParts : []; }
    catch(e){ return []; }
  }
  function snapshot(m){
    return JSON.parse(JSON.stringify({
      markers: m.markers || [], draw: m.draw || [], fog: m.fog || [], zones: m.zones || [],
      userZoom: m.userZoom || 1, scrollX: m.scrollX || 0, scrollY: m.scrollY || 0,
      shape: m.shape || 'square', cellPx: m.cellPx || 40, feetPerCell: m.feetPerCell || 5, snap: !!m.snap
    }));
  }
  function fmt(ts){
    try{ return new Date(ts).toLocaleDateString('ru-RU', { day:'2-digit', month:'short', year:'numeric' }); }
    catch(e){ return ''; }
  }
  function render(){
    const m = current();
    const ss = sessionsList();
    const bp = battleList();
    const sessOpts = '<option value="">Без сессии</option>' + ss.map(s => `<option value="${esc(s.id)}">${esc(s.title || 'Сессия')}</option>`).join('');
    const rows = scenes.length ? scenes.map(s => `<div class="scene-row" data-scene-row="${esc(s.id)}">
      <div class="scene-main">
        <b>${esc(s.name || 'Сцена')}</b>
        <small>${esc(s.mapName || 'Карта')} · ${esc(fmt(s.savedAt))} · токенов: ${(s.snapshot.markers || []).length}${s.battle ? ' · бой: ' + (s.battle.parts || []).length : ''}</small>
        ${s.sessionId ? `<span class="scene-links"><button type="button" class="chr-chip" data-scene-session="${esc(s.sessionId)}">Сессия: ${esc(s.sessionTitle || 'открыть')}</button></span>` : ''}
      </div>
      <button type="button" class="btn-primary" data-scene-open="${esc(s.id)}">Открыть</button>
      <button type="button" class="scene-del" data-scene-del="${esc(s.id)}" title="Удалить сцену" aria-label="Удалить сцену">✕</button>
    </div>`).join('') : '<div class="inv-empty">Сцен пока нет. Настройте карту и токены, введите название и сохраните сцену.</div>';
    body.innerHTML = `<div class="scene-toolbar">
      <input id="sceneName" type="text" maxlength="80" placeholder="Название сцены: засада на дороге…" aria-label="Название сцены">
      <select id="sceneSession" aria-label="Связанная сессия">${sessOpts}</select>
      <label class="inv-attune" title="Сохранить участников текущего боя и восстановить их при открытии сцены"><input type="checkbox" id="sceneWithBattle"${bp.length ? '' : ' disabled'}> Бой (${bp.length})</label>
      <button type="button" class="btn-primary" id="sceneSave">Сохранить сцену</button>
    </div>
    <p class="hint">${m ? 'Текущая карта: ' + esc(m.name || 'Карта') + '. Сцена сохраняет токены, зоны, рисунок, туман, выбранный бой и сессию.' : 'Сначала откройте карту.'}</p>
    <div class="scene-list">${rows}</div>`;
  }
  function open(){
    scenes = load();
    render();
    if(typeof openModal === 'function') openModal(modal, document.activeElement);
    else modal.hidden = false;
  }
  function close(){
    if(typeof closeModal === 'function') closeModal(modal);
    else modal.hidden = true;
  }
  function applyScene(sc, opts){
    const quiet = !!(opts && opts.quiet);
    if(!sc || !sc.snapshot){ if(!quiet) toast('Сцена не найдена'); return false; }
    if(typeof maps === 'undefined' || !Array.isArray(maps)) return false;
    let target = maps.find(x => x.id === sc.mapId);
    if(!target) target = maps.find(x => x.id === activeMapId) || maps[0];
    if(!target) return false;
    const snap = sc.snapshot;
    Object.assign(target, {
      markers: JSON.parse(JSON.stringify(snap.markers || [])),
      draw: JSON.parse(JSON.stringify(snap.draw || [])),
      fog: JSON.parse(JSON.stringify(snap.fog || [])),
      zones: JSON.parse(JSON.stringify(snap.zones || [])),
      userZoom: snap.userZoom || 1, scrollX: snap.scrollX || 0, scrollY: snap.scrollY || 0,
      shape: snap.shape || target.shape || 'square', cellPx: snap.cellPx || target.cellPx || 40,
      feetPerCell: snap.feetPerCell || target.feetPerCell || 5, snap: !!snap.snap
    });
    if(typeof activeMapId !== 'undefined') activeMapId = target.id;
    if(typeof saveMap === 'function') saveMap();
    if(sc.battle && Array.isArray(sc.battle.parts) && typeof battleParts !== 'undefined' && !(opts && opts.battle === false)){
      battleParts.length = 0;
      sc.battle.parts.forEach(p => battleParts.push(JSON.parse(JSON.stringify(p))));
      battleTurn.plan = normalizeBattlePlan(sc.battle.turn?.plan);
      if(typeof battleTurn !== 'undefined' && battleTurn && sc.battle.turn){
        battleTurn.round = sc.battle.turn.round || 1;
        battleTurn.turnId = sc.battle.turn.turnId || null;
      }
      if(typeof saveBattle === 'function') saveBattle();
      if(typeof saveBattleTurn === 'function') saveBattleTurn();
      if(typeof renderBattle === 'function') renderBattle();
    }
    if(!quiet && typeof showTab === 'function') showTab('map');
    if(typeof renderMap === 'function') setTimeout(() => renderMap(), 40);
    return true;
  }
  window.applyMapScene = (id, opts) => {
    scenes = load();
    const sc = scenes.find(x => x.id === id);
    return applyScene(sc, opts);
  };
  body.addEventListener('click', e => {
    const saveBtn = e.target.closest('#sceneSave');
    if(saveBtn){
      const m = current();
      if(!m){ toast('Сначала создайте карту'); return; }
      const nameInp = document.getElementById('sceneName');
      const name = (nameInp && nameInp.value.trim()) || ((m.name || 'Карта') + ' — сцена');
      const ss = sessionsList();
      const sessId = document.getElementById('sceneSession')?.value || '';
      const sess = ss.find(x => x.id === sessId);
      const bp = battleList();
      const withBattle = bp.length > 0 && document.getElementById('sceneWithBattle')?.checked;
      const scene = { id:'sc' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, mapId:m.id, mapName:m.name || 'Карта', savedAt:Date.now(), snapshot:snapshot(m), sessionId:sess ? sess.id : '', sessionTitle:sess ? (sess.title || 'Сессия') : '' };
      if(withBattle){
        let turn = null;
        try{ if(typeof battleTurn !== 'undefined' && battleTurn) turn = JSON.parse(JSON.stringify({ plan:battleTurn.plan, round:battleTurn.round || 1, turnId:battleTurn.turnId || null })); }catch(err){}
        scene.battle = { parts: JSON.parse(JSON.stringify(bp)), turn };
      }
      scenes.unshift(scene);
      if(scenes.length > 20) scenes = scenes.slice(0, 20);
      save(); render(); toast('Сцена сохранена');
      return;
    }
    const openBtn = e.target.closest('[data-scene-open]');
    if(openBtn){
      const sc = scenes.find(x => x.id === openBtn.dataset.sceneOpen);
      if(applyScene(sc)){
        close();
        toast('Сцена открыта: ' + (sc.name || 'Сцена'));
      }
      return;
    }
    const sessBtn = e.target.closest('[data-scene-session]');
    if(sessBtn){
      const id = sessBtn.dataset.sceneSession;
      close();
      if(typeof openSessionById === 'function') openSessionById(id);
      return;
    }
    const del = e.target.closest('[data-scene-del]');
    if(del){
      scenes = scenes.filter(x => x.id !== del.dataset.sceneDel);
      save(); render();
    }
  });
  closeBtn?.addEventListener('click', close);
  modal.addEventListener('click', e => { if(e.target === modal) close(); });
  document.getElementById('btnScenes')?.addEventListener('click', open);
  window.openScenes = open;
})();
