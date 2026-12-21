// Szenen für "The Girl Who Fell From the Sky". Alles ist eine Funktion der Zeit t (Sekunden).
// Szenenwechsel und Effekte hängen an Wort-Zeiten (T.lines), nicht an festen Sekunden.
const W = 1080, H = 1920, TAU = Math.PI * 2;
let T, c, S = {};
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const cv = (w, h) => { const k = document.createElement('canvas'); k.width = w; k.height = h; return k; };
const mod = (a, n) => ((a % n) + n) % n;
const word = (l, w) => T.lines[l].words[w].s;                 // Startzeit von Wort w in Zeile l
const L = l => T.lines[l].s;
const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)); a = p(a); b = p(b); return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], k))).join()})`; };

function sky(stops, g = c, w = W, h = H) { const q = g.createLinearGradient(0, 0, 0, h); stops.forEach((s, i) => q.addColorStop(Array.isArray(s) ? s[0] : i / (stops.length - 1), Array.isArray(s) ? s[1] : s)); g.fillStyle = q; g.fillRect(0, 0, w, h); }
function glow(x, y, r, rgb, a, g = c) { if (a <= 0) return; g.save(); g.globalCompositeOperation = 'screen'; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(.35, `rgba(${rgb},${a * .38})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); }
function fill(col, a = 1) { c.save(); c.globalAlpha *= a; c.fillStyle = col; c.fillRect(-200, -200, W + 400, H + 400); c.restore(); }
function limb(pts, w, col, g = c) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); }
function blob(x, y, rx, ry, col, rot = 0, g = c) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill(); }
function shake(t, a) { c.translate(Math.sin(t * 71) * a + Math.sin(t * 43) * a * .6, Math.cos(t * 63) * a + Math.sin(t * 37) * a * .6); }
function zoom(k, x = W / 2, y = H / 2) { c.translate(x, y); c.scale(k, k); c.translate(-x, -y); }

/* ---------- Vorgerenderte Ebenen ---------- */
function makeCloud(w, h, seed, lit, mid, dark) {
  const k = cv(w, h), g = k.getContext('2d'), r = rng(seed), lobes = Array.from({ length: 6 }, (_, i) => ({ x: w * (.22 + .112 * i), h: .3 + r() * .26 }));
  const puff = (x, y, R, col, a) => { const q = g.createRadialGradient(x, y, 0, x, y, R), z = v => col.replace('rgb', 'rgba').replace(')', `,${v})`); q.addColorStop(0, z(a)); q.addColorStop(.5, z(a * .6)); q.addColorStop(1, z(0)); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); };
  const spots = Array.from({ length: 900 }, (_, i) => { const l = lobes[i % 6], a = r() * TAU, d = Math.sqrt(r()); return [l.x + Math.cos(a) * d * w * .13, h * (.7 - l.h * .5) + Math.sin(a) * d * h * l.h * .52, r()]; });
  for (const [x, y, u] of spots) puff(x, y + 14, w * (.03 + .05 * u), mix(mid, dark, cl(y / h * 1.1)), .5);
  g.globalCompositeOperation = 'source-atop'; for (const [x, y, u] of spots) { const d = cl(y / h * 1.35 - .12); puff(x - 7, y - 16, w * (.014 + .03 * u * u), mix(lit, dark, d), .34 * (1 - d * .6)); }
  g.globalCompositeOperation = 'destination-in'; const m = g.createLinearGradient(0, 0, 0, h); m.addColorStop(0, '#000'); m.addColorStop(.6, '#000'); m.addColorStop(.97, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, w, h); return k;
}
function leaf(g, x, y, len, wd, rot, col) { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .45, -wd, len, 0); g.quadraticCurveTo(len * .45, wd, 0, 0); g.fill(); g.restore(); }
function frond(g, x, y, len, rot, col, bend = .9) { // Palmwedel
  let px = x, py = y, a = rot; const n = 20;
  for (let i = 0; i < n; i++) { const st = len / n, nx = px + Math.cos(a) * st, ny = py + Math.sin(a) * st, l = len * .3 * Math.sin((i + 1.5) / (n + 1) * Math.PI) + 6; leaf(g, px, py, l, l * .1 + 2, a + .95, col); leaf(g, px, py, l, l * .1 + 2, a - .95, col); limb([[px, py], [nx, ny]], 4 * (1 - i / n) + 1, col, g); px = nx; py = ny; a += bend / n * (Math.cos(rot) >= 0 ? 1 : -1); }
}
function forest(seed, w, col, o) { // Seitenansicht: Stämme, Lianen, Blätterdach, Unterholz
  const k = cv(w, H), g = k.getContext('2d'), r = rng(seed); g.fillStyle = col;
  for (let i = 0; i < o.n; i++) { const x = (i + r() * .8) * w / o.n, d = o.w * (.5 + r()), lean = (r() - .5) * 60; g.beginPath(); g.moveTo(x - d * 1.7, o.base + 10); g.quadraticCurveTo(x - d * .5, o.base - 190, x - d * .5 + lean, -20); g.lineTo(x + d * .5 + lean, -20); g.quadraticCurveTo(x + d * .5, o.base - 190, x + d * 1.8, o.base + 10); g.fill();
    if (r() < .7) { g.strokeStyle = col; g.lineWidth = 3 + r() * 5; g.beginPath(); const x2 = x + 90 + r() * 230; g.moveTo(x, r() * 200); g.quadraticCurveTo((x + x2) / 2, 700 + r() * 600, x2, r() * 300); g.stroke(); } }
  for (let i = 0; i < o.top; i++) { const x = r() * w; blob(x, r() * r() * o.canopy, 50 + r() * 90, 30 + r() * 50, col, r() * 3, g); for (let j = 0; j < 7; j++) leaf(g, x, r() * o.canopy, 40 + r() * 70, 10 + r() * 14, r() * TAU, col); }
  for (let i = 0; i < o.under; i++) { const x = r() * w, n = 5 + r() * 4 | 0, len = o.fern * (.5 + r()); for (let j = 0; j < n; j++) frond(g, x, o.base + 20, len, -Math.PI * (.12 + .76 * j / (n - 1)), col, 1.3); }
  g.fillStyle = col; g.fillRect(0, o.base, w, H - o.base); return k;
}
function canopyTop(seed, w, h, n) { // Regenwald von oben
  const k = cv(w, h), g = k.getContext('2d'), r = rng(seed); g.fillStyle = '#04140f'; g.fillRect(0, 0, w, h);
  const cols = ['#0c2f20', '#12402a', '#184d2e', '#0f3a2d', '#22592f', '#0b2a22'];
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, R = 26 + r() * r() * 75, b = cols[r() * 6 | 0]; blob(x + R * .25, y + R * .3, R * 1.05, R * 1.05, 'rgba(1,10,8,.55)', 0, g);
    for (let j = 0; j < 34; j++) { const a = r() * TAU, d = R * Math.sqrt(r()) * .85, lx = x + Math.cos(a) * d, ly = y + Math.sin(a) * d, li = cl(.5 - (Math.cos(a) + Math.sin(a)) * d / R * .45); leaf(g, lx, ly, R * .5, R * .13, a + (r() - .5), mix(b, li > .5 ? '#5f9a55' : '#03100c', Math.abs(li - .5) * .9)); } }
  return k;
}
function canopyUp(seed) { // Blick vom Waldboden nach oben
  const k = cv(W, H), g = k.getContext('2d'), r = rng(seed), cx = 560, cy = 760;
  const q = g.createRadialGradient(cx, cy, 20, cx, cy, 1200); q.addColorStop(0, '#f6ffe0'); q.addColorStop(.18, '#c6e6a4'); q.addColorStop(.5, '#3f7d4c'); q.addColorStop(1, '#07201a'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 1500; i++) { const a = r() * TAU, d = 130 + 1150 * Math.pow(r(), .75) + 50 * Math.sin(a * 5), k2 = cl(d / 1050); leaf(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 30 + 110 * k2 * r(), 8 + 22 * k2 * r(), r() * TAU, mix('#6fae5c', '#04140f', cl(k2 * 1.15 + (r() - .5) * .35))); }
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + r() * .3, d0 = 190 + r() * 260, w1 = 45 + r() * 60; g.fillStyle = mix('#123024', '#020807', r()); g.beginPath(); const p = (d, s) => [cx + Math.cos(a) * d - Math.sin(a) * s, cy + Math.sin(a) * d + Math.cos(a) * s]; g.moveTo(...p(d0, -4)); g.lineTo(...p(1500, -w1)); g.lineTo(...p(1500, w1)); g.lineTo(...p(d0, 4)); g.fill(); for (let j = 0; j < 14; j++) leaf(g, ...p(d0 + j * 14, 0), 60, 14, r() * TAU, '#0c2c1f'); }
  return k;
}

