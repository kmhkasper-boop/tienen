import * as THREE from '../vendor/three.module.js';
import { buildWorld, makeBall, makeCharacter, animateCharacter, setAnim, FIELD } from './world.js';
import * as SND from './audio.js';
import { onInput, aim, pollKeyboardAim, pollPads, padInfo, setTouchTarget, setTouchEnabled } from './input.js';

const VERSION = '20261202-180531';
const Q = new URLSearchParams(location.search);
const SPEED = +(Q.get('speed') || 1);
const START_PTS = +(Q.get('pts') || 10);
const AUTO = Q.has('auto');
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const realNow = () => performance.now() / 1000;
const GRAV = 9.0, BALL_R = 0.11, CONTACT_Y = 0.9;

// ---------- renderer ----------
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const QUAL = { shadows: true, shadowSize: isTouch ? 1024 : 2048 };
const canvas = $('gl'), fx = $('fx'), fxc = fx.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isTouch ? 2 : 1.75));
renderer.shadowMap.enabled = QUAL.shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 140);
const world = buildWorld(scene, QUAL);
const ballObj = makeBall(); scene.add(ballObj.mesh); scene.add(ballObj.blob); scene.add(ballObj.trail);
setTouchTarget(canvas);

let W = 1, H = 1, DPR = 1;
function resize() {
  W = innerWidth; H = innerHeight; DPR = Math.min(devicePixelRatio || 1, 2);
  renderer.setSize(W, H, false);
  fx.width = W * DPR; fx.height = H * DPR; fxc.setTransform(DPR, 0, 0, DPR, 0, 0);
  camera.aspect = W / H;
  const hfov = W > H ? 64 : 56;
  const vf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hfov) / 2) / camera.aspect);
  camera.fov = clamp(THREE.MathUtils.radToDeg(vf), 46, 100);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200)); resize();
const portrait = () => H > W;

// ---------- spelers ----------
const HUMAN_LOOKS = [
  { shirt: '#3a86ff', shorts: '#1b263b', hair: '#5a3a22', hairStyle: 'short', extra: ['headband'], capColor: '#ffffff', number: '1' },
  { shirt: '#e63946', shorts: '#2b2d42', hair: '#2b1a10', hairStyle: 'short', extra: ['cap'], capColor: '#ffffff', number: '2', skin: '#c68a5e' },
  { shirt: '#2a9d8f', shorts: '#264653', hair: '#d8a24a', hairStyle: 'ponytail', extra: ['beanie'], capColor: '#f4a261', number: '3' },
  { shirt: '#8338ec', shorts: '#22223b', hair: '#1a1a1a', hairStyle: 'curly', extra: [], number: '4', skin: '#8d5a3b' },
];
const ROSTER = [
  { name: 'Kees', short: 'Kees', look: { shirt: '#f77f00', shorts: '#3d405b', hair: '#6b4a2f', hairStyle: 'bald', extra: ['moustache'], belly: true, height: 1.04, skin: '#f2b896' }, skill: 0.62, tricks: 0.25, keep: 0.62, lines: ['Hoppa!', 'Kassa!', 'Ouwe rot!'] },
  { name: 'Oma Truus', short: 'Oma', look: { shirt: '#7b2cbf', shorts: '#4a4e69', hair: '#d9d9d9', hairStyle: 'bun', extra: ['glasses'], longSleeve: true, height: 0.92, socks: '#e8e8e8' }, skill: 0.52, tricks: 0.55, keep: 0.5, lines: ['Kijk oma eens!', 'Ha! Nog niet verleerd!', 'Hup hup!'] },
  { name: 'Snelle Sem', short: 'Sem', look: { shirt: '#ffbe0b', shorts: '#1d3557', hair: '#3b2414', hairStyle: 'short', extra: ['capBack'], capColor: '#d62828', height: 0.82, number: '10' }, skill: 0.6, tricks: 0.65, keep: 0.4, lines: ['Te makkie!', 'Woehoe!', 'Zag je dat?!'] },
  { name: 'Fatima', short: 'Fatima', look: { shirt: '#06d6a0', shorts: '#073b4c', hair: '#111111', hairStyle: 'ponytail', extra: [], skin: '#b07850', height: 0.96, number: '7' }, skill: 0.72, tricks: 0.3, keep: 0.66, lines: ['Bam!', 'Lekker!', 'In de kruising!'] },
  { name: 'Dirk', short: 'Dirk', look: { shirt: '#1d3557', shorts: '#111111', hair: '#7a4b26', hairStyle: 'short', extra: ['beanie', 'beard'], capColor: '#e9c46a', longSleeve: true, height: 1.06 }, skill: 0.55, tricks: 0.35, keep: 0.72, lines: ['Niet zo hard!', 'Hé hé!', 'Die is binnen!'] },
];
const SHOTS = {
  schot: { label: 'Schot', pts: 1, speed: 17, win: [0.06, 0.14, 0.24], anim: 'kick', y: 0.75 },
  kop: { label: 'Kopbal', pts: 2, speed: 12.5, win: [0.045, 0.11, 0.2], anim: 'header', y: 0.55 },
  hak: { label: 'Hakje', pts: 2, speed: 11, win: [0.045, 0.11, 0.2], anim: 'heel', y: 0.5 },
  omhaal: { label: 'Omhaal', pts: 3, speed: 15.5, win: [0.035, 0.085, 0.17], anim: 'bicycle', y: 1.0 },
};
const WIN = { juggle: [0.07, 0.15, 0.24], pass: [0.07, 0.15, 0.24], keeper: [0.09, 0.19, 0.3], finale: [0.07, 0.16, 0.26] };
const DIFF = {
  makkelijk: { win: 1.6, mistake: 0.16, wide: 0.15, keepMul: 0.75, slow: 0.6, reach: 1.25, streak: 2, early: true, aimMul: 0.7 },
  normaal: { win: 1.25, mistake: 0.09, wide: 0.09, keepMul: 1.0, slow: 0.7, reach: 1.0, streak: 2, early: true, aimMul: 0.85 },
  moeilijk: { win: 1.0, mistake: 0.04, wide: 0.05, keepMul: 1.15, slow: 0.82, reach: 0.85, streak: 3, early: false, aimMul: 1.0 },
};

const G = {
  screen: 'menu', mode: 'alone', players: [], keeper: 0, phase: 'idle', gt: 0, paused: false,
  timeScale: 1, slowUntil: 0, slowScale: 1, timers: [], pending: null, shot: null, popups: [], bubbles: [], stars: [],
  settings: { pc: +(localStorage.getItem('tienen_pc') || 3), fk: localStorage.getItem('tienen_fk') || 'random' },
  lobby: [], lastSrcType: isTouch ? 'touch' : 'kb', finale: null, juggles: 0, stats: { goals: 0 }, drill: null, saveStreak: 0,
};
G.settings.diff = localStorage.getItem('tienen_diff') || 'normaal';
G.settings.hints = localStorage.getItem('tienen_hints') !== '0';
G.known = (() => { try { return JSON.parse(localStorage.getItem('tienen_known') || '{}'); } catch (e) { return {}; } })();
G.gamesPlayed = +(localStorage.getItem('tienen_games') || 0);
const D = () => (G.mode === 'tutorial' ? DIFF.makkelijk : DIFF[G.settings.diff] || DIFF.normaal);
const winMul = () => D().win * (!G.drill && G.gamesPlayed < 3 ? 1.15 : 1);
const helpMode = () => G.settings.hints && (!!G.drill || G.gamesPlayed < 4);
function learned(a) { G.known[a] = (G.known[a] || 0) + 1; try { localStorage.setItem('tienen_known', JSON.stringify(G.known)); } catch (e) { } }
const knows = a => (G.known[a] || 0) >= 3;
const ball = { pos: new THREE.Vector3(0, BALL_R, 6), vel: new THREE.Vector3(), state: 'dead', lastToucher: -1, scoreklaar: false, held: null, spin: new THREE.Vector3(), trail: [], bounces: 0 };

function makePlayer(i, cfg) {
  const char = makeCharacter(cfg.look); scene.add(char.root);
  return { i, name: cfg.name, short: cfg.short || cfg.name, isHuman: !!cfg.isHuman, src: cfg.src || null, look: char.look, color: char.look.shirt, char,
    points: START_PTS, pos: new THREE.Vector3(), goal: new THREE.Vector3(), home: new THREE.Vector3(), face: 0, faceLock: 0, lookAt: null,
    skill: cfg.skill ?? 0.6, tricks: cfg.tricks ?? 0.3, keep: cfg.keep ?? 0.55, lines: cfg.lines || ['Ja!'], speed: 4.6 };
}
function clearPlayers() { for (const p of G.players) scene.remove(p.char.root); G.players = []; }
function fieldPlayers() { return G.players.filter(p => p.i !== G.keeper); }
const keeperP = () => G.players[G.keeper];
const solo = () => G.mode !== 'together';
const isHumanTurnSrc = (p, src) => p.isHuman && (solo() || AUTO ? true : (p.src === src || (p.src === 'device' && (src === 'kb' || src === 'touch'))));

function homePositions(n) {
  return n === 2 ? [[-2.6, 8.2], [2.6, 9.6]] : [[-3.2, 8.0], [0.4, 10.6], [3.3, 8.4]];
}
function assignHomes() {
  const fps = fieldPlayers(); const hp = homePositions(fps.length);
  fps.forEach((p, k) => { p.home.set(hp[k][0], 0, hp[k][1]); p.goal.copy(p.home); });
  const k = keeperP(); k.home.set(0, 0, k.isHuman && !AUTO ? 1.25 : 0.75); k.goal.copy(k.home);
}

// ---------- tijd / timers ----------
function later(sec, fn) { G.timers.push({ t: G.gt + sec, fn }); }
function runTimers() { const due = G.timers.filter(t => t.t <= G.gt); G.timers = G.timers.filter(t => t.t > G.gt); for (const t of due) t.fn(); }
function toGameTime(tReal) { return G.gt - (realNow() - tReal) * G.timeScale * SPEED; }
function slowmo(scale, realSec) { G.slowScale = scale; G.slowUntil = realNow() + realSec; }

// ---------- HUD ----------
let bannerTimer = 0;
function banner(big, small = '', color = '#fff', dur = 1.6) {
  $('bannerBig').textContent = big; $('bannerBig').style.color = color; $('bannerSmall').textContent = small;
  $('banner').classList.add('show'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => $('banner').classList.remove('show'), dur * 1000);
}
function renderBoard() {
  const b = $('board'); b.innerHTML = '';
  for (const p of G.players) {
    const c = document.createElement('div'); c.className = 'chip' + (p.i === G.keeper ? ' keeper' : '') + (p.isHuman ? ' me' : '') + (p.points <= 3 ? ' low' : '');
    c.id = 'chip' + p.i;
    c.innerHTML = `<span class="dot" style="background:${p.color}">${p.i === G.keeper ? '🧤' : ''}</span><span class="nm">${p.short}</span><span class="pt">${p.points}</span>`;
    b.appendChild(c);
  }
}
function bumpChip(i) { const c = $('chip' + i); if (c) { c.classList.add('bump'); setTimeout(() => c.classList.remove('bump'), 350); } }
function popup(text, wpos, color = '#fff', size = 30, life = 1.1, screen = null) {
  G.popups.push({ text, wpos: wpos ? wpos.clone() : null, sx: screen?.[0], sy: screen?.[1], color, size, life, age: 0 });
}
function bubble(p, text, life = 1.6) { G.bubbles.push({ p, text, life, age: 0 }); }

