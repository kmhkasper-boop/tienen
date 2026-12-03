import * as THREE from '../vendor/three.module.js';
import { buildWorld, makeBall, makeCharacter, animateCharacter, setAnim, FIELD } from './world.js';
import * as SND from './audio.js';
import { onInput, aim, pollKeyboardAim, pollKeyboardMove, pollPads, padInfo, setTouchTarget, setTouchEnabled, pollPadMove, pollKeyboardSprint, pollPadSprint, pollPadShield, isKeyHeld } from './input.js';
import { KIDS, ADULTS, SPECIALS, selectedKid, cfgFromKid, cfgFromAdult, tricksFor, addXp, recordMatch, partijUnlocked, unlockAll, PROG, specialOf, selectKid, isUnlocked, xpInto, levelOf, kidById, TRICK_ORDER, statsOf, overallOf, starsOf, starStr, STAT_KEYS, STAT_NAMES, availability, scheduleText, canPlay, baseStats, olderUnlockMet, nowAms, saveProg } from './roster.js';

const VERSION = '20261203-154344';
const Q = new URLSearchParams(location.search);
const SPEED = +(Q.get('speed') || 1);
const startPts = () => +(Q.get('pts') || G.settings.pts || 10);
function pace(sec) { return sec * ((G.settings.pts || 10) <= 5 ? 0.52 : 0.72); }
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
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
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
function confMul() { return 1 + (G.confidence || 0) / 200; }
const HUMAN_LOOKS = [
  { shirt: '#3a86ff', shorts: '#1b263b', hair: '#5a3a22', hairStyle: 'short', extra: ['headband'], capColor: '#ffffff', number: '1' },
  { shirt: '#e63946', shorts: '#2b2d42', hair: '#2b1a10', hairStyle: 'short', extra: ['cap'], capColor: '#ffffff', number: '2', skin: '#c68a5e' },
  { shirt: '#2a9d8f', shorts: '#264653', hair: '#d8a24a', hairStyle: 'ponytail', extra: ['beanie'], capColor: '#f4a261', number: '3' },
  { shirt: '#8338ec', shorts: '#22223b', hair: '#1a1a1a', hairStyle: 'curly', extra: [], number: '4', skin: '#8d5a3b' },
];
const ROSTER = ADULTS; // achterwaarts: demo / vulling
const _UNUSED_ROSTER_ADULTS = [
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
  special: { label: 'Special', pts: 4, speed: 15, win: [0.05, 0.12, 0.22], anim: 'kick', y: 0.8 },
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
  settings: { pc: +(localStorage.getItem('tienen_pc') || 3), fk: localStorage.getItem('tienen_fk') || 'random', pts: +(localStorage.getItem('tienen_pts') || 10) },
  lobby: [], lastSrcType: isTouch ? 'touch' : 'kb', finale: null, juggles: 0, stats: { goals: 0 }, drill: null, saveStreak: 0, confidence: 40, duel: null, partij: null,
};
G.settings.diff = localStorage.getItem('tienen_diff') || 'normaal';
G.settings.hints = localStorage.getItem('tienen_hints') !== '0';
G.settings.ql = localStorage.getItem('tienen_ql') || 'mooi';
G.settings.pform = localStorage.getItem('tienen_pform') || 'to3';
G.settings.asw = localStorage.getItem('tienen_asw') || 'auto';
G.settings.tctl = Q.get('tctl') || localStorage.getItem('tienen_tctl') || 'vrij'; // v8: tienen vrij (nieuwe besturing) of makkelijk (oude timing)
G.settings.aim = localStorage.getItem('tienen_aim') || 'hulp';
G.known = (() => { try { return JSON.parse(localStorage.getItem('tienen_known') || '{}'); } catch (e) { return {}; } })();
G.gamesPlayed = +(localStorage.getItem('tienen_games') || 0);
const D = () => (G.mode === 'tutorial' ? DIFF.makkelijk : DIFF[G.settings.diff] || DIFF.normaal);
const winMul = () => D().win * (G.settings.aim === 'hand' ? 0.85 : 1) * (!G.drill && G.gamesPlayed < 3 ? 1.15 : 1) * (G.drill ? 1 : confMul());
const helpMode = () => G.settings.hints && (!!G.drill || G.gamesPlayed < 4);
function learned(a) { G.known[a] = (G.known[a] || 0) + 1; try { localStorage.setItem('tienen_known', JSON.stringify(G.known)); } catch (e) { } }
const knows = a => (G.known[a] || 0) >= 3;
const ball = { pos: new THREE.Vector3(0, BALL_R, 6), vel: new THREE.Vector3(), state: 'dead', lastToucher: -1, scoreklaar: false, held: null, spin: new THREE.Vector3(), trail: [], bounces: 0 };

