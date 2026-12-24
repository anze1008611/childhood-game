// 把涂色记录画成贴图。花纹在“格子”里画：高 1，宽 w，按瓶身周长铺满一圈。
import { byId } from './catalog.js';

const TAU = Math.PI * 2;
const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const ring = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); };
const cut = (c, f) => { c.save(); c.globalCompositeOperation = 'destination-out'; f(); c.restore(); }; // 镂空，露出底色
const leaf = (c, x, y, len, deg, fat = .16) => { c.save(); c.translate(x, y); c.rotate(deg / 360 * TAU); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * .45, -len * fat * 1.5, len, 0); c.quadraticCurveTo(len * .45, len * fat * 1.5, 0, 0); c.fill(); c.restore(); };
const line = (c, w, d) => { c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(d)); };
export const PATTERNS = {
  lines: { w: 1, draw(c) { for (const [y, h] of [[.08, .07], [.24, .035], [.42, .16], [.69, .035], [.85, .07]]) c.fillRect(-.01, y, 1.02, h); } },
  wave: { w: 1, draw(c) {
    c.lineWidth = .06;
    for (const [r, y] of [[.46, 1], [.32, 1], [.18, 1]]) { c.beginPath(); c.arc(.5, y, r, Math.PI, TAU); c.stroke(); }
    for (const x of [0, 1]) for (const r of [.46, .32, .18]) { c.beginPath(); c.arc(x, .52, r, Math.PI, TAU); c.stroke(); }
  } },
  lotus: { w: .62, draw(c) {
    const petal = (k, y) => { c.beginPath(); c.moveTo(.31 - .29 * k, 1); c.bezierCurveTo(.31 - .34 * k, .5, .31 - .1 * k, y + .22, .31, y); c.bezierCurveTo(.31 + .1 * k, y + .22, .31 + .34 * k, .5, .31 + .29 * k, 1); };
    c.lineWidth = .045; petal(1, .06); c.stroke(); petal(.58, .34); c.fill();
  } },
  fret: { w: 1, draw(c) {
    c.fillRect(-.01, .03, 1.02, .06); c.fillRect(-.01, .91, 1.02, .06);
    c.lineWidth = .085; c.lineJoin = 'miter'; c.beginPath();
    [[0, .79], [.12, .79], [.12, .21], [.84, .21], [.84, .79], [.32, .79], [.32, .41], [.64, .41], [.64, .6], [.46, .6]].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.stroke(); c.fillRect(.08, .747, .04, .085); c.fillRect(.84, .747, .17, .085);
  } },
  plum: { w: 1.25, draw(c) {
    c.lineWidth = .05; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, .72); c.bezierCurveTo(.3, .95, .75, .35, 1.25, .72); c.stroke();
    c.beginPath(); c.moveTo(.86, .56); c.quadraticCurveTo(1, .36, 1.02, .2); c.stroke();
    const flower = (x, y, r) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - Math.PI / 2; c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * .66, 0, TAU); c.fill(); }
      c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(x, y, r * .3, 0, TAU); c.fill(); c.restore(); };
    flower(.42, .42, .19); flower(1.03, .2, .1); c.beginPath(); c.arc(.76, .82, .055, 0, TAU); c.fill();
  } },
  dots: { w: .5, draw(c) { disc(c, .25, .5, .17); for (const x of [0, .5]) { disc(c, x, .16, .07); disc(c, x, .84, .07); } } },
  lattice: { w: .7, draw(c) { line(c, .05, 'M-.1 -.143L.8 1.143M.8 -.143L-.1 1.143'); disc(c, .35, .12, .06); disc(c, .35, .88, .06); disc(c, 0, .5, .09); disc(c, .7, .5, .09); } },
  bamboo: { w: 1.1, draw(c) { line(c, .035, 'M0 .16C.3 .06 .5 .2 .78 .12S1 .12 1.1 .16'); for (const [x, y, ds, L] of [[.3, .13, [40, 68, 96, 124], .66], [.82, .13, [50, 82, 114], .5]]) for (const d of ds) leaf(c, x, y, L * (d > 60 && d < 100 ? 1.15 : .95), d, .13); } },
  cloud: { w: 1.3, draw(c) { line(c, .06, 'M.05 .78H1.1M.2 .78C-.02 .74 .04 .44 .26 .5C.24 .2 .62 .14 .66 .42C.86 .28 1.08 .46 .96 .64C.9 .74 .76 .68 .8 .58M.44 .62C.32 .62 .32 .44 .46 .44C.62 .44 .62 .66 .5 .7M1 .22H1.24M1.08 .12H1.3M0 .22H.06'); } },
  fish: { w: 1.4, draw(c) {
    c.fill(new Path2D('M.16 .5C.34 .2 .74 .22 .92 .46C1.02 .36 1.12 .28 1.26 .24C1.18 .4 1.18 .6 1.26 .78C1.12 .72 1.02 .64 .92 .54C.74 .78 .34 .8 .16 .5ZM.46 .28C.54 .1 .7 .1 .78 .16C.74 .22 .72 .26 .72 .32ZM.5 .74C.54 .88 .64 .9 .72 .88L.68 .7Z'));
    cut(c, () => { disc(c, .29, .45, .035); line(c, .025, 'M.42 .32C.5 .44 .5 .58 .42 .7M.56 .34C.62 .44 .62 .56 .56 .68M.7 .38C.74 .46 .74 .54 .7 .64'); });
    line(c, .03, 'M.02 .93q.1 -.08 .2 0t.2 0M.9 .1q.1 -.08 .2 0t.2 0'); } },
  ruyi: { w: 1, draw(c) { line(c, .07, 'M0 .9C.1 .9 .16 .8 .14 .68C.02 .7 -.04 .5 .08 .42C.16 .36 .26 .42 .24 .5M1 .9C.9 .9 .84 .8 .86 .68C.98 .7 1.04 .5 .92 .42C.84 .36 .74 .42 .76 .5M.14 .68C.2 .3 .36 .24 .5 .08C.64 .24 .8 .3 .86 .68'); c.fill(new Path2D('M.5 .36C.62 .5 .7 .56 .6 .72C.55 .78 .52 .74 .5 .7C.48 .74 .45 .78 .4 .72C.3 .56 .38 .5 .5 .36Z')); } },
  peak: { w: 1.3, draw(c) {
    c.fill(new Path2D('M.2 .74L.42 .3Q.48 .2 .54 .3L.65 .5L.72 .16Q.77 .06 .82 .16L1.1 .74Z'));
    cut(c, () => line(c, .03, 'M.36 .7L.48 .42L.58 .7M.68 .7L.77 .3L.9 .7'));
    for (const x of [0, .325, .65, .975, 1.3]) for (const r of [.15, .09]) { c.lineWidth = .035; c.beginPath(); c.arc(x, 1, r, Math.PI, TAU); c.stroke(); } } },
  gourd: { w: .9, draw(c) { disc(c, .45, .66, .22); disc(c, .45, .34, .14); cut(c, () => { disc(c, .38, .6, .05); disc(c, .41, .31, .03); }); line(c, .04, 'M.45 .2C.44 .1 .56 .04 .66 .1C.8 .18 .9 .1 .9 .1M0 .1C.1 .06 .12 .2 .04 .24M.66 .1C.78 .24 .72 .36 .8 .42'); leaf(c, .66, .1, .24, 60, .3); leaf(c, .8, .42, .2, 100, .3); } },
  scroll: { w: 1.6, draw(c) {
    line(c, .045, 'M0 .5C.2 .1 .6 .1 .8 .5S1.4 .9 1.6 .5M.3 .22C.5 .3 .5 .62 .3 .62C.16 .62 .16 .44 .28 .44M1.1 .78C.92 .7 .92 .38 1.1 .38C1.24 .38 1.24 .56 1.12 .56');
    for (const [x, y, d] of [[.16, .3, 200], [.55, .2, -40], [.72, .36, 80], [.88, .64, 100], [1.05, .78, 140], [1.42, .7, -30], [1.5, .6, 40], [.45, .55, 60], [.96, .45, -120]]) leaf(c, x, y, .2, d, .24);
    for (let i = 0; i < 8; i++) leaf(c, .8, .5, .17, i * 45, .3); cut(c, () => disc(c, .8, .5, .045)); } },
  butterfly: { w: 1.2, draw(c) {
    c.save(); c.translate(.6, .5);
    for (const k of [1, -1]) { c.save(); c.scale(k, 1); c.fill(new Path2D('M.03 0C.1 -.34 .42 -.44 .48 -.28C.52 -.12 .3 .02 .03 .02ZM.03 .03C.26 .04 .4 .16 .34 .3C.28 .42 .1 .3 .03 .06Z')); cut(c, () => { disc(c, .33, -.22, .055); disc(c, .22, .19, .04); }); line(c, .022, 'M.01 -.12C.04 -.26 .1 -.36 .16 -.4'); c.restore(); }
    c.fill(new Path2D('M0 -.14C.05 -.1 .04 .16 0 .26C-.04 .16 -.05 -.1 0 -.14Z')); c.restore(); disc(c, 0, .5, .05); disc(c, 1.2, .5, .05); } },
  coin: { w: .86, draw(c) { c.lineWidth = .055; ring(c, .43, .5, .38); c.lineWidth = .03; c.strokeRect(.33, .4, .2, .2); for (let i = 0; i < 4; i++) leaf(c, .43 + Math.cos(i * TAU / 4) * .15, .5 + Math.sin(i * TAU / 4) * .15, .2, i * 90, .35); c.fillRect(-.01, .02, .88, .035); c.fillRect(-.01, .945, .88, .035); } },
  mum: { w: 1, draw(c) { for (let i = 0; i < 16; i++) leaf(c, .5 + Math.cos(i * TAU / 16) * .13, .5 + Math.sin(i * TAU / 16) * .13, .32, i * 22.5, .17); disc(c, .5, .5, .1); cut(c, () => { c.lineWidth = .02; ring(c, .5, .5, .06); }); for (const y of [.12, .88]) for (const d of [-30, 30, 150, 210]) leaf(c, d > 90 ? 1 : 0, y, .16, d, .3); } },
  swallow: { w: 1.5, draw(c) { for (const [x, y, s] of [[.5, .5, 1], [1.18, .3, .55]]) { c.save(); c.translate(x, y); c.scale(s, s); c.fill(new Path2D('M.4 -.06C.32 -.14 .22 -.12 .14 -.06C.04 -.3 -.16 -.4 -.34 -.42C-.22 -.3 -.16 -.14 -.12 .02C-.26 .1 -.36 .2 -.46 .36C-.32 .28 -.24 .24 -.16 .2C-.16 .26 -.18 .36 -.22 .44C-.08 .36 .02 .22 .1 .1C.24 .1 .32 .02 .34 -.02Z')); cut(c, () => disc(c, .27, -.05, .02)); c.restore(); } } },
  scale: { w: .5, draw(c) { for (const [y, o] of [[1.02, 0], [.77, .25], [.52, 0], [.27, .25]]) for (const x of [o - .5, o, o + .5]) { c.lineWidth = .035; ring(c, x + .25, y - .02, .24); cut(c, () => disc(c, x + .25, y - .02, .205)); disc(c, x + .25, y - .1, .075); } } },
};

