const { chromium, devices } = require('playwright');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8931/';
const OUT = 'screenshots-v3';
fs.mkdirSync(OUT, { recursive: true });

async function go(ctxOpts, tag) {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext(ctxOpts);
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PE ' + e.message));
  const shot = async (n) => { await p.screenshot({ path: `${OUT}/${tag}_${n}.png` }); console.log('shot', tag, n); };

  await p.goto(URL + '?nosw&nointro&unlock', { waitUntil: 'load' });
  await p.waitForTimeout(1400);
  await shot('01_menu');
  await p.click('#btnMore').catch(()=>p.tap('#btnMore'));
  await p.waitForTimeout(350);
  await shot('02_meer');
  await p.click('#btnPick').catch(()=>p.tap('#btnPick'));
  await p.waitForTimeout(500);
  await shot('03_pick');
  await p.click('#btnPickBack').catch(()=>p.tap('#btnPickBack'));
  await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('[data-pts="5"]').click());
  await p.click('#btnAlone').catch(()=>p.tap('#btnAlone'));
  await p.waitForTimeout(800);
  await shot('04_match_banner');
  await p.waitForTimeout(1600);
  await p.evaluate(() => { __tienen.G.paused = true; });
  await shot('05_match_jij');
  await p.evaluate(() => { __tienen.G.paused = false; });

  // BAL OP DE GROND overlay (forced, then a real one if possible)
  await p.evaluate(() => {
    const W = innerWidth, H = innerHeight;
    // banner + popup like the game does
  });
  // let a ball drop: wait for live then force onGround via pausing? skip force — wait later

  // scoreklaar aim: training schot
  await p.goto(URL + '?nosw&nointro&unlock&mode=train', { waitUntil: 'load' });
  await p.waitForTimeout(1000);
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('#tricks button')].find(x => x.dataset.t === 'schot');
    if (b) b.click();
  });
  let gotAim = false;
  for (let i = 0; i < 140 && !gotAim; i++) {
    const info = await p.evaluate(() => __tienen.info());
    const pd = info.pending;
    if (info.scoreklaar && pd && pd.human && !pd.resolved && pd.inReal < 0.35) {
      await p.evaluate(() => { __tienen.G.paused = true; });
      await shot('09_aim_scoreklaar');
      await p.evaluate(() => { __tienen.G.paused = false; });
      gotAim = true;
    }
    await p.waitForTimeout(25);
  }
  if (!gotAim) console.log(tag, 'no aim snap');

  // omhaal tutorial text
  await p.goto(URL + '?nosw&nointro&unlock&mode=tut', { waitUntil: 'load' });
  await p.waitForTimeout(1000);
  await p.evaluate(() => __tienen.setLesson(6));
  await p.waitForTimeout(500);
  const t = await p.evaluate(() => (document.getElementById('lTitle')||{}).textContent + ' | ' + (document.getElementById('lText')||{}).innerText);
  console.log(tag, 'tut', t);
  await shot('13_tut_omhaal');

  // forced BAL OP DE GROND using in-page functions? not exported. Recreate look via DOM:
  await p.evaluate(() => {
    const b = document.getElementById('banner'), big = document.getElementById('bannerBig'), sm = document.getElementById('bannerSmall');
    big.textContent = 'BAL OP DE GROND'; big.style.color = '#ff6b5b'; sm.textContent = 'De keeper krijgt de bal';
    b.classList.add('show');
  });
  await shot('14_bal_op_grond');

  console.log(tag, 'errors', errs);
  await br.close();
  return errs;
}

(async () => {
  await go({ viewport: { width: 1024, height: 700 } }, 'desk');
  await go({ ...devices['iPhone 13'] }, 'iphone');
  console.log('done');
})();
