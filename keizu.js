// keizu（系図）— 部品が状態の 1 次元セル・オートマトン（横＝テープ、縦＝時間。上の行から 1 行ずつ下へ）
//   入力の字（複数可）を IDC の木でほどき、部品を名前でまとめて状態にする（釧路 → 金・川・足・夂・口。いつもいちばん深い段までほどく）。Blank を入れると 0 が「空」
//   次の行のマスは、上の行の左・自分・右の部品から決める（Rule：sum / table / cyclic / bond）
//   出力はいつも部品の字形。並んだ部品が字の形どおり（⿰ は横に、⿱ は上の行 → 下の行に）になったところは、その字として描く（Spell）
'use strict';
const $=id=>document.getElementById(id);
function rng(seed){ let a=(seed>>>0)||1; return ()=>{ a+=0x6D2B79F5; let t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
const hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
function mix(a,b,t){ const A=hex(a),B=hex(b); return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join(''); }

let DATA=null; const ROVR={}; let IDSALT=''; // ROVR：部品 → 種類（Map の欄のメニューで選んだもの。字を変えても同じ部品なら残る）。IDSALT：Map の欄の ⚄ で引いた種（全部の部品に効く）
// ---------- 木（葉 {e,i}／節 {o,n,k}） ----------
const isLeaf=t=>!!t.i;
const allIdx=t=>isLeaf(t)?t.i.slice():[...new Set(t.k.flatMap(allIdx))].sort((a,b)=>a-b);
const keyOf=t=>(isLeaf(t)?'L':'N')+allIdx(t).join(',');
function maxDepth(t){ return isLeaf(t)?0:1+Math.max(...t.k.map(maxDepth)); }
// collapse：depth 段より下をまとめて葉にする。名前の無い節は組み立て（⿰日日）を名前にする
function collapse(t,depth){ if(isLeaf(t))return t; if(depth<=0)return {e:t.n||nodeKey(t),i:allIdx(t)}; return {o:t.o,n:t.n,k:t.k.map(k=>collapse(k,depth-1))}; }
function uniq(list){ const seen=new Set(), out=[]; for(const t of list){ const k=keyOf(t); if(!seen.has(k)){ seen.add(k); out.push(t); } } return out; }
const leavesOf=t=>uniq(isLeaf(t)?[t]:t.k.flatMap(leavesOf));
function idsOf(t){ return isLeaf(t)?(t.e||'？'):t.o+t.k.map(idsOf).join(''); }
const esc=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const IDC_D={'⿰':'M0,0h10v10h-10z M5,0v10','⿱':'M0,0h10v10h-10z M0,5h10','⿲':'M0,0h10v10h-10z M3.3,0v10 M6.7,0v10','⿳':'M0,0h10v10h-10z M0,3.3h10 M0,6.7h10',
  '⿴':'M0,0h10v10h-10z M3,3h4v4h-4z','⿵':'M0,10v-10h10v10 M3,5h4v5','⿶':'M0,0v10h10v-10 M3,5h4v-5','⿷':'M10,0h-10v10h10 M5,3h5 M5,3v4h5',
  '⿸':'M0,10v-10h10 M4,4h6v6h-6z','⿹':'M0,0h10v10 M0,4h6v6','⿺':'M0,0v10h10 M4,0h6v6h-6','⿻':'M0,0h7v7h-7z M3,3h7v7h-7z'};
const idsHTML=str=>[...str].map(c=>IDC_D[c]?'<svg viewBox="-1 -1 12 12" width="0.8em" height="0.8em" style="vertical-align:-0.05em;margin:0 0.08em"><path d="'+IDC_D[c]+'" fill="none" stroke="currentColor" stroke-width="1"/></svg>':esc(c)).join('');

// =====================================================================
// 部品を状態にする
// =====================================================================
// word：最上段が ⿰（⿲）の字は横に、⿱（⿳）の字は縦（上の行 → 下の行）に、部品が順に並ぶと字になる
const partName=(l,ch)=>l.e||('？'+ch+':'+keyOf(l));
function flatRun(t,ops){ if(isLeaf(t))return [t]; if(!ops.includes(t.o))return null; const out=[]; for(const k of t.k){ const r=flatRun(k,ops); if(!r)return null; out.push(...r); } return out; }
function eachLeaf(t,f){ if(isLeaf(t))f(t); else t.k.forEach(k=>eachLeaf(k,f)); }
// layout：帯の順と境目の形を決める木（Split=ids）。入力が複数字なら、字を join（⿱）で並べる。葉の _s はその部品の状態
// 地：状態 0 は、λ の表で「静かな状態」になり、画面のいちばん多く（6 割前後）を占める。Blank なら 0 は「空」、なければ
//   インク（画の長さの合計）がいちばん少ない部品を 0 にする（入力の最初の部品が重い字だと、地が重くなるため）。ほかの部品は入力順のまま
//   インクは、マスに描くときと同じく部品の大きさ（外枠の長い辺）で割って比べる（字の中で小さく書かれた部品が軽く見えないように）
const inkOf=strokes=>{ let len=0,x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const f of strokes)for(let k=0;k<f.length;k+=2){ x0=Math.min(x0,f[k]); x1=Math.max(x1,f[k]); y0=Math.min(y0,f[k+1]); y1=Math.max(y1,f[k+1]); if(k)len+=Math.hypot(f[k]-f[k-2],f[k+1]-f[k-1]); }
  return len/Math.max(1,x1-x0,y1-y0); };
function buildParts(chars,depth,blank,join){ const states=[], seen=new Set(), words=[], trees=[], off=blank?1:0;
  for(const ch of chars){ const CH=DATA.c[ch], tree=collapse(CH.t,Math.min(depth,maxDepth(CH.t))); trees.push({ch,CH,tree});
    for(const l of leavesOf(tree)){ const nm=partName(l,ch); if(!seen.has(nm)){ seen.add(nm); states.push({name:l.e||'？',key:nm,strokes:allIdx(l).map(i=>CH.s[i])}); } } }
  if(!blank&&states.length>1){ let m=0; states.forEach((st,i)=>{ st.ink=inkOf(st.strokes); if(st.ink<states[m].ink)m=i; }); states.unshift(...states.splice(m,1)); }
  const idx=new Map(states.map((st,i)=>[st.key,i+off]));
  for(const {ch,CH,tree} of trees){ eachLeaf(tree,l=>{ l._s=idx.get(partName(l,ch)); });
    const h=flatRun(tree,['⿰','⿲']), v=h?null:flatRun(tree,['⿱','⿳']);
    if(h||v)words.push({ch,dir:h?'h':'v',seq:(h||v).map(l=>idx.get(partName(l,ch))),strokes:CH.s,ids:idsOf(tree)}); }
  const T=trees.map(q=>q.tree), layout=T.length===1?T[0]:{o:join,n:chars.join(''),k:T};
  return {states,words,K:states.length+off,off,layout}; }

// ---------- 時間を帯に割る（Split） ----------
// 帯ごとに、全幅で 1 つのルールを、ランダムな長さ（Band 行の 0.35〜1.65 倍）だけ続けて、次のルールに切り替える。
// 画面の高さ（H 行）とは関係なく、行が進むたびに先の帯を作る（同じ周期で繰り返さない）
//   ids：入力の字の部品を、IDS の木の順（左→右、上→下、外→内）に 1 つずつ帯にする。ルールは部品ごと（Map の欄で変えられる）。
//        境目の形は、前後の部品の共通の親の IDC：⿱ はまっすぐ、⿰（⿲）は左から順に、囲みは内側が先で閉じた辺の側があとから切り替わる
//   bands：帯ごとに新しいルール。grid：帯の中をさらに列に割る（列の位置も帯ごとに変わる）。columns：列だけ（時間では切り替えない）
function splitInt(total,parts){ const s=parts.reduce((a,b)=>a+b,0); const out=[]; let acc=0,prev=0; for(const p of parts){ acc+=p; const cur=Math.round(acc*total/s); out.push(cur-prev); prev=cur; } return out; }
const CLOSED={'⿴':'lrtb','⿵':'ltr','⿶':'lbr','⿷':'ltb','⿸':'lt','⿹':'tr','⿺':'lb'};
// IDS の木の葉を順に。葉ごとに根からの祖先の列も持つ（前後の葉の共通の親を見るため）
function leafSeq(tree){ const out=[]; (function walk(t,anc){ if(isLeaf(t)){ out.push({s:t._s,anc}); return; } const a=anc.concat([t]); t.k.forEach(k=>walk(k,a)); })(tree,[]); return out; }
function lcaOf(a,b){ let n=null; for(let i=0;i<Math.min(a.anc.length,b.anc.length)&&a.anc[i]===b.anc[i];i++)n=a.anc[i]; return n; }
// 境目の形：列ごとに、新しい帯が何行遅れて始まるか（null ならまっすぐ）
function edgeShape(node,W,d){ if(!node||d<=0)return null; const o=node.o, off=new Int16Array(W);
  if(o==='⿰'||o==='⿲'){ const n=o==='⿰'?2:3; for(let x=0;x<W;x++)off[x]=Math.round(Math.floor(x*n/W)*d/(n-1)); return off; }
  const cl=CLOSED[o]; if(!cl)return null; const q=Math.max(1,Math.round(W/4));
  for(let x=0;x<W;x++)off[x]=((cl.includes('l')&&x<q)||(cl.includes('r')&&x>=W-q))?d:0; return off; }
// 行 t までの帯を作っておく。世代交代では、世代の帯の数（genBands）を作ったら止め、次の帯の始まりを世代の変わり目（genAt）にする
function ensureEpochs(s,t){ const c=s.c, W=s.W, G=s.G;
  while(s.epEnd<=t&&s.genAt==null){ const i=s.ep.length, j=i-G.ep0, t0=s.epEnd, prev=j>0?s.ep[i-1]:null, len=c.split==='columns'?Infinity:Math.max(8,Math.round(c.irregular?c.band*(0.35+s.er()*1.3):c.band));
    let segs, off=null;
    if(c.split==='ids'){ const q=s.seq, a=q[(j-1+q.length)%q.length], b=q[j%q.length]; segs=[{x1:W,rid:b.s}];
      if(prev)off=edgeShape(lcaOf(a,b)||s.P.layout,W,Math.min(Math.round(W/4),Math.floor(prev.len/2))); }
    // 粗密：帯ごと（grid と columns は列ごとにも）に疎・密を交互に
    else { const nc=c.split==='bands'?1:c.ncols, ws=splitInt(W,Array.from({length:nc},()=>c.irregular?0.35+s.er()*1.3:1)); let x=0;
      segs=ws.map((w,k)=>{ x+=w; const rid=s.RS.length; s.RS.push(s.blockRule(rid,(j+k)%2?'dense':'sparse')); s.ridName.push(c.split==='bands'?'帯'+(i+1):c.split==='columns'?'列'+(k+1):(i+1)+'-'+(k+1)); return {x1:x,rid}; }); }
    s.ep.push({t0,len,off,segs}); s.epEnd=t0+len;
    if(s.genBands&&j+1>=s.genBands)s.genAt=s.epEnd; } }
// 行 t・列 x の領域（ids は部品の状態、ほかはブロックの番号）
function regionAt(s,t,x){ ensureEpochs(s,t); const ep=s.ep; let lo=0,hi=ep.length-1; while(lo<hi){ const m=(lo+hi+1)>>1; if(ep[m].t0<=t)lo=m; else hi=m-1; }
  if(lo>0&&ep[lo].off&&t<ep[lo].t0+ep[lo].off[x])lo--; const g=ep[lo].segs; for(const q of g)if(x<q.x1)return q.rid; return g[g.length-1].rid; }

// ---------- ルール ----------
// Rule #：sum は表そのもの（K 進数で、表[0]・表[1]・… を下の桁から）。table / bond は表を作る種（数字ならその数、ほかの文字ならそのハッシュ）。空欄なら入力の字から決める
function autoCode(str,salt){ let h=2166136261>>>0; for(const c of str+salt){ h^=c.codePointAt(0); h=Math.imul(h,16777619)>>>0; } return h; }
// type：sum / table / cyclic / bond。code：Rule #（空なら salt から決める）
//   sum   ：Rule # は表そのもの（K 進数で、表[0]・表[1]・… を下の桁から）。空のときは salt を種に表を作り、その表を Rule # として見せる
//   table / bond：Rule # は表を作る種
// 表の作り方（Langton の λ）：欄ごとに、確率 λ で 0 以外の状態、残りは 0。λ は種から 0.1〜0.8。全部 0 の並び（欄 0）はいつも 0
//   表の欄を一様ランダムに引くと、状態が 5 つ以上ではほぼ全部がカオスになる（λ が 1−1/K に寄るため）
function lambdaTable(n,K,r){ const lam=0.1+0.7*r(), t=new Uint8Array(n); for(let i=1;i<n;i++)t[i]=K>1&&r()<lam?1+Math.floor(r()*(K-1)):0; return t; }
function makeRule(type,code,P,salt){ const K=P.K, R={type}, n=3*(K-1)+1, BK=BigInt(K);
  if(type==='sum'){
    if(code!==''){ R.table=new Uint8Array(n); let b; try{ b=BigInt(code.replace(/[^0-9]/g,'')||'0'); }catch(e){ b=0n; } for(let i=0;i<n;i++){ R.table[i]=Number(b%BK); b/=BK; } }
    else R.table=lambdaTable(n,K,rng(autoCode(salt,'sum')));
    if(P.off)R.table[0]=0; let b=0n; for(let i=n-1;i>=0;i--)b=b*BK+BigInt(R.table[i]); R.code=b.toString(); }
  if(type==='table'||type==='bond'){ const seed=code===''?autoCode(salt,type):/^[0-9]+$/.test(code)?Number(code)>>>0:autoCode(code,'#'); R.code=String(seed); // 見えている番号を入れると同じ表になる
    const r=rng(seed); if(type==='table')R.full=lambdaTable(K*K*K,K,r); else R.table=lambdaTable(n,K,r); }
  if(type==='cyclic')R.code='—';
  // excite / weave：Rule # は種。部品の並び（どの部品が 1 番目、2 番目…か）を種から決める。0（地・空）はいつも 0 番目
  if(type==='excite'||type==='weave'){ const seed=code===''?autoCode(salt,type):/^[0-9]+$/.test(code)?Number(code)>>>0:autoCode(code,'#'); R.code=String(seed);
    const r=rng(seed), perm=Array.from({length:K-1},(_,i)=>i+1); for(let i=perm.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [perm[i],perm[j]]=[perm[j],perm[i]]; }
    R.cyc=Uint8Array.from([0,...perm]); R.ph=new Uint8Array(K); R.cyc.forEach((st,i)=>{ R.ph[st]=i; });
    R.p=type==='excite'?0.001+0.006*r():0.003+0.012*r(); R.salt=seed; } // まれに自分から興奮する（excite）／糸が生まれる（weave）割合
  if(type==='bond'){ R.right=new Int16Array(K).fill(-1); R.left=new Int16Array(K).fill(-1); R.below=new Int16Array(K).fill(-1);
    for(const w of P.words)for(let i=0;i+1<w.seq.length;i++){ const a=w.seq[i], b2=w.seq[i+1]; if(w.dir==='h'){ R.right[a]=b2; R.left[b2]=a; } else R.below[a]=b2; } }
  return R; }
const RULE_TYPES=['sum','table','excite','weave','cyclic','bond'];
const RULE_LATE=['cyclic','bond']; // 種類も引くとき、後回しにする種類（cyclic は部品が 5 つ以上だと止まり、bond は縞で固まりやすい）
// 試し走り：幅 64 のテープを 96 行走らせ、後半 48 行を見る。横 3 マス・縦 3 行の並びのエントロピー（上限で割った 0〜1）の小さいほうで、
//   止まった（行の変化が 2% 未満）、単純すぎる（0.2 未満：市松や 2 行周期の縞）、カオス（0.72 超）を外す。
//   外れたら種を変えて引き直す（GOOD_TRIES 回まで。見つからなければいちばん近いもの）
const TRY_W=64, TRY_T=96, TRY_L=3, GOOD_TRIES=60;
function ruleClass(R,K,seed){ if(K<2)return {ok:false,score:9}; const W=TRY_W, r=rng(seed); let row=new Uint8Array(W), pp=new Uint8Array(W); for(let x=0;x<W;x++)row[x]=Math.floor(r()*K);
  const f=[]; let act=0;
  for(let t=1;t<=TRY_T;t++){ const nr=new Uint8Array(W); for(let x=0;x<W;x++)nr[x]=nextPart(R,K,row[(x-1+W)%W],row[x],row[(x+1)%W],pp[x],t,x); if(t>TRY_T/2){ if(f.length)for(let x=0;x<W;x++)if(nr[x]!==row[x])act++; f.push(nr); } pp=row; row=nr; }
  const Hn=f.length, cs=new Map(), ct=new Map();
  for(let y=0;y<Hn;y++)for(let x=0;x<W;x++){ let a=0; for(let i=0;i<TRY_L;i++)a=a*K+f[y][(x+i)%W]; cs.set(a,(cs.get(a)||0)+1);
    if(y+TRY_L<=Hn){ let b=0; for(let i=0;i<TRY_L;i++)b=b*K+f[y+i][x]; ct.set(b,(ct.get(b)||0)+1); } }
  const ent=m=>{ let n=0,h=0; for(const v of m.values())n+=v; for(const v of m.values()){ const q=v/n; h-=q*Math.log(q); } return h/Math.min(TRY_L*Math.log(K),Math.log(n)); };
  let fig=0; for(const r of f)for(let x=0;x<W;x++)if(r[x])fig++; // 密度：地（状態 0）でないマスの割合
  const cx=Math.min(ent(cs),ent(ct)); act/=(Hn-1)*W; const dead=act<0.02||cx<0.2, chaos=cx>0.72;
  return {ok:!dead&&!chaos,score:dead?1+(0.2-Math.min(cx,0.2))+(0.02-Math.min(act,0.02)):chaos?cx-0.72:0,dens:fig/(Hn*W)}; }
// 粗密：帯ごとに、地でないマスの割合（密度）の目標を決める。sparse は 0.35 以下、dense は 0.6 以上（通るルールの下位・上位 3 割ほど）
const DENS={sparse:[0,0.35],dense:[0.6,1]};
const densOff=(d,want)=>{ if(!want)return 0; const [a,b]=DENS[want]; return d<a?a-d:d>b?d-b:0; };
// type のルールのうち、止まらずカオスでもなく、密度が want に入るもの（cyclic は 1 通りしかないので試すだけ）。
//   見つからなければ、止まらずカオスでもないもののうち密度がいちばん近いもの、それも無ければいちばん近いもの
function goodRule(type,P,salt,want){ let best=null;
  for(let i=0;i<(type==='cyclic'?1:GOOD_TRIES);i++){ const R=makeRule(type,'',P,i?salt+'#'+i:salt), m=ruleClass(R,P.K,autoCode(salt,'try')), dv=densOff(m.dens,want);
    if(m.ok&&dv===0){ R.ok=R.hit=true; return R; } const sc=m.ok?dv:10+m.score; if(!best||sc<best.sc)best={R,sc,ok:m.ok}; }
  best.R.ok=best.ok; best.R.hit=false; return best.R; }
// 種類も引く：4 種を salt で並べ替えて、順に goodRule。どれも見つからなければ最初の種類のいちばん近いもの
function autoRule(P,salt,want){ const r=rng(autoCode(salt,'type')), order=RULE_TYPES.filter(t=>!RULE_LATE.includes(t)); for(let i=order.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [order[i],order[j]]=[order[j],order[i]]; } order.push(...RULE_LATE);
  let first=null, okOne=null; for(const t of order){ const R=goodRule(t,P,salt,want); if(R.hit)return R; if(R.ok&&!okOne)okOne=R; first=first||R; } return okOne||first; }
// 行 t・列 x・種 k から決まる 0〜1 の数（excite の「自分から興奮する」に使う。同じ種なら同じ絵になる）
function hash01(t,x,k){ let h=(Math.imul(t,374761393)+Math.imul(x,668265263)+Math.imul(k,2246822519))>>>0; h=Math.imul(h^(h>>>13),1274126177)>>>0; return ((h^(h>>>16))>>>0)/4294967296; }
// 次の部品（L・C・Rr は上の行の左・自分・右、pp は 2 行前の自分、t・x は行と列）
function nextPart(R,K,L,C,Rr,pp,t,x){ switch(R.type){
  case 'excite': { // 休み（0）→ 興奮（1 番目）→ 疲れ（2 番目…）→ 休み。休みは、左か右が興奮しているか、まれに自分から興奮する
    const ph=R.ph[C]; if(ph)return R.cyc[(ph+1)%K]; return (R.ph[L]===1||R.ph[Rr]===1||hash01(t,x,R.salt)<R.p)?R.cyc[1]:C; }
  case 'weave': { // 部品は、並びの奇数番目が右へ、偶数番目が左へ 1 マスずつ進む糸。すれ違うときは通り抜け、同じマスで正面からぶつかると消える。まれに糸が生まれる
    //   部品が 1 つだけ（K=2）のときは向きを分けられないので、左＋右−2 行前の自分（2 で割った余り）
    if(K<3)return R.cyc[(R.ph[L]+R.ph[Rr]+R.ph[pp])&1];
    const pl=R.ph[L], pr=R.ph[Rr], rm=pl&1?L:0, lm=pr&&!(pr&1)?Rr:0;
    if(rm&&lm)return 0; if(rm||lm)return rm||lm;
    return hash01(t,x,R.salt)<R.p?R.cyc[1+Math.floor(hash01(t,x,R.salt+1)*(K-1))]:0; }
  case 'sum': return R.table[L+C+Rr];
  case 'table': return R.full[(L*K+C)*K+Rr];
  case 'cyclic': { const n=(C+1)%K; return (L===n||Rr===n)?n:C; }
  case 'bond': { // 左の部品の「右に来る相手」、右の部品の「左に来る相手」に寄る。無ければ上の部品の「下に来る相手」、それも無ければ表
    const a=R.right[L], b=R.left[Rr]; if(a>=0&&b>=0)return a===b?a:((L+C+Rr)&1?a:b); if(a>=0)return a; if(b>=0)return b; if(R.below[C]>=0)return R.below[C]; return R.table[L+C+Rr]; } } }
// =====================================================================
// 字が字を生む（Emerge）：逆引き表
// =====================================================================
// VOC：組み立て（IDC＋子の名前）→ 字。辞書のすべての字と、その中の節（森 の中の 林、晶 の中の ⿰日日 など）から作る
//   名前の無い節は組み立ての文字列（⿰日日）を名前にする。字形は、辞書にある字ならその字、無ければ親の字の画の一部
function nodeName(t){ return isLeaf(t)?(t.e||''):(t.n||nodeKey(t)); }
function nodeKey(t){ if(isLeaf(t))return ''; const ns=t.k.map(nodeName); return ns.every(Boolean)?t.o+ns.join(''):''; }
let VOC=null;
function buildVoc(){ VOC=new Map();
  const add=(t,ch)=>{ const key=nodeKey(t); if(!key||VOC.has(key))return; const name=nodeName(t), D=DATA.c[name];
    VOC.set(key,{key,name,strokes:D?D.s:allIdx(t).map(i=>DATA.c[ch].s[i]),em:!!D}); };
  const walk=(t,ch)=>{ if(isLeaf(t))return; add(t,ch); t.k.forEach(k=>walk(k,ch)); };
  for(const ch of DATA.order)add(DATA.c[ch].t,ch); // 字そのものを先に（同じ組み立ての字が複数あれば、よく使う字）
  for(const ch of DATA.order)walk(DATA.c[ch].t,ch); }

// 1 行の単位：生きている字（幅 w のかたまり）と、字になっていないマス（幅 1）
function unitsOf(s,row,cool){ const W=s.W, own=new Array(W).fill(null); for(const k of s.tok)for(let j=0;j<k.w;j++)own[k.x+j]=k;
  const U=[]; for(let x=0;x<W;){ const k=own[x];
    if(k){ U.push({x,w:k.w,name:k.e.name,tok:k,cool:!!(cool&&cool[x])}); x+=k.w; }
    else { const st=s.P.states[row[x]-s.P.off]; U.push({x,w:1,name:st&&st.name!=='？'?st.name:'',tok:null,cool:!!(cool&&cool[x])}); x++; } }
  return U; }
const VOPS=['⿱','⿴','⿵','⿶','⿷','⿸','⿹','⿺'];
// 1 行ぶんの Emerge（row は CA が計算したばかりの行 t）。字はマスを押さえない：CA の計算には手を出さず、並びを読むだけ
//   1. 生きている字は、そのマスの部品が字になったときのまま残っている間だけ生きる（模様が続く限り、字も続く）。
//      部品が変わったら字は消え、子の字のうち部品が残っているものだけが生き残る（生まれ直し）。
//      寿命（Life 行）が来たら 1 段だけほどける：子の字は生まれ直し、子の部品のマスは、この行では字にならない（すぐ組み直さないように）
//   2. 字になる：横に並んだ単位（⿰ は 2 つ、⿲ は 3 つ）、上の行の単位が下の行の単位の幅に収まる（⿱・囲み。上が外側）。
//      逆引き表にある組み立てなら、その字になる。できた字はさらに大きな字の部品になれる（木木 → 林、木 の下に 林 → 森）
//      縦の字は、下の単位を子に持つ（上の単位はすでに上の行にある）
function emerge(s,t,row){ const W=s.W, life=s.c.life, cool=new Uint8Array(W), live=new Set(), keep=[];
  const intact=k=>{ for(let j=0;j<k.w;j++)if(row[k.x+j]!==k.base[j])return false; return true; };
  const release=(k,aged)=>{ for(const kid of k.kids){ if(kid.tok){ if(intact(kid.tok))keep.push(Object.assign({},kid.tok,{id:s.nid++,born:t})); else release(kid.tok,false); } if(aged)cool.fill(1,kid.x,kid.x+kid.w); } };
  for(const k of s.tok){ const ok=intact(k); if(ok&&t-k.born<life){ keep.push(k); live.add(k.id); } else release(k,ok); }
  s.tok=keep;
  const look=key=>VOC.get(key)||null;
  const prevAt=new Array(W).fill(null); for(const p of s.prevU)if(p.name&&!(p.tok&&live.has(p.tok.id)))prevAt[p.x]=p;
  // lv：字の段（部品だけでできた字は 1、字を部品に持つ字は 1 段深い。木木 → 林 は 1、木 の下に 林 → 森 は 2）。縦の字は上の行の単位（up）も子として数える
  const form=(U,i,n,e,dir,up)=>{ const g=U.slice(i,i+n), x=g[0].x, w=g.reduce((a,u)=>a+u.w,0), gone=new Set(g.map(u=>u.tok).filter(Boolean));
    const lv=1+Math.max(0,...g.map(u=>u.tok?u.tok.lv||1:0),up?up.lv||1:0);
    const k={id:s.nid++,e,x,w,base:row.slice(x,x+w),kids:g.map(u=>({x:u.x,w:u.w,tok:u.tok})),born:t,dir,lv};
    s.tok=s.tok.filter(q=>!gone.has(q)); s.tok.push(k); s.births++; s.born.set(e.name,(s.born.get(e.name)||0)+1); s.G.born.set(e.name,(s.G.born.get(e.name)||0)+1);
    U.splice(i,n,{x,w,name:e.name,tok:k,cool:false}); };
  const U=unitsOf(s,row,cool);
  for(let changed=true,guard=0;changed&&guard<W;guard++){ changed=false;
    for(let i=0;i<U.length;i++){ // 横
      for(const n of [3,2]){ if(i+n>U.length)continue; const g=U.slice(i,i+n); if(g.some(u=>u.cool||!u.name))continue;
        const e=look((n===3?'⿲':'⿰')+g.map(u=>u.name).join('')); if(e){ form(U,i,n,e,'h'); changed=true; i--; break; } } }
    for(let i=0;i<U.length;i++){ const u=U[i]; if(u.cool||!u.name)continue; // 縦
      for(let x=u.x;x<u.x+u.w;x++){ const p=prevAt[x]; if(!p||p.x+p.w>u.x+u.w)continue; let e=null; for(const o of VOPS)if((e=look(o+p.name+u.name)))break;
        if(e){ prevAt[x]=null; form(U,i,1,e,'v',p.tok); changed=true; break; } } } }
  s.prevU=unitsOf(s,row,null);
  const o=(t%s.RN)*W; for(const k of s.tok){ s.C.fill(1,o+k.x,o+k.x+k.w); s.items.push({t,y0:t,x:k.x,w:k.w,h:1,e:k.e,birth:k.born===t,lv:k.lv||1,dir:k.dir}); } }

// Emerge が OFF のとき：入力の字の形どおりに揃ったところを拾う（長い字から、重ならないように）。横は行 t の中、縦は行 t で終わるもの
function spellRow(s,t){ const {W,A,C}=s, H=s.RN, at=(y,x)=>(y%H)*W+x;
  for(const w of s.words){ const n=w.seq.length, wi=s.P.words.indexOf(w);
    if(w.dir==='h'){ for(let x=0;x+n<=W;x++){ let ok=true; for(let i=0;i<n&&ok;i++){ const q=at(t,x+i); ok=!C[q]&&A[q]===w.seq[i]; }
      if(ok){ for(let i=0;i<n;i++)C[at(t,x+i)]=1; s.items.push({t,y0:t,x,w:n,h:1,wi,g:s.G.i}); s.births++; x+=n-1; } } }
    else if(t+1>=n&&n<=H){ const y0=t-n+1; for(let x=0;x<W;x++){ let ok=true; for(let i=0;i<n&&ok;i++){ const q=at(y0+i,x); ok=!C[q]&&A[q]===w.seq[i]; }
      if(ok){ for(let i=0;i<n;i++)C[at(y0+i,x)]=1; s.items.push({t,y0,x,w:1,h:n,wi,g:s.G.i}); s.births++; } } } } }

// =====================================================================
// 計算：compute で地図・ルールを作り、step で 1 行ずつ下へ。テープは H 行の輪（いちばん新しい H 行だけ持つ）
//   ルールの帯（Split）は画面の高さとは関係なく、行が進むたびに作る
// =====================================================================
let S=null;
function cfg(){ return {band:+$('band').value,ncols:+$('ncols').value,irregular:$('irregular').checked,types:$('types').value,split:$('split').value,blend:+$('blend').value,prule:$('prule').value,pcode:$('pcode').value.trim(),blank:$('blank').checked,
  emerge:$('emerge').checked,life:+$('life').value,gens:$('gens').checked,height:$('height').value,hrange:+$('hrange').value,
  W:+$('w').value,aspect:+$('aspect').value,init:$('init').value,density:+$('density').value,seed:+$('seed').value|0}; }
function charsIn(){ return [...($('kanji').value||'')].filter(c=>DATA.c[c]); }
function compute(){ const c=cfg(); let chars=charsIn(); if(!chars.length)chars=['釧','路'];
  const W=c.W, H=Math.round(W*c.aspect), s={c,chars,W,H};
  if(c.split!=='none'){ s.ep=[]; s.epEnd=0; s.er=rng(autoCode(chars.join('')+'|'+c.pcode,'epoch')+c.seed*31); }
  const r=s.r=rng(autoCode(chars.join(''),'i')+c.seed*7919+1);
  s.other=()=>s.K>1?1+Math.floor(r()*(s.K-1)):0; // 0 以外の状態を 1 つ（部品が 1 種類しかない字＝林・多 など で Blank なしなら 0 しかない）
  s.seedCell=()=>!c.blank?Math.floor(r()*s.K):(r()<Math.max(c.density,0.2)?s.other():0); // まき直しの 1 マス（Blank ありなら空の地に部品をまく）
  // テープは、画面に入るいちばん多い行数（いちばん低い行ばかりのとき）より少し多い行の輪（RN 行）。高さがそろっていれば H 行
  const RN=s.RN=c.height==='motion'?Math.ceil(H/Math.max(0.2,1-c.hrange))+3:H; s.Cu=new Float64Array(RN); s.cumT=0; s.hist=[]; s.ema=0; s.pOff=null;
  s.A=new Uint8Array(W*RN); s.pp=new Uint8Array(W); s.C=new Uint8Array(W*RN); s.Ag=new Uint8Array(W*RN); s.Pa=new Uint8Array(W*RN); s.Rg=new Int32Array(W*RN); s.Gr=new Int32Array(RN); s.src=new Uint8Array(W); s.T=0; s.items=[]; s.births=0;
  s.tok=[]; s.prevU=[]; s.nid=0; s.born=new Map(); s.gens=[];
  setupGen(s,chars,0);
  S=s; step(s); ruleInfo(); regionsUI(); legend(); info(); }
// 世代（Generations）：入力の字から始め、世代の帯をひと回りしたら、その世代でいちばん多く生まれた字の上位 2 つを次の世代の親にする。
//   親の字をいちばん深くまでほどいた部品が、次の世代の状態になる（テープは、同じ名前の部品はそのまま、ほかはまき直して引き継ぐ）
//   1 世代の長さ：ids は部品の帯をひと回り、bands / grid は部品の数だけの帯、none は Band × 部品の数の行。columns は時間で切り替えないので世代も変わらない
function setupGen(s,chars,t0){ const c=s.c;
  const depth=Math.max(1,...chars.map(x=>maxDepth(DATA.c[x].t))); // いつもいちばん深くまでほどく（複数字なら、いちばん深い字の段）
  const P=buildParts(chars,depth,c.blank,'⿱'), K=P.K;
  Object.assign(s,{P,K,depth,R:null,RS:null,seq:null,ridName:null,genAt:null});
  const G={i:s.gens.length,chars,P,t0,ep0:s.ep?s.ep.length:0,born:new Map()}; s.gens.push(G); s.G=G;
  // ルール：split=none なら全体で 1 つ（Rule # を入れたらその番号のまま、空欄なら止まらずカオスでもないものを引く）。
  //   ids：部品ごとに 1 つ。種は部品名＋IDSALT（Map の欄の ⚄）、種類はメニューで選んだもの（ROVR）か、種から引く。bands / grid / columns：帯（ブロック）ができるたびに 1 つ
  const sal=chars.join('')+'|'+c.pcode;
  if(c.split==='none')s.R=c.pcode!==''&&G.i===0?makeRule(c.prule,c.pcode,P,chars.join('')):goodRule(c.prule,P,chars.join(''));
  else if(c.split==='ids'){ s.seq=leafSeq(P.layout); s.RS=new Array(K).fill(null); s.regionName=a=>P.states[a-P.off].name;
    // 粗密：部品の帯の順に、疎・密・疎・密…（同じ部品が二度出るときは最初の順番で）
    const want=new Map(); s.seq.forEach(q=>{ if(!want.has(q.s))want.set(q.s,want.size%2?'dense':'sparse'); });
    P.states.forEach((st,i)=>{ const salt=st.key+'|'+IDSALT, w=want.get(i+P.off); s.RS[i+P.off]=ROVR[st.key]?goodRule(ROVR[st.key],P,salt,w):autoRule(P,salt,w); });
    s.RS[0]=s.RS[0]||s.RS[P.off]; }
  else { s.RS=[]; const names=s.ridName=[]; s.regionName=a=>names[a];
    s.blockRule=(rid,want)=>{ const salt='blk'+rid+'|'+sal+'|'+c.seed; return c.types==='mixed'?autoRule(P,salt,want):goodRule(c.prule,P,salt,want); }; }
  s.words=P.words.filter(w=>w.seq.length>=2).sort((a,b)=>b.seq.length-a.seq.length);
  const parts=Math.max(3,K-P.off);
  s.genBands=c.emerge&&c.gens&&c.split!=='columns'?(c.split==='ids'?s.seq.length:parts):0;
  if(c.emerge&&c.gens&&c.split==='none')s.genAt=t0+Math.round(c.band*parts);
  Object.assign(G,{K,R:s.R,RS:s.RS,regionName:s.regionName}); }
// 部品の名前 → その部品を（いちばん深い段で）持つ字。世代交代で親戚を探すのに使う
let PART_IDX=null;
function partIndex(){ if(!PART_IDX){ PART_IDX=new Map(); for(const ch of DATA.order){ const names=new Set(); eachLeaf(DATA.c[ch].t,l=>{ if(l.e)names.add(l.e); }); for(const n of names){ if(!PART_IDX.has(n))PART_IDX.set(n,[]); PART_IDX.get(n).push(ch); } } } return PART_IDX; }
// 次の世代の親：この世代で生まれた字（辞書でほどける字）を多い順に。部品が 3 つ以上になる組を、
//   1. 生まれた字どうしの 2 字、2. 生まれた字と今の親の 1 字（片親を引き継ぐ）、3. 生まれた字 1 字 の順に探す。
//   4. 新しい字が生まれていなければ（入力の字を組み直しただけなど）、今の部品を持つ辞書の字（親戚）を 1 つ迎え、いちばん多く生まれた字と組ませる。
//   最近の世代と同じ組は選ばない
function nextParents(s){ const key=ch=>ch.slice().sort().join(''), recent=new Set(s.gens.slice(-6).map(g=>key(g.chars))), cur=s.G.chars;
  const ranked=[...s.G.born].filter(([n])=>DATA.c[n]).sort((a,b)=>b[1]-a[1]).map(([n])=>n), born=ranked.filter(n=>!cur.includes(n)).slice(0,8);
  const ok=ch=>new Set(ch).size===ch.length&&!recent.has(key(ch))&&buildParts(ch,Math.max(1,...ch.map(x=>maxDepth(DATA.c[x].t))),s.c.blank,'⿱').states.length>=3;
  for(let i=0;i<born.length;i++)for(let j=i+1;j<born.length;j++)if(ok([born[i],born[j]]))return [born[i],born[j]];
  for(const b of born)for(const c of cur)if(ok([b,c]))return [b,c];
  for(const b of born)if(ok([b]))return [b];
  const idx=partIndex(), rel=[...new Set(s.P.states.flatMap(st=>idx.get(st.name)||[]))].filter(ch=>!cur.includes(ch)), top=ranked[0]||cur[0];
  for(let n=0;n<40&&rel.length;n++){ const r=rel[Math.floor(s.r()*rel.length)]; if(ok([top,r]))return [top,r]; if(ok([r]))return [r]; }
  return null; }
// 行 t で世代を変える。src は上の行（前の世代の状態）。変えられなければ（親になる字が無ければ）、同じ世代をもうひと回り続ける
function switchGen(s,t,src){ const old=s.P, next=nextParents(s);
  if(!next){ s.genAt=null; s.G.ep0=s.ep?s.ep.length:0; s.G.born=new Map(); if(s.c.split==='none')s.genAt=t+Math.round(s.c.band*Math.max(3,s.K-old.off)); return; }
  setupGen(s,next,t); const P=s.P, idx=new Map(P.states.map((st,i)=>[st.name,i+P.off]));
  for(let x=0;x<s.W;x++){ const v=src[x]; if(old.off&&v===0)continue; const st=old.states[v-old.off], m=st&&idx.get(st.name); src[x]=m!=null?m:s.other(); }
  s.pp.fill(0); s.tok=[]; if(typeof regionsUI==='function'){ ruleInfo(); regionsUI(); info(); } }
// 受け継ぎ（Draw の sink / keizu で使う。計算には手を出さない）：行 t の各マスについて
//   Pa：上の行のどのマスから同じ部品を受け継いだか（0 なし＝新しく現れた、1 左上、2 真上、3 右上）。真上を先に見て、左右どちらもなら行と列で交互に。端は折り返さない
//   Ag：真上から同じ部品が何行続いているか（斜めに受け継いだら 0 から。動いている模様ほど若い）
function lineage(s,t,row){ const W=s.W, H=s.RN, o=(t%H)*W, ag=s.Ag, pa=s.Pa;
  if(t===0){ ag.fill(0,o,o+W); pa.fill(0,o,o+W); return; }
  const po=((t-1)%H)*W, src=s.src;
  for(let x=0;x<W;x++){ const v=row[x];
    if(src[x]===v){ pa[o+x]=2; ag[o+x]=Math.min(255,ag[po+x]+1); continue; }
    const l=x>0&&src[x-1]===v, r=x<W-1&&src[x+1]===v; pa[o+x]=l&&r?(((x+t)&1)?1:3):l?1:r?3:0; ag[o+x]=0; } }
// 行の高さ（Height）：uniform はいつも 1。motion は、上の行から部品が変わったマスの割合（少しならす）が、最近の行の中で多いほど高く、少ないほど低い
//   高さは 1−Range 〜 1+Range。行ができたときに決めて、あとから変えない。Cu：その行より上の行の高さの合計（行の上端の位置）。cumT：全部の行の高さの合計
function rowHeight(s,t,row){ const c=s.c; s.Cu[t%s.RN]=s.cumT; let h=1;
  if(c.height==='motion'&&t>0){ let n=0; for(let x=0;x<s.W;x++)if(row[x]!==s.src[x])n++;
    s.ema=t===1?n/s.W:s.ema*0.6+n/s.W*0.4; const hs=s.hist; hs.push(s.ema); if(hs.length>240)hs.shift();
    let lt=0,eq=0; for(const a of hs){ if(a<s.ema)lt++; else if(a===s.ema)eq++; } const q=hs.length>1?(lt+(eq-1)/2)/(hs.length-1):0.5; h=1-c.hrange+2*c.hrange*q; }
  s.cumT+=h; }
// 行 t（= S.T）を作る。行 0 は最初のテープ
function step(s){ const {W,c,r}=s, H=s.RN, t=s.T, o=(t%H)*W, row=s.A.subarray(o,o+W), rg=s.Rg.subarray(o,o+W); s.C.fill(0,o,o+W);
  if(t>0){ const p=((t-1)%H)*W; for(let x=0;x<W;x++)s.src[x]=s.A[p+x]; if(s.genAt!=null&&t>=s.genAt)switchGen(s,t,s.src); }
  const K=s.K, RS=s.RS; s.Gr[t%H]=s.G.i;
  if(RS)for(let x=0;x<W;x++)rg[x]=regionAt(s,t,x);
  if(t===0){
    if(c.init==='single')row[W>>1]=K-1;
    else if(!c.blank&&c.init==='random'){ for(let x=0;x<W;x++)row[x]=Math.floor(r()*K); } // 空の無いテープ：どの部品も同じ確率
    else { const p=c.init==='sparse'?c.density*0.08:c.density; for(let x=0;x<W;x++)if(r()<p)row[x]=s.other(); } } // 0（空、または最初の部品）の地に、ほかをまく
  else { const src=s.src; let uniform=true; for(let x=0;x<W;x++)if(src[x]!==src[0])uniform=false;
    if(uniform){ for(let x=0;x<W;x++)src[x]=s.seedCell(); } // 行が全部同じ状態で止まったら（空だけ・1 つの部品だけ）、まき直して続ける
    // Blend：ルールを、行・列を ±Blend だけずらした所の領域から読む（境目がぼける。Show borders の線はずらさない領域で）
    const jr=RS&&c.blend>0?rng(autoCode(s.chars.join('')+'|'+t,'b')+c.seed):null, d=()=>Math.round((jr()*2-1)*c.blend);
    const tmin=s.G.t0, tmax=s.genAt!=null?s.genAt-1:Infinity; // ぼかしで読む行は、この世代の中だけ
    for(let x=0;x<W;x++){ const R=!RS?s.R:jr?RS[regionAt(s,Math.min(tmax,Math.max(tmin,t+d())),Math.min(W-1,Math.max(0,x+d())))]:RS[rg[x]];
      row[x]=nextPart(R,K,src[(x-1+W)%W],src[x],src[(x+1)%W],s.pp[x],t,x); }
    s.pp.set(src); } // 2 行前（weave が使う）
  lineage(s,t,row); rowHeight(s,t,row);
  if(c.emerge)emerge(s,t,row); else spellRow(s,t);
  s.T++; if(s.T%H===0)s.items=s.items.filter(it=>it.t>=s.T-H); }
const filled=()=>S.cumT>=S.H; // 画面の高さ（H 行ぶん）が埋まったか

// =====================================================================
// 描画：マスはいつも部品の字形。字になったところは字の字形。画面は最後の H 行（Scroll で上へ流れる）
// =====================================================================
// Draw：glyph＝部品の字をそのまま／sink＝真上から同じ部品が続いたマスほど薄く（地が沈み、動く模様が浮く）／
//   keizu＝親から同じ部品を受け継いだマスは、親と線でつなぐ（系図の線）。新しく現れたマスだけ字。線は続いた行数が長いほど細く薄く、新しく分かれた枝ほど太く濃く
// Big（Emerge のとき）：生まれた字を、生まれた行に 1 つ、並んだ幅（縦の字は 2 行）を一辺とする正方形で大きく描く。段が深い字（森）ほど大きい。部品は薄くする
const cv=$('stage'), g=cv.getContext('2d'), ov=$('overlay'), og=ov.getContext('2d'), bcv=document.createElement('canvas'), bg=bcv.getContext('2d'); let CP=20, DPR=1, playing=false, SPR=null, ovKey='';
const BIG_DIM=0.3; // Big のとき、部品の字の濃さ（大きな字を立たせる）
function V(){ const spell=$('spell').value; return {mapov:$('mapov').checked&&$('split').value!=='none',sw:+$('sw').value,pad:+$('pad').value,spell,fade:+$('fade').value,tone:$('tone').checked,ink:$('ink').value,paper:$('paper').value,
  draw:$('draw').value,big:$('big').checked&&$('emerge').checked&&spell==='kanji'}; }
// 画面の中の行の位置（cp：1 マスの px）。新しい行から上へ、H 行ぶんの高さが埋まるところまで描く。いちばん上の行は、上が切れていることがある
//   y(t)：行 t の上端の px、h(t)：行 t の高さの px（行の境目は高さの合計を丸めた位置なので、すき間も重なりもない）
//   テープ（RN 行の輪）にあるのは行 lo〜T−1。それより上の行は、高さ 1 として位置を決める（いちばん上の行の親など、画面の外の位置だけに使う）
function geo(cp){ const {T,H,RN,Cu}=S, lo=Math.max(0,T-RN), P=t=>Math.round((t>=T?S.cumT:t>=lo?Cu[t%RN]:Cu[lo%RN]-(lo-t))*cp), off=Math.max(0,P(T)-H*cp);
  let top=Math.max(0,T-1); while(top>lo&&P(top)-off>0)top--;
  return {cp,off,top,lo,y:t=>P(t)-off,h:t=>P(t+1)-P(t)}; }
const winTop=()=>geo(CP).top; // 画面のいちばん上の行
// 結果の領域（デスクトップは右側、スマホは画面の幅と高さの 75%）に収まるよう、1 マスの大きさを決める
function layoutCanvas(){ const {W,H}=S; const mobile=innerWidth<=820; let bw,bh;
  if(mobile){ bw=innerWidth-28; bh=innerHeight*0.75; } else { const r=$('wrap').getBoundingClientRect(); bw=r.width; bh=r.height; }
  const css=Math.max(1,Math.min(bw/W,bh/H)); DPR=Math.min(2,window.devicePixelRatio||1);
  CP=Math.max(1,Math.floor(css*DPR)); bcv.width=W*CP; bcv.height=H*CP; for(const c of [cv,ov]){ c.width=W*CP; c.height=H*CP; c.style.width=(W*CP/DPR)+'px'; c.style.height=(H*CP/DPR)+'px'; } ovKey=''; }
// vs：縦に伸ばす倍率（行の高さ）。字の形を高さ h/vs の枠で決めてから縦に vs 倍する。画の太さ（lw）は変えない
function spriteOf(strokes,w,h,color,mode,pad,lw,halo,vs){ vs=vs||1; const c=document.createElement('canvas'); c.width=Math.max(1,Math.ceil(w)); c.height=Math.max(1,Math.ceil(h)); const x=c.getContext('2d'); h/=vs;
  let x0,y0,x1,y1; if(mode==='em'){ x0=0;y0=0;x1=1090;y1=1090; } else { x0=1e9;y0=1e9;x1=-1e9;y1=-1e9; for(const fl of strokes)for(let k=0;k<fl.length;k+=2){ x0=Math.min(x0,fl[k]);x1=Math.max(x1,fl[k]);y0=Math.min(y0,fl[k+1]);y1=Math.max(y1,fl[k+1]); } const m=Math.max(x1-x0,y1-y0)*0.3; if(x1-x0<m){ x0-=(m-(x1-x0))/2; x1=x0+m; } if(y1-y0<m){ y0-=(m-(y1-y0))/2; y1=y0+m; } }
  const bw=w-2*pad, bh=h-2*pad; let sx=bw/(x1-x0), sy=bh/(y1-y0), ox=pad, oy=pad; if(mode==='keep'){ const sc=Math.min(sx,sy); ox=pad+(bw-(x1-x0)*sc)/2; oy=pad+(bh-(y1-y0)*sc)/2; sx=sy=sc; }
  sy*=vs; oy*=vs;
  const pt=new Path2D(); for(const fl of strokes){ pt.moveTo(ox+(fl[0]-x0)*sx,oy+(fl[1]-y0)*sy); for(let k=2;k<fl.length;k+=2)pt.lineTo(ox+(fl[k]-x0)*sx,oy+(fl[k+1]-y0)*sy); }
  x.lineCap='round'; x.lineJoin='round';
  if(halo){ x.strokeStyle=halo; x.lineWidth=lw*4; x.stroke(pt); } // 画のまわりだけ紙の色でふち取る（下の線や部品を、四角でなく画の形に抜く）
  x.strokeStyle=color; x.lineWidth=lw; x.stroke(pt); return c; }
// 部品・字のスプライト（cp：1 マスの px。画面用と PNG 用で別に作る）。部品は世代ごと（gen(i)）、Emerge の字は出てきたときに作る
function makeSprites(v,cp){ const pad=cp*v.pad, lw=Math.max(1,cp*v.sw), fade=mix(v.ink,v.paper,v.fade), tc=new Map(), gc=new Map();
  const gen=i=>{ if(!gc.has(i)){ const P=S.gens[i].P;
      gc.set(i,{ink:P.states.map(st=>spriteOf(st.strokes,cp,cp,v.ink,'keep',pad,lw)),fade:P.states.map(st=>spriteOf(st.strokes,cp,cp,fade,'keep',pad,lw)),
        tone:P.states.map((st,j)=>mix(v.paper,v.ink,0.05+0.13*j/Math.max(1,P.states.length-1))),
        word:P.words.map(w=>{ const n=w.seq.length; return w.dir==='h'?spriteOf(w.strokes,n*cp,cp,v.ink,'em',pad,lw):spriteOf(w.strokes,cp,n*cp,v.ink,'em',pad,lw); })}); }
    return gc.get(i); };
  // 高さ ph の行のマス（高さが 1 マスなら上のまま）。字の形はそのまま、縦に伸ばしてマスを埋める
  const cell=(i,kind,k,ph)=>{ if(ph===cp)return gen(i)[kind][k]; const key=i+'|'+kind+'|'+k+'|'+ph;
    if(!tc.has(key))tc.set(key,spriteOf(S.gens[i].P.states[k].strokes,cp,ph,kind==='ink'?v.ink:fade,'keep',pad,lw,null,ph/cp)); return tc.get(key); };
  const word=(i,wi,ph)=>{ const w=S.gens[i].P.words[wi], n=w.seq.length, h0=w.dir==='h'?cp:n*cp; if(ph===h0)return gen(i).word[wi]; const key='W'+i+'|'+wi+'|'+ph;
    if(!tc.has(key))tc.set(key,w.dir==='h'?spriteOf(w.strokes,n*cp,ph,v.ink,'em',pad,lw,null,ph/cp):spriteOf(w.strokes,cp,ph,v.ink,'em',pad,lw,null,ph/h0)); return tc.get(key); };
  return {gen,cell,word,tok:(e,w,ph)=>{ ph=ph||cp; const k=e.key+'|'+w+'|'+ph; if(!tc.has(k))tc.set(k,spriteOf(e.strokes,w*cp,ph,v.ink,e.em?'em':'fit',pad,lw,null,ph/cp)); return tc.get(k); },
    big:(e,px)=>{ const k=e.key+'|B'+px; if(!tc.has(k))tc.set(k,spriteOf(e.strokes,px,px,v.ink,e.em?'em':'keep',px*0.06,lw,v.paper)); return tc.get(k); }}; }
function sprites(v){ const key=[CP,v.ink,v.paper,v.pad,v.sw,v.fade].join('|'); if(!(SPR&&SPR.key===key&&SPR.S===S))SPR=Object.assign(makeSprites(v,CP),{key,S}); return SPR; }
// 1 マス（x はマス目、py・ph は行の上端と高さの px）。i はその行の世代。cov：字になったマス。q：S.A などでの位置。tone：地の色も敷く
function drawCell(ctx,cp,sp,v,x,py,ph,i,s,cov,q,tone){ const off=S.P.off; if(off&&s===0)return; const k=s-off;
  if(tone&&v.tone){ ctx.fillStyle=sp.gen(i).tone[k]; ctx.fillRect(x*cp,py,cp,ph); }
  if(v.big)cov=0; // Big：字になったマスにも部品を描く（字は生まれた行に大きく 1 つだけ）
  if(cov&&v.spell==='kanji')return;
  if(v.draw==='keizu'&&S.Pa[q])return; // keizu：受け継いだマスは線（drawLines）。新しく現れたマスだけ字
  let a=v.draw==='sink'?Math.max(0.08,1-S.Ag[q]/4):1; if(v.big)a*=BIG_DIM;
  if(a<1)ctx.globalAlpha=a; ctx.drawImage(sp.cell(i,(v.spell==='off'||cov)?'ink':'fade',k,ph),x*cp,py); if(a<1)ctx.globalAlpha=1; }
// 系図の線（keizu）：行 t の受け継いだマスを、上の行の親の中心から自分の中心まで結ぶ。続いた行数ごとに太さ・濃さを変えて、まとめて描く。
//   親が字として描かれている（新しく現れた）マスなら、線は字の下端から出す（字に重ならないように）
function drawLines(ctx,cp,v,t,G){ const {W,RN,A,Ag,Pa}=S, o=(t%RN)*W, po=((t-1+RN)%RN)*W, off=S.P.off, B=[];
  const yC=G.y(t)+G.h(t)/2, hP=G.h(t-1), yP=G.y(t-1)+hP/2, d=Math.max(1e-6,yC-yP), gap=(Math.max(0,0.5-v.pad)*hP+0.03*cp)/d;
  for(let x=0;x<W;x++){ const p=Pa[o+x]; if(!p||(off&&A[o+x]===0))continue; const px=x+p-2, n=Math.min(Ag[o+x],7), s0=Pa[po+px]?0:gap;
    (B[n]=B[n]||[]).push((px+0.5)*cp+(x-px)*cp*s0,yP+d*s0,(x+0.5)*cp,yC); }
  ctx.save(); ctx.strokeStyle=v.ink; ctx.lineCap='round';
  B.forEach((L,n)=>{ if(!L)return; ctx.globalAlpha=Math.max(0.18,1-n/8); ctx.lineWidth=Math.max(1,cp*v.sw*(0.43+Math.max(0,1-n/6))); ctx.beginPath();
    for(let i=0;i<L.length;i+=4){ ctx.moveTo(L[i],L[i+1]); ctx.lineTo(L[i+2],L[i+3]); } ctx.stroke(); });
  ctx.restore(); }
// 1 行：地の色 → 系図の線 → 部品の字（線が地の色に隠れず、字が線の上に来るように）
function drawRow(ctx,cp,sp,v,t,G){ const {W,RN,A,C}=S, o=(t%RN)*W, py=G.y(t), ph=G.h(t), i=S.Gr[t%RN], off=S.P.off;
  if(v.tone){ const gs=sp.gen(i); for(let x=0;x<W;x++){ const s=A[o+x]; if(off&&s===0)continue; ctx.fillStyle=gs.tone[s-off]; ctx.fillRect(x*cp,py,cp,ph); } }
  if(v.draw==='keizu')drawLines(ctx,cp,v,t,G);
  if(ph>0)for(let x=0;x<W;x++)drawCell(ctx,cp,sp,v,x,py,ph,i,A[o+x],C[o+x],o+x,false); }
// 字（items：t はいちばん下の行、y0 はいちばん上の行）。行の高さに合わせて縦に伸ばす
function drawItem(ctx,cp,sp,v,it,G){
  if(v.spell==='kanji'){ const y=G.y(it.y0), ph=G.y(it.t)+G.h(it.t)-y; if(ph<=0)return; ctx.fillStyle=v.paper; ctx.fillRect(it.x*cp,y,it.w*cp,ph); ctx.drawImage(it.e?sp.tok(it.e,it.w,ph):sp.word(it.g,it.wi,ph),it.x*cp,y); return; }
  // ink / off：部品のまま。縦の字は下の行で字になったとわかるので、上の行を描き直す
  for(let t=Math.max(it.y0,G.top);t<it.t;t++){ const q=(t%S.RN)*S.W+it.x, py=G.y(t), ph=G.h(t); ctx.fillStyle=v.paper; ctx.fillRect(it.x*cp,py,cp,ph); if(ph>0)drawCell(ctx,cp,sp,v,it.x,py,ph,S.Gr[t%S.RN],S.A[q],S.C[q],q,true); } }
// 生まれた字を大きく（Big）：生まれた行に 1 つ。一辺は並んだ幅（縦の字は 2 行）× 段（1 段深いごとに 1.5 倍、最大 4 マス）。小さい字から先に描き、大きい字を上に
function drawBig(ctx,cp,sp,v,G){ const list=[];
  for(const it of S.items){ if(it.t<G.top)continue; if(!it.e){ drawItem(ctx,cp,sp,v,it,G); continue; } if(!it.birth)continue;
    const n=Math.min(4,Math.max(it.w,it.dir==='v'?2:1)*(1+0.5*((it.lv||1)-1))); list.push({it,n}); }
  list.sort((a,b)=>a.n-b.n);
  for(const {it,n} of list){ const px=Math.round(n*cp), cx=(it.x+it.w/2)*cp, cy=it.dir==='v'?G.y(it.t):G.y(it.t)+G.h(it.t)/2; ctx.drawImage(sp.big(it.e,px),Math.round(cx-px/2),Math.round(cy-px/2)); } }
// 下の層：行 from から下（マス・系図の線。Spell が ink / off なら字のところの描き直しも）。上の層：字（Spell=kanji）。字は毎回上の層に描き直す（あとの行の線が字に重ならないように）
function drawBase(ctx,cp,sp,v,from,G){ const y0=G.y(from); ctx.fillStyle=v.paper; ctx.fillRect(0,y0,S.W*cp,S.H*cp-y0);
  for(let t=from;t<S.T;t++)drawRow(ctx,cp,sp,v,t,G); if(v.spell!=='kanji')for(const it of S.items)if(it.t>=from)drawItem(ctx,cp,sp,v,it,G); }
function drawTop(ctx,cp,sp,v,G){ if(v.spell!=='kanji')return; if(v.big)drawBig(ctx,cp,sp,v,G); else for(const it of S.items)if(it.t>=G.top)drawItem(ctx,cp,sp,v,it,G); }
function drawWindow(ctx,cp,sp,v){ const G=geo(cp); drawBase(ctx,cp,sp,v,G.top,G); drawTop(ctx,cp,sp,v,G); }
function compose(v,sp,G){ g.drawImage(bcv,0,0); drawTop(g,CP,sp,v,G); }
function drawAll(){ const v=V(), sp=(layoutCanvas(),sprites(v)), G=geo(CP); drawBase(bg,CP,sp,v,G.top,G); S.pOff=G.off; compose(v,sp,G); drawOverlay(v,G); status(); }
// 行 oldT から S.T の手前までを描き足す。画面が埋まったあとは、下の層の絵を、増えた行の高さぶん上へずらしてから下に足す
function paint(oldT){ const v=V(), sp=sprites(v), G=geo(CP), k=S.pOff==null?Infinity:G.off-S.pOff;
  if(k>=bcv.height)drawBase(bg,CP,sp,v,G.top,G); else { if(k>0)bg.drawImage(bcv,0,-k); drawBase(bg,CP,sp,v,Math.max(oldT,G.top),G); }
  S.pOff=G.off; compose(v,sp,G); drawOverlay(v,G); }
// Map の表示（別のキャンバスに重ねる。PNG には入らない）：領域の境目（赤い線）と、部品の名前・ルール。領域ごとに、いちばん上の行の左端に置く
function drawOverlay(v,G){ G=G||geo(CP); const key=G.top+':'+S.T+':'+v.mapov+':'+G.off; if(key===ovKey)return; ovKey=key; og.clearRect(0,0,ov.width,ov.height); if(v.mapov&&S.RS)drawMap(og,CP,G); }
function drawMap(ctx,cp,G){ const {W,RN,Rg}=S, GR=1<<20, m=(t,x)=>S.Gr[t%RN]*GR+Rg[(t%RN)*W+x]; // 領域は世代ごとに番号が違うので、世代と組にして比べる
  ctx.save(); ctx.strokeStyle='#dc281e'; ctx.lineWidth=Math.max(1.5,cp*0.08); ctx.beginPath();
  for(let t=G.top;t<S.T;t++){ const y=G.y(t), h=G.h(t); for(let x=0;x<W;x++){ const a=m(t,x); if(x<W-1&&m(t,x+1)!==a){ ctx.moveTo((x+1)*cp,y); ctx.lineTo((x+1)*cp,y+h); } if(t<S.T-1&&m(t+1,x)!==a){ ctx.moveTo(x*cp,y+h); ctx.lineTo((x+1)*cp,y+h); } } } ctx.stroke();
  const fs=Math.max(11*DPR,cp*0.62), seen=new Set(); ctx.font=fs+'px "Hiragino Mincho ProN","Yu Mincho",serif'; ctx.textBaseline='top';
  for(let t=G.top;t<S.T;t++)for(let x=0;x<W;x++){ const a=m(t,x); if(seen.has(a)||(x>0&&m(t,x-1)===a)||(t>G.top&&m(t-1,x)===a))continue; seen.add(a);
    const Gn=S.gens[Math.floor(a/GR)], rid=a%GR, s=Gn.regionName(rid)+' '+Gn.RS[rid].type, px=x*cp+3*DPR, py=Math.max(0,G.y(t))+3*DPR, tw=ctx.measureText(s).width; ctx.fillStyle='rgba(255,255,255,0.88)'; ctx.fillRect(px-2*DPR,py-2*DPR,tw+4*DPR,fs+4*DPR); ctx.fillStyle='#dc281e'; ctx.fillText(s,px,py); }
  ctx.restore(); }
// PNG：いま画面にある H 行を、Cell size の大きさで描き直して書き出す（まだ H 行に満たなければ H 行まで伸ばしてから。大きすぎるときは縮める）。
//   下に余白を足し、出典の案内を 1 行入れる（ouhen の動画と同じ）
const CREDIT='credits: ogrew.github.io/keizu/credits.html';
function creditColor(paper){ const rgb=/^#[0-9a-f]{6}$/i.test(paper)?paper.slice(1).match(/../g).map(x=>parseInt(x,16)):[255,255,255];
  const lin=rgb.map(x=>{ x/=255; return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4; }); const light=lin[0]*0.2126+lin[1]*0.7152+lin[2]*0.0722, ink=light>0.179?0:255;
  return 'rgb('+rgb.map(x=>Math.round(ink*0.8+x*0.2)).join(',')+')'; }
// 書き出す大きさ：幅＝Cell count × Cell size、高さ＝行数 × Cell size ＋ 出典の行の余白。大きすぎるときは Cell size を縮める。Cell size の横に、この大きさを出しておく
function pngSize(W,H){ let cp=Math.max(4,+$('pngcell').value|0); while(cp>4&&(W*cp>16000||H*cp>16000||W*H*cp*cp>2.4e8))cp--;
  const Wp=W*cp, Hp=H*cp, m=Math.max(18,Math.round(Wp*0.028)); return {cp,Wp,Hp,m}; }
function pngReadout(){ const W=+$('w').value, H=Math.round(W*+$('aspect').value), {Wp,Hp,m}=pngSize(W,H), t=Wp+' × '+(Hp+m)+' px';
  $('pngsizev').textContent='→ '+t; $('pngbtn').title='いま画面にある '+H+' 行を '+t+' で書き出す'; }
function exportPNG(){ if(!filled()){ const old=S.T; while(!filled())step(S); paint(old); legend(); status(); }
  const v=V(), {cp,Wp,Hp,m}=pngSize(S.W,S.H); const c=document.createElement('canvas'); c.width=Wp; c.height=Hp+m; const ctx=c.getContext('2d');
  ctx.fillStyle=v.paper; ctx.fillRect(0,0,c.width,c.height); drawWindow(ctx,cp,makeSprites(v,cp),v);
  const size=Math.max(9,Math.min(Wp*0.0105*1.6,m*0.5)); ctx.font=size+'px Mono, ui-monospace, Menlo, monospace'; ctx.fillStyle=creditColor(v.paper); ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(CREDIT,Wp/2,Hp+m*0.5);
  const name='keizu_'+S.chars.join('')+'_'+(S.RS?S.c.split:S.c.prule+'-'+S.R.code)+(S.c.emerge?'_em':'')+(v.draw!=='glyph'?'_'+v.draw:'')+(v.big?'_big':'')+(S.G.i?'_g'+(S.G.i+1)+S.G.chars.join(''):'')+'_s'+S.c.seed+(winTop()?'_r'+winTop():'')+'_'+S.W+'x'+S.H+'_'+c.width+'px.png';
  c.toBlob(b=>{ const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000); }); }
