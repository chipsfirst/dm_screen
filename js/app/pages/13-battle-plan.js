import { battlePlanDue, normalizeBattlePlan, makeBattleParticipant } from '../core/03-battle-model.js';
import { ShiraHtml } from '../core/00-html.js';
import { battleLogPush } from './13-battle-log.js';

function refreshPlanIndicator(){
  const btn = document.getElementById('battlePlanBtn');
  if(!btn) return;
  const plan = battleTurn.plan || [];
  const count = plan.filter(r => battlePlanDue(r,battleParts,battleTurn.round)).length;
  btn.textContent = count ? 'К решению · ' + count : 'Тактика' + (plan.length ? ' · ' + plan.length : '');
  btn.classList.toggle('plan-ready', count > 0);
}

function bindBattlePlan(commit){
  const el = id => document.getElementById(id);
  const modal = el('battlePlanModal');
  const btn = el('battlePlanBtn');
  const form = el('planForm');
  const target = el('planTarget');
  const label = el('planLabel');
  const list = () => battleTurn.plan || [];
  const due = r => battlePlanDue(r, battleParts, battleTurn.round);
  const person = r => battleParts.find(p => p.id === r.target);
  const num = id => Number(el(id).value);
  let kind = 'effect';
  function describe(r){
    if(r.kind === 'wave') return 'Раунд ' + r.round + ' · ' + r.count + ' × ' + r.unit.name +
      ' · ХП ' + r.unit.hpMax + ' · КД ' + r.unit.ac + ' · инициатива ' + r.unit.init;
    const who = person(r)?.name || 'Участник выбыл';
    if(r.kind === 'phase') return [who, r.active ? 'Фаза началась' : 'ХП ≤ ' + r.threshold,
      r.ac && 'КД ' + r.ac, r.hp && 'ХП ' + r.hp].filter(Boolean).join(' · ');
    return [who, r.kind === 'start' ? 'Начало хода' : 'Конец хода',
      r.delta ? (r.delta > 0 ? '+' : '') + r.delta + ' ХП' : 'Напоминание',
      'Осталось ' + r.remaining, r.pending > 1 && 'В очереди ' + r.pending].filter(Boolean).join(' · ');
  }
  function draw(){
    const pending = [], queued = [];
    list().forEach((r,i) => {
      const now = due(r);
      const action = r.kind === 'wave' ? 'Ввести в бой' : r.kind === 'phase' ? 'Начать фазу' : r.delta ? 'Применить' : 'Готово';
      const row = '<div class="plan-item"><div><b>' + ShiraHtml.esc(r.label) + '</b><small>' +
        ShiraHtml.esc(describe(r)) + '</small></div><div class="plan-buttons">' +
        (now ? '<button type="button" class="btn-primary" data-apply-plan="' + i + '">' + action + '</button>' : '') +
        '<button type="button" data-skip-plan="' + i + '">' + (now ? 'Пропустить' : 'Убрать') + '</button></div></div>';
      (now ? pending : queued).push(row);
    });
    el('planDue').innerHTML = pending.join('');
    el('planDue').parentElement.hidden = !pending.length;
    el('planQueue').innerHTML = queued.join('') || '<p>Нет запланированных событий.</p>';
    refreshPlanIndicator();
  }
  function setThreshold(){
    const p = battleParts.find(x => x.id === target.value);
    el('planThreshold').value = String(Math.floor((+p?.hpMax || +p?.hp || 0)/2));
  }
  function configure(){
    const prev = target.value || battleSelId || battleTurn.turnId;
    const wave = kind === 'wave', phase = kind === 'phase';
    form.querySelectorAll('[data-plan-kind]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.planKind === kind)));
    for(const id of ['Effect','Phase','Wave']){
      const box = el('plan' + id);
      box.hidden = box.disabled = kind !== id.toLowerCase();
    }
    const options = battleParts.filter(p => wave || !phase || p.side === 'opp');
    target.replaceChildren(...options.map(p => new Option(p.name,p.id)));
    if(wave) target.prepend(new Option('Новый противник',''));
    if(!options.length && !wave) target.append(new Option('Сначала добавьте участника',''));
    if(!wave && options.some(p => p.id === prev)) target.value = prev;
    if(wave) target.value = '';
    target.required = !wave;
    el('planTargetRow').firstChild.textContent = wave ? 'Образец из боя' : phase ? 'Противник' : 'Участник';
    el('planAdd').disabled = !wave && !options.length;
    el('planLabelText').textContent = wave ? 'Имя подкрепления' : phase ? 'Название фазы' : 'Эффект или напоминание';
    label.placeholder = wave ? 'Гоблин' : phase ? 'Ярость дракона' : 'Например, горение';
    el('planHelp').textContent = wave ? 'В указанном раунде подтвердите выход подкрепления. Инициатива определит место в очереди.' :
      phase ? 'Когда ХП опустятся до порога, подтвердите смену фазы. Незаполненные параметры останутся прежними.' :
      'В начале или конце хода появится напоминание. Урон и лечение применяются после подтверждения.';
    setThreshold();
    el('planRound').value = String(battleTurn.round + 1);
  }
  function amount(){
    el('planAmountRow').hidden = el('planAmount').disabled = el('planAction').value === 'note';
  }
  el('planAction').addEventListener('change',amount);
  target.addEventListener('change', () => {
    if(kind === 'phase') setThreshold();
    if(kind !== 'wave') return;
    const p = battleParts.find(x => x.id === target.value);
    label.value = p?.name || '';
    el('planUnitHp').value = p?.hpMax || 7;
    el('planUnitAc').value = p?.ac || 13;
    el('planInit').value = p?.init === 0 ? 0 : p?.init || 10;
  });
  form.querySelectorAll('[data-plan-kind]').forEach(b => b.addEventListener('click', () => {
    if(kind === b.dataset.planKind) return;
    kind = b.dataset.planKind;
    label.value = '';
    configure();
  }));
  form.addEventListener('submit', event => {
    event.preventDefault();
    if(!label.value.trim()){ label.focus(); return; }
    if(list().length >= 60){ toast('В плане уже 60 событий'); return; }
    const name = label.value.trim();
    const base = {label:name,target:target.value};
    let entry;
    if(kind === 'wave'){
      const source = battleParts.find(x => x.id === target.value);
      const unit = makeBattleParticipant({...source, name, side:'opp', srcId:'', hp:num('planUnitHp'), hpMax:num('planUnitHp'),
        ac:num('planUnitAc'), init:num('planInit'), tempHp:0});
      entry = {label:name,kind,round:num('planRound'),count:num('planCount'),unit};
    }else if(kind === 'phase'){
      entry = {...base,kind,threshold:num('planThreshold'),ac:num('planAc'),hp:num('planHp')};
    }else{
      const action = el('planAction').value;
      const delta = action === 'note' ? 0 : (action === 'heal' ? 1 : -1) * num('planAmount');
      entry = {...base,kind:el('planWhen').value,remaining:num('planTimes'),delta};
    }
    commit(() => { battleTurn.plan = [...list(),...normalizeBattlePlan([entry])]; });
    label.value = '';
    draw();
    el(due(list().at(-1)) ? 'planDue' : 'planQueue').lastElementChild?.scrollIntoView({block:'nearest'});
  });
  modal.addEventListener('click', event => {
    if(event.target === modal){ closeModal(modal); return; }
    const control = event.target.closest('[data-apply-plan],[data-skip-plan]');
    if(!control) return;
    const apply = control.hasAttribute('data-apply-plan');
    const i = Number(control.dataset.applyPlan ?? control.dataset.skipPlan);
    const entry = list()[i];
    if(!entry || (apply && !due(entry))) return;
    commit(adjust => {
      const p = person(entry);
      if(entry.kind === 'wave' && apply){
        for(let j=1; j<=entry.count; j++){
          const name = entry.count > 1 ? entry.unit.name.slice(0,56) + ' ' + j : entry.unit.name;
          battleParts.push(makeBattleParticipant({...entry.unit,id:uniq(),srcId:'',name,side:'opp'}));
        }
        battleLogPush('Подкрепление: ' + entry.unit.name + ' × ' + entry.count);
      }else if(entry.kind === 'phase' && apply){
        if(entry.ac) p.ac = entry.ac;
        if(entry.hp){ p.hp = entry.hp; p.hpMax = Math.max(entry.hp,+p.hpMax || 0); }
        entry.active = true;
        return;
      }else if(entry.pending){
        entry.pending--;
        entry.remaining--;
        if(!entry.remaining) list().splice(i,1);
        if(apply && entry.delta) adjust(p,entry.delta);
        return;
      }
      list().splice(i,1);
    });
    draw();
  });
  btn.addEventListener('click', () => {
    configure(); amount(); draw();
    openModal(modal,btn);
    modal.querySelector('.plan-body').scrollTop = 0;
  });
  el('planClose').addEventListener('click', () => closeModal(modal));
}
export { bindBattlePlan, refreshPlanIndicator };
