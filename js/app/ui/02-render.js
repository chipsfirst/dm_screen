/* ════════════ Render: sidebar tree ════════════ */
/* ════════════════ Render: canvas ════════════════ */
/* Состояние холста живёт в 01-state-data.js. */
import { canvasEffectiveCols, saveCanvasView, canvasGroups, cardMatchesQuery, updateCanvasTools } from './02-render-canvas-prefs.js';
import { modOf, signed } from '../core/02-rules.js';
import { hpMaxNum, hpCurNum, woundOf, woundLabel, hpMaxOf, hpCurOf, blockHpBarHtml, blockHitDie, blockRest, hpApply, hpInputDamage } from './02-render-hp.js';
import { mobStatBlockHtml, highlightAct, splitAct, docIcon } from './02-render-statblock.js';
import { escapeHtml, autoTextareaStyle, sheetTextHtml } from './02-render-fields.js';
import { linkTarget, linkedBlocksOf, sessionsForBlock, mapMarkersForBlock, linksHtml, blockPreview } from './02-render-links.js';
import { sheetNotesViewHtml, sheetNotesHtml, mobPreviewSheetHtml, mobDataSheetRead, sheetActionsHtml, pcSheetRead, mobSheetRead, pcNotesHtml } from './02-render-sheet.js';

function render(){
  const canvas = document.getElementById('canvas');
  canvas.classList.toggle('free', freeLayout);
  canvas.style.setProperty('--canvas-cols', canvasEffectiveCols());
  let base = blocks;
  if(canvasTypeFilter!=='all') base=base.filter(b=>b.type===canvasTypeFilter);
  let list = searchFilter ? base.filter(matches) : (activeParentId===null ? base : base.filter(b=>b.id===activeParentId));
  const q = canvasQuery.trim().toLowerCase();
  if(q) list = list.filter(b=> cardMatchesQuery(b, q));
  const sortEl = document.getElementById('canvasSort');
  const sortMode = sortEl ? sortEl.value : 'group';
  if(sortMode === 'title') list = list.slice().sort((a,b)=> String(a.title||'').localeCompare(String(b.title||''), 'ru'));
  else if(sortMode === 'new') list = list.slice().reverse();
  const crumbEl = document.getElementById('crumbsRoot');
  if(crumbEl) crumbEl.textContent = 'Карточки'
    + (searchFilter?' · результаты поиска':'') + (q?' · фильтр: '+canvasQuery.trim():'')
    + (activeParentId===null?'':(' / '+(findBlock(activeParentId)?.title||'корень')));

  if(!list.length){
    if(q){
      canvas.innerHTML = `<div class="canvas-empty">
        <span class="ce-icon">${gi('search')}</span>
        <h3>Ничего не найдено</h3>
        <p>По фильтру «${escapeHtml(canvasQuery.trim())}» карточек нет.</p>
        <div class="ce-actions"><button type="button" data-empty-action="reset-filter">Сбросить фильтр</button></div>
      </div>`;
    } else if(canvasTypeFilter==='mob'){
      canvas.innerHTML = `<div class="canvas-empty">
        <span class="ce-icon">${gi('monsters')}</span>
        <h3>Монстров пока нет</h3>
        <p>Возьмите готового из бестиария или создайте своего по пресету.</p>
        <div class="ce-actions">
          <button type="button" data-empty-action="bestiary">${gi('book')} Бестиарий</button>
          <button type="button" data-empty-action="mob-preset">${gi('monsters')} Создать монстра</button>
        </div>
      </div>`;
    } else if(searchFilter){
      canvas.innerHTML = `<div class="canvas-empty">
        <span class="ce-icon">${gi('search')}</span>
        <h3>Ничего не найдено</h3>
        <p>Попробуйте изменить запрос или сбросить поиск.</p>
        <div class="ce-actions"><button type="button" data-empty-action="reset-filter">Сбросить поиск</button></div>
      </div>`;
    } else {
      canvas.innerHTML = `<div class="canvas-empty">
        <span class="ce-icon">${gi('character')}</span>
        <h3>Ширма пока пуста</h3>
        <p>Начните с героя или заметки. Монстров можно взять из бестиария.</p>
        <div class="ce-actions">
          <button type="button" data-empty-action="pc">${gi('character')} Создать персонажа</button>
          <button type="button" data-empty-action="note">${gi('note')} Добавить заметку</button>
          <button type="button" data-empty-action="bestiary">${gi('book')} Бестиарий</button>
        </div>
      </div>`;
    }
  } else {
    const safeCard = b => { try { return blockCard(b); } catch(e){
      return `<div class="block" data-id="${b.id}"><div class="block-head"><div class="ttl-note"><span>${escapeHtml(b.title||'Блок')}</span></div></div><div class="block-body"><div class="hint">Ошибка отображения блока: ${escapeHtml(String((e&&e.message)||e))}</div></div></div>`;
    } };
    if(freeLayout){
      canvas.innerHTML = '<svg class="canvas-links" id="canvasLinks" aria-hidden="true"></svg>' + list.map((b,idx)=>{
        const card = safeCard(b);
        const x = b.x!=null?b.x:(40 + (idx%4)*400), y = b.y!=null?b.y:(40 + Math.floor(idx/4)*280);
        b.x = x; b.y = y;
        return `<div class="canvas-free-wrap" style="position:absolute;left:${x}px;top:${y}px;width:${b.w||360}px;z-index:${b._z||0}">${card}</div>`;
      }).join('');
    } else {
      const flowCls = 'canvas-flow' + (canvasView === 'list' ? ' view-list' : '');
      {
        let html = '';
        canvasGroups(list).forEach(g=>{
          const closed = sectionCollapsed.has(g.key);
          html += `<div class="canvas-section${closed ? ' closed' : ''}" data-sec="${g.key}">`
            + `<button type="button" class="cs-toggle" data-section="${g.key}" aria-expanded="${closed ? 'false' : 'true'}" title="${closed ? 'Развернуть раздел' : 'Свернуть раздел'}">${closed ? '▸' : '▾'}</button>`
            + `<span class="cs-title">${g.title}</span><span class="cs-count">${g.items.length}</span></div>`;
          if(!closed) html += g.items.map(safeCard).join('');
        });
        canvas.innerHTML = `<div class="${flowCls}">` + html + `</div>`;
      }
    }
  }
  updateCanvasTools();
  save();
}