// Grow：止めたところから伸ばす／Stop：止める（止めた画面を ↓ PNG で書き出せる）／Restart：上の行から伸ばし直す
//   Scroll を切ると、H 行で止まる（そこで ▶ を押すと上から）
let lastT=null, acc=0, lastLegend=0;
function setPlaying(p){ playing=p; acc=0; $('growbtn').textContent=p?'❚❚ Stop':'▶ Grow'; status(); }
function advance(n){ const old=S.T; for(let i=0;i<n;i++)step(S); paint(old); legend(); status(); }
function restart(){ compute(); drawAll(); setPlaying(true); }
function refill(){ compute(); while(!filled())step(S); drawAll(); legend(); } // 計算に関わる設定を変えたとき：すぐ H 行まで伸ばして見せる（再生中ならそのまま続ける）
// 速さ：画面が埋まるまで（行 H まで）は約 1.5 秒で埋まる速さ、そのあとは Speed（行/秒）
const FILL_SEC=1.5;
function loop(ts){ if(playing&&S){ const dt=lastT===null?0:Math.min(0.1,(ts-lastT)/1000), filling=!filled(), scroll=$('scroll').checked, sp=+$('speed').value;
    acc+=dt*(filling?Math.max(sp,S.H/FILL_SEC):sp); let n=Math.floor(acc);
    if(n>0){ acc-=n; const old=S.T; for(let i=0;i<n;i++){ if((filling||!scroll)&&filled())break; step(S); } if(S.T>old)paint(old);
      if(filling&&filled())acc=0; // 埋まったところで Speed に切り替える（速いぶんの端数を持ち越さない）
      if(!scroll&&filled())setPlaying(false); status(); if(ts-lastLegend>250||!playing){ lastLegend=ts; legend(); } } }
  lastT=ts; requestAnimationFrame(loop); }

