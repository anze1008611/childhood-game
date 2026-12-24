// 画器型的剪影，订单和图鉴里用
export function outlineOf(shape, w, h, { fill = '#dcc3a0', line = '#5a3423', dashed = false } = {}) {
  const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; c.className = 'form';
  const x = c.getContext('2d'), k = Math.min((h * 2 - 14) / shape.h, (w * 2 - 14) / (2 * Math.max(...shape.r))), n = shape.r.length - 1;
  const at = (i, s) => [w + s * shape.r[i] * k, h * 2 - 7 - i / n * shape.h * k];
  x.beginPath(); for (let i = 0; i <= n; i++) x.lineTo(...at(i, -1)); for (let i = n; i >= 0; i--) x.lineTo(...at(i, 1)); x.closePath();
  if (fill) { x.fillStyle = fill; x.fill(); }
  x.lineWidth = 4; x.strokeStyle = line; x.lineJoin = 'round'; if (dashed) x.setLineDash([9, 7]); x.stroke();
  return c;
}
