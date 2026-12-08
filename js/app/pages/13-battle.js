/* ════════════ Вкладка «Бой» ════════════ */
const STORE_BATTLE = 'shirma_battle_v1';
const STORE_BATTLE_LOG = 'shirma_battle_log_v1';
let battleParts = [];   // {id,name,side:'opp'|'char',ac,hp,init}
let battleTurn = { round: 1, turnId: null };
const STORE_BATTLE_TURN = 'shirma_battle_turn_v1';
const STORE_BATTLE_NOTE = 'shirma_battle_note_v1';
const STORE_BATTLE_PLACE = 'shirma_battle_place_v1';
function renderBattlePlace(){
  const el = document.getElementById('battlePlace');
  if(!el) return;
  let v = '';
  try{ v = ShiraStore.text(STORE_BATTLE_PLACE) || ''; }catch(e){}
  el.textContent = v;
  el.hidden = !v;
  el.title = v ? 'Местность боя: ' + v : '';
}
function setBattlePlace(v){
  try{ ShiraStore.setText(STORE_BATTLE_PLACE, String(v || '')); }catch(e){}
  renderBattlePlace();
}
function loadBattleTurn(){
  try{
    const d = JSON.parse(ShiraStore.text(STORE_BATTLE_TURN)||'null');
    if(d && typeof d==='object') battleTurn = { round: Math.max(1, Math.round(+d.round)||1), turnId: d.turnId || null };
  }catch(e){}
}
function saveBattleTurn(){ try{ ShiraStore.setText(STORE_BATTLE_TURN, JSON.stringify(battleTurn)); }catch(e){} }
let battleLog = [];     // {t:ms, text}
function saveBattleLog(){ try{ ShiraStore.setText(STORE_BATTLE_LOG, JSON.stringify(battleLog.slice(0,200))); }catch(e){} }
function loadBattleLog(){ try{ const d=JSON.parse(ShiraStore.text(STORE_BATTLE_LOG)||'[]'); battleLog=Array.isArray(d)?d.slice(0,200):[]; }catch(e){ battleLog=[]; } }
function battleLogPush(text){
  battleLog.unshift({ t:Date.now(), text:String(text||'') });
  if(battleLog.length>200) battleLog.length=200;
  saveBattleLog();
  renderBattleLog();
}
function loadBattleNote(){
  let v=''; try{ v=ShiraStore.text(STORE_BATTLE_NOTE)||''; }catch(e){}
  const el=document.getElementById('battleQuickNote'); if(el) el.value=v;
}
function saveBattleNote(v){ try{ ShiraStore.setText(STORE_BATTLE_NOTE, String(v||'')); }catch(e){} }
function renderBattleLog(){
  const box = document.getElementById('battleLogItems');
  if(!box) return;
  if(!battleLog.length){ box.innerHTML = '<div class="battle-log-empty">Пока пусто. Здесь будут урон, лечение, действия и порядок ходов.</div>'; return; }
  box.innerHTML = battleLog.map(e=>{
    const d = new Date(e.t);
    const hh = String(d.getHours()).padStart(2,'0'), mm = String(d.getMinutes()).padStart(2,'0');
    return `<div class="battle-log-item"><span class="lt">${hh}:${mm}</span>${escapeHtml(e.text)}</div>`;
  }).join('');
}

