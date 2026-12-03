// Invoer: aanraken, toetsenbord en controllers -> simpele "primitieven"
// Primitieven: UP DOWN TAP PASS CIRCLE KOP HAK LEFT RIGHT  (+ menu: NAV OK BACK START ANY)
const listeners = [];
export function onInput(fn) { listeners.push(fn); }
const now = () => performance.now() / 1000;
function emit(e) { e.t = e.t ?? now(); for (const l of listeners) l(e); }

export const aim = { kb: 0, touch: null, pads: [0, 0, 0, 0] }; // vasthouden-richten
const held = new Set();

// ---------- toetsenbord ----------
const KEYMAP = {
  ArrowUp: 'UP', KeyW: 'UP', ArrowDown: 'DOWN', KeyS: 'DOWN', ArrowLeft: 'LEFT', KeyA: 'LEFT', ArrowRight: 'RIGHT', KeyD: 'RIGHT',
  Space: 'TAP', KeyJ: 'PASS', KeyK: 'KOP', KeyH: 'HAK', KeyE: 'SPEC', KeyO: 'OMHAAL_KEYHINT', Tab: 'SWITCH', KeyC: 'SWITCH',
};
window.addEventListener('keydown', ev => {
  if (ev.repeat) { if (ev.code.startsWith('Arrow') || ev.code === 'Space') ev.preventDefault(); return; }
  const c = ev.code; held.add(c);
  if (c.startsWith('Arrow') || c === 'Space' || c === 'Tab' || c === 'Enter') ev.preventDefault();
  if (c === 'Escape' || c === 'KeyP') return emit({ src: 'kb', type: 'START' });
  if (c === 'KeyM') return emit({ src: 'kb', type: 'MUTE' });
  if (c === 'Enter' || c === 'NumpadEnter') return emit({ src: 'kb', type: 'OK' });
  if (c === 'Backspace') return emit({ src: 'kb', type: 'BACK' });
  if (/^Digit[1-7]$/.test(c)) emit({ src: 'kb', type: 'DIGIT', n: +c.slice(5) });
  const nav = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }[c];
  if (nav) emit({ src: 'kb', type: 'NAV', dx: nav[0], dy: nav[1] });
  if (c === 'Space') emit({ src: 'kb', type: 'OKSPACE' });
  if (c === 'ShiftLeft' || c === 'ShiftRight') emit({ src: 'kb', type: 'SPRINT' });
  const p = KEYMAP[c];
  if (p) emit({ src: 'kb', type: p, dir: p === 'PASS' ? Math.sign(aim.kb) : 0, code: c });
  if (c === 'KeyL') emit({ src: 'kb', type: 'SHIELD', code: c });
  emit({ src: 'kb', type: 'ANY' });
});
window.addEventListener('keyup', ev => {
  const c = ev.code;
  held.delete(c);
  if (c === 'ShiftLeft' || c === 'ShiftRight') emit({ src: 'kb', type: 'SPRINT_UP' });
  if (c === 'Space') emit({ src: 'kb', type: 'TAP_UP' });
  if (c === 'KeyJ') emit({ src: 'kb', type: 'PASS_UP' });
  if (c === 'KeyL') emit({ src: 'kb', type: 'SHIELD_UP', code: c });
  if (c.startsWith('Arrow')) emit({ src: 'kb', type: 'ARROW_UP', code: c });
});
window.addEventListener('blur', () => held.clear());
export function pollKeyboardAim() {
  const l = held.has('ArrowLeft') || held.has('KeyA'), r = held.has('ArrowRight') || held.has('KeyD');
  return (r ? 1 : 0) - (l ? 1 : 0);
}
export function pollKeyboardMove() {
  const l = held.has('ArrowLeft') || held.has('KeyA'), r = held.has('ArrowRight') || held.has('KeyD');
  const u = held.has('ArrowUp') || held.has('KeyW'), d = held.has('ArrowDown') || held.has('KeyS');
  return { x: (r ? 1 : 0) - (l ? 1 : 0), z: (d ? 1 : 0) - (u ? 1 : 0) };
}
export function isKeyHeld(code) { return held.has(code); }
export function pollKeyboardSprint() { return held.has('ShiftLeft') || held.has('ShiftRight'); }


