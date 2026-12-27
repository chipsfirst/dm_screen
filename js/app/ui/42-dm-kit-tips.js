import { ShiraHtml } from '../core/00-html.js';
/* ═══ Инструменты мастера: подсказки правил и история бросков ═══ */
let ruleTipModal = null;
function showRuleTip(id){
  const data = Array.isArray(window.RULES_DATA) ? window.RULES_DATA : [];
  const r = data.find(x => x && x.id === id);
  if(!r){ toast('Статья правил не найдена'); return; }
  if(!ruleTipModal || !document.body.contains(ruleTipModal)){
    const m = document.createElement('div');
    m.className = 'modal';
    m.hidden = true;
    m.innerHTML = `<div class="modal-box modal-md rule-tip-box" role="dialog" aria-modal="true" aria-label="Подсказка правил">
      <div class="modal-head"><strong data-rt-title="1">Правило</strong><button type="button" class="modal-close" data-rt-close="1" aria-label="Закрыть">✕</button></div>
      <div class="rt-body"><div class="rt-short" data-rt-short="1"></div><div class="rt-full" data-rt-full="1"></div></div>
      <div class="rt-foot"><button type="button" data-rt-more="1">Открыть в справочнике</button><button type="button" class="btn-primary" data-rt-ok="1">Понятно</button></div>
    </div>`;
    document.body.appendChild(m);
    m.addEventListener('click', e => {
      if(e.target === m){ closeModal(m); return; }
      const t = e.target;
      if(!t || !t.closest) return;
      if(t.closest('[data-rt-close]') || t.closest('[data-rt-ok]')){ closeModal(m); return; }
      if(t.closest('[data-rt-more]')){
        const rid = m.dataset.ruleId || '';
        closeModal(m);
        if(typeof window.openRulesPanel === 'function') window.openRulesPanel(rid);
      }
    });
    ruleTipModal = m;
  }
  ruleTipModal.dataset.ruleId = r.id;
  ruleTipModal.querySelector('[data-rt-title]').textContent = r.title || 'Правило';
  ruleTipModal.querySelector('[data-rt-short]').textContent = r.short || '';
  const full = String(r.body || '').split('\n\n').slice(0, 3).join('\n\n');
  ruleTipModal.querySelector('[data-rt-full]').textContent = full.length > 900 ? full.slice(0, 900) + '…' : full;
  openModal(ruleTipModal, document.activeElement);
}

function renderRollHistory(){
  const panel = document.getElementById('rollHistPanel');
  const cnt = document.getElementById('rollHistCount');
  if(!panel) return;
  const arr = Array.isArray(rollHistory) ? rollHistory.slice(-10).reverse() : [];
  panel.innerHTML = arr.length
    ? arr.map(t => `<div class="rh-item">${ShiraHtml.esc(t)}</div>`).join('')
    : '<div class="rh-empty">Пока нет бросков. Бросьте кости или введите в палитру «2d6+3».</div>';
  if(cnt){ cnt.hidden = !arr.length; cnt.textContent = String(arr.length); }
}
(function bindRollHistory(){
  const btn = document.getElementById('rollHistBtn');
  const panel = document.getElementById('rollHistPanel');
  if(!btn || !panel) return;
  renderRollHistory();
  btn.addEventListener('click', e => {
    e.stopPropagation();
    renderRollHistory();
    const open = !panel.classList.contains('open');
    panel.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  document.addEventListener('click', e => {
    if(!panel.classList.contains('open')) return;
    if(panel.contains(/** @type {Node} */ (e.target)) || btn.contains(/** @type {Node} */ (e.target))) return;
    panel.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
  });
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape' && panel.classList.contains('open')){
      panel.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
    }
  });
})();

Object.assign(window, { showRuleTip, renderRollHistory });

export { showRuleTip, renderRollHistory };
