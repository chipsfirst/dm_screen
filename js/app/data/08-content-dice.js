/* Кубики: выбор, броски, история и всплывающее значение. */
/* ═══ Dice ═══ */
let currentDie='d20';
/* rollHistory живёт в 01-state-data.js. */
const dieSel=document.getElementById('dieSel');
const dieCustom=document.getElementById('dieCustom');
function resolveDie(){
  if(dieSel && dieSel.value==='custom'){
    const n=parseInt(dieCustom && dieCustom.value)||0;
    return n>=2 ? `d${n}` : null;
  }
  return dieSel ? `d${dieSel.value}` : currentDie;
}
function applyDieUI(){
  if(!dieSel) return;
  const custom = dieSel.value==='custom';
  if(dieCustom) dieCustom.style.display = custom ? '' : 'none';
  const d=resolveDie();
  currentDie = d || currentDie;
}
if(dieSel){
  dieSel.addEventListener('change', applyDieUI);
}
if(dieCustom){
  dieCustom.addEventListener('input', ()=>{ currentDie=resolveDie()||currentDie; });
}
const dtSecretEl = document.getElementById('dtSecret');
const dtSecretWrap = document.getElementById('dtSecretWrap');
const DIE_SECRET_KEY = 'shirma_die_secret_v1';
try{
  const savedSecret = ShiraStore.text(DIE_SECRET_KEY) === '1';
  if(dtSecretEl) dtSecretEl.checked = savedSecret;
}catch(e){}
function isSecretRoll(){ return !!(dtSecretEl && dtSecretEl.checked); }
function syncSecretUI(){
  if(dtSecretWrap) dtSecretWrap.classList.toggle('on', isSecretRoll());
}
if(dtSecretEl){
  syncSecretUI();
  dtSecretEl.addEventListener('change', ()=>{
    syncSecretUI();
    try{ ShiraStore.setText(DIE_SECRET_KEY, dtSecretEl.checked ? '1' : '0'); }catch(e){}
  });
}
document.getElementById('btnRoll').addEventListener('click', ()=>{
   doRoll(currentDie, parseInt(document.getElementById('dieCount').value)||1, null, { secret: isSecretRoll() });
 });
 const btnRollShort=document.getElementById('btnRollShort');
 if(btnRollShort) btnRollShort.addEventListener('click', ()=>{
   doRoll(currentDie, parseInt(document.getElementById('dieCount').value)||1, null, { secret: isSecretRoll() });
 });
