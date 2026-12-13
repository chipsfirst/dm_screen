/* Импорт статблока из текста: разбор и добавление на ширму/карту. */
import { ShiraStore } from '../core/00-storage.js';

const CUSTOM_KEY = 'shirma_custom_bestiary_v1';
const CUSTOM_ID_BASE = 1000000;

const ABBR_RU = { 'СИЛ':'СИЛ', 'ЛОВ':'ЛОВ', 'ТЕЛ':'ТЕЛ', 'ИНТ':'ИНТ', 'МДР':'МДР', 'ХАР':'ХАР' };
const ABBR_EN = { STR:'СИЛ', DEX:'ЛОВ', CON:'ТЕЛ', INT:'ИНТ', WIS:'МДР', CHA:'ХАР' };
const ABBR_KEY = { 'СИЛ':'Str', 'ЛОВ':'Dex', 'ТЕЛ':'Con', 'ИНТ':'Int', 'МДР':'Wis', 'ХАР':'Cha' };

let statHooks = { addBlock:null, addToken:null };

export function initStatImport(next){
  if(next && typeof next === 'object'){
    if(typeof next.addBlock === 'function') statHooks.addBlock = next.addBlock;
    if(typeof next.addToken === 'function') statHooks.addToken = next.addToken;
  }
}

function cleanLine(s){
  return String(s == null ? '' : s)
    .replace(/\u00a0/g, ' ')
    .replace(/\*\*/g, '')
    .replace(/[−–—]/g, '-')
    .trim();
}

function grab(text, re){
  const m = text.match(re);
  return m ? cleanLine(m[1]) : '';
}

function modOf(v){
  const n = Number(v);
  if(!Number.isFinite(n)) return 0;
  return Math.floor((n - 10) / 2);
}

function signed(n){
  return (n >= 0 ? '+' : '') + n;
}

function parseAbilities(text){
  const found = new Map();
  const re = /(СИЛ|ЛОВ|ТЕЛ|ИНТ|МДР|ХАР|STR|DEX|CON|INT|WIS|CHA)\s*[:\-]?\s*(\d{1,2})\b(?:\s*\(([+-]?\d+)\))?/gi;
  let m;
  while((m = re.exec(text))){
    const raw = m[1].toUpperCase();
    const key = ABBR_RU[raw] || ABBR_RU[ABBR_EN[raw]];
    if(!key) continue;
    const v = Number(m[2]);
    if(!Number.isFinite(v) || v < 1 || v > 30) continue;
    found.set(key, v);
  }
  const order = ['СИЛ','ЛОВ','ТЕЛ','ИНТ','МДР','ХАР'];
  if(order.every(k => found.has(k))) return order.map(k => found.get(k));
  const table = text.match(/\b(\d{1,2})\s*\(([+-]\d+)\)\s+\b(\d{1,2})\s*\(([+-]\d+)\)\s+\b(\d{1,2})\s*\(([+-]\d+)\)\s+\b(\d{1,2})\s*\(([+-]\d+)\)\s+\b(\d{1,2})\s*\(([+-]\d+)\)\s+\b(\d{1,2})\s*\(([+-]\d+)\)/);
  if(table) return [1,3,5,7,9,11].map(i => Number(table[i]));
  return null;
}