/* ---------- Figuren ---------- */
const HAIR = '#d9ae62', SKIN = '#e9b48f', DRESS = '#f6d98f';
function seatGirl(x, y, s, rot, t, up = 1) { // Sitzbank mit Mädchen, Seitenansicht
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  for (let i = 2; i >= 0; i--) { c.save(); c.translate(-i * 26, -i * 15); const b = ['#a63a34', '#6f2828', '#4c1d22'][i];
    limb([[-30, 78], [-40, 122]], 8, '#525c74'); limb([[42, 78], [50, 122]], 8, '#525c74');
    c.fillStyle = b; c.beginPath(); c.roundRect(-70, -118, 44, 190, 18); c.fill(); c.beginPath(); c.roundRect(-66, 40, 128, 38, 14); c.fill();
    c.fillStyle = 'rgba(190,215,255,.34)'; c.beginPath(); c.roundRect(-70, -118, 8, 180, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(-58, 42, 112, 5); c.restore(); }
  const f = n => Math.sin(t * 13 + n) * 7;
  for (let i = 0; i < 9; i++) { c.strokeStyle = i % 2 ? HAIR : '#b98a45'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(-14 + i * 2, -88); c.quadraticCurveTo(-22 + i * 4 + f(i), -128 * up, -36 + i * 8 + f(i + 2) * 2, -150 - (i % 3) * 12); c.stroke(); }
  limb([[-8, 32], [54, 28], [70, 70 + f(1)], [92, 96 + f(2)]], 18, SKIN); limb([[84, 100 + f(2)], [106, 100 + f(2)]], 9, '#fff');
  limb([[-8, -46], [30, -72 + f(3)], [56, -112 + f(4) * 1.5]], 13, '#cf9a78');
  c.fillStyle = DRESS; c.beginPath(); c.moveTo(-24, -56); c.quadraticCurveTo(2, -66, 12, -50); c.lineTo(14, 8); c.lineTo(48, 16); c.lineTo(44, 44); c.lineTo(-26, 44); c.fill();
  limb([[-26, 26], [18, 22]], 7, '#39435e'); limb([[-20, -54], [12, 18]], 5, '#39435e');
  limb([[-2, -46], [26, -88 + f(5)], [38, -136 + f(6) * 1.5]], 14, SKIN);
  limb([[-4, -60], [-2, -72]], 13, SKIN); blob(2, -86, 20, 23, SKIN); blob(-8, -92, 17, 20, HAIR, .3); blob(21, -84, 4, 4, SKIN);
  c.restore();
}
// Laufende Figur; pose: walk | hold (verletzter Arm) | wave
function girl(x, y, s, ph, o = {}) {
  const sil = o.sil, C = v => sil || v; c.save(); c.translate(x, y); c.scale((o.flip ? -1 : 1) * s, s); c.translate(0, -Math.abs(Math.sin(ph)) * 5);
  const leg = (p, b) => { const a = Math.sin(p) * .5, k = Math.max(0, Math.cos(p)) * .75, kx = Math.sin(a) * 44, ky = -88 + Math.cos(a) * 44, fx = kx + Math.sin(a - k) * 44, fy = ky + Math.cos(a - k) * 44; limb([[0, -88], [kx, ky], [fx, fy]], 13, C(b ? '#bb8567' : SKIN)); if (!b) limb([[fx - 5, fy + 4], [fx + 14, fy + 4]], 8, C('#fff')); else limb([[fx - 3, fy + 3], [fx + 11, fy + 3]], 8, C('#bb8567')); };
  leg(ph + Math.PI, 1); leg(ph, 0);
  limb([[0, -146], [-13, -118], [-6 - Math.sin(ph) * 14, -92]], 9, C('#bb8567'));
  c.fillStyle = C(DRESS); c.beginPath(); c.moveTo(-14, -152); c.lineTo(12, -152); c.lineTo(12, -112); c.lineTo(22, -72); c.lineTo(-22, -72); c.lineTo(-13, -112); c.fill();
  if (!sil) { c.fillStyle = 'rgba(80,50,20,.3)'; c.fillRect(-20, -84, 24, 9); blob(-4, -124, 7, 5, 'rgba(90,60,30,.35)'); }
  if (o.wave) limb([[2, -146], [24, -168], [30, -200 + o.wave * 8]], 10, C(SKIN)); else limb([[2, -146], [15, -122], [-8, -140]], 10, C(SKIN));
  limb([[-1, -154], [0, -164]], 10, C(SKIN)); blob(3, -178, 15, 17, C(SKIN)); blob(-3, -182, 15, 17, C(HAIR), .2);
  c.strokeStyle = C(HAIR); c.lineWidth = 13; c.lineCap = 'round'; c.beginPath(); c.moveTo(-10, -178); c.quadraticCurveTo(-23, -162, -17 + Math.sin(ph) * 3, -140); c.stroke(); c.restore();
}
function man(x, y, s, ph, lamp, flip) { c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); const k = '#0b0a10', a = Math.sin(ph) * 18; limb([[0, -98], [a, -50], [a - 6, 0]], 17, k); limb([[0, -98], [-a, -50], [-a - 4, 0]], 17, k); c.fillStyle = k; c.beginPath(); c.roundRect(-22, -176, 44, 88, 14); c.fill(); blob(2, -196, 17, 19, k); blob(2, -206, 33, 7, k); blob(2, -214, 18, 12, k); if (lamp) { limb([[6, -162], [34, -138], [50, -152]], 12, k); limb([[50, -152], [50, -124]], 3, k); blob(50, -112, 9, 13, '#ffe7a0'); } else limb([[4, -162], [18, -128], [8, -98]], 12, k); c.restore(); if (lamp) glow(x + (flip ? -50 : 50) * s, y - 112 * s, 330, '255,180,80', .75 + .06 * Math.sin(ph * 7)); }

