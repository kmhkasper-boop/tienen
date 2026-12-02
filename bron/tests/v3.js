// v3: roster, special, duel, partijtje, vertrouwen — toetsenbord + optioneel touch
const { webkit, chromium, devices } = require('playwright');
const URL = process.env.URL || 'http://localhost:8931/';
const MODE = process.env.MODE || 'kb';
const tag = MODE === 'touch' ? 'iphone' : 'desktop';
(async () => {
  const br = MODE === 'touch' ? await webkit.launch() : await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext(MODE === 'touch' ? devices['iPhone 13'] : { viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PE ' + e.message));
  const shot = async (n) => { await p.screenshot({ path: `shots/v3_${tag}_${n}.png` }); };
  const press = async (act) => {
    const k = p.keyboard;
    const map = { LEFT: 'ArrowLeft', RIGHT: 'ArrowRight', UP: 'ArrowUp', DOWN: 'ArrowDown', TAP: 'Space', SPEC: 'KeyE', KOP: 'KeyK', HAK: 'KeyH', PASS: 'KeyJ' };
    if (MODE === 'touch') {
      const vp = p.viewportSize(); const cx = vp.width/2, cy = vp.height*0.62, u = Math.min(vp.width, vp.height)/100;
      const swipe = async (dx, dy) => { await p.mouse.move(cx, cy); await p.mouse.down(); for (let i=1;i<=4;i++) await p.mouse.move(cx+dx*i/4, cy+dy*i/4); await p.mouse.up(); };
      if (act === 'SPEC') { await p.mouse.move(cx-20, cy); await p.mouse.down(); await p.mouse.move(cx+20, cy); await p.evaluate(() => { const ev = new PointerEvent('pointerdown', { pointerId: 9, clientX: 10, clientY: 10, bubbles: true }); document.getElementById('gl').dispatchEvent(ev); const ev2 = new PointerEvent('pointerup', { pointerId: 9, clientX: 10, clientY: 10, bubbles: true }); document.getElementById('gl').dispatchEvent(ev2); }); await p.mouse.up(); }
      else if (act === 'LEFT' || act === 'L') await swipe(-30*u, 0);
      else if (act === 'RIGHT' || act === 'R') await swipe(30*u, 0);
      else if (act === 'UP') await swipe(0, -30*u);
      else if (act === 'DOWN') await swipe(0, 30*u);
      else if (act === 'TAP' || act === 'feintL' || act === 'catch') { await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.up(); }
      else if (act === 'feintR') await swipe(30*u, 0);
    } else {
      if (act === 'L' || act === 'feintL') await k.press('ArrowLeft');
      else if (act === 'R' || act === 'feintR') await k.press('ArrowRight');
      else await k.press(map[act] || act);
    }
  };
  const playDuel = async (maxMs = 20000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) {
      const d = await p.evaluate(() => __tienen.info().duel);
      if (!d || d.result) return d;
      if (d.phase === 'seq' && d.need) await press(d.need);
      else if (d.phase === 'feint') {
        const role = d.role, foe = d.foeFeint;
        await press(role === 'atk' ? (foe === 'L' ? 'R' : 'L') : foe);
      }
      await p.waitForTimeout(80);
    }
    return await p.evaluate(() => __tienen.info().duel);
  };

  await p.goto(URL + '?nosw&nointro&unlock', { waitUntil: 'load' }); await p.waitForTimeout(1800);
  await shot('menu');
  // pick
  if (MODE === 'touch') await p.tap('#btnPick'); else await p.click('#btnPick');
  await p.waitForTimeout(600); await shot('pick');
  await p.evaluate(() => __tienen.selectKid('fenna'));
  if (MODE === 'touch') await p.tap('#btnPickOk'); else await p.click('#btnPickOk');
  await p.waitForTimeout(500);

  // training special
  await p.evaluate(() => __tienen.startDrill('training'));
  await p.waitForTimeout(400);
  await p.evaluate(() => { const b = [...document.querySelectorAll('#tricks button')].find(x => x.dataset.t === 'special'); if (b) b.click(); });
  await p.waitForTimeout(800);
  let hits0 = await p.evaluate(() => __tienen.info().drill.hits);
  const t0s = Date.now(); let specialOk = false; let snappedSpec = false;
  while (Date.now() - t0s < 60000) {
    const i = await p.evaluate(() => __tienen.info());
    if (i.duel) { await playDuel(); continue; }
    const pd = i.pending;
    if (pd && pd.human && !pd.resolved && pd.inReal <= 0.05) {
      if (!snappedSpec) { await p.evaluate(() => { __tienen.G.paused = true; }); await shot('special'); await p.evaluate(() => { __tienen.G.paused = false; }); snappedSpec = true; }
      await press('SPEC');
    }
    if (i.drill && i.drill.hits - hits0 >= 1) { specialOk = true; break; }
    await p.waitForTimeout(20);
  }
  console.log(tag, 'SPECIAL', specialOk, await p.evaluate(() => __tienen.info().drill));

  // training duel
  await p.evaluate(() => { const b = [...document.querySelectorAll('#tricks button')].find(x => x.dataset.t === 'duel'); if (b) b.click(); });
  await p.waitForTimeout(800);
  hits0 = await p.evaluate(() => (__tienen.info().drill || {}).hits || 0);
  const t0d = Date.now(); let duelWins = 0; let snappedDuel = false;
  while (Date.now() - t0d < 80000) {
    const i = await p.evaluate(() => __tienen.info());
    if (i.duel && i.duel.phase !== 'done') {
      if (!snappedDuel && (i.duel.phase === 'seq' || i.duel.phase === 'feint')) { await p.evaluate(() => { __tienen.G.paused = true; }); await shot('duel'); await p.evaluate(() => { __tienen.G.paused = false; }); snappedDuel = true; }
      await playDuel();
    }
    const h = i.drill && i.drill.hits || 0;
    if (h - hits0 >= 2) { duelWins = h - hits0; break; }
    await p.waitForTimeout(30);
  }
  console.log(tag, 'DUEL', duelWins, await p.evaluate(() => __tienen.info().drill));

  // partijtje to 1
  await p.evaluate(() => { __tienen.G.drill = null; document.getElementById('lesson').classList.add('hidden'); document.getElementById('drillbar').classList.add('hidden'); });
  await p.evaluate(() => __tienen.startPartij(3,{to:1}));
  await p.waitForTimeout(1200); await shot('partij');
  const t0p = Date.now(); let partijOk = false;
  while (Date.now() - t0p < 90000) {
    const i = await p.evaluate(() => __tienen.info());
    if (i.screen === 'result') { partijOk = true; break; }
    if (i.duel && i.duel.phase !== 'done') await playDuel();
    const pd = i.pending;
    if (pd && pd.human && !pd.resolved && pd.inReal <= 0.05) {
      if (i.scoreklaar || (pd.pass)) await press('TAP'); else await press('PASS');
    }
    // loop naar doel
    if (MODE !== 'touch') { await p.keyboard.down('ArrowUp'); }
    await p.waitForTimeout(40);
    if (MODE !== 'touch') { await p.keyboard.up('ArrowUp'); }
  }
  if (MODE !== 'touch') await p.keyboard.up('ArrowUp');
  await shot('partij_end');
  console.log(tag, 'PARTIJ', partijOk, await p.evaluate(() => __tienen.info().partij || __tienen.info().screen));

  // classic confidence meter
  await p.evaluate(() => { __tienen.G.partij = null; });
  await p.goto(URL + '?nosw&nointro&unlock&fk=me&pts=3', { waitUntil: 'load' }); await p.waitForTimeout(1500);
  if (MODE === 'touch') await p.tap('#btnAlone'); else await p.click('#btnAlone');
  await p.waitForTimeout(2500); await shot('vertrouwen');
  const conf = await p.evaluate(() => __tienen.info().confidence);
  console.log(tag, 'CONF', conf, 'errors', errs);
  await br.close();
})();