const CTRL_TEXT = {
  touch: { pass: 'Veeg <b>←</b> of <b>→</b> = overspelen', juggle: 'veeg <b>↑</b> = hooghouden', shoot: '<b>Tik</b> op het doel = schieten', tricks: '<b>↑</b> dan tik = kop · <b>↓</b> = hak · <b>rondje</b> = omhaal', keeper: 'Veeg <b>← → ↑</b> = duiken · <b>tik</b> = vangen', fin: '<b>Tik</b> = schieten!' },
  kb: { pass: '<b>J</b> = overspelen (richt met ← →)', juggle: '<b>↑</b> = hooghouden', shoot: '<b>Spatie</b> = schieten (richt met ← →)', tricks: '<b>K</b> kop · <b>H</b> hak · <b>↑ ↓</b> omhaal', keeper: '<b>← → ↑</b> = duiken · <b>Spatie</b> = vangen', fin: '<b>Spatie</b> = schieten!' },
  pad: { pass: '<b>L</b> / <b>R</b> = overspelen', juggle: '<b>onderste knop</b> = hooghouden', shoot: '<b>rechter knop</b> = schieten (richt met stick)', tricks: '<b>bovenste</b> kop · <b>linker</b> hak · <b>onder → links</b> omhaal', keeper: '<b>stick</b> = duiken · <b>rechter knop</b> = vangen', fin: '<b>rechter knop</b> = schieten!' },
};
function ctrlType(p) {
  if (solo() || AUTO) return G.lastSrcType;
  if (!p.src) return 'kb';
  return p.src.startsWith('pad') ? 'pad' : (G.lastSrcType === 'pad' ? 'touch' : G.lastSrcType);
}
let lastHint = '';
function updateHint() {
  let h = '';
  const pd = G.pending;
  const sk = ball.scoreklaar;
  if (G.screen === 'play' && !G.paused) {
    const need = pd && pd.kind === 'keeper' ? 'keeper' : pd && pd.kind === 'finale' ? 'finshot' : sk ? 'shoot' : 'pass';
    if (pd && !pd.resolved && pd.who.isHuman && !G.drill && G.settings.hints && (!knows(need) || G.mode === 'together')) {
      const T = CTRL_TEXT[ctrlType(pd.who)]; const pre = G.mode === 'together' ? `<span style="color:${pd.who.color}">●</span> ${pd.who.short}: ` : '';
      if (pd.kind === 'keeper') h = pre + T.keeper;
      else if (pd.kind === 'finale') h = pre + T.fin;
      else if (!sk) h = pre + T.pass + '<br><small>' + T.juggle + '</small>';
      else h = pre + T.shoot + '<br><small>' + T.tricks + '</small>';
    }
  }
  if (h !== lastHint) { $('hint').innerHTML = h; lastHint = h; }
  const r = $('ready');
  const showReady = G.screen === 'play' && (G.phase === 'live' || G.phase === 'shot');
  r.style.visibility = showReady && !G.drill ? 'visible' : 'hidden';
  const txt = sk ? '⚡ Scoreklaar!' : '↔ Eerst overspelen';
  if (r.textContent !== txt) r.textContent = txt;
  r.classList.toggle('on', sk);
}
function guideHTML() {
  const sec = { touch: `<h4>📱 Aanraken</h4><table>
<tr><td>Overspelen</td><td>veeg ← of → (of tik op een speler)</td></tr>
<tr><td>Hooghouden</td><td>veeg ↑</td></tr>
<tr><td>Schieten</td><td>tik op het doel, waar je wilt dat hij komt</td></tr>
<tr><td>Kopbal (−2)</td><td>veeg ↑ en dan snel tikken</td></tr>
<tr><td>Hakje (−2)</td><td>veeg ↓</td></tr>
<tr><td>Omhaal (−3/−5)</td><td>teken een rondje, of veeg ↑↓ in één beweging</td></tr>
<tr><td>Keeper</td><td>veeg ← → ↑ om te duiken, tik om te vangen</td></tr></table>
`, kb: `<h4>⌨️ Toetsenbord</h4><table>
<tr><td>Richten</td><td><span class="key">←</span><span class="key">→</span> of <span class="key">A</span><span class="key">D</span></td></tr>
<tr><td>Overspelen</td><td><span class="key">J</span></td></tr>
<tr><td>Hooghouden</td><td><span class="key">↑</span> / <span class="key">W</span></td></tr>
<tr><td>Schieten</td><td><span class="key">Spatie</span></td></tr>
<tr><td>Kopbal</td><td><span class="key">K</span> of <span class="key">↑</span> dan <span class="key">Spatie</span></td></tr>
<tr><td>Hakje</td><td><span class="key">H</span> of <span class="key">↓</span></td></tr>
<tr><td>Omhaal</td><td><span class="key">↑</span> dan snel <span class="key">↓</span></td></tr>
<tr><td>Keeper</td><td><span class="key">←</span><span class="key">→</span><span class="key">↑</span> duiken, <span class="key">Spatie</span> vangen</td></tr>
<tr><td>Pauze / geluid</td><td><span class="key">Esc</span> / <span class="key">M</span></td></tr></table>
`, pad: `<h4>🎮 Controller (Joy-Con, Pro, Xbox…)</h4><table>
<tr><td>Richten</td><td>stick of kruis</td></tr>
<tr><td>Overspelen</td><td>L / R (ZL / ZR)</td></tr>
<tr><td>Hooghouden</td><td><span class="pad">⬇</span> onderste knop</td></tr>
<tr><td>Schieten</td><td><span class="pad">➡</span> rechter knop</td></tr>
<tr><td>Kopbal</td><td><span class="pad">⬆</span> bovenste knop</td></tr>
<tr><td>Hakje</td><td><span class="pad">⬅</span> linker knop</td></tr>
<tr><td>Omhaal</td><td>onderste, dan snel linker knop</td></tr>
<tr><td>Keeper</td><td>stick duiken, rechter knop vangen</td></tr>
<tr><td>Pauze</td><td>+ knop</td></tr></table>
` };
  const order = [G.lastSrcType, ...['kb', 'touch', 'pad'].filter(k => k !== G.lastSrcType)];
  return order.map(k => sec[k]).join('') + `<p style="opacity:.75;font-size:12px">Hoe beter je timing (ring raakt de cirkel), hoe beter je trap. Moeilijke trucs = kleinere marge, meer punten eraf.</p>`;
}
const RULES_HTML = `<h3>Spelregels Tienen</h3>
<ul><li>Eén doel, één keeper, de rest valt aan.</li><li>Iedereen begint met <b>10 punten</b>.</li>
<li>Eerst <b>door de lucht overspelen</b>, pas dan telt een goal (de bal gaat gloeien).</li>
<li>Valt de bal op de grond? Aanval voorbij, de keeper krijgt de bal.</li></ul>
<h4>Goal = punten eraf voor de keeper</h4><table><tr><td>Schot</td><td>−1</td></tr><tr><td>Kopbal / hakje</td><td>−2</td></tr><tr><td>Omhaal</td><td>−3 (perfect: −5)</td></tr></table>
<h4>Wie moet op doel?</h4><ul><li>Keeper vangt de bal in het vak</li><li>Uitbal (zijlijn, achterlijn of naast de garage)</li><li>Bal stuitert vóór de lijn en gaat dan in het doel</li></ul>
<p>Wie de bal leverde, gaat op doel.</p>
<h4>Op 0 punten?</h4><p>Verloren! Dan volgt de <b>billenbrand</b>: met je rug naar de rest, en iedereen mag één keer schieten.</p>`;

// ---------- schermen ----------
function show(id) {
  for (const s of ['menu', 'lobby', 'pause', 'result', 'bodScreen', 'firstrun', 'tutdone']) $(s).classList.toggle('hidden', s !== id);
  focusIdx = 0; updateFocus();
}
function openSheet(html) { $('sheetBody').innerHTML = html; $('sheet').classList.remove('hidden'); focusIdx = 0; updateFocus(); }
function closeSheet() { $('sheet').classList.add('hidden'); focusIdx = 0; updateFocus(); }

function syncSettingsUI() {
  document.querySelectorAll('[data-pc]').forEach(b => b.classList.toggle('on', +b.dataset.pc === G.settings.pc));
  document.querySelectorAll('[data-fk]').forEach(b => b.classList.toggle('on', b.dataset.fk === G.settings.fk));
  document.querySelectorAll('[data-df]').forEach(b => b.classList.toggle('on', b.dataset.df === G.settings.diff));
  document.querySelectorAll('[data-hl]').forEach(b => b.classList.toggle('on', (b.dataset.hl === '1') === G.settings.hints));
}
function goMenu() {
  G.screen = 'menu'; G.paused = false; G.timers = []; G.pending = null; G.shot = null; G.finale = null; stopDrill(); G.mode = 'menu';
  clearPlayers(); demoSetup();
  $('hud').classList.add('hidden'); show('menu'); setTouchEnabled(true);
}
function demoSetup() {
  const cfgs = [ROSTER[0], ROSTER[1], ROSTER[3]];
  cfgs.forEach((c, k) => G.players.push(makePlayer(k, c)));
  G.keeper = 0; assignHomes(); for (const p of G.players) p.pos.copy(p.home);
  ball.state = 'demo'; ball.pos.set(0, 1.2, 8); ball.vel.set(0, 0, 0); ball.scoreklaar = false; ball.held = null;
  G.phase = 'demo'; G.demoT = 0;
}

function startGame(mode, humans) {
  stopDrill(); G.mode = mode; clearPlayers(); G.timers = []; G.pending = null; G.shot = null; G.finale = null; G.stats = { goals: 0, switches: 0 }; G.saveStreak = 0;
  const n = Math.max(G.settings.pc, humans.length);
  const ai = [...ROSTER].sort(() => Math.random() - 0.5);
  const cfgs = humans.map((h, k) => ({ name: mode === 'alone' ? 'Jij' : 'Speler ' + (k + 1), short: mode === 'alone' ? 'Jij' : 'Speler ' + (k + 1), isHuman: true, src: h.src, look: HUMAN_LOOKS[k % 4], skill: 0.65, tricks: 0.4, keep: 0.6 }));
  while (cfgs.length < n) cfgs.push(ai.pop());
  cfgs.forEach((c, k) => G.players.push(makePlayer(k, c)));
  G.lastPlayCfg = { mode, humans };
  $('hud').classList.remove('hidden'); show(null); G.screen = 'play'; G.paused = false;
  ball.state = 'dead'; ball.scoreklaar = false; ball.held = null; ball.pos.set(0, BALL_R, 5); ball.vel.set(0, 0, 0);
  if (mode === 'alone' && G.settings.fk === 'bod' && !AUTO) return startBod();
  G.keeper = Q.get('fk') === 'me' ? 0 : Math.floor(Math.random() * n);
  beginMatch();
}
function beginMatch() {
  G.phase = 'intro'; assignHomes(); for (const p of G.players) { p.pos.copy(p.home); }
  renderBoard();
  banner('TIENEN!', `${keeperP().name} begint op doel`, '#ffd23f', 2.0); SND.play('whistle');
  if (keeperP().isHuman && !AUTO && G.settings.hints && !knows('keeper')) later(1.0, () => popup('Jij keept: ' + cueShort('keeper'), null, '#fff', 22, 2.4, [W / 2, H * 0.6]));
  later(2.0, newAttack);
}
let bodVal = 7;
function startBod() { G.screen = 'bod'; bodVal = 7; $('bodVal').textContent = bodVal; show('bodScreen'); }
function finishBod() {
  const bids = G.players.map(p => p.isHuman ? bodVal : Math.floor(rand(5, 10)));
  const low = Math.min(...bids); const cands = G.players.filter((p, k) => bids[k] === low);
  const k = pick(cands); G.keeper = k.i; k.points = low;
  show(null); G.screen = 'play';
  beginMatch();
  banner('Bod: ' + low, `${k.name} gaat op doel met ${low} punten`, '#ffd23f', 2.4);
}

// ---------- bal-fysica ----------
function launch(from, to, T) {
  const v = new THREE.Vector3().subVectors(to, from).divideScalar(T); v.y += 0.5 * GRAV * T; return v;
}
function kickBall(by, to, T) {
  ball.held = null; ball.state = 'live'; ball.bounces = 0;
  ball.vel.copy(launch(ball.pos, to, T)); ball.lastToucher = by ? by.i : -1;
  ball.spin.set(rand(-12, 12), rand(-6, 6), rand(-12, 12));
}
const UPV = new THREE.Vector3(0, 1, 0);
function physicsStep(dt) {
  if (ball.held) { const h = ball.held; const hp = new THREE.Vector3(0, 1.25 * (h.look.height || 1), 0.3).applyAxisAngle(UPV, h.face).add(h.pos); ball.pos.lerp(hp, 0.5); ball.vel.set(0, 0, 0); return; }
  if (ball.state === 'demo') return;
  if (!Number.isFinite(ball.pos.x + ball.pos.y + ball.pos.z + ball.vel.x + ball.vel.y + ball.vel.z)) { ball.pos.set(0, 1, 6); ball.vel.set(0, 0, 0); }
  const prev = ball.pos.clone();
  ball.vel.y -= GRAV * dt;
  ball.pos.addScaledVector(ball.vel, dt);
  ballObj.mesh.rotation.x += ball.spin.x * dt; ballObj.mesh.rotation.z += ball.spin.z * dt;
  if (ball.pos.y < BALL_R) {
    ball.pos.y = BALL_R;
    if (ball.vel.y < -0.6) { SND.play('bounce', clamp(-ball.vel.y / 8, 0.15, 1)); ball.bounces++; onGround(); }
    ball.vel.y = -ball.vel.y * 0.55; ball.vel.x *= 0.82; ball.vel.z *= 0.82; ball.spin.multiplyScalar(0.7);
    if (Math.abs(ball.vel.y) < 0.5) { ball.vel.y = 0; ball.vel.x *= Math.pow(0.25, dt); ball.vel.z *= Math.pow(0.25, dt); }
  }
  if (ball.pos.z < BALL_R && prev.z >= BALL_R) crossLine(prev);
  const inMouth = Math.abs(ball.pos.x) < FIELD.goalHalfW - BALL_R * 0.3 && ball.pos.y < FIELD.goalH;
  if (ball.pos.z < BALL_R && prev.z >= BALL_R - 0.001 && !inMouth) { ball.pos.z = BALL_R; ball.vel.z = Math.abs(ball.vel.z) * 0.45; SND.play('bounce', 0.6); }
  if (ball.pos.z < -0.35 + BALL_R) {
    ball.pos.z = -0.35 + BALL_R;
    if (ball.vel.z < -1) { SND.play('door', clamp(-ball.vel.z / 12, 0.3, 1)); world.door.userData.shake = 0.4; }
    ball.vel.z = Math.abs(ball.vel.z) * 0.35; ball.vel.x *= 0.6;
  }
  if (ball.pos.z < BALL_R && inMouth) {
    if (ball.pos.x > FIELD.goalHalfW - BALL_R) { ball.pos.x = FIELD.goalHalfW - BALL_R; ball.vel.x *= -0.4; }
    if (ball.pos.x < -FIELD.goalHalfW + BALL_R) { ball.pos.x = -FIELD.goalHalfW + BALL_R; ball.vel.x *= -0.4; }
    if (ball.pos.y > FIELD.goalH - BALL_R) { ball.pos.y = FIELD.goalH - BALL_R; ball.vel.y *= -0.3; }
  }
  if (Math.abs(ball.pos.x) > 11.3) { ball.pos.x = Math.sign(ball.pos.x) * 11.3; ball.vel.x *= -0.4; }
  if (ball.pos.z > 40) { ball.pos.z = 40; ball.vel.z *= -0.3; }
  if (ball.state === 'live' && G.phase === 'live' && ball.pos.y < 0.6 && outOfField(ball.pos, 0.4)) onGround(true);
}
function outOfField(p, m = 0) { return p.x < FIELD.xMin - m || p.x > FIELD.xMax + m || p.z > FIELD.zMax + m; }
function inBox(p) { return Math.abs(p.x) < FIELD.boxHalfW && p.z < FIELD.boxDepth; }

