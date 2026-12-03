// v8-screenshots
const { chromium, devices } = require('playwright');
const URL = process.env.URL || 'http://localhost:8931/';
const OUT = 'screenshots-v8';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hideIntro = p => p.evaluate(() => { const P = __tienen.G.partij; if (P) P.introUntil = 1; document.getElementById('pintro').classList.add('hidden'); });
async function boot(ctxOpts, q, init) {
  const br = await chromium.launch({ args: GL });
  const ctx = await br.newContext(ctxOpts); if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL + '?' + q, { waitUntil: 'load' }); await p.waitForTimeout(1700);
  return { br, ctx, p, errs };
}
const scene = async (p, o) => { await hideIntro(p); return p.evaluate(o => {
  const T = __tienen, G = T.G, P = G.partij;
  const field = G.players.filter(q => q.i !== G.keeper); const h = field.find(q => q.isHuman) || field[0];
  for (const q of G.players) { q.isHuman = false; q.src = null; } h.isHuman = true; h.src = 'any';
  G.phase = 'live'; P.kickoffT = -99; P.trickCd = 0; P.nextGrab = G.gt + 99; P.volley = null;
  h.pos.set(o.hx, 0, o.hz); h.goal.copy(h.pos); h.face = Math.PI;
  field.filter(q => q !== h).forEach((m, i) => { const a = o.mates[i] || [4.5, 12]; m.pos.set(a[0], 0, a[1]); m.goal.copy(m.pos); m.stunUntil = i === 0 ? 0 : G.gt + 999; m._aiAt = G.gt + 99; });
  const k = G.players[G.keeper]; k.pos.set(0, 0, 0.6); k.goal.copy(k.pos); k.points = Math.max(k.points, 6);
  P.carrier = h.i; T.ball.pos.set(h.pos.x, 0.11, h.pos.z - 0.4); T.ball.vel.set(0, 0, 0); T.ball.state = 'live'; T.ball.held = null; T.ball.lastToucher = h.i; G._camSnap = true;
}, o); };

(async () => {
  const all = [];
  // 1 iPhone: kiesscherm met stats + oudere spelers weg (di 10:00)
  { const { br, ctx, p, errs } = await boot({ ...devices['iPhone 13'] }, 'nosw&nointro&unlock&dag=di&tijd=10:00');
    await p.evaluate(() => document.getElementById('btnPick').click()); await sleep(600);
    await p.screenshot({ path: `${OUT}/1_pick_oudere_weg.png` }); all.push(...errs);
    // 2 zelfde, vrijdagavond 19:15: oudere spelers beschikbaar, Daan geselecteerd
    await p.goto(URL + '?nosw&nointro&unlock&dag=vr&tijd=19:15'); await sleep(1500);
    await p.evaluate(() => document.getElementById('btnPick').click()); await sleep(500);
    await p.evaluate(() => [...document.querySelectorAll('#pickGrid2 .pickcell')].find(c => c.innerText.startsWith('Daan')).click()); await sleep(400);
    await p.screenshot({ path: `${OUT}/2_pick_daan_kan_nu.png` });
    // 3 menu met kaart + Meer (Tienen vrij/makkelijk)
    await p.goto(URL + '?nosw&nointro&unlock&dag=vr&tijd=19:15&kid=daan'); await sleep(1500);
    await p.screenshot({ path: `${OUT}/3_menu_daan.png` });
    await br.close(); }
  // 4 iPhone tienen: intro
  { const { br, ctx, p, errs } = await boot({ ...devices['iPhone 13'] }, 'nosw&nointro&unlock&mode=alone&fk=ai&pc=3&kid=fenna', `localStorage.setItem('tienen_asw','auto')`);
    await p.waitForFunction(() => __tienen.G.phase === 'live', null, { timeout: 15000 }).catch(() => { }); await sleep(600);
    await p.screenshot({ path: `${OUT}/4_iphone_tienen_uitleg.png` });
    await hideIntro(p);
    await scene(p, { hx: -1.2, hz: 8.2, mates: [[2.6, 4.8]] }); await sleep(500);
    await p.screenshot({ path: `${OUT}/5_iphone_tienen_vrij.png` });
    // hoog overspelen
    const cdp = await ctx.newCDPSession(p);
    const b = await p.evaluate(() => { const r = document.getElementById('btnPLoft').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await p.evaluate(() => { const h = __tienen.G.players.find(q => q.isHuman); h.face = Math.atan2(2.2, -3.0); });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y: b.y, id: 7 }] }); await sleep(70); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    for (let i = 0; i < 40; i++) { await sleep(50); if (await p.evaluate(() => __tienen.ball.scoreklaar)) break; }
    await sleep(120); await p.screenshot({ path: `${OUT}/6_iphone_scoreklaar.png` });
    all.push(...errs); await br.close(); }
  // 7 toetsenbord tienen scoreklaar + keyguide
  { const { br, p, errs } = await boot({ viewport: { width: 1280, height: 720 } }, 'nosw&nointro&unlock&mode=alone&fk=ai&pc=3&kid=fenna');
    await p.waitForFunction(() => __tienen.G.phase === 'live', null, { timeout: 15000 }).catch(() => { });
    await scene(p, { hx: -1.2, hz: 8.2, mates: [[2.6, 4.8]] }); await sleep(300);
    await p.keyboard.down('KeyD'); await p.keyboard.down('KeyW'); await sleep(140); await p.keyboard.down('KeyK'); await sleep(70); await p.keyboard.up('KeyK'); await p.keyboard.up('KeyD'); await p.keyboard.up('KeyW');
    for (let i = 0; i < 40; i++) { await sleep(50); if (await p.evaluate(() => __tienen.ball.scoreklaar)) break; }
    await sleep(150); await p.screenshot({ path: `${OUT}/7_pc_scoreklaar_wissel.png` });
    await p.keyboard.down('ArrowDown'); await sleep(60); await p.keyboard.up('ArrowDown'); await sleep(420);
    await p.screenshot({ path: `${OUT}/8_pc_hakje_schot.png` });
    all.push(...errs); await br.close(); }
  // 9 Lotte speelt (wo 14:00), 10 Meer instellingen
  { const { br, p, errs } = await boot({ viewport: { width: 1280, height: 720 } }, 'nosw&nointro&unlock&mode=alone&fk=ai&pc=3&kid=lotte&dag=wo&tijd=14:00');
    await p.waitForFunction(() => __tienen.G.phase === 'live', null, { timeout: 15000 }).catch(() => { });
    await scene(p, { hx: 0.5, hz: 6.0, mates: [[3, 4.5]] }); await sleep(500);
    await p.screenshot({ path: `${OUT}/9_pc_lotte_speelt.png` });
    await p.goto(URL + '?nosw&nointro&unlock'); await sleep(1400);
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /meer/i.test(x.textContent) && x.offsetParent); if (b) b.click(); }); await sleep(400);
    await p.screenshot({ path: `${OUT}/10_meer_tienen_vrij.png` });
    all.push(...errs); await br.close(); }
  console.log('errs', JSON.stringify(all));
})();
