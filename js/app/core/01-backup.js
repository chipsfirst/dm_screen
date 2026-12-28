/* Авторезервные копии: подпись данных, время и хранилище IndexedDB. */
const BACKUP_DB = 'shirma_autobackups_v1';
const BACKUP_STORE = 'backups';
const BACKUP_KEY = 'list';
let backupDBPromise = null;

function openBackupDB(){
  if(backupDBPromise) return backupDBPromise;
  backupDBPromise = new Promise((resolve)=>{
    let done = false;
    const finish = (db)=>{ if(done) return; done = true; resolve(db || null); };
    try{
      if(typeof indexedDB === 'undefined'){ finish(null); return; }
      const req = indexedDB.open(BACKUP_DB, 1);
      req.onupgradeneeded = ()=>{
        const db = req.result;
        if(!db.objectStoreNames.contains(BACKUP_STORE)) db.createObjectStore(BACKUP_STORE);
      };
      req.onsuccess = ()=> finish(req.result);
      req.onerror = ()=> finish(null);
      req.onblocked = ()=> finish(null);
    }catch(e){ finish(null); }
  });
  return backupDBPromise;
}
function readBackupList(){
  return openBackupDB().then(db => new Promise(resolve=>{
    if(!db){ resolve([]); return; }
    try{
      const tx = db.transaction(BACKUP_STORE, 'readonly');
      const req = tx.objectStore(BACKUP_STORE).get(BACKUP_KEY);
      let done = false;
      const finish = (v)=>{ if(done) return; done = true; resolve(Array.isArray(v) ? v : []); };
      req.onsuccess = ()=> finish(req.result);
      req.onerror = ()=> finish([]);
      tx.onerror = ()=> finish([]);
      tx.onabort = ()=> finish([]);
    }catch(e){ resolve([]); }
  })).catch(()=> []);
}
function writeBackupList(list){
  return openBackupDB().then(db => new Promise(resolve=>{
    if(!db){ resolve(false); return; }
    try{
      const tx = db.transaction(BACKUP_STORE, 'readwrite');
      tx.objectStore(BACKUP_STORE).put(Array.isArray(list) ? list : [], BACKUP_KEY);
      tx.oncomplete = ()=> resolve(true);
      tx.onerror = ()=> resolve(false);
      tx.onabort = ()=> resolve(false);
    }catch(e){ resolve(false); }
  })).catch(()=> false);
}

function autoBackupSig(data){
  try{
    const s = JSON.stringify(data);
    let h = 2166136261;
    for(let i = 0; i < s.length; i++){
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return s.length + ':' + (h >>> 0);
  }catch(e){ return '0:0'; }
}
function autoBackupWhen(ts){
  const d = new Date(ts || Date.now());
  const two = n => String(n).padStart(2, '0');
  return two(d.getDate()) + '.' + two(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + two(d.getHours()) + ':' + two(d.getMinutes());
}

export { autoBackupSig, autoBackupWhen, readBackupList, writeBackupList, BACKUP_DB, BACKUP_STORE, BACKUP_KEY };
