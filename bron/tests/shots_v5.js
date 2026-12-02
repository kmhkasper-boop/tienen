const { chromium, devices } = require('playwright');
const URL = process.env.URL || 'http://localhost:8931/';
const OUT = 'screenshots-v5';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
(async () => {
  const br = await chromium.launch({ args: GL });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  await p.goto(URL + '?nosw&nointro&unlock&mode=partij&n=3&to=3', { waitUntil: 'load' });
  await p.waitForTimeout(2400);
  await p.keyboard.down('KeyW'); await p.waitForTimeout(1800); await p.keyboard.up('KeyW');
  await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + '/desk_shape.png' });
  await p.evaluate(() => {
    const G = window.__tienen.G;
    const h = G.players.find(x => x.isHuman);
    h.pos.set(0.4, 0, 8.2); h.goal.copy(h.pos);
    G.phase = 'live'; G.duel = null; G.shot = null; G.paused = false;
    G.partij.lastDuel = G.gt + 99;
    for (const o of G.players) { if (!o.isHuman) { o.pos.z = Math.max(1.2, o.pos.z - 4); o.goal.copy(o.pos); } }
    const cue = document.getElementById('skillcue'); if (cue) cue.classList.add('hidden');
    G.partij.carrier = h.i;
    const b = window.__tienen.ball;
    b.pos.set(h.pos.x, 0.11, h.pos.z + 0.36); b.vel.set(0, 0, 0); b.state = 'live'; b.lastToucher = h.i;
  });
  await p.waitForTimeout(120);
  const has = await p.evaluate(() => __tienen.info().human.has);
  await p.keyboard.down('Space');
  await p.waitForTimeout(680);
  const ch = await p.evaluate((has) => ({
    has,
    charge: !!__tienen.G.partij.charge,
    bar: !!(document.getElementById('pcharge') && !document.getElementById('pcharge').classList.contains('hidden')),
    ev: (__tienen.G.evlog || []).slice(-8)
  }), has);
  console.log('charge', ch);
  await p.screenshot({ path: OUT + '/desk_shot.png' });
  await p.keyboard.up('Space');
  await p.waitForTimeout(200);
  await p.evaluate(() => {
    const h = __tienen.G.players.find(x => x.isHuman);
    const el = document.getElementById('bannerBig');
    if (typeof partijPlayNice === 'function') partijPlayNice('Mooie pass!', '#7CFC8A', 8, h);
    else {
      document.getElementById('bannerBig').textContent = 'Mooie pass!';
      document.getElementById('bannerBig').style.color = '#7CFC8A';
      document.getElementById('bannerSmall').textContent = '';
      document.getElementById('banner').classList.add('show');
    }
  });
  await p.waitForTimeout(220);
  await p.screenshot({ path: OUT + '/desk_feedback.png' });
  await br.close();

  const br2 = await chromium.launch({ args: GL });
  const ctx2 = await br2.newContext({ ...devices['iPhone 13'] });
  const p2 = await ctx2.newPage();
  await p2.goto(URL + '?nosw&nointro&unlock&mode=partij&n=3&to=3', { waitUntil: 'load' });
  await p2.waitForTimeout(2000);
  await p2.evaluate(() => {
    const G = window.__tienen.G;
    const pad = document.getElementById('partijpad');
    const h = G.players.find(x => x.isHuman);
    h.pos.set(0.2, 0, 7.4); h.goal.copy(h.pos);
    G.phase = 'live'; G.duel = null;
    G.partij.carrier = h.i;
    const b = window.__tienen.ball;
    b.pos.set(h.pos.x, 0.11, h.pos.z + 0.36); b.vel.set(0, 0, 0); b.state = 'live';
    pad.classList.add('force-touch', 'touch', 'hasball');
    pad.classList.remove('hidden');
    const acts = document.getElementById('pacts');
    if (acts) acts.style.display = 'flex';
  });
  await p2.waitForTimeout(280);
  await p2.screenshot({ path: OUT + '/iphone_touch.png' });
  await br2.close();
})();