function makePlayer(i, cfg) {
  const char = makeCharacter(cfg.look); scene.add(char.root);
  return { i, name: cfg.name, short: cfg.short || cfg.name, isHuman: !!cfg.isHuman, src: cfg.src || null, look: char.look, char,
    points: startPts(), pos: new THREE.Vector3(), goal: new THREE.Vector3(), home: new THREE.Vector3(), face: 0, faceLock: 0, lookAt: null,
    r: cfg.r || { tec: 55, sch: 55, kra: 55, snel: 55, con: 55 }, skill: cfg.skill ?? 0.6, tricks: cfg.tricks ?? 0.3, keep: cfg.keep ?? 0.55, lines: cfg.lines || ['Ja!'], speed: cfg.speed ?? 4.6, kidId: cfg.id || null, special: cfg.special || null, team: cfg.team ?? 0, color: (cfg.look && (cfg.look.accent || cfg.look.shirt)) || char.look.shirt };
}
function clearPlayers() { for (const p of G.players) scene.remove(p.char.root); G.players = []; }
function fieldPlayers() { return G.mode === 'partij' ? G.players.slice() : G.players.filter(p => p.i !== G.keeper); }
const keeperP = () => G.players[G.keeper] || G.players[0];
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
    const me8 = G.partij && G.partij.tienen ? (G.tienenMode === 'alone' ? p.me : !!p.humanSrc) : p.isHuman;
    const c = document.createElement('div'); c.className = 'chip' + (p.i === G.keeper ? ' keeper' : '') + (me8 ? ' me' : '') + (p.points <= 3 ? ' low' : '');
    c.id = 'chip' + p.i;
    c.innerHTML = `<span class="dot" style="background:${p.color}">${p.i === G.keeper ? '🧤' : ''}</span>${me8 ? '<span class="jij">' + (G.partij && G.partij.tienen && G.tienenMode !== 'alone' ? 'P' + (p.i + 1) : 'JIJ') + '</span>' : ''}${G.partij && G.partij.tienen && p.isHuman ? '<span class="ctl">🎮</span>' : ''}<span class="nm">${p.short}</span><span class="pt">${p.points}</span>`;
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
  // Alleen/Samen: duidelijk melden als de besturing naar een andere speler springt
  if (G.screen === 'play' && G.mode === 'alone' && pd && pd.who && !pd.resolved) {
    if (G._whoPrev != null && G._whoPrev !== pd.who.i && pd.who.isHuman) {
      popup('Jij bent nu ' + pd.who.short, pd.who.pos.clone().add(new THREE.Vector3(0, 2.4, 0)), '#F2B64A', 24, 1.5);
      banner('Jij bent nu ' + pd.who.short, 'let op: de bal komt naar jou', '#F2B64A', 1.2);
    }
    G._whoPrev = pd.who.i;
  } else if (G.screen !== 'play' || G.mode !== 'alone') G._whoPrev = null;
  const sk = ball.scoreklaar;
  if (G.screen === 'play' && !G.paused && G.mode === 'partij') {
    if (G.settings.hints && !(G.partij && G.partij.introUntil)) {
      const has = partijCarrier() && partijHuman() && partijCarrier().i === partijHuman().i;
      if (G.duel && G.duel.phase === 'offer') { const ty = G.lastSrcType || 'kb'; h = G.duel.kind === 'special' ? (ty === 'touch' ? 'Tik op het bordje voor je special (of pass / schot)' : ty === 'pad' ? 'Special: R3 (of pass / schot)' : 'Special: E (of pass / schot)') : (ty === 'touch' ? 'Tik op het bordje voor een trucje (of pass / schot)' : ty === 'pad' ? 'Trucje: X (of pass / schot)' : 'Trucje: H (of pass / schot) — lopen blijft gewoon lopen'); }
      else if (G.partij && G.partij.charge) h = 'Laat los in het <b>groene</b> stuk voor een perfect schot';
      else if (G.partij && G.partij.chargePass) h = 'Richt met de stick — loslaten = pass';
      else if (G.partij && G.partij.receiveWin && G.gt < G.partij.receiveWin.until) h = 'Aanname: tik <b>J</b> of beweeg nu';
      else if (has && G.settings.hints && (G.gamesPlayed < 4)) h = 'Houd <b>J</b> in voor een hardere pass · <b>K</b> = hoog';
      else h = '';
    }
    if (h !== lastHint) { $('hint').innerHTML = h; lastHint = h; }
    return;
  }
  if (G.screen === 'play' && !G.paused) {
    const need = pd && pd.kind === 'keeper' ? 'keeper' : pd && pd.kind === 'finale' ? 'finshot' : sk ? 'shoot' : 'pass';
    if (pd && !pd.resolved && pd.who.isHuman && !G.drill && G.settings.hints && (!knows(need) || G.mode === 'together')) {
      const T = CTRL_TEXT[ctrlType(pd.who)]; const pre = G.mode === 'together' ? `<span style="color:${pd.who.color}">●</span> ${pd.who.short}: ` : '';
      if (pd.kind === 'keeper') h = pre + T.keeper;
      else if (pd.kind === 'finale') h = pre + T.fin;
      else if (!sk) h = pre + T.pass + '<br><small>' + T.juggle + '</small>';
      else h = pre + T.shoot + '<br><small>' + T.tricks + '</small>';
    } else if (pd && !pd.resolved && pd.who.isHuman && !G.drill && G.settings.hints && sk && G.gamesPlayed < 2) {
      const T = CTRL_TEXT[ctrlType(pd.who)];
      h = T.shoot + '<br><small>' + T.tricks + '</small>';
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
  const partij = `<h4>🆚 Partijtje</h4><table>
<tr><td>Lopen</td><td><span class="key">W A S D</span> (pijltjes vasthouden mag ook) · linkerstick · aanraken: duim links, de stick verschijnt daar. Gouden ring = jij. Omhoog = naar het doel.</td></tr>
<tr><td>Trucje</td><td>Pijltje <b>kort tikken</b> <span class="key">←</span><span class="key">→</span> schaar · <span class="key">↑</span> sombrero (level 2) · <span class="key">↓</span> hakje-draai (level 3). Controller: rechterstick. Aanraken: <b>veeg</b> in het vak rechts. Dicht bij een tegenstander = <b>voorbij!</b> Meer zelfvertrouwen = vaker raak. Special: <span class="key">E</span> / R3 / dubbel tikken in het vak (level 5).</td></tr>
<tr><td>Pass</td><td><span class="key">J</span> vasthouden = kracht (balkje onder je speler); richting = stick. Tegen de stoeprand of een auto kaatst hij terug: <b>muurtje!</b></td></tr>
<tr><td>Hoog / 1-2</td><td><span class="key">K</span> = hoogtepass · dubbel tikken op J = één-tweetje</td></tr>
<tr><td>Schot</td><td><span class="key">Spatie</span> vasthouden, loslaten in het <b>groen</b>. Tik daarna <b>nog een keer</b> als het balkje groen is: <b>Timed!</b> (te vroeg of te laat = slordiger).</td></tr>
<tr><td>Scherm</td><td><span class="key">L</span> · controller LT/L2 · knop <b>scherm</b>. Met bal: afschermen (langzaam, bal ver van de tegenstander, moeilijk af te pakken). Zonder bal: jockeyen (de ander gaat trager; afpakken lukt dan vaker).</td></tr>
<tr><td>Sprint</td><td><span class="key">Shift</span> of RT/R2 — let op je balkje.</td></tr>
<tr><td>Afpakken</td><td>Spatie / J. Na een misser struikel je even.</td></tr>
<tr><td>Wissel</td><td><span class="key">Tab</span> / <span class="key">C</span> / controller A / wisselknop. Met <b>Wissel: vanzelf</b> (Meer) spring je bij verdedigen naar de beste speler en na jouw pass naar de ontvanger — met een ring en "Nu: …".</td></tr>
<tr><td>Mikken</td><td>Meer → <b>hulp</b>: pass en schot helpen mee, ruimer groen. <b>zelf</b>: precies waar je stick wijst, kleiner groen, meer beloning.</td></tr>
<tr><td>Potje</td><td>Standaard eerste tot 3. In Meer ook 2 minuten; gelijkspel wordt golden goal.</td></tr></table>`;
  return order.map(k => sec[k]).join('') + partij + `<p style="opacity:.75;font-size:12px">In Alleen/Samen telt de timing (ring raakt de cirkel). In Partijtje loop je vrij, met de bal aan de voet.</p>`;
}
const RULES_HTML = `<h3>Spelregels Tienen</h3>
<ul><li>Eén doel, één keeper, de rest valt aan.</li><li>Iedereen begint met evenveel punten (standaard <b>10</b>, of <b>5</b> in een kort potje).</li>
<li>Eerst <b>door de lucht overspelen</b>, pas dan telt een goal (de bal gaat gloeien).</li>
<li>Valt de bal op de grond? Aanval voorbij, de keeper krijgt de bal.</li></ul>
<h4>Goal = punten eraf voor de keeper</h4><table><tr><td>Schot</td><td>−1</td></tr><tr><td>Kopbal / hakje</td><td>−2</td></tr><tr><td>Omhaal</td><td>−3 (perfect: −5)</td></tr></table>
<h4>Wie moet op doel?</h4><ul><li>Keeper vangt de bal in het vak</li><li>Uitbal (zijlijn, achterlijn of naast de garage)</li><li>Bal stuitert vóór de lijn en gaat dan in het doel</li></ul>
<p>Wie de bal leverde, gaat op doel.</p>
<h4>Op 0 punten?</h4><p>Verloren! Dan volgt de <b>billenbrand</b>: met je rug naar de rest, en iedereen mag één keer schieten.</p>`;

// ---------- schermen ----------
function show(id) {
  for (const s of ['menu', 'lobby', 'pause', 'result', 'bodScreen', 'firstrun', 'tutdone', 'pick', 'partijsetup']) $(s).classList.toggle('hidden', s !== id);
  focusIdx = 0;
  if (id === 'menu') {
    const f = [...document.querySelectorAll('#menu button')].filter(b => b.offsetParent !== null && !b.disabled);
    const i = f.findIndex(b => b.id === 'btnAlone');
    if (i >= 0) focusIdx = i;
  }
  updateFocus();
}
function openSheet(html) { $('sheetBody').innerHTML = html; $('sheet').classList.remove('hidden'); focusIdx = 0; updateFocus(); }
function closeSheet() { $('sheet').classList.add('hidden'); focusIdx = 0; updateFocus(); }

function syncSettingsUI() {
  document.querySelectorAll('[data-pc]').forEach(b => b.classList.toggle('on', +b.dataset.pc === G.settings.pc));
  document.querySelectorAll('[data-fk]').forEach(b => b.classList.toggle('on', b.dataset.fk === G.settings.fk));
  document.querySelectorAll('[data-df]').forEach(b => b.classList.toggle('on', b.dataset.df === G.settings.diff));
  document.querySelectorAll('[data-hl]').forEach(b => b.classList.toggle('on', (b.dataset.hl === '1') === G.settings.hints));
  document.querySelectorAll('[data-pts]').forEach(b => b.classList.toggle('on', +b.dataset.pts === (G.settings.pts || 10)));
  document.querySelectorAll('[data-pform]').forEach(b => b.classList.toggle('on', b.dataset.pform === (G.settings.pform || 'to3')));
  document.querySelectorAll('[data-aim]').forEach(b => b.classList.toggle('on', b.dataset.aim === (G.settings.aim || 'hulp')));
  document.querySelectorAll('[data-tctl]').forEach(b => b.classList.toggle('on', b.dataset.tctl === (G.settings.tctl || 'vrij')));
  document.querySelectorAll('[data-asw]').forEach(b => b.classList.toggle('on', b.dataset.asw === (G.settings.asw || 'auto')));
}
function goMenu() {
  G.screen = 'menu'; G.paused = false; G.timers = []; G.pending = null; G.shot = null; G.finale = null; stopDrill(); G.mode = 'menu'; G.duel = null; G.partij = null;
  $('duelui').classList.add('hidden'); $('pscore').classList.add('hidden'); $('confwrap').classList.add('hidden'); $('hud').classList.remove('partij', 'tienenvrij');
  if (typeof syncPartijPad === 'function') syncPartijPad(false);
  if (typeof hideSkillCue === 'function') hideSkillCue();
  if (typeof restoreOccluders === 'function') restoreOccluders();
  if (typeof partijRingHide === 'function') partijRingHide();
  if ($('stamwrap')) $('stamwrap').classList.add('hidden');
  if ($('pcharge')) $('pcharge').classList.add('hidden');
  setAwayGoal(false); clearPlayers(); demoSetup();
  $('hud').classList.add('hidden'); show('menu'); setTouchEnabled(true); refreshMenuCard();
}
function demoSetup() {
  const cfgs = [cfgFromKid(selectedKid()), cfgFromAdult(ADULTS[0]), cfgFromAdult(ADULTS[3])];
  cfgs.forEach((c, k) => G.players.push(makePlayer(k, c)));
  G.keeper = 0; assignHomes(); for (const p of G.players) p.pos.copy(p.home);
  ball.state = 'demo'; ball.pos.set(0, 1.2, 8); ball.vel.set(0, 0, 0); ball.scoreklaar = false; ball.held = null;
  G.phase = 'demo'; G.demoT = 0;
}

function startGame(mode, humans) {
  $('hud').classList.remove('partij', 'tienenvrij'); G.partij = null; syncPartijPad(false); partijRingHide();
  if (G.settings.tctl !== 'makkelijk' && !AUTO && (mode === 'alone' || mode === 'together')) return startTienenVrij(mode, humans);
  stopDrill(); setAwayGoal(false); G.mode = mode; clearPlayers(); G.timers = []; G.pending = null; G.shot = null; G.finale = null; G.stats = { goals: 0, switches: 0 }; G.saveStreak = 0; resetConf();
  const n = Math.max(G.settings.pc, humans.length);
  const me = selectedKid();
  const others = KIDS.filter(k => k.id !== me.id);
  const cfgs = humans.map((h, k) => {
    const kid = k === 0 ? me : (others[(k - 1) % others.length] || me);
    const name = mode === 'alone' ? kid.name : 'Speler ' + (k + 1);
    const short = mode === 'alone' ? kid.short : name;
    return cfgFromKid(kid, { isHuman: true, src: h.src, name, short });
  });
  const ai = [...ADULTS.map(cfgFromAdult), ...others.map(k => cfgFromKid(k))].sort(() => Math.random() - 0.5);
  while (cfgs.length < n) cfgs.push(ai.pop());
  cfgs.forEach((c, k) => { const p = makePlayer(k, c); p.kidId = c.id; p.special = c.special || null; G.players.push(p); });
  G.lastPlayCfg = { mode, humans };
  $('hud').classList.remove('hidden'); show(null); G.screen = 'play'; G.paused = false;
  ball.state = 'dead'; ball.scoreklaar = false; ball.held = null; ball.pos.set(0, BALL_R, 5); ball.vel.set(0, 0, 0);
  if (mode === 'alone' && G.settings.fk === 'bod' && !AUTO) return startBod();
  G.keeper = Q.get('fk') === 'me' ? 0 : Q.get('fk') === 'ai' ? Math.max(1, n - 1) : Math.floor(Math.random() * n);
  beginMatch();
}
function beginMatch() {
  G.phase = 'intro'; assignHomes(); for (const p of G.players) { p.pos.copy(p.home); }
  renderBoard();
  const me = G.players.find(p => p.isHuman);
  const who = me ? `Jij bent ${me.short}!` : 'TIENEN!';
  const sub = me && !keeperP().isHuman
    ? `Jij speelt als de bal bij jou is · ${keeperP().short} begint op doel · eerst tot ${startPts()}`
    : `${keeperP().short} begint op doel · eerst tot ${startPts()}`;
  banner(who, sub, '#F2B64A', pace(2.4)); SND.play('whistle');
  if (keeperP().isHuman && !AUTO && G.settings.hints && !knows('keeper')) later(pace(1.0), () => popup('Jij keept: ' + cueShort('keeper'), null, '#fff', 26, 2.4, [W / 2, H * 0.6]));
  later(pace(2.0), newAttack);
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
// v7 (Grog 8): mislukte aanname = groot, rood en duidelijk
function bigFail(txt, why, dur) {
  banner(txt, why || '', '#ff6b5b', dur || 1.3);
  const b = $('bannerBig'); if (!b) return;
  b.classList.remove('fail'); void b.offsetWidth; b.classList.add('fail');
  clearTimeout(bigFail._t); bigFail._t = setTimeout(() => b.classList.remove('fail'), (dur || 1.3) * 1000 + 200);
}
function feedback(q, why) {
  const fail = q === 'vroeg' || q === 'laat';
  if (fail) bigFail(QTXT[q], why || '');
  else {
    popup(QTXT[q], ball.pos.clone().add(new THREE.Vector3(0, 0.55, 0)), QCOL[q], q === 'perfect' ? 42 : 32, 1.15);
    if (why && helpMode()) popup(why, ball.pos.clone().add(new THREE.Vector3(0, 0.05, 0)), '#FFF1D6', 18, 1.8);
  }
  SND.play(q === 'perfect' ? 'perfect' : q === 'goed' ? 'good' : q === 'matig' ? 'meh' : 'miss', 0.8);
}

function humanPrimitive(e) {
  const pd = G.pending; if (!pd || pd.resolved || !pd.who.isHuman || AUTO) return;
  if (!isHumanTurnSrc(pd.who, e.src)) return;
  const tg = toGameTime(e.t);
  if (tg < pd.tPerfect - 0.6) return; // veel te vroeg: negeren
  if (pd.lockUntil && realNow() < pd.lockUntil) return;
  const T = e.type;
  if (!['UP', 'DOWN', 'TAP', 'PASS', 'CIRCLE', 'KOP', 'HAK', 'LEFT', 'RIGHT', 'STICKUP', 'SPEC'].includes(T)) return;
  if (trySpecial(e, pd)) return;
  if (pd.kind === 'receive' && (T === 'LEFT' || T === 'RIGHT' || T === 'STICKUP')) return;
  // te vroeg: (behalve op moeilijk) niet meetellen, even wachten en opnieuw
  if (!pd.buf && D().early && tg < pd.tPerfect - winFor(pd, { type: 'juggle' })[2]) {
    pd.lockUntil = realNow() + 0.22; G.earlyCount = (G.earlyCount || 0) + 1;
    bigFail('TE VROEG', 'wacht tot de ring de cirkel raakt', 1.0);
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
  else if (action && action.type === 'shot') w = (action.shot === 'special' ? [0.05, 0.12, 0.22] : SHOTS[action.shot].win);
  else w = (action && WIN[action.type]) || WIN.juggle;
  if (raw || !pd.who.isHuman || AUTO) return w;
  const m = winMul() * tecWin(pd.who); return w.map(x => x * m);
}
// v8: techniek maakt het timingvenster groter/kleiner (tec 34 -> x0.86, 60 -> x1.0, 90 -> x1.17)
function tecWin(p) { const t = (p && p.r ? p.r.tec : 60); return 0.68 + t * 0.0055; }
function resolve(pd, action, tg) {
  pd.resolved = true; pd.action = action;
  // kleine buffer: nét buiten het venster telt nog als 'matig' (vooral voor kleine duimen)
  const w = winFor(pd, action); let dtq = tg - pd.tPerfect;
  if (pd.who.isHuman && !AUTO && pd.kind !== 'keeper') {
    if (dtq < -w[2] && dtq >= -w[2] - 0.07) dtq = -w[2];
    else if (dtq > w[2] && dtq <= w[2] + 0.05) dtq = w[2];
  }
  const q = quality(dtq, w);
  pd.quality = q; pd.resolvedAt = G.gt; feedback(q, q === 'vroeg' ? 'wacht op de ring' : q === 'laat' ? 'iets eerder drukken' : '');
  if (pd.who.isHuman && !AUTO) { if (q === 'perfect') addConf(12); else if (q === 'goed') addConf(7); else if (q === 'matig') addConf(2); else addConf(-6); }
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
  if (p.isHuman && !AUTO) { learned(a.type === 'shot' ? (a.shot === 'schot' ? 'shoot' : a.shot) : a.type); if (G.drill) drillEvent({ kind: 'action', type: a.type, shot: a.shot, special: a.special, q }); }
  if (a.type === 'juggle') {
    G.juggles++;
    setAnim(p.char, 'juggle', 0.35); SND.play('touch');
    if (q === 'matig' && Math.random() < 0.35) return flub(p);
    const err = q === 'perfect' ? 0 : q === 'goed' ? 0.25 : 0.6;
    const to = p.pos.clone(); const dir = new THREE.Vector3(to.x, 0, to.z).normalize(); to.addScaledVector(dir, -0.3);
    to.x += gauss() * err; to.z += gauss() * err; to.y = CONTACT_Y;
    to.x = clamp(to.x, FIELD.xMin + 0.4, FIELD.xMax - 0.4); to.z = clamp(to.z, FIELD.boxDepth + 0.8, FIELD.zMax - 0.5);
    kickBall(p, to, 0.85); setPending(p, 'receive', 0.85, to);
    if (G.mode === 'partij') setCarrier(p);
    if (G.juggles >= 2) popup(G.juggles + 'x hoog!', p.pos.clone().add(new THREE.Vector3(0, 2.2, 0)), '#fff', 22);
    return;
  }
  if (a.type === 'pass') {
    const sp = a.special;
    if (sp) {
      popup((sp.name || 'Special') + '!', ball.pos.clone().add(new THREE.Vector3(0, 1.05, 0)), '#F2B64A', 36, 1.2);
      if (sp.delayKeep) G.keeperDelay = sp.delayKeep;
      if (sp.perfect) pd.quality = 'perfect';
    }
    const qPass = (sp && sp.perfect) ? 'perfect' : q;
    const mates = (G.mode === 'partij' ? G.players.filter(m => m.team === p.team) : fieldPlayers()).filter(m => m !== p);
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
    if (qPass === 'matig' && Math.random() < 0.45 && !sp) {
      const tgt = to.pos.clone(); tgt.x += rand(2.5, 4.5) * (Math.random() < 0.5 ? -1 : 1); tgt.z += rand(-3, 3); tgt.y = BALL_R;
      kickBall(p, tgt, 1.2); bubble(p, 'Oeps!'); return;
    }
    const err = qPass === 'perfect' ? 0 : qPass === 'goed' ? 0.5 : 1.2;
    const c = contactPoint(to, err);
    if (sp && sp.y) c.y = Math.max(c.y, sp.y * 0.7);
    kickBall(p, c, 1.15);
    if (!ball.scoreklaar || (sp && sp.scoreklaar)) { ball.scoreklaar = true; SND.play('good', 0.5); popup('⚡ Scoreklaar!', ball.pos.clone().add(new THREE.Vector3(0, 0.75, 0)), '#ffd23f', 22, 1.3); }
    if (G.partij) setCarrier(null);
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
  if (G.mode === 'partij') { if (G.phase === 'shot' && G.shot && !G.shot.crossed) G.shot.bounced = true; return; }
  if (G.phase === 'shot') { if (G.shot && ball.pos.z > 0.05 && !G.shot.crossed) G.shot.bounced = true; return; }
  if (G.phase !== 'live') return;
  const pdg = G.pending;
  if (pdg && !pdg.resolved && pdg.who.isHuman && pdg.kind === 'receive' && !AUTO) feedback('laat', 'druk als de ring de cirkel raakt');
  if (pdg && !pdg.who.isHuman && pdg.aiMistake) bubble(pdg.who, pick(['Oeps!', 'Mis!', 'Ai!']));
  G.pending = null; G.phase = 'dead';
  if (G.drill) { banner('BAL OP DE GROND', '', '#ff6b5b', 1.0); drillEvent({ kind: 'ground' }); scheduleFeed(1.0); return; }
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
    if (isField) later(pace(1.7), () => switchKeeper(lt)); else later(pace(1.6), newAttack);
  } else {
    banner('BAL OP DE GROND', 'De keeper krijgt de bal', '#ff6b5b', 1.2); SND.play('oeh', 0.5);
    later(pace(1.5), newAttack);
  }
}


function shoot(p, type, q) {
  if (G.mode === 'partij') return partijTryShot(p, type);
  let S = SHOTS[type];
  if (type === 'special') {
    const sp = p.special || {};
    S = { label: sp.label || sp.name || 'Special', pts: (q === 'perfect' ? (sp.pts || 4) + 1 : (sp.pts || 4)), speed: sp.speed || 15, win: [0.05, 0.12, 0.22], anim: sp.anim || 'kick', y: sp.y || 0.8 };
    popup((sp.name || 'SPECIAL') + '!', ball.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), '#F2B64A', 36, 1.2);
    if (sp.slow) slowmo(sp.slow, 0.95);
    if (sp.arc) { /* tight arc: shrink aim error below */ G.aimArc = true; }
    if (sp.delayKeep) G.keeperDelay = sp.delayKeep;
  }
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
  let err = wide ? 0.1 : q === 'perfect' ? 0.12 : q === 'goed' ? 0.38 : 0.85;
  if (G.aimArc) { err *= 0.15; G.aimArc = false; }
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
  const kDelay = G.keeperDelay || 0; G.keeperDelay = 0;
  if (k.isHuman && !AUTO) { setPending(k, 'keeper', T * 0.84 + kDelay, target, {}); return; }
  const onTarget = Math.abs(tx) < FIELD.goalHalfW && ty < FIELD.goalH && ty > -0.1;
  let pSave = (G.drill ? 1 : D().keepMul) * k.keep * (1 - clamp((Math.abs(dx) - 0.35) / 1.3, 0, 0.75)) * (ty > 1.5 ? 0.8 : 1) * ({ schot: 1, kop: 0.9, hak: 0.85, omhaal: 0.7, special: 0.65 }[type] || 1) * { perfect: 0.55, goed: 0.85, matig: 1.05 }[q];
  if (G.mode === 'alone' && p.isHuman) pSave *= 0.9;
  const willSave = onTarget && Math.random() < pSave;
  const shotRef = G.shot;
  later(T * rand(0.35, 0.6) + kDelay, () => {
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
  if (isCatch) { banner(label, `${sh.by.name} moet op doel`, '#ffd23f'); later(pace(1.8), () => switchKeeper(sh.by)); }
  else if (G.saveStreak >= need) { banner(label, `${G.saveStreak}x op rij gered! ${sh.by.name} moet op doel`, '#7CFC8A', 2.0); later(pace(2.0), () => switchKeeper(sh.by)); }
  else {
    banner(label, k.isHuman && !AUTO ? `Nog ${need - G.saveStreak}x redden of 1x vangen = eruit` : 'De keeper krijgt de bal', '#7CFC8A', 1.7);
    later(pace(1.8), newAttack);
  }
}
function crossLine(prev) {
  if (G.mode === 'partij') return;
  const sh = G.shot;
  if (!sh || sh.done || G.phase !== 'shot') return;
  sh.crossed = true;
  const t = (prev.z - BALL_R) / Math.max(1e-6, prev.z - ball.pos.z);
  const x = prev.x + (ball.pos.x - prev.x) * t, y = prev.y + (ball.pos.y - prev.y) * t;
  const inGoal = Math.abs(x) < FIELD.goalHalfW - BALL_R * 0.3 && y < FIELD.goalH;
  sh.done = true; G.phase = 'dead'; G.pending = null;
  const by = sh.by;
  if (G.drill) {
    if (inGoal && !sh.bounced && sh.scoreklaar) { SND.play('juich', 0.7); banner('GOAL!', (SHOTS[sh.type]||{label:'Special'}).label, '#ffd23f', 1.3); drillEvent({ kind: by.isHuman ? 'goal' : 'conceded', shot: sh.type, q: sh.q }); }
    else { banner(!inGoal ? 'Naast!' : sh.bounced ? 'Stuitbal!' : 'Telt niet!', !inGoal || sh.bounced ? '' : 'Eerst door de lucht overspelen', '#ff9f43', 1.3); drillEvent({ kind: by.isHuman ? 'miss' : 'wide' }); }
    scheduleFeed(1.5); return;
  }
  if (!inGoal) {
    banner('Naast!', `Uitbal. ${by.name} moet op doel`, '#ff9f43');
    if (Math.abs(x) < 6.5 && y < 3.2) neighbourShout(pick(['b1', 'b3']));
    later(pace(1.7), () => switchKeeper(by)); return;
  }
  if (sh.bounced) {
    banner('Stuitbal!', `Vóór de lijn gestuiterd. ${by.name} moet op doel`, '#ff9f43');
    SND.play('oeh'); later(pace(1.9), () => switchKeeper(by)); return;
  }
  if (!sh.scoreklaar) {
    banner('Telt niet!', 'Eerst door de lucht overspelen', '#ff6b5b', 1.9); SND.play('oeh');
    later(pace(1.9), newAttack); return;
  }
  const S = SHOTS[sh.type] || (sh.by && sh.by.special && { label: sh.by.special.label || sh.by.special.name, pts: sh.by.special.pts || 4 });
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
  if (k.points <= 0) later(pace(2.2), () => startFinale(k));
  else later(pace(2.3), newAttack);
}
function switchKeeper(newK) {
  if (G.screen !== 'play' || G.finale) return;
  const old = keeperP();
  if (newK.i === old.i) return newAttack();
  G.phase = 'switching'; ball.held = null; ball.state = 'dead';
  G.keeper = newK.i; G.saveStreak = 0; G.stats.switches = (G.stats.switches || 0) + 1; renderBoard(); assignHomes();
  banner('Wissel!', `${newK.name} gaat op doel`, '#fff', 1.4);
  SND.play('whistle', 0.6);
  later(pace(1.6), newAttack);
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
  later(pace(2.6), () => { setAnim(loser.char, 'bend', 999); loser.char.extra.hit = -10; nextFinaleShot(); });
}
function nextFinaleShot() {
  const F = G.finale; if (!F || G.screen !== 'play') return;
  if (F.idx >= F.shooters.length) {
    banner(F.hits ? `${F.hits}x raak!` : 'Allemaal mis!', '', '#ffd23f', 1.6);
    return later(pace(2.0), showResult);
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
  later(pace(2.3), nextFinaleShot);
}
function showResult() {
  G.screen = 'result'; G.phase = 'done'; G.pending = null;
  G.gamesPlayed++; try { localStorage.setItem('tienen_games', G.gamesPlayed); } catch (e) { }
  try { recordMatch(humanKidId(), (G.stats.goals || 0) * 8); } catch (e) { }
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
    if (G.mode === 'partij') {
      if (e.type === 'START') return pauseGame();
      return partijInput(e);
    }
    if (G.duel) { if (duelInput(e)) return; }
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
function pauseGame() { if (G.screen !== 'play') return; G.paused = true; show('pause'); if (typeof syncPartijPad === 'function') syncPartijPad(); }
function resumeGame() { G.paused = false; show(null); if (typeof syncPartijPad === 'function') syncPartijPad(); }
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
click('btnPick', openPick);
click('btnPickOk', confirmPick);
click('btnPickBack', goMenu);
click('btnPartij', () => { if (partijUnlocked()) openPartij(); else { SND.play('click'); $('pickDetail') && 0; banner('Nog niet vrij', 'Speel 5 potjes of train iemand naar level 4. (Of testers: meer)', '#ffd23f', 1.8); } });
click('btnPartijGo', () => startPartij(G.partijN || 3));
click('btnPartijBack', goMenu);
document.querySelectorAll('[data-pn]').forEach(b => b.addEventListener('click', () => { G.partijN = +b.dataset.pn; document.querySelectorAll('[data-pn]').forEach(x => x.classList.toggle('on', x === b)); }));
document.querySelectorAll('[data-ql]').forEach(b => b.addEventListener('click', () => { G.settings.ql = b.dataset.ql; localStorage.setItem('tienen_ql', G.settings.ql); applyQualityLook(); syncSettingsUI(); refreshMenuCard(); }));
document.querySelectorAll('[data-aim]').forEach(b => b.addEventListener('click', () => { G.settings.aim = b.dataset.aim; localStorage.setItem('tienen_aim', G.settings.aim); syncSettingsUI(); }));
document.querySelectorAll('[data-tctl]').forEach(b => b.addEventListener('click', () => { G.settings.tctl = b.dataset.tctl; localStorage.setItem('tienen_tctl', G.settings.tctl); syncSettingsUI(); }));
document.querySelectorAll('[data-asw]').forEach(b => b.addEventListener('click', () => { G.settings.asw = b.dataset.asw; localStorage.setItem('tienen_asw', G.settings.asw); syncSettingsUI(); }));
document.querySelectorAll('[data-pform]').forEach(b => b.addEventListener('click', () => { G.settings.pform = b.dataset.pform; localStorage.setItem('tienen_pform', G.settings.pform); syncSettingsUI(); }));
document.querySelectorAll('[data-pts]').forEach(b => b.addEventListener('click', () => { G.settings.pts = +b.dataset.pts; localStorage.setItem('tienen_pts', G.settings.pts); syncSettingsUI(); }));
click('btnUnlock', () => { unlockAll(); refreshMenuCard(); banner('Alles vrij!', 'Partijtje, kids en truckjes', '#7CFC8A', 1.4); });
let verTaps = [];
$('ver').addEventListener('click', () => { const n = Date.now(); verTaps = verTaps.filter(t => n - t < 3000); verTaps.push(n); if (verTaps.length >= 5) { $('testRow').classList.remove('hidden'); } });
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
click('btnRestart', () => { const c = G.lastPlayCfg || {}; G.paused = false; if (c.drill) startDrill(c.drill); else if (c.mode === 'partij') startPartij(c.n); else startGame(c.mode, c.humans); });
click('btnToMenu', goMenu);
click('btnAgain', () => { const c = G.lastPlayCfg || {}; if (c.mode === 'partij') startPartij(c.n); else startGame(c.mode, c.humans); });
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
  special: { kb: [KEY('E') + '<span class="cap">special (combo op het scherm)</span>', 'E = special'], touch: [SW('✌️', 0, 0) + '<span class="cap">twee vingers, dan de combo</span>', '2 vingers'], pad: ['R3<span class="cap"> + combo</span>', 'R3 = special'] },
  duel: { kb: [KEY('←') + ' of ' + KEY('→'), 'kort schijn-beweging'], touch: [SW('←', -8, 0) + ' of ' + SW('→', 8, 0), 'veeg links of rechts'], pad: [ '<span class="cap">stick ← of →</span>', 'schijn'] },
};
const cueType = () => (G.players[0] ? ctrlType(G.players[0]) : G.lastSrcType);
function cueHTML(a) { const c = CUES[a] || CUES.receive; return (c[cueType()] || c.kb)[0]; }
function cueShort(a) { const c = CUES[a] || CUES.receive; return (c[cueType()] || c.kb)[1]; }

const LESSONS = [
  { t: 'Aannemen', txt: 'De bal komt naar je toe. Druk als de <b>ring de cirkel raakt</b>.', cue: 'receive', feed: 'receive', need: 2, done: 'Netjes!', count: ev => ev.kind === 'action' ? 1 : 0 },
  { t: 'Hooghouden', txt: 'Hou de bal hoog: <b>3 keer</b> achter elkaar.', cue: 'juggle', feed: 'receive', need: 3, done: 'Wat een balgevoel!', count: ev => ev.kind === 'action' && ev.type === 'juggle' ? 1 : ev.kind === 'ground' ? 'reset' : 0 },
  { t: 'Overspelen', txt: 'Speel <b>door de lucht</b> over naar Fatima. Pas daarna telt een goal.', cue: 'pass', feed: 'receive', need: 2, done: 'Zo gaat de bal gloeien!', count: ev => ev.kind === 'action' && ev.type === 'pass' ? 1 : 0 },
  { t: 'Schieten', txt: 'Gloeit de bal? <b>Schiet</b> hem in de garage!', cue: 'shoot', feed: 'shot', need: 2, done: 'GOAL! Dat is −1 voor de keeper.', count: ev => ev.kind === 'goal' ? 1 : 0 },
  { t: 'Kopbal', txt: 'Kop hem erin. Een kopbal is <b>−2</b> punten.', cue: 'kop', feed: 'shot', need: 1, done: 'Kopbal!', count: ev => ev.kind === 'action' && ev.shot === 'kop' ? 1 : 0 },
  { t: 'Hakje', txt: 'Rug naar het doel: tik <b>hakje</b>. Ook −2 voor de keeper.', cue: 'hak', feed: 'shot', need: 1, done: 'Hakje!', count: ev => ev.kind === 'action' && ev.shot === 'hak' ? 1 : 0 },
  { t: 'Omhaal', txt: 'De <b>omhaal</b> is lastig, maar −3. Perfect telt als −5!', cue: 'omhaal', feed: 'shot', need: 1, done: 'OMHAAL!', count: ev => ev.kind === 'action' && ev.shot === 'omhaal' ? 1 : 0 },
  { t: 'Keepen', txt: 'Nu sta jij op doel. <b>Duik</b> naar de kant van de bal.', cue: 'keeper', feed: 'keeper', need: 2, done: 'Wat een keeper!', count: ev => ev.kind === 'save' ? 1 : 0 },
  { t: 'Special', txt: 'Elk kind heeft één <b>special</b>. Druk de combo (eenvoudig: alleen de start).', cue: 'special', feed: 'shot', need: 1, done: 'Dat is jouw truckje!', count: ev => ev.kind === 'action' && (ev.shot === 'special' || ev.special) ? 1 : 0 },
  { t: 'Handigheidje', txt: 'Als iemand dichtbij komt verschijnt een kort teken. <b>← of →</b> (of je special). Of je past/schiet gewoon. Geen pauze.', cue: 'duel', feed: 'duel', need: 2, done: 'Voorbij gespeeld!', count: ev => ev.kind === 'duelwin' ? 1 : ev.kind === 'duellose' ? 'reset' : 0 },
];
const TRICKS = [
  { id: 'schot', ico: '⚽', label: 'Schot', cue: 'shoot', minLv: 1 }, { id: 'kop', ico: '🙆', label: 'Kop', cue: 'kop', minLv: 2 },
  { id: 'hak', ico: '👠', label: 'Hak', cue: 'hak', minLv: 3 }, { id: 'omhaal', ico: '🤸', label: 'Omhaal', cue: 'omhaal', minLv: 4 },
  { id: 'special', ico: '✨', label: 'Special', cue: 'special', minLv: 5 },
  { id: 'keepen', ico: '🧤', label: 'Keepen', cue: 'keeper', minLv: 1 }, { id: 'duel', ico: '👟', label: 'Duel', cue: 'duel', minLv: 1 },
];

function startDrill(mode, opt = {}) {
  G.mode = mode; clearPlayers(); G.timers = []; G.pending = null; G.shot = null; G.finale = null; G.stats = { goals: 0, switches: 0 }; G.saveStreak = 0;
  const meKid = selectedKid();
  const me = cfgFromKid(meKid, { isHuman: true, src: 'any', name: meKid.name, short: meKid.short });
  const coach = cfgFromAdult(ADULTS[3]); coach.skill = 1; coach.tricks = 0;
  const keeper = cfgFromAdult(ADULTS[0]); keeper.keep = mode === 'tutorial' ? 0 : 0.35;
  [me, coach, keeper].forEach((c, k) => { const p = makePlayer(k, c); p.kidId = c.id; p.special = c.special || null; G.players.push(p); });
  if (mode === 'tutorial') G.confidence = 80;
  G.drill = { mode, li: opt.li || 0, prog: 0, token: 0, hold: false, trick: opt.trick || localStorage.getItem('tienen_trick') || 'schot', score: 0, streak: 0, tries: 0, hits: 0, saves: 0, lessonsDone: 0 };
  G.lastPlayCfg = { drill: mode };
  $('hud').classList.remove('hidden'); $('hud').classList.add('drill'); show(null); G.screen = 'play'; G.paused = false;
  ball.state = 'dead'; ball.scoreklaar = false; ball.held = null; ball.pos.set(0, BALL_R, 5); ball.vel.set(0, 0, 0);
  $('lesson').classList.toggle('hidden', mode !== 'tutorial'); $('drillbar').classList.toggle('hidden', mode !== 'training');
  if (mode === 'tutorial') setLesson(G.drill.li); else { buildTricks(); setTrick(G.drill.trick, true); }
}
function drillFeedKind() { const d = G.drill; if (d.mode === 'tutorial') return LESSONS[d.li].feed; return d.trick === 'keepen' ? 'keeper' : d.trick === 'duel' ? 'duel' : 'shot'; }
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
  const unlocked = tricksFor(PROG.selected);
  TRICKS.forEach((t, k) => {
    const b = document.createElement('button'); b.dataset.t = t.id;
    const lock = t.minLv && !unlocked[t.id] && t.id !== 'keepen' && t.id !== 'duel' && t.id !== 'schot';
    b.classList.toggle('locked', !!lock);
    b.innerHTML = `${lock ? '🔒' : t.ico} ${t.label}${G.lastSrcType === 'kb' ? `<small>${k + 1}</small>` : ''}`;
    b.onclick = () => { SND.play('click'); if (lock) { banner('Nog niet vrij', 'Level ' + t.minLv + ' nodig', '#ffd23f', 1.2); return; } setTrick(t.id); };
    el.appendChild(b);
  });
}
function setTrick(id, first) {
  const d = G.drill; if (!d) return; const unlocked = tricksFor(PROG.selected); if (id !== 'keepen' && id !== 'duel' && id !== 'schot' && !unlocked[id] && !PROG.cheat) { banner('Nog niet vrij', '', '#ffd23f', 1.0); return; }
  d.trick = id; d.streak = 0; localStorage.setItem('tienen_trick', id);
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
    if (kind === 'duel') {
      const me = G.players[0], foe = coach;
      me.pos.set(-0.55, 0, 7.2); me.goal.copy(me.pos); foe.pos.set(0.55, 0, 7.5); foe.goal.copy(foe.pos);
      ball.pos.set(0, BALL_R, 7.3); ball.vel.set(0, 0, 0); ball.state = 'live'; ball.scoreklaar = true;
      G.phase = 'live';
      later(0.35, () => startDuel(me, foe, 'atk'));
    } else if (kind === 'keeper') {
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
  if (trick === 'duel') {
    if (ev.kind === 'duelwin') { hit = true; pts = 3; }
    else if (ev.kind === 'duellose') d.streak = 0;
    else return;
  } else if (trick === 'special') {
    if (ev.kind === 'action' && (ev.shot === 'special' || ev.special)) { d.tries++; hit = true; pts = P[ev.q] || 2; }
    else if (ev.kind === 'goal' && ev.shot === 'special') return;
    else if (ev.kind === 'miss' || ev.kind === 'ground' || ev.kind === 'saved') return;
    else return;
  } else if (trick === 'keepen') {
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
    d.hits++; d.streak++; d.score += pts; grantXp(6, 'train');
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
  if (d && d.mode === 'training') return (TRICKS.find(x => x.id === d.trick) || {}).cue || 'shoot';
  if (specialReady(pd && pd.who) && ball.scoreklaar) return 'special';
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
  if (updateDuelCamera(dt)) return;
  if (G.mode === 'partij' && G.screen === 'play') return updatePartijCamera(dt);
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
    let a = activePlayer();
    if (solo() && G.mode !== 'partij' && !G.finale) {
      const me = G.players.find(p => p.isHuman && p.i !== G.keeper);
      if (me) a = me;
    }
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
// v7 (Grog 6): ploegmaten buiten beeld krijgen een pijltje aan de rand
function edgeArrow(p, S) {
  if (G.screen !== 'play' || p.isHuman || G.finale) return;
  const me = G.players.find(q => q.isHuman); if (!me) return;
  if (G.mode === 'partij') { if (p.team !== me.team) return; }
  else { if (keeperView() || p.i === G.keeper || me.i === G.keeper) return; }
  const g = screenOf(p.pos.clone().add(new THREE.Vector3(0, 0.8, 0)));
  if (!g.behind && g.x > 0 && g.x < W && g.y > 0 && g.y < H) return; // lijf is nog in beeld
  let dx = g.x - W / 2, dy = g.y - H / 2;
  if (g.behind) { dx = -dx; dy = Math.abs(dy) + H; }
  const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
  const padTouch = G.mode === 'partij' && $('partijpad') && $('partijpad').classList.contains('touch');
  const bx = W / 2 - 34, by = H / 2 - (padTouch ? 170 : 90);
  const k = Math.min(bx / Math.max(1e-3, Math.abs(dx)), by / Math.max(1e-3, Math.abs(dy)));
  const x = W / 2 + dx * k, y = H / 2 + dy * k + (padTouch ? -40 : 20);
  const a = Math.atan2(dy, dx), r = clamp(S / 22, 16, 26);
  fxc.save(); fxc.translate(x, y); fxc.rotate(a);
  fxc.fillStyle = p.color || '#F2B64A'; fxc.strokeStyle = 'rgba(30,42,68,.9)'; fxc.lineWidth = 3;
  fxc.beginPath(); fxc.moveTo(r, 0); fxc.lineTo(-r * 0.7, r * 0.75); fxc.lineTo(-r * 0.7, -r * 0.75); fxc.closePath(); fxc.stroke(); fxc.fill();
  fxc.restore();
  fxc.font = `800 ${clamp(S / 34, 11, 14)}px Nunito,system-ui,sans-serif`;
  const tx = clamp(x - dx * (r + 18), 30, W - 30), ty = clamp(y - dy * (r + 12), 70, H - 10);
  fxc.lineWidth = 4; fxc.strokeStyle = 'rgba(15,25,40,.8)'; fxc.strokeText(p.short, tx, ty); fxc.fillStyle = '#fff'; fxc.fillText(p.short, tx, ty);
}
function updatePlayers(dt) {
  for (const p of G.players) {
    const d = tmpV.subVectors(p.goal, p.pos); d.y = 0; const dist = d.length();
    const sp = (p.i === G.keeper ? 3.4 : p.speed) * (G.gt < (p.slowUntil || 0) ? 0.6 : 1);
    let moving = 0;
    if (dist > 0.04) { const step = Math.min(dist, sp * dt); p.pos.addScaledVector(d.normalize(), step); moving = clamp(dist / 1.2, 0.3, 1); }
    if (G.mode === 'partij' && p.isHuman && G.screen === 'play') moving = p.moveRun || 0;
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
    if (G.mode !== 'partij' && p.i === G.keeper && G.screen === 'play' && !G.finale && G.phase !== 'switching' && !ball.held && G.phase !== 'dead') p.goal.x = clamp(ball.pos.x * 0.18, -0.7, 0.7);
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
      if (!pd.resolved && !pd.noLate && G.gt > pd.tPerfect + late) {
        pd.resolved = true; pd.quality = 'laat'; pd.action = { type: 'none' };
        if (pd.kind === 'receive') feedback('laat', 'druk als de ring de cirkel raakt');
        if (pd.kind === 'finale') { feedback('laat'); G.pending = null; finaleShot(pd.who, 'mis'); }
        else if (pd.kind === 'keeper') G.pending = null;
        else if (G.mode === 'partij') G.pending = null;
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
  if (G.flash > 0) {
    fxc.fillStyle = `rgba(242,182,74,${0.28 * Math.min(1, G.flash / 0.08)})`;
    fxc.fillRect(0, 0, W, H);
    G.flash = Math.max(0, G.flash - rdt);
  }
  if (G.screen === 'play' || G.screen === 'result') {
    for (const p of G.players) {
      if (p.isHuman && G.screen === 'play' && !keeperView() && G.mode !== 'partij') {
        const feet = screenOf(p.pos.clone().add(new THREE.Vector3(0.35, 0.02, 0)));
        const feet2 = screenOf(p.pos.clone().add(new THREE.Vector3(-0.35, 0.02, 0)));
        if (!feet.behind && !feet2.behind) {
          const rx = Math.abs(feet.x - feet2.x) * 0.7 + 16, ry = 10;
          const fx = (feet.x + feet2.x) / 2, fy = (feet.y + feet2.y) / 2;
          fxc.save(); fxc.strokeStyle = '#F2B64A'; fxc.lineWidth = 4; fxc.globalAlpha = 0.9;
          fxc.beginPath(); fxc.ellipse(fx, fy, rx, ry, 0, 0, Math.PI * 2); fxc.stroke(); fxc.restore();
        }
      }
      const s = screenOf(p.pos.clone().add(new THREE.Vector3(0, 2.0 * p.look.height + 0.12, 0)));
      if (s.behind || s.y < 0 || s.y > H) { edgeArrow(p, S); continue; }
      if (keeperView() && p.i === G.keeper) continue;
      const isK = p.i === G.keeper && !G.finale;
      const txt = (isK ? '🧤 ' : '') + (p.isHuman ? 'JIJ · ' : '') + p.short;
      const fs = p.isHuman ? clamp(S / 22, 16, 22) : clamp(S / 28, 13, 17);
      fxc.font = `800 ${fs}px Nunito,system-ui,sans-serif`;
      const tw = fxc.measureText(txt).width + (p.isHuman ? 20 : 14);
      const th = p.isHuman ? 26 : 20;
      s.x = clamp(s.x, tw / 2 + 6, W - tw / 2 - 6); s.y = clamp(s.y, th / 2 + 66, H - th / 2 - 6);
      fxc.fillStyle = p.isHuman ? 'rgba(30,42,68,.92)' : 'rgba(15,25,40,.62)';
      roundRect(s.x - tw / 2, s.y - th / 2, tw, th, 10); fxc.fill();
      if (p.isHuman) { fxc.strokeStyle = '#F2B64A'; fxc.lineWidth = 3; roundRect(s.x - tw / 2, s.y - th / 2, tw, th, 10); fxc.stroke(); }
      fxc.fillStyle = p.isHuman ? '#F2B64A' : '#fff'; fxc.fillText(txt, s.x, s.y + 1);
      fxc.fillStyle = p.color; fxc.fillRect(s.x - tw / 2 + 6, s.y + th / 2 - 3, tw - 12, 3);
    }
  }
  const pd = G.pending;
  if (pd && pd.who.isHuman && !AUTO && G.screen === 'play') {
    const s = screenOf(ball.pos); const edge = screenOf(ball.pos.clone().add(new THREE.Vector3(0, BALL_R, 0)));
    const br = Math.max(5, Math.abs(edge.y - s.y));
    let R0 = Math.max(br * 2.4, S * 0.05);
    if (ball.scoreklaar && pd.kind === 'receive') R0 *= 1.28;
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
      if (!pd.resolved && inGood) {
        if (inPerf && !pd.nuPing) { pd.nuPing = true; SND.play('perfect', 0.55); G.flash = 0.16; }
        const nusz = ball.scoreklaar ? clamp(S / 11, 28, 48) : clamp(S / 14, 20, 34);
        fxc.font = `900 ${nusz}px Nunito,system-ui`; fxc.lineWidth = 6; fxc.strokeStyle = 'rgba(30,42,68,.85)'; fxc.fillStyle = inPerf ? '#F2B64A' : '#7CFC8A';
        fxc.strokeText('NU!', s.x, s.y - R0 - 22); fxc.fillText('NU!', s.x, s.y - R0 - 22);
      }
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
    if (!s.behind) {
      const R = 22;
      fxc.strokeStyle = '#F2B64A'; fxc.lineWidth = 5;
      fxc.beginPath(); fxc.arc(s.x, s.y, R, 0, Math.PI * 2);
      fxc.moveTo(s.x - 34, s.y); fxc.lineTo(s.x + 34, s.y);
      fxc.moveTo(s.x, s.y - 34); fxc.lineTo(s.x, s.y + 34); fxc.stroke();
      fxc.fillStyle = 'rgba(242,182,74,.35)'; fxc.beginPath(); fxc.arc(s.x, s.y, 7, 0, Math.PI * 2); fxc.fill();
    }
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
    p.age += rdt; const s = p.wpos ? screenOf(p.wpos) : { x: p.sx, y: p.sy, behind: false };
    if (s.behind) continue;
    const k = p.age / p.life; fxc.globalAlpha = clamp((1 - k) * 2.5, 0, 1);
    const sz = p.size * clamp(S / 400, 0.85, 1.45) * (1 + Math.max(0, 0.15 - p.age) * 2);
    fxc.font = `900 ${sz}px Nunito,system-ui,sans-serif`;
    const hw = fxc.measureText(p.text).width / 2 + 16; const x = clamp(s.x, hw, W - hw);
    const yy = s.y - k * 48;
    fxc.fillStyle = 'rgba(30,42,68,.92)';
    roundRect(x - hw, yy - sz * 0.72, hw * 2, sz * 1.4, 12); fxc.fill();
    fxc.strokeStyle = p.color; fxc.lineWidth = 3;
    roundRect(x - hw, yy - sz * 0.72, hw * 2, sz * 1.4, 12); fxc.stroke();
    fxc.fillStyle = p.color; fxc.fillText(p.text, x, yy);
    fxc.globalAlpha = 1;
  }
  G.popups = G.popups.filter(p => p.age < p.life);
  for (const st of G.stars) {
    st.age += rdt; st.v.y -= 6 * rdt; st.p.addScaledVector(st.v, rdt); const s = screenOf(st.p); if (s.behind) continue;
    fxc.font = '22px system-ui'; fxc.globalAlpha = clamp(1.4 - st.age, 0, 1); fxc.fillText('⭐', s.x, s.y); fxc.globalAlpha = 1;
  }
  G.stars = G.stars.filter(s => s.age < 1.4);
  drawDuelFX();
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
    if (G.duel) duelTick();
    if (G.screen === 'play') {
      if (G.mode === 'partij') partijHumanMove(dt);
      step(dt);
      if (G.mode === 'partij') partijThink(dt);
    }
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
  G, ball, camera, THREE, version: VERSION, unlockAll, startPartij, startGame, startTienenVrij, tienenSwap, tienenNewAttack, recordMatch, statsOf, overallOf, availability, canPlay, nowAms, kidById, partijTryShot, partijDoPass, startDrill, startDuel, setLesson, selectKid, KIDS, PROG,

  screenOf(x, y, z) { return screenOf(new THREE.Vector3(x, y, z)); },
  get fps() { return fps; }, get fpsMin() { return fpsMin; },
  info() {
    const pd = G.pending;
    return { screen: G.screen, phase: G.phase, keeper: G.keeper, points: G.players.map(p => p.points), names: G.players.map(p => p.name), humans: G.players.map(p => p.isHuman), scoreklaar: ball.scoreklaar,
      pending: pd ? { human: pd.who.isHuman, who: pd.who.i, kind: pd.kind, resolved: pd.resolved, pass: !!pd.pass, inReal: (pd.tPerfect - G.gt) / (SPEED * (G.timeScale || 1)), inGame: pd.tPerfect - G.gt } : null,
      drill: G.drill ? { mode: G.drill.mode, li: G.drill.li, prog: G.drill.prog, need: G.drill.mode === 'tutorial' ? LESSONS[G.drill.li].need : 0, trick: G.drill.trick, score: G.drill.score, streak: G.drill.streak, hits: G.drill.hits, saves: G.drill.saves, hold: G.drill.hold, cue: drillAction() } : null,
      switches: G.stats.switches || 0, saveStreak: G.saveStreak, diff: G.settings.diff,
      kid: humanKidId(), confidence: G.confidence || 0, level: humanKidId() ? levelOf(humanKidId()) : 0,
      partij: G.partij ? { score: G.partij.score.slice(), to: G.partij.to, n: G.partij.n, carrier: G.partij.carrier, clock: G.partij.clockLeft, golden: !!G.partij.golden, stamina: G.partij.stamina, combo: G.partij.combo || 0, pform: G.partij.pform, switchLog: G.partij.switchLog || [], skillLog: G.partij.skillLog || [] } : null,
      cluster: (typeof partijClusterInfo === "function" && G.partij) ? partijClusterInfo() : null,
      duel: G.duel ? { phase: G.duel.phase, role: G.duel.role, kind: G.duel.kind, need: G.duel.need || (G.duel.kind === 'special' ? 'SPEC' : 'LEFT'), result: G.duel.result, left: G.duel.window != null ? (G.duel.t0 + G.duel.window - G.gt) : 0 } : null,
      cam: { x: camera.position.x, y: camera.position.y, z: camera.position.z, clipped: !!G._camClipped },
      human: (() => { const h = G.players.find(p => p.isHuman); return h ? { i: h.i, x: h.pos.x, z: h.pos.z, face: h.face, has: !!(G.partij && G.partij.carrier === h.i) } : null; })(),
      ball: { x: ball.pos.x, y: ball.pos.y, z: ball.pos.z },
      unlocked: { partij: partijUnlocked(), kids: PROG.unlocked.slice(), cheat: !!PROG.cheat },
      finale: !!G.finale, finaleIdx: G.finale ? G.finale.idx : -1, goals: G.stats.goals, paused: G.paused, shot: G.shot ? { type: G.shot.type, by: G.shot.by.i, done: G.shot.done, cx: G.shot.cross.x, cy: G.shot.cross.y } : null, keeperX: G.players[G.keeper] ? G.players[G.keeper].pos.x : 0, camRightX: new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).x };
  },
};

if ('serviceWorker' in navigator && !Q.has('nosw')) {
  navigator.serviceWorker.register('sw.js').then(reg => { reg.update(); setInterval(() => reg.update(), 60000); }).catch(() => { });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded) return; reloaded = true; if (G.screen !== 'play') location.reload(); });
}



// ---------- v3: selectie, voortgang, vertrouwen, specials ----------
function refreshMenuCard() {
  const k = selectedKid(); const x = xpInto(k.id);
  $('pcardImg').src = k.thumb || k.portrait; $('pcardImg').alt = k.name;
  $('pcardName').textContent = k.name;
  $('pcardQuirk').textContent = k.quirk;
  if (PROG.newOlder && kidById(PROG.newOlder)) { const o = kidById(PROG.newOlder); $('pcardQuirk').textContent = '⭐ Nieuw vrij: ' + o.short + ' (' + o.age + ')! Niet altijd thuis.'; PROG.newOlder = null; saveProg(); }
  $('pcardLv').innerHTML = `<b class="ovr">${overallOf(k.id)}</b> ${starStr(starsOf(k.id))} · ` + (x.lv >= 5 ? 'level 5 · special vrij' : `level ${x.lv} · ${x.next} xp`);
  const unlocked = partijUnlocked();
  $('btnPartij').classList.toggle('locked', !unlocked);
  $('btnPartij').innerHTML = unlocked ? '<span class="ico">🆚</span>Partijtje' : '<span class="ico">🔒</span>Partijtje';
  document.querySelectorAll('[data-ql]').forEach(b => b.classList.toggle('on', b.dataset.ql === (G.settings.ql || 'mooi')));
}
let pickSel = null;
function openPick() {
  pickSel = selectedKid().id; G.screen = 'pick'; show('pick'); renderPick();
}
function statBars(id) {
  const r = statsOf(id), b = baseStats(id);
  return '<div class="stats5">' + STAT_KEYS.map(k => `<div class="sb"><span class="sn">${STAT_NAMES[k]}</span><span class="sbar"><i style="width:${r[k]}%;background:${r[k] >= 80 ? '#E8772E' : r[k] >= 60 ? '#2E8F86' : '#A8412F'}"></i>${r[k] > b[k] ? `<em style="left:${b[k]}%;width:${r[k] - b[k]}%"></em>` : ''}</span><b>${r[k]}</b></div>`).join('') + '</div>';
}
function pickCell(k) {
  const b = document.createElement('button'); b.type = 'button';
  const un = isUnlocked(k.id), av = k.older ? availability(k.id) : { ok: true };
  b.className = 'pickcell' + (k.id === pickSel ? ' on' : '') + (un ? '' : ' lock') + (un && !av.ok ? ' away' : '') + (k.older ? ' older' : '');
  if (k.card) { b.style.background = k.card; b.style.color = '#FFF1D6'; }
  const x = xpInto(k.id);
  const sub = !un ? '🔒' : !av.ok ? `<span class="aw">${av.ico} ${av.txt}</span>` : `<span class="ov">${overallOf(k.id)}</span> lv ${x.lv}`;
  b.innerHTML = `<img src="${k.thumb || k.portrait}" alt="${k.name}"><b>${k.short}</b><span class="st">${starStr(starsOf(k.id))}</span><span class="lv">${sub}</span>`;
  b.onclick = () => { pickSel = k.id; renderPick(); };
  return b;
}
function renderPick() {
  const el = $('pickGrid'), el2 = $('pickGrid2'); el.innerHTML = ''; el2.innerHTML = '';
  for (const k of KIDS) (k.older ? el2 : el).appendChild(pickCell(k));
  const k = kidById(pickSel) || selectedKid(); const sp = specialOf(k); const t = tricksFor(k.id);
  const un = isUnlocked(k.id), av = k.older ? availability(k.id) : { ok: true };
  let head = `<div class="pdh"><b>${k.name}</b>${k.older ? ` <span class="age">${k.age} jaar · ${k.role}</span>` : ''}<span class="ovr">${overallOf(k.id)} <small>${starStr(starsOf(k.id))}</small></span></div>`;
  let status = '';
  if (!un) status = `<div class="pstat lockd">🔒 ${k.older ? (k.unlock ? k.unlock.text : 'Speel meer potjes') : 'Speel en train'} om ${k.short} vrij te spelen</div>`;
  else if (!av.ok) status = `<div class="pstat away">${av.ico} ${k.short}: ${av.txt}</div>`;
  else if (k.older) status = `<div class="pstat ok">✅ ${k.short} kan nu (${av.txt})</div>`;
  const more = `<details class="pmore"><summary>meer</summary><p>${k.quirk}</p>${sp ? `<p>Special: <b>${sp.name}</b>${t.special ? '' : ' (level 5)'} · ${sp.desc}</p>` : ''}${k.older ? `<p>🕑 ${scheduleText(k.id)}</p>` : ''}</details>`;
  $('pickDetail').innerHTML = head + status + statBars(k.id) + more;
  const ok = canPlay(k.id);
  $('btnPickOk').classList.toggle('locked', !ok);
  $('btnPickOk').textContent = ok ? 'Kies' : (un ? 'Nu niet thuis' : 'Nog op slot');
  updateFocus();
}
function confirmPick() { if (pickSel && !canPlay(pickSel)) { SND.play('click', 0.4); return; } if (pickSel && selectKid(pickSel)) { refreshMenuCard(); } goMenu(); }

function resetConf() { G.confidence = 40; renderConf(); }
function addConf(n) {
  if (G.drill && G.drill.mode === 'tutorial' && n < 0) n = Math.ceil(n / 2);
  G.confidence = clamp((G.confidence || 40) + n, 0, 100);
  renderConf();
}
function renderConf() {
  const el = $('confwrap'), f = $('conffill');
  if (!el) return;
  const show = G.screen === 'play' && !G.drill && (G.mode === 'alone' || G.mode === 'together' || G.mode === 'partij');
  el.classList.toggle('hidden', !show);
  if (f) f.style.width = (G.confidence || 0) + '%';
}

function humanKidId() {
  const m = G.partij && G.partij.tienen && G.players.find(p => p.me && p.kidId); if (m) return m.kidId;
  const p = G.players.find(p => p.isHuman && p.kidId); return p ? p.kidId : PROG.selected;
}
function grantXp(amount, why) {
  const id = humanKidId(); if (!id) return;
  const r = addXp(id, amount, why);
  if (r && r.up) { banner('Level ' + r.level + '!', r.level >= 5 ? 'Special vrij!' : 'Nieuw truckje vrij', '#ffd23f', 1.8); SND.play('perfect', 0.7); refreshMenuCard(); }
}

function specialReady(p) {
  if (!p || !p.special || !p.isHuman) return false;
  if (G.drill && (G.drill.trick === 'special' || (G.drill.mode === 'tutorial' && LESSONS[G.drill.li] && LESSONS[G.drill.li].cue === 'special'))) return true;
  return !!(PROG.cheat || tricksFor(p.kidId || PROG.selected).special);
}
function specialCombo(p) {
  const sp = p && p.special; if (!sp) return ['SPEC'];
  if (G.drill || (G.confidence || 0) >= 70) return sp.easy || ['SPEC'];
  return sp.combo || ['SPEC'];
}
function comboLabel(seq, typ) {
  typ = typ || G.lastSrcType;
  const map = {
    kb: { SPEC: 'E', LEFT: '←', RIGHT: '→', UP: '↑', DOWN: '↓', TAP: 'Spatie', KOP: 'K', HAK: 'H', CIRCLE: '↑↓', PASS: 'J' },
    touch: { SPEC: '2 vingers', LEFT: 'veeg ←', RIGHT: 'veeg →', UP: 'veeg ↑', DOWN: 'veeg ↓', TAP: 'tik', KOP: '↑ tik', HAK: 'veeg ↓', CIRCLE: 'rondje', PASS: 'veeg ←→' },
    pad: { SPEC: 'R3', LEFT: '←', RIGHT: '→', UP: '↑', DOWN: '↓', TAP: 'rechts', KOP: 'boven', HAK: 'links', CIRCLE: 'onder→links', PASS: 'L/R' },
  };
  const m = map[typ] || map.kb;
  return (seq || []).map(k => m[k] || k);
}

function trySpecial(e, pd) {
  const p = pd.who; if (!specialReady(p)) return false;
  const passKind = p.special && p.special.kind === 'pass';
  if (!passKind && !(ball.scoreklaar || pd.pass) && pd.kind === 'receive') return false;
  if (pd.kind !== 'receive') return false;
  const need = specialCombo(p);
  pd.specBuf = pd.specBuf || [];
  const T = e.type;
  const okStart = T === need[pd.specBuf.length];
  // SPEC altijd als start accepteren als de combo daarmee begint
  if (!okStart) {
    if (T === 'SPEC' && need[0] === 'SPEC' && pd.specBuf.length) { pd.specBuf = ['SPEC']; return true; }
    return false;
  }
  pd.specBuf.push(T);
  popup(comboLabel(pd.specBuf).slice(-1)[0], ball.pos.clone().add(new THREE.Vector3(0, 0.7, 0)), '#ffd23f', 20, 0.5);
  if (pd.specBuf.length >= need.length) {
    pd.specBuf = [];
    const sp = p.special;
    if (sp && sp.kind === 'pass') resolve(pd, { type: 'pass', dir: e.dir || 1, special: sp }, toGameTime(e.t));
    else resolve(pd, { type: 'shot', shot: 'special', special: sp }, toGameTime(e.t));
  }
  return true;
}

function applyQualityLook() {
  const snel = (G.settings.ql || 'mooi') === 'snel';
  renderer.shadowMap.enabled = !snel && QUAL.shadows;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, snel ? 1.25 : (isTouch ? 2 : 1.75)));
}

function setAwayGoal(on) { if (world.awayGoal) world.awayGoal.visible = !!on; }

function updatePscore() {
  const P = G.partij; if (!P) { $('pscore').classList.add('hidden'); if ($('pstime')) $('pstime').classList.add('hidden'); return; }
  $('pscore').classList.remove('hidden'); $('psL').textContent = P.score[0]; $('psR').textContent = P.score[1];
  const tm = $('pstime');
  if (tm) {
    const show = P.clockLeft != null && !P.golden;
    tm.classList.toggle('hidden', !show);
    if (show) {
      const s = Math.max(0, Math.ceil(P.clockLeft));
      tm.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    } else if (P.golden) { tm.classList.remove('hidden'); tm.textContent = 'GG'; }
  }
  if ($('pslab')) $('pslab').textContent = P.golden ? 'golden goal' : 'partijtje';
}


// ---------- Handigheidje: korte skill in de loop, geen zoom en geen pauze ----------
function skillWindow() {
  const conf = G.confidence || 0;
  const base = 0.9 + conf / 140; // ~0.9–1.6 s
  if (G.mode === 'tutorial' || (G.drill && G.drill.mode === 'training')) return base * 1.35;
  return base;
}
function skillNeedLabel(kind) {
  const typ = G.lastSrcType || 'kb';
  if (G.partij) {
    if (kind === 'special') {
      const lab = typ === 'touch' ? 'tik!' : typ === 'pad' ? 'R3' : 'E';
      return `<span class="key">${lab}</span><small>special</small>`;
    }
    const lab = typ === 'touch' ? 'veeg ↔' : typ === 'pad' ? 'R-stick' : '← →';
    return `<span class="key">${lab}</span><small>trucje</small>`;
  }
  if (kind === 'special') {
    const lab = typ === 'touch' ? 'twee vingers' : typ === 'pad' ? 'R3' : 'E';
    return `<span class="key">${lab}</span><small>special</small>`;
  }
  return `<span class="key">←</span> of <span class="key">→</span><small>schijn</small>`;
}
function placeSkillCue(who) {
  const el = $('skillcue'); if (!el || !who) return;
  const s = screenOf(who.pos.clone().add(new THREE.Vector3(0, 2.35 * (who.look.height || 1), 0)));
  if (s.behind) { el.style.opacity = '0'; return; }
  el.style.left = clamp(s.x, 70, W - 70) + 'px';
  el.style.top = clamp(s.y, 80, H - 80) + 'px';
  el.style.opacity = '1';
}
function showSkillCue(d) {
  const el = $('skillcue'); if (!el) return;
  el.innerHTML = skillNeedLabel(d.kind);
  el.classList.remove('hidden');
  placeSkillCue(d.me);
}
function hideSkillCue() {
  const el = $('skillcue'); if (!el) return;
  el.classList.add('hidden'); el.innerHTML = '';
}

function startDuel(me, foe, role) {
  offerSkill(me, foe, role || 'atk');
}
function offerSkill(me, foe, role) {
  if (G.duel || !me || !foe) return;
  if (role === 'def' && !me.isHuman) return;
  // alleen de mens met de bal (of de mens die dicht op de drager zit) krijgt een cue
  const atk = role !== 'def';
  const kind = (atk && me.special && Math.random() < 0.4) ? 'special' : 'feint';
  G.duel = {
    me, foe, role: atk ? 'atk' : 'def',
    phase: 'offer', kind,
    t0: G.gt, window: skillWindow(),
    result: null, need: kind === 'special' ? 'SPEC' : 'LR',
  };
  G.pausedDuel = false;
  showSkillCue(G.duel);
  SND.play('whoosh', 0.35);
}
function duelTick() {
  const d = G.duel; if (!d) return;
  if (d.phase === 'offer') {
    placeSkillCue(d.me);
    if (G.gt > d.t0 + d.window) dismissSkill('timeout');
    return;
  }
  if (d.phase === 'done' && G.gt > (d.doneAt || 0) + 0.35) {
    hideSkillCue();
    const won = d.result === 'win', me = d.me, foe = d.foe, role = d.role;
    G.duel = null;
    if (G.drill) { drillEvent({ kind: won ? 'duelwin' : 'duellose' }); if (G.drill.mode !== 'tutorial' || !G.drill.hold) scheduleFeed(1.0); }
  }
}
function duelInput(e) {
  const d = G.duel; if (!d || d.phase !== 'offer' || d.result) return false;
  if (e.type === 'START') { pauseGame(); return true; }
  // pass/schot/sprint: cue negeren, actie gewoon uitvoeren
  if (e.type === 'PASS' || e.type === 'TAP' || e.type === 'TAP_UP' || e.type === 'SPRINT' || e.type === 'SPRINT_UP' || e.type === 'SWITCH') return false;
  if (G.partij) {
    // Partijtje: lopen (WASD/pijltjes/stick) beslist de cue NOOIT. Trucje = H / controller-X / tik op de cue /
    // veeg op het veld (touch); special = E / R3 / tik op de cue.
    const ok = e.type === 'CUE' || e.type === 'HAK' || e.type === 'SPEC' || (e.src === 'touch' && (e.type === 'LEFT' || e.type === 'RIGHT'));
    if (!ok) return false;
    if (d.kind === 'feint' && e.type !== 'SPEC' && e.type !== 'HAK' && e.type !== 'CUE' && e.type !== 'LEFT' && e.type !== 'RIGHT') return false;
    G.partij.skillLog = G.partij.skillLog || []; G.partij.skillLog.push({ by: e.type, src: e.src, ok: true, gt: +G.gt.toFixed(2) });
    resolveSkill(true);
    return true;
  }
  const typ = e.type === 'STICKUP' ? 'UP' : e.type === 'PASS' ? (e.dir < 0 ? 'LEFT' : 'RIGHT') : e.type;
  let ok = false, attempt = false;
  if (d.kind === 'feint' && (typ === 'LEFT' || typ === 'RIGHT')) { ok = true; attempt = true; }
  else if (d.kind === 'special' && (typ === 'SPEC' || typ === 'HAK' || typ === 'KOP')) { ok = true; attempt = true; }
  else if (['LEFT', 'RIGHT', 'UP', 'DOWN', 'SPEC', 'HAK', 'KOP'].includes(typ)) { attempt = true; ok = false; }
  if (!attempt) return false;
  resolveSkill(ok);
  return true;
}
function dismissSkill(why) {
  const d = G.duel; if (!d || d.phase !== 'offer') return;
  // negeren is ok: geen straf
  d.phase = 'done'; d.result = 'skip'; d.doneAt = G.gt - 0.4;
  hideSkillCue();
  G.duel = null;
}
function resolveSkill(win) {
  const d = G.duel; if (!d || d.phase !== 'offer') return;
  d.phase = 'done'; d.result = win ? 'win' : 'lose'; d.doneAt = G.gt;
  hideSkillCue();
  const me = d.me, foe = d.foe;
  if (win) {
    addConf(10); grantXp(8, 'duel');
    SND.play('whoosh', 0.8); SND.play('good', 0.55);
    popup('Voorbij!', me.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), '#7CFC8A', 24, 0.9);
    slowmo(0.42, 0.38);
    // tegenspeler opzij, jij er langs
    const away = new THREE.Vector3().subVectors(foe.pos, me.pos); away.y = 0;
    if (away.lengthSq() < 0.01) away.set(1, 0, 0);
    away.normalize();
    foe.pos.addScaledVector(away, 1.35); foe.goal.copy(foe.pos); foe.faceLock = G.gt + 0.45;
    const fwd = new THREE.Vector3(Math.sin(me.face || 0), 0, Math.cos(me.face || 0));
    if (G.partij && me.isHuman) { G.partij.burst = { vx: fwd.x * 1.05 / 0.28, vz: fwd.z * 1.05 / 0.28, until: G.gt + 0.28 }; me.faceLock = G.gt + 0.3; }
    else { me.pos.addScaledVector(fwd, 1.05); me.goal.copy(me.pos); me.faceLock = G.gt + 0.25; }
    if (G.partij) { setCarrier(me); partijGlueBall(me); }
  } else {
    addConf(-8);
    SND.play('miss', 0.7);
    popup('Bal kwijt', me.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), '#ff6b5b', 22, 0.9);
    if (G.partij) {
      setCarrier(foe);
      ball.pos.set(foe.pos.x, BALL_R, foe.pos.z + (foe.team === 0 ? 0.3 : -0.3));
      ball.vel.set(0, 0, 0); ball.lastToucher = foe.i;
      const back = new THREE.Vector3().subVectors(me.pos, foe.pos); back.y = 0;
      if (back.lengthSq() < 0.01) back.set(0, 0, me.team === 0 ? -1 : 1);
      back.normalize();
    }
  }
  if (G.partij) G.partij.lastDuel = G.gt;
  // drill event na een kort moment via duelTick
  if (!G.drill) { G.duel = null; }
}

function updateDuelCamera(dt) { return false; } // geen zoom meer
function drawDuelFX() { }


// ===================== v8: TIENEN VRIJ =====================
// Tienen met de v7-besturing: je loopt vrij, wisselt van speler, passt hoog/laag en maakt zelf af.
// Draait op de partij-engine: veldspelers = team 1 (vallen de garage aan), keeper = team 0 (AI).
// De camera staat aan de straatkant en kijkt naar de garage (P.flip).
// Regels blijven: 1 doel, eerst door de lucht (scoreklaar), kop/hak/omhaal meer punten, keeperwissel, billenbrand.

function tienenVrij() { return !!(G.partij && G.partij.tienen); }
function tienenKeeper() { return G.players[G.keeper] || null; }
function tienenField() { return G.players.filter(p => p.i !== G.keeper); }

function startTienenVrij(mode, humans) {
  stopDrill(); clearPlayers(); G.timers = []; G.pending = null; G.shot = null; G.finale = null; G.stats = { goals: 0, switches: 0 };
  G.saveStreak = 0; G.screen = 'play'; G.paused = false; G.drill = null; resetConf();
  G.duel = null; G.pausedDuel = false; hideSkillCue();
  setAwayGoal(false);
  G.mode = 'partij'; G.tienenMode = mode;
  const n = Math.max(G.settings.pc, humans.length);
  const me = selectedKid();
  // de AI-vulling: buurtkids, oudere spelers die nu kunnen, en volwassenen
  const others = KIDS.filter(k => k.id !== me.id && (!k.older || canPlay(k.id)));
  const cfgs = humans.map((h, k) => {
    const kid = k === 0 ? me : (others[(k - 1) % others.length] || me);
    const name = mode === 'alone' ? kid.name : 'Speler ' + (k + 1);
    const short = mode === 'alone' ? kid.short : name;
    const c = cfgFromKid(kid, { isHuman: k === 0, src: 'any', name, short }); c._hsrc = h.src; return c;
  });
  const used = new Set(cfgs.map(c => c.id));
  const ai = [...ADULTS.map(cfgFromAdult), ...others.filter(k => !used.has(k.id)).map(k => cfgFromKid(k))].sort(() => Math.random() - 0.5);
  if (Q.get('older')) { // test: oudere spelers als medespelers
    for (const id of Q.get('older').split(',')) { const k = kidById(id); if (k && canPlay(id) && !used.has(id)) { ai.push(cfgFromKid(k)); used.add(id); } }
  }
  if (Q.get('veld')) { // meetmodus: vaste veldspelers + vaste keeper (Kees)
    cfgs.length = 0;
    for (const id of Q.get('veld').split(',')) { const k = kidById(id); if (k) cfgs.push(cfgFromKid(k)); }
    cfgs.push(cfgFromAdult(ADULTS[0]));
  }
  while (cfgs.length < n) cfgs.push(ai.pop());
  cfgs.forEach((c, k) => {
    const p = makePlayer(k, c); p.kidId = c.id; p.special = c.special || null; p.team = 1; p.lastMan = false;
    p.me = k === 0; p.humanSrc = c._hsrc || null; G.players.push(p);
  });
  G.keeper = Q.get('veld') ? G.players.length - 1 : Q.get('fk') === 'me' ? 0 : Q.get('fk') === 'ai' ? Math.max(1, G.players.length - 1) : Math.floor(Math.random() * G.players.length);
  G.players[G.keeper].team = 0;
  G.partij = {
    tienen: true, flip: true, n, score: [0, 0], to: 99, pform: 'tienen', clockLeft: null,
    golden: false, carrier: null, lastDuel: 0, kickoffT: G.gt,
    charge: null, chargePass: null, loft: false, sprint: false, stamina: 1,
    joy: { x: 0, z: 0 }, combo: 0, lastPassTap: 0, oneTwo: null, receiveWin: null,
    noPickupUntil: 0, passBy: -1,
    vx: 0, vz: 0, burst: null, exhausted: false, humanLostAt: -9, pulseT: G.gt,
    bot: Q.has('tbot'), airPass: null, volley: null, goalLog: [], airLog: [], shotLog: [], grabLog: [], nextGrab: 0,
  };
  tienenEnsureControl();
  G.lastPlayCfg = { mode, humans };
  $('hud').classList.remove('hidden'); $('hud').classList.add('partij', 'tienenvrij'); show(null);
  ball.state = 'dead'; ball.scoreklaar = false; ball.held = null; ball.pos.set(0, BALL_R, 5); ball.vel.set(0, 0, 0);
  renderBoard(); renderConf();
  syncPartijPad();
  tienenHomes(); for (const p of G.players) { p.pos.copy(p.home); p.goal.copy(p.home); p.face = Math.PI; }
  G._camSnap = true;
  const k = tienenKeeper(), meP = G.players.find(p => p.me);
  banner(meP && meP.i === G.keeper ? `${meP.short} begint op doel` : `Jij bent ${meP ? meP.short : ''}!`,
    meP && meP.i === G.keeper ? 'De keeper is AI · jij speelt met de anderen' : `${k.short} begint op doel · eerst hoog overspelen!`, '#F2B64A', 2.2);
  SND.play('whistle');
  G.phase = 'throwing';
  later(1.6, tienenNewAttack);
  partijIntroShow();
}

// de keeper is altijd AI: zit de bediening op de keeper, ga dan naar een veldspeler (bij voorkeur 'jij')
function tienenEnsureControl() {
  const P = G.partij; if (!P) return;
  if (P.bot) { for (const p of G.players) { p.isHuman = false; p.src = null; } return; }
  const k = tienenKeeper();
  let hum = G.players.find(p => p.isHuman);
  if (hum && hum.i !== G.keeper) return;
  const field = tienenField();
  const nxt = field.find(p => p.me) || field.sort((a, b) => a.pos.distanceTo(ball.pos) - b.pos.distanceTo(ball.pos))[0];
  if (k) { k.isHuman = false; k.src = null; }
  if (nxt) { nxt.isHuman = true; nxt.src = 'any'; }
}

function tienenHomes() {
  const field = tienenField();
  const xs = field.length >= 3 ? [-3.0, 0, 3.0] : field.length === 2 ? [-2.2, 2.2] : [0];
  field.forEach((p, i) => { p.home.set(xs[i] ?? 0, 0, 7.4 + (i % 2) * 1.1); });
  const k = tienenKeeper(); if (k) k.home.set(0, 0, 0.6);
}

function tienenNewAttack() {
  const P = G.partij; if (!P || !P.tienen || G.screen !== 'play') return;
  G.phase = 'throwing'; G.pending = null; G.shot = null; P.carrier = null; P.charge = null; P.finish = null; P.chargePass = null;
  P.volley = null; P.airPass = null; ball.scoreklaar = false; G.duel = null; hideSkillCue();
  tienenHomes();
  for (const p of G.players) p.goal.copy(p.home);
  const k = tienenKeeper();
  ball.held = k; ball.state = 'held'; ball.vel.set(0, 0, 0);
  setAnim(k.char, 'throw', 0.7); k.faceLock = 0; k.face = 0;
  const fps = tienenField();
  let r = pick(fps);
  const hum = fps.find(p => p.isHuman);
  if (G.tienenMode === 'alone' && hum && Math.random() < 0.55) r = hum;
  syncPartijPad();
  later(0.75, () => {
    if (!tienenVrij() || G.phase !== 'throwing') return;
    const to = r.pos.clone(); to.y = 0.9;
    ball.held = null; ball.state = 'live';
    kickBall(k, to, 1.05); ball.lastToucher = k.i; SND.play('touch', 0.6);
    P.throwTo = r.i;
    later(0.98, () => {
      if (!tienenVrij() || G.phase !== 'throwing') return;
      G.phase = 'live'; P.kickoffT = G.gt - 2;
      partijGiveBall(r, true);
      partijGlueBall(r);
    });
  });
}

// lucht-pass: een hoge (KOP) pass tussen veldspelers die een ploegmaat aanneemt -> scoreklaar
function tienenOnPass(p, mate, loft, special) {
  const P = G.partij; if (!P || !P.tienen || p.i === G.keeper) return;
  if (loft || special) P.airPass = { by: p.i, gt: G.gt, human: !!p.isHuman, mate: mate ? mate.i : null };
  (P.airLog).push({ by: p.i, human: !!p.isHuman, loft: !!loft, special: !!special, mate: mate ? mate.i : null, ok: null, gt: +G.gt.toFixed(2) });
}
function tienenOnReceive(p, fromPass) {
  const P = G.partij; if (!P || !P.tienen) return;
  if (p.i === G.keeper) return;
  const ap = P.airPass, log = P.airLog[P.airLog.length - 1];
  if (ap && fromPass && p.team === 1 && p.i !== ap.by && G.gt - ap.gt < 2.6 && ball.pos.y > 0.3) {
    const wasKlaar = ball.scoreklaar;
    ball.scoreklaar = true; P.airPass = null;
    const W = tecScaleP(p, [0.18, 0.44]);
    P.volley = { by: p.i, t0: G.gt, until: G.gt + 1.7, pw: W };
    if (log && log.ok == null) log.ok = true;
    if (!wasKlaar) { popup('Scoreklaar!', p.pos.clone().add(new THREE.Vector3(0, 3.0, 0)), '#F2B64A', 30, 1.2); SND.play('perfect', 0.5); }
    if (p.isHuman) tienenVolleyHint(p);
    syncPartijPad();
  } else if (ap && log && log.ok == null && G.gt - ap.gt > 0.1) { log.ok = false; P.airPass = null; }
}
function tecScaleP(p, w) { const m = clamp(0.63 + st8(p, 'tec') * 0.006, 0.75, 1.25), c = (w[0] + w[1]) / 2, h = (w[1] - w[0]) / 2 * m; return [Math.max(0, c - h), c + h]; }
function tienenVolleyHint(p) {
  const tr = p.kidId ? tricksFor(p.kidId) : { kop: true, hak: true, omhaal: true };
  const touch = $('partijpad') && $('partijpad').classList.contains('touch');
  const parts = [];
  if (tr.kop) parts.push(touch ? '↑ kop' : '↑ kop'); if (tr.hak) parts.push('↓ hak'); if (tr.omhaal) parts.push('←→ omhaal');
  const txt = (touch ? 'Veeg: ' : '') + (parts.length ? parts.join(' · ') : (touch ? 'SCHOT!' : 'Spatie = schot!'));
  popup(txt, null, '#FFF1D6', 22, 1.5, [W / 2, H * 0.36]);
}
function tienenVolleyOpen(p) {
  const P = G.partij; return !!(P && P.volley && P.volley.by === p.i && G.gt < P.volley.until && ball.scoreklaar);
}
// afmaken uit de lucht (pijltje/veeg/rechterstick in het volley-venster)
function tienenFinish(p, dir) {
  const P = G.partij; if (!P) return false;
  const type = dir === 'UP' ? 'kop' : dir === 'DOWN' ? 'hak' : 'omhaal';
  const tr = p.kidId ? tricksFor(p.kidId) : { kop: true, hak: true, omhaal: true };
  if (!tr[type]) { popup(type + ': level ' + ({ kop: 2, hak: 3, omhaal: 4 }[type]), p.pos.clone().add(new THREE.Vector3(0, 1.7, 0)), '#FFF1D6', 17, 1.0); return true; }
  const dt = G.gt - P.volley.t0, w = P.volley.pw;
  const perfect = dt >= w[0] && dt <= w[1];
  P.volley = null;
  if (perfect) { popup('PERFECT', p.pos.clone().add(new THREE.Vector3(0, 2.1, 0)), '#F2B64A', 30, 0.9); SND.play('perfect', 0.6); }
  partijTryShot(p, type, 0.9, { perfect, volley: true });
  return true;
}

// AI met de bal in tienen
function tienenAiOnBall(p) {
  const P = G.partij;
  const mates = tienenField().filter(m => m !== p);
  p.goal.set(clamp(p.pos.x * 0.9, FIELD.xMin + 0.8, FIELD.xMax - 0.8), 0, clamp(p.pos.z - 1.4, 3.6, FIELD.zMax - 1.2));
  if (G.gt < (p._aiAt || 0)) return;
  p._aiAt = G.gt + rand(0.45, 0.9);
  const tr = p.kidId ? tricksFor(p.kidId) : { kop: true, hak: true, omhaal: true, special: false };
  if (ball.scoreklaar) {
    const v = P.volley && P.volley.by === p.i && G.gt < P.volley.until;
    const tec = st8(p, 'tec');
    G.aim.x = rand(-1.1, 1.1); G.aim.y = rand(0.4, 1.4); G.aim.touchSet = false;
    if (v) {
      const r = Math.random(); let type = 'schot';
      if (tr.special && p.special && p.special.kind === 'shot' && r < 0.18) type = 'special';
      else if (tr.omhaal && r < 0.12 + tec * 0.002) type = 'omhaal';
      else if (tr.hak && r < 0.3 + tec * 0.002) type = 'hak';
      else if (r < 0.75) type = 'kop';
      const perfect = Math.random() < 0.15 + tec * 0.004;
      P.volley = null;
      partijTryShot(p, type, 0.85, { perfect });
      return;
    }
    if (p.pos.z < 6.5 || Math.random() < 0.35) { partijTryShot(p, 'schot', 0.85, { perfect: Math.random() < st8(p, 'sch') * 0.004 }); return; }
    return;
  }
  // nog niet scoreklaar: hoog overspelen naar de beste ploegmaat
  if (!mates.length) return;
  const best = mates.slice().sort((a, b) => Math.abs(a.pos.distanceTo(p.pos) - 4.5) - Math.abs(b.pos.distanceTo(p.pos) - 4.5))[0];
  if (Math.random() < 0.8) partijDoPass(p, best, { loft: true, power: 0.6 + Math.random() * 0.2 });
}

// AI keeper: positie + uitkomen bij een dribbel in het vak
function tienenTick(dt) {
  const P = G.partij; if (!P || !P.tienen) return;
  const k = tienenKeeper(); if (!k) return;
  if (k.isHuman) tienenEnsureControl();
  const car = partijCarrier();
  if (G.phase === 'live' || G.phase === 'shot') {
    let gx = clamp(ball.pos.x * 0.32, -1.1, 1.1), gz = 0.55;
    if (G.phase === 'live' && car && car.team === 1 && car.pos.z < 3.0 && Math.abs(car.pos.x) < 2.8) { gx = car.pos.x * 0.8; gz = clamp(car.pos.z - 0.6, 0.45, 2.2); }
    else if (G.phase === 'live' && !car && ball.pos.z < 2.6 && ball.pos.y < 1.0 && Math.abs(ball.pos.x) < 3) { gx = ball.pos.x; gz = Math.max(0.4, ball.pos.z); }
    k.goal.set(gx, 0, gz); k.face = 0;
    if (G.phase === 'live' && car && car.team === 1 && car.pos.distanceTo(k.pos) < 0.95 && G.gt > P.nextGrab) {
      P.nextGrab = G.gt + 1.0;
      const shielded = car.isHuman && (P.shieldKb || P.shieldUi || P.shielding);
      const ch = clamp(0.42 * (1 + (st8(k, 'kra') - st8(car, 'kra')) * 0.012) * (shielded ? 0.35 : 1), 0.08, 0.8);
      const ok = Math.random() < ch;
      P.grabLog.push({ ok, shield: !!shielded, ch: +ch.toFixed(2) });
      if (ok) {
        setAnim(k.char, 'catch', 0.8); setCarrier(null); ball.held = k; ball.state = 'held'; ball.scoreklaar = false; G.phase = 'dead';
        banner('Keeper pakt hem!', 'De keeper gooit weer uit', '#ff9f43', 1.2); SND.play('save');
        later(1.2, tienenNewAttack);
      } else popup(shielded ? 'Afgeschermd!' : 'Langs de keeper!', car.pos.clone().add(new THREE.Vector3(0, 1.7, 0)), '#7CFC8A', 18, 0.7);
    }
  }
  if (P.volley && G.gt >= P.volley.until) { P.volley = null; syncPartijPad(); }
  // bal 'hoog' houden in het volley-venster (je neemt hem uit de lucht aan)
  if (P.volley && car && car.i === P.volley.by && G.gt < P.volley.until && G.phase === 'live') {
    ball.pos.y = 0.72 + 0.22 * Math.abs(Math.sin((G.gt - P.volley.t0) * 5));
  }
}

// keeper reageert op een schot (oude formule, met stats)
function tienenKeeperReact(p, type, tx, ty, perfect, fin) {
  const P = G.partij, k = tienenKeeper(); if (!k || !G.shot) return;
  const sh = G.shot; sh.sk = !!ball.scoreklaar; sh.tienen = true;
  ball.scoreklaar = false; P.volley = null;
  const dx = tx - k.pos.x;
  const onTarget = Math.abs(tx) < FIELD.goalHalfW && ty < FIELD.goalH && ty > -0.1;
  const tm = { schot: 1, kop: 0.9, hak: 0.85, omhaal: 0.7, special: 0.65 }[type] || 1;
  const qm = perfect ? 0.55 : fin === 'timed' ? 0.7 : 0.9;
  const schM = 1.35 - st8(p, 'sch') * 0.008; // schot 34 -> x1.08, 55 -> x0.91, 90 -> x0.63
  let pSave = D().keepMul * k.keep * (1 - clamp((Math.abs(dx) - 0.35) / 1.3, 0, 0.75)) * (ty > 1.5 ? 0.8 : 1) * tm * qm * schM;
  const dGoal = Math.hypot(p.pos.x, p.pos.z);
  pSave = Math.min(0.85, pSave * 1.5 * (p.isHuman ? 1.15 : 1) * (1 + Math.max(0, dGoal - 5) * 0.08));
  if (G.tienenMode === 'alone' && p.isHuman) pSave *= 0.9;
  const willSave = onTarget && sh.sk && Math.random() < pSave;
  P.shotLog.push({ by: p.i, id: p.kidId, human: !!p.isHuman, type, sk: sh.sk, onTarget, perfect: !!perfect, fin: fin || null, pSave: +pSave.toFixed(2), save: willSave, ovr: p.kidId ? overallOf(p.kidId) : null, goal: null });
  sh.logI = P.shotLog.length - 1;
  later(sh.T * rand(0.35, 0.6), () => {
    if (G.shot !== sh || sh.done) return;
    let dir = Math.abs(dx) < 0.55 ? 0 : Math.sign(dx);
    if (!willSave && Math.random() < 0.55) dir = dir === 0 ? pick([-1, 1]) : -dir;
    keeperDive(k, dir, willSave ? 1 : 0.6, ty);
  });
  if (willSave) later(sh.T - 0.03, () => { if (G.shot === sh && !sh.done) tienenSave(k, Math.abs(dx) < 0.6 && ty < 1.5 && !perfect); });
}

function tienenSave(k, isCatch) {
  const P = G.partij, sh = G.shot; if (!P || !sh) return;
  sh.done = true; sh.saved = isCatch ? 'catch' : 'parry'; G.phase = 'dead'; G.pending = null; setCarrier(null);
  if (sh.logI != null && P.shotLog[sh.logI]) P.shotLog[sh.logI].goal = isCatch ? 'gevangen' : 'gered';
  SND.play('save'); SND.play('oeh', 0.7);
  if (isCatch) { ball.held = k; ball.state = 'held'; setAnim(k.char, 'catch', 1.2); bubble(k, 'Hebbes!'); }
  else { ball.vel.set(rand(-1, 1) * 2 + Math.sign(ball.pos.x || 1) * 4, rand(3, 5), 3); bubble(k, pick(['Mooi niet!', 'Hier niet!', 'Pakken!'])); }
  G.saveStreak = (G.saveStreak || 0) + 1;
  const need = D().streak;
  if (isCatch) { banner('Gevangen!', `${sh.by.short} moet op doel`, '#ffd23f'); later(1.6, () => tienenSwap(sh.by)); }
  else if (G.saveStreak >= need) { banner('Redding!', `${G.saveStreak}x op rij! ${sh.by.short} moet op doel`, '#7CFC8A', 2.0); later(1.8, () => tienenSwap(sh.by)); }
  else { banner('Redding!', 'De keeper krijgt de bal', '#7CFC8A', 1.5); later(1.5, tienenNewAttack); }
}

function tienenSwap(newK) {
  const P = G.partij; if (!P || !P.tienen || G.screen !== 'play') return;
  if (Q.get('veld')) return tienenNewAttack(); // meetmodus: keeper blijft
  const old = tienenKeeper();
  if (!newK || newK.i === old.i) return tienenNewAttack();
  G.phase = 'switching'; ball.held = null; setCarrier(null);
  old.team = 1; newK.team = 0; G.keeper = newK.i; G.saveStreak = 0; G.stats.switches = (G.stats.switches || 0) + 1;
  tienenEnsureControl();
  renderBoard();
  banner('Wissel!', `${newK.short} gaat op doel`, '#fff', 1.4);
  SND.play('whistle', 0.6);
  syncPartijPad();
  later(1.4, tienenNewAttack);
}

const TIENEN_PTS = { schot: 1, kop: 2, hak: 2, omhaal: 3 };
function tienenGoal() {
  const P = G.partij; if (!P || G.phase === 'dead') return;
  const sh = G.shot, k = tienenKeeper();
  G.phase = 'dead'; G.pending = null; setCarrier(null); P.charge = null; hideSkillCue();
  if (sh) sh.done = true;
  const log = sh && sh.logI != null ? P.shotLog[sh.logI] : null;
  if (!sh || !sh.sk) {
    if (log) log.goal = 'telt niet';
    banner('Eerst door de lucht!', 'Telt niet · speel eerst hoog over', '#ff9f43', 1.8); SND.play('oeh', 0.6);
    later(1.6, tienenNewAttack); return;
  }
  if (sh.bounced) {
    if (log) log.goal = 'stuit';
    banner('Stuiterbal!', `Eerst gestuiterd · ${sh.by.short} moet op doel`, '#ff9f43', 1.8);
    later(1.7, () => tienenSwap(sh.by)); return;
  }
  let pts = TIENEN_PTS[sh.type] || 1;
  if (sh.type === 'omhaal' && sh.q === 'perfect') pts = 5;
  if (sh.type === 'special') { const sp = sh.by.special || {}; pts = (sp.pts || 4) + (sh.q === 'perfect' ? 1 : 0); }
  k.points = Math.max(0, k.points - pts); G.stats.goals++; G.saveStreak = 0;
  if (log) log.goal = pts;
  P.goalLog.push({ by: sh.by.i, type: sh.type, pts, perfect: sh.q === 'perfect', ovr: sh.by.kidId ? overallOf(sh.by.kidId) : null });
  const lab = { schot: 'GOAL!', kop: 'KOPBAL!', hak: 'HAKJE!', omhaal: 'OMHAAL!', special: (sh.by.special && sh.by.special.label || 'SPECIAL') + '!' }[sh.type] || 'GOAL!';
  banner(lab, `${k.short} −${pts} → ${k.points}`, '#ffd23f', 1.8);
  SND.play('juich'); slowmo(0.42, 0.7);
  if (sh.by.isHuman || sh.by.me) { addConf(10 + pts * 2); grantXp(6 + pts * 4, 'goal'); }
  if (sh.by.lines) bubble(sh.by, pick(sh.by.lines));
  renderBoard();
  if (Q.get('veld') && k.points <= 0) k.points = 10;
  if (k.points <= 0) later(2.0, () => tienenEnd(k));
  else later(1.8, tienenNewAttack);
}

function tienenOut() {
  const P = G.partij; if (!P || G.phase === 'dead') return;
  G.phase = 'dead'; G.pending = null; setCarrier(null); P.charge = null; hideSkillCue();
  const last = G.players[ball.lastToucher];
  const sh = G.shot; if (sh && sh.logI != null && P.shotLog[sh.logI] && P.shotLog[sh.logI].goal == null) P.shotLog[sh.logI].goal = 'mis';
  if (last && last.i !== G.keeper) { banner('Uit!', `${last.short} moet op doel`, '#ff9f43', 1.5); later(1.5, () => tienenSwap(last)); }
  else { banner('Uit!', 'De keeper gooit weer uit', '#ff9f43', 1.2); later(1.2, tienenNewAttack); }
}

// 0 punten: terug naar de oude flow voor de billenbrand (met timing)
function tienenEnd(loser) {
  const P = G.partij; if (!P) return;
  G._lastTienen = { goalLog: P.goalLog, shotLog: P.shotLog, airLog: P.airLog, grabLog: P.grabLog, switches: (P.switchLog || []).length };
  for (const p of G.players) { p.isHuman = !!p.humanSrc; p.src = p.humanSrc || null; p.team = 0; }
  G.mode = G.tienenMode || 'alone'; G.partij = null; G.phase = 'finale';
  $('hud').classList.remove('partij', 'tienenvrij');
  syncPartijPad(false); partijRingHide();
  if ($('stamwrap')) $('stamwrap').classList.add('hidden');
  if ($('pcharge')) $('pcharge').classList.add('hidden');
  ball.held = null; ball.state = 'dead';
  startFinale(loser);
}


// ---------- Partijtje 3v3 / 4v4: vrij lopen, afpakken & behouden ----------
G.partijN = 3;
const CAM_BOX = { xMin: -5.15, xMax: 5.15, yMin: 5.15, yMax: 12.8, zMin: 1.75, zMax: 13.85 };
const _camRay = new THREE.Raycaster();
const _fadedOcc = new Set();

function openPartij() {
  if (!partijUnlocked()) { banner('Nog niet!', 'Speel meer potjes of train naar level 4', '#ffd23f', 1.6); return; }
  G.screen = 'partijsetup'; show('partijsetup');
}
function startPartij(n, opt) {
  n = n || G.partijN || 3; opt = opt || {};
  stopDrill(); clearPlayers(); G.timers = []; G.pending = null; G.shot = null; G.finale = null; G.stats = { goals: 0, switches: 0 };
  G.mode = 'partij'; G.screen = 'play'; G.paused = false; G.drill = null; G.keeper = -1; resetConf();
  G.duel = null; G.pausedDuel = false; hideSkillCue();
  setAwayGoal(true);
  const teamN = n;
  const me = selectedKid();
  const pool = KIDS.filter(k => k.id !== me.id);
  const mates = pool.slice(0, teamN - 1);
  const foes = [...ADULTS, ...pool.filter(k => !mates.includes(k))].slice(0, teamN);
  const cfgs = [cfgFromKid(me, { isHuman: true, src: 'any' })];
  mates.forEach(k => cfgs.push(cfgFromKid(k)));
  foes.forEach(a => cfgs.push(a.npc ? cfgFromAdult(a) : cfgFromKid(a)));
  cfgs.forEach((c, i) => {
    const p = makePlayer(i, c); p.kidId = c.id; p.special = c.special || null; p.team = i < teamN ? 0 : 1; G.players.push(p);
  });
  // laatste van elk team is last man / keeper-achtig
  G.players.filter(p => p.team === 0).at(-1).lastMan = true;
  G.players.filter(p => p.team === 1).at(-1).lastMan = true;
  const pform = opt.pform || Q.get('pform') || G.settings.pform || 'to3';
  const timed = pform === 'time2';
  G.partij = {
    n: teamN, score: [0, 0],
    to: timed ? 99 : +(opt.to || Q.get('to') || 3),
    pform, clockLeft: timed ? +(opt.clock || Q.get('clock') || 120) : null,
    golden: false, carrier: null, lastDuel: 0, kickoffT: 0,
    charge: null, chargePass: null, loft: false, sprint: false, stamina: 1,
    joy: { x: 0, z: 0 }, combo: 0, lastPassTap: 0, oneTwo: null, receiveWin: null,
    noPickupUntil: 0, passBy: -1,
    vx: 0, vz: 0, burst: null, exhausted: false, humanLostAt: -9, pulseT: G.gt,
  };
  G.lastPlayCfg = { mode: 'partij', n: teamN, humans: [{ src: 'any' }] };
  $('hud').classList.remove('hidden'); $('hud').classList.add('partij'); show(null);
  ball.state = 'dead'; ball.scoreklaar = false; ball.held = null;
  updatePscore(); renderConf();
  syncPartijPad();
  partijKickoff(0);
  partijIntroShow();
}
function partijHomes() {
  const P = G.partij, n = P.n;
  const xs = n === 4 ? [-3.2, -1.0, 1.0, 3.2] : [-2.6, 0, 2.6];
  const t0 = G.players.filter(p => p.team === 0), t1 = G.players.filter(p => p.team === 1);
  t0.forEach((p, i) => { p.home.set(xs[i] || (i - 1) * 2, 0, p.lastMan ? 2.4 : 3.4 + (i % 2) * 0.8); p.goal.copy(p.home); });
  t1.forEach((p, i) => { p.home.set(xs[i] || (i - 1) * 2, 0, FIELD.zMax - (p.lastMan ? 2.4 : 3.4 + (i % 2) * 0.8)); p.goal.copy(p.home); });
}
function partijKickoff(byTeam) {
  const P = G.partij; if (!P) return;
  G.phase = 'live'; G.pending = null; G.shot = null; P.carrier = null; P.kickoffT = G.gt; P.charge = null; P.finish = null; P.chargePass = null;
  hideSkillCue(); G.duel = null;
  partijHomes();
  for (const p of G.players) { p.pos.copy(p.home); p.goal.copy(p.home); p.faceLock = 0; p.face = p.team === 0 ? 0 : Math.PI; }
  ball.held = null; ball.state = 'live'; ball.scoreklaar = false; ball.bounces = 0;
  const hum = G.players.find(p => p.isHuman) || G.players[0];
  const start = byTeam ? (G.players.find(p => p.team === 1) || G.players[P.n]) : hum;
  const dir = start.team === 0 ? 1 : -1;
  start.face = dir > 0 ? 0 : Math.PI;
  setCarrier(start);
  partijGlueBall(start);
  G._camSnap = true;
  banner('Partijtje!', (byTeam ? 'Zij' : 'Jij') + ' trapt af', '#ffd23f', 1.4);
  SND.play('whistle');
  updatePscore();
  syncPartijPad();
}

function partijCarrier() {
  const P = G.partij; if (!P) return null;
  if (P.carrier != null && G.players[P.carrier]) return G.players[P.carrier];
  return null;
}
function setCarrier(p) {
  const P = G.partij; if (!P) return;
  const prev = P.carrier != null ? G.players[P.carrier] : null;
  if (prev && prev.isHuman && (!p || p.i !== prev.i)) (P.lossLog || (P.lossLog = [])).push({ to: p ? (p.team === prev.team ? 'mate' : 'foe') : 'los', shield: !!P.shielding, why: P._why || '', gt: +G.gt.toFixed(2) });
  P._why = '';
  P.carrier = p ? p.i : null;
  syncPartijPad();
}
function partijGlueBall(p) {
  if (!p) return;
  const fwd = new THREE.Vector3(Math.sin(p.face || 0), 0, Math.cos(p.face || 0));
  const ahead = (G.partij && G.partij.sprint) ? 0.52 : 0.42;
  ball.pos.set(p.pos.x + fwd.x * ahead, BALL_R, p.pos.z + fwd.z * ahead);
  ball.vel.set(fwd.x * 0.2, 0, fwd.z * 0.2); ball.state = 'live'; ball.lastToucher = p.i;
}

function partijGoal(team, prev) {
  const P = G.partij; if (!P || G.phase === 'dead') return;
  P.score[team]++; G.phase = 'dead'; G.pending = null; P.carrier = null; P.charge = null;
  hideSkillCue(); G.duel = null;
  updatePscore(); renderConf();
  const me = team === 0;
  banner(me ? 'GOAL!' : 'Tegengoal', P.score[0] + ' – ' + P.score[1], me ? '#ffd23f' : '#ff6b5b', 1.8);
  SND.play(me ? 'juich' : 'oeh');
  if (me) { addConf(16); grantXp(20, 'goal'); } else addConf(-8);
  slowmo(0.42, 0.7);
  if (P.score[team] >= P.to) later(1.15, partijEnd);
  else later(1.15, () => partijKickoff(1 - team));
  syncPartijPad();
}

function partijEnd() {
  const P = G.partij; if (!P) return;
  G.phase = 'done'; G.screen = 'result';
  const win = P.score[0] > P.score[1];
  $('resTitle').textContent = win ? 'Gewonnen!' : P.score[0] === P.score[1] ? 'Gelijk' : 'Verloren';
  $('resList').innerHTML = `<li>Jullie <span>${P.score[0]}</span></li><li>Zij <span>${P.score[1]}</span></li>`;
  recordMatch(humanKidId(), win ? 30 : 10);
  grantXp(win ? 0 : 0, 'partij');
  show('result'); setAwayGoal(false);
  $('hud').classList.remove('partij');
  $('pscore').classList.add('hidden');
  syncPartijPad(false);
  hideSkillCue();
  if ($('stamwrap')) $('stamwrap').classList.add('hidden');
  if ($('pcharge')) $('pcharge').classList.add('hidden');
}

function partijOut() {
  const P = G.partij; if (!P) return;
  G.phase = 'dead'; G.pending = null; P.carrier = null; P.charge = null;
  hideSkillCue(); G.duel = null;
  banner('Uit!', 'Kick-off', '#ff9f43', 1.2);
  later(0.9, () => partijKickoff(0));
}

function partijAfterDuel(me, foe, role, won) {
  // legacy hook: skill resolve doet dit zelf
  if (won) setCarrier(me); else setCarrier(foe);
}

function partijBounds() {
  const P = G.partij; if (!P || G.phase === 'dead' || G.phase === 'done') return true;
  const WALL = FIELD.xMax + 0.35;
  if (Math.abs(ball.pos.x) > WALL && ball.pos.y < 1.3 && !ball.held) {
    // stoeprand / geparkeerde auto: de bal kaatst terug (straat-1-2)
    const sg = Math.sign(ball.pos.x);
    if (ball.vel.x * sg > 0) {
      ball.pos.x = sg * WALL;
      ball.vel.x = -ball.vel.x * 0.66; ball.vel.z *= 0.88; ball.vel.y = Math.abs(ball.vel.y) * 0.35;
      SND.play('touch', 0.6);
      const P = G.partij;
      if (P) {
        P.wall = { gt: G.gt, by: ball.lastToucher, team: (G.players[ball.lastToucher] || {}).team };
        (P.wallLog || (P.wallLog = [])).push({ by: ball.lastToucher, gt: +G.gt.toFixed(2), back: null });
      }
    }
  }
  if (P.tienen) { // v8 tienen: 1 doel (garage), achter/zij uit
    if (ball.held) return false;
    if (ball.pos.z < BALL_R && Math.abs(ball.pos.x) < FIELD.goalHalfW && ball.pos.y < FIELD.goalH) { tienenGoal(); return true; }
    if (ball.pos.z < -0.45 || ball.pos.z > FIELD.zMax + 0.4 || ball.pos.x < FIELD.xMin - 0.9 || ball.pos.x > FIELD.xMax + 0.9) { tienenOut(); return true; }
    return false;
  }
  if (ball.pos.x < FIELD.xMin - 0.9 || ball.pos.x > FIELD.xMax + 0.9) { partijOut(); return true; }
  if (ball.pos.z > FIELD.zMax && Math.abs(ball.pos.x) < FIELD.goalHalfW && ball.pos.y < FIELD.goalH) { partijGoal(0); return true; }
  if (ball.pos.z > FIELD.zMax + 0.4) { partijOut(); return true; }
  if (ball.pos.z < BALL_R && Math.abs(ball.pos.x) < FIELD.goalHalfW && ball.pos.y < FIELD.goalH) { partijGoal(1); return true; }
  if (ball.pos.z < -0.45) { partijOut(); return true; }
  return false;
}


function partijAtk(team) { return team === 0 ? 1 : -1; }
function partijOwnZ(team) { return team === 0 ? 2.15 : FIELD.zMax - 2.15; }
function partijPlayNice(msg, col, conf, p) {
  popup(msg, (p ? p.pos : ball.pos).clone().add(new THREE.Vector3(0, 1.55, 0)), col || '#7CFC8A', 22, 0.9);
  if (conf) addConf(conf);
  const P = G.partij; if (P && conf && conf > 0) P.combo = (P.combo || 0) + 1;
  SND.play('good', 0.45);
}
function partijClusterInfo() {
  const pls = G.players, b = ball;
  if (!pls.length) return { near3: 0, avgMate: 0, minMate: 0, clumps2: 0 };
  const near3 = pls.filter(p => p.pos.distanceTo(b.pos) < 3).length;
  let md = 0, n = 0, minM = 99, clumps = 0;
  for (const t of [0, 1]) {
    const tm = pls.filter(p => p.team === t);
    for (let i = 0; i < tm.length; i++) for (let j = i + 1; j < tm.length; j++) {
      const d = tm[i].pos.distanceTo(tm[j].pos); md += d; n++; minM = Math.min(minM, d);
      if (d < 2) clumps++;
    }
  }
  return { near3, avgMate: n ? md / n : 0, minMate: minM === 99 ? 0 : minM, clumps2: clumps };
}

function partijAssignRoles() {
  const car = partijCarrier();
  if (G.partij && G.partij.tienen) {
    const fs = G.players.filter(p => p.i !== G.keeper);
    const near = fs.slice().sort((a, b) => a.pos.distanceTo(ball.pos) - b.pos.distanceTo(ball.pos))[0];
    for (const p of G.players) p.role = p.i === G.keeper ? 'keeper' : (car && car.i === p.i) ? 'onball' : (!car && p === near) ? 'press' : 'offer';
    return;
  }
  for (const team of [0, 1]) {
    const tm = G.players.filter(p => p.team === team);
    const last = tm.find(p => p.lastMan) || tm[tm.length - 1];
    const others = tm.filter(p => p !== last);
    const has = car && car.team === team;
    if (!has) {
      const sorted = others.slice().sort((a, b) => a.pos.distanceTo(ball.pos) - b.pos.distanceTo(ball.pos));
      const press = sorted[0], cover = sorted[1];
      for (const p of tm) {
        if (p === last) p.role = 'last';
        else if (p === press) p.role = 'press';
        else if (p === cover) p.role = 'cover';
        else p.role = 'offer';
      }
      if (!press && last) last.role = 'press'; // 1v1 fallback
    } else {
      for (const p of tm) {
        if (p === last) p.role = 'last';
        else if (car && p.i === car.i) p.role = 'onball';
        else p.role = 'offer';
      }
    }
  }
}
function partijRoleTarget(p) {
  const atk = partijAtk(p.team), car = partijCarrier();
  const bx = ball.pos.x, bz = ball.pos.z;
  const ownZ = partijOwnZ(p.team);
  if (p.role === 'keeper') return { x: clamp(bx * 0.32, -1.1, 1.1), z: 0.55 };
  if (p.role === 'offer' && G.partij && G.partij.tienen) {
    // tienen: in een boog voor de goal, klaar voor een hoge bal
    const offs = G.players.filter(x => x.role === 'offer' && x.i !== G.keeper);
    const idx = Math.max(0, offs.indexOf(p)), ref = car ? car.pos : ball.pos;
    const side = ref.x > 0 ? -1 : 1;
    const x = clamp(side * (2.2 + idx * 1.4) * (idx % 2 ? -1 : 1) + ref.x * 0.2, FIELD.xMin + 0.8, FIELD.xMax - 0.8);
    return { x, z: clamp(4.2 + idx * 1.6 + Math.sin(G.gt * 0.7 + p.i) * 0.6, 3.4, 10.5) };
  }
  if (p.role === 'last') {
    let z = ownZ;
    if (p.team === 0 && bz < 4.8) z = clamp(bz - 1.0, 0.9, 3.1);
    if (p.team === 1 && bz > FIELD.zMax - 4.8) z = clamp(bz + 1.0, FIELD.zMax - 3.1, FIELD.zMax - 0.9);
    return { x: clamp(bx * 0.38, FIELD.xMin + 0.7, FIELD.xMax - 0.7), z };
  }
  if (p.role === 'press') {
    const tgt = (car && car.team !== p.team) ? car.pos : ball.pos;
    const gs = p.team === 0 ? -1 : 1; // goal-side
    const P0 = G.partij;
    // losse bal: er gewoon heen (anders blijft hij liggen); drager: goal-side afstand houden, na een tackle meer
    const lunge = P0 && P0.lunge && P0.lunge.by === p.i && G.gt < P0.lunge.until;
    const gap = !(car && car.team !== p.team) ? 0 : (P0 && G.gt < (P0.nextTackle || 0)) ? 2.4 : lunge ? 0.3 : 1.5;
    return { x: clamp(tgt.x, FIELD.xMin + 0.5, FIELD.xMax - 0.5), z: clamp(tgt.z + gs * gap, 0.8, FIELD.zMax - 0.8) };
  }
  if (p.role === 'cover') {
    const gs = p.team === 0 ? -1 : 1;
    return { x: clamp(bx * 0.55, FIELD.xMin + 0.7, FIELD.xMax - 0.7), z: clamp(bz + gs * 4.3, 1.4, FIELD.zMax - 1.4) };
  }
  // offer: width + ahead, staggered
  const offers = G.players.filter(x => x.team === p.team && x.role === 'offer');
  const idx = Math.max(0, offers.indexOf(p));
  const ref = (car && car.team === p.team) ? car.pos : ball.pos;
  const side = (idx % 2 === 0 ? -1 : 1) * (2.7 + (idx >= 2 ? 0.7 : 0));
  const ahead = (car && car.team === p.team) ? atk * (3.5 - (idx >= 2 ? 1.4 : 0)) : atk * 0.4;
  return { x: clamp(ref.x + side, FIELD.xMin + 0.6, FIELD.xMax - 0.6), z: clamp(ref.z + ahead, 1.3, FIELD.zMax - 1.3) };
}
function partijSeparate() {
  const prio = { last: 0, cover: 1, offer: 2, press: 3, onball: 4 };
  const pls = G.players;
  for (const team of [0, 1]) {
    const tm = pls.filter(p => p.team === team);
    for (let i = 0; i < tm.length; i++) for (let j = i + 1; j < tm.length; j++) {
      const a = tm[i], b = tm[j];
      const dx = a.goal.x - b.goal.x, dz = a.goal.z - b.goal.z, d = Math.hypot(dx, dz);
      if (d < 3.35) {
        const ux = d < 0.05 ? 1 : dx / d, uz = d < 0.05 ? 0 : dz / d;
        const push = (3.35 - Math.max(d, 0.05)) * 0.55;
        let low = (prio[a.role] || 2) <= (prio[b.role] || 2) ? b : a;
        if (low.isHuman) low = low === a ? b : a; // de bestuurde speler wordt nooit door de AI-opstelling weggeduwd
        if (low.isHuman) continue;
        const sign = low === a ? 1 : -1;
        low.goal.x = clamp(low.goal.x + ux * push * sign, FIELD.xMin + 0.5, FIELD.xMax - 0.5);
        low.goal.z = clamp(low.goal.z + uz * push * sign, 0.7, FIELD.zMax - 0.7);
      }
      const px = a.pos.x - b.pos.x, pz = a.pos.z - b.pos.z, pd = Math.hypot(px, pz);
      if (pd > 0.01 && pd < 3.05 && !a.isHuman && !b.isHuman) {
        const mid = (3.05 - pd) * 0.35, ux = px / pd, uz = pz / pd;
        a.pos.x = clamp(a.pos.x + ux * mid, FIELD.xMin + 0.4, FIELD.xMax - 0.4);
        a.pos.z = clamp(a.pos.z + uz * mid, 0.55, FIELD.zMax - 0.55);
        b.pos.x = clamp(b.pos.x - ux * mid, FIELD.xMin + 0.4, FIELD.xMax - 0.4);
        b.pos.z = clamp(b.pos.z - uz * mid, 0.55, FIELD.zMax - 0.55);
        a.goal.copy(a.pos); b.goal.copy(b.pos);
      } else if (pd > 0.01 && pd < 3.05) {
        const ai = a.isHuman ? b : a;
        if (!ai.isHuman) {
          const mid = (3.05 - pd) * 0.5, ux = (ai === a ? 1 : -1) * px / pd, uz = (ai === a ? 1 : -1) * pz / pd;
          ai.pos.x = clamp(ai.pos.x + ux * mid, FIELD.xMin + 0.4, FIELD.xMax - 0.4);
          ai.pos.z = clamp(ai.pos.z + uz * mid, 0.55, FIELD.zMax - 0.55);
        }
      }
    }
  }
  // opponents may mark, but must not stand inside each other
  for (let i = 0; i < pls.length; i++) for (let j = i + 1; j < pls.length; j++) {
    const a = pls[i], b = pls[j];
    if (a.team === b.team) continue;
    const px = a.pos.x - b.pos.x, pz = a.pos.z - b.pos.z, pd = Math.hypot(px, pz);
    if (pd < 0.01 || pd >= 1.65) continue;
    const mid = (1.65 - pd) * 0.45, ux = px / pd, uz = pz / pd;
    const pushA = a.isHuman ? 0 : (a.role === 'press' || a.role === 'onball' ? 0.25 : 1);
    const pushB = b.isHuman ? 0 : (b.role === 'press' || b.role === 'onball' ? 0.25 : 1);
    if (pushA) {
      a.pos.x = clamp(a.pos.x + ux * mid * pushA, FIELD.xMin + 0.4, FIELD.xMax - 0.4);
      a.pos.z = clamp(a.pos.z + uz * mid * pushA, 0.55, FIELD.zMax - 0.55);
    }
    if (pushB) {
      b.pos.x = clamp(b.pos.x - ux * mid * pushB, FIELD.xMin + 0.4, FIELD.xMax - 0.4);
      b.pos.z = clamp(b.pos.z - uz * mid * pushB, 0.55, FIELD.zMax - 0.55);
    }
  }
}
function partijTickClock(dt) {
  const P = G.partij; if (!P || P.golden || P.clockLeft == null) return;
  if (G.phase === 'dead' || G.phase === 'done') return;
  P.clockLeft = Math.max(0, P.clockLeft - dt);
  if (Math.floor(P.clockLeft) !== P._clShown) { P._clShown = Math.floor(P.clockLeft); updatePscore(); }
  if (P.clockLeft <= 0) {
    if (P.score[0] !== P.score[1]) { G.phase = 'dead'; later(0.4, partijEnd); }
    else {
      P.golden = true; P.to = Math.max(P.score[0], P.score[1]) + 1; P.clockLeft = null;
      banner('Golden goal!', 'Wie nu scoort, wint', '#F2B64A', 1.6);
      updatePscore();
    }
  }
}

function partijThink(dt) {
  const P = G.partij; if (!P) return;
  if (partijBounds()) return;
  if (G.phase === 'done') return;
  if (P.tienen) tienenTick(dt);
  partijTickClock(dt);
  if (G.phase === 'dead') return;

  // one-two return
  if (P.oneTwo && G.gt >= P.oneTwo.tReturn) {
    const ot = P.oneTwo; P.oneTwo = null;
    const rec = ot.to, pas = ot.from;
    if (rec && pas && partijCarrier() && partijCarrier().i === rec.i) {
      partijDoPass(rec, pas, { oneTwoReturn: true, power: 0.7 });
    }
  }

  if (G.phase === 'shot') {
    // last man mag nog uitschuiven en blokken
    for (const p of G.players) {
      if (!p.lastMan || p.isHuman) continue;
      p.role = 'last';
      const t = partijRoleTarget(p); p.goal.set(t.x, 0, t.z);
      if (ball.pos.distanceTo(p.pos) < 1.15 && ball.pos.y < 1.6 && ball.lastToucher !== p.i) {
        const toward = (p.team === 0 && ball.vel.z < -1) || (p.team === 1 && ball.vel.z > 1);
        if (toward && Math.random() < 0.45) {
          ball.vel.z *= -0.35; ball.vel.x += (Math.random() - 0.5) * 3; ball.vel.y *= 0.4;
          ball.lastToucher = p.i; setAnim(p.char, 'kick', 0.35); SND.play('touch', 0.7);
          popup('Redding!', p.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), '#F2B64A', 22, 0.8);
        }
      }
    }
    return;
  }
  if (G.phase !== 'live') return;

  partijAssignRoles();

  let closest = G.players[0], best = 99;
  for (const p of G.players) {
    const d = p.pos.distanceTo(ball.pos);
    if (d < best) { best = d; closest = p; }
  }
  let car = partijCarrier();
  if (!car && best < 1.15 && ball.pos.y < 0.85) {
    const tb = P.trickBall && G.gt < P.trickBall.until && closest.team !== P.trickBall.team;
    const skip = tb || (P.noPickupUntil && G.gt < P.noPickupUntil && closest.i === P.passBy && !(P.wall && G.gt - P.wall.gt < 2.4));
    if (tb) {
      const own = G.players.filter(x => x.team === P.trickBall.team).sort((a, b) => a.pos.distanceTo(ball.pos) - b.pos.distanceTo(ball.pos))[0];
      if (own && own.pos.distanceTo(ball.pos) < 1.2) { partijGiveBall(own, false); car = own; }
    } else if (skip) {
      const next = G.players.filter(x => x !== closest).sort((a, b) => a.pos.distanceTo(ball.pos) - b.pos.distanceTo(ball.pos))[0];
      if (next && next.pos.distanceTo(ball.pos) < 1.2) { partijGiveBall(next, true); car = next; }
    } else { partijGiveBall(closest, false); car = closest; }
  }
  if (car && car.pos.distanceTo(ball.pos) > 2.3 && ball.pos.y < 0.7) { setCarrier(null); car = null; }

  const nowCar = partijCarrier();
  if (!P.tienen && nowCar && nowCar.isHuman && !G.duel && G.gt - (P.lastDuel || 0) > 3.2 && G.gt - (P.kickoffT || 0) > 1.0) {
    const foe = G.players.filter(p => p.team !== nowCar.team && p.role === 'press').sort((a, b) => a.pos.distanceTo(nowCar.pos) - b.pos.distanceTo(nowCar.pos))[0]
      || G.players.filter(p => p.team !== nowCar.team).sort((a, b) => a.pos.distanceTo(nowCar.pos) - b.pos.distanceTo(nowCar.pos))[0];
    if (foe && foe.pos.distanceTo(nowCar.pos) < 1.35) { P.lastDuel = G.gt; offerSkill(nowCar, foe, 'atk'); }
  }

  if (!P.tienen) partijAutoSwitch(nowCar);
  // insteek: de drukzetter stapt af en toe in (zo heeft afschermen zin)
  if (nowCar && G.gt > (P.nextLunge || 0) && G.gt - (P.kickoffT || 0) > 1.6) {
    const pr = G.players.find(q => q.team !== nowCar.team && q.role === 'press' && !q.isHuman && G.gt >= (q.stunUntil || 0));
    if (pr && pr.pos.distanceTo(nowCar.pos) < 2.4) {
      const shy = nowCar.isHuman && P.shielding ? 1.6 : 1; // tegen een afschermer minder vaak
      P.lunge = { by: pr.i, until: G.gt + 0.6 }; P.nextLunge = G.gt + rand(1.6, 3.0) * shy;
    }
  }
  if (nowCar && ball.pos.y < 0.75 && G.gt - (P.kickoffT || 0) > 0.9 && G.gt > (P.nextTackle || 0)) {
    const skillOpen = G.duel && G.duel.phase === 'offer' && G.duel.me === nowCar;
    if (!skillOpen) {
      const presser = G.players.find(p => p.team !== nowCar.team && p.role === 'press' && !p.isHuman);
      if (presser && presser.pos.distanceTo(nowCar.pos) < 0.95 && G.gt > (presser.stunUntil || 0)) {
        P.nextTackle = G.gt + 0.85;
        const shielded = nowCar.isHuman && P.shielding;
        // v8: kracht van beide spelers telt mee
        const kraF = clamp(1 + (st8(presser, 'kra') - st8(nowCar, 'kra')) * 0.012, 0.45, 1.6);
        const pr = (nowCar.isHuman ? (shielded ? 0.1 : 0.32) : (P.jockey === nowCar.i ? 0.5 : 0.5)) * kraF;
        if (Math.random() < pr) partijDoTackle(presser, nowCar);
        else if (shielded && Math.random() < 0.5) popup('Afgeschermd', nowCar.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), '#7CFC8A', 16, 0.6);
      }
    }
  }

  const car3 = partijCarrier();
  for (const p of G.players) {
    if (p.isHuman) continue;
    if (G.gt < (p.stunUntil || 0)) { p.goal.copy(p.pos); continue; }
    if (G.gt - (P.kickoffT || 0) < 1.4 && !(car3 && car3.i === p.i)) { p.goal.copy(p.home); continue; } // vaste opstelling bij de aftrap
    if (G.gt < (p._wallRun || 0) && !car3) { p.goal.set(ball.pos.x, 0, ball.pos.z); continue; }
    const t = partijRoleTarget(p);
    p.goal.set(t.x, 0, t.z);
    if (P.tienen && p.role === 'onball' && car3 && car3.i === p.i) { tienenAiOnBall(p); continue; }
    if (P.tienen && p._catchAt && G.gt < p._catchAt.until && !car3) { p.goal.set(p._catchAt.x, 0, p._catchAt.z); continue; }
    if (p.role === 'onball' && car3 && car3.i === p.i) {
      const atk = partijAtk(p.team);
      const blocker = G.players.filter(m => m.team !== p.team && m.role === 'press')[0];
      let x = t.x;
      if (blocker && blocker.pos.distanceTo(p.pos) < 2.0) x += Math.sign(p.pos.x - blocker.pos.x || 1) * 1.1;
      p.goal.set(clamp(x, FIELD.xMin + 0.5, FIELD.xMax - 0.5), 0, clamp(p.pos.z + atk * 2.0, 1.2, FIELD.zMax - 1.2));
      if (G.gt > (p._aiAt || 0)) {
        p._aiAt = G.gt + rand(0.35, 0.7);
        const distG = Math.abs((p.team === 0 ? FIELD.zMax : 0.15) - p.pos.z);
        const marked = blocker && blocker.pos.distanceTo(p.pos) < 1.4;
        const offers = G.players.filter(m => m.team === p.team && m.role === 'offer');
        if (distG < 6.5 && (!marked || distG < 3.8) && Math.random() < 0.75) {
          G.aim.x = rand(-0.7, 0.7); G.aim.y = rand(0.5, 1.3); G.aim.touchSet = false;
          partijTryShot(p, 'schot', 0.8);
        } else if (blocker && blocker.pos.distanceTo(p.pos) < 2.2 && Math.abs(p.pos.x) > 2.6 && Math.random() < 0.25) {
          // muurtje via de stoeprand
          const wd = new THREE.Vector3(Math.sign(p.pos.x), 0, atk * 1.1).normalize();
          partijDoPass(p, null, { dir: wd, power: 0.55, wall: true });
          p.goal.set(clamp(p.pos.x - Math.sign(p.pos.x) * 0.3, FIELD.xMin + 0.5, FIELD.xMax - 0.5), 0, clamp(p.pos.z + atk * 2.6, 1.2, FIELD.zMax - 1.2));
          p._wallRun = G.gt + 1.4;
        } else if (offers.length) {
          offers.sort((a, b) => (p.team === 0 ? b.pos.z - a.pos.z : a.pos.z - b.pos.z));
          partijDoPass(p, offers[0], { power: 0.7 });
        }
      }
    }
  }
  partijSeparate();
  for (const p of G.players) {
    p.goal.x = clamp(p.goal.x, FIELD.xMin + 0.4, FIELD.xMax - 0.4);
    p.goal.z = clamp(p.goal.z, P.tienen && p.i === G.keeper ? 0.35 : 0.6, FIELD.zMax - 0.6);
  }
}

