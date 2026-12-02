const { chromium, devices } = require('playwright');
const URL = process.env.URL || 'http://localhost:8931/';
const OUT = 'screenshots-v4';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

async function boot(opts = {}) {
  const br = await chromium.launch({ args: GL });
  const ctx = await br.newContext(opts.ctx || { viewport: { width: 1280, height: 720 } });
  if (opts.init) await ctx.addInitScript(opts.init);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PE ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const q = opts.q || 'nosw&nointro&unlock&mode=partij&n=3&to=1';
  await p.goto(URL + '?' + q, { waitUntil: 'load' });
  await p.waitForTimeout(opts.wait || 1400);
  return { br, ctx, p, errs };
}

async function info(p) { return p.evaluate(() => __tienen.info()); }

(async () => {
  const report = { desktop: {}, camera: {}, goals: {}, touch: {}, gamepad: {}, errors: [] };

  // ----- 1. desktop keyboard: move, dribble, pass, shoot -----
  {
    const { br, p, errs } = await boot();
    const before = await info(p);
    await p.keyboard.down('KeyW');
    await p.waitForTimeout(700);
    await p.keyboard.up('KeyW');
    const afterW = await info(p);
    const moved = afterW.human && before.human && Math.hypot(afterW.human.x - before.human.x, afterW.human.z - before.human.z) > 0.6;
    const dribble = afterW.human && afterW.human.has && Math.hypot(afterW.ball.x - afterW.human.x, afterW.ball.z - afterW.human.z) < 1.2;
    // pass
    await p.keyboard.press('KeyJ');
    await p.waitForTimeout(400);
    const afterPass = await info(p);
    const passed = !afterPass.human.has || afterPass.partij.carrier !== before.partij.carrier;
    // get ball again if needed, then shoot
    if (!afterPass.human.has) {
      // walk to ball a bit
      for (let i = 0; i < 30; i++) {
        const I = await info(p);
        if (I.human && I.human.has) break;
        await p.keyboard.press('Space'); // tackle / pickup
        await p.waitForTimeout(80);
      }
    }
    // move toward far goal then shoot
    await p.keyboard.down('KeyW');
    await p.waitForTimeout(500);
    await p.keyboard.up('KeyW');
    await p.keyboard.down('Space');
    await p.waitForTimeout(550);
    await p.keyboard.up('Space');
    await p.waitForTimeout(400);
    const afterShot = await info(p);
    const shot = afterShot.phase === 'shot' || afterShot.shot || (afterShot.ball && Math.abs(afterShot.ball.z - afterPass.ball.z) > 0.8) || afterShot.partij.score[0] > 0;
    report.desktop = { moved, dribble, passed, shot, start: before.human, afterW: afterW.human, cam: afterW.cam, score: afterShot.partij && afterShot.partij.score, errs: errs.slice() };
    report.errors.push(...errs);
    await p.screenshot({ path: `${OUT}/desk_move.png` });
    await br.close();
    console.log('desktop', JSON.stringify(report.desktop));
  }

  // ----- 2. camera never clips: sample sidelines and corners -----
  {
    const { br, p, errs } = await boot();
    const spots = [
      ['garageL', -4.8, 1.3], ['garageC', 0, 1.3], ['garageR', 4.8, 1.3],
      ['midL', -5.1, 7.5], ['midC', 0, 7.5], ['midR', 5.1, 7.5],
      ['farL', -4.8, 13.7], ['farC', 0, 13.7], ['farR', 4.8, 13.7],
    ];
    const samples = [];
    for (const [name, x, z] of spots) {
      await p.evaluate(([x, z]) => {
        const h = __tienen.G.players.find(p => p.isHuman);
        if (h) { h.pos.set(x, 0, z); h.goal.copy(h.pos); }
        const b = __tienen.ball; b.pos.set(x + 0.3, 0.11, z + 0.2); b.vel.set(0, 0, 0);
        __tienen.G._camSnap = true;
      }, [x, z]);
      await p.waitForTimeout(180);
      const I = await info(p);
      const cam = I.cam;
      const ok = cam && !cam.clipped && Math.abs(cam.x) <= 5.3 && cam.y >= 5.0 && cam.z >= 1.6 && cam.z <= 14.0;
      samples.push({ name, ok, cam });
      await p.screenshot({ path: `${OUT}/cam_${name}.png` });
    }
    report.camera = { allOk: samples.every(s => s.ok), samples, errs: errs.slice() };
    report.errors.push(...errs);
    await br.close();
    console.log('camera', JSON.stringify({ allOk: report.camera.allOk, samples: samples.map(s => [s.name, s.ok, s.cam]) }));
  }

  // ----- 3. goals in 3v3 (bot) -----
  {
    const { br, p, errs } = await boot({ q: 'nosw&nointro&unlock&mode=partij&n=3&to=1', wait: 1200 });
    const t0 = Date.now();
    let scored = false, last = null, skillSeen = false, skillDone = false;
    while (Date.now() - t0 < 90000) {
      last = await info(p);
      if (last.partij && (last.partij.score[0] > 0 || last.partij.score[1] > 0)) { scored = true; break; }
      if (last.duel && last.duel.phase === 'offer') {
        skillSeen = true;
        const act = last.duel.need === 'SPEC' ? 'KeyE' : 'ArrowLeft';
        await p.keyboard.press(act);
        skillDone = true;
        await p.waitForTimeout(80);
        continue;
      }
      if (last.human && last.human.has) {
        if (last.human.z > 10) {
          await p.keyboard.down('Space'); await p.waitForTimeout(400); await p.keyboard.up('Space');
        } else {
          await p.keyboard.down('ShiftLeft');
          await p.keyboard.down('KeyW');
          await p.waitForTimeout(200);
          await p.keyboard.up('KeyW');
          if (Math.random() < 0.12) await p.keyboard.press('KeyJ');
        }
      } else {
        await p.keyboard.press('Space');
        await p.keyboard.down('KeyW');
        await p.waitForTimeout(160);
        await p.keyboard.up('KeyW');
      }
      await p.waitForTimeout(40);
    }
    await p.screenshot({ path: `${OUT}/desk_3v3_end.png` });
    report.goals = { ok: scored, ms: Date.now() - t0, score: last && last.partij && last.partij.score, skillSeen, skillDone, errs: errs.slice() };
    report.errors.push(...errs);
    await br.close();
    console.log('goals 3v3', JSON.stringify(report.goals));
  }

  // 4v4 goals shorter wait if 3v3 already scored
  {
    const { br, p, errs } = await boot({ q: 'nosw&nointro&unlock&mode=partij&n=4&to=1', wait: 1200 });
    const t0 = Date.now();
    let scored = false, last = null;
    while (Date.now() - t0 < 90000) {
      last = await info(p);
      if (last.partij && (last.partij.score[0] > 0 || last.partij.score[1] > 0)) { scored = true; break; }
      if (last.duel && last.duel.phase === 'offer') { await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(60); continue; }
      if (last.human && last.human.has) {
        if (last.human.z > 10) { await p.keyboard.down('Space'); await p.waitForTimeout(400); await p.keyboard.up('Space'); }
        else { await p.keyboard.down('ShiftLeft'); await p.keyboard.down('KeyW'); await p.waitForTimeout(180); await p.keyboard.up('KeyW'); }
      } else { await p.keyboard.press('Space'); await p.keyboard.down('KeyW'); await p.waitForTimeout(140); await p.keyboard.up('KeyW'); }
      await p.waitForTimeout(40);
    }
    await p.screenshot({ path: `${OUT}/desk_4v4_end.png` });
    report.goals4 = { ok: scored, ms: Date.now() - t0, score: last && last.partij && last.partij.score, errs: errs.slice() };
    report.errors.push(...errs);
    await br.close();
    console.log('goals 4v4', JSON.stringify(report.goals4));
  }

  // ----- 5. portrait touch: joystick + buttons -----
  {
    const { br, p, errs } = await boot({ ctx: { ...devices['iPhone 13'] }, wait: 1600 });
    // force touch pad visible
    await p.evaluate(() => {
      const pad = document.getElementById('partijpad');
      pad.classList.add('force-touch', 'touch');
      if (typeof syncPartijPad === 'function') {}
      pad.classList.remove('hidden');
    });
    // if syncPartijPad overwrites, call a flag
    await p.evaluate(() => { document.getElementById('partijpad').classList.add('force-touch'); });
    await p.waitForTimeout(100);
    // peek pad visibility
    const vis = await p.evaluate(() => {
      const pad = document.getElementById('partijpad');
      const joy = document.getElementById('joy');
      const shoot = document.getElementById('btnPShoot');
      return { pad: pad.className, joyVis: !!(joy && joy.offsetParent), shootVis: !!(shoot && shoot.offsetParent), hasball: pad.classList.contains('hasball') };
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
    // shoot button if visible, else pass
    const shootVis = await p.evaluate(() => {
      const b = document.getElementById('btnPShoot');
      return !!(b && b.offsetParent && getComputedStyle(b).display !== 'none');
    });
    if (shootVis) {
      const b = p.locator('#btnPShoot');
      await b.hover();
      await p.mouse.down(); await p.waitForTimeout(400); await p.mouse.up();
    } else {
      const t = p.locator('#btnPTackle');
      if (await t.isVisible()) await t.tap();
    }
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${OUT}/iphone_touch.png` });
    report.touch = { vis, moved, shootVis, after: afterJoy.human, cam: afterJoy.cam, clipped: afterJoy.cam && afterJoy.cam.clipped, errs: errs.slice() };
    report.errors.push(...errs);
    await br.close();
    console.log('touch', JSON.stringify(report.touch));
  }

  // ----- 6. gamepad: left stick + buttons -----
  {
    const init = () => {
      const mk = (i, id) => ({ id, index: i, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })) });
      window.__pads = [mk(0, 'Joy-Con (L/R) (STANDARD GAMEPAD Vendor: 057e Product: 200e)'), null, null, null];
      navigator.getGamepads = () => window.__pads;
      window.__axis = (a, v, ms = 400) => { const p = window.__pads[0]; p.axes[a] = v; setTimeout(() => { p.axes[a] = 0; }, ms); };
      window.__press = (b, ms = 90) => { const p = window.__pads[0]; p.buttons[b].pressed = true; p.buttons[b].value = 1; setTimeout(() => { p.buttons[b].pressed = false; p.buttons[b].value = 0; }, ms); };
    };
    const { br, p, errs } = await boot({ init, wait: 1500 });
    const before = await info(p);
    await p.evaluate(() => __axis(1, -1, 700)); // stick up
    await p.waitForTimeout(750);
    const after = await info(p);
    const moved = after.human && before.human && Math.hypot(after.human.x - before.human.x, after.human.z - before.human.z) > 0.4;
    await p.evaluate(() => __press(4, 120)); // L bumper pass
    await p.waitForTimeout(300);
    const afterPass = await info(p);
    await p.screenshot({ path: `${OUT}/desk_gamepad.png` });
    report.gamepad = { moved, start: before.human, after: after.human, passed: afterPass.partij && afterPass.partij.carrier !== 0, cam: after.cam, errs: errs.slice() };
    report.errors.push(...errs);
    await br.close();
    console.log('gamepad', JSON.stringify(report.gamepad));
  }

  const ok = report.desktop.moved && report.desktop.dribble && report.camera.allOk && report.goals.ok && report.goals4.ok && !report.errors.length;
  console.log('SUMMARY', JSON.stringify({ ok, desktop: report.desktop, camera: report.camera.allOk, goals3: report.goals, goals4: report.goals4, touch: report.touch, gamepad: report.gamepad, errors: report.errors }));
  process.exit(ok ? 0 : 1);
})();
