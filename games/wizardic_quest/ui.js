// ui.js: everything drawn with HTML instead of the canvas.
import { state } from './state.js';
import { onEvent } from './events.js';
import { icon } from './icons.js';
import { ALL_BOONS, FUSIONS, chooseBoon } from './boons.js';
import { STAFFS } from './staffs.js';
import { PERKS, loadGrimoire, buyPerk, earnDust } from './grimoire.js';
import { TRIALS, dailyTrial } from './trials.js';
import { BESTIARY } from './monsters.js';
import { WARES, atForge, priceOf, canBuy, buy } from './forge.js';
import { dailies, loadDailies, dayKey, QUEST_GOLD } from './quests.js';
import { FINAL_WAVE, waveSpec } from './waves.js';
import { LANDS } from './map.js';
import { rank } from './progress.js';
import { load, save } from './storage.js';
import { play } from './audio.js';
import { device, seen, press, usingPad } from './input.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const set = (node, v) => { if (node.textContent !== String(v)) node.textContent = v; };
const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const nightName = n => (n <= FINAL_WAVE ? `Night ${WORDS[n]}` : `Night ${n}`);
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let screen = 'title', shownAt = 0;

export const currentScreen = () => screen;
export function show(name) {
  // Count from the first frame after the screen is drawn: painting a new land can take half a second.
  screen = name; shownAt = Infinity; requestAnimationFrame(() => { shownAt = performance.now(); });
  document.body.dataset.screen = name || 'play';
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== `${name}Screen`;
  const s = $(`${name}Screen`);
  if (s) { s.scrollTop = 0; s.focus({ preventScroll: true }); }
}

export function buildUi(act) {
  for (const n of document.querySelectorAll('[data-icon]')) n.prepend(icon(n.dataset.icon));
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    play('click'); act(b.dataset.act, b);
  });
  for (const id of ['blink', 'nova']) $(id).addEventListener('pointerdown', e => { e.preventDefault(); press(id); });
  WARES.forEach((w, i) => {
    const b = el('button', 'ware'); b.type = 'button'; b.dataset.ware = i;
    const label = el('span', 'ware__label'); label.append(el('b', '', w.name), el('span', '', w.text));
    b.append(el('kbd', '', i + 1), icon(w.id), label, el('span', 'cost'));
    b.addEventListener('click', () => { buy(i); b.blur(); });
    $('wares').append(b);
  });
  onEvent((type, d) => {
    if (state.attract) return;
    if (type === 'wave') {
      if (d.boss) banner(d.name.split(',')[0], (d.name.split(', ')[1] || 'Once more').replace(/^the/, 'The'), true);
      else if (d.n % 3 === 1 && d.n > 1 && d.n <= FINAL_WAVE) banner(LANDS[state.land].name, LANDS[state.land].text);
      else banner(nightName(d.n), d.name);
    }
    if (type === 'travel') { const v = $('veil'); v.classList.remove('on'); void v.offsetWidth; v.classList.add('on'); }
    if (type === 'clear' && !d.final) banner(d.clean ? 'Night survived, unharmed' : 'Night survived', d.n % 3 === 0 ? 'A new land lies ahead' : 'The forge is open');
    if (type === 'clear' && d.final) banner('Vexmaw has fallen', 'Dawn breaks');
    if (type === 'roar' && d.rage) banner(`${d.title} is enraged`, '', true);
    if (type === 'quest') toast(`Quest complete: ${d.title}. +${QUEST_GOLD} gold`);
    if (type === 'offer') showOffer();
    if (type === 'boon') { show(null); renderBoons(); if (d.fusion) banner(d.name, 'Two boons become one'); }
    if (type === 'hurt') { const h = $('hurt'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); }
    if (type === 'nova' || type === 'blink') $(type).classList.add('used');
  });
}

let bannerTimer, toastTimer;
function banner(title, sub, dire = false) {
  const b = $('banner'); clearTimeout(bannerTimer);
  b.querySelector('strong').textContent = title; b.querySelector('span').textContent = sub;
  b.classList.toggle('dire', dire); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  bannerTimer = setTimeout(() => b.classList.remove('on'), 2600);
}
function toast(msg) { const t = $('toast'); clearTimeout(toastTimer); t.textContent = msg; t.classList.add('on'); toastTimer = setTimeout(() => t.classList.remove('on'), 3600); }