function loadBattle(){
  const data = safeParseRaw(ShiraStore.text(STORE_BATTLE), 'shirma_battle');
  if(Array.isArray(data) && data.length){
    battleParts = data.map(p=>({ id:String(p.id||uniq()), name:String(p.name||'Участник').slice(0,60),
      side: p.side==='char'?'char':'opp', ac: numField(p.ac), hp: numField(p.hp), hpMax: numField(p.hpMax), init: numField(p.init),
      atk: p.atk===undefined ? '' : numField(p.atk),
      initMod: p.initMod!==undefined ? numField(p.initMod) : (p.init!==undefined && p.init!=='' ? numField(p.init) : ''),
      tempHp: Math.max(0, Math.round(+p.tempHp || 0)),
      deathOk: Math.max(0, Math.min(3, Math.round(+p.deathOk || 0))),
      deathFail: Math.max(0, Math.min(3, Math.round(+p.deathFail || 0))),
      xp: Math.max(0, Math.round(+p.xp || 0)),
      cr: p.cr ? String(p.cr) : '',
      statuses: Array.isArray(p.statuses) ? p.statuses.slice(0,20).map(x=>String(x)) : [],
      statusTurns: (p.statusTurns && typeof p.statusTurns === 'object')
        ? Object.fromEntries(Object.entries(p.statusTurns).filter(([k,v])=> typeof v==='number' && v>0).slice(0,20))
        : {},
      acts: Array.isArray(p.acts) ? p.acts.slice(0,40).map(a=>({tag:String(a.tag||''),text:String(a.text||'')})) : [],
      applied: Array.isArray(p.applied) ? p.applied.slice(0,40).map(x=>String(x)) : [],
      srcId: p.srcId ? String(p.srcId) : '',
      collapsed: !!p.collapsed, detailsOpen: !!p.detailsOpen }));
    return true;
  }
  battleParts = []; return false;
}
function saveBattle(){ try{ ShiraStore.setText(STORE_BATTLE, JSON.stringify(battleParts)); }catch(e){} }
function battleInitMod(p){
  if(!p) return 0;
  const mod = Number(p.initMod);
  if(p.initMod !== '' && p.initMod != null && isFinite(mod)) return mod;
  const cur = Number(p.init);
  return isFinite(cur) ? cur : 0;
}
function battleRollInit(){
  if(!battleParts.length){ toast('В бою никого нет'); return; }
  battleParts.forEach(p=>{
    const mod = battleInitMod(p);
    const roll = 1 + Math.floor(Math.random()*20);
    p.initMod = mod;
    p.init = roll + mod;
    battleLogPush(`«${p.name}» — инициатива: d20 ${roll} ${mod>=0?'+':''}${mod} = ${p.init}`);
  });
  battleTurn = { round:1, turnId:null };
  saveBattle(); saveBattleTurn(); renderBattle();
  const first = battleSorted()[0];
  toast(first ? `Первый ход: ${first.name} (${first.init})` : 'Инициатива брошена');
}
function battleDeathSave(bid, kind){
  const p = battleParts.find(x => x.id === bid);
  if(!p || p.side !== 'char') return;
  p.deathOk = Math.max(0, Math.min(3, +p.deathOk || 0));
  p.deathFail = Math.max(0, Math.min(3, +p.deathFail || 0));
  if(kind === 'reset'){ p.deathOk = 0; p.deathFail = 0; }
  else if(kind === 'ok'){ p.deathOk = Math.min(3, p.deathOk + 1); }
  else if(kind === 'fail'){ p.deathFail = Math.min(3, p.deathFail + 1); }
  else if(kind === 'roll'){
    const roll = 1 + Math.floor(Math.random()*20);
    if(roll === 20) p.deathOk = Math.min(3, p.deathOk + 2);
    else if(roll === 1) p.deathFail = Math.min(3, p.deathFail + 2);
    else if(roll >= 10) p.deathOk = Math.min(3, p.deathOk + 1);
    else p.deathFail = Math.min(3, p.deathFail + 1);
    battleLogPush(`«${p.name}»: спасбросок от смерти d20 ${roll} — ${roll >= 10 ? 'успех' : 'провал'}`);
  }
  if(p.deathFail >= 3){
    p.deathOk = 0;
    p.statuses = Array.isArray(p.statuses) ? p.statuses : [];
    if(!p.statuses.includes('Без сознания')) p.statuses.push('Без сознания');
    battleLogPush(`«${p.name}» погибает: три провала спасбросков от смерти`);
  } else if(p.deathOk >= 3){
    p.deathOk = 3;
    p.statuses = Array.isArray(p.statuses) ? p.statuses : [];
    if(!p.statuses.includes('Стабилен')) p.statuses.push('Стабилен');
    battleLogPush(`«${p.name}» стабилизирован: три успеха спасбросков от смерти`);
  }
  saveBattle(); renderBattle(); renderStatusPalette(p.id, null);
}
function battleSummary(){
  const opp = battleParts.filter(p=>p.side==='opp');
  if(!opp.length){ toast('В бою нет противников'); return; }
  const defeated = opp.filter(p=>p.hp!=='' && p.hp!=null && +p.hp<=0);
  const sum = list => list.reduce((n,p)=> n + (p.xp || xpForCr(p.cr || (statBlockOf(p) && statBlockOf(p).mdata && statBlockOf(p).mdata.cr)) || 0), 0);
  const got = sum(defeated), total = sum(opp);
  const text = `Побеждено ${defeated.length} из ${opp.length}. Опыт за побеждённых: ${got} XP` + (total ? ` · всего в бою: ${total} XP` : '');
  battleLogPush('Итог боя: ' + text);
  if(typeof uiAlert === 'function') uiAlert(text, 'Итог боя'); else toast(text);
}
function battleSorted(){
  return battleParts.slice().sort((a,b)=>{
    const ae = a.init==='' || a.init==null, be = b.init==='' || b.init==null;
    if(ae && be) return 0;
    if(ae) return 1;   // пустая инициатива — в конец
    if(be) return -1;
    return b.init - a.init;
  });
}
function renderBattle(){
  const list = document.getElementById('battleList');
  if(!list) return;
  if(!battleParts.length){
    list.innerHTML = `<div class="battle-empty">Бой пуст. Добавьте противников и персонажей — они сортируются по инициативе (по убыванию).</div>`;
    return;
  }
  const sorted = battleSorted();
  const rows = sorted.map(p=>{
    const st = p.statuses || [];
    const stTitle = escapeHtml(st.join(', '));
    const stShown = st.slice(0,1).map(x=>`<span class="bt-chip-mini" title="${stTitle}">${escapeHtml(x)}</span>`).join('');
    const stMore = st.length>1 ? `<span class="bt-chip-mini" title="${stTitle}">+${st.length-1}</span>` : '';
    return `
    <tbody class="battle-card ${p.side==='opp'?'opp':''}${p.id===battleSelId?' sel':''}${p.id===battleTurn.turnId?' turn':''}" data-bid="${p.id}">
      <tr class="battle-row-main" tabindex="0">
        <td class="bt-cell-chev"><input type="checkbox" class="bt-pick" data-pick-bid="${p.id}"${battlePicked.has(p.id)?' checked':''} aria-label="Отметить для общего урона">${(p.srcId && statBlockOf(p)) ? `<button type="button" class="bt-side bt-side-btn" data-stat="${p.id}" title="Открыть статблок" aria-label="Открыть статблок">${gi(p.side==='opp'?'monsters':'character')}</button>` : `<span class="bt-side">${gi(p.side==='opp'?'monsters':'character')}</span>`}</td>
        <td class="bt-cell-name"><div class="bt-name-wrap"><input class="bt-name" data-field="name" data-bid="${p.id}" value="${escapeHtml(p.name)}" spellcheck="false" aria-label="Имя">${woundTag(p)}</div></td>
        <td class="bt-cell-init"><input class="bt-in bt-init" data-field="init" data-bid="${p.id}" type="number" value="${p.init}" aria-label="Инициатива" title="Инициатива; модификатор ${(Number(p.initMod)||0)>=0?'+':''}${Number(p.initMod)||0}"></td>
        <td class="bt-cell-ac"><input class="bt-in bt-ac" data-field="ac" data-bid="${p.id}" type="number" value="${p.ac}" aria-label="КД"></td>
        <td class="bt-cell-hp">${hpBarTag(p)}<input class="bt-in bt-hp" data-field="hp" data-bid="${p.id}" type="number" value="${p.hp}" aria-label="ХП">${hpMaxTag(p)}${tempHpTag(p)}${deathTag(p)}<span class="bt-step">
          <button class="bt-stepbtn" data-hp-op="inc" data-bid="${p.id}" title="+1 ХП" aria-label="+1 ХП">+</button>
          <button class="bt-stepbtn" data-hp-op="dec" data-bid="${p.id}" title="−1 ХП" aria-label="−1 ХП">−</button>
        </span></td>
        <td class="bt-cell-dmg"><input class="bt-in bt-dmg" data-dmg data-bid="${p.id}" type="number" placeholder="⏎" title="Введите урон и нажмите Enter" aria-label="Урон"><span class="bt-step">
          <button class="bt-stepbtn" data-dmg-op="inc" data-bid="${p.id}" title="Нанести 1 урон" aria-label="Нанести 1 урон">+</button>
          <button class="bt-stepbtn" data-dmg-op="dec" data-bid="${p.id}" title="Вылечить 1" aria-label="Вылечить 1">−</button>
        </span></td>
        <td class="bt-cell-status">${stShown}${stMore}<button class="bt-mini" data-details="${p.id}" title="Статусы и действия" aria-label="Статусы и действия">+</button></td>
        <td class="bt-cell-del"><button class="bt-del" data-del="${p.id}" title="Убрать из боя" aria-label="Убрать">${gi('trash')}</button></td>
      </tr>
    </tbody>`;}).join('');
  list.innerHTML = `<table class="battle-table">
    <colgroup><col style="width:46px"><col><col style="width:58px"><col style="width:54px"><col style="width:180px"><col style="width:92px"><col style="width:150px"><col style="width:30px"></colgroup>
    <thead><tr><th></th><th>Имя</th><th>Иниц</th><th>КД</th><th>ХП</th><th>Урон</th><th>Статусы</th><th></th></tr></thead>
    ${rows}
  </table>`;
  battlePicked.forEach(id => { if(!battleParts.some(p => p.id === id)) battlePicked.delete(id); });
  renderBattleTurn();
  updateBattlePickBtn();
}
function updateBattlePickBtn(){
  const btn = document.getElementById('battleDamagePicked');
  if(!btn) return;
  const n = battlePicked.size;
  btn.disabled = n === 0;
  btn.textContent = n ? `Урон выбранным (${n})` : 'Урон выбранным';
}
function renderBattleTurn(){
  const label = document.getElementById('battleRound');
  if(!label) return;
  const cur = battleParts.find(p=>p.id===battleTurn.turnId);
  label.textContent = 'Раунд ' + battleTurn.round + (cur ? ' · ' + cur.name : '');
  label.title = cur ? ('Сейчас ходит: ' + cur.name) : 'Текущий раунд';
}
function parseSaves(str){
  const out = [];
  String(str||'').split(/[,;]/).forEach(part=>{
    const m = part.trim().match(/^([А-Яа-яЁёA-Za-z][А-Яа-яЁёA-Za-z .\-]*?)\s*([+\-−]\s*\d+)$/);
    if(m) out.push({ label: m[1].trim(), bonus: parseInt(m[2].replace('−','-').replace(/\s/g,''),10) });
  });
  return out;
}
function attackBonusOf(text){
  const s = String(text||'');
  let m = s.match(/(?:атак[аиуе]|попаданию)\s*:?\s*([+\-−]\s*\d+)/i);
  if(!m) m = s.match(/([+\-−]\s*\d+)\s+к\s+попаданию/i);
  return m ? parseInt(m[1].replace('−','-').replace(/\s/g,''),10) : null;
}
function battleRoll(p, label, bonus){
  if(!p) return;
  const roll = doOneD20();
  const b = +bonus || 0;
  const total = roll + b;
  const mod = (b >= 0 ? '+' : '') + b;
  try{ showRollPopup(total, `d20 (${roll}) ${mod}`); }catch(e){}
  battleLogPush(`«${p.name}» — ${label}: d20 ${roll} ${mod} = ${total}`);
}
function statBlockOf(p){
  if(!p || !p.srcId || typeof findBlock !== 'function') return null;
  try{
    const b = findBlock(p.srcId);
    return (b && (b.mdata || b.type==='pc')) ? b : null;
  }catch(e){ return null; }
}
function modOf(v){
  v = +v;
  if(!isFinite(v)) return '';
  const m = Math.floor((v-10)/2);
  return m>=0 ? ('+' + m) : ('−' + Math.abs(m));
}
let battleStatBid = null;

