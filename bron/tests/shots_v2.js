// Gerichte screenshots v2. SECT=menu,hint,keeper,les (standaard: alles)
const { webkit, devices } = require('playwright'); const { keeperAct } = require('./bot');
const URL = process.env.URL || 'http://localhost:8931/';
const SECT = (process.env.SECT || 'menu,hint,keeper,les').split(',');
(async () => {
  const br = await webkit.launch(); const errs = [];
  const mk = async (land, q) => {
    const dev = { ...devices['iPhone 13'] }; if (land) dev.viewport = { width: dev.viewport.height, height: dev.viewport.width };
    const ctx = await br.newContext(dev);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(URL + '?nosw&nointro' + q, { waitUntil: 'load' }); await p.waitForTimeout(1800); return p;
  };
  const waitPend = async (p, f, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const i = await p.evaluate(() => __tienen.info()); if (f(i)) return i; await p.waitForTimeout(15); } return null; };
  const freeze = (p, v) => p.evaluate(v => { __tienen.G.paused = v; }, v);
  const humanRecv = i => i.pending && i.pending.human && i.pending.kind === 'receive' && !i.pending.resolved && i.pending.inReal < 0.22;
  let p, i;
  if (SECT.includes('menu')) { p = await mk(false, ''); await p.tap('#btnMore'); await p.waitForTimeout(300); await p.screenshot({ path: 'shots/v2_menu_meer.png' }); await p.context().close(); }
  if (SECT.includes('hint')) {
    p = await mk(false, ''); await p.tap('#btnAlone');
    i = await waitPend(p, i => humanRecv(i) && !i.scoreklaar);
    if (i) {
      await freeze(p, true);
      console.log('HINT7', await p.evaluate(() => ({ sk: __tienen.ball.scoreklaar, pass: !!(__tienen.G.pending && __tienen.G.pending.pass), ready: document.getElementById('ready').textContent })));
      await p.screenshot({ path: 'shots/v2_hint_spel_staand.png' });
      await freeze(p, false);
    }
    // speel over, wacht op een scoreklare beurt
    const swipePass = async () => { const vp = p.viewportSize(); const cx = vp.width/2, cy = vp.height*0.62, u = Math.min(vp.width, vp.height)/100; await p.mouse.move(cx, cy); await p.mouse.down(); for (let s=1;s<=4;s++) await p.mouse.move(cx + 30*u*s/4, cy); await p.mouse.up(); };
    for (let n = 0; n < 8; n++) {
      i = await waitPend(p, i => i.pending && i.pending.human && i.pending.kind === 'receive' && !i.pending.resolved && i.pending.inReal < 0.05, 20000);
      if (!i) break;
      if (i.scoreklaar) {
        await freeze(p, true);
        console.log('HINT8', await p.evaluate(() => ({ sk: __tienen.ball.scoreklaar, pass: !!(__tienen.G.pending && __tienen.G.pending.pass), ready: document.getElementById('ready').textContent })));
        await p.screenshot({ path: 'shots/v2_hint_schiet_staand.png' });
        await freeze(p, false);
        break;
      }
      await swipePass();
    }
    await p.context().close();
  }

  if (SECT.includes('keeper')) {
    p = await mk(false, '&fk=me'); await p.tap('#btnAlone');
    for (let k = 0; k < 4; k++) {
      i = await waitPend(p, i => i.keeper !== 0 || (i.pending && i.pending.human && i.pending.kind === 'keeper' && !i.pending.resolved && i.pending.inReal < 0.03));
      if (!i || i.keeper !== 0) break;
      if (k === 0) { await freeze(p, true); await p.screenshot({ path: 'shots/v2_keeper_hint_staand.png' }); await freeze(p, false); }
      const vp = p.viewportSize(); const a = keeperAct(i); const m = p.mouse; const cx = vp.width / 2, cy = vp.height * 0.6;
      if (a === 'catch') { await m.move(cx, cy); await m.down(); await m.up(); } else { const dx = a === 'left' ? -110 : a === 'right' ? 110 : 0, dy = a === 'up' ? -110 : 0; await m.move(cx, cy); await m.down(); for (let s = 1; s <= 4; s++) await m.move(cx + dx * s / 4, cy + dy * s / 4); await m.up(); }
      await p.waitForTimeout(500);
      if (await p.evaluate(() => __tienen.G.shot && __tienen.G.shot.saved)) { await p.screenshot({ path: 'shots/v2_keeper_redding_staand.png' }); break; }
    }
    await p.context().close();
  }
  if (SECT.includes('les')) {
    p = await mk(true, ''); await p.tap('#btnLearn');
    i = await waitPend(p, i => i.pending && i.pending.human && !i.pending.resolved && i.pending.inReal < 0.22);
    if (i) { await freeze(p, true); await p.screenshot({ path: 'shots/v2_les_liggend.png' }); }
    await p.context().close();
  }
  console.log('errors', errs);
  await br.close();
})();
