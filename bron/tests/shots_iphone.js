const { chromium, devices } = require('playwright');
const URL = process.env.URL || 'http://localhost:8931/';
const OUT = 'screenshots-v3';
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PE ' + e.message));
  const shot = async (n) => { await p.screenshot({ path: `${OUT}/iphone_${n}.png` }); console.log('shot', n); };

  await p.goto(URL + '?nosw&nointro&unlock', { waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await shot('01_menu');
  await p.evaluate(() => document.getElementById('btnMore').click());
  await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('more').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(200);
  await shot('02_meer');
  await p.evaluate(() => { document.getElementById('btnMore').click(); document.getElementById('btnPick').click(); });
  await p.waitForTimeout(500);
  await shot('03_pick');
  await p.evaluate(() => document.getElementById('btnPickBack').click());
  await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('[data-pts="5"]').click(); document.getElementById('btnAlone').click(); });
  await p.waitForTimeout(800);
  await shot('04_match_banner');
  await p.waitForTimeout(1800);
  await p.evaluate(() => { __tienen.G.paused = true; });
  await shot('05_match_jij');
  await p.evaluate(() => { __tienen.G.paused = false; });
  // wait for hint
  for (let i=0;i<60;i++) {
    const h = await p.evaluate(() => document.getElementById('hint').innerText);
    if (h && h.length > 3) { await p.evaluate(() => { __tienen.G.paused = true; }); await shot('15_hint_portrait'); await p.evaluate(() => { __tienen.G.paused = false; }); break; }
    await p.waitForTimeout(50);
  }

  await p.goto(URL + '?nosw&nointro&unlock&mode=train', { waitUntil: 'load' });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const b = [...document.querySelectorAll('#tricks button')].find(x => x.dataset.t === 'omhaal'); if (b) b.click(); });
  await p.waitForTimeout(400);
  for (let i=0;i<100;i++) {
    const info = await p.evaluate(() => __tienen.info());
    const pd = info.pending;
    if (pd && pd.human && !pd.resolved && Math.abs(pd.inReal) < 0.1) {
      await p.evaluate(() => { __tienen.G.paused = true; });
      await shot('08_nu_ring_omhaal');
      await p.evaluate(() => { __tienen.G.paused = false; });
      break;
    }
    await p.waitForTimeout(25);
  }

  await p.goto(URL + '?nosw&nointro&unlock&mode=tut', { waitUntil: 'load' });
  await p.waitForTimeout(1000);
  await p.evaluate(() => __tienen.setLesson(6));
  await p.waitForTimeout(400);
  await shot('13_tut_omhaal');

  // BAL OP DE GROND with banner + popup style
  await p.evaluate(() => {
    const b = document.getElementById('banner'), big = document.getElementById('bannerBig'), sm = document.getElementById('bannerSmall');
    big.textContent = 'BAL OP DE GROND'; big.style.color = '#ff6b5b'; sm.textContent = 'De keeper krijgt de bal';
    b.classList.add('show');
  });
  await shot('14_bal_op_grond');

  // recapture desk-like banner on this phone too already done

  console.log('errors', errs);
  await br.close();
})();
