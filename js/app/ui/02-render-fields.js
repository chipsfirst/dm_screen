import { ShiraHtml } from '../core/00-html.js';
/* ═══ HTML-хелперы полей и заметок карточек ═══ */
function escapeHtml(s){ return ShiraHtml.esc(s); }
function autoTextareaStyle(text){
  const lines = String(text || '').split('\n');
  const est = lines.reduce((n, line)=> n + Math.max(1, Math.ceil(line.length / 70)), 0);
  const h = Math.max(72, Math.min(460, est * 21 + 14));
  return `min-height:${h}px; height:${h}px`;
}
function firstVal(){
  for(let i=0;i<arguments.length;i++){
    const v=arguments[i];
    if(v!=null && String(v).trim()!=='') return String(v);
  }
  return '';
}
function propKeyOf(b, cands){
  const p=b.props||{};
  for(const k of cands){ if(Object.prototype.hasOwnProperty.call(p,k)) return k; }
  return cands[0]||'';
}
function propInputKey(b, key, cls, label, style, placeholder){
  const p=b.props||{};
  const val=p[key];
  return `<input class="sv-in v ${cls||''}" type="text" data-prop-key="${escapeHtml(key)}" data-prop-id="${b.id}" value="${escapeHtml(String(val==null?'':val))}" aria-label="${escapeHtml(label||key)}" title="${escapeHtml(label||key)}" spellcheck="false"${style?` style="${escapeHtml(style)}"`:''}${placeholder?` placeholder="${escapeHtml(placeholder)}"`:''}>`;
}
function propInline(b, cands, cls, label){
  return propInputKey(b, propKeyOf(b, cands), cls, label);
}
function sheetTextHtml(text){
  const raw=String(text||'').trim();
  if(!raw) return '';
  const lines=raw.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  return `<div class="sheet-notes">`+lines.map(line=>{
    if(line==='—'||line==='-'||line==='---') return '<div class="sn-hr"></div>';
    const m=line.match(/^([^:]{2,28}):\s*(.+)$/);
    if(m) return `<div class="sn-line"><b>${escapeHtml(m[1])}:</b> ${escapeHtml(m[2])}</div>`;
    return `<div class="sn-line">${escapeHtml(line)}</div>`;
  }).join('')+`</div>`;
}

export { escapeHtml, autoTextareaStyle, firstVal, propKeyOf, propInputKey, propInline, sheetTextHtml };