/* ---------- Flugzeug (viermotoriger Turboprop) ---------- */
function plane(x, y, s, rot, t, part = 0) { // 0 ganz, 1 vorne, 2 hinten
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
  if (part) { c.beginPath(); const z = [[40, -400], [64, -46], [30, -22], [66, 2], [34, 26], [60, 60], [40, 400]]; z.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); const e = part == 1 ? 900 : -900; c.lineTo(e, 400); c.lineTo(e, -400); c.closePath(); c.clip(); }
  const m = (a, b, y0, y1) => { const q = c.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  c.fillStyle = '#4a5873'; c.beginPath(); c.moveTo(120, 6); c.lineTo(20, -96); c.lineTo(-20, -96); c.lineTo(20, 6); c.fill();
  c.fillStyle = m('#dfe7f5', '#5d6c8c', -210, 0); c.beginPath(); c.moveTo(-300, -36); c.lineTo(-398, -206); c.lineTo(-338, -206); c.quadraticCurveTo(-240, -70, -170, -44); c.fill();
  c.fillStyle = '#c2423a'; c.beginPath(); c.moveTo(-378, -172); c.lineTo(-398, -206); c.lineTo(-338, -206); c.lineTo(-314, -172); c.fill();
  c.fillStyle = m('#eef3fc', '#3c4964', -50, 52); c.beginPath(); c.moveTo(-430, -26); c.quadraticCurveTo(-300, -52, -150, -50); c.lineTo(300, -50); c.quadraticCurveTo(400, -46, 432, 2); c.quadraticCurveTo(420, 38, 300, 46); c.lineTo(-120, 46); c.quadraticCurveTo(-320, 26, -430, -26); c.fill();
  c.fillStyle = '#c2423a'; c.beginPath(); c.moveTo(-400, -14); c.lineTo(424, -7); c.lineTo(428, 3); c.lineTo(-370, -3); c.fill();
  for (let i = 0; i < 25; i++) { c.fillStyle = '#ffdf96'; c.beginPath(); c.roundRect(-245 + i * 23, -31, 10, 15, 5); c.fill(); }
  c.fillStyle = '#15203a'; c.beginPath(); c.moveTo(352, -36); c.lineTo(392, -24); c.lineTo(402, -12); c.lineTo(356, -14); c.fill();
  c.fillStyle = m('#8493b2', '#3a4660', -40, 10); c.beginPath(); c.moveTo(-330, -26); c.lineTo(-440, 6); c.lineTo(-400, 8); c.lineTo(-262, -18); c.fill();
  c.fillStyle = m('#a8b6d2', '#36425e', 0, 180); c.beginPath(); c.moveTo(142, 16); c.lineTo(10, 176); c.lineTo(-52, 178); c.lineTo(-12, 22); c.fill();
  for (const [ex, ey, es] of [[106, 62, 1], [66, 118, 1.12]]) { c.save(); c.translate(ex, ey); c.scale(es, es); c.fillStyle = m('#cfd9ec', '#3a465f', -16, 18); c.beginPath(); c.roundRect(-62, -15, 112, 31, 15); c.fill(); blob(53, 0, 5, 58, 'rgba(210,225,255,.2)'); const a = Math.sin(t * 90 + ex) * 54; limb([[53, -a], [53, a]], 5, 'rgba(225,235,255,.55)'); c.restore(); }
  c.restore();
}

/* ---------- Wetter ---------- */
function bolt(seed, x0, y0, x1, y1, a, w = 7) {
  if (a <= 0) return; const r = rng(seed), seg = (p, q, d) => { let P = [p, q]; for (let k = 0; k < 6; k++) { const n = [P[0]]; for (let i = 1; i < P.length; i++) { const A = P[i - 1], B = P[i]; n.push([(A[0] + B[0]) / 2 + (r() - .5) * d, (A[1] + B[1]) / 2 + (r() - .5) * d * .4], B); } P = n; d *= .54; } return P; };
  const main = seg([x0, y0], [x1, y1], 260), all = [[main, w]]; for (let i = 0; i < 6; i++) { const p = main[8 + r() * 44 | 0]; all.push([seg(p, [p[0] + (r() - .5) * 520, p[1] + 130 + r() * 330], 110), w * .4]); }
  soft(26, g => { for (const [p, q] of all) limb(p, q * 9, `rgba(130,150,255,${.45 * a})`, g); }); soft(8, g => { for (const [p, q] of all) limb(p, q * 3, `rgba(160,180,255,${.8 * a})`, g); }); for (const [p, q] of all) limb(p, q, `rgba(250,250,255,${a})`);
}
const flick = (t, t0) => { const d = t - t0; return d < 0 ? 0 : Math.exp(-d * 7) * (.72 + .28 * Math.sign(Math.sin(d * 48))); };
function rain(t, a, dir = 1, sp = 2600, slant = .18, n = 150) { const r = rng(5); c.save(); c.lineCap = 'round'; for (let i = 0; i < n; i++) { const z = .4 + r(), x = r() * (W + 500) - 250, y = mod(r() * 2300 + dir * t * sp * z, 2300) - 200, l = 55 * z; c.strokeStyle = `rgba(190,210,255,${a * z * .5})`; c.lineWidth = 1.8 * z; c.beginPath(); c.moveTo(x - slant * y, y); c.lineTo(x - slant * (y + l), y + l); c.stroke(); } c.restore(); }
function clouds(set, t, vx, vy, list, a = 1) { for (const [i, x, y, s, z] of list) { const k = set[i % set.length], w = k.width * s, h = k.height * s; c.globalAlpha = a; c.drawImage(k, mod(x + vx * t * z + w, W + 2 * w) - w, mod(y + vy * t * z + h, H + 2 * h) - h, w, h); } c.globalAlpha = 1; }
function motes(t, n, rgb, a, seed = 3) { const r = rng(seed); for (let i = 0; i < n; i++) { const x = mod(r() * W + Math.sin(t * .5 + i) * 40 + t * 12, W), y = mod(r() * H - t * (10 + 25 * r()), H); glow(x, y, 6 + r() * 12, rgb, a * (.4 + .6 * Math.sin(t * 2 + i * 1.7) ** 2)); } }
function soft(bl, fn) { const k = S.soft ||= cv(W / 6, H / 6), g = k.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, k.width, k.height); g.setTransform(1 / 6, 0, 0, 1 / 6, 0, 0); fn(g); c.save(); c.globalCompositeOperation = 'screen'; c.imageSmoothingQuality = 'high'; c.filter = `blur(${bl}px)`; c.drawImage(k, 0, 0, W, H); c.restore(); }
function shafts(t, a, rgb = '225,245,170') { soft(16, c => { for (let i = 0; i < 6; i++) { const x = 60 + i * 210 + Math.sin(t * .3 + i) * 25, w = 45 + (i * 37 % 60), q = c.createLinearGradient(0, 0, 0, 1550); q.addColorStop(0, `rgba(${rgb},${a * (.6 + .4 * Math.sin(t * .8 + i * 2))})`); q.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = q; c.beginPath(); c.moveTo(x, -40); c.lineTo(x + w, -40); c.lineTo(x + w * 2.6 - 330, 1550); c.lineTo(x - 420, 1550); c.fill(); } }); }
function label(txt, x, y, size, a, col = '#fff', align = 'center', sp = 0, f = 'Bold') { if (a <= 0) return; c.save(); c.globalAlpha = a; c.font = `${size}px ${f}`; c.letterSpacing = sp + 'px'; c.textAlign = align; c.fillStyle = col; c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 22; c.fillText(txt, x, y); c.restore(); }

