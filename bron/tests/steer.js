// Stuurmeting partijtje: afwijking ingegeven vs. werkelijke looprichting, jitter, ongevraagde wissels/acties
const { chromium, devices } = require('playwright');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8931/';
const LABEL = process.env.LABEL || 'run';
const ONLY = (process.env.ONLY || 'A,B,C,D,E').split(',');
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const Q = 'nosw&nointro&unlock&mode=partij&n=3&to=9';
const wrap = a => { while (a > 180) a -= 360; while (a < -180) a += 360; return a; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function boot(ctxOpts, init) {
  const br = await chromium.launch({ args: GL });
  const ctx = await br.newContext(ctxOpts || { viewport: { width: 1280, height: 720 } });
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PE ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL + '?' + Q, { waitUntil: 'load' });
  await p.waitForTimeout(1800);
  return { br, ctx, p, errs };
}
// zet speler op plek, bal ver weg, camera meteen mee
async function place(p, x, z) {
  await p.evaluate(([x, z]) => {
    const T = __tienen, G = T.G, h = G.players.find(q => q.isHuman);
    G.phase = 'live'; G.duel = null; G.partij.lastDuel = 1e9; G.partij.carrier = null; G.partij.joy = { x: 0, z: 0 };
    h.pos.set(x, 0, z); h.goal.copy(h.pos); h.stunUntil = 0;
    const bz = z > 8 ? z - 4 : z + 4;
    T.ball.pos.set(-x * 0.5, 0.11, bz); T.ball.vel.set(0, 0, 0); T.ball.state = 'live'; T.ball.lastToucher = -1;
    G.players.forEach(o => { if (!o.isHuman) { o.pos.set(o.team === 0 ? 4.5 : -4.5, 0, o.team === 0 ? 1.5 : 13.5); o.goal.copy(o.pos); o.stunUntil = G.gt + 99; } });
    G._camSnap = true;
  }, [x, z]);
  await p.waitForTimeout(450);
}
// screenhoek van beweging, gemeten met de camera van het moment van indrukken
const SNAP = `(() => { const T = __tienen, h = T.G.players.find(q => q.isHuman); window.__c0 = T.camera.clone(); window.__c0.updateMatrixWorld(true); window.__c0.updateProjectionMatrix(); window.__p0 = h.pos.clone(); })()`;
const MEAS = `(() => { const T = __tienen, h = T.G.players.find(q => q.isHuman); const pr = v => v.clone().project(window.__c0); const a = pr(window.__p0), b = pr(h.pos); const dx = (b.x - a.x) * 0.5 * innerWidth, dy = -(b.y - a.y) * 0.5 * innerHeight; const w = h.pos.clone().sub(window.__p0); return { sx: dx, sy: dy, wx: w.x, wz: w.z, dist: Math.hypot(w.x, w.z), sw: dx * dx + dy * dy }; })()`;
const DIRS = [['N', 0, 1], ['NE', 1, 1], ['E', 1, 0], ['SE', 1, -1], ['S', 0, -1], ['SW', -1, -1], ['W', -1, 0], ['NW', -1, 1]];
const KEYS = { 0: { 1: 'KeyW', '-1': 'KeyS' } };
function keysFor(ix, iy) { const k = []; if (iy > 0) k.push('KeyW'); if (iy < 0) k.push('KeyS'); if (ix > 0) k.push('KeyD'); if (ix < 0) k.push('KeyA'); return k; }
function summarize(arr) { const a = arr.map(Math.abs); a.sort((x, y) => x - y); return { n: a.length, mean: +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(1), p90: +a[Math.floor(a.length * 0.9)].toFixed(1), max: +a[a.length - 1].toFixed(1) }; }
const POS = [[-3.8, 5], [0, 8], [3.8, 11], [-4, 12.5], [4, 3.5], [0, 12]];