// ---------- spelverloop ----------
function newAttack() {
  if (G.drill) return drillFeed();
  if (G.screen !== 'play' || G.finale) return;
  G.phase = 'throwing'; ball.scoreklaar = false; G.shot = null; G.pending = null; G.juggles = 0;
  assignHomes();
  const k = keeperP(); ball.held = k; ball.state = 'held';
  setAnim(k.char, 'throw', 0.7); k.faceLock = 0;
  const fps = fieldPlayers();
  let r = pick(fps);
  if (G.mode === 'alone') { const hum = fps.find(p => p.isHuman); if (hum && Math.random() < 0.55) r = hum; }
  later(0.45, () => {
    if (G.screen !== 'play' || G.phase !== 'throwing') return;
    const to = contactPoint(r, 0); kickBall(k, to, 1.35); ball.lastToucher = k.i; SND.play('touch', 0.6);
    G.phase = 'live'; setPending(r, 'receive', 1.35, to, { fromKeeper: true });
  });
}
function contactPoint(p, err) {
  const base = p.home.clone().lerp(p.pos, 0.5);
  base.x += gauss() * err; base.z += gauss() * err;
  base.x = clamp(base.x, FIELD.xMin + 0.6, FIELD.xMax - 0.6); base.z = clamp(base.z, FIELD.boxDepth + 1.0, FIELD.zMax - 0.8);
  base.y = CONTACT_Y; return base;
}
function setPending(who, kind, T, contact, extra = {}) {
  const tp = G.gt + T;
  G.pending = { who, kind, tPerfect: tp, tStart: G.gt, contact: contact.clone(), resolved: false, action: null, quality: null, buf: null, executed: false, ...extra };
  if (kind === 'receive' || kind === 'finale') {
    const dir = new THREE.Vector3(contact.x, 0, contact.z).normalize();
    who.goal.set(contact.x + dir.x * 0.32, 0, contact.z + dir.z * 0.32);
    who.lookAt = new THREE.Vector3(0, 0, 0);
  }
  if (!who.isHuman || AUTO) {
    const sk = kind === 'keeper' ? who.keep : who.skill;
    G.pending.aiDt = gauss() * ((1 - sk) * 0.16 + 0.025);
    if (G.drill) G.pending.aiDt = 0;
    else if (kind === 'receive' && !AUTO && Math.random() < D().mistake) { G.pending.aiDt = (Math.random() < 0.5 ? -1 : 1) * rand(0.32, 0.42); G.pending.aiMistake = true; }
  }
}
function quality(dt, win) {
  const a = Math.abs(dt);
  if (a <= win[0]) return 'perfect'; if (a <= win[1]) return 'goed'; if (a <= win[2]) return 'matig'; return dt < 0 ? 'vroeg' : 'laat';
}
const QCOL = { perfect: '#ffd23f', goed: '#7CFC8A', matig: '#ffa94d', vroeg: '#ff6b5b', laat: '#ff6b5b' };
const QTXT = { perfect: 'PERFECT!', goed: 'GOED', matig: 'MATIG', vroeg: 'TE VROEG', laat: 'TE LAAT' };
function feedback(q, why) {
  popup(QTXT[q], ball.pos.clone().add(new THREE.Vector3(0, 0.45, 0)), QCOL[q], q === 'perfect' ? 34 : 28);
  if (why && helpMode()) popup(why, ball.pos.clone().add(new THREE.Vector3(0, 0.05, 0)), '#fff', 17, 1.8);
  SND.play(q === 'perfect' ? 'perfect' : q === 'goed' ? 'good' : q === 'matig' ? 'meh' : 'miss', 0.8);
}

function humanPrimitive(e) {
  const pd = G.pending; if (!pd || pd.resolved || !pd.who.isHuman || AUTO) return;
  if (!isHumanTurnSrc(pd.who, e.src)) return;
  const tg = toGameTime(e.t);
  if (tg < pd.tPerfect - 0.6) return; // veel te vroeg: negeren
  if (pd.lockUntil && realNow() < pd.lockUntil) return;
  const T = e.type;
  if (!['UP', 'DOWN', 'TAP', 'PASS', 'CIRCLE', 'KOP', 'HAK', 'LEFT', 'RIGHT', 'STICKUP'].includes(T)) return;
  if (pd.kind === 'receive' && (T === 'LEFT' || T === 'RIGHT' || T === 'STICKUP')) return;
  // te vroeg: (behalve op moeilijk) niet meetellen, even wachten en opnieuw
  if (!pd.buf && D().early && tg < pd.tPerfect - winFor(pd, { type: 'juggle' })[2]) {
    pd.lockUntil = realNow() + 0.22; G.earlyCount = (G.earlyCount || 0) + 1;
    popup('te vroeg', ball.pos.clone().add(new THREE.Vector3(0, 0.45, 0)), '#ff8a7a', 22, 0.7);
    if (helpMode()) popup('wacht tot de ring de cirkel raakt', ball.pos.clone().add(new THREE.Vector3(0, 0.05, 0)), '#fff', 16, 1.4);
    SND.play('click'); return;
  }
  if (pd.kind === 'keeper') {
    let d = null;
    if (T === 'LEFT' || (T === 'PASS' && e.dir < 0)) d = 'L'; else if (T === 'RIGHT' || (T === 'PASS' && e.dir > 0)) d = 'R';
    else if (T === 'UP' || T === 'STICKUP' || T === 'KOP') d = 'U'; else if (T === 'TAP' || T === 'DOWN' || T === 'HAK') d = 'C';
    if (!d) return;
    return resolve(pd, { type: 'keeper', dir: d }, tg);
  }
  if (pd.kind === 'finale') {
    if (['TAP', 'UP', 'DOWN', 'KOP', 'HAK', 'CIRCLE'].includes(T)) return resolve(pd, { type: 'finshot' }, tg);
    return;
  }
  if (pd.buf) {
    const b = pd.buf;
    if (T === 'TAP' || T === 'KOP') { pd.buf = null; if (e.src === 'touch' && e.x != null) setAimFromTap(e.x, e.y); return resolve(pd, { type: 'shot', shot: 'kop' }, b.tg); }
    if (T === 'DOWN' || T === 'HAK' || T === 'CIRCLE') { pd.buf = null; return resolve(pd, { type: 'shot', shot: 'omhaal' }, b.tg); }
    if (T === 'PASS') { pd.buf = null; return resolve(pd, { type: 'pass', dir: e.dir }, b.tg); }
    if (T === 'UP') { pd.buf = null; return resolve(pd, { type: 'juggle' }, b.tg); }
    return;
  }
  switch (T) {
    case 'UP': pd.buf = { tg, real: realNow() }; return;
    case 'TAP': {
      if (e.src === 'touch' && e.x != null) {
        const mate = tappedTeammate(e.x, e.y, pd.who);
        if (mate) return resolve(pd, { type: 'pass', to: mate }, tg);
        setAimFromTap(e.x, e.y);
      }
      return resolve(pd, { type: 'shot', shot: 'schot' }, tg);
    }
    case 'KOP': return resolve(pd, { type: 'shot', shot: 'kop' }, tg);
    case 'DOWN': case 'HAK': return resolve(pd, { type: 'shot', shot: 'hak' }, tg);
    case 'CIRCLE': return resolve(pd, { type: 'shot', shot: 'omhaal' }, tg);
    case 'PASS': return resolve(pd, { type: 'pass', dir: e.dir }, tg);
  }
}
function winFor(pd, action, raw) {
  let w;
  if (pd.kind === 'keeper') w = WIN.keeper;
  else if (pd.kind === 'finale') w = WIN.finale;
  else if (action && action.type === 'shot') w = SHOTS[action.shot].win;
  else w = (action && WIN[action.type]) || WIN.juggle;
  if (raw || !pd.who.isHuman || AUTO) return w;
  const m = winMul(); return w.map(x => x * m);
}
function resolve(pd, action, tg) {
  pd.resolved = true; pd.action = action;
  const q = quality(tg - pd.tPerfect, winFor(pd, action));
  pd.quality = q; pd.resolvedAt = G.gt; feedback(q, q === 'vroeg' ? 'wacht op de ring' : q === 'laat' ? 'iets eerder drukken' : '');
  if (pd.kind === 'keeper') { G.lastKeeperPress = true; return keeperAct(pd); }
}
G.aim = { x: 0, y: 0.75, touchSet: false };
const raycaster = new THREE.Raycaster();
function setAimFromTap(x, y) {
  raycaster.setFromCamera(new THREE.Vector2(x / W * 2 - 1, -(y / H) * 2 + 1), camera);
  const r = raycaster.ray; if (Math.abs(r.direction.z) < 1e-4) return;
  const t = -r.origin.z / r.direction.z; if (t <= 0) return;
  const p = r.origin.clone().addScaledVector(r.direction, t);
  G.aim.x = clamp(p.x, -2.2, 2.2); G.aim.y = clamp(p.y, 0.15, 2.4); G.aim.touchSet = true;
}
function screenOf(v) { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, behind: p.z > 1 }; }
function tappedTeammate(x, y, me) {
  let best = null, bd = 1e9;
  for (const p of fieldPlayers()) { if (p === me) continue; const s = screenOf(p.pos.clone().add(new THREE.Vector3(0, 1.0 * p.look.height, 0))); const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = p; } }
  return bd < Math.max(46, W * 0.09) ? best : null;
}

function aiDecide(pd) {
  const p = pd.who; const r = Math.random();
  let a;
  if (pd.force) a = { ...pd.force };
  else if (G.drill && pd.kind === 'receive') a = { type: 'pass' };
  else if (pd.kind === 'finale') a = { type: 'finshot' };
  else if (!ball.scoreklaar && !pd.pass) a = (pd.fromKeeper ? r < 0.3 : (G.juggles < 1 && r < 0.35)) ? { type: 'juggle' } : { type: 'pass' };
  else {
    const humMate = G.mode === 'alone' && fieldPlayers().some(m => m.isHuman && m !== p);
    if (r < 0.1 && G.juggles < 2) a = { type: 'juggle' };
    else if (r < (humMate ? 0.45 : 0.18)) a = { type: 'pass' };
    else { const t = Math.random(); a = { type: 'shot', shot: t < p.tricks * 0.22 ? 'omhaal' : t < p.tricks * 0.5 ? 'kop' : t < p.tricks * 0.7 ? 'hak' : 'schot' }; }
  }
  if (a.type === 'shot') { G.aim.x = (Math.random() < 0.5 ? -1 : 1) * rand(0.5, 1.35); G.aim.y = rand(0.3, 1.6); if (pd.force) { G.aim.x = rand(-1.25, 1.25); G.aim.y = rand(0.3, 1.5); } }
  pd.resolved = true; pd.action = a; pd.quality = quality(pd.aiDt, winFor(pd, a, true)); pd.resolvedAt = G.gt;
}

function execute(pd) {
  pd.executed = true;
  const p = pd.who, q = pd.quality, a = pd.action;
  G.pending = null;
  const ok = q !== 'vroeg' && q !== 'laat';
  if (pd.pass && ok && !ball.scoreklaar) {
    ball.scoreklaar = true; SND.play('good', 0.5);
    popup('⚡ Scoreklaar!', ball.pos.clone().add(new THREE.Vector3(0, 0.75, 0)), '#ffd23f', 22, 1.3);
  }
  if (!ok) {
    if (pd.kind === 'finale') return finaleShot(p, 'mis');
    if (!p.isHuman) bubble(p, pick(['Oeps!', 'Mis!', 'Ai!']));
    setAnim(p.char, 'kick', 0.45); ball.vel.x += rand(-1.5, 1.5); ball.vel.z += rand(-1, 1); ball.lastToucher = p.i;
    return;
  }
  if (a.type === 'finshot') return finaleShot(p, q);
  if (p.isHuman && !AUTO) { learned(a.type === 'shot' ? (a.shot === 'schot' ? 'shoot' : a.shot) : a.type); if (G.drill) drillEvent({ kind: 'action', type: a.type, shot: a.shot, q }); }
  if (a.type === 'juggle') {
    G.juggles++;
    setAnim(p.char, 'juggle', 0.35); SND.play('touch');
    if (q === 'matig' && Math.random() < 0.35) return flub(p);
    const err = q === 'perfect' ? 0 : q === 'goed' ? 0.25 : 0.6;
    const to = p.pos.clone(); const dir = new THREE.Vector3(to.x, 0, to.z).normalize(); to.addScaledVector(dir, -0.3);
    to.x += gauss() * err; to.z += gauss() * err; to.y = CONTACT_Y;
    to.x = clamp(to.x, FIELD.xMin + 0.4, FIELD.xMax - 0.4); to.z = clamp(to.z, FIELD.boxDepth + 0.8, FIELD.zMax - 0.5);
    kickBall(p, to, 0.85); setPending(p, 'receive', 0.85, to);
    if (G.juggles >= 2) popup(G.juggles + 'x hoog!', p.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), '#fff', 22);
    return;
  }
  if (a.type === 'pass') {
    const mates = fieldPlayers().filter(m => m !== p);
    let to = a.to || null;
    if (!to) {
      if (mates.length === 1) to = mates[0];
      else if (a.dir && p.isHuman) {
        const me = screenOf(p.pos);
        const sorted = mates.map(m => ({ m, dx: screenOf(m.pos).x - me.x })).sort((u, v) => u.dx - v.dx);
        to = a.dir < 0 ? sorted[0].m : sorted[sorted.length - 1].m;
      } else if (!p.isHuman && G.mode === 'alone') { const h = mates.find(m => m.isHuman); to = h && Math.random() < 0.65 ? h : pick(mates); }
      else to = pick(mates);
    }
    setAnim(p.char, 'pass', 0.4); SND.play('kick', 0.6); p.faceLock = G.gt + 0.4; p.face = Math.atan2(to.pos.x - p.pos.x, to.pos.z - p.pos.z);
    G.juggles = 0;
    if (q === 'matig' && Math.random() < 0.45) {
      const tgt = to.pos.clone(); tgt.x += rand(2.5, 4.5) * (Math.random() < 0.5 ? -1 : 1); tgt.z += rand(-3, 3); tgt.y = BALL_R;
      kickBall(p, tgt, 1.2); bubble(p, 'Oeps!'); return;
    }
    const err = q === 'perfect' ? 0 : q === 'goed' ? 0.5 : 1.2;
    const c = contactPoint(to, err); kickBall(p, c, 1.15);
    if (!ball.scoreklaar) { ball.scoreklaar = true; SND.play('good', 0.5); popup('⚡ Scoreklaar!', ball.pos.clone().add(new THREE.Vector3(0, 0.75, 0)), '#ffd23f', 22, 1.3); }
    setPending(to, 'receive', 1.15, c, { pass: true });
    return;
  }
  if (a.type === 'shot') return shoot(p, a.shot, q);
}
function flub(p) {
  SND.play('touch'); bubble(p, pick(['Oei!', 'Oeps!', 'Mis!']));
  const to = p.pos.clone(); to.x += rand(-3.5, 3.5); to.z += rand(-3.5, 3); to.y = BALL_R; kickBall(p, to, 0.9);
}

