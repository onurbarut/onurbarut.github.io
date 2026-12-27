// main.js: the shell around the simulation. Screens, settings, and a fixed-step loop.
import { state, newRun } from './state.js';
import { step } from './sim.js';
import { STEP } from './constants.js';
import { makeBot } from './bot.js';
import { startWave } from './waves.js';
import { buy } from './forge.js';
import { onEvent } from './events.js';
import { fx, updateFx, resetFx } from './fx.js';
import { loadArt, resize, draw, snapCamera } from './render.js';
import { setAudio, unlockAudio, suspendAudio } from './audio.js';
import { setupInput, readInput, clearInput, pollPad, press, device, seen } from './input.js';
import { buildUi, buildStaffs, show, currentScreen, updateHud, showEnd, renderQuests, renderBest, renderBoons, renderGrimoire, renderDaily, shareResult, settled, pick } from './ui.js';
import { rerollOffer } from './boons.js';
import { VERSION } from './releases.js';
import { loadGrimoire } from './grimoire.js';
import { dailyTrial } from './trials.js';
import { dayKey } from './quests.js';
import { NIGHTS_PER_LAND, LANDS } from './map.js';
import { load, save, disableSaves } from './storage.js';

const cv = document.getElementById('game'), ctx = cv.getContext('2d', { alpha: false });
const query = new URLSearchParams(location.search);
const settings = { sound: true, music: true, shake: !matchMedia('(prefers-reduced-motion: reduce)').matches, autoAim: false, ...load('settings', {}) };
let bot = null, fps = 60, tour = 0, choice = { staff: 'ember' };

function applySettings() {
  setAudio('sound', settings.sound); setAudio('music', settings.music); fx.calm = !settings.shake;
  for (const b of document.querySelectorAll('[data-setting]')) b.setAttribute('aria-pressed', settings[b.dataset.setting]);
  document.body.classList.toggle('muted', !settings.sound && !settings.music);
  save('settings', settings);
}

function toTitle() {
  // The title screen tours the lands, with a different staff in each.
  const land = tour++ % LANDS.length;
  newRun({ attract: true, wave: land * NIGHTS_PER_LAND + 2, staff: ['ember', 'rime', 'storm'][land] }); state.wave.timer = 1; state.player.maxHp = state.player.hp = 1e6;
  for (const k of ['multishot', 'pierce', 'wisps']) state.player[k] = 2;
  bot = makeBot(0.9); resetFx(); snapCamera(); renderQuests(); renderBest(); show('title');
}
function begin() {
  const { staff, daily } = choice, today = daily ? dailyTrial(dayKey()) : null;
  const seed = today ? today.seed : query.has('seed') ? Number(query.get('seed')) >>> 0 : undefined;
  const wave = query.has('debug') ? Math.max(1, Number(query.get('wave')) || 1) : 1;
  bot = query.has('debug') && query.has('autoplay') ? makeBot(0.9) : null; 
  // Perks stay out of the daily trial, so its scores compare fairly.
  newRun({ seed, wave, staff: today ? today.staff : staff, trial: today?.trial ?? null, perks: today ? {} : loadGrimoire().perks });
  state.daily = today ? today.day : 0;
  if (wave > 1) { state.pendingBoons = wave + 1; state.player.gold = 40 * wave; state.player.essence = 3 * wave; }
  if (bot) for (const k of Object.keys(seen)) seen[k] = true;      // no lessons for the bot
  resetFx(); snapCamera(); clearInput(); renderBoons(); updateHud(); show(null);
}
function pause() { if (currentScreen() === null && state.mode === 'play' && !state.attract) { clearInput(); renderQuests(); show('pause'); } }
function resume() { clearInput(); show(null); }

function act(name, el) {
  if (name === 'begin') show('staff');
  else if (name === 'staff') { choice = { staff: el.dataset.staff }; begin(); }
  else if (name === 'daily') { renderDaily(); show('daily'); }
  else if (name === 'trial') { choice = { daily: true }; begin(); }
  else if (name === 'grimoire') { renderGrimoire(); show('grimoire'); }
  else if (name === 'back') { renderBest(); show('title'); }
  else if (name === 'reroll') rerollOffer();
  else if (name === 'share') shareResult();
  else if (name === 'retry') begin();
  else if (name === 'resume') resume();
  else if (name === 'pause') pause();
  else if (name === 'title') toTitle();
  else if (name === 'next') { startWave(); el.blur(); }
  else if (name === 'endless') { state.mode = 'play'; state.saved = false; resume(); }
  else if (name === 'mute') { const on = !(settings.sound || settings.music); settings.sound = settings.music = on; applySettings(); }
  else if (name === 'toggle') { settings[el.dataset.setting] = !settings[el.dataset.setting]; applySettings(); }
}