// 特殊釉面：先画一小块能无缝拼接的样子，再铺满
const glazes = {};
export function glaze(it) {
  if (!it.fx) return it.ink;
  if (glazes[it.id]) return glazes[it.id];
  const S = 256, k = document.createElement('canvas'); k.width = k.height = S;
  const c = k.getContext('2d'); let seed = [...it.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0) & 0xffffff, 7);
  const rnd = (a = 0, b = 1) => a + (seed = (seed * 48271 + 11) % 2147483647) / 2147483647 * (b - a);
  const tiled = f => { for (const x of [-S, 0, S]) for (const y of [-S, 0, S]) { c.save(); c.translate(x, y); f(); c.restore(); } };
  c.fillStyle = it.ink; c.fillRect(0, 0, S, S); c.fillStyle = c.strokeStyle = it.ink2;
  if (it.fx === 'speckle') for (let i = 0; i < 260; i++) { const x = rnd(0, S), y = rnd(0, S), r = rnd() ** 3 * 3.4 + .6; c.globalAlpha = rnd(.45, 1); tiled(() => disc(c, x, y, r)); }
  if (it.fx === 'flow') for (let i = 0; i < 230; i++) { const x = rnd(0, S), y = rnd(0, S), w = rnd(1, 5), h = rnd(30, 130); c.globalAlpha = rnd(.08, .4); tiled(() => { c.beginPath(); c.ellipse(x, y, w, h / 2, 0, 0, TAU); c.fill(); }); }
  if (it.fx === 'crackle') {
    const N = 6, P = Array.from({ length: N * N }, (_, i) => [(i % N + rnd(.12, .88)) * S / N, (Math.floor(i / N) + rnd(.12, .88)) * S / N]);
    const at = (i, j) => { const p = P[(j + N) % N * N + (i + N) % N]; return [p[0] + Math.floor(i / N) * S, p[1] + Math.floor(j / N) * S]; };
    c.globalAlpha = .75;
    for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) { const a = at(i, j); for (const b of [at(i + 1, j), at(i, j + 1), ...((i + j) % 2 ? [at(i + 1, j + 1)] : [])]) { c.lineWidth = (i * j + 9) % 3 ? 1 : 1.8; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); } }
  }
  return glazes[it.id] = c.createPattern(k, 'repeat');
}

