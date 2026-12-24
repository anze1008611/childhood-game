// 名号、行情、订单、成就：让每一件作品都往前推一步
import { ITEMS, byId } from './catalog.js';
import { FORMS, formById, likeness } from './forms.js';

export const RANKS = [['学徒', 0], ['帮工', 120], ['匠人', 450], ['巧匠', 1200], ['名匠', 3000], ['大匠', 7000], ['大师', 15000], ['宗师', 30000], ['陶圣', 60000]].map(([name, need]) => ({ name, need }));
export const rankOf = fame => RANKS.findLastIndex(r => fame >= r.need);
export const rankBoost = fame => rankOf(fame) * .05; // 每升一级，买家多出 5%

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
export const TREND_BONUS = .15, TREND_LASTS = 3;
export function newTrend(owned, rnd = Math.random) {
  const of = kind => ITEMS.filter(i => i.kind === kind && owned.includes(i.id)).map(i => i.id);
  return { ids: [pick(of('color'), rnd), pick(of('pattern'), rnd)], left: TREND_LASTS };
}

const GUESTS = ['茶馆老板', '书院先生', '药铺伙计', '远行的商人', '隔壁阿婆', '寺里师父', '县令夫人', '画师', '酒坊掌柜', '新婚小夫妻'];
export function newOrder(state, rnd = Math.random) {
  const known = rankOf(state.fame), easy = FORMS.slice(0, 5 + known * 2), busy = state.orders.map(o => o.form);
  const form = pick(easy.filter(f => !busy.includes(f.id)), rnd).id;
  const owned = kind => ITEMS.filter(i => i.kind === kind && state.owned.includes(i.id)).map(i => i.id);
  const color = pick(owned('color'), rnd), pattern = rnd() < .6 ? pick(owned('pattern'), rnd) : null;
  const pay = Math.round((62 + (byId[color].cost + (pattern ? byId[pattern].cost : 0)) * .16) * (1 + rankBoost(state.fame)));
  return { id: Math.max(state.orderNo || 0, 0) + 1, guest: pick(GUESTS, rnd), form, color, pattern, pay };
}
export function fillOrders(state, rnd = Math.random) {
  let s = state;
  while (s.orders.length < 3) { const o = newOrder(s, rnd); s = { ...s, orderNo: o.id, orders: [...s.orders, o] }; }
  return s;
}
export const STAR_PAY = [0, .8, 1.2, 1.8];
export function judge(order, pot, seen) {
  const like = likeness(pot.shape, formById[order.form].shape), miss = [];
  if (!(seen.colors[order.color] >= .05)) miss.push(byId[order.color].name);
  if (order.pattern && !(seen.patterns[order.pattern] >= .05)) miss.push(byId[order.pattern].name);
  const stars = Math.max(0, (like >= .88 ? 3 : like >= .78 ? 2 : like >= .64 ? 1 : 0) - miss.length);
  return { like, miss, stars, pay: Math.round(order.pay * STAR_PAY[stars]) };
}

const mats = s => s.owned.length, forms = s => Object.keys(s.forms).length;
export const DEEDS = [
  ['open', '开张大吉', '卖出第一件', 20, s => s.sold >= 1],
  ['sold10', '小有生意', '卖出 10 件', 100, s => s.sold >= 10],
  ['sold40', '门庭若市', '卖出 40 件', 500, s => s.sold >= 40],
  ['sold100', '百器出窑', '卖出 100 件', 1500, s => s.sold >= 100],
  ['form1', '初识器型', '做出一种经典器型', 40, s => forms(s) >= 1],
  ['form5', '器型在胸', '做出 5 种经典器型', 200, s => forms(s) >= 5],
  ['form12', '百瓶谱', '做齐全部经典器型', 2000, s => forms(s) >= FORMS.length],
  ['order1', '头一单', '交出一份订单', 40, s => s.stats.orders >= 1],
  ['order10', '有口皆碑', '交出 10 份订单', 400, s => s.stats.orders >= 10],
  ['star5', '分毫不差', '5 份订单拿满三星', 400, s => s.stats.stars >= 5],
  ['shout', '好嗓门', '一场拍卖三次都喝中', 80, s => s.stats.shout >= 1],
  ['best200', '一鸣惊人', '单件拍出 200 文', 80, s => s.stats.best >= 200],
  ['best800', '价值连城', '单件拍出 800 文', 300, s => s.stats.best >= 800],
  ['best2000', '传世之作', '单件拍出 2000 文', 1000, s => s.stats.best >= 2000],
  ['keep1', '舍不得卖', '收藏一件作品', 30, s => s.shelf.length >= 1],
  ['keep10', '满架生辉', '架上摆着 10 件', 300, s => s.shelf.length >= 10],
  ['mat10', '材料不少', '拥有 10 种材料', 50, s => mats(s) >= 10],
  ['mat25', '家底殷实', '拥有 25 种材料', 300, s => mats(s) >= 25],
  ['matAll', '应有尽有', '买齐全部材料', 3000, s => mats(s) >= ITEMS.length],
].map(([id, name, how, prize, test]) => ({ id, name, how, prize, test }));

// 结算新达成的成就和升级，返回要告诉玩家的话
export function award(before, state) {
  let s = state; const news = [];
  for (const d of DEEDS) if (!s.deeds.includes(d.id) && d.test(s)) { s = { ...s, deeds: [...s.deeds, d.id], money: s.money + d.prize }; news.push({ title: d.name, text: `${d.how}，赏 ${d.prize} 文` }); }
  for (let r = rankOf(before.fame) + 1; r <= rankOf(s.fame); r++) { const gift = r * 60; s = { ...s, money: s.money + gift }; news.push({ title: `升为${RANKS[r].name}`, text: `买家出价更高了，赏 ${gift} 文`, big: true }); }
  return { state: s, news };
}
