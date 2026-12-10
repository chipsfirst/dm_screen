import { ShiraStore } from '../core/00-storage.js';

/* Звук, таймер боя и плотность карточек. */
/* ═══ Звуки (Web Audio, синтез — файлов нет) ═══ */
const SOUND_KEY = 'shirma_sound_v1';
const ALARM_VOL_KEY = 'shirma_sound_alarm_v1';
let soundOn = true;
let alarmVol = 1;
function initSoundPrefs(){
  try{
    soundOn = ShiraStore.text(SOUND_KEY) !== '0';
    const a = parseFloat(ShiraStore.text(ALARM_VOL_KEY));
    if(isFinite(a)) alarmVol = Math.min(1, Math.max(0, a));
  }catch(e){}
}
let audioCtx = null;
let soundScale = 1;
function audioReady(){
  try{
    if(!soundOn) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if(!AC) return null;
    if(!audioCtx) audioCtx = new AC();
    if(audioCtx.state==='suspended') audioCtx.resume();
    return audioCtx;
  }catch(e){ return null; }
}
function beep(freq, dur, type, vol, delay){
  try{
    const ctx=audioReady(); if(!ctx) return;
    const t0 = ctx.currentTime + (delay||0);
    const o=ctx.createOscillator(), g=ctx.createGain();
    o.type = type||'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(Math.max(.0001,(vol||.07)*soundScale), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0+dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0+dur+0.05);
  }catch(e){}
}
function alarmSound(){
  try{
    for(let i=0;i<4;i++){
      beep(880,.13,'square',.05,i*.42);
      beep(1320,.13,'square',.045,i*.42+.14);
    }
    beep(660,.18,'triangle',.04,1.74);
  }catch(e){}
}
function playSound(name){
  if(!soundOn) return;
  soundScale = name==='alarm' ? alarmVol : 1;
  if(name==='turn'){ beep(500,.08,'triangle'); beep(760,.11,'triangle',.05,.08); }
  else if(name==='crit'){ beep(660,.09,'square',.05); beep(880,.09,'square',.05,.09); beep(1320,.16,'square',.04,.18); }
  else if(name==='tick'){ beep(880,.04,'sine',.03); }
  else if(name==='round'){ beep(560,.09,'sine'); beep(560,.09,'sine',.06,.15); }
  else if(name==='ding'){ beep(980,.14,'sine'); beep(1470,.22,'sine',.05,.12); }
  else if(name==='alarm'){ alarmSound(); }
  soundScale = 1;
}
const soundBtn = document.getElementById('btnSound');
const soundMenu = document.getElementById('soundMenu');
const soundEnabled = document.getElementById('soundEnabled');
const soundAlarmVol = document.getElementById('soundAlarmVol');
function soundBtnState(){
  if(!soundBtn) return;
  soundBtn.title = soundOn ? 'Звуки включены — громкость' : 'Звуки выключены — включить';
  soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
  soundBtn.setAttribute('aria-expanded', soundMenu && soundMenu.classList.contains('open') ? 'true' : 'false');
}
function syncSoundUI(){
  if(soundEnabled) soundEnabled.checked = soundOn;
  if(soundAlarmVol) soundAlarmVol.value = String(Math.round(alarmVol*100));
  soundBtnState();
}
function closeSoundMenu(){
  if(soundMenu) soundMenu.classList.remove('open');
  soundBtnState();
}
if(soundBtn && soundMenu){
  soundBtn.addEventListener('click', e=>{
    e.stopPropagation();
    soundMenu.classList.toggle('open');
    soundBtnState();
  });
  document.addEventListener('click', e=>{
    if(!soundMenu.classList.contains('open')) return;
    if(e.target.closest('.sound-wrap')) return;
    closeSoundMenu();
  });
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeSoundMenu(); });
}
if(soundEnabled) soundEnabled.addEventListener('change', ()=>{
  soundOn = !!soundEnabled.checked;
  try{ ShiraStore.setText(SOUND_KEY, soundOn?'1':'0'); }catch(e){}
  soundBtnState();
});
if(soundAlarmVol) soundAlarmVol.addEventListener('input', ()=>{
  alarmVol = Math.min(1, Math.max(0, (parseInt(soundAlarmVol.value,10)||0)/100));
  try{ ShiraStore.setText(ALARM_VOL_KEY, String(alarmVol)); }catch(e){}
});
if(soundAlarmVol) soundAlarmVol.addEventListener('change', ()=> playSound('alarm'));
syncSoundUI();

/* ═══ Таймер боя: 1 раунд = 6 секунд ═══ */
let timerRunning=false, timerSeconds=0, timerInterval=null;
const timerBtn = document.getElementById('btnTimer');
const timerLbl = document.createElement('span');
timerLbl.className='hint'; timerLbl.id='timerLabel';
if(timerBtn && timerBtn.parentElement) timerBtn.parentElement.insertBefore(timerLbl, timerBtn.nextSibling);
function paintTimer(){
  const rounds=Math.floor(timerSeconds/6), s=timerSeconds%6;
  timerLbl.textContent = timerRunning
    ? `раунд ${rounds+1} · ${s}с`
    : (timerSeconds ? `таймер: ${timerSeconds}с (${rounds+1} раунд)` : '');
}
function timerToggle(){
  if(timerRunning){
    clearInterval(timerInterval); timerRunning=false;
    playSound('ding'); toast('Таймер остановлен');
  } else {
    audioReady();
    timerRunning=true;
    timerInterval=setInterval(()=>{
      timerSeconds++;
      const roundTick = timerSeconds%6===0;
      paintTimer();
      if(roundTick) playSound('round'); else playSound('tick');
    },1000);
    toast('Секундомер боя: 1 раунд = 6 секунд');
  }
  if(timerBtn) timerBtn.textContent = timerRunning?'⏹':'⏱ 6с';
  paintTimer();
}
if(timerBtn) timerBtn.addEventListener('click', timerToggle);

/* ═══ Вид карточек: обычные / компактные / плотная сетка ═══ */
const DENSITY_KEY = 'shirma_density_v1';
const DENSITY_MODES = ['', 'compact'];
const DENSITY_LABEL = { '': 'Обычные карточки', compact: 'Компактные карточки' };
function applyDensity(v){
  if(v === 'compact') document.documentElement.setAttribute('data-density', v);
  else document.documentElement.removeAttribute('data-density');
}
function initDensity(){
  let v = '';
  try{ v = ShiraStore.text(DENSITY_KEY) || ''; }catch(e){}
  if(DENSITY_MODES.indexOf(v) < 0) v = '';
  applyDensity(v);
}
(function(){
  const btn = document.getElementById('btnDensity');
  if(!btn) return;
  const cur = ()=> document.documentElement.getAttribute('data-density') || '';
  const sync = ()=>{
    const v = cur();
    btn.setAttribute('aria-pressed', v ? 'true' : 'false');
    btn.title = 'Вид карточек: ' + (DENSITY_LABEL[v] || DENSITY_LABEL['']);
  };
  sync();
  btn.addEventListener('click', ()=>{
    const v = cur();
    const next = DENSITY_MODES[(DENSITY_MODES.indexOf(v) + 1) % DENSITY_MODES.length];
    applyDensity(next);
    try{ ShiraStore.setText(DENSITY_KEY, next); }catch(e){}
    sync();
    toast(DENSITY_LABEL[next]);
  });
})();

function onSoundReady(fn){
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn, { once:true });
  else fn();
}
onSoundReady(initSoundPrefs);
onSoundReady(initDensity);

Object.assign(window, {
  audioReady, playSound, soundMenu, soundEnabled, soundAlarmVol
});
export {};