/** Returns true when the key belonged to the interface rather than the wizard. */
function onKey(e) {
  const s = currentScreen(), digit = /^(Digit|Numpad)([1-4])$/.exec(e.code)?.[2];
  if (e.code === 'KeyM' && !e.repeat) { act('mute'); return true; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (e.repeat) return true; if (s === null) pause(); else if (s === 'pause') resume(); else if (['staff', 'daily', 'grimoire'].includes(s)) act('back'); return true; }
  if (s === null) {
    if (digit) { if (!e.repeat) buy(digit - 1); return true; }
    if (e.code === 'Enter' && !e.repeat && state.wave.phase === 'rest' && state.wave.index > 0 && !state.wave.victory) { startWave(); return true; }
    if (/^(Space|Arrow)/.test(e.code)) { e.preventDefault(); if (document.activeElement !== document.body) document.activeElement?.blur?.(); }
    return false;
  }
  if (s === 'boon' && e.code === 'KeyR' && !e.repeat) { rerollOffer(); return true; }
  if (s === 'boon' || s === 'staff') {
    const cards = [...document.querySelectorAll(s === 'boon' ? '#cards .card' : '#staffs .card')];
    if (digit && digit < 4) { if (s === 'boon') pick(digit - 1); else cards[digit - 1].click(); return true; }
    const i = cards.indexOf(document.activeElement);
    if (['ArrowRight', 'ArrowDown', 'KeyD'].includes(e.code)) { cards[(i + 1) % cards.length].focus(); return true; }
    if (['ArrowLeft', 'ArrowUp', 'KeyA'].includes(e.code)) { cards[(i + cards.length * 2 - 1) % cards.length].focus(); return true; }
  }
  if (e.repeat && (e.code === 'Space' || e.code === 'Enter')) return true;
  if (e.code === 'Enter' && s === 'title' && !document.activeElement?.closest?.('a, button')) { show('staff'); return true; }
  return false;
}

/** Gamepad: play with the sticks, and move through menus with the d-pad or left stick. */
function handlePad() {
  const g = pollPad(); if (!g) return;
  const s = currentScreen();
  if (g.hit.some(Boolean)) unlockAudio();
  if (g.hit[9]) { if (s === null) pause(); else if (s === 'pause') resume(); return; }
  if (s === null) {
    // Latched, because some frames run no simulation step and would lose the press.
    if (g.hit[0] || g.hit[4]) press('blink');
    if (g.hit[2] || g.hit[5]) press('nova');
    if (g.hit[3] && state.wave.phase === 'rest' && state.wave.index > 0 && !state.wave.victory) startWave();
    [12, 15, 13, 14].forEach((b, i) => { if (g.hit[b]) buy(i); });
    return;
  }
  const list = [...document.querySelectorAll(`#${s}Screen button:not([hidden]):not(:disabled), #${s}Screen a`)], at = list.indexOf(document.activeElement);
  const move = (g.hit[13] || g.hit[15] ? 1 : 0) - (g.hit[12] || g.hit[14] ? 1 : 0) || g.nudge;
  if (move && list.length) list[(Math.max(at, move > 0 ? -1 : 0) + move + list.length) % list.length].focus();
  if (g.hit[0] && (s !== 'end' || settled())) (list[at] || list[0])?.click();
  if (g.hit[1] && ['staff', 'daily', 'grimoire'].includes(s)) act('back');
  g.hit = [];
}

let prev = 0, pool = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - prev) / 1000 || 0); prev = now;
  if (dt > 0) fps += (1 / dt - fps) * 0.05;
  handlePad();
  const s = currentScreen(), running = s === null || state.attract;
  if (bot && s === 'boon' && !state.attract && Math.random() < 0.02) bot();
  if (running) {
    if (fx.stop > 0) fx.stop -= dt;                    // hit-stop: the world holds its breath
    else {
      pool += dt;
      while (pool >= STEP) {
        pool -= STEP;
        step(bot ? bot() : readInput(settings.autoAim, state.monsters.some(m => Math.hypot(m.x - state.player.x, m.y - state.player.y) < 560), state.player));
        if (state.mode !== 'play' && !state.attract) { pool = 0; break; }
      }
    }
  }
  if (s !== 'pause') updateFx(dt);
  draw(ctx, cv, dt, Math.min(1, pool / STEP));
  if (!state.attract) updateHud();
  if (query.has('debug')) document.getElementById('debug').textContent = `${fps.toFixed(0)} fps, seed ${state.seed}, ${state.monsters.length} monsters, ${state.projectiles.length} shots, ${fx.parts.length} particles`;
}

async function boot() {
  const box = document.getElementById('load');
  try {
    if (query.has('debug')) { disableSaves(); document.getElementById('debug').hidden = false; window.wq = { state, fx }; }
    await Promise.all([loadArt(), document.fonts?.load('16px "Jersey 15"').catch(() => {}), document.fonts?.load('16px "Jacquard 24"').catch(() => {})]);
    buildUi(act); buildStaffs(); applySettings(); resize(cv); addEventListener('resize', () => resize(cv));
    setupInput(cv, { onKey, onTouch: () => document.body.classList.add('touch') });
    document.body.classList.toggle('touch', device.touch);
    for (const t of ['pointerdown', 'keydown']) addEventListener(t, unlockAudio);
    document.addEventListener('visibilitychange', () => { suspendAudio(document.hidden); if (document.hidden) pause(); });
    addEventListener('blur', pause);
    onEvent((type) => {
      if (state.attract) return;
      if (type === 'over') setTimeout(() => state.mode === 'over' && showEnd(false), 1300);
      if (type === 'won') showEnd(true);
    });
    document.getElementById('version').textContent = VERSION;
    toTitle(); box.remove(); requestAnimationFrame(frame);
  } catch (err) {
    box.classList.add('error');
    box.textContent = location.protocol === 'file:'
      ? 'Browsers block game modules opened straight from disk. Run "python3 -m http.server 8080" in this folder, then open http://localhost:8080.'
      : `The game could not start. ${err.message}. Reload the page to try again.`;
    console.error(err);
  }
}
boot();
