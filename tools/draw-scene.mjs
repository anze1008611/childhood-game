// 生成背景画：game/scene.svg（月洞窗、远山、竹园、龙窑、架子）和 game/branch.svg（窗前摇动的竹枝）
import { writeFileSync } from 'node:fs';
let seed = 20; const rnd = (a = 0, b = 1) => a + (seed = seed * 16807 % 2147483647) / 2147483647 * (b - a);
const f = v => +v.toFixed(1);
const leaf = (x, y, len, deg, color) => { // 一片竹叶
  const w = len * .1;
  return `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)})" fill="${color}" d="M0 0C${f(len * .25)} ${f(-w)} ${f(len * .6)} ${f(-w)} ${f(len)} 0C${f(len * .6)} ${f(w * .7)} ${f(len * .25)} ${f(w * .8)} 0 0Z"/>`;
};
const spray = (x, y, dir, len, colors) => [18, 48, 78, 108].map((d, i) => leaf(x, y, len * rnd(.75, 1.1), dir > 0 ? d + rnd(-8, 8) : 180 - d + rnd(-8, 8), colors[i % colors.length])).join('');
function cane(x, lean, w, stem, dark, leaves, from, to) { // 一根竹子，一节一节往上
  let s = '', y = to, cx = x;
  while (y > from) {
    const h = rnd(38, 56), nx = cx + lean * h;
    s += `<path d="M${f(cx)} ${f(y)}L${f(nx)} ${f(y - h + 2)}" stroke="${stem}" stroke-width="${w}"/><path d="M${f(nx - w * .62)} ${f(y - h + 1)}h${f(w * 1.24)}" stroke="${dark}" stroke-width="2"/>`;
    if (leaves && rnd() < .75) { const d = rnd() < .5 ? -1 : 1, bx = nx + d * rnd(14, 26), by = y - h - rnd(4, 14); s += `<path d="M${f(nx)} ${f(y - h)}L${f(bx)} ${f(by)}" stroke="${stem}" stroke-width="1.6"/>` + spray(bx, by, d, rnd(26, 40), leaves); }
    cx = nx; y -= h;
  }
  return s;
}
const ridge = (y, amp, color) => { let d = `M20 480V${y}`; for (let x = 20; x < 400; x += 38) d += `q19 ${f(-rnd(.2, 1) * amp)} 38 ${f(rnd(-.35, .35) * amp)}`; return `<path fill="${color}" d="${d}V480Z"/>`; };
const mist = (y, h, o) => `<rect x="20" y="${y}" width="380" height="${h}" fill="url(#mist)" opacity="${o}"/>`;
const far = ['#8fae86', '#9dba93'], near = ['#2f6a47', '#3f8055', '#245339'];
let garden = '';
for (const x of [78, 104, 136, 290, 318, 340]) garden += cane(x, rnd(-.05, .05), 4, '#9dba93', '#86a57d', far, 110, 440);
let front = '';
for (const [x, l, w] of [[52, .06, 10], [84, -.03, 8], [352, -.07, 10], [322, .04, 7]]) front += cane(x, l, w, w > 8 ? '#4c8a5c' : '#5d9a69', '#2c5f41', near, 90, 490);

