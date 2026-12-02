const { chromium } = require('playwright');
const { playDrill } = require('./bot');
const URL = process.env.URL || 'http://localhost:8931/';
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  await ctx.addInitScript(() => {
    const mk = (i, id, mapping) => ({ id, index: i, connected: true, mapping, timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })) });
    window.__pads = [mk(0, 'Joy-Con (L/R) (STANDARD GAMEPAD Vendor: 057e Product: 200e)', 'standard'), mk(1, 'Joy-Con (R) (Vendor: 057e Product: 2007)', 'standard'), null, null];
    navigator.getGamepads = () => window.__pads;
    window.__press = (pi, b, ms = 90) => { const p = window.__pads[pi]; p.buttons[b].pressed = true; p.buttons[b].value = 1; setTimeout(() => { p.buttons[b].pressed = false; p.buttons[b].value = 0; }, ms); };
    window.__axis = (pi, a, v, ms = 90) => { const p = window.__pads[pi]; p.axes[a] = v; setTimeout(() => { p.axes[a] = 0; }, ms); };
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PE ' + e.message));
  await p.goto(URL + '?nosw&pts=5', { waitUntil: 'load' });
  await p.waitForTimeout(1500);
  const btn = (pi, b) => p.evaluate(([pi, b]) => __press(pi, b), [pi, b]);
  const ax = (pi, a, v) => p.evaluate(([pi, a, v]) => __axis(pi, a, v), [pi, a, v]);
  console.log('firstrun', await p.evaluate(() => __tienen.G.screen));
  await btn(0, 1); await p.waitForTimeout(900);
  console.log('after A', await p.evaluate(() => ({ screen: __tienen.G.screen, mode: __tienen.G.mode, drill: __tienen.info().drill })));
  const MAPD = { pass: [4], juggle: [0], schot: [1], kop: [3], hak: [2], omhaal: [0, 2], catch: [1], up: [0], TAP: [1], special: [10], SPEC: [10], UP: [12], DOWN: [13] };
  const pressD = async (act) => {
    const A = String(act || '');
    if (A === 'left' || A === 'LEFT' || A === 'L' || A === 'feintL') await ax(0, 0, -1);
    else if (A === 'right' || A === 'RIGHT' || A === 'R' || A === 'feintR') await ax(0, 0, 1);
    else if (A === 'UP' || A === 'STICKUP') { await btn(0, 12); await ax(0, 1, -1); }
    else if (A === 'DOWN') { await btn(0, 13); await ax(0, 1, 1); }
    else if (MAPD[A]) { for (const [k, b] of MAPD[A].entries()) { if (k) await p.waitForTimeout(70); await btn(0, b); } }
    else if (A === 'shoot') await btn(0, 1);
  };
  const tut = await playDrill(p, { press: pressD, until: i => i.screen === 'done', maxMs: 300000 });
  console.log('PAD TUTORIAL', JSON.stringify({ ok: tut.ok, ms: tut.ms, seen: tut.seen, screen: (tut.info||{}).screen, drill: (tut.info||{}).drill }));
  console.log('errors', errs);
  await p.screenshot({ path: 'screenshots-v3/desk_pad_tutorial_end.png' });
  await br.close();
  process.exit(tut.ok ? 0 : 1);
})();
