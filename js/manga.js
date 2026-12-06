/* Hot Mess Arcade – gemeinsames Stil-System und Figuren-Renderer
 * Zwei Stile:
 *   pop  = „Pop-Drama“  (angelehnt an Hirohiko Arakis Farb- und Posen-Stil)
 *   wood = „Holzschnitt“ (angelehnt an Toshio Saekis flache Holzschnitt-Linien)
 * Alle Figuren sind eigene Erfindungen und werden komplett im Code gezeichnet.
 */
(function () {
'use strict';
const KEY = 'hma.style';
const STYLES = ['pop', 'wood'];
let style = 'pop';
try { const s = localStorage.getItem(KEY); if (STYLES.includes(s)) style = s; } catch (e) {}
document.documentElement.dataset.style = style;
const listeners = [];
function syncButtons() {
  document.querySelectorAll('[data-set-style]').forEach(b => {
    const on = b.dataset.setStyle === style;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  });
}
function set(s) {
  if (!STYLES.includes(s) || s === style) return;
  style = s; document.documentElement.dataset.style = s;
  try { localStorage.setItem(KEY, s); } catch (e) {}
  syncButtons(); listeners.forEach(f => f(s));
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-set-style]'); if (b) set(b.dataset.setStyle); });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncButtons); else syncButtons();

const lerp = (a, b, t) => a + (b - a) * t;
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------- Paletten ---------- */
const PAL = {
  pop: {
    ink: '#120d1c', lw: 1, fontDisplay: '"Dela Gothic One","Hiragino Sans",Impact,sans-serif',
    skin: ['#b98cff', '#7ff0c8', '#ffb3d9', '#ffd84a', '#ff9a6b'],
    hair: ['#ff2e88', '#25e0ff', '#120d1c', '#d4ff3a', '#7b2cff'],
    cloth: ['#ff2e88', '#25e0ff', '#d4ff3a', '#7b2cff', '#ff7a1a'],
    pants: ['#1a1030', '#7b2cff', '#25e0ff', '#ff2e88'],
    iris: ['#25e0ff', '#d4ff3a', '#ff2e88'],
    lips: '#ff2e88', shade: 'rgba(18,13,28,.6)',
    cow: { body: '#c9a6ff', spot: '#d4ff3a', nose: '#ff2e88', horn: '#fff27a' },
    hot: '#ff2e88', acid: '#d4ff3a', cyan: '#25e0ff', purple: '#7b2cff', orange: '#ff7a1a', paper: '#fff6c9'
  },
  wood: {
    ink: '#2e2622', lw: 0.5, fontDisplay: '"Zen Antique","Hiragino Mincho ProN","Yu Mincho",serif',
    skin: ['#f7e3d0', '#f3dcc6', '#f9e8da'],
    hair: ['#2e2622', '#3b302b'],
    cloth: ['#f3c9c4', '#cfe3c4', '#c9dbe3', '#e7d3e8', '#efe0b5', '#9fb3c8'],
    pants: ['#2f4a7a', '#5c5470', '#8a6f5c', '#6e7f6a'],
    iris: ['#2e2622'],
    lips: '#d6452b', shade: null,
    cow: { body: '#fbf6ec', spot: '#2f4a7a', nose: '#f2b8b0', horn: '#efe0b5' },
    hot: '#d6452b', acid: '#f6d7a7', cyan: '#9fc4d6', purple: '#2f4a7a', orange: '#e58e5a', paper: '#f4ead6'
  }
};

const CHUCK = {
  pop: { skin: '#ffd84a', hair: '#ff2e88', hairStyle: 'pomp', shirt: '#7b2cff', tie: '#d4ff3a', pants: '#1a1030', iris: '#25e0ff' },
  wood: { skin: '#f7e3d0', hair: '#2e2622', hairStyle: 'pomp', shirt: '#2f4a7a', tie: '#d6452b', pants: '#2f4a7a', iris: '#2e2622' }
};
function randomChar(st) {
  const P = PAL[st];
  return { skin: pick(P.skin), hair: pick(P.hair), hairStyle: pick(st === 'wood' ? ['bowl', 'bun', 'bowl', 'curl'] : ['spike', 'curl', 'bun', 'spike', 'pomp']),
    shirt: pick(P.cloth), pants: pick(P.pants), iris: pick(P.iris), tie: null };
}

/* ---------- Posen (Einheit: Kopfradius, Ursprung Hüftmitte, y nach unten) ---------- */
const STAND = { head: [0, -6.3], neck: [0, -5.1], lSh: [-1.35, -4.8], rSh: [1.35, -4.8], lEl: [-1.75, -2.9], lHa: [-1.85, -1.1], rEl: [1.75, -2.9], rHa: [1.85, -1.1],
  lHip: [-0.7, 0], rHip: [0.7, 0], lKn: [-0.8, 2.3], lFt: [-0.9, 4.6], rKn: [0.8, 2.3], rFt: [0.9, 4.6] };
const POSES = {
  stand: STAND,
  point: { ...STAND, head: [0.35, -6.25], lSh: [-1.15, -4.8], rSh: [1.45, -4.95], rEl: [3.0, -5.7], rHa: [4.7, -6.5], lEl: [-2.4, -2.9], lHa: [-1.05, -1.25],
    lKn: [-1.7, 2.1], lFt: [-2.7, 4.6], rKn: [1.05, 2.3], rFt: [1.7, 4.6] },
  pose: { ...STAND, head: [-0.25, -6.2], rSh: [1.2, -4.95], rEl: [2.5, -5.8], rHa: [0.25, -6.35], lSh: [-1.35, -4.7], lEl: [-2.6, -2.8], lHa: [-1.05, -0.85],
    lHip: [-0.5, 0], rHip: [0.95, 0.1], lKn: [0.25, 2.3], lFt: [1.05, 4.6], rKn: [0.7, 2.2], rFt: [-0.45, 4.6] },
  scream: { ...STAND, lEl: [-2.3, -4.2], lHa: [-0.95, -5.95], rEl: [2.3, -4.2], rHa: [0.95, -5.95], lKn: [-0.35, 2.2], lFt: [-1.4, 4.5], rKn: [0.35, 2.2], rFt: [1.4, 4.5] },
  fly: { ...STAND, head: [0.25, -6.3], lEl: [-2.6, -6.0], lHa: [-3.9, -7.1], rEl: [2.8, -5.5], rHa: [4.3, -5.0], lKn: [-1.8, 1.6], lFt: [-3.3, 2.8], rKn: [1.25, 2.0], rFt: [2.9, 3.4] },
  run: { ...STAND, lEl: [-2.1, -3.6], lHa: [-2.9, -4.9], rEl: [1.5, -3.1], rHa: [2.5, -2.3], lKn: [-1.6, 1.8], lFt: [-2.6, 3.5], rKn: [1.0, 2.1], rFt: [0.6, 4.6] },
  calm: { ...STAND, lEl: [-1.45, -3.0], lHa: [-0.2, -2.2], rEl: [1.45, -3.0], rHa: [0.2, -2.2], lKn: [-0.4, 2.3], lFt: [-0.4, 4.6], rKn: [0.4, 2.3], rFt: [0.4, 4.6] },
  mic: { ...STAND, rEl: [1.85, -3.4], rHa: [0.75, -5.05], lEl: [-2.3, -3.6], lHa: [-3.3, -4.9] },
  cling: { ...STAND, lEl: [-0.7, -6.7], lHa: [-0.4, -8.5], rEl: [0.7, -6.7], rHa: [0.4, -8.5], lKn: [-0.7, 2.4], lFt: [-1.7, 4.4], rKn: [0.9, 2.2], rFt: [2.1, 3.9] }
};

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
function hatchRect(c, x0, y0, x1, y1, sp, ang, col, lw) {
  c.save(); c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
  const d = Math.hypot(x1 - x0, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const ux = Math.cos(ang), uy = Math.sin(ang), vx = -uy, vy = ux;
  for (let k = -d; k < d; k += sp) { c.moveTo(cx - ux * d + vx * k, cy - uy * d + vy * k); c.lineTo(cx + ux * d + vx * k, cy + uy * d + vy * k); }
  c.stroke(); c.restore();
}
function fillStroke(c, fill, ink, lw) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw > 0) { c.strokeStyle = ink; c.lineWidth = lw; c.stroke(); } }

/* ---------- Figur ---------- */
function drawFigure(c, o) {
  const st = o.style || style, P = PAL[st], pop = st === 'pop';
  const ch = o.ch || CHUCK[st];
  let J = POSES[o.pose] || STAND;
  if (o.pose === 'run' && o.t !== undefined && Math.sin(o.t * 16) < 0) {
    J = { ...J, lKn: [-J.rKn[0], J.rKn[1]], lFt: [-J.rFt[0], J.rFt[1]], rKn: [-J.lKn[0], J.lKn[1]], rFt: [-J.lFt[0], J.lFt[1]],
      lEl: [-J.rEl[0], J.rEl[1]], lHa: [-J.rHa[0], J.rHa[1]], rEl: [-J.lEl[0], J.lEl[1]], rHa: [-J.lHa[0], J.lHa[1]] };
  }
  const u = o.h / 11.9;
  const lw = Math.max(0.8, (pop ? 0.2 : 0.09) * u * (o.lwMul || 1));
  const ink = P.ink;
  const q = k => [J[k][0], J[k][1]];
  c.save();
  c.translate(o.x, o.y);
  if (o.rot) { c.translate(0, -5 * u); c.rotate(o.rot); c.translate(0, 5 * u); }
  c.scale(u * (o.flip ? -1 : 1), u);
  c.translate(0, -4.6);
  c.lineJoin = 'round'; c.lineCap = 'round';
  const L = lw / u;
  // Schatten-Seite für Pop
  const shadeHatch = (pathFn, bx0, by0, bx1, by1) => {
    if (!pop) return;
    c.save(); pathFn(); c.clip();
    c.beginPath(); c.rect((bx0 + bx1) / 2 + 0.1, by0 - 1, bx1, by1 - by0 + 2); c.clip();
    c.fillStyle = 'rgba(18,13,28,.22)'; c.fillRect(bx0 - 2, by0 - 2, bx1 - bx0 + 4, by1 - by0 + 4);
    hatchRect(c, bx0 - 2, by0 - 2, bx1 + 2, by1 + 2, 0.34, -0.9, 'rgba(18,13,28,.75)', 0.07);
    c.restore();
  };
  const arm = (s) => {
    capsule(c, q(s + 'Sh'), q(s + 'El'), 0.46, 0.38); fillStroke(c, ch.shirt, ink, L);
    capsule(c, q(s + 'El'), q(s + 'Ha'), 0.38, 0.28); fillStroke(c, ch.shirt, ink, L);
    c.beginPath(); c.arc(J[s + 'Ha'][0], J[s + 'Ha'][1], 0.36, 0, 6.283); fillStroke(c, ch.skin, ink, L);
  };
  const leg = (s) => {
    capsule(c, q(s + 'Hip'), q(s + 'Kn'), 0.62, 0.48); fillStroke(c, ch.pants, ink, L);
    capsule(c, q(s + 'Kn'), q(s + 'Ft'), 0.48, 0.34); fillStroke(c, ch.pants, ink, L);
    const f = J[s + 'Ft'];
    c.beginPath(); c.ellipse(f[0] + (s === 'l' ? -0.2 : 0.2), f[1] + 0.15, 0.62, 0.32, 0, 0, 6.283); fillStroke(c, pop ? ink : '#5c4a40', ink, L);
  };
  leg('l'); arm('l');
  // Rumpf
  const ls = J.lSh, rs = J.rSh, lh = J.lHip, rh = J.rHip;
  const wy = lerp(ls[1], lh[1], 0.62), wn = pop ? 0.78 : 0.95;
  const wl = lerp(ls[0], lh[0], 0.62) * wn, wr = lerp(rs[0], rh[0], 0.62) * wn;
  const torso = () => { c.beginPath(); c.moveTo(ls[0] - 0.3, ls[1] - 0.1); c.quadraticCurveTo((ls[0] + rs[0]) / 2, ls[1] - 0.45, rs[0] + 0.3, rs[1] - 0.1);
    c.quadraticCurveTo(wr + 0.25, wy - 1.2, wr + 0.1, wy); c.lineTo(rh[0] + 0.35, rh[1] + 0.35);
    c.quadraticCurveTo((lh[0] + rh[0]) / 2, rh[1] + 0.6, lh[0] - 0.35, lh[1] + 0.35); c.lineTo(wl - 0.1, wy);
    c.quadraticCurveTo(wl - 0.25, wy - 1.2, ls[0] - 0.3, ls[1] - 0.1); c.closePath(); };
  leg('r');
  capsule(c, J.neck, [J.head[0] * 0.6, J.head[1] + 0.6], 0.38, 0.38); fillStroke(c, ch.skin, ink, L);
  torso(); fillStroke(c, ch.shirt, ink, L);
  shadeHatch(torso, Math.min(ls[0], lh[0]) - 0.4, ls[1] - 0.6, Math.max(rs[0], rh[0]) + 0.4, rh[1] + 0.7);
  if (ch.tie) {
    const nx = J.neck[0], ny = J.neck[1] + 0.25;
    c.beginPath(); c.moveTo(nx - 0.22, ny); c.lineTo(nx + 0.22, ny); c.lineTo(nx + 0.32, ny + 2.4); c.lineTo(nx, ny + 2.9); c.lineTo(nx - 0.32, ny + 2.4); c.closePath();
    fillStroke(c, ch.tie, ink, L);
    // Revers
    c.beginPath(); c.moveTo(nx - 0.3, ny - 0.1); c.lineTo(nx - 0.9, ny + 1.6); c.moveTo(nx + 0.3, ny - 0.1); c.lineTo(nx + 0.9, ny + 1.6);
    c.strokeStyle = ink; c.lineWidth = L; c.stroke();
  }
  c.beginPath(); c.moveTo(lh[0] - 0.4, lh[1] - 0.15); c.lineTo(rh[0] + 0.4, rh[1] - 0.15); c.strokeStyle = ink; c.lineWidth = L * 1.4; c.stroke();
  arm('r');
  if (o.mic) {
    const h = J.rHa; c.save(); c.translate(h[0], h[1]); c.rotate(-0.5);
    c.fillStyle = ink; c.fillRect(-0.15, -0.2, 0.3, 1.3);
    c.beginPath(); c.arc(0, -0.45, 0.42, 0, 6.283); fillStroke(c, pop ? P.cyan : '#9a948c', ink, L);
    c.restore();
  }
  drawHead(c, J, ch, o.expr || 'shock', st, L, o.t || 0);
  c.restore();
}

function drawHead(c, J, ch, expr, st, L, t) {
  const P = PAL[st], pop = st === 'pop', ink = P.ink;
  const [hx, hy] = J.head;
  const tilt = Math.atan2(J.head[0] - J.neck[0], -(J.head[1] - J.neck[1]));
  c.save(); c.translate(hx, hy); c.rotate(tilt);
  // Haare hinten
  if (ch.hairStyle === 'bun') { c.beginPath(); c.arc(0, -1.45, 0.62, 0, 6.283); fillStroke(c, ch.hair, ink, L); }
  if (ch.hairStyle === 'curl') { for (let i = 0; i < 7; i++) { const a = Math.PI + i / 6 * Math.PI; c.beginPath(); c.arc(Math.cos(a) * 1.0, Math.sin(a) * 1.05 - 0.15, 0.55, 0, 6.283); fillStroke(c, ch.hair, ink, L); } }
  // Gesicht
  const face = () => { c.beginPath();
    if (pop) { c.moveTo(-1.0, -0.6); c.quadraticCurveTo(-1.05, 0.55, -0.55, 1.0); c.lineTo(0, 1.35); c.lineTo(0.55, 1.0); c.quadraticCurveTo(1.05, 0.55, 1.0, -0.6); c.quadraticCurveTo(0.9, -1.35, 0, -1.4); c.quadraticCurveTo(-0.9, -1.35, -1.0, -0.6); }
    else c.ellipse(0, -0.05, 1.02, 1.17, 0, 0, 6.283);
    c.closePath(); };
  face(); fillStroke(c, ch.skin, ink, L);
  if (pop) {
    c.save(); face(); c.clip(); c.beginPath(); c.rect(0.25, -1.5, 1.2, 3); c.clip();
    c.fillStyle = 'rgba(18,13,28,.2)'; c.fillRect(0.2, -1.5, 1.3, 3);
    hatchRect(c, 0, -1.6, 1.4, 1.6, 0.22, -1.0, 'rgba(18,13,28,.7)', 0.05);
    c.restore();
  }
  // Augen
  const ey = -0.05;
  for (const s of [-1, 1]) {
    const ex = s * 0.43;
    if (pop) {
      c.beginPath(); c.moveTo(ex - 0.3, ey); c.quadraticCurveTo(ex, ey - 0.26, ex + 0.3, ey); c.quadraticCurveTo(ex, ey + 0.16, ex - 0.3, ey); c.closePath();
      c.fillStyle = '#fff'; c.fill();
      c.beginPath(); c.arc(ex + (expr === 'smug' ? 0.08 : 0), ey - 0.02, expr === 'shock' || expr === 'scream' ? 0.07 : 0.11, 0, 6.283); c.fillStyle = ch.iris || P.cyan; c.fill();
      c.beginPath(); c.arc(ex + (expr === 'smug' ? 0.08 : 0), ey - 0.02, 0.04, 0, 6.283); c.fillStyle = ink; c.fill();
      c.beginPath(); c.moveTo(ex - 0.34, ey + 0.02); c.quadraticCurveTo(ex, ey - 0.3, ex + 0.34, ey - 0.04); c.strokeStyle = ink; c.lineWidth = 0.13; c.stroke();
      // Brauen: kantig
      const by = ey - 0.42;
      c.beginPath(); c.moveTo(ex - 0.34 * s * -1 - 0.0, by + (expr === 'smug' ? 0.02 : 0.1) * 1); c.lineTo(ex + 0.36 * s, by - (expr === 'scream' ? 0.22 : 0.08));
      c.lineWidth = 0.15; c.stroke();
    } else {
      if (expr === 'calm' || expr === 'smug') { c.beginPath(); c.arc(ex, ey - 0.02, 0.14, 0.2, Math.PI - 0.2); c.strokeStyle = ink; c.lineWidth = 0.07; c.stroke(); }
      else { c.beginPath(); c.ellipse(ex, ey, 0.08, expr === 'shock' || expr === 'scream' ? 0.12 : 0.09, 0, 0, 6.283); c.fillStyle = ink; c.fill(); }
      c.beginPath(); c.arc(ex, ey - 0.38, 0.2, Math.PI + 0.4, -0.4); c.strokeStyle = ink; c.lineWidth = 0.05; c.stroke();
      c.beginPath(); c.arc(ex * 1.45, 0.42, 0.2, 0, 6.283); c.fillStyle = 'rgba(232,140,140,.45)'; c.fill();
    }
  }
  // Nase
  c.beginPath();
  if (pop) { c.moveTo(0.05, 0.05); c.lineTo(0.18, 0.45); c.lineTo(0.0, 0.5); c.strokeStyle = ink; c.lineWidth = 0.07; c.stroke(); }
  // Mund
  const my = 0.82;
  if (expr === 'shock' || expr === 'scream') {
    const h = expr === 'scream' ? 0.42 : 0.26;
    c.beginPath(); c.ellipse(0, my + h * 0.3, pop ? 0.3 : 0.16, h, 0, 0, 6.283); fillStroke(c, pop ? '#3a0f2a' : '#7a3b33', ink, 0.06);
    if (pop) { c.beginPath(); c.moveTo(-0.22, my); c.lineTo(0.22, my); c.strokeStyle = '#fff'; c.lineWidth = 0.08; c.stroke(); }
  } else if (expr === 'smug') {
    c.beginPath(); c.moveTo(-0.3, my); c.quadraticCurveTo(0.05, my + 0.22, 0.35, my - 0.12); c.strokeStyle = pop ? P.lips : ink; c.lineWidth = pop ? 0.14 : 0.06; c.stroke();
  } else {
    c.beginPath(); c.moveTo(-0.14, my); c.lineTo(0.14, my); c.strokeStyle = ink; c.lineWidth = 0.06; c.stroke();
  }
  if (pop && expr !== 'shock' && expr !== 'scream') { c.beginPath(); c.ellipse(0, my + 0.12, 0.2, 0.07, 0, 0, 6.283); c.fillStyle = P.lips; c.fill(); }
  // Haare vorne
  c.beginPath();
  switch (ch.hairStyle) {
    case 'pomp':
      c.moveTo(-1.05, -0.2); c.quadraticCurveTo(-1.3, -1.6, -0.2, -1.75);
      c.bezierCurveTo(0.6, -2.9, 2.2, -2.2, 1.6, -1.25); c.quadraticCurveTo(1.2, -1.6, 0.6, -1.15);
      c.quadraticCurveTo(1.1, -0.8, 1.05, -0.2); c.quadraticCurveTo(0.9, -1.0, 0.2, -1.05); c.quadraticCurveTo(-0.7, -1.0, -1.05, -0.2); break;
    case 'spike':
      c.moveTo(-1.05, -0.1);
      for (let i = 0; i <= 8; i++) { const a = Math.PI * 1.02 + i / 8 * Math.PI * 0.96, r = i % 2 ? 1.25 : 2.0 + (i === 4 ? 0.3 : 0);
        c.lineTo(Math.cos(a) * r * (i % 2 ? 1 : 0.95), Math.sin(a) * r - 0.2); }
      c.lineTo(1.05, -0.1); c.quadraticCurveTo(0.4, -0.9, -0.2, -0.75); c.quadraticCurveTo(-0.7, -0.7, -1.05, -0.1); break;
    case 'bowl':
      c.moveTo(-1.12, 0.1); c.quadraticCurveTo(-1.2, -1.5, 0, -1.5); c.quadraticCurveTo(1.2, -1.5, 1.12, 0.1); c.lineTo(0.95, 0.1); c.lineTo(0.95, -0.5); c.lineTo(-0.95, -0.5); c.lineTo(-0.95, 0.1); break;
    case 'bun': case 'curl':
      c.moveTo(-1.05, -0.1); c.quadraticCurveTo(-1.1, -1.45, 0, -1.42); c.quadraticCurveTo(1.1, -1.45, 1.05, -0.1); c.quadraticCurveTo(0.6, -0.95, 0, -0.8); c.quadraticCurveTo(-0.6, -0.95, -1.05, -0.1); break;
  }
  c.closePath(); fillStroke(c, ch.hair, ink, L);
  if (pop) { c.beginPath(); c.moveTo(-0.5, -1.25); c.quadraticCurveTo(0.1, -1.5, 0.6, -1.3); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.1; c.stroke(); }
  c.restore();
}

/* ---------- Kuh (große Version für Panels und Startseite) ---------- */
function drawCow(c, x, y, size, st, rot, expr) {
  const P = PAL[st || style], pop = (st || style) === 'pop', ink = P.ink, C = P.cow;
  const L = pop ? 0.09 : 0.035;
  c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(size, size);
  c.lineJoin = 'round'; c.lineCap = 'round';
  // Beine
  for (const lx of [-0.7, -0.4, 0.45, 0.75]) { capsule(c, [lx, 0.2], [lx + (rot ? 0.2 : 0), 1.0], 0.13, 0.11); fillStroke(c, C.body, ink, L); c.beginPath(); c.ellipse(lx + (rot ? 0.2 : 0), 1.05, 0.14, 0.08, 0, 0, 6.283); fillStroke(c, ink, ink, 0); }
  // Schwanz
  c.beginPath(); c.moveTo(-1.05, -0.2); c.quadraticCurveTo(-1.45, 0.1, -1.35, 0.55); c.strokeStyle = ink; c.lineWidth = L * 1.2; c.stroke();
  // Körper
  const body = () => { c.beginPath(); c.moveTo(-1.1, -0.35); c.quadraticCurveTo(-1.15, 0.45, -0.6, 0.45); c.lineTo(0.7, 0.45); c.quadraticCurveTo(1.15, 0.4, 1.1, -0.2); c.quadraticCurveTo(1.05, -0.6, 0.6, -0.62); c.lineTo(-0.6, -0.62); c.quadraticCurveTo(-1.08, -0.65, -1.1, -0.35); c.closePath(); };
  body(); fillStroke(c, C.body, ink, L);
  c.save(); body(); c.clip();
  c.fillStyle = C.spot;
  for (const [sx, sy, r] of [[-0.6, -0.3, 0.28], [0.1, 0.1, 0.33], [0.65, -0.35, 0.22], [-0.2, -0.55, 0.18]]) { c.beginPath(); c.ellipse(sx, sy, r * 1.2, r, 0.4, 0, 6.283); c.fill(); }
  if (pop) { c.beginPath(); c.rect(-1.2, 0.05, 2.4, 0.5); c.clip(); hatchRect(c, -1.2, 0, 1.2, 0.6, 0.07, -0.8, 'rgba(18,13,28,.6)', 0.02); }
  c.restore();
  body(); fillStroke(c, null, ink, L);
  if (!pop) { c.beginPath(); for (let k = 0; k < 3; k++) { c.moveTo(-0.5 + k * 0.4 + 0.12, 0.0); c.arc(-0.5 + k * 0.4, 0.0, 0.12, 0, 5.2); } c.strokeStyle = ink; c.lineWidth = 0.02; c.stroke(); }
  // Euter
  c.beginPath(); c.ellipse(0.25, 0.5, 0.18, 0.1, 0, 0, 6.283); fillStroke(c, C.nose, ink, L * 0.8);
  // Kopf
  c.save(); c.translate(1.15, -0.55);
  c.beginPath(); c.moveTo(-0.15, -0.3); c.lineTo(-0.35, -0.55); c.lineTo(-0.05, -0.38); fillStroke(c, C.horn, ink, L * 0.8);
  c.beginPath(); c.moveTo(0.25, -0.3); c.lineTo(0.45, -0.55); c.lineTo(0.35, -0.25); fillStroke(c, C.horn, ink, L * 0.8);
  c.beginPath(); c.ellipse(0.08, 0, 0.36, 0.34, 0, 0, 6.283); fillStroke(c, C.body, ink, L);
  c.beginPath(); c.ellipse(0.22, 0.24, 0.3, 0.2, 0, 0, 6.283); fillStroke(c, C.nose, ink, L);
  c.fillStyle = ink; c.beginPath(); c.arc(0.12, 0.24, 0.035, 0, 6.283); c.arc(0.32, 0.24, 0.035, 0, 6.283); c.fill();
  if (expr === 'calm') { c.beginPath(); c.arc(-0.02, -0.05, 0.07, 0.2, Math.PI - 0.2); c.arc(0.22, -0.05, 0.07, 0.2, Math.PI - 0.2); c.strokeStyle = ink; c.lineWidth = 0.03; c.stroke(); }
  else { c.beginPath(); c.arc(-0.02, -0.06, 0.09, 0, 6.283); c.arc(0.22, -0.06, 0.09, 0, 6.283); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = ink; c.lineWidth = 0.025; c.stroke();
    c.beginPath(); c.arc(0.0, -0.06, 0.03, 0, 6.283); c.arc(0.24, -0.06, 0.03, 0, 6.283); c.fillStyle = ink; c.fill();
    c.beginPath(); c.ellipse(0.22, 0.36, 0.07, 0.05, 0, 0, 6.283); c.fillStyle = '#3a0f2a'; c.fill(); }
  c.restore();
  c.restore();
}

/* ---------- Muster ---------- */
const patCache = {};
function pattern(ctx, st) {
  st = st || style;
  if (patCache[st]) return ctx.createPattern(patCache[st], 'repeat');
  const p = document.createElement('canvas');
  if (st === 'pop') {
    p.width = p.height = 7; const g = p.getContext('2d');
    g.fillStyle = 'rgba(18,13,28,.13)'; g.beginPath(); g.arc(3.5, 3.5, 1.25, 0, 6.29); g.fill();
  } else {
    p.width = p.height = 160; const g = p.getContext('2d');
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(110,85,60,${0.05 + Math.random() * 0.07})`; g.lineWidth = 0.6;
      const x = Math.random() * 160, y = Math.random() * 160, a = Math.random() * 6.28, l = 4 + Math.random() * 14;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.6) * l / 2, y + Math.sin(a + 0.6) * l / 2, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(90,70,50,${Math.random() * 0.08})`; g.fillRect(Math.random() * 160, Math.random() * 160, 1, 1); }
  }
  patCache[st] = p;
  return ctx.createPattern(p, 'repeat');
}
// Ukiyo-e-Wolkenspirale
function curl(c, x, y, r, ink, lw, dir = 1) {
  c.beginPath();
  for (let a = 0; a < Math.PI * 3.2; a += 0.15) { const rr = r * (1 - a / (Math.PI * 3.6)); c.lineTo(x + Math.cos(a * dir) * rr, y + Math.sin(a * dir) * rr); }
  c.strokeStyle = ink; c.lineWidth = lw; c.stroke();
}
// Seigaiha (Wellenmuster) in einem Rechteck
function seigaiha(c, x0, y0, w, h, r, col, lw, bg) {
  c.save(); c.strokeStyle = col; c.lineWidth = lw;
  for (let row = 0, y = y0; y < y0 + h + r; row++, y += r * 0.5) {
    for (let x = x0 - r + (row % 2) * r; x < x0 + w + r; x += r * 2) {
      if (bg) { c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.closePath(); c.fillStyle = bg; c.fill(); }
      for (let k = 1; k <= 3; k++) { c.beginPath(); c.arc(x, y, r * k / 3, Math.PI, 0); c.stroke(); }
    }
  }
  c.restore();
}

window.HMA = {
  get style() { return style; }, setStyle: set, onStyle: f => listeners.push(f),
  PAL, CHUCK, POSES, randomChar, drawFigure, drawCow, pattern, hatchRect, curl, seigaiha, capsule, fillStroke
};
})();
