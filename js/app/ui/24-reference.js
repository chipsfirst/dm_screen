import { ShiraHtml } from '../core/00-html.js';
/* Справочник правил: точки входа в раздел «Правила» вкладки «Мастеру». */
(function(){
  const data = Array.isArray(window.RULES_DATA) ? window.RULES_DATA : [];
  const byId = new Map(data.map(r => [r.id, r]));
  const esc = ShiraHtml.esc;

  function openRules(target){
    if(typeof window.openRulesPanel === 'function'){ window.openRulesPanel(target || 'all'); return; }
    if(typeof showTab === 'function') showTab('master');
  }

  document.getElementById('btnRules')?.addEventListener('click', () => openRules('all'));

  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-ref-open]');
    if(!trigger) return;
    e.preventDefault();
    openRules(trigger.getAttribute('data-ref-open'));
  });

  document.addEventListener('keydown', e => {
    if(!e.altKey || e.ctrlKey || e.metaKey) return;
    if(String(e.key).toLowerCase() !== 'r') return;
    e.preventDefault();
    openRules('all');
  });

  function renderHomeCheat(){
    const el = document.getElementById('homeCheatList');
    if(!el) return;
    const quickIds = ['checks', 'advantage', 'cover', 'death', 'concentration'];
    el.innerHTML = quickIds.map(id => {
      const r = byId.get(id);
      if(!r) return '';
      return `<button type="button" class="home-cheat-row" data-ref-open="${esc(r.id)}">
        <span class="hc-q">${esc(r.title)}</span>
        <span class="hc-a">${esc(r.short || '')}</span>
      </button>`;
    }).join('');
  }

  renderHomeCheat();
})();
