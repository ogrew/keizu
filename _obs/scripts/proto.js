// Quick visual prototypes for proposals (not part of the app). Renders with keizu's own state + sprites.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const CASES = [
  { name: 'P_kushiro', set: { kanji: '釧路' }, rows: 0 },
  { name: 'P_jikei_emerge', set: { kanji: '時計', emerge: true, gens: true }, rows: 330 },
  { name: 'P_kibayashi', set: { kanji: '木林', emerge: true, life: 30 }, rows: 300 },
];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => typeof S !== 'undefined' && S && DATA);
  const defaults = await p.evaluate(() => { const o = {}; for (const el of document.querySelectorAll('#settings input,#settings select')) if (el.id) o[el.id] = el.type === 'checkbox' ? el.checked : el.value; return o; });
  for (const C of CASES) {
    const r = await p.evaluate(({ C, defaults }) => {
      setPlaying(false);
      for (const [k, v] of Object.entries(Object.assign({}, defaults, C.set))) { const el = document.getElementById(k); if (!el) continue; if (el.type === 'checkbox') el.checked = v; else el.value = String(v); }
      document.getElementById('seed').value = '1'; readouts(); compute(); while (S.T < S.H) step(S); for (let i = 0; i < C.rows; i++) step(S);
      const v = V(), cp = 40, W = S.W, H = S.H, top = winTop(), sp = makeSprites(v, cp);
      const st = (t, x) => S.A[(t % H) * W + x], gen = t => sp.gen(S.Gr[t % H]);
      const mk = () => { const c = document.createElement('canvas'); c.width = W * cp; c.height = H * cp; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); return [c, g]; };
      const out = {};
      // A: current
      { const [c, g] = mk(); drawWindow(g, cp, sp, v); out.a = c.toDataURL(); }
      // B: structure-aware value — cells that persisted (same part as the row above) recede, freshly changed cells and kanji stay full ink
      { const [c, g] = mk(); const age = new Uint8Array(W);
        for (let t = top; t < S.T; t++) for (let x = 0; x < W; x++) { const s = st(t, x); age[x] = (t > top && st(t - 1, x) === s) ? Math.min(age[x] + 1, 12) : 0;
          const k = s - S.P.off; if (k < 0) continue; g.globalAlpha = Math.max(0.07, 1 - age[x] / 4); g.drawImage(gen(t).ink[k], x * cp, (t - top) * cp); }
        g.globalAlpha = 1;
        for (const it of S.items) if (it.t >= top) { g.fillStyle = '#fff'; g.fillRect(it.x * cp, (it.y0 - top) * cp, it.w * cp, it.h * cp);
          const big = it.e ? Math.max(it.w, 2) : 1, img = it.e ? sp.tok(it.e, it.w) : gen(it.t).word[it.wi]; g.drawImage(img, it.x * cp, (it.y0 - top) * cp); }
        out.b = c.toDataURL(); }
      // C: 系図の線 — each cell is linked to the parent (left/self/right in the row above) that has the same part; only "births" are drawn as glyphs
      { const [c, g] = mk(); g.strokeStyle = '#111'; g.lineCap = 'round'; g.lineWidth = cp * 0.06; g.beginPath(); const births = [];
        for (let t = top; t < S.T; t++) for (let x = 0; x < W; x++) { const s = st(t, x); let par = null;
          if (t > top) for (const dx of [0, -1, 1]) { const px = x + dx; if (px >= 0 && px < W && st(t - 1, px) === s) { par = px; break; } }
          if (par != null) { g.moveTo((par + 0.5) * cp, (t - top - 0.5) * cp); g.lineTo((x + 0.5) * cp, (t - top + 0.5) * cp); } else births.push([t, x, s]); }
        g.stroke();
        for (const [t, x, s] of births) { const k = s - S.P.off; if (k < 0) continue; g.fillStyle = '#fff'; g.fillRect(x * cp + cp * 0.12, (t - top) * cp + cp * 0.12, cp * 0.76, cp * 0.76); g.drawImage(gen(t).ink[k], x * cp, (t - top) * cp); }
        out.c = c.toDataURL(); }
      // D: emerged kanji grow — drawn as a square block whose side = its width in cells (2-wide → 2×2), larger kids-depth → larger, on a paper halo
      { const [c, g] = mk(); const v2 = Object.assign({}, v, { fade: 0.78 }); const sp2 = makeSprites(v2, cp);
        for (let t = top; t < S.T; t++) for (let x = 0; x < W; x++) { const s = st(t, x), k = s - S.P.off; if (k >= 0) g.drawImage(sp2.gen(S.Gr[t % H]).fade[k], x * cp, (t - top) * cp); }
        const seen = new Set(); const items = S.items.filter(it => it.t >= top).sort((a, b) => a.w * a.h - b.w * b.h);
        for (const it of items) { const n = Math.max(it.w, it.h) * (it.e && it.e.name.length === 1 && DATA.c[it.e.name] && maxDepth(DATA.c[it.e.name].t) > 1 ? 1.5 : 1);
          if (it.e && !it.birth) continue;
          const strokes = it.e ? it.e.strokes : S.P.words[it.wi].strokes, sz = n * cp, cx = (it.x + it.w / 2) * cp, cy = (it.y0 - top + it.h / 2) * cp;
          const img = spriteOf(strokes, sz, sz, v.ink, 'em', sz * 0.06, Math.max(1, cp * 0.07));
          g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(cx - sz / 2, cy - sz / 2, sz, sz); g.drawImage(img, cx - sz / 2, cy - sz / 2); }
        out.d = c.toDataURL(); }
      return out;
    }, { C, defaults });
    for (const k of Object.keys(r)) fs.writeFileSync(`${OUT}/${C.name}_${k}.png`, Buffer.from(r[k].split(',')[1], 'base64'));
  }
  await b.close();
})();
