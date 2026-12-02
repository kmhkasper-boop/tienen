const { webkit, chromium, devices } = require('playwright'); const { playUntilEnd } = require('./bot');
const URL = process.env.URL || 'http://localhost:8931/';
const ORI = process.env.ORI || 'portrait'; const ENGINE = process.env.ENGINE || 'webkit';
(async () => {
  const dev = { ...devices['iPhone 13'] };
  if (ORI === 'landscape') dev.viewport = { width: dev.viewport.height, height: dev.viewport.width };
  const br = ENGINE === 'webkit' ? await webkit.launch() : await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext(ENGINE === 'webkit' ? dev : { ...devices['Pixel 7'], ...(ORI === 'landscape' ? { viewport: { width: 915, height: 412 } } : {}) });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PE ' + e.message));
  await p.goto(URL + '?nosw&nointro&pts=' + (process.env.PTS || 3), { waitUntil: 'load' }); await p.waitForTimeout(2000);
  const tag = ENGINE + '_' + ORI;
  await p.screenshot({ path: `shots/t_${tag}_menu.png` });
  await p.tap('#btnAlone'); await p.waitForTimeout(600);
  const vp = p.viewportSize(); const cx = vp.width / 2, cy = vp.height * 0.6; const u = Math.min(vp.width, vp.height) / 100;
  const m = p.mouse;
  const swipe = async (dx, dy) => { await m.move(cx, cy); await m.down(); for (let i = 1; i <= 4; i++) await m.move(cx + dx * i / 4, cy + dy * i / 4); await m.up(); };
  const tapAt = async (x, y) => { await m.move(x, y); await m.down(); await m.up(); };
  let n = 0, shotsTaken = {};
  const snap = async (name) => { if (!shotsTaken[name]) { shotsTaken[name] = 1; await p.screenshot({ path: `shots/t_${tag}_${name}.png` }); } };
  const press = async (act, pd) => {
    if (act === 'pass') await swipe((n++ % 2 ? 1 : -1) * 30 * u, 0);
    else if (act === 'juggle') await swipe(0, -30 * u);
    else if (act === 'schot') { await snap('aim'); const g = await p.evaluate(() => __tienen.screenOf(Math.random() < 0.5 ? -1 : 1, 0.9, 0)); await tapAt(g.x, g.y); }
    else if (act === 'kop') { await swipe(0, -25 * u); await p.waitForTimeout(40); await tapAt(cx, vp.height * 0.3); }
    else if (act === 'hak') await swipe(0, 30 * u);
    else if (act === 'omhaal') { await m.move(cx, cy); await m.down(); for (let i = 1; i <= 14; i++) { const a = i / 14 * Math.PI * 2.2; await m.move(cx + Math.sin(a) * 18 * u, cy - (1 - Math.cos(a)) * 18 * u); } await m.up(); await p.waitForTimeout(200); await snap('omhaal'); }
    else if (act === 'left') await swipe(-30 * u, 0);
    else if (act === 'right') await swipe(30 * u, 0);
    else if (act === 'up') await swipe(0, -30 * u);
    else if (act === 'catch' || act === 'shoot') await tapAt(cx, cy);
    if (['left', 'right', 'up', 'catch'].includes(act)) { await p.waitForTimeout(100); await snap('keeper'); }
    if (act === 'pass') { await snap('pass'); }
    if (act === 'shoot') { await p.waitForTimeout(700); await snap('billenbrand'); }
  };
  const r = await playUntilEnd(p, { press, maxMs: 420000 });
  await p.waitForTimeout(1500); await p.screenshot({ path: `shots/t_${tag}_result.png` });
  const zoom = await p.evaluate(() => ({ vv: window.visualViewport ? visualViewport.scale : 1, sx: scrollX, sy: scrollY, iw: innerWidth, ih: innerHeight }));
  console.log(tag, JSON.stringify({ ok: r.ok, ms: r.ms, seen: r.seen, pts: r.info.points }), 'fps', JSON.stringify(await p.evaluate(() => [__tienen.fps, __tienen.fpsMin])), 'zoom', JSON.stringify(zoom));
  console.log('errors', errs);
  await br.close();
})();
