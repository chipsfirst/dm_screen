import { ShiraStore } from '../core/00-storage.js';
/* Инвентарь партии: общий склад, предметы у персонажей, настройка, заряды, вес и деньги. */
(function(){
  const KEY = 'shirma_party_inventory_v1';
  const modal = document.getElementById('inventoryModal');
  const body = document.getElementById('invBody');
  const closeBtn = document.getElementById('invClose');
  if(!modal || !body) return;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  function load(){
    try{
      const d = JSON.parse(ShiraStore.text(KEY) || '{}');
      const items = Array.isArray(d.items) ? d.items.slice(0, 200).map(x => ({
        id: String(x.id || ('i' + Math.random().toString(36).slice(2, 9))),
        name: String(x.name || 'Предмет').slice(0, 80),
        owner: String(x.owner || ''),
        qty: Math.max(0, Math.round(+x.qty) || 0),
        weight: Math.max(0, +x.weight || 0),
        charges: Math.max(0, Math.round(+x.charges) || 0),
        chargesMax: Math.max(0, Math.round(+x.chargesMax) || 0),
        attuned: !!x.attuned,
        note: String(x.note || '').slice(0, 160)
      })) : [];
      return { gold: Math.max(0, Math.round(+d.gold) || 0), items };
    }catch(e){ return { gold:0, items:[] }; }
  }
  let data = load();
  function save(){ try{ ShiraStore.setText(KEY, JSON.stringify(data)); }catch(e){} }
  function pcs(){
    try{ return (typeof blocks !== 'undefined' ? blocks : []).filter(b => b && b.type === 'pc'); }
    catch(e){ return []; }
  }
  function ownerSelect(sel){
    const list = pcs();
    return `<option value="">Общий склад</option>` + list.map(b => `<option value="${esc(b.id)}"${sel === b.id ? ' selected' : ''}>${esc(b.title || 'Персонаж')}</option>`).join('');
  }
  function summary(){
    const el = document.getElementById('invSummary');
    if(!el) return;
    const weight = data.items.reduce((n, x) => n + (x.weight || 0) * (x.qty || 0), 0);
    const attuned = data.items.filter(x => x.attuned).length;
    el.textContent = `Предметов: ${data.items.length} · всего: ${data.items.reduce((n, x) => n + (x.qty || 0), 0)} шт. · вес: ${(Math.round(weight * 100) / 100)} · настройка: ${attuned}`;
  }
  function render(){
    summary();
    const rows = data.items.length ? data.items.map(it => `<div class="inv-row" data-inv-row="${esc(it.id)}">
      <input class="inv-in inv-name" data-inv-field="name" value="${esc(it.name)}" placeholder="Название предмета" aria-label="Название предмета">
      <select class="inv-in inv-owner" data-inv-field="owner" aria-label="Владелец">${ownerSelect(it.owner)}</select>
      <label class="inv-num">Кол-во<input type="number" min="0" step="1" data-inv-field="qty" value="${it.qty}" aria-label="Количество"></label>
      <label class="inv-num">Вес<input type="number" min="0" step="0.01" data-inv-field="weight" value="${it.weight}" aria-label="Вес"></label>
      <label class="inv-num inv-charges">Заряды<input type="number" min="0" step="1" data-inv-field="charges" value="${it.charges}" aria-label="Осталось зарядов"> / <input type="number" min="0" step="1" data-inv-field="chargesMax" value="${it.chargesMax}" aria-label="Максимум зарядов"></label>
      <label class="inv-attune"><input type="checkbox" data-inv-field="attuned"${it.attuned ? ' checked' : ''}> Настройка</label>
      <input class="inv-in inv-note" data-inv-field="note" value="${esc(it.note)}" placeholder="Заметка: эффект, редкость, кому передан" aria-label="Заметка">
      <button type="button" class="inv-del" data-inv-del="${esc(it.id)}" title="Удалить предмет" aria-label="Удалить предмет">✕</button>
    </div>`).join('') : '<div class="inv-empty">Склад пуст. Добавьте предметы, выдайте их героям и отмечайте заряды.</div>';
    body.innerHTML = `<div class="inv-toolbar">
      <label class="inv-gold">Золото <input type="number" id="invGold" min="0" step="1" value="${data.gold}" aria-label="Золото партии"></label>
      <span class="inv-summary" id="invSummary"></span>
      <button type="button" class="btn-primary" id="invAdd">＋ Предмет</button>
    </div>
    <div class="inv-list">${rows}</div>`;
  }
  function open(){
    data = load();
    render();
    if(typeof openModal === 'function') openModal(modal, document.activeElement);
    else modal.hidden = false;
  }
  function close(){
    if(typeof closeModal === 'function') closeModal(modal);
    else modal.hidden = true;
  }
  body.addEventListener('click', e => {
    const add = e.target.closest('#invAdd');
    if(add){
      const it = { id:'i' + Math.random().toString(36).slice(2, 9), name:'Новый предмет', owner:'', qty:1, weight:0, charges:0, chargesMax:0, attuned:false, note:'' };
      data.items.unshift(it); save(); render();
      const inp = body.querySelector(`[data-inv-row="${it.id}"] .inv-name`);
      if(inp){ inp.focus(); inp.select && inp.select(); }
      return;
    }
    const del = e.target.closest('[data-inv-del]');
    if(del){
      data.items = data.items.filter(x => x.id !== del.dataset.invDel);
      save(); render();
    }
  });
  body.addEventListener('input', e => {
    const t = e.target;
    if(t.id === 'invGold'){ data.gold = Math.max(0, Math.round(+t.value) || 0); save(); return; }
    if(t.dataset && t.dataset.invField){
      const row = t.closest('[data-inv-row]'); const it = row && data.items.find(x => x.id === row.dataset.invRow);
      if(!it) return;
      const f = t.dataset.invField;
      if(f === 'attuned') it.attuned = !!t.checked;
      else if(f === 'owner' || f === 'name' || f === 'note') it[f] = String(t.value || '').slice(0, 160);
      else it[f] = Math.max(0, f === 'weight' ? (+t.value || 0) : Math.round(+t.value) || 0);
      save(); summary();
    }
  });
  body.addEventListener('change', e => {
    const t = e.target;
    if(t.dataset && t.dataset.invField === 'attuned'){
      const row = t.closest('[data-inv-row]'); const it = row && data.items.find(x => x.id === row.dataset.invRow);
      if(it){ it.attuned = !!t.checked; save(); summary(); }
    }
  });
  closeBtn?.addEventListener('click', close);
  modal.addEventListener('click', e => { if(e.target === modal) close(); });
  document.getElementById('btnInventory')?.addEventListener('click', open);
  window.openInventory = open;
})();