/* ---------- Szenen ---------- */
const scenes = [
function hook(t, l, d) { // Sturz durch die Wolkenschlucht
  const surv = word(0, 13), f = Math.max(flick(t, .05), flick(t, 1.7) * .8, flick(t, surv));
  sky(['#070b1c', '#1b2a55', '#47639a', '#8fa8c9']); zoom(1.02 + l * .012 + .16 * ss(surv, surv + .35, t)); shake(t, 3);
  glow(W * .5, 1500, 1100, '150,180,235', .5);
  clouds(S.storm, l, 0, -230, [[0, -260, 300, 1, 1], [1, 520, 900, 1, 1], [2, -300, 1500, 1.05, 1]], .9);
  bolt(4, 180, -50, 330, 1150, flick(t, .05)); bolt(9, 930, -50, 800, 1300, flick(t, 1.7)); fill('#aebcff', f * .3);
  rain(t, .5, -1, 1500, -.05); glow(540, 830, 520, '170,200,255', .45);
  seatGirl(550 + Math.sin(l * .9) * 40, 830 + Math.sin(l * 1.3) * 30, 1.95, -.32 + Math.sin(l * .8) * .32, t);
  clouds(S.storm, l, 0, -900, [[2, -1080, 500, 1.5, 1], [0, 760, 1750, 1.6, 1]], .75);
  label('DECEMBER 24, 1971', W / 2, 330, 40, ss(.15, .5, t) * (1 - ss(d - .5, d, l)), '#fff', 'center', 9);
},
function flight(t, l, d) { // Fenster, dann Flugzeug im Gewitter
  const cut = word(1, 4) - .08, hit = word(1, 10);
  if (t < cut) {
    zoom(1.04 + l * .05, 540, 830); sky(['#8d9ab5', '#5c6b8c', '#27324d']); c.fillStyle = '#a93a34'; c.fillRect(-100, 1240, W + 200, 66);
    const r = rng(2); for (let i = 0; i < 60; i++) blob(60 + (i % 12) * 88, 330 + (i / 12 | 0) * 1080, 5, 5, 'rgba(20,28,48,.35)');
    for (const x of [-190, 540, 1270]) { c.fillStyle = '#dfe6f3'; c.beginPath(); c.roundRect(x - 270, 420, 540, 760, 230); c.fill(); c.fillStyle = '#5b6884'; c.beginPath(); c.roundRect(x - 238, 452, 476, 696, 205); c.fill(); c.save(); c.beginPath(); c.roundRect(x - 222, 468, 444, 664, 192); c.clip(); const q = c.createLinearGradient(0, 468, 0, 1130); q.addColorStop(0, '#ffdf9c'); q.addColorStop(1, '#a8582a'); c.fillStyle = q; c.fillRect(x - 230, 460, 470, 700);
      if (x == 540) { c.fillStyle = '#7d2c2a'; c.beginPath(); c.roundRect(310, 640, 210, 600, 60); c.fill(); c.save(); c.translate(560, 0); limb([[-6, 900], [0, 1010]], 78, '#cf936f'); c.fillStyle = DRESS; c.beginPath(); c.ellipse(-10, 1180, 190, 175, 0, 0, TAU); c.fill(); blob(-50, 860, 118, 170, '#b98a45'); 
        c.fillStyle = SKIN; c.beginPath(); c.moveTo(-60, 740); c.quadraticCurveTo(80, 700, 96, 800); c.lineTo(126, 862); c.quadraticCurveTo(124, 880, 104, 880); c.lineTo(102, 905); c.quadraticCurveTo(100, 960, 40, 958); c.quadraticCurveTo(-60, 940, -60, 740); c.fill();
        c.strokeStyle = '#4b2c22'; c.lineWidth = 6; c.lineCap = 'round'; const bl = Math.abs(l - 1) < .09; c.beginPath(); if (bl) { c.moveTo(52, 834); c.lineTo(84, 834); } else c.ellipse(70, 832, 9, 13, 0, 0, TAU); bl ? c.stroke() : (c.fillStyle = '#4b2c22', c.fill()); c.beginPath(); c.moveTo(46, 796); c.quadraticCurveTo(68, 784, 90, 796); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(76, 916); c.quadraticCurveTo(88, 920, 100, 912); c.stroke();
        c.fillStyle = HAIR; c.beginPath(); c.moveTo(94, 770); c.quadraticCurveTo(60, 660, -60, 680); c.quadraticCurveTo(-190, 700, -160, 900); c.quadraticCurveTo(-150, 1040, -90, 1060); c.quadraticCurveTo(-20, 960, -14, 850); c.quadraticCurveTo(20, 790, 94, 770); c.fill(); c.restore(); }
      c.fillStyle = 'rgba(255,255,255,.13)'; c.beginPath(); c.moveTo(x - 60, 460); c.lineTo(x + 70, 460); c.lineTo(x - 130, 1140); c.lineTo(x - 260, 1140); c.fill(); c.restore(); }
    fill('#0a1230', .3); glow(540, 800, 640, '255,190,110', .3); fill('#c5d0ff', flick(t, L(1) + .75) * .4); rain(t, .8, 1, 2300, .5);
    const a = ss(.15, .5, l); label('JULIANE KOEPCKE', 540, 330, 62, a, '#fff', 'center', 4, 'Black');
  } else {
    const u = t - cut, h = t - hit, f = Math.max(flick(t, cut + .7) * .6, flick(t, hit), h > .2 ? flick(t, hit + .25) * .7 : 0);
    sky(['#060918', '#141d42', '#32467c', '#56709c']); zoom(1 + u * .02); if (h > 0) shake(t, 22 * Math.exp(-h * 3)); 
    clouds(S.storm, u, -70, 0, [[1, 100, 150, 1, 1], [0, 900, 950, 1.1, 1.3], [2, -200, 1350, 1.2, 1.5]], .85); bolt(21, 830, -40, 960, 900, flick(t, cut + .7) * .8, 4); fill('#aab6ff', f * .4);
    plane(530 + Math.sin(u) * 15, 800 + Math.sin(u * 2.1) * 20, 1.06, -.05 + Math.sin(u * 1.7) * .025 + (h > 0 ? .16 * ss(0, .8, h) : 0), t);
    if (h > 0) { bolt(33, 760, -60, 580, 900, flick(t, hit), 12); bolt(34, 200, -60, 560, 880, flick(t, hit + .25), 8); glow(575, 910, 420, '255,150,70', .9 * ss(0, .15, h)); }
    clouds(S.storm, u, -620, 0, [[0, 700, 1250, 1.5, 1], [1, -500, 1500, 1.7, 1.3]], .75); rain(t, .8, 1, 2600, .45); fill('#fff', h > 0 ? .75 * Math.exp(-h * 12) : 0);
  }
},
function breakup(t, l, d) { // Bruch
  const b = word(2, 2) - .12, h = Math.max(0, t - b), e = 1 - Math.exp(-h * 1.6);
  sky(['#0a0a1a', '#231c40', '#5b3a55', '#a35b4a']); zoom(1.05 + l * .03); shake(t, 8 + 26 * Math.exp(-h * 3));
  clouds(S.storm, t, -120, -200, [[1, 0, 300, 1.1, 1], [2, 500, 1300, 1.2, 1]], .7); glow(520, 830, 900, '255,110,50', .55);
  plane(530 - 190 * e - h * 40, 830 + 110 * e + h * h * 90, 1.06, .11 - .75 * e, t, h ? 2 : 0); if (h) plane(530 + 170 * e + h * 60, 830 + 150 * e + h * h * 160, 1.06, .11 + .7 * e, t, 1);
  if (h) { const r = rng(77); for (let i = 0; i < 90; i++) { const a = r() * TAU, v = 150 + r() * 900, k = 1 - Math.exp(-h * 2.2), x = 560 + Math.cos(a) * v * k * .8, y = 830 + Math.sin(a) * v * k * .8 + h * h * 260, s = 4 + r() * 18; if (i % 3) glow(x, y, s * 2.6, '255,170,80', .9 * Math.exp(-h * .8)); else { c.save(); c.translate(x, y); c.rotate(a + h * 9 * (r() - .5)); c.fillStyle = i % 2 ? '#c9d4e8' : '#46536f'; c.fillRect(-s, -s * .4, s * 2, s * .8); c.restore(); } }
    glow(560, 840, 900 * Math.min(1, h * 7), '255,180,90', 1.1 * Math.exp(-h * 1.7)); if (h > .35) seatGirl(560 + h * 20, 840 + (h - .35) * 500, .55, h * 2.2, t); }
  rain(t, .6, 1, 2600, .4); fill('#fff3df', h ? .95 * Math.exp(-h * 9) : 0);
},
function fall(t, l, d) { // Blick nach unten, Wald kommt näher, Höhenmesser
  const p = cl(l / (d - .22)), e = p * p * (3 - 2 * p) * .35 + p * p * p * .65, z = .62 + 3.6 * e * e; sky(['#0b2a22', '#0b2a22']);
  c.save(); c.translate(540, 880); c.rotate(.5 * p); c.scale(z, z); c.drawImage(S.top, -1500, -1500); c.restore(); fill('#8fb0cf', .62 * (1 - ss(0, .75, p))); 
  const r = rng(12); for (let i = 0; i < 16; i++) { const q = mod(r() + l * .55, 1), a = r() * TAU, k = S.storm[i % 3], s = .1 + q * q * 2.3, dd = 60 + q * q * 1500; c.save(); c.globalAlpha = Math.sin(q * Math.PI) * .85 * (1 - ss(.55, .85, p)); c.translate(540 + Math.cos(a) * dd, 880 + Math.sin(a) * dd); c.rotate(a + 1.57); c.scale(s, s); c.drawImage(k, -k.width / 2, -k.height / 2); c.restore(); }
  c.save(); c.strokeStyle = 'rgba(220,235,255,.28)'; c.lineWidth = 3; for (let i = 0; i < 46; i++) { const a = r() * TAU, q = mod(r() + l * 2.4, 1), d0 = 330 + q * 900; c.beginPath(); c.moveTo(540 + Math.cos(a) * d0, 880 + Math.sin(a) * d0); c.lineTo(540 + Math.cos(a) * (d0 + 150 * q), 880 + Math.sin(a) * (d0 + 150 * q)); c.stroke(); } c.restore();
  shake(t, 3 + 9 * p); c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 40; seatGirl(540 + Math.sin(l * 2) * 40, 860 + Math.cos(l * 1.6) * 30, 1.5 - .45 * p, l * 1.5 - .5, t); c.restore();
  const ft = Math.round(10000 * (1 - ss(0, 1, p) * .3 - p * .7) / 10) * 10; label(ft.toLocaleString('en-US'), 540, 390, 150, ss(0, .2, l), '#fff', 'center', -3, 'Black'); label('FEET', 540, 450, 40, ss(0, .2, l), '#ffd36b', 'center', 16);
  if (p > .86) { const q = (p - .86) / .14, r2 = rng(8); for (let i = 0; i < 90; i++) { const a = r2() * TAU, dd = lerp(1500, 100 + r2() * 800, q); leaf(c, 540 + Math.cos(a) * dd, 880 + Math.sin(a) * dd, 420, 90, a + 3.14 + (r2() - .5), mix('#0a2c1c', '#02100b', r2())); } }
  if (p >= 1) fill('#000');
},
function wake(t, l, d) {
  const c1 = word(4, 4) - .1, c2 = word(4, 6) - .1;
  if (t < c1) { const o = ss(.12, .55, l) * .55 - .4 * ss(.55, .72, l) + .4 * ss(.72, .9, l) + .5 * ss(.8, 1.5, l); fill('#000'); c.save(); c.beginPath(); c.ellipse(540, 840, 900, Math.max(1, 1250 * o), 0, 0, TAU); c.clip(); c.filter = `blur(${(1 - ss(.5, 1.4, l)) * 16}px)`; zoom(1.12 + .03 * Math.sin(l * 1.5), 560, 760); c.translate(540, 840); c.rotate(.05 * Math.sin(l * 1.2)); c.translate(-540, -840); c.drawImage(S.up, 0, 0); c.restore(); glow(560, 760, 760, '240,255,190', .5 * cl(o)); motes(t, 16, '240,255,190', .5); }
  else if (t < c2) { const u = t - c1; sky(['#dff0b5', '#8ec080', '#3c7a5b', '#123c33']); zoom(1.12 + u * .05, 540, 1250); c.translate(0, -235); c.fillStyle = '#03120e'; c.fillRect(-100, 1800, 1300, 500); c.globalAlpha = .55; c.drawImage(S.far, -300, 0); c.globalAlpha = 1; glow(620, 420, 900, '240,255,180', .6); c.drawImage(S.mid, -500 - u * 10, 0); shafts(t, .5);
    glow(560, 1180, 300, '230,250,180', .5); sit(545, 1335, 1.55, t); c.drawImage(S.near, -700 - u * 34, 95); c.fillStyle = '#03120e'; c.fillRect(-100, 1890, 1300, 400); motes(t, 22, '235,255,170', .6); }
  else { const u = t - c2; zoom(1.08 + u * .06, 540, 900); sky(['#0d2b20', '#143c2a', '#0a2119']); const r = rng(41); for (let i = 0; i < 520; i++) { const y = 380 + r() * 1600; leaf(c, r() * 1200 - 60, y, 90 + r() * 150, 24 + r() * 34, r() * TAU, mix(['#27512f', '#5b4a26', '#1b4030', '#6f5a2c'][i % 4], '#04100c', .15 + r() * .6)); }
    glow(560, 850, 620, '235,250,180', .55); sandal(540, 930); shafts(t, .4); for (let i = 0; i < 7; i++) frond(c, i % 2 ? 1150 : -70, 300 + i * 230, 420, i % 2 ? 3.5 : -.4, '#03110c', .8); motes(t, 14, '235,255,170', .6); }
},
function rule(t, l, d) { // Bach wird zum Fluss
  const w0 = word(5, 9), fo = word(5, 11), pe = word(5, 14), cam = ss(w0 - .3, pe + 1.1, t), y0 = lerp(0, 3560 - H, cam), dr = cl((t - w0 + .15) / (pe + .5 - w0));
  zoom(1.04); c.save(); c.translate(0, -y0); c.drawImage(S.riverbed, 0, 0); 
  if (t > w0 - .15) { c.save(); c.beginPath(); const hp = S.rv(dr); c.rect(-100, -100, 1300, hp[1] + 100); c.moveTo(hp[0], hp[1]); c.arc(hp[0], hp[1], hp[2] * 1.15 + 8, 0, TAU); c.clip(); c.drawImage(S.river, 0, 0); c.save(); c.globalCompositeOperation = 'screen'; const n = 130; for (let i = 0; i < n; i++) { const q = mod(i / n + t * .035, 1), p = S.rv(q), o = Math.sin(i * 12.9) * p[2] * .33; glow(p[0] + o, p[1], 10 + p[2] * .12, '190,240,255', .55 * (.5 + .5 * Math.sin(t * 5 + i))); } c.restore(); c.restore(); }
  const k = ss(pe - .1, pe + .8, t); for (const [x, y] of [[300, 2790], [375, 2720], [240, 2700], [430, 2810]]) { glow(x, y, 190, '255,180,80', .8 * k); if (k > 0) { c.globalAlpha = k; c.fillStyle = '#ffcf7a'; c.beginPath(); c.moveTo(x - 24, y + 4); c.lineTo(x, y - 22); c.lineTo(x + 24, y + 4); c.fill(); c.fillStyle = '#b36a2c'; c.fillRect(x - 17, y + 4, 34, 20); c.globalAlpha = 1; } }
  const g = S.rv(cl(dr * .78)); if (t > fo - .2) { glow(g[0], g[1], 130, '255,225,140', 1); blob(g[0], g[1], 13, 13, '#fff6d8'); }
  c.restore(); const q = c.createRadialGradient(540, 860, 300, 540, 900, 1200); q.addColorStop(0, 'rgba(0,10,12,0)'); q.addColorStop(1, 'rgba(0,8,12,.85)'); c.fillStyle = q; c.fillRect(0, 0, W, H);
  const m = 1 - ss(w0 - .45, w0 - .05, t); if (m > 0) { fill('#07130f', .72 * m); c.save(); c.globalAlpha = m * ss(0, .3, l); glow(540, 860, 620, '255,185,95', .6 * m); const s = '#0a0f10'; c.translate(0, 60); // Erinnerung: Vater und Kind am Feuer
      blob(540, 1090, 520, 42, s); man(400, 1085, 1.95, .35, 0); girl(660, 1085, 1.35, .3, { sil: s, flip: 1 }); limb([[415, 780], [500, 830], [585, 770]], 24, s); c.restore(); motes(t, 18, '255,190,100', .8 * m, 9); }
},
function journey(t, l, d) { // Tage vergehen
  const sw = word(6, 3) - .1, el = word(6, 6) - .1, cd = word(6, 9) - .1, day = 1 + Math.floor(10.999 * cl(t < el ? .45 * (t - L(6)) / (el - L(6)) : lerp(.45, 1, cl((t - el) / (cd - el - .15)))));
  if (t < sw || (t >= el && t < cd)) { const u = t - (t < sw ? L(6) : el), ph = t * (t < sw ? 6 : 9), sp = t < sw ? 1 : 2.4, cyc = t < sw ? .1 : mod(u * 1.7, 1), n = .5 - .5 * Math.cos(cyc * TAU);
    sky([mix('#f3efb4', '#0a1430', n), mix('#8fc18a', '#152a50', n), mix('#2f6b56', '#0c2436', n)]); glow(lerp(900, 200, cyc), 420, 520, n > .5 ? '170,195,255' : '255,240,170', .6);
    const par = (k, v, y = 0) => { const x = -mod(u * v * sp, k.width); c.drawImage(k, x, y); c.drawImage(k, x + k.width, y); }; c.save(); c.translate(0, -190); c.globalAlpha = .5; par(S.far, 50); c.globalAlpha = 1; par(S.mid, 120); shafts(t, .4 * (1 - n));
    water(1290, t, n, sp); girl(500, 1345, 1.75, ph); c.save(); c.globalAlpha = .75; c.fillStyle = mix('#3d8573', '#12304c', n); c.fillRect(0, 1318, W, 32); c.restore(); ripples(500, 1322, t); par(S.near, 330, 0); c.fillStyle = '#03120e'; c.fillRect(-10, 1900, 1100, 300); c.restore(); fill('#081230', .35 * n); motes(t, 16, n > .5 ? '170,255,150' : '240,255,180', .7);
  } else if (t < el) { const u = t - sw; zoom(1.03 + u * .04); sky([[0, '#20304f'], [.3, '#86607a'], [.46, '#f0a873'], [1, '#4b3b5c']]); glow(760, 800, 620, '255,190,120', .8); c.save(); c.translate(0, -470); c.drawImage(S.dusk, -200 - u * 30, 0); c.restore(); water(930, t, .55, 1.2, '#c37b68'); swim(500 + u * 40, 1120, 1.9, t); ripples(500 + u * 40, 1130, t, 2.2); }
  else { const u = t - cd; zoom(1.06 + u * .05, 540, 900); sky(['#081a18', '#123528', '#071512']); const r = rng(91); for (let i = 0; i < 16; i++) leaf(c, 540, 1300, 1000, 210, -3.0 + i * .19, mix('#1f5a38', '#0a2a1c', r())); leaf(c, 60, 1120, 1000, 340, -.18, '#2f7a47'); limb([[60, 1120], [1040, 945]], 7, '#1b5230'); glow(540, 900, 620, '255,235,170', .5); [[330, 985, '#e3483f', -.25], [560, 915, '#f2b233', .2], [745, 960, '#3f9fd8', -.1]].forEach(([x, y, k, a], i) => { const g = 1 - ss(cd + .75 + i * .32, cd + .95 + i * .32, t) * (i < 2); if (g > 0) candy(x, y, 1.25 * g, k, a); }); motes(t, 14, '255,240,180', .6); }
  const pu = 1 + .12 * Math.exp(-mod((t - L(6)) * 3, 1) * 4) * (t >= el && t < cd); c.save(); c.translate(540, 390); c.scale(pu, pu); label('DAY ' + day, 0, 0, 150, ss(0, .2, l) * (t < cd ? 1 : 1 - ss(cd, cd + .3, t)), '#fff', 'center', -2, 'Black'); c.restore();
},
function rescue(t, l, d) {
  const hu = word(7, 5) - .15, vo = word(7, 9) - .1, k = ss(vo, vo + .55, t); zoom(lerp(1.32, 1, ss(L(7), hu + .5, t)) + .12 * k, lerp(300, 640, k), 1150); sky([[0, '#1b2350'], [.28, '#7a4a78'], [.5, '#f0935e'], [.62, '#ffd28a'], [1, '#5a3a50']]); c.translate(0, -215); c.save(); c.translate(0, -110); c.globalAlpha = .6; c.drawImage(S.dusk, -700, 0); c.restore(); glow(420, 1080, 900, '255,190,110', .8); blob(420, 1080, 92, 92, '#fff0c4'); water(1170, t, .5, .5, '#f0a070'); c.save(); c.globalCompositeOperation = 'screen'; for (let i = 0; i < 16; i++) blob(420 + Math.sin(t * 2 + i * 2) * 16, 1185 + i * 17, 110 - i * 4 + Math.sin(t * 3 + i) * 20, 4, 'rgba(255,215,150,.55)'); c.restore();
  const s = '#0e0b16', by = 1300 + Math.sin(t * 1.6) * 5; c.fillStyle = s; c.beginPath(); c.moveTo(110, by - 38); c.quadraticCurveTo(300, by + 6, 490, by - 42); c.quadraticCurveTo(440, by + 38, 300, by + 38); c.quadraticCurveTo(160, by + 38, 110, by - 38); c.fill(); limb([[470, by - 32], [600, 1330]], 4, s); limb([[210, by - 6], [390, by - 10]], 8, s);
  c.beginPath(); c.moveTo(430, H); c.quadraticCurveTo(520, 1350, 700, 1335); c.lineTo(1300, 1310); c.lineTo(1300, H + 400); c.lineTo(400, H + 400); c.fill();
  for (const x of [740, 850, 980, 1060]) limb([[x, 1330], [x, 1010]], 13, s); c.fillRect(715, 1195, 370, 18); c.beginPath(); c.moveTo(660, 1040); c.lineTo(800, 850); c.lineTo(1010, 850); c.lineTo(1150, 1040); c.fill(); const r = rng(6); for (let i = 0; i < 60; i++) leaf(c, 665 + i * 8, 1025, 46 + r() * 22, 8, 1.2 + r() * .7, s); 
  const lit = ss(hu, hu + .4, t); glow(900, 1120, 380, '255,170,80', .75 * lit); if (lit) { limb([[900, 1040], [900, 1085]], 3, s); blob(900, 1098, 9, 13, '#ffe7a0'); }
  for (const [x, y, a] of [[1040, 260, 2.6], [1100, 480, 2.9], [30, 240, .7], [-40, 440, .3]]) for (let i = 0; i < 4; i++) frond(c, x, y, 420, a + i * .32 - .4, s, .9);
  girl(lerp(500, 580, ss(L(7), vo, t)), 1356, 1.02, t < vo ? t * 5 : .4, { sil: '#120d18', wave: k ? Math.sin(t * 9) + .01 : 0 });
  if (k > 0) { c.save(); c.globalAlpha = ss(0, .3, k); const u = (1 - k) * 170; man(745 + u, 1345, 1.05, t * 5 * (1 - k) + .4, 1, 1); man(845 + u, 1342, 1.1, t * 5 * (1 - k) + 1.4, 0, 1); man(935 + u, 1340, 1.04, t * 5 * (1 - k) + 2, 0, 1); c.restore(); }
  motes(t, 14, '255,215,140', .6);
},
function end(t, l, d) { // Sitzplan: 23 Reihen x 4 = 92 Plätze, einer bleibt hell
  sky(['#04060f', '#0a1024', '#04060f']); const on = word(8, 5) - .05, k = word(8, 6), a0 = ss(0, .5, l); zoom(1 + l * .012, 540, 800); c.strokeStyle = `rgba(130,155,215,${.3 * a0})`; c.lineWidth = 4; c.beginPath(); c.moveTo(270, 1240); c.lineTo(270, 420); c.bezierCurveTo(270, 250, 430, 180, 540, 180); c.bezierCurveTo(650, 180, 810, 250, 810, 420); c.lineTo(810, 1240); c.stroke();
  const r = rng(31); let n = 0; for (let R = 0; R < 23; R++) for (let C = 0; C < 4; C++) { const x = 346 + [0, 88, 300, 388][C], y = 345 + R * 39, me = R == 18 && C == 3, a = ss(n / 92 * .9, n / 92 * .9 + .15, l), off = on + r() * .75, v = me ? 1 : 1 - .9 * ss(off, off + .22, t); n++;
    const f = me ? 1 + .55 * ss(k, k + .4, t) : 1; c.save(); c.translate(x, y); c.scale(f, f); c.globalAlpha = a * v; c.fillStyle = me && t > on ? '#ffd36b' : '#dbe4fa'; c.beginPath(); c.roundRect(-24, -13, 48, 26, 8); c.fill(); c.globalAlpha = a * v * .35; c.fillStyle = '#0a1024'; c.fillRect(-18, 3, 36, 5); c.restore(); if (me) glow(x, y, 260 + 25 * Math.sin(t * 3), '255,200,100', .95 * ss(on, k + .4, t)); }
  const z = ss(T.lines[8].e + .25, T.lines[8].e + .8, t); label('LANSA FLIGHT 508', 540, 1345, 46, z, '#fff', 'center', 9, 'Black'); label('December 24, 1971', 540, 1405, 36, z, '#aab6d8', 'center', 1); 
  fill('#000', ss(T.dur - .5, T.dur - .05, t));
}];

