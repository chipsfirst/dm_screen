/* Точки расширения сессий: разрывают циклы между хранилищем,
   списком, историей и внешними панелями. */
const hooks = Object.create(null);

export function setSessionHooks(next){
  if(!next || typeof next !== 'object') return;
  Object.keys(next).forEach(k=>{ if(typeof next[k] === 'function') hooks[k] = next[k]; });
}

export function callSessionHook(name, ...args){
  const fn = hooks[name];
  if(typeof fn !== 'function') return undefined;
  try{ return fn(...args); }catch(e){ return undefined; }
}
