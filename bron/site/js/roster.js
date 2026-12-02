// Data-gedreven roster: kids uit /workspace/tienen-art (Grok Imagine).
// Velden per kind: id, name, short, quirk, look, stats, special, lines, portrait, card.
// look/portrait kunnen later door nieuwe art vervangen worden zonder de rest aan te passen.

export const TRICK_ORDER = ['schot', 'kop', 'hak', 'omhaal', 'special'];
export const LEVEL_XP = [0, 80, 200, 360, 560]; // drempel naar level 2..5 (special)

export const SPECIALS = {
  boardlob: { id: 'boardlob', name: 'Boardlob', kind: 'pass', pts: 0, label: 'Boardlob', combo: ['SPEC', 'UP'], easy: ['SPEC'], desc: 'De bal stuitert op haar board en gaat in een boog naar een teamgenoot. Altijd een perfecte luchtpass.', anim: 'pass', y: 1.35, speed: 11, perfect: true, scoreklaar: true },
  boog: { id: 'boog', name: 'Berekende Boog', kind: 'shot', pts: 4, label: 'Boog', combo: ['SPEC', 'UP', 'TAP'], easy: ['SPEC'], desc: 'Even tijd-vertraging en een gestippelde baan; pass of schot in een perfecte boog.', anim: 'kick', y: 1.2, speed: 13, slow: 0.35, arc: true },
  oma: { id: 'oma', name: "Oma's Truc", kind: 'pass', pts: 0, label: "Oma's Truc", combo: ['SPEC', 'LEFT'], easy: ['SPEC'], desc: 'Verrassingspass achter haar rug langs. De keeper reageert later.', anim: 'pass', y: 0.85, speed: 12, delayKeep: 0.32, scoreklaar: true },
  wakker: { id: 'wakker', name: 'Wakker Worden', kind: 'shot', pts: 5, label: 'Wakker!', combo: ['SPEC', 'TAP'], easy: ['SPEC'], desc: 'Eerst sloom, dan een korte sprint plus kopbal of omhaal.', anim: 'header', y: 0.85, speed: 17 },
  moonwalk: { id: 'moonwalk', name: 'Moonwalk-Hakje', kind: 'shot', pts: 4, label: 'Moonwalk', combo: ['SPEC', 'DOWN'], easy: ['SPEC'], desc: 'Danst achteruit en geeft een hakje. Extra punten voor de keeper.', anim: 'heel', y: 0.4, speed: 13 },
  slowmo: { id: 'slowmo', name: 'Slow-Mo Omhaal', kind: 'shot', pts: 6, label: 'Slow-Mo', combo: ['SPEC', 'CIRCLE'], easy: ['SPEC'], desc: 'Dramatische omhaal in slow motion. Raak? Dubbel verlies voor de keeper.', anim: 'bicycle', y: 1.25, speed: 15.5, slow: 0.28 },
  rugzak: { id: 'rugzak', name: 'Rugzak-Rebound', kind: 'pass', pts: 0, label: 'Rebound', combo: ['SPEC', 'RIGHT'], easy: ['SPEC'], desc: 'Kaatst de bal tegen haar rugzak naar een teamgenoot. Telt als eerste luchtpass.', anim: 'pass', y: 1.05, speed: 12, scoreklaar: true },
};

