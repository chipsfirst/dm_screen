/* Панель токена и синхронизация с карточками. */
/* ХП/КД: держим токен и карточку персонажа/монстра синхронными */
import { curMap, saveMap, requestRender } from './10-map-state.js';
import { tokenInitials } from './10-map-draw.js';
function tokenToBlock(k){
  if(!k || !k.blockId) return null;
  const b=findBlock(k.blockId);
  return b || null;
}
function syncTokenToBlock(k){
  const b=tokenToBlock(k);
  if(!b) return;
  const max=Math.max(0, Math.round(+k.hpMax||0));
  if(max){ b.props = b.props || {}; b.props['ХП'] = String(max); }
  if(k.ac!==null && k.ac!==undefined && String(k.ac).trim()!==''){
    b.props = b.props || {};
    b.props[b.type==='mob' ? 'КД' : 'Броня КК'] = String(k.ac);
  }
  if(k.hp!==null && k.hp!==undefined && max){
    b.dmg = Math.max(0, max - Math.max(0, Math.round(+k.hp||0)));
  }
  save();
  if(currentTab==='battle' && typeof renderBattle==='function'){ try{ renderBattle(); }catch(e){} }
}
function syncBlockToTokens(b){
  if(!b) return 0;
  const max=hpMaxOf(b);
  if(!max) return 0;
  const cur=hpCurOf(b);
  let n=0;
  (maps||[]).forEach(m=>{
    (m.markers||[]).forEach(k=>{
      if(k.blockId===b.id && (k.kind==='pc'||k.kind==='mob')){
        k.hp=cur; k.hpMax=max; n++;
      }
    });
  });
  return n;
}

const MAP_CONDS = ['Сбит с ног','Отравлен','Испуган','Оглушён','Ослеплён','Схвачен','Недееспособен','Замедлен'];
const MAP_COND_COLORS = { 'Сбит с ног':'#c98a4b','Отравлен':'#6aa84f','Испуган':'#8e7cc3','Оглушён':'#e6b93c','Ослеплён':'#8a8a8a','Схвачен':'#c0564f','Недееспособен':'#a63b32','Замедлен':'#4a90d9' };
const MAP_COND_ICONS = { 'Сбит с ног':'cond-prone','Отравлен':'cond-poisoned','Испуган':'cond-frightened','Оглушён':'cond-stunned','Ослеплён':'cond-blinded','Схвачен':'cond-grappled','Недееспособен':'cond-incapacitated','Замедлен':'cond-slowed' };

