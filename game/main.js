import './compat.js';
import * as R from './rules.js';
import { ITEMS, byId } from './catalog.js';
import { PATTERNS, band, glaze } from './paint-texture.js';
import { createView } from './pot-view.js';
import { sound } from './sound.js';
import { openStore, save } from './store.js';
import { FORMS, formById, likeness } from './forms.js';
import { DEEDS, RANKS, STAR_PAY, award, rankOf } from './progress.js';
import { runAuction } from './auction-view.js';
import { outlineOf } from './book.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const canvas = $('scene');
let view;
try { view = createView(canvas); } catch { $('broken').hidden = false; throw new Error('这台设备不支持三维画面'); }

let state = openStore(cloud => { letGo(); viewing = null; state = cloud; undo = []; view.set(state, state.stage !== 'shape'); view.snap(); render(); });
let undo = [], busy = false, selling = false, firing = false, finger = null, live = null, brush = { color: 'cobalt', pattern: null, w: .12 };

let viewing = null; // 正从架上取下来看的作品
const known = new Set(); // 已经会做的步骤，不再提示
function letGo() { finger = null; live = null; sound.clay(0); }
const commit = next => { state = save(next); };
// 有进展的一步：结算成就和升级，再存
const advance = next => { const { state: s, news } = award(state, next); commit(s); tell(news); };
const queue = []; let telling = false;
async function tell(news) {
  queue.push(...news); if (telling) return; telling = true;
  const t = $('toast');
  while (queue.length) {
    const n = queue.shift(); t.replaceChildren(el('b', '', n.title), el('span', '', n.text)); t.className = n.big ? 'go big' : 'go';
    if (n.big) sound.fame(); else sound.ring();
    await wait(n.big ? 2800 : 2100); t.className = ''; await wait(260);
  }
  telling = false;
}
const remember = () => { undo.push({ shape: state.shape, strokes: state.strokes }); if (undo.length > 30) undo.shift(); };
const fired = () => state.stage !== 'shape';
const guideNow = () => !viewing && state.stage === 'shape' && !firing && state.guide ? formById[state.guide] : null;
function hint() {
  const g = guideNow(), h = $('hint');
  h.textContent = g ? `照红线捏${g.name}：${Math.round(likeness(state.shape, g.shape) * 100)} 分像` : HINTS[state.stage];
  h.hidden = busy || !!viewing || (!g && known.has(state.stage)) || !h.textContent;
}
const show = () => viewing ? view.set(viewing, true) : view.set(state, fired(), live ? [...state.strokes, live] : state.strokes);