function splitActsBalanced(acts){
  const len = a => String((typeof a==='string') ? a : ((a && a.text) || '')).length;
  const total = acts.reduce((n,a)=>n+len(a),0);
  let acc=0, i=0;
  for(; i<acts.length-1; i++){ acc += len(acts[i]); if(acc >= total/2) { i++; break; } }
  return [acts.slice(0,i), acts.slice(i)];
}
function pcStatBlockHtml(p, b){
  const pr = b.props || {};
  const val = k => (pr[k]!=null && pr[k]!=='') ? String(pr[k]) : '';
  const ac = val('Броня КК') || val('КД') || val('AC') || (p.ac!=='' && p.ac!=null ? String(p.ac) : '');
  const sp = val('Скорость') || val('Speed');
  const lvl = val('Уровень') || val('Ур.');
  const stats = Array.isArray(b.stats) ? b.stats : [];
  const names = ['СИЛ','ЛОВ','ТЕЛ','ИНТ','МДР','ХАР'];
  const hpMax = (p.hpMax!=='' && p.hpMax!=null) ? p.hpMax : (hpMaxOf(b) || val('ХП'));
  const hpVal = (p.hp==='' || p.hp==null) ? '—' : String(p.hp);
  const badges = `
      ${ac?`<div class="sc-badge"><span class="l">КД</span><span class="v">${escapeHtml(ac)}</span></div>`:''}
      <div class="sc-badge hp"><span class="l">ХП</span><span class="v">${escapeHtml(hpVal)}${(hpMax && hpVal!=='—')?`<span class="m">/${escapeHtml(String(hpMax))}</span>`:''}</span></div>
      ${lvl?`<div class="sc-badge"><span class="l">Уровень</span><span class="v">${escapeHtml(lvl)}</span></div>`:''}
      ${sp?`<div class="sc-badge wide"><span class="l">Скорость</span><span class="v small">${escapeHtml(sp)}</span></div>`:''}`;
  const abilityCells = stats.length ? stats.slice(0,6).map((v,i)=>`<div class="sc-badge ab" data-ab-roll="${names[i]||''}" data-ab-mod="${modOf(v)}" title="Проверка ${names[i]||''}"><span class="l">${names[i]||''}</span><span class="v">${escapeHtml(String(v))}<span class="m">${modOf(v)}</span></span></div>`).join('') : '';
  const topRow = `<div class="sc-top">${badges}${abilityCells}</div>`;
  const initLine = (val('Инициатива')||val('Иниц')||p.init!=='') ? `<div class="sc-line"><b>Инициатива</b> ${escapeHtml(val('Инициатива')||val('Иниц')||String(p.init))}</div>` : '';
  const atk = (b.attack!=null && b.attack!=='') ? String(b.attack) : (p.atk!=='' && p.atk!=null ? String(p.atk) : '');
  const dmg = (b.damage!=null) ? String(b.damage) : '';
  const atkNum = parseInt(String(atk).replace('+','').replace('−','-'),10);
  const atkBtn = isFinite(atkNum) ? ` <button type="button" class="sc-atk" data-atk-bonus="${atkNum}" data-act-name="Атака" title="Бросок атаки">d20</button>` : '';
  const attackLine = (atk || dmg) ? `<div class="sc-line"><b>Атака</b> ${atk?`<b class="hit-atk">${escapeHtml(atk)}</b>`:'—'}${atkBtn}${dmg?` <span class="sc-dot">·</span> <b>Урон</b> ${highlightAct(dmg)}`:''}</div>` : '';
  const skip = new Set(['КД','AC','Броня КК','Скорость','Speed','Уровень','Ур.','ХП','HP','Инициатива','Иниц']);
  const propLines = Object.entries(pr).filter(([k,v])=>!skip.has(k) && String(v||'').trim()).map(([k,v])=>`<div class="sc-line"><b>${escapeHtml(k)}</b> ${escapeHtml(String(v))}</div>`).join('');
  const res = Array.isArray(b.res) && b.res.length ? `<div class="sc-sec">Ресурсы</div><div class="sc-res">${b.res.map(r=>`<span class="sc-res-chip">${escapeHtml(r.name||'Ресурс')} <b>${r.cur}/${r.max}</b></span>`).join('')}</div>` : '';
  const text = (b.text||'').trim() ? `<div class="sc-sec">Заметки</div><div class="sc-text">${escapeHtml(b.text)}</div>` : '';
  return `<div class="stat-card">${topRow}${initLine}${attackLine}${propLines}${res}${text}</div>`;
}