/* Всплывающее значение броска */
let rollPopupTimer = null;
function showRollPopup(total, detail){
  const pop = document.getElementById('rollPopup');
  if(!pop) return;
  const b = pop.querySelector('b');
  const sp = pop.querySelector('span');
  if(b) b.textContent = String(total);
  if(sp) sp.textContent = detail || '';
  pop.hidden = false;
  pop.classList.remove('show');
  void pop.offsetWidth;
  pop.classList.add('show');
  if(rollPopupTimer) clearTimeout(rollPopupTimer);
  rollPopupTimer = setTimeout(()=>{
    pop.classList.remove('show');
    setTimeout(()=>{ pop.hidden = true; }, 220);
  }, 1400);
}
function doRoll(die,count,modLabel,opts){
  const secret = !!(opts && opts.secret);
  const n=parseInt(die.slice(1)); const cnt=count||1;
  const rolls=Array.from({length:cnt},()=>1+Math.floor(Math.random()*n));
  const sum=rolls.reduce((a,b)=>a+b,0);
  const label= ` (${rolls.join('+')})` + (modLabel?` ${modLabel}`:'');
  document.getElementById('rollResult').textContent = `${secret?'Тайно: ':''}${die}${cnt>1?`×${cnt}`:''} ➜ ${sum}`;
  document.getElementById('rollLog').textContent = secret ? label + ' · только мастер' : label;

  const detail = [
    secret ? 'Тайный бросок' : '',
    `${die}${cnt>1?`×${cnt}`:''}`,
    cnt>1 ? `(${rolls.join(' + ')})` : '',
    modLabel ? String(modLabel) : ''
  ].filter(Boolean).join(' ');
  showRollPopup(sum, detail);

  rollHistory.push(`${secret?'[тайно] ':''}${die}${cnt>1?`×${cnt}`:''} = ${sum}${label}`);
  if(rollHistory.length>12) rollHistory.shift();
  if(typeof window.renderRollHistory === 'function') window.renderRollHistory();
  if(!secret){
    try{
      battleLogPush(`Бросок: ${die}${cnt>1?`×${cnt}`:''} = ${sum}${label}`);
    }catch(e){}
  }
}
function doOneD20(){ return 1+Math.floor(Math.random()*20); }
document.getElementById('btnExport').addEventListener('click', async ()=>{
  if(typeof loadAllMedia === 'function'){ try{ await loadAllMedia(); }catch(e){} }
  const payload = buildBackupPayload();
  const stamp = new Date().toISOString().slice(0,10);
  saveFile('shirma-backup-'+stamp+'.json', JSON.stringify(payload,null,2), 'application/json');
});
document.getElementById('btnImport').addEventListener('click', ()=> document.getElementById('fileInput').click());
document.getElementById('fileInput').addEventListener('change', e=>{
  const f=e.target.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=async ()=>{
    try{
      let data=JSON.parse(String(r.result));
      if(typeof normalizeBackupData==='function') data=normalizeBackupData(data);
      let arr, media=null;
      if(Array.isArray(data)) arr=data;                                  // старый формат: просто массив блоков
      else if(data && Array.isArray(data.blocks)){ arr=data.blocks; media=data.media; } // v2: блоки + медиа
      else { uiAlert('Неизвестный формат файла'); return; }
      arr = sanitizeBlocks(arr);
      if(!arr.length){ uiAlert('В файле нет корректных блоков'); return; }
      const full = data && !Array.isArray(data) && ['sessions','map','battle','music'].some(k=> data[k] !== undefined);
      const ok = await uiConfirm(full
        ? `Импорт заменит карточки (${arr.length}) и данные кампании: сессии, карту, бой, музыку и шаблоны. Сначала сохраните резервную копию. Продолжить?`
        : `Импорт заменит карточки (${arr.length}). Продолжить?`, {ok:'Импортировать'});
      if(!ok) return;
      pushUndo('импорт из файла');
      if(media && typeof media==='object'){
        Object.entries(media).forEach(([k,v])=>{
          if(typeof k==='string' && typeof v==='string' && /^data:/.test(v)){ mediaCache[k]=v; idbPut(k,v); }
        });
      }
      blocks=arr; collapsed=new Set(); activeParentId=null; save(); render();
      toast('Импортировано блоков: '+arr.length);
      if(data && !Array.isArray(data)){
        let extra=false;
        if(data.sessions!==undefined){
          try{
            const cleanSessions = (typeof normalizeSessions === 'function') ? normalizeSessions(data.sessions) : data.sessions;
            ShiraStore.setText('shirma_sessions_v1', JSON.stringify(cleanSessions));
            extra=true;
          }catch(e){}
        }
        if(data.map!==undefined){ try{ ShiraStore.setText('shirma_map_v1', JSON.stringify(data.map)); extra=true; }catch(e){} }
        if(data.battle!==undefined){ try{ ShiraStore.setText('shirma_battle_v1', JSON.stringify(data.battle)); extra=true; }catch(e){} }
        if(Array.isArray(data.battleLog)){ try{ ShiraStore.setText('shirma_battle_log_v1', JSON.stringify(data.battleLog.slice(0,200))); battleLog=data.battleLog.slice(0,200); extra=true; }catch(e){} }
        if(data.battleTurn && typeof data.battleTurn==='object'){ try{ ShiraStore.setText('shirma_battle_turn_v1', JSON.stringify(data.battleTurn)); battleTurn=data.battleTurn; extra=true; }catch(e){} }
        if(data.music && typeof data.music==='object' && musicMetaRestore(data.music)) extra=true;
        if(data.ambience!==undefined){ try{ ShiraStore.setText('shirma_ambience_v1', JSON.stringify(data.ambience)); extra=true; }catch(e){} }
        if(data.inventory!==undefined){ try{ ShiraStore.setText('shirma_party_inventory_v1', JSON.stringify(data.inventory)); extra=true; }catch(e){} }
        if(data.scenes!==undefined){ try{ ShiraStore.setText('shirma_map_scenes_v1', JSON.stringify(data.scenes)); extra=true; }catch(e){} }
        if(data.calendar!==undefined){ try{ ShiraStore.setText('shirma_campaign_calendar_v1', JSON.stringify(data.calendar)); extra=true; }catch(e){} }
        if(data.kbRevealed!==undefined){ try{ ShiraStore.setText('shirma_kb_revealed_v1', JSON.stringify(data.kbRevealed)); extra=true; }catch(e){} }
        if(Array.isArray(data.templates)){
          try{
            const okTypes=['pc','mob','note','rule','img'];
            const tpls=data.templates.slice(0,60).filter(t=> t && typeof t==='object' && t.name).map(t=>({
              id:'t'+Math.random().toString(36).slice(2,9),
              name:String(t.name||'Шаблон').slice(0,80),
              type:okTypes.includes(t.type)?t.type:'note',
              props:(t.props && typeof t.props==='object') ? Object.fromEntries(Object.entries(t.props).slice(0,30).map(([k,v])=>[String(k).slice(0,60),String(v==null?'':v).slice(0,200)])) : {},
              stats:Array.isArray(t.stats) && t.stats.length===6 ? t.stats.map(v=>Math.max(1,Math.min(30,Math.round(+v)||10))) : [10,10,10,10,10,10],
              res:Array.isArray(t.res) ? t.res.slice(0,20).map(r=>({ name:String(r&&r.name||'').slice(0,40), cur:Math.max(0,Math.round(+(r&&r.cur))||0), max:Math.max(0,Math.round(+(r&&r.max))||0) })) : [],
              attack:String(t.attack||'').slice(0,20),
              damage:String(t.damage||'').slice(0,40),
              mdata:(t.mdata && typeof t.mdata==='object') ? t.mdata : null,
              text:String(t.text||'').slice(0,5000),
              w:Math.max(200,Math.min(1600,+t.w||820)),
              created:+t.created||Date.now()
            }));
            ShiraStore.setText('shirma_templates_v1', JSON.stringify(tpls));
            if(typeof blockTemplates!=='undefined') blockTemplates=tpls;
            if(tpls.length) extra=true;
          }catch(e){}
        }
        if(Array.isArray(data.sessionTemplates)){
          try{
            const st=data.sessionTemplates.slice(0,20).filter(t=> t && typeof t==='object' && t.name).map(t=>({
              id:'st'+Math.random().toString(36).slice(2,9),
              name:String(t.name).slice(0,80),
              html:(typeof sanitizeSessionHtml==='function' ? sanitizeSessionHtml(t.html||'') : String(t.html||'')).slice(0,200000),
              created:+t.created||Date.now()
            }));
            ShiraStore.setText('shirma_session_templates_v1', JSON.stringify(st));
            if(typeof sessTemplates!=='undefined') sessTemplates=st;
            extra=true;
          }catch(e){}
        }
        if(Array.isArray(data.contentPacks)){
          try{
            const packs = typeof window.sanitizeContentPacks === 'function'
              ? window.sanitizeContentPacks(data.contentPacks)
              : data.contentPacks;
            ShiraStore.setText('shirma_content_packs_v1', JSON.stringify(packs));
            if(packs.length) extra=true;
          }catch(e){}
        }
        if(extra){ toast('Восстановлены сессии/карта/бой — применяю…'); setTimeout(()=>location.reload(), 700); }
      }
    }catch(err){ uiAlert('Ошибка чтения файла'); }
  };
  r.readAsText(f); e.target.value='';
});
document.getElementById('btnReset').addEventListener('click', ()=>{
  uiConfirm('Перезаписать все данные демо-версией?').then(ok=>{ if(ok){ pushUndo('сброс к демо-данным'); seed(); } });
});

