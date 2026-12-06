/* Hot Mess Arcade – Stil-System „Pop-Drama“ und Figuren-Renderer
 * Hommage an den Farb- und Posen-Stil von Hirohiko Araki:
 * Fantasiefarben, lange Körper, kantige Gesichter, Schatten in Komplementärfarben, Schraffur, ゴゴゴ.
 * Alle Figuren sind eigene Erfindungen und werden komplett im Code gezeichnet.
 */
(function () {
'use strict';
const STYLE = 'pop';
document.documentElement.dataset.style = STYLE;

const lerp = (a, b, t) => a + (b - a) * t;
const pick = a => a[Math.floor(Math.random() * a.length)];
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); };
// Araki-Prinzip: Schatten sind nicht grau, sondern farbig (hier Violett), Lichter warm.
const shade = c => mix(c, '#3b1278', 0.5);
const light = c => mix(c, '#ffffff', 0.35);

/* ---------- Palette ---------- */
const INK = '#140b24';
const PAL = { pop: {
  ink: INK, fontDisplay: '"Dela Gothic One","Hiragino Sans",Impact,sans-serif',
  skin: ['#b98cff', '#7ff0c8', '#ffb3d9', '#ffd84a', '#ff9a6b', '#9fd8ff'],
  hair: ['#ff2e88', '#25e0ff', '#1d0f3a', '#d4ff3a', '#8b5cff', '#ff7a1a'],
  cloth: ['#ff2e88', '#25e0ff', '#d4ff3a', '#8b5cff', '#ff7a1a', '#ffffff'],
  pants: ['#2a1650', '#8b5cff', '#25e0ff', '#ff2e88', '#1d0f3a'],
  iris: ['#25e0ff', '#d4ff3a', '#ff2e88', '#ffd84a'],
  lips: ['#ff2e88', '#8b5cff', '#1d0f3a', '#ff7a1a'],
  cow: { body: '#f6f1e8', spot: '#2a2430', nose: '#f2a6b4', horn: '#efe0b5' },
  hot: '#ff2e88', acid: '#d4ff3a', cyan: '#25e0ff', purple: '#8b5cff', orange: '#ff7a1a', paper: '#fff6c9', night: '#0c0818'
} };
const P0 = PAL.pop;

const CHUCK = { pop: { skin: '#ffd84a', hair: '#ff2e88', hairStyle: 'pomp', shirt: '#8b5cff', pants: '#2a1650', tie: '#d4ff3a', iris: '#25e0ff',
  lips: '#ff2e88', accent: '#25e0ff', suit: true, motif: 'bolt' } };
function randomChar() {
  const shirt = pick(P0.cloth);
  return { skin: pick(P0.skin), hair: pick(P0.hair), hairStyle: pick(['spike', 'curl', 'bun', 'spike', 'pomp', 'wave']),
    shirt, pants: pick(P0.pants), iris: pick(P0.iris), lips: pick(P0.lips), accent: pick(P0.cloth.filter(c => c !== shirt)),
    tie: null, motif: pick(['heart', 'zip', 'dots', null]) };
}

/* ---------- Posen ----------
   Einheit: Kopfradius. Ursprung Hüftmitte, y nach unten. Die Grundposen werden auf ca. 8,5 Kopflängen gestreckt. */
const RAW = {};
RAW.stand = { head: [0, -6.3], neck: [0, -5.1], lSh: [-1.35, -4.8], rSh: [1.35, -4.8], lEl: [-1.75, -2.9], lHa: [-1.85, -1.1], rEl: [1.75, -2.9], rHa: [1.85, -1.1],
  lHip: [-0.7, 0], rHip: [0.7, 0], lKn: [-0.8, 2.3], lFt: [-0.9, 4.6], rKn: [0.8, 2.3], rFt: [0.9, 4.6] };
const S = RAW.stand;
Object.assign(RAW, {
  point: { ...S, head: [0.35, -6.25], lSh: [-1.15, -4.8], rSh: [1.45, -4.95], rEl: [3.0, -5.7], rHa: [4.7, -6.5], lEl: [-2.4, -2.9], lHa: [-1.05, -1.25],
    lKn: [-1.7, 2.1], lFt: [-2.7, 4.6], rKn: [1.05, 2.3], rFt: [1.7, 4.6] },
  // „Drama-Pose“: Hand vors Gesicht, Hüfte verdreht, Beine überkreuzt
  pose: { ...S, head: [-0.35, -6.15], neck: [-0.1, -5.1], lSh: [-1.45, -4.65], rSh: [1.25, -5.0], rEl: [2.35, -6.0], rHa: [0.35, -6.55], lEl: [-2.4, -2.6], lHa: [-1.2, -0.5],
    lHip: [-0.45, 0], rHip: [0.95, 0.15], lKn: [0.45, 2.3], lFt: [1.15, 4.6], rKn: [0.55, 2.25], rFt: [-0.75, 4.6] },
  // zweite Drama-Pose: Arme verschränkt hinterm Kopf, Hüfte raus
  pose2: { ...S, head: [0.25, -6.2], lSh: [-1.3, -4.95], rSh: [1.4, -4.7], lEl: [-2.3, -6.4], lHa: [-0.4, -7.0], rEl: [2.5, -5.9], rHa: [0.9, -7.1],
    lHip: [-0.95, 0.15], rHip: [0.5, -0.05], lKn: [-1.6, 2.3], lFt: [-1.5, 4.6], rKn: [0.9, 2.1], rFt: [2.2, 4.4] },
  scream: { ...S, lEl: [-2.3, -4.2], lHa: [-0.95, -5.95], rEl: [2.3, -4.2], rHa: [0.95, -5.95], lKn: [-0.35, 2.2], lFt: [-1.4, 4.5], rKn: [0.35, 2.2], rFt: [1.4, 4.5] },
  fly: { ...S, head: [0.25, -6.3], lEl: [-2.6, -6.0], lHa: [-3.9, -7.1], rEl: [2.8, -5.5], rHa: [4.3, -5.0], lKn: [-1.8, 1.6], lFt: [-3.3, 2.8], rKn: [1.25, 2.0], rFt: [2.9, 3.4] },
  run: { ...S, lEl: [-2.1, -3.6], lHa: [-2.9, -4.9], rEl: [1.5, -3.1], rHa: [2.5, -2.3], lKn: [-1.6, 1.8], lFt: [-2.6, 3.5], rKn: [1.0, 2.1], rFt: [0.6, 4.6] },
  calm: { ...S, lEl: [-1.45, -3.0], lHa: [-0.2, -2.2], rEl: [1.45, -3.0], rHa: [0.2, -2.2], lKn: [-0.4, 2.3], lFt: [-0.4, 4.6], rKn: [0.4, 2.3], rFt: [0.4, 4.6] },
  mic: { ...S, rEl: [1.85, -3.4], rHa: [0.75, -5.05], lEl: [-2.3, -3.6], lHa: [-3.3, -4.9] },
  cling: { ...S, lEl: [-0.7, -6.7], lHa: [-0.4, -8.5], rEl: [0.7, -6.7], rHa: [0.4, -8.5], lKn: [-0.7, 2.4], lFt: [-1.7, 4.4], rKn: [0.9, 2.2], rFt: [2.1, 3.9] }
});
function stretch(p) {
  const o = {};
  for (const k in p) {
    let [x, y] = p[k];
    const sh = k.endsWith('Sh');
    x *= sh ? 1.38 : 1.2;
    y = y < 0 ? y * 1.32 : y * 1.66;
    o[k] = [x, y];
  }
  return o;
}
const POSES = {}; for (const k in RAW) POSES[k] = stretch(RAW[k]);
const FIG_H = 17.9; // Kopfoberkante bis Fußsohle in Kopfradien