function sit(x, y, s, t) { c.save(); c.translate(x, y); c.scale(s, s); const b = Math.sin(t * 2.2) * 1.5; blob(0, 8, 120, 14, 'rgba(0,15,10,.5)'); limb([[0, -14], [54, -44], [84, 0]], 15, '#bb8567'); limb([[0, -12], [60, -20], [104, 2]], 15, SKIN); limb([[100, 4], [116, -2]], 9, '#fff'); c.fillStyle = DRESS; c.beginPath(); c.moveTo(-18, -82 + b); c.lineTo(12, -80 + b); c.lineTo(16, -34); c.lineTo(38, -26); c.lineTo(32, -2); c.lineTo(-22, -2); c.fill(); blob(-4, -46, 9, 6, 'rgba(90,60,30,.4)'); limb([[4, -76 + b], [22, -46], [-6, -66 + b]], 11, SKIN); limb([[-4, -84 + b], [0, -94 + b]], 11, SKIN); blob(6, -108 + b, 17, 19, SKIN); blob(-1, -112 + b, 17, 19, HAIR, .3); limb([[-12, -108 + b], [-20, -84 + b], [-15, -62 + b]], 14, HAIR); c.restore(); }
function sandal(x, y) { c.save(); c.translate(x, y); c.rotate(-.42); c.scale(1.5, 1.5); c.save(); c.translate(10, 24); foot('rgba(0,0,0,.45)', 1.03); c.restore(); foot('#8b7a62'); c.translate(-5, -9); foot('#f2ead9'); c.restore(); function foot(k, s = 1) { c.fillStyle = k; c.beginPath(); c.moveTo(-190 * s, -10); c.bezierCurveTo(-195 * s, -62, -110, -60, -30, -40); c.bezierCurveTo(40, -58, 130, -78, 178 * s, -30); c.bezierCurveTo(215 * s, 25, 150, 66, 80, 58); c.bezierCurveTo(10, 50, -30, 38, -100, 44); c.bezierCurveTo(-170, 46, -188 * s, 26, -190 * s, -10); c.fill(); if (k == '#f2ead9') { blob(100, -6, 58, 40, 'rgba(120,95,65,.25)'); blob(-125, -6, 42, 32, 'rgba(120,95,65,.25)'); for (const [a, b, e, f, g] of [[60, -66, 120, -130, 95], [120, -70, 175, -120, 140]]) { c.strokeStyle = '#fff'; c.lineWidth = 24; c.beginPath(); c.moveTo(a, b + 8); c.bezierCurveTo(a + 20, f + 20, e, f + 60, g, 60); c.stroke(); c.strokeStyle = 'rgba(110,100,90,.35)'; c.lineWidth = 3; c.stroke(); } c.strokeStyle = '#fff'; c.lineWidth = 18; c.beginPath(); c.moveTo(-150, -44); c.bezierCurveTo(-240, -120, -60, -150, -90, 40); c.stroke(); } } }
function candy(x, y, s, k, a) { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); blob(4, 34, 78, 14, 'rgba(0,20,10,.45)'); c.fillStyle = k; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 38, 0); c.lineTo(d * 92, -34); c.lineTo(d * 80, -8); c.lineTo(d * 96, 6); c.lineTo(d * 82, 34); c.fill(); } blob(0, 0, 50, 35, k); for (const o of [-22, 4, 28]) { c.save(); c.beginPath(); c.ellipse(0, 0, 50, 35, 0, 0, TAU); c.clip(); limb([[o - 12, -40], [o + 10, 40]], 8, 'rgba(255,255,255,.4)'); c.restore(); } blob(-14, -16, 18, 6, 'rgba(255,255,255,.7)', -.2); c.restore(); }
function water(y, t, n, sp, tint) { const q = c.createLinearGradient(0, y, 0, H); q.addColorStop(0, tint || mix('#6fb59b', '#1d4568', n)); q.addColorStop(.4, mix('#255e55', '#0f2742', n)); q.addColorStop(1, '#04121a'); c.fillStyle = q; c.fillRect(-100, y, W + 200, H - y + 500); const r = rng(17); for (let i = 0; i < 70; i++) { const p = r(), yy = y + 6 + p * p * 520, w = 40 + 190 * p, x = mod(r() * 1500 - t * sp * (60 + 260 * p), 1500) - 200; blob(x, yy, w, 1.5 + 3 * p, `rgba(235,250,235,${.07 + .16 * r()})`); } }
function ripples(x, y, t, s = 1) { c.save(); c.lineWidth = 4; for (let i = 0; i < 3; i++) { const q = mod(t * .9 + i / 3, 1); c.strokeStyle = `rgba(240,255,245,${.55 * (1 - q)})`; c.beginPath(); c.ellipse(x - q * 30, y, (30 + 130 * q) * s, (7 + 20 * q) * s, 0, 0, TAU); c.stroke(); } c.restore(); }
function swim(x, y, s, t) { c.save(); c.translate(x, y + Math.sin(t * 3) * 6); c.scale(s, s); const a = t * 4.2; c.save(); c.beginPath(); c.rect(-300, -300, 600, 304); c.clip(); blob(-52, 6, 62, 17, DRESS); limb([[6, -6], [6 + Math.cos(a) * 34, -6 - Math.sin(a) * 34], [16 + Math.cos(a - .3) * 72, -4 - Math.sin(a - .3) * 60]], 12, SKIN); blob(28, -18, 17, 18, SKIN); blob(20, -23, 18, 18, HAIR, .2); limb([[8, -18], [-12, -4], [-30, 2]], 13, HAIR); c.restore(); for (let i = 0; i < 8; i++) blob(66 + Math.sin(i * 5 + t * 9) * 16, -6 - Math.abs(Math.sin(t * 4.2 + i)) * 22, 3, 3, 'rgba(255,245,225,.75)'); c.restore(); }

