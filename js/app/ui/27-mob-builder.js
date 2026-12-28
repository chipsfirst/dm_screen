import { modOf, signed } from '../core/02-rules.js';
import { escapeHtml } from './02-render-fields.js';
import { mobPreviewSheetHtml } from './02-render-sheet.js';
import { loadCustomMonsters, saveCustomMonsters } from '../data/09-statblock-import.js';
/* ════════════ Полноценный конструктор монстров D&D 5.5 ════════════
   Основные поля, способности, спасброски, CR/XP/БМ, приёмы по категориям,
   живой предпросмотр статблока, сохранение на ширму, в бестиарий и правка существующих карточек. */
(function(){
  const modal = document.getElementById('mobBuilderModal');
  if(!modal) return;
  const $ = id => document.getElementById(id);
  const AB_KEYS = ['Str','Dex','Con','Int','Wis','Cha'];
  const AB_SHORT = { Str:'Сил', Dex:'Лов', Con:'Тел', Int:'Инт', Wis:'Муд', Cha:'Хар' };
  const CR_LIST = ['0','1/8','1/4','1/2','1','2','3','4','5','6','7','8','9','10','11','12','13','14','15','16','17','18','19','20','21','22','23','24','25','26','27','28','29','30'];
  const CR_XP = { '0':10, '1/8':25, '1/4':50, '1/2':100, '1':200, '2':450, '3':700, '4':1100, '5':1800, '6':2300, '7':2900, '8':3900, '9':5000, '10':5900, '11':7200, '12':8400, '13':10000, '14':11500, '15':13000, '16':15000, '17':18000, '18':20000, '19':22000, '20':25000, '21':33000, '22':41000, '23':50000, '24':62000, '25':75000, '26':90000, '27':105000, '28':120000, '29':135000, '30':155000 };
  const TAGS = [
    ['Черты','Черты'],
    ['Действия','Действия'],
    ['Бонус','Бонусные действия'],
    ['Реакция','Реакции'],
    ['Легендарные','Легендарные действия'],
    ['Логово','Действия логова'],
    ['Мифические','Мифические действия']
  ];
  const DAMAGE_TYPES = [
    ['slashing','Рубящий','рубящего урона'],
    ['piercing','Колющий','колющего урона'],
    ['bludgeoning','Дробящий','дробящего урона'],
    ['fire','Огонь','огненного урона'],
    ['cold','Холод','холодного урона'],
    ['lightning','Электричество','электрического урона'],
    ['thunder','Звук','звукового урона'],
    ['poison','Яд','ядовитого урона'],
    ['acid','Кислота','кислотного урона'],
    ['necrotic','Некротический','некротического урона'],
    ['radiant','Излучение','урона излучением'],
    ['force','Силовой','силового урона'],
    ['psychic','Психический','психического урона']
  ];
  const DMG_PHRASE = {};
  DAMAGE_TYPES.forEach(t => { DMG_PHRASE[t[0]] = t[2]; });

  const TRAIT_CATALOG = [
    { name:'Тёмное зрение', text:'Тёмное зрение на 60 футов.' },
    { name:'Острые чувства', text:'Преимущество на проверки Восприятия, полагающиеся на слух или обоняние.' },
    { name:'Тактика стаи', text:'Преимущество на бросок атаки по существу, если рядом с ним в пределах 5 футов находится хотя бы один дееспособный союзник монстра.' },
    { name:'Сопротивление магии', text:'Преимущество на спасброски от заклинаний и других магических эффектов.' },
    { name:'Неумолимый', text:'Если урон опускает хиты монстра до 0, но не убивает его сразу, он вместо этого остаётся с 1 хитом. Монстр может использовать эту черту 1 раз в день.' },
    { name:'Регенерация', text:'В начале своего хода монстр восстанавливает 10 хитов, если у него есть хотя бы 1 хит и он не получал урон кислотой или огнём с прошлого хода.' },
    { name:'Уход от удара', text:'Когда монстр видит атакующего в пределах 5 футов, он может реакцией добавить 2 к КД против этой атаки.' },
    { name:'Паучье лазание', text:'Монстр может лазать по сложным поверхностям, включая потолки, не совершая проверок.' },
    { name:'Чувствительность к солнцу', text:'Находясь на солнечном свету, монстр совершает броски атаки с помехой, а также проверки Восприятия, полагающиеся на зрение.' },
    { name:'Осадный монстр', text:'Урон монстра по объектам и сооружениям удваивается.' },
    { name:'Легендарное сопротивление', text:'Если монстр проваливает спасбросок, он может вместо этого выбрать успех. Монстр может использовать эту черту 3 раза в день.' },
    { name:'Нежить', text:'Монстр не нуждается в воздухе, еде и сне и имеет иммунитет к яду.' },
    { name:'Амфибия', text:'Монстр может дышать и под водой, и на воздухе.' }
  ];
  const AURA_CATALOG = [
    { name:'Аура страха', text:'Любое существо, начинающее свой ход в пределах 30 футов от монстра, должно пройти спасбросок Мудрости Сл {dc}. При провале оно испугано до конца своего следующего хода. Успешный спасбросок даёт иммунитет к этой ауре на 24 часа.' },
    { name:'Аура приказа', text:'Союзники монстра в пределах 30 футов имеют преимущество на броски атаки.' },
    { name:'Аура защиты', text:'Союзники монстра в пределах 10 футов получают бонус +2 к КД.' },
    { name:'Аура исцеления', text:'Любой союзник монстра, начинающий свой ход в пределах 30 футов от него, восстанавливает 5 (2d4) хитов, если у него больше 0 хитов.' },
    { name:'Аура холода', text:'В начале своего хода каждое существо в пределах 10 футов от монстра получает 5 (2d4) холодного урона.' },
    { name:'Аура пламени', text:'В начале своего хода каждое существо в пределах 10 футов от монстра получает 7 (2d6) огненного урона.' },
    { name:'Аура тлена', text:'В начале своего хода каждое существо в пределах 10 футов от монстра получает 7 (2d6) некротического урона.' },
    { name:'Аура увядания', text:'Существа в пределах 20 футов имеют помеху на спасброски от состояний «испуган» и «отравлен».' }
  ];
  const LEGENDARY_CATALOG = [
    { name:'Обнаружение', text:'Монстр совершает проверку Восприятия.' },
    { name:'Рывок', text:'Монстр перемещается на половину своей скорости, не провоцируя атак по возможности.' },
    { name:'Атака хвостом', text:'Монстр совершает одну атаку хвостом.' },
    { name:'Разрушительный удар', cost:2, text:'Монстр совершает одну атаку оружием. При попадании цель дополнительно получает 7 (2d6) урона того же типа.' },
    { name:'Взмах крыльев', cost:2, text:'Каждое существо в пределах 15 футов от монстра должно пройти спасбросок Ловкости Сл {dc}. При провале оно получает 7 (2d6) дробящего урона и сбивается с ног.' },
    { name:'Рёв', cost:2, text:'Каждое существо в пределах 30 футов от монстра должно пройти спасбросок Мудрости Сл {dc}. При провале оно испугано до конца своего следующего хода.' },
    { name:'Телепортация', cost:2, text:'Монстр телепортируется в видимое им свободное пространство в пределах 60 футов.' },
    { name:'Вспышка', cost:2, text:'Существа в пределах 20 футов: спасбросок Телосложения Сл {dc}, при провале 9 (2d8) урона излучением и монстр получает 5 (2d4) временных хитов.' },
    { name:'Захват', text:'Монстр совершает одну атаку захватом против существа в пределах 5 футов.' }
  ];
  const RANDOM_ARCHETYPES = [
    { type:'Средний гуманоид, нейтрально-злой', names:['Разбойник','Бандит','Наёмник','Ветеран','Капитан стражи','Военачальник'], ab:[13,12,12,10,10,10], ac:13, hitDie:8, speed:'30 фт', weapons:[{ name:'Длинный меч', dmgType:'slashing', ability:'Str' }, { name:'Тяжёлый арбалет', dmgType:'piercing', ability:'Dex', ranged:true }], traits:['Уход от удара','Осадный монстр','Сопротивление магии'], saves:['Str','Con'], skills:[['Атлетика','Str']], senses:'', langs:'Общий', imm:'' },
    { type:'Маленький гуманоид (гоблиноид), нейтрально-злой', names:['Гоблин','Гоблин-разведчик','Гоблин-лучник','Хобгоблин-капитан','Вожак гоблинов'], ab:[10,14,10,10,8,8], ac:14, hitDie:6, speed:'30 фт', weapons:[{ name:'Скимитар', dmgType:'slashing', ability:'Dex' }, { name:'Короткий лук', dmgType:'piercing', ability:'Dex', ranged:true }], traits:['Тёмное зрение','Тактика стаи','Уход от удара'], saves:['Dex'], skills:[['Скрытность','Dex']], senses:'Тёмное зрение 60 фт', langs:'Общий, гоблинский', imm:'' },
    { type:'Средний зверь, без мировоззрения', names:['Крыса','Волк','Рысь','Кабан','Бурый медведь','Пещерный медведь'], ab:[14,14,14,3,12,6], ac:12, hitDie:8, speed:'40 фт', weapons:[{ name:'Укус', dmgType:'piercing', ability:'Str' }, { name:'Когти', dmgType:'slashing', ability:'Str' }], traits:['Острые чувства','Тактика стаи','Паучье лазание'], saves:['Con'], skills:[['Восприятие','Wis']], senses:'', langs:'—', imm:'' },
    { type:'Средняя нежить, нейтрально-злой', names:['Скелет','Зомби','Упырь','Скелет-воин','Проклятый рыцарь'], ab:[13,10,14,6,8,6], ac:12, hitDie:8, speed:'30 фт', weapons:[{ name:'Коготь', dmgType:'slashing', ability:'Str' }, { name:'Ржавый меч', dmgType:'slashing', ability:'Str' }], traits:['Нежить','Сопротивление магии','Регенерация'], saves:['Con'], skills:[], senses:'Тёмное зрение 60 фт', langs:'Языки, известные при жизни', imm:'Иммунитет к яду' },
    { type:'Большой дракон, хаотично-злой', names:['Детёныш дракона','Молодой дракон','Дракон-охотник','Взрослый дракон','Древний дракон'], ab:[16,10,14,12,11,13], ac:15, hitDie:10, speed:'30 фт, полёт 60 фт', weapons:[{ name:'Укус', dmgType:'piercing', ability:'Str' }, { name:'Когти', dmgType:'slashing', ability:'Str' }], traits:['Тёмное зрение','Сопротивление магии','Легендарное сопротивление'], aura:'Аура страха', saves:['Dex','Con','Wis','Cha'], skills:[['Восприятие','Wis']], senses:'Тёмное зрение 60 фт, слепое зрение 30 фт', langs:'Общий, драконий', imm:'Сопротивление выбранной стихии' },
    { type:'Среднее исчадие, нейтрально-злое', names:['Бес','Квазит','Гончая ада','Дьяволёнок','Старший бес'], ab:[14,12,14,10,10,14], ac:13, hitDie:8, speed:'30 фт', weapons:[{ name:'Коготь', dmgType:'slashing', ability:'Str' }, { name:'Огненный снаряд', dmgType:'fire', ability:'Cha', ranged:true }], traits:['Сопротивление магии','Тёмное зрение','Уход от удара'], aura:'Аура приказа', saves:['Cha','Wis'], skills:[['Скрытность','Dex']], senses:'Тёмное зрение 120 фт', langs:'Инфернальный, общий', imm:'Сопротивление огню и яду' },
    { type:'Средний конструкт, без мировоззрения', names:['Механизм','Железный страж','Каменный голем','Глиняный голем'], ab:[15,8,15,6,8,4], ac:15, hitDie:10, speed:'25 фт', weapons:[{ name:'Кулак', dmgType:'bludgeoning', ability:'Str' }], traits:['Сопротивление магии','Осадный монстр','Легендарное сопротивление'], saves:['Con'], skills:[], senses:'Тёмное зрение 60 фт', langs:'Понимает язык создателя', imm:'Иммунитет к яду и психическому урону' },
    { type:'Большой элементаль, нейтральный', names:['Огненный элементаль','Водяной элементаль','Земляной элементаль','Воздушный элементаль'], ab:[15,12,15,6,10,8], ac:14, hitDie:10, speed:'30 фт', weapons:[{ name:'Удар', dmgType:'fire', ability:'Str' }], traits:['Сопротивление магии','Тёмное зрение','Амфибия'], aura:'Аура пламени', saves:['Con'], skills:[], senses:'Тёмное зрение 60 фт', langs:'—', imm:'Иммунитет к яду' },
    { type:'Большое чудовище, хаотично-злое', names:['Грифон','Мантикора','Тролль','Гидра','Древняя гидра'], ab:[16,12,15,4,11,8], ac:13, hitDie:10, speed:'30 фт', weapons:[{ name:'Когти', dmgType:'slashing', ability:'Str' }, { name:'Укус', dmgType:'piercing', ability:'Str' }], traits:['Острые чувства','Регенерация','Легендарное сопротивление'], aura:'Аура страха', saves:['Con','Wis'], skills:[['Восприятие','Wis']], senses:'Тёмное зрение 60 фт', langs:'—', imm:'' },
    { type:'Маленькая фея, хаотично-добрый', names:['Пикси','Спрайт','Сатир','Дриада'], ab:[8,15,10,12,13,15], ac:13, hitDie:6, speed:'30 фт', weapons:[{ name:'Кинжал', dmgType:'piercing', ability:'Dex' }, { name:'Волшебный огонёк', dmgType:'psychic', ability:'Cha', ranged:true }], traits:['Сопротивление магии','Тёмное зрение','Уход от удара'], aura:'Аура приказа', saves:['Dex','Cha'], skills:[['Скрытность','Dex']], senses:'Тёмное зрение 60 фт', langs:'Сильван, общий', imm:'' },
    { type:'Средняя аберрация, нейтрально-злая', names:['Слизь-мутант','Охотник из-за грани','Наблюдатель','Псай-пожиратель'], ab:[12,14,14,16,14,15], ac:14, hitDie:8, speed:'30 фт', weapons:[{ name:'Щупальце', dmgType:'psychic', ability:'Int' }, { name:'Психический луч', dmgType:'psychic', ability:'Int', ranged:true }], traits:['Тёмное зрение','Сопротивление магии','Легендарное сопротивление'], aura:'Аура тлена', saves:['Int','Wis'], skills:[['Восприятие','Wis']], senses:'Тёмное зрение 60 фт', langs:'Глубинная речь, телепатия 120 фт', imm:'' },
    { type:'Средняя слизь, без мировоззрения', names:['Слизь','Желатиновый куб','Чёрная слизь','Бурая слизь'], ab:[14,6,16,1,6,1], ac:8, hitDie:8, speed:'20 фт', weapons:[{ name:'Псевдоподия', dmgType:'acid', ability:'Str' }], traits:['Тёмное зрение','Амфибия'], saves:['Con'], skills:[], senses:'Слепое зрение 60 фт', langs:'—', imm:'Иммунитет к яду; сопротивление кислоте' }
  ];
  const state = { editBlockId: null, builderKey: '', acts: [], initTouched: false };

  function crNumber(cr){
    const s = String(cr == null ? '0' : cr).trim().split(/\s+/)[0];
    if(s.includes('/')){ const [a,b] = s.split('/').map(Number); return (b ? a/b : 0); }
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : 0;
  }
  function crPb(cr){
    const n = crNumber(cr);
    if(n <= 4) return 2;
    if(n <= 8) return 3;
    if(n <= 12) return 4;
    if(n <= 16) return 5;
    if(n <= 20) return 6;
    if(n <= 24) return 7;
    if(n <= 28) return 8;
    return 9;
  }
  function crKey(cr){
    const s = String(cr == null ? '' : cr).trim().split(/\s+/)[0];
    return CR_LIST.includes(s) ? s : '0';
  }
  const crXp = cr => CR_XP[crKey(cr)] || 0;
  function autoInit(dex){
    const m = modOf(Math.max(1, Math.min(30, Number(dex) || 10)));
    return signed(m) + ' (' + (10 + m) + ')';
  }
  function parseAbilities(abList, stats){
    const out = {};
    AB_KEYS.forEach((k,i)=>{
      const found = Array.isArray(abList) ? abList.find(x => x && x.k === k) : null;
      const v = found && Number.isFinite(Number(found.v)) ? Number(found.v)
        : (Array.isArray(stats) && Number.isFinite(Number(stats[i])) ? Number(stats[i]) : 10);
      out[k] = Math.max(1, Math.min(30, v));
    });
    return out;
  }
  function parseSaveProfs(abList, savText){
    const out = {};
    AB_KEYS.forEach(k=>{
      const found = Array.isArray(abList) ? abList.find(x => x && x.k === k) : null;
      if(found && String(found.s || '').trim()){ out[k] = true; return; }
      if(savText && new RegExp(AB_SHORT[k], 'i').test(String(savText))){ out[k] = true; return; }
      out[k] = false;
    });
    return out;
  }
  function splitHp(hp){
    const s = String(hp == null ? '' : hp).trim();
    const m = s.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
    return m ? { num: m[1].trim(), dice: m[2].trim() } : { num: s, dice: '' };
  }
  function combineHp(num, dice){
    const n = String(num == null ? '' : num).trim();
    const d = String(dice == null ? '' : dice).trim();
    if(n && d) return n + ' (' + d + ')';
    return n || (d ? d : '');
  }
  function splitActName(text){
    const s = String(text || '').trim();
    const i = s.indexOf('. ');
    if(i > 0 && i <= 80) return { name: s.slice(0, i).trim(), text: s.slice(i + 2).trim() };
    return { name: '', text: s };
  }
  function actionsFromText(text){
    const lines = String(text || '').split(/\r?\n/);
    const heading = {
      'черты':'Черты', 'действия':'Действия', 'бонус':'Бонус', 'бонусные действия':'Бонус',
      'реакция':'Реакция', 'реакции':'Реакция', 'легендарные':'Легендарные',
      'легендарные действия':'Легендарные', 'действия логова':'Логово', 'мифические':'Мифические',
      'мифические действия':'Мифические'
    };
    const out = [];
    let tag = 'Действия';
    lines.forEach(raw=>{
      const line = String(raw || '').trim();
      if(!line) return;
      const low = line.replace(/\s*\([^)]*\)\s*$/,'').toLowerCase();
      if(heading[low]){ tag = heading[low]; return; }
      const sp = splitActName(line);
      out.push({ tag, name: sp.name, text: sp.text });
    });
    return out;
  }
  function actionsFromMdata(acts){
    return (Array.isArray(acts) ? acts : []).map(a=>{
      const sp = splitActName(a && a.text != null ? a.text : '');
      return { tag: (a && a.tag) || 'Действия', name: sp.name, text: sp.text };
    }).filter(a => a.name || a.text);
  }
  function blankModel(){
    return {
      name:'', type:'', cr:'0', ac:'', hpNum:'', hpDice:'', sp:'', init:'',
      abilities: { Str:10, Dex:10, Con:10, Int:10, Wis:10, Cha:10 },
      saveProfs: { Str:false, Dex:false, Con:false, Int:false, Wis:false, Cha:false },
      skills:'', senses:'', langs:'', imm:'', notes:'', acts:[], builderKey:''
    };
  }
  function modelFromBlock(b){
    const md = b && b.mdata ? b.mdata : {};
    const p = b && b.props ? b.props : {};
    const hp = splitHp(md.hp != null ? md.hp : (p['ХП'] != null ? p['ХП'] : (p['HP'] != null ? p['HP'] : '')));
    const acts = (Array.isArray(md.acts) && md.acts.length)
      ? actionsFromMdata(md.acts)
      : (b && b.mdata ? [] : actionsFromText(b && b.text ? b.text : ''));
    return {
      name: (b && b.title) || '',
      type: md.type || p['Тип'] || '',
      cr: crKey(md.cr != null ? md.cr : (p['Опасн.'] != null ? p['Опасн.'] : (p['Опасность'] != null ? p['Опасность'] : '0'))),
      ac: String(md.ac != null ? md.ac : (p['КД'] != null ? p['КД'] : (p['Броня КК'] != null ? p['Броня КК'] : ''))).trim(),
      hpNum: hp.num, hpDice: hp.dice,
      sp: String(md.sp != null ? md.sp : (p['Скорость'] != null ? p['Скорость'] : '')).trim(),
      init: String(md.init != null ? md.init : (p['Иниц.'] != null ? p['Иниц.'] : (p['Инициатива'] != null ? p['Инициатива'] : ''))).trim(),
      abilities: parseAbilities(md.ab_list, b && b.stats),
      saveProfs: parseSaveProfs(md.ab_list, md.sav || ''),
      skills: md.sk || p['Навыки'] || '',
      senses: md.sen || p['Чувства'] || '',
      langs: md.lang || p['Языки'] || '',
      imm: md.imm || p['Защита'] || '',
      notes: b && b.mdata ? (b.text || '') : '',
      acts,
      builderKey: md.builderKey || (b && b.builderKey) || ''
    };
  }
  function modelFromMonster(m){
    return modelFromBlock({
      title: m && (m.n || m.name) || '',
      props: {}, stats: (m && m.ab) ? AB_KEYS.map(k => m.ab[k] || 10) : [],
      text: '', mdata: m || {}
    });
  }

  function initCrOptions(){
    const sel = $('mbCr');
    if(!sel) return;
    sel.innerHTML = CR_LIST.map(v => '<option value="'+escapeHtml(v)+'">'+escapeHtml(v === '0' ? '0' : v)+'</option>').join('');
  }
  function fillForm(model){
    $('mbName').value = model.name || '';
    $('mbType').value = model.type || '';
    $('mbCr').value = crKey(model.cr);
    $('mbAc').value = model.ac || '';
    $('mbHp').value = model.hpNum || '';
    $('mbHpDice').value = model.hpDice || '';
    $('mbSp').value = model.sp || '';
    $('mbInit').value = model.init || '';
    $('mbSkill').value = model.skills || '';
    $('mbSenses').value = model.senses || '';
    $('mbLangs').value = model.langs || '';
    $('mbImm').value = model.imm || '';
    $('mbNotes').value = model.notes || '';
    AB_KEYS.forEach(k=>{
      const ab = $('mbAb' + k);
      if(ab) ab.value = model.abilities[k];
      const sv = $('mbSave' + k);
      if(sv) sv.checked = !!model.saveProfs[k];
    });
    state.acts = Array.isArray(model.acts) ? model.acts.map(a => ({ tag:a.tag || 'Действия', name:a.name || '', text:a.text || '', dice:a.dice || '', dmgType:a.dmgType || '' })) : [];
    state.builderKey = model.builderKey || '';
    state.initTouched = !!String(model.init || '').trim();
  }
  function val(id){ const el = $(id); return el ? String(el.value || '') : ''; }
  function updateAbilityUi(){
    const pb = crPb(val('mbCr'));
    AB_KEYS.forEach(k=>{
      const v = Math.max(1, Math.min(30, parseInt(val('mbAb' + k), 10) || 10));
      const m = modOf(v);
      const modEl = $('mbMod' + k);
      if(modEl) modEl.textContent = signed(m);
      const saveBox = $('mbSave' + k);
      const saveVal = $('mbSaveVal' + k);
      if(saveVal) saveVal.textContent = signed(m + pb);
      if(saveVal && saveBox) saveVal.classList.toggle('on', !!saveBox.checked);
    });
    if(!state.initTouched){
      const dex = parseInt(val('mbAbDex'), 10) || 10;
      const initEl = $('mbInit');
      if(initEl) initEl.value = autoInit(dex);
    }
  }
  function updateCrInfo(){
    const cr = crKey(val('mbCr'));
    const info = $('mbCrInfo');
    if(info) info.textContent = 'CR ' + cr + ' · ' + crXp(cr).toLocaleString('ru-RU') + ' XP · БМ +' + crPb(cr);
  }
  function buildModel(){
    const cr = crKey(val('mbCr'));
    const pb = crPb(cr);
    const abilities = {};
    AB_KEYS.forEach(k=>{ abilities[k] = Math.max(1, Math.min(30, parseInt(val('mbAb' + k), 10) || 10)); });
    const saveProfs = {};
    AB_KEYS.forEach(k=>{ const box = $('mbSave' + k); saveProfs[k] = !!(box && box.checked); });
    const abList = AB_KEYS.map(k=>{
      const m = modOf(abilities[k]);
      return { k, v: abilities[k], m, s: saveProfs[k] ? signed(m + pb) : '' };
    });
    const sav = AB_KEYS.filter(k=>saveProfs[k]).map(k => AB_SHORT[k] + ' ' + signed(modOf(abilities[k]) + pb)).join(', ');
    const acts = state.acts.filter(a => String(a.name || '').trim() || String(a.text || '').trim()).map(a=>{
      const name = String(a.name || '').trim().replace(/[.\s]+$/,'');
      const text = String(a.text || '').trim();
      return { tag: a.tag || 'Действия', text: name ? (text ? name + '. ' + text : name + '.') : text };
    }).filter(a => a.text);
    const initValue = val('mbInit').trim() || autoInit(abilities.Dex);
    return {
      name: val('mbName').trim() || 'Без названия',
      type: val('mbType').trim(),
      cr,
      ac: val('mbAc').trim() || '—',
      hp: combineHp(val('mbHp'), val('mbHpDice')) || '—',
      sp: val('mbSp').trim() || '—',
      init: initValue,
      abilities, saveProfs, ab_list: abList, sav,
      sk: val('mbSkill').trim(),
      sen: val('mbSenses').trim(),
      lang: val('mbLangs').trim(),
      imm: val('mbImm').trim(),
      notes: val('mbNotes').trim(),
      acts,
      builderKey: state.builderKey || ''
    };
  }
  function previewModel(m){
    return {
      n: m.name, type: m.type, cr: m.cr, ac: m.ac, hp: m.hp, sp: m.sp, init: m.init,
      ab_list: m.ab_list, sk: m.sk, sen: m.sen, lang: m.lang, sav: m.sav, imm: m.imm, acts: m.acts
    };
  }
  function updatePreview(){
    const box = $('mbPreview');
    if(!box) return;
    const model = buildModel();
    const blank = !val('mbName').trim() && !val('mbType').trim() && !val('mbAc').trim() && !val('mbHp').trim() && !state.acts.length;
    if(blank){
      box.innerHTML = '<div class="mb-preview-empty">Заполните поля слева — здесь сразу появится готовый статблок монстра.</div>';
      return;
    }
    box.innerHTML = '<h2 class="mb-preview-name">' + escapeHtml(model.name) + '</h2>' + mobPreviewSheetHtml(previewModel(model));
  }

  function actionTagOptions(selected){
    const tags = TAGS.map(([v,l])=>[v,l]);
    if(selected && !tags.some(([v])=>v === selected)) tags.push([selected, selected]);
    return tags.map(([v,l]) => '<option value="'+escapeHtml(v)+'"'+(v === selected ? ' selected' : '')+'>'+escapeHtml(l)+'</option>').join('');
  }
  function damageTypeOptions(selected){
    return '<option value="">Тип урона</option>' + DAMAGE_TYPES.map(([v,l]) =>
      '<option value="'+escapeHtml(v)+'"'+(v === selected ? ' selected' : '')+'>'+escapeHtml(l)+'</option>'
    ).join('');
  }
  function renderActs(){
    const box = $('mbActs');
    if(!box) return;
    if(!state.acts.length){
      box.innerHTML = '<div class="mb-acts-empty">Пока нет приёмов. Добавьте черту, действие, реакцию или легендарное действие — они попадут в статблок и в бой.</div>';
      return;
    }
    box.innerHTML = state.acts.map((a,i)=>
      '<div class="mb-act-row" data-act-idx="'+i+'">'+
        '<div class="mb-act-top">'+
          '<select data-mb-field="tag" aria-label="Категория приёма">'+actionTagOptions(a.tag || 'Действия')+'</select>'+
          '<input type="text" data-mb-field="name" maxlength="80" placeholder="Название (например, Коготь)" value="'+escapeHtml(a.name || '')+'" aria-label="Название приёма">'+
          '<button type="button" class="mb-act-del" data-mb-del-act="'+i+'" title="Удалить приём" aria-label="Удалить приём">✕</button>'+
        '</div>'+
        '<textarea data-mb-field="text" rows="2" placeholder="Описание: бросок атаки, урон, спасбросок, эффект…" aria-label="Описание приёма">'+escapeHtml(a.text || '')+'</textarea>'+
        '<div class="mb-act-dmg">'+
          '<input type="text" data-mb-field="dice" maxlength="40" placeholder="Урон: 2d6 + 4" value="'+escapeHtml(a.dice || '')+'" aria-label="Кость урона">'+
          '<select data-mb-field="dmgType" aria-label="Тип урона">'+damageTypeOptions(a.dmgType || '')+'</select>'+
          '<button type="button" data-mb-dmg-apply="'+i+'" title="Добавить попадание с этим уроном в описание">＋ урон</button>'+
        '</div>'+
      '</div>'
    ).join('');
  }
  function catalogVars(){
    const cr = crKey(val('mbCr'));
    const pb = crPb(cr);
    let best = -5;
    AB_KEYS.forEach(k => { best = Math.max(best, modOf(Math.max(1, Math.min(30, parseInt(val('mbAb' + k), 10) || 10)))); });
    return { dc: 8 + pb + best, atk: pb + best, pb: pb };
  }
  function catalogText(t){
    const v = catalogVars();
    return String(t || '')
      .replace(/\{dc\}/g, String(v.dc))
      .replace(/\{atk\}/g, signed(v.atk))
      .replace(/\{pb\}/g, String(v.pb));
  }
  function catalogOptions(list){
    return '<option value="">— выберите —</option>' + list.map((x, i) =>
      '<option value="'+i+'">'+escapeHtml(x.name)+'</option>'
    ).join('');
  }
  function initCatalogs(){
    const t = $('mbTraitPick'); if(t && t.options.length <= 1) t.innerHTML = catalogOptions(TRAIT_CATALOG);
    const l = $('mbLegPick'); if(l && l.options.length <= 1) l.innerHTML = catalogOptions(LEGENDARY_CATALOG);
    const a = $('mbAuraPick'); if(a && a.options.length <= 1) a.innerHTML = catalogOptions(AURA_CATALOG);
  }
  function addCatalogAct(kind, rawIdx){
    const list = kind === 'leg' ? LEGENDARY_CATALOG : kind === 'aura' ? AURA_CATALOG : TRAIT_CATALOG;
    const raw = list[+rawIdx];
    if(!raw) return;
    let name = raw.name;
    if(kind === 'leg' && raw.cost) name += ' (стоит ' + raw.cost + ' действия)';
    state.acts.push({
      tag: kind === 'leg' ? 'Легендарные' : 'Черты',
      name: name,
      text: catalogText(raw.text),
      dice: '',
      dmgType: ''
    });
    renderActs();
    updatePreview();
  }
  function diceAverage(expr){
    const s = String(expr == null ? '' : expr).trim().replace(/[−–—]/g, '-');
    if(!s) return null;
    if(/^\d+$/.test(s)) return { avg: +s, normalized: s, hasDice: false };
    const m = s.match(/^(\d*)\s*d\s*(\d+)\s*(?:([+\-])\s*(\d+))?$/i);
    if(!m) return null;
    const n = m[1] ? +m[1] : 1;
    const sides = +m[2];
    if(!n || !sides) return null;
    const bonus = m[3] ? (m[3] === '-' ? -1 : 1) * (+m[4] || 0) : 0;
    const normalized = n + 'd' + sides + (bonus ? (bonus > 0 ? ' + ' + bonus : ' - ' + Math.abs(bonus)) : '');
    return { avg: Math.max(1, Math.floor(n * (sides + 1) / 2) + bonus), normalized: normalized, hasDice: true };
  }
  function appendDamageToAct(i){
    const row = modal.querySelector('[data-act-idx="' + i + '"]');
    const a = state.acts[i];
    if(!row || !a) return;
    const diceEl = row.querySelector('[data-mb-field="dice"]');
    const typeEl = row.querySelector('[data-mb-field="dmgType"]');
    const dice = diceEl ? diceEl.value : '';
    const typeId = typeEl ? typeEl.value : '';
    const d = diceAverage(dice);
    if(!d){ toast('Напишите кость урона, например 2d6 + 4'); if(diceEl) diceEl.focus(); return; }
    const phrase = DMG_PHRASE[typeId] || 'урона';
    const part = d.avg + (d.hasDice ? ' (' + d.normalized + ')' : '') + ' ' + phrase;
    let text = String(a.text || '').trim();
    if(/Попадание:/i.test(text)){
      text = text.replace(/\.\s*$/, '');
      a.text = text + ' плюс ' + part + '.';
    } else {
      if(text && !/[.!?…]$/.test(text)) text += '.';
      a.text = (text ? text + ' ' : '') + 'Попадание: ' + part + '.';
    }
    a.dice = d.normalized;
    a.dmgType = typeId;
    const ta = row.querySelector('[data-mb-field="text"]');
    if(ta) ta.value = a.text;
    updatePreview();
  }
  function randomPick(arr){ return arr[Math.floor(Math.random() * arr.length)]; }
  function randomInt(a, b){ return a + Math.floor(Math.random() * (b - a + 1)); }
  function hpTargetForCr(crn){
    const table = { '0':4, '0.125':7, '0.25':10, '0.5':16, '1':24, '2':40, '3':56, '4':72, '5':88, '6':104, '7':120, '8':136, '9':152, '10':168, '11':185, '12':202, '13':220, '14':238, '15':256, '16':275, '17':294, '18':313, '19':332, '20':352 };
    const key = String(crn);
    if(table[key] != null) return table[key];
    if(crn > 20) return Math.round(352 + (crn - 20) * 22);
    return Math.max(4, Math.round(4 + crn * 16));
  }
  function damageDiceForCr(crn, abilityMod){
    const target = crn < 0.125 ? 2 : crn < 0.25 ? 3 : crn < 0.5 ? 5 : crn < 1 ? 7 : Math.round(5 + crn * 6);
    const sides = crn < 2 ? 6 : crn < 6 ? 8 : crn < 12 ? 10 : 12;
    const bonus = Math.max(0, abilityMod);
    const n = Math.max(1, Math.min(20, Math.round(Math.max(1, target - bonus) / ((sides + 1) / 2))));
    const avg = Math.max(1, Math.floor(n * (sides + 1) / 2) + bonus);
    return { avg: avg, normalized: n + 'd' + sides + (bonus ? ' + ' + bonus : '') };
  }
  function randomMonster(){
    const cr = crKey(val('mbCr'));
    const crn = crNumber(cr);
    const pb = crPb(cr);
    const arch = randomPick(RANDOM_ARCHETYPES);
    const scale = Math.min(5, Math.floor(crn / 4));
    const abilities = {};
    AB_KEYS.forEach((k, i)=>{
      const base = arch.ab[i] || 10;
      abilities[k] = Math.max(1, Math.min(30, Math.round(base + scale + randomInt(-1, 1))));
    });
    const conMod = modOf(abilities.Con);
    const die = arch.hitDie || 8;
    const hpTarget = hpTargetForCr(crn);
    const perDie = Math.max(1, (die + 1) / 2 + conMod);
    const diceCount = Math.max(1, Math.min(80, Math.round(hpTarget / perDie)));
    const hpBonus = conMod * diceCount;
    const hpDice = diceCount + 'd' + die + (hpBonus > 0 ? ' + ' + hpBonus : hpBonus < 0 ? ' - ' + Math.abs(hpBonus) : '');
    const hpAvg = Math.max(1, Math.floor(diceCount * (die + 1) / 2) + hpBonus);
    const ac = Math.max(8, (arch.ac || 12) + Math.floor(crn / 5) + (crn >= 10 ? 1 : 0));
    const tier = Math.min(arch.names.length - 1, Math.floor(crn / 3));
    const nameIdx = Math.min(arch.names.length - 1, tier + (Math.random() < 0.3 ? 1 : 0));
    const name = arch.names[nameIdx];
    const saveProfs = {};
    AB_KEYS.forEach(k => { saveProfs[k] = Array.isArray(arch.saves) && arch.saves.indexOf(k) >= 0; });
    const acts = [];
    const weapons = (Array.isArray(arch.weapons) && arch.weapons.length) ? arch.weapons : [{ name:'Удар', dmgType:'bludgeoning', ability:'Str' }];
    if(crn >= 2) acts.push({ tag:'Действия', name:'Мультиатака', text:'Совершает две атаки.', dice:'', dmgType:'' });
    const w = randomPick(weapons);
    const wMod = modOf(abilities[w.ability] != null ? abilities[w.ability] : abilities.Str);
    const wAtk = pb + wMod;
    const wDice = damageDiceForCr(crn, wMod);
    const wPhrase = DMG_PHRASE[w.dmgType] || 'урона';
    acts.push({
      tag:'Действия', name: w.name,
      text: 'Бросок атаки ' + signed(wAtk) + ', ' + (w.ranged ? 'дальность 60 фт' : 'досягаемость 5 фт') + ', одна цель. Попадание: ' + wDice.avg + ' (' + wDice.normalized + ') ' + wPhrase + '.',
      dice: wDice.normalized, dmgType: w.dmgType || ''
    });
    const addTrait = (tname) => {
      const t = TRAIT_CATALOG.find(x => x.name === tname);
      if(!t) return;
      acts.push({ tag:'Черты', name:t.name, text: catalogText(t.text), dice:'', dmgType:'' });
    };
    const traitNames = Array.isArray(arch.traits) ? arch.traits.slice() : [];
    if(crn >= 10 && traitNames.indexOf('Легендарное сопротивление') < 0) traitNames.push('Легендарное сопротивление');
    const traitLimit = crn < 1 ? 1 : 2;
    traitNames.slice(0, traitLimit).forEach(addTrait);
    if(arch.aura && crn >= 5){
      const au = AURA_CATALOG.find(x => x.name === arch.aura);
      if(au) acts.push({ tag:'Черты', name:au.name, text: catalogText(au.text), dice:'', dmgType:'' });
    }
    if(crn >= 5){
      const pool = LEGENDARY_CATALOG.slice();
      const count = crn >= 10 ? 3 : 2;
      for(let i = 0; i < count && pool.length; i++){
        const k = Math.floor(Math.random() * pool.length);
        const lg = pool.splice(k, 1)[0];
        const lname = lg.name + (lg.cost ? ' (стоит ' + lg.cost + ' действия)' : '');
        acts.push({ tag:'Легендарные', name:lname, text: catalogText(lg.text), dice:'', dmgType:'' });
      }
    }
    const wisMod = modOf(abilities.Wis);
    const passive = 10 + wisMod + (crn >= 5 ? pb : 0);
    const senses = (arch.senses ? arch.senses + ', ' : '') + 'пассивная Внимательность ' + passive;
    const skills = (Array.isArray(arch.skills) ? arch.skills : []).map(s =>
      s[0] + ' ' + signed(modOf(abilities[s[1]] || 10) + pb)
    ).join(', ');
    const model = {
      name: name, type: arch.type || 'Средний гуманоид, нейтрально-злой', cr: cr,
      ac: String(ac), hpNum: String(hpAvg), hpDice: hpDice, sp: arch.speed || '30 фт',
      init: autoInit(abilities.Dex), abilities: abilities, saveProfs: saveProfs,
      skills: skills, senses: senses, langs: arch.langs || '', imm: arch.imm || '', notes: '',
      acts: acts, builderKey: ''
    };
    fillForm(model);
    state.initTouched = true;
    renderAll();
    toast('Случайный монстр: ' + name);
  }
  function renderAll(){
    updateCrInfo();
    updateAbilityUi();
    renderActs();
    updatePreview();
  }

  function persistBestiary(model){
    if(!model || !model.builderKey) return;
    try{
      const list = loadCustomMonsters().map(m=>{ const c = Object.assign({}, m); delete c.id; return c; });
      const rec = {
        builderKey: model.builderKey,
        n: model.name, type: model.type, cr: model.cr, ac: model.ac, hp: model.hp, sp: model.sp, init: model.init,
        ab: { Str: model.abilities.Str, Dex: model.abilities.Dex, Con: model.abilities.Con, Int: model.abilities.Int, Wis: model.abilities.Wis, Cha: model.abilities.Cha },
        ab_list: model.ab_list.map(x => Object.assign({}, x)),
        sk: model.sk, sen: model.sen, lang: model.lang, sav: model.sav, imm: model.imm,
        acts: model.acts.map(a => Object.assign({}, a)),
        custom: true
      };
      const idx = list.findIndex(x => x && x.builderKey === model.builderKey);
      if(idx >= 0) list[idx] = rec; else list.push(rec);
      saveCustomMonsters(list);
      if(window.BESTIARY && window.BESTIARY.__customMerged){
        const runtime = Object.assign({}, rec, { id: 1000000 + (idx >= 0 ? idx : list.length - 1), custom: true });
        const ri = window.BESTIARY.findIndex(m => m && m.builderKey === model.builderKey);
        if(ri >= 0) window.BESTIARY[ri] = runtime; else window.BESTIARY.push(runtime);
        if(typeof window.refreshBestAll === 'function') window.refreshBestAll();
      }
    }catch(e){}
  }
  function attackBonusFromActs(acts){
    for(const a of acts || []){
      const m = String(a.text || '').match(/(?:бросок атаки|атак[а-я]*)\s*[:+]?\s*([+\-−]\s*\d+)/i);
      if(m) return m[1].replace('−', '-').replace(/\s+/g, '');
    }
    return '';
  }
  function applyModelToBlock(b, model){
    b.type = 'mob';
    b.title = model.name;
    b.props = Object.assign({}, b.props || {}, {
      'Опасн.': model.cr,
      'КД': model.ac,
      'ХП': model.hp,
      'Скорость': model.sp,
      'Иниц.': model.init,
      'Тип': model.type
    });
    b.stats = AB_KEYS.map(k => model.abilities[k]);
    b.mdata = {
      type: model.type, cr: model.cr, ac: model.ac, hp: model.hp, sp: model.sp, init: model.init,
      ab_list: model.ab_list.map(x => Object.assign({}, x)),
      sk: model.sk, sen: model.sen, lang: model.lang, sav: model.sav, imm: model.imm,
      acts: model.acts.map(a => Object.assign({}, a))
    };
    if(model.builderKey) b.mdata.builderKey = model.builderKey;
    b.attack = attackBonusFromActs(model.acts) || b.attack || '';
    b.text = model.notes || '';
  }
  function saveMonster(){
    const nameInput = $('mbName');
    if(!String(val('mbName')).trim()){
      toast('Укажите название монстра');
      if(nameInput) nameInput.focus();
      return;
    }
    const model = buildModel();
    const toBestiary = $('mbToBestiary') && $('mbToBestiary').checked;
    if(toBestiary && !state.builderKey){
      state.builderKey = 'mb-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      model.builderKey = state.builderKey;
    }
    if(toBestiary) persistBestiary(model);
    const editing = state.editBlockId ? findBlock(state.editBlockId) : null;
    if(editing){
      if(typeof pushUndo === 'function') pushUndo('изменение монстра «' + model.name + '»');
      applyModelToBlock(editing, model);
      save(); render();
      if(typeof window.refreshOpenCardDrawers === 'function') window.refreshOpenCardDrawers();
      closeModal(modal);
      toast('Монстр «' + model.name + '» обновлён');
      return;
    }
    prepareCanvasForAdd();
    const b = makeBlock('mob', model.name);
    Object.assign(b, freeCascadePos());
    if(typeof pushUndo === 'function') pushUndo('создание монстра «' + model.name + '»');
    applyModelToBlock(b, model);
    blocks.push(b);
    save(); render();
    closeModal(modal);
    if(typeof showTab === 'function') showTab('monsters');
    setTimeout(()=>{
      const el = document.querySelector('#canvas [data-id="' + b.id + '"]');
      if(el) el.scrollIntoView({ behavior:'smooth', block:'start' });
    }, 30);
    toast('Монстр «' + model.name + '» добавлен на Ширму');
  }

  function openMonsterBuilder(opts){
    opts = opts || {};
    let model;
    if(opts.block){
      state.editBlockId = opts.block.id;
      model = modelFromBlock(opts.block);
    } else if(opts.monster){
      state.editBlockId = null;
      model = modelFromMonster(opts.monster);
    } else {
      state.editBlockId = null;
      model = blankModel();
    }
    initCrOptions();
    initCatalogs();
    fillForm(model);
    const title = $('mobBuilderTitle');
    if(title) title.textContent = state.editBlockId ? 'Монстр: ' + (model.name || 'без названия') : 'Конструктор монстров';
    const saveBtn = $('mbSave');
    if(saveBtn) saveBtn.textContent = state.editBlockId ? 'Сохранить изменения' : 'Создать карточку';
    const bestBox = $('mbToBestiary');
    if(bestBox) bestBox.checked = state.editBlockId ? !!state.builderKey : true;
    renderAll();
    openModal(modal, opts.anchor || document.activeElement);
    requestAnimationFrame(()=>{
      const nameEl = $('mbName');
      if(nameEl && !nameEl.value) nameEl.focus();
    });
  }
  window.openMonsterBuilder = openMonsterBuilder;
  window.ShiraMobBuilder = { open: openMonsterBuilder };

  const onFieldInput = e => {
    const el = e.target;
    if(!el || !el.dataset) return;
    if(el.dataset.mbCatalog){
      if(el.value !== '' && el.value != null){
        addCatalogAct(el.dataset.mbCatalog, el.value);
        el.value = '';
      }
      return;
    }
    if(el.id === 'mbInit') state.initTouched = true;
    if(el.dataset.ab || el.id === 'mbCr' || el.id === 'mbInit' || (el.id && el.id.indexOf('mbSave') === 0)){ updateCrInfo(); updateAbilityUi(); }
    if(el.dataset.mbField){
      const row = el.closest('[data-act-idx]');
      if(row){
        const i = +row.dataset.actIdx;
        if(state.acts[i]) state.acts[i][el.dataset.mbField] = el.value;
      }
    }
    updateCrInfo();
    updatePreview();
  };
  modal.addEventListener('input', onFieldInput);
  modal.addEventListener('change', onFieldInput);
  modal.addEventListener('click', e=>{
    const dmgApply = e.target.closest('[data-mb-dmg-apply]');
    if(dmgApply){ appendDamageToAct(+dmgApply.dataset.mbDmgApply); return; }
    const add = e.target.closest('[data-add-act]');
    if(add){
      state.acts.push({ tag: add.dataset.addAct || 'Действия', name:'', text:'', dice:'', dmgType:'' });
      renderActs();
      updatePreview();
      const rows = modal.querySelectorAll('.mb-act-row');
      const last = rows[rows.length - 1];
      const nameEl = last && last.querySelector('[data-mb-field="name"]');
      if(nameEl) nameEl.focus();
      return;
    }
    const del = e.target.closest('[data-mb-del-act]');
    if(del){
      const i = +del.dataset.mbDelAct;
      state.acts.splice(i, 1);
      renderActs();
      updatePreview();
      return;
    }
    if(e.target.closest('#mbRandom')){ randomMonster(); return; }
    if(e.target.closest('#mbHpCalc')){
      const dice = val('mbHpDice');
      const m = dice.match(/(\d+)\s*d\s*(\d+)\s*([+\-−]\s*\d+)?/i);
      if(!m){ toast('Напишите кости хитов, например 4d8 + 4'); const hpDice = $('mbHpDice'); if(hpDice) hpDice.focus(); return; }
      const n = +m[1], sides = +m[2];
      const bonus = m[3] ? parseInt(m[3].replace('−','-').replace(/\s+/g,''), 10) || 0 : 0;
      const avg = Math.max(1, Math.floor(n * (sides + 1) / 2) + bonus);
      const hpEl = $('mbHp');
      if(hpEl) hpEl.value = avg;
      updatePreview();
      return;
    }
    if(e.target.closest('#mbSave')){ saveMonster(); return; }
    if(e.target.closest('#mbCancel') || e.target.closest('#mobBuilderClose')){ closeModal(modal); return; }
    if(e.target === modal) closeModal(modal);
  });
  $('mobBuilderTop')?.addEventListener('click', e => openMonsterBuilder({ anchor: e.currentTarget }));
  $('mobBuilderOpen')?.addEventListener('click', e => {
    const pm = $('mobPresetModal');
    if(pm) closeModal(pm);
    openMonsterBuilder({ anchor: e.currentTarget });
  });
  initCatalogs();
  initCrOptions();
})();