/* ---------- Zeichen-Helfer ---------- */
function capsule(c, a, b, r1, r2) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), p = ang + Math.PI / 2;
  c.beginPath();
  c.moveTo(a[0] + Math.cos(p) * r1, a[1] + Math.sin(p) * r1);
  c.lineTo(b[0] + Math.cos(p) * r2, b[1] + Math.sin(p) * r2);
  c.arc(b[0], b[1], r2, p, p + Math.PI, true);
  c.lineTo(a[0] - Math.cos(p) * r1, a[1] - Math.sin(p) * r1);
  c.arc(a[0], a[1], r1, p + Math.PI, p, true);
  c.closePath();
}
// durchgehendes, sich verjüngendes Glied über drei Punkte (ohne Knick-Beule am Gelenk)
function limbPath(c, a, b, d, r1, r2, r3, dx = 0, dy = 0) {
  const n = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; };
  const n1 = n(a, b), n3 = n(b, d), nm = [(n1[0] + n3[0]) / 2, (n1[1] + n3[1]) / 2], lm = Math.hypot(nm[0], nm[1]) || 1, n2 = [nm[0] / lm, nm[1] / lm];
  const P = (p, nn, r, s) => [p[0] + nn[0] * r * s + dx, p[1] + nn[1] * r * s + dy];
  const a1 = P(a, n1, r1, 1), b1 = P(b, n2, r2, 1), d1 = P(d, n3, r3, 1), a2 = P(a, n1, r1, -1), b2 = P(b, n2, r2, -1), d2 = P(d, n3, r3, -1);
  const ang3 = Math.atan2(n3[1], n3[0]), ang1 = Math.atan2(n1[1], n1[0]);
  c.beginPath(); c.moveTo(a1[0], a1[1]);
  c.quadraticCurveTo(b1[0], b1[1], (b1[0] + d1[0]) / 2, (b1[1] + d1[1]) / 2); c.lineTo(d1[0], d1[1]);
  c.arc(d[0] + dx, d[1] + dy, r3, ang3, ang3 + Math.PI, true);
  c.lineTo((b2[0] + d2[0]) / 2, (b2[1] + d2[1]) / 2); c.quadraticCurveTo(b2[0], b2[1], a2[0], a2[1]);
  c.arc(a[0] + dx, a[1] + dy, r1, ang1 + Math.PI, ang1, true);
  c.closePath();
}
function hatchRect(c, x0, y0, x1, y1, sp, ang, col, lw) {
  c.save(); c.beginPath(); c.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); c.clip();
  c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
  const d = Math.hypot(x1 - x0, y1 - y0) / 2 + sp, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const ux = Math.cos(ang), uy = Math.sin(ang), vx = -uy, vy = ux;
  for (let k = -d; k < d; k += sp) { c.moveTo(cx - ux * d + vx * k, cy - uy * d + vy * k); c.lineTo(cx + ux * d + vx * k, cy + uy * d + vy * k); }
  c.stroke(); c.restore();
}
function fillStroke(c, fill, ink, lw) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw > 0) { c.strokeStyle = ink; c.lineWidth = lw; c.stroke(); } }

/* Cel-Shading: Form in Grundfarbe, unten rechts eine farbige Schattensichel mit Schraffur, darüber die Kontur.
   path(dx,dy) baut den Pfad verschoben auf. */
function cel(c, path, base, L, o = {}) {
  const off = o.off || [-0.34, -0.2], sc = o.shade || shade(base);
  c.save();
  path(0, 0); c.fillStyle = sc; c.fill();
  path(0, 0); c.clip();
  path(off[0], off[1]); c.fillStyle = base; c.fill();
  if (o.hatch !== false && L > 0) {
    // Schraffur nur in der Schattensichel (Form minus beleuchtete Fläche)
    c.save();
    c.beginPath(); c.rect(-100, -100, 200, 200); pathInto(c, path, off[0], off[1]); c.clip('evenodd');
    const b = o.box || [-12, -12, 12, 12];
    hatchRect(c, b[0], b[1], b[2], b[3], (o.hsp || 0.26) * 0.8, -0.95, 'rgba(20,11,36,.5)', L * 0.32);
    c.restore();
    // Kreuzschraffur im tiefsten Schatten (doppelt so weit versetzt)
    c.save();
    c.beginPath(); c.rect(-100, -100, 200, 200); pathInto(c, path, off[0] * 1.9, off[1] * 1.9); c.clip('evenodd');
    hatchRect(c, b[0], b[1], b[2], b[3], (o.hsp || 0.26) * 0.8, 0.75, 'rgba(20,11,36,.45)', L * 0.28);
    c.restore();
  }
  c.restore();
  path(0, 0); c.strokeStyle = INK; c.lineWidth = L; c.stroke();
}
// hängt einen Pfad an den aktuellen an (für evenodd-Clips)
function pathInto(c, path, dx, dy) {
  c.beginPath = () => {}; try { path(dx, dy); } finally { delete c.beginPath; }
}