export const KIDS = [
  {
    id: 'fenna', name: 'Fenna de Wit', short: 'Fenna',
    quirk: 'Praat de hele tijd tegen haar skateboard ("Gerrit"). Valt zelden om, staat altijd weer lachend op.',
    look: { shirt: '#2E8F86', shorts: '#1E2A44', shoes: '#E8772E', hair: '#E8C87A', hairStyle: 'braid', extra: ['beanie'], capColor: '#A8412F', pom: false, height: 0.88, number: '11', skin: '#F0C19A', accent: '#2E8F86', socks: '#1E2A44' },
    stats: { skill: 0.58, tricks: 0.62, keep: 0.42, speed: 5.0 },
    special: 'boardlob', card: '#2E8F86',
    lines: ['Gerrit, kijk!', 'Boardlob!', 'Weer overeind.'],
    portrait: 'img/roster/fenna.jpg', thumb: 'img/roster/fenna-sm.jpg',
  },
  {
    id: 'memo', name: 'Memo Yilmaz', short: 'Memo',
    quirk: 'Meet en telt alles (stappen, hoeken, tegels) en schrijft het in zijn notitieboekje.',
    look: { shirt: '#1E2A44', shorts: '#243044', shoes: '#2E8F86', hair: '#1A120C', hairStyle: 'curly', extra: ['glasses', 'backpack'], capColor: '#E8772E', height: 0.92, number: '8', skin: '#C9845A', accent: '#1E2A44', longSleeve: true },
    stats: { skill: 0.7, tricks: 0.48, keep: 0.5, speed: 4.6 },
    special: 'boog', card: '#1E2A44',
    lines: ['Hoek is goed.', 'Berekend!', '42 stappen.'],
    portrait: 'img/roster/memo.jpg', thumb: 'img/roster/memo-sm.jpg',
  },
  {
    id: 'sanne', name: 'Sanne van Dijk', short: 'Sanne',
    quirk: 'Verzamelt verloren dingen (handschoenen, sleutels, een knikker) en geeft ze "terug" aan de buurt.',
    look: { shirt: '#F3D5A8', shorts: '#A8412F', shoes: '#6B3E26', hair: '#C23A22', hairStyle: 'bob', extra: ['glasses', 'wrap'], wrap: '#E8772E', height: 0.84, number: '5', skin: '#F3C7A7', accent: '#E8772E', socks: '#2E8F86', gloves: '#C4A574' },
    stats: { skill: 0.6, tricks: 0.7, keep: 0.4, speed: 4.6 },
    special: 'oma', card: '#A8412F',
    lines: ['Hier, van jou?', "Oma's truc!", 'Kijk eens.'],
    portrait: 'img/roster/sanne.jpg', thumb: 'img/roster/sanne-sm.jpg',
  },
  {
    id: 'jayden', name: 'Jayden Pinas', short: 'Jayden',
    quirk: 'Slaperig: draagt altijd zijn capuchon, geeuwt midden in het spel — en schiet dan opeens wakker.',
    look: { shirt: '#E8772E', shorts: '#1E2A44', shoes: '#FFF1D6', hair: '#1A120C', hairStyle: 'short', extra: ['hoodie', 'oversized', 'laces'], hoodie: '#E8772E', laces: '#FFF1D6', height: 0.97, number: '10', skin: '#6B3D28', accent: '#E8772E' },
    stats: { skill: 0.64, tricks: 0.55, keep: 0.46, speed: 5.2 },
    special: 'wakker', card: '#E8772E',
    lines: ['…huh?', 'Wakker!', 'Toch binnen.'],
    portrait: 'img/roster/jayden.jpg', thumb: 'img/roster/jayden-sm.jpg',
  },
  {
    id: 'naomi', name: 'Naomi Bonsu', short: 'Naomi',
    quirk: 'Zingt en danst non-stop; haar ritme bepaalt haar tempo. Altijd een deuntje in haar hoofd.',
    look: { shirt: '#2E8F86', shorts: '#2E8F86', shoes: '#FFF1D6', hair: '#1A120C', hairStyle: 'bunches', extra: [], capColor: '#E8772E', height: 0.80, number: '7', skin: '#8D5A3B', accent: '#2E8F86', socks: '#E8772E' },
    stats: { skill: 0.55, tricks: 0.78, keep: 0.36, speed: 5.1 },
    special: 'moonwalk', card: '#2E8F86',
    lines: ['En één, en twee!', 'Moonwalk!', 'In de maat.'],
    portrait: 'img/roster/naomi.jpg', thumb: 'img/roster/naomi-sm.jpg',
  },
  {
    id: 'pepijn', name: 'Pepijn van der Meer', short: 'Pepijn',
    quirk: 'Commenteert zichzelf alsof hij een sportverslaggever is, heel plechtig, en spreekt in lange zinnen.',
    look: { shirt: '#FFF1D6', shorts: '#A8412F', shoes: '#6B3E26', hair: '#C9A36A', hairStyle: 'short', extra: ['headband', 'blazer'], capColor: '#A8412F', height: 0.90, number: '4', skin: '#F0C19A', accent: '#1E2A44', socks: '#FFF1D6', blazer: '#1E2A44' },
    stats: { skill: 0.62, tricks: 0.6, keep: 0.44, speed: 4.5 },
    special: 'slowmo', card: '#A8412F',
    lines: ['En daar gaat-ie…', 'Slow-motion!', 'Wat een omhaal, dames en heren.'],
    portrait: 'img/roster/pepijn.jpg', thumb: 'img/roster/pepijn-sm.jpg',
  },
  {
    id: 'amira', name: 'Amira El Amrani', short: 'Amira',
    quirk: 'Draagt een belachelijk grote rugzak vol rommel en heeft altijd precies het juiste ding bij zich.',
    look: { shirt: '#A8412F', shorts: '#1E2A44', shoes: '#E8772E', hair: '#1A120C', hairStyle: 'short', extra: ['hijab', 'backpack'], capColor: '#2E8F86', pack: '#2E8F86', height: 0.94, number: '9', skin: '#C48A5E', accent: '#A8412F', longSleeve: true },
    stats: { skill: 0.66, tricks: 0.52, keep: 0.55, speed: 4.8 },
    special: 'rugzak', card: '#1E2A44',
    lines: ['Wacht, ik heb het!', 'Rebound!', 'Zat in de tas.'],
    portrait: 'img/roster/amira.jpg', thumb: 'img/roster/amira-sm.jpg',
  },
];