function onGround(byLine = false) {
  if (G.screen !== 'play') return;
  if (G.phase === 'shot') { if (G.shot && ball.pos.z > 0.05 && !G.shot.crossed) G.shot.bounced = true; return; }
  if (G.phase !== 'live') return;
  const pdg = G.pending;
  if (pdg && !pdg.resolved && pdg.who.isHuman && pdg.kind === 'receive' && !AUTO) feedback('laat', 'druk als de ring de cirkel raakt');
  if (pdg && !pdg.who.isHuman && pdg.aiMistake) bubble(pdg.who, pick(['Oeps!', 'Mis!', 'Ai!']));
  G.pending = null; G.phase = 'dead';
  if (G.drill) { banner('Bal op de grond', '', '#fff', 1.0); drillEvent({ kind: 'ground' }); scheduleFeed(1.2); return; }
  const lt = G.players[ball.lastToucher];
  const isField = lt && lt.i !== G.keeper;
  if (outOfField(ball.pos, byLine ? 0.4 : 0.05)) {
    banner('Uitbal!', isField ? `${lt.name} moet op doel` : '', '#ff9f43');
    neighbourShout(pick(['b1', 'b2', 'b3']));
    if (isField) later(1.6, () => switchKeeper(lt)); else later(1.6, newAttack);
  } else if (inBox(ball.pos)) {
    const k = keeperP(); k.goal.set(clamp(ball.pos.x, -2, 2), 0, clamp(ball.pos.z, 0.5, 2.4));
    setAnim(k.char, 'catch', 1.0);
    banner('Vangbal!', isField ? `In het vak. ${lt.name} moet op doel` : 'In het vak', '#ffd23f');
    later(0.3, () => { ball.held = k; });
    if (isField) later(1.7, () => switchKeeper(lt)); else later(1.6, newAttack);
  } else {
    banner('Bal op de grond', 'De keeper krijgt de bal', '#fff', 1.4); SND.play('oeh', 0.5);
    later(1.5, newAttack);
  }
}

function shoot(p, type, q) {
  const S = SHOTS[type];
  G.phase = 'shot'; G.juggles = 0; G.lastKeeperPress = false;
  const k = keeperP();
  const humanAim = p.isHuman && !AUTO;
  let tx = G.aim.x, ty = G.aim.y;
  if (humanAim) {
    ty = G.aim.touchSet ? G.aim.y : S.y;
    if (type !== 'schot' && !G.aim.touchSet && Math.abs(tx) < 0.2) tx = Math.random() < 0.5 ? -0.9 : 0.9;
    if (q === 'perfect' && type !== 'schot') tx = Math.sign(tx || 1) * clamp(Math.abs(tx), 0.9, 1.25);
  }
  G.aim.touchSet = false;
  let wide = false;
  if (!humanAim && !G.drill) {
    if (k.isHuman && !AUTO) tx *= D().aimMul;
    if (Math.random() < D().wide + (k.isHuman && !AUTO ? 0.05 : 0)) { wide = true; tx = (Math.random() < 0.5 ? -1 : 1) * rand(1.8, 2.5); ty = rand(0.5, 1.6); }
  }
  const err = wide ? 0.1 : q === 'perfect' ? 0.12 : q === 'goed' ? 0.38 : 0.85;
  tx += gauss() * err; ty += gauss() * err * 0.8;
  if (q === 'matig' && type === 'schot' && Math.random() < 0.3) ty = -0.5; // laag: stuitert voor de lijn
  ty = Math.max(-0.6, ty);
  const target = new THREE.Vector3(tx, ty, -0.05);
  const slow = k.isHuman && !AUTO ? (G.mode === 'tutorial' ? 0.55 : D().slow) : 1;
  const dist = ball.pos.distanceTo(target);
  const T = clamp(dist / (S.speed * slow), 0.38, 1.6);
  const away = type === 'hak' || type === 'omhaal';
  const toGoal = Math.atan2(-p.pos.x, -p.pos.z);
  p.face = away ? toGoal + Math.PI : toGoal; p.faceLock = G.gt + 0.9;
  setAnim(p.char, S.anim, type === 'omhaal' ? 0.9 : 0.55);
  SND.play(type === 'schot' ? 'kickHard' : 'kick');
  if (type === 'omhaal') { slowmo(0.3, 0.9); SND.play('whoosh'); popup('OMHAAL!', ball.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), '#ffd23f', 40, 1.2); }
  if (type === 'kop') ball.pos.y = Math.max(ball.pos.y, 1.6 * p.look.height);
  kickBall(p, target, T);
  G.shot = { by: p, type, q, T, t0: G.gt, cross: { x: tx, y: ty }, scoreklaar: ball.scoreklaar, crossed: false, bounced: false, saved: null, done: false };
  const dx = tx - k.pos.x;
  if (k.isHuman && !AUTO) { setPending(k, 'keeper', T * 0.84, target, {}); return; }
  const onTarget = Math.abs(tx) < FIELD.goalHalfW && ty < FIELD.goalH && ty > -0.1;
  let pSave = (G.drill ? 1 : D().keepMul) * k.keep * (1 - clamp((Math.abs(dx) - 0.35) / 1.3, 0, 0.75)) * (ty > 1.5 ? 0.8 : 1) * { schot: 1, kop: 0.9, hak: 0.85, omhaal: 0.7 }[type] * { perfect: 0.55, goed: 0.85, matig: 1.05 }[q];
  if (G.mode === 'alone' && p.isHuman) pSave *= 0.9;
  const willSave = onTarget && Math.random() < pSave;
  const shotRef = G.shot;
  later(T * rand(0.35, 0.6), () => {
    if (G.shot !== shotRef || shotRef.done) return;
    let dir = Math.abs(dx) < 0.55 ? 0 : Math.sign(dx);
    if (!willSave && Math.random() < 0.55) dir = dir === 0 ? pick([-1, 1]) : -dir;
    keeperDive(k, dir, willSave ? 1 : 0.6, ty);
  });
  if (willSave) later(T - 0.03, () => { if (G.shot === shotRef && !shotRef.done) keeperSave(k, Math.abs(dx) < 0.6 && ty < 1.5 && q !== 'perfect'); });
}
function keeperDive(k, dir, reach, ty) {
  if (dir === 0 && ty < 1.2) { setAnim(k.char, 'catch', 0.8); return; }
  k.char.extra.dir = dir; setAnim(k.char, 'dive', 0.9 * reach + 0.2);
}
function keeperAct(pd) {
  // menselijke keeper: ruime 'magneet' als de richting ongeveer klopt en je op tijd bent
  const k = pd.who; const sh = G.shot; if (!sh) return;
  const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const sx = Math.sign(camRight.x) || 1;
  const dk = pd.action.dir;
  const wdir = dk === 'L' ? -sx : dk === 'R' ? sx : 0;
  keeperDive(k, wdir, 1, dk === 'U' ? 2 : 0.5);
  const dx = sh.cross.x - k.pos.x, cy = sh.cross.y, adx = Math.abs(dx);
  const q = pd.quality;
  if (q === 'vroeg' || q === 'laat') return;
  const reach = D().reach * { perfect: 1.75, goed: 1.5, matig: 1.2 }[q];
  let save = false, kind = 'parry';
  if (wdir !== 0) {
    if ((Math.sign(dx) === wdir || adx < 0.65) && adx <= reach + 0.3 && cy < 2.4) save = true;
    if (save && q === 'perfect' && adx < 0.9 && cy < 1.7) kind = 'catch';
  } else {
    if (adx <= reach * 0.62 + 0.15 && cy < 2.4) { save = true; kind = (dk === 'C' && cy < 1.75 && q !== 'matig') || (dk === 'U' && cy > 1.2 && q === 'perfect') ? 'catch' : 'parry'; }
  }
  if (save && kind === 'parry' && q === 'matig') kind = 'tip';
  const onTarget = Math.abs(sh.cross.x) < FIELD.goalHalfW && sh.cross.y < FIELD.goalH && sh.cross.y > -0.1;
  if (!onTarget) return;
  if (save) {
    learned('keeper');
    const waitT = Math.max(0, sh.t0 + sh.T * 0.9 - G.gt);
    later(waitT, () => { if (G.shot === sh && !sh.done) keeperSave(k, kind); });
  } else {
    later(Math.max(0, sh.t0 + sh.T - G.gt), () => popup(wdir !== 0 && Math.sign(dx) !== wdir ? 'andere kant!' : 'net niet!', k.pos.clone().add(new THREE.Vector3(0, 2.3, 0)), '#ff8a7a', 22, 1.3));
  }
}
function keeperSave(k, kind) {
  const isCatch = kind === true || kind === 'catch';
  const sh = G.shot; sh.done = true; sh.saved = isCatch ? 'catch' : 'parry'; G.phase = 'dead'; G.pending = null;
  SND.play('save'); SND.play('oeh', 0.7);
  const label = isCatch ? 'Gevangen!' : kind === 'tip' ? 'Getikt!' : 'Redding!';
  if (isCatch) { ball.held = k; setAnim(k.char, 'catch', 1.2); bubble(k, 'Hebbes!'); }
  else { ball.vel.set(rand(-1, 1) * 2 + Math.sign(ball.pos.x || 1) * 4, rand(3, 5), 3); bubble(k, pick(['Mooi niet!', 'Hier niet!', 'Pakken!'])); }
  if (G.drill) { banner(label, '', isCatch ? '#ffd23f' : '#7CFC8A', 1.2); drillEvent({ kind: k.isHuman ? 'save' : 'saved', catch: isCatch }); scheduleFeed(1.4); return; }
  G.saveStreak = (G.saveStreak || 0) + 1;
  const need = D().streak;
  if (isCatch) { banner(label, `${sh.by.name} moet op doel`, '#ffd23f'); later(1.8, () => switchKeeper(sh.by)); }
  else if (G.saveStreak >= need) { banner(label, `${G.saveStreak}x op rij gered! ${sh.by.name} moet op doel`, '#7CFC8A', 2.0); later(2.0, () => switchKeeper(sh.by)); }
  else {
    banner(label, k.isHuman && !AUTO ? `Nog ${need - G.saveStreak}x redden of 1x vangen = eruit` : 'De keeper krijgt de bal', '#7CFC8A', 1.7);
    later(1.8, newAttack);
  }
}
function crossLine(prev) {
  const sh = G.shot;
  if (!sh || sh.done || G.phase !== 'shot') return;
  sh.crossed = true;
  const t = (prev.z - BALL_R) / Math.max(1e-6, prev.z - ball.pos.z);
  const x = prev.x + (ball.pos.x - prev.x) * t, y = prev.y + (ball.pos.y - prev.y) * t;
  const inGoal = Math.abs(x) < FIELD.goalHalfW - BALL_R * 0.3 && y < FIELD.goalH;
  sh.done = true; G.phase = 'dead'; G.pending = null;
  const by = sh.by;
  if (G.drill) {
    if (inGoal && !sh.bounced && sh.scoreklaar) { SND.play('juich', 0.7); banner('GOAL!', SHOTS[sh.type].label, '#ffd23f', 1.3); drillEvent({ kind: by.isHuman ? 'goal' : 'conceded', shot: sh.type, q: sh.q }); }
    else { banner(!inGoal ? 'Naast!' : sh.bounced ? 'Stuitbal!' : 'Telt niet!', !inGoal || sh.bounced ? '' : 'Eerst door de lucht overspelen', '#ff9f43', 1.3); drillEvent({ kind: by.isHuman ? 'miss' : 'wide' }); }
    scheduleFeed(1.5); return;
  }
  if (!inGoal) {
    banner('Naast!', `Uitbal. ${by.name} moet op doel`, '#ff9f43');
    if (Math.abs(x) < 6.5 && y < 3.2) neighbourShout(pick(['b1', 'b3']));
    later(1.7, () => switchKeeper(by)); return;
  }
  if (sh.bounced) {
    banner('Stuitbal!', `Vóór de lijn gestuiterd. ${by.name} moet op doel`, '#ff9f43');
    SND.play('oeh'); later(1.9, () => switchKeeper(by)); return;
  }
  if (!sh.scoreklaar) {
    banner('Telt niet!', 'Eerst door de lucht overspelen', '#ff6b5b', 1.9); SND.play('oeh');
    later(1.9, newAttack); return;
  }
  const S = SHOTS[sh.type];
  let pts = S.pts; if (sh.type === 'omhaal' && sh.q === 'perfect') pts = 5;
  const k = keeperP(); k.points = Math.max(0, k.points - pts); G.stats.goals++; G.saveStreak = 0;
  if (k.isHuman && !AUTO && !G.lastKeeperPress) popup('duik! ← → ↑', k.pos.clone().add(new THREE.Vector3(0, 2.4, 0)), '#fff', 20, 1.5);
  renderBoard(); bumpChip(k.i);
  banner('GOAL!', `${S.label}${pts === 5 ? ' perfect' : ''}! ${k.name} −${pts}`, '#ffd23f', 2.0);
  popup('−' + pts, k.pos.clone().add(new THREE.Vector3(0, 2.1, 0)), '#ff5b4a', 44, 1.6);
  SND.play('juich'); if (Math.random() < 0.35) setTimeout(() => neighbourShout(pick(['b4', 'b5'])), 900);
  setAnim(by.char, 'cheer', 1.6); bubble(by, pick(by.lines));
  setAnim(k.char, 'sad', 1.6);
  for (const p of G.players) if (p !== by && p !== k && Math.random() < 0.6) setAnim(p.char, 'cheer', 1.2);
  if (k.points <= 0) later(2.2, () => startFinale(k));
  else later(2.3, newAttack);
}
function switchKeeper(newK) {
  if (G.screen !== 'play' || G.finale) return;
  const old = keeperP();
  if (newK.i === old.i) return newAttack();
  G.phase = 'switching'; ball.held = null; ball.state = 'dead';
  G.keeper = newK.i; G.saveStreak = 0; G.stats.switches = (G.stats.switches || 0) + 1; renderBoard(); assignHomes();
  banner('Wissel!', `${newK.name} gaat op doel`, '#fff', 1.4);
  SND.play('whistle', 0.6);
  later(1.6, newAttack);
}

// ---------- buurman ----------
const NB_LINES = { b1: 'Hé! Pas op mijn ruiten!', b2: 'Hé, niet tegen mijn auto!', b3: 'Hé! Blijf van mijn heg af!', b4: 'Wat een doelpunt!', b5: 'Zo! Die zat!' };
let nbUntil = 0, nbText = '';
function neighbourShout(id) {
  if (realNow() < nbUntil) return;
  nbUntil = realNow() + 2.2; nbText = NB_LINES[id]; SND.play(id, 0.9);
}

