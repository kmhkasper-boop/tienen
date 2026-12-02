// Keeper-test: menselijke keeper, meet reddingen / goals / wissels per niveau en timing-afwijking
const { chromium } = require('playwright'); const { keeperAct } = require('./bot');
const URL = process.env.URL || 'http://localhost:8931/';
const DIFF = process.env.DIFF || 'normaal'; const OFF = +(process.env.OFF || 0); const WRONG = +(process.env.WRONG || 0);
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(d => { localStorage.setItem('tienen_diff', d); localStorage.setItem('tienen_intro', '1'); localStorage.setItem('tienen_games', '5'); }, DIFF);
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PE ' + e.message));
  await p.goto(URL + '?nosw&fk=me&pts=10', { waitUntil: 'load' }); await p.waitForTimeout(1500);
  await p.click('#btnAlone'); await p.waitForTimeout(500);
  const st = { shots: 0, saves: 0, goals: 0, wide: 0, other: 0, stints: 1, outs: 0 }; let wasK = true; let lastF = null;
  let lastShot = null, snapped = 0; const t0 = Date.now();
  while (Date.now() - t0 < +(process.env.MS || 200000)) {
    const i = await p.evaluate(() => { const i = __tienen.info(); i.saved = __tienen.G.shot ? __tienen.G.shot.saved : null; return i; });
    const isK = i.keeper === 0; if (isK && !wasK) st.stints++; if (!isK && wasK) st.outs++; wasK = isK;
    if (i.screen !== 'play') break;
    const pd = i.pending;
    if (pd && pd.human && pd.kind !== 'keeper' && !pd.resolved && pd.inReal <= 0.04) {
      const key = Math.round((pd.inGame + Date.now() / 1000) * 10);
      if (key !== lastF) { lastF = key; const late = Math.random() < 0.3 ? 250 : 0; if (late) await p.waitForTimeout(late); await p.keyboard.press(pd.kind === 'finale' ? 'Space' : (i.scoreklaar || pd.pass) ? 'Space' : 'KeyJ'); }
    }
    if (pd && pd.human && pd.kind === 'keeper' && !pd.resolved && pd.inReal <= 0.03 + OFF) {
      let act = keeperAct(i); if (Math.random() < WRONG) act = act === 'left' ? 'right' : 'left';
      await p.keyboard.press({ left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', catch: 'Space' }[act]);
      lastShot = { cx: i.shot.cx, cy: i.shot.cy, goalsBefore: i.goals };
      st.shots++;
      await p.waitForTimeout(1600);
      const j = await p.evaluate(() => ({ saved: __tienen.G.shot ? __tienen.G.shot.saved : null, goals: __tienen.info().goals }));
      if (j.saved) { st.saves++; if (!snapped) { snapped = 1; await p.screenshot({ path: 'shots/kp_save_' + DIFF + '.png' }); } }
      else if (j.goals > lastShot.goalsBefore) st.goals++;
      else if (Math.abs(lastShot.cx) > 1.5) st.wide++; else st.other++;
    }
    await p.waitForTimeout(8);
  }
  console.log('KEEPER', DIFF, 'off', OFF, 'wrong', WRONG, JSON.stringify(st), 'errors', errs);
  await br.close();
})();
