import { ShiraHtml } from '../core/00-html.js';
/* ═══ Менеджер паков и авторский режим ═══ */
function initPacks(){
  const manager = document.getElementById('packsModal');
  const editor = document.getElementById('packEditorModal');
  if(!manager || !editor) return;

  const TYPE_LABEL = {
    treasure:'Сокровище', loot:'Лут', npc:'НПС', advice:'Совет',
    hook:'Зацепка', location:'Локация', scene:'Сцена', monster:'Монстр'
  };
  const EXTRA_FIELDS = {
    treasure:[['tier','Полоса уровней'],['hook','Зацепка']],
    loot:[['rarity','Редкость'],['hook','Зацепка']],
    npc:[['role','Роль'],['want','Хочет'],['fear','Боится'],['secret','Тайна'],['quirk','Привычка'],['voice','Голос']],
    advice:[['moment','Когда уместен'],['example','Пример']],
    hook:[['chapter','Глава'],['clue','Улика']],
    location:[['chapter','Глава'],['danger','Опасность'],['reward','Награда']],
    scene:[['chapter','Глава'],['danger','Опасность'],['reward','Награда']],
    monster:[['chapter','Глава'],['bestiary','Имя в бестиарии']]
  };

  const { html } = ShiraHtml;
  const norm = v => String(v == null ? '' : v).toLowerCase().replace(/ё/g,'е').trim();
  const safeName = v => String(v || 'pack').replace(/[\/\\:*?"<>|]+/g,'_').slice(0,80);

  let query = '';
  let status = '';
  let draft = [];
  let draftStatus = '';
  let editingId = null;

  function api(){ return window.ShiraPacks || null; }

  function setStatus(msg){
    status = msg || '';
    const el = document.getElementById('packsStatus');
    if(el) el.textContent = status;
  }

  function renderManager(){
    const list = api() ? api().packs() : [];
    const q = norm(query);
    const rows = list.filter(p => !q || norm(p.title + ' ' + p.description + ' ' + p.license).includes(q));
    const el = document.getElementById('packsList');
    if(!el) return;
    el.innerHTML = rows.length
      ? html`${rows.map(p => {
          const count = (p.items || []).length;
          const badge = p.builtin ? 'Встроенный' : 'Мой пак';
          const kind = p.kind === 'adventure' ? 'приключение' : 'контент';
          return html`<article class="pack-row" data-pack-id="${p.id}">
            <div class="pack-row-main">
              <div class="pack-row-title"><b>${p.title}</b><span class="pack-badge${p.builtin ? ' builtin' : ''}">${badge}</span></div>
              ${p.description ? html`<p>${p.description}</p>` : html`<p class="pack-empty">Без описания</p>`}
              <div class="pack-meta"><span>${count} записей</span><span>${kind}</span>${p.license ? html`<span>${p.license}</span>` : ''}</div>
            </div>
            <div class="pack-row-actions">
              <button type="button" data-pack-open="${p.id}">Открыть</button>
              <button type="button" data-pack-export="${p.id}">Экспорт</button>
              ${p.builtin ? '' : html`<button type="button" data-pack-edit="${p.id}">Изменить</button><button type="button" class="pack-del" data-pack-del="${p.id}">Удалить</button>`}
            </div>
          </article>`;
        })}`
      : html`<div class="lib-empty">Паки не найдены. Создайте свой или импортируйте JSON.</div>`;
    setStatus(status || (list.length ? `Всего паков: ${list.length}` : ''));
  }

  function openManager(){
    query = '';
    const search = document.getElementById('packSearch');
    if(search) search.value = '';
    status = '';
    renderManager();
    openModal(manager, document.getElementById('btnPacks') || document.activeElement);
  }

  function exportPack(p){
    if(!p) return;
    const payload = {
      format:'shirma-pack/1',
      exportedAt:new Date().toISOString(),
      packs:[{
        id:p.id, title:p.title, description:p.description, license:p.license,
        kind:p.kind, items:p.items
      }]
    };
    const text = JSON.stringify(payload, null, 2);
    const name = safeName(p.title) + '.shirma-pack.json';
    if(typeof saveFile === 'function') saveFile(name, text, 'application/json');
    else {
      const url = URL.createObjectURL(new Blob([text], {type:'application/json'}));
      const a = document.createElement('a');
      a.href = url; a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
  }

  function findPack(id){
    return (api() ? api().packs() : []).find(p => p.id === id) || null;
  }

  function renderExtra(){
    const type = document.getElementById('packItemType')?.value || 'treasure';
    const box = document.getElementById('packItemExtra');
    if(!box) return;
    const fields = EXTRA_FIELDS[type] || [];
    box.innerHTML = fields.length
      ? html`<div class="pack-extra-grid">${fields.map(([key,label]) =>
          html`<label>${label}<input type="text" data-pack-field="${key}" maxlength="900"></label>`
        )}</div>`
      : html``;
  }

  function resetItemForm(){
    ['packItemTitle','packItemText','packItemTags'].forEach(id => {
      const el = document.getElementById(id);
      if(el) el.value = '';
    });
    renderExtra();
  }

  function renderDraft(){
    const list = document.getElementById('packDraftList');
    const count = document.getElementById('packDraftCount');
    if(count) count.textContent = `${draft.length} ${draft.length === 1 ? 'запись' : (draft.length < 5 ? 'записи' : 'записей')}`;
    if(!list) return;
    list.innerHTML = draft.length
      ? html`${draft.map((it, i) => html`<div class="pack-draft-row">
          <span class="pack-draft-kind">${TYPE_LABEL[it.type] || it.type}</span>
          <b>${it.title}</b>
          <button type="button" data-draft-del="${i}" aria-label="Убрать запись">✕</button>
        </div>`)}`
      : html`<div class="pack-draft-empty">Пока пусто. Добавьте первую запись ниже.</div>`;
    const st = document.getElementById('packItemStatus');
    if(st) st.textContent = draftStatus;
  }

  function openEditor(pack){
    draft = pack && Array.isArray(pack.items) ? JSON.parse(JSON.stringify(pack.items)) : [];
    editingId = pack ? pack.id : null;
    draftStatus = '';
    const values = {
      packTitle:pack ? pack.title : '',
      packDescription:pack ? pack.description : '',
      packLicense:pack ? pack.license : ''
    };
    Object.keys(values).forEach(id => {
      const el = document.getElementById(id);
      if(el) el.value = values[id] || '';
    });
    const heading = document.getElementById('packEditorTitle');
    if(heading) heading.textContent = pack ? 'Изменить пак' : 'Новый пак';
    const kind = document.getElementById('packKind');
    if(kind) kind.value = pack && pack.kind === 'adventure' ? 'adventure' : 'content';
    const type = document.getElementById('packItemType');
    if(type) type.value = 'treasure';
    resetItemForm();
    renderDraft();
    closeModal(manager);
    openModal(editor, document.getElementById('packNew') || document.activeElement);
  }

  function addDraftItem(){
    const type = document.getElementById('packItemType')?.value || 'treasure';
    const title = document.getElementById('packItemTitle')?.value.trim() || '';
    if(!title){ draftStatus = 'Нужно название записи.'; renderDraft(); return; }
    const item = {
      type,
      title,
      text:document.getElementById('packItemText')?.value.trim() || '',
      tags:document.getElementById('packItemTags')?.value.trim() || ''
    };
    document.querySelectorAll('#packItemExtra [data-pack-field]').forEach(input => {
      item[input.dataset.packField] = input.value.trim();
    });
    draft.push(item);
    draftStatus = `Добавлено: ${title}`;
    resetItemForm();
    renderDraft();
    document.getElementById('packItemTitle')?.focus();
  }

  function savePack(download){
    const title = document.getElementById('packTitle')?.value.trim() || '';
    if(!title){ toast('Укажите название пака'); return; }
    if(!draft.length){ toast('Добавьте хотя бы одну запись'); return; }
    if(!api()){ toast('Менеджер паков недоступен'); return; }
    const raw = {
      id:editingId || ('user-' + Date.now().toString(36)),
      title,
      description:document.getElementById('packDescription')?.value.trim() || '',
      license:document.getElementById('packLicense')?.value.trim() || '',
      kind:document.getElementById('packKind')?.value || 'content',
      items:draft.slice()
    };
    const saved = api().add(raw);
    if(!saved){ toast('Не удалось сохранить пак: проверьте записи'); return; }
    if(download) exportPack(saved);
    closeModal(editor);
    openManager();
    setStatus(download
      ? `Пак «${saved.title}» сохранён и скачан как JSON.`
      : `Пак «${saved.title}» сохранён.`);
    toast(download ? 'Пак сохранён и скачан' : 'Пак сохранён');
  }

  function importPacks(file){
    if(!file || !api()) return;
    const read = typeof file.text === 'function'
      ? file.text()
      : new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ''));
          r.onerror = reject;
          r.readAsText(file);
        });
    read.then(text => {
      let data;
      try{ data = JSON.parse(text); }
      catch(e){ setStatus('JSON не прочитан: проверьте синтаксис.'); return; }
      const raw = Array.isArray(data)
        ? data
        : (Array.isArray(data.packs) ? data.packs : (data.pack ? [data.pack] : [data]));
      let added = 0;
      raw.forEach(p => { if(api().add(p)) added++; });
      renderManager();
      setStatus(added ? `Импортировано паков: ${added}.` : 'В файле нет корректных паков.');
      if(added) toast('Паки импортированы: ' + added);
    }).catch(() => setStatus('Не удалось прочитать файл.'));
  }

  document.getElementById('btnPacks')?.addEventListener('click', openManager);
  document.getElementById('packsClose')?.addEventListener('click', () => closeModal(manager));
  manager.addEventListener('click', e => {
    if(e.target === manager){ closeModal(manager); return; }
    const open = e.target.closest('[data-pack-open]');
    if(open){
      const p = findPack(open.dataset.packOpen);
      if(p){ closeModal(manager); api()?.openContent(p.id); }
      return;
    }
    const exp = e.target.closest('[data-pack-export]');
    if(exp){ exportPack(findPack(exp.dataset.packExport)); return; }
    const edit = e.target.closest('[data-pack-edit]');
    if(edit){
      const p = findPack(edit.dataset.packEdit);
      if(p){ closeModal(manager); openEditor(p); }
      return;
    }
    const del = e.target.closest('[data-pack-del]');
    if(del){ api()?.remove(del.dataset.packDel); }
  });
  document.getElementById('packSearch')?.addEventListener('input', e => { query = e.target.value; renderManager(); });
  document.getElementById('packNew')?.addEventListener('click', () => openEditor());
  document.getElementById('packImport')?.addEventListener('click', () => document.getElementById('packFile')?.click());
  document.getElementById('packFile')?.addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if(file) importPacks(file);
    e.target.value = '';
  });

  document.getElementById('packEditorClose')?.addEventListener('click', () => closeModal(editor));
  editor.addEventListener('click', e => {
    if(e.target === editor) closeModal(editor);
    const rm = e.target.closest('[data-draft-del]');
    if(rm){
      const i = Number(rm.dataset.draftDel);
      if(Number.isInteger(i) && i >= 0){ draft.splice(i, 1); draftStatus = ''; renderDraft(); }
    }
  });
  document.getElementById('packItemType')?.addEventListener('change', renderExtra);
  document.getElementById('packAddItem')?.addEventListener('click', addDraftItem);
  document.getElementById('packSaveDraft')?.addEventListener('click', () => savePack(false));
  document.getElementById('packSaveExport')?.addEventListener('click', () => savePack(true));
  document.addEventListener('shirma:packs-changed', () => {
    if(!manager.hidden) renderManager();
  });

  renderExtra();
  renderDraft();

  window.openPacksManager = openManager;
}
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', initPacks, { once:true });
} else {
  initPacks();
}