function statBlockHtml(p){
  const b = statBlockOf(p);
  if(b && b.type==='pc') return pcStatBlockHtml(p, b);
  const md = (b && b.mdata) || {};
  const acts = Array.isArray(md.acts) ? md.acts : (Array.isArray(p.acts) ? p.acts : []);
  const stats = (b && Array.isArray(b.stats)) ? b.stats : [];
  const names = ['СИЛ','ЛОВ','ТЕЛ','ИНТ','МДР','ХАР'];
  const ac = (md.ac!==undefined && md.ac!=='') ? md.ac : p.ac;
  const cr = md.cr ? String(md.cr).split(' ')[0] : '';
  const line = (lbl, val) => val ? `<div class="sc-line"><b>${lbl}</b> ${escapeHtml(val)}</div>` : '';
  const actionsLen = acts.reduce((n,a)=>n + String((typeof a==='string') ? a : ((a && a.text) || '')).length, 0);
  const wide = acts.length >= 2 && (acts.length >= 3 || actionsLen > 320);
  const badgesInner = `
      ${(ac!=='' && ac!=null)?`<div class="sc-badge"><span class="l">КД</span><span class="v">${escapeHtml(String(ac))}</span></div>`:''}
      <div class="sc-badge hp"><span class="l">ХП</span><span class="v">${escapeHtml(String(p.hp))}</span></div>
      ${cr?`<div class="sc-badge"><span class="l">ОП</span><span class="v">${escapeHtml(cr)}</span></div>`:''}
      ${md.sp?`<div class="sc-badge wide"><span class="l">Скорость</span><span class="v small">${escapeHtml(md.sp)}</span></div>`:''}`;
  const abilityCells = stats.length ? stats.slice(0,6).map((v,i)=>`<div class="sc-badge ab" data-ab-roll="${names[i]||''}" data-ab-mod="${modOf(v)}" title="Проверка ${names[i]||''}"><span class="l">${names[i]||''}</span><span class="v">${escapeHtml(String(v))}<span class="m">${modOf(v)}</span></span></div>`).join('') : '';
  const topRow = `<div class="sc-top">${badgesInner}${abilityCells}</div>`;
  const initLine = md.init ? `<div class="sc-line"><b>Инициатива</b> ${escapeHtml(md.init)}</div>` : '';
  const actHtml = a => {
    const txt = (typeof a==='string') ? a : ((a && a.text) || '');
    const rawTag = (a && typeof a==='object' && a.tag) ? a.tag : '';
    const tag = /^действ/i.test(rawTag) ? '' : rawTag;
    const sp = (typeof splitAct==='function') ? splitAct(txt) : {name:txt, body:''};
    const ab = attackBonusOf(txt);
    const abBtn = (ab !== null && isFinite(ab)) ? ` <button type="button" class="sc-atk" data-atk-bonus="${ab}" data-act-name="${escapeHtml(sp.name)}" title="Бросок атаки: d20 ${ab>=0?'+':''}${ab}">d20</button>` : '';
    return `<div class="act"><span class="an">${tag?escapeHtml(tag)+' — ':''}${escapeHtml(sp.name)}.</span> ${highlightAct(sp.body)}${abBtn}</div>`;
  };
  let actsBlock = '';
  if(acts.length){
    if(wide){
      const [a1,a2] = splitActsBalanced(acts);
      actsBlock = `<div class="sc-sec">Действия</div><div class="sc-cols">
        <div class="sc-col">${a1.map(actHtml).join('')}</div>
        <div class="sc-col">${a2.map(actHtml).join('')}</div>
      </div>`;
    } else {
      actsBlock = `<div class="sc-sec">Действия</div><div class="sc-acts">${acts.map(actHtml).join('')}</div>`;
    }
  }
  const saves = parseSaves(md.sav);
  const savesLine = saves.length
    ? `<div class="sc-line"><b>Спасброски</b> <span class="sc-saves">${saves.map(sv=>`<button type="button" class="sc-save" data-save-label="${escapeHtml(sv.label)}" data-save-bonus="${sv.bonus}" title="Спасбросок ${escapeHtml(sv.label)}">${escapeHtml(sv.label)} ${sv.bonus>=0?'+':''}${sv.bonus}</button>`).join('')}</span></div>`
    : line('Спасброски', md.sav);
  const meta = line('Навыки', md.sk) + line('Чувства', md.sen) + line('Языки', md.lang) + savesLine + line('Защита', md.imm);
  const hint = !b ? `<div class="hint">Участник добавлен вручную — подробного статблока нет.</div>` : '';
  const extra = meta ? `<div class="sc-extra">${meta}</div>` : '';
  if(wide) return `<div class="stat-card wide">${topRow}${initLine}${actsBlock}${extra}${hint}</div>`;
  return `<div class="stat-card">${topRow}${initLine}${actsBlock}${meta}${hint}</div>`;
}
function placeStatExtra(body){
  const cols = [...body.querySelectorAll('.sc-cols .sc-col')];
  const extra = body.querySelector('.sc-extra');
  if(cols.length < 2 || !extra) return;
  const h1 = cols[0].getBoundingClientRect().height;
  const h2 = cols[1].getBoundingClientRect().height;
  (h1 <= h2 ? cols[0] : cols[1]).appendChild(extra);
}

