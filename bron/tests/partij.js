// 3v3 en 4v4: er moet binnen 90s een goal vallen, ook als de mens weinig doet.
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:8931/';
const { playUntilEnd } = require('./bot');

async function runOne(n, maxMs) {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PE ' + e.message));
  await p.goto(URL + '?nosw&nointro&unlock', { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  await p.evaluate((n) => __tienen.startPartij(n, { to: 1 }), n);
  await p.waitForTimeout(600);
  await p.screenshot({ path: `screenshots-v3/partij_${n}v${n}_start.png` });
  const t0 = Date.now();
  let scored = false, last = null, shotN = 0;
  while (Date.now() - t0 < maxMs) {
    const i = await p.evaluate(() => __tienen.info());
    last = i;
    if (i.duel && i.duel.phase && i.duel.phase !== 'done') {
      const d = i.duel;
      if (d.phase === 'seq' && d.need) {
        const map = { LEFT: 'ArrowLeft', RIGHT: 'ArrowRight', UP: 'ArrowUp', DOWN: 'ArrowDown', TAP: 'Space' };
        await p.keyboard.press(map[d.need] || 'Space');
      } else if (d.phase === 'feint') {
        const act = d.role === 'atk' ? (d.foeFeint === 'L' ? 'ArrowRight' : 'ArrowLeft') : (d.foeFeint === 'L' ? 'ArrowLeft' : 'ArrowRight');
        await p.keyboard.press(act);
      }
    }
    const pd = i.pending;
    if (pd && pd.human && !pd.resolved && pd.inReal <= 0.04) {
      if (i.scoreklaar || pd.pass) await p.keyboard.press('Space');
      else await p.keyboard.press('KeyJ');
    }
    // een beetje naar voren lopen
    await p.keyboard.down('ArrowUp');
    await p.waitForTimeout(40);
    await p.keyboard.up('ArrowUp');
    const sc = i.partij && i.partij.score;
    if (sc && (sc[0] + sc[1] >= 1 || i.screen === 'result')) { scored = true; break; }
    if (i.shot) shotN++;
  }
  const ms = Date.now() - t0;
  const end = await p.evaluate(() => __tienen.info());
  await p.screenshot({ path: `screenshots-v3/partij_${n}v${n}_end.png` });
  await br.close();
  return { n, ok: scored, ms, score: (end.partij && end.partij.score) || (end.screen === 'result' ? 'result' : null), screen: end.screen, errors: errs };
}

(async () => {
  const a = await runOne(3, 90000);
  console.log('3v3', JSON.stringify(a));
  const b = await runOne(4, 90000);
  console.log('4v4', JSON.stringify(b));
  if (!a.ok || !b.ok) process.exit(1);
})();
