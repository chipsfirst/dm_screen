import { normalizeBattleParticipant, normalizeBattlePlan } from './03-battle-model.js';

/* Границы данных: версия схемы и нормализация сохранённых сущностей. */
const SHIRA_SCHEMA_VERSION = 2;
const SHIRA_SCHEMA_KEY = 'shirma_schema_version';

function schemaVersion(){
  const value = Number(ShiraStore.text(SHIRA_SCHEMA_KEY));
  return Number.isFinite(value) ? value : 0;
}
function markSchemaVersion(){
  try{
    if(schemaVersion() < SHIRA_SCHEMA_VERSION){
      ShiraStore.setText(SHIRA_SCHEMA_KEY, String(SHIRA_SCHEMA_VERSION));
    }
  }catch(e){}
}

/**
 * Убирает исполняемую разметку из HTML сессии.
 * @param {*} html
 * @returns {string}
 */
function sanitizeSessionHtml(html){
  const template = document.createElement('template');
  template.innerHTML = String(html || '');
  template.content.querySelectorAll('script,style,base,template,noscript,iframe,object,embed,link,meta,form,textarea,select,svg,math,video,audio,source').forEach(el => el.remove());
  // Не переносим разметку полей. Создаём заново только элементы редактора.
  template.content.querySelectorAll('input,button').forEach(el => {
    if(el.matches('input[type="checkbox"].org-check, input[type="checkbox"].org-secret-done')){
      const secret = el.classList.contains('org-secret-done');
      if(el.closest(secret ? '.sess-secret' : '.org-task')){
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.className = secret ? 'org-secret-done' : 'org-check';
        check.defaultChecked = el.hasAttribute('checked');
        el.replaceWith(check);
        return;
      }
    }
    if(el.matches('button.sess-dice[data-dice]')){
      const formula = el.getAttribute('data-dice').trim();
      if(/^\d*d\d+(?:[+-]\d+)?$/i.test(formula) && formula.length <= 40){
        const dice = document.createElement('button');
        dice.type = 'button';
        dice.className = 'sess-dice';
        dice.dataset.dice = formula;
        dice.textContent = '🎲 ' + formula;
        el.replaceWith(dice);
        return;
      }
    }
    el.remove();
  });
  const allowedStyle = new Set(['font-size','font-family','font-weight','font-style','text-decoration','color','background-color','text-align']);
  const safeHref = value => {
    const v = String(value || '').trim();
    if(!v) return true;
    if(/^(https?:|mailto:|#)/i.test(v)) return true;
    if(/^\/\//.test(v)) return false;
    if(/^[a-z][a-z0-9+.-]*:/i.test(v)) return false;
    return true;
  };
  const safeSrc = value => /^(data:image\/(?:png|jpe?g|gif|webp|avif);|blob:|https?:|asset:|assets\/)/i.test(String(value || ''));
  template.content.querySelectorAll('*').forEach(el => {
    Array.from(el.attributes).forEach(attr => {
      const name = attr.name.toLowerCase();
      if(name.startsWith('on') || name === 'srcdoc' || name === 'srcset' || name === 'formaction' || name === 'id' || name === 'name' || name === 'contenteditable' || name === 'autofocus'){
        el.removeAttribute(attr.name);
        return;
      }
      if(name === 'href' || name === 'xlink:href'){
        if(!safeHref(attr.value)) el.removeAttribute(attr.name);
        return;
      }
      if(name === 'src' && el.tagName.toLowerCase() === 'img'){
        if(!safeSrc(attr.value)) el.removeAttribute(attr.name);
        return;
      }
      if(name === 'style'){
        const clean = String(attr.value || '').split(';').map(part => part.trim()).filter(Boolean).filter(part => {
          const prop = part.split(':')[0].trim().toLowerCase();
          return allowedStyle.has(prop) && !/url\(|expression|@import|behavior/i.test(part);
        }).join('; ');
        if(clean) el.setAttribute('style', clean); else el.removeAttribute('style');
      }
    });
    if(el.tagName.toLowerCase() === 'a' && el.getAttribute('target') === '_blank'){
      el.setAttribute('rel', 'noopener noreferrer');
    }
  });
  return template.innerHTML;
}

/**
 * Нормализует сессию и сохраняет неизвестные поля для совместимости.
 * @param {Object} raw
 * @returns {Object|null}
 */
function normalizeSession(raw){
  if(!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = Object.assign({}, raw);
  out.id = String(raw.id || (typeof uniq === 'function' ? uniq() : 's' + Date.now()));
  out.title = String(raw.title || 'Сессия').slice(0, 160);
  out.html = typeof raw.html === 'string' ? sanitizeSessionHtml(raw.html).slice(0, 500000) : '';
  out.status = ['plan', 'play', 'done'].includes(raw.status) ? raw.status : 'plan';
  out.mode = ['play', 'recap'].includes(raw.mode) ? raw.mode : 'prep';
  out.date = String(raw.date || '').slice(0, 40);
  out.updated = Number.isFinite(+raw.updated) ? +raw.updated : Date.now();
  out.links = Array.isArray(raw.links) ? raw.links.filter(x => typeof x === 'string').map(x => x.slice(0, 80)).slice(0, 80) : [];
  out.tags = Array.isArray(raw.tags) ? raw.tags.filter(x => typeof x === 'string').map(x => x.slice(0, 40)).slice(0, 30) : [];
  out.participants = Array.isArray(raw.participants) ? raw.participants.filter(x => typeof x === 'string').map(x => x.slice(0, 80)).slice(0, 30) : [];
  out.sceneLinks = {};
  if(raw.sceneLinks && typeof raw.sceneLinks === 'object' && !Array.isArray(raw.sceneLinks)){
    Object.entries(raw.sceneLinks).slice(0, 200).forEach(([key, value]) => {
      if(!value || typeof value !== 'object' || Array.isArray(value)) return;
      const mapSceneId = String(value.mapSceneId || '').slice(0, 80);
      const preparedBattleId = String(value.preparedBattleId || '').slice(0, 80);
      const ambience = ['tavern', 'rain', 'forest', 'cave'].includes(value.ambience) ? value.ambience : '';
      const cast = String(value.cast || '').trim().slice(0, 400);
      if(mapSceneId || preparedBattleId || ambience || cast){
        out.sceneLinks[String(key).slice(0, 200)] = { mapSceneId, preparedBattleId, ambience, cast };
      }
    });
  }
  out.versions = Array.isArray(raw.versions)
    ? raw.versions.filter(x => x && typeof x === 'object').slice(0, 30).map(v => Object.assign({}, v, {
        html: typeof v.html === 'string' ? sanitizeSessionHtml(v.html).slice(0, 500000) : ''
      }))
    : [];
  return out;
}

/**
 * @param {*} data
 * @returns {Array<Object>}
 */
function normalizeSessions(data){
  return (Array.isArray(data) ? data : []).map(normalizeSession).filter(Boolean);
}

/**
 * @param {*} data
 * @returns {Array<Object>}
 */
function normalizeBlockList(data){
  return (typeof sanitizeBlocks === 'function') ? sanitizeBlocks(data) : [];
}

/**
 * Нормализует список участников боя из сохранения или резервной копии.
 * @param {*} data
 * @returns {Array<Object>}
 */
function normalizeBattleList(data){
  return (Array.isArray(data) ? data : []).filter(x => x && typeof x === 'object').map(normalizeBattleParticipant);
}

/**
 * Приводит резервную копию к текущей схеме, не теряя неизвестные поля.
 * @param {*} data
 * @returns {*}
 */
function normalizeBackupData(data){
  if(Array.isArray(data)) return normalizeBlockList(data);
  if(!data || typeof data !== 'object') return data;
  const out = Object.assign({}, data);
  out.schema = SHIRA_SCHEMA_VERSION;
  if(data.blocks !== undefined) out.blocks = normalizeBlockList(data.blocks);
  if(data.sessions !== undefined) out.sessions = normalizeSessions(data.sessions);
  if(data.battle !== undefined) out.battle = normalizeBattleList(data.battle);
  if(Array.isArray(data.battleLog)){
    out.battleLog = data.battleLog.slice(0, 200).map(x => {
      if(typeof x === 'string') return { t:Date.now(), text:x.slice(0, 2000) };
      if(!x || typeof x !== 'object') return null;
      return { t:Number.isFinite(+x.t) ? +x.t : Date.now(), text:String(x.text || '').slice(0, 2000) };
    }).filter(Boolean);
  }
  if(data.battleTurn && typeof data.battleTurn === 'object'){
    const ids = new Set((out.battle || []).map(p => p.id));
    out.battleTurn = {
      ...(Array.isArray(data.battleTurn.plan) ? {plan:normalizeBattlePlan(data.battleTurn.plan)} : {}),
      round:Math.max(1, Math.min(9999, Math.round(+data.battleTurn.round) || 1)),
      turnId:ids.has(String(data.battleTurn.turnId)) ? String(data.battleTurn.turnId) : null
    };
  }
  return out;
}

/* Пилот ES-модуля: схема и нормализация доступны классическому коду через window. */
Object.assign(window, {
  SHIRA_SCHEMA_VERSION, schemaVersion, markSchemaVersion, sanitizeSessionHtml, normalizeSession, normalizeSessions, normalizeBlockList, normalizeBattleList, normalizeBackupData
});

export {
  SHIRA_SCHEMA_VERSION, SHIRA_SCHEMA_KEY, schemaVersion, markSchemaVersion,
  sanitizeSessionHtml, normalizeSession, normalizeSessions, normalizeBlockList,
  normalizeBattleList, normalizeBackupData
};