function partijGiveBall(p, fromPass) {
  const prevT = ball.lastToucher;
  if (G.partij && G.partij.tienen && p.i === G.keeper) { // keeper pakt een losse bal: opnieuw uitgooien
    setCarrier(null); ball.held = p; ball.state = 'held'; ball.scoreklaar = false; G.phase = 'dead';
    popup('Keeper!', p.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), '#FFF1D6', 20, 0.8);
    later(0.9, tienenNewAttack); return;
  }
  setCarrier(p);
  ball.lastToucher = p.i;
  const P0 = G.partij;
  if (P0 && P0.wall && G.gt - P0.wall.gt < 2.4) {
    const w = P0.wall; P0.wall = null;
    const log = P0.wallLog && P0.wallLog[P0.wallLog.length - 1];
    if (p.i === w.by) { partijPlayNice('Muurtje!', '#F2B64A', 6, p); if (log) log.back = 'self'; }
    else if (p.team === w.team) { partijPlayNice('Via de stoep!', '#7CFC8A', 4, p); if (log) log.back = 'mate'; }
    else if (log) log.back = 'foe';
  }
  if (P0 && P0.lastPass && P0.lastPass.exact && p.team === P0.lastPass.team && p.i !== P0.lastPass.by && G.gt - P0.lastPass.gt < 2.5) {
    partijPlayNice('Precies!', '#F2B64A', 4, p); P0.lastPass.exact = false;
  }
  if (P0 && P0.tienen) tienenOnReceive(p, fromPass);
  // slim wisselen: jouw pass komt aan bij een ploegmaat -> jij wordt de ontvanger (tienen: elke bal naar een ploegmaat)
  const hum = partijHuman();
  if (P0 && hum && !p.isHuman && p.team === hum.team && (prevT === hum.i || (P0.tienen && fromPass)) && G.settings.asw !== 'zelf' && !(P0.oneTwo && P0.oneTwo.to === p)) {
    partijSwitch({ type: 'AUTO', src: 'auto-pass' }, p);
  }
  if (fromPass && p.isHuman) {
    const P = G.partij;
    P.receiveWin = { t0: G.gt, until: G.gt + (partijHand() ? 0.4 : 0.6) };
  }
}