function showOffer() {
  const box = $('cards'); box.replaceChildren();
  $('boonSub').textContent = 'The fight is paused. Pick one power to keep for this run.';
  state.offer.forEach((b, i) => {
    const n = (state.player.boons[b.id] || 0) + 1, c = el('button', b.fusion ? 'card card--fusion' : 'card'); c.type = 'button';
    const pips = el('span', 'pips'); pips.setAttribute('aria-label', `Rank ${n} of ${b.max}`);
    for (let k = 1; k <= b.max; k++) pips.append(el('i', k < n ? 'have' : k === n ? 'next' : ''));
    c.append(icon(b.id), el('b', '', b.name), el('span', 'card__text', b.text(n, state.player)), b.fusion ? el('span', 'card__from', b.needs.map(id => ALL_BOONS.find(o => o.id === id).name).join(' + ')) : pips, el('kbd', '', i + 1));
    c.style.animationDelay = `${i * 70}ms`;
    c.addEventListener('click', () => pick(i));
    box.append(c);
  });
  // Point at a fusion that is one pick away, so builds feel planned rather than lucky.
  const have = state.player.boons, near = FUSIONS.find(f => !have[f.id] && f.needs.reduce((n, id) => n + (have[id] || 0), 0) < 3 && state.offer.some(b => f.needs.includes(b.id)) && f.needs.some(id => have[id]));
  $('hint').textContent = near ? `${near.needs.map(id => ALL_BOONS.find(o => o.id === id).name).join(' and ')} fuse into ${near.name} at three ranks between them.` : '';
  $('reroll').hidden = !state.rerolls; $('reroll').textContent = `Redraw (${state.rerolls} left)`;
  show('boon');
}
/** Clicks and keys count only after a beat, so a held trigger cannot choose for you. */
export const settled = () => performance.now() - shownAt > 420;
export function pick(i) { if (screen === 'boon' && settled()) chooseBoon(i); }

export function renderBoons() {
  const box = $('boons'); box.replaceChildren();
  for (const [id, n] of Object.entries(state.player.boons)) {
    const b = ALL_BOONS.find(o => o.id === id), s = el('span', b.fusion ? 'boon boon--fusion' : 'boon'); s.title = `${b.name}: ${b.text(n, state.player)}`;
    s.append(icon(id, `${b.name}, rank ${n}`)); if (n > 1) s.append(el('i', '', n));
    box.append(s);
  }
}

export function renderQuests() {
  loadDailies();
  $('quests').replaceChildren(...dailies.map(q => {
    const li = el('li', q.progress >= q.target ? 'done' : '');
    li.append(el('span', '', q.title), el('span', 'num', `${Math.floor(q.progress)}/${q.target}`)); return li;
  }));
}
export function renderBest() {
  const b = load('best', null);
  $('best').textContent = b ? `Best run: ${b.score.toLocaleString('en-US')} points, ${b.won ? `victory in ${clock(b.time)}` : `fell on night ${b.wave}`}` : '';
  $('dust').textContent = loadGrimoire().dust;
}

export function buildStaffs() {
  $('staffs').replaceChildren(...Object.entries(STAFFS).map(([id, s], i) => {
    const c = el('button', 'card card--staff'), im = new Image(); c.type = 'button'; c.dataset.act = 'staff'; c.dataset.staff = id;
    im.src = `assets/sprites/${s.sprite}.png`; im.alt = '';
    c.append(im, el('b', '', s.name), el('span', 'card__text', s.text), el('span', 'card__from', s.nova), el('kbd', '', i + 1)); return c;
  }));
}

export function renderGrimoire() {
  const g = loadGrimoire(); $('dust2').textContent = g.dust;
  $('perks').replaceChildren(...PERKS.map(p => {
    const n = g.perks[p.id] || 0, full = n >= p.max, b = el('button', 'ware perk'), label = el('span', 'ware__label'), cost = el('span', 'cost'), pips = el('span', 'pips');
    b.type = 'button'; b.disabled = full || g.dust < p.cost(n);
    for (let k = 1; k <= p.max; k++) pips.append(el('i', k <= n ? 'have' : ''));
    const top = el('span', 'perk__top'); top.append(el('b', '', p.name), pips); label.append(top, el('span', '', p.text));
    if (full) cost.append('Learned'); else cost.append(icon('dust', 'Stardust'), String(p.cost(n)));
    b.append(icon(p.icon), label, cost);
    b.addEventListener('click', () => { if (buyPerk(p.id)) { play('boon'); renderGrimoire(); renderBest(); } });
    return b;
  }));
}

export function renderDaily() {
  const d = dailyTrial(dayKey()), t = TRIALS[d.trial], best = load('daily', null);
  $('trialName').textContent = t.name; $('trialText').textContent = t.text; $('trialStaff').textContent = STAFFS[d.staff].name;
  $('trialBest').textContent = best?.day === d.day ? `Your best today: ${best.score.toLocaleString('en-US')}` : 'You have not played today’s trial yet.';
}