// ---------- billenbrand ----------
function startFinale(loser) {
  G.phase = 'finale'; G.pending = null; G.shot = null; ball.scoreklaar = false;
  banner('BILLENBRAND!', `${loser.name} staat op 0`, '#ff6b5b', 2.4); SND.play('whistle');
  const shooters = G.players.filter(p => p !== loser);
  G.finale = { loser, shooters, idx: 0, hits: 0 };
  renderBoard();
  loser.goal.set(0, 0, 0.7); loser.lookAt = new THREE.Vector3(0, 0, -5);
  const xs = shooters.length === 2 ? [-1.2, 1.2] : [-2.2, 0, 2.2];
  shooters.forEach((s, k) => { s.goal.set(xs[k], 0, 10.5); s.home.copy(s.goal); s.lookAt = new THREE.Vector3(0, 0, 0); });
  later(2.6, () => { setAnim(loser.char, 'bend', 999); loser.char.extra.hit = -10; nextFinaleShot(); });
}
function nextFinaleShot() {
  const F = G.finale; if (!F || G.screen !== 'play') return;
  if (F.idx >= F.shooters.length) {
    banner(F.hits ? `${F.hits}x raak!` : 'Allemaal mis!', '', '#ffd23f', 1.6);
    return later(2.0, showResult);
  }
  const s = F.shooters[F.idx];
  ball.held = null; ball.state = 'live';
  ball.pos.set(s.home.x, BALL_R, s.home.z - 0.6); ball.vel.set(0, 0, 0);
  s.goal.copy(s.home);
  popup(s.isHuman ? (G.mode === 'alone' ? 'Jij mag!' : s.short + ' mag!') : s.short, s.pos.clone().add(new THREE.Vector3(0, 2.3, 0)), s.color, 26, 1.4);
  later(0.9, () => {
    const to = new THREE.Vector3(s.home.x, CONTACT_Y, s.home.z - 0.55);
    kickBall(s, to, 1.0); setAnim(s.char, 'juggle', 0.3);
    setPending(s, 'finale', 1.0, to);
  });
}
function finaleShot(p, q) {
  const F = G.finale; if (!F) return; const L = F.loser;
  const hitP = { perfect: 1, goed: 0.7, matig: 0.35, mis: 0 }[q] ?? 0;
  const hit = Math.random() < hitP;
  const butt = L.pos.clone().add(new THREE.Vector3(0, 0.82 * L.look.height, 0.3));
  const target = hit ? butt : butt.clone().add(new THREE.Vector3(pick([-1, 1]) * rand(0.8, 1.3), rand(0.3, 0.9), -0.8));
  if (q !== 'mis') { setAnim(p.char, 'kick', 0.5); SND.play('kickHard'); kickBall(p, target, 0.65); }
  F.idx++;
  if (hit) later(0.65, () => {
    F.hits++; L.char.extra.hit = L.char.at; SND.play('au'); SND.play('boing'); SND.play('juich', 0.6);
    ball.vel.set(rand(-2, 2), 4, 4);
    popup('AU!', butt.clone().add(new THREE.Vector3(0, 0.9, 0)), '#ff5b4a', 56, 1.4);
    for (let i = 0; i < 10; i++) G.stars.push({ p: butt.clone(), v: new THREE.Vector3(rand(-2, 2), rand(2, 4), rand(-1, 2)), age: 0 });
    bubble(p, pick(['Raak!', 'Hahaha!', 'Pats!']));
  });
  else later(0.7, () => { bubble(L, pick(['Mis! Haha!', 'Nananana!', 'Pfieuw!'])); });
  later(2.3, nextFinaleShot);
}
function showResult() {
  G.screen = 'result'; G.phase = 'done'; G.pending = null;
  G.gamesPlayed++; try { localStorage.setItem('tienen_games', G.gamesPlayed); } catch (e) { }
  const L = G.finale.loser; const ranked = [...G.players].sort((a, b) => b.points - a.points);
  const humanLost = L.isHuman && G.mode === 'alone';
  const humanWon = G.mode === 'alone' && !L.isHuman;
  $('resTitle').textContent = humanLost ? 'Verloren!' : humanWon ? 'Gewonnen!' : `${L.name} verliest!`;
  $('resList').innerHTML = ranked.map(p => `<li style="color:${p === L ? '#ff8a7a' : '#fff'}">${p.name} <span>${p.points} pt</span></li>`).join('');
  for (const p of G.players) setAnim(p.char, p === L ? 'sad' : 'cheer', 999);
  $('hint').innerHTML = ''; lastHint = '';
  show('result');
}

// ---------- invoer ----------
onInput(e => {
  (G.evlog || (G.evlog = [])).push(e.src + ':' + e.type + '@' + G.screen); if (G.evlog.length > 40) G.evlog.shift();
  if (e.src === 'touch') G.lastSrcType = 'touch'; else if (e.src === 'kb' && e.type !== 'ANY') G.lastSrcType = 'kb'; else if (e.src.startsWith('pad')) G.lastSrcType = 'pad';
  if (e.type !== 'POINTER') SND.unlock();
  if (e.type === 'MUTE') return toggleMute();
  const sheetOpen = !$('sheet').classList.contains('hidden');
  if (sheetOpen) { if (['OK', 'OKSPACE', 'BACK', 'START'].includes(e.type)) closeSheet(); return; }
  if (G.screen === 'lobby') return lobbyInput(e);
  if (G.screen === 'play' && !G.paused) {
    if (e.type === 'START') return pauseGame();
    if (G.drill && G.drill.mode === 'training') {
      if (e.type === 'DIGIT' && TRICKS[e.n - 1]) return setTrick(TRICKS[e.n - 1].id);
      if (e.type === 'BACK' && e.src.startsWith('pad')) { const i = TRICKS.findIndex(t => t.id === G.drill.trick); return setTrick(TRICKS[(i + 1) % TRICKS.length].id); }
    }
    if (e.type === 'DIGIT') return;
    if (['NAV', 'OK', 'OKSPACE', 'ANY', 'POINTER', 'BACK'].includes(e.type)) return;
    if (!$('guide').classList.contains('hidden') && e.src === 'touch') { $('guide').classList.add('hidden'); return; }
    return humanPrimitive(e);
  }
  if (e.type === 'NAV') moveFocus(e.dx, e.dy);
  else if (e.type === 'OK' || e.type === 'OKSPACE') clickFocus();
  else if (e.type === 'BACK' && G.screen === 'firstrun') skipFirstRun();
  else if ((e.type === 'START' || e.type === 'BACK') && G.screen === 'play' && G.paused) resumeGame();
});
let focusIdx = 0;
function focusables() {
  const vis = [...document.querySelectorAll('.screen:not(.hidden)')]; const top = vis[vis.length - 1];
  if (!top) return [];
  return [...top.querySelectorAll('button')].filter(b => b.offsetParent !== null && !b.disabled && b.id !== 'title');
}
function updateFocus() {
  const f = focusables(); document.querySelectorAll('.focus').forEach(b => b.classList.remove('focus'));
  if (f.length && G.lastSrcType !== 'touch') { focusIdx = clamp(focusIdx, 0, f.length - 1); f[focusIdx].classList.add('focus'); }
}
function moveFocus(dx, dy) { const f = focusables(); if (!f.length) return; focusIdx = (focusIdx + (dx + dy > 0 ? 1 : -1) + f.length) % f.length; SND.play('click'); updateFocus(); }
let lastClickAt = 0;
function clickFocus() {
  const f = focusables(); if (!f.length) return; if (performance.now() - lastClickAt < 200) return; lastClickAt = performance.now();
  focusIdx = clamp(focusIdx, 0, f.length - 1); updateFocus(); f[focusIdx].click();
}

// ---------- lobby ----------
function openLobby() { G.screen = 'lobby'; G.lobby = []; G.lobbyOpenT = performance.now(); show('lobby'); renderLobby(); }
function joinLobby(src) { if (!G.lobby.find(l => l.src === src) && G.lobby.length < 4) { G.lobby.push({ src, t: performance.now() }); SND.play('good'); renderLobby(); return true; } return false; }
function lobbyInput(e) {
  if (performance.now() - (G.lobbyOpenT || 0) < 350) return;
  if (e.type === 'BACK' && e.src !== 'kb') return goMenu();
  if (e.src.startsWith('pad')) {
    const me = G.lobby.find(l => l.src === e.src);
    if (e.type === 'ANY') { if (!me) joinLobby(e.src); return; }
    if (me && (e.type === 'START' || (e.type === 'OK' && performance.now() - me.t > 600))) return startTogether();
    return;
  }
  if (e.src === 'kb') {
    if (e.type === 'OKSPACE') return joinLobby('device');
    if (e.type === 'OK' && G.lobby.length) return startTogether();
    if (e.type === 'START' || e.type === 'BACK') return goMenu();
  }
}
function renderLobby() {
  const el = $('slots'); el.innerHTML = '';
  const n = Math.max(G.settings.pc, G.lobby.length);
  const hasDev = !!G.lobby.find(x => x.src === 'device');
  for (let k = 0; k < 4; k++) {
    const l = G.lobby[k]; const d = document.createElement('div'); d.className = 'slot' + (l ? ' joined' : '');
    if (l) {
      d.style.borderColor = HUMAN_LOOKS[k].shirt;
      d.innerHTML = `<div class="sbig" style="color:${HUMAN_LOOKS[k].shirt}">Speler ${k + 1}</div><div class="ssmall">${l.src === 'device' ? '📱 scherm / ⌨️ toetsen' : '🎮 controller ' + (+l.src.slice(3) + 1)}</div>`;
    } else if (k < n) {
      d.innerHTML = `<div class="sbig">🎮</div><div class="ssmall">druk op een knop</div>` + (hasDev ? '' : `<button class="btn small joinDev">📱 ik doe mee</button>`) + `<div class="ssmall" style="opacity:.6">anders: computer</div>`;
    } else { d.innerHTML = `<div class="ssmall" style="opacity:.6">vrij</div>`; d.style.opacity = 0.5; }
    el.appendChild(d);
  }
  el.querySelectorAll('.joinDev').forEach(b => b.onclick = () => joinLobby('device'));
  $('btnStartTogether').disabled = !G.lobby.length; $('btnStartTogether').style.opacity = G.lobby.length ? 1 : 0.45;
  $('lobbyTip').textContent = G.lobby.length ? (G.lobby.some(l => l.src.startsWith('pad')) ? 'Nog een keer drukken = start' : 'Enter of Start = beginnen') : '⌨️ Spatie = meedoen op toetsenbord';
  updateFocus();
}
function startTogether() { if (!G.lobby.length) return; startGame('together', G.lobby.map(l => ({ src: l.src }))); }

// ---------- knoppen ----------
function toggleMute() { SND.setMuted(!SND.isMuted()); $('btnMute').textContent = SND.isMuted() ? '🔇' : '🔊'; }
function pauseGame() { if (G.screen !== 'play') return; G.paused = true; show('pause'); }
function resumeGame() { G.paused = false; show(null); }
const click = (id, fn) => $(id).addEventListener('click', ev => { SND.unlock(); SND.play('click'); fn(ev); });
click('btnAlone', () => startGame('alone', [{ src: 'any' }]));
click('btnTogether', openLobby);
click('btnMore', () => { $('more').classList.toggle('hidden'); $('btnMore').textContent = $('more').classList.contains('hidden') ? 'meer ▾' : 'minder ▴'; updateFocus(); });
document.querySelectorAll('[data-pc]').forEach(b => b.addEventListener('click', () => { G.settings.pc = +b.dataset.pc; localStorage.setItem('tienen_pc', G.settings.pc); syncSettingsUI(); }));
document.querySelectorAll('[data-fk]').forEach(b => b.addEventListener('click', () => { G.settings.fk = b.dataset.fk; localStorage.setItem('tienen_fk', G.settings.fk); syncSettingsUI(); }));
document.querySelectorAll('[data-df]').forEach(b => b.addEventListener('click', () => { G.settings.diff = b.dataset.df; localStorage.setItem('tienen_diff', G.settings.diff); syncSettingsUI(); }));
document.querySelectorAll('[data-hl]').forEach(b => b.addEventListener('click', () => {
  G.settings.hints = b.dataset.hl === '1'; localStorage.setItem('tienen_hints', G.settings.hints ? '1' : '0');
  if (G.settings.hints) { G.known = {}; localStorage.removeItem('tienen_known'); }
  syncSettingsUI();
}));
function skipFirstRun() { localStorage.setItem('tienen_intro', '1'); G.screen = 'menu'; show('menu'); }
click('btnLearn', () => startDrill('tutorial'));
click('btnTrain', () => startDrill('training'));
click('btnFirstLearn', () => { localStorage.setItem('tienen_intro', '1'); startDrill('tutorial'); });
click('btnFirstSkip', skipFirstRun);
click('btnTdPlay', () => { stopDrill(); startGame('alone', [{ src: 'any' }]); });
click('btnTdTrain', () => { stopDrill(); startDrill('training'); });
click('btnTdMenu', goMenu);
click('btnLSkip', () => { if (G.drill && G.drill.mode === 'tutorial') { G.drill.token++; G.timers = []; G.pending = null; nextLesson(); } });
click('btnLStop', goMenu);
click('btnRules', () => openSheet(RULES_HTML));
click('btnControls', () => openSheet(guideHTML()));
click('btnSheetClose', closeSheet);
click('btnStartTogether', startTogether);
click('btnLobbyBack', goMenu);
click('btnMute', toggleMute);
click('btnPause', pauseGame);
click('btnResume', resumeGame);
click('btnRestart', () => { const c = G.lastPlayCfg; if (c.drill) { G.paused = false; startDrill(c.drill); } else startGame(c.mode, c.humans); });
click('btnToMenu', goMenu);
click('btnAgain', () => { const c = G.lastPlayCfg; startGame(c.mode, c.humans); });
click('btnResMenu', goMenu);
click('btnGuide', () => { const g = $('guide'); g.innerHTML = guideHTML(); g.classList.toggle('hidden'); });
click('bodMin', () => { bodVal = Math.max(1, bodVal - 1); $('bodVal').textContent = bodVal; });
click('bodPlus', () => { bodVal = Math.min(10, bodVal + 1); $('bodVal').textContent = bodVal; });
click('bodOk', finishBod);
$('btnMute').textContent = SND.isMuted() ? '🔇' : '🔊';
let titleTaps = [];
$('title').addEventListener('click', async () => {
  const n = Date.now(); titleTaps = titleTaps.filter(t => n - t < 4000); titleTaps.push(n);
  if (titleTaps.length >= 7) {
    titleTaps = []; $('loading').textContent = 'Reset…'; $('loading').classList.remove('hidden');
    try { localStorage.clear(); if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); if (window.caches) for (const k of await caches.keys()) await caches.delete(k); } catch (e) { }
    location.replace(location.pathname + '?r=' + n);
  }
});
$('ver').textContent = 'versie ' + VERSION;

