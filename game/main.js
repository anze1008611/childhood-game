import * as R from './rules.js';
import { ITEMS, byId } from './catalog.js';
import { band } from './paint-texture.js';
import { createView } from './pot-view.js';
import { sound } from './sound.js';
import { openStore, save } from './store.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const canvas = $('scene');
let view;
try { view = createView(canvas); } catch { $('broken').hidden = false; throw new Error('这台设备不支持三维画面'); }

let state = openStore(cloud => { letGo(); state = cloud; undo = []; view.set(state, state.stage !== 'shape'); view.snap(); render(); });
let undo = [], busy = false, firing = false, finger = null, live = null, brush = { color: 'cobalt', pattern: null, w: .12 };

const known = new Set(); // 已经会做的步骤，不再提示
function letGo() { finger = null; live = null; sound.clay(0); }
const commit = next => { state = save(next); };
const remember = () => { undo.push({ shape: state.shape, strokes: state.strokes }); if (undo.length > 30) undo.shift(); };
const fired = () => state.stage !== 'shape';
const show = () => view.set(state, fired(), live ? [...state.strokes, live] : state.strokes);

/* ---------- 手指 ---------- */
canvas.addEventListener('pointerdown', e => {
  sound.start(); sound.wheel(state.stage === 'shape');
  if (busy || state.stage === 'sell') return;
  if (finger && !e.isPrimary) return; // 第二根手指不算
  if (finger) lift({ pointerId: finger.id }); // 上一次松手没收到（拖出窗口、切走了），在这里补上
  const p = view.touch(e.clientX, e.clientY);
  if (state.stage === 'paint' && (Math.abs(p.x) > p.r + .55 || p.y < -.3 || p.y > state.shape.h + .4)) return;
  finger = { id: e.pointerId, z: p.z, side: p.x < 0 ? -1 : 1, x: p.x, y: p.y, from: state.shape, moved: false, vx: 0, vy: 0 };
  try { canvas.setPointerCapture(e.pointerId); } catch { /* 手指已经离开 */ }
  if (state.stage === 'paint') drawAt(p.t, true);
});
canvas.addEventListener('pointermove', e => {
  if (!finger || e.pointerId !== finger.id) return;
  if (e.pointerType === 'mouse' && !e.buttons) return lift(e); // 鼠标其实已经松开
  if (state.stage === 'paint') return drawAt(view.touch(e.clientX, e.clientY).t);
  const p = view.onPlane(e.clientX, e.clientY, finger.z), dx = p.x - finger.x, dy = p.y - finger.y;
  if (!finger.moved && Math.hypot(dx, dy) < .035) return;
  // 用最近一小段的走向判断是横是竖，避免抖动
  finger.vx = finger.vx * .7 + dx; finger.vy = finger.vy * .7 + dy;
  const [mx, my] = R.steady(finger.vx, finger.vy);
  if (!finger.moved) { finger.moved = true; remember(); known.add('shape'); $('hint').hidden = true; }
  // 一次移动太大时拆成小步，快划也平顺
  const n = Math.min(12, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / .05)) || 1;
  let s = state.shape;
  for (let i = 1; i <= n; i++) s = R.pull(s, { t: (finger.y + dy * i / n) / s.h, dr: mx ? dx * finger.side * R.FEEL.side / n : 0, dh: my ? dy * R.FEEL.up / n : 0 });
  finger.x = p.x; finger.y = p.y;
  state = { ...state, shape: s };
  show(); sound.clay(Math.hypot(dx, dy) * 4);
});
function lift(e) {
  if (!finger || e.pointerId !== finger.id) return;
  const f = finger; finger = null; sound.clay(0);
  if (live) { remember(); known.add('paint'); const strokes = R.addStroke(state.strokes, live); live = null; commit({ ...state, strokes }); show(); render(); }
  else if (f.moved) { commit(state); render(); }
}
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, lift);

function drawAt(t, first) {
  const w = brush.w / 2, m = Math.min(1 - w, Math.max(w, t));
  let a = m - w, b = m + w;
  if (!first && !brush.pattern) { a = Math.min(a, live.a); b = Math.max(b, live.b); }
  a = Math.max(0, a < .012 ? 0 : a); b = Math.min(1, b > .988 ? 1 : b);
  live = { color: brush.color, pattern: brush.pattern, a, b };
  if (first) sound.brush();
  show();
}

