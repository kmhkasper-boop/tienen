// v8-metingen: tienen vrij (toetsenbord / iPhone 13 / pad), stats, oudere spelers + rooster
const { chromium, devices } = require('playwright');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8931/';
const ONLY = (process.env.ONLY || 'S,K,Z,P,I,M').split(',');
const N = +(process.env.N || 10);
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const OUTF = process.env.OUTF || 'docs/v8-metingen.json';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PADMOCK = `(() => { const st = { axes: [0,0,0,0], buttons: Array.from({length: 17}, () => ({ pressed: false, value: 0 })) };
  window.__pad = st; navigator.getGamepads = () => [{ id: 'mock', index: 0, connected: true, mapping: 'standard', axes: st.axes, buttons: st.buttons, timestamp: performance.now() }]; })()`;

async function boot(q, ctxOpts, init) {
  const br = await chromium.launch({ args: GL });
  const ctx = await br.newContext(ctxOpts || { viewport: { width: 1280, height: 720 } });
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PE ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL + '?' + q, { waitUntil: 'load' });
  await p.waitForTimeout(1500);
  return { br, ctx, p, errs };
}
// scène: jij (veldspeler) met de bal, één ploegmaat op een vaste plek, keeper op de lijn
async function scene(p, o) {
  await p.evaluate(() => { if (!__tienen.G.partij) { __tienen.G._lastTienen = null; __tienen.startGame('alone', [{ src: 'any' }]); } });
  await p.waitForFunction(() => __tienen.G.partij && __tienen.G.phase === 'live', null, { timeout: 15000 }).catch(() => { });
  return p.evaluate(o => {
    const T = __tienen, G = T.G, P = G.partij;
    const field = G.players.filter(q => q.i !== G.keeper);
    let h = field.find(q => q.isHuman) || field[0];
    for (const q of G.players) { q.isHuman = false; q.src = null; } h.isHuman = true; h.src = 'any';
    G.phase = 'live'; G.duel = null; P.kickoffT = -99; P.finish = null; P.charge = null; P.chargePass = null; P.burst = null; P.volley = null; P.airPass = null;
    P.lastSwitchAt = -99; P.switchGraceUntil = 0; P.trickCd = 0; P.arrowDown = {}; P.vx = P.vz = 0; P.nextGrab = G.gt + 99;
    h.pos.set(o.hx, 0, o.hz); h.goal.copy(h.pos); h.stunUntil = 0; h.face = Math.PI;
    const mates = field.filter(q => q !== h);
    mates.forEach((m, i) => { const a = o.mates[i] || [4.5, 12]; m.pos.set(a[0], 0, a[1]); m.goal.copy(m.pos); m.home.copy(m.pos); m.stunUntil = i === 0 ? G.gt + (o.mateFree ? 0 : 0.01) : G.gt + 999; m._aiAt = G.gt + 99; m._catchAt = null; });
    const k = G.players[G.keeper]; k.pos.set(0, 0, 0.6); k.goal.copy(k.pos); k.points = Math.max(k.points, 6);
    P.carrier = h.i; T.ball.pos.set(h.pos.x, 0.11, h.pos.z - 0.4); T.ball.vel.set(0, 0, 0); T.ball.state = 'live'; T.ball.held = null; T.ball.lastToucher = h.i; T.ball.scoreklaar = false;
    G._camSnap = true;
    return { h: h.i, mate: mates[0].i, dx: mates[0].pos.x - h.pos.x, dz: mates[0].pos.z - h.pos.z };
  }, o);
}
const st = p => p.evaluate(() => { const G = __tienen.G, P = G.partij; if (!P) return { gone: true }; const h = G.players.find(q => q.isHuman); return { ph: G.phase, sk: __tienen.ball.scoreklaar, hum: h ? h.i : -1, car: P.carrier, vol: !!P.volley, shots: P.shotLog.length, last: P.shotLog[P.shotLog.length - 1] || null, air: P.airLog[P.airLog.length - 1] || null, keeper: G.keeper }; });
async function tapKey(p, k, ms = 60) { await p.keyboard.down(k); await sleep(ms); await p.keyboard.up(k); }
function dirKeys(dx, dz) { const k = []; if (dx > 0.4) k.push('KeyD'); if (dx < -0.4) k.push('KeyA'); if (dz < -0.4) k.push('KeyW'); if (dz > 0.4) k.push('KeyS'); return k; }
async function waitFor(p, fn, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { const s = await st(p); if (fn(s)) return s; await sleep(60); } return st(p); }
async function settle(p) { await sleep(400); await p.waitForFunction(() => !__tienen.G.partij || __tienen.G.phase === 'live', null, { timeout: 15000 }).catch(() => { }); }

