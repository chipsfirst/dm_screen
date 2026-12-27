/* ═══ Контент-паки: данные, санитизация и разбор импорта ═══ */
import { ShiraHtml } from '../core/00-html.js';

const ContentData = (() => {
  const PACK_KEY = 'shirma_content_packs_v1';
  const TYPE_LABEL = {
    treasure:'Сокровище', loot:'Лут', npc:'НПС', advice:'Совет',
    hook:'Зацепка', location:'Локация', scene:'Сцена', monster:'Монстр'
  };
  const TYPE_ORDER = ['treasure','loot','npc','advice','hook','location','scene','monster'];
  const ADVENTURE_TYPES = ['hook','location','scene','monster','npc'];
  const TAB_ORDER = ['treasure','loot','npc','advice','adventure','import'];
  const TYPE_ALIAS = {
    treasure:['treasure','сокровище','сокровища','клад'],
    loot:['loot','лут','предмет','добыча'],
    npc:['npc','нпс','персонаж'],
    advice:['advice','совет','советы'],
    hook:['hook','зацепка','зацепки','сюжет'],
    location:['location','локация','локации','место'],
    scene:['scene','сцена','сцены'],
    monster:['monster','монстр','монстры','статблок']
  };
  const FIELD_ALIAS = {
    type:['type','тип'],
    title:['title','название','имя'],
    tags:['tags','теги'],
    tier:['tier','уровень','полоса'],
    rarity:['rarity','редкость'],
    text:['text','текст','описание'],
    hook:['hook','зацепка'],
    role:['role','роль'],
    want:['want','хочет','цель'],
    fear:['fear','боится','страх'],
    secret:['secret','тайна'],
    quirk:['quirk','привычка','манера'],
    voice:['voice','голос'],
    moment:['moment','момент'],
    example:['example','пример'],
    chapter:['chapter','глава'],
    clue:['clue','улика','подсказка'],
    danger:['danger','опасность','угроза'],
    reward:['reward','награда'],
    bestiary:['bestiary','бестиарий','монстр_бестиария']
  };

  const esc = v => ShiraHtml.esc(v);
  const norm = v => String(v == null ? '' : v).toLowerCase().replace(/ё/g, 'е').trim();
  const clean = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 500);
  const tagsOf = v => Array.isArray(v)
    ? v.map(x => clean(x, 40)).filter(Boolean).slice(0, 12)
    : clean(v, 300).split(/[,;]/).map(x => x.trim()).filter(Boolean).slice(0, 12);
  const typeOf = v => {
    const t = norm(v);
    return TYPE_ORDER.find(k => TYPE_ALIAS[k].some(a => t === a || t.indexOf(a) === 0)) || '';
  };

  function sanitizeItem(raw){
    if(!raw || typeof raw !== 'object') return null;
    const type = typeOf(raw.type);
    const title = clean(raw.title, 120);
    if(!type || !title) return null;
    return {
      type,
      title,
      tags:tagsOf(raw.tags),
      tier:clean(raw.tier, 30),
      rarity:clean(raw.rarity, 30),
      text:clean(raw.text, 4000),
      hook:clean(raw.hook, 1200),
      role:clean(raw.role, 80),
      want:clean(raw.want, 600),
      fear:clean(raw.fear, 600),
      secret:clean(raw.secret, 600),
      quirk:clean(raw.quirk, 400),
      voice:clean(raw.voice, 400),
      moment:clean(raw.moment, 60),
      example:clean(raw.example, 900),
      chapter:clean(raw.chapter, 80),
      clue:clean(raw.clue, 900),
      danger:clean(raw.danger, 900),
      reward:clean(raw.reward, 600),
      bestiary:clean(raw.bestiary, 120)
    };
  }
  function sanitizePacks(raw){
    if(!Array.isArray(raw)) return [];
    return raw.map(p => {
      if(!p || typeof p !== 'object') return null;
      const items = (Array.isArray(p.items) ? p.items : []).map(sanitizeItem).filter(Boolean).slice(0, 500);
      if(!items.length) return null;
      return {
        id:String(p.id || 'user-' + Math.random().toString(36).slice(2, 9)).slice(0, 80),
        title:clean(p.title, 80) || 'Мой пак',
        description:clean(p.description, 300),
        license:clean(p.license, 120),
        kind:p.kind === 'adventure' || items.some(x => ADVENTURE_TYPES.includes(x.type)) ? 'adventure' : 'content',
        private:true,
        builtin:false,
        items
      };
    }).filter(Boolean).slice(0, 40);
  }
  function loadPacks(){
    return sanitizePacks(window.ShiraStore.json(PACK_KEY, []));
  }
  function presets(){
    return (Array.isArray(window.CONTENT_PACK_PRESETS) ? window.CONTENT_PACK_PRESETS : [])
      .map(p => Object.assign({}, p, { builtin:true }));
  }
  function allPacks(userPacks){
    return presets().concat(userPacks || []);
  }
  function flatItems(userPacks){
    const out = [];
    allPacks(userPacks).forEach(p => {
      (p.items || []).forEach((it, i) => out.push(Object.assign({}, it, {
        _id:p.id + ':' + i,
        _pack:p.title,
        _packId:p.id,
        _kind:p.kind || 'content',
        _private:!!p.private
      })));
    });
    return out;
  }
  function findItem(id, userPacks){
    return flatItems(userPacks).find(x => x._id === id) || null;
  }

  function metaOf(it){
    if(it.type === 'treasure') return it.tier ? 'Полоса: ' + it.tier : '';
    if(it.type === 'loot') return it.rarity || '';
    if(it.type === 'npc') return it.role || '';
    if(it.type === 'advice') return it.moment || '';
    if(it.type === 'hook' || it.type === 'location' || it.type === 'scene') return it.chapter || '';
    if(it.type === 'monster') return [it.chapter, it.bestiary].filter(Boolean).join(' · ');
    return '';
  }
  function detailsOf(it){
    const rows = [];
    const add = (label, val) => { if(val) rows.push(`<div class="content-detail"><b>${esc(label)}</b><span>${esc(val)}</span></div>`); };
    if(it.type === 'npc'){
      add('Хочет', it.want); add('Боится', it.fear); add('Тайна', it.secret);
      add('Привычка', it.quirk); add('Голос', it.voice);
    } else if(it.type === 'advice'){
      add('Пример', it.example);
    } else if(it.type === 'hook'){
      add('Улика', it.clue);
    } else if(it.type === 'location' || it.type === 'scene'){
      add('Опасность', it.danger); add('Награда', it.reward);
    } else if(it.type === 'monster'){
      add('Бестиарий', it.bestiary);
    } else {
      add('Зацепка', it.hook);
    }
    return rows.join('');
  }

  function parseCsv(text){
    const rows = [];
    let row = [], cell = '', quote = false;
    for(let i = 0; i < text.length; i++){
      const ch = text[i];
      if(quote){
        if(ch === '"'){
          if(text[i + 1] === '"'){ cell += '"'; i++; }
          else quote = false;
        } else cell += ch;
      } else if(ch === '"'){
        quote = true;
      } else if(ch === ','){
        row.push(cell); cell = '';
      } else if(ch === '\n'){
        row.push(cell); rows.push(row); row = []; cell = '';
      } else if(ch !== '\r'){
        cell += ch;
      }
    }
    row.push(cell);
    if(row.some(x => x !== '')) rows.push(row);
    return rows.filter(r => r.some(x => String(x).trim() !== ''));
  }
  function headerMap(headers){
    const map = {};
    headers.forEach((h, i) => {
      const key = norm(h).replace(/^\ufeff/, '');
      const field = Object.keys(FIELD_ALIAS).find(k => FIELD_ALIAS[k].some(a => key === a || key === norm(a)));
      if(field && map[field] === undefined) map[field] = i;
    });
    return map;
  }

  return {
    PACK_KEY, TYPE_LABEL, TYPE_ORDER, ADVENTURE_TYPES, TAB_ORDER, TYPE_ALIAS, FIELD_ALIAS,
    norm, clean, tagsOf, typeOf, sanitizeItem, sanitizePacks, loadPacks, presets,
    allPacks, flatItems, findItem, metaOf, detailsOf, parseCsv, headerMap
  };
})();

export { ContentData };