// ---------- leren (tutorial) & trainen ----------
const KEY = k => `<span class="key">${k}</span>`;
const PADD = on => `<span class="padd">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => [1, 3, 5, 7].includes(i) ? `<i class="${on.includes(i) ? 'on' : ''}"></i>` : '<b></b>').join('')}</span>`;
const SW = (a, nx = 0, ny = -6) => `<span class="swipe" style="--nx:${nx}px;--ny:${ny}px">${a}</span>`;
// per actie: groot (paneel) en kort (bij de bal)
const CUES = {
  receive: { kb: [KEY('↑') + ' of ' + KEY('J'), '↑ / J'], touch: [SW('↑') + '<span class="cap">veeg omhoog</span>', 'veeg ↑'], pad: [PADD([7]) + '<span class="cap">onderste knop</span>', 'Ⓐ onder'] },
  juggle: { kb: [KEY('↑') + '<span class="cap">of W</span>', '↑'], touch: [SW('↑') + '<span class="cap">veeg omhoog</span>', 'veeg ↑'], pad: [PADD([7]) + '<span class="cap">onderste knop</span>', 'onderste knop'] },
  pass: { kb: [KEY('J') + '<span class="cap">richt met</span>' + KEY('←') + KEY('→'), 'J = overspelen'], touch: [SW('←', -8, 0) + SW('→', 8, 0) + '<span class="cap">veeg opzij</span>', 'veeg ← →'], pad: [`${KEY('L')} ${KEY('R')}<span class="cap">schouderknop</span>`, 'L / R'] },
  shoot: { kb: [KEY('Spatie') + '<span class="cap">richt met</span>' + KEY('←') + KEY('→'), 'Spatie = schiet'], touch: [SW('👆', 0, 4) + '<span class="cap">tik op het doel</span>', 'tik op het doel'], pad: [PADD([5]) + '<span class="cap">rechter knop</span>', 'rechter knop'] },
  kop: { kb: [KEY('K') + '<span class="cap">(of ↑ dan Spatie)</span>', 'K = kop'], touch: [SW('↑') + '<span class="cap">dan</span>' + SW('👆', 0, 4) + '<span class="cap">snel op het doel tikken</span>', '↑ dan tik op doel'], pad: [PADD([1]) + '<span class="cap">bovenste knop</span>', 'bovenste knop'] },
  hak: { kb: [KEY('H') + '<span class="cap">of ↓</span>', 'H = hak'], touch: [SW('↓', 0, 6) + '<span class="cap">veeg omlaag</span>', 'veeg ↓'], pad: [PADD([3]) + '<span class="cap">linker knop</span>', 'linker knop'] },
  omhaal: { kb: [KEY('↑') + '<span class="cap">dan snel</span>' + KEY('↓'), '↑ dan ↓'], touch: [SW('⟳', 0, 0) + '<span class="cap">teken een rondje (of ↑↓)</span>', 'rondje ⟳'], pad: [PADD([7, 3]) + '<span class="cap">onder, dan snel links</span>', 'onder → links'] },
  keeper: { kb: [KEY('←') + KEY('↑') + KEY('→') + '<span class="cap">duik</span>' + KEY('Spatie') + '<span class="cap">vang</span>', '← ↑ → duik'], touch: [SW('←', -8, 0) + SW('↑') + SW('→', 8, 0) + '<span class="cap">veeg = duik · tik = vang</span>', 'veeg ← ↑ →'], pad: ['🕹️<span class="cap">stick = duik</span>' + PADD([5]) + '<span class="cap">vang</span>', 'stick = duik'] },
};
const cueType = () => (G.players[0] ? ctrlType(G.players[0]) : G.lastSrcType);
function cueHTML(a) { const c = CUES[a] || CUES.receive; return (c[cueType()] || c.kb)[0]; }
function cueShort(a) { const c = CUES[a] || CUES.receive; return (c[cueType()] || c.kb)[1]; }

const LESSONS = [
  { t: 'Aannemen', txt: 'De bal komt naar je toe. Druk als de <b>ring de cirkel raakt</b>.', cue: 'receive', feed: 'receive', need: 2, done: 'Netjes!', count: ev => ev.kind === 'action' ? 1 : 0 },
  { t: 'Hooghouden', txt: 'Hou de bal hoog: <b>3 keer</b> achter elkaar.', cue: 'juggle', feed: 'receive', need: 3, done: 'Wat een balgevoel!', count: ev => ev.kind === 'action' ? (ev.type === 'juggle' ? 1 : 'reset') : ev.kind === 'ground' ? 'reset' : 0 },
  { t: 'Overspelen', txt: 'Speel <b>door de lucht</b> over naar Fatima. Pas daarna telt een goal.', cue: 'pass', feed: 'receive', need: 2, done: 'Zo gaat de bal gloeien!', count: ev => ev.kind === 'action' && ev.type === 'pass' ? 1 : 0 },
  { t: 'Schieten', txt: 'Gloeit de bal? <b>Schiet</b> hem in de garage!', cue: 'shoot', feed: 'shot', need: 2, done: 'GOAL! Dat is −1 voor de keeper.', count: ev => ev.kind === 'goal' ? 1 : 0 },
  { t: 'Kopbal', txt: 'Kop hem erin. Een kopbal is <b>−2</b> punten.', cue: 'kop', feed: 'shot', need: 1, done: 'Kopbal!', count: ev => ev.kind === 'action' && ev.shot === 'kop' ? 1 : 0 },
  { t: 'Hakje', txt: 'Met je rug naar het doel: <b>hakje</b>, ook −2.', cue: 'hak', feed: 'shot', need: 1, done: 'Hakje!', count: ev => ev.kind === 'action' && ev.shot === 'hak' ? 1 : 0 },
  { t: 'Omhaal', txt: 'De <b>omhaal</b>: lastig, maar −3 (perfect −5)!', cue: 'omhaal', feed: 'shot', need: 1, done: 'OMHAAL!', count: ev => ev.kind === 'action' && ev.shot === 'omhaal' ? 1 : 0 },
  { t: 'Keepen', txt: 'Nu sta jij op doel. <b>Duik</b> naar de kant van de bal.', cue: 'keeper', feed: 'keeper', need: 2, done: 'Wat een keeper!', count: ev => ev.kind === 'save' ? 1 : 0 },
];
const TRICKS = [
  { id: 'schot', ico: '⚽', label: 'Schot', cue: 'shoot' }, { id: 'kop', ico: '🙆', label: 'Kop', cue: 'kop' },
  { id: 'hak', ico: '👠', label: 'Hak', cue: 'hak' }, { id: 'omhaal', ico: '🤸', label: 'Omhaal', cue: 'omhaal' }, { id: 'keepen', ico: '🧤', label: 'Keepen', cue: 'keeper' },
];

function startDrill(mode, opt = {}) {
  G.mode = mode; clearPlayers(); G.timers = []; G.pending = null; G.shot = null; G.finale = null; G.stats = { goals: 0, switches: 0 }; G.saveStreak = 0;
  const me = { name: 'Jij', short: 'Jij', isHuman: true, src: 'any', look: HUMAN_LOOKS[0], skill: 0.65, tricks: 0.4, keep: 0.6 };
  const coach = { ...ROSTER[3], short: 'Fatima', skill: 1, tricks: 0, keep: 0.5 };
  const keeper = { ...ROSTER[0], keep: mode === 'tutorial' ? 0 : 0.35 };
  [me, coach, keeper].forEach((c, k) => G.players.push(makePlayer(k, c)));
  G.drill = { mode, li: opt.li || 0, prog: 0, token: 0, hold: false, trick: opt.trick || localStorage.getItem('tienen_trick') || 'schot', score: 0, streak: 0, tries: 0, hits: 0, saves: 0, lessonsDone: 0 };
  G.lastPlayCfg = { drill: mode };
  $('hud').classList.remove('hidden'); $('hud').classList.add('drill'); show(null); G.screen = 'play'; G.paused = false;
  ball.state = 'dead'; ball.scoreklaar = false; ball.held = null; ball.pos.set(0, BALL_R, 5); ball.vel.set(0, 0, 0);
  $('lesson').classList.toggle('hidden', mode !== 'tutorial'); $('drillbar').classList.toggle('hidden', mode !== 'training');
  if (mode === 'tutorial') setLesson(G.drill.li); else { buildTricks(); setTrick(G.drill.trick, true); }
}
function drillFeedKind() { const d = G.drill; if (d.mode === 'tutorial') return LESSONS[d.li].feed; return d.trick === 'keepen' ? 'keeper' : 'shot'; }
function placeForFeed() {
  const want = drillFeedKind() === 'keeper' ? 0 : 2;
  if (G.keeper !== want || !G._placed) { G.keeper = want; assignHomes(); for (const p of G.players) { p.pos.copy(p.home); p.goal.copy(p.home); } G._placed = true; renderBoard(); }
}
function setLesson(i) {
  const d = G.drill; d.li = i; d.prog = 0; d.hold = false; const L = LESSONS[i];
  $('lStep').textContent = `${i + 1}/${LESSONS.length}`; $('lTitle').textContent = L.t; $('lText').innerHTML = L.txt;
  renderLessonCue(); renderDots();
  G._placed = false; placeForFeed(); G.pending = null; G.shot = null; G.phase = 'dead'; ball.held = null;
  banner(L.t, '', '#ffd23f', 1.1);
  scheduleFeed(1.3);
}
function renderLessonCue() { const d = G.drill; if (!d || d.mode !== 'tutorial') return; const a = LESSONS[d.li].cue; const t = cueType(); if ($('lCue').dataset.k !== a + t) { $('lCue').innerHTML = cueHTML(a); $('lCue').dataset.k = a + t; } }
function renderDots() { const d = G.drill, L = LESSONS[d.li]; $('lDots').textContent = Array.from({ length: L.need }, (_, k) => (k < d.prog ? '●' : '○')).join(''); }
function nextLesson() {
  const d = G.drill; if (!d) return;
  if (d.li + 1 >= LESSONS.length) return finishTutorial();
  setLesson(d.li + 1);
}
function finishTutorial() {
  localStorage.setItem('tienen_tut', '1'); localStorage.setItem('tienen_intro', '1');
  G.timers = []; G.pending = null; G.phase = 'dead'; G.screen = 'done';
  $('lesson').classList.add('hidden'); show('tutdone'); SND.play('juich');
}
function buildTricks() {
  const el = $('tricks'); el.innerHTML = '';
  TRICKS.forEach((t, k) => { const b = document.createElement('button'); b.dataset.t = t.id; b.innerHTML = `${t.ico} ${t.label}${G.lastSrcType === 'kb' ? `<small>${k + 1}</small>` : ''}`; b.onclick = () => { SND.play('click'); setTrick(t.id); }; el.appendChild(b); });
}
function setTrick(id, first) {
  const d = G.drill; if (!d) return; d.trick = id; d.streak = 0; localStorage.setItem('tienen_trick', id);
  document.querySelectorAll('#tricks button').forEach(b => b.classList.toggle('on', b.dataset.t === id));
  renderDrillStats();
  d.token++; G.pending = null; G.shot = null; G.phase = 'dead'; ball.held = null; G.timers = [];
  G._placed = G._placed && !first; placeForFeed();
  const t = TRICKS.find(x => x.id === id); banner(t.ico + ' ' + t.label, '', '#ffd23f', 0.9);
  scheduleFeed(first ? 1.2 : 0.9);
}
function renderDrillStats() {
  const d = G.drill; if (!d || d.mode !== 'training') return;
  const best = +(localStorage.getItem('tienen_best_' + d.trick) || 0);
  const t = TRICKS.find(x => x.id === d.trick);
  $('dStats').innerHTML = `Score <b>${d.score}</b> · Reeks <b>${d.streak}</b> · Beste ${best}<br><span style="font-size:13px;opacity:.85">${t.ico} ${cueShort(t.cue)}</span>`;
}
function scheduleFeed(delay) {
  const d = G.drill; if (!d) return; const tok = ++d.token;
  later(delay, () => { if (G.drill === d && d.token === tok && !d.hold && G.screen === 'play') drillFeed(); });
}
function drillFeed() {
  const d = G.drill; if (!d || G.screen !== 'play') return;
  placeForFeed();
  G.phase = 'throwing'; G.shot = null; G.pending = null; G.juggles = 0; ball.scoreklaar = false;
  const kind = drillFeedKind();
  const coach = G.players[1], me = G.players[0];
  for (const p of G.players) p.goal.copy(p.home);
  ball.held = coach; ball.state = 'held'; setAnim(coach.char, 'throw', 0.6);
  const tok = d.token;
  later(0.55, () => {
    if (G.drill !== d || d.token !== tok || G.phase !== 'throwing') return;
    ball.held = null;
    if (kind === 'keeper') {
      const c = contactPoint(coach, 0); ball.pos.set(coach.pos.x, 1.1, coach.pos.z); kickBall(coach, c, 0.8);
      G.phase = 'live'; ball.scoreklaar = true;
      setPending(coach, 'receive', 0.8, c, { force: { type: 'shot', shot: 'schot' } });
    } else {
      const c = contactPoint(me, 0); kickBall(coach, c, 1.35); SND.play('touch', 0.6);
      G.phase = 'live'; ball.scoreklaar = kind === 'shot';
      setPending(me, 'receive', 1.35, c, { pass: kind === 'shot' });
    }
  });
}
function drillEvent(ev) {
  const d = G.drill; if (!d || d.hold) return;
  if (d.mode === 'tutorial') {
    const L = LESSONS[d.li]; const r = L.count(ev, d);
    if (r === 'reset') { if (d.prog) { d.prog = 0; renderDots(); } return; }
    if (!r) return;
    d.prog += r; renderDots(); SND.play('good', 0.6);
    if (d.prog >= L.need) {
      d.hold = true; d.lessonsDone++;
      later(0.5, () => banner('✓ ' + L.done, d.li + 1 < LESSONS.length ? 'Volgende stap…' : '', '#7CFC8A', 1.6));
      later(2.3, () => { if (G.drill === d) nextLesson(); });
    }
    return;
  }
  // training
  const trick = d.trick; const P = { perfect: 3, goed: 2, matig: 1 };
  let hit = false, pts = 0;
  if (trick === 'keepen') {
    if (ev.kind === 'save') { hit = true; pts = ev.catch ? 3 : 2; d.saves++; }
    else if (ev.kind === 'conceded') d.streak = 0;
    else return;
  } else {
    if (ev.kind === 'action' && ev.type === 'shot') { d.tries++; d.lastQ = ev.q; d.lastShot = ev.shot; if (ev.shot !== trick) popup('kies ' + TRICKS.find(x => x.id === trick).label.toLowerCase() + '!', ball.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), '#fff', 18, 1.3); return; }
    if (ev.kind === 'goal') { if (ev.shot === trick) { hit = true; pts = P[ev.q] || 1; } else return; }
    else if (ev.kind === 'miss' || ev.kind === 'ground' || ev.kind === 'saved') { d.streak = 0; }
    else return;
  }
  if (hit) {
    d.hits++; d.streak++; d.score += pts;
    const me = G.players[0]; popup('+' + pts, me.pos.clone().add(new THREE.Vector3(0, 2.4, 0)), '#ffd23f', 30, 1.2);
    if (d.streak >= 3 && d.streak % 3 === 0) { popup(d.streak + ' op rij! 🔥', me.pos.clone().add(new THREE.Vector3(0, 2.9, 0)), '#ff9f43', 26, 1.5); SND.play('juich', 0.5); }
    const k = 'tienen_best_' + trick; if (d.streak > +(localStorage.getItem(k) || 0)) localStorage.setItem(k, d.streak);
  }
  renderDrillStats();
}
function stopDrill() { G.drill = null; G._placed = false; $('lesson').classList.add('hidden'); $('drillbar').classList.add('hidden'); $('hud').classList.remove('drill'); }
function drillAction() {
  // welke actie hoort er nu bij (voor de hint bij de bal)?
  const d = G.drill, pd = G.pending;
  if (pd && pd.kind === 'keeper') return 'keeper';
  if (pd && pd.kind === 'finale') return 'shoot';
  if (d && d.mode === 'tutorial') return LESSONS[d.li].cue;
  if (d && d.mode === 'training') return TRICKS.find(x => x.id === d.trick).cue;
  return ball.scoreklaar ? 'shoot' : 'pass';
}
function maybeFirstRun() {
  if (AUTO || Q.has('nointro') || localStorage.getItem('tienen_intro')) return false;
  show('firstrun'); G.screen = 'firstrun'; return true;
}

