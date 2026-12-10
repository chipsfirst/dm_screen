import { ShiraHtml } from '../core/00-html.js';
import { ShiraStore } from '../core/00-storage.js';
import { debounce } from '../core/01-state.js';

/* Магазин: каталог, фильтры и сохранение состояния. */
/* ═══ Shop ═══ */
const SHOP = (window.SHOP || []).concat(window.SHOP_CATALOG || []);
const shopModal = document.getElementById('shopModal');
const shopSearch = document.getElementById('shopSearch');
const shopCat = document.getElementById('shopCat');
const shopResults = document.getElementById('shopResults');

function shopCats(){
  const seen=[];
  SHOP.forEach(i=>{ if(!seen.includes(i.c)) seen.push(i.c); });
  return seen;
}
function renderShop(){
  const q = normalizeLib(shopSearch.value);
  const cat = shopCat.value;
  let list = SHOP.filter(i=>{
    if(cat!=='all' && i.c!==cat) return false;
    if(q && !normalizeLib(i.n+' '+i.c+' '+(i.g||'')+' '+(i.d||'')).includes(q)) return false;
    return true;
  });
  if(!list.length){ shopResults.innerHTML='<div class="lib-empty">Ничего не найдено.</div>'; return; }
  const limit=120;
  let html = list.slice(0,limit).map((i, idx)=>{
    const meta = [i.c, i.g, i.d, i.w ? i.w+' фнт' : ''].filter(Boolean).join(' · ');
    const alt = i.vc||i.ve ? `<span class="shop-alt" title="дешёвая / дорогая цена">${escapeHtml(i.vc||'—')} / ${escapeHtml(i.ve||'—')}</span>` : '';
    const rare = i.l ? '<span class="shop-rare" title="ограниченный запас">редко</span>' : '';
    return `
    <div class="lib-row"><span class="lib-kind k-item">${escapeHtml(i.c.split(' ')[0])}</span>
      <div class="lib-main">
        <div class="lib-title">${escapeHtml(i.n)}${rare}</div>
        <div class="lib-meta">${escapeHtml(meta)}</div>
      </div>
      <span class="shop-price"><b>${escapeHtml(i.v)}</b>${alt}</span>
      <span class="lib-add" data-shop-add="${idx}" title="Добавить на ширму" aria-label="Добавить на ширму">＋</span>
    </div>`;
  }).join('');
  if(list.length>limit) html += `<div class="lib-empty">…ещё ${list.length-limit} — уточните запрос.</div>`;
  shopResults.innerHTML = html;
  shopResults.querySelectorAll('[data-shop-add]').forEach(el=>{
    el.addEventListener('click', e=>{
      e.stopPropagation();
      const it = list[+el.dataset.shopAdd];
      if(!it) return;
      addItemBlock({ n: it.n, t: it.c, v: it.v, w: it.w, d: it.d });
      toast('Предмет добавлен на ширму');
    });
  });
}
function fillShopCats(){
  const cats=shopCats();
  const prev=shopCat.value;
  shopCat.innerHTML = ShiraHtml.html`<option value="all">Все категории</option>${cats.map(c=>ShiraHtml.html`<option value="${c}">${c}</option>`)}`;
  if(prev && Array.from(shopCat.options).some(o=>o.value===prev)) shopCat.value=prev;
}
document.getElementById('btnShop').addEventListener('click', ()=>{
  shopSearch.value=''; shopCat.value='all';
  fillShopCats();
  openModal(shopModal, document.getElementById('btnShop')); renderShop();
  // догружаем WoW и обновляем категории/список, если модалка ещё открыта
  ensureWow().then(()=>{
    if(shopModal.hidden) return;
    fillShopCats(); renderShop();
  }).catch(()=>{});
});
document.getElementById('shopClose').addEventListener('click', ()=> closeModal(shopModal));
shopModal.addEventListener('click', e=>{ if(e.target===shopModal) closeModal(shopModal); });
const shopSearchDebounced = debounce(renderShop, 180);
shopSearch.addEventListener('input', ()=> shopSearchDebounced());
shopCat.addEventListener('change', renderShop);
const SHOP_FILTER_KEY = 'shirma_shop_filter_v1';
function saveShopFilter(){
  try{ ShiraStore.setText(SHOP_FILTER_KEY, JSON.stringify({ q: shopSearch.value, cat: shopCat.value })); }catch(err){}
}
document.addEventListener('input', e=>{ if(e.target===shopSearch) saveShopFilter(); });
document.addEventListener('change', e=>{ if(e.target===shopCat) saveShopFilter(); });
setTimeout(()=>{
  try{
    const f = JSON.parse(ShiraStore.text(SHOP_FILTER_KEY)||'null');
    if(!f) return;
    if(f.q) shopSearch.value = f.q;
    if(f.cat && Array.from(shopCat.options).some(o=>o.value===f.cat)) shopCat.value = f.cat;
    if(f.q || f.cat) renderShop();
  }catch(err){}
}, 600);

Object.assign(window, {
  SHOP, shopModal, shopSearch, shopCat, shopResults
});
export {};