/* Панель выбранного токена (персонаж/монстр на карте) */
function curToken(){
  const m=curMap();
  return (m && selectedMarkerId) ? (m.markers||[]).find(x=>x.id===selectedMarkerId) : null;
}
function updateTokenPanel(){
  const pnl=document.getElementById('tokenPanel'); if(!pnl) return;
  const k=curToken();
  const show = !!(k && (k.kind==='pc'||k.kind==='mob'));
  pnl.hidden = !show;
  if(!show) return;
  const t=document.getElementById('tokenPanelTitle'); if(t) t.textContent = k.kind==='mob'?'Монстр':'Персонаж';
  const nm=document.getElementById('tokenName'); if(nm) nm.value=k.label||'';
  const sz=document.getElementById('tokenSize'); if(sz) sz.value=String(k.size||1);
  const rt=document.getElementById('tokenRot'); if(rt) rt.checked = k.rot===45;
  const cl=document.getElementById('tokenColor'); if(cl) cl.value = /^#[0-9a-f]{6}$/i.test(k.color||'')? k.color : '#7fb3e6';
  const hp=document.getElementById('tokenHp'); if(hp) hp.value = (k.hp===null||k.hp===undefined)?'':k.hp;
  const hm=document.getElementById('tokenHpMax'); if(hm) hm.value = (k.hpMax===null||k.hpMax===undefined)?'':k.hpMax;
  const ac=document.getElementById('tokenAc'); if(ac) ac.value = k.ac||'';
  const cb=document.getElementById('tokenConds');
  if(cb){
    cb.innerHTML = MAP_CONDS.map(c=>`<label class="tok-cond"><input type="checkbox" data-tcond="${escapeHtml(c)}" ${Array.isArray(k.conds)&&k.conds.includes(c)?'checked':''}> <span>${escapeHtml(c)}</span></label>`).join('');
  }
  const hd=document.getElementById('tokenHidden'); if(hd) hd.checked=!!k.hidden;
  const tb=document.getElementById('tokenToBattle'); if(tb) tb.disabled=!k.blockId;
}
(function bindTokenPanel(){
  const pnl=document.getElementById('tokenPanel'); if(!pnl) return;
  const upd = ()=>{ saveMap(); requestRender(); };
  document.getElementById('tokenName')?.addEventListener('change', e=>{
    const k=curToken(); if(!k) return;
    k.label=(e.target.value.trim()||'Токен').slice(0,40);
    const el=document.querySelector('.map-token.selected .tok-name'); if(el) el.textContent=k.label;
    const ini=document.querySelector('.map-token.selected .tok-init'); if(ini) ini.textContent=tokenInitials(k.label);
    saveMap();
  });
  document.getElementById('tokenSize')?.addEventListener('change', e=>{
    const k=curToken(); if(!k) return; k.size=(+e.target.value===2?2:1); upd();
  });
  document.getElementById('tokenRot')?.addEventListener('change', e=>{
    const k=curToken(); if(!k) return; k.rot=e.target.checked?45:0; upd();
  });
  document.getElementById('tokenColor')?.addEventListener('input', e=>{
    const k=curToken(); if(!k) return; k.color=e.target.value;
    const el=document.querySelector('.map-token.selected'); if(el) el.style.background=k.color;
    saveMap();
  });
  document.getElementById('tokenHp')?.addEventListener('change', e=>{
    const k=curToken(); if(!k) return;
    k.hp = Math.max(0, Math.round(+e.target.value||0));
    syncTokenToBlock(k); saveMap(); requestRender();
  });
  document.getElementById('tokenHpMax')?.addEventListener('change', e=>{
    const k=curToken(); if(!k) return;
    k.hpMax = Math.max(0, Math.round(+e.target.value||0));
    if(k.hp===null || Number(k.hp)>Number(k.hpMax)) k.hp = k.hpMax;
    syncTokenToBlock(k); saveMap(); requestRender();
  });
  document.getElementById('tokenAc')?.addEventListener('change', e=>{
    const k=curToken(); if(!k) return;
    k.ac = String(Math.max(0, Math.min(40, +e.target.value||0)));
    syncTokenToBlock(k); saveMap(); requestRender();
  });
  document.getElementById('tokenDelete')?.addEventListener('click', ()=>{
    const m=curMap(); const k=curToken(); if(!m||!k) return;
    m.markers=m.markers.filter(x=>x.id!==k.id);
    selectedMarkerId=null; saveMap(); requestRender();
    toast('Токен удалён');
  });
  document.getElementById('tokenClose')?.addEventListener('click', ()=>{
    selectedMarkerId=null; requestRender();
  });
})();

function percent(v,total){ return (total>0? (v/total*100) : 0).toFixed(2); }

function addTokensFromBattle(parts){
  const m = curMap();
  if(!m) return 0;
  const list = Array.isArray(parts) ? parts : [];
  let added = 0;
  list.forEach(p=>{
    const label = String(p && p.name || 'Участник').slice(0, 40);
    const blockId = p && p.srcId ? String(p.srcId) : '';
    const exists = (m.markers||[]).some(k=> (blockId && k.blockId===blockId) || (!blockId && k.label===label && (k.kind==='pc'||k.kind==='mob')));
    if(exists) return;
    const n = (m.markers||[]).length;
    const pt = snapPoint(m, m.baseW/2 + ((n%5)-2)*m.cellPx*1.2, m.baseH/2 + (Math.floor(n/5)%4-1.5)*m.cellPx*1.2);
    m.markers.push({
      id:'k'+Math.random().toString(36).slice(2,7),
      x:pt.x, y:pt.y, label,
      kind: p && p.side==='char' ? 'pc' : 'mob',
      blockId: blockId || null,
      battleId: p && p.id ? String(p.id) : '',
      hp: p && p.hp !== '' ? p.hp : null,
      hpMax: p && p.hpMax ? p.hpMax : null,
      ac: p && p.ac !== '' ? String(p.ac) : '',
      color: p && p.side==='char' ? '#5b8f6a' : '#c0564f'
    });
    added++;
  });
  if(added){ saveMap(); requestRender(); }
  return added;
}

export { tokenToBlock, syncTokenToBlock, syncBlockToTokens, MAP_CONDS, MAP_COND_COLORS, MAP_COND_ICONS, curToken, updateTokenPanel, percent, addTokensFromBattle };