function rollFormula(expr, kind, label){
  const raw=String(expr||'').replace(/\s+/g,'');
  const name=label?String(label)+': ':'';
  if(kind==='attack' || kind==='check' || /^[+-]\d+$/.test(raw)){
    const bonus=parseInt(raw.replace(/^\+/,''),10)||0;
    const roll=1+Math.floor(Math.random()*20);
    const total=roll+bonus;
    const detail='d20 '+roll+(bonus?(bonus>0?' + ':' − ')+Math.abs(bonus):'')+' = '+total;
    showRollPopup(total, detail);
    const what = kind==='check' ? 'проверка' : 'атака';
    rollHistory.push(name+what+' '+detail);
    if(rollHistory.length>12) rollHistory.shift();
    if(typeof window.renderRollHistory === 'function') window.renderRollHistory();
    try{ battleLogPush(name+'бросок '+(kind==='check'?'проверки':(kind==='attack'?'атаки':''))+': '+detail); }catch(e){}
    return total;
  }
  const m=raw.match(/^(\d*)d(\d+)([+-]\d+)?$/i);
  if(m){
    const cnt=Math.max(1,Math.min(50,parseInt(m[1]||'1',10)||1));
    const sides=Math.max(2,Math.min(100,parseInt(m[2],10)||6));
    const mod=parseInt(m[3]||'0',10)||0;
    const rolls=[];
    for(let i=0;i<cnt;i++) rolls.push(1+Math.floor(Math.random()*sides));
    const total=rolls.reduce((a,b)=>a+b,0)+mod;
    const detail=cnt+'d'+sides+' ('+rolls.join('+')+')'+(mod?(mod>0?' + ':' − ')+Math.abs(mod):'')+' = '+total;
    showRollPopup(total, detail);
    rollHistory.push(name+'урон '+detail);
    if(rollHistory.length>12) rollHistory.shift();
    if(typeof window.renderRollHistory === 'function') window.renderRollHistory();
    try{ battleLogPush(name+'бросок урона: '+detail); }catch(e){}
    return total;
  }
  const n=parseInt(raw,10);
  return Number.isFinite(n)?n:null;
}

Object.assign(window, {
  dieSel, dieCustom, showRollPopup, doRoll, doOneD20, rollFormula
});
export {};