function partijDoTackle(t, car) {
  const P = G.partij; if (!P || !t || !car) return false;
  P._why = 'tackle';
  const back = new THREE.Vector3().subVectors(car.pos, t.pos); back.y = 0;
  if (back.lengthSq() < 0.01) back.set(0, 0, car.team === 0 ? -1 : 1);
  back.normalize();
  car.pos.addScaledVector(back, 0.7); car.goal.copy(car.pos);
  setCarrier(t);
  P.lastDuel = G.gt;
  ball.lastToucher = t.i;
  partijGlueBall(t);
  setAnim(t.char, 'kick', 0.35);
  SND.play('touch', 0.7);
  return true;
}

function partijAimDir(p) {
  const mv = partijMoveVec();
  if (Math.hypot(mv.x, mv.z) > 0.12) return new THREE.Vector3(mv.x, 0, mv.z).normalize();
  return new THREE.Vector3(Math.sin(p.face || 0), 0, Math.cos(p.face || 0));
}

function partijDoPass(p, mate, opt) {
  const P = G.partij; if (!p || !P) return;
  opt = opt || {};
  const dir = opt.dir || partijAimDir(p);
  const power = opt.power == null ? 0.65 : clamp(opt.power, 0.25, 1.15);
  const loft = !!(opt.loft);
  const mates = G.players.filter(m => m.team === p.team && m !== p);
  const hand = p.isHuman && partijHand() && !opt.oneTwoReturn;
  if (!mate && hand && !opt.oneTwo) {
    // handmatig: precies waar de stick wijst; alleen een ploegmaat die echt in de lijn staat telt als ontvanger
    for (const m of mates) {
      const d = new THREE.Vector3().subVectors(m.pos, p.pos); d.y = 0; const dist = d.length(); d.normalize();
      if (d.dot(dir) > 0.96 && dist < 4.2 + power * 10) { mate = m; break; }
    }
    opt.exact = true;
  } else if (!mate) {
    let best = null, sc = -9;
    for (const m of mates) {
      const d = new THREE.Vector3().subVectors(m.pos, p.pos); d.y = 0;
      const dist = Math.max(0.3, d.length()); d.multiplyScalar(1 / dist);
      const dot = d.dot(dir);
      const want = 3.2 + power * 9;
      const score = dot * 2.4 - Math.abs(dist - want) * 0.1;
      if (dot > 0.28 && score > sc) { sc = score; best = m; }
    }
    mate = best;
  }
  const passLen = 4.2 + power * 10;
  let target;
  let through = !!opt.through;
  if (mate) {
    const toMate = new THREE.Vector3().subVectors(mate.pos, p.pos); toMate.y = 0;
    const dist = toMate.length(); toMate.normalize();
    const lead = mate.pos.clone();
    const run = new THREE.Vector3().subVectors(mate.goal, mate.pos); run.y = 0;
    if (run.lengthSq() > 0.2) lead.addScaledVector(run.normalize(), 1.2 + power * 1.4);
    else lead.addScaledVector(new THREE.Vector3(0, 0, partijAtk(p.team)), 0.7 + power);
    const along = dir.clone().multiplyScalar(Math.min(dist + 1.6, passLen));
    const aimed = p.pos.clone().add(along);
    // assist: meer lock als je goed in de kegel mikt, anders de ruimte
    const assist = clamp((toMate.dot(dir) - 0.25) / 0.7, 0, 0.75);
    if (toMate.dot(dir) < 0.45 && dir.dot(new THREE.Vector3(0, 0, partijAtk(p.team))) > 0.45) through = true;
    const blend = opt.exact ? 0 : (through ? 0.25 : (0.25 + assist * 0.5));
    target = aimed.lerp(lead, blend);
  } else {
    through = true;
    target = p.pos.clone().add(dir.clone().multiplyScalar(passLen));
  }
  // v8 tienen: hoge bal naar een ploegmaat -> die loopt naar het landingspunt (een mens krijgt hem op zijn plek)
  if (P.tienen && loft && mate) {
    if (mate.isHuman) target = mate.pos.clone().lerp(target, 0.25);
    else { const tg = target.clone(); tg.y = 0; const mp = mate.pos.clone(); mp.y = 0; const dd = tg.distanceTo(mp); target = dd > 1.0 ? mp.lerp(tg, 1.0 / dd) : tg; }
    target.y = 0; mate._catchAt = { x: target.x, z: target.z, until: G.gt + 2.2 };
  }
  // muurtje: geen ploegmaat in die richting en je mikt op de stoeprand/auto's -> de bal mag tot aan de rand
  let wall = !!opt.wall;
  if (!mate && !loft && Math.abs(dir.x) > 0.42) {
    const side = dir.x > 0 ? FIELD.xMax : FIELD.xMin;
    const tWall = (side - p.pos.x) / dir.x;
    if (tWall > 0 && tWall < passLen + 1) wall = true;
  }
  target.y = loft ? (1.35 + power * 0.7) : (0.35 + power * 0.15);
  target.x = wall ? clamp(target.x, FIELD.xMin - 1.4, FIELD.xMax + 1.4) : clamp(target.x, FIELD.xMin + 0.3, FIELD.xMax - 0.3);
  if (wall) through = false;
  target.z = clamp(target.z, 0.5, FIELD.zMax - 0.4);
  const spd = (loft ? 8 : 11) + power * (loft ? 5 : 9);
  const T = clamp(ball.pos.distanceTo(target) / spd, 0.28, 1.35);
  setAnim(p.char, loft ? 'header' : 'pass', 0.4); SND.play('kick', 0.6);
  p.face = Math.atan2(dir.x, dir.z); p.faceLock = G.gt + 0.25;
  kickBall(p, target, T);
  setCarrier(null);
  P.noPickupUntil = G.gt + 0.5; P.passBy = p.i;
  if (mate) {
    later(T * 0.92, () => {
      if (P.tienen && loft && P.airLog.length) P.airLog[P.airLog.length - 1].cb = G.phase;
      if (!G.partij || G.phase !== 'live') return;
      const hd = Math.hypot(ball.pos.x - mate.pos.x, ball.pos.z - mate.pos.z);
      if (P.tienen && loft && P.airLog.length) { const L = P.airLog[P.airLog.length - 1]; L.hd = +hd.toFixed(2); L.y = +ball.pos.y.toFixed(2); L.ph = G.phase; }
      if ((loft ? hd < 1.3 : ball.pos.distanceTo(mate.pos) < 1.6) && ball.pos.y < (loft ? 2.3 : 1.2)) partijGiveBall(mate, true);
    });
  }
  if (opt.oneTwo && mate) {
    P.oneTwo = { from: p, to: mate, tReturn: G.gt + T + 0.45 };
    // passer loopt door
    p.goal.set(clamp(p.pos.x + dir.x * 3.2, FIELD.xMin + 0.5, FIELD.xMax - 0.5), 0, clamp(p.pos.z + dir.z * 3.2, 1.2, FIELD.zMax - 1.2));
    partijPlayNice('1-2!', '#F2B64A', 6, p);
  } else if (through) partijPlayNice('Dieptebal!', '#F2B64A', 5, p);
  else if (power > 0.45 && mate && !opt.oneTwoReturn) partijPlayNice('Mooie pass!', '#7CFC8A', 4, p);
  if (opt.oneTwoReturn) partijPlayNice('1-2!', '#F2B64A', 4, p);
  P.lastPass = { by: p.i, team: p.team, gt: G.gt, wall, exact: !!opt.exact, mate: mate ? mate.i : null, T };
  if (P.tienen) tienenOnPass(p, mate, loft, false);
  (P.passLog || (P.passLog = [])).push({ by: p.i, human: !!p.isHuman, wall, exact: !!opt.exact, gt: +G.gt.toFixed(2) });
  if (G.duel && G.duel.phase === 'offer') dismissSkill('pass');
  syncPartijPad();
}

