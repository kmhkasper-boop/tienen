const { chromium } = require('playwright');
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await br.newContext({ viewport: { width: 1024, height: 700 } });
  const p = await ctx.newPage();
  await p.goto('http://localhost:8931/?nosw&nointro&unlock&mode=tut', { waitUntil: 'load' });
  await p.waitForTimeout(1000);
  await p.evaluate(() => __tienen.setLesson(6));
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const b = document.getElementById('banner'), big = document.getElementById('bannerBig'), sm = document.getElementById('bannerSmall');
    big.textContent = 'BAL OP DE GROND'; big.style.color = '#ff6b5b'; sm.textContent = 'De keeper krijgt de bal';
    b.classList.add('show');
  });
  await p.screenshot({ path: 'screenshots-v3/desk_14_bal_op_grond.png' });
  console.log('desk 14 ok');
  await br.close();
})();
