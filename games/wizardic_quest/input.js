// input.js: keyboard, mouse and touch, merged into one intent per step.
import { idleInput } from './sim.js';
import { screenToWorld } from './render.js';

const held = new Set();
const mouse = { x: innerWidth / 2 + 100, y: innerHeight / 2, down: false, used: false };
const stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 };
let blink = false, nova = false;
export const device = { touch: matchMedia('(pointer: coarse)').matches };
export const seen = { move: false, cast: false, blink: false, nova: false };

export function clearInput() { held.clear(); mouse.down = false; blink = nova = false; releaseStick(); }
function releaseStick() { stick.id = null; stick.x = stick.y = 0; document.body.classList.remove('steering'); }

export function setupInput(cv, { onKey, onTouch }) {
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (onKey(e)) { e.preventDefault(); return; }
    if (e.repeat) return;
    held.add(e.code);
    if (e.code === 'Space' || e.code.startsWith('Shift')) blink = true;
    if (e.code === 'KeyQ' || e.code === 'KeyE') nova = true;
  });
  addEventListener('keyup', e => held.delete(e.code));
  addEventListener('blur', clearInput);
  addEventListener('contextmenu', e => { if (e.target === cv) e.preventDefault(); });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') {
      if (e.pointerId !== stick.id) return;
      const dx = e.clientX - stick.x0, dy = e.clientY - stick.y0, d = Math.hypot(dx, dy), k = Math.min(1, d / 46) / (d || 1);
      stick.x = dx * k; stick.y = dy * k; drawStick();
    } else { mouse.x = e.clientX; mouse.y = e.clientY; mouse.used = true; if (Math.hypot(e.movementX, e.movementY) > 3) pad.used = false; }
  });
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') {
      if (!device.touch) { device.touch = true; onTouch(); }
      if (stick.id !== null) return;
      Object.assign(stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 });
      document.body.classList.add('steering'); drawStick();
    } else {
      mouse.x = e.clientX; mouse.y = e.clientY; mouse.used = true;
      if (e.button === 2) nova = true; else mouse.down = true;
    }
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
    if (e.pointerType === 'touch') { if (e.pointerId === stick.id) releaseStick(); } else if (e.button !== 2) mouse.down = false;
  });
}
function drawStick() {
  const el = document.getElementById('stick');
  el.style.transform = `translate(${stick.x0}px, ${stick.y0}px)`;
  el.firstElementChild.style.transform = `translate(${stick.x * 40}px, ${stick.y * 40}px)`;
}
export function press(what) { if (what === 'blink') blink = true; else nova = true; }

const pad = { was: [], used: false };
/** Poll the first standard gamepad. Returns sticks, held buttons and buttons pressed since last time. */
export function pollPad() {
  const g = [...(navigator.getGamepads?.() || [])].find(p => p?.connected && p.mapping === 'standard');
  if (!g) { pad.used = false; return null; }
  const held = g.buttons.map(b => b.pressed || b.value > 0.4), hit = held.map((b, i) => b && !pad.was[i]);
  const dead = (x, y) => (Math.hypot(x, y) < 0.22 ? [0, 0] : [x, y]);
  const [lx, ly] = dead(g.axes[0], g.axes[1]), [rx, ry] = dead(g.axes[2] || 0, g.axes[3] || 0);
  const tilt = Math.abs(lx) > 0.6 ? Math.sign(lx) : Math.abs(ly) > 0.6 ? Math.sign(ly) : 0;
  const nudge = tilt && !pad.tilt ? tilt : 0; pad.tilt = tilt;
  pad.was = held;
  if (hit.some(Boolean) || lx || ly || rx || ry) pad.used = true;
  return Object.assign(pad, { lx, ly, rx, ry, held, hit, nudge });
}
export const usingPad = () => pad.used;

const down = (...codes) => codes.some(c => held.has(c));
export function readInput(autoAim, enemiesNear, wizard) {
  const i = idleInput();
  i.mx = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0) + stick.x;
  i.my = (down('KeyS', 'ArrowDown') ? 1 : 0) - (down('KeyW', 'ArrowUp') ? 1 : 0) + stick.y;
  const w = screenToWorld(mouse.x, mouse.y); i.aimX = w.x; i.aimY = w.y;
  i.autoAim = device.touch || autoAim || down('KeyJ', 'KeyF') || !mouse.used;
  i.fire = mouse.down || down('KeyJ', 'KeyF') || ((device.touch || autoAim) && enemiesNear);
  if (pad.used) {
    i.mx += pad.lx; i.my += pad.ly;
    const aiming = Math.hypot(pad.rx, pad.ry) > 0;
    if (aiming) { i.aimX = wizard.x + pad.rx * 400; i.aimY = wizard.y - 50 + pad.ry * 400; }
    if (aiming || pad.held[7]) { i.fire = true; i.autoAim = !aiming; } else if (!mouse.down) i.autoAim = true;
  }
  i.blink = blink; i.nova = nova; blink = nova = false;
  if (i.mx || i.my) seen.move = true;
  if (i.fire) seen.cast = true;
  if (i.blink) seen.blink = true;
  if (i.nova) seen.nova = true;
  return i;
}
