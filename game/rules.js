// 游戏规则：只算数，不碰画面。
import { ITEMS, byId } from './catalog.js';

export const RINGS = 64;
export const R_MIN = .16, R_MAX = 1.15, H_MIN = .7, H_MAX = 3, STEP_MAX = .09;
export const PRICE_MIN = 10;
const REACH = .3; // 手指影响的上下范围
const ROWS = 200;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, d = 0) => Number.isFinite(v) ? v : d;

export function newLump() {
  const r = Array.from({ length: RINGS }, (_, i) => {
    const t = i / (RINGS - 1);
    return .72 - .1 * t - .07 * Math.max(0, (t - .88) / .12) ** 2;
  });
  return { r, h: 1.15 };
}

// 一次细小的手指移动。t：手指按住的高度（0 底，1 顶）；dr：向外为正；dh：向上为正。
export function pull(shape, { t, dr, dh }) {
  t = clamp(num(t, .5), 0, 1);
  dr = clamp(num(dr), -.25, .25);
  dh = clamp(num(dh), -.6, .6);
  // 整体伸缩，让手指捏住的那一点正好跟着手指；太靠近底部时按比例放缓
  const h = clamp(shape.h + dh / Math.max(t, .35), H_MIN, H_MAX);
  const r = shape.r.slice();
  if (dr) {
    for (let i = 0; i < RINGS; i++) {
      const d = (i / (RINGS - 1) - t) * h / REACH;
      if (Math.abs(d) < 2.6) r[i] += dr * Math.exp(-d * d);
    }
    // 从手指处向两边放松，既保留手指处的变化，又不留尖刺
    for (let i = 0; i < RINGS; i++) r[i] = clamp(r[i], R_MIN, R_MAX);
    const c = Math.round(t * (RINGS - 1));
    for (let i = c + 1; i < RINGS; i++) r[i] = clamp(r[i], r[i - 1] - STEP_MAX, r[i - 1] + STEP_MAX);
    for (let i = c - 1; i >= 0; i--) r[i] = clamp(r[i], r[i + 1] - STEP_MAX, r[i + 1] + STEP_MAX);
  }
  return { r, h };
}

// 泥的钝感：手指移动 1，泥只动这么多。数字越小越钝。
export const FEEL = { side: .5, up: .6 };

// 手指很难划得笔直：明显偏横或偏竖时，只留主方向。
export function steady(dx, dy) {
  const x = Math.abs(dx), y = Math.abs(dy);
  return x > y * 1.8 ? [dx, 0] : y > x * 1.8 ? [0, dy] : [dx, dy];
}

const cover = strokes => {
  const base = Array(ROWS).fill(-1), top = Array(ROWS).fill(-1);
  strokes.forEach((s, k) => {
    for (let i = 0; i < ROWS; i++) {
      const m = (i + .5) / ROWS;
      if (m < s.a || m > s.b) continue;
      if (s.pattern) top[i] = k; else { base[i] = k; top[i] = -1; }
    }
  });
  return { base, top };
};

export function addStroke(strokes, s) {
  const next = [...strokes, s], { base, top } = cover(next);
  const alive = new Set([...base, ...top, next.length - 1]);
  return next.filter((_, k) => alive.has(k));
}

// 每种颜色、花纹还露在外面的比例
export function visible(strokes) {
  const { base, top } = cover(strokes), colors = {}, patterns = {};
  let covered = 0;
  for (let i = 0; i < ROWS; i++) {
    if (base[i] >= 0 || top[i] >= 0) covered++;
    if (base[i] >= 0) { const c = strokes[base[i]].color; colors[c] = (colors[c] || 0) + 1 / ROWS; }
    if (top[i] >= 0) {
      const { color: c, pattern: p } = strokes[top[i]];
      colors[c] = (colors[c] || 0) + .4 / ROWS;
      patterns[p] = (patterns[p] || 0) + 1 / ROWS;
    }
  }
  for (const o of [colors, patterns]) for (const k in o) o[k] = Math.min(1, Math.round(o[k] * 1e6) / 1e6);
  return { colors, patterns, covered: covered / ROWS };
}