function sectionText(lines, startRe, stopRe){
  const start = lines.findIndex(l => startRe.test(l));
  if(start < 0) return '';
  const out = [];
  for(let i = start + 1; i < lines.length; i++){
    if(stopRe.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out.join('\n').trim();
}

function parseActs(lines){
  const acts = [];
  const add = (chunk, tag) => {
    const text = cleanLine(chunk).replace(/\s+/g, ' ');
    if(!text || text.length < 3) return;
    acts.push({ tag, text });
  };
  const splitChunks = (block) => String(block || '')
    .split(/\n\s*\n/)
    .map(x => x.trim())
    .filter(Boolean);

  const traits = sectionText(lines, /^(Особенности|Свойства|Traits)\b/i, /^(Действия|Actions|Бонусные|Реакции|Легендарные|Описание|Снаряжение|Bonus|Reactions|Legendary)\b/i);
  const traitChunks = splitChunks(traits);
  if(!traitChunks.length){
    const stop = lines.findIndex(l => /^(Действия|Actions)\s*$/i.test(l));
    const limit = stop < 0 ? lines.length : stop;
    const skip = /^(Тактика|Владения|Их называют|Описание|Снаряжение|Повадки|Тень|Он может|Она может|Заклинания)\b/i;
    let buf = [];
    const chunks = [];
    for(let i=0;i<limit;i++){
      if(lines[i]) buf.push(lines[i]);
      else if(buf.length){ chunks.push(buf.join(' ')); buf = []; }
    }
    if(buf.length) chunks.push(buf.join(' '));
    chunks.forEach(c => {
      if(skip.test(c)) return;
      const m = c.match(/^([A-ZА-ЯЁ][^.:]{2,60})\.\s+(.{15,})$/);
      if(m) traitChunks.push(c);
    });
  }
  traitChunks.forEach(c => add(c, 'Черты'));

  const actions = sectionText(lines, /^(Действия|Actions)\s*$/i, /^(Бонусные действия|Реакции|Легендарные действия|Мифические действия|Описание|Снаряжение|Bonus Actions|Reactions|Legendary Actions|Mythic Actions)\b/i);
  splitChunks(actions).forEach(c => add(c, 'Действия'));

  const bonus = sectionText(lines, /^(Бонусные действия|Bonus Actions)\s*$/i, /^(Реакции|Легендарные|Мифические|Описание|Reactions|Legendary|Mythic)\b/i);
  splitChunks(bonus).forEach(c => add(c, 'Бонус'));

  const reactions = sectionText(lines, /^(Реакции|Reactions)\s*$/i, /^(Легендарные|Мифические|Описание|Legendary|Mythic)\b/i);
  splitChunks(reactions).forEach(c => add(c, 'Реакция'));

  return acts;
}

export function parseStatblock(raw){
  const source = String(raw == null ? '' : raw);
  const normalized = source.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  const lines = normalized.split('\n').map(cleanLine);
  const nonEmpty = lines.filter(Boolean);
  if(!nonEmpty.length) throw new Error('Вставьте текст статблока');

  const name = nonEmpty[0].replace(/^#+\s*/, '').slice(0, 120);
  if(name.length < 2) throw new Error('Не удалось определить имя монстра');

  const text = lines.join('\n');
  const ac = grab(text, /(?:Класс доспеха|КД|AC)\s*[:\s]*(\d+)/i);
  const hp = grab(text, /(?:Хиты|ХП|Hit Points|HP)\s*[:\s]*([0-9]+)/i);
  const sp = grab(text, /(?:Скорость|Speed)\s*[:\s]*([^\n]{1,80})/i);
  const cr = grab(text, /(?:Опасность|Уровень опасности|Challenge(?: Rating)?)\s*[:\s]*([0-9/]+)/i);
  const sk = grab(text, /(?:Навыки|Skills)\s*[:\s]*([^\n]+)/i);
  const sen = grab(text, /(?:Чувства|Senses)\s*[:\s]*([^\n]+)/i);
  const lang = grab(text, /(?:Языки|Languages)\s*[:\s]*([^\n]+)/i);
  const sav = grab(text, /(?:Спасброски|Saving Throws)\s*[:\s]*([^\n]+)/i);
  const immParts = [
    grab(text, /(?:Сопротивления|Resistances)\s*[:\s]*([^\n]+)/i),
    grab(text, /(?:Иммунитеты|Immunities)\s*[:\s]*([^\n]+)/i),
    grab(text, /(?:Уязвимости|Vulnerabilities)\s*[:\s]*([^\n]+)/i)
  ].filter(Boolean);
  const imm = immParts.join('; ');

  const abilities = parseAbilities(text);
  const labels = ['СИЛ','ЛОВ','ТЕЛ','ИНТ','МДР','ХАР'];
  const values = abilities || [10,10,10,10,10,10];
  const abList = values.map((v, i) => {
    const m = modOf(v);
    return { k: ABBR_KEY[labels[i]], v, m, s: signed(m) };
  });
  const ab = ['Сил','Лов','Тел','Инт','Мдр','Хар']
    .map((label, i) => `${label} ${values[i]} (${signed(modOf(values[i]))})`)
    .join(', ');
  const init = signed(modOf(values[1]));

  if(!ac && !hp && !abilities){
    throw new Error('Не нашли КД, ХП или характеристики — проверьте формат текста');
  }

  const acts = parseActs(lines);
  const typeLine = nonEmpty.slice(1, 4).find(l => /[A-Za-zА-Яа-яЁё]/.test(l) && !/^(Класс доспеха|КД|Хиты|ХП|Скорость|AC|HP|Speed|Hit Points)\b/i.test(l));
  const type = typeLine ? typeLine.slice(0, 160) : '';

  return {
    id: 0,
    n: name,
    type,
    ac: ac || '-',
    hp: hp || '-',
    sp: sp || '-',
    cr: cr || '-',
    init,
    ab,
    ab_list: abList,
    sk, sen, lang, sav, imm,
    acts,
    custom: true
  };
}

export function loadCustomMonsters(){
  try{
    const raw = ShiraStore.text(CUSTOM_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if(!Array.isArray(list)) return [];
    return list.filter(m => m && typeof m === 'object').map((m, i) => Object.assign({}, m, {
      id: CUSTOM_ID_BASE + i,
      custom: true,
      ab_list: Array.isArray(m.ab_list) ? m.ab_list : []
    }));
  }catch(e){ return []; }
}

export function saveCustomMonsters(list){
  try{
    const out = (Array.isArray(list) ? list : []).map(m => {
      const copy = Object.assign({}, m);
      delete copy.id;
      return copy;
    });
    ShiraStore.setText(CUSTOM_KEY, JSON.stringify(out));
    return true;
  }catch(e){ return false; }
}

export function openStatImport(openModal, closeModal, modal){
  const text = document.getElementById('statImportText');
  const preview = document.getElementById('statImportPreview');
  const toShirma = document.getElementById('statImportShirma');
  const toBattle = document.getElementById('statImportBattle');
  if(!modal || !text || !preview) return;

  let current = null;
  const reset = () => {
    current = null;
    text.value = '';
    preview.textContent = '';
    if(toShirma) toShirma.disabled = true;
    if(toBattle) toBattle.disabled = true;
  };
  const update = () => {
    current = null;
    if(toShirma) toShirma.disabled = true;
    if(toBattle) toBattle.disabled = true;
    if(!text.value.trim()){ preview.textContent = ''; return; }
    try{
      current = parseStatblock(text.value);
      preview.textContent = `${current.n} · КД ${current.ac} · ХП ${current.hp} · Опасность ${current.cr}`;
      if(toShirma) toShirma.disabled = false;
      if(toBattle) toBattle.disabled = false;
    }catch(e){
      preview.textContent = String(e && e.message ? e.message : e);
    }
  };

  text.oninput = update;

  const close = () => {
    reset();
    if(typeof closeModal === 'function') closeModal(modal);
  };
  document.getElementById('statImportClose').onclick = close;
  document.getElementById('statImportCancel').onclick = close;

  const persist = () => {
    if(!current) return current;
    if(current.__savedId) return current;
    const list = loadCustomMonsters();
    const clean = Object.assign({}, current);
    delete clean.id;
    delete clean.__savedId;
    list.push(clean);
    saveCustomMonsters(list);
    current.__savedId = CUSTOM_ID_BASE + list.length - 1;
    return current;
  };
  toShirma.onclick = () => {
    if(!current) return;
    try{ persist(); if(statHooks.addBlock) statHooks.addBlock(current); close(); }
    catch(e){ preview.textContent = 'Не удалось добавить: ' + String(e && e.message || e); }
  };
  toBattle.onclick = () => {
    if(!current) return;
    try{
      persist();
      const saved = Object.assign({}, current, { id: current.__savedId });
      if(statHooks.addToken) statHooks.addToken(saved);
      close();
    }catch(e){ preview.textContent = 'Не удалось добавить: ' + String(e && e.message || e); }
  };

  reset();
  if(typeof openModal === 'function') openModal(modal);
  setTimeout(() => text.focus(), 30);
}
