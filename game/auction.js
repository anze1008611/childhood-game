// 拍卖规则。base 是估价；cap 是买家们愿意出到的最高价，吆喝得好会往上抬。
export const BIDDERS = [
  { id: 'wang', name: '王掌柜' }, { id: 'su', name: '苏小姐' }, { id: 'li', name: '李员外' }, { id: 'hu', name: '胡商' }, { id: 'chen', name: '陈公子' }, { id: 'zhao', name: '赵婆婆' },
];
export const CALLS = 3;
export function openAuction(base, rnd = Math.random) {
  const pool = [...BIDDERS], who = [];
  while (who.length < 4) who.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return { base, who, price: Math.max(1, Math.round(base * .5)), cap: Math.max(1, Math.round(base * (.94 + rnd() * .2))), leader: null, calls: CALLS, hits: 0 };
}
// 下一口价；没人再加就返回 null，可以数三二一了
export function bid(a, rnd = Math.random) {
  if (a.price >= a.cap && a.leader !== null) return null;
  const others = a.who.map((_, i) => i).filter(i => i !== a.leader), leader = others[Math.floor(rnd() * others.length)];
  const up = Math.max(1, Math.round(a.base * (.07 + rnd() * .1)));
  return { ...a, leader, price: Math.min(a.cap, a.price + up) };
}
// 吆喝：pos 是指针位置 0–1，越靠正中越好
export function shout(a, pos) {
  if (!a.calls) return null;
  const off = Math.abs(pos - .5), gain = off < .06 ? .12 : off < .17 ? .07 : 0;
  return { ...a, calls: a.calls - 1, hits: a.hits + (gain ? 1 : 0), cap: a.cap + (gain ? Math.max(1, Math.round(a.base * gain)) : 0), last: gain > .1 ? '满堂彩！' : gain ? '有人动心了' : '没人理会' };
}
