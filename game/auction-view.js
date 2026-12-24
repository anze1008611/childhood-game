// 拍卖场：买家举牌、指针吆喝、三二一落槌
import { openAuction, bid, shout } from './auction.js';
import { sound } from './sound.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const LOOKS = { // 脸色、衣服、头饰
  wang: ['#e8b98f', '#5a3b6b', '<path fill="#23191c" d="M18 26c0-16 28-16 28 0l3 2H15z"/><circle cx="32" cy="12" r="3" fill="#b93421"/><path stroke="#3a2a24" stroke-width="2" fill="none" d="M26 41q6 4 12 0"/>'],
  su: ['#f3cfb0', '#c4567a', '<path fill="#1d1618" d="M17 34C14 8 50 8 47 34c-3-10-9-14-15-14s-12 4-15 14Z"/><circle cx="24" cy="12" r="6" fill="#1d1618"/><circle cx="40" cy="12" r="6" fill="#1d1618"/><circle cx="46" cy="18" r="3.5" fill="#e9bf45"/>'],
  li: ['#e3ad84', '#2f6a47', '<path fill="#1f2a44" d="M17 25h30l-3-13H20z"/><path fill="#1f2a44" d="M8 23h48v4H8z"/><path fill="#5b4a42" d="M27 41h10l-5 13z"/>'],
  hu: ['#c98d62', '#b8792a', '<path fill="#f0e6d2" d="M15 26c0-20 34-20 34 0-10-5-24-5-34 0Z"/><circle cx="32" cy="17" r="3.5" fill="#1d3f94"/><path fill="#3a2418" d="M19 34c2 22 24 22 26 0-6 8-20 8-26 0Z"/>'],
  chen: ['#f0c8a4', '#2b5ea8', '<path fill="#1d1618" d="M17 30c0-20 30-20 30 0-6-8-24-8-30 0Z"/><path fill="#dfeaec" d="M27 8h10v8H27z"/>'],
  zhao: ['#e6c0a0', '#6f7672', '<path fill="#b9b6b0" d="M16 32C14 8 50 8 48 32c-6-10-26-10-32 0Z"/><circle cx="32" cy="9" r="6" fill="#b9b6b0"/><path stroke="#9b7558" stroke-width="1.5" fill="none" d="M20 38l4-1M44 38l-4-1"/>'],
};
const face = id => { const [skin, robe, hat] = LOOKS[id]; return `<svg viewBox="0 0 64 74" aria-hidden="true"><path fill="${robe}" d="M4 74c0-20 14-24 28-24s28 4 28 24Z"/><path fill="#fff" opacity=".7" d="M25 50l7 11 7-11-3-1h-8Z"/><ellipse cx="32" cy="33" rx="14.5" ry="16" fill="${skin}"/><circle cx="26.5" cy="34" r="1.7" fill="#2a1c18"/><circle cx="37.5" cy="34" r="1.7" fill="#2a1c18"/>${hat}</svg>`; };
const wait = ms => new Promise(r => setTimeout(r, ms));

export async function runAuction(base, panel) {
  let a = openAuction(base), quick = false, over = false;
  const hall = $('hall'), crowd = $('crowd'), count = $('count321');
  crowd.replaceChildren(...a.who.map(w => { const d = el('div', 'bidder'); d.innerHTML = face(w.id); d.prepend(el('em')); d.append(el('span', '', w.name)); return d; }));
  hall.hidden = false; count.textContent = ''; hall.className = '';

  panel.replaceChildren(); panel.inert = false; panel.classList.remove('dim');
  const top = el('div', 'bid'), now = el('b', '', a.price + ' 文'), who = el('span', '', `估价 ${base} 文，起拍`);
  top.append(now, who); top.setAttribute('aria-live', 'polite');
  const meter = el('div', 'meter'), needle = el('i'); meter.append(needle);
  const note = el('p', 'note', '指针走到红区时吆喝，买家会加价');
  const acts = el('div', 'acts'), call = el('button', 'main sale', `吆喝（${a.calls}）`), skip = el('button', 'plain', '快些落槌');
  call.type = skip.type = 'button'; acts.append(skip, call); panel.append(top, meter, note, acts);

  const t0 = performance.now(), where = t => { const x = (t - t0) / 1000 * .85 % 2; return x < 1 ? x : 2 - x; };
  const swing = t => { if (over) return; needle.style.left = where(Math.max(t, t0)) * 100 + '%'; requestAnimationFrame(swing); };
  requestAnimationFrame(swing);
  call.onclick = () => {
    if (over) return;
    const n = shout(a, where(performance.now())); if (!n) return;
    const good = n.hits > a.hits; a = n;
    note.textContent = a.last; note.className = 'note ' + (good ? 'good' : 'bad'); sound.shout(good);
    call.textContent = a.calls ? `吆喝（${a.calls}）` : '嗓子喊哑了'; call.disabled = !a.calls;
  };
  skip.onclick = () => { quick = true; skip.disabled = true; };

  await wait(700);
  for (;;) {
    const n = bid(a);
    if (n) {
      a = n; count.textContent = ''; hall.className = '';
      now.textContent = a.price + ' 文'; who.textContent = a.who[a.leader].name + '出价'; sound.bid();
      [...crowd.children].forEach((c, i) => { c.classList.toggle('up', i === a.leader); if (i === a.leader) c.firstChild.textContent = a.price; });
      await wait(quick ? 110 : 480 + Math.random() * 480);
      continue;
    }
    const cap = a.cap; let again = false;
    for (const word of ['三', '二', '一']) {
      count.textContent = word; hall.className = 'lift'; count.classList.remove('beat'); void count.offsetWidth; count.classList.add('beat'); sound.knock();
      for (let i = 0; i < (quick ? 4 : 9) && !again; i++) { await wait(100); again = a.cap > cap; }
      if (again) break;
    }
    if (!again) break;
  }
  over = true; call.disabled = skip.disabled = true;
  count.textContent = '成交！'; hall.className = 'bang'; sound.gavel(); who.textContent = `${a.who[a.leader].name}买下了`;
  await wait(1100);
  hall.hidden = true; count.textContent = '';
  return a;
}