function partijTryShot(p, type, power, opt) {
  opt = opt || {};
  const goalZ = p.team === 0 ? FIELD.zMax + 0.05 : -0.05;
  const dir = partijAimDir(p);
  const hand = p.isHuman && partijHand();
  let tx = (G.aim.touchSet ? clamp(G.aim.x, -1.05, 1.05) : (hand ? clamp(dir.x * 1.9, -2.3, 2.3) : clamp(dir.x * 1.35 + p.pos.x * 0.08, -1.15, 1.15)));
  let ty = G.aim.touchSet ? G.aim.y : (0.4 + (power || 0.7) * 0.8);
  // v8 tienen: afronding uit de lucht met 'hulp' en zonder stickrichting -> de hoek weg van de keeper
  if (opt.volley && !hand && !G.aim.touchSet && partijMoveVec().m < 0.15) { const kp = G.players[G.keeper]; tx = (kp && kp.pos.x > 0 ? -1 : 1) * 0.85; ty = type === 'kop' ? 1.2 : type === 'omhaal' ? 1.0 : 0.6; }
  const fin = opt.finish || null;
  if (p.isHuman && !G.aim.touchSet) {
    // mens: een beetje spreiding; perfect/timed = strakker, te vroeg = slordig, te laat = hoog
    let noise = (opt.perfect ? 0.14 : 0.32) * (hand ? 1 : 0.75) * (1.55 - st8(p, 'sch') * 0.01); // v8: schot 50 -> x1.05, 90 -> x0.65
    if (fin === 'timed') noise *= 0.25;
    if (fin === 'vroeg') noise += 0.55;
    tx += (Math.random() - 0.5) * 2 * noise; ty += (Math.random() - 0.5) * noise;
    if (fin === 'laat') ty += 0.6 + Math.random() * 0.7;
    if (fin === 'timed') ty = clamp(ty, 0.35, 1.7);
    ty = Math.max(0.15, ty);
  }
  if (!p.isHuman && G.partij && G.partij.tienen) { const nz = 1.3 - st8(p, 'sch') * 0.0095; tx += (Math.random() - 0.5) * 2 * nz; ty = Math.max(0.15, ty + (Math.random() - 0.5) * nz); }
  if (type === 'kop') ball.pos.y = Math.max(ball.pos.y, 1.5 * (p.look ? p.look.height : 1));
  const target = new THREE.Vector3(tx, ty, goalZ);
  const S = type === 'special' && p.special ? p.special : (SHOTS[type] || SHOTS.schot);
  const pow = power == null ? 1 : clamp(power, 0.4, 1.15);
  const perfect = !!opt.perfect;
  const spd = (S.speed || 16) * (0.65 + 0.4 * pow) * (0.84 + st8(p, 'sch') * 0.003) * (perfect ? (hand ? 1.14 : 1.08) : 1)
    * (fin === 'timed' ? (hand ? 1.14 : 1.08) : fin === 'vroeg' ? 0.85 : 1);
  const T = clamp(ball.pos.distanceTo(target) / spd, 0.26, 1.4);
  if (p.isHuman && G.partij) G.partij.lastShot = { tx: +tx.toFixed(2), ty: +ty.toFixed(2), spd: +spd.toFixed(1), fin, perfect, onTarget: Math.abs(tx) < FIELD.goalHalfW - 0.1 && ty < FIELD.goalH - 0.05 && ty > 0.1 };
  setAnim(p.char, S.anim || 'kick', 0.5);
  SND.play('kickHard');
  kickBall(p, target, T);
  setCarrier(null);
  G.phase = 'shot';
  G.shot = { by: p, type: type || 'schot', q: perfect ? 'perfect' : 'goed', T, t0: G.gt, cross: { x: tx, y: ty }, scoreklaar: true, crossed: false, bounced: false, saved: null, done: false, partij: true };
  later(T + 0.6, () => { if (G.phase === 'shot') G.phase = 'live'; });
  if (G.partij && G.partij.tienen) {
    if (type === 'omhaal') { slowmo(0.3, 0.9); SND.play('whoosh'); popup('OMHAAL!', ball.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), '#ffd23f', 36, 1.1); }
    if (type === 'special' && p.special) { popup((p.special.name || 'SPECIAL') + '!', ball.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), '#F2B64A', 34, 1.2); if (p.special.slow) slowmo(p.special.slow, 0.95); }
    tienenKeeperReact(p, type, tx, ty, perfect, fin);
  }
  if (fin === 'timed') { partijPlayNice('Timed!', '#F2B64A', hand ? 9 : 6, p); SND.play('perfect', 0.6); }
  else if (fin === 'vroeg') { popup('Te vroeg', p.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), '#ff6b5b', 26, 0.9); addConf(-2); }
  else if (fin === 'laat') { popup('Te laat', p.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), '#ff6b5b', 26, 0.9); addConf(-2); }
  if (perfect) partijPlayNice('Perfect schot', '#F2B64A', hand ? 13 : 10, p);
  else if (pow > 0.7 && !fin) partijPlayNice('Schot!', '#FFF1D6', 2, p);
  if (G.duel && G.duel.phase === 'offer') dismissSkill('shot');
}