/* ---------- Figur ---------- */
function drawFigure(c, o) {
  const ch = o.ch || CHUCK.pop;
  let J = POSES[o.pose] || POSES.stand;
  if (o.pose === 'run' && o.t !== undefined && Math.sin(o.t * 16) < 0) {
    const m = k => [-J[k][0], J[k][1]];
    J = { ...J, lKn: m('rKn'), lFt: m('rFt'), rKn: m('lKn'), rFt: m('lFt'), lEl: m('rEl'), lHa: m('rHa'), rEl: m('lEl'), rHa: m('lHa') };
  }
  const u = o.h / FIG_H;
  const L = Math.max(0.9, 0.17 * u * (o.lwMul || 1)) / u;   // Linienstärke in Figureneinheiten
  const detail = u > 3.5;                                   // kleine Figuren ohne Feinheiten
  const q = k => J[k];
  c.save();
  c.translate(o.x, o.y);
  if (o.rot) { c.translate(0, -8 * u); c.rotate(o.rot); c.translate(0, 8 * u); }
  c.scale(u * (o.flip ? -1 : 1), u);
  c.translate(0, -7.5);
  c.lineJoin = 'round'; c.lineCap = 'round';
  // Schraffur nur im Umriss des Teils (spart sehr viele Linien)
  const bb = (pts, r) => [Math.min(...pts.map(p => p[0])) - r, Math.min(...pts.map(p => p[1])) - r, Math.max(...pts.map(p => p[0])) + r, Math.max(...pts.map(p => p[1])) + r];
  const limb = (a, b, r1, r2, col) => cel(c, (dx, dy) => capsule(c, [a[0] + dx, a[1] + dy], [b[0] + dx, b[1] + dy], r1, r2), col, L, { box: bb([a, b], r1), hatch: detail, off: [-r1 * 0.55, -r1 * 0.3] });
  const limb3 = (a, b, d, r1, r2, r3, col) => cel(c, (dx, dy) => limbPath(c, a, b, d, r1, r2, r3, dx, dy), col, L, { box: bb([a, b, d], r1), hatch: detail, off: [-r1 * 0.5, -r1 * 0.28] });
  const cuff = (p, col) => { c.beginPath(); c.arc(p[0], p[1], 0.36, 0, 6.283); fillStroke(c, col, INK, L * 0.8); };
  const hand = (s) => {
    const h = q(s + 'Ha'), e = q(s + 'El'), ang = Math.atan2(h[1] - e[1], h[0] - e[0]);
    c.save(); c.translate(h[0], h[1]); c.rotate(ang);
    cel(c, (dx, dy) => { c.beginPath(); c.ellipse(0.25 + dx, dy, 0.48, 0.36, 0, 0, 6.283); }, ch.skin, L, { hatch: false, off: [-0.12, -0.1] });
    if (o.pose === 'point' && s === 'r') { capsule(c, [0.6, -0.05], [1.35, -0.12], 0.13, 0.11); fillStroke(c, ch.skin, INK, L * 0.8); }
    c.restore();
  };
  const arm = (s) => {
    limb3(q(s + 'Sh'), q(s + 'El'), q(s + 'Ha'), 0.62, 0.42, 0.34, ch.shirt);
    if (detail) {
      // Schulterpolster
      const sh = q(s + 'Sh'), el = q(s + 'El'), a = Math.atan2(el[1] - sh[1], el[0] - sh[0]);
      c.save(); c.translate(sh[0], sh[1]); c.rotate(a);
      c.beginPath(); c.ellipse(0.35, 0, 0.75, 0.62, 0, 0, 6.283); fillStroke(c, ch.suit ? shade(ch.shirt) : (ch.accent || '#fff'), INK, L * 0.9);
      c.restore();
      cuff(q(s + 'Ha'), ch.accent || '#fff');
    }
    hand(s);
  };
  const leg = (s) => {
    limb3(q(s + 'Hip'), q(s + 'Kn'), q(s + 'Ft'), 0.8, 0.52, 0.36, ch.pants);
    const f = q(s + 'Ft'), k = q(s + 'Kn'), dir = f[0] >= k[0] - 0.1 ? 1 : -1;
    // spitzer Schuh
    c.beginPath(); c.moveTo(f[0] - 0.45 * dir, f[1] - 0.3); c.quadraticCurveTo(f[0] + 0.2 * dir, f[1] - 0.45, f[0] + 1.15 * dir, f[1] + 0.25);
    c.lineTo(f[0] - 0.5 * dir, f[1] + 0.35); c.closePath(); fillStroke(c, INK, INK, L);
    if (detail) { c.beginPath(); c.moveTo(f[0] - 0.1 * dir, f[1] - 0.2); c.lineTo(f[0] + 0.6 * dir, f[1]); c.strokeStyle = ch.accent || P0.acid; c.lineWidth = L * 0.8; c.stroke(); }
  };
  // Zeichenreihenfolge: hinteres Bein/Arm, Rumpf, vorderes Bein/Arm
  leg('l'); arm('l');
  leg('r');
  // Hals
  const hx = J.head[0], hy = J.head[1];
  limb(J.neck, [hx * 0.7 + J.neck[0] * 0.3, hy + 0.9], 0.42, 0.4, ch.skin);
  // Rumpf: breite Schultern, schmale Taille
  const ls = J.lSh, rs = J.rSh, lh = J.lHip, rh = J.rHip;
  const wy = lerp(ls[1], lh[1], 0.66);
  const wl = lerp(ls[0], lh[0], 0.66) * 0.62, wr = lerp(rs[0], rh[0], 0.66) * 0.62;
  const torso = (dx, dy) => { c.beginPath();
    c.moveTo(ls[0] - 0.45 + dx, ls[1] - 0.15 + dy); c.quadraticCurveTo((ls[0] + rs[0]) / 2 + dx, ls[1] - 0.75 + dy, rs[0] + 0.45 + dx, rs[1] - 0.15 + dy);
    c.quadraticCurveTo(rs[0] + 0.25 + dx, wy - 2.0 + dy, wr + 0.3 + dx, wy + dy); c.lineTo(rh[0] + 0.45 + dx, rh[1] + 0.4 + dy);
    c.quadraticCurveTo((lh[0] + rh[0]) / 2 + dx, rh[1] + 0.75 + dy, lh[0] - 0.45 + dx, lh[1] + 0.4 + dy); c.lineTo(wl - 0.3 + dx, wy + dy);
    c.quadraticCurveTo(ls[0] - 0.25 + dx, wy - 2.0 + dy, ls[0] - 0.45 + dx, ls[1] - 0.15 + dy); c.closePath(); };
  cel(c, torso, ch.shirt, L, { box: bb([ls, rs, lh, rh], 1), hatch: detail, off: [-0.7, -0.35], hsp: 0.3 });
  const nx = J.neck[0], ny = J.neck[1] + 0.35;
  if (detail) {
    // Gürtel mit Schnalle
    c.save(); torso(0, 0); c.clip();
    c.fillStyle = INK; c.beginPath(); c.moveTo(lh[0] - 1, lh[1] - 0.55); c.lineTo(rh[0] + 1, rh[1] - 0.55); c.lineTo(rh[0] + 1, rh[1] + 0.05); c.lineTo(lh[0] - 1, lh[1] + 0.05); c.closePath(); c.fill();
    c.restore();
    const bx = (lh[0] + rh[0]) / 2, by = (lh[1] + rh[1]) / 2 - 0.25;
    c.beginPath(); c.rect(bx - 0.35, by - 0.3, 0.7, 0.6); fillStroke(c, P0.acid, INK, L * 0.7);
    if (ch.suit) {
      // Revers mit Zacken
      for (const s of [-1, 1]) {
        c.beginPath(); c.moveTo(nx + s * 0.25, ny - 0.2); c.lineTo(nx + s * 1.45, ny + 0.6); c.lineTo(nx + s * 0.95, ny + 1.25); c.lineTo(nx + s * 1.3, ny + 1.7); c.lineTo(nx + s * 0.4, ny + 3.6); c.closePath();
        fillStroke(c, shade(ch.shirt), INK, L * 0.9);
      }
      c.beginPath(); c.moveTo(nx - 0.32, ny - 0.15); c.lineTo(nx + 0.32, ny - 0.15); c.lineTo(nx + 0.38, ny + 0.9); c.lineTo(nx - 0.38, ny + 0.9); c.closePath(); fillStroke(c, '#fff', INK, L * 0.8);
    } else {
      // hoher Kragen
      c.beginPath(); c.moveTo(nx - 0.9, ny - 0.3); c.lineTo(nx - 0.55, ny - 1.0); c.lineTo(nx + 0.55, ny - 1.0); c.lineTo(nx + 0.9, ny - 0.3); c.quadraticCurveTo(nx, ny + 0.2, nx - 0.9, ny - 0.3);
      fillStroke(c, ch.accent || '#fff', INK, L * 0.9);
    }
    if (ch.tie) {
      c.beginPath(); c.moveTo(nx - 0.28, ny + 0.2); c.lineTo(nx + 0.28, ny + 0.2); c.lineTo(nx + 0.45, ny + 3.3); c.lineTo(nx, ny + 4.0); c.lineTo(nx - 0.45, ny + 3.3); c.closePath();
      fillStroke(c, ch.tie, INK, L);
      if (ch.motif === 'bolt') { c.beginPath(); c.moveTo(nx + 0.12, ny + 1.1); c.lineTo(nx - 0.15, ny + 2.0); c.lineTo(nx + 0.1, ny + 2.0); c.lineTo(nx - 0.12, ny + 2.9); c.strokeStyle = INK; c.lineWidth = L * 0.8; c.stroke(); }
    }
    // Brust-Motiv (Herz / Reißverschluss / Punkte)
    const mxp = lerp(ls[0], rs[0], 0.3), myp = ls[1] + 1.6;
    if (ch.motif === 'heart') { c.beginPath(); c.moveTo(mxp, myp + 0.45); c.bezierCurveTo(mxp - 0.75, myp - 0.1, mxp - 0.35, myp - 0.65, mxp, myp - 0.2); c.bezierCurveTo(mxp + 0.35, myp - 0.65, mxp + 0.75, myp - 0.1, mxp, myp + 0.45); fillStroke(c, ch.accent, INK, L * 0.8); }
    if (ch.motif === 'zip') { c.beginPath(); for (let i = 0; i < 7; i++) { c.moveTo(nx - 0.18, ny + 0.4 + i * 0.5); c.lineTo(nx + 0.18, ny + 0.65 + i * 0.5); } c.strokeStyle = ch.accent; c.lineWidth = L * 1.1; c.stroke(); }
    if (ch.motif === 'dots') { c.fillStyle = ch.accent; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(lerp(ls[0], rs[0], 0.2 + i * 0.15), ls[1] + 1.2 + (i % 2) * 0.9, 0.2, 0, 6.283); c.fill(); } }
  }
  arm('r');
  if (o.mic) {
    const h = J.rHa; c.save(); c.translate(h[0], h[1]); c.rotate(-0.5);
    c.fillStyle = INK; c.fillRect(-0.17, -0.2, 0.34, 1.6);
    c.beginPath(); c.arc(0, -0.55, 0.5, 0, 6.283); fillStroke(c, P0.cyan, INK, L);
    c.restore();
  }
  drawHead(c, J, ch, o.expr || 'shock', L, detail);
  c.restore();
}