// ---------- update-lus ----------
const clock = { last: realNow() };
let fpsAcc = 0, fpsN = 0, fps = 60, fpsMin = 999;
const tmpV = new THREE.Vector3();
const camPos = new THREE.Vector3(0, 3, 16), camLook = new THREE.Vector3(0, 1, 0);

function activePlayer() {
  if (G.finale) return G.finale.shooters[Math.min(G.finale.idx, G.finale.shooters.length - 1)];
  if (G.pending) return G.pending.kind === 'keeper' ? (G.shot ? G.shot.by : G.pending.who) : G.pending.who;
  if (G.shot) return G.shot.by;
  const lt = G.players[ball.lastToucher]; if (lt && lt.i !== G.keeper) return lt;
  return fieldPlayers()[0];
}
function keeperView() {
  if (G.screen !== 'play' || G.finale) return false;
  const k = keeperP(); if (!k || !k.isHuman || AUTO) return false;
  if (G.phase === 'switching') return false;
  if (solo()) return true;
  const a = activePlayer();
  return !(a && a.isHuman && a !== k);
}
function updateCamera(dt) {
  let desiredPos, desiredLook;
  const kv = keeperView();
  if (G.screen === 'menu' || G.screen === 'lobby' || G.screen === 'bod') {
    const t = realNow() * 0.08;
    desiredPos = new THREE.Vector3(Math.sin(t) * 4, 3.0 + Math.sin(t * 1.3) * 0.3, 14.5 + Math.cos(t) * 1.2); desiredLook = new THREE.Vector3(0, 1.5, 3);
    if (portrait()) { desiredPos.z += 3; desiredPos.y += 0.6; }
  } else if (G.screen === 'result') {
    desiredPos = new THREE.Vector3(portrait() ? 4.5 : 6.5, 3.2, portrait() ? 17 : 15); desiredLook = new THREE.Vector3(0, 0.6, 5.5);
  } else if (G.finale && G.finale.idx < G.finale.shooters.length && G.phase === 'finale' && G.finale.loser.pos.z < 2) {
    const sh = G.finale.shooters[G.finale.idx];
    desiredPos = new THREE.Vector3(sh.pos.x * 0.35 + 0.9, 1.9, portrait() ? 6.8 : 6.0); desiredLook = new THREE.Vector3(0, 0.9, 0.8);
  } else if (kv) {
    desiredPos = new THREE.Vector3(keeperP().pos.x * 0.5, portrait() ? 2.5 : 2.3, 0.18); desiredLook = new THREE.Vector3(0, 0.6, 9);
  } else {
    const a = activePlayer();
    const base = a ? a.pos.clone() : new THREE.Vector3(0, 0, 9);
    if (G.finale && G.finale.idx >= G.finale.shooters.length) base.set(0, 0, 8);
    const dir = new THREE.Vector3(base.x * 0.5, 0, Math.max(base.z, 3)).normalize();
    const back = portrait() ? 4.2 : 4.4, up = portrait() ? 2.45 : 2.6, side = portrait() ? 0.3 : 1.0;
    const right = new THREE.Vector3(dir.z, 0, -dir.x);
    desiredPos = base.clone().addScaledVector(dir, back).addScaledVector(right, side); desiredPos.y = up; desiredPos.x *= 0.9;
    desiredLook = new THREE.Vector3(base.x * (portrait() ? 0.5 : 0.25) + right.x * side * 0.5, portrait() ? 1.0 : 0.9, Math.min(base.z * 0.3, 3.0));
  }
  const k = 1 - Math.exp(-dt * (kv ? 6 : 3.2));
  camPos.lerp(desiredPos, k); camLook.lerp(desiredLook, k);
  camera.position.copy(camPos); camera.lookAt(camLook);
}
function updatePlayers(dt) {
  for (const p of G.players) {
    const d = tmpV.subVectors(p.goal, p.pos); d.y = 0; const dist = d.length();
    const sp = p.i === G.keeper ? 3.4 : p.speed;
    let moving = 0;
    if (dist > 0.04) { const step = Math.min(dist, sp * dt); p.pos.addScaledVector(d.normalize(), step); moving = clamp(dist / 1.2, 0.3, 1); }
    p.char.run += (moving - p.char.run) * Math.min(1, dt * 8);
    if (G.gt > p.faceLock) {
      let tf;
      if (G.finale && p === G.finale.loser && dist < 0.3) tf = Math.PI;
      else if (moving > 0.3 && dist > 0.5) tf = Math.atan2(p.goal.x - p.pos.x, p.goal.z - p.pos.z);
      else if (p.i === G.keeper && G.screen === 'play' && !G.finale) tf = Math.atan2(ball.pos.x - p.pos.x, Math.max(1, ball.pos.z - p.pos.z));
      else if (p.lookAt) tf = Math.atan2(p.lookAt.x - p.pos.x, p.lookAt.z - p.pos.z);
      else tf = Math.atan2(-p.pos.x, -p.pos.z);
      let da = tf - p.face; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      p.face += da * Math.min(1, dt * 8);
    }
    if (p.i === G.keeper && G.screen === 'play' && !G.finale && G.phase !== 'switching' && !ball.held && G.phase !== 'dead') p.goal.x = clamp(ball.pos.x * 0.18, -0.7, 0.7);
    const c = p.char;
    const busy = (c.anim !== 'idle' && c.anim !== 'ready' && c.at < c.ad) || c.anim === 'bend';
    if (!busy) {
      const want = p.i === G.keeper && G.screen === 'play' && !G.finale && moving < 0.3 ? 'ready' : 'idle';
      if (c.anim !== want) setAnim(c, want, 1);
    }
    animateCharacter(c, dt);
    c.root.position.copy(p.pos); c.root.rotation.y = p.face;
  }
}
function updateNeighbour(dt) {
  const n = world.neighbour; const on = realNow() < nbUntil;
  n.group.position.z += ((on ? 0.32 : 0.05) - n.group.position.z) * Math.min(1, dt * 6);
  n.arm.rotation.z = on ? Math.sin(realNow() * 14) * 0.6 - 0.4 : 0;
  n.head.rotation.y = Math.sin(realNow() * 0.7) * 0.3;
  const d = world.door; if (d.userData.shake > 0) { d.userData.shake -= dt; d.position.z = -0.35 + Math.sin(realNow() * 60) * 0.03 * d.userData.shake; }
}
function step(dt) {
  runTimers();
  const pd = G.pending;
  if (pd && !pd.resolved) {
    if (!pd.who.isHuman || AUTO) {
      if (G.gt >= pd.tPerfect + Math.min(pd.aiDt, 0) - 0.02) { if (pd.kind === 'keeper') G.pending = null; else aiDecide(pd); }
    } else {
      if (pd.buf && (realNow() - pd.buf.real > 0.24 || (ball.pos.y < 0.35 && G.gt > pd.tPerfect))) { const b = pd.buf; pd.buf = null; resolve(pd, { type: 'juggle' }, b.tg); }
      const late = winFor(pd, null)[2];
      if (!pd.resolved && G.gt > pd.tPerfect + late) {
        pd.resolved = true; pd.quality = 'laat'; pd.action = { type: 'none' };
        if (pd.kind === 'receive') feedback('laat', 'druk als de ring de cirkel raakt');
        if (pd.kind === 'finale') { feedback('laat'); G.pending = null; finaleShot(pd.who, 'mis'); }
        else if (pd.kind === 'keeper') G.pending = null;
      }
    }
  }
  const pd2 = G.pending;
  if (pd2 && pd2.resolved && !pd2.executed && pd2.kind !== 'keeper' && pd2.action && pd2.action.type !== 'none') {
    const at = pd2.who.isHuman && !AUTO ? pd2.tPerfect : pd2.tPerfect + Math.max(0, pd2.aiDt || 0);
    if (G.gt >= at) execute(pd2);
  }
  if (G.phase === 'shot' && G.shot && !G.shot.done && G.gt - G.shot.t0 > 3.5) {
    G.shot.done = true; G.phase = 'dead';
    if (G.drill) { banner('Mis!', '', '#fff', 1.0); drillEvent({ kind: G.shot.by.isHuman ? 'miss' : 'wide' }); scheduleFeed(1.0); }
    else if (inBox(ball.pos)) { const by = G.shot.by; banner('Vangbal!', `${by.name} moet op doel`, '#ffd23f'); ball.held = keeperP(); later(1.6, () => switchKeeper(by)); }
    else { banner('Mis!', '', '#fff'); later(1.2, newAttack); }
  }
  physicsStep(dt);
}