function partijHuman() { return G.players.find(x => x.isHuman); }

// ---- sturen (v6): één bron tegelijk, radiale dode zone, pitch-gebonden richting ----
// Scherm-assen: x = rechts, y = omhoog. De camera kijkt vanaf de garage naar +z, dus
// scherm-omhoog = +z (naar het doel) en scherm-rechts = -x. Niet meer afhankelijk van de camera-lag.
const STICK_DZ = 0.22;
const TRICK_TAP = 0.22;
function partijKbMove() {
  const P = G.partij, now = realNow();
  const ar = c => isKeyHeld(c) && (!P || !P.arrowDown || P.arrowDown[c] == null || now - P.arrowDown[c] > TRICK_TAP);
  const l = isKeyHeld('KeyA') || ar('ArrowLeft'), r = isKeyHeld('KeyD') || ar('ArrowRight');
  const u = isKeyHeld('KeyW') || ar('ArrowUp'), d = isKeyHeld('KeyS') || ar('ArrowDown');
  return { x: (r ? 1 : 0) - (l ? 1 : 0), z: (d ? 1 : 0) - (u ? 1 : 0) };
}
function partijPadIndex() {
  const src = (partijHuman() || {}).src;
  return (src && String(src).startsWith('pad')) ? (+src.slice(3) || 0) : 0;
}
function partijRawInput() {
  const kb = partijKbMove();
  let best = { x: 0, y: 0, m: 0 };
  const km = Math.hypot(kb.x, kb.z);
  if (km > 0) { best = { x: kb.x / km, y: -kb.z / km, m: 1 }; if (G.partij && !G.partij.kbUsed) { G.partij.kbUsed = true; syncPartijPad(); } }
  const src = (partijHuman() || {}).src;
  let pi = 0;
  if (src && String(src).startsWith('pad')) pi = +src.slice(3) || 0;
  const pad = (typeof pollPadMove === 'function') ? pollPadMove(pi) : { x: 0, y: 0 };
  const pm = Math.hypot(pad.x || 0, pad.y || 0);
  if (pm > STICK_DZ) {
    const m = Math.min(1, (pm - STICK_DZ) / (1 - STICK_DZ));
    if (m > best.m || best.m === 0) best = { x: pad.x / pm, y: -pad.y / pm, m };
  }
  const P = G.partij;
  if (P && P.joy) {
    const jm = Math.hypot(P.joy.x || 0, P.joy.z || 0);
    if (jm > 0.01 && jm >= best.m) best = { x: P.joy.x / jm, y: P.joy.z / jm, m: Math.min(1, jm) };
  }
  return best;
}
function partijMoveVec() {
  const r = partijRawInput();
  if (r.m <= 0) return { x: 0, z: 0, m: 0 };
  if (G.partij && G.partij.flip) return { x: r.x, z: -r.y, m: r.m };
  return { x: -r.x, z: r.y, m: r.m };
}

