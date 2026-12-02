// Live: service worker registreert, offline-cache werkt, geen consolefouten, reset via 7x titel
const { chromium } = require('playwright');
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => localStorage.setItem('tienen_intro', '1'));
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PE ' + e.message));
  const U = 'https://kmhkasper-boop.github.io/tienen/';
  await p.goto(U); await p.waitForTimeout(4000);
  const sw = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { active: !!(r && r.active), ctrl: !!navigator.serviceWorker.controller, caches: await caches.keys() }; });
  await p.reload(); await p.waitForTimeout(2500);
  const ctrl2 = await p.evaluate(() => !!navigator.serviceWorker.controller);
  await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(2500);
  const offline = await p.evaluate(() => !!window.__tienen && __tienen.G.screen);
  await ctx.setOffline(false);
  for (let i = 0; i < 7; i++) await p.click('#title', { force: true });
  await p.waitForTimeout(3000);
  console.log(JSON.stringify({ sw, ctrl2, offline, afterReset: p.url(), version: await p.evaluate(() => __tienen.version) }));
  console.log('errors', errs);
  await br.close();
})();