const vase = `<g fill="#f3f4ee"><path d="M24 560c-14-15-12-36 1-44-1-8-3-12-6-15h24c-3 3-5 7-6 15 13 8 15 29 1 44Z"/><path d="M58 560c-9-4-13-13-13-23h42c0 10-4 19-13 23Z"/><path d="M340 560c-10-14-12-40 4-50v-14h12v14c16 10 14 36 4 50Z"/><path d="M372 560v-9h34v9zM369 551c-5-3-7-9-7-14h54c0 5-2 11-7 14Z"/></g><g fill="none" stroke="#28489a" stroke-width="2.6"><path d="M16 530h30M15 536h32M47 543h38M333 526h34M332 532h36M364 543h48"/><path d="M344 548c4-8 8-8 12 0M22 550c3-8 7-8 10 0"/></g>`;
const scene = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 412 915" fill="none">
<defs><linearGradient id="wall" x2="0" y2="1"><stop stop-color="#ecd9ae"/><stop offset=".55" stop-color="#d9ba82"/><stop offset="1" stop-color="#b98d58"/></linearGradient>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#f4d9a4"/><stop offset=".45" stop-color="#eee6c4"/><stop offset="1" stop-color="#b9d0b0"/></linearGradient>
<linearGradient id="mist" x2="0" y2="1"><stop stop-color="#f6f1da" stop-opacity="0"/><stop offset=".5" stop-color="#f6f1da"/><stop offset="1" stop-color="#f6f1da" stop-opacity="0"/></linearGradient>
<radialGradient id="glow"><stop offset=".8" stop-color="#fff3cf" stop-opacity=".75"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></radialGradient>
<clipPath id="moon"><circle cx="206" cy="292" r="176"/></clipPath></defs>
<path fill="url(#wall)" d="M0 0h412v915H0z"/>
<g stroke="#a87b48" stroke-opacity=".22" stroke-width="1.5">${Array.from({ length: 26 }, () => { const x = rnd(0, 380), y = rnd(100, 820); return `<path d="M${f(x)} ${f(y)}q${f(rnd(8, 24))} ${f(rnd(-5, 5))} ${f(rnd(26, 60))} ${f(rnd(-3, 3))}"/>`; }).join('')}</g>
<circle cx="206" cy="292" r="212" fill="url(#glow)"/>
<g clip-path="url(#moon)"><path fill="url(#sky)" d="M20 110h380v370H20z"/><circle cx="258" cy="186" r="27" fill="#d9583a" opacity=".85"/>
${ridge(268, 74, '#c2cfae')}${mist(236, 80, .7)}${ridge(320, 58, '#94b397')}${mist(296, 74, .75)}
<g><path fill="#5f8a72" d="M20 480v-92c60-30 110-22 170-8s130 8 210-24v124Z"/><path fill="#8d4a34" d="M136 372 226 338l9 6v12l-94 32Z"/><path fill="#4b2a20" d="m130 370 98-39 13 9-4 4-10-5-92 36Z"/><path fill="#f3a13a" d="M143 377c0-7 9-9 9 0v7l-9 3Z"/><path fill="#6b3a2b" d="M224 331v-20h9v24Z"/><path d="M229 306c-10-14 12-20 2-36s14-22 6-40" stroke="#fbf6e6" stroke-width="7" stroke-linecap="round" opacity=".75"/></g>
${garden}${mist(330, 90, .5)}${front}<path fill="#3d6d50" d="M20 480v-40c70-22 130 2 190-6s120-20 190-2v48Z"/></g>
<circle cx="206" cy="292" r="180" stroke="#5a3423" stroke-width="13"/><circle cx="206" cy="292" r="172" stroke="#8a5a3a" stroke-width="2.5"/>
<path fill="#5a3423" d="M0 560h98v9H0zM322 560h90v9h-90zM14 569h7v22h-7zM76 569h7v22h-7zM334 569h7v22h-7zM394 569h7v22h-7z"/>${vase}
</svg>`;
const branch = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 190" fill="none"><path d="M200 8C150 20 110 30 62 66M150 21c-14 22-20 40-22 62M112 36C92 40 74 38 52 30" stroke="#3f7a50" stroke-width="3.4" stroke-linecap="round"/>${[[62, 66, -1], [128, 84, -1], [128, 84, 1], [52, 30, -1], [96, 43, -1], [150, 24, 1], [142, 44, -1]].map(([x, y, d]) => spray(x, y, d, 62, near)).join('')}</svg>`;
writeFileSync(new URL('../game/scene.svg', import.meta.url), scene);
writeFileSync(new URL('../game/branch.svg', import.meta.url), branch);
