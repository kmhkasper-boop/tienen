const { chromium, devices } = require('playwright');
const URL = process.env.URL || 'http://localhost:8931/';
const OUT = process.env.OUT || 'screenshots-v5';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

async function boot(opts = {}) {
  const br = await chromium.launch({ args: GL });
  const ctx = await br.newContext(opts.ctx || { viewport: { width: 1280, height: 720 } });
  if (opts.init) await ctx.addInitScript(opts.init);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PE ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const q = opts.q || 'nosw&nointro&unlock&mode=partij&n=3&to=3';
  await p.goto(URL + '?' + q, { waitUntil: 'load' });
  await p.waitForTimeout(opts.wait || 1400);
  return { br, ctx, p, errs };
}

async function info(p) { return p.evaluate(() => __tienen.info()); }
async function roles(p) { return p.evaluate(() => __tienen.G.players.map(x => ({ n: x.short, t: x.team, r: x.role, lm: !!x.lastMan }))); }

async function playTowardGoal(p, ms) {
  const t0 = Date.now();
  let last = null, scored = false, skillSeen = false;
  while (Date.now() - t0 < ms) {
    last = await info(p);
    if (last.partij && (last.partij.score[0] > 0 || last.partij.score[1] > 0)) { scored = true; break; }
    if (last.duel && last.duel.phase === 'offer') {
      skillSeen = true;
      await p.keyboard.press(last.duel.need === 'SPEC' ? 'KeyE' : 'ArrowLeft');
      await p.waitForTimeout(60);
      continue;
    }
    if (last.human && last.human.has) {
      if (last.human.z > 10) {
        await p.keyboard.down('Space'); await p.waitForTimeout(620); await p.keyboard.up('Space');
      } else {
        await p.keyboard.down('ShiftLeft');
        await p.keyboard.down('KeyW');
        await p.waitForTimeout(180);
        await p.keyboard.up('KeyW');
        if (Math.random() < 0.1) {
          await p.keyboard.down('KeyJ'); await p.waitForTimeout(220); await p.keyboard.up('KeyJ');
        }
      }
    } else {
      await p.keyboard.press('Space');
      await p.keyboard.down('KeyW');
      await p.waitForTimeout(140);
      await p.keyboard.up('KeyW');
    }
    await p.waitForTimeout(40);
  }
  return { scored, ms: Date.now() - t0, last, skillSeen };
}

