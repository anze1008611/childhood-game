// 存档。每次改动立刻写进本机；在试玩页面里再抄一份到用户自己的私人空间，换个浏览器也能接着玩。
import { load } from './rules.js';
const KEY = 'pottery-save';
const readLocal = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
let doc, latest, writing = false;

export function openStore(onCloud) {
  const mine = load(readLocal()), since = mine.at;
  (async () => {
    const use = window.claude?.use;
    if (!use) return;
    const [db, user] = await Promise.all([use('db'), use('user')]);
    const id = await user?.id();
    if (!db || !id) return;
    const ref = db.doc(`data/users/${id}/save`), snap = await ref.get();
    if (!snap.exists && snap.metadata?.fromCache) return; // 没读到不等于没有，不能盖掉
    const cloud = snap.exists ? load(snap.data().state) : null;
    if (cloud && cloud.at > since) { latest = cloud; writeLocal(cloud); onCloud(cloud); }
    doc = ref; push();
  })().catch(() => {});
  return mine;
}
function writeLocal(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
export function save(s) {
  latest = { ...s, at: Math.max(Date.now(), s.at + 1) };
  writeLocal(latest); push();
  return latest;
}
async function push() {
  if (!doc || writing || !latest) return;
  writing = true;
  const s = latest;
  try { await doc.set({ state: JSON.stringify(s) }); } catch { /* 本机那份还在 */ }
  await new Promise(r => setTimeout(r, 1500));
  writing = false;
  if (latest !== s) push();
}
