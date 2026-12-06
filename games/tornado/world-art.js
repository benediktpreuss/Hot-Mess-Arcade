/* Tornado Creator – Weltgrafik im Stil eines detaillierten Seinen-Mangas
 * Linienhierarchie (Kontur dick, Innenlinien fein, Textur hauchdünn), Schraffur in Schatten,
 * Schlagschatten nach rechts unten (Licht von links oben), natürlichere Farben.
 * Alle Funktionen zeichnen mit Ursprung am Fußpunkt des Objekts; y nach oben ist negativ.
 */
(function () {
'use strict';
const INK = HMA.THEME.ink, WC = HMA.THEME.wa;
const hexA = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => { const A = hexA(a), B = hexA(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const dark = (c, t = 0.35) => mix(c, HMA.THEME.shadeTo, t);
const lite = (c, t = 0.35) => mix(c, '#fffaf0', t);
function rng(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hatch(c, x0, y0, x1, y1, sp, ang, col, lw) { HMA.hatchRect(c, x0, y0, x1, y1, sp, ang, col, lw); }
function poly(c, pts) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); }
// Schlagschatten: halbtransparent + feine Schraffur (Rasterfolien-Optik)
let NOSH = false;
function castShadow(c, pts, Z) {
  if (NOSH) return;
  c.save(); poly(c, pts); c.fillStyle = 'rgba(40,28,60,.20)'; c.fill(); c.clip();
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  hatch(c, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 2.2 * Z, -0.85, 'rgba(26,20,38,.35)', 0.55 * Z);
  c.restore();
}
const LW = Z => ({ out: 1.5 * Z, mid: 0.8 * Z, fine: 0.45 * Z });

/* ---------- Wohnhaus ---------- */
function house(c, s, o, Z) {
  const L = LW(Z), w = 28 * s, h = 14 * s, rid = 11 * s, back = 3.5 * s, ov = 2.4 * s;
  const R = rng(o.v || 1);
  castShadow(c, [[w / 2, 0], [w / 2 + 13 * s, 5 * s], [-w / 2 + 13 * s, 5 * s], [-w / 2 + 2 * s, 0.5 * s]], Z);
  // Wand
  const g = c.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, o.col); g.addColorStop(1, dark(o.col, 0.18));
  c.fillStyle = g; c.fillRect(-w / 2, -h, w, h);
  c.strokeStyle = 'rgba(26,20,38,.28)'; c.lineWidth = L.fine; c.beginPath();
  for (let y = -h + 2.2 * s; y < 0; y += 2.2 * s) { c.moveTo(-w / 2, y); c.lineTo(w / 2, y); }
  c.stroke();
  // Schatten unter dem Dachüberstand
  c.save(); c.beginPath(); c.rect(-w / 2, -h, w, 2.6 * s); c.clip(); c.fillStyle = 'rgba(40,28,60,.25)'; c.fillRect(-w / 2, -h, w, 2.6 * s); hatch(c, -w / 2, -h, w / 2, -h + 2.6 * s, 1.6 * Z, -0.85, 'rgba(26,20,38,.45)', L.fine); c.restore();
  // Fenster
  for (const wx of [-9.5, 5]) {
    const x = wx * s, y = -10.5 * s, ww = 5.5 * s, wh = 5 * s;
    c.fillStyle = WC.glass; c.fillRect(x, y, ww, wh);
    c.save(); c.beginPath(); c.rect(x, y, ww, wh); c.clip(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = L.fine * 1.4;
    c.beginPath(); c.moveTo(x + ww * 0.15, y + wh); c.lineTo(x + ww * 0.75, y); c.moveTo(x + ww * 0.45, y + wh); c.lineTo(x + ww, y + wh * 0.2); c.stroke();
    c.fillStyle = 'rgba(40,28,60,.25)'; c.fillRect(x, y, ww, wh * 0.3); c.restore();
    c.strokeStyle = '#fffaf0'; c.lineWidth = L.mid * 1.3; c.strokeRect(x, y, ww, wh);
    c.strokeStyle = INK; c.lineWidth = L.fine; c.strokeRect(x - 0.6 * s, y - 0.6 * s, ww + 1.2 * s, wh + 1.2 * s);
    c.beginPath(); c.moveTo(x + ww / 2, y); c.lineTo(x + ww / 2, y + wh); c.moveTo(x, y + wh / 2); c.lineTo(x + ww, y + wh / 2); c.stroke();
    c.fillStyle = '#fffaf0'; c.fillRect(x - 0.8 * s, y + wh + 0.3 * s, ww + 1.6 * s, 0.9 * s); c.strokeRect(x - 0.8 * s, y + wh + 0.3 * s, ww + 1.6 * s, 0.9 * s);
  }
  // Tür mit Stufe
  const dx = -2.6 * s, dw = 5.2 * s, dh = 9 * s;
  c.fillStyle = dark(o.roof, 0.1); c.fillRect(dx, -dh, dw, dh);
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = L.fine; c.strokeRect(dx + 0.9 * s, -dh + 1 * s, dw - 1.8 * s, 3 * s); c.strokeRect(dx + 0.9 * s, -dh + 5 * s, dw - 1.8 * s, 3 * s);
  c.strokeStyle = INK; c.lineWidth = L.mid; c.strokeRect(dx, -dh, dw, dh);
  c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(dx + dw - 1.1 * s, -dh / 2, 0.5 * s, 0, 6.283); c.fill();
  c.fillStyle = '#d9cfbf'; c.fillRect(dx - 1.2 * s, -0.9 * s, dw + 2.4 * s, 1.1 * s); c.strokeRect(dx - 1.2 * s, -0.9 * s, dw + 2.4 * s, 1.1 * s);
  // Wandkontur
  c.strokeStyle = INK; c.lineWidth = L.out; c.strokeRect(-w / 2, -h, w, h);
  // Dach: hinterer Streifen, Schornstein, vordere Fläche mit Schindeln
  const e0 = [-w / 2 - ov, -h + 0.6 * s], e1 = [w / 2 + ov, -h + 0.6 * s], r0 = [-w / 2 - ov + 1 * s, -h - rid], r1 = [w / 2 + ov - 1 * s, -h - rid];
  poly(c, [r0, r1, [r1[0] - 0.8 * s, r1[1] - back], [r0[0] + 0.8 * s, r0[1] - back]]); c.fillStyle = dark(o.roof, 0.3); c.fill(); c.lineWidth = L.mid; c.strokeStyle = INK; c.stroke();
  const chx = (R() < 0.5 ? -1 : 1) * 7 * s;
  c.fillStyle = WC.chimney; c.fillRect(chx - 1.6 * s, -h - rid - back - 3.5 * s, 3.2 * s, 6 * s);
  c.strokeStyle = 'rgba(26,20,38,.4)'; c.lineWidth = L.fine; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(chx - 1.6 * s, -h - rid - back - 3.5 * s + k * 1.5 * s); c.lineTo(chx + 1.6 * s, -h - rid - back - 3.5 * s + k * 1.5 * s); c.stroke(); }
  c.strokeStyle = INK; c.lineWidth = L.mid; c.strokeRect(chx - 1.6 * s, -h - rid - back - 3.5 * s, 3.2 * s, 6 * s);
  const roofPath = () => poly(c, [e0, e1, r1, r0]);
  const rg = c.createLinearGradient(0, -h - rid, 0, -h); rg.addColorStop(0, lite(o.roof, 0.2)); rg.addColorStop(1, o.roof);
  roofPath(); c.fillStyle = rg; c.fill();
  c.save(); roofPath(); c.clip();
  c.strokeStyle = 'rgba(26,20,38,.45)'; c.lineWidth = L.fine;
  const rows = 5;
  for (let k = 1; k < rows; k++) {
    const t = k / rows, y = e0[1] + (r0[1] - e0[1]) * t;
    c.beginPath(); c.moveTo(-w, y); c.lineTo(w, y); c.stroke();
    c.beginPath(); for (let x = -w / 2 - ov + (k % 2) * 1.6 * s; x < w / 2 + ov; x += 3.2 * s) { c.moveTo(x, y); c.lineTo(x, y + (r0[1] - e0[1]) / rows * -1); } c.stroke();
  }
  // Licht von links: rechte Dachhälfte leicht schraffiert
  hatch(c, 0, -h - rid, w, -h, 2 * Z, -0.85, 'rgba(26,20,38,.22)', L.fine);
  c.restore();
  roofPath(); c.strokeStyle = INK; c.lineWidth = L.out; c.stroke();
  c.beginPath(); c.moveTo(r0[0], r0[1]); c.lineTo(r1[0], r1[1]); c.lineWidth = L.mid * 1.4; c.stroke();
  // Regenrinne
  c.beginPath(); c.moveTo(e0[0], e0[1] + 0.6 * s); c.lineTo(e1[0], e1[1] + 0.6 * s); c.lineWidth = L.mid; c.stroke();
}

/* ---------- Scheune (Giebel nach vorn, Dach läuft nach hinten) ---------- */
function barn(c, s, o, Z, col) {
  const L = LW(Z), w = 34 * s, h = 17 * s, dp = 16 * s;
  castShadow(c, [[w / 2, 0], [w / 2 + 16 * s, 6 * s], [-w / 2 + 16 * s, 6 * s], [-w / 2 + 2 * s, 0.5 * s]], Z);
  const P = [[-w / 2, 0], [-w / 2, -h], [-w / 2 + 6 * s, -h - 8 * s], [0, -h - 13 * s], [w / 2 - 6 * s, -h - 8 * s], [w / 2, -h], [w / 2, 0]];
  // Dachflächen nach hinten (oben sichtbar)
  const up = p => [p[0], p[1] - dp];
  const roofL = [P[1], P[2], P[3], up(P[3]), up(P[2]), up(P[1])], roofR = [P[3], P[4], P[5], up(P[5]), up(P[4]), up(P[3])];
  poly(c, roofL); c.fillStyle = '#6b6a73'; c.fill(); c.strokeStyle = INK; c.lineWidth = L.out; c.stroke();
  poly(c, roofR); c.fillStyle = '#4e4b58'; c.fill(); c.save(); c.clip(); hatch(c, 0, -h - 14 * s - dp, w / 2, -h, 2 * Z, -0.85, 'rgba(26,20,38,.35)', L.fine); c.restore(); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = L.fine; c.beginPath();
  for (let k = 1; k < 6; k++) { const t = k / 6; for (const pr of [[P[1], P[2]], [P[2], P[3]], [P[3], P[4]], [P[4], P[5]]]) { const x = pr[0][0] + (pr[1][0] - pr[0][0]) * t, y = pr[0][1] + (pr[1][1] - pr[0][1]) * t; c.moveTo(x, y); c.lineTo(x, y - dp); } }
  c.stroke();
  // Giebelwand mit Brettern
  poly(c, P); const g = c.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, lite(col, 0.08)); g.addColorStop(1, dark(col, 0.15)); c.fillStyle = g; c.fill();
  c.save(); poly(c, P); c.clip(); c.strokeStyle = 'rgba(26,20,38,.3)'; c.lineWidth = L.fine; c.beginPath(); for (let x = -w / 2 + 2 * s; x < w / 2; x += 2.2 * s) { c.moveTo(x, -h - 14 * s); c.lineTo(x, 0); } c.stroke(); c.restore();
  // Tor mit Kreuzstreben, Heuluke
  const tw = 14 * s, th = 12 * s;
  c.fillStyle = '#fffaf0'; c.fillRect(-tw / 2, -th, tw, th);
  c.fillStyle = dark(col, 0.05); c.fillRect(-tw / 2 + 1 * s, -th + 1 * s, tw / 2 - 1.5 * s, th - 1 * s); c.fillRect(0.5 * s, -th + 1 * s, tw / 2 - 1.5 * s, th - 1 * s);
  c.strokeStyle = '#fffaf0'; c.lineWidth = L.mid * 1.3; c.beginPath();
  c.moveTo(-tw / 2 + 1 * s, -th + 1 * s); c.lineTo(-0.5 * s, 0); c.moveTo(-0.5 * s, -th + 1 * s); c.lineTo(-tw / 2 + 1 * s, 0);
  c.moveTo(0.5 * s, -th + 1 * s); c.lineTo(tw / 2 - 1 * s, 0); c.moveTo(tw / 2 - 1 * s, -th + 1 * s); c.lineTo(0.5 * s, 0); c.stroke();
  c.strokeStyle = INK; c.lineWidth = L.mid; c.strokeRect(-tw / 2, -th, tw, th);
  c.fillStyle = '#2a1d3a'; c.fillRect(-2.5 * s, -h - 6 * s, 5 * s, 4.5 * s); c.strokeStyle = '#fffaf0'; c.lineWidth = L.mid; c.strokeRect(-2.5 * s, -h - 6 * s, 5 * s, 4.5 * s);
  poly(c, P); c.strokeStyle = INK; c.lineWidth = L.out; c.stroke();
}

/* ---------- Silo ---------- */
function silo(c, s, o, Z) {
  const L = LW(Z), w = 12 * s, h = 34 * s, e = 2.2 * s;
  castShadow(c, [[w / 2, 0], [w / 2 + 18 * s, 4 * s], [w / 2 + 16 * s, 8 * s], [-w / 2 + 6 * s, 2.5 * s]], Z);
  const body = () => { c.beginPath(); c.moveTo(-w / 2, -h); c.lineTo(-w / 2, 0); c.ellipse(0, 0, w / 2, e, 0, Math.PI, 0, true); c.lineTo(w / 2, -h); c.closePath(); };
  const g = c.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, '#d7dde0'); g.addColorStop(0.35, '#f4f6f6'); g.addColorStop(1, '#7d8790');
  body(); c.fillStyle = g; c.fill();
  c.save(); body(); c.clip(); hatch(c, w * 0.15, -h, w / 2, e, 1.8 * Z, -0.3, 'rgba(26,20,38,.3)', L.fine);
  c.strokeStyle = 'rgba(26,20,38,.4)'; c.lineWidth = L.fine; for (let y = -h + 4 * s; y < 0; y += 4 * s) { c.beginPath(); c.ellipse(0, y, w / 2, e, 0, 0, Math.PI); c.stroke(); }
  // Leiter
  c.strokeStyle = INK; c.lineWidth = L.fine; c.beginPath(); c.moveTo(-w * 0.3, -h + 2 * s); c.lineTo(-w * 0.3, 0); c.moveTo(-w * 0.15, -h + 2 * s); c.lineTo(-w * 0.15, 0);
  for (let y = -h + 3 * s; y < 0; y += 1.6 * s) { c.moveTo(-w * 0.3, y); c.lineTo(-w * 0.15, y); } c.stroke();
  c.restore();
  body(); c.strokeStyle = INK; c.lineWidth = L.out; c.stroke();
  // Kuppel
  c.beginPath(); c.ellipse(0, -h, w / 2, e, 0, 0, 6.283); c.fillStyle = '#9aa3ab'; c.fill();
  c.beginPath(); c.moveTo(-w / 2, -h); c.quadraticCurveTo(-w / 2, -h - w * 0.55, 0, -h - w * 0.6); c.quadraticCurveTo(w / 2, -h - w * 0.55, w / 2, -h); c.ellipse(0, -h, w / 2, e, 0, 0, Math.PI);
  const dg = c.createRadialGradient(-w * 0.2, -h - w * 0.4, 0, 0, -h, w * 0.7); dg.addColorStop(0, '#f4f6f6'); dg.addColorStop(1, '#7d8790'); c.fillStyle = dg; c.fill();
  c.strokeStyle = INK; c.lineWidth = L.out; c.stroke();
  c.lineWidth = L.fine; c.beginPath(); c.moveTo(0, -h - w * 0.6); c.lineTo(0, -h + e); c.moveTo(0, -h - w * 0.6); c.quadraticCurveTo(-w * 0.28, -h - w * 0.3, -w * 0.35, -h + e * 0.7); c.moveTo(0, -h - w * 0.6); c.quadraticCurveTo(w * 0.28, -h - w * 0.3, w * 0.35, -h + e * 0.7); c.stroke();
}

