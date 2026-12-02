// gedeelde "menselijke" testspeler: drukt op het juiste moment
async function playUntilEnd(p, opts) {
  const { press, log = () => {}, maxMs = 360000, shots = ['schot', 'kop', 'hak', 'omhaal'], shotEvery } = opts;
  const t0 = Date.now(); const seen = { receive: 0, keeper: 0, finale: 0, actions: {} }; let lastKey = null; let i = 0, si = 0;
  let screens = {};
  while (Date.now() - t0 < maxMs) {
    const info = await p.evaluate(() => __tienen.info());
    screens[info.phase] = 1;
    if (info.screen === 'result') return { ok: true, info, seen, ms: Date.now() - t0, screens };
    const pd = info.pending;
    if (pd && pd.human && !pd.resolved) {
      const key = pd.kind + ':' + pd.who + ':' + Math.round((pd.inGame + Date.now() / 1000) * 10);
      if (pd.inReal <= 0.03 && lastKey !== key) {
        lastKey = key;
        let act;
        if (pd.kind === 'keeper') {
          const dx = info.shot ? info.shot.cx - info.keeperX : 0; const sx = Math.sign(info.camRightX) || 1;
          act = Math.abs(dx) > 0.55 ? (Math.sign(dx) === -sx ? 'left' : 'right') : (info.shot && info.shot.cy > 1.3 ? 'up' : 'catch');
        } else if (pd.kind === 'finale') act = 'shoot';
        else if (!info.scoreklaar && !pd.pass) act = (i++ % 4 === 3) ? 'juggle' : 'pass';
        else act = shots[(si++) % shots.length];
        seen[pd.kind]++; seen.actions[act] = (seen.actions[act] || 0) + 1;
        await press(act, pd);
        log(act, JSON.stringify(info.points));
      }
    }
    await p.waitForTimeout(8);
  }
  return { ok: false, info: await p.evaluate(() => __tienen.info()), seen, screens };
}
function keeperAct(info) {
  const dx = info.shot ? info.shot.cx - info.keeperX : 0; const sx = Math.sign(info.camRightX) || 1;
  return Math.abs(dx) > 0.55 ? (Math.sign(dx) === -sx ? 'left' : 'right') : (info.shot && info.shot.cy > 1.3 ? 'up' : 'catch');
}
// speelt leren/trainen: kiest de actie die de les of truc vraagt; stopt als until(info) waar is
async function playDrill(p, opts) {
  const { press, until, maxMs = 240000, log = () => {}, onStep } = opts;
  const t0 = Date.now(); let lastKey = null; const seen = {}; let lastLi = -1;
  const MAP = { receive: 'juggle', juggle: 'juggle', pass: 'pass', shoot: 'schot', kop: 'kop', hak: 'hak', omhaal: 'omhaal', special: 'special', keeper: 'catch', duel: 'duel' };
  while (Date.now() - t0 < maxMs) {
    const info = await p.evaluate(() => __tienen.info());
    if (until(info)) return { ok: true, info, seen, ms: Date.now() - t0 };
    if (info.drill && info.drill.li !== lastLi) { lastLi = info.drill.li; if (onStep) await onStep(info); }
    const d = info.duel;
    if (d && d.phase && d.phase !== 'done' && d.phase !== 'zoom') {
      const key = 'duel:' + d.phase + ':' + d.si + ':' + (d.need || '');
      if (lastKey !== key) {
        lastKey = key;
        let act = null;
        if (d.phase === 'offer') act = (d.need === 'SPEC' || d.kind === 'special') ? 'SPEC' : 'LEFT';
        else if (d.phase === 'seq' && d.need) act = d.need;
        else if (d.phase === 'feint') act = d.role === 'atk' ? (d.foeFeint === 'L' ? 'R' : 'L') : d.foeFeint;
        if (act) { seen[act] = (seen[act] || 0) + 1; await press(act, null, info); log('duel:' + act); }
      }
      await p.waitForTimeout(40);
      continue;
    }
    const pd = info.pending;
    if (pd && pd.human && !pd.resolved) {
      const key = pd.kind + ':' + Math.round((pd.inGame + Date.now() / 1000) * 10);
      if (pd.inReal <= 0.03 && lastKey !== key) {
        lastKey = key;
        let act = pd.kind === 'keeper' ? keeperAct(info) : (MAP[info.drill ? info.drill.cue : 'juggle'] || 'juggle');
        if (act === 'schot' && !info.scoreklaar && !pd.pass) act = 'pass';
        seen[act] = (seen[act] || 0) + 1;
        await press(act, pd, info);
        // hooghouden / aannemen: UP buffer + bevestiging
        if (act === 'juggle') { await p.waitForTimeout(50); await press('juggle', pd, info); }
        log(act);
      }
    }
    await p.waitForTimeout(8);
  }
  return { ok: false, info: await p.evaluate(() => __tienen.info()), seen };
}
module.exports = { playUntilEnd, playDrill, keeperAct };