/* ---------- Untertitel ---------- */
function captions(t) {
  const li = T.lines.findIndex((l, i) => t >= l.s - .05 && t < (T.lines[i + 1] ? T.lines[i + 1].s - .05 : l.e + .25)); if (li < 0) return;
  const ws = T.lines[li].words, chunks = []; let cur = []; ws.forEach((w, i) => { cur.push(w); const len = cur.reduce((a, x) => a + x.t.length + 1, 0), nx = ws[i + 1]; if (/[.,:]$/.test(w.t) || cur.length == 4 || (nx && len + nx.t.length > 17)) { chunks.push(cur); cur = []; } }); if (cur.length) chunks.push(cur);
  let ci = 0; chunks.forEach((k, i) => { if (t >= k[0].s - .05) ci = i; }); const k = chunks[ci], y = 1330;
  let size = 92; c.save(); c.textBaseline = 'alphabetic'; const wd = () => { c.font = `${size}px Black`; c.letterSpacing = '-1px'; return k.map(w => c.measureText(w.t.toUpperCase()).width); }; let ms = wd(), gap = size * .26, tot = () => ms.reduce((a, b) => a + b, 0) + gap * (k.length - 1); while (tot() > 900) { size -= 3; ms = wd(); gap = size * .26; }
  const pop = lerp(.9, 1, ss(0, .1, t - k[0].s + .05)); c.translate(540, y); c.scale(pop, pop); let x = -tot() / 2; c.lineJoin = 'round';
  k.forEach((w, i) => { const on = t >= w.s - .03, q = on ? 1 + .05 * Math.exp(-(t - w.s + .03) * 9) : 1; c.save(); c.translate(x + ms[i] / 2, 0); c.scale(q, q); c.textAlign = 'center'; c.globalAlpha = on ? 1 : .42; const s = w.t.toUpperCase(); c.shadowColor = 'rgba(0,0,0,.65)'; c.shadowBlur = 24; c.strokeStyle = 'rgba(4,6,14,.9)'; c.lineWidth = 15; c.strokeText(s, 0, 0); c.shadowBlur = 0; c.fillStyle = on && w.hl ? '#ffd23f' : '#fff'; c.fillText(s, 0, 0); c.restore(); x += ms[i] + gap; }); c.restore();
}

