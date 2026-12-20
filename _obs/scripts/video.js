const { chromium } = require('playwright');
const fs = require('fs');
const [OUT, NAME, SET, FRAMES, PER] = [process.argv[2], process.argv[3], JSON.parse(process.argv[4]), +process.argv[5], +process.argv[6] || 1];
const dir = `${OUT}/${NAME}_frames`; fs.mkdirSync(dir, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => typeof S !== 'undefined' && S && DATA);
  await p.evaluate(SET => { setPlaying(false); for (const [k, v] of Object.entries(SET)) { const el = document.getElementById(k); if (el.type === 'checkbox') el.checked = v; else el.value = String(v); } document.getElementById('seed').value = '3'; readouts(); compute(); }, SET);
  const log = [];
  for (let f = 0; f < FRAMES; f++) {
    const r = await p.evaluate(PER => {
      for (let i = 0; i < PER; i++) step(S);
      const v = V(), cp = Math.max(8, Math.round(720 / S.W)); const c = document.createElement('canvas'); c.width = S.W * cp; c.height = S.H * cp;
      drawWindow(c.getContext('2d'), cp, makeSprites(v, cp), v); return { png: c.toDataURL('image/png'), g: S.G.chars.join(''), T: S.T };
    }, PER);
    fs.writeFileSync(`${dir}/${String(f).padStart(4, '0')}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
    if (!log.length || log[log.length - 1].g !== r.g) log.push({ f, T: r.T, g: r.g });
  }
  console.log(JSON.stringify(log));
  await b.close();
})();