export function updateHud() {
  const p = state.player, w = state.wave, resting = w.phase === 'rest';
  $('hpFill').style.transform = `scaleX(${p.hp / p.maxHp})`; $('hpLag').style.transform = `scaleX(${p.hp / p.maxHp})`;
  set($('hpText'), `${Math.ceil(p.hp)} / ${p.maxHp}`);
  $('xpFill').style.transform = `scaleX(${Math.min(1, p.xp / p.xpMax)})`;
  set($('level'), p.level); set($('gold'), p.gold); set($('essence'), p.essence); set($('score'), state.stats.score.toLocaleString('en-US'));
  document.body.classList.toggle('low', p.hp > 0 && p.hp < p.maxHp * 0.3);
  for (const [id, t, max] of [['blink', p.blinkTimer, p.blinkDelay], ['nova', p.novaTimer, p.novaDelay]]) {
    $(id).style.setProperty('--wait', (t / max).toFixed(3)); $(id).classList.toggle('ready', t <= 0);
    set($(id).querySelector('.count'), t > 0.95 ? Math.ceil(t) : '');
  }
  const boss = state.monsters.find(m => m.boss);
  $('bossBar').hidden = !boss;
  if (boss) { $('bossFill').style.transform = `scaleX(${boss.hp / boss.maxHp})`; $('bossBar').classList.toggle('rage', !!boss.raged); }
  if (boss) set($('bossName'), boss.title);
  $('wave').hidden = !!boss;
  const ahead = resting && waveSpec(w.index + 1).boss;
  set($('waveName'), resting ? (w.index === 0 ? 'The clearing is quiet' : ahead ? `${BESTIARY[ahead].title} is coming` : 'The forge is open') : `${nightName(w.index)}${w.index <= FINAL_WAVE ? ` of ${WORDS[FINAL_WAVE]}` : ''}`);
  set($('waveInfo'), w.victory ? '' : resting ? `${w.index ? 'Next night' : 'Night one'} in ${Math.ceil(w.timer)}s` : `${Math.max(0, w.total - w.slain)} left`);
  $('next').hidden = !resting || w.victory || w.index === 0;
  const near = atForge() && state.mode === 'play';
  $('forge').hidden = !near;
  if (near) for (const b of $('wares').children) {
    const ware = WARES[b.dataset.ware], c = priceOf(ware), kind = c.gold ? 'gold' : 'essence', cost = b.lastElementChild;
    if (cost.dataset.v !== kind + c[kind]) { cost.dataset.v = kind + c[kind]; cost.replaceChildren(icon(kind, kind), document.createTextNode(c[kind])); }
    b.classList.toggle('cant', !canBuy(ware));
  }
  const tip = usingPad() ? [!seen.move && 'Walk with the left stick, aim and cast with the right', w.index >= 1 && !seen.blink && 'Press A to blink through danger', w.index >= 2 && !seen.nova && 'Press X for Nova when they close in'] : device.touch
    ? [!seen.move && 'Drag anywhere to walk. Spells aim themselves.', w.index >= 1 && !seen.blink && 'Tap Blink to dash through danger', w.index >= 2 && !seen.nova && 'Tap Nova to clear the space around you']
    : [!seen.move && 'Walk with W A S D or the arrow keys', !seen.cast && 'Hold the mouse button to cast at the pointer', w.index >= 1 && w.clock > 5 && !seen.blink && 'Press Space to blink through danger', w.index >= 2 && !seen.nova && 'Press Q or right-click for Nova when they close in'];
  set($('tip'), (state.time > 0.8 && (!resting || w.index === 0) && tip.find(Boolean)) || '');
}

export function showEnd(won) {
  const s = state.stats, score = s.score, daily = state.daily, stored = load(daily ? 'daily' : 'best', null);
  const prev = daily && stored?.day !== daily ? null : stored, record = !prev || score > prev.score, dust = earnDust(state);
  if (record && daily) save('daily', { day: daily, score });
  else if (record && !state.saved) save('best', { score, won: state.won, time: state.time, wave: state.wave.index });
  state.saved = true;
  $('earned').textContent = dust; $('share').hidden = !daily; $('share').textContent = 'Copy result';
  $('endTitle').textContent = won ? 'Dawn breaks' : state.won ? 'The dark takes you at last' : 'The dark takes you';
  $('endText').textContent = won ? 'Vexmaw is dead and all three lands are yours.'
    : state.wave.boss ? BESTIARY[state.wave.boss].lore
    : `You fell on night ${state.wave.index} in ${LANDS[state.land].name.replace(/^The/, 'the')}. Stardust you gathered can be spent in the Grimoire.`;
  $('rank').textContent = rank(score); $('record').hidden = !record || !prev;
  $('endStats').replaceChildren(...[['Score', score.toLocaleString('en-US')], ['Time', clock(state.time)], ['Level', state.player.level], ['Monsters slain', s.kills], ['Damage dealt', s.damage.toLocaleString('en-US')], ['Damage taken', s.taken]]
    .flatMap(([k, v]) => [el('dt', '', k), el('dd', '', v)]));
  $('endless').hidden = !won;
  show('end');
}

export async function shareResult() {
  const d = String(state.daily), t = TRIALS[state.trial].name;
  const text = `Wizardic Quest daily trial ${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}: ${t}. ${state.stats.score.toLocaleString('en-US')} points, rank ${rank(state.stats.score)}, ${state.won ? 'all nine nights' : `fell on night ${state.wave.index}`}. https://onurbarut.github.io/games/wizardic_quest/`;
  try { await navigator.clipboard.writeText(text); $('share').textContent = 'Copied'; } catch { $('share').textContent = 'Copying was blocked by the browser'; }
}
