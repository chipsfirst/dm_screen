import { ShiraHtml } from '../core/00-html.js';
/* Билдер и генератор персонажей D&D 5.5 (2024): вид, предыстория, класс, подкласс, уровень,
   характеристики (стандартный набор / бросок 4к6 / покупка очков / вручную),
   бонусы предыстории +2/+1, доспех, щит, хиты, КД, русские пояснения по уровням и экспорт в PDF.
   Источник данных: SRD 5.2.1 или 5e.tools (Player's Handbook 2024, XPHB). */
(function(){
  const modal = document.getElementById('characterModal');
  if(!modal) return;
  const $ = id => document.getElementById(id);
  const esc = ShiraHtml.esc;
  const KEYS = ['str','dex','con','int','wis','cha'];
  const ABBR = {str:'Сил',dex:'Лов',con:'Тел',int:'Инт',wis:'Муд',cha:'Хар'};
  const FULL = {str:'Сила',dex:'Ловкость',con:'Телосложение',int:'Интеллект',wis:'Мудрость',cha:'Харизма'};
  const RU2KEY = {'сила':'str','ловкость':'dex','телосложение':'con','интеллект':'int','мудрость':'wis','харизма':'cha'};
  const POINT_COST = {8:0,9:1,10:2,11:3,12:4,13:5,14:7,15:9};
  const SRC_KEY = 'shirma_char_source_v1';
  const CULTURE_BY_SPECIES = {
    dwarf:'dwarven', elf:'elven', orc:'orcish', dragonborn:'draconic',
    goliath:'norse', halfling:'western', gnome:'western', tiefling:'desert', human:'', aasimar:'desert'
  };
  const SKILLS_LIST = [
    ['Атлетика','str'], ['Акробатика','dex'], ['Ловкость рук','dex'], ['Скрытность','dex'],
    ['Аркана','int'], ['История','int'], ['Расследование','int'], ['Природа','int'], ['Религия','int'],
    ['Уход за животными','wis'], ['Проницательность','wis'], ['Медицина','wis'], ['Внимательность','wis'], ['Выживание','wis'],
    ['Обман','cha'], ['Запугивание','cha'], ['Выступление','cha'], ['Убеждение','cha']
  ];
  const SPELL_ABILITY = { artificer:'int', bard:'cha', cleric:'wis', druid:'wis', sorcerer:'cha', warlock:'cha', wizard:'int', paladin:'cha', ranger:'wis' };
  const CLASS_GUIDES = {
    barbarian: { role:'Передний край и живучесть: вы держите удар и закрываете союзников.', tips:[
      'Включайте Ярость бонусным действием в начале боя: сопротивление физическому урону и прибавка к урону от Силы.',
      'Атака безрассудно даёт преимущество вам, но и врагам — включайте её, когда у вас запас хитов.',
      'Следите за применениями Ярости и Второго дыхания: короткий отдых возвращает часть ресурсов.'
    ]},
    bard: { role:'Поддержка, контроль и социальные сцены: вы усиливаете союзников и ослабляете врагов.', tips:[
      'Раздавайте «Бардовское вдохновение» бонусным действием до важного броска союзника.',
      'Держите одно заклинание концентрации (контроль или бафф) и не тратьте ячейки на всё подряд.',
      'Опирайтесь на навыки и Экспертность: вне боя вы решаете сцены не хуже, чем в бою.'
    ]},
    cleric: { role:'Универсальная поддержка в доспехах: лечение, защита, контроль и свет против нежити.', tips:[
      'Лечите бонусным действием («Лечащее слово»), а действие тратьте на заклинание или атаку.',
      'Используйте «Проведение божественности» по ситуации: ресурс восстанавливается на коротком отдыхе.',
      'Готовьте заклинания под задачи дня: ритуалы и утилитарные заклинания не тратят ячейки.'
    ]},
    druid: { role:'Контроль, поддержка и разведка; «Дикий облик» даёт запас хитов и новые возможности.', tips:[
      'Концентрируйтесь на одном сильном заклинании и поддерживайте его.',
      '«Дикий облик» используйте для разведки, передвижения или временных хитов, а не только для атаки.',
      'Подготовьте ритуалы и полезные внебоевые заклинания — друид гибок в исследовании.'
    ]},
    fighter: { role:'Надёжный боец и защитник: стабильный урон и ресурсы для коротких передышек.', tips:[
      '«Второе дыхание» — бонусное действие для лечения; не откладывайте его до последнего хита.',
      '«Всплеск действий» тратьте на решающий ход: дополнительная атака или действие.',
      'Пользуйтесь свойствами мастерства оружия и выбирайте позицию, чтобы враги не обходили вас.'
    ]},
    monk: { role:'Мобильный боец: быстро перемещаетесь, контролируете врагов и наносите много ударов.', tips:[
      'Тратьте очки фокуса на «Шквал ударов» для урона или на «Терпеливую оборону»/«Шаг ветра» для выживания.',
      'Следите за КД: без доспехов она зависит от Ловкости и Мудрости.',
      'Используйте высокую скорость, чтобы добираться до опасных целей и уходить из-под удара.'
    ]},
    paladin: { role:'Передний край с мощными всплесками урона, лечением и аурой для союзников.', tips:[
      '«Наложение рук» — быстрый запас лечения; при необходимости поднимайте павшего союзника из 0 хитов.',
      'Боевые кары тратят ячейки: выбирайте момент для критического удара или важной цели.',
      'Держитесь рядом с союзниками — ваши ауры и «Проведение божественности» работают на команду.'
    ]},
    ranger: { role:'Мобильный охотник и разведчик: урон по одной цели, навыки и заклинания природы.', tips:[
      '«Метка охотника» усиливает каждый удар по цели — повесьте её на главную угрозу.',
      'Используйте дальнюю атаку и укрытия; в ближнем бою выбирайте оружие с мастерством.',
      'Вне боя ваши навыки (Выживание, Природа, Внимательность) часто решают, где и как начать бой.'
    ]},
    rogue: { role:'Высокий точечный урон и лучшие навыки: действуйте скрытно и бейте в уязвимые места.', tips:[
      '«Скрытая атака» срабатывает раз в ход, если у вас преимущество или рядом с целью союзник.',
      'Бонусным действием «Хитрое действие» прячьтесь, отходите или помогайте.',
      '«Невероятное уклонение» и «Увёртливость» берегут хиты: не стойте на передовой без нужды.'
    ]},
    sorcerer: { role:'Мощный заклинатель с гибкой магией: превращайте очки чародейства в нужные эффекты.', tips:[
      'Метамагия позволяет усилить, ускорить или незаметно сотворить заклинание — тратьте очки под задачу.',
      'Держите одну концентрацию и не тратьте все ячейки в первых раундах.',
      'Ваших заклинаний немного — выбирайте те, что работают в разных ситуациях.'
    ]},
    warlock: { role:'Стабильный дальний урон и контроль; ячейки восстанавливаются на коротком отдыхе.', tips:[
      'Экономьте ячейки: основа урона — «Мистический заряд» и другие заговоры.',
      'Накладывайте «Порчу» на главную цель и поддерживайте концентрацию.',
      'Короткие отдыхи — ваш друг: они возвращают ячейки и часть умений.'
    ]},
    wizard: { role:'Гибкий заклинатель-утилит: контроль, урон по площади и множество ритуалов.', tips:[
      'Готовьте заклинания под ожидаемый день; ритуалы можно сотворять без подготовки.',
      'Оставайтесь в тылу и под защитой: «Щит» и позиция важнее лишнего риска.',
      'Одно сильное заклинание концентрации обычно полезнее нескольких слабых.'
    ]},
    artificer: { role:'Магический ремесленник: поддержка, утилиты, магические предметы и бой через инструменты.', tips:[
      '«Вспышка гения» — реакция для союзника или себя; держите запас на важный спасбросок.',
      'Создавайте магические предметы по планам после продолжительного отдыха и используйте их как расходники.',
      'Инструменты — ваша фокусировка: держите их под рукой, а заклинания готовьте под задачи партии.'
    ]}
  };
  const SPECIES_GUIDES = {
    'Аасимар': { role:'Небесное наследие: лечение, свет и мобильность.', tips:['Придерживайте небесное исцеление для экстренного подъёма союзника.','Свет и сопротивление некротическому и лучевому урону помогают против нежити.'] },
    'Драконорождённый': { role:'Драконье дыхание и сопротивление стихии.', tips:['Дыхание бьёт по площади — применяйте, когда враги сгруппировались.','Учитывайте свой тип урона и сопротивление при выборе позиции.'] },
    'Дварф': { role:'Крепкое здоровье, тёмное зрение и стойкость.', tips:['Стойкость к яду и крепкие спасброски помогают держать передний край.','Тёмное зрение используйте в подземельях и ночных вылазках.'] },
    'Эльф': { role:'Ловкость, тёмное зрение и тонкие чувства.', tips:['Используйте скорость и укрытия для манёвра.','Тёмное зрение и Внимательность — ваши инструменты разведки.'] },
    'Гном': { role:'Небольшой рост, тёмное зрение и защита от магии.', tips:['Держитесь в тылу или под укрытием союзников.','Преимущество на спасброски от магии пригодится против заклинателей.'] },
    'Голиаф': { role:'Сила, выносливость и высокий рост.', tips:['Сила пригодится для Атлетики, переноски и ближнего боя.','Скорость 35 футов помогает быстро занимать выгодную позицию.'] },
    'Полурослик': { role:'Ловкость, удача и проворство.', tips:['Прячьтесь за союзниками и используйте удачу на важных бросках.','Небольшая скорость компенсируется манёвренностью и скрытностью.'] },
    'Человек': { role:'Универсальность и гибкость.', tips:['Используйте дополнительный навык или черту, чтобы закрыть слабое место партии.','Подстраивайтесь под ситуацию — вы хороши в любой роли.'] },
    'Орк': { role:'Напор, выносливость и скорость.', tips:['Используйте рывок и напор, чтобы быстро сближаться с целью.','Можно рискнуть, но следите за хитами и вовремя отходите.'] },
    'Тифлинг': { role:'Наследие преисподней: сопротивление огню и расовые заклинания.', tips:['Сопротивление огню полезно против частого урона.','Используйте расовые заклинания как бесплатные инструменты.'] }
  };
  const FALLBACK_CLASS = {id:'fighter',name:'Воин',die:10,primary:['Сила'],saves:['Сила','Телосложение'],skills:{count:2,list:[],any:false},armor:'',features:[],equip:''};
  const FALLBACK_BG = {id:'soldier',name:'Солдат',abilities:[],feat:'',skills:[],tool:'',equip:''};
  const FALLBACK_SPECIES = {id:'human',name:'Человек',size:'Средний',speed:30,traits:[]};
  const WEAPON_GROUP_ALIASES = {
    'Дубинка':'Простое рукопашное', 'Ручной арбалет':'Военное дальнобойное', 'Тяжёлый арбалет':'Военное дальнобойное',
    'Кавалерийское копьё':'Военное рукопашное', 'Лёгкий арбалет':'Простое дальнобойное',
    'Молот':'Военное рукопашное', 'Кнут':'Военное рукопашное'
  };
  const WEAPON_GROUP_ORDER = ['Простое рукопашное','Простое дальнобойное','Военное рукопашное','Военное дальнобойное'];
  const GEAR_GROUPS = ['Снаряжение','Ремесленные инструменты','Музыкальные инструменты','Инструменты','Боеприпасы','Магические фокусировки','Святые символы','Друидические фокусировки'];
  const loadout = { weapons: new Set(), spells: new Set(), gear: new Set() };
  const pickCache = {};
  let spellShown = 0;
  let libraryLoading = null;
  let libraryError = false;
  const MAX_MULTI_EXTRA = 2;
  let multiClasses = [];
  let spellScopeAutoAll = false;
  const cap = k => k.charAt(0).toUpperCase() + k.slice(1);
  const mod = v => Math.floor((v - 10) / 2);
  const sgn = v => (v >= 0 ? '+' : '') + v;
  const rndInt = n => 1 + Math.floor(Math.random() * n);
  let rollSet = null;

  function currentSource(){
    const sel = $('charSource');
    return sel && sel.value === 'xphb' && window.XPHB_CHARS ? 'xphb' : 'srd';
  }
  function extraClasses(){
    return window.ARTIFICER_CLASS_RU ? [window.ARTIFICER_CLASS_RU] : [];
  }
  function getData(src){
    src = src || currentSource();
    const allClasses = (Array.isArray(window.SRD_CLASSES) ? window.SRD_CLASSES : []).concat(extraClasses());
    if(src === 'xphb' && window.XPHB_CHARS){
      const x = window.XPHB_CHARS;
      return {
        species: Array.isArray(x.species) ? x.species : [],
        backgrounds: Array.isArray(x.backgrounds) ? x.backgrounds : [],
        classes: allClasses,
        feats: Array.isArray(x.feats) ? x.feats : [],
        label: x.source || '5e.tools — PHB 2024 (XPHB)'
      };
    }
    return {
      species: Array.isArray(window.SRD_SPECIES) ? window.SRD_SPECIES : [],
      backgrounds: Array.isArray(window.SRD_BACKGROUNDS) ? window.SRD_BACKGROUNDS : [],
      classes: allClasses,
      feats: (window.SRD_FEATS && Array.isArray(window.SRD_FEATS.feats)) ? window.SRD_FEATS.feats : [],
      label: 'SRD 5.2.1 (CC BY 4.0)'
    };
  }
  function levelsFor(clsId){
    return (window.CLASS_LEVELS_RU && window.CLASS_LEVELS_RU[clsId]) || {};
  }
  function subclassesFor(clsId){
    const all = (window.CLASS_SUBCLASSES_RU && window.CLASS_SUBCLASSES_RU[clsId]) || {};
    const out = [];
    Object.keys(all).forEach(id => {
      const s = all[id];
      if(!s) return;
      out.push(Object.assign({ id, clsId }, s));
    });
    return out;
  }
  function currentSubclass(){
    const clsId = $('charClass') ? $('charClass').value : 'fighter';
    const id = $('charSubclass') ? $('charSubclass').value : '';
    const subs = subclassesFor(clsId);
    return subs.find(s => s.id === id) || subs[0] || null;
  }
  function findFeat(name, data){
    if(!name) return null;
    const raw = String(name).trim();
    const base = raw.split('(')[0].trim().toLowerCase();
    const list = (data && data.feats) || [];
    return list.find(f => String(f.n || '').toLowerCase() === raw.toLowerCase()) ||
      list.find(f => String(f.n || '').toLowerCase() === base) ||
      list.find(f => String(f.en || '').toLowerCase() === base) || null;
  }
  function speciesTraitTexts(sp){
    if(sp && sp.traitTexts) return sp.traitTexts;
    const list = (window.XPHB_CHARS && Array.isArray(window.XPHB_CHARS.species)) ? window.XPHB_CHARS.species : [];
    const x = list.find(s => s.id === (sp && sp.id));
    return (x && x.traitTexts) || {};
  }
  function compileLevels(clsId, lvl, sub){
    const lvls = levelsFor(clsId);
    const out = [];
    for(let i = 1; i <= lvl; i++){
      const raw = lvls[i] || {};
      const item = { level: i, f: [], c: raw.c || '', subFeats: [] };
      if(raw.asi) item.f.push({ n: 'Повышение характеристик', d: 'Увеличьте одну характеристику на 2 или две характеристики на 1 (максимум 20) либо возьмите черту.' });
      if(raw.epic) item.f.push({ n: 'Эпический дар', d: 'Выберите эпическую черту (дар) 19 уровня.' });
      if(Array.isArray(raw.f)) raw.f.forEach(pair => { if(pair && pair[0]) item.f.push({ n: pair[0], d: pair[1] || '' }); });
      if(raw.sub && sub && sub.levels && sub.levels[i]){
        item.subFeats = sub.levels[i].filter(p => p && p[0]).map(p => ({ n: p[0], d: p[1] || '' }));
      }
      out.push(item);
    }
    return out;
  }

  function fill(){
    const src = currentSource();
    const data = getData(src);
    const spSel = $('charSpecies'), bgSel = $('charBackground'), clSel = $('charClass'), lvSel = $('charLevel');
    const keep = { sp: spSel ? spSel.value : '', bg: bgSel ? bgSel.value : '', cl: clSel ? clSel.value : '' };
    const setOpts = (sel, items, defId, keepVal) => {
      if(!sel) return;
      sel.innerHTML = items.map(x => '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>').join('');
      const has = id => items.some(x => x.id === id);
      sel.value = has(keepVal) ? keepVal : (has(defId) ? defId : ((items[0] || {}).id || ''));
    };
    setOpts(spSel, data.species, 'human', keep.sp);
    setOpts(bgSel, data.backgrounds, 'soldier', keep.bg);
    setOpts(clSel, data.classes, 'fighter', keep.cl);
    if(lvSel){
      if(!lvSel.options.length) lvSel.innerHTML = Array.from({length:20}, (_,i) => '<option value="' + (i+1) + '">' + (i+1) + '</option>').join('');
      if(!lvSel.value) lvSel.value = '1';
    }
    fillSubclasses();
  }
  function fillSubclasses(){
    const sel = $('charSubclass');
    if(!sel) return;
    const clsId = $('charClass') ? $('charClass').value : 'fighter';
    const subs = subclassesFor(clsId);
    const prev = sel.value;
    sel.innerHTML = subs.map(s => '<option value="' + esc(s.id) + '">' + esc(s.name) + '</option>').join('');
    if(subs.some(s => s.id === prev)) sel.value = prev;
    else sel.value = defaultSubId(clsId);
    sel.disabled = !subs.length;
  }
  function abilityOrder(clsId){
    const data = getData();
    const cls = data.classes.find(c => c.id === clsId) || findByIdFallback(clsId) || FALLBACK_CLASS;
    const prim = (cls.primary || []).map(n => RU2KEY[String(n).toLowerCase()]).filter(Boolean);
    return prim.concat(['con','dex','wis','int','cha','str']).filter((v,i,a) => a.indexOf(v) === i);
  }
  function findByIdFallback(id){
    return (Array.isArray(window.SRD_CLASSES) ? window.SRD_CLASSES : []).concat(extraClasses()).find(c => c.id === id);
  }
  function primaryLevel(){
    return Math.max(1, Math.min(20, parseInt($('charLevel') ? $('charLevel').value : '1', 10) || 1));
  }
  function defaultSubId(clsId){
    const subs = subclassesFor(clsId);
    const def = (currentSource() === 'srd' ? subs.find(s => s.srd) : null) || subs[0];
    return def ? def.id : '';
  }
  function clampMultiClasses(){
    const primaryId = $('charClass') ? $('charClass').value : 'fighter';
    const pLvl = primaryLevel();
    const used = new Set([primaryId]);
    multiClasses = multiClasses.filter(m => {
      if(!m || !m.clsId || used.has(m.clsId)) return false;
      used.add(m.clsId); return true;
    }).slice(0, MAX_MULTI_EXTRA);
    let remaining = Math.max(0, 20 - pLvl);
    multiClasses.forEach(m => {
      if(remaining <= 0){ m.lvl = 0; return; }
      m.lvl = Math.max(1, Math.min(parseInt(m.lvl, 10) || 1, remaining));
      remaining -= m.lvl;
    });
    multiClasses = multiClasses.filter(m => m.lvl > 0);
  }
  function renderMultiClasses(){
    clampMultiClasses();
    const data = getData();
    const primaryId = $('charClass') ? $('charClass').value : 'fighter';
    const pLvl = primaryLevel();
    const box = $('charMultiList');
    if(box){
      box.innerHTML = multiClasses.map((m, idx) => {
        const otherUsed = new Set([primaryId]);
        multiClasses.forEach((x, j) => { if(j !== idx) otherUsed.add(x.clsId); });
        const clsOpts = data.classes.filter(c => !otherUsed.has(c.id) || c.id === m.clsId)
          .map(c => '<option value="' + esc(c.id) + '"' + (c.id === m.clsId ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
        const usedByOthers = pLvl + multiClasses.reduce((n, x, j) => n + (j === idx ? 0 : (x.lvl || 0)), 0);
        const maxLvl = Math.max(1, Math.min(20, 20 - usedByOthers));
        const lvlOpts = Array.from({length:maxLvl}, (_, i) => i + 1)
          .map(v => '<option value="' + v + '"' + (v === m.lvl ? ' selected' : '') + '>' + v + '</option>').join('');
        const subs = subclassesFor(m.clsId);
        if(!subs.some(s => s.id === m.subId)) m.subId = defaultSubId(m.clsId);
        const subOpts = subs.length
          ? subs.map(s => '<option value="' + esc(s.id) + '"' + (s.id === m.subId ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('')
          : '<option value="">—</option>';
        return '<div class="char-multi-row" data-multi-idx="' + idx + '">' +
          '<label class="char-field"><span>Класс</span><select data-multi-cls>' + clsOpts + '</select></label>' +
          '<label class="char-field"><span>Уровень</span><select data-multi-lvl>' + lvlOpts + '</select></label>' +
          '<label class="char-field"><span>Подкласс</span><select data-multi-sub' + (subs.length ? '' : ' disabled') + '>' + subOpts + '</select></label>' +
          '<button type="button" class="char-mini-btn char-multi-del" data-multi-del title="Убрать класс" aria-label="Убрать класс">✕</button>' +
        '</div>';
      }).join('');
    }
    const total = pLvl + multiClasses.reduce((n, m) => n + (m.lvl || 0), 0);
    const hint = $('charMultiHint');
    if(hint) hint.textContent = multiClasses.length
      ? ('Классов: ' + (1 + multiClasses.length) + ' · уровней: ' + total + ' из 20')
      : 'Дополнительный класс добавляет свои умения и подкласс; спасброски и навыки — от основного класса.';
    const addBtn = $('charMultiAdd');
    if(addBtn){
      const hasFree = data.classes.some(c => c.id !== primaryId && !multiClasses.some(m => m.clsId === c.id));
      const canAdd = multiClasses.length < MAX_MULTI_EXTRA && total < 20 && hasFree;
      addBtn.disabled = !canAdd;
      addBtn.title = multiClasses.length >= MAX_MULTI_EXTRA ? 'Максимум 3 класса' : (total >= 20 ? 'Достигнут 20 уровень' : 'Добавить ещё один класс');
    }
  }
  function getClassEntries(data){
    clampMultiClasses();
    const primaryId = $('charClass') ? $('charClass').value : 'fighter';
    const pLvl = primaryLevel();
    const pSub = currentSubclass();
    const entries = [];
    const primaryCls = data.classes.find(c => c.id === primaryId) || FALLBACK_CLASS;
    entries.push({
      clsId: primaryId, cls: primaryCls, lvl: pLvl, sub: pSub, subShown: pLvl >= 3 ? pSub : null,
      levels: compileLevels(primaryId, pLvl, pSub)
    });
    let remaining = Math.max(0, 20 - pLvl);
    multiClasses.forEach(m => {
      if(!m || !m.clsId || remaining <= 0) return;
      const cls = data.classes.find(c => c.id === m.clsId);
      if(!cls || entries.some(e => e.clsId === m.clsId)) return;
      const lv = Math.max(1, Math.min(remaining, parseInt(m.lvl, 10) || 1));
      remaining -= lv;
      const subs = subclassesFor(m.clsId);
      const sub = subs.find(s => s.id === m.subId) || (subs[0] || null);
      entries.push({
        clsId: m.clsId, cls, lvl: lv, sub, subShown: lv >= 3 ? sub : null,
        levels: compileLevels(m.clsId, lv, sub)
      });
    });
    return entries;
  }
  function classLineOf(entries, withSub){
    return entries.map(e => e.cls.name + ' ' + e.lvl + (withSub && e.subShown ? ' (' + e.subShown.name + ')' : '')).join(' / ');
  }
  function roll4d6(){
    const dice = [rndInt(6), rndInt(6), rndInt(6), rndInt(6)].sort((a,b) => b - a);
    return dice[0] + dice[1] + dice[2];
  }
  function writeBase(scores){
    KEYS.forEach(k => { const el = $('char' + cap(k)); if(el) el.value = scores[k]; });
  }
  function readBase(){
    const out = {};
    KEYS.forEach(k => {
      const el = $('char' + cap(k));
      let v = el ? parseInt(el.value, 10) : 10;
      if(isNaN(v)) v = 10;
      out[k] = Math.max(8, Math.min(18, v));
    });
    return out;
  }
  function applyMethod(resetRoll){
    const methodSel = $('charMethod');
    const method = methodSel ? methodSel.value : 'standard';
    const editable = method === 'pointbuy' || method === 'manual';
    KEYS.forEach(k => { const el = $('char' + cap(k)); if(el) el.readOnly = !editable; });
    if(method === 'standard'){
      const order = abilityOrder($('charClass').value);
      const arr = [15,14,13,12,10,8];
      const sc = {str:8,dex:8,con:8,int:8,wis:8,cha:8};
      order.forEach((k,i) => { if(arr[i] !== undefined) sc[k] = arr[i]; });
      writeBase(sc);
    } else if(method === 'roll'){
      if(resetRoll || !rollSet || rollSet.length !== 6) rollSet = Array.from({length:6}, () => roll4d6()).sort((a,b) => b - a);
      const order = abilityOrder($('charClass').value);
      const sc = {str:8,dex:8,con:8,int:8,wis:8,cha:8};
      order.forEach((k,i) => { sc[k] = rollSet[i]; });
      writeBase(sc);
    } else if(method === 'pointbuy'){
      writeBase({str:8,dex:8,con:8,int:8,wis:8,cha:8});
    }
    updatePoints(); updateMods(); preview();
  }
  function bgBonus(){
    const b2 = ($('charBonus2') && $('charBonus2').value) || '';
    let b1 = ($('charBonus1') && $('charBonus1').value) || '';
    if(b1 === b2) b1 = KEYS.find(k => k !== b2) || '';
    const o = {};
    if(b2) o[b2] = (o[b2] || 0) + 2;
    if(b1) o[b1] = (o[b1] || 0) + 1;
    return o;
  }
  function finalScores(){
    const base = readBase();
    const bonus = bgBonus();
    const out = {};
    KEYS.forEach(k => { out[k] = Math.max(1, Math.min(20, base[k] + (bonus[k] || 0))); });
    return out;
  }
  function fillBonusSelects(){
    const data = getData();
    const bg = data.backgrounds.find(b => b.id === ($('charBackground') ? $('charBackground').value : '')) || FALLBACK_BG;
    const mapped = (bg.abilities || []).map(n => RU2KEY[String(n).toLowerCase()]).filter(Boolean);
    let opts = mapped.filter((v,i,a) => a.indexOf(v) === i).slice(0,3);
    if(!opts.length) opts = ['str','dex','con'];
    const sel2 = $('charBonus2'), sel1 = $('charBonus1');
    if(!sel2 || !sel1) return;
    const html = opts.map(k => '<option value="' + k + '">' + FULL[k] + '</option>').join('');
    sel2.innerHTML = html; sel1.innerHTML = html;
    sel2.value = opts[0];
    sel1.value = opts[1] || opts[0];
    if(sel1.value === sel2.value && opts[2]) sel1.value = opts[2];
  }
  function updatePoints(){
    const el = $('charPoints');
    if(!el) return;
    const method = $('charMethod') ? $('charMethod').value : 'standard';
    if(method !== 'pointbuy'){ el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    const base = readBase();
    let spent = 0;
    KEYS.forEach(k => { spent += POINT_COST[Math.max(8, Math.min(15, base[k]))] || 0; });
    el.textContent = 'Очки: ' + (27 - spent) + ' / 27';
  }
  function updateMods(){
    const fin = finalScores();
    KEYS.forEach(k => {
      Array.prototype.forEach.call(document.querySelectorAll('i[data-mod="' + k + '"]'), i => {
        i.textContent = sgn(mod(fin[k]));
      });
    });
  }
  function guessArmor(clsId){
    const data = getData();
    const cls = data.classes.find(c => c.id === clsId) || FALLBACK_CLASS;
    const a = String(cls.armor || '').toLowerCase();
    if(!a || a.indexOf('без доспех') >= 0) return 'none';
    if(a.indexOf('тяжел') >= 0) return 'heavy';
    if(a.indexOf('лёгк') >= 0 || a.indexOf('легк') >= 0) return 'light';
    if(a.indexOf('средн') >= 0) return 'medium';
    return 'none';
  }
  function skillText(cls, bg){
    const cs = cls.skills || {};
    let clsPart = '';
    if(cs.any || !Array.isArray(cs.list) || !cs.list.length) clsPart = 'любые ' + (cs.count || 2) + ' навыка';
    else clsPart = cs.list.slice(0, cs.count || 2).join(', ');
    const bgPart = Array.isArray(bg.skills) ? bg.skills.join(', ') : '';
    return [clsPart, bgPart].filter(Boolean).join('; ');
  }
  function savesInfo(d){
    const prof = new Set((d.cls.saves || []).map(n => RU2KEY[String(n).toLowerCase()] || n).filter(Boolean));
    return KEYS.map(k => ({
      key: k, name: FULL[k],
      bonus: mod(d.st[k]) + (prof.has(k) ? d.pb : 0),
      proficient: prof.has(k)
    }));
  }
  function skillProfs(d){
    const bgSet = new Set((d.bg.skills || []).map(s => String(s).trim().toLowerCase()));
    const cs = d.cls.skills || {};
    const classSet = new Set((Array.isArray(cs.list) && cs.list.length && !cs.any)
      ? cs.list.slice(0, cs.count || 2).map(s => String(s).trim().toLowerCase())
      : []);
    const list = SKILLS_LIST.map(([name, ab]) => {
      const key = name.toLowerCase();
      const proficient = bgSet.has(key) || classSet.has(key);
      return { name, ab, abbr: ABBR[ab], bonus: mod(d.st[ab]) + (proficient ? d.pb : 0), proficient };
    });
    const perc = list.find(x => x.name === 'Внимательность');
    const passive = 10 + mod(d.st.wis) + (perc && perc.proficient ? d.pb : 0);
    return { list, passive };
  }
  function activeCasterEntry(d){
    const entries = (d.classEntries && d.classEntries.length) ? d.classEntries : [{ clsId:d.clsId, sub:d.sub, lvl:d.lvl }];
    return entries.find(e => SPELL_ABILITY[e.clsId] ||
      (e.clsId === 'fighter' && e.sub && e.sub.id === 'eldritchknight') ||
      (e.clsId === 'rogue' && e.sub && e.sub.id === 'arcanetrickster')) || null;
  }
  function spellInfo(d){
    const entry = activeCasterEntry(d);
    if(!entry) return null;
    let ab = SPELL_ABILITY[entry.clsId] || null;
    if(entry.clsId === 'fighter' && entry.sub && entry.sub.id === 'eldritchknight') ab = 'int';
    if(entry.clsId === 'rogue' && entry.sub && entry.sub.id === 'arcanetrickster') ab = 'int';
    if(!ab) return null;
    const m = mod(d.st[ab]);
    return { key: ab, name: FULL[ab], dc: 8 + d.pb + m, atk: d.pb + m, cls: entry.clsId };
  }
  const MULTI_SLOT_TABLE = [
    [2], [3], [4,2], [4,3], [4,3,2], [4,3,3], [4,3,3,1], [4,3,3,2],
    [4,3,3,3,1], [4,3,3,3,2], [4,3,3,3,2,1], [4,3,3,3,2,1], [4,3,3,3,2,1,1],
    [4,3,3,3,2,1,1], [4,3,3,3,2,1,1,1], [4,3,3,3,2,1,1,1],
    [4,3,3,3,2,1,1,1,1], [4,3,3,3,3,1,1,1,1], [4,3,3,3,3,2,1,1,1], [4,3,3,3,3,2,2,1,1]
  ];
  function multiclassSpellSlots(entries){
    if(!entries || entries.length < 2) return null;
    const full = { bard:1, cleric:1, druid:1, sorcerer:1, wizard:1 };
    const half = { paladin:1, ranger:1, artificer:1 };
    let caster = 0;
    entries.forEach(e => {
      if(full[e.clsId]) caster += e.lvl;
      else if(half[e.clsId]) caster += Math.ceil(e.lvl / 2);
      else if(e.clsId === 'fighter' && e.sub && e.sub.id === 'eldritchknight') caster += Math.floor(e.lvl / 3);
      else if(e.clsId === 'rogue' && e.sub && e.sub.id === 'arcanetrickster') caster += Math.floor(e.lvl / 3);
    });
    caster = Math.max(0, Math.min(20, caster));
    const slots = caster ? (MULTI_SLOT_TABLE[caster - 1] || []) : [];
    const pact = entries.find(e => e.clsId === 'warlock');
    return { casterLevel: caster, slots, pactLvl: pact ? pact.lvl : 0 };
  }
  function spellSlotsText(d){
    const ss = d.spellSlots;
    if(!ss) return '';
    const parts = [];
    if(ss.slots.length) parts.push('Ячейки мультикласса: ' + ss.slots.map((n, i) => (i + 1) + ' круг ×' + n).join(', '));
    if(ss.pactLvl) parts.push('Магия договора: ячейки по уровню Колдуна ' + ss.pactLvl);
    return parts.join(' · ');
  }
  function diceRu(s){
    return String(s || '').replace(/(\d*)d(\d+)/gi, (m, a, b) => (a || '1') + 'к' + b);
  }
  function weaponList(){
    if(pickCache.weapons) return pickCache.weapons;
    const lib = window.LIBRARY;
    if(!lib || !Array.isArray(lib.items)) return [];
    const raw = lib.items;
    const shop = (window.SHOP_CATALOG && Array.isArray(window.SHOP_CATALOG)) ? window.SHOP_CATALOG : [];
    const groupByName = {};
    shop.forEach(x => { if(x && x.n && /рукопашное|дальнобойное/.test(x.g || '')) groupByName[x.n] = x.g; });
    const out = [];
    raw.forEach(it => {
      if(!it || !/рукопашное|дальнобойное/.test(it.t || '')) return;
      const group = groupByName[it.n] || WEAPON_GROUP_ALIASES[it.n] || it.t;
      out.push({
        n: it.n, group,
        ranged: /дальнобойное/.test(group),
        martial: /военное/i.test(group),
        finesse: /фехтовальное/.test(it.p || ''),
        light: /лёгкое/.test(it.p || ''),
        d1: it.d1 || '', d2: it.d2 || '', dt: it.dt || '', props: it.p || '', v: it.v || ''
      });
    });
    out.sort((a, b) => {
      const ga = WEAPON_GROUP_ORDER.indexOf(a.group), gb = WEAPON_GROUP_ORDER.indexOf(b.group);
      return (ga < 0 ? 99 : ga) - (gb < 0 ? 99 : gb) || a.n.localeCompare(b.n, 'ru');
    });
    pickCache.weapons = out;
    return out;
  }
  function gearList(){
    if(pickCache.gear) return pickCache.gear;
    const shop = (window.SHOP_CATALOG && Array.isArray(window.SHOP_CATALOG)) ? window.SHOP_CATALOG : [];
    const seen = {};
    const out = [];
    shop.forEach(x => {
      if(!x || !x.n || GEAR_GROUPS.indexOf(x.g) < 0) return;
      const key = String(x.n).toLowerCase();
      if(seen[key]) return;
      seen[key] = true;
      out.push({ n: x.n, g: x.g, v: x.v || '' });
    });
    out.sort((a, b) => GEAR_GROUPS.indexOf(a.g) - GEAR_GROUPS.indexOf(b.g) || a.n.localeCompare(b.n, 'ru'));
    pickCache.gear = out;
    return out;
  }
  function spellList(){
    if(pickCache.spells) return pickCache.spells;
    const lib = window.LIBRARY;
    if(!lib || !Array.isArray(lib.spells)) return [];
    pickCache.spells = lib.spells.slice().sort((a, b) =>
      (Number(a.l) || 0) - (Number(b.l) || 0) || String(a.n || '').localeCompare(String(b.n || ''), 'ru'));
    return pickCache.spells;
  }
  function spellLevelLabel(l){
    return l === 0 ? 'Заговоры' : (l + '-й круг');
  }
  function spellClassTokens(s){
    return String((s && s.cls) || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  }
  function classSpellBaseFor(classes){
    const tokens = (classes || []).map(c => String((c && c.name) || '').trim().toLowerCase()).filter(Boolean);
    if(!tokens.length) return [];
    return spellList().filter(s => spellClassTokens(s).some(t => tokens.indexOf(t) >= 0));
  }
  function spellsByLevel(list){
    const groups = {};
    (list || []).forEach(s => {
      const l = Number(s.l) || 0;
      (groups[l] = groups[l] || []).push(s);
    });
    return Object.keys(groups).map(Number).sort((a, b) => a - b).map(l => ({
      level: l, label: spellLevelLabel(l),
      names: groups[l].map(s => s.n)
    }));
  }
  function spellMetaText(s){
    const lvl = Number(s && s.l) || 0;
    return [
      lvl === 0 ? 'Заговор' : (lvl + '-й круг'),
      (s && s.sc) || '',
      s && s.t ? 'Время: ' + s.t : '',
      s && s.r ? 'Дистанция: ' + s.r : '',
      s && s.c ? 'Компоненты: ' + s.c : '',
      s && s.d ? 'Длительность: ' + s.d : ''
    ].filter(Boolean).join(' · ');
  }
  function spellEntryHtml(s){
    const meta = spellMetaText(s);
    return '<div class="cs-spell"><div class="cs-spell-head"><b>' + esc(s.n || 'Заклинание') + '</b></div>' +
      (meta ? '<div class="cs-spell-meta">' + esc(meta) + '</div>' : '') +
      (s.desc ? '<div class="cs-spell-desc">' + esc(s.desc) + '</div>' : '') + '</div>';
  }
  function guideListHtml(items){
    return '<ul class="cs-guide-list">' + (items || []).map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>';
  }
  function buildGuidePageHtml(d, name, clsLine, chosenSpellList, sp, pageNo, totalPages){
    const fallbackGuide = { role:'Опирайтесь на умения класса и его сильные стороны.', tips:['Используйте ключевые умения класса в каждом бою.','Следите за ресурсами, которые восстанавливаются на отдыхе.'] };
    const entries = d.classEntries || [{ clsId:d.clsId, cls:d.cls, lvl:d.lvl, subShown:d.subShown, levels:d.levels }];
    const sg = SPECIES_GUIDES[d.sp && d.sp.name] || { role:'Опирайтесь на черты вида и скорость.', tips:['Учитывайте размер, скорость и черты вида при выборе позиции.','Используйте сильные стороны вида в исследовании и общении.'] };
    const subFeatNames = [];
    entries.forEach(e => (e.levels || []).forEach(l => (l.subFeats || []).forEach(x => { if(x && x.n && subFeatNames.indexOf(x.n) < 0) subFeatNames.push(x.n); })));
    const subEntries = entries.filter(e => e.subShown);
    const subText = subEntries.length
      ? (subFeatNames.length ? 'Ваши особенности подкласса: ' + subFeatNames.join('; ') + '. Применяйте их в каждом бою и не копите на потом.' : 'Подкласс выбран — используйте его особенности как основу тактики.')
      : 'Подкласс появится на 3 уровне. До этого опирайтесь на базовые умения класса.';
    const classGuides = entries.map(e => {
      const g = CLASS_GUIDES[e.clsId] || fallbackGuide;
      return entries.length > 1
        ? '<div class="cs-guide-class"><b>' + esc(e.cls.name) + ' ' + e.lvl + (e.subShown ? ' · ' + esc(e.subShown.name) : '') + '</b><div class="cs-guide-role">' + esc(g.role) + '</div>' + guideListHtml(g.tips) + '</div>'
        : '<div class="cs-guide-role">' + esc(g.role) + '</div>' + guideListHtml(g.tips);
    }).join('');
    const bgFeat = d.bg && d.bg.feat ? d.bg.feat : '';
    const bgTool = d.bg && d.bg.tool ? d.bg.tool : '';
    const spellSummary = chosenSpellList.length
      ? spellsByLevel(chosenSpellList).map(g => g.label + ' — ' + g.names.join(', ')).join('; ')
      : (sp ? 'Заклинания ещё не выбраны — подготовьте 2–3 основных приёма под задачи партии.' : 'У этого класса нет заклинаний — опирайтесь на умения и снаряжение.');
    const weaponSummary = (d.loadoutWeapons || []).length ? d.loadoutWeapons.map(w => w.n).join(', ') : 'оружие не выбрано';
    const gearNames = (d.loadoutGear || []).map(g => g.n);
    if(d.gearExtra) gearNames.push(d.gearExtra);
    const gearSummary = gearNames.length ? gearNames.join(', ') : 'снаряжение не выбрано';
    const spellTip = chosenSpellList.length
      ? 'Помните о концентрации: одновременно действует одно заклинание с концентрацией. Выберите 2–3 основных заклинания на бой и следите за ячейками.'
      : (sp ? 'Подготовьте заклинания в билдере и держите под рукой их список.' : 'Используйте классовые ресурсы и снаряжение по назначению.');
    return '<div class="cs-page cs-page-guide">' +
      '<header class="cs-sheet-head cs-head-compact">' +
        '<div class="cs-title-row">' +
          '<div class="cs-char-title"><span class="cs-lbl">Имя персонажа</span><h1>' + esc(name) + '</h1></div>' +
          '<div class="cs-head-box"><span class="cs-lbl">Класс и уровень</span><b>' + esc(clsLine) + '</b></div>' +
        '</div>' +
      '</header>' +
      '<section class="cs-box"><h2>Как играть: ' + esc(d.classLabel || (d.cls.name + ' ' + d.lvl)) + (d.subLine ? ' · ' + esc(d.subLine) : '') + '</h2>' +
        classGuides +
      '</section>' +
      '<div class="cs-two-col">' +
        '<div class="cs-col-left">' +
          '<section class="cs-box"><h2>Вид — ' + esc(d.sp.name) + '</h2>' +
            '<div class="cs-guide-role">' + esc(sg.role) + '</div>' + guideListHtml(sg.tips) +
            ((d.sp.traits && d.sp.traits.length) ? '<div class="cs-prof-line"><b>Черты вида:</b> ' + esc(d.sp.traits.join(', ')) + '</div>' : '') +
          '</section>' +
          '<section class="cs-box"><h2>Предыстория и навыки</h2>' +
            '<div class="cs-prof-line"><b>Предыстория:</b> ' + esc(d.bg.name) + (bgFeat ? ' — черта «' + esc(bgFeat) + '»' : '') + '</div>' +
            '<div class="cs-prof-line"><b>Навыки:</b> ' + esc(d.skills || '—') + '</div>' +
            (bgTool ? '<div class="cs-prof-line"><b>Инструмент:</b> ' + esc(bgTool) + '</div>' : '') +
            '<div class="cs-guide-role">Опирайтесь на навыки в сценах: предлагайте решения через то, что ваш герой умеет лучше всего.</div>' +
          '</section>' +
        '</div>' +
        '<div class="cs-col-right">' +
          '<section class="cs-box"><h2>Подкласс и ваши козыри</h2><div class="cs-guide-role">' + esc(subText) + '</div></section>' +
          '<section class="cs-box"><h2>Заклинания и снаряжение</h2>' +
            '<div class="cs-prof-line"><b>Заклинания:</b> ' + esc(spellSummary) + '</div>' +
            '<div class="cs-prof-line"><b>Оружие:</b> ' + esc(weaponSummary) + '</div>' +
            '<div class="cs-prof-line"><b>Снаряжение:</b> ' + esc(gearSummary) + '</div>' +
            '<div class="cs-guide-role">' + esc(spellTip) + '</div>' +
          '</section>' +
        '</div>' +
      '</div>' +
      '<section class="cs-box"><h2>Памятка за столом</h2>' +
        '<ul class="cs-guide-list cs-guide-cols">' +
          '<li>В ход есть перемещение, действие, бонусное действие и реакция (реакция — раз за раунд).</li>' +
          '<li>Концентрация: получив урон, сделайте спасбросок Телосложения (СЛ 10 или половина урона).</li>' +
          '<li>Короткий отдых возвращает часть ресурсов, продолжительный — хиты и кости хитов.</li>' +
          '<li>Описывайте действие и цель до броска; уточняйте у мастера укрытия и условия местности.</li>' +
          '<li>Помощь союзнику и контроль целей часто полезнее лишнего урона.</li>' +
          '<li>Не копите ресурсы на потом: используйте сильные умения в решающие моменты.</li>' +
        '</ul>' +
      '</section>' +
      '<footer class="cs-page-foot">Гайд по игре · страница ' + pageNo + ' из ' + totalPages + '</footer>' +
    '</div>';
  }
  function weaponProficient(cls, w){
    const raw = String((cls && cls.weapons) || '').toLowerCase();
    if(!raw) return false;
    return raw.split('|').some(part => {
      const s = part.trim();
      if(!s) return false;
      if(/всё|все|любое/.test(s)) return true;
      if(w.martial){
        if(!/воинск/.test(s)) return false;
        if(/со свойств|фехтовальн|лёгк/.test(s)) return w.finesse || w.light;
        return true;
      }
      return /простое/.test(s);
    });
  }
  function weaponStats(w, st, cls, pb){
    let ab = 'str';
    if(w.ranged) ab = 'dex';
    else if(w.finesse && mod(st.dex) > mod(st.str)) ab = 'dex';
    const m = mod(st[ab]);
    const prof = weaponProficient(cls, w);
    const dmg = (w.d1 ? diceRu(w.d1) : '—') + (w.d2 ? ' (' + diceRu(w.d2) + ')' : '') +
      (m ? ' ' + sgn(m) : '') + (w.dt ? ' ' + w.dt : '');
    const damageDice = w.d1 ? (w.d1 + (m ? sgn(m) : '')) : (m ? sgn(m) : '—');
    return { n: w.n, group: w.group, ranged: w.ranged, martial: w.martial, ab, prof, atk: m + (prof ? pb : 0), dmg, damageDice };
  }
  function renderWeaponPicker(){
    const box = $('charWeapons');
    if(!box) return;
    if(!window.LIBRARY){
      box.innerHTML = '<div class="hint">' + (libraryError ? 'Каталог оружия недоступен.' : 'Загрузка каталога…') + '</div>';
      return;
    }
    let html = '';
    let lastGroup = '';
    weaponList().forEach(w => {
      if(w.group !== lastGroup){
        lastGroup = w.group;
        html += '<div class="char-pick-group">' + esc(w.group) + '</div>';
      }
      const dice = w.d1 ? diceRu(w.d1) + (w.d2 ? '/' + diceRu(w.d2) : '') + (w.dt ? ' ' + w.dt : '') : '';
      html += '<label class="char-pick"><input type="checkbox" data-pick="weapon" value="' + esc(w.n) + '"' + (loadout.weapons.has(w.n) ? ' checked' : '') + '>' +
        '<span>' + esc(w.n) + '</span>' + (dice ? '<small>' + esc(dice) + '</small>' : '') + '</label>';
    });
    box.innerHTML = html || '<div class="hint">Каталог оружия недоступен.</div>';
  }
  function renderGearPicker(){
    const box = $('charGear');
    if(!box) return;
    const q = String(($('charGearSearch') && $('charGearSearch').value) || '').trim().toLowerCase();
    const list = gearList().filter(g => !q || String(g.n).toLowerCase().indexOf(q) >= 0 || String(g.g).toLowerCase().indexOf(q) >= 0);
    let html = '';
    let lastGroup = '';
    list.forEach(g => {
      if(g.g !== lastGroup){
        lastGroup = g.g;
        html += '<div class="char-pick-group">' + esc(g.g) + '</div>';
      }
      html += '<label class="char-pick"><input type="checkbox" data-pick="gear" value="' + esc(g.n) + '"' + (loadout.gear.has(g.n) ? ' checked' : '') + '>' +
        '<span>' + esc(g.n) + '</span>' + (g.v ? '<small>' + esc(g.v) + '</small>' : '') + '</label>';
    });
    box.innerHTML = html || '<div class="hint">Ничего не найдено.</div>';
  }
  function updateSpellHint(){
    const hint = $('charSpellHint');
    if(!hint) return;
    if(!window.LIBRARY){
      hint.textContent = libraryError ? 'Каталог заклинаний недоступен.' : 'Загрузка каталога заклинаний…';
      return;
    }
    const entries = getClassEntries(getData());
    const clsBase = classSpellBaseFor(entries.map(e => e.cls));
    const scope = $('charSpellScope') ? $('charSpellScope').value : 'class';
    let note = '';
    if(scope === 'class' && !clsBase.length){
      const names = entries.map(e => e.cls.name).join(', ');
      note = 'Для выбранных классов (' + names + ') в библиотеке нет отдельного списка — показаны все заклинания. ';
    }
    hint.textContent = note + 'Показано: ' + spellShown + ' · выбрано: ' + loadout.spells.size;
  }
  function renderSpellPicker(){
    const box = $('charSpells');
    if(!box) return;
    if(!window.LIBRARY){
      box.innerHTML = '<div class="hint">' + (libraryError ? 'Каталог заклинаний недоступен.' : 'Загрузка каталога…') + '</div>';
      spellShown = 0;
      updateSpellHint();
      return;
    }
    const entries = getClassEntries(getData());
    const scope = $('charSpellScope') ? $('charSpellScope').value : 'class';
    const clsBase = classSpellBaseFor(entries.map(e => e.cls));
    let base = (scope === 'class' && clsBase.length) ? clsBase : spellList();
    const lv = $('charSpellLevel') ? $('charSpellLevel').value : '';
    if(lv !== '') base = base.filter(s => (Number(s.l) || 0) === Number(lv));
    const q = String(($('charSpellSearch') && $('charSpellSearch').value) || '').trim().toLowerCase();
    if(q) base = base.filter(s => String(s.n || '').toLowerCase().indexOf(q) >= 0 || String(s.sc || '').toLowerCase().indexOf(q) >= 0);
    spellShown = base.length;
    let html = '';
    let lastLevel = -1;
    base.forEach(s => {
      const l = Number(s.l) || 0;
      if(l !== lastLevel){
        lastLevel = l;
        html += '<div class="char-pick-group">' + esc(spellLevelLabel(l)) + '</div>';
      }
      html += '<label class="char-pick"><input type="checkbox" data-pick="spell" value="' + esc(s.n) + '"' + (loadout.spells.has(s.n) ? ' checked' : '') + '>' +
        '<span>' + esc(s.n) + '</span>' + (s.sc ? '<small>' + esc(s.sc) + '</small>' : '') + '</label>';
    });
    box.innerHTML = html || '<div class="hint">Ничего не найдено.</div>';
    updateSpellHint();
  }
  function renderLoadoutPickers(){
    const entries = getClassEntries(getData());
    const clsBase = classSpellBaseFor(entries.map(e => e.cls));
    const scopeSel = $('charSpellScope');
    if(scopeSel && window.LIBRARY){
      if(!clsBase.length && scopeSel.value === 'class'){
        scopeSel.value = 'all';
        spellScopeAutoAll = true;
      } else if(clsBase.length && spellScopeAutoAll && scopeSel.value === 'all'){
        scopeSel.value = 'class';
        spellScopeAutoAll = false;
      }
    }
    renderWeaponPicker();
    renderGearPicker();
    renderSpellPicker();
  }
  function loadBuilderLibrary(){
    if(typeof window.ensureLibrary !== 'function'){ libraryError = true; return; }
    if(libraryLoading) return;
    if(window.LIBRARY){ renderLoadoutPickers(); return; }
    libraryError = false;
    libraryLoading = Promise.resolve().then(() => window.ensureLibrary()).then(() => {
      libraryLoading = null;
      pickCache.weapons = null;
      pickCache.spells = null;
      renderLoadoutPickers();
      preview();
    }).catch(() => {
      libraryLoading = null;
      libraryError = true;
      renderLoadoutPickers();
      preview();
    });
  }
  function resetLoadout(){
    loadout.weapons.clear(); loadout.spells.clear(); loadout.gear.clear();
    ['charGearExtra','charGearSearch','charSpellSearch','charSpellLevel'].forEach(id => { const el = $(id); if(el) el.value = ''; });
    if($('charSpellScope')) $('charSpellScope').value = 'class';
    renderLoadoutPickers();
  }
  function weaponLineText(d){
    return (d.loadoutWeapons || []).length
      ? d.loadoutWeapons.map(w => w.n + ' (' + sgn(w.atk) + ', ' + w.dmg + ')').join('; ')
      : '—';
  }
  function spellPickText(d){
    return (d.loadoutSpells || []).length
      ? spellsByLevel(d.loadoutSpells).map(g => g.label + ' — ' + g.names.join(', ')).join('; ')
      : '—';
  }
  function gearPickText(d){
    const names = (d.loadoutGear || []).map(g => g.n);
    if(d.gearExtra) names.push(d.gearExtra);
    return names.length ? names.join(', ') : '—';
  }

  function build(){
    const src = currentSource();
    const data = getData(src);
    const stats = finalScores();
    const entries = getClassEntries(data);
    const primary = entries[0];
    const clsId = primary.clsId;
    const cls = primary.cls;
    const lvl = primary.lvl;
    const totalLvl = entries.reduce((n, e) => n + e.lvl, 0);
    const multi = entries.length > 1;
    const bgId = $('charBackground') ? $('charBackground').value : '';
    const bg = data.backgrounds.find(b => b.id === bgId) || FALLBACK_BG;
    const spId = $('charSpecies') ? $('charSpecies').value : '';
    const sp = data.species.find(s => s.id === spId) || FALLBACK_SPECIES;
    const conMod = mod(stats.con), dexMod = mod(stats.dex), wisMod = mod(stats.wis);
    const avgHp = die => Math.max(1, Math.floor(die / 2) + 1 + conMod);
    const hp = Math.max(1, cls.die + conMod) + entries.reduce((sum, e, idx) => {
      const afterFirst = e.lvl - (idx === 0 ? 1 : 0);
      return sum + afterFirst * avgHp(e.cls.die);
    }, 0);
    const armor = ($('charArmor') && $('charArmor').value) || 'none';
    const shield = !!($('charShield') && $('charShield').checked);
    const sub = primary.sub;
    const subShown = primary.subShown;
    let ac;
    if(armor === 'heavy') ac = 16;
    else if(armor === 'medium') ac = 12 + Math.min(dexMod, 2);
    else if(armor === 'light') ac = 11 + dexMod;
    else if(clsId === 'barbarian') ac = 10 + dexMod + conMod;
    else if(clsId === 'monk') ac = 10 + dexMod + wisMod;
    else if(clsId === 'sorcerer' && sub && sub.id === 'draconic') ac = 13 + dexMod;
    else ac = 10 + dexMod;
    if(shield) ac += 2;
    const pb = 2 + Math.floor((totalLvl - 1) / 4);
    const levels = primary.levels;
    const keyFeatures = [];
    entries.forEach(e => e.levels.forEach(l => l.f.forEach(x => { if(x.n && keyFeatures.indexOf(x.n) < 0) keyFeatures.push(x.n); })));
    const feat = findFeat(bg.feat, data);
    const profCls = multi ? { weapons: entries.map(e => e.cls.weapons || '').join(' | ') } : cls;
    const loadoutWeapons = Array.from(loadout.weapons).map(n => {
      const w = weaponList().find(x => x.n === n);
      return w ? weaponStats(w, stats, profCls, pb) : null;
    }).filter(Boolean);
    const loadoutSpells = Array.from(loadout.spells).map(n => spellList().find(s => s.n === n)).filter(Boolean);
    const loadoutGear = Array.from(loadout.gear).map(n => gearList().find(g => g.n === n)).filter(Boolean);
    const gearExtra = $('charGearExtra') ? $('charGearExtra').value.trim() : '';
    const dataLabel = (entries.some(e => e.clsId === 'artificer') && String(data.label || '').indexOf('EFA') < 0)
      ? data.label + ' + EFA (Изобретатель)'
      : data.label;
    const classLabel = classLineOf(entries, false);
    const classLine = classLineOf(entries, true);
    const subEntries = entries.filter(e => e.subShown);
    const subLine = subEntries.length
      ? (multi ? subEntries.map(e => e.cls.name + ' — ' + e.subShown.name).join('; ') : subEntries[0].subShown.name)
      : '';
    const hitDice = multi ? entries.map(e => e.lvl + 'к' + e.cls.die).join(' / ') : (lvl + 'к' + cls.die);
    const toolParts = [];
    entries.forEach(e => { if(e.cls.tools) toolParts.push(e.cls.tools); });
    if(bg.tool) toolParts.push(bg.tool);
    const toolsLine = toolParts.filter((v, i, a) => v && a.indexOf(v) === i).join('; ') || '—';
    const classEquip = entries.map(e => multi ? (e.cls.name + ': ' + (e.cls.equip || '—')) : (e.cls.equip || '—')).join('; ');
    const d = {
      src, data, dataLabel, clsId, bgId, spId, lvl, totalLvl, multi, cls, bg, sp, sub, subShown, st:stats, hp, ac, pb, armor, shield,
      levels, classEntries: entries, classLabel, classLine, subLine, keyFeatures, feat, traitTexts: speciesTraitTexts(sp),
      saves: Array.isArray(cls.saves) ? cls.saves.join(', ') : '',
      skills: skillText(cls, bg),
      hitDice, toolsLine, classEquip,
      loadoutWeapons, loadoutSpells, loadoutGear, gearExtra,
      player: $('charPlayer') ? $('charPlayer').value.trim() : '',
      alignment: $('charAlign') ? $('charAlign').value.trim() : '',
      xp: $('charXp') ? $('charXp').value.trim() : ''
    };
    d.savesList = savesInfo(d);
    d.skillInfo = skillProfs(d);
    d.spell = spellInfo(d);
    d.spellSlots = multiclassSpellSlots(entries);
    d.slotLine = spellSlotsText(d);
    return d;
  }
  function statsLine(st){
    return KEYS.map(k => ABBR[k] + ' ' + st[k] + ' (' + sgn(mod(st[k])) + ')').join(' · ');
  }
  function renderLevels(d){
    const box = $('charLevels');
    if(!box) return;
    const entries = d.classEntries || [{ cls:d.cls, clsId:d.clsId, lvl:d.lvl, levels:d.levels, subShown:d.subShown }];
    const blocks = entries.map(e => {
      const rows = (e.levels || []).map(l => {
        const feats = l.f.map(x => '<div class="char-lvl-feat"><b>' + esc(x.n) + '</b>' + (x.d ? ' — ' + esc(x.d) : '') + '</div>').join('');
        const subHead = (l.level === 3 && e.subShown) ? '<div class="char-lvl-sub">Подкласс: <b>' + esc(e.subShown.name) + '</b></div>' : '';
        const subFeats = (l.subFeats || []).map(x => '<div class="char-lvl-feat char-lvl-subfeat"><b>' + esc(x.n) + '</b>' + (x.d ? ' — ' + esc(x.d) : '') + '</div>').join('');
        const choice = l.c ? '<div class="char-lvl-choice"><b>Выбор:</b> ' + esc(l.c) + '</div>' : '';
        if(!feats && !subFeats && !choice && !subHead) return '';
        return '<div class="char-lvl-row"><div class="char-lvl-num">' + l.level + '</div><div class="char-lvl-body">' + feats + subHead + subFeats + choice + '</div></div>';
      }).join('');
      const head = entries.length > 1
        ? '<div class="char-levels-head">' + esc(e.cls.name) + ' ' + e.lvl + (e.subShown ? ' · ' + esc(e.subShown.name) : '') + '</div>'
        : '';
      return head + (rows || '<div class="hint">Умения появятся после выбора класса.</div>');
    }).join('');
    box.innerHTML = '<div class="char-levels-head">Умения и выборы по уровням (1–' + (d.totalLvl || d.lvl) + ')</div>' + blocks;
  }
  function preview(){
    const d = build();
    const name = $('charName') ? $('charName').value.trim() || 'Новый герой' : 'Новый герой';
    const acNote = d.shield ? 'доспех + щит' : (d.armor === 'none' ? 'без брони' : 'доспех');
    const featLine = (d.bg.feat || '—') + (d.feat && d.feat.d ? ' — ' + d.feat.d : '');
    const saveLine = d.savesList.map(s => s.name + ' ' + sgn(s.bonus) + (s.proficient ? '*' : '')).join(' · ');
    const spellLine = d.spell ? ('Заклинания: ' + d.spell.name + ' · СЛ спасброска ' + d.spell.dc + ' · бонус атаки ' + sgn(d.spell.atk)) : '';
    const lines = [
      name + ' — ' + d.classLabel + (d.subLine ? ' (' + d.subLine + ')' : ''),
      d.sp.name + ' · ' + d.bg.name + ' · ' + d.dataLabel,
      'Хиты: ' + d.hp + ' · КД: ' + d.ac + ' (' + acNote + ') · Инициатива: ' + sgn(mod(d.st.dex)) + ' · БМ: +' + d.pb + ' · Скорость: ' + (d.sp.speed || 30) + ' фт',
      'Спасброски: ' + saveLine,
      'Навыки: ' + (d.skills || '—'),
      'Характеристики: ' + statsLine(d.st) + ' · Пассивная Внимательность: ' + d.skillInfo.passive
    ];
    if(spellLine || d.slotLine) lines.push([spellLine, d.slotLine].filter(Boolean).join(' · '));
    lines.push(
      'Оружие: ' + weaponLineText(d),
      'Выбранные заклинания: ' + spellPickText(d),
      'Снаряжение: ' + gearPickText(d),
      'Ключевые умения: ' + (d.keyFeatures.slice(-4).join('; ') || '—'),
      'Черта предыстории: ' + featLine,
      'Черты вида: ' + ((d.sp.traits || []).join(', ') || '—')
    );
    if($('charPreview')) $('charPreview').textContent = lines.join('\n');
    renderLevels(d);
  }
  function randomName(){
    const tables = window.NAME_TABLES || {};
    const spId = $('charSpecies') ? $('charSpecies').value : 'human';
    let key = CULTURE_BY_SPECIES[spId];
    if(!key){
      const pool = ['western','slavic','norse','desert','isles'];
      key = pool[Math.floor(Math.random() * pool.length)];
    }
    const t = tables[key] || tables.slavic || tables.western;
    if(!t) return 'Новый герой';
    const arr = Math.random() < 0.5 ? t.male : t.female;
    const first = (arr && arr.length) ? arr[Math.floor(Math.random() * arr.length)] : 'Герой';
    const last = (t.last && t.last.length) ? ' ' + t.last[Math.floor(Math.random() * t.last.length)] : '';
    return first + last;
  }
  function randomHero(){
    const data = getData();
    if(data.species.length && $('charSpecies')) $('charSpecies').value = data.species[Math.floor(Math.random() * data.species.length)].id;
    if(data.backgrounds.length && $('charBackground')) $('charBackground').value = data.backgrounds[Math.floor(Math.random() * data.backgrounds.length)].id;
    if(data.classes.length && $('charClass')) $('charClass').value = data.classes[Math.floor(Math.random() * data.classes.length)].id;
    fillSubclasses();
    const subs = subclassesFor($('charClass') ? $('charClass').value : 'fighter');
    if(subs.length && $('charSubclass')) $('charSubclass').value = subs[Math.floor(Math.random() * subs.length)].id;
    multiClasses = [];
    renderMultiClasses();
    fillBonusSelects();
    if($('charMethod')) $('charMethod').value = 'standard';
    if($('charArmor')) $('charArmor').value = guessArmor($('charClass') ? $('charClass').value : 'fighter');
    if($('charShield')) $('charShield').checked = false;
    rollSet = null;
    resetLoadout();
    if($('charName')) $('charName').value = randomName();
    applyMethod();
  }
  function initSource(){
    const sel = $('charSource');
    if(!sel) return;
    let v = '';
    try{ v = window.ShiraStore ? (window.ShiraStore.text(SRC_KEY) || '') : ''; }catch(e){}
    sel.value = (v === 'xphb' && window.XPHB_CHARS) ? 'xphb' : 'srd';
  }
  function open(){
    initSource();
    fill();
    if(!$('charSpecies') || !$('charSpecies').options.length) return;
    if($('charName')) $('charName').value = '';
    if($('charLevel')) $('charLevel').value = '1';
    fillSubclasses();
    fillBonusSelects();
    if($('charMethod')) $('charMethod').value = 'standard';
    if($('charArmor')) $('charArmor').value = guessArmor($('charClass') ? $('charClass').value : 'fighter');
    if($('charShield')) $('charShield').checked = false;
    rollSet = null;
    multiClasses = [];
    resetLoadout();
    renderMultiClasses();
    loadBuilderLibrary();
    applyMethod();
    openModal(modal, document.getElementById('addPcTop'));
    setTimeout(() => { if($('charName')) $('charName').focus(); }, 40);
  }
  function fullFeatureText(d){
    const entries = d.classEntries || [{ cls:d.cls, lvl:d.lvl, levels:d.levels, sub:d.sub, subShown:d.subShown }];
    return entries.map(e => {
      const rows = (e.levels || []).map(l => {
        const parts = l.f.map(x => x.n + (x.d ? ' — ' + x.d : ''));
        if(l.subFeats && l.subFeats.length) parts.push('Подкласс «' + (e.subShown ? e.subShown.name : '') + '»: ' + l.subFeats.map(x => x.n + (x.d ? ' — ' + x.d : '')).join('; '));
        if(!parts.length && !l.c) return null;
        let line = l.level + ': ' + (parts.join(' ') || '—');
        if(l.c) line += '\n   Выбор: ' + l.c;
        return line;
      }).filter(Boolean).join('\n');
      return entries.length > 1 ? (e.cls.name + ' ' + e.lvl + (e.subShown ? ' (' + e.subShown.name + ')' : '') + ':\n' + (rows || '—')) : rows;
    }).filter(Boolean).join('\n\n');
  }
  function traitText(sp, traitTexts){
    const names = Array.isArray(sp.traits) ? sp.traits : [];
    if(!names.length) return '—';
    return names.map(n => n + (traitTexts && traitTexts[n] ? ' — ' + traitTexts[n] : '')).join('\n');
  }
  function create(){
    const d = build();
    const name = $('charName') ? $('charName').value.trim() || 'Новый герой' : 'Новый герой';
    const line = statsLine(d.st);
    const b = makeBlock('pc', name);
    Object.assign(b, freeCascadePos());
    b.props = {
      'Класс': d.classLabel, 'Раса': d.sp.name,
      'Предыстория': d.bg.name, 'HP': d.hp, 'Броня КК': d.ac,
      'Инициат': sgn(mod(d.st.dex)), 'БМ': '+' + d.pb, 'Скорость': (d.sp.speed || 30) + ' фт'
    };
    if(d.subLine) b.props['Подкласс'] = d.subLine;
    if(d.player) b.props['Игрок'] = d.player;
    if(d.alignment) b.props['Мировоззрение'] = d.alignment;
    if(d.xp) b.props['Опыт'] = d.xp;
    b.stats = KEYS.map(k => d.st[k]);
    b.res = [{name:'Вдохновение',cur:1,max:1},{name:'Кости хитов',cur:d.totalLvl || d.lvl,max:d.totalLvl || d.lvl}];
    if(d.loadoutWeapons && d.loadoutWeapons.length){
      b.attacks = d.loadoutWeapons.map(w => ({ name: w.n, attack: sgn(w.atk), damage: w.damageDice }));
      b.attack = b.attacks[0].attack;
      b.damage = b.attacks[0].damage;
    }
    if(d.loadoutSpells && d.loadoutSpells.length){
      b.spells = d.loadoutSpells.map(s => ({
        n: s.n || '', l: Number(s.l) || 0, sc: s.sc || '', t: s.t || '',
        r: s.r || '', c: s.c || '', d: s.d || '', desc: s.desc || ''
      }));
    }
    b.text = 'Спасброски: ' + (d.saves || '—') + '\n' +
      'Навыки: ' + (d.skills || '—') + '\n' +
      'Характеристики: ' + line + '\n' +
      (d.classLine ? 'Классы и подклассы: ' + d.classLine + '\n' : '') +
      (d.slotLine ? d.slotLine + '\n' : '') + '\n' +
      'Умения по уровням:\n' + (fullFeatureText(d) || '—') + '\n\n' +
      'Черты вида (' + d.sp.name + '):\n' + traitText(d.sp, d.traitTexts) + '\n\n' +
      'Предыстория (' + d.bg.name + '): ' + (d.bg.feat || '—') + (d.feat && d.feat.d ? ' — ' + d.feat.d : '') +
      (d.bg.tool ? '\nИнструмент: ' + d.bg.tool : '') +
      (d.bg.equip ? '\nСнаряжение предыстории: ' + d.bg.equip : '') + '\n' +
      'Снаряжение класса: ' + (d.classEquip || d.cls.equip || '—') + '\n' +
      'Оружие: ' + weaponLineText(d) + '\n' +
      'Выбранные заклинания: ' + spellPickText(d) + '\n' +
      'Выбранное снаряжение: ' + gearPickText(d) + '\n' +
      'Источник данных: ' + d.dataLabel;
    blocks.push(b);
    save(); render(); showTab('chars');
    closeModal(modal);
    toast('Персонаж создан');
  }
  function buildPrintSheet(d, name){
    const sheet = document.createElement('article');
    sheet.className = 'print-sheet char-sheet cs-classic';
    const saves = d.savesList || savesInfo(d);
    const skillInfo = d.skillInfo || skillProfs(d);
    const sp = d.spell || spellInfo(d);
    const subName = d.subShown ? d.subShown.name : '';
    const clsLine = d.classLine || (d.cls.name + ' ' + d.lvl + (subName ? ' · ' + subName : ''));
    const meta = [];
    meta.push('<span><i>Вид</i><b>' + esc(d.sp.name) + '</b></span>');
    meta.push('<span><i>Предыстория</i><b>' + esc(d.bg.name) + '</b></span>');
    if(d.player) meta.push('<span><i>Игрок</i><b>' + esc(d.player) + '</b></span>');
    if(d.alignment) meta.push('<span><i>Мировоззрение</i><b>' + esc(d.alignment) + '</b></span>');
    if(d.xp) meta.push('<span><i>Опыт</i><b>' + esc(d.xp) + '</b></span>');
    const abilitiesHtml = KEYS.map(k => {
      const sv = saves.find(x => x.key === k) || { bonus: mod(d.st[k]), proficient: false };
      return '<div class="cs-ability">' +
        '<div class="cs-ability-name">' + FULL[k] + '</div>' +
        '<div class="cs-ability-score">' + d.st[k] + '</div>' +
        '<div class="cs-ability-mod">' + sgn(mod(d.st[k])) + '</div>' +
        '<div class="cs-ability-save"><span class="cs-prof' + (sv.proficient ? ' on' : '') + '"></span> Спас ' + sgn(sv.bonus) + '</div>' +
        '</div>';
    }).join('');
    const savesHtml = saves.map(sv =>
      '<li class="cs-save"><span class="cs-prof' + (sv.proficient ? ' on' : '') + '"></span><span>' + esc(sv.name) + '</span><b>' + sgn(sv.bonus) + '</b></li>'
    ).join('');
    const skillsHtml = skillInfo.list.map(sk =>
      '<li class="cs-skill"><span class="cs-prof' + (sk.proficient ? ' on' : '') + '"></span><span class="cs-skill-name">' + esc(sk.name) + '</span>' +
      '<span class="cs-skill-ab">' + esc(sk.abbr) + '</span><b class="cs-skill-bonus">' + sgn(sk.bonus) + '</b></li>'
    ).join('');
    const sheetEntries = d.classEntries || [{ cls:d.cls, lvl:d.lvl, levels:d.levels, subShown:d.subShown }];
    const lvlHtml = sheetEntries.map(e => {
      const eSubName = e.subShown ? e.subShown.name : '';
      const rows = (e.levels || []).map(l => {
        const parts = l.f.map(x => '<div class="cs-f"><b>' + esc(x.n) + '.</b> ' + esc(x.d || '') + '</div>');
        if(l.subFeats && l.subFeats.length){
          parts.push('<div class="cs-f cs-subtag">' + esc(eSubName || 'Подкласс') + '</div>');
          l.subFeats.forEach(x => parts.push('<div class="cs-f cs-f-sub"><b>' + esc(x.n) + '.</b> ' + esc(x.d || '') + '</div>'));
        }
        if(!parts.length && !l.c) return '';
        return '<div class="cs-flvl"><div class="cs-flvl-n">' + l.level + '</div><div class="cs-flvl-b">' + parts.join('') +
          (l.c ? '<div class="cs-f-choice"><b>Выбор:</b> ' + esc(l.c) + '</div>' : '') + '</div></div>';
      }).join('');
      const head = sheetEntries.length > 1
        ? '<div class="cs-f cs-class-head"><b>' + esc(e.cls.name) + ' ' + e.lvl + '</b>' + (eSubName ? ' · ' + esc(eSubName) : '') + '</div>'
        : '';
      return head + rows;
    }).join('');
    const traitNames = Array.isArray(d.sp.traits) ? d.sp.traits : [];
    const traitsHtml = traitNames.length
      ? '<ul class="cs-traits">' + traitNames.map(n => '<li><b>' + esc(n) + '.</b>' + (d.traitTexts[n] ? ' ' + esc(d.traitTexts[n]) : '') + '</li>').join('') + '</ul>'
      : '<div>—</div>';
    const spellHtml = (sp
      ? '<div class="cs-spell-info"><span><b>Характеристика:</b> ' + esc(sp.name) + '</span><span><b>СЛ спасброска:</b> ' + sp.dc + '</span><span><b>Бонус атаки:</b> ' + sgn(sp.atk) + '</span></div>'
      : '<div class="cs-spell-info"><span>Заклинания этим классом не предусмотрены.</span></div>') +
      (d.slotLine ? '<div class="cs-spell-info cs-spell-slots"><span>' + esc(d.slotLine) + '</span></div>' : '');
    const weaponRows = (d.loadoutWeapons || []).map(w =>
      '<tr class="cs-w-row"><td>' + esc(w.n) + '</td><td>' + sgn(w.atk) + '</td><td>' + esc(w.dmg) + '</td></tr>'
    ).join('');
    const blankRows = '<tr><td>&nbsp;</td><td></td><td></td></tr>'.repeat(Math.max(0, 4 - ((d.loadoutWeapons || []).length)));
    const chosenSpellList = (d.loadoutSpells || []).filter(Boolean);
    const SPELL_PAGE_WEIGHT = 4800;
    const spellChunks = [];
    (() => {
      if(!chosenSpellList.length) return;
      let page = [];
      let weight = 0;
      const flush = () => { if(page.length){ spellChunks.push(page); page = []; weight = 0; } };
      spellsByLevel(chosenSpellList).forEach(g => {
        const items = chosenSpellList.filter(s => (Number(s.l) || 0) === g.level);
        items.forEach(s => {
          const w = 340 + String(s.desc || '').length;
          if(page.length && weight + w > SPELL_PAGE_WEIGHT) flush();
          let grp = page.length ? page[page.length - 1] : null;
          if(!grp || grp.level !== g.level){ grp = { level: g.level, label: g.label, items: [] }; page.push(grp); }
          grp.items.push(s);
          weight += w;
        });
      });
      flush();
    })();
    const totalPages = 3 + spellChunks.length;
    const foot = (label, num) => '<footer class="cs-page-foot">' + esc(label) + ' · страница ' + num + ' из ' + totalPages + '</footer>';
    const spellPages = spellChunks.map((chunks, idx) =>
      '<div class="cs-page cs-page-spells">' +
        '<header class="cs-sheet-head cs-head-compact">' +
          '<div class="cs-title-row">' +
            '<div class="cs-char-title"><span class="cs-lbl">Имя персонажа</span><h1>' + esc(name) + '</h1></div>' +
            '<div class="cs-head-box"><span class="cs-lbl">Класс и уровень</span><b>' + esc(clsLine) + '</b></div>' +
          '</div>' +
        '</header>' +
        '<section class="cs-box"><h2>Заклинания' + (spellChunks.length > 1 ? ' · часть ' + (idx + 1) + ' из ' + spellChunks.length : '') + '</h2>' +
          '<div class="cs-chosen-spells">' + chunks.map(grp =>
            '<div class="cs-sp-group"><div class="cs-sp-level">' + esc(grp.label) + '</div>' + grp.items.map(spellEntryHtml).join('') + '</div>'
          ).join('') + '</div>' +
        '</section>' +
        foot('Заклинания', 2 + idx) +
      '</div>'
    );
    const chosenGearNames = (d.loadoutGear || []).map(g => g.n);
    if(d.gearExtra) chosenGearNames.push(d.gearExtra);
    const chosenGearHtml = chosenGearNames.length
      ? '<section class="cs-box"><h2>Выбранное снаряжение</h2><div class="cs-prof-line">' + esc(chosenGearNames.join(', ')) + '</div></section>'
      : '';
    const toolsLine = d.toolsLine || ([d.cls.tools, d.bg.tool].filter(Boolean).join('; ') || '—');
    const armorLine = sheetEntries.map(e => d.multi ? e.cls.name + ': ' + (e.cls.armor || '—') : (e.cls.armor || '—')).join('; ');
    const weaponProfLine = sheetEntries.map(e => d.multi ? e.cls.name + ': ' + (e.cls.weapons || '—') : (e.cls.weapons || '—')).join('; ');
    const page1 =
      '<div class="cs-page cs-page-1">' +
        '<header class="cs-sheet-head">' +
          '<div class="cs-title-row">' +
            '<div class="cs-char-title"><span class="cs-lbl">Имя персонажа</span><h1>' + esc(name) + '</h1></div>' +
            '<div class="cs-head-box"><span class="cs-lbl">Класс и уровень</span><b>' + esc(clsLine) + '</b></div>' +
          '</div>' +
          '<div class="cs-head-meta">' + meta.join('') + '</div>' +
        '</header>' +
        '<section class="cs-abilities">' + abilitiesHtml + '</section>' +
        '<div class="cs-two-col">' +
          '<div class="cs-col-left">' +
            '<section class="cs-box"><h2>Боевые показатели</h2>' +
              '<div class="cs-combat-grid">' +
                '<div><span>Класс доспеха</span><b>' + d.ac + '</b></div>' +
                '<div><span>Инициатива</span><b>' + sgn(mod(d.st.dex)) + '</b></div>' +
                '<div><span>Скорость</span><b>' + (d.sp.speed || 30) + ' фт</b></div>' +
                '<div><span>Хиты (макс.)</span><b>' + d.hp + '</b></div>' +
                '<div><span>Кости хитов</span><b>' + esc(d.hitDice || (d.lvl + 'к' + d.cls.die)) + '</b></div>' +
                '<div><span>Бонус мастерства</span><b>+' + d.pb + '</b></div>' +
              '</div>' +
              '<div class="cs-hp-fields"><span>Текущие хиты: __________ / ' + d.hp + '</span><span>Временные: ______</span></div>' +
            '</section>' +
            '<section class="cs-box"><h2>Спасброски</h2><ul class="cs-saves">' + savesHtml + '</ul></section>' +
            '<section class="cs-box"><h2>Чувства и защита</h2>' +
              '<div class="cs-prof-line">Пассивная Внимательность: <b>' + skillInfo.passive + '</b></div>' +
              '<div class="cs-prof-line">Сопротивления: __________________</div>' +
              '<div class="cs-prof-line">Иммунитеты: ___________________</div>' +
            '</section>' +
          '</div>' +
          '<div class="cs-col-right">' +
            '<section class="cs-box"><h2>Навыки</h2><ul class="cs-skills">' + skillsHtml + '</ul></section>' +
          '</div>' +
        '</div>' +
        '<section class="cs-box"><h2>Атаки и заклинания</h2>' + spellHtml +
          '<table class="cs-table"><thead><tr><th>Название</th><th>Бонус атаки / СЛ</th><th>Урон / эффект</th></tr></thead><tbody>' + weaponRows + blankRows + '</tbody></table>' +
        '</section>' +
        foot('Классический лист персонажа D&D 5.5', 1) +
      '</div>';
    const page2 =
      '<div class="cs-page cs-page-2">' +
        '<header class="cs-sheet-head cs-head-compact">' +
          '<div class="cs-title-row">' +
            '<div class="cs-char-title"><span class="cs-lbl">Имя персонажа</span><h1>' + esc(name) + '</h1></div>' +
            '<div class="cs-head-box"><span class="cs-lbl">Класс и уровень</span><b>' + esc(clsLine) + '</b></div>' +
          '</div>' +
        '</header>' +
        '<section class="cs-box"><h2>Умения и особенности</h2><div class="cs-features">' + (lvlHtml || '—') + '</div></section>' +
        '<div class="cs-two-col">' +
          '<div class="cs-col-left">' +
            '<section class="cs-box"><h2>Черты вида — ' + esc(d.sp.name) + '</h2>' + traitsHtml + '</section>' +
            '<section class="cs-box"><h2>Владения и языки</h2>' +
              '<div class="cs-prof-line"><b>Доспехи:</b> ' + esc(armorLine) + '</div>' +
              '<div class="cs-prof-line"><b>Оружие:</b> ' + esc(weaponProfLine) + '</div>' +
              '<div class="cs-prof-line"><b>Инструменты:</b> ' + esc(toolsLine) + '</div>' +
              '<div class="cs-prof-line"><b>Языки:</b> ______________________________</div>' +
            '</section>' +
          '</div>' +
          '<div class="cs-col-right">' +
            '<section class="cs-box"><h2>Предыстория — ' + esc(d.bg.name) + '</h2>' +
              '<div class="cs-prof-line"><b>Черта:</b> ' + esc(d.bg.feat || '—') + (d.feat && d.feat.d ? ' — ' + esc(d.feat.d) : '') + '</div>' +
              (d.bg.tool ? '<div class="cs-prof-line"><b>Инструмент:</b> ' + esc(d.bg.tool) + '</div>' : '') +
              (d.bg.equip ? '<div class="cs-prof-line"><b>Снаряжение:</b> ' + esc(d.bg.equip) + '</div>' : '') +
            '</section>' +
            '<section class="cs-box"><h2>Снаряжение класса</h2><div class="cs-prof-line">' + esc(d.classEquip || d.cls.equip || '—') + '</div></section>' +
            chosenGearHtml +
          '</div>' +
        '</div>' +
        '<section class="cs-box"><h2>Личность</h2><div class="cs-personality">' +
          '<div><b>Черты характера</b><span></span><span></span><span></span></div>' +
          '<div><b>Идеалы</b><span></span><span></span><span></span></div>' +
          '<div><b>Привязанности</b><span></span><span></span><span></span></div>' +
          '<div><b>Слабости</b><span></span><span></span><span></span></div>' +
        '</div></section>' +
        foot('Источник данных: ' + d.dataLabel, 2 + spellChunks.length) +
      '</div>';
    const guidePage = buildGuidePageHtml(d, name, clsLine, chosenSpellList, sp, 3 + spellChunks.length, totalPages);
    sheet.innerHTML = [page1, ...spellPages, page2, guidePage].join('');
    return sheet;
  }
  function exportPdf(){
    const d = build();
    const name = $('charName') ? $('charName').value.trim() || 'Новый герой' : 'Новый герой';
    const sheet = buildPrintSheet(d, name);
    if(typeof window.openPrintSheets === 'function'){
      window.openPrintSheets([sheet], 'Экспорт в PDF — ' + name);
    } else {
      toast('Печать недоступна');
    }
  }

  function onAbilInput(){
    updatePoints(); updateMods(); preview();
  }
  function onAbilChange(e){
    const el = e.target.closest ? e.target.closest('[data-abil]') : null;
    if(!el) return;
    const method = $('charMethod').value;
    let v = parseInt(el.value, 10);
    if(isNaN(v)) v = 8;
    if(method === 'pointbuy'){
      v = Math.max(8, Math.min(15, v));
      const base = readBase(); base[el.dataset.abil] = 8;
      let spent = 0;
      KEYS.forEach(k => { spent += POINT_COST[Math.max(8, Math.min(15, base[k]))] || 0; });
      let nv = v;
      while(nv > 8 && spent + (POINT_COST[nv] || 0) > 27) nv--;
      el.value = nv;
    } else if(method === 'manual'){
      el.value = Math.max(8, Math.min(18, v));
    } else return;
    onAbilInput();
  }

  $('addPcTop')?.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); open(); }, true);
  $('addPc')?.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); open(); }, true);
  $('characterClose')?.addEventListener('click', () => closeModal(modal));
  modal.addEventListener('click', e => { if(e.target === modal) closeModal(modal); });
  $('charName')?.addEventListener('input', preview);
  $('charName')?.addEventListener('change', preview);
  ['input','change'].forEach(ev => {
    $('charLevel')?.addEventListener(ev, () => { renderMultiClasses(); preview(); });
  });
  $('charSource')?.addEventListener('change', () => {
    const v = currentSource();
    try{ if(window.ShiraStore) window.ShiraStore.setText(SRC_KEY, v); }catch(e){}
    fill();
    fillBonusSelects();
    if($('charArmor')) $('charArmor').value = guessArmor($('charClass') ? $('charClass').value : 'fighter');
    renderMultiClasses();
    renderLoadoutPickers();
    applyMethod();
  });
  $('charSpecies')?.addEventListener('change', preview);
  $('charBackground')?.addEventListener('change', () => { fillBonusSelects(); updateMods(); preview(); });
  $('charClass')?.addEventListener('change', () => {
    fillSubclasses();
    if($('charArmor')) $('charArmor').value = guessArmor($('charClass').value);
    renderMultiClasses();
    renderLoadoutPickers();
    if($('charMethod') && ($('charMethod').value === 'standard' || $('charMethod').value === 'roll')) applyMethod();
    updateMods(); preview();
  });
  $('charMultiAdd')?.addEventListener('click', () => {
    const data = getData();
    const primaryId = $('charClass') ? $('charClass').value : 'fighter';
    const pool = data.classes.filter(c => c.id !== primaryId && !multiClasses.some(m => m.clsId === c.id));
    if(!pool.length || multiClasses.length >= MAX_MULTI_EXTRA) return;
    multiClasses.push({ clsId: pool[0].id, lvl: 1, subId: '' });
    renderMultiClasses();
    renderLoadoutPickers();
    preview();
  });
  $('charMultiList')?.addEventListener('change', e => {
    const row = e.target.closest ? e.target.closest('[data-multi-idx]') : null;
    if(!row) return;
    const idx = parseInt(row.getAttribute('data-multi-idx'), 10);
    const m = multiClasses[idx];
    if(!m) return;
    if(e.target.matches('[data-multi-cls]')){ m.clsId = e.target.value; m.subId = ''; renderMultiClasses(); renderLoadoutPickers(); }
    else if(e.target.matches('[data-multi-lvl]')){ m.lvl = parseInt(e.target.value, 10) || 1; renderMultiClasses(); }
    else if(e.target.matches('[data-multi-sub]')){ m.subId = e.target.value; }
    preview();
  });
  $('charMultiList')?.addEventListener('click', e => {
    const del = e.target.closest ? e.target.closest('[data-multi-del]') : null;
    if(!del) return;
    const row = del.closest('[data-multi-idx]');
    const idx = row ? parseInt(row.getAttribute('data-multi-idx'), 10) : -1;
    if(idx < 0 || !multiClasses[idx]) return;
    multiClasses.splice(idx, 1);
    renderMultiClasses();
    renderLoadoutPickers();
    preview();
  });
  $('charSubclass')?.addEventListener('change', preview);
  $('charMethod')?.addEventListener('change', () => applyMethod());
  $('charArmor')?.addEventListener('change', preview);
  $('charShield')?.addEventListener('change', preview);
  ['charBonus2','charBonus1'].forEach(id => {
    const el = $(id); if(!el) return;
    el.addEventListener('change', () => {
      const s2 = $('charBonus2'), s1 = $('charBonus1');
      if(s2 && s1 && s2.value === s1.value){
        const alt = Array.prototype.find.call(s2.options, o => o.value !== s2.value);
        if(alt) s1.value = alt.value;
      }
      updateMods(); preview();
    });
  });
  KEYS.forEach(k => {
    const el = $('char' + cap(k));
    if(!el) return;
    el.addEventListener('input', onAbilInput);
    el.addEventListener('change', onAbilChange);
  });
  $('charRandomName')?.addEventListener('click', () => { if($('charName')) $('charName').value = randomName(); preview(); });
  $('charRandom')?.addEventListener('click', () => { randomHero(); });
  $('charRollStats')?.addEventListener('click', () => {
    if($('charMethod')) $('charMethod').value = 'roll';
    rollSet = null;
    applyMethod(true);
  });
  ['charWeapons','charSpells','charGear'].forEach(id => {
    const box = $(id);
    if(!box) return;
    box.addEventListener('change', e => {
      const cb = e.target;
      if(!cb || !cb.matches || !cb.matches('input[data-pick]')) return;
      const kind = cb.getAttribute('data-pick');
      const set = kind === 'weapon' ? loadout.weapons : (kind === 'spell' ? loadout.spells : loadout.gear);
      if(cb.checked) set.add(cb.value); else set.delete(cb.value);
      if(kind === 'spell') updateSpellHint();
      preview();
    });
  });
  $('charSpellScope')?.addEventListener('change', () => { spellScopeAutoAll = false; renderSpellPicker(); });
  $('charSpellLevel')?.addEventListener('change', renderSpellPicker);
  $('charSpellSearch')?.addEventListener('input', renderSpellPicker);
  $('charGearSearch')?.addEventListener('input', renderGearPicker);
  $('charGearExtra')?.addEventListener('input', preview);
  $('charCreate')?.addEventListener('click', create);
  $('charExportPdf')?.addEventListener('click', exportPdf);
  $('charBlank')?.addEventListener('click', () => { addBlock('pc'); closeModal(modal); });
  window.openCharacterBuilder = open;
})();
