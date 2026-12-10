import { ShiraHtml } from '../core/00-html.js';

/* Подстановка SRD 5.2.1: класс, вид, предыстория. */
/* ═══ Подстановка данных из SRD 5.2.1 (класс, вид, предыстория) ═══ */
const SRD = {
  classes: window.SRD_CLASSES || [],
  species: window.SRD_SPECIES || [],
  backgrounds: window.SRD_BACKGROUNDS || [],
};
const SRD_AB = { 'Сила':0, 'Ловкость':1, 'Телосложение':2, 'Интеллект':3, 'Мудрость':4, 'Харизма':5 };
function srdMod(b, idx){
  const v = (b.stats && b.stats[idx] != null) ? +b.stats[idx] : 10;
  return Math.floor((v - 10) / 2);
}
function srdSigned(n){ return (n >= 0 ? '+' : '') + n; }
function srdFind(list, name){
  const q = acNorm(name);
  if(!q) return null;
  return list.find(x=> acNorm(x.name) === q) || list.find(x=> acNorm(x.en) === q) || null;
}
function srdBgNames(){
  return (SRD.backgrounds || []).map(x=> x && x.name).filter(Boolean);
}
/* Предыстория есть в карточках, созданных до её появления — досоздаём поле */
function ensureBgProp(list){
  let changed = false;
  (list || blocks || []).forEach(b=>{
    if(!b || b.type !== 'pc') return;
    const props = b.props || {};
    const keys = Object.keys(props);
    if(keys.some(k=> /^(предыстор|бэкграунд)/i.test(String(k).trim()))) return;
    const out = {};
    let placed = false;
    keys.forEach(k=>{
      out[k] = props[k];
      if(!placed && /^(раса|вид|родословн)/i.test(String(k).trim())){ out['Предыстория'] = ''; placed = true; }
    });
    if(!placed) out['Предыстория'] = '';
    b.props = out;
    changed = true;
  });
  return changed;
}
function srdPlanFor(b, kind, item){
  const groups = [];
  if(kind === 'class'){
    const con = srdMod(b, 2), dex = srdMod(b, 1);
    const hp = Math.max(1, item.die + con);
    /* не заводим второй ключ хитов: обновляем существующие HP/ХП, иначе добавляем ХП */
    const hpKeys = Object.keys(b.props || {}).filter(k=> /^(хп|hp)$/i.test(k.trim()));
    const numProps = {};
    (hpKeys.length ? hpKeys : ['ХП']).forEach(k=>{ numProps[k] = String(hp); });
    numProps['Броня КК'] = String(10+dex);
    numProps['Инициат'] = srdSigned(dex);
    groups.push({
      id:'nums', title:'Числа',
      rows:['Хиты '+hp+' (кость d'+item.die+' '+srdSigned(con)+')', 'Броня КК '+(10+dex), 'Инициатива '+srdSigned(dex)],
      props:numProps,
    });
    const saves = item.saves.map(a=> a+' '+srdSigned(srdMod(b, SRD_AB[a]) + 2)).join(', ');
    const prof = [item.armor, item.weapons, item.tools].filter(Boolean).join('; ');
    if(saves || prof){
      const p = {};
      if(saves) p['Спасброски'] = saves;
      if(prof) p['Владения'] = prof;
      groups.push({
        id:'prof', title:'Спасброски и владения',
        rows:[saves ? 'Спасброски: '+saves : '', prof ? 'Владения: '+prof : ''].filter(Boolean),
        props:p,
      });
    }
    const notes = [];
    if(item.features.length) notes.push('Особенности (1 ур.): ' + item.features.join(', '));
    if(item.skills.count) notes.push('Навыки: выбрать ' + item.skills.count + ' из: ' + item.skills.list.join(', '));
    if(item.equip) notes.push('Снаряжение: ' + item.equip);
    if(notes.length) groups.push({ id:'notes', title:'Навыки, особенности, снаряжение', rows:notes, text:notes.join('\n') });
  }
  if(kind === 'species'){
    const rows = ['Размер: ' + item.size, 'Скорость: ' + item.speed + ' фт'];
    const notes = [];
    if(item.darkvision){ rows.push('Тёмное зрение: ' + item.darkvision + ' фт'); notes.push('Тёмное зрение ' + item.darkvision + ' фт'); }
    if(item.traits.length){ rows.push('Черты вида: ' + item.traits.join(', ')); notes.push('Черты вида: ' + item.traits.join(', ')); }
    groups.push({
      id:'spec', title:'Вид: ' + item.name, rows,
      props:{ 'Размер':item.size, 'Скорость':item.speed + ' фт' },
    });
    if(notes.length) groups.push({ id:'spnotes', title:'Черты вида в заметки', rows:notes, text:notes.join('\n') });
  }
  if(kind === 'background'){
    const rows = [
      'Характеристики: ' + item.abilities.join(', ') + ' (+2 и +1)',
      'Навыки: ' + item.skills.join(', '),
      item.tool ? 'Инструмент: ' + item.tool : '',
      item.feat ? 'Черта: ' + item.feat : '',
      item.equip ? 'Снаряжение: ' + item.equip : '',
    ].filter(Boolean);
    groups.push({ id:'bg', title:'Предыстория: ' + item.name, rows, text:rows.join('\n') });
  }
  return groups;
}
let srdState = null;
function srdModalEl(){ return document.getElementById('srdModal'); }
function srdShow(b, kind, item){
  const groups = srdPlanFor(b, kind, item);
  const modal = srdModalEl();
  if(!groups.length || !modal) return;
  srdState = { id:b.id, groups, chosen:new Set(groups.map(g=> g.id)) };
  const title = document.getElementById('srdTitle');
  if(title){
    title.textContent = (kind === 'class' ? 'Класс «' : kind === 'species' ? 'Вид «' : 'Предыстория «') + item.name + '» — что подставить?';
  }
  const list = document.getElementById('srdList');
  if(list){
    list.innerHTML = ShiraHtml.html`${groups.map(g=>
      ShiraHtml.html`<label class="srd-group"><input type="checkbox" data-srd-group="${g.id}" checked><span class="srd-group-main"><b>${g.title}</b>${g.rows.map(r=> ShiraHtml.html`<span class="srd-row">${r}</span>`)}</span></label>`
    )}`;
    list.querySelectorAll('[data-srd-group]').forEach(cb=>{
      cb.addEventListener('change', ()=>{
        if(!srdState) return;
        if(cb.checked) srdState.chosen.add(cb.dataset.srdGroup);
        else srdState.chosen.delete(cb.dataset.srdGroup);
      });
    });
  }
  openModal(modal, null);
}
function srdApply(){
  const st = srdState;
  const modal = srdModalEl();
  if(!st){ if(modal) closeModal(modal); return; }
  const b = findBlock(st.id);
  if(!b){ if(modal) closeModal(modal); srdState = null; return; }
  let touched = 0;
  st.groups.forEach(g=>{
    if(!st.chosen.has(g.id)) return;
    if(g.props){
      Object.keys(g.props).forEach(k=>{
        if(String(b.props[k] == null ? '' : b.props[k]).trim() !== String(g.props[k]).trim()) touched++;
        b.props[k] = g.props[k];
      });
    }
    if(g.text){
      const add = String(g.text).trim();
      if(add && (b.text || '').indexOf(add) === -1){
        b.text = (b.text ? b.text.replace(/\s+$/, '') + '\n\n' : '') + add;
        touched++;
      }
    }
  });
  save();
  if(currentTab === 'chars' || currentTab === 'monsters') render();
  else renderBlockOnly(b.id);
  if(modal) closeModal(modal);
  srdState = null;
  toast(touched ? 'Данные из SRD подставлены' : 'Уже было заполнено');
}
(function srdBind(){
  const modal = srdModalEl();
  if(!modal) return;
  const close = ()=>{ closeModal(modal); srdState = null; };
  const byClose = document.getElementById('srdClose');
  if(byClose) byClose.addEventListener('click', close);
  const byCancel = document.getElementById('srdCancel');
  if(byCancel) byCancel.addEventListener('click', close);
  const byApply = document.getElementById('srdApply');
  if(byApply) byApply.addEventListener('click', srdApply);
  modal.addEventListener('click', e=>{ if(e.target === modal) close(); });
})();
document.addEventListener('change', e=>{
  const el = e && e.target;
  if(!el || !el.matches || !el.matches('input.v[data-prop-key]')) return;
  const key = acNorm(el.dataset.propKey || '');
  const b = findBlock(el.dataset.propId);
  if(!b) return;
  let kind = null, item = null;
  if(/^класс/.test(key)){ kind = 'class'; item = srdFind(SRD.classes, el.value); }
  else if(/^(раса|вид)/.test(key)){ kind = 'species'; item = srdFind(SRD.species, el.value); }
  else if(/^(предыстор|бэкграунд|background)/.test(key)){ kind = 'background'; item = srdFind(SRD.backgrounds, el.value); }
  if(item) srdShow(b, kind, item);
});

