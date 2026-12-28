import { ShiraHtml } from '../core/00-html.js';
/* Сценарный поток «После боя»: сводка, опыт, добыча и запись в сессию/хронику. */
(function(){
  const modal = document.getElementById('afterBattleModal');
  const body = document.getElementById('afterBattleBody');
  const closeBtn = document.getElementById('afterBattleClose');
  if(!modal || !body) return;
  const esc = ShiraHtml.esc;
  function parts(){
    try{ return (typeof battleParts !== 'undefined' && Array.isArray(battleParts)) ? battleParts : []; }
    catch(e){ return []; }
  }
  function summary(){
    const all = parts();
    const opp = all.filter(p => p.side === 'opp');
    const chars = all.filter(p => p.side === 'char');
    const defeated = opp.filter(p => p.hp !== '' && p.hp != null && +p.hp <= 0);
    const down = chars.filter(p => p.hp !== '' && p.hp != null && +p.hp <= 0);
    const xp = defeated.reduce((n, p) => n + Math.max(0, Math.round(+p.xp || 0)), 0);
    let round = 1;
    try{ if(typeof battleTurn !== 'undefined' && battleTurn) round = battleTurn.round || 1; }catch(e){}
    return { all, opp, chars, defeated, down, xp, round };
  }
  function render(st){
    const s = st || summary();
    const names = s.defeated.map(p => `<span class="ab-chip">${esc(p.name || 'Противник')}${p.xp ? ' · ' + (+p.xp) + ' XP' : ''}</span>`).join('');
    body.innerHTML = `<div class="ab-sum">
      <div class="ab-stat"><span>Раунд</span><b>${s.round}</b></div>
      <div class="ab-stat"><span>Противников побеждено</span><b>${s.defeated.length} / ${s.opp.length}</b></div>
      <div class="ab-stat"><span>Герои без сознания</span><b>${s.down.length} / ${s.chars.length}</b></div>
      <div class="ab-stat"><span>Опыт за побеждённых</span><b>${s.xp} XP</b></div>
    </div>
    ${names ? `<div class="ab-chips"><span class="ab-lbl">Побеждённые</span>${names}</div>` : ''}
    <div class="ab-loot">
      <label for="afterLoot">Добыча и последствия</label>
      <textarea id="afterLoot" rows="3" placeholder="Монеты, предметы, пленные, зацепки…"></textarea>
    </div>
    <div class="ab-actions">
      <button type="button" class="btn-primary" id="afterXpBtn">Начислить опыт</button>
      <button type="button" id="afterSessionBtn">Записать в сессию</button>
      <button type="button" id="afterLogBtn">В хронику</button>
    </div>`;
  }
  function close(){
    if(typeof closeModal === 'function') closeModal(modal);
    else modal.hidden = true;
  }
  function open(){
    if(!parts().length){ toast('В бою никого нет'); return; }
    if(typeof syncBattleParticipantsToSources === 'function') syncBattleParticipantsToSources();
    render();
    if(typeof openModal === 'function') openModal(modal, document.activeElement);
    else modal.hidden = false;
  }
  function lootText(){
    const el = document.getElementById('afterLoot');
    return el ? el.value.trim() : '';
  }
  function buildText(s, loot){
    return `Раунд ${s.round}. Побеждено противников: ${s.defeated.length} из ${s.opp.length}. Герои без сознания: ${s.down.length} из ${s.chars.length}. Опыт за побеждённых: ${s.xp} XP.` + (loot ? ` Добыча: ${loot}.` : '');
  }
  body.addEventListener('click', e => {
    const s = summary();
    if(e.target.closest('#afterXpBtn')){
      close();
      if(typeof window.openPartyXp === 'function') window.openPartyXp({ fromBattle:true });
      else toast('Модуль опыта недоступен');
      return;
    }
    const loot = lootText();
    if(e.target.closest('#afterSessionBtn')){
      let active = '';
      try{ active = (typeof activeSessionId !== 'undefined' && activeSessionId) || ''; }catch(err){}
      const ed = document.getElementById('sessionEditor');
      if(!active || !ed){ toast('Сначала откройте сессию'); return; }
      const lines = loot ? `<p>Добыча: ${esc(loot).replace(/\n/g, '<br>')}</p>` : '';
      const html = `<h2>Итог боя</h2><p>${esc(buildText(s, ''))}</p>${lines}`;
      ed.insertAdjacentHTML('beforeend', html);
      ed.dispatchEvent(new Event('input', { bubbles:true }));
      close();
      toast('Итог боя добавлен в сессию');
      return;
    }
    if(e.target.closest('#afterLogBtn')){
      const text = 'Итог боя: ' + buildText(s, loot);
      if(typeof battleLogPush === 'function') battleLogPush(text);
      close();
      toast('Итог боя записан в журнал');
    }
  });
  closeBtn?.addEventListener('click', close);
  modal.addEventListener('click', e => { if(e.target === modal) close(); });
  document.getElementById('afterBattleBtn')?.addEventListener('click', open);
  window.openAfterBattle = open;
})();
