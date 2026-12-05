/* ═══ Страница «Все инструменты» ═══ */
(function(){
  const page = document.getElementById('view-tools');
  if(!page) return;

  function run(name){
    if(window.ShiraCommands) window.ShiraCommands.run(name);
  }

  page.addEventListener('click', e => {
    const card = e.target.closest('[data-tool]');
    if(card) run(card.dataset.tool);
  });

  document.getElementById('btnToolsAll')?.addEventListener('click', () => {
    if(typeof showTab === 'function') showTab('tools');
  });
  document.getElementById('coverHelp')?.addEventListener('click', () => {
    if(typeof window.openHelp === 'function') window.openHelp();
  });
  document.getElementById('toolsHelp')?.addEventListener('click', () => {
    if(typeof window.openHelp === 'function') window.openHelp();
  });

  const search = document.getElementById('toolsSearch');
  const empty = document.getElementById('toolsEmpty');
  function filter(){
    const q = String(search && search.value || '').toLowerCase().replace(/ё/g,'е').trim();
    let visible = 0;
    page.querySelectorAll('.tool-card').forEach(card => {
      const hit = !q || card.textContent.toLowerCase().replace(/ё/g,'е').includes(q);
      card.hidden = !hit;
      if(hit) visible++;
    });
    page.querySelectorAll('[data-tools-group]').forEach(group => {
      group.hidden = !group.querySelector('.tool-card:not([hidden])');
    });
    if(empty) empty.hidden = visible > 0;
  }
  search?.addEventListener('input', filter);
  filter();
})();