/* ---------- Wohnwagen ---------- */
function trailer(c, s, o, Z) {
  const L = LW(Z), w = 34 * s, h = 10 * s, dp = 7 * s, lift = 2.5 * s;
  castShadow(c, [[w / 2, 0], [w / 2 + 12 * s, 4 * s], [-w / 2 + 12 * s, 4 * s], [-w / 2 + 2 * s, 0.5 * s]], Z);
  // Sockel mit Gitter
  c.fillStyle = '#cfc6b4'; c.fillRect(-w / 2 + 1 * s, -lift, w - 2 * s, lift);
  c.save(); c.beginPath(); c.rect(-w / 2 + 1 * s, -lift, w - 2 * s, lift); c.clip(); hatch(c, -w / 2, -lift, w / 2, 0, 1.4 * Z, 0.8, 'rgba(26,20,38,.45)', L.fine); hatch(c, -w / 2, -lift, w / 2, 0, 1.4 * Z, -0.8, 'rgba(26,20,38,.45)', L.fine); c.restore();
  c.strokeStyle = INK; c.lineWidth = L.fine; c.strokeRect(-w / 2 + 1 * s, -lift, w - 2 * s, lift);
  // Dach (nach hinten)
  poly(c, [[-w / 2, -lift - h], [w / 2, -lift - h], [w / 2 - 0.5 * s, -lift - h - dp], [-w / 2 + 0.5 * s, -lift - h - dp]]); c.fillStyle = lite(o.col, 0.25); c.fill(); c.lineWidth = L.mid; c.stroke();
  c.strokeStyle = 'rgba(26,20,38,.25)'; c.lineWidth = L.fine; c.beginPath(); for (let x = -w / 2 + 3 * s; x < w / 2; x += 3 * s) { c.moveTo(x, -lift - h); c.lineTo(x, -lift - h - dp); } c.stroke();
  // Seitenwand mit Wellblech-Rippen
  const y0 = -lift - h;
  c.fillStyle = o.col; c.fillRect(-w / 2, y0, w, h);
  c.strokeStyle = 'rgba(26,20,38,.22)'; c.lineWidth = L.fine; c.beginPath(); for (let x = -w / 2 + 1.2 * s; x < w / 2; x += 1.2 * s) { c.moveTo(x, y0); c.lineTo(x, y0 + h); } c.stroke();
  c.fillStyle = o.stripe; c.fillRect(-w / 2, y0 + h * 0.55, w, 1.6 * s);
  for (const wx of [-13, 4, 9.5]) { c.fillStyle = WC.glass; c.fillRect(wx * s, y0 + 1.8 * s, 4.5 * s, 3.5 * s); c.strokeStyle = '#fffaf0'; c.lineWidth = L.mid; c.strokeRect(wx * s, y0 + 1.8 * s, 4.5 * s, 3.5 * s);
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = L.fine; c.beginPath(); c.moveTo(wx * s + 1 * s, y0 + 5.3 * s); c.lineTo(wx * s + 3.5 * s, y0 + 1.8 * s); c.stroke(); }
  c.fillStyle = '#7a6a5a'; c.fillRect(-5 * s, y0 + 1.6 * s, 4 * s, h - 1.6 * s); c.strokeStyle = INK; c.lineWidth = L.fine; c.strokeRect(-5 * s, y0 + 1.6 * s, 4 * s, h - 1.6 * s);
  c.lineWidth = L.out; c.beginPath(); c.roundRect ? c.roundRect(-w / 2, y0, w, h, 1.5 * s) : c.rect(-w / 2, y0, w, h); c.stroke();
  // Deichsel
  c.lineWidth = L.mid; c.beginPath(); c.moveTo(-w / 2, -lift); c.lineTo(-w / 2 - 5 * s, -0.8 * s); c.lineTo(-w / 2, -lift + 1.4 * s); c.stroke();
}

