/* Canvas map for the Beute-Atlas: vector land, Open GTA 6 Map tiles, markers, pan / pinch / wheel zoom, tap hit-testing.
   The app hands in its data through callbacks; this file knows nothing about filters or the UI. */
function createMap(cv, o) {
const TILE = "https://fbritoferreira.github.io/gta6/tiles/night/";
let landPath = null, bounds = [0, 0, 1024, 1024];
const ctx = cv.getContext("2d");
let W = 0, H = 0, dpr = 1, s = 1, ox = 0, oy = 0, minS = .2, inited = false, queued = false;
const tiles = new Map();
function fit() {
  const [x0, y0, x1, y1] = bounds, top = 110;
  s = Math.min(W / (x1 - x0), (H - top - 20) / (y1 - y0)) * .96; minS = s * .7;
  ox = (W - (x1 - x0) * s) / 2 - x0 * s; oy = top + (H - top - (y1 - y0) * s) / 2 - y0 * s;
  draw();
}
function resize() {
  const r = cv.getBoundingClientRect();
  if (!r.width) return;
  const cx = W / 2, cy = H / 2;
  W = r.width; H = r.height; dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  if (!inited && landPath) { inited = true; fit(); return; }
  ox += W / 2 - cx; oy += H / 2 - cy; draw();
}
function zoomAt(f, cx, cy) {
  const ns = Math.max(minS, Math.min(60, s * f));
  ox = cx - (cx - ox) * ns / s; oy = cy - (cy - oy) * ns / s; s = ns; draw();
}
function center(l, sc) {
  if (sc) s = Math.max(s, sc);
  ox = W / 2 - l.x * s; oy = H * .32 - l.y * s; draw();
}
function tile(z, x, y) {
  const k = z + "/" + x + "/" + y;
  let t = tiles.get(k);
  if (!t) {
    t = {img: new Image(), ok: false};
    t.img.onload = () => { t.ok = true; draw(); };
    t.img.onerror = () => { t.err = true; };
    t.img.src = `${TILE}${z}/${z},${y},${x}.webp`;
    tiles.set(k, t);
    if (tiles.size > 400) tiles.delete(tiles.keys().next().value);
  }
  return t;
}
function draw() { if (!queued) { queued = true; requestAnimationFrame(paint); } }
function rad() { return Math.max(3.5, Math.min(9, 2.2 + s * .9)); }
function paint() {
  queued = false;
  if (!W) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#0b2540"; ctx.fillRect(0, 0, W, H);
  if (landPath) {
    ctx.save(); ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
    ctx.fillStyle = "#241d44"; ctx.fill(landPath, "evenodd");
    ctx.lineWidth = 1 / s; ctx.strokeStyle = "rgba(45,226,230,.45)"; ctx.stroke(landPath);
    ctx.restore();
  }
  if (o.tilesOn() && navigator.onLine !== false) {
    const z = Math.max(0, Math.min(5, Math.ceil(Math.log2(s * dpr / 4)))), n = 4 * 2 ** z, ts = 1024 / n;
    const x0 = Math.max(0, Math.floor(-ox / s / ts)), x1 = Math.min(n - 1, Math.floor((W - ox) / s / ts));
    const y0 = Math.max(0, Math.floor(-oy / s / ts)), y1 = Math.min(n - 1, Math.floor((H - oy) / s / ts));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = tile(z, x, y);
      if (t.ok) ctx.drawImage(t.img, x * ts * s + ox, y * ts * s + oy, ts * s + .5, ts * s + .5);
    }
  }
  const r = rad();
  ctx.lineWidth = 1.5;
  for (const l of o.items()) {
    if (!l.v) continue;
    const x = l.x * s + ox, y = l.y * s + oy;
    if (x < -10 || y < -10 || x > W + 10 || y > H + 10) continue;
    ctx.beginPath(); ctx.arc(x, y, o.isFound(l.id) ? r * .7 : r, 0, 6.2832);
    if (o.isFound(l.id)) { ctx.strokeStyle = "#2de2e6"; ctx.stroke(); }
    else { ctx.fillStyle = o.color(l); ctx.fill(); ctx.strokeStyle = "#120d24"; ctx.stroke(); }
  }
  const sel = o.selected();
  if (sel) {
    const x = sel.x * s + ox, y = sel.y * s + oy;
    ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 6.2832); ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.stroke();
  }
}
function hit(px, py) {
  let best = null, bd = Math.max(16, rad() + 8);
  for (const l of o.items()) {
    if (!l.v) continue;
    const d = Math.hypot(l.x * s + ox - px, l.y * s + oy - py);
    if (d < bd) { bd = d; best = l; }
  }
  return best;
}
const pts = new Map();
let down = null, moved = false, pinch = null;
const pos = e => { const r = cv.getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top}; };
cv.addEventListener("pointerdown", e => {
  cv.setPointerCapture(e.pointerId);
  const p = pos(e); pts.set(e.pointerId, p);
  if (pts.size === 1) { down = {x: p.x, y: p.y, t: Date.now()}; moved = false; }
  if (pts.size === 2) {
    const [a, b] = [...pts.values()];
    pinch = {d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, s, ox, oy}; moved = true;
  }
});
cv.addEventListener("pointermove", e => {
  const p0 = pts.get(e.pointerId); if (!p0) return;
  const p = pos(e);
  if (pts.size === 1) {
    ox += p.x - p0.x; oy += p.y - p0.y;
    if (down && Math.hypot(p.x - down.x, p.y - down.y) > 6) moved = true;
    pts.set(e.pointerId, p); draw(); return;
  }
  pts.set(e.pointerId, p);
  if (pinch && pts.size === 2) {
    const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const ns = Math.max(minS, Math.min(60, pinch.s * d / pinch.d));
    ox = mx - (pinch.mx - pinch.ox) * ns / pinch.s; oy = my - (pinch.my - pinch.oy) * ns / pinch.s; s = ns; draw();
  }
});
const up = e => {
  if (!pts.has(e.pointerId)) return;
  const p = pos(e); pts.delete(e.pointerId);
  if (pts.size < 2) pinch = null;
  if (pts.size === 0 && !moved && down && Date.now() - down.t < 500) { const l = hit(p.x, p.y); o.onTap(l); }
  if (pts.size === 1) { const q = [...pts.values()][0]; down = {x: q.x, y: q.y, t: 0}; }
};
cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
cv.addEventListener("wheel", e => { e.preventDefault(); const p = pos(e); zoomAt(Math.exp(-e.deltaY * .0015), p.x, p.y); }, {passive: false});
new ResizeObserver(resize).observe(cv);

function setLand(path, b) { landPath = path; bounds = b; inited = false; resize(); }
return {draw, fit, center, resize, setLand, zoomIn: () => zoomAt(1.6, W / 2, H / 2), zoomOut: () => zoomAt(1 / 1.6, W / 2, H / 2)};
}