function blockIsWide(b){
  let len = String(b.text||'').length;
  if(b.type==='mob' && b.mdata && Array.isArray(b.mdata.acts)){
    b.mdata.acts.forEach(a=>{ len += String((a&&a.text)||'').length; });
  }
  return len > 800;
}

function blockSummary(b){
  const p = b.props||{};
  const pick = b.type==='mob'
    ? [['Опасн.','ОП'],['КД','КД'],['ХП','ХП']]
    : (b.type==='pc' ? [['Класс','Класс'],['Броня КК','КД']] : []);
  const parts = pick.map(([k,lbl])=>{
    const v = p[k];
    return (v!=null && String(v).trim()!=='') ? lbl+': '+String(v) : '';
  }).filter(Boolean);
  if(b.type==='pc'){
    const max = hpMaxOf(b);
    if(max) parts.push(`ХП ${hpCurOf(b)}/${max}`);
    const attack = String(b.text || '').split('\n').map(s => s.trim()).find(s => /^[•\-–]\s+\S/.test(s));
    if(attack) parts.push(attack.replace(/^[•\-–]\s+/, '').slice(0, 48));
  }
  return parts.slice(0,4).join(' · ');
}
function blockCard(b){
  const border = 'border-'+b.type;
  const ttype = TYPE_LABEL[b.type];
  const w = b.w || 820;
  const wide = blockIsWide(b) ? ' block-wide' : '';
  const summary = blockSummary(b) || blockPreview(b);
  const sessList = sessionsForBlock(b);
  const sessBadge = sessList.length
    ? `<button type="button" class="sess-badge" data-session-open="${sessList[0].id}" title="${escapeHtml(sessList.map(s=>s.title||'Сессия').join(', '))}">◈ ${sessList.length}</button>`
    : '';
  const mapList = mapMarkersForBlock(b);
  const mapBadge = mapList.length
    ? `<button type="button" class="sess-badge map-badge" data-map-open="${mapList[0].map.id}" data-map-marker="${mapList[0].marker.id}" title="${escapeHtml(mapList.map(x=>x.map.name||'Карта').join(', '))}">⌖ ${mapList.length}</button>`
    : '';
  const widthStyle = (typeof freeLayout !== 'undefined' && freeLayout) ? ` style="width:${w}px"` : '';
  return `<div class="block ${border}${wide}" data-id="${b.id}"${widthStyle}>
    <div class="block-head" data-toggle>
      <span class="collapse">›</span>
      <div class="block-main">
        <div class="block-title-row">
          <span class="block-title" data-title="${b.id}" contenteditable="false" spellcheck="false" title="Открыть карточку">${escapeHtml(b.title||'(без названия)')}</span>
          <span class="type-tag ${b.type}">${ttype}</span>
          ${(b.type==='pc' || b.type==='mob') ? blockHpBarHtml(b) : ''}
        </div>
        ${summary ? `<div class="block-sub" title="${escapeHtml(summary)}">${escapeHtml(summary)}</div>` : ''}
      </div>
      <span class="block-badges">${sessBadge}${mapBadge}</span>
    </div>
    <div class="resize-handle" data-resize="${b.id}" title="Изменить размер"></div>
  </div>`;
}

