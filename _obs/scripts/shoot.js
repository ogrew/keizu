const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });

const CONFIGS = [
  { name: '01_default_ids_kushiro', set: { kanji: '釧路' }, rows: 0 },
  { name: '02_ids_jikei_scroll400', set: { kanji: '時計' }, rows: 400 },
  { name: '03_emerge_gens_jikei', set: { kanji: '時計', emerge: true, gens: true }, rows: 700 },
  { name: '04_emerge_kibayashi', set: { kanji: '木林', emerge: true, life: 30 }, rows: 300 },
  { name: '05_bands_mixed', set: { kanji: '森羅', split: 'bands', types: 'mixed', band: 40 }, rows: 200 },
  { name: '06_grid_4cols', set: { kanji: '海鳴', split: 'grid', types: 'mixed', ncols: 4, band: 50 }, rows: 150 },
  { name: '07_columns_6', set: { kanji: '花鳥', split: 'columns', types: 'mixed', ncols: 6 }, rows: 100 },
  { name: '08_none_sum', set: { kanji: '雷雨', split: 'none', prule: 'sum' }, rows: 100 },
  { name: '09_none_table_blank_sparse', set: { kanji: '静寂', split: 'none', prule: 'table', blank: true, init: 'sparse', density: 0.6 }, rows: 60 },
  { name: '10_none_cyclic', set: { kanji: '日月', split: 'none', prule: 'cyclic' }, rows: 60 },
  { name: '11_bond_spell_ink_fade', set: { kanji: '思想', split: 'none', prule: 'bond', spell: 'ink', fade: 0.65 }, rows: 80 },
  { name: '12_tone_dark', set: { kanji: '銀河', tone: true, ink: '#f2efe6', paper: '#141414' }, rows: 200 },
  { name: '13_w120_aspect169', set: { kanji: '織機', w: 120, aspect: '0.5625', split: 'grid', ncols: 5, types: 'mixed' }, rows: 120 },
  { name: '14_blend6_bands', set: { kanji: '霧雨', split: 'bands', blend: 6, types: 'mixed', band: 30 }, rows: 160 },
  { name: '15_single_init', set: { kanji: '火山', split: 'none', prule: 'table', init: 'single' }, rows: 0 },
  { name: '16_emerge_w80_gens_long', set: { kanji: '言語', emerge: true, gens: true, w: 80, aspect: '1' }, rows: 1500 },
];

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1500, height: 1100 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => typeof S !== 'undefined' && S && DATA);
  const defaults = await p.evaluate(() => {
    const o = {}; for (const el of document.querySelectorAll('#settings input,#settings select')) if (el.id) o[el.id] = el.type === 'checkbox' ? el.checked : el.value; return o;
  });
  for (const C of CONFIGS) {
    const info = await p.evaluate(async ({ C, defaults }) => {
      setPlaying(false);
      const all = Object.assign({}, defaults, C.set);
      for (const [k, v] of Object.entries(all)) { const el = document.getElementById(k); if (!el) continue; if (el.type === 'checkbox') el.checked = v; else el.value = String(v); }
      document.getElementById('seed').value = '1';
      readouts(); compute(); while (S.T < S.H) step(S); if (C.rows) for (let i = 0; i < C.rows; i++) step(S);
      drawAll(); legend();
      // hi-res render with the app's own renderer
      const v = V(), cp = Math.max(10, Math.round(2400 / S.W));
      const c = document.createElement('canvas'); c.width = S.W * cp; c.height = S.H * cp; const ctx = c.getContext('2d');
      drawWindow(ctx, cp, makeSprites(v, cp), v);
      return { png: c.toDataURL('image/png'), status: document.getElementById('status').textContent, legend: document.getElementById('legend').innerText, K: S.K, states: S.P.states.map(s => s.name).join(''), births: S.births, gens: S.gens.map(g => g.chars.join('')).join('→') };
    }, { C, defaults });
    fs.writeFileSync(`${OUT}/${C.name}.png`, Buffer.from(info.png.split(',')[1], 'base64'));
    delete info.png;
    console.log(C.name, JSON.stringify(info));
  }
  // UI screenshot of last
  await p.screenshot({ path: `${OUT}/00_ui.png` });
  await b.close();
})();