function roundRect(x, y, w, h, r) { fxc.beginPath(); fxc.moveTo(x + r, y); fxc.arcTo(x + w, y, x + w, y + h, r); fxc.arcTo(x + w, y + h, x, y + h, r); fxc.arcTo(x, y + h, x, y, r); fxc.arcTo(x, y, x + w, y, r); fxc.closePath(); }
function drawCue(pd, act, S) {
  const txt = cueShort(act);
  const s = screenOf(ball.pos); if (s.behind) return;
  const keeper = pd.kind === 'keeper';
  const edge = screenOf(ball.pos.clone().add(new THREE.Vector3(0, BALL_R, 0))); const R0 = Math.max(Math.max(5, Math.abs(edge.y - s.y)) * 2.4, S * 0.05);
  let x = s.x, y = keeper ? H * 0.66 : s.y + R0 + clamp(S / 12, 30, 40) / 2 + 18;
  fxc.font = `800 ${clamp(S / 20, 15, 22)}px system-ui,sans-serif`;
  const tw = fxc.measureText(txt).width + 26, th = clamp(S / 12, 30, 40);
  if (!keeper && y > H - 56) { y = s.y; x = s.x + R0 + tw / 2 + 12; if (x > W - tw / 2 - 6) x = s.x - R0 - tw / 2 - 12; }
  x = clamp(x, tw / 2 + 6, W - tw / 2 - 6); y = clamp(y, 90, H - 56);
  const pulse = 1 + Math.sin(realNow() * 7) * 0.04;
  fxc.save(); fxc.translate(x, y); fxc.scale(pulse, pulse);
  fxc.fillStyle = 'rgba(15,25,40,.82)'; roundRect(-tw / 2, -th / 2, tw, th, th / 2); fxc.fill();
  fxc.lineWidth = 2; fxc.strokeStyle = '#ffd23f'; fxc.stroke();
  fxc.fillStyle = '#ffd23f'; fxc.fillText(txt, 0, 1); fxc.restore();
  // pulserend doelwit alleen als schieten telt (scoreklaar)
  if (ball.scoreklaar && (act === 'shoot' || act === 'kop' || act === 'hak' || act === 'omhaal') && ctrlType(pd.who) === 'touch') {
    const g = screenOf(new THREE.Vector3(G.aim.x * 0.6, 1.0, 0)); if (g.behind) return;
    const r = clamp(S / 14, 18, 34) * (1 + 0.15 * Math.sin(realNow() * 6));
    fxc.lineWidth = 3; fxc.strokeStyle = 'rgba(255,210,63,.9)'; fxc.beginPath(); fxc.arc(g.x, g.y, r, 0, Math.PI * 2); fxc.stroke();
    fxc.font = `${clamp(S / 16, 18, 26)}px system-ui`; fxc.fillText('👆', g.x, g.y + r * 0.2);
  }
}
function drawFX(rdt) {
  fxc.clearRect(0, 0, W, H);
  fxc.textAlign = 'center'; fxc.textBaseline = 'middle';
  const S = Math.min(W, H);
  if (G.screen === 'play' || G.screen === 'result') {
    for (const p of G.players) {
      const s = screenOf(p.pos.clone().add(new THREE.Vector3(0, 2.0 * p.look.height + 0.12, 0)));
      if (s.behind || s.y < 0 || s.y > H) continue;
      if (keeperView() && p.i === G.keeper) continue;
      const isK = p.i === G.keeper && !G.finale;
      const txt = (isK ? '🧤 ' : '') + p.short;
      fxc.font = `700 ${clamp(S / 28, 12, 16)}px system-ui,sans-serif`;
      const tw = fxc.measureText(txt).width + 12;
      fxc.fillStyle = 'rgba(15,25,40,.62)'; roundRect(s.x - tw / 2, s.y - 10, tw, 20, 9); fxc.fill();
      fxc.fillStyle = p.isHuman ? '#ffd23f' : '#fff'; fxc.fillText(txt, s.x, s.y + 1);
      fxc.fillStyle = p.color; fxc.fillRect(s.x - tw / 2 + 5, s.y + 8, tw - 10, 3);
    }
  }
  const pd = G.pending;
  if (pd && pd.who.isHuman && !AUTO && G.screen === 'play') {
    const s = screenOf(ball.pos); const edge = screenOf(ball.pos.clone().add(new THREE.Vector3(0, BALL_R, 0)));
    const br = Math.max(5, Math.abs(edge.y - s.y));
    const R0 = Math.max(br * 2.4, S * 0.05);
    const left = pd.tPerfect - G.gt;
    if (!s.behind && left < 1.3) {
      const win = winFor(pd, pd.kind === 'receive' ? (ball.scoreklaar || pd.pass ? { type: 'shot', shot: 'schot' } : { type: 'pass' }) : null);
      const r = R0 + Math.max(0, left) * S * 0.33;
      const inGood = Math.abs(left) < win[1], inPerf = Math.abs(left) < win[0];
      if (!pd.resolved && G.settings.hints) {
        // band: groen = goed, goud = perfect (de ring moet hierin zijn als je drukt)
        const k = S * 0.33;
        fxc.lineWidth = win[1] * k; fxc.strokeStyle = 'rgba(124,252,138,.28)'; fxc.beginPath(); fxc.arc(s.x, s.y, R0 + win[1] * k / 2, 0, Math.PI * 2); fxc.stroke();
        fxc.lineWidth = win[0] * k; fxc.strokeStyle = 'rgba(255,210,63,.45)'; fxc.beginPath(); fxc.arc(s.x, s.y, R0 + win[0] * k / 2, 0, Math.PI * 2); fxc.stroke();
      }
      fxc.lineWidth = 3; fxc.strokeStyle = 'rgba(255,255,255,.85)'; fxc.beginPath(); fxc.arc(s.x, s.y, R0, 0, Math.PI * 2); fxc.stroke();
      if (!pd.resolved && inGood) { fxc.font = `900 ${clamp(S / 14, 20, 34)}px system-ui`; fxc.lineWidth = 5; fxc.strokeStyle = 'rgba(0,0,0,.5)'; fxc.fillStyle = inPerf ? '#ffd23f' : '#7CFC8A'; fxc.strokeText('NU!', s.x, s.y - R0 - 18); fxc.fillText('NU!', s.x, s.y - R0 - 18); }
      if (!pd.resolved) {
        fxc.lineWidth = inPerf ? 8 : 5; fxc.strokeStyle = inPerf ? '#ffd23f' : inGood ? '#7CFC8A' : '#ffffff';
        fxc.globalAlpha = clamp(1.4 - left, 0.25, 1); fxc.beginPath(); fxc.arc(s.x, s.y, Math.max(R0, r), 0, Math.PI * 2); fxc.stroke(); fxc.globalAlpha = 1;
        if (pd.buf) { fxc.font = `900 ${clamp(S / 16, 18, 28)}px system-ui`; fxc.fillStyle = '#ffd23f'; fxc.fillText('↑', s.x + R0 + 16, s.y); }
      }
    }
  }
  if (pd && pd.who.isHuman && !AUTO && !pd.resolved && G.screen === 'play' && G.settings.hints && pd.tPerfect - G.gt < 1.4) {
    const act = drillAction();
    if (G.drill || !knows(act) || (act === 'pass' && !knows('pass'))) drawCue(pd, act, S);
  }
  if (pd && pd.who.isHuman && !AUTO && pd.kind === 'receive' && ball.scoreklaar && ctrlType(pd.who) !== 'touch') {
    const s = screenOf(new THREE.Vector3(G.aim.x, 1.0, 0));
    if (!s.behind) { fxc.strokeStyle = '#ffd23f'; fxc.lineWidth = 3; fxc.beginPath(); fxc.arc(s.x, s.y, 13, 0, Math.PI * 2); fxc.moveTo(s.x - 21, s.y); fxc.lineTo(s.x + 21, s.y); fxc.moveTo(s.x, s.y - 21); fxc.lineTo(s.x, s.y + 21); fxc.stroke(); }
  }
  if (pd && pd.who.isHuman && !AUTO && pd.kind === 'receive' && !ball.scoreklaar) {
    const me = screenOf(pd.who.pos);
    for (const m of fieldPlayers()) {
      if (m === pd.who) continue; const s = screenOf(m.pos.clone().add(new THREE.Vector3(0, 2.0 * m.look.height + 0.55, 0))); if (s.behind) continue;
      fxc.font = `900 ${clamp(S / 15, 20, 32)}px system-ui`; fxc.fillStyle = '#ffd23f'; fxc.strokeStyle = 'rgba(0,0,0,.5)'; fxc.lineWidth = 4;
      const ar = s.x < me.x ? '◀' : '▶'; const yy = s.y + Math.sin(realNow() * 6) * 3; fxc.strokeText(ar, s.x, yy); fxc.fillText(ar, s.x, yy);
    }
  }
  for (const b of G.bubbles) {
    b.age += rdt; const s = screenOf(b.p.pos.clone().add(new THREE.Vector3(0, 2.0 * b.p.look.height + 0.6, 0))); if (s.behind) continue;
    fxc.font = `800 ${clamp(S / 24, 14, 20)}px system-ui,sans-serif`; const tw = fxc.measureText(b.text).width + 18;
    const x = clamp(s.x, tw / 2 + 4, W - tw / 2 - 4);
    fxc.globalAlpha = clamp((b.life - b.age) * 3, 0, 1);
    fxc.fillStyle = '#fff'; roundRect(x - tw / 2, s.y - 16, tw, 30, 14); fxc.fill();
    fxc.beginPath(); fxc.moveTo(s.x - 6, s.y + 13); fxc.lineTo(s.x, s.y + 22); fxc.lineTo(s.x + 6, s.y + 13); fxc.fill();
    fxc.fillStyle = '#1d2b3a'; fxc.fillText(b.text, x, s.y); fxc.globalAlpha = 1;
  }
  G.bubbles = G.bubbles.filter(b => b.age < b.life);
  if (realNow() < nbUntil) {
    const s = screenOf(new THREE.Vector3(-5.0, 2.8, 0.3));
    fxc.font = `800 ${clamp(S / 26, 13, 19)}px system-ui`; const tw = fxc.measureText('🏠 ' + nbText).width + 18;
    let x = s.behind ? W / 2 : clamp(s.x, tw / 2 + 6, W - tw / 2 - 6), y = s.behind ? H * 0.25 : clamp(s.y, 110, H - 120);
    fxc.fillStyle = '#fffbe6'; roundRect(x - tw / 2, y - 16, tw, 30, 12); fxc.fill(); fxc.fillStyle = '#7a2b00'; fxc.fillText('🏠 ' + nbText, x, y);
  }
  for (const p of G.popups) {
    p.age += rdt; const s = p.wpos ? screenOf(p.wpos) : { x: p.sx, y: p.sy };
    if (s.behind) continue;
    const k = p.age / p.life; fxc.globalAlpha = clamp((1 - k) * 2.5, 0, 1);
    const sz = p.size * clamp(S / 400, 0.75, 1.3) * (1 + Math.max(0, 0.15 - p.age) * 2);
    fxc.font = `900 ${sz}px system-ui,sans-serif`;
    const hw = fxc.measureText(p.text).width / 2 + 8; const x = clamp(s.x, hw, W - hw);
    fxc.lineWidth = 5; fxc.strokeStyle = 'rgba(0,0,0,.55)'; fxc.strokeText(p.text, x, s.y - k * 40); fxc.fillStyle = p.color; fxc.fillText(p.text, x, s.y - k * 40);
    fxc.globalAlpha = 1;
  }
  G.popups = G.popups.filter(p => p.age < p.life);
  for (const st of G.stars) {
    st.age += rdt; st.v.y -= 6 * rdt; st.p.addScaledVector(st.v, rdt); const s = screenOf(st.p); if (s.behind) continue;
    fxc.font = '22px system-ui'; fxc.globalAlpha = clamp(1.4 - st.age, 0, 1); fxc.fillText('⭐', s.x, s.y); fxc.globalAlpha = 1;
  }
  G.stars = G.stars.filter(s => s.age < 1.4);
}

function updateBallVisual() {
  ballObj.mesh.position.copy(ball.pos);
  const glow = ball.scoreklaar && (G.phase === 'live' || G.phase === 'shot');
  ballObj.glow.visible = glow; ballObj.mesh.material.emissive.set(glow ? '#7a4a00' : '#000000');
  if (glow) { const s = 0.85 + Math.sin(realNow() * 10) * 0.12; ballObj.glow.scale.set(s, s, s); }
  ballObj.blob.position.set(ball.pos.x, 0.015, ball.pos.z); const h = clamp(1 - ball.pos.y / 6, 0.25, 1); ballObj.blob.scale.set(h, h, h); ballObj.blob.material.opacity = h;
  const tr = ball.trail; tr.unshift(ball.pos.clone()); if (tr.length > ballObj.trailN) tr.pop();
  const showTrail = (G.phase === 'shot' || glow) && G.screen === 'play';
  ballObj.trail.visible = showTrail && tr.length > 2;
  if (ballObj.trail.visible) { const a = ballObj.trail.geometry.attributes.position; for (let i = 0; i < ballObj.trailN; i++) { const v = tr[Math.min(i, tr.length - 1)]; a.setXYZ(i, v.x, v.y, v.z); } a.needsUpdate = true; ballObj.trail.material.color.set(glow ? '#ffd23f' : '#ffffff'); }
}
function demoStep(dt) {
  const fps_ = fieldPlayers(); if (!fps_.length) return;
  if (ball.state === 'demo') { ball.state = 'demo2'; ball.pos.set(fps_[0].pos.x, CONTACT_Y, fps_[0].pos.z - 0.3); G.demoIdx = 0; G.demoNext = G.gt; }
  if (G.gt >= G.demoNext) {
    const from = fps_[G.demoIdx % fps_.length]; G.demoIdx++; const to = fps_[G.demoIdx % fps_.length];
    setAnim(from.char, 'pass', 0.4);
    const c = new THREE.Vector3(to.pos.x, CONTACT_Y, to.pos.z - 0.3); ball.vel.copy(launch(ball.pos, c, 1.2)); G.demoNext = G.gt + 1.2;
    from.lookAt = to.pos.clone(); to.lookAt = from.pos.clone();
  }
  ball.vel.y -= GRAV * dt; ball.pos.addScaledVector(ball.vel, dt); ballObj.mesh.rotation.x += dt * 5;
}

function frame() {
  requestAnimationFrame(frame);
  const rn = realNow(); const rdt = Math.min(0.05, rn - clock.last); clock.last = rn;
  fpsAcc += rdt; fpsN++; if (fpsAcc > 1) { fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; if (G.screen === 'play') fpsMin = Math.min(fpsMin, fps); }
  pollPads();
  const kbAim = pollKeyboardAim(); const padAim = aim.pads.find(v => v) || 0;
  if (G.pending && G.pending.who.isHuman && G.pending.kind === 'receive') {
    let v = 0; const src = G.pending.who.src;
    if (solo()) v = kbAim || padAim; else if (src === 'device') v = kbAim; else if (src && src.startsWith('pad')) v = aim.pads[+src.slice(3)];
    if (v) { G.aim.x = clamp(G.aim.x + v * rdt * 2.6, -1.9, 1.9); G.aim.touchSet = false; }
  }
  if (!G.paused) {
    let ts = 1;
    if (realNow() < G.slowUntil) ts = G.slowScale;
    else if (G.pending && G.pending.who.isHuman && !AUTO && !G.pending.resolved && Math.abs(G.pending.tPerfect - G.gt) < 0.35) ts = 0.6;
    G.timeScale = ts;
    const dt = rdt * ts * SPEED;
    G.gt += dt;
    if (G.screen === 'play') step(dt);
    else if (G.screen === 'menu' || G.screen === 'lobby' || G.screen === 'bod') { runTimers(); demoStep(dt); }
    else { runTimers(); physicsStep(dt); }
    updatePlayers(dt);
    updateNeighbour(rdt);
    updateBallVisual();
  }
  updateCamera(rdt);
  renderer.render(scene, camera);
  drawFX(rdt);
  updateHint(); renderLessonCue();
  $('hintwrap').style.display = G.screen === 'play' ? '' : 'none';
  const tb = $('topbar').offsetHeight; if (tb !== G._tb) { G._tb = tb; $('ready').style.top = `calc(var(--st) + ${tb + 12}px)`; }
}

window.__tienen = {
  G, ball, version: VERSION,
  screenOf(x, y, z) { return screenOf(new THREE.Vector3(x, y, z)); },
  get fps() { return fps; }, get fpsMin() { return fpsMin; },
  info() {
    const pd = G.pending;
    return { screen: G.screen, phase: G.phase, keeper: G.keeper, points: G.players.map(p => p.points), names: G.players.map(p => p.name), humans: G.players.map(p => p.isHuman), scoreklaar: ball.scoreklaar,
      pending: pd ? { human: pd.who.isHuman, who: pd.who.i, kind: pd.kind, resolved: pd.resolved, pass: !!pd.pass, inReal: (pd.tPerfect - G.gt) / (SPEED * (G.timeScale || 1)), inGame: pd.tPerfect - G.gt } : null,
      drill: G.drill ? { mode: G.drill.mode, li: G.drill.li, prog: G.drill.prog, need: G.drill.mode === 'tutorial' ? LESSONS[G.drill.li].need : 0, trick: G.drill.trick, score: G.drill.score, streak: G.drill.streak, hits: G.drill.hits, saves: G.drill.saves, hold: G.drill.hold, cue: drillAction() } : null,
      switches: G.stats.switches || 0, saveStreak: G.saveStreak, diff: G.settings.diff,
      finale: !!G.finale, finaleIdx: G.finale ? G.finale.idx : -1, goals: G.stats.goals, paused: G.paused, shot: G.shot ? { type: G.shot.type, by: G.shot.by.i, done: G.shot.done, cx: G.shot.cross.x, cy: G.shot.cross.y } : null, keeperX: G.players[G.keeper] ? G.players[G.keeper].pos.x : 0, camRightX: new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).x };
  },
};

if ('serviceWorker' in navigator && !Q.has('nosw')) {
  navigator.serviceWorker.register('sw.js').then(reg => { reg.update(); setInterval(() => reg.update(), 60000); }).catch(() => { });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded) return; reloaded = true; if (G.screen !== 'play') location.reload(); });
}

syncSettingsUI();
goMenu();
maybeFirstRun();
$('loading').classList.add('hidden');
requestAnimationFrame(frame);