// Buurt-volwassenen: blijven beschikbaar als tegenstanders / trainer / keeper
export const ADULTS = [
  { id: 'kees', name: 'Kees', short: 'Kees', look: { shirt: '#f77f00', shorts: '#3d405b', hair: '#6b4a2f', hairStyle: 'bald', extra: ['moustache'], belly: true, height: 1.04, skin: '#f2b896' }, stats: { skill: 0.62, tricks: 0.25, keep: 0.62, speed: 4.3 }, lines: ['Hoppa!', 'Kassa!', 'Ouwe rot!'], npc: true },
  { id: 'truus', name: 'Oma Truus', short: 'Oma', look: { shirt: '#7b2cbf', shorts: '#4a4e69', hair: '#d9d9d9', hairStyle: 'bun', extra: ['glasses'], longSleeve: true, height: 0.92, socks: '#e8e8e8' }, stats: { skill: 0.52, tricks: 0.55, keep: 0.5, speed: 3.9 }, lines: ['Kijk oma eens!', 'Ha! Nog niet verleerd!', 'Hup hup!'], npc: true },
  { id: 'sem', name: 'Snelle Sem', short: 'Sem', look: { shirt: '#ffbe0b', shorts: '#1d3557', hair: '#3b2414', hairStyle: 'short', extra: ['capBack'], capColor: '#d62828', height: 0.82, number: '10' }, stats: { skill: 0.6, tricks: 0.65, keep: 0.4, speed: 5.0 }, lines: ['Te makkie!', 'Woehoe!', 'Zag je dat?!'], npc: true },
  { id: 'fatima', name: 'Fatima', short: 'Fatima', look: { shirt: '#06d6a0', shorts: '#073b4c', hair: '#111111', hairStyle: 'ponytail', extra: [], skin: '#b07850', height: 0.96, number: '7' }, stats: { skill: 0.72, tricks: 0.3, keep: 0.66, speed: 4.8 }, lines: ['Bam!', 'Lekker!', 'In de kruising!'], npc: true },
  { id: 'dirk', name: 'Dirk', short: 'Dirk', look: { shirt: '#1d3557', shorts: '#111111', hair: '#7a4b26', hairStyle: 'short', extra: ['beanie', 'beard'], capColor: '#e9c46a', longSleeve: true, height: 1.06 }, stats: { skill: 0.55, tricks: 0.35, keep: 0.72, speed: 4.2 }, lines: ['Niet zo hard!', 'Hé hé!', 'Die is binnen!'], npc: true },
];

export const kidById = id => KIDS.find(k => k.id === id);
export const specialOf = kid => (kid && SPECIALS[kid.special]) || null;

const START_UNLOCKED = ['fenna', 'memo', 'sanne'];
const KEY = 'tienen_prog';

function blankPlayer(id) {
  return { xp: 0, level: 1, matches: 0, trainBest: {}, specialSeen: false };
}

function defaultProg() {
  const players = {};
  for (const k of KIDS) players[k.id] = blankPlayer(k.id);
  return { selected: 'fenna', unlocked: START_UNLOCKED.slice(), players, matches: 0, partijUnlocked: false, duelLessons: false, cheat: false, art: 'tienen-art' };
}

export let PROG = defaultProg();

