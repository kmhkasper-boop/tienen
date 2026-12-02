// Simuleert 2 Joy-Cons via een nagemaakte navigator.getGamepads
const { chromium } = require('playwright'); const { playUntilEnd, playDrill } = require('./bot');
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
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PE ' + e.message));
  await p.goto(URL + '?nosw&pts=' + (process.env.PTS || 5), { waitUntil: 'load' }); await p.waitForTimeout(1500);
  const btn = (pi, b) => p.evaluate(([pi, b]) => __press(pi, b), [pi, b]);
  const ax = (pi, a, v) => p.evaluate(([pi, a, v]) => __axis(pi, a, v), [pi, a, v]);
  // eerste keer: 'Leer het me' met A, hele les met controller
  console.log('firstrun', await p.evaluate(() => __tienen.G.screen));
  await btn(0, 1); await p.waitForTimeout(900);
  const MAPD = { pass: [4], juggle: [0], schot: [1], kop: [3], hak: [2], omhaal: [0, 2], catch: [1], up: [0], TAP: [1], special: [10], SPEC: [10], UP: [12], DOWN: [13] };
  let gsnap = 0;
  const pressD = async (act) => {
    const A = String(act || '');
    if (A === 'left' || A === 'LEFT' || A === 'L' || A === 'feintL') await ax(0, 0, -1);
    else if (A === 'right' || A === 'RIGHT' || A === 'R' || A === 'feintR') await ax(0, 0, 1);
    else if (A === 'UP' || A === 'STICKUP') { await btn(0, 12); await ax(0, 1, -1); }
    else if (A === 'DOWN') { await btn(0, 13); await ax(0, 1, 1); }
    else if (MAPD[A]) { for (const [k, b] of MAPD[A].entries()) { if (k) await p.waitForTimeout(70); await btn(0, b); } }
    else if (A === 'shoot') await btn(0, 1);
    if (!gsnap && A === 'pass') { gsnap = 1; await p.screenshot({ path: 'shots/g_tutorial_pass.png' }); }
  };
  const tut = await playDrill(p, { press: pressD, until: i => i.screen === 'done', maxMs: 300000 });
  console.log('PAD TUTORIAL', JSON.stringify({ ok: tut.ok, ms: tut.ms, seen: tut.seen }));
  await p.waitForTimeout(800);
  // eindscherm: kruis omlaag 2x naar 'Menu', A
  await btn(0, 13); await p.waitForTimeout(250); await btn(0, 13); await p.waitForTimeout(250); await btn(0, 1); await p.waitForTimeout(1500);
  console.log('after tutdone', await p.evaluate(() => __tienen.G.screen));
  // menu: kruis omlaag (naar Samen) en A
  await btn(0, 13); await p.waitForTimeout(300); await btn(0, 1); await p.waitForTimeout(1200);
  const scr = await p.evaluate(() => __tienen.G.screen); console.log('screen after menu', scr);
  // lobby: beide controllers drukken
  await btn(0, 0); await p.waitForTimeout(400); await btn(1, 2); await p.waitForTimeout(500);
  await p.screenshot({ path: 'shots/g_lobby.png' });
  console.log('lobby', JSON.stringify(await p.evaluate(() => __tienen.G.lobby)));
  await btn(0, 9); await p.waitForTimeout(800);
  console.log('screen', await p.evaluate(() => __tienen.G.screen), JSON.stringify(await p.evaluate(() => __tienen.G.players.map(x => x.name + ':' + x.src))));
  const srcOf = async (who) => p.evaluate(w => __tienen.G.players[w].src, who);
  let snapK = 0;
  const press = async (act, pd) => {
    const pi = +(await srcOf(pd.who)).slice(3);
    const map = { pass: [4], juggle: [0], schot: [1], kop: [3], hak: [2], omhaal: [0, 2], catch: [1], shoot: [1], up: [0] };
    if (act === 'left' || act === 'right') { await ax(pi, 0, act === 'left' ? -1 : 1); }
    else for (const [k, b] of map[act].entries()) { if (k) await p.waitForTimeout(70); await btn(pi, b); }
    if (act === 'omhaal' && !snapK) { snapK = 1; await p.waitForTimeout(250); await p.screenshot({ path: 'shots/g_omhaal.png' }); }
  };
  const r = await playUntilEnd(p, { press, maxMs: 420000 });
  console.log(JSON.stringify({ ok: r.ok, ms: r.ms, seen: r.seen, pts: r.info.points }), 'fps', JSON.stringify(await p.evaluate(() => [__tienen.fps, __tienen.fpsMin])));
  await p.waitForTimeout(1000); await p.screenshot({ path: 'shots/g_result.png' });
  // nog een potje via controller A
  await btn(0, 1); await p.waitForTimeout(800); console.log('after again', await p.evaluate(() => __tienen.G.screen));
  console.log('errors', errs);
  await br.close();
})();
