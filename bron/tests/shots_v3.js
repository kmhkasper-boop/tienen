// Screenshots for v3 playtest review: menu, rooster, JIJ, fail, NU-ring, aim, tutorial, training, keeper, iPhone.
const { chromium, webkit, devices } = require('playwright');
const fs = require('fs');
const URL = process.env.URL || 'http://localhost:8931/';
const OUT = 'screenshots-v3';
fs.mkdirSync(OUT, { recursive: true });

async function run(browserType, ctxOpts, tag) {
  const br = await browserType.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext(ctxOpts);
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PE ' + e.message));
  const shot = async (n) => { await p.screenshot({ path: `${OUT}/${tag}_${n}.png` }); console.log('shot', tag, n); };

  await p.goto(URL + '?nosw&nointro&unlock', { waitUntil: 'load' });
  await p.waitForTimeout(1600);
  await shot('01_menu');

  // meer + kort potje
  if (tag === 'iphone') await p.tap('#btnMore'); else await p.click('#btnMore');
  await p.waitForTimeout(400);
  await shot('02_meer');

  // rooster
  if (tag === 'iphone') await p.tap('#btnPick'); else await p.click('#btnPick');
  await p.waitForTimeout(600);
  await shot('03_pick');
  if (tag === 'iphone') await p.tap('#btnPickBack'); else await p.click('#btnPickBack');
  await p.waitForTimeout(300);

  // Alleen: start banner + JIJ
  await p.evaluate(() => { document.querySelector('[data-pts="5"]').click(); });
  if (tag === 'iphone') await p.tap('#btnAlone'); else await p.click('#btnAlone');
  await p.waitForTimeout(700);
  await shot('04_match_banner');
  await p.waitForTimeout(2000);
  await p.evaluate(() => { __tienen.G.paused = true; });
  await shot('05_match_jij');
  await p.evaluate(() => { __tienen.G.paused = false; });

  // force fail banners
  await p.evaluate(() => {
    const { W, H } = { W: innerWidth, H: innerHeight };
  });
  // wait for a pending receive, press early, snap
  let early = false;
  for (let i = 0; i < 80 && !early; i++) {
    const iinfo = await p.evaluate(() => {
      const pd = __tienen.info().pending;
      return pd && pd.human && !pd.resolved && pd.kind === 'receive' ? pd.inReal : null;
    });
    if (iinfo != null && iinfo > 0.35) {
      await p.keyboard.press('KeyJ');
      await p.waitForTimeout(180);
      await shot('06_te_vroeg');
      early = true;
    }
    await p.waitForTimeout(40);
  }
  if (!early) {
    await p.evaluate(() => {
      // fallback: show the fail UI directly
      const ev = document.createEvent ? null : null;
    });
    await p.evaluate(() => {
      // use in-game helpers if present
    });
  }

  // go to training omhaal for NU-ring
  await p.goto(URL + '?nosw&nointro&unlock&mode=train', { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  await p.waitForTimeout(800);
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('#tricks button')].find(x => x.dataset.t === 'omhaal');
    if (b) b.click();
  });
  await p.waitForTimeout(400);
  await shot('07_train_omhaal_start');
  for (let i = 0; i < 120; i++) {
    const info = await p.evaluate(() => __tienen.info());
    const pd = info.pending;
    if (pd && pd.human && !pd.resolved && Math.abs(pd.inReal) < 0.08) {
      await p.evaluate(() => { __tienen.G.paused = true; });
      await shot('08_nu_ring_omhaal');
      await p.evaluate(() => { __tienen.G.paused = false; });
      await p.keyboard.press('ArrowUp');
      await p.waitForTimeout(50);
      await p.keyboard.press('ArrowDown');
      break;
    }
    await p.waitForTimeout(20);
  }

  // scoreklaar aim + hint (training schot)
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('#tricks button')].find(x => x.dataset.t === 'schot');
    if (b) b.click();
  });
  await p.waitForTimeout(400);
  for (let i = 0; i < 100; i++) {
    const info = await p.evaluate(() => __tienen.info());
    const pd = info.pending;
    if (info.scoreklaar && pd && pd.human && !pd.resolved && pd.inReal < 0.25) {
      await p.evaluate(() => { __tienen.G.paused = true; });
      await shot('09_aim_scoreklaar');
      await p.evaluate(() => { __tienen.G.paused = false; });
      break;
    }
    await p.waitForTimeout(25);
  }

  // tutorial hakje + omhaal texts
  await p.goto(URL + '?nosw&nointro&unlock&mode=tut', { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { if (__tienen.setLesson) __tienen.setLesson(5); }); // 0-index? check
  await p.waitForTimeout(600);
  // try to find lesson titles
  const title = await p.evaluate(() => document.getElementById('lTitle') && document.getElementById('lTitle').textContent);
  console.log(tag, 'lesson after setLesson 5:', title);
  await shot('10_tut_current');

  // keeper training
  await p.goto(URL + '?nosw&nointro&unlock', { waitUntil: 'load' });
  await p.waitForTimeout(1000);
  await p.evaluate(() => __tienen.startDrill('training'));
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('#tricks button')].find(x => x.dataset.t === 'keepen' || x.dataset.t === 'keeper');
    if (b) b.click();
  });
  await p.waitForTimeout(800);
  await shot('11_train_keepen');
  for (let i = 0; i < 80; i++) {
    const info = await p.evaluate(() => __tienen.info());
    if (info.pending && info.pending.kind === 'keeper' && info.pending.human) {
      await p.evaluate(() => { __tienen.G.paused = true; });
      await shot('12_keeper');
      await p.evaluate(() => { __tienen.G.paused = false; });
      break;
    }
    await p.waitForTimeout(40);
  }

  console.log(tag, 'errors', errs);
  await br.close();
  return errs;
}

(async () => {
  const desk = await run(chromium, { viewport: { width: 1024, height: 700 } }, 'desk');
  const phone = await run(webkit, { ...devices['iPhone 13'], isMobile: true }, 'iphone');
  console.log('DONE desk', desk.length, 'iphone', phone.length);
})();