function openStatBlock(p){
  const box = document.getElementById('battleStat');
  const body = document.getElementById('battleStatBody');
  const title = document.getElementById('battleStatTitle');
  const sub = document.getElementById('battleStatSub');
  if(!box || !body || !title || !p) return;
  const b = statBlockOf(p);
  if(!b) return;
  const md = b.mdata || {};
  battleStatBid = p.id;
  title.textContent = p.name;
  sub.textContent = (b.type==='pc')
    ? [(b.props||{})['Раса'], (b.props||{})['Класс']].filter(Boolean).join(' · ')
    : (md.type || '');
  body.innerHTML = statBlockHtml(p);
  box.hidden = false;
  placeStatExtra(body);
}

function closeStatBlock(){
  const box = document.getElementById('battleStat');
  if(box) box.hidden = true;
  battleStatBid = null;
}

function battleTickStatuses(p){
  if(!p || !p.statusTurns) return false;
  let changed = false;
  Object.keys(p.statusTurns).forEach(name=>{
    const left = Math.max(0, (+p.statusTurns[name]||0) - 1);
    if(left > 0){ p.statusTurns[name] = left; return; }
    delete p.statusTurns[name];
    const idx = (p.statuses||[]).indexOf(name);
    if(idx >= 0) p.statuses.splice(idx,1);
    battleLogPush(`«${p.name}»: статус «${name}» закончился`);
    changed = true;
  });
  return changed;
}
function battleNextTurn(){
  if(!battleParts.length){ toast('В бою никого нет'); return; }
  const sorted = battleSorted();
  let i = sorted.findIndex(p=>p.id===battleTurn.turnId);
  i = i < 0 ? 0 : i + 1;
  if(i >= sorted.length){ i = 0; battleTurn.round += 1; }
  battleTurn.turnId = sorted[i].id;
  battleTickStatuses(sorted[i]);
  saveBattle(); saveBattleTurn(); renderBattle();
  battleLogPush('Раунд ' + battleTurn.round + ' · ход: ' + sorted[i].name);
}
function applyBattleDamage(inp){
  const p = battleParts.find(x=>x.id===inp.dataset.bid);
  if(!p) return;
  let dmg = Math.max(0, Math.round(+inp.value)||0);
  inp.value='';
  if(dmg<=0){ if(p.hp==='') return; }
  ensureHpMax(p);
  const temp = Math.max(0, Math.round(+p.tempHp || 0));
  if(dmg > 0 && temp > 0){
    const absorbed = Math.min(temp, dmg);
    p.tempHp = temp - absorbed;
    dmg -= absorbed;
    battleLogPush(`«${p.name}»: временные ХП поглотили ${absorbed}${p.tempHp ? `, осталось ${p.tempHp}` : ' — запас исчерпан'}`);
    if(dmg === 0){ saveBattle(); renderBattle(); toast(`«${p.name}»: урон поглощён временными ХП`); return; }
  }
  const woundBefore = woundState(p);
  const cur = p.hp==='' ? 0 : (p.hp||0);
  p.hp = Math.max(0, cur - dmg);
  const deathEdge = p.side === 'char' && ((cur > 0 && p.hp === 0) || (cur === 0 && p.hp > 0));
  if(p.side === 'char'){
    if(p.hp > 0){ p.deathOk = 0; p.deathFail = 0; }
    else if(cur > 0){ p.deathOk = 0; p.deathFail = 0; }
  }
  saveBattle();
  if(deathEdge) renderBattle();
  const hpInput = document.querySelector(`.battle-list [data-bid="${p.id}"][data-field="hp"]`);
  if(hpInput) hpInput.value = p.hp;
  refreshBattleState(p);
  logWoundChange(p, woundBefore);
  if(dmg>0) toast(`«${p.name}» получил ${dmg} урона → ХП ${p.hp}`);
  if(dmg>0) battleLogPush(`«${p.name}» получил ${dmg} урона → ХП ${p.hp}`);
  if(dmg>0) checkConcentration(p, dmg);
}
/* Урон/лечение по выделенной карточке одной суммой */
function applyAmountTo(p, delta){
  if(!p) return;
  const hasHp = !(p.hp==='' || p.hp==null) || (p.hpMax!=='' && +p.hpMax>0);
  ensureHpMax(p);
  if(delta < 0){
    const temp = Math.max(0, Math.round(+p.tempHp || 0));
    if(temp > 0){
      const absorbed = Math.min(temp, -delta);
      p.tempHp = temp - absorbed;
      delta += absorbed;
      battleLogPush(`«${p.name}»: временные ХП поглотили ${absorbed}${p.tempHp ? `, осталось ${p.tempHp}` : ' — запас исчерпан'}`);
    }
    if(delta === 0){ saveBattle(); refreshBattleState(p); toast(`«${p.name}»: урон поглощён временными ХП`); return; }
  }
  const woundBefore = woundState(p);
  const cur = (p.hp==='' || p.hp==null) ? 0 : (+p.hp || 0);
  const maxHp = (+p.hpMax > 0) ? +p.hpMax : 9999;
  p.hp = Math.max(0, Math.min(maxHp, cur + delta));
  const deathEdge = p.side === 'char' && ((cur > 0 && p.hp === 0) || (cur === 0 && p.hp > 0));
  if(p.side === 'char'){
    if(p.hp > 0){ p.deathOk = 0; p.deathFail = 0; }
    else if(cur > 0){ p.deathOk = 0; p.deathFail = 0; }
  }
  saveBattle();
  refreshBattleState(p);
  if(deathEdge) renderBattle();
  logWoundChange(p, woundBefore);
  if(delta < 0){
    battleLogPush(`«${p.name}» получил ${-delta} урона → ХП ${p.hp}`);
    toast(`«${p.name}»: −${-delta} → ХП ${p.hp}`);
    checkConcentration(p, -delta);
  } else {
    battleLogPush(`«${p.name}» вылечен на ${delta} → ХП ${p.hp}`);
    toast(`«${p.name}»: +${delta} → ХП ${p.hp}`);
  }
  if(!hasHp) toast('Подсказка: укажите ХП в карточке, чтобы видеть полоску здоровья');
}

