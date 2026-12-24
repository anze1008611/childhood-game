import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../game/rules.js';
import { ITEMS, byId } from '../game/catalog.js';
import { FORMS, recognize, likeness } from '../game/forms.js';
import * as P from '../game/progress.js';
import * as A from '../game/auction.js';
const dice = (seed = 5) => () => (seed = seed * 16807 % 2147483647) / 2147483647;

const valid = s => {
  assert.equal(s.r.length, R.RINGS);
  assert.ok(s.h >= R.H_MIN && s.h <= R.H_MAX, `高 ${s.h}`);
  s.r.forEach((r, i) => {
    assert.ok(r >= R.R_MIN - 1e-9 && r <= R.R_MAX + 1e-9, `第 ${i} 圈 ${r}`);
    if (i) assert.ok(Math.abs(r - s.r[i - 1]) <= R.STEP_MAX + 1e-9, `第 ${i} 圈有尖刺`);
  });
};

test('向外拖变粗，向内拖变细，离得远的地方不动', () => {
  const a = R.newLump(), wide = R.pull(a, { t: .5, dr: .2, dh: 0 }), thin = R.pull(a, { t: .5, dr: -.2, dh: 0 });
  const m = R.RINGS >> 1;
  assert.ok(wide.r[m] > a.r[m] + .1);
  assert.ok(thin.r[m] < a.r[m] - .1);
  assert.ok(Math.abs(wide.r[0] - a.r[0]) < .01);
  valid(wide); valid(thin);
});

test('上下拖改变高度，手指下的泥跟着手指走', () => {
  const a = R.newLump(), y = a.h * .8;
  const b = R.pull(a, { t: .8, dr: 0, dh: .3 });
  assert.ok(Math.abs(b.h * .8 - (y + .3)) < 1e-9);
});

test('猛拉乱划也不越界、不出尖刺', () => {
  let s = R.newLump(), seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 3000; i++) {
    s = R.pull(s, { t: rnd() * 1.6 - .3, dr: rnd() * 4 - 2, dh: rnd() * 4 - 2 });
    valid(s);
  }
  valid(R.pull(s, { t: NaN, dr: NaN, dh: Infinity }));
});

test('配乐每段都是整整 16 拍，只用五声音阶', async () => {
  const { PHRASES } = await import('../game/music.js');
  for (const p of PHRASES) { assert.equal(p.reduce((s, n) => s + n[1], 0), 16); p.forEach(([m]) => assert.ok([2, 4, 6, 9, 11].includes(m % 12))); }
});

test('主要横着划时，不会顺带改变高度', () => {
  const [x, y] = R.steady(10, 2);
  assert.equal(x, 10); assert.equal(y, 0);
  assert.deepEqual(R.steady(1, -9), [0, -9]);
  assert.deepEqual(R.steady(5, 5), [5, 5]);
});

test('后涂的颜色盖住先涂的，完全盖掉的不再算材料', () => {
  let p = [];
  p = R.addStroke(p, { color: 'cobalt', pattern: null, a: .2, b: .4 });
  p = R.addStroke(p, { color: 'ochre', pattern: null, a: 0, b: 1 });
  const seen = R.visible(p);
  assert.equal(seen.colors.cobalt, undefined);
  assert.equal(seen.colors.ochre, 1);
  assert.equal(p.length, 1);
  p = R.addStroke(p, { color: 'cobalt', pattern: 'lines', a: .4, b: .6 });
  assert.ok(R.visible(p).patterns.lines > .15);
  assert.equal(p.length, 2);
});

const clay = 'plain';
const vase = () => {
  let s = R.newLump();
  s = R.pull(s, { t: .5, dr: 0, dh: .7 });
  for (let i = 0; i < 4; i++) { s = R.pull(s, { t: .35, dr: .1, dh: 0 }); s = R.pull(s, { t: .8, dr: -.08, dh: 0 }); }
  return s;
};

test('什么都不做也有保底价；有造型、有装饰的更贵；明细加起来等于总价', () => {
  const lump = R.price({ shape: R.newLump(), strokes: [], clay });
  assert.equal(lump.total, R.PRICE_MIN);
  const shaped = R.price({ shape: vase(), strokes: [], clay });
  assert.ok(shaped.total > lump.total);
  const painted = R.price({ shape: vase(), clay, strokes: [{ color: 'cobalt', pattern: null, a: 0, b: .5 }, { color: 'moon', pattern: 'lines', a: .6, b: .8 }] });
  assert.ok(painted.total > shaped.total);
  assert.equal(painted.parts.reduce((s, p) => s + p.value, 0), painted.total);
});

test('越贵的材料卖得越贵', () => {
  const at = color => R.price({ shape: vase(), clay, strokes: [{ color, pattern: null, a: 0, b: 1 }] }).total;
  assert.ok(at('gold') > at('celadon') && at('celadon') > at('cobalt'));
});

