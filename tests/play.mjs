// 模拟手机，用触摸走完一整圈。分三段，可以同时跑。用法：node tests/play.mjs 1|2|3 [截图目录]
import http from 'node:http';
import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const root = path.resolve(process.env.GAME || path.join(import.meta.dirname, '../game')), part = process.argv[2] || '1', shots = process.argv[3];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const server = http.createServer(async (q, r) => {
  const f = path.join(root, q.url === '/' ? 'index.html' : path.normalize(q.url.split('?')[0]));
  try { const b = await readFile(f); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }).end(b); } catch { r.writeHead(404).end(); }
}).listen(0);
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext(devices['Pixel 7']), page = await ctx.newPage(), errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => m.type() === 'error' && !/favicon/.test(m.location().url) && errors.push(m.text()));
const cdp = await ctx.newCDPSession(page);
if (shots) await mkdir(shots, { recursive: true });
const shot = async n => { if (shots) await page.screenshot({ path: `${shots}/${n}.png` }); };
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('pottery-save')));
const press = name => page.getByRole('button', { name }).tap();
const touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
async function drag(x0, y0, x1, y1, n = 14) {
  await touch('touchStart', [x0, y0]);
  for (let i = 1; i <= n; i++) await touch('touchMove', [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
  await touch('touchEnd');
}
const stage = async s => { for (let i = 0; i < 100; i++) { if ((await saved())?.stage === s && !await page.evaluate(() => document.getElementById('panel').inert)) return; await page.waitForTimeout(100); } assert.fail('没有到达 ' + s); };

let s;
await page.goto(url); await page.waitForTimeout(1200);
if (part === '1') {
await shot('1-lump');
const box = await page.locator('#scene').boundingBox(), cx = box.x + box.width / 2, at = f => box.y + box.height * f;

await drag(cx + 20, at(.66), cx + 20, at(.36)); await page.waitForTimeout(200);
s = await saved(); assert.ok(s.shape.h > 1.7, '向上拖应变高：' + s.shape.h);
const before = Math.max(...s.shape.r);
await drag(cx + 60, at(.66), cx + 110, at(.66)); s = await saved();
assert.ok(Math.max(...s.shape.r) > before + .1, '向外拖应变粗');
await drag(cx - 55, at(.42), cx - 15, at(.42)); s = await saved();
assert.ok(Math.min(...s.shape.r) < .5, '向内拖应变细');
await page.waitForTimeout(500); await shot('2-shaped');

const h = s.shape.h; // 第二根手指不应让泥跳变
await touch('touchStart', [cx + 30, at(.5)]); await touch('touchStart', [cx + 30, at(.5)], [cx - 100, at(.2)]);
await touch('touchMove', [cx + 30, at(.5)], [cx - 20, at(.8)]); await touch('touchEnd');
assert.equal((await saved()).shape.h, h);
await drag(cx + 40, at(.5), cx + 90, at(.5)); assert.notDeepEqual((await saved()).shape, s.shape);
await press('撤销'); assert.deepEqual((await saved()).shape, s.shape);

await touch('touchStart', [cx + 40, at(.5)]); await touch('touchMove', [cx + 41, at(.5)]); // 手指还按着泥就点烧制
await page.evaluate(() => [...document.querySelectorAll('.main')][0].click()); await touch('touchMove', [cx + 80, at(.4)]); await touch('touchEnd');
await page.waitForTimeout(1900);
assert.equal(await page.locator('[aria-current]').textContent(), '烧制'); await shot('3-kiln');
await page.reload(); await page.waitForTimeout(1200); // 烧到一半关掉
s = await saved(); assert.equal(s.stage, 'paint'); await stage('paint'); await shot('4-fired');

const b2 = await page.locator('#scene').boundingBox(), on = f => b2.y + b2.height * f;
const spot = async f => { await touch('touchStart', [cx, on(f)]); await touch('touchEnd'); };
await press('赭石'); await drag(cx, on(.7), cx, on(.8)); 
await press('钴蓝'); await press('弦纹'); await spot(.52);
s = await saved(); assert.equal(s.strokes.length, 2); assert.equal(s.strokes[1].pattern, 'lines');
await spot(.4); await press('撤销'); assert.equal((await saved()).strokes.length, 2);
await page.waitForTimeout(400); await shot('5-painted');

await press('拿去卖'); await page.waitForTimeout(300); await shot('6-bill');
await page.evaluate(() => { const b = document.querySelector('.sale'); b.click(); b.click(); b.click(); });
await page.waitForTimeout(1500); await shot('6b-bidding');
assert.equal(await page.locator('.bidder').count(), 4);
await page.getByRole('button', { name: /吆喝/ }).tap();
await page.waitForFunction(() => /三|二|一/.test(document.getElementById('count321').textContent), null, { timeout: 40000 }); await shot('6c-count');
await page.waitForFunction(() => document.getElementById('count321').textContent === '成交！', null, { timeout: 40000 }); await page.waitForTimeout(150); await shot('6d-sold');
const total = +(await page.locator('.bid b').textContent()).match(/\d+/)[0];
await stage('shape'); s = await saved(); assert.equal(s.fame, total, '连点只能卖一次'); assert.equal(s.sold, 1);
assert.ok(s.deeds.includes('open')); assert.ok(s.money >= total + 20); assert.equal(s.orders.length, 3);
await page.waitForTimeout(300); await shot('6e-after');

await page.reload(); await page.waitForTimeout(800); assert.equal((await saved()).fame, total);
} else if (part === '3') {
const seed = extra => page.evaluate(async extra => {
  const { ITEMS } = await import('./catalog.js'), { FORMS } = await import('./forms.js'), { newGame } = await import('./rules.js');
  const f = id => FORMS.find(f => f.id === id).shape, k = (color, pattern, a, b) => ({ color, pattern, a, b });
  const s = { ...newGame(), money: 900, sold: 12, fame: 1300, owned: ITEMS.map(i => i.id), orderNo: 3, deeds: ['open', 'sold10', 'form1', 'form5', 'mat10', 'mat25', 'matAll', 'keep1', 'order1', 'order10', 'star5'],
    orders: [{ id: 1, guest: '画师', form: 'mei', color: 'cobalt', pattern: 'scroll', pay: 300 }, { id: 2, guest: '药铺伙计', form: 'gourd', color: 'jun', pattern: null, pay: 280 }, { id: 3, guest: '隔壁阿婆', form: 'bowl', color: 'celadon', pattern: 'fish', pay: 90 }],
    forms: { mei: .93, bowl: .88 },
    shelf: [['mei', 'white', [k('cobalt', 'scroll', .4, .75), k('cobalt', 'lotus', 0, .2)]], ['gourd', 'dark', [k('jun', null, 0, 1)]], ['yuhu', 'jade', [k('ice', null, 0, 1), k('gold', 'swallow', .2, .45)]], ['bowl', 'red', [k('snow', null, .1, 1), k('peacock', 'fish', .4, .75)]]].map(([id, clay, strokes], i) => ({ id: i + 1, clay, strokes, shape: f(id) })) };
  s.shape = f('mei'); Object.assign(s, extra); localStorage.setItem('pottery-save', JSON.stringify(s));
}, extra);
const again = async () => { await page.reload(); await page.waitForTimeout(900); };
await seed({ stage: 'shape' }); await again();
await press('订单'); await page.waitForTimeout(300); await shot('10-orders');
await page.locator('.card .main').first().tap(); await page.waitForTimeout(300); await shot('11-guide');
assert.match(await page.locator('#hint').textContent(), /照红线捏梅瓶：100 分像/);
s = await saved(); assert.equal(s.active, 1);
await seed({ stage: 'sell', active: 1, strokes: [{ color: 'cobalt', pattern: 'scroll', a: .4, b: .75 }] }); await again(); await shot('12-review');
await press(/交货 540 文/); await stage('shape'); s = await saved(); assert.equal(s.stats.orders, 1); assert.equal(s.fame, 1840); assert.equal(s.orders.length, 3);
await seed({ stage: 'sell', strokes: [{ color: 'night', pattern: null, a: 0, b: 1 }] }); await again();
await page.locator('#panel .keep').tap(); await stage('shape'); assert.equal((await saved()).shelf.length, 5);
await page.waitForTimeout(600); await page.locator('#openShelf').tap(); await page.waitForTimeout(3500); await shot('13-shelf');
assert.equal(await page.locator('.pot canvas').count(), 5);
await press('器型图鉴'); await page.waitForTimeout(200); await shot('14-forms');
await press('成就'); await page.waitForTimeout(200); await shot('15-deeds');
await press('作品'); await page.locator('.pot').nth(3).tap(); await page.waitForTimeout(500); await shot('16-view');
await press('送去拍卖'); await press('快些落槌'); await page.waitForFunction(() => JSON.parse(localStorage.getItem('pottery-save')).shelf.length === 4, null, { timeout: 30000 });
await stage('shape');
// 花纹和釉面样张
await page.evaluate(async () => { const { ITEMS } = await import('./catalog.js'), { PATTERNS, band, glaze } = await import('./paint-texture.js');
  const c = document.createElement('canvas'); c.width = 824; c.height = 1700; c.style.cssText = 'position:fixed;inset:0;width:412px;height:850px;z-index:99'; document.body.append(c); const x = c.getContext('2d'); x.fillStyle = '#f4f3ee'; x.fillRect(0, 0, 824, 1700);
  Object.keys(PATTERNS).forEach((id, i) => band(x, id, '#1d3f94', 0, i * 66 + 4, 824, 58, Math.round(824 / 58 / PATTERNS[id].w)));
  ITEMS.filter(i => i.fx).forEach((it, i) => { x.fillStyle = glaze(it); x.fillRect(i % 4 * 206, 1262 + (i >> 2) * 216, 200, 210); }); });
await shot('17-samples');
} else {
await page.evaluate(() => { const s = { money: 100 }; localStorage.setItem('pottery-save', JSON.stringify(s)); });
await page.reload(); await page.waitForTimeout(800); await press('材料铺'); await page.waitForTimeout(400); await shot('7-shop');
await page.evaluate(() => { const b = [...document.querySelectorAll('.buy')].find(b => !b.disabled); b.click(); b.click(); });
s = await saved(); assert.equal(s.money, 40); assert.ok(s.owned.includes('celadon'));
await press('回去做陶');

// 所有材料都有时的样子
await page.evaluate(async () => { const { ITEMS } = await import('./catalog.js'); const s = JSON.parse(localStorage.getItem('pottery-save'));
  const g = t => .66 + .3 * Math.sin(t * 5.2 - .5) - .12 * t; s.shape = { h: 2.6, r: Array.from({ length: 64 }, (_, i) => g(i / 63)) };
  s.owned = ITEMS.map(i => i.id); s.clay = 'white'; s.stage = 'paint';
  const k = (color, pattern, a, b) => ({ color, pattern, a, b });
  s.strokes = [k('cobalt', null, 0, .07), k('cobalt', 'lotus', .07, .23), k('cobalt', 'plum', .26, .5), k('gold', null, .52, .56), k('persimmon', 'wave', .57, .69), k('gold', 'fret', .72, .83), k('black', null, .86, 1)];
  localStorage.setItem('pottery-save', JSON.stringify(s)); });
await page.reload(); await page.waitForTimeout(1500); await shot('8-rich');

await page.evaluate(() => localStorage.setItem('pottery-save', '{"money":"坏","shape":{"r":[1]}}'));
await page.reload(); await page.waitForTimeout(800); await page.getByRole('button', { name: '进窑烧制' }).waitFor();
await page.setViewportSize({ width: 360, height: 600 }); await page.waitForTimeout(500); await shot('9-small');
assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

// 电脑上用鼠标：能拖动；松手消息丢了，下一次照样能拖；声音坏了也能拖
const desk = await browser.newContext({ viewport: { width: 1366, height: 768 } }), p3 = await desk.newPage();
p3.on('pageerror', e => errors.push(e.message));
await p3.addInitScript(() => { AudioContext.prototype.createConvolver = () => { throw new Error('声音坏了'); }; });
await p3.goto(url); await p3.waitForTimeout(800);
const b3 = await p3.locator('#scene').boundingBox(), mx = b3.x + b3.width / 2, my = b3.y + b3.height * .68;
const wide = () => p3.evaluate(() => Math.max(...JSON.parse(localStorage.getItem('pottery-save')).shape.r));
const mouse = async () => { await p3.mouse.move(mx + 60, my); await p3.mouse.down(); await p3.mouse.move(mx + 120, my, { steps: 12 }); await p3.mouse.up(); };
await mouse(); const w1 = await wide(); assert.ok(w1 > .75, '鼠标应能拖动');
await p3.evaluate(([x, y]) => document.getElementById('scene').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 77, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y })), [mx, my]);
await mouse(); assert.ok(await wide() > w1 + .05, '丢了一次松手后仍应能拖动');

// 换了一个浏览器：本机没有存档，应取回云端那份，并继续往云端写
const other = await browser.newContext(devices['Pixel 7']), p2 = await other.newPage();
p2.on('pageerror', e => errors.push(e.message));
await p2.addInitScript(() => {
  window.writes = [];
  const ref = { get: async () => ({ exists: true, metadata: {}, data: () => ({ state: JSON.stringify({ at: 5, money: 77 }) }) }), set: async d => { window.writes.push(d); } };
  window.claude = { use: async n => n === 'db' ? { doc: p => { window.docPath = p; return ref; } } : { id: async () => 'me' } };
});
await p2.goto(url); await p2.waitForTimeout(1200);
assert.equal(await p2.locator('#money').textContent(), '77');
assert.equal(await p2.evaluate(() => window.docPath), 'data/users/me/save');
await p2.getByRole('button', { name: '换团新泥' }).tap(); await p2.waitForTimeout(1800);
assert.equal(await p2.evaluate(() => JSON.parse(window.writes.at(-1).state).money), 77);

}
assert.deepEqual(errors, []);
console.log(`第 ${part} 段走完，全部符合预期`);
await browser.close(); server.close();