function drawHead(c, J, ch, expr, L, detail) {
  const [hx, hy] = J.head;
  const tilt = Math.atan2(J.head[0] - J.neck[0], -(J.head[1] - J.neck[1])) * 0.8;
  c.save(); c.translate(hx, hy); c.rotate(tilt);
  // Haare hinten
  if (ch.hairStyle === 'bun') { c.beginPath(); c.arc(0.1, -1.6, 0.7, 0, 6.283); fillStroke(c, ch.hair, INK, L); }
  if (ch.hairStyle === 'curl') { for (let i = 0; i < 8; i++) { const a = Math.PI * 0.95 + i / 7 * Math.PI * 1.1; c.beginPath(); c.arc(Math.cos(a) * 1.05, Math.sin(a) * 1.1 - 0.2, 0.55, 0, 6.283); fillStroke(c, ch.hair, INK, L); } }
  if (ch.hairStyle === 'wave') { c.beginPath(); c.moveTo(-1.1, -0.6); c.bezierCurveTo(-1.8, 0.6, -1.0, 1.6, -1.6, 2.6); c.lineTo(1.5, 2.4); c.bezierCurveTo(1.0, 1.4, 1.7, 0.4, 1.1, -0.6); c.closePath(); fillStroke(c, shade(ch.hair), INK, L); }
  // Gesicht: hohe Wangenknochen, kantiges Kinn
  const face = (dx, dy) => { c.beginPath();
    c.moveTo(-0.98 + dx, -0.7 + dy); c.lineTo(-1.0 + dx, 0.15 + dy); c.lineTo(-0.72 + dx, 0.95 + dy); c.lineTo(-0.22 + dx, 1.5 + dy); c.lineTo(0.22 + dx, 1.5 + dy);
    c.lineTo(0.72 + dx, 0.95 + dy); c.lineTo(1.0 + dx, 0.15 + dy); c.lineTo(0.98 + dx, -0.7 + dy);
    c.quadraticCurveTo(0.9 + dx, -1.45 + dy, 0 + dx, -1.5 + dy); c.quadraticCurveTo(-0.9 + dx, -1.45 + dy, -0.98 + dx, -0.7 + dy); c.closePath(); };
  cel(c, face, ch.skin, L, { box: [-2, -2, 2, 2], hatch: detail, off: [-0.55, -0.12], hsp: 0.18 });
  if (!detail) {
    // Mini-Gesicht
    c.fillStyle = INK; c.fillRect(-0.6, -0.15, 0.45, 0.16); c.fillRect(0.15, -0.15, 0.45, 0.16);
    c.beginPath(); c.ellipse(0, 0.85, 0.22, expr === 'shock' || expr === 'scream' ? 0.25 : 0.1, 0, 0, 6.283); c.fill();
  } else {
    // Wangenknochen-Strich
    c.beginPath(); c.moveTo(0.55, 0.35); c.lineTo(0.8, 0.75); c.moveTo(-0.6, 0.4); c.lineTo(-0.72, 0.62); c.strokeStyle = INK; c.lineWidth = L * 0.55; c.stroke();
    // Augen: mandelförmig, schwerer Lidstrich
    const ey = -0.12;
    for (const s of [-1, 1]) {
      // lokal gespiegelt: +x zeigt immer zum äußeren Augenwinkel
      c.save(); c.translate(s * 0.46, ey); c.scale(s, 1);
      const eye = () => { c.beginPath(); c.moveTo(-0.33, 0.04); c.quadraticCurveTo(-0.02, -0.26, 0.34, -0.06); c.quadraticCurveTo(0.02, 0.17, -0.33, 0.04); c.closePath(); };
      eye(); c.fillStyle = '#fff'; c.fill();
      const pr = expr === 'shock' || expr === 'scream' ? 0.08 : 0.13, pxo = expr === 'smug' ? 0.09 * s : 0;
      c.save(); eye(); c.clip();
      c.beginPath(); c.arc(pxo, -0.03, pr, 0, 6.283); c.fillStyle = ch.iris || P0.cyan; c.fill();
      c.beginPath(); c.arc(pxo, -0.03, pr * 0.45, 0, 6.283); c.fillStyle = INK; c.fill();
      c.beginPath(); c.arc(pxo - pr * 0.4, -0.03 - pr * 0.4, pr * 0.25, 0, 6.283); c.fillStyle = '#fff'; c.fill();
      c.restore();
      // schwerer Lidstrich, nach außen gezogen
      c.beginPath(); c.moveTo(-0.36, 0.05); c.quadraticCurveTo(-0.02, -0.3, 0.36, -0.08); c.lineTo(0.52, -0.18);
      c.strokeStyle = INK; c.lineWidth = 0.13; c.stroke();
      c.beginPath(); c.moveTo(-0.1, 0.14); c.quadraticCurveTo(0.15, 0.14, 0.3, 0.02); c.lineWidth = 0.04; c.stroke();
      // Braue: dick, kantig, tief über dem Auge
      const angry = expr === 'scream' || expr === 'shock';
      c.beginPath(); c.moveTo(-0.4, -0.3 + (angry ? 0.1 : 0)); c.lineTo(0.05, -0.47); c.lineTo(0.48, -0.42 + (angry ? -0.12 : 0.05));
      c.lineTo(0.44, -0.33 + (angry ? -0.08 : 0.06)); c.lineTo(0.04, -0.37); c.lineTo(-0.38, -0.22 + (angry ? 0.1 : 0)); c.closePath();
      c.fillStyle = INK; c.fill();
      c.restore();
    }
    // feine Gesichtslinien: Tränensack, Lachfalte
    c.strokeStyle = 'rgba(20,11,36,.5)'; c.lineWidth = 0.03;
    for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 0.3, 0.12); c.quadraticCurveTo(sx * 0.48, 0.2, sx * 0.7, 0.1); c.stroke(); }
    c.beginPath(); c.moveTo(0.42, 0.62); c.quadraticCurveTo(0.5, 0.85, 0.44, 1.05); c.stroke();
    // Nase: lange Linie mit Schattendreieck
    c.beginPath(); c.moveTo(0.02, -0.05); c.lineTo(0.2, 0.55); c.lineTo(0.0, 0.62); c.strokeStyle = INK; c.lineWidth = 0.07; c.stroke();
    c.beginPath(); c.moveTo(0.06, 0.05); c.lineTo(0.24, 0.55); c.lineTo(0.38, 0.5); c.closePath(); c.fillStyle = shade(ch.skin); c.fill();
    // Mund: volle Lippen
    const my = 0.92, lips = ch.lips || P0.hot;
    if (expr === 'shock' || expr === 'scream') {
      const h = expr === 'scream' ? 0.3 : 0.2;
      c.beginPath(); c.moveTo(-0.3, my); c.quadraticCurveTo(0, my - 0.1, 0.3, my); c.quadraticCurveTo(0.26, my + h, 0, my + h * 1.15); c.quadraticCurveTo(-0.26, my + h, -0.3, my); c.closePath();
      fillStroke(c, '#5a1238', INK, 0.06);
      c.save(); c.clip(); c.fillStyle = '#fff'; c.fillRect(-0.3, my - 0.1, 0.6, 0.12); c.fillStyle = '#ff6fa8'; c.beginPath(); c.ellipse(0.02, my + h * 1.05, 0.16, 0.1, 0, 0, 6.283); c.fill(); c.restore();
      c.beginPath(); c.moveTo(-0.34, my - 0.02); c.quadraticCurveTo(0, my - 0.17, 0.34, my - 0.02); c.strokeStyle = lips; c.lineWidth = 0.1; c.stroke();
    } else {
      c.beginPath(); c.moveTo(-0.34, my); c.quadraticCurveTo(-0.12, my - 0.14, 0, my - 0.06); c.quadraticCurveTo(0.12, my - 0.14, 0.36, my - (expr === 'smug' ? 0.1 : 0));
      c.quadraticCurveTo(0.1, my + 0.26, -0.34, my); c.closePath(); fillStroke(c, lips, INK, 0.06);
      c.beginPath(); c.moveTo(-0.3, my); c.lineTo(0.34, my - (expr === 'smug' ? 0.08 : 0)); c.strokeStyle = INK; c.lineWidth = 0.06; c.stroke();
      c.beginPath(); c.ellipse(-0.05, my + 0.1, 0.08, 0.03, 0, 0, 6.283); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
    }
  }
  // Haare vorne: skulptiert, mit Glanzstreifen
  const hair = (dx, dy) => { c.beginPath();
    switch (ch.hairStyle) {
      case 'pomp':
        c.moveTo(-1.05 + dx, -0.25 + dy); c.quadraticCurveTo(-1.4 + dx, -1.7 + dy, -0.3 + dx, -1.85 + dy);
        c.bezierCurveTo(0.2 + dx, -3.6 + dy, 2.9 + dx, -3.4 + dy, 2.45 + dx, -1.85 + dy); c.quadraticCurveTo(1.9 + dx, -2.15 + dy, 1.25 + dx, -1.6 + dy);
        c.quadraticCurveTo(1.25 + dx, -0.9 + dy, 1.05 + dx, -0.25 + dy); c.quadraticCurveTo(0.85 + dx, -1.05 + dy, 0.2 + dx, -1.1 + dy); c.quadraticCurveTo(-0.6 + dx, -1.0 + dy, -1.05 + dx, -0.25 + dy); break;
      case 'spike':
        c.moveTo(-1.05 + dx, -0.2 + dy);
        for (let i = 0; i <= 8; i++) { const a = Math.PI * 1.0 + i / 8 * Math.PI, r = i % 2 ? 1.3 : 2.3 + (i === 4 ? 0.5 : 0) + (i === 6 ? 0.3 : 0);
          c.lineTo(Math.cos(a) * r * (i % 2 ? 1 : 0.92) + dx, Math.sin(a) * r - 0.25 + dy); }
        c.lineTo(1.05 + dx, -0.2 + dy); c.quadraticCurveTo(0.4 + dx, -1.0 + dy, -0.2 + dx, -0.85 + dy); c.quadraticCurveTo(-0.7 + dx, -0.8 + dy, -1.05 + dx, -0.2 + dy); break;
      case 'wave':
        c.moveTo(-1.15 + dx, 0.3 + dy); c.quadraticCurveTo(-1.35 + dx, -1.6 + dy, 0.1 + dx, -1.7 + dy); c.quadraticCurveTo(1.5 + dx, -1.7 + dy, 1.2 + dx, 0.1 + dy);
        c.quadraticCurveTo(0.9 + dx, -0.9 + dy, 0.2 + dx, -0.95 + dy); c.quadraticCurveTo(-0.5 + dx, -0.6 + dy, -0.6 + dx, 0.2 + dy); c.closePath(); break;
      default: // bun, curl
        c.moveTo(-1.05 + dx, -0.15 + dy); c.quadraticCurveTo(-1.15 + dx, -1.6 + dy, 0 + dx, -1.6 + dy); c.quadraticCurveTo(1.15 + dx, -1.6 + dy, 1.05 + dx, -0.15 + dy);
        c.quadraticCurveTo(0.55 + dx, -1.0 + dy, -0.1 + dx, -0.95 + dy); c.quadraticCurveTo(-0.6 + dx, -0.95 + dy, -1.05 + dx, -0.15 + dy);
    }
    c.closePath(); };
  cel(c, hair, ch.hair, L, { box: [-3, -4, 3, 1], hatch: false, off: [-0.35, -0.2] });
  if (detail) {
    // feine Haarsträhnen
    c.save(); hair(0, 0); c.clip(); c.strokeStyle = 'rgba(20,11,36,.45)'; c.lineWidth = 0.035;
    for (let i = 0; i < 9; i++) { const x = -1.1 + i * 0.32; c.beginPath(); c.moveTo(x, -0.3); c.quadraticCurveTo(x + 0.5, -1.6, x + 1.1, -2.9); c.stroke(); }
    c.restore();
    c.beginPath();
    if (ch.hairStyle === 'pomp') { c.moveTo(-0.3, -1.55); c.bezierCurveTo(0.3, -2.8, 1.6, -2.9, 2.05, -2.2); }
    else { c.moveTo(-0.55, -1.25); c.quadraticCurveTo(0.1, -1.55, 0.65, -1.35); }
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.14; c.stroke();
  }
  c.restore();
}

