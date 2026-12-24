// 配乐：自己写的五声音阶小曲，古筝拨弦加箫，全部由代码合成，循环播放。
const BEAT = 1.02;
// 每段 16 拍：[音高, 拍数]，音高 0 是休止
export const PHRASES = [
  [[69, 1], [71, .5], [74, .5], [76, 2], [74, .5], [71, .5], [69, 1], [66, 2], [64, 1], [66, .5], [69, .5], [71, 1], [69, 1], [66, .5], [64, .5], [62, 3]],
  [[62, .5], [64, .5], [66, 1], [69, 2], [71, 1], [74, .5], [71, .5], [69, 2], [76, 1.5], [74, .5], [71, 1], [69, 1], [71, .5], [69, .5], [64, 3]],
  [[78, 2], [76, 1], [74, 1], [71, 1], [74, 1], [76, 2], [74, 1], [71, 1], [69, 1], [66, 1], [69, 4]],
  [[66, .5], [69, .5], [71, 1], [74, 1], [71, 1], [69, 1], [66, 1], [64, 2], [62, .5], [64, .5], [66, .5], [69, .5], [64, 1], [62, 1], [62, 4]],
];
const BASS = [[50, 47, 45, 50], [50, 47, 52, 45], [47, 52, 50, 45], [50, 47, 45, 50]];
const hz = m => 440 * 2 ** ((m - 69) / 12);

export function createMusic(ac, dest) {
  const out = ac.createGain(), wet = ac.createGain(), hall = ac.createConvolver();
  const tail = ac.createBuffer(2, Math.round(ac.sampleRate * 2.6), ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; }
  hall.buffer = tail; wet.gain.value = .3;
  out.connect(dest); out.connect(hall).connect(wet).connect(dest); out.gain.value = 0;

  const bank = {}, SR = 32000;
  function string(m) { // 一根弦：一小段噪声来回反射，越弹越暗
    if (bank[m]) return bank[m];
    const f = hz(m), n = Math.floor(SR / f - .5), len = Math.round(SR * 3.2), b = ac.createBuffer(1, len, SR), d = b.getChannelData(0);
    let low = 0;
    for (let i = 0; i < n; i++) { low += ((Math.random() * 2 - 1) - low) * .55; d[i] = low; }
    const mean = d.slice(0, n).reduce((a, v) => a + v, 0) / n; for (let i = 0; i < n; i++) d[i] -= mean;
    const loss = .5 * 10 ** (-3 / (f * 4.2));
    for (let i = n; i < len; i++) d[i] = (d[i - n] + (i > n ? d[i - n - 1] : 0)) * loss;
    for (let i = 0; i < 2000; i++) d[len - 1 - i] *= i / 2000;
    let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); for (let i = 0; i < len; i++) d[i] /= top;
    return bank[m] = { b, rate: f / (SR / (n + .5)) };
  }
  function pluck(m, t, vol, bend) {
    const { b, rate } = string(m), s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = b; g.gain.value = vol;
    if (bend) { s.playbackRate.setValueAtTime(rate * 2 ** (-2 / 12), t); s.playbackRate.setTargetAtTime(rate, t + .06, .05); } else s.playbackRate.value = rate;
    s.connect(g).connect(out); s.start(t);
  }
  function flute(m, t, len, vol) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g2 = ac.createGain(), g = ac.createGain(), v = ac.createOscillator(), vg = ac.createGain();
    o.frequency.value = hz(m); o2.frequency.value = hz(m) * 2; g2.gain.value = .16;
    v.frequency.value = 4.8; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(hz(m) * .007, t + Math.min(.9, len));
    v.connect(vg); vg.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .16); g.gain.setValueAtTime(vol, t + Math.max(.17, len - .2)); g.gain.linearRampToValueAtTime(0, t + len + .12);
    o.connect(g); o2.connect(g2).connect(g); g.connect(out);
    for (const x of [o, o2, v]) { x.start(t); x.stop(t + len + .2); }
  }
  // 从 t 开始弹第 k 段，返回这一段多长
  function phrase(k, t) {
    const i = k % 4, round = Math.floor(k / 4), blown = i === 2 || (i === 1 && round % 2 === 1);
    let at = t;
    PHRASES[i].forEach(([m, beats], j) => {
      const late = Math.random() * .018;
      if (blown) flute(m - 12, at, beats * BEAT, .1); // 箫低八度，更沉静
      else pluck(m, at + late, beats >= 1 ? .5 : .38, beats >= 2 && j % 2);
      at += beats * BEAT;
    });
    BASS[i].forEach((m, bar) => [0, 7, 12, 7].forEach((up, q) => {
      if (q === 3 && bar % 2) return;
      pluck(m + up, t + (bar * 4 + q) * BEAT + Math.random() * .02, q ? .15 : .28);
    }));
    if (i === 0) [62, 64, 66, 69, 71, 74].forEach((m, q) => pluck(m, t - .42 + q * .07, .1 + q * .015)); // 起头的一串刮奏
    return 16 * BEAT + (i === 3 ? 4 * BEAT : 0);
  }
  let k = 0, next = 0, timer = 0;
  const tick = () => { if (next < ac.currentTime) next = ac.currentTime + .7; if (next - ac.currentTime < 2) next += phrase(k++, next); };
  return {
    out, phrase,
    play(on) {
      out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, on ? .8 : .15);
      clearInterval(timer); timer = 0;
      if (on) { tick(); timer = setInterval(tick, 500); }
    },
  };
}
