// 游戏规则：只算数，不碰画面。
import { ITEMS, byId } from './catalog.js';
import { formById, recognize } from './forms.js';
import { newTrend, fillOrders, judge, TREND_BONUS, TREND_LASTS } from './progress.js';

export const RINGS = 64;
export const R_MIN = .16, R_MAX = 1.15, H_MIN = .7, H_MAX = 3, STEP_MAX = .09;
export const PRICE_MIN = 10;
const REACH = .3; // 手指影响的上下范围
const ROWS = 200;
export const SHELF_MAX = 60;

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

// trend：买家眼下喜欢的材料，用上了能多卖
export function price({ shape, strokes, clay, trend }) {
  const seen = visible(strokes);
  const colors = Object.keys(seen.colors).filter(k => seen.colors[k] >= .02);
  const patterns = Object.keys(seen.patterns).filter(k => seen.patterns[k] >= .02);
  const form = Math.round(40 * shapeScore(shape));
  const decor = Math.round(12 * seen.covered + 3 * Math.min(4, colors.length) + 4 * Math.min(4, patterns.length));
  // 只算最贵的几样，堆满所有颜色并不会更值钱
  const best = (ids, n) => ids.map(id => byId[id].cost).sort((a, b) => b - a).slice(0, n).reduce((a, b) => a + b, 0);
  const stuff = Math.round((byId[clay].cost + best(colors, 4) + best(patterns, 3)) * .11);
  const parts = [{ name: '造型', value: form }, { name: '装饰', value: decor }, { name: '材料', value: stuff }];
  const sum = form + decor + stuff, known = recognize(shape);
  if (known) parts.push({ name: known.form.name, value: Math.max(5, Math.round(sum * .25)) });
  const liked = (trend?.ids || []).filter(id => seen.colors[id] >= .05 || seen.patterns[id] >= .05).length;
  if (liked) parts.push({ name: '合行情', value: Math.max(2, Math.round(sum * TREND_BONUS * liked)) });
  const all = parts.reduce((a, p) => a + p.value, 0);
  if (all < PRICE_MIN) parts.push({ name: '保底', value: PRICE_MIN - all });
  return { parts, total: Math.max(PRICE_MIN, all) };
}

export function newGame() {
  const owned = ITEMS.filter(i => !i.cost).map(i => i.id);
  return {
    v: 2, at: 0, money: 0, sold: 0, fame: 0, owned,
    clay: 'plain', stage: 'shape', shape: newLump(), strokes: [], shelf: [],
    trend: { ids: ['cobalt', 'lines'], left: TREND_LASTS }, orders: [], orderNo: 0, active: null, guide: null,
    forms: {}, deeds: [], stats: { orders: 0, stars: 0, shout: 0, best: 0 },
  };
}

export function buy(state, id) {
  const it = byId[id];
  if (!it || state.owned.includes(id) || state.money < it.cost) return null;
  return { ...state, money: state.money - it.cost, owned: [...state.owned, id] };
}

const fresh = state => ({ ...state, stage: 'shape', shape: newLump(), strokes: [], guide: state.orders.find(o => o.id === state.active)?.form ?? null });

// 进窑：认出经典器型就记进图鉴。found 是第一次做出的器型
export function fire(state) {
  const hit = recognize(state.shape), next = { ...state, stage: 'paint', strokes: [] };
  if (!hit) return { state: next, hit: null, found: false };
  const { id } = hit.form, old = state.forms[id] || 0;
  return { state: { ...next, forms: { ...state.forms, [id]: Math.max(old, hit.score) } }, hit, found: !old };
}

// 卖出后的公共结算：得钱、长名气、行情往前走、补订单
function earn(state, total, rnd) {
  const left = state.trend.left - 1;
  return fillOrders({
    ...state, money: state.money + total, fame: state.fame + total, sold: state.sold + 1,
    trend: left > 0 ? { ...state.trend, left } : newTrend(state.owned, rnd),
  }, rnd);
}
// 落槌成交。total 是拍卖得出的价钱
export function sell(state, total, hits = 0, rnd = Math.random) {
  if (state.stage !== 'sell' || !(Number.isSafeInteger(total) && total > 0)) return null;
  const stats = { ...state.stats, best: Math.max(state.stats.best, total), shout: state.stats.shout + (hits >= 3 ? 1 : 0) };
  return earn(fresh({ ...state, stats }), total, rnd);
}
export function deliver(state, rnd = Math.random) {
  const order = state.orders.find(o => o.id === state.active);
  if (state.stage !== 'sell' || !order) return null;
  const r = judge(order, state, visible(state.strokes));
  if (!r.stars) return null;
  const stats = { ...state.stats, orders: state.stats.orders + 1, stars: state.stats.stars + (r.stars === 3 ? 1 : 0) };
  return { ...r, state: earn(fresh({ ...state, stats, active: null, orders: state.orders.filter(o => o !== order) }), r.pay, rnd) };
}
export const review = state => { const o = state.orders.find(o => o.id === state.active); return o ? { order: o, ...judge(o, state, visible(state.strokes)) } : null; };
export const takeOrder = (state, id) => { const o = state.orders.find(o => o.id === id); return o ? { ...state, active: state.active === id ? null : id, guide: state.active === id ? null : o.form } : null; };
export const dropOrder = (state, id, rnd = Math.random) => fillOrders({ ...state, active: state.active === id ? null : state.active, guide: state.active === id ? null : state.guide, orders: state.orders.filter(o => o.id !== id) }, rnd);

