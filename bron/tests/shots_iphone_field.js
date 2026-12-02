const { chromium, devices } = require('playwright');
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage();
  await p.goto('http://localhost:8931/?nosw&nointro&unlock&fk=ai&pts=5', { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.getElementById('btnAlone').click());
  await p.waitForTimeout(800);
  await p.screenshot({ path: 'screenshots-v3/iphone_04_match_banner.png' });
  await p.waitForTimeout(1800);
  await p.evaluate(() => { __tienen.G.paused = true; });
  await p.screenshot({ path: 'screenshots-v3/iphone_05_match_jij.png' });
  // hint
  await p.evaluate(() => { __tienen.G.paused = false; });
  for (let i=0;i<80;i++) {
    const h = await p.evaluate(() => document.getElementById('hint').innerText);
    const info = await p.evaluate(() => __tienen.info());
    if (h && h.length>3 && info.pending && info.pending.human) {
      await p.evaluate(() => { __tienen.G.paused = true; });
      await p.screenshot({ path: 'screenshots-v3/iphone_15_hint_portrait.png' });
      break;
    }
    await p.waitForTimeout(40);
  }
  const info = await p.evaluate(() => __tienen.info());
  console.log('info', info.keeper, info.names, info.pending, 'hint', await p.evaluate(() => document.getElementById('hint').innerText));
  await br.close();
})();