/* ---------- 流程 ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
async function fire() {
  if (busy) return;
  letGo(); busy = firing = true; undo = [];
  commit({ ...state, stage: 'paint', strokes: [] }); // 先存成烧好的，中途关掉也不丢
  const kiln = $('kiln'); render();
  kiln.className = 'shut'; sound.wheel(false); sound.door();
  await wait(750);
  show(); view.snap(); view.spin(.9);
  kiln.className = 'shut burn'; sound.fire(2.2);
  await wait(2300);
  view.heat(); sound.door(); kiln.className = 'open';
  await wait(700); sound.ring();
  await wait(500);
  kiln.className = ''; busy = firing = false; render();
}
async function sellNow() {
  if (busy) return;
  const done = R.sell(state);
  if (!done) return;
  letGo(); busy = true; undo = []; commit(done.state); sound.coins();
  const pop = $('pop'); pop.textContent = `+${done.total} 文`; pop.classList.add('go');
  view.leave(); render();
  await wait(420);
  show(); view.snap(); view.enter();
  await wait(480);
  pop.classList.remove('go'); busy = false; render();
}
const go = stage => { if (busy) return; letGo(); undo = []; commit({ ...state, stage }); show(); render(); };
const back = () => { letGo(); const u = undo.pop(); if (!u || busy) return; commit({ ...state, ...u }); show(); render(); };

/* ---------- 界面 ---------- */
const button = (text, cls, fn, off) => { const b = el('button', cls, text); b.type = 'button'; b.disabled = !!off; b.onclick = () => { sound.start(); fn(); }; return b; };
function swatch(it, ink = '#1d3f94', ground = '#fff') {
  const c = el('canvas', 'dot'); c.width = c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = it?.kind === 'clay' ? it.fired : it?.kind === 'color' ? it.ink : ground; x.fillRect(0, 0, 96, 96);
  if (it?.kind === 'pattern') band(x, it.id, ink, 0, 18, 96, 60, it.id === 'lotus' ? 3 : it.id === 'plum' ? 1 : 2);
  else if (!it) { x.fillStyle = ink; x.fillRect(0, 24, 96, 48); }
  if (it?.metal) { const g = x.createLinearGradient(0, 0, 96, 96); g.addColorStop(.25, '#fff0'); g.addColorStop(.45, '#fff9'); g.addColorStop(.6, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 96, 96); }
  return c;
}
function row(label, items, current, pick, ink, ground) {
  const r = el('div', 'row'); r.setAttribute('role', 'group'); r.setAttribute('aria-label', label);
  for (const it of items) {
    const id = it?.id ?? null, b = button(null, 'chip', () => { sound.tap(); pick(id); });
    b.append(swatch(it, ink, ground), el('span', '', it ? it.name : '纯色')); b.setAttribute('aria-pressed', id === current); r.append(b);
  }
  return r;
}
const mine = kind => ITEMS.filter(i => i.kind === kind && state.owned.includes(i.id));