export function loadProg() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && raw.players) {
      const d = defaultProg();
      const unlocked = (raw.unlocked || []).filter(id => kidById(id));
      for (const id of START_UNLOCKED) if (!unlocked.includes(id)) unlocked.unshift(id);
      const selected = kidById(raw.selected) ? raw.selected : 'fenna';
      PROG = { ...d, ...raw, selected, players: { ...d.players, ...raw.players }, unlocked, art: 'tienen-art' };
    }
  } catch (e) { PROG = defaultProg(); }
  if (new URLSearchParams(location.search).has('unlock')) unlockAll(false);
  return PROG;
}
export function saveProg() {
  try { localStorage.setItem(KEY, JSON.stringify(PROG)); } catch (e) { }
}

export function selectedKid() { return kidById(PROG.selected) || KIDS[0]; }
export function selectKid(id) { if (isUnlocked(id)) { PROG.selected = id; saveProg(); return true; } return false; }
export function isUnlocked(id) { return PROG.cheat || PROG.unlocked.includes(id); }
export function partijUnlocked() { return PROG.cheat || PROG.partijUnlocked || PROG.matches >= 5 || Object.values(PROG.players).some(p => p.level >= 4); }

export function levelOf(id) { return (PROG.players[id] || blankPlayer(id)).level; }
export function xpOf(id) { return (PROG.players[id] || blankPlayer(id)).xp; }
export function xpInto(id) {
  const lv = levelOf(id), xp = xpOf(id);
  const a = LEVEL_XP[lv - 1] || 0, b = LEVEL_XP[lv] || (a + 200);
  return { xp, lv, a, b, t: lv >= 5 ? 1 : (xp - a) / Math.max(1, b - a), next: lv >= 5 ? 0 : b - xp };
}

export function tricksFor(id) {
  const lv = PROG.cheat ? 5 : levelOf(id);
  const t = { schot: true, kop: lv >= 2, hak: lv >= 3, omhaal: lv >= 4, special: lv >= 5, juggle: true, pass: true, keepen: true };
  return t;
}

export function addXp(id, amount, why) {
  if (!id || !PROG.players[id] || !amount) return null;
  const p = PROG.players[id];
  p.xp += amount;
  let up = false;
  while (p.level < 5 && p.xp >= LEVEL_XP[p.level]) { p.level++; up = true; }
  // nieuwe kids vrij: elke 2 wedstrijden of 150 xp totaal
  maybeUnlockKid();
  if (!PROG.partijUnlocked && partijUnlocked()) PROG.partijUnlocked = true;
  saveProg();
  return { up, level: p.level, xp: p.xp, why };
}

export function recordMatch(id, extraXp) {
  PROG.matches++;
  if (PROG.players[id]) PROG.players[id].matches++;
  const r = addXp(id, 40 + (extraXp || 0), 'potje');
  maybeUnlockKid();
  if (partijUnlocked()) PROG.partijUnlocked = true;
  saveProg();
  return r;
}

function maybeUnlockKid() {
  const locked = KIDS.filter(k => !PROG.unlocked.includes(k.id));
  if (!locked.length) return;
  const totalXp = Object.values(PROG.players).reduce((s, p) => s + p.xp, 0);
  const should = PROG.unlocked.length < 3 + Math.floor(PROG.matches / 2) + Math.floor(totalXp / 200);
  if (should) { PROG.unlocked.push(locked[0].id); saveProg(); }
}

export function unlockAll(save = true) {
  PROG.cheat = true; PROG.partijUnlocked = true; PROG.unlocked = KIDS.map(k => k.id);
  for (const k of KIDS) { PROG.players[k.id].level = 5; PROG.players[k.id].xp = Math.max(PROG.players[k.id].xp, LEVEL_XP[4]); }
  if (save) saveProg();
}

export function cfgFromKid(kid, opts = {}) {
  const sp = specialOf(kid);
  return {
    id: kid.id, name: opts.name || kid.name, short: opts.short || kid.short,
    isHuman: !!opts.isHuman, src: opts.src || null, look: kid.look,
    skill: kid.stats.skill, tricks: kid.stats.tricks, keep: kid.stats.keep, speed: kid.stats.speed,
    lines: kid.lines, special: sp, kid,
  };
}

export function cfgFromAdult(a, opts = {}) {
  return {
    id: a.id, name: opts.name || a.name, short: opts.short || a.short,
    isHuman: false, src: null, look: a.look,
    skill: a.stats.skill, tricks: a.stats.tricks, keep: a.stats.keep, speed: a.stats.speed,
    lines: a.lines, special: null, kid: null,
  };
}

loadProg();
