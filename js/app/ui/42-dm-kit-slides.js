import { ShiraStore } from '../core/00-storage.js';
import { ShiraHtml } from '../core/00-html.js';
/* ═══ Инструменты мастера: слайды экрана игроков ═══ */
function readSlideJson(key, def){
  try{ const raw = ShiraStore.text(key); return raw ? JSON.parse(raw) : def; }catch(e){ return def; }
}
function writeSlideJson(key, val){ try{ ShiraStore.setText(key, JSON.stringify(val)); }catch(e){} }

const SLIDE_KEY = 'shirma_player_slide_v1';
const SLIDE_LABEL = { battle:'Бой', map:'Карта', handout:'Хендаут', timer:'Таймер' };
function getSlideState(){
  const d = readSlideJson(SLIDE_KEY, null);
  const slide = d && SLIDE_LABEL[d.slide] ? d.slide : 'battle';
  const h = d && d.handout && typeof d.handout === 'object' ? d.handout : null;
  return { slide, handout: h ? { title:String(h.title || '').slice(0, 80), text:String(h.text || '').slice(0, 4000) } : { title:'Записка', text:'' } };
}
function saveSlideState(st){ writeSlideJson(SLIDE_KEY, st); }
function timerSnapshot(){
  try{ if(window.ShiraTimer && typeof window.ShiraTimer.get === 'function') return window.ShiraTimer.get(); }catch(e){}
  return { text:'--:--', label:'Таймер', running:false, mode:'down' };
}
let playerMapBgSrc = '', playerMapBgOut = '';
function compressPlayerMapBg(src){
  try{
    const MAX_BYTES = 1200000;
    const done = (out) => {
      playerMapBgSrc = src;
      playerMapBgOut = out || '';
      try{ if(typeof window.publishPlayerScreen === 'function') window.publishPlayerScreen(); }catch(e){}
    };
    const img = new Image();
    img.onload = () => {
      try{
        const MAX = 1600;
        let w = img.naturalWidth || 800, h = img.naturalHeight || 600;
        const scale = Math.min(1, MAX / Math.max(w, h, 1));
        w = Math.max(1, Math.round(w * scale)); h = Math.max(1, Math.round(h * scale));
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        let out = '';
        try{ out = cv.toDataURL('image/jpeg', 0.78); }catch(e){ out = ''; }
        if(!out || out.length > MAX_BYTES){
          try{ const w2 = cv.toDataURL('image/webp', 0.72); if(w2 && w2.length < (out ? out.length : Infinity)) out = w2; }catch(e){}
        }
        done(out);
      }catch(e){ done(''); }
    };
    img.onerror = () => done('');
    img.src = src;
  }catch(e){ playerMapBgSrc = src; playerMapBgOut = ''; }
}
function mapSnapshotForPlayers(){
  const showHp = ShiraStore.text('shirma_player_enemy_hp') === '1';
  let m = null;
  try{ m = (typeof curMap === 'function') ? curMap() : null; }catch(e){}
  if(!m) return null;
  if(m.bgKey && !(window.mediaCache && window.mediaCache[m.bgKey]) && typeof window.mediaEnsure === 'function'){
    window.mediaEnsure(m.bgKey).then(v => { if(v && typeof window.publishPlayerScreen === 'function') window.publishPlayerScreen(); });
  }
  const rawBg = (m.bgKey && window.mediaCache && window.mediaCache[m.bgKey]) || m.bg || '';
  let bg = typeof rawBg === 'string' ? rawBg : '';
  if(bg.length > 1200000 && /^data:image\//i.test(bg)){
    if(playerMapBgSrc === bg){
      if(playerMapBgOut) bg = playerMapBgOut;
    } else {
      compressPlayerMapBg(bg);
    }
  }
  return {
    name: String(m.name || 'Карта').slice(0, 60),
    bg, w: Math.max(100, +m.baseW || 800), h: Math.max(100, +m.baseH || 600),
    shape: m.shape === 'square' ? 'square' : 'hex',
    cellOffX: +m.cellOffX || 0, cellOffY: +m.cellOffY || 0,
    gridOn: !!window.mapGridOn,
    feet: Math.max(1, +m.feetPerCell || 5),
    cell: Math.max(8, +((typeof window.mapCellPx === 'function' ? window.mapCellPx(m) : m.cellPx) || 36)),
    markers: (m.markers || []).filter(k => k && !k.hidden).map(k => ({
      id:String(k.id || ''), x:+k.x || 0, y:+k.y || 0, label:String(k.label || '').slice(0, 40),
      kind:(k.kind === 'pc' || k.kind === 'mob') ? k.kind : 'marker',
      color:k.color || '#7fb3e6', size:(+k.size === 2 ? 2 : 1),
      ...(k.kind === 'mob' && !showHp ? {} : {hp:k.hp != null ? +k.hp : null, hpMax:k.hpMax != null ? +k.hpMax : null}),
      conds:Array.isArray(k.conds) ? k.conds.slice(0, 4) : []
    })),
    zones: (m.zones || []).map(z => ({ type:z.type, x:+z.x || 0, y:+z.y || 0, r:+z.r || 60, rot:+z.rot || 0, color:z.color || '#c0564f', feet:+z.feet || 0 })),
    fogOn: !!m.fogOn,
    fogSoft: !!m.fogSoft,
    fog: (m.fog || []).map(s => ({ mode:s.mode === 'reveal' ? 'reveal' : 'hide', type:s.type === 'fill' ? 'fill' : 'stroke', width:+s.width || 60, pts:(s.pts || []).map(p => [+p[0], +p[1]]) })),
    draw: (m.draw || []).map(s => {
      const base = { color:s.color || '#c9a227', width:+s.width || 2, wall:!!s.wall, rot:+s.rot || 0 };
      if(s.type === 'rect' || s.type === 'ellipse' || s.type === 'corridor'){
        return Object.assign(base, { type:s.type, x:+s.x || 0, y:+s.y || 0, w:Math.max(1, +s.w || 1), h:Math.max(1, +s.h || 1), fill:s.fill || '' });
      }
      if(s.type === 'cpath') return Object.assign(base, { type:'cpath', w:Math.max(2, +s.w || 20), pts:(s.pts || []).map(p => [+p[0], +p[1]]) });
      if(s.type === 'poly') return Object.assign(base, { type:'poly', pts:(s.pts || []).map(p => [+p[0], +p[1]]) });
      return Object.assign(base, { type:'path', pts:(s.pts || []).map(p => [+p[0], +p[1]]) });
    }),
    props: (m.props || []).map(pr => ({ id:String(pr.id || ''), file:String(pr.file || ''), x:+pr.x || 0, y:+pr.y || 0, w:+pr.w || 1, rot:+pr.rot || 0, flip:!!pr.flip }))
  };
}
function playerExtra(){
  const st = getSlideState();
  const out = { slide:st.slide, slideLabel:SLIDE_LABEL[st.slide] };
  if(st.slide === 'map') out.map = mapSnapshotForPlayers();
  if(st.slide === 'handout') out.handout = st.handout;
  if(st.slide === 'timer') out.timer = timerSnapshot();
  return out;
}
function publishSlides(){
  try{ if(typeof window.publishPlayerScreen === 'function') window.publishPlayerScreen(); }catch(e){}
}
function setSlide(slide, handout){
  if(!SLIDE_LABEL[slide]) slide = 'battle';
  const st = getSlideState();
  st.slide = slide;
  if(handout && typeof handout === 'object'){
    st.handout = { title:String(handout.title || '').slice(0, 80), text:String(handout.text || '').slice(0, 4000) };
  }
  saveSlideState(st);
  publishSlides();
  return st;
}
let slideModal = null;
const SLIDE_DESC = {
  battle: 'Раунд, хиты, статусы и события',
  map: 'Карта с токенами, зонами и туманом',
  handout: 'Записка или письмо крупным шрифтом',
  timer: 'Обратный отсчёт или секундомер'
};
function ensureSlideModal(){
  if(slideModal && document.body.contains(slideModal)) return slideModal;
  const m = document.createElement('div');
  m.className = 'modal';
  m.hidden = true;
  m.innerHTML = `<div class="modal-box modal-md pss-box" role="dialog" aria-modal="true" aria-label="Экран игроков">
    <div class="modal-head"><strong>Экран игроков</strong><button type="button" class="modal-close" data-pss-close="1" aria-label="Закрыть">✕</button></div>
    <div class="pss-body">
      <div class="pss-lead">Что показывать игрокам</div>
      <label class="pss-opt"><input type="checkbox" id="pssShowEnemyHp"> Показывать ХП противников на экране игроков</label>
      <div class="pss-slides" role="group" aria-label="Слайд">
        ${Object.keys(SLIDE_LABEL).map(k => `<button type="button" data-pss-slide="${k}"><b>${SLIDE_LABEL[k]}</b><small>${SLIDE_DESC[k]}</small></button>`).join('')}
      </div>
      <div class="pss-handout" id="pssHandoutBox">
        <label>Заголовок <input type="text" id="pssHandoutTitle" maxlength="80" placeholder="Письмо, записка, надпись…"></label>
        <label>Текст <textarea id="pssHandoutText" rows="5" maxlength="4000" placeholder="Текст, который увидят игроки"></textarea></label>
        <label>Взять из заметки <select id="pssHandoutFrom"><option value="">— выбрать заметку —</option></select></label>
      </div>
      <div class="pss-hint hint" id="pssHint"></div>
    </div>
    <div class="pss-foot">
      <button type="button" data-pss-open="1" title="Открыть или показать окно игроков, не закрывая выбор слайда">Открыть окно игроков</button>
      <button type="button" class="btn-primary" data-pss-apply="1" title="Открыть окно игроков и отправить выбранный слайд">Показать игрокам</button>
    </div>
  </div>`;
  document.body.appendChild(m);
  const sync = () => {
    const st = getSlideState();
    m.querySelectorAll('[data-pss-slide]').forEach(b => {
      const on = b.dataset.pssSlide === st.slide;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const enemyCb = m.querySelector('#pssShowEnemyHp');
    if(enemyCb) enemyCb.checked = ShiraStore.text('shirma_player_enemy_hp', '0') === '1';
    const box = m.querySelector('#pssHandoutBox');
    if(box) box.hidden = st.slide !== 'handout';
    const hint = m.querySelector('#pssHint');
    if(hint){
      hint.textContent = st.slide === 'battle' ? 'Игроки видят состав боя, раунд и последние события.'
        : st.slide === 'map' ? 'Игроки видят текущую карту с токенами, зонами и туманом.'
        : st.slide === 'handout' ? 'Игроки видят текст хендаута крупным шрифтом.'
        : 'Игроки видят таймер.';
    }
  };
  const saveHandoutFields = () => {
    const title = document.getElementById('pssHandoutTitle');
    const text = document.getElementById('pssHandoutText');
    return { title:(title && title.value.trim()) || 'Записка', text:(text && text.value) || '' };
  };
  function saveHandoutFieldsForOpen(){
    const st = getSlideState();
    if(st.slide === 'handout'){
      const h = saveHandoutFields();
      if(h.text.trim()) setSlide('handout', h);
    }
  }
  m.addEventListener('click', e => {
    if(e.target === m){ closeModal(m); return; }
    const t = e.target;
    if(!t || !t.closest) return;
    if(t.closest('[data-pss-close]')){ closeModal(m); return; }
    const slideBtn = t.closest('[data-pss-slide]');
    if(slideBtn){
      const slide = slideBtn.dataset.pssSlide;
      if(slide === 'handout'){
        const h = saveHandoutFields();
        setSlide('handout', h);
      } else setSlide(slide);
      sync();
      return;
    }
    if(t.closest('[data-pss-apply]')){
      const st = getSlideState();
      if(st.slide === 'handout'){
        const h = saveHandoutFields();
        if(!h.text.trim()){ toast('Введите текст хендаута'); return; }
        setSlide('handout', h);
      } else publishSlides();
      if(typeof window.openPlayerScreen === 'function') window.openPlayerScreen();
      closeModal(m);
      toast('Слайд «' + SLIDE_LABEL[getSlideState().slide] + '» показан игрокам');
      return;
    }
    if(t.closest('[data-pss-open]')){
      saveHandoutFieldsForOpen();
      publishSlides();
      if(typeof window.openPlayerScreen === 'function') window.openPlayerScreen();
      closeModal(m);
      toast('Экран игроков открыт');
    }
  });
  m.addEventListener('change', e => {
    const sel = e.target;
    if(sel && sel.id === 'pssShowEnemyHp'){
      ShiraStore.setText('shirma_player_enemy_hp', sel.checked ? '1' : '0');
      try{ if(typeof window.publishPlayerScreen === 'function') window.publishPlayerScreen(); }catch(err){}
      return;
    }
    if(!sel || sel.id !== 'pssHandoutFrom') return;
    const b = Array.isArray(blocks) ? blocks.find(x => x && x.id === sel.value) : null;
    if(!b) return;
    const title = document.getElementById('pssHandoutTitle');
    const text = document.getElementById('pssHandoutText');
    if(title) title.value = b.title || 'Записка';
    if(text) text.value = String(b.text || '').replace(/<[^>]+>/g, '').slice(0, 4000);
  });
  slideModal = m;
  slideModal.__sync = sync;
  return m;
}
function openSlidePanel(){
  const m = ensureSlideModal();
  const st = getSlideState();
  const title = document.getElementById('pssHandoutTitle');
  const text = document.getElementById('pssHandoutText');
  if(title) title.value = st.handout.title || '';
  if(text) text.value = st.handout.text || '';
  const sel = document.getElementById('pssHandoutFrom');
  if(sel){
    const notes = (Array.isArray(blocks) ? blocks : []).filter(b => b && b.type === 'note');
    sel.innerHTML = '<option value="">— выбрать заметку —</option>' + notes.map(b => `<option value="${ShiraHtml.esc(b.id)}">${ShiraHtml.esc(b.title || 'Заметка')}</option>`).join('');
    sel.value = '';
  }
  if(m.__sync) m.__sync();
  openModal(m, document.activeElement);
}

window.ShiraSlides = { getSlideState, saveSlideState, timerSnapshot, mapSnapshotForPlayers, playerExtra, publishSlides, setSlide, openSlidePanel };

export { getSlideState, saveSlideState, timerSnapshot, compressPlayerMapBg, mapSnapshotForPlayers, playerExtra, publishSlides, setSlide, ensureSlideModal, openSlidePanel };
