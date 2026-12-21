/* Вставка блоков, лута, встреч и статблоков в сессию. */
import { insertHtmlAtCaret } from './12-sessions-core.js';
import { ensureTaskDeleteButtons } from './12-sessions-html.js';
import { ensureEditorCaret } from './12-sessions-list.js';
import { syncSessionEdit } from './12-sessions-rail.js';
function insertSessionBlock(html){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  ed.focus(); ensureEditorCaret(ed);
  const sel=window.getSelection();
  let node=sel && sel.rangeCount ? sel.anchorNode : null;
  if(node && node.nodeType===3) node=node.parentNode;
  const block=node && node.closest ? node.closest('h1,h2,h3,p,li,blockquote,pre,.org-task,.sess-statblock,.sess-secret') : null;
  const box=document.createElement('div');
  box.innerHTML=html;
  const frag=document.createDocumentFragment();
  while(box.firstChild) frag.appendChild(box.firstChild);
  if(block && block!==ed && ed.contains(block)){
    block.after(frag);
  } else if(!insertHtmlAtCaret(html)) return;
  ensureTaskDeleteButtons(ed);
  syncSessionEdit();
}
function insertSessionSecret(){
  insertSessionBlock('<details class="sess-secret" data-revealed="0"><summary>Секрет</summary><label class="sess-secret-state" contenteditable="false"><input type="checkbox" class="org-secret-done" contenteditable="false"> вскрыто</label><p>Что скрыто от игроков:</p></details>');
}
function insertSessionLoot(){
  insertSessionBlock('<h3>Добыча</h3><ul><li>Предмет или сумма:</li><li>Кому достанется:</li></ul>');
}
function insertSessionEncounter(){
  insertSessionBlock('<h3>Встреча</h3><p>Противники и обстановка:</p><div class="org-task"><input type="checkbox" class="org-check" contenteditable="false"><span class="org-task-text">Выставить инициативу</span></div>');
}
function sessionRollFormula(formula){
  const m=String(formula||'').trim().match(/^(\d*)d(\d+)([+-]\d+)?$/i);
  if(!m) return null;
  const count=Math.max(1,Math.min(50,parseInt(m[1]||'1',10)));
  const faces=Math.max(2,Math.min(100,parseInt(m[2],10)));
  const mod=parseInt(m[3]||'0',10)||0;
  let total=mod, rolls=[];
  for(let i=0;i<count;i++){ const r=1+Math.floor(Math.random()*faces); rolls.push(r); total+=r; }
  return { total, rolls, text:(count>1?rolls.join(' + ')+' ':'')+(mod?(mod>0?'+':'')+mod+' ':'')+'= '+total };
}
async function insertSessionDice(){
  const formula=await uiPrompt('Формула броска:','1d20');
  if(!formula) return;
  const f=String(formula).trim();
  insertSessionBlock(`<button type="button" class="sess-dice" contenteditable="false" data-dice="${escapeHtml(f)}">🎲 ${escapeHtml(f)}</button> `);
}
function rollSessionDiceButton(btn){
  if(!btn) return;
  const formula=btn.getAttribute('data-dice')||'1d20';
  const r=sessionRollFormula(formula);
  if(!r){ toast('Формула не распознана'); return; }
  btn.innerHTML='🎲 '+escapeHtml(formula)+' <span class="sess-dice-result">= '+r.total+'</span>';
  btn.title=(r.rolls.length>1?r.rolls.join(' + ')+' = ':'')+r.total;
  syncSessionEdit();
}
function sessionMobEntries(){
  const out=[];
  blocks.filter(b=>b && b.type==='mob').forEach(b=> out.push({ key:'b:'+b.id, title:b.title||'Монстр', sub:blockSummary(b)||'Карточка бестиария' }));
  const best=(window.BESTIARY||[]).concat(typeof BOOKS_CREATURES!=='undefined'?BOOKS_CREATURES:[]);
  best.forEach((m,i)=>{
    if(!m) return;
    const title=m.n||m.en||'Монстр';
    const sub=[m.type, m.cr&&m.cr!=='—'?'CR '+m.cr:'', m.src].filter(Boolean).join(' · ');
    out.push({ key:'m:'+i, title, sub });
  });
  return out;
}
function renderSessionMobList(){
  const list=document.getElementById('sessionMobList');
  if(!list) return;
  const q=String(document.getElementById('sessionMobSearch')?.value||'').toLowerCase().replace(/ё/g,'е');
  const items=sessionMobEntries().filter(x=> !q || (x.title+' '+x.sub).toLowerCase().replace(/ё/g,'е').includes(q)).slice(0,150);
  list.innerHTML=items.length ? items.map(x=>`<button type="button" class="session-pick-row" data-mob-pick="${escapeHtml(x.key)}"><b>${escapeHtml(x.title)}</b><small>${escapeHtml(x.sub||'')}</small></button>`).join('') : '<div class="sr-empty">Монстры не найдены</div>';
}
function openSessionMobPicker(){
  const list=document.getElementById('sessionMobList');
  if(list && !(window.BESTIARY && window.BESTIARY.length)) list.innerHTML='<div class="sr-empty">Загружаю бестиарий…</div>';
  renderSessionMobList();
  const modal=document.getElementById('sessionMobModal');
  if(modal) openModal(modal, document.getElementById('sessionCmdBtn'));
  if(typeof ensureBestiary==='function' && !(window.BESTIARY && window.BESTIARY.length)){
    ensureBestiary().then(()=>renderSessionMobList()).catch(()=>renderSessionMobList());
  }
  setTimeout(()=>document.getElementById('sessionMobSearch')?.focus(),40);
}
function insertMobStatblock(key){
  const str=String(key||'');
  let b=null;
  if(str.startsWith('b:')) b=findBlock(str.slice(2));
  else if(str.startsWith('m:')){
    const best=(window.BESTIARY||[]).concat(typeof BOOKS_CREATURES!=='undefined'?BOOKS_CREATURES:[]);
    const m=best[+str.slice(2)];
    if(m){
      b={ title:m.n||m.en||'Монстр', type:'mob', mdata:{
        type:m.type, cr:m.cr, ac:m.ac, hp:m.hp, sp:m.sp, init:m.init,
        ab_list:m.ab_list||[], sk:m.sk||'', sen:m.sen||'', lang:m.lang||'',
        sav:m.sav||'', imm:m.imm||'', acts:m.acts||[]
      }};
    }
  }
  if(!b) return;
  const html='<div class="sess-statblock" contenteditable="false"><h3>'+escapeHtml(b.title||'Монстр')+'</h3>'+mobStatBlockHtml(b)+'</div>';
  insertSessionBlock(html);
  closeModal(document.getElementById('sessionMobModal'));
  toast('Статблок добавлен');
}
function carrySingleTask(index){
  const ed=document.getElementById('sessionEditor'); if(!ed) return;
  const task=[...ed.querySelectorAll('.org-task')][index]; if(!task) return;
  const title='Следующая сессия';
  newSession(true,{ title, html:'<h1>'+title+'</h1>'+task.outerHTML });
  toast('Шаг перенесён в новую сессию');
}

export { insertSessionBlock, insertSessionSecret, insertSessionLoot, insertSessionEncounter, sessionRollFormula, insertSessionDice, rollSessionDiceButton, sessionMobEntries, renderSessionMobList, openSessionMobPicker, insertMobStatblock, carrySingleTask };
