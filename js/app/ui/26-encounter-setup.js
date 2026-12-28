import { encounterBudget } from '../core/02-rules.js';
import { ShiraHtml } from '../core/00-html.js';
import { ShiraStore } from '../core/00-storage.js';

const EncounterSetup = {
  create(){
    function partyLevel(){ return Math.max(1, Math.min(20, +document.getElementById('encLevel').value || 5)); }
    function partySize(){ return Math.max(1, Math.min(8, +document.getElementById('encSize').value || 4)); }
    const DIFF_OPTS = {
      '2024': [['low','Низкая'],['moderate','Умеренная'],['high','Высокая']],
      '2014': [['easy','Легко'],['medium','Средне'],['hard','Сложно'],['deadly','Смертельно']]
    };
    function edition(){
      const sel = document.getElementById('encEdition');
      return sel && sel.value === '2014' ? '2014' : '2024';
    }
    function setDiffOptions(ed, keep){
      const diff = document.getElementById('encDiff');
      if(!diff) return;
      const opts = DIFF_OPTS[ed] || DIFF_OPTS['2024'];
      const cur = keep != null ? keep : diff.value;
      diff.innerHTML = opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
      diff.value = opts.some(([v]) => v === cur) ? cur : (ed === '2014' ? 'medium' : 'moderate');
    }
    function budget(){
      return encounterBudget(partyLevel(), partySize(), document.getElementById('encDiff').value, edition());
    }
    function updateBudget(){
      const el = document.getElementById('encBudget');
      if(el) el.textContent = `Бюджет: ${budget()} XP · редакция ${edition()}`;
    }
    function fillParty(renderPartyAnalysis, partyPcs){
      const lvl = document.getElementById('encLevel');
      const size = document.getElementById('encSize');
      if(lvl && !lvl.options.length) lvl.innerHTML = ShiraHtml.html`${Array.from({length:20},(_,i)=>ShiraHtml.html`<option value="${i+1}"${i+1===5?' selected':''}>${i+1}</option>`)}`;
      if(size && !size.options.length) size.innerHTML = ShiraHtml.html`${Array.from({length:8},(_,i)=>ShiraHtml.html`<option value="${i+1}"${i+1===4?' selected':''}>${i+1}</option>`)}`;
      if(Array.isArray(partyPcs) && partyPcs.length){
        const avg = Math.round(partyPcs.reduce((sum, pc) => sum + Math.max(1, Math.min(20, +pc.level || 5)), 0) / partyPcs.length);
        if(lvl) lvl.value = String(Math.max(1, Math.min(20, avg)));
        if(size) size.value = String(Math.max(1, Math.min(8, partyPcs.length)));
      }
      const edSel = document.getElementById('encEdition');
      if(edSel && !edSel.dataset.init){
        edSel.dataset.init = '1';
        edSel.value = ShiraStore.text('shirma_enc_edition') === '2014' ? '2014' : '2024';
      }
      setDiffOptions(edition());
      updateBudget();
      renderPartyAnalysis();
    }
    return { partyLevel, partySize, edition, setDiffOptions, budget, updateBudget, fillParty };
  }
};
export { EncounterSetup };
