// Етап 4. Графіки на Canvas: лінійна/логарифмічна вісь Y, маркери, пунктир, підписи, легенда, автомасштабування
const SUP = n => String(n).replace(/-/g, '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
function niceTicks(min, max, n) {
  const raw = (max - min) / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), nr = raw / mag;
  const step = (nr < 1.5 ? 1 : nr < 3 ? 2 : nr < 7 ? 5 : 10) * mag, t = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + step * 1e-9; v += step) t.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return { t, step };
}
const fmtT = (v, step) => v.toFixed(Math.max(0, -Math.floor(Math.log10(step) + 1e-9)));
const LOGMIN = 1e-18, lg = y => Math.log10(Math.max(y, LOGMIN));

// Автоматичне масштабування: min/max обчислюються за всіма видимими даними (у log-режимі — у декадах)
function autoView(s) {
  let xs = [], ys = [];
  s.series.forEach(q => q.pts.forEach(p => { if (isFinite(p[0]) && isFinite(p[1])) { xs.push(p[0]); ys.push(s.logY ? lg(p[1]) : p[1]); } }));
  (s.hlines || []).forEach(h => ys.push(s.logY ? lg(h.y) : h.y));
  if (!xs.length) { xs = [0, 1]; ys = [0, 1]; }
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (x1 - x0 < 1e-9) { x0 -= 1; x1 += 1; }
  const px = s.intX ? 0.5 : (x1 - x0) * 0.03;
  if (s.logY) { if (y1 - y0 < 1.2) { const c = (y0 + y1) / 2; y0 = c - 0.6; y1 = c + 0.6; } y0 -= 0.25; y1 += 0.25; }
  else { if (y1 - y0 < 1e-9) { y0 -= 1; y1 += 1; } const py = (y1 - y0) * 0.08; y0 -= py; y1 += py; }
  return { xmin: x0 - px, xmax: x1 + px, ymin: y0, ymax: y1 };
}
function marker(c, x, y, type, r, color, hollow) {
  c.beginPath();
  if (type === 'square') c.rect(x - r, y - r, 2 * r, 2 * r);
  else if (type === 'tri') { c.moveTo(x, y - r * 1.2); c.lineTo(x + r * 1.1, y + r * .8); c.lineTo(x - r * 1.1, y + r * .8); c.closePath(); }
  else if (type === 'diamond') { c.moveTo(x, y - r * 1.3); c.lineTo(x + r * 1.1, y); c.lineTo(x, y + r * 1.3); c.lineTo(x - r * 1.1, y); c.closePath(); }
  else c.arc(x, y, r, 0, 7);
  c.lineWidth = 1.6; c.strokeStyle = color;
  if (hollow) c.stroke(); else { c.fillStyle = color; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke(); }
}
class Plot {
  constructor(cv, compact) { this.cv = cv; this.ctx = cv.getContext('2d'); this.compact = !!compact; this.resize(); }
  resize() { const r = this.cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; this.W = r.width; this.H = r.height; this.cv.width = r.width * d; this.cv.height = r.height * d; this.ctx.setTransform(d, 0, 0, d, 0, 0); }
  draw(s, v) {
    const c = this.ctx, W = this.W, H = this.H, k = this.compact, L = s.logY;
    const m = this.m = { l: k ? 44 : 62, r: 14, t: k ? 24 : (s.legend ? 46 : 26), b: k ? 28 : 42 }; this.v = v; this.s = s;
    this.px = x => m.l + (x - v.xmin) / (v.xmax - v.xmin) * (W - m.l - m.r);
    this.py = y => H - m.b - ((L ? lg(y) : y) - v.ymin) / (v.ymax - v.ymin) * (H - m.t - m.b);
    this.inv = mx => v.xmin + (mx - m.l) / (W - m.l - m.r) * (v.xmax - v.xmin);
    c.clearRect(0, 0, W, H); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.font = (k ? 10 : 12) + 'px system-ui,sans-serif';
    const X = niceTicks(v.xmin, v.xmax, k ? 4 : 9);
    c.lineWidth = 1; c.strokeStyle = '#e3e6ea'; c.fillStyle = '#555'; c.textAlign = 'center'; c.textBaseline = 'top';
    X.t.forEach(t => { const x = this.px(t); c.beginPath(); c.moveTo(x, m.t); c.lineTo(x, H - m.b); c.stroke(); c.fillText(fmtT(t, Math.max(X.step, 1e-9)), x, H - m.b + 5); });
    c.textAlign = 'right'; c.textBaseline = 'middle';
    const yy = u => H - m.b - (u - v.ymin) / (v.ymax - v.ymin) * (H - m.t - m.b);
    if (L) {
      const span = v.ymax - v.ymin, a = Math.ceil(v.ymin), b = Math.floor(v.ymax), stepD = Math.max(1, Math.ceil(span / (k ? 5 : 9)));
      for (let e = Math.floor(v.ymin) - 1; e <= b; e++) {
        if (span <= 5) for (let q = 2; q <= 9; q++) { const u = e + Math.log10(q); if (u > v.ymin && u < v.ymax) { c.strokeStyle = '#f0f2f4'; c.beginPath(); c.moveTo(m.l, yy(u)); c.lineTo(W - m.r, yy(u)); c.stroke(); } }
        if (e >= a && e <= b) { const y = yy(e); c.strokeStyle = '#d5d9de'; c.beginPath(); c.moveTo(m.l, y); c.lineTo(W - m.r, y); c.stroke(); if ((e - a) % stepD === 0) c.fillText('10' + SUP(e), m.l - 6, y); }
      }
    } else { const Y = niceTicks(v.ymin, v.ymax, k ? 4 : 7); Y.t.forEach(t => { const y = yy(t); c.strokeStyle = '#e3e6ea'; c.beginPath(); c.moveTo(m.l, y); c.lineTo(W - m.r, y); c.stroke(); c.fillText(fmtT(t, Y.step), m.l - 6, y); }); }
    c.strokeStyle = '#333'; c.strokeRect(m.l, m.t, W - m.l - m.r, H - m.t - m.b);
    if (!k) { c.fillStyle = '#222'; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(s.xlabel || 'x', (m.l + W - m.r) / 2, H - 2);
      c.save(); c.translate(13, (m.t + H - m.b) / 2); c.rotate(-Math.PI / 2); c.textBaseline = 'top'; c.fillText(s.ylabel || 'y', 0, 0); c.restore(); }
    c.save(); c.beginPath(); c.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); c.clip();
    (s.hlines || []).forEach(h => { const y = this.py(h.y); c.setLineDash([6, 4]); c.strokeStyle = h.color; c.lineWidth = 1.6; c.beginPath(); c.moveTo(m.l, y); c.lineTo(W - m.r, y); c.stroke(); c.setLineDash([]); });
    s.series.forEach(q => {
      if (q.line !== false && q.pts.length > 1) { c.strokeStyle = q.color; c.lineWidth = q.width || (k ? 1.6 : 2.2); c.setLineDash(q.dash || []); c.beginPath(); q.pts.forEach((p, i) => { const x = this.px(p[0]), y = this.py(p[1]); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); c.setLineDash([]); }
      if (q.marker) q.pts.forEach(p => marker(c, this.px(p[0]), this.py(p[1]), q.marker, (q.size || 5) * (k ? .7 : 1), q.color, q.hollow));
      if (q.endMark && q.pts.length) { const p = q.pts[q.pts.length - 1]; marker(c, this.px(p[0]), this.py(p[1]), 'circle', k ? 3.5 : 5, q.color, false); }
    });
    (s.labels || []).forEach(l => { c.fillStyle = l.color; c.font = 'bold 12px system-ui,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText(l.text, this.px(l.x) + 7, this.py(l.y) - 5 - (l.dy || 0)); });
    if (s.guideX != null) { c.setLineDash([4, 4]); c.strokeStyle = '#888'; c.lineWidth = 1; c.beginPath(); c.moveTo(this.px(s.guideX), m.t); c.lineTo(this.px(s.guideX), H - m.b); c.stroke(); c.setLineDash([]); }
    c.restore();
    if (s.title) { c.fillStyle = '#111'; c.font = 'bold ' + (k ? 11 : 13) + 'px system-ui,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(s.title, m.l + 4, 4); }
    if (s.legend && !k) {
      c.font = '12px system-ui,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; let x = m.l + 4; const y = 32;
      s.legend.forEach(l => { c.strokeStyle = c.fillStyle = l.color; c.lineWidth = 2.2;
        if (l.dash) { c.setLineDash([5, 3]); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 20, y); c.stroke(); c.setLineDash([]); }
        else { if (l.line !== false) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 20, y); c.stroke(); } if (l.marker) marker(c, x + 10, y, l.marker, 4.5, l.color, l.hollow); }
        c.fillStyle = '#222'; c.fillText(l.text, x + 26, y); x += 26 + c.measureText(l.text).width + 14; });
    }
  }
}
