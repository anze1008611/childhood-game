// 把涂色记录画成贴图。花纹在“格子”里画：高 1，宽 w，按瓶身周长铺满一圈。
import { byId } from './catalog.js';

const TAU = Math.PI * 2;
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
};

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
    const ink = metal ? (it.metal ? '#0050ff' : '#005000') : it.ink;
    if (!s.pattern) { c.fillStyle = ink; c.fillRect(0, y, W, h); continue; }
    const r = shape.r[Math.round((s.a + s.b) / 2 * (shape.r.length - 1))];
    const n = Math.max(4, Math.round(TAU * r / ((s.b - s.a) * shape.h * PATTERNS[s.pattern].w)));
    band(c, s.pattern, ink, 0, y, W, h, n);
  }
}