/* ---------- 手指 ---------- */
canvas.addEventListener('pointerdown', e => {
  sound.start(); sound.wheel(state.stage === 'shape');
  if (busy || viewing || state.stage === 'sell') return;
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
  if (!finger.moved) { finger.moved = true; remember(); known.add('shape'); }
  // 一次移动太大时拆成小步，快划也平顺
  const n = Math.min(12, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / .05)) || 1;
  let s = state.shape;
  for (let i = 1; i <= n; i++) s = R.pull(s, { t: (finger.y + dy * i / n) / s.h, dr: mx ? dx * finger.side * R.FEEL.side / n : 0, dh: my ? dy * R.FEEL.up / n : 0 });
  finger.x = p.x; finger.y = p.y;
  state = { ...state, shape: s };
  show(); hint(); sound.clay(Math.hypot(dx, dy) * 4);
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
  const made = R.fire(state); commit(made.state); // 先存成烧好的，中途关掉也不丢
  view.guide(null);
  const kiln = $('kiln'); render();
  kiln.className = 'shut'; sound.wheel(false); sound.door();
  await wait(750);
  show(); view.snap(); view.spin(.9);
  kiln.className = 'shut burn'; sound.fire(2.2);
  await wait(2300);
  view.heat(); sound.door(); kiln.className = 'open';
  await wait(700); sound.ring();
  await wait(500);
  kiln.className = ''; busy = firing = false;
  if (made.found) { tell([{ title: `烧成了${made.hit.form.name}！`, text: '收入器型图鉴，赏 30 文', big: true }]); advance({ ...state, money: state.money + 30 }); }
  render();
}
// 作品离开转盘：卖掉，或者摆上架子
async function auction() {
  if (busy) return;
  const pot = viewing, { total } = R.price(pot ? { ...pot, trend: state.trend } : state);
  letGo(); busy = selling = true; undo = []; render();
  const a = await runAuction(Math.round(total * (1 + rankOf(state.fame) * .05)), $('panel'));
  busy = selling = false;
  finish({ state: pot ? R.sellKept(state, pot.id, a.price, a.hits) : R.sell(state, a.price, a.hits), total: a.price });
}
async function finish(done) {
  if (busy || !done?.state) return;
  letGo(); busy = true; viewing = null; undo = []; advance(done.state);
  if (done.total) sound.coins(); else sound.ring();
  const pop = $('pop'); pop.textContent = done.total ? `+${done.total} 文` : '已收藏'; pop.classList.add('go');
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
  x.fillStyle = it?.kind === 'clay' ? it.fired : it?.kind === 'color' ? glaze(it) : ground; x.fillRect(0, 0, 96, 96);
  if (it?.kind === 'pattern') band(x, it.id, ink, 0, 18, 96, 60, Math.max(1, Math.round(96 / 60 / PATTERNS[it.id].w)));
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
  const rank = rankOf(state.fame), next = RANKS[rank + 1], from = RANKS[rank].need;
  $('rankName').textContent = RANKS[rank].name; $('rankBar').style.width = (next ? (state.fame - from) / (next.need - from) * 100 : 100) + '%';
  $('rank').setAttribute('aria-label', next ? `名号${RANKS[rank].name}，再卖 ${next.need - state.fame} 文升为${next.name}` : '名号陶圣，已到顶');
  $('openOrders').classList.toggle('on', !!state.active); $('openOrders').hidden = !state.orders.length;
  const at = firing ? 1 : STEPS[state.stage];
  [...$('steps').children].forEach((li, i) => i === at ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current'));
  hint(); const g = guideNow(); view.guide(g?.shape); if (selling) return;
  if (!busy) view.spin(!viewing && state.stage === 'shape' ? 4.5 : .9);
  sound.wheel(!viewing && state.stage === 'shape' && !busy);
  const p = $('panel'), keep = [...p.querySelectorAll('.row')].map(r => r.scrollLeft);
  p.replaceChildren(); p.inert = busy; p.classList.toggle('dim', firing);
  const acts = el('div', 'acts');
  if (viewing) {
    acts.append(button('放回架上', 'plain', () => { viewing = null; show(); view.snap(); render(); openShelf(); }), button('送去拍卖', 'main sale', auction));
  } else if (state.stage === 'shape') {
    if (mine('clay').length > 1) p.append(row('泥料', mine('clay'), state.clay, id => { commit({ ...state, clay: id }); show(); render(); }));
    acts.append(button('撤销', 'plain', back, !undo.length),
      button('换团新泥', 'plain', () => { remember(); commit({ ...state, shape: R.newLump() }); show(); render(); }),
      button('进窑烧制', 'main', fire));
  } else if (state.stage === 'paint') {
    const t = el('p', 'trend', '买家近来喜欢'); for (const id of state.trend.ids) t.append(swatch(byId[id], byId[brush.color].ink), byId[id].name); t.append(`（还有 ${state.trend.left} 件）`); p.append(t);
    p.append(row('颜色', mine('color'), brush.color, id => { brush.color = id; render(); }),
      row('花纹', [null, ...mine('pattern')], brush.pattern, id => { brush.pattern = id; render(); }, byId[brush.color].ink, byId[state.clay].fired));
    const l = el('label', 'width', '宽窄'), i = el('input'); i.type = 'range'; i.id = 'width'; i.min = 3; i.max = 40; i.value = brush.w * 100; i.oninput = () => { brush.w = i.value / 100; }; l.append(i); p.append(l);
    acts.append(button('撤销', 'plain', back, !undo.length),
      button('全擦掉', 'plain', () => { remember(); commit({ ...state, strokes: [] }); show(); render(); }, !state.strokes.length),
      button('拿去卖', 'main', () => go('sell')));
  } else {
    const { parts } = R.price(state), t = el('dl', 'bill');
    for (const x of parts) { const d = el('div'); d.append(el('dt', '', x.name), el('dd', '', x.value + ' 文')); t.append(d); }
    p.append(t);
    const v = R.review(state);
    if (v) {
      const r = el('div', 'review'), say = el('p', '', `${v.order.guest}要的${formById[v.order.form].name}，${Math.round(v.like * 100)} 分像${v.miss.length ? '，缺' + v.miss.join('、') : ''}`);
      say.prepend(el('b', '', '★'.repeat(v.stars) + '☆'.repeat(3 - v.stars)));
      r.append(say, button(v.stars ? `交货 ${v.pay} 文` : '客人不收', 'main', () => { const d = R.deliver(state); if (d) finish({ state: d.state, total: d.pay }); }, !v.stars)); p.append(r);
    }
    acts.append(button('再改改', 'plain', () => go('paint')), button(state.shelf.length < R.SHELF_MAX ? '收藏' : '架子满了', 'plain keep', () => finish({ state: R.keep(state) }), state.shelf.length >= R.SHELF_MAX), button('送去拍卖', 'main sale', auction));
  }
  p.append(acts);
  p.querySelectorAll('.row').forEach((r, i) => { r.scrollLeft = keep[i] || 0; });
}

/* ---------- 材料铺 ---------- */
const shop = $('shop'), KINDS = [['color', '颜色'], ['pattern', '花纹'], ['clay', '泥料']];
let tab = 'color';
function stock() {
  $('purse').textContent = `你有 ${state.money} 文`;
  $('tabs').replaceChildren(...KINDS.map(([k, name]) => { const left = ITEMS.filter(i => i.kind === k && !state.owned.includes(i.id)).length, b = button(left ? `${name} ${left}` : name, '', () => { tab = k; stock(); $('goods').scrollTop = 0; }); b.setAttribute('aria-pressed', k === tab); return b; }));
  const own = i => state.owned.includes(i.id), all = ITEMS.filter(i => i.kind === tab).sort((a, b) => own(a) - own(b) || a.cost - b.cost);
  $('goods').replaceChildren(...all.map(it => {
    const c = el('div', 'item'), lack = it.cost - state.money;
    c.append(swatch(it), el('b', '', it.name));
    if (own(it)) { c.append(el('span', 'own', '已有')); return c; }
    c.append(button(`${it.cost} 文`, 'buy', () => {
      const n = R.buy(state, it.id); if (!n) return;
      advance(n); sound.coins(); if (it.kind === 'color') brush.color = it.id; if (it.kind === 'pattern') brush.pattern = it.id;
      stock(); render(); $('panel').querySelectorAll('.row [aria-pressed=true]').forEach(b => { b.parentNode.scrollLeft = b.offsetLeft - 120; });
    }, lack > 0));
    if (lack > 0) c.append(el('small', '', `还差 ${lack} 文`));
    return c;
  }));
}
$('openShop').onclick = () => { if (busy) return; sound.start(); sound.tap(); stock(); shop.showModal(); $('goods').scrollTop = 0; };

/* ---------- 收藏架 ---------- */
const shelf = $('shelf'), photos = new Map(); // 照片只在打开架子时拍，拍过的留着
let round = 0, page = 'pots';
function drawForms() {
  $('forms').replaceChildren(...FORMS.map(f => {
    const best = state.forms[f.id], d = el('div', 'item');
    d.append(outlineOf(f.shape, 84, 96, best ? {} : { fill: '#0000', line: '#8a6239', dashed: true }), el('b', '', f.name), el('small', '', best ? `最像 ${Math.round(best * 100)} 分` : '还没做过'));
    d.append(button(state.guide === f.id ? '不照了' : '照着捏', 'plain', () => { commit({ ...state, guide: state.guide === f.id ? null : f.id }); shelf.close(); render(); }, state.stage !== 'shape' || !!viewing || !!state.active));
    return d;
  }));
}
function drawDeeds() {
  const done = d => state.deeds.includes(d.id), rank = rankOf(state.fame), up = RANKS[rank + 1], head = el('div', 'deed now');
  head.append(el('b', '', RANKS[rank].name), el('span', '', up ? `再卖 ${up.need - state.fame} 文，升为${up.name}。每升一级，买家出价多半成` : '已是陶圣，天下无人不识'));
  $('deeds').replaceChildren(head, ...[...DEEDS].sort((a, b) => done(a) - done(b)).map(d => { const r = el('div', 'deed' + (done(d) ? ' done' : '')); r.append(el('b', '', d.name), el('span', '', d.how), el('i', '', done(d) ? '已达成' : `赏 ${d.prize} 文`)); return r; }));
}

/* ---------- 订单 ---------- */
const orders = $('orders');
function drawOrders() {
  $('cards').replaceChildren(...state.orders.map(o => {
    const c = el('div', 'card'), on = state.active === o.id, t = el('div');
    t.append(el('b', '', o.guest), el('p', '', `要一只${formById[o.form].name}，用上${byId[o.color].name}${o.pattern ? `，带${byId[o.pattern].name}` : ''}`), el('small', '', `做得最像给 ${Math.round(o.pay * STAR_PAY[3])} 文`));
    const a = el('div', 'acts');
    a.append(button('推掉', 'plain', () => { commit(R.dropOrder(state, o.id)); drawOrders(); render(); }), button(on ? '先不做了' : '接下', on ? 'plain' : 'main', () => { commit(R.takeOrder(state, o.id)); if (!on) orders.close(); drawOrders(); render(); }));
    t.append(a); c.append(outlineOf(o.form ? formById[o.form].shape : null, 88, 120, { fill: byId[o.color].ink + '55' }), t); c.classList.toggle('on', on); return c;
  }));
}
$('openOrders').onclick = () => { if (busy) return; sound.start(); sound.tap(); drawOrders(); orders.showModal(); };
$('rank').onclick = () => { page = 'deeds'; sound.start(); sound.tap(); openShelf(); };

async function openShelf() {
  if (busy) return;
  const me = ++round, list = [...state.shelf].reverse();
  $('count').textContent = { pots: list.length ? `${list.length} 件` : '', forms: `${Object.keys(state.forms).length} / ${FORMS.length}`, deeds: `${state.deeds.length} / ${DEEDS.length}` }[page];
  $('pages').replaceChildren(...[['pots', '作品'], ['forms', '器型图鉴'], ['deeds', '成就']].map(([k, n]) => { const b = button(n, '', () => { page = k; openShelf(); }); b.setAttribute('aria-pressed', k === page); return b; }));
  for (const k of ['pots', 'forms', 'deeds']) $(k).hidden = k !== page;
  if (page === 'forms') drawForms(); if (page === 'deeds') drawDeeds();
  $('empty').hidden = page !== 'pots' || !!list.length;
  $('pots').replaceChildren(...list.map(p => {
    const b = button(null, 'pot', () => { shelf.close(); letGo(); viewing = p; sound.tap(); show(); view.snap(); render(); });
    b.setAttribute('aria-label', `取下来看，估价 ${R.price(p).total} 文`); b.dataset.id = p.id;
    if (photos.has(p.strokes)) b.append(photos.get(p.strokes));
    b.append(el('small', '', `${R.price(p).total} 文`)); return b;
  }), ...Array.from({ length: list.length ? Math.max(0, 9 - list.length, 0) || (3 - list.length % 3) % 3 : 0 }, () => { const d = el('div', 'pot'); d.append(el('small', '', '\u00a0')); return d; }));
  if (!shelf.open) shelf.showModal();
  for (const p of list) {
    if (photos.has(p.strokes)) continue;
    await new Promise(r => setTimeout(r, 30));
    if (me !== round || !shelf.open) return;
    const c = view.photo(p, 220, 260); photos.set(p.strokes, c); $('pots').querySelector(`[data-id="${p.id}"]`)?.prepend(c);
  }
}
$('openShelf').onclick = () => { page = 'pots'; sound.start(); sound.tap(); openShelf(); };
for (const [d, b] of [[shop, 'closeShop'], [shelf, 'closeShelf'], [orders, 'closeOrders']]) { $(b).onclick = () => d.close(); d.addEventListener('click', e => { if (e.target === d) d.close(); }); }
// 电脑上用滚轮横着翻材料
$('panel').addEventListener('wheel', e => { const r = e.target.closest('.row'); if (r && !e.deltaX) { r.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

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
