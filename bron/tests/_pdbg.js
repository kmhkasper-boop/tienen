const { chromium } = require('playwright');
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await br.newContext({ viewport: { width: 1100, height: 700 } })).newPage();
  p.on('pageerror', e => console.log('PE', e.message));
  await p.goto('http://localhost:8931/?nosw&nointro&unlock', { waitUntil: 'load' }); await p.waitForTimeout(1500);
  await p.evaluate(() => __tienen.startPartij(3, { to: 1 }));
  for (let i=0;i<12;i++) {
    await p.waitForTimeout(800);
    const s = await p.evaluate(() => {
      const i = __tienen.info(); const G = __tienen.G;
      return { ph: i.phase, sc: i.screen, ball: [+__tienen.ball.pos.x.toFixed(1), +__tienen.ball.pos.y.toFixed(1), +__tienen.ball.pos.z.toFixed(1)],
        car: i.partij && i.partij.carrier, score: i.partij && i.partij.score, duel: !!i.duel, pend: i.pending && {h:i.pending.human,k:i.pending.kind,in: +i.pending.inReal.toFixed(2)},
        pos: G.players.map(p => p.short+':t'+p.team+'@'+p.pos.x.toFixed(1)+','+p.pos.z.toFixed(1)) };
    });
    console.log(JSON.stringify(s));
  }
  await p.screenshot({ path: '/workspace/tienen/shots/v3_partij_dbg.png' });
  await br.close();
})();
