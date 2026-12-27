/* ═══ Конструктор боёв: сохранённые встречи ═══ */
import { ShiraStore } from '../core/00-storage.js';

const EncounterSaved = (() => {
  function create(ctx){
    const { savedSel, savedHint, terrainSel, getSelected, setSelected, getAll, partyLevel, partySize, edition, setDiffOptions, updateBudget, renderPicked } = ctx;
    const SAVED_KEY = 'shirma_encounters_v1';
    let saved = [];

    function terrainLabel(v){
      if(!v || v === 'all') return 'Любая местность';
      if(v === 'any-plan') return 'Иные планы';
      return v;
    }
    function diffLabel(v){
      return ({ low:'Низкая', moderate:'Умеренная', high:'Высокая', easy:'Легко', medium:'Средне', hard:'Сложно', deadly:'Смертельно' })[v] || 'Умеренная';
    }
    function loadSaved(){
      try{
        const d = JSON.parse(ShiraStore.text(SAVED_KEY) || '[]');
        saved = Array.isArray(d) ? d.filter(x => x && x.id && Array.isArray(x.picks)).slice(0, 30) : [];
      }catch(e){ saved = []; }
    }
    function persistSaved(){
      try{ ShiraStore.setText(SAVED_KEY, JSON.stringify(saved.slice(0, 30))); }catch(e){}
    }
    function renderSaved(selectedId){
      if(!savedSel) return;
      savedSel.innerHTML = '<option value="">Сохранённые встречи…</option>' + saved.map(e => {
        const n = e.picks.reduce((sum, x) => sum + Math.max(1, +x.count || 1), 0);
        return `<option value="${escapeHtml(e.id)}">${escapeHtml(e.name || 'Встреча')} · ${n} сущ.</option>`;
      }).join('');
      if(selectedId) savedSel.value = selectedId;
    }
    function saveEncounter(){
      const selected = getSelected();
      if(!selected.size){ if(savedHint) savedHint.textContent = 'Сначала подберите или выберите монстров.'; return; }
      const def = `${terrainLabel(terrainSel ? terrainSel.value : 'all')} · ${partyLevel()} ур. · ${diffLabel(document.getElementById('encDiff').value)} · ${edition()}`;
      uiPrompt('Название встречи:', def).then(name => {
        if(name === null) return;
        const picks = Array.from(selected.values()).map(it => ({ name: it.m.n, count: it.count }));
        const rec = {
          id: (typeof uniq === 'function' ? uniq() : 'e' + Date.now()),
          name: String(name || '').trim().slice(0, 80) || def,
          terrain: terrainSel ? terrainSel.value : 'all',
          level: partyLevel(), size: partySize(),
          diff: document.getElementById('encDiff').value || 'moderate',
          edition: edition(),
          picks, ts: Date.now()
        };
        saved.unshift(rec);
        saved = saved.slice(0, 30);
        persistSaved(); renderSaved(rec.id);
        if(savedHint) savedHint.textContent = `Сохранено: ${rec.name}`;
      });
    }
    function loadEncounter(id){
      const rec = saved.find(x => String(x.id) === String(id));
      if(!rec) return;
      const all = getAll();
      if(!all.length){ if(savedHint) savedHint.textContent = 'Бестиарий ещё загружается — попробуйте через секунду.'; return; }
      const lvl = document.getElementById('encLevel');
      const size = document.getElementById('encSize');
      if(lvl) lvl.value = String(Math.max(1, Math.min(20, +rec.level || 5)));
      if(size) size.value = String(Math.max(1, Math.min(8, +rec.size || 4)));
      const recEd = rec.edition === '2024' ? '2024' : '2014';
      const edSel = document.getElementById('encEdition');
      if(edSel) edSel.value = recEd;
      setDiffOptions(recEd, ['low','moderate','high','easy','medium','hard','deadly'].includes(rec.diff) ? rec.diff : null);
      if(terrainSel){
        const v = rec.terrain || 'all';
        terrainSel.value = Array.from(terrainSel.options).some(o => o.value === v) ? v : 'all';
      }
      const nextSelected = new Map();
      let missing = 0;
      rec.picks.forEach(it => {
        const m = all.find(x => x.n === it.name);
        if(!m){ missing++; return; }
        nextSelected.set(m.n, { m, count: Math.max(1, Math.min(30, +it.count || 1)) });
      });
      setSelected(nextSelected);
      updateBudget(); renderPicked();
      if(savedHint) savedHint.textContent = `Загружено: ${rec.name}` + (missing ? ` · ${missing} не найдено` : '');
    }
    function deleteEncounter(){
      const id = savedSel ? savedSel.value : '';
      if(!id){ if(savedHint) savedHint.textContent = 'Выберите встречу для удаления.'; return; }
      const rec = saved.find(x => String(x.id) === String(id));
      if(!rec) return;
      uiConfirm(`Удалить встречу «${rec.name}»?`).then(ok => {
        if(!ok) return;
        saved = saved.filter(x => String(x.id) !== String(id));
        persistSaved(); renderSaved();
        if(savedHint) savedHint.textContent = 'Встреча удалена.';
      });
    }

    return { loadSaved, renderSaved, saveEncounter, loadEncounter, deleteEncounter };
  }
  return { create };
})();

export { EncounterSaved };
