import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

class MemoryStorage {
  constructor(){ this.map = new Map(); this.failWrites = false; }
  getItem(key){ return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value){
    if(this.failWrites) throw new Error('quota');
    this.map.set(key, String(value));
  }
  removeItem(key){ this.map.delete(key); }
}

const storage = new MemoryStorage();
const context = { window:{}, localStorage:storage, console };
vm.createContext(context);
vm.runInContext(fs.readFileSync('js/app/core/00-storage.js', 'utf8').replace(/^export .*$/gm, ''), context);
const store = context.window.ShiraStore;

assert.equal(store.text('missing', 'fallback'), 'fallback');
assert.equal(store.setText('name', 'Shirma'), true);
assert.equal(store.text('name', 'fallback'), 'Shirma');
assert.equal(store.has('name'), true);

assert.equal(store.setJson('settings', { theme:'nord', n:2 }), true);
assert.deepEqual(JSON.parse(JSON.stringify(store.json('settings', null))), { theme:'nord', n:2 });
storage.setItem('broken', '{');
assert.deepEqual(JSON.parse(JSON.stringify(store.json('broken', { safe:true }))), { safe:true });

assert.equal(store.remove('name'), true);
assert.equal(store.has('name'), false);
assert.equal(store.text('name', 'empty'), 'empty');

storage.failWrites = true;
assert.equal(store.setText('blocked', 'x'), false);
assert.equal(store.setJson('blocked', { x:1 }), false);

console.log('OK: ShiraStore — чтение, запись, JSON, битые данные и переполнение');
