// 经典器型：用几个控制点描出轮廓，[高度比例, 半径]
const N = 64, STEP = .088;
const raw = [
  ['cup', '茶杯', 1.2, [[0, .3], [.1, .32], [.38, .52], [1, .62]]],
  ['bowl', '大碗', .95, [[0, .42], [.08, .42], [.3, .74], [.6, .97], [1, 1.12]]],
  ['brush', '笔筒', 1.75, [[0, .5], [.5, .48], [1, .5]]],
  ['jar', '罐子', 1.6, [[0, .5], [.2, .74], [.5, .98], [.78, .82], [.9, .56], [1, .6]]],
  ['basin', '鱼缸', 1.5, [[0, .58], [.3, .9], [.65, 1.1], [.9, 1.0], [1, 1.1]]],
  ['gu', '花觚', 2.6, [[0, .74], [.25, .4], [.5, .48], [.72, .4], [1, .98]]],
  ['dan', '胆瓶', 2.7, [[0, .46], [.2, .84], [.4, .7], [.62, .34], [1, .25]]],
  ['yuhu', '玉壶春瓶', 2.6, [[0, .52], [.06, .48], [.3, .92], [.5, .72], [.75, .28], [.9, .32], [1, .54]]],
  ['mei', '梅瓶', 2.6, [[0, .42], [.25, .5], [.55, .76], [.75, .92], [.86, .68], [.95, .3], [1, .34]]],
  ['globe', '天球瓶', 2.7, [[0, .5], [.2, .96], [.4, 1.1], [.58, .78], [.68, .36], [1, .36]]],
  ['gourd', '葫芦瓶', 2.6, [[0, .5], [.25, .94], [.45, .6], [.54, .38], [.72, .62], [.88, .38], [.95, .22], [1, .25]]],
  ['phoenix', '凤尾尊', 2.8, [[0, .72], [.18, .45], [.44, .8], [.64, .6], [.77, .38], [1, .94]]],
];
function outline(pts) {
  const r = Array.from({ length: N }, (_, i) => {
    const t = i / (N - 1), k = Math.max(0, pts.findIndex(p => p[0] >= t) - 1), [a, u] = pts[k], [b, v] = pts[k + 1], s = (t - a) / (b - a);
    return u + (v - u) * s * s * (3 - 2 * s);
  });
  for (let n = 0; n < 3; n++) for (let i = 1; i < N - 1; i++) r[i] = (r[i - 1] + 2 * r[i] + r[i + 1]) / 4;
  for (let i = 1; i < N; i++) r[i] = Math.min(r[i - 1] + STEP, Math.max(r[i - 1] - STEP, r[i]));
  return r;
}
export const FORMS = raw.map(([id, name, h, pts]) => ({ id, name, shape: { r: outline(pts), h } }));
export const formById = Object.fromEntries(FORMS.map(f => [f.id, f]));

// 像不像，0–1。只比样子，大小不同也算
export function likeness(a, b) {
  let d = 0, sum = 0;
  for (let i = 0; i < N; i++) { d += Math.abs(a.r[i] / a.h - b.r[i] / b.h); sum += b.r[i] / b.h; }
  return Math.max(0, 1 - 1.15 * d / sum);
}
export const KNOWN = .86;
export function recognize(shape) {
  let best = null;
  for (const f of FORMS) { const score = likeness(shape, f.shape); if (!best || score > best.score) best = { form: f, score }; }
  return best.score >= KNOWN ? best : null;
}
