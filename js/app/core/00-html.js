/* ═══ Единое экранирование HTML ═══ */
(function(){
  const MAP = { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' };
  function esc(value){
    return String(value == null ? '' : value).replace(/[&<>"']/g, c => MAP[c]);
  }
  class SafeHtml {
    constructor(value){ this.value = String(value); }
    toString(){ return this.value; }
  }
  function raw(value){ return value instanceof SafeHtml ? value : new SafeHtml(value == null ? '' : value); }
  function html(strings, ...values){
    let out = strings[0];
    values.forEach((v, i) => {
      if(v instanceof SafeHtml) out += v.value;
      else if(Array.isArray(v)) out += v.map(x => x instanceof SafeHtml ? x.value : esc(x)).join('');
      else out += esc(v);
      out += strings[i + 1];
    });
    return new SafeHtml(out);
  }
  function attrs(obj){
    return Object.keys(obj || {}).map(k => {
      const v = obj[k];
      if(v == null || v === false) return '';
      return ' ' + k + '="' + esc(v === true ? '' : v) + '"';
    }).join('');
  }
  window.ShiraHtml = { esc, attrs, html, raw, SafeHtml };
})();

export const ShiraHtml = window.ShiraHtml;