(async () => {
  const out = { label: LABEL, when: new Date().toISOString() };

  // A) toetsenbord: ingegeven vs. werkelijke richting
  if (ONLY.includes('A')) {
    const { br, p, errs } = await boot();
    const dev = [], devP = [], rows = [];
    for (const [px, pz] of POS) for (const [name, ix, iy] of DIRS) {
      await place(p, px, pz);
      await p.evaluate(SNAP);
      for (const k of keysFor(ix, iy)) await p.keyboard.down(k);
      await p.waitForTimeout(330);
      for (const k of keysFor(ix, iy)) await p.keyboard.up(k);
      const m = await p.evaluate(MEAS);
      if (m.dist < 0.3) { rows.push({ name, px, pz, stuck: true }); continue; }
      const act = Math.atan2(m.sx, -m.sy) * 180 / Math.PI, want = Math.atan2(ix, iy) * 180 / Math.PI;
      const d = wrap(act - want); dev.push(d); const wp = wrap(Math.atan2(m.wx, m.wz) * 180 / Math.PI - Math.atan2(-ix, iy) * 180 / Math.PI); devP.push(wp); rows.push({ name, px, pz, dev: +d.toFixed(1), devPitch: +wp.toFixed(1) });
    }
    out.keyboardDirPitch = summarize(devP);
    out.keyboardDir = { ...summarize(dev), rows };
    out.errs = (out.errs || []).concat(errs);
    await br.close();
    console.log('A keyboard dir', JSON.stringify(out.keyboardDir, (k, v) => k === 'rows' ? undefined : v));
  }

  // B) iPhone 13 touch-joystick: richting + jitter (rustende duim)
  async function touchSetup() {
    const c = await boot({ ...devices['iPhone 13'] });
    await c.p.evaluate(() => document.getElementById('partijpad').classList.add('force-touch', 'touch'));
    c.cdp = await c.ctx.newCDPSession(c.p);
    c.t = (type, x, y) => c.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    c.vp = c.p.viewportSize();
    return c;
  }
  async function joyOrigin(c) {
    const info = await c.p.evaluate(() => { const z = document.getElementById('joyzone'); const j = document.getElementById('joy'); const r = (z || j).getBoundingClientRect(); return { zone: !!z, x: r.left, y: r.top, w: r.width, h: r.height }; });
    if (info.zone) return { x: info.x + info.w * 0.45, y: info.y + info.h * 0.75, zone: true };
    return { x: info.x + info.w / 2, y: info.y + info.h / 2, zone: false };
  }
  if (ONLY.includes('B')) {
    const c = await touchSetup(); const { p } = c;
    const dev = [], rows = [];
    const R = 38;
    for (const [px, pz] of POS.slice(0, 4)) for (const [name, ix, iy] of DIRS) {
      await place(p, px, pz);
      const o = await joyOrigin(c);
      const n = Math.hypot(ix, iy);
      await c.t('touchStart', o.x, o.y); await sleep(40);
      await c.t('touchMove', o.x + ix / n * R, o.y - iy / n * R);
      await p.evaluate(SNAP);
      await sleep(330);
      const m = await p.evaluate(MEAS);
      await c.t('touchEnd'); await sleep(60);
      if (m.dist < 0.3) { rows.push({ name, px, pz, stuck: true }); continue; }
      const act = Math.atan2(m.sx, -m.sy) * 180 / Math.PI, want = Math.atan2(ix, iy) * 180 / Math.PI;
      const d = wrap(act - want); dev.push(d); rows.push({ name, px, pz, dev: +d.toFixed(1) });
    }
    out.touchDir = { ...summarize(dev), rows, floating: (await joyOrigin(c)).zone };
    console.log('B touch dir', JSON.stringify(out.touchDir, (k, v) => k === 'rows' ? undefined : v));
    // jitter: duim rust in de joystick, ±7px ruis, 1.2s
    await place(p, 0, 8);
    const o = await joyOrigin(c);
    await p.evaluate(`(() => { window.__trace = []; const h = __tienen.G.players.find(q => q.isHuman); window.__tr = setInterval(() => window.__trace.push([h.pos.x, h.pos.z, h.face]), 50); })()`);
    await c.t('touchStart', o.x, o.y);
    for (let i = 0; i < 24; i++) { await c.t('touchMove', o.x + (Math.random() * 14 - 7), o.y + (Math.random() * 14 - 7)); await sleep(50); }
    await c.t('touchEnd');
    const tr = await p.evaluate(`(() => { clearInterval(window.__tr); return window.__trace; })()`);
    let path = 0, turn = 0, lastA = null;
    for (let i = 1; i < tr.length; i++) { path += Math.hypot(tr[i][0] - tr[i - 1][0], tr[i][1] - tr[i - 1][1]); const dx = tr[i][0] - tr[i - 1][0], dz = tr[i][1] - tr[i - 1][1]; if (Math.hypot(dx, dz) > 0.01) { const a = Math.atan2(dx, dz) * 180 / Math.PI; if (lastA !== null) turn += Math.abs(wrap(a - lastA)); lastA = a; } }
    const net = tr.length ? Math.hypot(tr[tr.length - 1][0] - tr[0][0], tr[tr.length - 1][1] - tr[0][1]) : 0;
    out.touchJitter = { samples: tr.length, pathM: +path.toFixed(2), netM: +net.toFixed(2), totalTurnDeg: +turn.toFixed(0) };
    console.log('B jitter', JSON.stringify(out.touchJitter));
    out.errs = (out.errs || []).concat(c.errs);
    await c.br.close();
  }

  // C) iPhone: 90s spelsessie met duimen; tel ongevraagde wissels
  if (ONLY.includes('C')) {
    const c = await touchSetup(); const { p } = c;
    await p.evaluate(() => { const G = __tienen.G; G.partij.to = 99; });
    const vp = c.vp;
    const o = await joyOrigin(c);
    let requested = 0, strayTaps = 0, strayTwo = 0, joyDrags = 0, btn = 0;
    const t0 = Date.now(); let nextStray = t0 + 3500, nextTwo = t0 + 14000, nextSwitch = t0 + 25000;
    const dur = +(process.env.SESS || 90000);
    while (Date.now() - t0 < dur) {
      const now = Date.now();
      // duim 1: joystick sleep in willekeurige richting
      const a = Math.random() * Math.PI * 2, R = 30 + Math.random() * 25;
      await c.t('touchStart', o.x, o.y); await sleep(30);
      await c.t('touchMove', o.x + Math.cos(a) * R, o.y + Math.sin(a) * R); joyDrags++;
      await sleep(250 + Math.random() * 350);
      // knop: schot/pass/afpakken/sprint via echte DOM-knoppen (pointer events)
      const act = await p.evaluate(() => { const ids = ['btnPShoot', 'btnPPass', 'btnPTackle', 'btnPSprint']; const vis = ids.filter(i => { const b = document.getElementById(i); return b && b.offsetParent; }); return vis.length ? vis[Math.floor(Math.random() * vis.length)] : null; });
      await c.t('touchEnd'); await sleep(30);
      if (act && Math.random() < 0.5) { await p.locator('#' + act).dispatchEvent('pointerdown'); await sleep(120); await p.locator('#' + act).dispatchEvent('pointerup'); btn++; }
      // duim op het veld: losse tik (bijv. op een speler tikken)
      if (now > nextStray) { const x = 40 + Math.random() * (vp.width - 80), y = 150 + Math.random() * (vp.height * 0.4); await c.t('touchStart', x, y); await sleep(70); await c.t('touchEnd'); strayTaps++; nextStray = now + 3500 + Math.random() * 3000; }
      if (now > nextTwo) { const x = 100 + Math.random() * 150, y = 200 + Math.random() * 120; await c.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }, { x: x + 60, y: y + 10, id: 2 }] }); await sleep(70); await c.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); strayTwo++; nextTwo = now + 15000 + Math.random() * 6000; }
      if (now > nextSwitch) { const hasW = await p.evaluate(() => { const b = document.getElementById('btnPSwitch'); return !!(b && b.offsetParent); }); if (hasW) { await p.locator('#btnPSwitch').dispatchEvent('pointerdown'); await sleep(80); await p.locator('#btnPSwitch').dispatchEvent('pointerup'); requested++; nextSwitch = now + 25000; } }
      const st = await p.evaluate(() => __tienen.info().partij);
      if (!st) break;
    }
    const info = await p.evaluate(() => __tienen.info());
    const log = (info.partij && info.partij.switchLog) || [];
    const reqBtn = log.filter(l => l.type === undefined && l.by === 'SWITCH' && l.src === 'ui').length;
    out.touchSession = { seconds: Math.round((Date.now() - t0) / 1000), strayTaps, strayTwoFinger: strayTwo, joyDrags, btnTaps: btn, switchesTotal: log.length, switchesRequested: requested, switchesFromButton: reqBtn, switchesUnrequested: log.length - reqBtn, switchBy: log.reduce((m, l) => (m[l.by + ':' + l.src] = (m[l.by + ':' + l.src] || 0) + 1, m), {}) };
    console.log('C session', JSON.stringify(out.touchSession));
    out.errs = (out.errs || []).concat(c.errs);
    await c.br.close();
  }

  // D) toetsenbord: lopen terwijl een skill-cue aanstaat -> beslist de loop-toets de cue?
  if (ONLY.includes('D')) {
    const { br, p, errs } = await boot();
    let offers = 0, byMove = 0, ballLost = 0, jumpM = 0, n = 0;
    const jumps = [];
    for (let i = 0; i < 24; i++) {
      await place(p, (Math.random() - 0.5) * 6, 5 + Math.random() * 5);
      await p.evaluate(() => { const T = __tienen, G = T.G, h = G.players.find(q => q.isHuman); const f = G.players.find(o => o.team === 1); G.partij.carrier = h.i; T.ball.pos.set(h.pos.x, 0.11, h.pos.z + 0.36); f.pos.set(h.pos.x + 0.8, 0, h.pos.z + 1.0); f.goal.copy(f.pos); G.partij.lastDuel = -99; G.partij.kickoffT = -99; });
      // loop vooruit; cue verschijnt als verdediger dichtbij
      await p.keyboard.down('KeyW');
      let seen = false, before = null;
      for (let t = 0; t < 30; t++) {
        await sleep(40);
        const d = await p.evaluate(() => { const T = __tienen, h = T.G.players.find(q => q.isHuman); return { duel: !!T.G.duel, x: h.pos.x, z: h.pos.z, car: T.G.partij.carrier === h.i }; });
        if (d.duel && !seen) { seen = true; offers++; before = d; break; }
      }
      if (seen) {
        // speler wil gewoon een andere kant op sturen: toets A of D (zoals je doet)
        const key = Math.random() < 0.5 ? 'KeyA' : 'KeyD';
        await p.keyboard.up('KeyW'); await p.keyboard.down(key);
        await sleep(120);
        await p.keyboard.up(key);
        const r = await p.evaluate(() => { const T = __tienen, h = T.G.players.find(q => q.isHuman); return { log: T.info().partij.skillLog.slice(-1)[0], car: T.G.partij.carrier === h.i, x: h.pos.x, z: h.pos.z }; });
        if (r.log && ['LEFT', 'RIGHT', 'UP', 'DOWN'].includes(r.log.by)) byMove++;
        if (!r.car) ballLost++;
        jumps.push(Math.hypot(r.x - before.x, r.z - before.z));
      } else await p.keyboard.up('KeyW');
    }
    // idem met W / S (vooruit / achteruit)
    let byMoveWS = 0, offersWS = 0, lostWS = 0;
    for (let i = 0; i < 12; i++) {
      await place(p, (Math.random() - 0.5) * 6, 5 + Math.random() * 5);
      await p.evaluate(() => { const T = __tienen, G = T.G, h = G.players.find(q => q.isHuman); const f = G.players.find(o => o.team === 1); G.partij.carrier = h.i; T.ball.pos.set(h.pos.x, 0.11, h.pos.z + 0.36); f.pos.set(h.pos.x + 0.8, 0, h.pos.z + 1.0); f.goal.copy(f.pos); G.partij.lastDuel = -99; G.partij.kickoffT = -99; });
      await p.keyboard.down('KeyD'); let seen = false;
      for (let t = 0; t < 30 && !seen; t++) { await sleep(40); seen = await p.evaluate(() => !!__tienen.G.duel); }
      if (seen) { offersWS++; await p.keyboard.up('KeyD'); await p.keyboard.down('KeyS'); await sleep(100); await p.keyboard.up('KeyS'); const r = await p.evaluate(() => { const T = __tienen, h = T.G.players.find(q => q.isHuman); return { log: T.info().partij.skillLog.slice(-1)[0], car: T.G.partij.carrier === h.i }; }); if (r.log && ['LEFT', 'RIGHT', 'UP', 'DOWN'].includes(r.log.by)) byMoveWS++; if (!r.car) lostWS++; } else await p.keyboard.up('KeyD');
    }
    out.kbSkill = { offersAD: offers, resolvedByMoveKey: byMove, ballLostAD: ballLost, meanJumpM: jumps.length ? +(jumps.reduce((a, b) => a + b, 0) / jumps.length).toFixed(2) : 0, maxJumpM: jumps.length ? +Math.max(...jumps).toFixed(2) : 0, offersS: offersWS, resolvedByS: byMoveWS, ballLostS: lostWS };
    console.log('D kb skill', JSON.stringify(out.kbSkill));
    out.errs = (out.errs || []).concat(errs);
    await br.close();
  }

  // E) gamepad: trigger-sprint start ongevraagd een pass-lading; stick-klik wisselt
  if (ONLY.includes('E')) {
    const init = () => {
      const mk = (i, id) => ({ id, index: i, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })) });
      window.__pads = [mk(0, 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'), null, null, null];
      navigator.getGamepads = () => window.__pads;
      window.__ax = (a, v) => { window.__pads[0].axes[a] = v; };
      window.__btn = (b, on) => { const q = window.__pads[0].buttons[b]; q.pressed = on; q.value = on ? 1 : 0; };
    };
    const { br, p, errs } = await boot(null, init);
    let passes = 0, sprints = 0;
    for (let i = 0; i < 10; i++) {
      await place(p, 0, 6);
      await p.evaluate(() => { const T = __tienen, G = T.G, h = G.players.find(q => q.isHuman); G.partij.carrier = h.i; T.ball.pos.set(h.pos.x, 0.11, h.pos.z + 0.36); G.partij.lastDuel = 1e9; });
      await p.evaluate(() => { __ax(1, -1); __btn(7, true); }); sprints++;
      await sleep(1500);
      await p.evaluate(() => { __btn(7, false); __ax(1, 0); });
      await sleep(150);
      const r = await p.evaluate(() => { const T = __tienen, h = T.G.players.find(q => q.isHuman); return { car: T.G.partij.carrier === h.i }; });
      if (!r.car) passes++;
    }
    // zachte stick-ruis rond het midden (stick-drift 0.2)
    await place(p, 0, 6);
    await p.evaluate(`(() => { window.__trace = []; const h = __tienen.G.players.find(q => q.isHuman); window.__tr = setInterval(() => window.__trace.push([h.pos.x, h.pos.z]), 50); })()`);
    for (let i = 0; i < 20; i++) { await p.evaluate(() => { __ax(0, (Math.random() - 0.5) * 0.64); __ax(1, (Math.random() - 0.5) * 0.64); }); await sleep(50); }
    await p.evaluate(() => { __ax(0, 0); __ax(1, 0); });
    const tr = await p.evaluate(`(() => { clearInterval(window.__tr); return window.__trace; })()`);
    let path = 0; for (let i = 1; i < tr.length; i++) path += Math.hypot(tr[i][0] - tr[i - 1][0], tr[i][1] - tr[i - 1][1]);
    out.padChecks = { sprintsWithTrigger: sprints, ballLostWhileSprinting: passes, stickNoisePathM: +path.toFixed(2) };
    console.log('E pad', JSON.stringify(out.padChecks));
    out.errs = (out.errs || []).concat(errs);
    await br.close();
  }

  fs.writeFileSync(`docs/steer-${LABEL}.json`, JSON.stringify(out, null, 1));
  console.log('ERRS', JSON.stringify(out.errs || []));
})();
