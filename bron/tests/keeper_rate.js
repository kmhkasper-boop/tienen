// Reddingspercentage in Trainen > Keepen, per niveau, met slordige timing en soms verkeerde kant
const { chromium } = require('playwright'); const { keeperAct } = require('./bot');
const URL = process.env.URL || 'http://localhost:8931/';
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const DIFF of ['makkelijk', 'normaal', 'moeilijk']) for (const [OFF, WRONG, label] of [[0.0, 0, 'netjes'], [0.12, 0.25, 'slordig']]) {
    const ctx = await br.newContext({ viewport: { width: 960, height: 540 } });
    await ctx.addInitScript(d => { localStorage.setItem('tienen_diff', d); localStorage.setItem('tienen_intro', '1'); localStorage.setItem('tienen_trick', 'keepen'); }, DIFF);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL + '?nosw', { waitUntil: 'load' }); await p.waitForTimeout(1200);
    await p.click('#btnTrain'); await p.waitForTimeout(500);
    let n = 0, lastKey = null; const N = 12;
    while (n < N) {
      const i = await p.evaluate(() => __tienen.info()); const pd = i.pending;
      if (pd && pd.human && pd.kind === 'keeper' && !pd.resolved) {
        const key = Math.round((pd.inGame + Date.now() / 1000) * 10);
        const off = (n % 2 ? 1 : -1) * OFF;
        if (pd.inReal <= 0.03 + Math.max(0, -off) && key !== lastKey) {
          if (off > 0) await p.waitForTimeout(off * 1000);
          lastKey = key; let act = keeperAct(i); if (Math.random() < WRONG) act = act === 'left' ? 'right' : act === 'right' ? 'left' : 'catch';
          await p.keyboard.press({ left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', catch: 'Space' }[act]); n++;
        }
      }
      await p.waitForTimeout(8);
    }
    await p.waitForTimeout(2500);
    const d = await p.evaluate(() => __tienen.info().drill);
    console.log('RATE', DIFF, label, `${d.saves}/${N} gered`, errs.length ? errs : '');
    await ctx.close();
  }
  await br.close();
})();
