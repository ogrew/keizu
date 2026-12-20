// 提案 1（地を沈める）・2（系図の線）・3（生まれた字を大きく）の組み合わせの試作。アプリ本体は変えない。
// 使い方：リポジトリ直下で python3 -m http.server 8765 を立ててから node combo.js <出力先>
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const CASES = [
  { name: 'kibayashi', set: { kanji: '木林', emerge: true, life: 30 }, rows: 300 },
  { name: 'jikei', set: { kanji: '時計', emerge: true, gens: true }, rows: 330 },
  { name: 'kushiro', set: { kanji: '釧路' }, rows: 0 },
];
const COMBOS = { '0': [], '12': [1, 2], '13': [1, 3], '23': [2, 3], '123': [1, 2, 3] };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => typeof S !== 'undefined' && S && DATA);
  const defaults = await p.evaluate(() => { const o = {}; for (const el of document.querySelectorAll('#settings input,#settings select')) if (el.id) o[el.id] = el.type === 'checkbox' ? el.checked : el.value; return o; });
  for (const C of CASES) {
    const r = await p.evaluate(({ C, defaults, COMBOS }) => {
      setPlaying(false);
      for (const [k, v] of Object.entries(Object.assign({}, defaults, C.set))) { const el = document.getElementById(k); if (!el) continue; if (el.type === 'checkbox') el.checked = v; else el.value = String(v); }
      document.getElementById('seed').value = '1'; readouts(); compute(); while (S.T < S.H) step(S); for (let i = 0; i < C.rows; i++) step(S);
      const v = V(), cp = 40, W = S.W, H = S.H, top = winTop(), sp = makeSprites(v, cp);
      const st = (t, x) => S.A[(t % H) * W + x], gen = t => sp.gen(S.Gr[t % H]);
      // 行ごと・列ごとの「同じ部品が続いた行数」と「同じ部品の親」
      const age = [], par = [];
      for (let t = top; t < S.T; t++) { const a = new Uint8Array(W), pr = new Int16Array(W).fill(-9);
        for (let x = 0; x < W; x++) { const s = st(t, x); a[x] = (t > top && st(t - 1, x) === s) ? Math.min(age[t - top - 1][x] + 1, 12) : 0;
          if (t > top) for (const dx of [0, -1, 1]) { const px = x + dx; if (px >= 0 && px < W && st(t - 1, px) === s) { pr[x] = px; break; } } }
        age.push(a); par.push(pr); }
      const fadeA = n => Math.max(0.08, 1 - n / 4);
      const out = {};
      for (const [key, on] of Object.entries(COMBOS)) {
        const c = document.createElement('canvas'); c.width = W * cp; c.height = H * cp; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        const f1 = on.includes(1), f2 = on.includes(2), f3 = on.includes(3);
        if (!on.length) { drawWindow(g, cp, sp, v); out[key] = c.toDataURL(); continue; }
        // 2：線。1 と組むと、長く続いた線ほど細く薄くなる（新しい枝が濃い）
        if (f2) { g.lineCap = 'round';
          for (let y = 1; y < age.length; y++) for (let x = 0; x < W; x++) { const px = par[y][x]; if (px < 0) continue; const n = age[y][x];
            g.globalAlpha = f1 ? Math.max(0.18, 1 - n / 8) : 1; g.lineWidth = f1 ? cp * (0.03 + 0.07 * Math.max(0, 1 - n / 6)) : cp * 0.06; g.strokeStyle = '#111';
            g.beginPath(); g.moveTo((px + 0.5) * cp, (y - 0.5) * cp); g.lineTo((x + 0.5) * cp, (y + 0.5) * cp); g.stroke(); }
          g.globalAlpha = 1; }
        // 部品の字：2 なら新しく現れたマスだけ。1 なら続いた行数で薄く。3 だけなら全体を薄く（大きな字を立たせる）
        for (let y = 0; y < age.length; y++) for (let x = 0; x < W; x++) { const t = top + y, k = st(t, x) - S.P.off; if (k < 0) continue;
          if (f2 && y > 0 && par[y][x] >= 0) continue;
          g.globalAlpha = f1 ? fadeA(age[y][x]) : f3 ? 0.22 : 1;
          if (f2) { g.fillStyle = '#fff'; g.fillRect(x * cp + cp * 0.12, y * cp + cp * 0.12, cp * 0.76, cp * 0.76); }
          g.drawImage(gen(t).ink[k], x * cp, y * cp); }
        g.globalAlpha = 1;
        // 字：3 なら生まれた行で大きな正方形、そうでなければ今と同じ
        const items = S.items.filter(it => it.t >= top);
        if (f3) { for (const it of items.sort((a, b) => a.w * a.h - b.w * b.h)) { if (it.e && !it.birth) continue;
            const deep = it.e && DATA.c[it.e.name] && maxDepth(DATA.c[it.e.name].t) > 1, n = Math.max(it.w, it.h) * (deep ? 1.5 : 1), sz = n * cp;
            const cx = (it.x + it.w / 2) * cp, cy = (it.y0 - top + it.h / 2) * cp, strokes = it.e ? it.e.strokes : S.P.words[it.wi].strokes;
            g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(cx - sz / 2, cy - sz / 2, sz, sz); g.drawImage(spriteOf(strokes, sz, sz, v.ink, 'em', sz * 0.06, Math.max(1, cp * 0.07)), cx - sz / 2, cy - sz / 2); } }
        else for (const it of items) { g.fillStyle = '#fff'; g.fillRect(it.x * cp, (it.y0 - top) * cp, it.w * cp, it.h * cp); g.drawImage(it.e ? sp.tok(it.e, it.w) : gen(it.t).word[it.wi], it.x * cp, (it.y0 - top) * cp); }
        out[key] = c.toDataURL(); }
      return out;
    }, { C, defaults, COMBOS });
    for (const k of Object.keys(r)) fs.writeFileSync(`${OUT}/${C.name}_${k}.png`, Buffer.from(r[k].split(',')[1], 'base64'));
  }
  await b.close();
})();