function blockFoot(b){
  const rollAll = b.type==='pc'
    ? `<button data-action="rollAll" data-roll-id="${b.id}" title="Бросить d20 по всем характеристикам">Бросок всех</button>`
    : '';
  const battleMap = (b.type==='pc'||b.type==='mob')
    ? `<button data-action="battle" data-battle-id="${b.id}" title="Добавить во вкладку «Бой»">${gi('battle')} В бой</button><button data-action="map" data-map-id="${b.id}" title="Поставить на карту">${gi('map')} На карту</button>`
    : '';
  const tplBtn = b.type!=='img'
    ? `<button data-action="tpl" data-tpl-id="${b.id}" title="Сохранить карточку как шаблон">В шаблон</button>`
    : '';
  const printBtn = `<button data-action="print" data-print-id="${b.id}" title="Печать карточки или сохранение в PDF">${gi('export')} Печать</button>`;
  return `<div class="block-foot">
        ${rollAll}
        ${battleMap}
        ${tplBtn}
        ${printBtn}
        <span class="size-info" title="Ширина карточки">↔ <input class="resize-input" type="number" min="200" max="1600" step="20" value="${b.w||820}" data-width="${b.id}" title="Ширина блока, px"></span>
        <button class="del" data-action="delete">Удалить блок</button>
      </div>`;
}
function bodyHtml(b){
  if(b.type==='mob' && b.mdata){
    return `<div class="block-body"><div class="sheet">${sheetActionsHtml(b)}${mobDataSheetRead(b)}${sheetNotesHtml(b, sheetTextHtml(b.text))}</div>${linksHtml(b)}</div>`;
  }
  if(b.type==='pc' || b.type==='mob'){
    const read = b.type==='pc' ? pcSheetRead(b) : mobSheetRead(b);
    const notes = b.type==='pc' ? pcNotesHtml(b) : sheetTextHtml(b.text);
    return `<div class="block-body"><div class="sheet">${sheetActionsHtml(b)}${read}${sheetNotesHtml(b, notes)}</div>${linksHtml(b)}</div>`;
  }
  let inner='';
  if(b.type==='img'){
    const src = safeMediaSrc(mediaFor(b));
    if(!src && b.dataKey && typeof mediaEnsure === 'function'){
      mediaEnsure(b.dataKey).then(v => { if(v && typeof render === 'function') render(); });
    }
    if(src && b.kind==='image'){
      inner += `<div class="block-img-prev"><img src="${escapeHtml(src)}" alt="${escapeHtml(b.fileName||'')}"></div>`;
    } else if(src && b.kind==='doc'){
      inner += `<div class="block-doc"><span class="doc-ico">${docIcon(b.fileName)}</span>
        <span class="doc-name">${escapeHtml(b.fileName||'документ')}</span>
        <span class="doc-size">${escapeHtml(b.sizeLabel||'')}</span>
        <a class="doc-open" href="${escapeHtml(src)}" download="${escapeHtml(b.fileName||'doc')}">Скачать</a>
        <a class="doc-open" href="${escapeHtml(src)}" target="_blank" rel="noopener noreferrer">Открыть</a>
      </div>`;
    }
  }
  inner += `<textarea data-field="text" data-id="${b.id}" style="${autoTextareaStyle(b.text)}">${escapeHtml(b.text)}</textarea>`;
  return `<div class="block-body">${inner}${linksHtml(b)}</div>
    ${blockFoot(b)}`;
}
/* ═══ Ресурсы (ячейки, патроны, вдохновение и т.п.) ═══ */
function findBlockRes(id, i){ const b=findBlock(id); if(!b) return null; return (b.res||[])[i]; }
/* ════════════ Helpers ════════════ */
const modf = modOf;
function matches(b){
  if(!searchFilter) return true;
  const q = searchFilter.toLowerCase();
  const props = Object.values(b.props||{}).join(' ').toLowerCase();
  const resNames = Array.isArray(b.res) ? b.res.map(r=>(r&&r.name)||'').join(' ') : '';
  return (b.title||'').toLowerCase().includes(q) || (b.text||'').toLowerCase().includes(q)
    || props.includes(q) || resNames.toLowerCase().includes(q);
}


