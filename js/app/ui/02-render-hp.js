/* ═══ ХП и урон на листе ПК ═══ */
/* ═══ Общая шкала здоровья: лист ПК и карточка боя ═══ */
function hpMaxNum(v){
  const n = +v;
  return (v !== '' && v != null && n > 0) ? n : 0;
}
function hpCurNum(v){
  return (v === '' || v == null) ? null : Math.max(0, Math.round(+v) || 0);
}
function woundOf(ratio){
  if(ratio === null) return '';
  if(ratio <= 0) return 'dead';
  if(ratio <= 0.1) return 'critical';
  if(ratio <= 0.5) return 'wounded';
  return '';
}
function woundLabel(st){
  return st === 'dead' ? '☠ выбыл' : st === 'critical' ? 'окровавлен' : st === 'wounded' ? 'потрёпан' : '';
}
function hpMaxOf(b){ return Math.max(0, parseInt(b.props && b.props['ХП'] || b.props && b.props['HP']) || 0); }
function hpCurOf(b){
  const max=hpMaxOf(b);
  return Math.max(0, Math.min(max, max - Math.max(0, Math.round(+b.dmg)||0)));
}
function blockHpInfo(b){
  const max = hpMaxOf(b);
  if(!max) return null;
  const cur = hpCurOf(b);
  return { max, cur, state: woundOf(cur / max) };
}
function blockHpBarHtml(b){
  const info = blockHpInfo(b);
  if(!info) return '';
  const pct = Math.max(0, Math.min(100, Math.round(info.cur/info.max*100)));
  const crit = (info.state==='critical' || info.state==='dead');
  const cls = crit ? ' crit' : (info.state==='wounded' ? ' warn' : '');
  const label = woundLabel(info.state);
  return `<span class="bt-hpbar${cls}" title="ХП ${info.cur}/${info.max}"><i style="width:${pct}%"></i></span>` +
         (label ? `<span class="bt-wound${crit?' crit':''}">${label}</span>` : '');
}
function blockHitDie(b){
  const cls = String((b.props && (b.props['Класс'] || b.props['Class'])) || '').toLowerCase();
  if(/варвар|barbarian/.test(cls)) return 12;
  if(/воин|паладин|следопыт|fighter|paladin|ranger/.test(cls)) return 10;
  if(/волшебник|чародей|wizard|sorcerer/.test(cls)) return 6;
  if(/бард|жрец|друид|монах|плут|колдун|bard|cleric|druid|monk|rogue|warlock/.test(cls)) return 8;
  return 8;
}
function blockRest(id, kind){
  const b=findBlock(id); if(!b || b.type!=='pc') return false;
  const list=Array.isArray(b.res)?b.res:[];
  if(kind==='long'){
    list.forEach(r=>{
      if(!r) return;
      if(/истощ/i.test(String(r.name||''))){
        r.cur = Math.max(0, (Math.round(+r.cur)||0) - 1);
      } else {
        r.cur = Math.max(0, Math.round(+r.max)||0);
      }
    });
    b.dmg = 0;
    if(typeof syncBlockToTokens==='function') syncBlockToTokens(b);
    save(); renderBlockOnly(b.id);
    if(typeof currentTab!=='undefined' && currentTab==='map' && typeof renderMap==='function') renderMap();
    toast('Длинный отдых: хиты и ресурсы восстановлены');
    return true;
  }
  if(kind==='short'){
    let restored=0;
    list.forEach(r=>{
      if(!r) return;
      const rec=(r.rec==='short'||r.rec==='long') ? r.rec : (typeof defaultResRest==='function' ? defaultResRest(r.name) : 'long');
      if(rec==='short' && r.cur < r.max){ r.cur = r.max; restored++; }
    });
    const max=hpMaxOf(b), cur=hpCurOf(b), missing=Math.max(0, max-cur);
    const hd=list.find(r=>/кост[иь].*хит|hit dice/i.test(String(r.name||'')));
    let healed=0;
    if(missing>0 && hd && hd.cur>0){
      hd.cur = Math.max(0, hd.cur - 1);
      const con = Math.floor((((b.stats && b.stats[2]) || 10) - 10) / 2);
      const roll = 1 + Math.floor(Math.random() * blockHitDie(b));
      healed = Math.max(1, Math.min(missing, roll + con));
      b.dmg = Math.max(0, Math.round(+b.dmg || 0) - healed);
    }
    if(typeof syncBlockToTokens==='function') syncBlockToTokens(b);
    save(); renderBlockOnly(b.id);
    if(typeof currentTab!=='undefined' && currentTab==='map' && typeof renderMap==='function') renderMap();
    const parts=[];
    if(restored) parts.push('восстановлено ресурсов: '+restored);
    if(healed) parts.push('потрачена 1 кость хитов, +'+healed+' ХП');
    toast('Короткий отдых' + (parts.length ? ': ' + parts.join(', ') : ''));
    return true;
  }
  return false;
}
function hpApply(bid, op){
  const b=findBlock(bid); if(!b) return;
  const hpMax=hpMaxOf(b);
  let cur=hpCurOf(b);
  if(op==='d5') cur-=5;
  else if(op==='d1') cur-=1;
  else if(op==='h1') cur+=1;
  else if(op==='h5') cur+=5;
  else if(op==='healFull'){ cur=hpMax; }
  cur=Math.max(0, Math.min(hpMax, cur));
  b.dmg = hpMax - cur;
  if(syncBlockToTokens(b) && currentTab==='map') renderMap();
  const el=document.querySelector('[data-hp-val="'+b.id+'"]');
  if(el){
    el.textContent = String(cur);
    el.classList.toggle('knocked', cur<=0 && hpMax>0);
    const row=el.closest('.hp-row');
    const tag=row && row.querySelector('.hp-dead');
    if(tag) tag.remove();
    if(cur<=0 && hpMax>0 && row){
      const s=document.createElement('span'); s.className='hint hp-dead'; s.style.color='var(--danger)'; s.textContent='☠ выбыл';
      row.appendChild(s);
    }
  }
  save();
  renderBlockOnly(b.id);
}
function hpInputDamage(inEl){
  const b=findBlock(inEl.dataset.hpIn); if(!b) return;
  const n=Math.round(+inEl.value)||0;
  if(n>0){
    const hpMax=hpMaxOf(b);
    b.dmg = Math.min(hpMax, Math.max(0, Math.round(+b.dmg||0) + n));
    save();
  }
  inEl.value='';
  hpApply(inEl.dataset.hpIn, 'refresh'); // перерисовать значение/метку
}

Object.assign(window, {
  hpMaxNum, hpCurNum, woundOf, woundLabel, hpMaxOf, hpCurOf, blockHpInfo, blockHpBarHtml, blockHitDie, blockRest, hpApply, hpInputDamage
});

export { hpMaxNum, hpCurNum, woundOf, woundLabel, hpMaxOf, hpCurOf, blockHpInfo, blockHpBarHtml, blockHitDie, blockRest, hpApply, hpInputDamage };
