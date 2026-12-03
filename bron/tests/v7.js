// v7-metingen: afschermen, timed finish, slim wisselen, muurtje, jockey, trucjes, layout (toetsenbord / iPhone 13 / pad)
const { chromium, devices } = require('playwright');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8931/';
const ONLY = (process.env.ONLY || 'L,T,B,C,J,E,D,P').split(',');
const N = +(process.env.N || 16);
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const Q = 'nosw&nointro&unlock&mode=partij&n=3&to=99';
const OUTF = process.env.OUTF || 'docs/v7-metingen.json';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function boot(ctxOpts, init, q) {
  const br = await chromium.launch({ args: GL });
  const ctx = await br.newContext(ctxOpts || { viewport: { width: 1280, height: 720 } });
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PE ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL + '?' + (q || Q), { waitUntil: 'load' });
  await p.waitForTimeout(1800);
  return { br, ctx, p, errs };
}
const setS = (p, k, v) => p.evaluate(([k, v]) => { __tienen.G.settings[k] = v; }, [k, v]);
// scenario: mens met/zonder bal, één actieve tegenstander, rest bevroren
async function scene(p, o) {
  await p.waitForFunction(() => __tienen.G.phase === 'live' || __tienen.G.phase === 'shot', null, { timeout: 8000 }).catch(() => { });
  await p.evaluate(o => {
    const T = __tienen, G = T.G, P = G.partij, h = G.players.find(q => q.isHuman);
    G.phase = 'live'; G.duel = null; P.lastDuel = 1e9; P.joy = { x: 0, z: 0 }; P.kickoffT = -99; P.nextTackle = 0;
    P.finish = null; P.charge = null; P.chargePass = null; P.burst = null; P.wall = null; P.trickBall = null; P.lastSwitchAt = -99; P.switchGraceUntil = 0; P.trickCd = 0; P.arrowDown = {};
    h.pos.set(o.hx, 0, o.hz); h.goal.copy(h.pos); h.stunUntil = 0; h.face = o.hface || 0; h.tackleCd = 0;
    P.vx = P.vz = 0;
    const foes = G.players.filter(q => q.team !== h.team), mates = G.players.filter(q => q.team === h.team && !q.isHuman);
    mates.forEach((m, i) => { m.pos.set(o.mates ? o.mates[i][0] : 4.6, 0, o.mates ? o.mates[i][1] : 1 + i); m.goal.copy(m.pos); m.stunUntil = o.mates ? 0 : G.gt + 999; });
    foes.forEach((f, i) => { const a = o.foes && o.foes[i]; f.pos.set(a ? a[0] : -4.6, 0, a ? a[1] : 14 - i); f.goal.copy(f.pos); f.stunUntil = a ? 0 : G.gt + 999; f._aiAt = G.gt + (o.aiWait || 0); });
    if (o.ball === 'human') { P.carrier = h.i; T.ball.pos.set(h.pos.x, 0.11, h.pos.z + 0.3); }
    else if (o.ball === 'foe0') { const f = foes[0]; P.carrier = f.i; T.ball.pos.set(f.pos.x, 0.11, f.pos.z - 0.3); }
    else { P.carrier = null; T.ball.pos.set(o.bx != null ? o.bx : -4, 0.11, o.bz != null ? o.bz : 13); }
    T.ball.vel.set(0, 0, 0); T.ball.state = 'live'; T.ball.held = null; T.ball.lastToucher = P.carrier == null ? -1 : P.carrier;
    G._camSnap = true;
  }, o);
  await sleep(120);
}
const hasBall = p => p.evaluate(() => { const G = __tienen.G, h = G.players.find(q => q.isHuman); return G.partij.carrier === h.i; });

