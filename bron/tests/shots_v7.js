// v7-screenshots: krachtbalk onder de speler, timed finish, scherm/jockey, trucje, muurtje, slim wisselen, iPhone-layout, Alleen-randpijlen, Meer
const { chromium, devices } = require('playwright');
const URL = process.env.URL || 'http://localhost:8931/';
const OUT = 'screenshots-v7';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const Q = 'nosw&nointro&unlock&mode=partij&n=3&to=99';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function boot(ctxOpts, q) {
  const br = await chromium.launch({ args: GL });
  const ctx = await br.newContext(ctxOpts);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PE ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL + '?' + (q || Q), { waitUntil: 'load' });
  await p.waitForTimeout(1700);
  return { br, ctx, p, errs };
}
const noIntro = p => p.evaluate(() => { __tienen.G.partij.introUntil = 1; document.getElementById('pintro').classList.add('hidden'); });
// mens met bal op (x,z), één tegenstander op (fx,fz), rest ver weg
const setup = (p, o) => p.evaluate(o => {
  const T = __tienen, G = T.G, P = G.partij, h = G.players.find(q => q.isHuman);
  G.phase = 'live'; G.duel = null; P.lastDuel = 1e9; P.kickoffT = -99; P.trickCd = 0;
  h.pos.set(o.x, 0, o.z); h.goal.copy(h.pos); h.face = o.face || 0; h.stunUntil = 0;
  const foes = G.players.filter(q => q.team !== h.team), mates = G.players.filter(q => q.team === h.team && !q.isHuman);
  foes.forEach((f, i) => { const a = (o.foes || [])[i]; f.pos.set(a ? a[0] : -4.5 + i, 0, a ? a[1] : 14); f.goal.copy(f.pos); f.stunUntil = G.gt + (a ? (o.foeStun == null ? 99 : o.foeStun) : 99); f._aiAt = G.gt + 99; });
  mates.forEach((m, i) => { const a = (o.mates || [])[i]; m.pos.set(a ? a[0] : 4.6, 0, a ? a[1] : 2 + i); m.goal.copy(m.pos); m.stunUntil = G.gt + (o.mateStun == null ? 99 : o.mateStun); });
  if (o.ball === 'foe') { P.carrier = foes[0].i; T.ball.pos.set(foes[0].pos.x, 0.11, foes[0].pos.z - 0.3); }
  else if (o.ball === 'none') { P.carrier = null; T.ball.pos.set(-4, 0.11, 13); }
  else { P.carrier = h.i; T.ball.pos.set(o.x, 0.11, o.z + 0.3); }
  T.ball.vel.set(0, 0, 0); G._camSnap = true;
}, o);
(async () => {
  const errsAll = [];
  // iPhone 13 portrait
  {
    const { br, ctx, p, errs } = await boot({ ...devices['iPhone 13'] });
    await p.evaluate(() => { __tienen.G.partij.lastDuel = 1e9; });
    await sleep(500);
    await p.screenshot({ path: `${OUT}/1_iphone_uitleg.png` });
    await noIntro(p);
    await setup(p, { x: 0, z: 8, foes: [[1.2, 10.5]], foeStun: 99 });
    await sleep(400);
    await p.evaluate(() => { __tienen.G.partij.charge = { t0: performance.now() / 1000 - 0.62 }; });
    await sleep(80);
    await p.screenshot({ path: `${OUT}/2_iphone_krachtbalk.png` });
    await p.evaluate(() => { __tienen.G.partij.charge = null; });
    await setup(p, { x: 0, z: 8, foes: [[1.2, 10.5]], foeStun: 99 });
    await sleep(200);
    // venster open houden voor de foto
    await p.evaluate(() => { const P = __tienen.G.partij; P.finish = { t0: performance.now() / 1000 - 0.26, dur: 30, lo: 0.16, hi: 29, k: 0.7, perfect: true, tap: null }; });
    await sleep(150);
    await p.screenshot({ path: `${OUT}/3_iphone_timed_tik.png` });
    await p.evaluate(() => { __tienen.G.partij.finish = null; });
    errsAll.push(...errs); await br.close();
  }
  // desktop
  {
    const { br, p, errs } = await boot({ viewport: { width: 1280, height: 720 } });
    await noIntro(p);
    // afschermen
    await setup(p, { x: 0, z: 7, foes: [[0.3, 8.1]] });
    await p.keyboard.down('KeyL'); await p.keyboard.down('KeyA'); await sleep(700);
    await p.screenshot({ path: `${OUT}/4_scherm_afschermen.png` });
    await p.keyboard.up('KeyA'); await p.keyboard.up('KeyL');
    // jockeyen
    await setup(p, { x: 0, z: 6.5, foes: [[0.4, 8.6]], ball: 'foe' });
    await p.keyboard.down('KeyL'); await p.keyboard.down('KeyD'); await sleep(650);
    await p.screenshot({ path: `${OUT}/5_jockeyen.png` });
    await p.keyboard.up('KeyD'); await p.keyboard.up('KeyL');
    // trucje: pijltje kort tikken naast een tegenstander
    let shot = false;
    for (let i = 0; i < 6 && !shot; i++) {
      await setup(p, { x: 0, z: 7, foes: [[0, 8.3]], foeStun: 0 });
      await sleep(200);
      await p.keyboard.down('ArrowLeft'); await sleep(70); await p.keyboard.up('ArrowLeft'); await sleep(260);
      const ok = await p.evaluate(() => { const L = __tienen.G.partij.trickLog || []; return L.length && L[L.length - 1].ok; });
      if (ok) { await p.screenshot({ path: `${OUT}/6_trucje_voorbij.png` }); shot = true; }
    }
    // muurtje: pass tegen de stoeprand
    shot = false;
    for (let i = 0; i < 6 && !shot; i++) {
      await setup(p, { x: 3.6, z: 6, mates: [[-3, 3], [-3.5, 9]] });
      await sleep(200);
      await p.keyboard.down('KeyA'); await sleep(60); await p.keyboard.down('KeyJ'); await sleep(200); await p.keyboard.up('KeyJ'); await p.keyboard.up('KeyA');
      for (let k = 0; k < 14 && !shot; k++) {
        await sleep(100);
        const back = await p.evaluate(() => { const L = __tienen.G.partij.wallLog || []; return L.length && L[L.length - 1].back; });
        if (back === 'self' || back === 'mate') { await sleep(60); await p.screenshot({ path: `${OUT}/7_muurtje.png` }); shot = true; }
      }
    }
    // slim wisselen: pass naar een ploegmaat -> 'Nu: X'
    await setup(p, { x: 0, z: 6, mates: [[0.3, 10], [3, 3]], mateStun: 99 });
    await sleep(200);
    await p.keyboard.down('KeyW'); await sleep(60); await p.keyboard.down('KeyJ'); await sleep(150); await p.keyboard.up('KeyJ'); await p.keyboard.up('KeyW');
    for (let k = 0; k < 20; k++) { await sleep(80); const n = await p.evaluate(() => (__tienen.G.partij.switchLog || []).length); if (n) { await sleep(150); break; } }
    await p.screenshot({ path: `${OUT}/8_wissel_nu.png` });
    errsAll.push(...errs); await br.close();
  }
  // Alleen: randpijlen + Meer-instellingen
  {
    const { br, p, errs } = await boot({ viewport: { width: 1280, height: 720 } }, 'nosw&nointro&unlock');
    await p.click('#btnMore').catch(() => { });
    await sleep(500);
    await p.screenshot({ path: `${OUT}/9_meer_instellingen.png` });
    await p.keyboard.press('Escape').catch(() => { });
    await p.evaluate(() => { document.querySelectorAll('.overlay,.panel').forEach(e => { if (e.id && /more|meer/i.test(e.id)) e.classList.add('hidden'); }); });
    await p.evaluate(() => document.getElementById('btnAlone').click());
    await sleep(4500);
    await p.evaluate(() => {
      const G = __tienen.G, me = G.players.find(q => q.isHuman);
      const others = G.players.filter(q => !q.isHuman && q.i !== G.keeper);
      if (others[0]) { others[0].pos.set(me.pos.x + 9, 0, me.pos.z + 0.5); others[0].goal.copy(others[0].pos); }
      if (others[1]) { others[1].pos.set(me.pos.x - 9, 0, me.pos.z + 1); others[1].goal.copy(others[1].pos); }
    });
    await sleep(150);
    await p.screenshot({ path: `${OUT}/10_alleen_randpijlen.png` });
    errsAll.push(...errs); await br.close();
  }
  console.log('ERRS', JSON.stringify(errsAll));
})();