const STEPS = { shape: 0, paint: 2, sell: 3 };
const HINTS = { shape: '按住泥：左右拖改粗细，上下拖改高矮', paint: '选好颜色，点瓶身，就绕着涂上一圈', sell: '' };
function render() {
  $('money').textContent = state.money;
  const at = firing ? 1 : STEPS[state.stage];
  [...$('steps').children].forEach((li, i) => i === at ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current'));
  $('hint').textContent = HINTS[state.stage]; $('hint').hidden = busy || known.has(state.stage) || !HINTS[state.stage];
  if (!busy) view.spin(state.stage === 'shape' ? 4.5 : .9);
  sound.wheel(state.stage === 'shape' && !busy);
  const p = $('panel'), keep = [...p.querySelectorAll('.row')].map(r => r.scrollLeft);
  p.replaceChildren(); p.inert = busy; p.classList.toggle('dim', firing);
  const acts = el('div', 'acts');
  if (state.stage === 'shape') {
    if (mine('clay').length > 1) p.append(row('泥料', mine('clay'), state.clay, id => { commit({ ...state, clay: id }); show(); render(); }));
    acts.append(button('撤销', 'plain', back, !undo.length),
      button('换团新泥', 'plain', () => { remember(); commit({ ...state, shape: R.newLump() }); show(); render(); }),
      button('进窑烧制', 'main', fire));
  } else if (state.stage === 'paint') {
    p.append(row('颜色', mine('color'), brush.color, id => { brush.color = id; render(); }),
      row('花纹', [null, ...mine('pattern')], brush.pattern, id => { brush.pattern = id; render(); }, byId[brush.color].ink, byId[state.clay].fired));
    const l = el('label', 'width', '宽窄'), i = el('input'); i.type = 'range'; i.id = 'width'; i.min = 3; i.max = 40; i.value = brush.w * 100; i.oninput = () => { brush.w = i.value / 100; }; l.append(i); p.append(l);
    acts.append(button('撤销', 'plain', back, !undo.length),
      button('全擦掉', 'plain', () => { remember(); commit({ ...state, strokes: [] }); show(); render(); }, !state.strokes.length),
      button('拿去卖', 'main', () => go('sell')));
  } else {
    const { parts, total } = R.price(state), t = el('dl', 'bill');
    for (const x of parts) { const d = el('div'); d.append(el('dt', '', x.name), el('dd', '', x.value + ' 文')); t.append(d); }
    p.append(t);
    acts.append(button('再改改', 'plain', () => go('paint')), button(`卖掉，得 ${total} 文`, 'main sale', sellNow));
  }
  p.append(acts);
  p.querySelectorAll('.row').forEach((r, i) => { r.scrollLeft = keep[i] || 0; });
}

/* ---------- 材料铺 ---------- */
const shop = $('shop');
function stock() {
  $('purse').textContent = `你有 ${state.money} 文`;
  const list = $('goods'); list.replaceChildren();
  for (const [kind, name] of [['color', '颜色'], ['pattern', '花纹'], ['clay', '泥料']]) {
    list.append(el('h3', '', name));
    const g = el('div', 'goods');
    for (const it of ITEMS.filter(i => i.kind === kind)) {
      const c = el('div', 'item'), own = state.owned.includes(it.id), lack = it.cost - state.money;
      c.append(swatch(it), el('b', '', it.name));
      if (own) c.append(el('span', 'own', '已有'));
      else {
        c.append(button(`${it.cost} 文`, 'buy', () => { const n = R.buy(state, it.id); if (!n) return; commit(n); sound.coins(); if (kind === 'color') brush.color = it.id; if (kind === 'pattern') brush.pattern = it.id; stock(); render(); }, lack > 0));
        if (lack > 0) c.append(el('small', '', `还差 ${lack} 文`));
      }
      g.append(c);
    }
    list.append(g);
  }
}
$('openShop').onclick = () => { if (busy) return; sound.start(); sound.tap(); stock(); shop.showModal(); $('goods').scrollTop = 0; };
$('closeShop').onclick = () => shop.close();
shop.addEventListener('click', e => { if (e.target === shop) shop.close(); });

let muted = false; try { muted = localStorage.getItem('pottery-mute') === '1'; } catch { /* 不记也行 */ }
const mute = () => { $('mute').setAttribute('aria-pressed', muted); $('mute').setAttribute('aria-label', muted ? '打开声音' : '关闭声音'); sound.mute(muted); };
$('mute').onclick = () => { muted = !muted; sound.start(); mute(); try { localStorage.setItem('pottery-mute', muted ? '1' : '0'); } catch { /* 不记也行 */ } };
let quiet = false; try { quiet = localStorage.getItem('pottery-tune') === '0'; } catch { /* 不记也行 */ }
const tune = () => { $('tune').setAttribute('aria-pressed', quiet); $('tune').setAttribute('aria-label', quiet ? '打开配乐' : '关闭配乐'); sound.music(!quiet); };
$('tune').onclick = () => { quiet = !quiet; tune(); sound.start(); try { localStorage.setItem('pottery-tune', quiet ? '0' : '1'); } catch { /* 不记也行 */ } };
document.addEventListener('visibilitychange', () => sound.pause(document.hidden));
canvas.addEventListener('contextmenu', e => e.preventDefault());

addEventListener('blur', () => { if (finger) lift({ pointerId: finger.id }); });

mute(); tune(); show(); view.snap(); render();