/* Плашка свойства целиком ставит курсор в своё поле (в т.ч. если кликнули по подписи) */
document.addEventListener('click', e=>{
  const el = e && e.target;
  const prop = el && el.closest ? el.closest('.prop') : null;
  if(!prop) return;
  const input = prop.querySelector('input.v');
  if(input && document.activeElement !== input) input.focus();
});

/* Клик мимо списка закрывает подсказки раньше, чем сработает соседнее поле */
document.addEventListener('mousedown', e=>{
  if(!acState.input) return;
  const t = e && e.target;
  if(!t) return;
  if(acEl && acEl.contains(t)) return;
  if(t === acState.input) return;
  acClose();
}, true);

/* Поля свойств пересоздаются при каждом рендере — цепляем подсказки по фокусу */
document.addEventListener('focusin', e=>{
  const el = e && e.target;
  if(!el || !el.matches || !el.matches('input.v[data-prop-key]')) return;
  const key = el.dataset ? el.dataset.propKey : '';
  acAttach(el, ()=> acPropItems(key));
});

Object.assign(window, {
  SRD, SRD_AB, srdMod, srdSigned, srdFind, srdBgNames, ensureBgProp, srdPlanFor, srdModalEl, srdShow, srdApply
});
export { SRD, SRD_AB, srdMod, srdSigned, srdFind, srdBgNames, ensureBgProp, srdPlanFor, srdState, srdModalEl, srdShow, srdApply };
