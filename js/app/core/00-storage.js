/* ═══ Единая безопасная обёртка над localStorage ═══ */
(function(){
  function read(key){
    try{ return localStorage.getItem(key); }
    catch(e){ return null; }
  }
  function write(key, value){
    try{ localStorage.setItem(key, String(value)); return true; }
    catch(e){ return false; }
  }
  function text(key, fallback){
    const value = read(key);
    return value == null ? (fallback == null ? '' : fallback) : value;
  }
  function json(key, fallback){
    const raw = read(key);
    if(raw == null || raw === '') return fallback;
    try{ return JSON.parse(raw); }
    catch(e){ return fallback; }
  }
  function setJson(key, value){
    try{ return write(key, JSON.stringify(value)); }
    catch(e){ return false; }
  }
  function remove(key){
    try{ localStorage.removeItem(key); return true; }
    catch(e){ return false; }
  }
  function has(key){
    return read(key) != null;
  }
  window.ShiraStore = { text, setText:write, json, setJson, remove, has };
})();

export const ShiraStore = window.ShiraStore;
