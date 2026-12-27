import { ShiraHtml } from '../core/00-html.js';
import { ContentData } from './35-content-data.js';
import { ContentImport } from './35-content-import.js';
/* ═══ Контент-паки: сокровища, лут, НПС и советы ═══ */
function initContentPacks(){
  const modal = document.getElementById('contentModal');
  if(!modal) return;

  const {
    PACK_KEY, TYPE_LABEL, TYPE_ORDER, ADVENTURE_TYPES, TAB_ORDER,
    norm, clean, sanitizeItem, sanitizePacks, loadPacks, metaOf, detailsOf, parseCsv, headerMap
  } = ContentData;

  const { html, raw } = ShiraHtml;

  let userPacks = loadPacks();
  let activeTab = 'treasure';
  let query = '';
  let selectedPack = 'all';
  let featured = null;
  let importStatus = '';

  function savePacks(){
    if(!window.ShiraStore.setJson(PACK_KEY, userPacks)) toast('Не удалось сохранить пак: хранилище переполнено');
    try{ document.dispatchEvent(new CustomEvent('shirma:packs-changed')); }catch(e){}
  }
  const allPacks = () => ContentData.allPacks(userPacks);
  const flatItems = () => ContentData.flatItems(userPacks);
  const findItem = id => ContentData.findItem(id, userPacks);
  function cardHtml(it){
    const meta = metaOf(it);
    const details = detailsOf(it);
    const tags = (it.tags || []).map(t => html`<span>${t}</span>`);
    return html`<article class="content-card${featured === it._id ? ' is-featured' : ''}" data-content-id="${it._id}">
      <div class="content-card-top">
        <span class="content-kind k-${it.type}">${TYPE_LABEL[it.type]}</span>
        <span class="content-pack">${it._pack}${it._private ? ' · приватный' : ''}</span>
      </div>
      <h3>${it.title}</h3>
      ${meta ? html`<div class="content-meta">${meta}</div>` : ''}
      ${it.text ? html`<p>${it.text}</p>` : ''}
      ${details ? raw(details) : ''}
      ${tags.length ? html`<div class="content-tags">${tags}</div>` : ''}
      <div class="content-actions"><button type="button" data-content-add="${it._id}">${it.type === 'monster' && it.bestiary ? 'В бестиарий' : 'На ширму'}</button></div>
    </article>`;
  }

  const body = document.getElementById('contentBody');
  const toolbar = document.getElementById('contentToolbar');
  const importBox = document.getElementById('contentImport');
  const search = document.getElementById('contentSearch');
  const packSelect = document.getElementById('contentPack');
  const count = document.getElementById('contentCount');
  const importStatusEl = document.getElementById('contentImportStatus');
  const packsList = document.getElementById('contentPacksList');

  function renderPackSelect(){
    const packs = allPacks();
    packSelect.innerHTML = html`<option value="all">Все паки</option>${packs.map(p =>
      html`<option value="${p.id}">${p.title}${p.kind === 'adventure' ? ' · приключение' : ''}${p.builtin ? '' : ' · приватный'}</option>`
    )}`;
    if(!packs.some(p => p.id === selectedPack)) selectedPack = 'all';
    packSelect.value = selectedPack;
  }
  function match(it){
    if(selectedPack !== 'all' && it._packId !== selectedPack) return false;
    if(!query) return true;
    return norm([it.title, it.text, it.hook, it.role, it.want, it.fear, it.secret, it.quirk, it.voice, it.moment, it.example, it.chapter, it.clue, it.danger, it.reward, it.bestiary, (it.tags || []).join(' ')].join(' ')).indexOf(query) >= 0;
  }
  function currentItems(){
    let list = flatItems().filter(it => {
      if(activeTab === 'adventure') return it._kind === 'adventure' && ADVENTURE_TYPES.includes(it.type) && match(it);
      return it.type === activeTab && match(it);
    });
    if(featured){
      const i = list.findIndex(it => it._id === featured);
      if(i > 0) list.unshift(list.splice(i, 1)[0]);
    }
    return list;
  }
  function render(){
    const isImport = activeTab === 'import';
    toolbar.hidden = isImport;
    body.hidden = isImport;
    importBox.hidden = !isImport;
    if(isImport){
      renderImport();
      count.textContent = `Моих паков: ${userPacks.length}`;
      return;
    }
    const list = currentItems();
    body.innerHTML = list.length
      ? html`${list.map(cardHtml)}`
      : html`<div class="lib-empty">Ничего не найдено. Попробуйте другой запрос или пак.</div>`;
    count.textContent = `Найдено: ${list.length} · пакетов: ${allPacks().length}`;
    body.scrollTop = 0;
  }
  function renderImport(){
    if(importStatusEl) importStatusEl.textContent = importStatus;
    packsList.innerHTML = userPacks.length
      ? html`${userPacks.map(p => html`<div class="content-pack-row">
          <div><b>${p.title}</b><span>${p.items.length} записей</span></div>
          <button type="button" data-pack-del="${p.id}">Удалить</button>
        </div>`)}`
      : html`<div class="lib-empty">Своих паков пока нет. Загрузите CSV или скачайте шаблон.</div>`;
  }
  function setTab(tab){
    activeTab = TAB_ORDER.includes(tab) ? tab : 'treasure';
    featured = null;
    modal.querySelectorAll('[data-content-tab]').forEach(b => {
      const on = b.dataset.contentTab === activeTab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    render();
  }
  function textForNote(it){
    const lines = [TYPE_LABEL[it.type] + ': ' + it.title];
    const meta = metaOf(it);
    if(meta) lines.push(meta);
    if(it.text) lines.push('', it.text);
    if(it.want) lines.push('', 'Хочет: ' + it.want);
    if(it.fear) lines.push('Боится: ' + it.fear);
    if(it.secret) lines.push('Тайна: ' + it.secret);
    if(it.quirk) lines.push('Привычка: ' + it.quirk);
    if(it.voice) lines.push('Голос: ' + it.voice);
    if(it.hook) lines.push('', 'Зацепка: ' + it.hook);
    if(it.clue) lines.push('', 'Улика: ' + it.clue);
    if(it.danger) lines.push('', 'Опасность: ' + it.danger);
    if(it.reward) lines.push('', 'Награда: ' + it.reward);
    if(it.bestiary) lines.push('', 'Бестиарий: ' + it.bestiary);
    if(it.example) lines.push('', 'Пример: ' + it.example);
    if(it.tags && it.tags.length) lines.push('', 'Теги: ' + it.tags.join(', '));
    return lines.join('\n');
  }
  async function addToScreen(id){
    const it = findItem(id);
    if(!it) return;
    if(it.type === 'monster' && it.bestiary && typeof addMonsterBlock === 'function'){
      if(typeof ensureBestiary === 'function') await ensureBestiary().catch(()=>{});
      const pool = (window.BESTIARY || []).concat(typeof bestAll !== 'undefined' && Array.isArray(bestAll) ? bestAll : []);
      const mon = pool.find(x => x && (x.n === it.bestiary || x.en === it.bestiary));
      if(mon){
        closeModal(modal);
        addMonsterBlock(mon);
        return;
      }
    }
    const b = makeBlock('note', it.title);
    Object.assign(b, freeCascadePos());
    b.text = textForNote(it);
    blocks.push(b);
    save();
    render();
    showTab('chars');
    closeModal(modal);
    toast('На ширму: ' + it.title);
  }
  function randomPick(){
    const list = currentItems();
    if(!list.length){ toast('В этом разделе ничего нет'); return; }
    featured = list[Math.floor(Math.random() * list.length)]._id;
    render();
    toast('Случайный результат: ' + (findItem(featured) || {}).title);
  }

  const contentImport = ContentImport.create({
    parseCsv, headerMap, sanitizeItem, sanitizePacks, clean, TYPE_ORDER,
    getUserPacks: () => userPacks,
    setSelectedPack: (id) => { selectedPack = id; },
    setStatus: (v) => { importStatus = v; },
    savePacks, renderImport, renderPackSelect, setTab
  });
  const { importCsv, importJson, downloadTemplate } = contentImport;
  async function deletePack(id){
    const p = userPacks.find(x => x.id === id);
    if(!p) return;
    const ok = typeof uiConfirm === 'function'
      ? await uiConfirm(`Удалить пак «${p.title}»? Карточки, уже добавленные на ширму, останутся.`, {ok:'Удалить'})
      : true;
    if(!ok) return;
    userPacks = userPacks.filter(x => x.id !== id);
    savePacks();
    if(selectedPack === id) selectedPack = 'all';
    renderPackSelect();
    render();
    toast('Пак удалён');
  }

  function open(){
    renderPackSelect();
    render();
    openModal(modal, document.getElementById('btnContentPacks') || document.activeElement);
  }

  document.getElementById('btnContentPacks')?.addEventListener('click', open);
  document.getElementById('contentClose')?.addEventListener('click', () => closeModal(modal));
  modal.addEventListener('click', e => {
    if(e.target === modal){ closeModal(modal); return; }
    const tab = e.target.closest('[data-content-tab]');
    if(tab){ setTab(tab.dataset.contentTab); return; }
    const add = e.target.closest('[data-content-add]');
    if(add){ addToScreen(add.dataset.contentAdd); return; }
    const del = e.target.closest('[data-pack-del]');
    if(del){ deletePack(del.dataset.packDel); }
  });
  document.getElementById('contentRandom')?.addEventListener('click', randomPick);
  search?.addEventListener('input', () => { query = norm(search.value); featured = null; render(); });
  packSelect?.addEventListener('change', () => { selectedPack = packSelect.value; featured = null; render(); });
  document.getElementById('contentJsonPick')?.addEventListener('click', () => document.getElementById('contentJsonFile')?.click());
  document.getElementById('contentJsonFile')?.addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if(!file) return;
    if(typeof file.text === 'function'){
      file.text().then(txt => importJson(txt, file.name)).catch(() => { importStatus = 'Не удалось прочитать JSON.'; renderImport(); });
    } else {
      const r = new FileReader();
      r.onload = () => importJson(String(r.result || ''), file.name);
      r.readAsText(file);
    }
    e.target.value = '';
  });
  document.getElementById('contentCsvPick')?.addEventListener('click', () => document.getElementById('contentCsvFile')?.click());
  document.getElementById('contentCsvFile')?.addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if(!file) return;
    if(typeof file.text === 'function'){
      file.text().then(txt => importCsv(txt, file.name)).catch(() => { importStatus = 'Не удалось прочитать файл.'; renderImport(); });
    } else {
      const r = new FileReader();
      r.onload = () => importCsv(String(r.result || ''), file.name);
      r.readAsText(file);
    }
    e.target.value = '';
  });
  document.getElementById('contentCsvTemplate')?.addEventListener('click', downloadTemplate);

  window.openContentPacks = open;
  window.sanitizeContentPacks = sanitizePacks;

  /* Публичный API для менеджера паков и авторского режима */
  window.ShiraPacks = {
    packs(){
      return allPacks().map(p => ({
        id:p.id,
        title:p.title,
        description:p.description || '',
        license:p.license || '',
        kind:p.kind || 'content',
        builtin:!!p.builtin,
        private:!!p.private,
        items:(p.items || []).map(x => Object.assign({}, x))
      }));
    },
    add(raw){
      const list = sanitizePacks([raw]);
      if(!list.length) return null;
      const p = list[0];
      p.private = true;
      const i = userPacks.findIndex(x => x.id === p.id);
      if(i >= 0) userPacks[i] = p;
      else userPacks.push(p);
      savePacks();
      renderPackSelect();
      if(activeTab === 'import') renderImport();
      selectedPack = p.id;
      return JSON.parse(JSON.stringify(p));
    },
    remove(id){ return deletePack(id); },
    openContent(id){
      const p = allPacks().find(x => x.id === id);
      if(!p) return;
      selectedPack = id;
      query = '';
      if(search) search.value = '';
      setTab(p.kind === 'adventure' ? 'adventure' : (TYPE_ORDER.includes(p.items[0] && p.items[0].type) ? p.items[0].type : 'treasure'));
      open();
    }
  };
}
if(document.readyState === 'loading'){
  document.addEventListener('DOMContentLoaded', initContentPacks, { once:true });
} else {
  initContentPacks();
}
