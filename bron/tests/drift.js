// Ongevraagde verplaatsing: speler staat stil (geen invoer) terwijl ploegmaats dichtbij zijn
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:8931/';
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await br.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await p.goto(URL + '?nosw&nointro&unlock&mode=partij&n=3&to=9', { waitUntil: 'load' });
  await p.waitForTimeout(1800);
  const res = [];
  for (const [x, z] of [[2, 5], [-2, 7], [0, 9], [3, 4], [-3, 10]]) {
    await p.evaluate(([x, z]) => {
      const T = __tienen, G = T.G, h = G.players.find(q => q.isHuman);
      G.phase = 'live'; G.duel = null; G.partij.lastDuel = 1e9; G.partij.carrier = null; G.partij.kickoffT = -99;
      h.pos.set(x, 0, z); h.goal.copy(h.pos); h.stunUntil = 0;
      T.ball.pos.set(x - 1.5, 0.11, z + 5); T.ball.vel.set(0, 0, 0); T.ball.state = 'live';
      const mates = G.players.filter(o => o.team === 0 && !o.isHuman);
      mates.forEach((o, i) => { o.pos.set(x + (i ? -1 : 1) * 1.6, 0, z + 0.8 * (i ? -1 : 1)); o.goal.copy(o.pos); });
      G.players.filter(o => o.team === 1).forEach(o => { o.pos.set(-4.5, 0, 14); o.goal.copy(o.pos); o.stunUntil = G.gt + 99; });
      window.__p0 = h.pos.clone();
    }, [x, z]);
    await p.waitForTimeout(2200);
    const d = await p.evaluate(() => { const h = __tienen.G.players.find(q => q.isHuman); return Math.hypot(h.pos.x - __p0.x, h.pos.z - __p0.z); });
    res.push(+d.toFixed(2));
  }
  console.log('idle drift (m, 2.2s, zonder invoer):', JSON.stringify(res), 'mean', +(res.reduce((a, b) => a + b, 0) / res.length).toFixed(2));
  await br.close();
})();
