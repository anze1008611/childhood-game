// 模拟手机，用触摸走完一整圈。分两半，可以同时跑。用法：node tests/play.mjs 1|2 [截图目录]
import http from 'node:http';
import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const root = path.resolve(import.meta.dirname, '../game'), part = process.argv[2] || '1', shots = process.argv[3];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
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

const spot = async f => { await touch('touchStart', [cx, at(f)]); await touch('touchEnd'); };
await press('赭石'); await drag(cx, at(.62), cx, at(.72)); 
await press('钴蓝'); await press('弦纹'); await spot(.52);
s = await saved(); assert.equal(s.strokes.length, 2); assert.equal(s.strokes[1].pattern, 'lines');
await spot(.4); await press('撤销'); assert.equal((await saved()).strokes.length, 2);
await page.waitForTimeout(400); await shot('5-painted');

await press('拿去卖'); await page.waitForTimeout(300); await shot('6-bill');
const total = +(await page.locator('.sale').textContent()).match(/\d+/)[0];
await page.evaluate(() => { const b = document.querySelector('.sale'); b.click(); b.click(); b.click(); });
await stage('shape'); s = await saved(); assert.equal(s.money, total, '连点只能得一次钱'); assert.equal(s.sold, 1);

await page.reload(); await page.waitForTimeout(800); assert.equal((await saved()).money, total);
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
console.log(`第 ${part} 半走完，全部符合预期`);
await browser.close(); server.close();
