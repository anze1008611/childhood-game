// 三维场景：转盘、泥坯、灯光，以及把手指位置换算到泥坯上。
import * as T from './vendor/three.min.js';
import { RINGS, newLump } from './rules.js';
import { byId } from './catalog.js';
import { paintTo } from './paint-texture.js';

const SEG = 80, WALL = .07, TAU = Math.PI * 2, TILT = .2;

function ribbon(rows) { // rows 行、每行 SEG+1 个点的筒状网格
  const g = new T.BufferGeometry(), n = rows * (SEG + 1), uv = new Float32Array(n * 2), idx = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j <= SEG; j++) {
    const k = i * (SEG + 1) + j;
    uv[k * 2] = j / SEG; uv[k * 2 + 1] = i / (rows - 1);
    if (i < rows - 1 && j < SEG) idx.push(k, k + 1, k + SEG + 1, k + 1, k + SEG + 2, k + SEG + 1);
  }
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
const SIN = [], COS = [];
for (let j = 0; j <= SEG; j++) { SIN.push(Math.sin(j / SEG * TAU)); COS.push(Math.cos(j / SEG * TAU)); }

function lathe(g, pts) { // pts：[半径, 高] 沿轮廓排列，外侧在前进方向的右边
  const p = g.attributes.position.array, m = g.attributes.normal.array;
  let k = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nr = b[1] - a[1], ny = a[0] - b[0];
    const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
    for (let j = 0; j <= SEG; j++, k += 3) {
      p[k] = pts[i][0] * SIN[j]; p[k + 1] = pts[i][1]; p[k + 2] = pts[i][0] * COS[j];
      m[k] = nr * SIN[j]; m[k + 1] = ny; m[k + 2] = nr * COS[j];
    }
  }
  g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
}

const LIP = 6, IN = 24;
function insidePts({ r, h }) {
  const out = [], top = r[RINGS - 1], w = WALL / 2;
  for (let i = 0; i <= LIP; i++) { const a = i / LIP * Math.PI; out.push([top - w + Math.cos(a) * w, h + Math.sin(a) * w]); }
  for (let i = 1; i <= IN; i++) {
    const y = h + (.1 - h) * i / IN, f = y / h * (RINGS - 1), k = Math.min(RINGS - 2, Math.floor(f));
    out.push([Math.max(.03, r[k] + (r[k + 1] - r[k]) * (f - k) - WALL), y]);
  }
  out.push([.001, .08]);
  return out;
}

function grooves() { // 手指留下的横向细纹和泥点
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    x.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .13})`;
    x.fillRect(0, Math.random() * 512, 512, 1 + Math.random() * 4);
  }
  for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .3})`; x.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 5, 1 + Math.random() * 1.5); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

