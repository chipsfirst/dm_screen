import { battleDeathSave, battleAddEffect, battleResolveEffect, saveBattle, renderBattle, battleSorted, battleUndo, battleDamagePicked, battleDamageDialog, battleNextTurn, battleStepSelected } from './13-battle.js';
import { renderStatusPalette, closeStatusPalette, paletteIsOpen, toggleStatus } from './13-battle-palette.js';
import { battleLogPush } from './13-battle-log.js';
import { openStatBlock } from './13-battle-statblock.js';
import { useBattleCounter, battleMoraleCheck, battleMonsterModifier } from './13-battle-tools.js';

function bindBattleKeyboard(){
  const pal = document.getElementById('battleStatusPalette');
  if(pal){
    pal.addEventListener('change', e=>{
      const tmp = e.target.closest('[data-temp-bid]');
      if(tmp){
        const p = battleParts.find(x=>x.id===tmp.dataset.tempBid);
        if(!p) return;
        p.tempHp = Math.max(0, Math.round(+tmp.value || 0));
        saveBattle(); renderBattle(); renderStatusPalette(p.id, null);
        return;
      }
      const whenSel = e.target.closest('[data-eff-when]');
      if(whenSel){
        const row = whenSel.closest('.bp-effect-add');
        const rounds = row && row.querySelector('[data-eff-rounds]');
        if(rounds) rounds.hidden = whenSel.value !== 'rounds';
        return;
      }
      const sel = e.target.closest('[data-turns-status]');
      if(!sel) return;
      const p = battleParts.find(x=>x.id===sel.dataset.turnsBid);
      if(!p) return;
      p.statusTurns = p.statusTurns || {};
      const n = Math.max(0, +sel.value || 0);
      if(n > 0) p.statusTurns[sel.dataset.turnsStatus] = n;
      else delete p.statusTurns[sel.dataset.turnsStatus];
      saveBattle();
      renderStatusPalette(p.id, paletteAnchor);
    });
    pal.addEventListener('click', e=>{
      e.stopPropagation();
      const bid = paletteBid;
      if(e.target.closest('[data-bp-close]')){ closeStatusPalette(); return; }
      const effAdd = e.target.closest('[data-eff-add]');
      if(effAdd){
        const p = battleParts.find(x => x.id === effAdd.dataset.effAdd);
        if(!p) return;
        const row = effAdd.closest('.bp-effect-add');
        const label = row && row.querySelector('[data-eff-label]');
        const when = row && row.querySelector('[data-eff-when]');
        const rounds = row && row.querySelector('[data-eff-rounds]');
        const text = label ? String(label.value || '').trim() : '';
        if(!text){ if(label) label.focus(); toast('Введите название эффекта'); return; }
        battleAddEffect(p.id, text, when ? when.value : 'manual', rounds ? rounds.value : 1);
        renderStatusPalette(p.id, paletteAnchor);
        return;
      }
      const effDel = e.target.closest('[data-eff-del]');
      if(effDel){
        const p = battleParts.find(x => x.id === effDel.dataset.bid);
        if(!p) return;
        battleResolveEffect(p.id, effDel.dataset.effDel, true);
        renderStatusPalette(p.id, paletteAnchor);
        return;
      }
      const death = e.target.closest('[data-death]');
      if(death){
        battleDeathSave(death.dataset.deathBid, death.dataset.death);
        return;
      }
      const stDel = e.target.closest('[data-status-del-pal]');
      if(stDel){
        const p = battleParts.find(x=>x.id===stDel.dataset.statusDelPal);
        if(p && Array.isArray(p.statuses)){
          p.statuses = p.statuses.filter(x=> x!==stDel.dataset.name);
          if(p.statusTurns) delete p.statusTurns[stDel.dataset.name];
          saveBattle(); renderBattle();
          renderStatusPalette(p.id, paletteAnchor);
        }
        return;
      }
      const stBtn = e.target.closest('[data-bp-stat]');
      if(stBtn){
        const p = battleParts.find(x=>x.id===stBtn.dataset.bpStat);
        closeStatusPalette();
        if(p) openStatBlock(p);
        return;
      }
      const tipBtn = e.target.closest('[data-rule-tip]');
      if(tipBtn){
        if(typeof window.showRuleTip === 'function') window.showRuleTip(tipBtn.dataset.ruleTip);
        return;
      }
      const cntBtn = e.target.closest('[data-pal-cnt]');
      if(cntBtn){
        useBattleCounter(cntBtn.dataset.bid, cntBtn.dataset.palCnt);
        renderStatusPalette(cntBtn.dataset.bid, paletteAnchor);
        return;
      }
      const cntReset = e.target.closest('[data-pal-cnt-reset]');
      if(cntReset){
        const p = battleParts.find(x=>x.id===cntReset.dataset.bid);
        if(p){
          if(cntReset.dataset.palCntReset === 'legendary') p.legendaryCur = p.legendaryMax;
          else p.reactionsCur = p.reactionsMax;
          saveBattle(); renderBattle(); renderStatusPalette(p.id, paletteAnchor);
        }
        return;
      }
      const modBtn = e.target.closest('[data-mod-mon]');
      if(modBtn){
        const p = battleParts.find(x=>x.id===modBtn.dataset.bid);
        if(p){ battleMonsterModifier(p, modBtn.dataset.modMon); renderStatusPalette(p.id, paletteAnchor); }
        return;
      }
      const moraleBtn = e.target.closest('[data-morale-bid]');
      if(moraleBtn){
        const p = battleParts.find(x=>x.id===moraleBtn.dataset.moraleBid);
        if(p){ p.moraleChecked = false; battleMoraleCheck(p); renderStatusPalette(p.id, paletteAnchor); }
        return;
      }
      if(!bid) return;
      const b = e.target.closest('[data-pst]');
      if(b){ toggleStatus(bid, b.dataset.pst); renderStatusPalette(bid, paletteAnchor); return; }
      const actBtn = e.target.closest('[data-bp-act]');
      if(actBtn){
        const p = battleParts.find(x=>x.id===bid);
        const a = p && (p.acts||[])[+actBtn.dataset.bpAct];
        if(!p || !a) return;
        const txt = (a.tag? a.tag+': ' : '') + a.text;
        battleLogPush(`«${p.name}» → ${txt}`);
        return;
      }
      const chip = e.target.closest('[data-achip]');
      if(chip){
        const p = battleParts.find(x=>x.id===chip.dataset.achip);
        if(p && Array.isArray(p.applied)){ p.applied.splice(+chip.dataset.ai,1); saveBattle(); renderBattle(); renderStatusPalette(p.id, paletteAnchor); }
        return;
      }
    });
  }

  document.addEventListener('keydown', e=>{
    if(currentTab !== 'battle') return;
    if(e.altKey || e.ctrlKey || e.metaKey) return;   // служебные сочетания — не наши
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    const typing = tag==='input' || tag==='textarea' || tag==='select' || (e.target && e.target.isContentEditable);

    if(e.key === 'Escape' && paletteIsOpen()){ closeStatusPalette(); return; }
    if(typing) return;

    if(e.key === 'n' || e.key === 'N' || e.key === 'т' || e.key === 'Т'){
      e.preventDefault(); battleNextTurn(); return;
    }

    if(paletteIsOpen() && /^[1-9]$/.test(e.key)){
      const st = BATTLE_STATUSES[+e.key - 1];
      const bid = paletteBid;
      if(st && bid){ e.preventDefault(); toggleStatus(bid, st); if(paletteIsOpen()) renderStatusPalette(bid, paletteAnchor); }
      return;
    }

    if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){
      const list = battleSorted();
      if(!list.length) return;
      e.preventDefault();
      let i = list.findIndex(p=>p.id===battleSelId);
      if(i < 0) i = e.key === 'ArrowDown' ? -1 : list.length;
      const j = e.key === 'ArrowDown' ? Math.min(list.length-1, i+1) : Math.max(0, i-1);
      battleSelId = list[j].id;
      renderBattle();
      const card = document.querySelector(`.battle-card[data-bid="${battleSelId}"]`);
      if(card) card.scrollIntoView({ block:'nearest' });
      return;
    }

    if(e.key === 'u' || e.key === 'U' || e.key === 'г' || e.key === 'Г'){
      e.preventDefault(); battleUndo(); return;
    }
    if(e.key === 'x' || e.key === 'X' || e.key === 'ч' || e.key === 'Ч'){
      e.preventDefault(); battleDamagePicked(); return;
    }

    const sel = battleSelId ? battleParts.find(p=>p.id===battleSelId) : null;
    if(!sel) return;

    if(e.key === 'Enter'){
      e.preventDefault();
      renderStatusPalette(sel.id);
      return;
    }
    if(e.key === 's' || e.key === 'S' || e.key === 'ы' || e.key === 'Ы'){
      e.preventDefault();
      renderStatusPalette(sel.id);
      return;
    }
    if(e.key === 'd' || e.key === 'D' || e.key === 'в' || e.key === 'В'){
      e.preventDefault();
      battleDamageDialog();
      return;
    }
    if(e.key === '+' || e.key === '='){
      e.preventDefault();
      battleStepSelected(1);
      return;
    }
    if(e.key === '-' || e.key === '_'){
      e.preventDefault();
      battleStepSelected(-1);
      return;
    }
    if(e.key === 'Delete' && e.shiftKey){
      e.preventDefault();
      const gone = sel;
      battleParts = battleParts.filter(x=>x.id!==sel.id);
      battleSelId = null; saveBattle(); renderBattle();
      battleLogPush(`«${gone.name}» убран из боя`);
    }
  });
}

export { bindBattleKeyboard };
