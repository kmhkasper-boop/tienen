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
module.exports = { playUntilEnd };
