const { chromium } = require('playwright'); const { playUntilEnd } = require('./bot');
const URL = process.env.URL || 'http://localhost:8931/';
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PE ' + e.message));
  await p.goto(URL + '?nosw&nointro&fk=me&pts=' + (process.env.PTS || 4), { waitUntil: 'load' }); await p.waitForTimeout(1500);
  // alleen toetsenbord: Alleen starten (focus landt op Alleen)
  await p.keyboard.press('Enter');
  await p.waitForTimeout(500);
  const scr = await p.evaluate(() => __tienen && __tienen.info && __tienen.info().screen);
  if (scr !== 'play' && scr !== 'bod') {
    await p.click('#btnAlone');
    await p.waitForTimeout(400);
  }
  let shotN = 0;
  const press = async (act) => {
    const k = p.keyboard;
    if (act === 'pass') await k.press('KeyJ');
    else if (act === 'juggle') await k.press('ArrowUp');
    else if (act === 'schot') { await k.down('ArrowLeft'); await p.waitForTimeout(1); await k.up('ArrowLeft'); await k.press('Space'); }
    else if (act === 'kop') await k.press('KeyK');
    else if (act === 'hak') await k.press('KeyH');
    else if (act === 'omhaal') { await k.press('ArrowUp'); await p.waitForTimeout(60); await k.press('ArrowDown'); }
    else if (act === 'left') await k.press('ArrowLeft');
    else if (act === 'right') await k.press('ArrowRight');
    else if (act === 'up') await k.press('ArrowUp');
    else if (act === 'catch' || act === 'shoot') await k.press('Space');
    if (['schot', 'kop', 'hak', 'omhaal'].includes(act)) {
      shotN++;
      if (act === 'omhaal' && shotN < 12) { await p.waitForTimeout(250); await p.screenshot({ path: 'shots/k_omhaal_' + shotN + '.png' }); }
    }
    if (act === 'left' || act === 'right' || act === 'catch' || act === 'up') { await p.waitForTimeout(80); if (!global.kshot) { global.kshot = 1; await p.screenshot({ path: 'shots/k_keeper.png' }); } }
  };
  const r = await playUntilEnd(p, { press });
  await p.waitForTimeout(800); await p.screenshot({ path: 'shots/k_result.png' });
  console.log(JSON.stringify(r)); console.log('fps', await p.evaluate(() => [__tienen.fps, __tienen.fpsMin]));
  console.log('errors', errs);
  await br.close();
})();
