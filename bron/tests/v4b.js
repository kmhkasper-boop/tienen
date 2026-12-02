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
  await p.goto(URL + '?' + (opts.q || 'nosw&nointro&unlock&mode=partij&n=3&to=1'), { waitUntil: 'load' });
  await p.waitForTimeout(opts.wait || 1300);
  return { br, p, errs };
}
const info = p => p.evaluate(() => __tienen.info());

(async () => {
  // pass after pickup fix
  {
    const { br, p, errs } = await boot();
    const before = await info(p);
    await p.keyboard.press('KeyJ');
    await p.waitForTimeout(500);
    const after = await info(p);
    const passed = after.partij.carrier !== 0 || (after.ball && Math.hypot(after.ball.x - before.human.x, after.ball.z - before.human.z) > 1.4);
    console.log('pass', JSON.stringify({ passed, car0: before.partij.carrier, car1: after.partij.carrier, ball: after.ball, errs }));
    await p.screenshot({ path: `${OUT}/desk_pass.png` });
    await br.close();
    if (!passed) process.exitCode = 1;
  }

  // skill in flow
  {
    const { br, p, errs } = await boot();
    await p.evaluate(() => {
      const h = __tienen.G.players.find(x => x.isHuman);
      const foe = __tienen.G.players.find(x => x.team !== h.team);
      foe.pos.set(h.pos.x + 0.7, 0, h.pos.z + 0.2); foe.goal.copy(foe.pos);
      __tienen.G.partij.lastDuel = -10; __tienen.G.partij.kickoffT = -10;
    });
    let seen = false, done = false, result = null;
    for (let i = 0; i < 40; i++) {
      const I = await info(p);
      if (I.duel && I.duel.phase === 'offer') {
        seen = true;
        await p.screenshot({ path: `${OUT}/desk_skill.png` });
        await p.keyboard.press(I.duel.need === 'SPEC' ? 'KeyE' : 'ArrowLeft');
        await p.waitForTimeout(250);
        const A = await info(p);
        result = A.duel && A.duel.result || 'resolved';
        done = true;
        break;
      }
      await p.waitForTimeout(80);
    }
    await p.screenshot({ path: `${OUT}/desk_skill_after.png` });
    console.log('skill', JSON.stringify({ seen, done, result, errs }));
    await br.close();
    if (!seen) process.exitCode = 1;
  }

  // portrait touch
  {
    const { br, p, errs } = await boot({ ctx: { ...devices['iPhone 13'] }, wait: 1600 });
    await p.evaluate(() => {
      const pad = document.getElementById('partijpad');
      pad.classList.add('force-touch', 'touch');
      pad.classList.remove('hidden');
    });
    await p.waitForTimeout(200);
    await p.screenshot({ path: `${OUT}/iphone_touch.png` });
    const vis = await p.evaluate(() => {
      const joy = document.getElementById('joy'), shoot = document.getElementById('btnPShoot'), pass = document.getElementById('btnPPass');
      const r = el => !!(el && el.offsetWidth && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden');
      return { joy: r(joy), shoot: r(shoot), pass: r(pass), pad: document.getElementById('partijpad').className };
    });
    const before = await info(p);
    await p.evaluate(() => {
      const ev = (type, x, y, id=1) => {
        const j = document.getElementById('joy');
        j.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, clientX: x, clientY: y, pointerType: 'touch' }));
      };
      const r = document.getElementById('joy').getBoundingClientRect();
      const cx = r.left + r.width/2, cy = r.top + r.height/2;
      ev('pointerdown', cx, cy);
      ev('pointermove', cx, cy - 45);
    });
    await p.waitForTimeout(700);
    await p.evaluate(() => {
      const j = document.getElementById('joy');
      const r = j.getBoundingClientRect();
      j.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, clientX: r.left+r.width/2, clientY: r.top, pointerType: 'touch' }));
    });
    const after = await info(p);
    const moved = after.human && before.human && Math.hypot(after.human.x-before.human.x, after.human.z-before.human.z) > 0.3;
    // press visible action via evaluate
    await p.evaluate(() => {
      const pad = document.getElementById('partijpad');
      const has = pad.classList.contains('hasball');
      const id = has ? 'btnPPass' : 'btnPTackle';
      const b = document.getElementById(id);
      b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2 }));
      b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2 }));
    });
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${OUT}/iphone_touch_after.png` });
    console.log('touch', JSON.stringify({ vis, moved, start: before.human, after: after.human, cam: after.cam, clipped: after.cam && after.cam.clipped, errs }));
    await br.close();
    if (!vis.joy || !moved) process.exitCode = 1;
  }

  // gamepad
  {
    const init = () => {
      const mk = (i, id) => ({ id, index: i, connected: true, mapping: 'standard', timestamp: 0, axes: [0,0,0,0], buttons: Array.from({length:17},()=>({pressed:false,value:0,touched:false})) });
      window.__pads = [mk(0,'Joy-Con (L/R) (STANDARD GAMEPAD Vendor: 057e Product: 200e)'), null, null, null];
      navigator.getGamepads = () => window.__pads;
      window.__axis = (a,v,ms=500) => { const p=window.__pads[0]; p.axes[a]=v; setTimeout(()=>{p.axes[a]=0;},ms); };
      window.__press = (b,ms=100) => { const p=window.__pads[0]; p.buttons[b].pressed=true; p.buttons[b].value=1; setTimeout(()=>{p.buttons[b].pressed=false;p.buttons[b].value=0;},ms); };
    };
    const { br, p, errs } = await boot({ init, wait: 1500 });
    const before = await info(p);
    await p.evaluate(() => __axis(1, -1, 700));
    await p.waitForTimeout(750);
    const after = await info(p);
    const moved = after.human && before.human && Math.hypot(after.human.x-before.human.x, after.human.z-before.human.z) > 0.4;
    await p.evaluate(() => __press(4, 120));
    await p.waitForTimeout(350);
    const afterPass = await info(p);
    await p.screenshot({ path: `${OUT}/desk_gamepad.png` });
    console.log('gamepad', JSON.stringify({ moved, start: before.human, after: after.human, car: afterPass.partij && afterPass.partij.carrier, cam: after.cam, errs }));
    await br.close();
    if (!moved) process.exitCode = 1;
  }
  process.exit(process.exitCode || 0);
})();