/* ---------- Kuh ---------- */
function drawCow(c, x, y, size, st, rot, expr) {
  const C = P0.cow, L = 0.08;
  c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(size, size);
  c.lineJoin = 'round'; c.lineCap = 'round';
  for (const lx of [-0.7, -0.4, 0.45, 0.75]) { capsule(c, [lx, 0.2], [lx + (rot ? 0.2 : 0), 1.0], 0.13, 0.11); fillStroke(c, shade(C.body), INK, L); c.beginPath(); c.ellipse(lx + (rot ? 0.2 : 0), 1.05, 0.14, 0.08, 0, 0, 6.283); fillStroke(c, INK, INK, 0); }
  c.beginPath(); c.moveTo(-1.05, -0.2); c.quadraticCurveTo(-1.45, 0.1, -1.35, 0.55); c.strokeStyle = INK; c.lineWidth = L * 1.2; c.stroke();
  const body = (dx, dy) => { c.beginPath(); c.moveTo(-1.1 + dx, -0.35 + dy); c.quadraticCurveTo(-1.15 + dx, 0.45 + dy, -0.6 + dx, 0.45 + dy); c.lineTo(0.7 + dx, 0.45 + dy); c.quadraticCurveTo(1.15 + dx, 0.4 + dy, 1.1 + dx, -0.2 + dy); c.quadraticCurveTo(1.05 + dx, -0.6 + dy, 0.6 + dx, -0.62 + dy); c.lineTo(-0.6 + dx, -0.62 + dy); c.quadraticCurveTo(-1.08 + dx, -0.65 + dy, -1.1 + dx, -0.35 + dy); c.closePath(); };
  c.save(); body(0, 0); c.fillStyle = shade(C.body); c.fill(); c.clip(); body(-0.12, -0.12); c.fillStyle = C.body; c.fill();
  c.fillStyle = C.spot;
  for (const [sx, sy, r] of [[-0.6, -0.3, 0.28], [0.1, 0.1, 0.33], [0.65, -0.35, 0.22], [-0.2, -0.55, 0.18]]) { c.beginPath(); c.ellipse(sx, sy, r * 1.2, r, 0.4, 0, 6.283); c.fill(); }
  c.beginPath(); c.rect(-1.2, 0.12, 2.4, 0.5); c.clip(); hatchRect(c, -1.2, 0, 1.2, 0.6, 0.08, -0.8, 'rgba(20,11,36,.55)', 0.025);
  c.restore();
  body(0, 0); fillStroke(c, null, INK, L);
  c.beginPath(); c.ellipse(0.25, 0.5, 0.18, 0.1, 0, 0, 6.283); fillStroke(c, C.nose, INK, L * 0.8);
  c.save(); c.translate(1.15, -0.55);
  c.beginPath(); c.moveTo(-0.15, -0.3); c.lineTo(-0.4, -0.62); c.lineTo(-0.05, -0.38); fillStroke(c, C.horn, INK, L * 0.8);
  c.beginPath(); c.moveTo(0.25, -0.3); c.lineTo(0.5, -0.62); c.lineTo(0.35, -0.25); fillStroke(c, C.horn, INK, L * 0.8);
  c.beginPath(); c.ellipse(0.08, 0, 0.36, 0.34, 0, 0, 6.283); fillStroke(c, C.body, INK, L);
  c.beginPath(); c.ellipse(0.22, 0.24, 0.3, 0.2, 0, 0, 6.283); fillStroke(c, C.nose, INK, L);
  c.fillStyle = INK; c.beginPath(); c.arc(0.12, 0.24, 0.035, 0, 6.283); c.arc(0.32, 0.24, 0.035, 0, 6.283); c.fill();
  if (expr === 'calm') { c.beginPath(); c.arc(-0.02, -0.05, 0.07, 0.2, Math.PI - 0.2); c.arc(0.22, -0.05, 0.07, 0.2, Math.PI - 0.2); c.strokeStyle = INK; c.lineWidth = 0.03; c.stroke(); }
  else { c.beginPath(); c.arc(-0.02, -0.06, 0.09, 0, 6.283); c.arc(0.22, -0.06, 0.09, 0, 6.283); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 0.025; c.stroke();
    c.beginPath(); c.arc(0.0, -0.06, 0.03, 0, 6.283); c.arc(0.24, -0.06, 0.03, 0, 6.283); c.fillStyle = INK; c.fill();
    c.beginPath(); c.ellipse(0.22, 0.36, 0.07, 0.05, 0, 0, 6.283); c.fillStyle = '#3a0f2a'; c.fill(); }
  c.restore();
  c.restore();
}

