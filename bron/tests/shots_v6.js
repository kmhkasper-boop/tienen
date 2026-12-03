const { chromium, devices } = require('playwright');
const URL = process.env.URL || 'http://localhost:8931/';
const OUT = 'screenshots-v6';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const Q = 'nosw&nointro&unlock&mode=partij&n=3&to=9';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function boot(ctxOpts) {
  const br = await chromium.launch({ args: GL });
  const ctx = await br.newContext(ctxOpts);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PE ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL + '?' + Q, { waitUntil: 'load' });
  await p.waitForTimeout(1700);
  return { br, ctx, p, errs };
}
const calm = p => p.evaluate(() => { const G = __tienen.G; G.partij.lastDuel = 1e9; });
(async () => {
  const errsAll = [];
  // desktop
  {
    const { br, p, errs } = await boot({ viewport: { width: 1280, height: 720 } });
    await calm(p);
    await p.screenshot({ path: `${OUT}/desk_intro.png` });
    await p.evaluate(() => { __tienen.G.partij.introUntil = 1; document.getElementById('pintro').classList.add('hidden'); });
    await p.keyboard.down('KeyD'); await p.keyboard.down('KeyW'); await p.waitForTimeout(700);
    await p.screenshot({ path: `${OUT}/desk_ring_arrow.png` });
    await p.keyboard.up('KeyD'); await p.keyboard.up('KeyW');
    // camera aan de rand: speler rechts in beeld = x negatief
    await p.evaluate(() => { const G = __tienen.G, h = G.players.find(q => q.isHuman); h.pos.set(-4.6, 0, 8); h.goal.copy(h.pos); G._camSnap = true; });
    await p.keyboard.down('KeyD'); await p.waitForTimeout(900); await p.keyboard.up('KeyD');
    await p.screenshot({ path: `${OUT}/desk_edge.png` });
    // skill cue + toets H
    await p.evaluate(() => { const T = __tienen, G = T.G, h = G.players.find(q => q.isHuman), f = G.players.find(o => o.team === 1); h.pos.set(0, 0, 7); h.goal.copy(h.pos); G.partij.carrier = h.i; T.ball.pos.set(0, 0.11, 7.36); f.pos.set(0.8, 0, 8.0); f.goal.copy(f.pos); f.stunUntil = G.gt + 5; G.phase = 'live'; G._camSnap = true; G.partij.lastDuel = -99; G.partij.kickoffT = -99; });
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${OUT}/desk_trucje.png` });
    await p.keyboard.press('KeyH'); await p.waitForTimeout(150);
    // wisselen: Tab zonder bal
    await p.evaluate(() => { const G = __tienen.G; G.partij.carrier = G.players.find(o => o.team === 1).i; });
    await p.waitForTimeout(500);
    await p.keyboard.press('Tab'); await p.waitForTimeout(250);
    await p.screenshot({ path: `${OUT}/desk_wissel.png` });
    errsAll.push(...errs); await br.close();
  }
  // iPhone 13 portrait
  {
    const { br, ctx, p, errs } = await boot({ ...devices['iPhone 13'] });
    await calm(p);
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${OUT}/iphone_intro.png` });
    await p.evaluate(() => { __tienen.G.partij.introUntil = 1; document.getElementById('pintro').classList.add('hidden'); });
    const cdp = await ctx.newCDPSession(p);
    const t = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    await t('touchStart', 110, 470); await sleep(40); await t('touchMove', 150, 440); await sleep(500);
    await p.screenshot({ path: `${OUT}/iphone_stick.png` });
    await t('touchEnd');
    await p.evaluate(() => { const T = __tienen, G = T.G, h = G.players.find(q => q.isHuman); h.pos.set(0, 0, 7); h.goal.copy(h.pos); G.partij.carrier = h.i; T.ball.pos.set(0, 0.11, 7.36); G.phase = 'live'; G.partij.lastDuel = 1e9; });
    await sleep(500);
    await p.screenshot({ path: `${OUT}/iphone_buttons.png` });
    errsAll.push(...errs); await br.close();
  }
  // smal browservenster 500x751 (geen touch-apparaat)
  {
    const { br, p, errs } = await boot({ viewport: { width: 500, height: 751 } });
    await calm(p);
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${OUT}/narrow_intro.png` });
    await p.evaluate(() => { __tienen.G.partij.introUntil = 1; document.getElementById('pintro').classList.add('hidden'); const T = __tienen, G = T.G, h = G.players.find(q => q.isHuman); h.pos.set(0, 0, 6); h.goal.copy(h.pos); G.partij.carrier = h.i; T.ball.pos.set(0, 0.11, 6.36); G.partij.charge = { t0: performance.now() / 1000 - 0.6 }; });
    await p.waitForTimeout(450);
    const vis = await p.evaluate(() => ({ pad: document.getElementById('partijpad').className, joyzone: !!document.getElementById('joyzone').offsetParent, shoot: !!document.getElementById('btnPShoot').offsetParent }));
    console.log('narrow', JSON.stringify(vis));
    await p.screenshot({ path: `${OUT}/narrow_play.png` });
    errsAll.push(...errs); await br.close();
  }
  console.log('ERRS', JSON.stringify(errsAll));
})();