// =====================================================================
// 表示・UI
// =====================================================================
const RULE_HINT={sum:'左・自分・右の ID の合計で、次の部品を表から引く（Rule # が表そのもの：K 進数の各桁）',table:'左・自分・右の並び（K³ 通り）ごとに次の部品を決めた表（Rule # はその種）',
  cyclic:'部品を輪にする（入力順）。左か右に「輪の次の部品」があれば進む',
  excite:'休み → 興奮 → 疲れ → 休み と回る。休みは、隣が興奮しているか、まれに自分から興奮する。山形の波が広がる（Rule # は種：部品の並びと、自分から興奮する割合）',
  weave:'部品が糸になって斜めに進む（並びの奇数番目は右へ、偶数番目は左へ）。すれ違うと通り抜け、正面からぶつかると消え、まれに生まれる。斜めの糸が交わって織物のようになる（Rule # は種：部品の並びと、糸が生まれる割合）',bond:'左の部品の「右に来る相手」、右の部品の「左に来る相手」に寄る。無ければ上の部品の「下に来る相手」、それも無ければ表（Rule # はその種）'};
const stateNames=()=>(S.P.off?['空']:[]).concat(S.P.states.map(x=>x.name));
function ruleInfo(){ const R=S.R;
  if(S.RS){ $('ptable').textContent=S.c.split==='ids'?'部品ごとのルールは Map の欄。⚄ で全部の部品の種類と番号をまとめて引き直し、種類は部品ごとにメニューでも変えられる':'ブロックごとにルールが変わる（Types=same なら種類は Rule、番号はブロックごとに Rule # と Seed から）。⚄ Rule でまとめて引き直す'; $('pcode').placeholder='auto'; }
  else { let t=RULE_HINT[R.type]; if(R.type==='sum')t+=' · 表（合計 0..'+(R.table.length-1)+' → 次）：'+[...R.table].join(''); if(R.type==='cyclic')t+=' · '+stateNames().join('→')+'→…'; $('ptable').textContent=t; $('pcode').placeholder=R.type==='cyclic'?'—':'auto '+R.code; } }