(async () => {
  const report = { desktop: {}, shape: {}, clock: {}, goals: {}, goals4: {}, touch: {}, gamepad: {}, errors: [] };

  // 1. keyboard: move, hold-pass, loft, stamina, tackle CD, shot charge
  {
    const { br, p, errs } = await boot();
    const before = await info(p);
    await p.keyboard.down('KeyW');
    await p.waitForTimeout(700);
    const afterW = await info(p);
    const moved = afterW.human && before.human && Math.hypot(afterW.human.x - before.human.x, afterW.human.z - before.human.z) > 0.4;
    await p.keyboard.up('KeyW');

    // sprint stamina
    await p.keyboard.down('ShiftLeft');
    await p.keyboard.down('KeyW');
    await p.waitForTimeout(1800);
    await p.keyboard.up('KeyW');
    await p.keyboard.up('ShiftLeft');
    const stam = await p.evaluate(() => __tienen.G.partij.stamina);
    await p.screenshot({ path: `${OUT}/desk_stam.png` });

    // hold pass
    const car0 = (await info(p)).partij.carrier;
    await p.keyboard.down('KeyJ');
    await p.waitForTimeout(200);
    const charging = await p.evaluate(() => !!(__tienen.G.partij.chargePass));
    await p.waitForTimeout(280);
    await p.keyboard.up('KeyJ');
    await p.waitForTimeout(400);
    const afterPass = await info(p);
    const passed = afterPass.partij.carrier !== car0 || (afterPass.ball && Math.hypot(afterPass.ball.x - afterW.human.x, afterPass.ball.z - afterW.human.z) > 0.8);
    await p.screenshot({ path: `${OUT}/desk_pass.png` });

    // give ball back if needed, try loft
    await p.evaluate(() => {
      const h = __tienen.G.players.find(x => x.isHuman);
      const P = __tienen.G.partij;
      if (h && P) {
        P.carrier = h.i;
        if (typeof setCarrier === 'function') setCarrier(h);
        if (typeof partijGlueBall === 'function') partijGlueBall(h);
      }
    });
    await p.waitForTimeout(80);
    const y0 = await p.evaluate(() => __tienen.ball.pos.y);
    await p.keyboard.press('KeyK');
    await p.waitForTimeout(280);
    const y1 = await p.evaluate(() => __tienen.ball.pos.y);
    const lofted = y1 > y0 + 0.25;

    // tackle CD: dump ball to opponent, try twice
    await p.evaluate(() => {
      const P = __tienen.G.partij;
      const opp = __tienen.G.players.find(x => x.team === 1);
      const h = __tienen.G.players.find(x => x.isHuman);
      if (opp && typeof setCarrier === 'function') { setCarrier(opp); if (typeof partijGlueBall === 'function') partijGlueBall(opp); }
      if (h && opp) { h.pos.set(opp.pos.x, 0, opp.pos.z + 0.8); h.goal.copy(h.pos); }
    });
    await p.waitForTimeout(80);
    await p.keyboard.press('Space');
    await p.waitForTimeout(80);
    const cd1 = await p.evaluate(() => {
      const h = __tienen.G.players.find(x => x.isHuman);
      return { cd: h.tackleCd || 0, gt: __tienen.G.gt, stun: h.stunUntil || 0 };
    });
    await p.keyboard.press('Space');
    await p.waitForTimeout(60);
    const cd2 = await p.evaluate(() => {
      const h = __tienen.G.players.find(x => x.isHuman);
      return { cd: h.tackleCd || 0, gt: __tienen.G.gt };
    });
    const tackleCd = cd1.cd > cd1.gt && Math.abs(cd2.cd - cd1.cd) < 0.05;

    // give ball, charge shot for screenshot of green window
    await p.evaluate(() => {
      const h = __tienen.G.players.find(x => x.isHuman);
      h.pos.set(0, 0, 11.2); h.goal.copy(h.pos);
      if (typeof setCarrier === 'function') setCarrier(h);
      if (typeof partijGlueBall === 'function') partijGlueBall(h);
    });
    await p.waitForTimeout(80);
    await p.keyboard.down('Space');
    await p.waitForTimeout(620);
    const chargingShot = await p.evaluate(() => !!(__tienen.G.partij.charge));
    await p.screenshot({ path: `${OUT}/desk_shot.png` });
    await p.keyboard.up('Space');
    await p.waitForTimeout(200);

    await p.screenshot({ path: `${OUT}/desk_move.png` });
    report.desktop = { moved, stamDrained: stam < 0.75, stam, charging, passed, lofted, y0, y1, tackleCd, cd1, chargingShot, cam: afterW.cam, errs: errs.slice() };
    report.errors.push(...errs);
    await br.close();
    console.log('desktop', JSON.stringify(report.desktop));
  }

  // 2. shape mid-game + cluster snapshot
  {
    const { br, p, errs } = await boot();
    await p.keyboard.down('KeyW'); await p.waitForTimeout(2500); await p.keyboard.up('KeyW');
    await p.waitForTimeout(600);
    const I = await info(p);
    const r = await roles(p);
    const pressers = r.filter(x => x.r === 'press').length;
    const lasts = r.filter(x => x.r === 'last' || x.lm).length;
    await p.screenshot({ path: `${OUT}/desk_shape.png` });
    report.shape = { cluster: I.cluster, roles: r, onePresser: pressers <= 2, lastMen: lasts >= 2, cam: I.cam, clipped: I.cam && I.cam.clipped, errs: errs.slice() };
    report.errors.push(...errs);
    await br.close();
    console.log('shape', JSON.stringify(report.shape));
  }

  // 3. 2-min clock + Meer settings
  {
    const { br, p, errs } = await boot({ q: 'nosw&nointro&unlock&mode=partij&n=3&pform=time2', wait: 1400 });
    const vis = await p.evaluate(() => {
      const t = document.getElementById('pstime');
      const lab = document.getElementById('pslab');
      return { timeTxt: t && t.textContent, hidden: t && t.classList.contains('hidden'), lab: lab && lab.textContent, clock: __tienen.G.partij.clockLeft, pform: __tienen.G.partij.pform };
    });
    await p.waitForTimeout(1600);
    const later = await p.evaluate(() => __tienen.G.partij.clockLeft);
    await p.screenshot({ path: `${OUT}/desk_clock.png` });
    await br.close();
    // meer from menu
    const { br: br2, p: p2, errs: e2 } = await boot({ q: 'nosw&nointro&unlock' });
    await p2.click('#btnMore');
    await p2.waitForTimeout(300);
    const meer = await p2.evaluate(() => {
      const row = document.querySelector('[data-pform="to3"]');
      return { moreOpen: !document.getElementById('more').classList.contains('hidden'), to3on: row && row.classList.contains('on'), time2: !!document.querySelector('[data-pform="time2"]') };
    });
    await p2.screenshot({ path: `${OUT}/desk_meer.png` });
    report.clock = { vis, later, ticked: later < vis.clock - 1, meer, errs: errs.concat(e2) };
    report.errors.push(...errs, ...e2);
    await br2.close();
    console.log('clock', JSON.stringify(report.clock));
  }

  // 4. 3v3 goal within match length
  {
    const { br, p, errs } = await boot({ q: 'nosw&nointro&unlock&mode=partij&n=3&to=3' });
    const g = await playTowardGoal(p, 90000);
    await p.screenshot({ path: `${OUT}/desk_3v3_goal.png` });
    report.goals = { ok: g.scored, ms: g.ms, score: g.last && g.last.partij && g.last.partij.score, skillSeen: g.skillSeen, cluster: g.last && g.last.cluster, errs: errs.slice() };
    report.errors.push(...errs);
    await br.close();
    console.log('goals 3v3', JSON.stringify(report.goals));
  }

  // 5. 4v4 goal
  {
    const { br, p, errs } = await boot({ q: 'nosw&nointro&unlock&mode=partij&n=4&to=1' });
    const g = await playTowardGoal(p, 90000);
    await p.screenshot({ path: `${OUT}/desk_4v4_goal.png` });
    report.goals4 = { ok: g.scored, ms: g.ms, score: g.last && g.last.partij && g.last.partij.score, cluster: g.last && g.last.cluster, errs: errs.slice() };
    report.errors.push(...errs);
    await br.close();
    console.log('goals 4v4', JSON.stringify(report.goals4));
  }

  // 6. portrait touch + hoog
  {
    const { br, p, errs } = await boot({ ctx: { ...devices['iPhone 13'] }, wait: 1600 });
    await p.evaluate(() => {
      const pad = document.getElementById('partijpad');
      pad.classList.add('force-touch', 'touch');
      pad.classList.remove('hidden');
    });
    await p.waitForTimeout(120);
    const vis = await p.evaluate(() => {
      const pad = document.getElementById('partijpad');
      const joy = document.getElementById('joy');
      const shoot = document.getElementById('btnPShoot');
      const loft = document.getElementById('btnPLoft');
      return { pad: pad.className, joyVis: !!(joy && joy.offsetParent), shootVis: !!(shoot && shoot.offsetParent), loftVis: !!(loft && loft.offsetParent), hasball: pad.classList.contains('hasball') };
    });
    const before = await info(p);
    const joy = p.locator('#joy');
    const box = await joy.boundingBox();
    if (box) {
      const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
      await p.mouse.move(cx, cy);
      await p.mouse.down();
      await p.mouse.move(cx, cy - 40, { steps: 5 });
      await p.waitForTimeout(700);
      await p.mouse.up();
    }
    const afterJoy = await info(p);
    const moved = afterJoy.human && before.human && Math.hypot(afterJoy.human.x - before.human.x, afterJoy.human.z - before.human.z) > 0.35;
    if (await p.evaluate(() => !!(document.getElementById('btnPShoot') && document.getElementById('btnPShoot').offsetParent))) {
      const b = p.locator('#btnPShoot');
      await b.hover();
      await p.mouse.down(); await p.waitForTimeout(400); await p.mouse.up();
    } else if (await p.locator('#btnPTackle').isVisible()) {
      await p.locator('#btnPTackle').tap();
    }
    if (await p.evaluate(() => !!(document.getElementById('btnPLoft') && document.getElementById('btnPLoft').offsetParent))) {
      await p.locator('#btnPLoft').tap();
    }
    await p.waitForTimeout(280);
    await p.screenshot({ path: `${OUT}/iphone_touch.png` });
    report.touch = { vis, moved, after: afterJoy.human, cam: afterJoy.cam, clipped: afterJoy.cam && afterJoy.cam.clipped, errs: errs.slice() };
    report.errors.push(...errs);
    await br.close();
    console.log('touch', JSON.stringify(report.touch));
  }

  // 7. gamepad: stick + hold bumper pass
  {
    const init = () => {
      const mk = (i, id) => ({ id, index: i, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })) });
      window.__pads = [mk(0, 'Joy-Con (L/R) (STANDARD GAMEPAD Vendor: 057e Product: 200e)'), null, null, null];
      navigator.getGamepads = () => window.__pads;
      window.__axis = (a, v, ms = 400) => { const p = window.__pads[0]; p.axes[a] = v; setTimeout(() => { p.axes[a] = 0; }, ms); };
      window.__hold = (b, ms = 300) => {
        const p = window.__pads[0];
        p.buttons[b].pressed = true; p.buttons[b].value = 1;
        setTimeout(() => { p.buttons[b].pressed = false; p.buttons[b].value = 0; }, ms);
      };
    };
    const { br, p, errs } = await boot({ init, wait: 1500 });
    const before = await info(p);
    await p.evaluate(() => __axis(1, -1, 700));
    await p.waitForTimeout(750);
    const after = await info(p);
    const moved = after.human && before.human && Math.hypot(after.human.x - before.human.x, after.human.z - before.human.z) > 0.4;
    const car0 = after.partij.carrier;
    await p.evaluate(() => __hold(4, 380));
    await p.waitForTimeout(550);
    const afterPass = await info(p);
    await p.screenshot({ path: `${OUT}/desk_gamepad.png` });
    report.gamepad = { moved, start: before.human, after: after.human, passed: afterPass.partij && afterPass.partij.carrier !== car0, cam: after.cam, errs: errs.slice() };
    report.errors.push(...errs);
    await br.close();
    console.log('gamepad', JSON.stringify(report.gamepad));
  }

  const ok = report.desktop.moved && report.desktop.passed && report.desktop.lofted && report.desktop.stamDrained && report.desktop.tackleCd
    && report.goals.ok && report.goals4.ok && report.touch.moved && report.gamepad.moved
    && report.clock.ticked && !report.clock.vis.hidden && report.clock.meer.moreOpen
    && !report.errors.length;
  console.log('SUMMARY', JSON.stringify({ ok, desktop: report.desktop, shape: report.shape, clock: report.clock, goals3: report.goals, goals4: report.goals4, touch: report.touch, gamepad: report.gamepad, errors: report.errors }));
  process.exit(ok ? 0 : 1);
})();