/* Разбор значения урона: 7, 2d6+3, +5 — лечение */
function parseDamageInput(raw){
  const text = String(raw || '').replace(/\s+/g, '');
  if(!text) return null;
  if(/^\+\d+$/.test(text)) return { amount: parseInt(text.replace(/\D/g, ''), 10), heal: true };
  if(/^-?\d+$/.test(text)){
    const n = parseInt(text, 10);
    return n < 0 ? { amount: -n, heal: true } : { amount: n, heal: false };
  }
  const m = /^(\d+)d(\d+)(?:([+-])(\d+))?$/i.exec(text);
  if(!m) return null;
  const n = Math.min(100, +m[1]), d = Math.min(1000, +m[2]);
  let total = 0;
  for(let i = 0; i < n; i++) total += 1 + Math.floor(Math.random()*d);
  total += (m[3] === '-' ? -1 : 1) * (+m[4] || 0);
  return { amount: Math.max(0, total), heal: false, rolled: text };
}
function battleDamagePicked(){
  closeStatusPalette();
  const ids = [...battlePicked];
  if(!ids.length){ toast('Отметьте участников галочками'); return; }
  uiPrompt(`Урон по отмеченным (${ids.length}); можно 2d6+3, «+5» — лечение:`, '').then(v=>{
    if(v === null) return;
    const parsed = parseDamageInput(v);
    if(!parsed){ uiAlert('Не понял значение: «' + String(v) + '»'); return; }
    if(parsed.rolled) battleLogPush(`Бросок урона: ${parsed.rolled} = ${parsed.amount}`);
    ids.forEach(id => {
      const p = battleParts.find(x => x.id === id);
      if(p) applyAmountTo(p, parsed.heal ? parsed.amount : -parsed.amount);
    });
    battlePicked.clear();
    renderBattle();
  });
}

/* Диалог быстрого урона: число, 2d6+3 или +5 для лечения */
function battleDamageDialog(){
  closeStatusPalette();
  const p = battleParts.find(x=>x.id===battleSelId);
  if(!p){ toast('Сначала выберите карточку (↑↓)'); return; }
  uiPrompt(`Урон по «${p.name}» (можно 2d6+3, «+5» — лечение):`, '').then(v=>{
    if(v===null) return;
    const parsed = parseDamageInput(v);
    if(!parsed){ uiAlert('Не понял значение: «'+String(v)+'»'); return; }
    if(parsed.rolled){ battleLogPush(`Бросок урона: ${parsed.rolled} = ${parsed.amount}`); toast(`${parsed.rolled} → ${parsed.amount}`); }
    applyAmountTo(p, parsed.heal ? parsed.amount : -parsed.amount);
  });
}