function room(renderer) { // 供瓷面反光用的小房间：一扇大窗、一盏暖灯
  const s = new T.Scene(), box = new T.BoxGeometry(1, 1, 1);
  const add = (color, k, pos, size, side = T.DoubleSide) => { const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), side })); m.position.set(...pos); m.scale.set(...size); s.add(m); };
  add('#b39a72', .55, [0, 0, 0], [12, 9, 12], T.BackSide);
  add('#4b3128', .5, [0, -4.3, 0], [11.8, .2, 11.8]);
  for (const x of [-1.1, 1.1]) for (const y of [.2, 2.4]) add('#f3fbff', 9, [-5.8, 1 + y, x + 2], [.1, 1.9, 1.9]);
  add('#ffd9a8', 5, [5.6, 2.6, 2.5], [.1, 1.4, 2.6]);
  add('#ffffff', 2.4, [0, 4.3, 1], [4, .1, 3]);
  const p = new T.PMREMGenerator(renderer), rt = p.fromScene(s, .03);
  p.dispose();
  return rt.texture;
}

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, .5, 40);
  scene.environment = room(renderer); scene.environmentIntensity = .75;
  const sun = new T.DirectionalLight('#fff6e6', 2.1);
  sun.position.set(-3.6, 5.6, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 3.6, bottom: -2.4, near: 1, far: 14 });
  scene.add(sun);

  const bump = grooves();
  const paint = document.createElement('canvas'); paint.width = 1536; paint.height = 1024;
  const map = new T.CanvasTexture(paint); map.colorSpace = T.SRGBColorSpace; map.wrapS = T.RepeatWrapping; map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let shine = null;
  const skin = o => new T.MeshPhysicalMaterial({ bumpMap: bump, emissive: '#ff5a14', emissiveIntensity: 0, ...o });
  const outM = skin({ map }), inM = skin({ side: T.DoubleSide });
  const outG = ribbon(RINGS), inG = ribbon(LIP + IN + 2);
  const pot = new T.Group(), body = new T.Mesh(outG, outM), inner = new T.Mesh(inG, inM);
  for (const m of [body, inner]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; pot.add(m); }

  const wheel = new T.Group(), wood = new T.MeshStandardMaterial({ color: '#6b4a3a', roughness: .62, bumpMap: bump, bumpScale: 2 });
  const disc = new T.Mesh(new T.LatheGeometry([[0, -.16], [1.3, -.16], [1.38, -.11], [1.38, -.05], [1.33, 0], [1.1, 0], [1.09, -.012], [1.05, -.012], [1.04, 0], [0, 0]].map(p => new T.Vector2(...p)), 96), wood);
  disc.receiveShadow = disc.castShadow = true; wheel.add(disc);
  const peg = new T.Mesh(new T.CylinderGeometry(.045, .045, .02, 20), new T.MeshStandardMaterial({ color: '#2c1c17' })); peg.position.set(1.21, .005, 0); wheel.add(peg);
  const stand = new T.Mesh(new T.CylinderGeometry(.42, .55, 1.4, 48), new T.MeshStandardMaterial({ color: '#3b5a54', roughness: .5 })); stand.position.y = -.85;
  const turn = new T.Group(); turn.add(pot, wheel); scene.add(turn, stand);

  // 照着捏的红色虚线
  const guide = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: '#c22f1a', transparent: true, opacity: .85, depthTest: false, side: T.DoubleSide }));
  guide.visible = false; guide.renderOrder = 9; scene.add(guide);
  function trace({ r, h }) {
    const p = [], W = .014, at = i => [r[i], h * i / (RINGS - 1)];
    const quad = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * W, ny = (b[0] - a[0]) / l * W;
      for (const s of [1, -1]) for (const [q, k] of [[a, 1], [b, 1], [b, -1], [a, 1], [b, -1], [a, -1]]) p.push((q[0] + nx * k) * s, q[1] + ny * k, 0); };
    for (let i = 0; i < RINGS - 1; i++) if (i % 4 < 3) quad(at(i), at(i + 1));
    for (let x = 0; x < r[RINGS - 1]; x += .12) quad([x, h], [Math.min(x + .07, r[RINGS - 1]), h]);
    guide.geometry.dispose(); guide.geometry = new T.BufferGeometry(); guide.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); guide.frustumCulled = false;
  }

  let target = newLump(), shown = newLump(), speed = 4.5, spin = 4.5, slide = 0, slideTo = 0, glow = 0, dirty = true, stale = true, clay = byId.plain, fired = false, strokes = [];

  function repaint() {
    paintTo(paint, { shape: target, strokes, base: fired ? clay.fired : clay.wet });
    map.needsUpdate = true;
    const gold = strokes.some(s => byId[s.color].metal);
    if (gold) {
      if (!shine) { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; shine = new T.CanvasTexture(c); shine.wrapS = T.RepeatWrapping; }
      paintTo(shine.image, { shape: target, strokes, metal: true }); shine.needsUpdate = true;
      const g = shine.image.getContext('2d'); g.globalCompositeOperation = 'lighten'; g.fillStyle = '#004800'; g.fillRect(0, 0, 1024, 512); g.globalCompositeOperation = 'source-over';
    }
    const was = !!outM.metalnessMap;
    outM.metalnessMap = outM.roughnessMap = gold ? shine : null;
    outM.metalness = gold ? 1 : 0;
    if (was !== gold) outM.needsUpdate = true;
    inM.color.set(fired ? clay.fired : clay.wet);
    const matte = !!clay.matte;
    for (const m of [outM, inM]) {
      m.roughness = fired ? (matte ? .5 : .3) : .42; m.clearcoat = fired ? (matte ? .25 : .9) : .35; m.clearcoatRoughness = fired ? .06 : .3; m.bumpScale = fired ? .5 : 2.6;
    }
    if (gold) outM.roughness = 1;
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const k = 2 * Math.tan(camera.fov * Math.PI / 360), d = Math.max(4.15 / k, 2.95 / k / camera.aspect);
    camera.position.set(0, 1.36 + Math.sin(TILT) * d, Math.cos(TILT) * d); camera.lookAt(0, 1.36, 0);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  new ResizeObserver(resize).observe(canvas); resize();

  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 0, 1), 0), at = new T.Vector3(), ndc = new T.Vector2();
  // 手指落在深度为 z 的竖直平面上的位置
  function onPlane(px, py, z) {
    const b = canvas.getBoundingClientRect();
    ndc.set((px - b.left) / b.width * 2 - 1, 1 - (py - b.top) / b.height * 2);
    ray.setFromCamera(ndc, camera); plane.constant = -z;
    return ray.ray.intersectPlane(plane, at) ? { x: at.x, y: at.y, z } : { x: 0, y: 0, z };
  }
  // 手指碰到的瓶身表面
  function touch(px, py) {
    let z = 0, p, r = 0;
    for (let i = 0; i < 8; i++) {
      p = onPlane(px, py, z);
      r = target.r[Math.round(Math.min(1, Math.max(0, p.y / target.h)) * (RINGS - 1))];
      z = (z + Math.sqrt(Math.max(0, r * r - p.x * p.x))) / 2;
    }
    return { ...p, r, t: p.y / target.h };
  }

  // 手机切到后台太久，显卡可能丢掉画面；进度已存好，重新打开即可
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    // 泥有分量：形状稍慢半拍跟上手指
    const k = 1 - Math.exp(-dt * 13);
    let moving = Math.abs(target.h - shown.h);
    shown.h += (target.h - shown.h) * k;
    for (let i = 0; i < RINGS; i++) { const d = target.r[i] - shown.r[i]; shown.r[i] += d * k; moving += Math.abs(d); }
    if (moving > 1e-4 || dirty) { lathe(outG, shown.r.map((r, i) => [r, shown.h * i / (RINGS - 1)])); lathe(inG, insidePts(shown)); }
    if (stale) { repaint(); stale = false; }
    dirty = false;
    speed += (spin - speed) * Math.min(1, dt * 3);
    turn.rotation.y = (turn.rotation.y + speed * dt) % TAU;
    slide += (slideTo - slide) * Math.min(1, dt * 11);
    turn.position.x = slide; stand.position.x = slide;
    outM.emissiveIntensity = inM.emissiveIntensity = glow; glow *= Math.exp(-dt * 1.5);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  return {
    touch, onPlane,
    set(s, isFired, list = s.strokes) {
      // 贴图又大又慢，只有颜色真的变了才重画；捏泥时不用画
      if (clay !== byId[s.clay] || fired !== isFired || strokes !== list || (list.length && target !== s.shape)) stale = true;
      target = s.shape; clay = byId[s.clay]; fired = isFired; strokes = list;
    },
    snap() { shown = { r: target.r.slice(), h: target.h }; dirty = true; },
    spin(v) { spin = v; },
    guide(shape) { guide.visible = !!shape; if (shape) trace(shape); },
    heat() { glow = 1.6; },
    leave() { slideTo = 5; },
    enter() { slide = -5; slideTo = 0; },
    // 给收藏的作品拍一张小照片：借用同一个场景，拍完立刻复原
    photo(p, w, h) {
      const was = { target, shown, clay, fired, strokes, x: turn.position.x, y: turn.rotation.y, glow: outM.emissiveIntensity, size: [canvas.clientWidth, canvas.clientHeight] };
      const cam = camera.position.clone(), aspect = camera.aspect, ratio = renderer.getPixelRatio();
      target = shown = p.shape; clay = byId[p.clay]; fired = true; strokes = p.strokes;
      lathe(outG, shown.r.map((r, i) => [r, shown.h * i / (RINGS - 1)])); lathe(inG, insidePts(shown)); repaint();
      const lines = guide.visible; guide.visible = wheel.visible = stand.visible = false; turn.position.x = 0; turn.rotation.y = .4; outM.emissiveIntensity = inM.emissiveIntensity = 0;
      const tall = Math.max(p.shape.h + .5, (Math.max(...p.shape.r) * 2 + .3) * h / w), d = tall / (2 * Math.tan(camera.fov * Math.PI / 360));
      camera.aspect = w / h; camera.position.set(0, p.shape.h / 2 + Math.sin(TILT) * d, Math.cos(TILT) * d); camera.lookAt(0, p.shape.h / 2, 0); camera.updateProjectionMatrix();
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.render(scene, camera);
      const out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d').drawImage(canvas, 0, 0);
      ({ target, shown, clay, fired, strokes } = was);
      guide.visible = lines; wheel.visible = stand.visible = true; turn.position.x = was.x; turn.rotation.y = was.y; outM.emissiveIntensity = inM.emissiveIntensity = was.glow;
      camera.aspect = aspect; camera.position.copy(cam); resize(); renderer.setPixelRatio(ratio); renderer.setSize(...was.size, false);
      lathe(outG, shown.r.map((r, i) => [r, shown.h * i / (RINGS - 1)])); lathe(inG, insidePts(shown)); repaint(); renderer.render(scene, camera);
      return out;
    },
  };
}