let tile;
// 画一条花纹带。先画在透明的小画布上，花心镂空才不会挖穿底色。
export function band(ctx, id, ink, x, y, width, height, count) {
  const p = PATTERNS[id], n = Math.max(1, count), cw = width / n;
  tile ||= document.createElement('canvas');
  tile.width = Math.max(1, Math.ceil(cw)); tile.height = Math.max(1, Math.ceil(height));
  const c = tile.getContext('2d');
  c.setTransform(tile.width / p.w, 0, 0, tile.height, 0, 0);
  c.fillStyle = c.strokeStyle = ink;
  p.draw(c);
  for (let i = 0; i < n; i++) ctx.drawImage(tile, x + i * cw, y, cw + .5, height);
}

export function paintTo(canvas, { shape, strokes, base, metal }) {
  const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  c.fillStyle = metal ? '#000' : base; c.fillRect(0, 0, W, H);
  for (const s of strokes) {
    const it = byId[s.color], y = (1 - s.b) * H, h = (s.b - s.a) * H;
    // 金属贴图：绿色是粗糙度，蓝色是金属度
    const ink = metal ? (it.metal ? '#0050ff' : '#005000') : s.pattern ? it.ink : glaze(it);
    if (!s.pattern) { c.fillStyle = ink; c.fillRect(0, y, W, h); continue; }
    const r = shape.r[Math.round((s.a + s.b) / 2 * (shape.r.length - 1))];
    const n = Math.max(4, Math.round(TAU * r / ((s.b - s.a) * shape.h * PATTERNS[s.pattern].w)));
    band(c, s.pattern, ink, 0, y, W, h, n);
  }
}