// v8: stat-helper (1-99)
function st8(p, k) { return p && p.r ? p.r[k] : 55; }
function partijUpdateStam(dt) {
  const P = G.partij; if (!P) return;
  const conMul = 1.42 - st8(partijHuman(), 'con') * 0.008; // conditie 38 -> x1.12, 86 -> x0.73
  P.conMul = conMul;
  if (P.sprint && P.stamina > 0) P.stamina = Math.max(0, P.stamina - dt / 2.15 * conMul);
  else P.stamina = Math.min(1, P.stamina + dt / 1.45);
  if (P.stamina <= 0.01) { P.exhausted = true; P.sprint = false; }
  else if (P.exhausted && P.stamina >= 0.32) P.exhausted = false;
  const w = $('stamwrap'), f = $('stamfill');
  if (w && G.mode === 'partij' && G.screen === 'play') {
    w.classList.remove('hidden'); w.classList.toggle('low', P.stamina < 0.28 || !!P.exhausted);
    if (f) f.style.width = (P.stamina * 100) + '%';
  } else if (w) w.classList.add('hidden');
}
function partijChargeBar() {
  let el = $('pcharge');
  if (!el) {
    el = document.createElement('div'); el.id = 'pcharge'; el.innerHTML = '<span class="sweet"></span><i></i>';
    ($('hud') || document.body).appendChild(el);
  }
  const P = G.partij;
  const ch = P && (P.chargePass || P.charge || P.finish);
  const p = partijHuman();
  if (!ch || !p) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  // onder de speler (FIFA-stijl), niet onderin het scherm
  const sc = screenOf(p.pos.clone().add(new THREE.Vector3(0, -0.05, 0)));
  if (sc) { el.style.left = clamp(sc.x, 70, innerWidth - 70) + 'px'; el.style.top = clamp(sc.y + 14, 60, innerHeight - 40) + 'px'; el.style.bottom = 'auto'; }
  const sw = el.querySelector('.sweet'), i = el.querySelector('i');
  el.classList.toggle('finish', !!P.finish);
  el.classList.toggle('pass', !!P.chargePass && !P.finish);
  if (P.finish) {
    const f = P.finish, t = realNow() - f.t0;
    if (i) i.style.width = (clamp(t / f.dur, 0, 1) * 100) + '%';
    if (sw) { sw.style.display = 'block'; sw.style.left = (f.lo / f.dur * 100) + '%'; sw.style.width = ((f.hi - f.lo) / f.dur * 100) + '%'; }
    el.classList.toggle('open', t >= f.lo && t <= f.hi && f.tap == null);
    return;
  }
  el.classList.remove('open');
  const dur = P.charge ? 1.05 : 0.95;
  const k = clamp((realNow() - ch.t0) / dur, 0, 1);
  if (i) i.style.width = (k * 100) + '%';
  if (sw) {
    sw.style.display = P.charge ? 'block' : 'none';
    const w = partijPerfectWin(); sw.style.left = (w[0] * 100) + '%'; sw.style.width = ((w[1] - w[0]) * 100) + '%';
  }
}
function partijHand() { return G.settings.aim === 'hand'; }
// v8: techniek schaalt de vensters rond het midden (tec 34 -> x0.84, 60 -> x1.0, 90 -> x1.18)
function tecScale(w) { const m = clamp(0.63 + st8(partijHuman(), 'tec') * 0.006, 0.75, 1.25), c = (w[0] + w[1]) / 2, h = (w[1] - w[0]) / 2 * m; return [Math.max(0.02, c - h), Math.min(0.98, c + h)]; }
function partijPerfectWin() { return tecScale(partijHand() ? [0.6, 0.74] : [0.5, 0.82]); }
function partijFinishWin() { return tecScale(partijHand() ? [0.21, 0.30] : [0.16, 0.33]); }

const WALK_ACC = 34, WALK_DEC = 50;
function partijHumanMove(dt) {
  const P = G.partij; if (!P || G.phase === 'dead' || G.phase === 'done') { partijRingUpdate(null); return; }
  const p = partijHuman(); if (!p) return;
  const has = !!(partijCarrier() && partijCarrier().i === p.i);
  if (realNow() - (P._syncAt || 0) > 0.4) { P._syncAt = realNow(); syncPartijPad(); }
  if (P.introUntil && realNow() > P.introUntil) { P.introUntil = 0; partijIntroHide(); }
  if (P._hadBall && !has) P.humanLostAt = G.gt;
  P._hadBall = has;
  if (G.gt < (p.stunUntil || 0)) { p.goal.copy(p.pos); P.vx = P.vz = 0; p.moveRun = 0; partijUpdateStam(dt); partijChargeBar(); partijRingUpdate(null); return; }
  const wantSprint = (typeof pollKeyboardSprint === 'function' && pollKeyboardSprint())
    || (typeof pollPadSprint === 'function' && pollPadSprint())
    || (P.sprintTouch | 0);
  // afschermen (met bal) / jockeyen (zonder bal): L, LT/L2 of de knop 'scherm'
  const shieldOn = !!(P.shieldKb || P.shieldUi || (typeof pollPadShield === 'function' && pollPadShield(partijPadIndex())));
  const carNow = partijCarrier();
  P.shielding = shieldOn && has;
  const jt = (shieldOn && !has && carNow && carNow.team !== p.team && carNow.pos.distanceTo(p.pos) < 4.5) ? carNow : null;
  if (jt && jt.pos.distanceTo(p.pos) < 2.6) { P.jockeyT = (P.jockeyT || 0) + dt; jt.slowUntil = G.gt + 0.15; }
  else if (!jt) P.jockeyT = 0;
  P.jockey = jt ? jt.i : null;
  if (P.shielding) P.shieldT = (P.shieldT || 0) + dt; else P.shieldT = 0;
  P.sprint = !!(wantSprint && !shieldOn && P.stamina > 0.05 && !P.exhausted);
  partijUpdateStam(dt);
  const inp = partijMoveVec();
  const slowF = P.shielding ? 0.55 : (jt ? 0.68 : 1) * 1;
  const finF = P.finish ? 0.45 : 1;
  const base = (p.speed || 4.6) * (P.sprint ? 1.48 : 1) * (has ? (P.sprint ? 0.9 : 0.84) : 1) * slowF * finF;
  // analoog: zacht duwen = rustig lopen (balcontrole), vol duwen = vol tempo
  const f = inp.m > 0 ? 0.5 + 0.5 * clamp((inp.m - 0.1) / 0.75, 0, 1) : 0;
  const tx = inp.x * f * base, tz = inp.z * f * base;
  let vx = P.vx || 0, vz = P.vz || 0;
  const dx = tx - vx, dz = tz - vz, dl = Math.hypot(dx, dz);
  const accel = (Math.hypot(tx, tz) > Math.hypot(vx, vz) - 0.01 ? WALK_ACC : WALK_DEC) * dt;
  if (dl > accel) { vx += dx / dl * accel; vz += dz / dl * accel; } else { vx = tx; vz = tz; }
  P.vx = vx; P.vz = vz;
  let bx = 0, bz = 0;
  if (P.burst && G.gt < P.burst.until) { bx = P.burst.vx; bz = P.burst.vz; } else P.burst = null;
  p.pos.x = clamp(p.pos.x + (vx + bx) * dt, FIELD.xMin + 0.35, FIELD.xMax - 0.35);
  p.pos.z = clamp(p.pos.z + (vz + bz) * dt, 0.55, FIELD.zMax - 0.55);
  p.goal.copy(p.pos);
  const sp = Math.hypot(vx, vz);
  p.moveRun = clamp(sp / 3.2, 0, 1);
  if (sp > 0.5) {
    const tf = Math.atan2(vx, vz);
    let da = tf - (p.face || 0); while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    p.face = (p.face || 0) + da * Math.min(1, dt * 16);
    p.faceLock = G.gt + 0.2;
  }
  // jockey: blik op de balbezitter, zijwaarts schuifelen
  if (jt) { const a = Math.atan2(jt.pos.x - p.pos.x, jt.pos.z - p.pos.z); p.face = a; p.faceLock = G.gt + 0.15; }
  let shieldFoe = null;
  if (P.shielding) {
    shieldFoe = G.players.filter(q => q.team !== p.team).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
    if (shieldFoe && shieldFoe.pos.distanceTo(p.pos) > 2.8) shieldFoe = null;
  }
  if (has && ball.pos.y < 0.55 && G.phase === 'live' && shieldFoe) {
    // lichaam tussen bal en tegenstander: bal aan de verre kant, dicht aan de voet
    const away = new THREE.Vector3().subVectors(p.pos, shieldFoe.pos); away.y = 0;
    if (away.lengthSq() < 0.01) away.set(0, 0, -partijAtk(p.team)); away.normalize();
    P.dribA = Math.atan2(away.x, away.z);
    const want = p.pos.clone().addScaledVector(away, 0.3); want.y = BALL_R;
    ball.pos.lerp(want, clamp(dt * 14, 0, 1)); ball.vel.set(vx * 0.25, 0, vz * 0.25);
    ball.state = 'live'; ball.lastToucher = p.i;
  } else if (has && ball.pos.y < 0.55 && G.phase === 'live') {
    // bal volgt de loop-richting met een korte vertraging (geen schiet-om-je-heen)
    const tf = Math.atan2(Math.sin(p.face || 0), Math.cos(p.face || 0));
    let cur = P.dribA == null ? tf : P.dribA;
    let da = tf - cur; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    cur += da * Math.min(1, dt * 9); P.dribA = cur;
    const fwd = new THREE.Vector3(Math.sin(cur), 0, Math.cos(cur));
    const tight = P.receiveWin && G.gt < P.receiveWin.until;
    const ahead = (P.sprint ? 0.72 : (tight ? 0.28 : (inp.m > 0 && inp.m < 0.55 ? 0.3 : 0.36))) * (1.25 - st8(p, 'tec') * 0.004); // v8: balcontrole
    const want = p.pos.clone().addScaledVector(fwd, ahead); want.y = BALL_R;
    ball.pos.lerp(want, clamp(dt * (tight ? 14 : 10), 0, 1));
    ball.vel.set(vx * 0.25, 0, vz * 0.25);
    ball.state = 'live'; ball.lastToucher = p.i;
  } else P.dribA = null;
  if (P.finish) {
    if (!has || G.phase !== 'live') P.finish = null;
    else if (realNow() - P.finish.t0 >= P.finish.dur) partijFinishShot();
  }
  if (P.charge && realNow() - P.charge.t0 > 1.15) partijReleaseShot();
  if (P.chargePass && realNow() - P.chargePass.t0 > 1.05) partijReleasePass();
  partijChargeBar();
  partijRingUpdate(inp.m > 0 ? Math.atan2(inp.x, inp.z) : null, inp.m);
}

// ---- ring + pijl onder de actieve speler ----
function partijRingEnsure() {
  if (G._ring) return G._ring;
  const g = new THREE.Group();
  const mat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, depthTest: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.86, 44).rotateX(-Math.PI / 2), mat(0xF2B64A, 0.95));
  const inner = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.64, 44).rotateX(-Math.PI / 2), mat(0x1E2A44, 0.55));
  const arrow = new THREE.Group();
  const tri = new THREE.Mesh(new THREE.CircleGeometry(0.5, 3).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), mat(0xFFD36B, 1));
  tri.position.z = 1.75;
  const triOut = new THREE.Mesh(new THREE.CircleGeometry(0.62, 3).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), mat(0x1E2A44, 0.8));
  triOut.position.z = 1.69;
  arrow.add(triOut, tri);
  g.add(inner, ring, arrow);
  for (const m of [ring, inner, triOut]) m.renderOrder = 9;
  tri.renderOrder = 10;
  g.position.y = 0.05; g.visible = false;
  scene.add(g);
  G._ring = { g, ring, inner, arrow, tri, triOut };
  return G._ring;
}
function partijRingHide() { if (G._ring) G._ring.g.visible = false; partijIntroHide(); }
function partijIntroHide() { const el = $('pintro'); if (el) el.classList.add('hidden'); }
function partijIntroShow() {
  const el = $('pintro'), P = G.partij; if (!el || !P) return;
  const pad = $('partijpad');
  const touch = pad && pad.classList.contains('touch');
  const typ = G.lastSrcType;
  const row = (k, t) => `<div class="pir"><span class="pik">${k}</span><span class="pit">${t}</span></div>`;
  let html;
  if (touch) {
    html = '<h3>Zo speel je</h3>' + row('👍 links', 'duim links = lopen')
      + row('👉 rechts', '<b>veeg</b> in het vak = trucje')
      + row('🟠 SCHOT', 'loslaten in het <b>groen</b>, dan nog een <b>tik</b>!') + row('🟢 PASS', 'tik, of vasthouden = harder')
      + row('🔷 SCHERM', 'vasthouden: bal afschermen / jockeyen');
  } else if (typ === 'pad') {
    html = '<h3>Zo speel je</h3>' + row('linkerstick', 'lopen') + row('rechterstick', 'trucje (tik een kant op)')
      + row('B', 'schot: loslaten in het groen, dan nog een <b>tik</b>') + row('R / L', 'pass · <b>Y</b> hoog')
      + row('LT', 'scherm / jockey') + row('RT', 'sprint · <b>A</b> wissel');
  } else {
    html = '<h3>Zo speel je</h3>' + row('W A S D', 'lopen (pijltjes vasthouden mag ook)') + row('← ↑ → ↓', '<b>tik</b> = trucje')
      + row('Spatie', 'schot: loslaten in het groen, dan nog een <b>tik</b>') + row('J / K', 'pass / hoog · dubbel-J = 1-2')
      + row('L', 'scherm (met bal) / jockey (zonder)') + row('Shift · Tab', 'sprint · wissel');
  }
  if (P.tienen) {
    if (touch) html = '<h3>Tienen</h3>' + row('🟣 HOOG', 'speel <b>hoog</b> over: bal gloeit = scoreklaar') + row('👉 veeg', 'na een hoge bal: <b>↑</b> kop · <b>↓</b> hak · <b>←→</b> omhaal')
      + row('🟠 SCHOT', 'loslaten in het groen, dan <b>tik</b>') + row('👍 links', 'lopen · 🔄 = wissel');
    else if (typ === 'pad') html = '<h3>Tienen</h3>' + row('Y', 'hoog overspelen: bal gloeit = scoreklaar') + row('R-stick', 'na een hoge bal: ↑ kop · ↓ hak · ←→ omhaal')
      + row('B', 'schot, dan nog een tik') + row('A', 'wissel van speler');
    else html = '<h3>Tienen</h3>' + row('K', 'hoog overspelen: bal gloeit = <b>scoreklaar</b>') + row('↑ ↓ ← →', 'na een hoge bal: <b>kop · hak · omhaal</b>')
      + row('Spatie', 'schot: loslaten in het groen, dan <b>tik</b>') + row('WASD · Tab', 'lopen · wissel van speler');
  }
  const sw = P.tienen ? (G.settings.asw === 'zelf' ? 'Wisselen doe je zelf (Tab).' : 'Je wisselt vanzelf naar wie de bal krijgt.') : G.settings.asw === 'zelf' ? 'Wisselen doe je zelf.' : 'Verdedigen: je wisselt vanzelf naar de beste speler.';
  el.innerHTML = html + '<div class="pif">Gouden ring = jij. ' + sw + '</div>';
  el.classList.remove('hidden');
  P.introUntil = realNow() + ((G.gamesPlayed || 0) < 3 ? 10 : 5);
}
function partijRingUpdate(ang, m) {
  const R = partijRingEnsure();
  const p = (G.mode === 'partij' && G.screen === 'play') ? partijHuman() : null;
  if (!p) { R.g.visible = false; return; }
  R.g.visible = true;
  R.g.position.set(p.pos.x, 0.05, p.pos.z);
  const P = G.partij;
  const pulse = P && P.pulseT != null ? clamp(1 - (G.gt - P.pulseT) / 0.7, 0, 1) : 0;
  const s = 1 + pulse * 0.9;
  R.ring.scale.set(s, 1, s); R.inner.scale.set(s, 1, s);
  const shieldCol = P && (P.shielding || P.jockey != null);
  R.ring.material.color.setHex(shieldCol ? 0x5BC0EB : 0xF2B64A);
  R.ring.material.opacity = 0.75 + 0.2 * Math.sin(G.gt * 5) * (1 - pulse) + pulse * 0.2;
  if (ang != null) { R.arrow.visible = true; R.arrow.rotation.y = ang; R.arrow.scale.setScalar(0.85 + 0.25 * (m || 1)); }
  else R.arrow.visible = false;
}

function partijInput(e) {
  const P = G.partij; if (!P || G.screen !== 'play' || G.paused) return;
  if (e.type === 'START') return pauseGame();
  if (G.duel && duelInput(e)) return;
  if (e.type === 'CUE') return;
  const p = partijHuman(); if (!p) return;
  // gebaren op het veld (vegen/tikken) doen niets: alleen stick, knoppen en de veegzone sturen de speler
  if (e.src === 'touch') return;
  // pijltjes: kort tikken = trucje, vasthouden = lopen (WASD loopt altijd)
  if (e.src === 'kb' && e.code && e.code.startsWith('Arrow')) {
    if (['UP', 'DOWN', 'LEFT', 'RIGHT'].includes(e.type)) { (P.arrowDown || (P.arrowDown = {}))[e.code] = realNow(); return; }
    if (e.type === 'ARROW_UP') {
      const t0 = P.arrowDown && P.arrowDown[e.code]; if (P.arrowDown) delete P.arrowDown[e.code];
      if (t0 != null && realNow() - t0 <= TRICK_TAP) partijTrick({ ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', ArrowUp: 'UP', ArrowDown: 'DOWN' }[e.code], 'kb');
      return;
    }
  }
  if (e.type === 'ARROW_UP') return;
  if (e.type === 'TRICK') return partijTrick(e.dir, e.src);
  if (e.type === 'SHIELD') { if (e.src === 'kb') P.shieldKb = 1; else if (e.src === 'ui') P.shieldUi = 1; return; }
  if (e.type === 'SHIELD_UP') { if (e.src === 'kb') P.shieldKb = 0; else if (e.src === 'ui') P.shieldUi = 0; return; }
  // net gewisseld: heel even geen acties, zodat een knop die je al indrukte niet bij de nieuwe speler landt
  if (G.gt < (P.switchGraceUntil || 0) && ['TAP', 'PASS', 'KOP', 'HAK', 'SPEC'].includes(e.type)) return;
  if (!isHumanTurnSrc(p, e.src) && e.src !== 'ui') {
    if (p.src && p.src !== 'any') return;
  }
  const has = partijCarrier() && partijCarrier().i === p.i;
  // eerste aanname
  if (has && P.receiveWin && G.gt < P.receiveWin.until && ['PASS', 'TAP', 'KOP'].includes(e.type)) {
    partijPlayNice('Goede aanname', '#7CFC8A', 5, p);
    P.receiveWin.until = 0;
  }
  if (e.type === 'SPRINT') { P.sprintTouch = 1; return; }
  if (e.type === 'SPRINT_UP') { P.sprintTouch = 0; return; }
  // wisselen: alleen als jij het kiest (Tab / C / wisselknop / controller-A), nooit zomaar
  const padSwitch = e.type === 'OK' && String(e.src).startsWith('pad') && e.btn !== 1;
  if (e.type === 'SWITCH' || padSwitch) {
    if (has) { if (e.type === 'SWITCH') popup('Wisselen kan zonder bal', p.pos.clone().add(new THREE.Vector3(0, 1.7, 0)), '#FFF1D6', 16, 0.9); return; }
    if (G.gt - (P.humanLostAt || -9) < 0.28) return; // net bal kwijt: een knop die je al indrukte wisselt niet mee
    return partijSwitch(e);
  }
  // trigger-sprint is geen pass
  if (e.type === 'PASS' && (e.btn === 6 || e.btn === 7)) return;
  if (has) {
    if (e.type === 'PASS') {
      const now = realNow();
      const dbl = now - (P.lastPassTap || 0) < 0.28;
      P.lastPassTap = now;
      if (dbl) { P.chargePass = null; return partijDoPass(p, null, { power: 0.7, oneTwo: true }); }
      P.chargePass = { t0: now, src: e.src }; syncPartijPad(); partijChargeBar(); return;
    }
    if (e.type === 'PASS_UP' && P.chargePass) return partijReleasePass();
    if (e.type === 'KOP') { return partijDoPass(p, null, { power: 0.8, loft: true }); }
    if (e.type === 'TAP' && P.finish) { if (P.finish.tap == null) P.finish.tap = realNow() - P.finish.t0; return; }
    if (e.type === 'TAP_UP' && P.finish) return;
    if (e.type === 'TAP' && !P.charge) { P.charge = { t0: realNow(), src: e.src }; syncPartijPad(); partijChargeBar(); return; }
    if (e.type === 'TAP_UP' && P.charge) return partijReleaseShot();
    if (e.type === 'SPEC' && p.special) {
      if (p.kidId && !tricksFor(p.kidId).special) { popup('Special: level 5', p.pos.clone().add(new THREE.Vector3(0, 1.7, 0)), '#FFF1D6', 17, 1.0); return; }
      if (P.tienen && p.special.kind === 'pass') { partijDoPass(p, null, { loft: true, power: 0.75 }); popup(p.special.name + '!', p.pos.clone().add(new THREE.Vector3(0, 1.9, 0)), '#F2B64A', 26, 1.0); return; }
      if (P.tienen && !ball.scoreklaar) { popup('Eerst hoog overspelen!', p.pos.clone().add(new THREE.Vector3(0, 1.7, 0)), '#FFF1D6', 17, 1.0); }
      partijTryShot(p, 'special', 1); return;
    }
    if (e.type === 'HAK') { partijTryShot(p, 'hak', 0.8); return; }
  } else {
    if (G.gt - (P.humanLostAt || -9) < 0.22) return; // net bal kwijt: geen ongewild afpakken
    if (P.tienen) { // tienen: zonder bal vraag je hem op (J/Spatie = laag, K = hoog)
      const c = partijCarrier();
      if (c && c.team === p.team && !c.isHuman && G.phase === 'live' && ['TAP', 'PASS', 'KOP'].includes(e.type)) {
        bubble(p, e.type === 'KOP' ? 'Hoog!' : 'Hier!');
        later(0.25, () => { if (G.partij && partijCarrier() === c) partijDoPass(c, p, { loft: e.type === 'KOP', power: 0.7 }); });
      }
      return;
    }
    if (e.type === 'TAP' || e.type === 'PASS') return partijTryTackle(p);
  }
}

// ---- trucjes (v7): veegzone / pijltjes / rechterstick ----
const PTRICKS = {
  LEFT: { name: 'Schaar', need: null }, RIGHT: { name: 'Schaar', need: null },
  UP: { name: 'Sombrero', need: 'kop', lv: 2 }, DOWN: { name: 'Hakje-draai', need: 'hak', lv: 3 },
};
function partijTrick(dir, src) {
  const P = G.partij, p = partijHuman(); if (!P || !p || !dir || G.phase !== 'live') return;
  const car = partijCarrier(), has = !!(car && car.i === p.i);
  if (has && P.tienen && tienenVolleyOpen(p) && !P.charge && realNow() - (P.lastSwitchReal || 0) > 0.08) { tienenFinish(p, dir); return; }
  if (!has || G.gt < (P.switchGraceUntil || 0) || P.finish || P.charge) return;
  if (realNow() < (P.trickCd || 0)) return;
  const info = PTRICKS[dir]; if (!info) return;
  const tr = p.kidId ? tricksFor(p.kidId) : { kop: true, hak: true, omhaal: true };
  if (info.need && !tr[info.need]) { popup(info.name + ': level ' + info.lv, p.pos.clone().add(new THREE.Vector3(0, 1.7, 0)), '#FFF1D6', 17, 1.0); return; }
  P.trickCd = realNow() + 0.6;
  const atk = partijAtk(p.team);
  const wd0 = { LEFT: [1, 0], RIGHT: [-1, 0], UP: [0, 1], DOWN: [0, -1] }[dir]; // scherm -> veld
  const wd = P.flip ? [-wd0[0], -wd0[1]] : wd0;
  const foe = G.players.filter(q => q.team !== p.team && G.gt >= (q.stunUntil || 0)).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
  const near = foe && foe.pos.distanceTo(p.pos) < 2.1 ? foe : null;
  const lv = p.kidId ? levelOf(p.kidId) : 3;
  const cue = G.duel && G.duel.phase === 'offer' && G.duel.me === p;
  const chance = clamp(0.3 + (G.confidence || 40) / 300 + 0.03 * lv + (st8(p, 'tec') - 55) * 0.006 + (cue ? 0.15 : 0) + (partijHand() ? 0 : 0.05), 0.3, 0.9);
  const ok = !near || Math.random() < chance;
  (P.trickLog || (P.trickLog = [])).push({ dir, src, near: !!near, ok, chance: +chance.toFixed(2), gt: +G.gt.toFixed(2) });
  // beweging (korte burst, geen teleport)
  if (dir === 'LEFT' || dir === 'RIGHT') {
    const fz = atk * 0.35;
    P.burst = { vx: wd[0] * 1.0 / 0.24, vz: fz / 0.24, until: G.gt + 0.24 };
    setAnim(p.char, 'pass', 0.3);
  } else if (dir === 'DOWN') {
    p.face = (p.face || 0) + Math.PI; P.dribA = p.face; p.faceLock = G.gt + 0.35;
    P.burst = { vx: Math.sin(p.face) * 0.8 / 0.26, vz: Math.cos(p.face) * 0.8 / 0.26, until: G.gt + 0.26 };
    setAnim(p.char, 'heel', 0.4);
  } else if (dir === 'UP') {
    const fwd = new THREE.Vector3(Math.sin(p.face || 0), 0, Math.cos(p.face || 0));
    if (near) { fwd.subVectors(near.pos, p.pos); fwd.y = 0; fwd.normalize(); }
    const tgt = p.pos.clone().addScaledVector(fwd, 2.5); tgt.y = BALL_R;
    tgt.x = clamp(tgt.x, FIELD.xMin + 0.4, FIELD.xMax - 0.4); tgt.z = clamp(tgt.z, 0.6, FIELD.zMax - 0.6);
    kickBall(p, tgt, 0.55); setCarrier(null);
    if (ok) P.trickBall = { team: p.team, until: G.gt + 0.75 };
    P.burst = { vx: fwd.x * 2.3 / 0.5, vz: fwd.z * 2.3 / 0.5, until: G.gt + 0.5 };
    setAnim(p.char, 'header', 0.4);
  }
  SND.play('whoosh', 0.6);
  if (cue) { resolveSkill(ok); if (ok && dir !== 'UP') { setCarrier(p); partijGlueBall(p); } return; }
  if (near) {
    if (ok) {
      near.stunUntil = G.gt + 0.75; near.goal.copy(near.pos);
      partijPlayNice('Voorbij!', '#7CFC8A', 7, p);
      G.stats.tricks = (G.stats.tricks || 0) + 1;
    } else {
      addConf(-3);
      popup('Mis!', p.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), '#ff6b5b', 22, 0.8);
      if (dir !== 'UP' && Math.random() < 0.55) later(0.2, () => { if (G.partij && partijCarrier() === p) partijDoTackle(near, p); });
    }
  } else popup(info.name, p.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), '#FFF1D6', 18, 0.7);
  syncPartijPad();
}

