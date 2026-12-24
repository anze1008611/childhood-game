import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../game/rules.js';
import { ITEMS, byId } from '../game/catalog.js';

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
  const max = R.price({ shape: vase(), clay: 'purple', strokes }).total;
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
  const s = { ...R.newGame(), stage: 'sell', shape: vase() };
  const { state, total } = R.sell(s);
  assert.equal(state.money, total);
  assert.equal(state.stage, 'shape');
  assert.equal(state.strokes.length, 0);
  assert.equal(R.sell(state), null);
});

test('存档能原样读回，坏存档不会出错', () => {
  const s = { ...R.newGame(), money: 42, stage: 'paint', shape: vase(), strokes: [{ color: 'cobalt', pattern: 'lines', a: .1, b: .3 }] };
  assert.deepEqual(R.load(JSON.stringify(s)), s);
  for (const bad of [null, '', '{', '[]', '3', '{"money":-5}', '{"money":"x","shape":{"r":[1,2],"h":9}}',
    '{"shape":{"r":null}}', '{"owned":["假的"],"clay":"purple","stage":"??","strokes":[{"color":"gold","a":5}]}']) {
    const g = R.load(bad);
    valid(g.shape);
    assert.ok(g.money >= 0 && g.owned.includes(g.clay) && ['shape', 'paint', 'sell'].includes(g.stage));
    g.strokes.forEach(k => assert.ok(k.a >= 0 && k.b <= 1 && k.a < k.b));
  }
});