// ---------- aanraken ----------
let gestureEl = null, touchEnabled = true;
export function setTouchTarget(el) { gestureEl = el; }
export function setTouchEnabled(v) { touchEnabled = v; }
const strokes = new Map();
function onDown(ev) {
  if (!touchEnabled || ev.target !== gestureEl) return;
  ev.preventDefault();
  strokes.set(ev.pointerId, { t0: now(), pts: [[ev.clientX, ev.clientY]], x0: ev.clientX, y0: ev.clientY, multi: strokes.size >= 1 });
}
function onMove(ev) { const s = strokes.get(ev.pointerId); if (s) { s.pts.push([ev.clientX, ev.clientY]); ev.preventDefault(); } }
function onUp(ev) {
  const s = strokes.get(ev.pointerId); if (!s) return; strokes.delete(ev.pointerId);
  s.pts.push([ev.clientX, ev.clientY]);
  const dur = now() - s.t0, x1 = ev.clientX, y1 = ev.clientY, dx = x1 - s.x0, dy = y1 - s.y0, dist = Math.hypot(dx, dy);
  const unit = Math.min(innerWidth, innerHeight) / 100; // 1% van korte zijde
  let len = 0, turn = 0, minY = s.y0, lastA = null;
  for (let i = 1; i < s.pts.length; i++) {
    const [ax, ay] = s.pts[i - 1], [bx, by] = s.pts[i]; const d = Math.hypot(bx - ax, by - ay); len += d; minY = Math.min(minY, by);
    if (d > 2) { const a = Math.atan2(by - ay, bx - ax); if (lastA !== null) { let da = a - lastA; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; turn += da; } lastA = a; }
  }
  const t = s.t0 + Math.min(dur, 0.08);
  emit({ src: 'touch', type: 'POINTER', x: x1, y: y1 });
  if (strokes.size >= 1 || s.multi) { // andere vinger nog binnen of was een tweevinger
    return emit({ src: 'touch', type: 'SPEC', x: s.x0, y: s.y0, t: s.t0 });
  }
  if (dist < 6 * unit && len < 10 * unit && dur < 0.5) return emit({ src: 'touch', type: 'TAP', x: s.x0, y: s.y0, t: s.t0 });
  if (Math.abs(turn) > 3.8 && len > 20 * unit) return emit({ src: 'touch', type: 'CIRCLE', t });
  const upAmt = s.y0 - minY;
  if (upAmt > 9 * unit && (y1 - minY) > 9 * unit && (y1 - minY) > 0.6 * upAmt) return emit({ src: 'touch', type: 'CIRCLE', t, updown: true });
  if (dist < 5 * unit) return emit({ src: 'touch', type: 'TAP', x: s.x0, y: s.y0, t: s.t0 });
  if (Math.abs(dy) > Math.abs(dx) * 0.9) emit({ src: 'touch', type: dy < 0 ? 'UP' : 'DOWN', t, x: s.x0, y: s.y0 });
  else { emit({ src: 'touch', type: dx < 0 ? 'LEFT' : 'RIGHT', t }); emit({ src: 'touch', type: 'PASS', dir: Math.sign(dx), t, x: s.x0, y: s.y0 }); }
}
window.addEventListener('pointerdown', onDown, { passive: false });
window.addEventListener('pointermove', onMove, { passive: false });
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', ev => strokes.delete(ev.pointerId));
// geen zoom / scroll
['gesturestart', 'gesturechange', 'gestureend'].forEach(n => document.addEventListener(n, e => e.preventDefault(), { passive: false }));
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || e.target.tagName === 'CANVAS') e.preventDefault(); }, { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', e => { const n = Date.now(); if (n - lastTouchEnd < 320 && e.target.tagName === 'CANVAS') e.preventDefault(); lastTouchEnd = n; }, { passive: false });

// ---------- controllers ----------
const padPrev = [];
export const padInfo = [];
export const padAxes = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];
export const padBtn = [null, null, null, null];
export function pollPads() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < 4; i++) {
    const p = pads[i];
    if (!p || !p.connected) { padPrev[i] = null; padInfo[i] = null; aim.pads[i] = 0; padAxes[i].x = padAxes[i].y = 0; padBtn[i] = null; continue; }
    padInfo[i] = { id: p.id, mapping: p.mapping };
    const prev = padPrev[i] || { b: [], ax: 0, ay: 0 };
    const b = p.buttons.map(x => (typeof x === 'object' ? (x.pressed || x.value > 0.5) : x > 0.5));
    let ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    // Joy-Con hat (Chrome, niet-standaard) op as 9
    if (p.mapping !== 'standard' && p.axes.length > 9 && Math.abs(p.axes[9]) <= 1.01 && p.axes[9] !== 0 && Math.abs(ax) < 0.2 && Math.abs(ay) < 0.2) {
      const h = Math.round((p.axes[9] + 1) * 3.5); const dirs = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
      if (h >= 0 && h < 8) [ax, ay] = dirs[h];
    }
    if (b[14]) ax = -1; if (b[15]) ax = 1; if (b[12]) ay = -1; if (b[13]) ay = 1;
    const src = 'pad' + i;
    aim.pads[i] = Math.abs(ax) > 0.25 ? ax : 0;
    padAxes[i].x = Math.abs(ax) > 0.18 ? ax : 0; padAxes[i].y = Math.abs(ay) > 0.18 ? ay : 0;
    padBtn[i] = b;
    const pressed = k => b[k] && !prev.b[k];
    let any = false;
    for (let k = 0; k < b.length; k++) if (pressed(k)) any = true;
    if (pressed(0)) { emit({ src, type: 'UP' }); emit({ src, type: 'OK', btn: 0 }); }
    if (pressed(1)) { emit({ src, type: 'TAP' }); emit({ src, type: 'OK', btn: 1 }); }
    if (pressed(2)) emit({ src, type: 'HAK' });
    if (pressed(3)) emit({ src, type: 'KOP' });
    if (pressed(4) || pressed(6)) emit({ src, type: 'PASS', dir: -1, btn: pressed(4) ? 4 : 6 });
    if (pressed(5) || pressed(7)) emit({ src, type: 'PASS', dir: 1, btn: pressed(5) ? 5 : 7 });
    if (pressed(9)) emit({ src, type: 'START' });
    if (pressed(8)) emit({ src, type: 'BACK' });
    if (pressed(10) || pressed(11)) emit({ src, type: 'SPEC' });
    const released = k => prev.b[k] && !b[k];
    if (released(1)) emit({ src, type: 'TAP_UP' });
    if (released(4) || released(5)) emit({ src, type: 'PASS_UP' });
    if (released(7)) emit({ src, type: 'SPRINT_UP' });
    if (pressed(7)) emit({ src, type: 'SPRINT' });
    // LT/L2: afschermen (met bal) / jockeyen (zonder bal)
    if (pressed(6)) emit({ src, type: 'SHIELD' });
    if (released(6)) emit({ src, type: 'SHIELD_UP' });
    // rechterstick-flick = trucje (scherm-richting)
    const rx = p.axes[2] || 0, ry = p.axes[3] || 0, rm = Math.hypot(rx, ry), prm = Math.hypot(prev.rx || 0, prev.ry || 0);
    if (rm > 0.7 && prm <= 0.7 && !prev.rArmed) {
      const dir = Math.abs(rx) > Math.abs(ry) ? (rx < 0 ? 'LEFT' : 'RIGHT') : (ry < 0 ? 'UP' : 'DOWN');
      emit({ src, type: 'TRICK', dir });
    }
    const rArmed = rm > 0.7 ? true : (rm < 0.3 ? false : !!prev.rArmed);
    // stick-/kruisflick
    const fx = Math.abs(ax) > 0.6 ? Math.sign(ax) : 0, fy = Math.abs(ay) > 0.6 ? Math.sign(ay) : 0;
    const pfx = Math.abs(prev.ax) > 0.6 ? Math.sign(prev.ax) : 0, pfy = Math.abs(prev.ay) > 0.6 ? Math.sign(prev.ay) : 0;
    if (fx && fx !== pfx) { emit({ src, type: fx < 0 ? 'LEFT' : 'RIGHT' }); emit({ src, type: 'NAV', dx: fx, dy: 0 }); }
    if (fy && fy !== pfy) { if (fy < 0) emit({ src, type: 'STICKUP' }); emit({ src, type: 'NAV', dx: 0, dy: fy }); }
    if (any) emit({ src, type: 'ANY' });
    padPrev[i] = { b, ax, ay, rx, ry, rArmed };
  }
}

export function pollPadMove(i = 0) {
  const a = padAxes[i] || padAxes[0];
  return { x: a.x || 0, y: a.y || 0 };
}
export function pollPadSprint(i = 0) {
  const b = padBtn[i];
  return !!(b && b[7]);
}
export function pollPadShield(i = 0) {
  const b = padBtn[i];
  return !!(b && b[6]);
}
