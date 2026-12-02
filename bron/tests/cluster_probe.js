const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:8931/';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
(async () => {
  const br = await chromium.launch({ args: GL });
  const p = await (await br.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await p.goto(URL + '?nosw&nointro&unlock&mode=partij&n=3&to=3', { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  const samples = [];
  const t0 = Date.now();
  while (Date.now() - t0 < 20000) {
    // mild human presence: walk a bit
    if (samples.length % 4 === 0) { await p.keyboard.down('KeyW'); await p.waitForTimeout(120); await p.keyboard.up('KeyW'); }
    const s = await p.evaluate(() => {
      const P = __tienen.G.partij, pls = __tienen.G.players, b = __tienen.ball;
      if (!P || !pls.length) return null;
      const near3 = pls.filter(p => p.pos.distanceTo(b.pos) < 3).length;
      let md = 0, n = 0, minM = 99;
      for (const t of [0, 1]) {
        const tm = pls.filter(p => p.team === t);
        for (let i = 0; i < tm.length; i++) for (let j = i + 1; j < tm.length; j++) {
          const d = tm[i].pos.distanceTo(tm[j].pos); md += d; n++; minM = Math.min(minM, d);
        }
      }
      return { near3, avgMate: n ? md / n : 0, minMate: minM, n };
    });
    if (s) samples.push(s);
    await p.waitForTimeout(400);
  }
  const avg = k => samples.reduce((a, s) => a + s[k], 0) / samples.length;
  const out = { label: process.env.LABEL || 'before', n: samples.length, avgNear3: +avg('near3').toFixed(3), avgMateDist: +avg('avgMate').toFixed(3), avgMinMate: +avg('minMate').toFixed(3) };
  console.log(JSON.stringify(out));
  await br.close();
})();