/* ---------- Baum ---------- */
function tree(c, s, o, Z, base, zapped) {
  const L = LW(Z), R = rng(o.v || 7);
  const n = 7 + Math.floor(R() * 4), lobes = [];
  for (let i = 0; i < n; i++) { const a = R() * 6.283, d = R() * 5 * s; lobes.push([Math.cos(a) * d * 1.3, -17 * s + Math.sin(a) * d - R() * 3 * s, (4.2 + R() * 2.4) * s]); }
  lobes.sort((a, b) => a[1] - b[1]);
  castShadow(c, [[-3 * s, 0], [16 * s, 3 * s], [20 * s, 7 * s], [4 * s, 6 * s], [-4 * s, 2 * s]], Z);
  // Stamm
  c.fillStyle = WC.trunk; poly(c, [[-1.8 * s, 0], [-1.2 * s, -12 * s], [1.2 * s, -12 * s], [1.8 * s, 0]]); c.fill();
  c.strokeStyle = 'rgba(26,20,38,.5)'; c.lineWidth = L.fine; c.beginPath(); c.moveTo(-0.3 * s, -1 * s); c.lineTo(-0.5 * s, -9 * s); c.moveTo(0.8 * s, -2 * s); c.lineTo(0.6 * s, -7 * s); c.stroke();
  c.strokeStyle = INK; c.lineWidth = L.mid; poly(c, [[-1.8 * s, 0], [-1.2 * s, -12 * s], [1.2 * s, -12 * s], [1.8 * s, 0]]); c.stroke();
  const col = zapped ? '#2a2430' : base;
  const union = (dx = 0, dy = 0, k = 1) => { c.beginPath(); for (const [x, y, r] of lobes) { c.moveTo(x + dx + r * k, y + dy); c.arc(x + dx, y + dy, r * k, 0, 6.283); } };
  // Kontur-Trick: erst alle Kreise dick umranden, dann füllen -> nur die Außenkontur bleibt
  union(); c.strokeStyle = INK; c.lineWidth = L.out * 2; c.stroke();
  union(); c.fillStyle = dark(col, 0.35); c.fill();
  c.save(); union(); c.clip();
  union(-1.6 * s, -1.6 * s, 0.92); c.fillStyle = col; c.fill();
  union(-2.6 * s, -2.8 * s, 0.6); c.fillStyle = lite(col, 0.22); c.fill();
  // Schraffur auf der Schattenseite
  hatch(c, -2 * s, -26 * s, 12 * s, -8 * s, 1.5 * Z, -0.85, 'rgba(26,20,38,.35)', L.fine);
  // Blattstruktur: kleine Bögen
  c.strokeStyle = 'rgba(26,20,38,.4)'; c.lineWidth = L.fine;
  for (let i = 0; i < 22; i++) { const x = (R() - 0.5) * 14 * s, y = -17 * s + (R() - 0.5) * 12 * s, r = (0.8 + R()) * s; c.beginPath(); c.arc(x, y, r, 0.2, Math.PI - 0.2); c.stroke(); }
  c.restore();
}

