/* ═══ Конструктор боёв: анализ партии ═══ */
import { ruPlural, signed } from '../core/02-rules.js';
import { escapeHtml } from './02-render-fields.js';

const EncounterParty = (() => {
  function create(ctx){
    const { getPartyLevel, isPartyAnOpen } = ctx;
    const ABIL = ['Сила','Ловкость','Телосложение','Интеллект','Мудрость','Харизма'];
    const SKILLS = ['Акробатика','Атлетика','Аркана','Анализ','Внимательность','Выживание','Запугивание','История','Ловкость рук','Медицина','Обман','Природа','Проницательность','Религия','Скрытность','Убеждение','Выступление','Уход за животными'];

    function pcInfo(b){
      const props = b.props || {};
      const stats = Array.isArray(b.stats) && b.stats.length >= 6 ? b.stats : [10,10,10,10,10,10];
      const text = String(b.text || '');
      const cls = String(props['Класс'] || '');
      const lvlFromCls = (cls.match(/(\d+)\s*$/) || [])[1];
      const level = Math.max(1, Math.min(20, +String(props['Уровень'] || props['Ур.'] || lvlFromCls || getPartyLevel()) || getPartyLevel()));
      const pbRaw = parseInt(String(props['БМ'] || '').replace('−', '-'), 10);
      const pb = isNaN(pbRaw) ? 2 + Math.floor((level - 1) / 4) : pbRaw;
      const saveLine = (text.match(/Спасброски\s*:\s*([^\n]*)/i) || [])[1] || '';
      const skillLine = (text.match(/Навыки\s*:\s*([^\n]*)/i) || [])[1] || '';
      const profSaves = saveLine.split(/[,;]/).map(x => x.trim().toLowerCase()).filter(Boolean);
      const saves = stats.slice(0, 6).map((v, i) => {
        const mod = Math.floor((+v - 10) / 2);
        const prof = profSaves.includes(ABIL[i].toLowerCase());
        return { mod, prof, bonus: mod + (prof ? pb : 0) };
      });
      const skills = skillLine.split(/[,;]/).map(x => x.trim()).filter(Boolean);
      return { name: b.title || 'Без имени', level, pb, saves, skills, hasSaves: profSaves.length > 0, meta: [cls, props['Раса']].filter(Boolean).join(', ') };
    }
    function partyFromBattle(){
      const all = Array.isArray(blocks) ? blocks : [];
      const parts = (typeof battleParts !== 'undefined' && Array.isArray(battleParts)) ? battleParts : [];
      const seen = new Set();
      const out = [];
      parts.filter(p => p && p.side === 'char').forEach(p => {
        const src = String(p.srcId || '');
        const byId = src ? all.find(b => b && b.id === src) : null;
        const name = String(p.name || '').trim();
        const b = byId || (name ? all.find(x => x && x.type === 'pc' && String(x.title || '').trim() === name) : null);
        if(!b || seen.has(b)) return;
        seen.add(b);
        out.push(Object.assign(pcInfo(b), { name: String(p.name || b.title || 'Без имени') }));
      });
      return out;
    }
    function renderPartyAnalysis(){
      const el = document.getElementById('encPartyAnalysis');
      if(!el) return;
      const pcs = partyFromBattle();
      if(!pcs.length){
        el.innerHTML = '<div class="party-an-title">Анализ партии</div><div class="party-an-empty">В бой не добавлены персонажи — добавьте героев в бой, и здесь появятся их слабые спасброски и пробелы в навыках.</div>';
        return;
      }
      const n = pcs.length;
      const bySave = ABIL.map((name, i) => {
        const vals = pcs.map(p => p.saves[i].bonus);
        const avg = vals.reduce((a, b) => a + b, 0) / n;
        return { i, name, avg, weak: pcs.filter((p, k) => p.saves[i].bonus <= 0).map(p => p.name), noProf: pcs.filter(p => !p.saves[i].prof).map(p => p.name), prof: pcs.filter(p => p.saves[i].prof).length };
      });
      const rank = bySave.slice().sort((a, b) => a.avg - b.avg || a.noProf.length - b.noProf.length);
      const weakSaves = rank.slice(0, 2);
      const known = pcs.flatMap(p => p.skills);
      const knownLower = known.map(x => x.toLowerCase());
      const missing = SKILLS.filter(sk => !knownLower.some(k => k === sk.toLowerCase() || k.includes(sk.toLowerCase())));
      const covered = SKILLS.length - missing.length;
      const pcRows = pcs.map(p => {
        const order = p.saves.map((sv, i) => ({ i, bonus: sv.bonus, prof: sv.prof })).sort((a, b) => a.bonus - b.bonus);
        const worst = order[0], best = order[order.length - 1];
        return `<li><b>${escapeHtml(p.name)}</b>${p.meta ? ` <span>${escapeHtml(p.meta)}</span>` : ''} · БМ +${p.pb}
          <span class="party-an-save">слабее: ${ABIL[worst.i]} ${signed(worst.bonus)}${worst.prof ? ' (влад.)' : ''} · сильнее: ${ABIL[best.i]} ${signed(best.bonus)}</span>
          ${p.hasSaves ? '' : ' <em>спасброски не указаны — считаю только модификатор</em>'}</li>`;
      }).join('');
      const weakSum = weakSaves.map(w => `${w.name} ${signed(Math.round(w.avg * 10) / 10)}`).join(', ');
      el.innerHTML = `<details class="party-an-details"${isPartyAnOpen() ? ' open' : ''}>
        <summary class="party-an-summary">
          <span class="party-an-title">Анализ партии <span>${n} ${ruPlural(n, 'герой', 'героя', 'героев')}</span></span>
          <span class="party-an-sum">Слабые спасброски: ${weakSum} · Навыки: ${covered} из ${SKILLS.length}</span>
          <span class="party-an-caret" aria-hidden="true">▸</span>
        </summary>
        <div class="party-an-body">
        <div class="party-an-grid">
          <div class="party-an-col">
            <b>Уязвимые спасброски</b>
            ${weakSaves.map(w => `<div class="party-an-line"><span class="party-an-tag">${w.name} ${signed(Math.round(w.avg * 10) / 10)}</span>
              владение у ${w.prof} из ${n}${w.noProf.length ? ` · без владения: ${escapeHtml(w.noProf.slice(0, 5).join(', '))}${w.noProf.length > 5 ? '…' : ''}` : ''}${w.weak.length ? ` · ≤ 0: ${escapeHtml(w.weak.join(', '))}` : ''}</div>`).join('')}
          </div>
          <div class="party-an-col">
            <b>Навыки</b>
            <div class="party-an-line">Покрыто партией: <span class="party-an-tag">${covered} из ${SKILLS.length}</span></div>
            ${missing.length ? `<div class="party-an-line">Ни у кого нет: ${escapeHtml(missing.join(', '))}</div>` : '<div class="party-an-line ok">Все ключевые навыки у кого-то есть.</div>'}
          </div>
        </div>
        <ul class="party-an-list">${pcRows}</ul>
        </div>
      </details>`;
    }

    return { pcInfo, partyFromBattle, renderPartyAnalysis };
  }
  return { create };
})();

export { EncounterParty };