// 造型 0–1：看轮廓起伏了多少、转了几次弯
export function shapeScore({ r, h }) {
  let turns = 0, dir = 0, far = r[0], sweep = 0;
  for (const v of r) {
    if (dir >= 0 && v > far || dir <= 0 && v < far) { if (!dir && Math.abs(v - far) > .08) dir = Math.sign(v - far); if (dir) { sweep += Math.abs(v - far); far = v; } }
    else if (Math.abs(v - far) > .08) { turns++; dir = -dir; sweep += Math.abs(v - far); far = v; }
  }
  if (!turns && sweep < .25) sweep = 0;
  return clamp(.5 * Math.min(1, sweep / 1.4) + .3 * Math.min(1, turns / 3) + .2 * clamp((h - 1.3) / 1.2, 0, 1), 0, 1);
}

export function price({ shape, strokes, clay }) {
  const seen = visible(strokes);
  const colors = Object.keys(seen.colors).filter(k => seen.colors[k] >= .02);
  const patterns = Object.keys(seen.patterns).filter(k => seen.patterns[k] >= .02);
  const form = Math.round(40 * shapeScore(shape));
  const decor = Math.round(12 * seen.covered + 3 * Math.min(4, colors.length) + 4 * Math.min(4, patterns.length));
  const stuff = Math.round([clay, ...colors, ...patterns].reduce((s, id) => s + byId[id].cost, 0) * .14);
  const parts = [{ name: '造型', value: form }, { name: '装饰', value: decor }, { name: '材料', value: stuff }];
  const sum = form + decor + stuff;
  if (sum < PRICE_MIN) parts.push({ name: '保底', value: PRICE_MIN - sum });
  return { parts, total: Math.max(PRICE_MIN, sum) };
}

export const newGame = () => ({
  v: 1, at: 0, money: 0, sold: 0, owned: ITEMS.filter(i => !i.cost).map(i => i.id),
  clay: 'plain', stage: 'shape', shape: newLump(), strokes: [],
});

export function buy(state, id) {
  const it = byId[id];
  if (!it || state.owned.includes(id) || state.money < it.cost) return null;
  return { ...state, money: state.money - it.cost, owned: [...state.owned, id] };
}

export function sell(state) {
  if (state.stage !== 'sell') return null;
  const { total } = price(state);
  return { total, state: { ...state, money: state.money + total, sold: state.sold + 1, stage: 'shape', shape: newLump(), strokes: [] } };
}

// 读存档：每一项单独检查，坏的用默认值
export function load(raw) {
  const g = newGame();
  let s;
  try { s = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return g; }
  if (!s || typeof s !== 'object') return g;
  const count = v => Number.isSafeInteger(v) && v >= 0 ? v : 0;
  g.money = count(s.money); g.sold = count(s.sold); g.at = count(s.at);
  if (Array.isArray(s.owned)) g.owned = [...new Set([...g.owned, ...s.owned.filter(id => typeof id === 'string' && Object.hasOwn(byId, id))])];
  const has = (id, kind) => g.owned.includes(id) && byId[id].kind === kind;
  if (has(s.clay, 'clay')) g.clay = s.clay;
  const sh = s.shape;
  if (Array.isArray(sh?.r) && sh.r.length === RINGS && sh.r.every((v, i) => v >= R_MIN && v <= R_MAX && (!i || Math.abs(v - sh.r[i - 1]) <= STEP_MAX + 1e-9)) && sh.h >= H_MIN && sh.h <= H_MAX) {
    g.shape = { r: sh.r.slice(), h: sh.h };
    if (['shape', 'paint', 'sell'].includes(s.stage)) g.stage = s.stage;
    if (g.stage !== 'shape' && Array.isArray(s.strokes)) g.strokes = s.strokes
      .filter(k => k && has(k.color, 'color') && (k.pattern === null || has(k.pattern, 'pattern')) && k.a >= 0 && k.b <= 1 && k.a < k.b)
      .map(({ color, pattern, a, b }) => ({ color, pattern, a, b }));
  }
  return g;
}