// 收藏：把做好的作品摆上架子，工作台换一团新泥
export function keep(state) {
  if (state.stage !== 'sell' || state.shelf.length >= SHELF_MAX) return null;
  const id = Math.max(0, ...state.shelf.map(p => p.id)) + 1;
  return { ...fresh(state), shelf: [...state.shelf, { id, clay: state.clay, shape: state.shape, strokes: state.strokes }] };
}
export function sellKept(state, id, total, hits = 0, rnd = Math.random) {
  const pot = state.shelf.find(p => p.id === id);
  if (!pot || !(Number.isSafeInteger(total) && total > 0)) return null;
  const stats = { ...state.stats, best: Math.max(state.stats.best, total), shout: state.stats.shout + (hits >= 3 ? 1 : 0) };
  return earn({ ...state, stats, shelf: state.shelf.filter(p => p !== pot) }, total, rnd);
}

// 存档里的小数只留四位，省地方
export const pack = state => JSON.stringify(state, (k, v) => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);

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
  const readShape = sh => Array.isArray(sh?.r) && sh.r.length === RINGS
    && sh.r.every((v, i) => v >= R_MIN && v <= R_MAX && (!i || Math.abs(v - sh.r[i - 1]) <= STEP_MAX + 2e-4)) && sh.h >= H_MIN && sh.h <= H_MAX
    ? { r: sh.r.slice(), h: sh.h } : null;
  const readStrokes = l => !Array.isArray(l) ? [] : l
    .filter(k => k && has(k.color, 'color') && (k.pattern === null || has(k.pattern, 'pattern')) && k.a >= 0 && k.b <= 1 && k.a < k.b)
    .map(({ color, pattern, a, b }) => ({ color, pattern, a, b }));
  const shape = readShape(s.shape);
  if (shape) {
    g.shape = shape;
    if (['shape', 'paint', 'sell'].includes(s.stage)) g.stage = s.stage;
    if (g.stage !== 'shape') g.strokes = readStrokes(s.strokes);
  }
  if (Array.isArray(s.shelf)) for (const p of s.shelf.slice(0, SHELF_MAX)) {
    const sh = readShape(p?.shape);
    if (sh && count(p.id) && has(p.clay, 'clay') && !g.shelf.some(q => q.id === p.id)) g.shelf.push({ id: p.id, clay: p.clay, shape: sh, strokes: readStrokes(p.strokes) });
  }
  // 旧存档没有名气，用卖过的件数估一个
  g.fame = 'fame' in s ? count(s.fame) : g.sold * 40;
  if (s.trend && Array.isArray(s.trend.ids) && s.trend.ids.length === 2 && has(s.trend.ids[0], 'color') && has(s.trend.ids[1], 'pattern') && s.trend.left >= 1 && s.trend.left <= TREND_LASTS) g.trend = { ids: [...s.trend.ids], left: count(s.trend.left) || 1 };
  g.orderNo = count(s.orderNo);
  if (Array.isArray(s.orders)) for (const o of s.orders.slice(0, 3)) {
    if (o && count(o.id) && count(o.pay) && typeof o.guest === 'string' && Object.hasOwn(formById, o.form) && has(o.color, 'color') && (o.pattern === null || has(o.pattern, 'pattern')) && !g.orders.some(q => q.id === o.id || q.form === o.form))
      g.orders.push({ id: o.id, guest: o.guest.slice(0, 12), form: o.form, color: o.color, pattern: o.pattern, pay: o.pay });
  }
  if (g.orders.some(o => o.id === s.active)) g.active = s.active;
  if (typeof s.guide === 'string' && Object.hasOwn(formById, s.guide)) g.guide = s.guide;
  if (s.forms && typeof s.forms === 'object') for (const id in s.forms) if (Object.hasOwn(formById, id) && s.forms[id] > 0 && s.forms[id] <= 1) g.forms[id] = s.forms[id];
  if (Array.isArray(s.deeds)) g.deeds = [...new Set(s.deeds.filter(d => typeof d === 'string'))].slice(0, 100);
  for (const k in g.stats) g.stats[k] = count(s.stats?.[k]);
  // 已经卖过东西的才有订单；第一件先自由做
  return g.sold ? fillOrders(g) : g;
}