test('做两三件普通作品就能买第一样新东西，单件不会一步登天', () => {
  const first = Math.min(...ITEMS.filter(i => i.cost).map(i => i.cost));
  const one = R.price({ shape: vase(), clay, strokes: [{ color: 'cobalt', pattern: null, a: 0, b: .4 }, { color: 'moon', pattern: 'lines', a: .6, b: .8 }] }).total;
  assert.ok(one * 3 >= first && one < first, `一件 ${one}，第一样 ${first}`);
  const strokes = ITEMS.filter(i => i.kind !== 'clay').map((it, i, l) => ({ color: it.kind === 'color' ? it.id : 'gold', pattern: it.kind === 'pattern' ? it.id : null, a: i / l.length, b: (i + 1) / l.length }));
  const max = R.price({ shape: vase(), clay: 'jade', strokes }).total;
  assert.ok(max <= Math.max(...ITEMS.map(i => i.cost)), `最高 ${max}`);
});

test('钱不够不能买，买过不能再买，钱不会变负', () => {
  const s = R.newGame();
  assert.equal(R.buy(s, 'celadon'), null);
  const rich = { ...s, money: 100 }, after = R.buy(rich, 'celadon');
  assert.equal(after.money, 100 - byId.celadon.cost);
  assert.ok(after.owned.includes('celadon'));
  assert.equal(R.buy(after, 'celadon'), null);
  assert.equal(R.buy(rich, '不存在'), null);
});

test('只有上完色才能卖，卖一次只得一次钱', () => {
  const s = { ...R.newGame(), stage: 'sell', shape: vase() }, n = R.sell(s, 50);
  assert.equal(n.money, 50); assert.equal(n.fame, 50); assert.equal(n.stage, 'shape'); assert.equal(n.strokes.length, 0); assert.equal(n.orders.length, 3);
  assert.equal(R.sell(n, 50), null); assert.equal(R.sell(s, NaN), null); assert.equal(R.sell(s, -3), null);
});

test('收藏：上架后换新泥，不给钱；从架上卖掉给钱且只给一次；架子有上限', () => {
  const s = { ...R.newGame(), stage: 'sell', shape: vase(), strokes: [{ color: 'cobalt', pattern: null, a: 0, b: 1 }] };
  const k = R.keep(s);
  assert.equal(k.money, 0); assert.equal(k.stage, 'shape'); assert.deepEqual(k.shelf[0].shape, s.shape);
  assert.equal(R.keep(k), null);
  const sold = R.sellKept(k, k.shelf[0].id, 60);
  assert.equal(sold.money, 60); assert.equal(sold.shelf.length, 0);
  assert.equal(R.sellKept(sold, k.shelf[0].id, 60), null);
  let f = s; for (let i = 0; i < R.SHELF_MAX; i++) f = { ...R.keep(f), stage: 'sell' };
  assert.equal(new Set(f.shelf.map(p => p.id)).size, R.SHELF_MAX); assert.equal(R.keep(f), null);
  assert.ok(R.pack(f).length < 100000);
});

test('经典器型都做得出来，彼此分得清，一团生泥不算', () => {
  for (const f of FORMS) { valid(f.shape); assert.equal(recognize(f.shape).form.id, f.id); }
  for (const a of FORMS) for (const b of FORMS) if (a !== b) assert.ok(likeness(a.shape, b.shape) < .86, `${a.name} 和 ${b.name} 太像`);
  assert.equal(recognize(R.newLump()), null);
  const f = R.fire({ ...R.newGame(), shape: FORMS[8].shape });
  assert.ok(f.found && f.state.forms.mei > .99 && f.state.stage === 'paint');
  assert.equal(R.fire({ ...f.state, stage: 'shape' }).found, false);
});

test('拍卖：一定会落槌，成交价在合理范围，吆喝得好更高', () => {
  for (const base of [10, 51, 900]) for (let k = 1; k < 200; k++) {
    const rnd = dice(k * 77 + base); let a = A.openAuction(base, rnd), n = 0, prev = 0;
    if (k % 2) for (let i = 0; i < 5; i++) a = A.shout(a, .5) || a;
    for (let b; (b = A.bid(a, rnd)); a = b) { assert.ok(b.price > prev || base < 20); assert.notEqual(b.leader, a.leader); prev = b.price; assert.ok(++n < 60); }
    assert.ok(a.price >= Math.floor(base * .93) && a.price <= base * 1.55 + 4, `${base} → ${a.price}`);
    if (k % 2 && base > 20) assert.ok(a.price > base * 1.25);
  }
  assert.equal(A.shout({ ...A.openAuction(50), calls: 0 }, .5), null);
  assert.equal(A.shout(A.openAuction(50), .1).hits, 0);
});

