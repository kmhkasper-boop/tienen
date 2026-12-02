const { chromium, devices } = require('playwright');
const URL = process.env.URL || 'http://localhost:8931/';
const OUT = 'screenshots-v3';

async function shotDuel(ctxOpts, tag) {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext(ctxOpts);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL + '?nosw&nointro&unlock&mode=train', { waitUntil: 'load' });
  await p.waitForTimeout(1000);
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('#tricks button')].find(x => x.dataset.t === 'duel');
    if (b) b.click();
  });
  let gotSeq = false, gotFeint = false;
  for (let i = 0; i < 240; i++) {
    const d = await p.evaluate(() => (__tienen.info().duel || {}));
    if (d.phase === 'seq' && !gotSeq) {
      await p.waitForTimeout(80);
      await p.evaluate(() => { __tienen.G.paused = true; });
      await p.screenshot({ path: `${OUT}/${tag}_duel_seq.png` });
      console.log(tag, 'seq', d.need, d.steps, 'prompt', await p.$eval('#duelPrompt', e => e.textContent));
      await p.evaluate(() => { __tienen.G.paused = false; });
      gotSeq = true;
    }
    if (d.phase === 'feint' && !gotFeint) {
      await p.waitForTimeout(80);
      await p.evaluate(() => { __tienen.G.paused = true; });
      await p.screenshot({ path: `${OUT}/${tag}_duel_feint.png` });
      console.log(tag, 'feint', d.role);
      await p.evaluate(() => { __tienen.G.paused = false; });
      gotFeint = true;
    }
    if (gotSeq && gotFeint) break;
    if (gotSeq && d.phase === 'seq' && d.need) {
      const map = { LEFT: 'ArrowLeft', RIGHT: 'ArrowRight', UP: 'ArrowUp', DOWN: 'ArrowDown', TAP: 'Space' };
      await p.keyboard.press(map[d.need] || 'Space');
    }
    await p.waitForTimeout(40);
  }
  console.log(tag, 'duel snaps', gotSeq, gotFeint, 'err', errs);
  await br.close();
  return { gotSeq, gotFeint, errs };
}

(async () => {
  {
    const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const ctx = await br.newContext({ viewport: { width: 1024, height: 700 } });
    const p = await ctx.newPage();
    await p.goto(URL + '?nosw&nointro&unlock&fk=ai&pts=5', { waitUntil: 'load' });
    await p.waitForTimeout(1200);
    await p.click('#btnAlone');
    await p.waitForTimeout(2000);
    let ok = false;
    for (let i = 0; i < 200 && !ok; i++) {
      const st = await p.evaluate(() => {
        const G = __tienen.G, pd = G.pending;
        if (!pd || !pd.who.isHuman || pd.resolved) return null;
        return { left: pd.tPerfect - G.gt, kind: pd.kind };
      });
      if (st && st.left > 0.22 && st.left < 0.52) {
        await p.keyboard.press('KeyJ');
        await p.waitForTimeout(220);
        const txt = await p.evaluate(() => (document.getElementById('banner') || {}).textContent);
        await p.screenshot({ path: `${OUT}/desk_06_te_vroeg.png` });
        console.log('te vroeg banner', JSON.stringify(txt), st);
        ok = !!(txt && /VROEG|LAAT/i.test(txt));
        if (!ok) { ok = false; } // keep trying if banner missed
        else break;
      }
      await p.waitForTimeout(30);
    }
    console.log('te vroeg', ok);
    await br.close();
  }

  {
    const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const ctx = await br.newContext({ viewport: { width: 800, height: 500 } });
    const p = await ctx.newPage();
    await p.goto(URL + '?nosw&nointro&unlock', { waitUntil: 'load' });
    await p.waitForTimeout(1100);
    await p.click('#btnMore');
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${OUT}/desk_02_meer_short.png` });
    const overflow = await p.evaluate(() => {
      const m = document.getElementById('menu');
      const inner = document.querySelector('.menuInner');
      return { mh: m.scrollHeight, ch: m.clientHeight, ih: inner.scrollHeight, ihvis: inner.clientHeight };
    });
    console.log('meer 800x500', overflow);
    await br.close();
  }

  const d1 = await shotDuel({ viewport: { width: 1024, height: 700 } }, 'desk');
  const d2 = await shotDuel({ ...devices['iPhone 13'] }, 'iphone');
  console.log('done', d1, d2);
})();
