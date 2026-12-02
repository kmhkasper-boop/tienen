// Leren (alle stappen) + Trainen (alle trucs + keepen), met toetsenbord (desktop) of aanraken (iPhone staand)
const { webkit, chromium, devices } = require('playwright'); const { playDrill } = require('./bot');
const URL = process.env.URL || 'http://localhost:8931/';
const MODE = process.env.MODE || 'kb'; // kb | touch
const tag = MODE === 'kb' ? 'desktop' : 'iphone';
(async () => {
  const br = MODE === 'touch' ? await webkit.launch() : await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext(MODE === 'touch' ? devices['iPhone 13'] : { viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PE ' + e.message));
  await p.goto(URL + '?nosw', { waitUntil: 'load' }); await p.waitForTimeout(2000);
  const fr = await p.evaluate(() => !document.getElementById('firstrun').classList.contains('hidden'));
  await p.screenshot({ path: `shots/d_${tag}_firstrun.png` });
  const vp = p.viewportSize(); const cx = vp.width / 2, cy = vp.height * 0.62; const u = Math.min(vp.width, vp.height) / 100; const m = p.mouse;
  const swipe = async (dx, dy) => { await m.move(cx, cy); await m.down(); for (let i = 1; i <= 4; i++) await m.move(cx + dx * i / 4, cy + dy * i / 4); await m.up(); };
  const tapAt = async (x, y) => { await m.move(x, y); await m.down(); await m.up(); };
  let n = 0;
  const pressKb = async (act) => {
    const k = p.keyboard;
    if (act === 'pass') await k.press('KeyJ'); else if (act === 'juggle' || act === 'up') await k.press('ArrowUp');
    else if (act === 'schot' || act === 'catch') await k.press('Space'); else if (act === 'kop') await k.press('KeyK'); else if (act === 'hak') await k.press('KeyH');
    else if (act === 'omhaal') { await k.press('ArrowUp'); await p.waitForTimeout(60); await k.press('ArrowDown'); }
    else if (act === 'left') await k.press('ArrowLeft'); else if (act === 'right') await k.press('ArrowRight');
  };
  const pressTouch = async (act) => {
    if (act === 'pass') await swipe((n++ % 2 ? 1 : -1) * 30 * u, 0);
    else if (act === 'juggle' || act === 'up') await swipe(0, -30 * u);
    else if (act === 'schot') { const g = await p.evaluate(() => __tienen.screenOf(Math.random() < 0.5 ? -0.8 : 0.8, 0.9, 0)); await tapAt(g.x, g.y); }
    else if (act === 'kop') { await swipe(0, -25 * u); const g = await p.evaluate(() => __tienen.screenOf(0.7, 1.0, 0)); await tapAt(g.x, g.y); }
    else if (act === 'hak') await swipe(0, 30 * u);
    else if (act === 'omhaal') { await m.move(cx, cy); await m.down(); for (let i = 1; i <= 14; i++) { const a = i / 14 * Math.PI * 2.2; await m.move(cx + Math.sin(a) * 18 * u, cy - (1 - Math.cos(a)) * 18 * u); } await m.up(); }
    else if (act === 'left') await swipe(-30 * u, 0); else if (act === 'right') await swipe(30 * u, 0);
    else if (act === 'catch') await tapAt(cx, cy);
  };
  const snaps = {};
  const snap = async (name, freeze) => { if (snaps[name]) return; snaps[name] = 1; if (freeze) await p.evaluate(() => { __tienen.G.paused = true; }); await p.screenshot({ path: `shots/d_${tag}_${name}.png` }); if (freeze) await p.evaluate(() => { __tienen.G.paused = false; }); };
  const press = async (act, pd, info) => {
    // net voor het drukken: hint + ring in beeld
    if (info.drill && info.drill.mode === 'tutorial') await snap('les' + (info.drill.li + 1) + '_' + act, true);
    await (MODE === 'kb' ? pressKb(act) : pressTouch(act));
    if (['left', 'right', 'up', 'catch'].includes(act)) { await p.waitForTimeout(450); await snap((info.drill.mode === 'tutorial' ? 'tut' : 'train') + '_keeper_save'); }
  };
  // 1) eerste keer: "Leer het me"
  if (MODE === 'kb') { await p.keyboard.press('Enter'); } else await p.tap('#btnFirstLearn');
  await p.waitForTimeout(800);
  const tut = await playDrill(p, { press, until: i => i.screen === 'done', maxMs: 300000 });
  await p.waitForTimeout(600); await snap('tutdone');
  console.log(tag, 'TUTORIAL', JSON.stringify({ ok: tut.ok, ms: tut.ms, seen: tut.seen, screen: tut.info.screen }));
  // 2) trainen vanaf het eindscherm
  if (MODE === 'kb') { await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); } else await p.tap('#btnTdTrain');
  await p.waitForTimeout(800);
  const res = {};
  const tricks = ['schot', 'kop', 'hak', 'omhaal', 'keepen'];
  for (let t = 0; t < tricks.length; t++) {
    if (MODE === 'kb') await p.keyboard.press('Digit' + (t + 1)); else await p.tap(`#tricks button[data-t=${tricks[t]}]`);
    await p.waitForTimeout(300);
    const before = await p.evaluate(() => __tienen.info().drill.hits);
    const need = 3;
    const r = await playDrill(p, { press, until: i => i.drill && i.drill.hits - before >= need, maxMs: 150000 });
    res[tricks[t]] = { ok: r.ok, ms: r.ms, hits: r.info.drill.hits - before, score: r.info.drill.score, streak: r.info.drill.streak, tries: r.seen };
    await p.waitForTimeout(700); await snap('train_' + tricks[t]);
  }
  console.log(tag, 'TRAINING', JSON.stringify(res));
  console.log(tag, 'firstrun shown', fr, 'errors', errs);
  await br.close();
})();