(async () => {
  const out = fs.existsSync(OUTF) ? JSON.parse(fs.readFileSync(OUTF, 'utf8')) : {};
  out.version = null;

  // S) rooster + vrijspelen (?tijd / ?dag); ?unlock speelt vrij maar passeert het rooster niet
  if (ONLY.includes('S')) {
    const cases = [['di', '10:00'], ['di', '16:00'], ['wo', '13:00'], ['vr', '19:15'], ['za', '10:30'], ['za', '19:00'], ['zo', '14:00'], ['ma', '22:30']];
    const res = { tabel: {}, unlockRespecteertRooster: null, zonderUnlock: null };
    let errsAll = [];
    for (const [d, t] of cases) {
      const { br, p, errs } = await boot(`nosw&nointro&unlock&dag=${d}&tijd=${t}`);
      const r = await p.evaluate(() => { const T = __tienen; return Object.fromEntries(['lotte', 'daan', 'ruben', 'noor'].map(id => { const a = T.availability(id); return [id, (a.ok ? 'JA ' : 'nee ') + (a.ico || '') + ' ' + a.txt + ' | kies=' + T.canPlay(id)]; })); });
      res.tabel[d + ' ' + t] = r; out.version = await p.evaluate(() => __tienen.version);
      if (d === 'di' && t === '10:00') {
        res.unlockRespecteertRooster = await p.evaluate(() => { const T = __tienen; const ok = T.selectKid('lotte'); return { lotteUnlocked: T.PROG.unlocked.includes('lotte') || T.PROG.cheat, selectLotteGelukt: ok, canPlay: T.canPlay('lotte') }; });
        await p.click('#btnPick'); await sleep(500);
        res.pickKaart = await p.evaluate(() => [...document.querySelectorAll('#pickGrid2 .pickcell')].map(c => c.className.replace('pickcell', '').trim() + ' | ' + c.innerText.replace(/\n/g, ' ')));
      }
      errsAll.push(...errs); await br.close();
    }
    { const { br, p, errs } = await boot('nosw&nointro&dag=zo&tijd=14:00');
      await p.evaluate(() => { localStorage.removeItem('tienen_prog'); });
      await p.reload(); await sleep(1200);
      res.zonderUnlock = await p.evaluate(() => { const T = __tienen; const o = {}; for (const id of ['lotte', 'daan', 'ruben', 'noor']) o[id] = { unlocked: T.PROG.unlocked.includes(id), kies: T.canPlay(id) }; return o; });
      // vrijspelen: na 2 potjes Lotte, na 4 Daan, level 3 = Ruben, na 6 Noor
      res.vrijspelen = await p.evaluate(() => { const T = __tienen, o = []; for (let i = 1; i <= 6; i++) { T.recordMatch('fenna', 0); o.push(i + ' potjes: ' + ['lotte', 'daan', 'ruben', 'noor'].filter(id => T.PROG.unlocked.includes(id)).join(',') + ' (fenna lv ' + T.PROG.players.fenna.level + ')'); } return o; });
      errsAll.push(...errs); await br.close(); }
    res.errs = errsAll; out.rooster = res; console.log('S', JSON.stringify(res, null, 1));
  }

  // K) toetsenbord: hoog overspelen (K) -> scoreklaar -> pijltje = kop/hak/omhaal; slim wisselen naar de ontvanger
  async function kbRun(asw) {
    const { br, p, errs } = await boot('nosw&nointro&unlock&mode=alone&fk=ai&pc=3&kid=fenna', null, `localStorage.setItem('tienen_asw', '${asw}'); localStorage.setItem('tienen_aim', 'hulp')`);
    const r = { pogingen: 0, luchtpassAan: 0, wisselNaarOntvanger: 0, afrondingen: {}, goals: 0, punten: 0, telt_niet: 0, perfect: 0, uitkomst: [] };
    const finKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    for (let i = 0; i < N; i++) {
      const mates = [[i % 2 ? -2.6 : 2.6, 4.6 + (i % 3) * 0.6]];
      const sc = await scene(p, { hx: (i % 2 ? 1.2 : -1.2), hz: 8.2, mates, mateFree: true });
      const keys = dirKeys(sc.dx, sc.dz);
      for (const k of keys) await p.keyboard.down(k);
      await sleep(140); await tapKey(p, 'KeyK', 70);
      for (const k of keys) await p.keyboard.up(k);
      r.pogingen++;
      const s1 = await waitFor(p, s => s.sk || s.gone || s.ph === 'dead', 2500);
      if (s1.sk) {
        r.luchtpassAan++;
        if (s1.hum === sc.mate) r.wisselNaarOntvanger++;
        if (asw === 'zelf') { await tapKey(p, 'Tab'); await sleep(120); }
        await sleep(160);
        const fk = finKeys[i % finKeys.length];
        await tapKey(p, fk, 60);
        const s2 = await waitFor(p, s => s.gone || s.ph === 'dead', 4000);
        const L = s2.last || {};
        r.afrondingen[L.type] = (r.afrondingen[L.type] || 0) + 1;
        if (typeof L.goal === 'number') { r.goals++; r.punten += L.goal; }
        if (L.perfect) r.perfect++;
        r.uitkomst.push((L.type || '?') + ':' + L.goal);
      } else r.uitkomst.push('luchtpass mislukt');
      await settle(p);
    }
    // zonder luchtpass schieten: telt niet
    const sc = await scene(p, { hx: 0.3, hz: 5.0, mates: [[4.5, 12]] });
    await p.keyboard.down('KeyW'); await sleep(100);
    await p.keyboard.down('Space'); await sleep(420); await p.keyboard.up('Space'); await sleep(120); await tapKey(p, 'Space', 50);
    await p.keyboard.up('KeyW');
    const s3 = await waitFor(p, s => s.gone || s.ph === 'dead', 4000);
    r.schotZonderLuchtpass = s3.last ? { scoreklaar: s3.last.sk, uitkomst: s3.last.goal } : null;
    r.errs = errs; await br.close(); return r;
  }
  if (ONLY.includes('K')) { out.toetsenbord = await kbRun('auto'); console.log('K', JSON.stringify(out.toetsenbord)); }
  if (ONLY.includes('Z')) { out.toetsenbordZelf = await kbRun('zelf'); console.log('Z', JSON.stringify(out.toetsenbordZelf)); }

  // P) controller: Y = hoog, R-stick omhoog = kop, A = wissel
  if (ONLY.includes('P')) {
    const { br, p, errs } = await boot('nosw&nointro&unlock&mode=alone&fk=ai&pc=3&kid=fenna', null, PADMOCK + `;localStorage.setItem('tienen_asw','auto')`);
    const r = { pogingen: 0, luchtpassAan: 0, kop: 0, goals: 0, uitkomst: [] };
    const btn = async (i, ms = 90) => { await p.evaluate(i => { __pad.buttons[i].pressed = true; __pad.buttons[i].value = 1; }, i); await sleep(ms); await p.evaluate(i => { __pad.buttons[i].pressed = false; __pad.buttons[i].value = 0; }, i); };
    const stick = async (ax, x, y, ms) => { await p.evaluate(([ax, x, y]) => { __pad.axes[ax] = x; __pad.axes[ax + 1] = y; }, [ax, x, y]); await sleep(ms); };
    for (let i = 0; i < Math.min(N, 6); i++) {
      const sc = await scene(p, { hx: -1.2, hz: 8.2, mates: [[2.6, 4.8]], mateFree: true });
      const len = Math.hypot(sc.dx, sc.dz);
      await stick(0, sc.dx / len, sc.dz / len, 160); // flip: scherm-rechts = +x, stick-omlaag(+y) = +z
      await btn(3); await stick(0, 0, 0, 30);
      r.pogingen++;
      const s1 = await waitFor(p, s => s.sk || s.gone || s.ph === 'dead', 2500);
      if (s1.sk) { r.luchtpassAan++; await sleep(150); await stick(2, 0, -1, 90); await stick(2, 0, 0, 30);
        const s2 = await waitFor(p, s => s.gone || s.ph === 'dead', 4000); const L = s2.last || {};
        if (L.type === 'kop') r.kop++; if (typeof L.goal === 'number') r.goals++; r.uitkomst.push(L.type + ':' + L.goal); }
      else r.uitkomst.push('luchtpass mislukt');
      await settle(p);
    }
    r.errs = errs; out.controller = r; console.log('P', JSON.stringify(r)); await br.close();
  }

  // I) iPhone 13 portret: overlap in tienen-HUD, veeg omhoog in het volley-venster = kop, kiesscherm past
  if (ONLY.includes('I')) {
    const dev = devices['iPhone 13'];
    const { br, ctx, p, errs } = await boot('nosw&nointro&unlock&mode=alone&fk=ai&pc=3&kid=fenna', { ...dev }, `localStorage.setItem('tienen_asw','auto')`);
    const cdp = await ctx.newCDPSession(p);
    await scene(p, { hx: -1.2, hz: 8.2, mates: [[2.6, 4.8]], mateFree: true });
    await sleep(500);
    const ids = ['board', 'btnPause', 'confwrap', 'stamwrap', 'joyzone', 'swipezone', 'btnPShoot', 'btnPPass', 'btnPLoft', 'btnPSprint', 'btnPShield', 'hint'];
    const lay = await p.evaluate(ids => { const R = {}; for (const id of ids) { const e = document.getElementById(id); if (!e) continue; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (r.width && r.height && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('.hidden')) R[id] = [r.left, r.top, r.right, r.bottom].map(Math.round); } return { R, W: innerWidth, H: innerHeight }; }, ids);
    const ov = []; const ks = Object.keys(lay.R);
    const skip = new Set(['stamwrap|joyzone', 'joyzone|swipezone', 'joyzone|btnPShoot', 'joyzone|btnPPass', 'joyzone|btnPLoft', 'joyzone|btnPSprint', 'joyzone|btnPShield', 'swipezone|btnPShoot', 'swipezone|btnPPass', 'swipezone|btnPLoft', 'swipezone|btnPSprint', 'swipezone|btnPShield']);
    for (let a = 0; a < ks.length; a++) for (let b = a + 1; b < ks.length; b++) { const A = lay.R[ks[a]], B = lay.R[ks[b]]; if (skip.has(ks[a] + '|' + ks[b]) || skip.has(ks[b] + '|' + ks[a])) continue; if (A[0] < B[2] - 2 && B[0] < A[2] - 2 && A[1] < B[3] - 2 && B[1] < A[3] - 2) ov.push(ks[a] + '×' + ks[b]); }
    const offscreen = ks.filter(k => { const A = lay.R[k]; return A[0] < -2 || A[1] < -2 || A[2] > lay.W + 2 || A[3] > lay.H + 2; });
    // hoog via knop (tik), dan vegen omhoog
    const r = { pogingen: 0, luchtpassAan: 0, kop: 0, goals: 0, uitkomst: [] };
    const tapEl = async id => { const b = await p.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y: b.y, id: 7 }] }); await sleep(70); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    const swipeUp = async () => { const z = await p.evaluate(() => { const r = document.getElementById('swipezone').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.7 }; });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: z.x, y: z.y, id: 1 }] });
      for (let k = 1; k <= 4; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: z.x, y: z.y - 70 * k / 4, id: 1 }] }); await sleep(20); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    for (let i = 0; i < Math.min(N, 6); i++) {
      await scene(p, { hx: -1.2, hz: 8.2, mates: [[1.0, 5.2]], mateFree: true });
      await p.evaluate(() => { const G = __tienen.G, h = G.players.find(q => q.isHuman); h.face = Math.atan2(2.2, -3.0); });
      await tapEl('btnPLoft'); r.pogingen++;
      const s1 = await waitFor(p, s => s.sk || s.gone || s.ph === 'dead', 2500);
      if (s1.sk) { r.luchtpassAan++; await sleep(150); await swipeUp();
        const s2 = await waitFor(p, s => s.gone || s.ph === 'dead', 4000); const L = s2.last || {};
        if (L.type === 'kop') r.kop++; if (typeof L.goal === 'number') r.goals++; r.uitkomst.push(L.type + ':' + L.goal); }
      else r.uitkomst.push('luchtpass mislukt');
      await settle(p);
    }
    // kiesscherm
    await p.goto(URL + '?nosw&nointro&unlock&dag=di&tijd=10:00'); await sleep(1500);
    await p.evaluate(() => document.getElementById('btnPick').click()); await sleep(600);
    const pick = await p.evaluate(() => { const s = document.querySelector('#pick .menuInner'); const ok = document.getElementById('btnPickOk').getBoundingClientRect(); const d = document.getElementById('pickDetail').getBoundingClientRect(); return { scrollH: s.scrollHeight, clientH: s.clientHeight, okTop: Math.round(ok.top), okBottom: Math.round(ok.bottom), detailTop: Math.round(d.top), H: innerHeight, kiesZichtbaar: ok.bottom <= innerHeight && ok.top >= 0 }; });
    await p.screenshot({ path: 'screenshots-v8/_pick_iphone_test.png' });
    out.iphone = { overlaps: ov, offscreen, layout: lay, swipe: r, pick, errs }; console.log('I', JSON.stringify({ ov, offscreen, r, pick, errs }));
    await br.close();
  }

  // M) AI tegen AI: score per spelersniveau, luchtpass-succes, keeper
  if (ONLY.includes('M')) {
    const runs = [['buurtkids level 1', 'nosw&nointro&tbot&mode=alone&speed=2&veld=fenna,memo,sanne,jayden', `localStorage.removeItem('tienen_prog')`],
      ['buurtkids level 5', 'nosw&nointro&tbot&unlock&mode=alone&speed=2&veld=fenna,memo,sanne,jayden', null],
      ['oudere spelers', 'nosw&nointro&tbot&unlock&mode=alone&speed=2&veld=lotte,daan,ruben,noor', null]];
    const DUR = +(process.env.MDUR || 110000);
    const res = {};
    for (const [name, q, init] of runs) {
      const { br, p, errs } = await boot(q, { viewport: { width: 640, height: 360 } }, init);
      const all = { shots: [], air: [], goals: [], grabs: [] };
      const t0 = Date.now();
      while (Date.now() - t0 < DUR) {
        await sleep(3000);
        const d = await p.evaluate(() => { const G = __tienen.G, P = G.partij || G._lastTienen; if (!P) return null; const o = { shots: P.shotLog, air: P.airLog, goals: P.goalLog, grabs: P.grabLog, end: !G.partij }; return JSON.parse(JSON.stringify(o)); });
        if (d && d.end) { all.shots.push(...d.shots); all.air.push(...d.air); all.goals.push(...d.goals);
          await p.evaluate(() => { __tienen.G._lastTienen = null; __tienen.startGame('alone', [{ src: 'any' }]); }); }
        else if (d) all.cur = d;
      }
      if (all.cur) { all.shots.push(...all.cur.shots); all.air.push(...all.cur.air); all.goals.push(...all.cur.goals); }
      const fps = await p.evaluate(() => __tienen.fps);
      const bucket = o => o == null ? '?' : o < 55 ? '<55' : o < 65 ? '55-64' : o < 75 ? '65-74' : '75+';
      const byB = {};
      for (const s of all.shots.filter(s => s.sk)) { const b = bucket(s.ovr); const e = byB[b] || (byB[b] = { schoten: 0, goals: 0, punten: 0, opDoel: 0, pSaveSom: 0 }); e.schoten++; if (typeof s.goal === 'number') { e.goals++; e.punten += s.goal; } if (s.onTarget) e.opDoel++; e.pSaveSom += s.pSave; }
      for (const b in byB) { const e = byB[b]; e.goalPct = Math.round(100 * e.goals / e.schoten); e.opDoelPct = Math.round(100 * e.opDoel / e.schoten); e.puntenPerSchot = +(e.punten / e.schoten).toFixed(2); e.reddingskans = +(e.pSaveSom / e.schoten).toFixed(2); delete e.pSaveSom; }
      const byP = {};
      for (const s of all.shots.filter(s => s.sk)) { const e = byP[s.id] || (byP[s.id] = { ovr: s.ovr, schoten: 0, goals: 0, punten: 0 }); e.schoten++; if (typeof s.goal === 'number') { e.goals++; e.punten += s.goal; } }
      for (const id in byP) { const e = byP[id]; e.goalPct = Math.round(100 * e.goals / e.schoten); }
      const air = all.air.filter(a => a.loft); const types = {}; for (const s of all.shots) types[s.type] = (types[s.type] || 0) + 1;
      res[name] = { seconden: DUR / 1000, snelheid: 2, keeper: 'Kees (vast)', perSpeler: byP, perNiveau: byB, goalPctTotaal: Math.round(100 * all.shots.filter(s => typeof s.goal === 'number').length / Math.max(1, all.shots.length)), puntenPerMinuut: +(all.shots.reduce((a, s) => a + (typeof s.goal === 'number' ? s.goal : 0), 0) / (DUR * 2 / 60000)).toFixed(2), schoten: all.shots.length, afrondingen: types, luchtpassen: air.length, luchtpassAanPct: air.length ? Math.round(100 * air.filter(a => a.ok).length / air.length) : null, fps: Math.round(fps), errs };
      console.log('M', name, JSON.stringify(res[name]));
      await br.close();
    }
    out.niveau = res;
  }
  fs.writeFileSync(OUTF, JSON.stringify(out, null, 1));
  console.log('klaar ->', OUTF);
})();