(async () => {
  const out = fs.existsSync(OUTF) ? JSON.parse(fs.readFileSync(OUTF, 'utf8')) : {};
  out.when = new Date().toISOString();

  // L) layout iPhone 13 portrait: geen overlap tussen knoppen / veegzone / joystickzone
  if (ONLY.includes('L')) {
    const { br, p, errs } = await boot({ ...devices['iPhone 13'] });
    const res = {};
    for (const st of ['met bal', 'zonder bal']) {
      await scene(p, { hx: 0, hz: 6, ball: st === 'met bal' ? 'human' : 'none' });
      await p.evaluate(() => { const pad = document.getElementById('partijpad'); pad.classList.add('force-touch'); });
      await sleep(600);
      const rects = await p.evaluate(() => {
        const r = {}; for (const id of ['btnPShoot', 'btnPTackle', 'btnPPass', 'btnPLoft', 'btnPSwitch', 'btnPSprint', 'btnPShield', 'swipezone', 'joyzone', 'pscore', 'stamwrap']) {
          const e = document.getElementById(id); if (!e || !e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
          const b = e.getBoundingClientRect(); if (b.width < 2) continue; r[id] = [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)];
        } return { r, W: innerWidth, H: innerHeight };
      });
      const ov = []; const ids = Object.keys(rects.r).filter(k => k !== 'joyzone');
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
        const a = rects.r[ids[i]], b = rects.r[ids[j]];
        if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) ov.push(ids[i] + '×' + ids[j]);
      }
      const off = ids.filter(k => { const a = rects.r[k]; return a[0] < 0 || a[1] < 0 || a[2] > rects.W || a[3] > rects.H; });
      res[st] = { rects: rects.r, overlaps: ov, offscreen: off };
    }
    res.errs = errs; out.layout = res; console.log('L', JSON.stringify(res));
    await br.close();
  }

  // T) trucjes: pijltje kort tikken (kb), vasthouden = lopen; veegzone (iPhone); rechterstick (pad)
  if (ONLY.includes('T')) {
    const { br, p, errs } = await boot();
    const r = { tapTricks: 0, tapN: 0, holdMoved: 0, holdTricks: 0, voorbij: 0, nearN: 0 };
    for (let i = 0; i < 12; i++) {
      await scene(p, { hx: 0, hz: 6, ball: 'human', foes: [[0, 7.3]], aiWait: 9 });
      const n0 = await p.evaluate(() => (__tienen.G.partij.trickLog || []).length);
      await p.keyboard.down(i % 2 ? 'ArrowLeft' : 'ArrowRight'); await sleep(90); await p.keyboard.up(i % 2 ? 'ArrowLeft' : 'ArrowRight');
      await sleep(250);
      const L = await p.evaluate(() => __tienen.G.partij.trickLog || []);
      r.tapN++; if (L.length > n0) { r.tapTricks++; const t = L[L.length - 1]; if (t.near) { r.nearN++; if (t.ok) r.voorbij++; } }
    }
    for (let i = 0; i < 6; i++) {
      await scene(p, { hx: 0, hz: 5, ball: 'human' });
      const z0 = await p.evaluate(() => __tienen.G.players.find(q => q.isHuman).pos.z);
      const n0 = await p.evaluate(() => (__tienen.G.partij.trickLog || []).length);
      await p.keyboard.down('ArrowUp'); await sleep(700); await p.keyboard.up('ArrowUp'); await sleep(150);
      const z1 = await p.evaluate(() => __tienen.G.players.find(q => q.isHuman).pos.z);
      const n1 = await p.evaluate(() => (__tienen.G.partij.trickLog || []).length);
      if (z1 - z0 > 0.6) r.holdMoved++; if (n1 > n0) r.holdTricks++;
    }
    r.holdN = 6; r.errs = errs; await br.close();
    // iPhone veegzone
    const b2 = await boot({ ...devices['iPhone 13'] });
    const pp = b2.p; const cdp = await b2.ctx.newCDPSession(pp);
    const sw = { n: 0, tricks: 0, dirs: [] };
    for (const [dx, dy, d] of [[60, 0, 'RIGHT'], [-60, 0, 'LEFT'], [0, -60, 'UP'], [0, 60, 'DOWN'], [70, 5, 'RIGHT'], [-70, -4, 'LEFT']]) {
      await scene(pp, { hx: 0, hz: 6, ball: 'human' });
      await pp.evaluate(() => document.getElementById('partijpad').classList.add('force-touch'));
      await sleep(250);
      const z = await pp.evaluate(() => { const b = document.getElementById('swipezone').getBoundingClientRect(); return { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, ok: b.width > 20 }; });
      const n0 = await pp.evaluate(() => (__tienen.G.partij.trickLog || []).length);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: z.x, y: z.y, id: 1 }] });
      for (let k = 1; k <= 4; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: z.x + dx * k / 4, y: z.y + dy * k / 4, id: 1 }] }); await sleep(20); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(200);
      const L = await pp.evaluate(() => __tienen.G.partij.trickLog || []);
      sw.n++; if (L.length > n0) { sw.tricks++; sw.dirs.push(L[L.length - 1].dir + (L[L.length - 1].dir === d ? '✓' : '✗' + d)); }
    }
    sw.errs = b2.errs; await b2.br.close();
    // pad: rechterstick-flick = truc, LT = scherm
    const PADMOCK = `(() => { const st = { axes: [0,0,0,0], buttons: Array.from({length: 17}, () => ({ pressed: false, value: 0 })) };
      window.__pad = st; navigator.getGamepads = () => [{ id: 'mock', index: 0, connected: true, mapping: 'standard', axes: st.axes, buttons: st.buttons, timestamp: performance.now() }]; })()`;
    const b3 = await boot(null, PADMOCK);
    const pd = { flicks: 0, tricks: 0, shieldOn: 0 };
    for (let i = 0; i < 6; i++) {
      await scene(b3.p, { hx: 0, hz: 6, ball: 'human' });
      const n0 = await b3.p.evaluate(() => (__tienen.G.partij.trickLog || []).length);
      await b3.p.evaluate(i => { __pad.axes[2] = i % 2 ? -1 : 1; }, i); await sleep(150);
      await b3.p.evaluate(() => { __pad.axes[2] = 0; }); await sleep(250);
      const n1 = await b3.p.evaluate(() => (__tienen.G.partij.trickLog || []).length);
      pd.flicks++; if (n1 > n0) pd.tricks++;
    }
    await scene(b3.p, { hx: 0, hz: 6, ball: 'human', foes: [[0, 7.2]], aiWait: 9 });
    await b3.p.evaluate(() => { __pad.buttons[6].pressed = true; __pad.buttons[6].value = 1; }); await sleep(400);
    pd.shieldOn = await b3.p.evaluate(() => !!__tienen.G.partij.shielding);
    await b3.p.evaluate(() => { __pad.buttons[6].pressed = false; __pad.buttons[6].value = 0; }); await sleep(200);
    pd.shieldOff = await b3.p.evaluate(() => !__tienen.G.partij.shielding);
    pd.sprintFromLT = await b3.p.evaluate(() => !!__tienen.G.partij.sprint);
    pd.errs = b3.errs; await b3.br.close();
    out.tricks = { kb: r, swipe: sw, pad: pd }; console.log('T', JSON.stringify(out.tricks));
  }

  // B) balbehoud met vs zonder afschermen (4 s naast een drukzetter)
  if (ONLY.includes('B')) {
    const { br, p, errs } = await boot();
    const res = {};
    for (const mode of ['zonder', 'met']) {
      let kept = 0, tsum = 0;
      for (let i = 0; i < N; i++) {
        await scene(p, { hx: 0, hz: 6, ball: 'human', foes: [[0.2, 6.9]] });
        if (mode === 'met') await p.keyboard.down('KeyL');
        await p.keyboard.down('KeyW');
        const t0 = Date.now(); let lost = false, side = 'KeyA';
        while (Date.now() - t0 < 4000) {
          await p.keyboard.down(side); await sleep(250); await p.keyboard.up(side); side = side === 'KeyA' ? 'KeyD' : 'KeyA';
          if (!(await hasBall(p))) { lost = true; break; }
          if (Date.now() - t0 > 4000) break;
        }
        tsum += (Date.now() - t0) / 1000;
        await p.keyboard.up('KeyW');
        if (mode === 'met') await p.keyboard.up('KeyL');
        if (!lost) kept++;
      }
      const LL = await p.evaluate(() => __tienen.G.partij.lossLog || []);
      res[mode] = { n: N, behouden4s: kept, pct: Math.round(kept / N * 100), verliesRedenen: LL.reduce((a, l) => { const k = l.why || l.to; a[k] = (a[k] || 0) + 1; return a; }, {}) };
      await p.evaluate(() => { __tienen.G.partij.lossLog = []; });
    }
    res.errs = errs; out.shield = res; console.log('B', JSON.stringify(res));
    await br.close();
  }

  // C) timed finish: schot laden tot ~70%, loslaten, dan tik op een willekeurig moment (0,04-0,40 s) of geen tik
  if (ONLY.includes('C')) {
    const { br, p, errs } = await boot();
    const res = {};
    for (const aim of ['hulp', 'hand']) {
      await setS(p, 'aim', aim);
      const rows = [];
      for (let i = 0; i < N * 2; i++) {
        await scene(p, { hx: (i % 3 - 1) * 1.8, hz: 7.5, ball: 'human', foes: [[0, 13.8]], aiWait: 99 });
        await p.evaluate(() => { const G = __tienen.G; const f = G.players.find(q => q.team === 1 && q.lastMan) || G.players.find(q => q.team === 1); f.lastMan = true; });
        const s0 = await p.evaluate(() => __tienen.G.partij.score[0]);
        const tap = i % 4 === 3 ? null : 0.04 + Math.random() * 0.36;
        const aimKey = [['KeyW', 'KeyA'], ['KeyW', 'KeyD'], ['KeyW']][i % 3];
        for (const k of aimKey) await p.keyboard.down(k);
        await p.keyboard.down('Space'); await sleep(720); await p.keyboard.up('Space');
        if (tap != null) { await sleep(tap * 1000); await p.keyboard.down('Space'); await sleep(40); await p.keyboard.up('Space'); }
        await sleep(Math.max(0, 450 - (tap || 0) * 1000));
        for (const k of aimKey) await p.keyboard.up(k);
        await sleep(1100);
        const r = await p.evaluate(() => { const P = __tienen.G.partij; const f = (P.finishLog || [])[P.finishLog.length - 1]; return { f, s: P.score[0], ls: P.lastShot }; });
        rows.push({ tap, q: r.f ? r.f.q : 'geen', goal: r.s > s0, on: r.ls && r.ls.onTarget, spd: r.ls && r.ls.spd });
        await p.waitForFunction(() => __tienen.G.phase === 'live', null, { timeout: 6000 }).catch(() => { });
        await sleep(300);
      }
      const by = {}; for (const r of rows) { const k = r.q || 'geen tik'; by[k] = by[k] || { n: 0, goals: 0, op: 0, spd: 0 }; by[k].n++; if (r.goal) by[k].goals++; if (r.on) by[k].op++; by[k].spd += r.spd || 0; }
      for (const k in by) { by[k].goalPct = Math.round(by[k].goals / by[k].n * 100); by[k].opDoelPct = Math.round(by[k].op / by[k].n * 100); by[k].snelheid = +(by[k].spd / by[k].n).toFixed(1); delete by[k].spd; delete by[k].op; }
      const tapped = rows.filter(r => r.tap != null);
      res[aim] = { n: rows.length, timedVanWillekeurigeTik: Math.round(tapped.filter(r => r.q === 'timed').length / tapped.length * 100) + '%', perUitkomst: by };
    }
    await setS(p, 'aim', 'hulp');
    res.errs = errs; out.finish = res; console.log('C', JSON.stringify(res));
    await br.close();
  }

  // J) jockey: afpakken na 0,6 s jockeyen vs meteen afpakken
  if (ONLY.includes('J')) {
    const { br, p, errs } = await boot();
    const res = {};
    for (const mode of ['los', 'jockey']) {
      let ok = 0, n = 0;
      for (let i = 0; i < N; i++) {
        await scene(p, { hx: 0, hz: 7.6, ball: 'foe0', foes: [[0, 8.6]], aiWait: 99 });
        await p.evaluate(() => { const G = __tienen.G; G.players.forEach(q => { if (q.team === 1) q.stunUntil = q.i === G.partij.carrier ? 0 : G.gt + 99; }); });
        if (mode === 'jockey') { await p.keyboard.down('KeyL'); await sleep(650); }
        const n0 = await p.evaluate(() => (__tienen.G.partij.tackleLog || []).length);
        await p.keyboard.down('Space'); await sleep(50); await p.keyboard.up('Space');
        if (mode === 'jockey') await p.keyboard.up('KeyL');
        await sleep(400);
        const L = await p.evaluate(() => __tienen.G.partij.tackleLog || []);
        if (L.length > n0) { n++; if (L[L.length - 1].ok) ok++; }
      }
      res[mode] = { pogingen: n, gelukt: ok, pct: n ? Math.round(ok / n * 100) : null };
    }
    // vertraging van de drager door jockeyen (m/s)
    for (const mode of ['los', 'jockey']) {
      await scene(p, { hx: 0, hz: 6.0, ball: 'foe0', foes: [[0, 8.4]], aiWait: 99 });
      if (mode === 'jockey') await p.keyboard.down('KeyL');
      const a = await p.evaluate(() => { const G = __tienen.G; const c = G.players[G.partij.carrier]; return c ? [c.pos.x, c.pos.z, performance.now()] : null; });
      await sleep(800);
      const b = await p.evaluate(() => { const G = __tienen.G; const c = G.players[G.partij.carrier]; return c ? [c.pos.x, c.pos.z, performance.now()] : null; });
      if (mode === 'jockey') await p.keyboard.up('KeyL');
      res['dragerSnelheid_' + mode] = a && b ? +(Math.hypot(b[0] - a[0], b[1] - a[1]) / ((b[2] - a[2]) / 1000)).toFixed(2) : null;
    }
    res.errs = errs; out.jockey = res; console.log('J', JSON.stringify(res));
    await br.close();
  }

  // E) muurtje: pass tegen de stoeprand (geen ploegmaat die kant op)
  if (ONLY.includes('E')) {
    const { br, p, errs } = await boot();
    const res = { recht: { n: 0, bots: 0, terug: 0 }, schuin: { n: 0, bots: 0, terug: 0 } };
    for (const kind of ['recht', 'schuin']) for (let i = 0; i < 8; i++) {
      // speler links op het veld (x>0 = scherm-links), pass naar scherm-links = stoeprand
      await scene(p, { hx: 3.4, hz: 6, ball: 'human', mates: [[-3, 3], [-3.5, 9]] });
      const w0 = await p.evaluate(() => (__tienen.G.partij.wallLog || []).length);
      await p.keyboard.down('KeyA'); if (kind === 'schuin') await p.keyboard.down('KeyW');
      await sleep(80); await p.keyboard.down('KeyJ'); await sleep(260); await p.keyboard.up('KeyJ');
      await p.keyboard.up('KeyA');
      if (kind === 'recht') { if (kind === 'schuin') { } }
      await sleep(kind === 'schuin' ? 1600 : 1300);
      if (kind === 'schuin') await p.keyboard.up('KeyW');
      const L = await p.evaluate(() => __tienen.G.partij.wallLog || []);
      res[kind].n++; if (L.length > w0) { res[kind].bots++; if (L[L.length - 1].back === 'self' || L[L.length - 1].back === 'mate') res[kind].terug++; }
    }
    res.errs = errs; out.muurtje = res; console.log('E', JSON.stringify(res));
    await br.close();
  }

  // D) slim wisselen: 90 s met willekeurig toetsenbord-spel (auto) + 45 s met 'zelf'
  if (ONLY.includes('D')) {
    const res = {};
    for (const mode of ['auto', 'zelf']) {
      const { br, p, errs } = await boot(null, `localStorage.setItem('tienen_asw', '${mode}')`);
      const dur = mode === 'auto' ? 90000 : 45000;
      const t0 = Date.now(); const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
      let k = null;
      while (Date.now() - t0 < dur) {
        if (k) await p.keyboard.up(k);
        k = keys[Math.floor(Math.random() * 4)]; await p.keyboard.down(k);
        if (Math.random() < 0.35) { await p.keyboard.down('KeyJ'); await sleep(120); await p.keyboard.up('KeyJ'); }
        if (Math.random() < 0.15) { await p.keyboard.down('Space'); await sleep(80); await p.keyboard.up('Space'); }
        await sleep(400 + Math.random() * 500);
      }
      if (k) await p.keyboard.up(k);
      const L = await p.evaluate(() => __tienen.G.partij.switchLog || []);
      const ai = await p.evaluate(() => { const P = __tienen.G.partij; const pl = (P.passLog || []).filter(x => !x.human); return { aiPasses: pl.length, aiMuurtjes: pl.filter(x => x.wall).length, stoepBotsingen: (P.wallLog || []).length, terugBijZelfOfMaat: (P.wallLog || []).filter(w => w.back === 'self' || w.back === 'mate').length, verlorenDoorTackle: (P.lossLog || []).filter(l => l.why === 'tackle').length, goals: P.score }; });
      const auto = L.filter(s => String(s.src).startsWith('auto'));
      let ping = 0; for (let i = 1; i < auto.length; i++) if (auto[i].to === auto[i - 1].from && auto[i].gt - auto[i - 1].gt < 2.0) ping++;
      let minGap = 99; for (let i = 1; i < L.length; i++) minGap = Math.min(minGap, L[i].gt - L[i - 1].gt);
      res[mode] = { seconden: dur / 1000, wissels: L.length, auto: auto.length, naPass: auto.filter(s => s.src === 'auto-pass').length, verdedigend: auto.filter(s => s.src === 'auto-def').length,
        perMinuut: +(auto.length / (dur / 60000)).toFixed(1), heenEnWeerBinnen2s: ping, kortsteTussenWissels: +minGap.toFixed(2), ...ai, errs };
      await br.close();
    }
    out.switching = res; console.log('D', JSON.stringify(res));
  }

  // P) regressie: v6-sturing (kort): pijltjes vasthouden loopt nog de goede kant op
  if (ONLY.includes('P')) {
    const { br, p, errs } = await boot();
    const r = [];
    for (const [key, ax, az] of [['ArrowUp', 0, 1], ['ArrowLeft', 1, 0], ['ArrowRight', -1, 0], ['ArrowDown', 0, -1], ['KeyW', 0, 1], ['KeyD', -1, 0]]) {
      await scene(p, { hx: 0, hz: 7, ball: 'none' });
      const a = await p.evaluate(() => { const h = __tienen.G.players.find(q => q.isHuman); return [h.pos.x, h.pos.z]; });
      await p.keyboard.down(key); await sleep(600); await p.keyboard.up(key);
      const b = await p.evaluate(() => { const h = __tienen.G.players.find(q => q.isHuman); return [h.pos.x, h.pos.z]; });
      const dx = b[0] - a[0], dz = b[1] - a[1]; const ang = Math.round(Math.acos((dx * ax + dz * az) / (Math.hypot(dx, dz) || 1)) * 180 / Math.PI);
      r.push({ key, dist: +Math.hypot(dx, dz).toFixed(2), afwijkingGraden: ang });
    }
    out.steerCheck = { rows: r, errs }; console.log('P', JSON.stringify(out.steerCheck));
    await br.close();
  }
  fs.writeFileSync(OUTF, JSON.stringify(out, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