/* ---------- Muster ---------- */
let patCanvas = null;
function pattern(ctx) {
  if (!patCanvas) {
    patCanvas = document.createElement('canvas'); patCanvas.width = patCanvas.height = 7;
    const g = patCanvas.getContext('2d'); g.fillStyle = 'rgba(20,11,36,.10)'; g.beginPath(); g.arc(3.5, 3.5, 1.2, 0, 6.29); g.fill();
  }
  return ctx.createPattern(patCanvas, 'repeat');
}
// ゴゴゴ-Schriftzug (Bedrohungs-Lautmalerei)
function menace(c, x, y, size, t, col) {
  c.save(); c.font = `${size}px ${P0.fontDisplay}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const yy = y + i * size * 1.05, xx = x + Math.sin(t * 3 + i * 1.7) * size * 0.06 + (i % 2) * size * 0.35;
    c.save(); c.translate(xx, yy); c.rotate(-0.12 + i * 0.05);
    c.lineWidth = size * 0.22; c.strokeStyle = INK; c.strokeText('ゴ', 0, 0);
    c.fillStyle = col || P0.acid; c.fillText('ゴ', 0, 0);
    c.restore();
  }
  c.restore();
}

/* ---------- Spiel-Icons (für Startseite und App-Icon) ---------- */
function burst(c, cx, cy, R, n, a, b, rot = 0) {
  for (let i = 0; i < n; i++) { const a0 = rot + i / n * 6.283, a1 = a0 + 3.1416 / n;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R); c.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R); c.closePath(); c.fillStyle = i % 2 ? a : b; c.fill(); }
}
const ICONS = {
  tornado: { bg: ['#6a2cff', '#ff2e88'], draw(c, s, t) {
    const L = s * 0.028;
    // Staub am Boden
    c.fillStyle = 'rgba(255,122,26,.75)'; c.beginPath(); c.ellipse(s * 0.53, s * 0.86, s * 0.2, s * 0.045, 0, 0, 6.283); c.fill();
    // Rüssel
    const N = 20, Lp = [], Rp = [];
    for (let i = 0; i <= N; i++) { const f = i / N, y = s * (0.27 + f * 0.6), w = s * (0.5 * Math.pow(1 - f, 1.45) + 0.045), x = s * (0.48 + Math.sin(f * 3.6 + t * 2) * 0.035 * f + f * 0.05); Lp.push([x - w / 2, y]); Rp.push([x + w / 2, y]); }
    const path = () => { c.beginPath(); Lp.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); for (let i = N; i >= 0; i--) c.lineTo(Rp[i][0], Rp[i][1]); c.closePath(); };
    path(); c.fillStyle = P0.acid; c.fill();
    c.save(); path(); c.clip(); c.fillStyle = '#8fd400'; c.beginPath(); c.moveTo(s * 0.5, 0); c.lineTo(s, 0); c.lineTo(s, s); c.lineTo(s * 0.56, s); c.closePath(); c.fill();
    c.strokeStyle = INK; c.lineWidth = L * 0.75;
    for (let k = 1; k < 7; k++) { const i = Math.round(k / 7 * N); c.beginPath(); c.moveTo(Lp[i][0] + s * 0.01, Lp[i][1] - s * 0.01); c.quadraticCurveTo((Lp[i][0] + Rp[i][0]) / 2, Lp[i][1] + s * 0.035, Rp[i][0] - s * 0.01, Rp[i][1] - s * 0.025); c.stroke(); }
    c.restore(); path(); c.strokeStyle = INK; c.lineWidth = L; c.lineJoin = 'round'; c.stroke();
    // Wolkenband
    c.fillStyle = '#2a1650'; c.strokeStyle = INK; c.lineWidth = L;
    const cloud = () => { c.beginPath(); for (const [x, y, r] of [[0.22, 0.24, 0.1], [0.36, 0.18, 0.13], [0.54, 0.16, 0.14], [0.72, 0.2, 0.12], [0.84, 0.26, 0.08]]) { c.moveTo(s * (x + r), s * y); c.arc(s * x, s * y, s * r, 0, 6.283); } c.rect(s * 0.16, s * 0.2, s * 0.72, s * 0.1); };
    cloud(); c.fill(); c.save(); cloud(); c.clip(); c.fillStyle = '#4b2a8a'; c.fillRect(0, 0, s, s * 0.2); c.restore();
    c.beginPath(); c.moveTo(s * 0.14, s * 0.3); c.lineTo(s * 0.9, s * 0.3); c.stroke();
    for (const [x, y, r] of [[0.22, 0.24, 0.1], [0.36, 0.18, 0.13], [0.54, 0.16, 0.14], [0.72, 0.2, 0.12], [0.84, 0.26, 0.08]]) { c.beginPath(); c.arc(s * x, s * y, s * r, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); }
    // Kuh
    drawCow(c, s * 0.8, s * 0.6, s * 0.065, 'pop', -0.6);
  } },
  heat: { bg: ['#ff7a1a', '#ff2e88'], draw(c, s) {
    const L = s * 0.03; c.strokeStyle = INK; c.lineWidth = L;
    c.beginPath(); c.arc(s * 0.7, s * 0.28, s * 0.16, 0, 6.283); c.fillStyle = '#fff27a'; c.fill(); c.stroke();
    c.beginPath(); c.rect(s * 0.28, s * 0.22, s * 0.3, s * 0.7); c.fillStyle = '#25e0ff'; c.fill(); c.save(); c.clip(); c.fillStyle = shade('#25e0ff'); c.fillRect(s * 0.45, 0, s, s); c.restore(); c.stroke();
    c.fillStyle = '#fff27a'; for (let r = 0; r < 6; r++) for (let k = 0; k < 2; k++) { c.beginPath(); c.rect(s * (0.32 + k * 0.13), s * (0.27 + r * 0.1), s * 0.08, s * 0.06); c.fill(); c.lineWidth = L * 0.5; c.stroke(); }
    c.lineWidth = L * 0.8; c.strokeStyle = '#fff'; for (let k = 0; k < 3; k++) { c.beginPath(); for (let y = 0; y < 0.25; y += 0.02) c.lineTo(s * (0.7 + k * 0.08 + Math.sin(y * 40) * 0.015), s * (0.85 - y)); c.stroke(); }
  } },
  wave: { bg: ['#25e0ff', '#8b5cff'], draw(c, s) {
    const L = s * 0.03; c.strokeStyle = INK; c.lineWidth = L;
    // große, sich brechende Welle
    const w = () => { c.beginPath(); c.moveTo(-s * 0.05, s * 1.05); c.bezierCurveTo(-s * 0.05, s * 0.45, s * 0.35, s * 0.12, s * 0.72, s * 0.18);
      c.bezierCurveTo(s * 0.95, s * 0.22, s * 0.98, s * 0.42, s * 0.82, s * 0.5); c.bezierCurveTo(s * 0.78, s * 0.38, s * 0.62, s * 0.36, s * 0.56, s * 0.5);
      c.bezierCurveTo(s * 0.5, s * 0.66, s * 0.7, s * 0.8, s * 1.05, s * 0.78); c.lineTo(s * 1.05, s * 1.05); c.closePath(); };
    w(); c.fillStyle = '#1d6bff'; c.fill();
    c.save(); w(); c.clip(); c.fillStyle = '#25e0ff'; c.beginPath(); c.ellipse(s * 0.2, s * 0.7, s * 0.45, s * 0.5, 0, 0, 6.283); c.fill();
    hatchRect(c, s * 0.5, s * 0.5, s, s, s * 0.04, -0.9, 'rgba(20,11,36,.45)', L * 0.5); c.restore(); w(); c.stroke();
    // Schaumkrone
    c.fillStyle = '#fff'; for (const [x, y, r] of [[0.62, 0.2, 0.05], [0.75, 0.19, 0.06], [0.86, 0.26, 0.05], [0.9, 0.38, 0.04]]) { c.beginPath(); c.arc(s * x, s * y, s * r, 0, 6.283); c.fill(); c.stroke(); }
    // Surfbrett
    c.beginPath(); c.ellipse(s * 0.38, s * 0.62, s * 0.15, s * 0.04, -0.5, 0, 6.283); c.fillStyle = P0.hot; c.fill(); c.stroke();
  } },
  flood: { bg: ['#2a1650', '#25e0ff'], draw(c, s) {
    const L = s * 0.03; c.strokeStyle = INK; c.lineWidth = L;
    c.beginPath(); c.moveTo(0, s * 0.3); c.lineTo(s * 0.35, s * 0.75); c.lineTo(s * 0.65, s * 0.75); c.lineTo(s, s * 0.3); c.lineTo(s, s); c.lineTo(0, s); c.closePath(); c.fillStyle = '#2bd47a'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(s * 0.2, s * 0.58); c.lineTo(s * 0.8, s * 0.58); c.lineTo(s * 0.68, s * 0.8); c.lineTo(s * 0.32, s * 0.8); c.closePath(); c.fillStyle = '#8b5cff'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(s * 0.44, s * 0.58); c.lineTo(s * 0.44, s * 0.46); c.lineTo(s * 0.5, s * 0.4); c.lineTo(s * 0.56, s * 0.46); c.lineTo(s * 0.56, s * 0.58); c.fillStyle = '#ffd84a'; c.fill(); c.stroke();
    c.lineWidth = L * 0.7; c.strokeStyle = '#fff'; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(s * (0.3 + k * 0.12), s * 0.66); c.quadraticCurveTo(s * (0.36 + k * 0.12), s * 0.62, s * (0.42 + k * 0.12), s * 0.66); c.stroke(); }
    // Hubschrauber
    c.lineWidth = L * 0.8; c.beginPath(); c.moveTo(s * 0.3, s * 0.13); c.lineTo(s * 0.72, s * 0.13); c.stroke();
    c.beginPath(); c.moveTo(s * 0.62, s * 0.24); c.lineTo(s * 0.86, s * 0.2); c.stroke();
    c.beginPath(); c.ellipse(s * 0.5, s * 0.24, s * 0.13, s * 0.08, 0, 0, 6.283); c.fillStyle = P0.hot; c.fill(); c.stroke();
    c.beginPath(); c.ellipse(s * 0.45, s * 0.22, s * 0.05, s * 0.035, 0, 0, 6.283); c.fillStyle = '#25e0ff'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(s * 0.5, s * 0.16); c.lineTo(s * 0.5, s * 0.13); c.stroke();
  } },
  mud: { bg: ['#ff7a1a', '#8b5cff'], draw(c, s) {
    const L = s * 0.03; c.strokeStyle = INK; c.lineWidth = L;
    c.beginPath(); c.moveTo(0, s * 0.2); c.lineTo(s, s * 0.9); c.lineTo(0, s * 0.9); c.closePath(); c.fillStyle = '#7a4a2a'; c.fill(); c.stroke();
    c.fillStyle = '#c98a4a'; for (const [x, y, r] of [[0.25, 0.5, 0.07], [0.45, 0.66, 0.06], [0.12, 0.7, 0.05], [0.62, 0.8, 0.05]]) { c.beginPath(); c.arc(s * x, s * y, s * r, 0, 6.283); c.fill(); c.stroke(); }
    c.beginPath(); c.moveTo(s * 0.62, s * 0.36); c.lineTo(s * 0.86, s * 0.36); c.lineTo(s * 0.86, s * 0.56); c.lineTo(s * 0.62, s * 0.56); c.closePath(); c.fillStyle = '#ffd84a'; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(s * 0.58, s * 0.38); c.lineTo(s * 0.74, s * 0.24); c.lineTo(s * 0.9, s * 0.38); c.closePath(); c.fillStyle = P0.hot; c.fill(); c.stroke();
  } },
  snow: { bg: ['#9fd8ff', '#8b5cff'], draw(c, s) {
    const L = s * 0.03; c.strokeStyle = INK; c.lineWidth = L;
    c.beginPath(); c.moveTo(0, s * 0.8); c.lineTo(s * 0.4, s * 0.18); c.lineTo(s * 0.7, s * 0.5); c.lineTo(s * 0.85, s * 0.35); c.lineTo(s, s * 0.55); c.lineTo(s, s); c.lineTo(0, s); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.save(); c.clip(); c.fillStyle = '#c9b8ff'; c.beginPath(); c.moveTo(s * 0.4, s * 0.18); c.lineTo(s, s); c.lineTo(s, s * 0.3); c.fill(); c.restore(); c.stroke();
    c.fillStyle = '#fff'; for (const [x, y, r] of [[0.3, 0.62, 0.1], [0.45, 0.72, 0.13], [0.2, 0.8, 0.12]]) { c.beginPath(); c.arc(s * x, s * y, s * r, 0, 6.283); c.fill(); c.stroke(); }
    c.beginPath(); c.moveTo(s * 0.62, s * 0.86); c.lineTo(s * 0.92, s * 0.74); c.strokeStyle = P0.hot; c.lineWidth = L * 1.4; c.stroke();
  } },
  jump: { bg: ['#25e0ff', '#d4ff3a'], draw(c, s) {
    const L = s * 0.03; c.strokeStyle = INK; c.lineWidth = L;
    c.beginPath(); c.arc(s * 0.5, s * 0.42, s * 0.3, Math.PI, 0); c.closePath(); c.fillStyle = P0.hot; c.fill(); c.save(); c.clip(); c.fillStyle = '#fff'; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(s * 0.5, s * 0.42); c.arc(s * 0.5, s * 0.42, s * 0.3, Math.PI + k * 0.84 + 0.2, Math.PI + k * 0.84 + 0.62); c.fill(); } c.restore(); c.stroke();
    c.lineWidth = L * 0.5; c.beginPath(); c.moveTo(s * 0.22, s * 0.42); c.lineTo(s * 0.5, s * 0.72); c.lineTo(s * 0.78, s * 0.42); c.moveTo(s * 0.5, s * 0.12); c.lineTo(s * 0.5, s * 0.72); c.stroke();
    drawFigure(c, { pose: 'fly', x: s * 0.5, y: s * 0.93, h: s * 0.3, ch: { ...CHUCK.pop, suit: false, tie: null }, expr: 'scream' });
  } }
};
function drawIcon(c, id, s, t = 0, opts = {}) {
  const ic = ICONS[id]; if (!ic) return;
  c.save(); c.beginPath(); c.rect(0, 0, s, s); c.clip();
  const g = c.createLinearGradient(0, 0, s, s); g.addColorStop(0, ic.bg[0]); g.addColorStop(1, ic.bg[1]);
  c.fillStyle = g; c.fillRect(0, 0, s, s);
  c.save(); c.globalAlpha = 0.18; burst(c, s * 0.5, s * 0.45, s * 1.2, 32, '#fff', 'rgba(255,255,255,0)', t * 0.05); c.restore();
  c.fillStyle = pattern(c); c.globalAlpha = 0.6; c.fillRect(0, 0, s, s); c.globalAlpha = 1;
  c.lineJoin = 'round'; c.lineCap = 'round';
  ic.draw(c, s, t);
  if (opts.locked) { c.fillStyle = 'rgba(12,8,24,.25)'; c.fillRect(0, 0, s, s); }
  c.restore();
}

window.HMA = {
  style: STYLE, setStyle() {}, onStyle() {},
  PAL, CHUCK, POSES, FIG_H, INK, randomChar, drawFigure, drawCow, pattern, hatchRect, capsule, fillStroke, cel, shade, light, mix,
  menace, burst, drawIcon, ICONS,
  // Haptik: iOS (ab 18) löst über einen versteckten Schalter ein Klick-Feedback aus, Android über vibrate
  haptic(kind = 'light') {
    try {
      if (navigator.vibrate) { navigator.vibrate(kind === 'heavy' ? 30 : kind === 'medium' ? 18 : 8); return; }
      let l = document.getElementById('hma-haptic');
      if (!l) { l = document.createElement('label'); l.id = 'hma-haptic'; l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';
        const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); }
      l.click();
    } catch (e) {}
  },
  // Stubs alter Funktionen (Holzschnitt-Stil wurde entfernt)
  curl() {}, seigaiha() {}
};
})();