/* Панель «Ширма»: тип-фильтры и компактные меню «Вид / Ещё» */
(function(){
  document.querySelectorAll('[data-type-filter]').forEach(b=>{
    b.addEventListener('click', ()=>{
      canvasTypeFilter=b.dataset.typeFilter||'all';
      render();
    });
  });
  const pairs=[['canvasViewBtn','canvasViewPanel'],['canvasMoreBtn','canvasMorePanel']];
  const closeAll=(except)=>{
    pairs.forEach(([bid,pid])=>{
      const panel=document.getElementById(pid); const btn=document.getElementById(bid);
      if(panel && panel!==except){ panel.classList.remove('open'); btn?.setAttribute('aria-expanded','false'); }
    });
  };
  pairs.forEach(([bid,pid])=>{
    const btn=document.getElementById(bid); const panel=document.getElementById(pid);
    if(!btn || !panel) return;
    btn.addEventListener('click', e=>{
      e.stopPropagation();
      const on=!panel.classList.contains('open');
      closeAll(panel);
      panel.classList.toggle('open',on);
      btn.setAttribute('aria-expanded',on?'true':'false');
    });
    panel.addEventListener('click', e=>{
      if(e.target.closest('button') && !e.target.closest('.canvas-zoom')){
        panel.classList.remove('open'); btn.setAttribute('aria-expanded','false');
      }
    });
  });
  document.addEventListener('click', e=>{
    if(!e.target.closest('#canvasViewPanel') && !e.target.closest('#canvasMorePanel') && !e.target.closest('#canvasViewBtn') && !e.target.closest('#canvasMoreBtn')) closeAll();
  });
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeAll(); });
})();

Object.assign(window, {
  saveCanvasView, render, blockSummary, linkTarget, linkedBlocksOf, blockCard, bodyHtml, sheetNotesViewHtml, mobPreviewSheetHtml, findBlockRes, hpMaxNum, hpCurNum, woundOf, woundLabel, hpMaxOf, hpCurOf, hpApply, hpInputDamage, blockRest, blockHitDie, mobStatBlockHtml, highlightAct, splitAct, modf, signed, escapeHtml, matches
});

export { render, escapeHtml, blockSummary, blockCard, bodyHtml, sheetNotesViewHtml, mobPreviewSheetHtml, hpMaxOf, hpCurOf, hpMaxNum, hpCurNum, woundOf, woundLabel, mobStatBlockHtml, highlightAct, splitAct, modf, signed, matches };