/* ---------- Setup + Frame ---------- */
window.init = async timing => {
  T = timing; c = document.getElementById('c').getContext('2d', { willReadFrequently: true });
  S.storm = [1, 2, 3].map(i => makeCloud(1000, 640, i * 11, '#c3d2f2', '#5c72a6', '#141c3c')); S.top = canopyTop(5, 3000, 3000, 3400); S.up = canopyUp(8);
  S.far = forest(21, 1900, '#4f8f72', { n: 17, w: 24, base: 1290, top: 90, canopy: 420, under: 14, fern: 170 }); S.mid = forest(22, 2100, '#12392d', { n: 9, w: 62, base: 1310, top: 90, canopy: 330, under: 20, fern: 230 }); S.dusk = forest(24, 1900, '#5a3350', { n: 13, w: 34, base: 1290, top: 80, canopy: 380, under: 16, fern: 200 }); S.near = forest(23, 1800, '#03120e', { n: 2, w: 60, base: 1500, top: 30, canopy: 200, under: 13, fern: 330 });
  const P = Array.from({ length: 41 }, (_, i) => { const q = i / 40; return [540 + Math.sin(q * 11 + .5) * (120 + 150 * q) * (1 - .3 * q) + 40 * q, 150 + q * 3500, 9 + 190 * q * q]; });
  S.rv = q => { const f = cl(q) * 40, i = Math.min(39, f | 0), k = f - i; return [0, 1, 2].map(j => lerp(P[i][j], P[i + 1][j], k)); };
  S.riverbed = cv(W, 3700); let g = S.riverbed.getContext('2d'); g.drawImage(canopyTop(6, W, 3700, 1900), 0, 0); g.fillStyle = 'rgba(8,40,60,.28)'; g.fillRect(0, 0, W, 3700);
  S.river = cv(W, 3700); g = S.river.getContext('2d'); const path = (k, col, bl = 0) => { const m = cv(W, 3700), mg = m.getContext('2d'); for (let i = 0; i <= 700; i++) { const p = S.rv(i / 700); blob(p[0], p[1], p[2] * k + (k > 1 ? 9 : 0), p[2] * k + (k > 1 ? 9 : 0), col, 0, mg); } g.filter = bl ? `blur(${bl}px)` : 'none'; g.drawImage(m, 0, 0); g.filter = 'none'; }; path(1.25, '#04201f', 14); path(1.02, '#2a8f9b'); path(.62, '#8fe6e4', 8);
  S.grain = cv(256, 256); g = S.grain.getContext('2d'); const im = g.createImageData(256, 256), r = rng(1); for (let i = 0; i < im.data.length; i += 4) { im.data[i] = im.data[i + 1] = im.data[i + 2] = r() * 255; im.data[i + 3] = 255; } g.putImageData(im, 0, 0);
  await document.fonts.load('40px Black'); await document.fonts.load('40px Bold');
};
window.frame = (t, cover) => {
  let i = 0; T.lines.forEach((l, k) => { if (t >= l.s - .12) i = k; }); const a = i ? L(i) - .12 : 0, b = T.lines[i + 1] ? L(i + 1) - .12 : T.dur;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.save(); scenes[i](t, t - a, b - a); c.restore();
  const v = c.createRadialGradient(540, 880, 650, 540, 960, 1250); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,8,.6)'); c.fillStyle = v; c.fillRect(0, 0, W, H); const s = c.createLinearGradient(0, 1130, 0, 1420); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.28)'); c.fillStyle = s; c.fillRect(0, 1130, W, 800);
  c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = .09; const n = Math.round(t * 15), q = rng(n), ox = q() * 256 | 0, oy = q() * 256 | 0; c.translate(-ox, -oy); c.fillStyle = c.createPattern(S.grain, 'repeat'); c.fillRect(0, 0, W + 256, H + 256); c.restore();
  if (cover) { c.save(); c.textAlign = 'center'; c.lineJoin = 'round'; [['SHE FELL', '#fff', 1230], ['2 MILES', '#ffd23f', 1385]].forEach(([x, k, y]) => { c.font = '170px Black'; c.letterSpacing = '-4px'; c.strokeStyle = 'rgba(4,6,14,.92)'; c.lineWidth = 26; c.strokeText(x, 540, y); c.fillStyle = k; c.fillText(x, 540, y); }); c.restore(); }
  else captions(t);
  label(T.watermark, 540, 1500, 30, .5, '#fff', 'center', 1);
};