function legend(){ const P=S.P, k=n=>'<span class="k">'+idsHTML(n)+'</span>';
  let h='<span>状態 '+stateNames().map((n,i)=>i+'='+k(n)).join(' ')+'</span>';
  if(!S.c.emerge){ if(P.words.length)h+='<span>字 '+P.words.map(w=>k(w.ch)+'＝'+idsHTML(w.ids)+(w.dir==='h'?'（横）':'（上→下）')).join('　')+'</span>'; h+='<span>字になった '+S.births+'</span>'; }
  else { const top=[...S.G.born].sort((a,b)=>b[1]-a[1]).slice(0,16); h+='<span>生まれた字 '+S.births+(top.length?'：'+top.map(([n,c])=>k(n)+'×'+c).join(' '):'')+(S.G.born.size>16?' …':'')+'</span>';
    if(S.gens.length>1)h+='<span>系図 '+S.gens.slice(-6).map(g=>k(g.chars.join(''))).join(' → ')+'</span>'; }
  $('legend').innerHTML=h; }
// Map の欄：⚄ 1 つで、全部の部品のルール（種類と番号）をまとめて引き直す。種類は部品ごとにメニューでも変えられる（ROVR に残る）。番号は見るだけ
function regionsUI(){ const el=$('regions'); el.innerHTML=''; if(!S.RS||S.c.split!=='ids')return; const P=S.P, used=new Set(S.seq.map(q=>q.s));
  const dice=document.createElement('button'); dice.textContent='⚄ 部品のルールを引き直す'; dice.style.alignSelf='flex-start'; dice.title='全部の部品の、ルールの種類と番号をまとめてランダムに引き直す（メニューで選んだ種類も戻る）';
  dice.onclick=()=>{ IDSALT=String(Math.floor(Math.random()*4294967295)); for(const k in ROVR)delete ROVR[k]; restart(); }; el.appendChild(dice);
  P.states.forEach((st,i)=>{ const v=i+P.off; if(!used.has(v))return; const R=S.RS[v];
    const row=document.createElement('div'); row.style.cssText='display:flex;gap:6px;align-items:center';
    row.innerHTML='<span class="k" style="font:17px/1 Hiragino Mincho ProN,Yu Mincho,serif;min-width:1.3em;color:var(--fg)">'+idsHTML(st.name)+'</span>';
    const sel=document.createElement('select'); RULE_TYPES.forEach(t=>{ const op=document.createElement('option'); op.value=t; op.textContent=t; sel.appendChild(op); }); sel.value=R.type; sel.title='この部品のルールの種類（番号は種から、止まらずカオスでもないものを引く）';
    sel.onchange=()=>{ ROVR[st.key]=sel.value; restart(); };
    const code=document.createElement('input'); code.type='text'; code.readOnly=true; code.tabIndex=-1; code.value=R.code; code.title='この部品のルールの番号（見るだけ）：'+R.code;
    code.style.cssText='width:120px;font-family:Mono,ui-monospace,monospace;color:var(--mute);background:var(--bg)';
    row.append(sel,code); el.appendChild(row); }); }
