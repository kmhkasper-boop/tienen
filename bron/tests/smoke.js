const { chromium, webkit, devices } = require('playwright');
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext({ viewport: { width: 1100, height: 700 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PE ' + e.message));
  await p.goto('http://localhost:8931/?nosw&nointro', { waitUntil: 'load' }); await p.waitForTimeout(2500);
  await p.screenshot({ path: 'shots/s_menu.png' });
  await p.click('#btnAlone'); await p.waitForTimeout(4500);
  await p.screenshot({ path: 'shots/s_play1.png' });
  console.log(JSON.stringify(await p.evaluate(() => __tienen.info())));
  await p.waitForTimeout(4000); await p.screenshot({ path: 'shots/s_play2.png' });
  console.log(JSON.stringify(await p.evaluate(() => __tienen.info())), 'fps', await p.evaluate(() => __tienen.fps));
  console.log('errors', errs);
  await br.close();
})();