const BATTLE_STATUSES = ['Концентрация','Ослеплён','Оглох','Очарован','Испуган','Отравлен','Парализован','Окаменел','Схвачен','Опутан','Сбит с ног','Ошеломлён','Без сознания','Невидимый','Недееспособен','Истощён','Ускорен','Замедлен'];
function ensureHpMax(p){
  if(!p) return;
  const hp = (p.hp==='' || p.hp==null) ? null : +p.hp;
  if(hp === null || !isFinite(hp)) return;
  const max = (p.hpMax==='' || p.hpMax==null) ? 0 : (+p.hpMax || 0);
  if(max <= 0 || hp > max) p.hpMax = Math.max(0, Math.round(hp));
}
function woundState(p){
  const max = hpMaxNum(p.hpMax);
  const cur = hpCurNum(p.hp);
  if(!max || cur === null) return '';
  return woundOf(Math.min(1, cur / max));
}
function woundTag(p){
  const st = woundState(p);
  if(!st) return '';
  const label = woundLabel(st);
  return st==='wounded' ? `<span class="bt-wound">${label}</span>` : `<span class="bt-wound crit">${label}</span>`;
}
function logWoundChange(p, before){
  const after = woundState(p);
  if(after===before) return;
  if(after) battleLogPush(`«${p.name}» — ${woundLabel(after)} (ХП ${p.hp}/${p.hpMax})`);
  else if(before) battleLogPush(`«${p.name}» — состояние в норме (ХП ${p.hp}/${p.hpMax})`);
}
function hpPct(p){
  const max = hpMaxNum(p.hpMax);
  if(!max) return null;
  const cur = hpCurNum(p.hp);
  return Math.max(0, Math.min(100, Math.round((cur === null ? 0 : cur) / max * 100)));
}
function hpBarTag(p){
  const pct = hpPct(p);
  if(pct===null) return '';
  const st = woundState(p);
  const cls = (st==='critical' || st==='dead') ? ' crit' : (st==='wounded' ? ' warn' : '');
  return `<span class="bt-hpbar${cls}" title="ХП ${p.hp}/${p.hpMax}"><i style="width:${pct}%"></i></span>`;
}
function deathTag(p){
  if(!p || p.side !== 'char') return '';
  const hp = (p.hp === '' || p.hp == null) ? null : +p.hp;
  if(hp === null || hp > 0) return '';
  const ok = Math.min(3, Math.max(0, +p.deathOk || 0));
  const fail = Math.min(3, Math.max(0, +p.deathFail || 0));
  if(fail >= 3) return '<span class="bt-death dead" title="Три провала спасбросков от смерти">☠ мёртв</span>';
  if(ok >= 3) return '<span class="bt-death ok" title="Стабилизирован">＋ стабилен</span>';
  return `<span class="bt-death" title="Спасброски от смерти: ${ok}/3 успехов, ${fail}/3 провалов">☠ ${fail}✕ ${ok}✓</span>`;
}
function tempHpTag(p){
  const t = Math.max(0, Math.round(+p.tempHp || 0));
  return t ? `<span class="bt-temp" title="Временные ХП">+${t}</span>` : '';
}
function hpMaxTag(p){
  const max = (p.hpMax!=='' && p.hpMax!=null && +p.hpMax>0) ? +p.hpMax : 0;
  if(!max) return '';
  const st = woundState(p);
  const cls = (st==='critical' || st==='dead') ? ' crit' : '';
  return `<span class="bt-hpmax${cls}" title="Максимум хитов">/ ${max}</span>`;
}
function refreshBattleState(p){
  if(!p) return;
  const card = document.querySelector(`.battle-card[data-bid="${p.id}"]`);
  if(!card) return;
  const nameInput = card.querySelector('.bt-name');
  const hpInput = card.querySelector('.bt-hp');
  if(!nameInput || !hpInput) return;
  const nameLine = card.querySelector('.bt-name-wrap') || nameInput;
  const wHtml = woundTag(p);
  const wOld = card.querySelector('.bt-wound');
  if(!wHtml){ if(wOld) wOld.remove(); }
  else if(wOld){ wOld.outerHTML = wHtml; }
  else { nameLine.insertAdjacentHTML('beforeend', wHtml); }
  const bHtml = hpBarTag(p);
  const bOld = card.querySelector('.bt-hpbar');
  if(!bHtml){ if(bOld) bOld.remove(); }
  else if(bOld){ bOld.outerHTML = bHtml; }
  else { hpInput.insertAdjacentHTML('beforebegin', bHtml); }
  const mHtml = hpMaxTag(p);
  const mOld = card.querySelector('.bt-hpmax');
  if(!mHtml){ if(mOld) mOld.remove(); }
  else if(mOld){ mOld.outerHTML = mHtml; }
  else { hpInput.insertAdjacentHTML('afterend', mHtml); }
  if(hpInput.value !== String(p.hp)) hpInput.value = p.hp;
}

/**
 * Единая точка создания участника боя.
 * @param {Object} input
 * @returns {Object}
 */
function makeBattleParticipant(input){
  const o = input || {};
  const side = o.side === 'char' ? 'char' : 'opp';
  const hp = o.hp;
  return {
    id: o.id || uniq(),
    srcId: o.srcId ? String(o.srcId) : '',
    name: String(o.name || 'Участник').slice(0, 60),
    side,
    ac: numField(o.ac),
    hp: numField(hp),
    hpMax: numField(o.hpMax !== undefined ? o.hpMax : hp),
    init: numField(o.init),
    initMod: o.initMod !== undefined ? numField(o.initMod) : numField(o.init),
    tempHp: Math.max(0, Math.round(+o.tempHp || 0)),
    deathOk: 0,
    deathFail: 0,
    xp: Math.max(0, Math.round(+o.xp || 0)),
    cr: o.cr ? String(o.cr) : '',
    atk: o.atk === undefined ? '' : numField(o.atk),
    acts: Array.isArray(o.acts) ? o.acts.map(a => ({ tag:String((a && a.tag) || ''), text:String((a && a.text) || '') })) : [],
    applied: [], statuses: [], statusTurns: {}
  };
}
function battleParticipantFromBlock(b){
  const side = b.type === 'mob' ? 'opp' : 'char';
  const md = b.mdata || {};
  const pr = b.props || {};
  const ac = side === 'opp' ? (md.ac !== undefined ? md.ac : '') : (pr['Броня КК'] ?? pr['КД'] ?? pr['AC'] ?? '');
  const hp = side === 'opp' ? (md.hp !== undefined ? md.hp : '') : (hpMaxOf(b) || (pr['ХП'] ?? pr['HP'] ?? ''));
  const init = side === 'opp' ? (md.init !== undefined ? md.init : '') : (pr['Инициат'] ?? pr['Иниц'] ?? '');
  return makeBattleParticipant({
    srcId: b.id, name: b.title || 'Участник', side,
    ac, hp, hpMax: hp, init, initMod: init,
    xp: side === 'opp' ? xpForCr(md.cr) : 0,
    cr: md.cr ? String(md.cr) : '',
    acts: side === 'opp' ? (md.acts || []) : []
  });
}
function battleParticipantFromMonster(m, index, total){
  const name = m.n || 'Монстр';
  return makeBattleParticipant({
    name: total > 1 ? `${name} ${index}` : name,
    side: 'opp', ac: m.ac, hp: m.hp, hpMax: m.hp,
    init: m.init, initMod: m.init,
    xp: xpForCr(m.cr), cr: m.cr,
    acts: m.acts || []
  });
}
function addBlockToBattle(b, quiet){
  if(!b) return;
  const rec = battleParticipantFromBlock(b);
  battleParts.push(rec);
  saveBattle(); renderBattle();
  if(quiet !== true){
    toast('«'+rec.name+'» добавлен(а) в бой');
    showTab('battle');
  }
}
function battleAdd(side, preset){
  const base = (preset !== undefined && preset !== null && String(preset).trim())
    ? String(preset).trim()
    : (side==='opp' ? 'Противник' : 'Персонаж');
  const same = battleParts.filter(p => p.name === base || p.name.indexOf(base + ' ') === 0).length;
  const name = (same ? base + ' ' + (same + 1) : base).slice(0,60);
  const rec = makeBattleParticipant({ name, side });
  battleParts.push(rec);
  battleSelId = rec.id;
  saveBattle(); renderBattle();
  battleLogPush(`«${name}» добавлен в бой`);
  const card = document.querySelector(`.battle-card[data-bid="${rec.id}"]`);
  if(card){
    card.focus();
    const nm = card.querySelector('.bt-name');
    if(nm){ nm.focus(); nm.select(); }
  }
}
/* ── Быстрые статусы и клавиатура в бою ── */
let paletteBid = null;
let paletteAnchor = null;
let battleSelId = null;
const battlePicked = new Set();