// ⚄ の乱数：その種類で、止まらずカオスでもないルールを新しく引き、その Rule # を返す（cyclic は番号が無いので空）。'seed' は種（Split≠none の Rule #）
function randomCode(type){ if(type==='seed')return String(Math.floor(Math.random()*4294967295)); if(type==='cyclic')return '';
  return goodRule(type,S.P,'dice'+Math.random()).code; }
function info(){ const n=S.P.states.length; $('kinfo').innerHTML=S.chars.map(ch=>esc(ch)+'＝'+idsHTML(idsOf(collapse(DATA.c[ch].t,S.depth)))).join('　')+' → 部品 '+n+' 個'+(S.P.off?'＋空':'')+(n<3?' · 状態が少ない：字を足すと（例：釧 → 釧路）柄が豊かになる':''); }
function status(){ if(!S)return; $('status').textContent=S.G.chars.join('')+(S.G.i?' · 第 '+(S.G.i+1)+' 世代':'')+' · '+S.W+'×'+S.H+' · '+(S.RS?'split '+S.c.split:S.c.prule)+(S.c.emerge?' · emerge':'')+' · seed '+S.c.seed+' · row '+S.T+(playing?'':' · stopped'); }
function readouts(){ pngReadout(); const sp=$('split').value; $('mapopts').style.display=sp==='none'?'none':'flex';
  $('idshint').style.display=sp==='ids'?'':'none'; $('bandl').style.display=sp==='columns'?'none':''; $('ncolsl').style.display=(sp==='grid'||sp==='columns')?'':'none'; $('typesl').style.display=sp==='ids'?'none':'';
  $('pcodel').style.display=$('pcoderand').style.display=sp==='ids'?'none':''; // ids の部品ごとのルールは Map の欄の ⚄ で
  $('prulel').style.display=(sp==='ids'||(sp!=='none'&&$('types').value==='mixed'))?'none':''; // Rule の種類を使うのは none と、Types=same の bands / grid / columns だけ
  $('lifel').style.display=$('gensl').style.display=$('bigl').style.display=$('emerge').checked?'':'none';
  $('hrangel').style.display=$('height').value==='motion'?'':'none';
  for(const [k,d] of [['hrange',2],['band',0],['ncols',0],['blend',0],['life',0],['w',0],['density',2],['speed',0],['sw',3],['pad',2],['fade',2]])$(k+'v').textContent=(+$(k).value).toFixed(d); }
