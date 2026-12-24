// 全部音效由代码生成。第一次触摸之后才能出声（浏览器的规定）。
import { createMusic } from './music.js';
let tune, playing = true, ac, out, noise, hum, squish, on = true;
function start() { try { open(); } catch { /* 没有声音也要能玩 */ } }
function open() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  ac = new A(); out = ac.createGain(); out.gain.value = on ? .7 : 0; out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  tune = createMusic(ac, out); tune.play(playing);
  hum = loop('lowpass', 130, 1); squish = loop('bandpass', 520, 1.4);
}
function loop(type, freq, q) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
  s.connect(f).connect(g).connect(out); s.start();
  return { f, g };
}
function tone(freq, at, len, vol, type = 'sine') {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .05);
}
function puff(freq, at, len, vol) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + at;
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + .05);
}
const safe = f => (...a) => { try { if (ac) f(...a); } catch { /* 没有声音也要能玩 */ } };
export const sound = {
  start,
  mute(m) { on = !m; if (out) out.gain.setTargetAtTime(on ? .7 : 0, ac.currentTime, .03); },
  music(p) { playing = p; tune?.play(p); },
  pause: safe(p => p ? ac.suspend() : ac.resume()),
  wheel: safe(v => hum.g.gain.setTargetAtTime(v ? .16 : 0, ac.currentTime, .3)),
  clay: safe(v => { squish.g.gain.setTargetAtTime(Math.min(.35, v), ac.currentTime, .04); squish.f.frequency.setTargetAtTime(380 + v * 1200, ac.currentTime, .05); }),
  tap: safe(() => { tone(1500, 0, .07, .08); }),
  brush: safe(() => puff(2600, 0, .16, .16)),
  door: safe(() => { puff(120, 0, .35, 1.2); tone(70, 0, .3, .5); }),
  fire: safe(sec => { for (let t = 0; t < sec; t += .05 + Math.random() * .12) puff(300 + Math.random() * 1500, t, .06 + Math.random() * .2, .12 + Math.random() * .2); }),
  ring: safe(() => { for (const [f, v] of [[1046, .22], [2093, .09], [3310, .05]]) tone(f, 0, 1.6, v); }),
  bid: safe(() => { tone(620 + Math.random() * 160, 0, .12, .16, 'triangle'); puff(900, 0, .08, .1); }),
  knock: safe(() => { puff(420, 0, .07, .5); tone(210, 0, .09, .25); }),
  gavel: safe(() => { for (const t of [0, .16]) { puff(300, t, .14, 1.4); tone(135, t, .2, .7); } for (let i = 0; i < 9; i++) puff(1500 + Math.random() * 1500, .35 + Math.random() * .7, .04, .16); }),
  shout: safe(good => { if (good) { tone(784, 0, .16, .18, 'triangle'); tone(1175, .1, .3, .2, 'triangle'); } else tone(196, 0, .25, .2, 'triangle'); }),
  fame: safe(() => { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * .11, .7, .16, 'triangle')); }),
  coins: safe(() => { for (let i = 0; i < 6; i++) tone(1900 + Math.random() * 1500, i * .07, .22, .11, 'triangle'); }),
};