function toggleStatus(bid, name){
  const p = battleParts.find(x=>x.id===bid);
  if(!p) return;
  if(!Array.isArray(p.statuses)) p.statuses = [];
  const i = p.statuses.indexOf(name);
  if(i>=0){ p.statuses.splice(i,1); if(p.statusTurns) delete p.statusTurns[name]; }
  else p.statuses.push(name);
  saveBattle(); renderBattle();
  battleLogPush(`«${p.name}»: ${i>=0?'снят статус':'статус'} «${name}»`);
}

function paletteBox(){
  const box = document.getElementById('battleStatusPalette');
  if(box && box.parentElement !== document.body) document.body.appendChild(box);
  return box;
}

function renderStatusPalette(bid, anchor){
  const box = paletteBox();
  if(!box) return;
  const p = battleParts.find(x=>x.id===bid);
  if(!p) return;
  if(anchor && !anchor.isConnected) anchor = null;
  if(!anchor){
    const card = document.querySelector(`.battle-card[data-bid="${bid}"]`);
    if(card) anchor = card.querySelector('[data-details]');
  }
  paletteBid = bid; paletteAnchor = anchor || null;
  const on = Array.isArray(p.statuses) ? p.statuses : [];
  const acts = Array.isArray(p.acts) ? p.acts : [];
  const applied = Array.isArray(p.applied) ? p.applied : [];
  box.innerHTML = `
    <div class="bp-head"><span>${escapeHtml(p.name)}</span>${p.srcId && statBlockOf(p) ? `<button type="button" class="bp-stat" data-bp-stat="${p.id}" title="Открыть статблок">статблок</button>` : ''}<button type="button" class="bp-x" data-bp-close title="Закрыть" aria-label="Закрыть">✕</button></div>
    <div class="bp-grid">
      ${BATTLE_STATUSES.map((st,i)=>`<button type="button" class="${on.includes(st)?'on':''}" data-pst="${escapeHtml(st)}"><span class="num">${i+1}</span>${escapeHtml(st)}</button>`).join('')}
    </div>
    <div class="bp-vitals"><label>Временные ХП <input type="number" min="0" value="${Math.max(0, Math.round(+p.tempHp || 0))}" data-temp-bid="${p.id}" aria-label="Временные ХП"></label></div>
    ${p.side === 'char' && p.hp !== '' && p.hp != null && +p.hp <= 0 ? `<div class="bp-sub">Спасброски от смерти</div>
      <div class="bp-death">
        <span>Провалы: <b>${Math.min(3, Math.max(0, +p.deathFail || 0))}</b>/3 · Успехи: <b>${Math.min(3, Math.max(0, +p.deathOk || 0))}</b>/3</span>
        <button type="button" data-death="fail" data-death-bid="${p.id}">Провал</button>
        <button type="button" data-death="ok" data-death-bid="${p.id}">Успех</button>
        <button type="button" data-death="roll" data-death-bid="${p.id}">d20</button>
        <button type="button" data-death="reset" data-death-bid="${p.id}">Сброс</button>
      </div>` : ''}
    ${on.length ? `<div class="bp-sub">Активные</div><div class="bp-active">${on.map(st=>{
      const turns = p.statusTurns || {};
      const t = Math.max(0, +turns[st] || 0);
      const base = [0,1,2,3,4,5,10];
      const opts = base.includes(t) ? base : base.concat([t]).sort((a,b)=>a-b);
      return `<span class="bt-status">${escapeHtml(st)}
        <select class="bt-turns" data-turns-bid="${p.id}" data-turns-status="${escapeHtml(st)}" title="Осталось раундов; ∞ — до снятия">
          ${opts.map(n=>`<option value="${n}"${n===t?' selected':''}>${n===0?'∞':n+' р.'}</option>`).join('')}
        </select>
        <button type="button" class="bt-status-del" data-status-del-pal="${p.id}" data-name="${escapeHtml(st)}" title="Снять статус">✕</button>
      </span>`;
    }).join('')}</div>` : ''}
    ${acts.length ? `<div class="bp-sub">Действия</div><div class="bp-acts">${acts.map((a,i)=>`<button type="button" class="bp-act-row" data-bp-act="${i}" title="${escapeHtml(a.text)}">${a.tag?`<span class="bp-tag">${escapeHtml(a.tag)}</span>`:''}<span class="bp-act-txt">${highlightAct(a.text)}</span><span class="bp-act-go" aria-hidden="true">📝</span></button>`).join('')}</div>` : ''}
    ${applied.length ? `<div class="bp-sub">Эффекты</div><div class="bp-chips">${applied.map((t,i)=>`<span class="bt-chip">${escapeHtml(t)}<button type="button" class="bt-chip-del" data-achip="${p.id}" data-ai="${i}" title="Убрать">✕</button></span>`).join('')}</div>` : ''}
  `;
  box.hidden = false;
  box.style.position = 'fixed';
  box.style.width = 'min(360px, calc(100vw - 16px))';
  box.style.left = '0px'; box.style.top = '0px';
  const bw = box.offsetWidth, bh = box.offsetHeight;
  const el = anchor || document.getElementById('battleList');
  const r = el ? el.getBoundingClientRect() : { right: innerWidth - 12, bottom: 90, top: 60 };
  let left = Math.round(r.right - bw);
  left = Math.max(8, Math.min(left, innerWidth - bw - 8));
  let top = Math.round(r.bottom + 6);
  if(top + bh > innerHeight - 8) top = Math.max(8, Math.round(r.top - bh - 6));
  box.style.left = left + 'px';
  box.style.top = top + 'px';
}

function closeStatusPalette(){
  const box = document.getElementById('battleStatusPalette');
  if(box) box.hidden = true;
  paletteBid = null; paletteAnchor = null;
}

function paletteIsOpen(){
  const box = document.getElementById('battleStatusPalette');
  return !!(box && !box.hidden);
}