// 計算に関わる設定：作り直して H 行まで描く。見た目だけの設定：描き直すだけ
['band','ncols','irregular','types','split','blend','pcode','blank','emerge','life','gens','w','aspect','init','density','seed','height','hrange'].forEach(k=>{ $(k).oninput=readouts; $(k).onchange=()=>{ readouts(); refill(); }; });
['sw','pad','spell','fade','tone','ink','paper','mapov','draw','big'].forEach(k=>{ $(k).oninput=()=>{ readouts(); if(S)drawAll(); }; $(k).onchange=$(k).oninput; });
$('speed').oninput=readouts; $('pngcell').oninput=pngReadout; $('scroll').onchange=readouts;
$('prule').onchange=()=>{ if($('split').value==='none')$('pcode').value=''; restart(); }; // ルールの種類が変わると番号の意味も変わるので、字から決め直す
$('kanji').onchange=()=>{ if(!charsIn().length){ $('kinfo').textContent='この字はデータにないか、ほどけない'; return; } restart(); };
// ⚄ Kanji：熟語＝JMdict のよく使う 2 字の熟語から 1 つ／2 字＝字の一覧から 1 字ずつ別々に 2 字
let JUKUGO=[];
$('randk').onclick=()=>{ const o=DATA.order, pick=a=>a[Math.floor(Math.random()*a.length)];
  $('kanji').value=($('kmode').value==='jukugo'&&JUKUGO.length)?pick(JUKUGO):pick(o)+pick(o); restart(); };