test('订单：越像星越多，缺了颜色花纹扣星，太不像不收', () => {
  const o = { id: 1, guest: '画师', form: 'mei', color: 'cobalt', pattern: 'lines', pay: 100 };
  const strokes = [{ color: 'cobalt', pattern: null, a: 0, b: .3 }, { color: 'ochre', pattern: 'lines', a: .5, b: .8 }];
  const s = { ...R.newGame(), sold: 1, stage: 'sell', shape: FORMS[8].shape, strokes, orders: [o], orderNo: 1, active: 1 };
  assert.equal(R.review(s).stars, 3);
  const d = R.deliver(s); assert.equal(d.pay, 180); assert.equal(d.state.money, 180); assert.equal(d.state.active, null);
  assert.equal(d.state.orders.length, 3); assert.ok(!d.state.orders.some(q => q.id === 1)); assert.equal(R.deliver(d.state), null);
  assert.equal(R.review({ ...s, strokes: strokes.slice(0, 1) }).stars, 2);
  assert.equal(R.deliver({ ...s, shape: R.newLump() }), null);
  const t = R.takeOrder(d.state, d.state.orders[0].id); assert.equal(t.guide, t.orders[0].form);
  assert.equal(R.dropOrder(t, t.active).active, null);
});

test('成就和升级只领一次；合行情更值钱', () => {
  const s0 = R.newGame(), s1 = R.sell({ ...s0, stage: 'sell' }, 130), a = P.award(s0, s1);
  assert.deepEqual(a.news.map(n => n.title), ['开张大吉', '升为帮工']); assert.equal(a.state.money, 130 + 20 + 60);
  assert.equal(P.award(a.state, a.state).news.length, 0);
  const pot = { shape: vase(), clay, strokes: [{ color: 'cobalt', pattern: null, a: 0, b: .5 }] };
  assert.ok(R.price({ ...pot, trend: { ids: ['cobalt', 'lines'] } }).total > R.price(pot).total);
});

test('材料够玩很久，但不会一直买不起', () => {
  let s = R.newGame(), pots = 0, wait = 0, worst = 0;
  const left = () => ITEMS.filter(i => !s.owned.includes(i.id)).sort((a, b) => a.cost - b.cost);
  while (left().length) { // 每件都用手上最好的材料，攒够就买最便宜的
    const best = (k, n) => ITEMS.filter(i => i.kind === k && s.owned.includes(i.id)).sort((a, b) => b.cost - a.cost).slice(0, n).map(i => i.id);
    const c = best('color', 2), p = best('pattern', 1);
    const total = Math.round(R.price({ shape: vase(), clay: best('clay', 1)[0], strokes: [{ color: c[0], pattern: null, a: 0, b: .4 }, { color: c[1], pattern: p[0], a: .5, b: .8 }] }).total * 1.12 * (1 + P.rankBoost(s.fame)));
    s = P.award(s, R.sell({ ...s, stage: 'sell' }, total)).state;
    pots++; wait++;
    while (left()[0] && s.money >= left()[0].cost) { s = R.buy(s, left()[0].id); worst = Math.max(worst, wait); wait = 0; }
  }
  console.log(`共 ${ITEMS.length} 种，做 ${pots} 件买齐，名号 ${P.RANKS[P.rankOf(s.fame)].name}，最久隔 ${worst} 件买一样`);
  assert.ok(ITEMS.length >= 50 && pots >= 40 && pots <= 150 && worst <= 5);
});

test('存档能原样读回，坏存档不会出错', () => {
  const s = { ...R.newGame(), money: 42, stage: 'paint', shape: vase(), strokes: [{ color: 'cobalt', pattern: 'lines', a: .1, b: .3 }] };
  assert.deepEqual(R.load(JSON.stringify(s)), s);
  s.orders = R.load({ sold: 1 }).orders; s.orderNo = 3; s.sold = 1; s.active = 2; s.forms = { mei: .9 }; s.deeds = ['open'];
  assert.deepEqual(R.load(R.pack(s)), JSON.parse(R.pack(s)));
  const old = R.load('{"v":1,"money":52,"sold":1}'); assert.equal(old.money, 52); assert.equal(old.orders.length, 3);
  assert.equal(R.load(R.pack({ ...s, shelf: [{ id: 1, clay: 'plain', shape: vase(), strokes: s.strokes }] })).shelf.length, 1);
  assert.equal(R.load({ ...s, shelf: [null, 3, { id: 1 }, { id: 'x', clay: 'gold', shape: vase() }] }).shelf.length, 0);
  assert.deepEqual(R.load('{"money":5}').shelf, [], '没有收藏架的旧存档');
  for (const bad of [null, '', '{', '[]', '3', '{"money":-5}', '{"money":"x","shape":{"r":[1,2],"h":9}}',
    '{"shape":{"r":null}}', '{"sold":2,"orders":[{"id":1}],"trend":{"ids":[1,2]},"forms":{"x":1},"deeds":[4],"stats":5,"active":9}', '{"owned":["假的"],"clay":"purple","stage":"??","strokes":[{"color":"gold","a":5}]}']) {
    const g = R.load(bad);
    valid(g.shape);
    assert.ok(g.money >= 0 && g.owned.includes(g.clay) && ['shape', 'paint', 'sell'].includes(g.stage));
    g.strokes.forEach(k => assert.ok(k.a >= 0 && k.b <= 1 && k.a < k.b));
  }
});