/* ---------- Boden: Felder, Straßen ---------- */
function field(c, f, x0, y0, w, h, Z) {
  const R = rng(Math.floor(Math.abs(f.x * 13.37 + f.y * 7.77)) + 3), kind = f.kind || ['rows', 'plow', 'grass', 'rows', 'grass'][Math.floor(R() * 5)];
  c.fillStyle = f.col; c.fillRect(x0, y0, w, h);
  c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
  if (kind === 'rows') {
    const sp = 5 * Z;
    c.strokeStyle = 'rgba(40,52,24,.35)'; c.lineWidth = 0.9 * Z; c.beginPath();
    if (f.dir) for (let x = x0 + 2; x < x0 + w; x += sp) { c.moveTo(x, y0); c.lineTo(x + Math.sin(x * 0.05) * 1.5, y0 + h); }
    else for (let y = y0 + 2; y < y0 + h; y += sp * TILTc) { c.moveTo(x0, y); c.lineTo(x0 + w, y + Math.sin(y * 0.05)); }
    c.stroke();
    // Pflanzen-Häkchen
    c.strokeStyle = 'rgba(40,64,24,.55)'; c.lineWidth = 0.6 * Z; c.beginPath();
    for (let i = 0; i < w * h / (60 * Z * Z); i++) { const x = x0 + R() * w, y = y0 + R() * h; c.moveTo(x - 1 * Z, y); c.lineTo(x, y - 1.6 * Z); c.lineTo(x + 1 * Z, y); }
    c.stroke();
  } else if (kind === 'plow') {
    const sp = 3.4 * Z;
    c.lineWidth = 0.9 * Z;
    for (let k = 0, y = y0 + 1; y < y0 + h; y += sp * TILTc, k++) {
      c.strokeStyle = k % 2 ? 'rgba(255,248,230,.35)' : 'rgba(60,40,24,.35)'; c.beginPath(); c.moveTo(x0, y); for (let x = x0; x < x0 + w; x += 8 * Z) c.lineTo(x, y + Math.sin((x + k * 9) * 0.08) * 0.8 * Z); c.stroke();
    }
  } else {
    c.fillStyle = 'rgba(40,60,24,.35)';
    for (let i = 0; i < w * h / (14 * Z * Z); i++) c.fillRect(x0 + R() * w, y0 + R() * h, 0.9 * Z, 0.9 * Z);
    c.strokeStyle = 'rgba(40,64,24,.5)'; c.lineWidth = 0.6 * Z; c.beginPath();
    for (let i = 0; i < w * h / (120 * Z * Z); i++) { const x = x0 + R() * w, y = y0 + R() * h; c.moveTo(x - 1.4 * Z, y - 1.6 * Z); c.lineTo(x, y); c.lineTo(x + 1.2 * Z, y - 2 * Z); }
    c.stroke();
  }
  c.restore();
  // Rand: Hecke oder Zaun
  const edge = R();
  if (edge < 0.35) {
    c.fillStyle = WC.hedge; c.strokeStyle = INK; c.lineWidth = 0.7 * Z;
    for (let x = x0; x < x0 + w; x += 4 * Z) { c.beginPath(); c.arc(x, y0, 2.4 * Z + R() * Z, Math.PI, 0); c.fill(); c.stroke(); }
  } else if (edge < 0.6 || f.fence) {
    c.strokeStyle = 'rgba(60,44,30,.8)'; c.lineWidth = 0.6 * Z;
    c.beginPath(); c.moveTo(x0, y0 - 2.5 * Z); c.lineTo(x0 + w, y0 - 2.5 * Z); c.moveTo(x0, y0 - 1.2 * Z); c.lineTo(x0 + w, y0 - 1.2 * Z); c.stroke();
    c.lineWidth = 1 * Z; c.beginPath(); for (let x = x0; x < x0 + w; x += 7 * Z) { c.moveTo(x, y0 + 0.5 * Z); c.lineTo(x, y0 - 4 * Z); } c.stroke();
  }
  c.strokeStyle = 'rgba(26,20,38,.5)'; c.lineWidth = 0.8 * Z; c.strokeRect(x0, y0, w, h);
}
let TILTc = 0.62;
function road(c, ax, ay, bx, by, Z, R) {
  c.lineCap = 'butt';
  c.strokeStyle = '#d8ccb0'; c.lineWidth = 13 * Z; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
  c.strokeStyle = INK; c.lineWidth = 10 * Z; c.stroke();
  c.strokeStyle = WC.road; c.lineWidth = 8.6 * Z; c.stroke();
  c.strokeStyle = 'rgba(255,248,230,.75)'; c.lineWidth = 0.7 * Z; c.setLineDash([]);
  const len = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / len, ny = (bx - ax) / len;
  for (const o of [-3.4, 3.4]) { c.beginPath(); c.moveTo(ax + nx * o * Z, ay + ny * o * Z); c.lineTo(bx + nx * o * Z, by + ny * o * Z); c.stroke(); }
  c.strokeStyle = '#f2e4a8'; c.lineWidth = 1.1 * Z; c.setLineDash([7 * Z, 7 * Z]); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]);
}
function groundTexture(c, x0, y0, w, h, Z, seed) {
  const R = rng(seed);
  c.fillStyle = 'rgba(90,70,40,.18)';
  for (let i = 0; i < w * h / (40 * Z * Z); i++) c.fillRect(x0 + R() * w, y0 + R() * h, 0.9 * Z, 0.9 * Z);
}

window.WA = { house, barn, silo, trailer, tree, field, road, groundTexture, castShadow, rng, mix, dark, lite, setTilt(t) { TILTc = t; }, shadows(on) { NOSH = !on; }, INK };
})();