$('pcoderand').onclick=()=>{ $('pcode').value=randomCode($('split').value==='none'?$('prule').value:'seed'); restart(); };
$('resetbtn').onclick=()=>{ $('seed').value=Math.floor(Math.random()*999999); restart(); };
$('restartbtn').onclick=restart;
$('growbtn').onclick=()=>{ if(!S)return; if(playing)setPlaying(false); else if(!$('scroll').checked&&filled())restart(); else setPlaying(true); };
$('pngbtn').onclick=()=>{ if(S)exportPNG(); };
document.addEventListener('keydown',e=>{ if(['INPUT','SELECT'].includes(e.target.tagName)||e.metaKey||e.ctrlKey||e.altKey)return; if(e.code==='Space'){ e.preventDefault(); $('growbtn').click(); } });
let settingsOpen=true; $('settoggle').onclick=()=>{ settingsOpen=!settingsOpen; $('settings').style.display=settingsOpen?'':'none'; $('settoggle').classList.toggle('on',!settingsOpen); if(S)drawAll(); };
window.addEventListener('resize',()=>{ if(S)drawAll(); }); // 領域の大きさが変わったら描き直す（テープはそのまま）
readouts();
// 最初の字は熟語からランダムに（jukugo.json が読めなければ入力欄の字のまま）。スマホでは Settings を畳んで始める（ouhen と同じ）
Promise.all([fetch('chars.json').then(r=>r.json()),fetch('jukugo.json').then(r=>r.json()).catch(()=>null)]).then(([d,j])=>{ DATA=d; buildVoc();
  if(j){ JUKUGO=j.w.split(' '); $('kanji').value=JUKUGO[Math.floor(Math.random()*JUKUGO.length)]; } // 読めなければ ⚄ Kanji の 熟語 は 2 字 と同じ引き方になる
  if(innerWidth<=820)$('settoggle').click(); restart(); requestAnimationFrame(loop); });