// ---- slim wisselen (v7): verdedigend naar de beste verdediger, met rust ertussen ----
function partijAutoSwitch(car) {
  const P = G.partij, hum = partijHuman();
  if (!P || !hum || G.settings.asw === 'zelf' || G.phase !== 'live') return;
  if (G.gt - (P.kickoffT || 0) < 1.6) return;
  if (!car || car.team === hum.team) return;               // alleen als de ander de bal heeft
  if (P.shieldKb || P.shieldUi || P.jockey != null || P.burst || G.gt < (hum.stunUntil || 0)) return;
  if (G.gt - (P.lastSwitchAt || -9) < 1.6) return;        // niet heen en weer springen
  const goalZ = hum.team === 0 ? 0 : FIELD.zMax;
  // beste verdediger: dichtbij de drager én aan de goede kant (tussen drager en eigen doel)
  const score = q => q.pos.distanceTo(car.pos) + (Math.abs(q.pos.z - goalZ) > Math.abs(car.pos.z - goalZ) + 0.5 ? 2.2 : 0);
  const mates = G.players.filter(q => q.team === hum.team && !q.isHuman && G.gt >= (q.stunUntil || 0));
  if (!mates.length) return;
  const best = mates.sort((a, b) => score(a) - score(b))[0];
  const hs = score(hum), bs = score(best);
  if (hs < 2.6) return;                                     // jij zit er al bovenop
  if (bs < hs - 2.4) partijSwitch({ type: 'AUTO', src: 'auto-def' }, best);
}
function partijReleasePass() {
  const P = G.partij, p = partijHuman();
  if (!P || !p || !P.chargePass) return;
  const held = clamp((realNow() - P.chargePass.t0) / 0.95, 0.28, 1.1);
  P.chargePass = null; partijChargeBar();
  if (!(partijCarrier() && partijCarrier().i === p.i)) { syncPartijPad(); return; }
  partijDoPass(p, null, { power: held });
  syncPartijPad();
}
function partijReleaseShot() {
  const P = G.partij, p = partijHuman();
  if (!P || !p || !P.charge) return;
  const k = clamp((realNow() - P.charge.t0) / 1.05, 0.3, 1.12);
  const w = partijPerfectWin();
  const perfect = k >= w[0] && k <= w[1];
  P.charge = null;
  if (!(partijCarrier() && partijCarrier().i === p.i)) { partijChargeBar(); syncPartijPad(); return; }
  // aanloop: tik nog een keer op het juiste moment = timed finish
  const fw = partijFinishWin();
  P.finish = { t0: realNow(), dur: 0.38, lo: fw[0], hi: fw[1], k, perfect, tap: null };
  setAnim(p.char, 'kick', 0.5);
  partijChargeBar(); syncPartijPad();
}
function partijFinishShot() {
  const P = G.partij, p = partijHuman(); if (!P || !p || !P.finish) return;
  const f = P.finish; P.finish = null; partijChargeBar();
  const q = f.tap == null ? null : (f.tap < f.lo ? 'vroeg' : f.tap <= f.hi ? 'timed' : 'laat');
  (P.finishLog || (P.finishLog = [])).push({ q, tap: f.tap == null ? null : +f.tap.toFixed(3), perfect: f.perfect, hand: partijHand(), gt: +G.gt.toFixed(2) });
  if (!(partijCarrier() && partijCarrier().i === p.i)) return;
  partijTryShot(p, 'schot', f.k, { perfect: f.perfect, finish: q });
  syncPartijPad();
}
function partijTryTackle(p) {
  const P = G.partij;
  if (G.gt < (p.tackleCd || 0)) { popup('Wacht…', p.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), '#ffa94d', 18, 0.55); return; }
  p.tackleCd = G.gt + 1.12;
  const car = partijCarrier();
  const tgt = (car && car.team !== p.team) ? car : null;
  const dest = tgt ? tgt.pos : ball.pos;
  const d = p.pos.distanceTo(dest);
  const fwd = new THREE.Vector3().subVectors(dest, p.pos); fwd.y = 0;
  if (fwd.lengthSq() > 0.01) { fwd.normalize(); p.face = Math.atan2(fwd.x, fwd.z); }
  // uitval: korte, zichtbare sprint (0,17 s) in plaats van teleport
  const L = Math.min(1.15, d);
  P.burst = { vx: fwd.x * L / 0.17, vz: fwd.z * L / 0.17, until: G.gt + 0.17 };
  const after = p.pos.clone().addScaledVector(fwd, L);
  p.faceLock = G.gt + 0.3;
  setAnim(p.char, 'kick', 0.3);
  SND.play('touch', 0.5);
  if (tgt && after.distanceTo(tgt.pos) < 1.15) {
    const jk = (P.jockeyT || 0) >= 0.35;
    const kraT = (st8(p, 'kra') - st8(tgt, 'kra')) * 0.005; // v8: kracht/duel
    const ok = Math.random() < clamp((jk ? 0.8 + (G.confidence || 0) / 600 : 0.52 + (G.confidence || 0) / 420) + kraT, 0.2, 0.95);
    (P.tackleLog || (P.tackleLog = [])).push({ jockey: jk, ok, gt: +G.gt.toFixed(2) });
    if (ok) { later(0.14, () => { if (G.partij && partijCarrier() === tgt) partijDoTackle(p, tgt); }); partijPlayNice('Afgepakt!', '#7CFC8A', 6, p); }
    else {
      p.stunUntil = G.gt + 0.17 + 0.6; addConf(-3);
      popup('Mis!', p.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), '#ff6b5b', 20, 0.7);
    }
  } else if (!tgt && after.distanceTo(ball.pos) < 1.3 && ball.pos.y < 0.9) {
    later(0.12, () => { if (G.partij && !partijCarrier()) { setCarrier(p); partijGlueBall(p); } });
  } else {
    p.stunUntil = G.gt + 0.17 + 0.3;
    popup('Mis!', p.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), '#ff6b5b', 20, 0.6);
  }
}

function partijSwitch(e, target) {
  const hum = partijHuman(); if (!hum) return;
  const mates = G.players.filter(p => p.team === hum.team && !p.isHuman);
  if (!mates.length) return;
  const car = partijCarrier();
  let best = mates.slice().sort((a, b) => a.pos.distanceTo(ball.pos) - b.pos.distanceTo(ball.pos))[0];
  if (car && car.team === hum.team && !car.isHuman) best = car;
  if (target && mates.includes(target)) best = target;
  if (!best) return;
  (G.partij.switchLog || (G.partij.switchLog = [])).push({ by: e ? e.type : '?', src: e ? e.src : '?', gt: +G.gt.toFixed(2), from: hum.i, to: best.i });
  G.partij.lastSwitchAt = G.gt; G.partij.switchGraceUntil = G.gt + 0.22; G.partij.lastSwitchReal = realNow();
  G.partij.finish = null; G.partij.jockeyT = 0; if (G.partij.arrowDown) G.partij.arrowDown = {};
  best.isHuman = true; best.src = hum.src || 'any';
  G.partij.pulseT = G.gt; G.partij.vx = G.partij.vz = 0; G.partij.burst = null; G.partij.charge = null; G.partij.chargePass = null; G.partij.dribA = null;
  popup('Nu: ' + best.short, best.pos.clone().add(new THREE.Vector3(0, 1.9, 0)), '#F2B64A', 20, 1.1);
  hum.isHuman = false; hum.src = null;
  G.stats.switches = (G.stats.switches || 0) + 1;
  if (G.partij.tienen) renderBoard();
  SND.play('click', 0.5);
  syncPartijPad();
}

function restoreOccluders() {
  for (const m of _fadedOcc) {
    if (m.material && m.userData._op0 != null) {
      m.material.opacity = m.userData._op0;
      m.material.transparent = m.userData._tr0;
      m.material.depthWrite = m.userData._dw0;
    }
  }
  _fadedOcc.clear();
}
function clampCamPoint(v) {
  v.x = clamp(v.x, CAM_BOX.xMin, CAM_BOX.xMax);
  v.y = clamp(v.y, CAM_BOX.yMin, CAM_BOX.yMax);
  v.z = clamp(v.z, CAM_BOX.zMin, CAM_BOX.zMax);
  return v;
}
function fadeAndPull(want, look) {
  restoreOccluders();
  const dir = new THREE.Vector3().subVectors(want, look);
  const dist = dir.length();
  if (dist < 0.2) return want;
  dir.normalize();
  _camRay.set(look, dir); _camRay.far = dist;
  const list = (world && world.occluders) || [];
  const hits = list.length ? _camRay.intersectObjects(list, false) : [];
  let pulled = want.clone();
  for (const h of hits) {
    const m = h.object;
    if (!m.userData.occlude || !m.material || Array.isArray(m.material)) continue;
    if (!m.userData._matCloned) { m.material = m.material.clone(); m.userData._matCloned = true; }
    if (m.userData._op0 == null) {
      m.userData._op0 = m.material.opacity ?? 1;
      m.userData._tr0 = !!m.material.transparent;
      m.userData._dw0 = m.material.depthWrite !== false;
    }
    m.material.transparent = true;
    m.material.opacity = 0.16;
    m.material.depthWrite = false;
    _fadedOcc.add(m);
  }
  if (hits[0] && hits[0].distance < dist - 0.35) {
    pulled.copy(look).addScaledVector(dir, Math.max(2.0, hits[0].distance - 0.5));
  }
  return clampCamPoint(pulled);
}

function updatePartijCamera(dt) {
  const p = partijHuman() || G.players[0];
  const hp = p ? p.pos : ball.pos;
  // Vaste kijkrichting (geen yaw): de camera schuift alleen zijwaarts/langs het veld mee, zo draait de wereld nooit.
  // Jij blijft in het middelste derde: focus ligt dicht bij jou, de bal trekt er maar een beetje aan.
  const crowd = G.players.filter(q => q.pos.distanceTo(ball.pos) < 3).length;
  const far = Math.max(0, hp.distanceTo(ball.pos) - 3.5);
  const fx = clamp(hp.x * 0.85 + ball.pos.x * 0.15, -4.5, 4.5);
  const fz = hp.z * 0.62 + ball.pos.z * 0.38;
  const zoom = clamp(far * 0.3 + Math.max(0, crowd - 3) * 0.5, 0, 2.4);
  const height = (portrait() ? 9.8 : 7.8) + zoom;
  const back = (portrait() ? 8.0 : 6.6) + zoom * 0.5;
  const flip = !!(G.partij && G.partij.flip);
  const want = new THREE.Vector3(fx, height, flip ? fz + back : fz - back);
  clampCamPoint(want);
  if (flip) want.z = clamp(fz + back, 6.5, FIELD.zMax + 3.2);
  const look = new THREE.Vector3(want.x, 0.4, flip ? fz - 2.2 : fz + 2.2);
  look.z = clamp(look.z, flip ? -0.4 : 0.6, FIELD.zMax - 0.15);
  const pulled = fadeAndPull(want, look);
  const k = G._camSnap ? 1 : (1 - Math.exp(-dt * 3.6));
  G._camSnap = false;
  camPos.lerp(pulled, k); camLook.lerp(look, k);
  camera.position.copy(camPos); camera.lookAt(camLook);
  // ruimer beeld in portrait
  const destFov = portrait() ? 62 : 52;
  if (Math.abs(camera.fov - destFov) > 0.2) { camera.fov += (destFov - camera.fov) * clamp(dt * 4, 0, 1); camera.updateProjectionMatrix(); }
  G._camClipped = Math.abs(camera.position.x) > CAM_BOX.xMax + 0.05 || camera.position.y < CAM_BOX.yMin - 0.05
    || camera.position.z < CAM_BOX.zMin - 0.05 || camera.position.z > CAM_BOX.zMax + 0.05;
  return true;
}

function syncPartijPad(forceOn) {
  const pad = $('partijpad'), guide = $('pkeyguide');
  const on = forceOn === false ? false : (G.mode === 'partij' && G.screen === 'play' && !G.paused);
  if (pad) {
    pad.classList.toggle('hidden', !on);
    const narrow = window.innerWidth <= 560 && !(G.partij && G.partij.kbUsed) && !(G.lastSrcType === 'pad');
    const touch = on && (isTouch || G.lastSrcType === 'touch' || narrow || (window.matchMedia && matchMedia('(pointer: coarse)').matches) || pad.classList.contains('force-touch'));
    pad.classList.toggle('touch', !!touch);
    const has = !!(G.partij && partijCarrier() && partijHuman() && partijCarrier().i === partijHuman().i);
    pad.classList.toggle('hasball', has);
    pad.classList.toggle('shielding', !!(G.partij && (G.partij.shieldUi || G.partij.shieldKb)));
    if ($('btnPShoot')) $('btnPShoot').classList.toggle('held', !!(G.partij && G.partij.charge));
    const tv0 = !!(G.partij && G.partij.tienen);
    if ($('btnPTackle')) $('btnPTackle').textContent = tv0 ? 'vraag' : 'afpakken';
    const sz = $('swipezone') && $('swipezone').querySelector('span');
    const vol0 = tv0 && has && tienenVolleyOpen(partijHuman());
    if (sz) sz.textContent = vol0 ? '↑ kop · ↓ hak · ↔ omhaal' : 'veeg = truc';
    if ($('swipezone')) $('swipezone').classList.toggle('volley', !!vol0);
  }
  if (guide) {
    const showG = on && !(pad && pad.classList.contains('touch'));
    guide.classList.toggle('hidden', !showG);
    if (showG) {
      const has = !!(G.partij && partijCarrier() && partijHuman() && partijCarrier().i === partijHuman().i);
      const padT = G.lastSrcType === 'pad';
      const tv = G.partij && G.partij.tienen, vol = tv && has && tienenVolleyOpen(partijHuman());
      if (tv) guide.innerHTML = padT
        ? (vol ? '<b>Scoreklaar!</b> R-stick <b>↑</b> kop · <b>↓</b> hak · <b>←→</b> omhaal · <b>B</b> schot'
          : has ? '<b>L-stick</b> lopen · <b>Y</b> hoog overspelen · <b>R/L</b> pass · <b>B</b> schot · <b>R-stick</b> truc · <b>LT</b> scherm'
          : '<b>L-stick</b> lopen · <b>A</b> wissel · <b>B</b> bal vragen · <b>Y</b> hoog vragen · <b>RT</b> sprint')
        : (vol ? '<b>Scoreklaar!</b> <b>↑</b> kop · <b>↓</b> hak · <b>← →</b> omhaal · <b>Spatie</b> schot · <b>E</b> special'
          : has ? '<b>WASD</b> lopen · <b>K</b> hoog overspelen · <b>J</b> pass · <b>Spatie</b> schot · <b>← ↑ → ↓</b> truc · <b>L</b> scherm'
          : '<b>WASD</b> lopen · <b>Tab</b> wissel · <b>J</b> bal vragen · <b>K</b> hoog vragen · <b>Shift</b> sprint');
      else guide.innerHTML = padT
        ? (has ? '<b>L-stick</b> lopen · <b>R-stick</b> truc · <b>R/L</b> pass · <b>Y</b> hoog · <b>B</b> schot, dan nog eens tikken · <b>LT</b> scherm · <b>RT</b> sprint'
          : '<b>L-stick</b> lopen · <b>B</b> afpakken · <b>LT</b> jockey · <b>A</b> wissel · <b>RT</b> sprint')
        : has
        ? '<b>WASD</b> lopen · <b>← ↑ → ↓</b> tik = truc · <b>J</b> pass · <b>K</b> hoog · <b>Spatie</b> schot, dan nog eens tikken · <b>L</b> scherm · <b>Shift</b> sprint'
        : '<b>WASD</b> lopen · <b>Spatie</b>/<b>J</b> afpakken · <b>L</b> jockey (dan afpakken) · <b>Tab</b> wissel · <b>Shift</b> sprint';
    }
  }
}

function bindPartijPad() {
  if (G._padBound) return; G._padBound = true;
  const zone = $('joyzone'), joy = $('joy'), knob = $('joyknob'), pad = $('partijpad');
  const LIM = 54, DZ = 0.2;
  let pid = null, cx = 0, cy = 0;
  const setJoy = (nx, nz) => {
    if (!G.partij) return;
    const m = Math.hypot(nx, nz);
    if (m < DZ) G.partij.joy = { x: 0, z: 0 };
    else { const k = Math.min(1, (m - DZ) / (1 - DZ)); G.partij.joy = { x: nx / m * k, z: nz / m * k }; }
    if (knob) knob.style.transform = `translate(${nx * LIM}px, ${-nz * LIM}px)`;
  };
  const place = (x, y) => {
    const pr = pad.getBoundingClientRect(), w = joy.offsetWidth || 132;
    cx = clamp(x, pr.left + w / 2 + 6, pr.right - w / 2 - 6); cy = clamp(y, pr.top + w / 2 + 6, pr.bottom - w / 2 - 6);
    joy.style.left = (cx - pr.left - w / 2) + 'px'; joy.style.top = (cy - pr.top - w / 2) + 'px'; joy.style.bottom = 'auto';
  };
  const joyAt = (ev) => {
    let dx = ev.clientX - cx, dy = ev.clientY - cy; const m = Math.hypot(dx, dy);
    if (m > LIM) { // duim glijdt buiten de stick: de stick schuift mee, nooit omdraaiende richting
      const over = m - LIM; cx += dx / m * over; cy += dy / m * over; place(cx, cy);
      dx = ev.clientX - cx; dy = ev.clientY - cy;
    }
    const mm = Math.hypot(dx, dy) || 1, k = Math.min(1, mm / LIM);
    setJoy(dx / mm * k, -dy / mm * k);
  };
  const end = ev => {
    if (pid == null || ev.pointerId !== pid) return; pid = null; setJoy(0, 0);
    joy.classList.remove('active'); joy.style.left = ''; joy.style.top = ''; joy.style.bottom = '';
    if (knob) knob.style.transform = '';
  };
  if (zone && joy) {
    zone.addEventListener('pointerdown', ev => {
      ev.preventDefault(); ev.stopPropagation(); if (pid != null) return;
      pid = ev.pointerId; try { zone.setPointerCapture(pid); } catch (e) { }
      place(ev.clientX, ev.clientY); joy.classList.add('active'); joyAt(ev);
    }, { passive: false });
    zone.addEventListener('pointermove', ev => { if (pid == null || ev.pointerId !== pid) return; ev.preventDefault(); joyAt(ev); }, { passive: false });
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    zone.addEventListener('lostpointercapture', end);
  }
  const cue = $('skillcue');
  if (cue) cue.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); partijInput({ src: 'ui', type: 'CUE', t: realNow() }); }, { passive: false });
  const press = (type, ev) => { ev.preventDefault(); ev.stopPropagation(); SND.unlock(); partijInput({ src: 'ui', type, t: realNow() }); };
  const el = (id, down, up) => {
    const b = $(id); if (!b) return;
    b.addEventListener('pointerdown', ev => { b.classList.add('held'); press(down, ev); });
    b.addEventListener('pointerup', ev => { b.classList.remove('held'); if (up) press(up, ev); });
    b.addEventListener('pointercancel', ev => { b.classList.remove('held'); if (up) press(up, ev); });
  };
  el('btnPPass', 'PASS', 'PASS_UP');
  el('btnPLoft', 'KOP');
  el('btnPShoot', 'TAP', 'TAP_UP');
  el('btnPSprint', 'SPRINT', 'SPRINT_UP');
  el('btnPTackle', 'TAP');
  el('btnPSwitch', 'SWITCH');
  el('btnPShield', 'SHIELD', 'SHIELD_UP');
  // veegzone rechts: vegen = trucje (richting op het scherm), dubbel tikken = special
  const sz = $('swipezone');
  if (sz) {
    const st = new Map(); let lastTap = 0;
    sz.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); SND.unlock(); st.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, t: realNow() }); try { sz.setPointerCapture(ev.pointerId); } catch (e) { } }, { passive: false });
    const up = ev => {
      const s0 = st.get(ev.pointerId); if (!s0) return; st.delete(ev.pointerId); ev.preventDefault();
      const dx = ev.clientX - s0.x, dy = ev.clientY - s0.y, d = Math.hypot(dx, dy);
      if (d >= 22 && realNow() - s0.t < 1.0) {
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'LEFT' : 'RIGHT') : (dy < 0 ? 'UP' : 'DOWN');
        sz.classList.add('flash'); setTimeout(() => sz.classList.remove('flash'), 160);
        partijInput({ src: 'ui', type: 'TRICK', dir, t: realNow() });
      } else if (d < 14) {
        const n = realNow();
        if (n - lastTap < 0.32) { partijInput({ src: 'ui', type: 'SPEC', t: n }); lastTap = 0; } else lastTap = n;
      }
    };
    sz.addEventListener('pointerup', up); sz.addEventListener('pointercancel', ev => st.delete(ev.pointerId));
  }
}
bindPartijPad();


syncSettingsUI();
applyQualityLook();
goMenu();
if (!maybeFirstRun()) {
  if (Q.get('kid')) { selectKid(Q.get('kid')); refreshMenuCard(); }
  if (Q.get('pc')) G.settings.pc = +Q.get('pc');
  if (Q.get('mode') === 'alone' || Q.get('mode') === 'together') startGame(Q.get('mode'), Q.get('mode') === 'alone' ? [{ src: 'any' }] : [{ src: 'kb1' }, { src: 'kb2' }]);
  else if (Q.get('mode') === 'partij') startPartij(+(Q.get('n') || 3));
  else if (Q.get('mode') === 'train') startDrill('training');
  else if (Q.get('mode') === 'tut') startDrill('tutorial');
  else if (Q.get('kid') && isUnlocked(Q.get('kid'))) { selectKid(Q.get('kid')); refreshMenuCard(); }
}
$('loading').classList.add('hidden');
requestAnimationFrame(frame);
