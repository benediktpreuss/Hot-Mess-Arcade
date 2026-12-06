/* Tornado Creator – Hot Mess Arcade
 * Vereinfachtes, aber echtes Rezept: Feuchte + Labilität (CAPE) + Windscherung + Auslöser + tiefe Wolkenbasis.
 * Zeichenstil „Pop-Drama“ über js/manga.js.
 */
'use strict';
(() => {
const $ = s => document.querySelector(s);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const ease = (cur, tgt, rate, dt) => lerp(cur, tgt, 1 - Math.exp(-rate * dt));
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgb = a => `rgb(${a.map(v => Math.round(v)).join(',')})`;
const QS = new URLSearchParams(location.search);
const TEST_SPEED = +QS.get('speed') || 1;
const PROF = QS.has('prof');
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;   // iOS „Bewegung reduzieren“
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

/* =====================================================================
   0. STIL-THEMEN
   ===================================================================== */
const THEMES = {
  pop: {
    ink: '#1a1426', paper: '#efe6cf', ground: '#e6dbbd', lw: 1.6,
    fields: ['#b9cc86', '#c9d38e', '#d9cf8c', '#a9c27e', '#cdd99a', '#dcc795', '#b9cc86', '#c4b48e', '#a6bd85', '#d6cfa0'], fieldLine: 'rgba(26,20,38,.18)',
    road: '#5d5866', roadDash: '#f2e4a8', sign: '#2f6b4a',
    house: ['#ead9bb', '#c8d6da', '#e8c5b4', '#d9d0e6', '#cfdcc0', '#f2e8cf', '#e7d9a8'], roof: ['#5a4a5e', '#7a3b35', '#3f4b5c', '#6b5040', '#4b5a4a'],
    window: '#9fbfd0', tree: '#6f9f58', trunk: '#6b5040', barn: '#a8413a', barnTrim: '#fffaf0', silo: '#c9cfd2', siloTop: '#8f989f',
    trailer: ['#f1ece0', '#dfe6e8', '#efe2c9', '#e6ecd8'], stripe: ['#4b5b7a', '#a8413a', '#3f6b5a', '#8b5cff'], car: ['#ff2e88', '#25e0ff', '#e0c341', '#ff7a1a', '#8b5cff', '#3f4b5c', '#e6e6e6'],
    tramp: '#120d1c', trampRim: '#ff2e88',
    cloudLight: '#f6f3f8', cloudDark: '#5a5070', cloudShade: 'rgba(40,10,90,.4)', anvil: '#e9e2ef',
    funnel: '#4a2384', funnelStreak: 'rgba(255,95,176,.8)', dust: 'rgba(255,122,26,.35)',
    rain: '120,150,180', bolt: '#d4ff3a', flash: '255,255,190',
    tint: { cumulus: '#ffffff', collapse: '#ffffff', storm: '#e4dbff', supercell: '#dccbff', hail: '#cfe7ff', wall: '#d0bdff', tornado: '#ead8ff', rope: '#ffe2c4', clear: '#ffffff' },
    popupFill: '#d4ff3a', popupStroke: '#120d1c', sfxFill: '#d4ff3a', sfxStroke: '#120d1c', menace: '#b98cff',
    bubbleLW: 3, font: '"Dela Gothic One","Hiragino Sans",Impact,sans-serif', bodyFont: '800 {s}px -apple-system,BlinkMacSystemFont,sans-serif',
    map: { land: '#fff27a', dot: 'rgba(255,46,136,.30)', sea: '#25e0ff', coastLW: 4, mtn: '#7b2cff', snow: '#d4ff3a', dry: '#ff7a1a', dryline: '#ff7a1a',
      moist: '#2bd47a', cold: '#ffffff', jet: '#ff2e88', sun: '#ff7a1a', risk: '255,46,136', tag: '#ffffff', arrowLW: 6, tagLW: 3 }
  }
};
let T = THEMES.pop;
const bf = s => T.bodyFont.replace('{s}', s);

/* =====================================================================
   1. METEOROLOGIE-MODELL
   ===================================================================== */
const P = { td: 19, t: 29, cold: 13, shear: 20 };   // cold = −Temperatur in 500 hPa
let sel = { u: 0.33, v: 0.5 };
let showRisk = false;

function coastV(u) {
  const pts = [[0, 1.2], [0.30, 1.0], [0.38, 0.87], [0.5, 0.79], [0.7, 0.81], [0.85, 0.79], [1, 0.83]];
  for (let i = 1; i < pts.length; i++) {
    if (u <= pts[i][0]) { const [u0, v0] = pts[i - 1], [u1, v1] = pts[i]; return lerp(v0, v1, (u - u0) / (u1 - u0)); }
  }
  return 0.83;
}
const isGulf = (u, v) => v > coastV(u);
function drylineU(p) { return clamp(0.27 + (p.td - 16) * 0.006 - (p.t - 28) * 0.002, 0.2, 0.42); }

function env(u, v, p = P) {
  const ud = drylineU(p);
  const coast = Math.min(coastV(u), 1);
  const distN = Math.max(0, coast - v);
  let t = p.t + (v - 0.5) * 5;
  let td = p.td - distN * 4;
  const mtn = u < 0.17;
  if (u < ud) { td -= 7 + (ud - u) * 45; t += 1.5; }
  if (mtn) { t -= 9; td -= 6; }
  td = Math.min(td, t - 0.5);
  const t500 = -p.cold - (0.55 - v) * 5;
  const shear = p.shear * (0.55 + 0.75 * (1 - v));
  const lcl = Math.max(0, 125 * (t - td));
  const tp500 = -3 + 1.3 * (td - 18) + 0.35 * (t - 30);
  const li = t500 - tp500;
  const cape = li < 0 ? Math.min(6000, 200 * Math.pow(-li, 1.15)) : 0;
  const srh = 8 * shear + 0.1 * shear * shear;
  const lclTerm = lcl < 1000 ? 1 : lcl > 2000 ? 0 : (2000 - lcl) / 1000;
  const shearTerm = shear < 12.5 ? 0 : Math.min(shear, 30) / 20;
  const stp = (cape / 1500) * lclTerm * (srh / 150) * shearTerm;
  const trig = 0.12 + Math.exp(-Math.pow((u - ud) / 0.07, 2));
  const init = trig + (t - 28) / 20 + (cape > 2500 ? 0.15 : 0);
  return { t, td, t500, shear, lcl, cape, srh, stp, trig, init, li, mtn, ud };
}
function forecast(e) {
  if (e.cape < 250) return 'Stabil. Hier passiert nix.';
  if (e.init < 0.35) return 'Der Deckel hält, es fehlt ein Auslöser.';
  if (e.shear < 10) return 'Gewitter ja, Drehung nein.';
  if (e.stp < 0.3) return 'Superzelle möglich, Tornado eher nicht.';
  if (e.stp < 1.5) return 'Tornado möglich! (eher schwach)';
  if (e.stp < 4) return 'Tornado wahrscheinlich! (kräftig)';
  return 'Achtung: Monster-Tornado-Wetter!';
}
function decide(e) {
  const init = e.init + rand(-0.08, 0.08);
  if (e.cape < 250) return { kind: 'blue', ef: -1 };
  if (init < 0.35) return { kind: 'cap', ef: -1 };
  if (e.shear < 10) return { kind: 'pulse', ef: -1 };
  if (e.stp < 0.3) return { kind: 'supercell', ef: -1 };
  const failP = clamp(0.32 - e.stp * 0.08, 0.05, 0.3);
  if (Math.random() < failP) return { kind: 'supercell', ef: -1, fail: true };
  return { kind: 'tornado', ef: clamp(Math.round(e.stp * 0.7 + rand(-0.5, 0.7)), 0, 5) };
}

/* =====================================================================
   2. SETUP-KARTE
   ===================================================================== */
const mapC = $('#map'), mctx = mapC.getContext('2d');
let MW = 0, MH = 0, MDPR = 1;
const MAP_TOWNS = [['Pancake Flats', 0.6, 0.27], ['Silo Springs', 0.63, 0.37], ['Trailer Ridge', 0.31, 0.66], ['Grill Junction', 0.4, 0.75], ['Okay Falls', 0.97, 0.43]];

function sizeMap() {
  MDPR = Math.min(window.devicePixelRatio || 1, 2.5);
  MW = mapC.parentElement.clientWidth;
  MH = Math.round(clamp(MW * 0.95, 260, 520));
  mapC.width = Math.round(MW * MDPR); mapC.height = Math.round(MH * MDPR);
  mapC.style.height = MH + 'px';
  mctx.setTransform(MDPR, 0, 0, MDPR, 0, 0);
}
const mx = u => u * MW, my = v => v * MH;

function arrow(c, pts, w, col, label, lx, ly) {
  const M = T.map;
  c.lineCap = 'round'; c.lineJoin = 'round';
  const path = () => { c.beginPath(); c.moveTo(mx(pts[0][0]), my(pts[0][1]));
    if (pts.length === 3) c.quadraticCurveTo(mx(pts[1][0]), my(pts[1][1]), mx(pts[2][0]), my(pts[2][1]));
    else for (let i = 1; i < pts.length; i++) c.lineTo(mx(pts[i][0]), my(pts[i][1])); };
  c.strokeStyle = T.ink; c.lineWidth = w + M.arrowLW; path(); c.stroke();
  c.strokeStyle = col; c.lineWidth = w; path(); c.stroke();
  const a = pts[pts.length - 1], b = pts[pts.length - 2];
  const ang = Math.atan2(my(a[1]) - my(b[1]), mx(a[0]) - mx(b[0]));
  const hx = mx(a[0]), hy = my(a[1]), s = w * 1.3 + 8;
  c.beginPath(); c.moveTo(hx + Math.cos(ang) * s, hy + Math.sin(ang) * s);
  c.lineTo(hx + Math.cos(ang + 2.3) * s, hy + Math.sin(ang + 2.3) * s);
  c.lineTo(hx + Math.cos(ang - 2.3) * s, hy + Math.sin(ang - 2.3) * s); c.closePath();
  c.fillStyle = col; c.fill(); c.strokeStyle = T.ink; c.lineWidth = M.arrowLW * 0.6 + 1; c.stroke();
  if (label) tag(c, label, mx(lx), my(ly), col);
}
function tag(c, text, x, y, col) {
  const M = T.map, pop = true;
  c.font = pop ? '800 11px -apple-system,BlinkMacSystemFont,sans-serif' : '600 11.5px "Hiragino Mincho ProN","Yu Mincho",Georgia,serif';
  const w = c.measureText(text).width + 12;
  const bg = col || M.tag;
  if (pop) { c.fillStyle = T.ink; c.fillRect(x - w / 2 + 3, y - 9 + 3, w, 19); }
  c.fillStyle = bg; c.strokeStyle = T.ink; c.lineWidth = M.tagLW;
  c.fillRect(x - w / 2, y - 9, w, 19); c.strokeRect(x - w / 2, y - 9, w, 19);
  const light = ['#ffffff', '#fbf5e8', '#d4ff3a', '#25e0ff', '#2bd47a', '#9fc4d6', '#fff27a', '#ff7a1a', '#c9dbe3'];
  c.fillStyle = light.includes(bg) ? T.ink : '#fff';
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 0.5);
}

function drawMap() {
  const c = mctx, M = T.map, pop = true;
  c.clearRect(0, 0, MW, MH);
  c.fillStyle = M.land; c.fillRect(0, 0, MW, MH);
  if (pop) { c.fillStyle = M.dot; for (let y = 4; y < MH; y += 7) for (let x = (y % 14 ? 3 : 6); x < MW; x += 7) { c.beginPath(); c.arc(x, y, 1.1, 0, 6.29); c.fill(); } }
  else { c.fillStyle = HMA.pattern(c, 'wood'); c.fillRect(0, 0, MW, MH); }
  if (showRisk) {
    const nx = 26, ny = 24;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = (i + 0.5) / nx, v = (j + 0.5) / ny;
      if (isGulf(u, v)) continue;
      const e = env(u, v);
      if (e.init < 0.35 || e.cape < 250) continue;
      const a = clamp(e.stp / 5, 0, 1) * 0.7;
      if (a < 0.03) continue;
      c.fillStyle = `rgba(${M.risk},${a})`;
      c.fillRect(mx(i / nx), my(j / ny), MW / nx + 0.5, MH / ny + 0.5);
    }
  }
  // Golf
  const gulf = () => { c.beginPath(); c.moveTo(0, MH); for (let u = 0; u <= 1.0001; u += 0.02) c.lineTo(mx(u), my(Math.min(coastV(u), 1))); c.lineTo(MW, MH); c.closePath(); };
  gulf(); c.fillStyle = M.sea; c.fill();
  c.save(); gulf(); c.clip();
  c.strokeStyle = 'rgba(20,11,36,.4)'; c.lineWidth = 1;
  for (let k = 0, y = my(0.74); y < MH; y += 7, k++) { c.beginPath(); for (let x = (k % 2) * 9; x < MW; x += 18) { c.moveTo(x, y); c.quadraticCurveTo(x + 4.5, y - 3, x + 9, y); } c.stroke(); }
  c.restore();
  c.beginPath(); for (let u = 0; u <= 1.0001; u += 0.02) { const y = my(Math.min(coastV(u), 1)); u === 0 ? c.moveTo(mx(u), y) : c.lineTo(mx(u), y); }
  c.strokeStyle = T.ink; c.lineWidth = M.coastLW; c.stroke();
  // Rockies
  for (let v = 0.04; v < 0.98; v += 0.085) for (let u = 0.0; u < 0.16; u += 0.045) {
    const ox = ((v * 100) % 2) * 0.02, x = mx(u + ox), y = my(v), s = MW * 0.045;
    c.beginPath(); c.moveTo(x - s * 0.7, y + s * 0.5); c.lineTo(x, y - s * 0.6); c.lineTo(x + s * 0.7, y + s * 0.5); c.closePath();
    c.fillStyle = M.mtn; c.fill();
    c.save(); c.clip(); c.fillStyle = 'rgba(26,20,38,.25)'; c.fillRect(x, y - s, s, s * 2); HMA.hatchRect(c, x, y - s * 0.7, x + s, y + s * 0.6, 2.2, -0.9, 'rgba(26,20,38,.55)', 0.7);
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x - s * 0.15, y - s * 0.3); c.lineTo(x - s * 0.4, y + s * 0.3); c.stroke(); c.restore();
    c.strokeStyle = T.ink; c.lineWidth = pop ? 2.2 : 1; c.stroke();
    c.beginPath(); c.moveTo(x - s * 0.22, y - s * 0.22); c.lineTo(x, y - s * 0.6); c.lineTo(x + s * 0.22, y - s * 0.22);
    if (pop) { c.closePath(); c.fillStyle = M.snow; c.fill(); c.stroke(); }
    else { c.lineTo(x + s * 0.08, y - s * 0.12); c.lineTo(x - s * 0.06, y - s * 0.2); c.closePath(); c.fillStyle = M.snow; c.fill(); c.stroke(); }
  }
  // Trockenlinie
  const ud = drylineU(P);
  c.setLineDash(pop ? [8, 6] : [3, 5]); c.strokeStyle = M.dryline; c.lineWidth = pop ? 4 : 2;
  c.beginPath();
  for (let v = 0.12; v <= Math.min(coastV(ud), 1) - 0.02; v += 0.02) { const x = mx(ud + Math.sin(v * 14) * 0.012); v <= 0.121 ? c.moveTo(x, my(v)) : c.lineTo(x, my(v)); }
  c.stroke(); c.setLineDash([]);
  // Strömungspfeile
  const wMoist = (pop ? 3 : 1.5) + (P.td - 8) / 16 * (pop ? 9 : 5);
  arrow(c, [[0.64, 0.9], [0.6, 0.7], [0.53, 0.45]], wMoist, M.moist);
  arrow(c, [[0.86, 0.88], [0.84, 0.68], [0.76, 0.5]], wMoist * 0.8, M.moist, 'feuchtwarm', 0.86, 0.72);
  arrow(c, [[0.09, 0.57], [0.17, 0.55], [ud - 0.02, 0.57]], pop ? 4 : 2, M.dry, 'trocken', 0.16, 0.63);
  arrow(c, [[0.06, 0.2], [0.17, 0.17], [0.3, 0.26]], (pop ? 3 : 1.5) + (P.cold - 4) / 18 * (pop ? 8 : 5), M.cold, 'Höhenkälte', 0.2, 0.31);
  const wJet = (pop ? 2 : 1) + P.shear / 35 * (pop ? 11 : 6);
  arrow(c, [[0.03, 0.11], [0.3, 0.02], [0.55, 0.1], [0.78, 0.15], [0.97, 0.07]], wJet, M.jet, 'Jetstream', 0.55, 0.035);
  // Sonne
  const sx = mx(0.9), sy = my(0.3), sr = 9 + (P.t - 18) * 0.55;
  if (pop) {
    c.beginPath();
    for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, r = k % 2 ? sr + 3 : sr + 8 + (P.t - 18) * 0.45; c.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = '#ff2e88'; c.fill(); c.strokeStyle = T.ink; c.lineWidth = 2.5; c.stroke();
    c.beginPath(); c.arc(sx, sy, sr, 0, 6.283); c.fillStyle = M.sun; c.fill(); c.stroke();
  } else {
    c.beginPath(); c.arc(sx, sy, sr + 2, 0, 6.283); c.fillStyle = M.sun; c.fill();
    c.fillStyle = 'rgba(242,184,176,.6)'; c.fillRect(sx - sr * 2.4, sy + sr * 0.2, sr * 4.8, sr * 0.5);
  }
  // Orte
  for (const [n, u, v] of MAP_TOWNS) {
    c.beginPath(); c.arc(mx(u), my(v), pop ? 3.5 : 2.6, 0, 6.283); c.fillStyle = T.ink; c.fill();
    c.font = pop ? '800 10px -apple-system,sans-serif' : '600 10.5px "Hiragino Mincho ProN",Georgia,serif';
    c.textBaseline = 'middle'; c.fillStyle = T.ink;
    const right = u > 0.8; c.textAlign = right ? 'right' : 'left';
    c.fillText(n, mx(u) + (right ? -6 : 6), my(v));
  }
  tag(c, 'Rockies', mx(0.085), my(0.03) + 12);
  tag(c, 'Trockenlinie', mx(ud), my(0.82) - 2, M.dryline);
  tag(c, 'Great Plains', mx(0.5), my(0.19));
  tag(c, 'Golf von Mexiko', mx(0.66), my(0.94), pop ? '#7b2cff' : '#2f4a7a');
  // Startpunkt
  const px = mx(sel.u), py = my(sel.v);
  if (pop) {
    c.beginPath();
    for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283, r = k % 2 ? 11 : 24; c.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = '#d4ff3a'; c.fill(); c.strokeStyle = T.ink; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.arc(px, py, 7, 0, 6.283); c.fillStyle = '#ff2e88'; c.fill(); c.stroke();
  } else {
    c.save(); c.translate(px, py); c.rotate(-0.1);
    c.fillStyle = 'rgba(251,245,232,.85)'; c.fillRect(-13, -13, 26, 26);
    c.strokeStyle = '#d6452b'; c.lineWidth = 2; c.strokeRect(-13, -13, 26, 26);
    c.fillStyle = '#d6452b'; c.font = '17px ' + T.font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('竜', 0, 1);
    c.restore();
  }
}

function updateReadout() {
  $('#o-td').textContent = P.td + ' °C';
  $('#o-t').textContent = P.t + ' °C';
  $('#o-c').textContent = '−' + P.cold + ' °C';
  $('#o-s').textContent = P.shear + ' m/s';
  const e = env(sel.u, sel.v);
  $('#v-cape').textContent = Math.round(e.cape / 10) * 10;
  $('#v-lcl').textContent = Math.round(e.lcl / 50) * 50;
  $('#v-td').textContent = e.td.toFixed(0) + ' °C';
  $('#v-sh').textContent = e.shear.toFixed(0) + ' m/s';
  const chips = [['Feuchte', e.td >= 15], ['Labilität', e.cape >= 1000], ['Drehung', e.shear >= 15], ['Auslöser', e.init >= 0.35], ['Tiefe Basis', e.lcl <= 1300]];
  $('#chips').innerHTML = chips.map(([n, ok]) => `<span class="chip ${ok ? 'ok' : 'no'}"><i>${ok ? '✓' : '×'}</i>${n}</span>`).join('');
  $('#v-stp').textContent = e.stp.toFixed(1);
  $('#stpbar').style.width = clamp(e.stp / 8 * 100, 0, 100) + '%';
  $('#prog').textContent = forecast(e);
  drawMap();
}
function setHint(text, warn) { const h = $('#maphint'); h.textContent = text; h.classList.toggle('warn', !!warn); }

mapC.addEventListener('click', ev => {
  const r = mapC.getBoundingClientRect();
  const u = clamp((ev.clientX - r.left) / r.width, 0, 1), v = clamp((ev.clientY - r.top) / r.height, 0, 1);
  if (isGulf(u, v)) { setHint('Wasser! Hier gibt es höchstens Wasserhosen, und die Fische haben schon genug Stress. Tipp aufs Land.', true); return; }
  sel.u = u; sel.v = v;
  const e = env(u, v);
  setHint(e.mtn ? 'Mitten in den Rockies? Mutig. Zu kalt und zu trocken, aber probier ruhig.' :
    u < e.ud ? 'Westlich der Trockenlinie: Wüstenluft, staubtrocken.' :
    Math.abs(u - e.ud) < 0.07 ? 'Direkt an der Trockenlinie. Hier prallen trockene und feuchte Luft aufeinander. Klassiker!' :
    'Startpunkt gesetzt. Dreh an den Zutaten oder leg los.');
  updateReadout();
});
for (const [id, key] of [['#s-td', 'td'], ['#s-t', 't'], ['#s-c', 'cold'], ['#s-s', 'shear']]) {
  const el = $(id); el.value = P[key];
  el.addEventListener('input', () => { P[key] = +el.value; updateReadout(); });
}
$('#risk').addEventListener('click', () => { showRisk = !showRisk; $('#risk').classList.toggle('on', showRisk); drawMap(); });

/* =====================================================================
   3. SOUND
   ===================================================================== */
const FX = {
  ctx: null, muted: store.get('hma.muted', false),
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ctx = this.ctx = new AC();
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      this.noise = buf;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 300;
      this.wg = ctx.createGain(); this.wg.gain.value = 0;
      src.connect(this.lp).connect(this.wg).connect(ctx.destination); src.start();
    } catch (e) { this.ctx = null; }
  },
  wind(level) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.wg.gain.setTargetAtTime(this.muted ? 0 : level, t, 0.4);
    this.lp.frequency.setTargetAtTime(250 + level * 2600, t, 0.4);
  },
  burst(dur, freq, vol, delay = 0) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(c.destination); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  tone(type, f0, f1, dur, vol, delay = 0) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  },
  thump() { this.tone('sine', 150, 40, 0.28, 0.35); this.burst(0.15, 900, 0.2); },
  crash() { this.burst(0.5, 2200, 0.35); this.tone('square', 90, 35, 0.3, 0.12); },
  moo() { this.tone('sawtooth', 170, 105, 0.7, 0.09); },
  thunder() { this.burst(2.4, 260, 0.7, 0.25); this.burst(0.4, 1500, 0.3, 0.2); },
  boing() { this.tone('triangle', 220, 640, 0.25, 0.18); },
  sting() {
    if (true) { this.tone('square', 220, 880, 0.12, 0.08); this.tone('square', 330, 990, 0.18, 0.06, 0.1); }
    else { this.tone('sine', 1320, 1290, 0.9, 0.1); this.tone('sine', 1980, 1960, 0.6, 0.04, 0.02); }
  },
  setMuted(m) { this.muted = m; store.set('hma.muted', m); if (this.ctx) this.wind(0); }
};

/* =====================================================================
   4. SIMULATION – WELT
   ===================================================================== */
const cvs = $('#world'), ctx = cvs.getContext('2d');
let W = 0, H = 0, DPR = 1, Z = 1;
const TILT = 0.62, OBJ = 1.35;
let texture = null;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);   // 3x kostet auf iPhones viel Leistung, 2x sieht fast gleich aus
  W = innerWidth; H = innerHeight;
  cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
  cvs.style.width = W + 'px'; cvs.style.height = H + 'px';
  Z = clamp(W / 400, 0.85, 1.6);
  texture = HMA.pattern(ctx, 'pop');
  clearTiles(); puffCache.clear(); sprCache.clear();
}

const TOWN_NAMES = ['Pancake Flats', 'Silo Springs', 'Trailer Ridge', 'Meh City', 'Grill Junction', 'Okay Falls', 'Windy Bottom',
  'Dusty Elbow', 'Neu-Kuhburg', 'Tumbleweed Creek', 'Big Hat', 'Bisonbach', 'Hupfeldorf', 'Sweet Nothing', 'Lower Muddle', 'Barbecue Bend'];
const PEOPLE_LINES = ['Meine Frisur!!', 'Ich hatte gerade gesaugt!', 'Wer hat das Haus bestellt?', 'Erderwärmung? Gibt\'s doch gar nicht!',
  'Ich war nur kurz Milch holen!', 'Mein Trampolin! Es war SO jung!', 'Ich ruf meinen Anwalt an!', 'Nie wieder Grillen im Mai!',
  'Mamaaa?!', 'Ich spür meine Föhnwelle nicht mehr!', 'Das zahlt die Versicherung nie!', 'Wieso klingelt die Warn-App erst JETZT?!',
  'Ich wollte doch nur ins Bett!', 'Mein Vorgarten ist jetzt woanders!', 'Wer hat den Wind so laut gestellt?'];
const COW_LINES = ['MUUUH?!', 'Ich bin eine Kuh, kein Flugzeug!', 'Muh. Nie wieder Weide.', 'Wo ist mein Gras hin?'];
const POINTS = { house: 100, barn: 150, silo: 200, trailer: 60, car: 40, cow: 50, trampoline: 30, tree: 15, person: 10, dent: 40, zap: 25 };

let objs = [], debris = [], fields = [], roads = [], signs = [], popups = [], bubbles = [], sfxs = [], bolts = [], menace = [];
const tor = { x: 0, y: 0, h: -0.6, h0: -0.6, speed: 60, phase: 0, seed: 0 };
const cam = { x: 0, y: 0, shake: 0 };
const S = { running: false, t: 0, idx: 0, pt: 0, timeline: [], kind: '', ef: -1, env: null, score: 0, combo: 0, lastHit: -9,
  stats: {}, track: 0, fast: false, flash: 0, speedlines: 0, puffs: [], tower: [], caption: '', nextLine: 0, R: 20, outcome: null,
  panel: null, panelQ: [], seen: {}, slow: 1 };
const V = { grow: 0, dark: 0, rot: 0, rotA: 0, funnel: 0, width: 1, alpha: 1, tilt: 0, rain: 0, hail: 0, wall: 0, wind: 0, anvil: 0, dutch: 0, menace: 0 };
const VT = { ...V };
let tint = [255, 255, 255], tintT = [255, 255, 255];

function mk(type, x, y, extra) {
  extra = { v: randi(1, 4), ...extra };
  const o = { type, x, y, state: 'ok', z: 0, vx: 0, vy: 0, vz: 0, rot: 0, vr: 0, t: 0, ...extra };
  objs.push(o); return o;
}

function genWorld() {
  objs = []; debris = []; fields = []; roads = []; signs = []; popups = []; bubbles = []; sfxs = []; bolts = []; menace = [];
  const h = tor.h0;
  const L = tor.speed * (S.timeline.reduce((a, p) => a + p.dur, 0) + 6);
  const fx = Math.cos(h), fy = Math.sin(h), px = -Math.sin(h), py = Math.cos(h);
  const at = (d, lat) => [fx * d + px * lat, fy * d + py * lat];
  const names = [...TOWN_NAMES].sort(() => Math.random() - 0.5);
  for (let d = -500; d < L + 600; d += 120) for (let lat = -750; lat <= 750; lat += rand(130, 210)) {
    const [x, y] = at(d + rand(-40, 40), lat);
    fields.push({ x, y, w: rand(100, 200), h: rand(80, 160), col: pick(T.fields), dir: Math.random() < 0.5 ? 0 : 1 });
  }
  const hl = rand(150, 230) * (Math.random() < 0.5 ? -1 : 1);
  { const a = at(-800, hl), b = at(L + 800, hl); roads.push([a[0], a[1], b[0], b[1]]); }
  for (let d = -300; d < L + 400; d += rand(240, 380)) { const [x, y] = at(d, hl + rand(-6, 6)); mk('car', x + rand(-20, 20), y, { col: pick(T.car) }); }
  let d = 400;
  while (d < L + 300) {
    const lat = (Math.random() * 2 - 1) * Math.abs(Math.random() * 2 - 1) * 320;
    const [cx, cy] = at(d, lat);
    const r = Math.random();
    if (r < 0.36) town(cx, cy, names.pop() || 'Nirgendwo');
    else if (r < 0.66) farm(cx, cy);
    else if (r < 0.82) trailerPark(cx, cy, names.pop() || 'Mobile Acres');
    else pasture(cx, cy);
    d += rand(260, 400);
  }
  for (let k = 0; k < L / 18; k++) { const [x, y] = at(rand(-400, L + 400), rand(-650, 650)); mk('tree', x, y, { s: rand(0.85, 1.25) }); }
  for (let k = 0; k < 3; k++) { const [x, y] = at(rand(150, 400), rand(-110, 110)); mk('cow', x, y, { dir: Math.random() < 0.5 ? -1 : 1 }); }
}
function town(cx, cy, name) {
  const rows = randi(2, 3), cols = randi(3, 4), sp = 64;
  roads.push([cx - 700, cy + 6, cx + 700, cy + 6]);
  roads.push([cx + rand(-30, 30), cy - 400, cx + rand(-30, 30), cy + 400]);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const x = cx + (j - (cols - 1) / 2) * sp + rand(-6, 6), y = cy + (i - (rows - 1) / 2) * sp * 0.9 + (i >= rows / 2 ? 28 : -28) + rand(-4, 4);
    mk('house', x, y, { col: pick(T.house), roof: pick(T.roof), people: randi(1, 3) });
    if (Math.random() < 0.35) mk('trampoline', x + rand(18, 26), y - rand(10, 16), {});
    if (Math.random() < 0.4) mk('car', x - rand(20, 26), y + 8, { col: pick(T.car) });
    if (Math.random() < 0.3) mk('tree', x + rand(-28, 28), y - 24, { s: rand(0.85, 1.1) });
  }
  signs.push({ x: cx - (cols / 2) * sp - 34, y: cy + 14, name });
}
function farm(cx, cy) {
  mk('barn', cx, cy, {}); mk('silo', cx + 44, cy - 6, {}); if (Math.random() < 0.6) mk('silo', cx + 66, cy - 4, {});
  mk('house', cx - 54, cy + 8, { col: pick(T.house), roof: pick(T.roof), people: randi(1, 3) });
  fields.push({ x: cx - 90, y: cy + 30, w: 220, h: 130, col: pick(T.fields), dir: 1, fence: true });
  for (let k = 0, n = randi(4, 7); k < n; k++) mk('cow', cx - 80 + rand(0, 200), cy + 48 + rand(0, 95), { dir: Math.random() < 0.5 ? -1 : 1 });
  if (Math.random() < 0.5) mk('car', cx - 24, cy + 24, { col: pick(T.car) });
}
function trailerPark(cx, cy, name) {
  roads.push([cx - 160, cy, cx + 160, cy]);
  const n = randi(6, 9);
  for (let k = 0; k < n; k++) {
    const row = k % 2, x = cx - 120 + Math.floor(k / 2) * 60 + rand(-4, 4), y = cy + (row ? 26 : -26);
    mk('trailer', x, y, { col: pick(T.trailer), stripe: pick(T.stripe), people: randi(0, 2) });
    if (Math.random() < 0.3) mk('trampoline', x + 14, y + (row ? 22 : -22), {});
  }
  signs.push({ x: cx - 170, y: cy + 12, name });
}
function pasture(cx, cy) {
  fields.push({ x: cx - 120, y: cy - 65, w: 250, h: 150, col: pick(T.fields), dir: 0, fence: true });
  for (let k = 0, n = randi(5, 8); k < n; k++) mk('cow', cx - 100 + rand(0, 210), cy - 45 + rand(0, 115), { dir: Math.random() < 0.5 ? -1 : 1 });
  if (Math.random() < 0.6) mk('barn', cx + 160, cy - 20, {});
}

/* ---------- Zeitleiste ---------- */
function makeTimeline(o) {
  const life = o.kind === 'tornado' ? 14 + o.ef * 7 + rand(0, 4) : 0;
  switch (o.kind) {
    case 'blue': return [{ n: 'cumulus', dur: 6 }, { n: 'clear', dur: 3 }];
    case 'cap': return [{ n: 'cumulus', dur: 5 }, { n: 'collapse', dur: 3.5 }, { n: 'clear', dur: 3 }];
    case 'pulse': return [{ n: 'cumulus', dur: 4 }, { n: 'storm', dur: 10 }, { n: 'clear', dur: 3.5 }];
    case 'supercell': return [{ n: 'cumulus', dur: 4 }, { n: 'supercell', dur: 6 }, { n: 'hail', dur: 8 }, { n: 'clear', dur: 3.5 }];
    default: return [{ n: 'cumulus', dur: 4 }, { n: 'supercell', dur: 4.5 }, { n: 'wall', dur: 3 }, { n: 'tornado', dur: life }, { n: 'rope', dur: 4.5 }, { n: 'clear', dur: 2 }];
  }
}
const PHASE_LABEL = { cumulus: 'Aufwind', collapse: 'Deckel hält', storm: 'Gewitter', supercell: 'Superzelle', hail: 'Hagel',
  wall: 'Wallcloud', tornado: 'Tornado!', rope: 'Auflösung', clear: 'Abzug' };

function caption(text) {
  if (S.caption === text) return;
  S.caption = text; $('#captionText').textContent = text;
  const c = $('#caption'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
}

function enterPhase(n) {
  const k = S.kind, ef = S.ef;
  $('#phase').textContent = `${S.idx + 1}/${S.timeline.length} · ${PHASE_LABEL[n]}`;
  Object.assign(VT, { rot: 0, funnel: 0, rain: 0, hail: 0, wall: 0, width: 1, tilt: 0, alpha: 1, dutch: 0, menace: 0 });
  tintT = hex(T.tint[n] || '#ffffff');
  switch (n) {
    case 'cumulus':
      Object.assign(VT, { grow: k === 'blue' ? 0.22 : 0.5, dark: 0, wind: 0.03, anvil: 0 });
      caption('Chuck Barometer, live: „Die Sonne heizt, die Luft steigt auf. Noch ist alles flauschig und süß.“');
      break;
    case 'collapse':
      Object.assign(VT, { grow: 0.16, dark: 0, wind: 0.02 });
      caption('Oben liegt eine warme Luftschicht wie ein Topfdeckel. Die Wolken kommen nicht durch. Chuck geht grillen.');
      break;
    case 'storm':
      Object.assign(VT, { grow: 0.85, dark: 0.22, rain: 1, wind: 0.1, anvil: 1, dutch: -0.02 });
      caption('Gewitter! Es blitzt und schüttet, aber ohne Windscherung dreht sich nichts. Onkel Earls Grillgut säuft ab.');
      break;
    case 'supercell':
      Object.assign(VT, { grow: 1, dark: 0.28, rot: 1, rain: 0.8, wind: 0.13, anvil: 1, dutch: -0.03, menace: 0.5 });
      caption('Die Wolke dreht sich! Das ist eine Superzelle: ein Gewitter mit rotierendem Aufwind, dem Mesozyklon.');
      panel('mic');
      break;
    case 'hail':
      Object.assign(VT, { grow: 1, dark: 0.32, rot: 0.7, rain: 1, hail: 1, wind: 0.16, anvil: 1, dutch: -0.04, menace: 0.4 });
      caption('Hagel wie Golfbälle! Autos kriegen Dellen. Unten dreht sich aber nicht genug für einen Tornado.');
      break;
    case 'wall':
      Object.assign(VT, { grow: 1, dark: 0.34, rot: 1.4, rain: 0.9, wall: 1, funnel: 0.35, wind: 0.18, anvil: 1, dutch: -0.05, menace: 1 });
      caption('Unter der Wolke senkt sich eine Wallcloud ab. Die Sirenen heulen. Alle ab in den Keller. Chuck lockert die Krawatte.');
      break;
    case 'tornado':
      Object.assign(VT, { grow: 1, dark: 0.36 + ef * 0.02, rot: 2, rain: 0.8, wall: 1, funnel: 1, wind: 0.32 + ef * 0.06, anvil: 1, width: 1, dutch: -0.09, menace: 1 });
      caption(`BODENKONTAKT! Tornado der Stärke EF${ef}, auf der EF-Skala von 0 (Äste knicken) bis 5 (Häuser weg).`);
      S.speedlines = 0.9; S.flash = 0.8;
      sfxText(ef >= 3 ? 'ズドーン!' : 'ドン!', W / 2, H * 0.36, 1.4);
      FX.crash(); FX.thump(); HMA.haptic('heavy');
      S.nextLine = S.t + 7;
      { const el = $('#ef'); el.textContent = 'EF' + ef; el.classList.add('hot'); }
      panel('touch');
      if (ef >= 4) S.clingAt = S.t + 4;
      break;
    case 'rope':
      Object.assign(VT, { grow: 0.9, dark: 0.22, rot: 1, rain: 0.4, wall: 0.5, funnel: 1, width: 0.22, tilt: 1, wind: 0.12, anvil: 1, dutch: 0.03, menace: 0.2 });
      caption('Der Tornado wird dünn wie ein Spaghetto … dreht sich ein letztes Mal … und tschüss.');
      panel('rope');
      break;
    case 'clear':
      Object.assign(VT, { grow: 0.3, dark: 0, rain: 0, wall: 0, funnel: 0, alpha: 0, wind: 0.02, anvil: 0.3 });
      if (S.kind === 'blue') caption('Ein paar Schäfchenwolken. Zu trocken oder zu stabil. Die Kühe sind enttäuscht, du auch.');
      if (S.kind !== 'tornado') panel('meh');
      break;
  }
}

/* =====================================================================
   5. MANGA-PANELS
   ===================================================================== */
function panelDef(id) {
  const st = 'pop', pop = st === 'pop', ch = HMA.CHUCK[st], rc = () => HMA.randomChar(st);
  switch (id) {
    case 'mic': return { fig: { pose: 'mic', ch, expr: 'shock', mic: true }, sfx: 'ゴゴゴゴ', kanji: '旋', text: 'Chuck: „Leute … die Wolke DREHT sich!“', bg: pop ? '#25e0ff' : '#c9dbe3' };
    case 'touch': return { fig: { pose: 'point', ch, expr: 'shock' }, sfx: 'ドドドド', kanji: '竜', text: `„DA! Bodenkontakt! EF${S.ef}!“`, bg: pop ? '#ff2e88' : '#f3c9c4', big: true };
    case 'cow': return { cow: true, sfx: 'モォォォ', kanji: '牛', text: 'Kuh Berta, unfreiwillig im Steigflug.', bg: pop ? '#d4ff3a' : '#cfe3c4' };
    case 'fly': return { fig: { pose: 'fly', ch: rc(), expr: 'scream', rot: -0.5 }, sfx: 'ヒューン', kanji: '飛', text: pick(PEOPLE_LINES), bg: pop ? '#ff9a6b' : '#efe0b5' };
    case 'combo': return { fig: { pose: 'scream', ch: rc(), expr: 'scream' }, sfx: 'ギャー', kanji: '連', text: 'COMBO ×5! Die Nachbarschaft ist sprachlos.', bg: pop ? '#b98cff' : '#e7d3e8' };
    case 'cling': return { fig: { pose: 'cling', ch: rc(), expr: 'scream', rot: -Math.PI / 2 }, pole: true, sfx: 'ビュオオ', kanji: '風', text: '„Halt dich fest, Earl!“', bg: pop ? '#7ff0c8' : '#e6ecef' };
    case 'rope': return { fig: { pose: 'pose', ch, expr: 'smug' }, sfx: 'シュルル', kanji: '終', text: 'Chuck: „… und tschüss.“', bg: pop ? '#ffd84a' : '#f6d7a7' };
    case 'meh': {
      const t = { blue: 'Chuck: „Schäfchenwolken. Ich bin Meteorologe geworden für DAS?“', cap: 'Chuck: „Der Deckel hält. Ich hol die Grillzange.“',
        pulse: 'Chuck: „Nass, laut, aber ohne Drehung. Nächstes Mal mehr Jetstream!“', supercell: 'Chuck: „Hagel ja, Rüssel nein. Die Atmosphäre ziert sich.“' }[S.kind] || '';
      return { fig: { pose: pop ? 'pose' : 'calm', ch, expr: pop ? 'smug' : 'calm' }, sfx: pop ? 'シーン' : 'しーん', kanji: '静', text: t, bg: pop ? '#9fe8d8' : '#efe0b5' };
    }
  }
}
function panel(id) {
  if (S.seen[id]) return;
  S.seen[id] = true;
  const p = panelDef(id); if (!p) return;
  p.id = id; p.t = 0; p.dur = p.big ? 2.6 : 2.2;
  if (S.panel) { if (S.panelQ.length < 2) S.panelQ.push(p); return; }
  S.panel = p; FX.sting();
}
function panelSprite(p, pw, ph) {
  const cv = document.createElement('canvas'); cv.width = Math.ceil(pw * DPR); cv.height = Math.ceil(ph * DPR);
  const c = cv.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const pop = true, ink = T.ink, px = 0, py = 0;
  const shape = () => { c.beginPath(); c.moveTo(px + 14, py); c.lineTo(px + pw, py + 12); c.lineTo(px + pw - 16, py + ph); c.lineTo(px, py + ph - 10); c.closePath(); };
  shape(); c.fillStyle = p.bg; c.fill();
  c.save(); shape(); c.clip();
  const fcx = px + pw * 0.38, fcy = py + ph * 0.45;
  if (pop) {
    // heller Kern, dann Konzentrationslinien (集中線) wie im Manga
    const rg = c.createRadialGradient(fcx, fcy, 0, fcx, fcy, pw * 0.7); rg.addColorStop(0, 'rgba(255,255,255,.75)'); rg.addColorStop(0.5, 'rgba(255,255,255,.15)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = rg; c.fillRect(px, py, pw, ph);
    const R = WA.rng(p.sfx.length * 31 + Math.round(pw));
    c.fillStyle = 'rgba(26,20,38,.8)';
    for (let i = 0; i < 240; i++) {
      const a = R() * 6.283, r0 = pw * (0.24 + R() * 0.28), r1 = pw * 1.1, wdt = 0.004 + R() * 0.01;
      c.beginPath(); c.moveTo(fcx + Math.cos(a) * r0, fcy + Math.sin(a) * r0);
      c.lineTo(fcx + Math.cos(a - wdt) * r1, fcy + Math.sin(a - wdt) * r1); c.lineTo(fcx + Math.cos(a + wdt) * r1, fcy + Math.sin(a + wdt) * r1); c.closePath(); c.fill();
    }
    // Rasterfolie am Rand
    const tone = c.createLinearGradient(px, py + ph, px + pw, py); tone.addColorStop(0, 'rgba(26,20,38,.18)'); tone.addColorStop(0.5, 'rgba(26,20,38,0)');
    c.fillStyle = tone; c.fillRect(px, py, pw, ph);
  } else {
    c.fillStyle = 'rgba(242,184,176,.55)';
    c.fillRect(px - 10, py + ph * 0.18, pw * 0.7, ph * 0.08); c.fillRect(px + pw * 0.4, py + ph * 0.62, pw * 0.7, ph * 0.08);
    HMA.curl(c, px + pw * 0.85, py + ph * 0.25, ph * 0.1, ink, 1); HMA.curl(c, px + pw * 0.12, py + ph * 0.78, ph * 0.07, ink, 1, -1);
  }
  if (p.cow) {
    HMA.drawCow(c, fcx + Math.sin(p.t * 3) * 6, fcy, ph * 0.26, 'pop', -0.4 + Math.sin(p.t * 4) * 0.15, pop ? null : 'calm');
    c.fillStyle = ink; for (let i = 0; i < 5; i++) { c.fillRect(fcx - ph * 0.7 - i * 10, fcy - 20 + i * 14, ph * 0.35, pop ? 3 : 1); }
  } else if (p.fig) {
    if (p.pole) { c.fillStyle = ink; for (let i = 0; i < 6; i++) c.fillRect(px + pw * (0.3 + (i % 3) * 0.2), py + ph * (0.2 + i * 0.12), pw * 0.18, 3); }
    if (p.pole) { c.fillStyle = pop ? '#7b2cff' : '#8a6f5c'; c.fillRect(px + pw * 0.08, py - 10, pop ? 12 : 8, ph + 20); c.strokeStyle = ink; c.lineWidth = pop ? 3 : 1; c.strokeRect(px + pw * 0.08, py - 10, pop ? 12 : 8, ph + 20); }
    // „cling“: Figur liegt waagerecht im Wind, Hände am Mast links
    const cu = Math.min(pw * 0.04, ph * 0.075), poleX = px + pw * 0.08 + 6;
    const h = p.fig.pose === 'cling' ? HMA.FIG_H * cu : p.fig.pose === 'fly' ? ph * 1.1 : ph * 1.6;
    const fx = p.fig.pose === 'cling' ? poleX + 10.7 * cu : fcx;
    const fy = p.fig.pose === 'cling' ? py + ph * 0.42 + 8 * cu : p.fig.pose === 'fly' ? py + ph * 1.1 : py + ph * 1.75;
    HMA.drawFigure(c, { ...p.fig, style: 'pop', x: fx + (p.fig.pose === 'fly' ? Math.sin(p.t * 5) * 6 : 0), y: fy, h, t: p.t, rot: (p.fig.rot || 0) + (p.fig.pose === 'fly' ? Math.sin(p.t * 3) * 0.2 : 0) });
  }
  c.restore();
  return cv;
}
function drawPanel(c, p) {
  const pop = true, ink = T.ink;
  const kin = clamp(p.t / 0.28, 0, 1), kout = clamp((p.dur - p.t) / 0.25, 0, 1);
  const back = x => { const s = 1.70158; x -= 1; return x * x * ((s + 1) * x + s) + 1; };
  const slide = (1 - back(kin)) * W * 1.1 + (1 - kout) * -W * 1.1;
  const px = W * 0.05 + slide, pw = W * 0.9, py = H * 0.13, ph = Math.min(H * 0.33, W * 0.78);
  c.save();
  const shape = () => {
    c.beginPath();
    if (pop) { c.moveTo(px + 14, py); c.lineTo(px + pw, py + 12); c.lineTo(px + pw - 16, py + ph); c.lineTo(px, py + ph - 10); }
    else c.rect(px, py, pw, ph);
    c.closePath();
  };
  // Schatten
  c.save(); c.translate(7, 7); shape(); c.fillStyle = ink; c.fill(); c.restore();
  // Inhalt einmal als Bild rendern (Figur mit Schraffur ist teuer), danach nur noch verschieben
  if (!p.sprite) p.sprite = panelSprite(p, pw, ph);
  c.drawImage(p.sprite, px, py, pw, ph);
  shape(); c.strokeStyle = ink; c.lineWidth = pop ? 5 : 1.6; c.stroke();
  if (!pop) { c.strokeRect(px + 5, py + 5, pw - 10, ph - 10); }
  // Lautschrift
  const fs = ph * (pop ? 0.15 : 0.13);
  c.font = `${fs}px ${T.font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (pop) {
    c.save(); c.translate(px + pw * 0.76, py + ph * 0.13); c.rotate(-0.15 + Math.sin(p.t * 10) * 0.02);
    c.lineWidth = 9; c.strokeStyle = ink; c.strokeText(p.sfx, 0, 0); c.fillStyle = '#d4ff3a'; c.fillText(p.sfx, 0, 0);
    c.restore();
  } else {
    const chars = [...p.sfx];
    chars.forEach((chr, i) => { const x = px + pw - 22, y = py + 26 + i * fs * 1.05; c.lineWidth = 4; c.strokeStyle = '#fbf5e8'; c.strokeText(chr, x, y); c.fillStyle = '#d6452b'; c.fillText(chr, x, y); });
    // Stempel
    const sx = px + 16, sy = py + ph - 52;
    c.save(); c.translate(sx + 18, sy + 18); c.rotate(-0.08);
    c.fillStyle = 'rgba(251,245,232,.8)'; c.fillRect(-18, -18, 36, 36); c.strokeStyle = '#d6452b'; c.lineWidth = 2; c.strokeRect(-18, -18, 36, 36);
    c.fillStyle = '#d6452b'; c.font = `22px ${T.font}`; c.fillText(p.kanji, 0, 1); c.restore();
  }
  // Text
  if (!p.text) { c.restore(); return; }
  c.font = bf(Math.round(13 * Z));
  const words = p.text.split(' '), lines = []; let line = '';
  const maxW = pw * 0.6;
  for (const w of words) { const tt = line ? line + ' ' + w : w; if (c.measureText(tt).width > maxW && line) { lines.push(line); line = w; } else line = tt; }
  lines.push(line);
  const tw = Math.max(...lines.map(l => c.measureText(l).width)) + 18, th = lines.length * 17 * Z + 12;
  const bx = px + pw - tw - (pop ? 22 : 34), by = py + ph - th - (pop ? 16 : 12);
  c.fillStyle = pop ? '#fff' : '#fbf5e8'; c.strokeStyle = ink; c.lineWidth = pop ? 3 : 1.2;
  c.fillRect(bx, by, tw, th); c.strokeRect(bx, by, tw, th);
  c.fillStyle = ink; c.textAlign = 'left'; c.textBaseline = 'top';
  lines.forEach((l, i) => c.fillText(l, bx + 9, by + 7 + i * 17 * Z));
  c.restore();
}

/* =====================================================================
   6. TREFFER, FLUG & SLAPSTICK
   ===================================================================== */
let lastBuzz = 0;
function addScore(base, o, label) {
  if (base >= 100 && performance.now() - lastBuzz > 180) { lastBuzz = performance.now(); HMA.haptic('light'); }
  const now = S.t;
  S.combo = (now - S.lastHit < 1.3) ? S.combo + 1 : 1;
  S.lastHit = now;
  const mult = Math.min(S.combo, 5);
  const pts = base * mult;
  S.score += pts;
  popups.push({ x: o.x, y: o.y, z: 30, text: (label ? label + ' ' : '') + '+' + pts, t: 0, big: base >= 100 });
  $('#score').textContent = S.score.toLocaleString('de-DE');
  $('#combo').textContent = mult > 1 ? 'COMBO ×' + mult : '';
  if (mult >= 5) panel('combo');
}
function toOrbit(o, mul = 1, light = false) {
  o.state = 'orbit'; o.t = 0;
  o.ang = Math.atan2(o.y - tor.y, o.x - tor.x);
  o.orbR = clamp(Math.hypot(o.x - tor.x, o.y - tor.y), 10, S.R);
  o.angSpd = -rand(4, 7);
  o.orbDur = rand(0.6, 1.4) * mul;
  o.zT = rand(40, 120) * (light ? 1.6 : 1);
  o.vr = rand(-9, 9); o.light = light;
}
function wreck(o) { o.state = 'wreck'; o.wpts = []; for (let i = 0; i < 7; i++) o.wpts.push([rand(-1, 1), rand(0.1, 0.75)]); }
function debrisBurst(o, col, n, kind = 'plank') {
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(o.y - tor.y, o.x - tor.x) + rand(-0.8, 0.8);
    const sp = rand(80, 260);
    debris.push({ x: o.x, y: o.y, z: rand(5, 20), vx: Math.cos(a) * sp * 0.4 - Math.sin(a) * sp, vy: Math.sin(a) * sp * 0.4 + Math.cos(a) * sp,
      vz: rand(70, 230), rot: rand(0, 6), vr: rand(-12, 12), col, kind, w: kind === 'corn' ? 2 : rand(5, 12), landed: false, t: 0 });
  }
  if (debris.length > 600) debris.splice(0, debris.length - 600);
}
function spawnPeople(o, n) {
  for (let i = 0; i < n; i++) {
    const p = mk('person', o.x + rand(-6, 6), o.y + rand(-4, 4), { ch: HMA.randomChar('pop') });
    toOrbit(p, rand(0.6, 1.1), true);
    S.stats.person = (S.stats.person || 0) + 1;
  }
  if (n > 0) setTimeout(() => S.running && panel('fly'), 900);
}
function hit(o) {
  S.stats[o.type] = (S.stats[o.type] || 0) + 1;
  const base = POINTS[o.type];
  switch (o.type) {
    case 'house':
      if (S.ef >= 4 && Math.random() < 0.45) { toOrbit(o, 1.3); bubbleAt(o, 'Unser Haus macht Urlaub!'); }
      else { wreck(o); debrisBurst(o, o.roof, 5); debrisBurst(o, o.col, 4); }
      spawnPeople(o, o.people); addScore(base, o); FX.crash();
      if (Math.random() < 0.35) sfxAtWorld(pick(['バキッ!', 'ドカーン!', 'ガシャン!']), o);
      break;
    case 'barn': wreck(o); debrisBurst(o, T.barn, 9); addScore(base, o); FX.crash(); if (Math.random() < 0.5) sfxAtWorld('バキバキ!', o); break;
    case 'silo': wreck(o); debrisBurst(o, T.silo, 4); debrisBurst(o, '#f2c14e', 30, 'corn'); addScore(base, o, 'Popcorn-Regen'); FX.crash(); break;
    case 'trailer': toOrbit(o, 1.1); spawnPeople(o, o.people); addScore(base, o); FX.crash(); break;
    case 'car': toOrbit(o, 0.9); addScore(base, o); FX.thump(); break;
    case 'cow': toOrbit(o, 1.0, true); addScore(base, o); FX.moo(); bubbleAt(o, 'MUUUH?!'); panel('cow'); break;
    case 'trampoline': toOrbit(o, 0.7, true); addScore(base, o); FX.boing(); break;
    case 'tree': o.state = 'fallen'; o.fall = Math.sign(Math.cos(tor.h)) || 1; debrisBurst(o, T.tree, 5, 'leaf'); addScore(base, o); break;
  }
}
function land(o) {
  o.z = 0; o.vz = 0;
  for (let k = 0; k < 4; k++) debris.push({ x: o.x + rand(-8, 8), y: o.y + rand(-4, 4), z: 2, vx: rand(-40, 40), vy: rand(-20, 20), vz: rand(20, 60), rot: 0, vr: 0, col: T.dust, kind: 'dust', w: rand(6, 12), landed: false, t: 0 });
  switch (o.type) {
    case 'person':
      o.state = 'dazed'; o.t = 0; FX.thump();
      S.score += POINTS.person; popups.push({ x: o.x, y: o.y, z: 18, text: 'Frisur ruiniert +10', t: 0 });
      $('#score').textContent = S.score.toLocaleString('de-DE');
      break;
    case 'cow': o.state = 'dazed'; o.t = 0; FX.thump(); break;
    case 'trampoline': o.state = 'done'; o.rot = 0; FX.boing(); break;
    case 'car': wreck(o); o.flip = true; FX.crash(); break;
    default: wreck(o); FX.crash();
  }
}
function bubbleAt(o, text) { if (bubbles.length >= 3) bubbles.shift(); bubbles.push({ o, text, t: 0, dur: 2.6 }); }
function sfxText(text, x, y, scale = 1) { sfxs.push({ text, x, y, t: 0, rot: rand(-0.25, 0.25), scale, screen: true }); }
function sfxAtWorld(text, o) { sfxs.push({ text, wx: o.x, wy: o.y, t: 0, rot: rand(-0.3, 0.3), scale: 0.8 }); }

/* =====================================================================
   7. UPDATE
   ===================================================================== */
const MID_LINES = [
  'Chuck: „Leute, das ist kein Wetter mehr, das ist eine Persönlichkeit.“',
  'Alle sitzen im Keller. Nur die Kühe nicht. Die Kühe waren nicht informiert.',
  'Schalte zu Onkel Earl: „Ich hab gesagt, das Trampolin muss festgebunden werden!“',
  'Drei Versicherungsvertreter weinen gleichzeitig auf drei Kanälen.',
  'Chuck: „Ich wiederhole: Bitte filmen Sie das NICHT vom Dach aus.“',
  'Eilmeldung: Der Gartenzwerg von Familie Miller wurde zuletzt über Nebraska gesehen.',
  'Chuck: „Das Klima? Darüber reden wir nach der Werbung. Also nie. Kleiner Scherz.“'
];

function update(dtReal) {
  // Panels laufen in Echtzeit, die Welt in Zeitlupe
  if (S.panel) {
    S.panel.t += dtReal;
    if (S.panel.t >= S.panel.dur) { S.panel = S.panelQ.shift() || null; if (S.panel) { S.panel.t = 0; FX.sting(); } }
  }
  S.slow = ease(S.slow, S.panel ? 0.25 : 1, 6, dtReal);
  const dt = dtReal * S.slow;
  S.t += dt; S.pt += dt;
  const ph = S.timeline[S.idx];
  if (S.pt >= ph.dur) {
    if (S.idx === S.timeline.length - 1 && S.panel) { /* letztes Panel noch zeigen */ }
    else {
      S.idx++; S.pt = 0;
      if (S.idx >= S.timeline.length) { finish(); return; }
      enterPhase(S.timeline[S.idx].n);
    }
  }
  const n = S.timeline[S.idx].n;
  for (const k in VT) V[k] = ease(V[k], VT[k], k === 'funnel' ? 1.6 : k === 'width' ? 0.9 : 1.2, dt);
  if (n === 'rope' && S.pt > S.timeline[S.idx].dur * 0.55) VT.alpha = 0;
  for (let i = 0; i < 3; i++) tint[i] = ease(tint[i], tintT[i], 1.5, dt);
  V.rotA += V.rot * dt * 0.8;
  FX.wind(V.wind);
  if (S.clingAt && S.t > S.clingAt) { S.clingAt = 0; panel('cling'); }

  tor.phase += dt;
  tor.h = tor.h0 + 0.18 * Math.sin(tor.phase * 0.33 + tor.seed) + (n === 'rope' ? -(S.pt * 0.15) : 0);
  const vx = Math.cos(tor.h) * tor.speed, vy = Math.sin(tor.h) * tor.speed;
  tor.x += vx * dt; tor.y += vy * dt;
  const touching = (n === 'tornado' || (n === 'rope' && V.alpha > 0.4));
  if (touching) S.track += tor.speed * dt;
  S.R = (18 + Math.max(S.ef, 0) * 11) * (n === 'rope' ? 0.45 : 1);

  cam.x = ease(cam.x, tor.x + Math.cos(tor.h) * 70, 2, dt);
  cam.y = ease(cam.y, tor.y + Math.sin(tor.h) * 70 - 40, 2, dt);
  cam.shake = touching ? (0.6 + S.ef * 0.5) : n === 'hail' ? 0.4 : 0;

  if (touching) {
    for (const o of objs) {
      if (o.state !== 'ok' || o.type === 'person') continue;
      const dx = o.x - tor.x, dy = o.y - tor.y;
      if (dx * dx + dy * dy < S.R * S.R) hit(o);
    }
    if (S.t > S.nextLine) { caption(pick(MID_LINES)); S.nextLine = S.t + rand(6, 8); }
  }
  if (n === 'hail') {
    const hx = tor.x + Math.cos(tor.h) * 70, hy = tor.y + Math.sin(tor.h) * 70;
    for (const o of objs) if (o.type === 'car' && o.state === 'ok' && !o.dent && Math.hypot(o.x - hx, o.y - hy) < 85) {
      o.dent = true; S.stats.dent = (S.stats.dent || 0) + 1; addScore(POINTS.dent, o, 'Delle'); FX.burst(0.2, 3000, 0.15);
    }
  }
  if ((n === 'storm' || n === 'supercell' || n === 'hail' || n === 'wall' || n === 'tornado') && Math.random() < dt * (n === 'storm' ? 0.7 : 0.4)) lightning();

  // Bedrohliche Lautschrift (Pop)
  if (T.menace && V.menace > 0.1 && Math.random() < dt * 1.2 * V.menace && menace.length < 3) {
    const side = Math.random() < 0.5;
    menace.push({ x: side ? rand(16, W * 0.2) : rand(W * 0.8, W - 16), y: rand(H * 0.18, H * 0.75), t: 0, s: rand(0.8, 1.4) });
  }
  for (const m of menace) m.t += dt; menace = menace.filter(m => m.t < 2.4);

  for (const o of objs) {
    if (o.state === 'orbit') {
      o.t += dt; o.ang += o.angSpd * dt;
      o.x = tor.x + Math.cos(o.ang) * o.orbR; o.y = tor.y + Math.sin(o.ang) * o.orbR * 0.9;
      o.z = ease(o.z, o.zT, 3, dt); o.rot += o.vr * dt;
      if (o.t > o.orbDur) {
        const sp = rand(120, 260) * (o.light ? 1.3 : 1), s = Math.sign(o.angSpd);
        o.vx = -Math.sin(o.ang) * sp * s + Math.cos(o.ang) * 60 + vx;
        o.vy = Math.cos(o.ang) * sp * s + Math.sin(o.ang) * 60 + vy;
        o.vz = rand(40, 150); o.state = 'fly';
      }
    } else if (o.state === 'fly') {
      o.x += o.vx * dt; o.y += o.vy * dt; o.vz -= 300 * dt; o.z += o.vz * dt; o.rot += o.vr * dt;
      o.vx *= 0.995; o.vy *= 0.995;
      if (o.z <= 0 && o.vz < 0) land(o);
    } else if (o.state === 'dazed') {
      o.t += dt;
      if (o.t > 1.5) {
        o.state = o.type === 'person' ? 'run' : 'graze'; o.t = 0;
        bubbleAt(o, o.type === 'person' ? pick(PEOPLE_LINES) : pick(COW_LINES));
        if (o.type === 'cow') FX.moo();
      }
    } else if (o.state === 'run') {
      o.t += dt;
      const a = Math.atan2(o.y - tor.y, o.x - tor.x);
      o.x += Math.cos(a) * 45 * dt; o.y += Math.sin(a) * 45 * dt;
      if (o.t > 8) o.gone = true;
    }
  }
  if (objs.some(o => o.gone)) objs = objs.filter(o => !o.gone);
  for (const d of debris) {
    if (d.landed) continue;
    d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vz -= (d.kind === 'leaf' ? 90 : d.kind === 'dust' ? 40 : 280) * dt; d.z += d.vz * dt; d.rot += d.vr * dt;
    if (d.z <= 0) { d.z = 0; d.landed = true; if (d.kind === 'dust') d.dead = true; }
  }
  if (debris.some(d => d.dead)) debris = debris.filter(d => !d.dead);
  for (const p of popups) p.t += dt; popups = popups.filter(p => p.t < 1.3);
  for (const b of bubbles) b.t += dt; bubbles = bubbles.filter(b => b.t < b.dur && !b.o.gone);
  for (const s of sfxs) s.t += dt; sfxs = sfxs.filter(s => s.t < 1.1);
  for (const b of bolts) b.t += dt; bolts = bolts.filter(b => b.t < 0.35);
  S.flash = Math.max(0, S.flash - dt * 2.5);
  S.speedlines = Math.max(0, S.speedlines - dt * 1.4);
  if (S.combo > 1 && S.t - S.lastHit > 1.3) { S.combo = 0; $('#combo').textContent = ''; }
}

function lightning() {
  const [sx, sy] = proj(tor.x, tor.y);
  const cy = sy - H * 0.4;
  const x0 = sx + rand(-90, 120) * Z;
  const pts = [[x0, cy + 20 * Z]];
  let x = x0, y = cy + 20 * Z;
  const gy = sy + rand(-30, 40) * Z;
  while (y < gy) { y += rand(14, 30) * Z; x += rand(-18, 18) * Z; pts.push([x, Math.min(y, gy)]); }
  bolts.push({ pts, t: 0 });
  S.flash = Math.max(S.flash, 0.55);
  FX.thunder();
  const tree = objs.find(o => o.type === 'tree' && o.state === 'ok' && Math.abs(proj(o.x, o.y)[0] - x) < 30 * Z && Math.abs(proj(o.x, o.y)[1] - gy) < 50 * Z);
  if (tree) { tree.state = 'zapped'; S.stats.zap = (S.stats.zap || 0) + 1; addScore(POINTS.zap, tree, 'Blitz'); sfxAtWorld('ビリッ!', tree); }
}

/* =====================================================================
   8. ZEICHNEN
   ===================================================================== */
function proj(x, y) { return [(x - cam.x) * Z + W / 2, (y - cam.y) * Z * TILT + H * 0.64]; }


/* ---------- Boden-Kacheln: statische Ebene nur einmal zeichnen ---------- */
const TS = 384;                 // Kachelgröße in Bildschirmpunkten
let tiles = new Map();
function clearTiles() { tiles = new Map(); }
function paintGround(c, px, seed) {
  WA.setTilt(TILT);
  WA.groundTexture(c, -20, -20, TS + 40, TS + 40, Z, seed);
  for (const f of fields) {
    const [x0, y0] = px(f.x, f.y), w = f.w * Z, h = f.h * Z * TILT;
    if (x0 > TS + 40 || y0 > TS + 40 || x0 + w < -40 || y0 + h < -40) continue;
    WA.field(c, f, x0, y0, w, h, Z);
  }
  for (const r of roads) { const [ax, ay] = px(r[0], r[1]), [bx, by] = px(r[2], r[3]); WA.road(c, ax, ay, bx, by, Z); }
  for (const s of signs) {
    const [x, y] = px(s.x, s.y); if (x < -150 || x > TS + 150 || y < -60 || y > TS + 60) continue;
    c.font = bf(Math.round(10 * Z)); const w = c.measureText(s.name).width + 12 * Z;
    c.strokeStyle = T.ink; c.lineWidth = 1.4 * Z; c.beginPath(); c.moveTo(x - w / 3, y); c.lineTo(x - w / 3, y - 18 * Z); c.moveTo(x + w / 3, y); c.lineTo(x + w / 3, y - 18 * Z); c.stroke();
    c.fillStyle = T.sign; c.fillRect(x - w / 2, y - 33 * Z, w, 16 * Z); c.lineWidth = 1.2 * Z; c.strokeRect(x - w / 2, y - 33 * Z, w, 16 * Z);
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.7 * Z; c.strokeRect(x - w / 2 + 1.5 * Z, y - 31.5 * Z, w - 3 * Z, 13 * Z);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s.name, x, y - 25 * Z);
  }
}
function getTile(i, j) {
  const k = i + ',' + j;
  let t = tiles.get(k);
  if (t) return t;
  t = document.createElement('canvas'); t.width = t.height = Math.ceil(TS * DPR);
  const g = t.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = T.ground; g.fillRect(0, 0, TS, TS);
  paintGround(g, (x, y) => [x * Z - i * TS, y * Z * TILT - j * TS], i * 7919 + j * 104729 + 17);
  tiles.set(k, t);
  if (tiles.size > 40) tiles.delete(tiles.keys().next().value);
  return t;
}
function drawGroundTiles(c) {
  // Bildschirm -> projizierter Raum: X = sx - W/2 + cam.x*Z
  const ox = W / 2 - cam.x * Z, oy = H * 0.64 - cam.y * Z * TILT, m = 0.3;
  const i0 = Math.floor((-W * m - ox) / TS), i1 = Math.floor((W * (1 + m) - ox) / TS);
  const j0 = Math.floor((-H * m - oy) / TS), j1 = Math.floor((H * (1 + m) - oy) / TS);
  const snap = v => Math.round(v * DPR) / DPR;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) c.drawImage(getTile(i, j), snap(i * TS + ox), snap(j * TS + oy), TS, TS);
}

let vign = null;
function render() {
  const c = ctx, pop = true;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.save();
  const shx = cam.shake && !CALM ? rand(-1, 1) * cam.shake : 0, shy = cam.shake && !CALM ? rand(-1, 1) * cam.shake : 0;
  c.translate(W / 2 + shx, H / 2 + shy);
  if (!CALM) c.rotate(V.dutch);
  c.translate(-W / 2, -H / 2);
  c.fillStyle = T.ground; c.fillRect(-W * 0.3, -H * 0.3, W * 1.6, H * 1.6);

  // Boden (Felder, Straßen, Schilder) als zwischengespeicherte Kacheln
  drawGroundTiles(c);
  for (const d of debris) if (d.landed) drawDebris(c, d);

  const ground = [];
  for (const o of objs) if (o.state !== 'orbit' && o.state !== 'fly') ground.push(o);
  ground.push({ isTor: true, y: tor.y });
  ground.sort((a, b) => a.y - b.y);
  const [tsx, tsy] = proj(tor.x, tor.y);
  for (const o of ground) {
    if (o.isTor) { drawTornado(c, tsx, tsy); continue; }
    const [x, y] = proj(o.x, o.y);
    if (x < -80 || x > W + 80 || y < -80 || y > H + 100) continue;
    drawObj(c, o, x, y, 0);
  }
  for (const o of objs) if (o.state === 'orbit' || o.state === 'fly') {
    const [x, y] = proj(o.x, o.y);
    c.fillStyle = 'rgba(20,18,16,.18)'; c.beginPath(); c.ellipse(x, y, 12 * Z, 4 * Z, 0, 0, 6.283); c.fill();
    drawObj(c, o, x, y - o.z * Z, o.rot);
  }
  for (const d of debris) if (!d.landed) drawDebris(c, d);
  drawSky(c, tsx, tsy);

  // Stimmungsfarbe (Multiplizieren) + Dunkelheit
  if (tint[0] < 254 || tint[1] < 254 || tint[2] < 254) {
    // günstiger als „multiply“: halbtransparente Stimmungsfarbe
    const a = clamp((255 - Math.min(tint[0], tint[1], tint[2])) / 255 * 0.7, 0, 0.22);
    c.fillStyle = `rgba(${Math.round(tint[0] * 0.45)},${Math.round(tint[1] * 0.4)},${Math.round(tint[2] * 0.75)},${a})`; c.fillRect(-W * 0.3, -H * 0.3, W * 1.6, H * 1.6);
  }
  if (V.dark > 0.01) { c.fillStyle = `rgba(40,10,70,${V.dark * 0.32})`; c.fillRect(-W * 0.3, -H * 0.3, W * 1.6, H * 1.6); }
  c.restore();
  // Kino-Vignette
  if (!vign || vign.w !== W || vign.h !== H) { const g = c.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.8); g.addColorStop(0, 'rgba(12,8,24,0)'); g.addColorStop(1, 'rgba(12,8,24,.42)'); vign = { g, w: W, h: H }; }
  c.fillStyle = vign.g; c.fillRect(0, 0, W, H);

  for (const b of bolts) drawBolt(c, b);
  if (S.flash > 0) { c.fillStyle = `rgba(${T.flash},${S.flash * 0.55})`; c.fillRect(0, 0, W, H); }
  for (const m of menace) drawMenace(c, m);
  for (const p of popups) {
    const [x, y] = proj(p.x, p.y);
    const a = 1 - p.t / 1.3, yy = y - p.z * Z - p.t * 50 * Z;
    c.globalAlpha = clamp(a * 1.5, 0, 1);
    c.font = `${(p.big ? 17 : 13) * Z}px ${T.font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = pop ? 5 : 3.5; c.strokeStyle = T.popupStroke; c.strokeText(p.text, x, yy);
    c.fillStyle = p.big ? T.popupFill : (pop ? '#fff' : T.ink); c.fillText(p.text, x, yy);
    c.globalAlpha = 1;
  }
  for (const b of bubbles) drawBubble(c, b);
  for (const s of sfxs) drawSfx(c, s);
  if (S.speedlines > 0 && !CALM) drawSpeedlines(c);
  if (S.panel) drawPanel(c, S.panel);
  if (texture) { c.fillStyle = texture; c.fillRect(0, 0, W, H); }
}

function drawMist(c) {
  const t = S.t;
  c.fillStyle = 'rgba(242,190,178,.42)';
  const bands = [[0.05, 0.22, 0.6], [0.45, 0.48, 0.65], [-0.1, 0.8, 0.55]];
  bands.forEach(([x, y, w], i) => {
    const xx = W * x + Math.sin(t * 0.2 + i) * 20, yy = H * y, ww = W * w, hh = H * 0.035;
    c.beginPath(); c.roundRect ? c.roundRect(xx, yy, ww, hh, hh / 2) : c.rect(xx, yy, ww, hh); c.fill();
  });
}
function drawMenace(c, m) {
  const a = m.t < 0.3 ? m.t / 0.3 : m.t > 2 ? (2.4 - m.t) / 0.4 : 1;
  c.save(); c.globalAlpha = clamp(a, 0, 1);
  c.font = `${32 * Z * m.s}px ${T.font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.translate(m.x + Math.sin(m.t * 18) * 1.5, m.y - m.t * 10); c.rotate(-0.1);
  c.lineWidth = 7; c.strokeStyle = T.ink; c.strokeText('ゴ', 0, 0); c.fillStyle = '#d4ff3a'; c.fillText('ゴ', 0, 0);
  c.restore();
}

function drawDebris(c, d) {
  const [x, y] = proj(d.x, d.y), yy = y - d.z * Z;
  if (x < -20 || x > W + 20 || yy < -20 || yy > H + 20) return;
  if (d.kind === 'dust') { c.fillStyle = d.col; c.globalAlpha = clamp(1 - d.t, 0, 1); c.beginPath(); c.arc(x, yy, d.w * Z * (1 + d.t), 0, 6.283); c.fill(); c.globalAlpha = 1; return; }
  c.save(); c.translate(x, yy); c.rotate(d.rot);
  if (d.kind === 'corn') { c.fillStyle = d.col; c.fillRect(-1.3 * Z, -1.3 * Z, 2.6 * Z, 2.6 * Z); }
  else if (d.kind === 'leaf') { c.fillStyle = d.col; c.beginPath(); c.ellipse(0, 0, 3.2 * Z, 1.6 * Z, 0, 0, 6.283); c.fill(); }
  else { c.fillStyle = d.col; c.strokeStyle = T.ink; c.lineWidth = true ? 1.5 : 0.8; c.fillRect(-d.w / 2 * Z, -1.7 * Z, d.w * Z, 3.4 * Z); c.strokeRect(-d.w / 2 * Z, -1.7 * Z, d.w * Z, 3.4 * Z); }
  c.restore();
}

/* Detaillierte Gebäude und Bäume einmal als Bild rendern, danach nur noch kopieren */
const sprCache = new Map();
const BOX = { house: [-22, -40, 38, 8], barn: [-22, -52, 40, 9], silo: [-9, -46, 34, 10], trailer: [-27, -24, 34, 7], tree: [-12, -30, 24, 9] };
function objSprite(o, s, air) {
  const key = o.type + '|' + (o.col || '') + '|' + (o.roof || '') + '|' + (o.stripe || '') + '|' + o.v + '|' + (o.state === 'zapped' ? 'z' : '') + '|' + (air ? 'a' : 'g') + '|' + s.toFixed(3);
  let sp = sprCache.get(key); if (sp) return sp;
  const b = BOX[o.type], w = (b[2] - b[0]) * s, h = (b[3] - b[1]) * s;
  sp = document.createElement('canvas'); sp.width = Math.ceil(w * DPR); sp.height = Math.ceil(h * DPR); sp.ax = -b[0] * s; sp.ay = -b[1] * s; sp.w = w; sp.h = h;
  const c = sp.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, sp.ax * DPR, sp.ay * DPR); c.lineJoin = 'round'; c.lineCap = 'round';
  WA.shadows(!air);
  switch (o.type) {
    case 'house': WA.house(c, s, o, Z); break;
    case 'barn': WA.barn(c, s, o, Z, T.barn); break;
    case 'silo': WA.silo(c, s, o, Z); break;
    case 'trailer': WA.trailer(c, s, o, Z); break;
    case 'tree': WA.tree(c, s, o, Z, T.tree, o.state === 'zapped'); break;
  }
  WA.shadows(true);
  sprCache.set(key, sp); if (sprCache.size > 300) sprCache.delete(sprCache.keys().next().value);
  return sp;
}
function drawObj(c, o, x, y, rot) {
  if (BOX[o.type] && (o.state === 'ok' || o.state === 'zapped' || o.state === 'fallen' || o.state === 'orbit' || o.state === 'fly')) {
    const s = Z * OBJ * (o.s || 1), sp = objSprite(o, s, !!rot || o.state === 'fallen');
    c.save(); c.translate(x, y);
    if (o.state === 'fallen') c.rotate(1.35 * (o.fall || 1));
    else if (rot) { c.rotate(rot); c.translate(0, 8 * s); }
    c.drawImage(sp, -sp.ax, -sp.ay, sp.w, sp.h);
    c.restore();
    return;
  }
  const s = Z * OBJ * (o.s || 1);
  if (o.type === 'person') {
    const lying = o.state === 'dazed';
    const pose = o.state === 'run' ? 'run' : (o.state === 'orbit' || o.state === 'fly') ? 'fly' : lying ? 'scream' : 'calm';
    if (!rot) { c.fillStyle = 'rgba(20,18,16,.16)'; c.beginPath(); c.ellipse(x, y, 7 * Z, 2.4 * Z, 0, 0, 6.283); c.fill(); }
    HMA.drawFigure(c, { pose, ch: o.ch, style: 'pop', x, y, h: 36 * Z, rot: lying ? -1.45 : rot, t: o.t, expr: lying || pose === 'fly' ? 'scream' : 'shock', lwMul: 0.9 });
    if (lying) stars(c, x + 8 * Z, y - 12 * Z, Z);
    return;
  }
  c.save(); c.translate(x, y);
  if (rot) { c.rotate(rot); c.translate(0, 8 * s); }
  c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = T.ink; c.lineWidth = T.lw * Z;
  switch (o.type) {
    case 'house': o.state === 'wreck' ? drawWreck(c, s, o.col, o.roof, o.wpts, 13) : drawHouse(c, s, o); break;
    case 'barn': o.state === 'wreck' ? drawWreck(c, s, T.barn, T.ink, o.wpts, 17) : drawBarn(c, s); break;
    case 'silo': o.state === 'wreck' ? drawWreck(c, s, T.silo, T.siloTop, o.wpts, 9) : drawSilo(c, s); break;
    case 'trailer': o.state === 'wreck' ? drawWreck(c, s, o.col, o.stripe, o.wpts, 15) : drawTrailer(c, s, o); break;
    case 'car': drawCar(c, s, o); break;
    case 'cow': drawCowSmall(c, s, o); break;
    case 'trampoline': drawTramp(c, s); break;
    case 'tree': drawTree(c, s, o); break;
  }
  c.restore();
}
function shadow(c, w) { c.fillStyle = 'rgba(20,18,16,.16)'; c.beginPath(); c.ellipse(0, 0, w, w * 0.3, 0, 0, 6.283); c.fill(); }
function popShade(c, x, y, w, h) {
  if (false) return;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = 'rgba(18,13,28,.22)'; c.fillRect(x, y, w, h);
  HMA.hatchRect(c, x, y, x + w, y + h, 3 * Z, -0.9, 'rgba(18,13,28,.65)', 1);
  c.restore();
}
function drawHouse(c, s, o) {
  const w = 26 * s, h = 17 * s;
  shadow(c, w * 0.65);
  c.fillStyle = o.col; c.fillRect(-w / 2, -h, w, h);
  popShade(c, w * 0.12, -h, w * 0.38, h);
  c.strokeRect(-w / 2, -h, w, h);
  c.fillStyle = o.roof; c.beginPath(); c.moveTo(-w / 2 - 3 * s, -h); c.lineTo(0, -h - 13 * s); c.lineTo(w / 2 + 3 * s, -h); c.closePath(); c.fill(); c.stroke();
  if (false) { c.beginPath(); for (let k = 1; k < 4; k++) { c.moveTo(-w / 2 + k * 2.5 * s, -h - k * 3 * s); c.lineTo(w / 2 - k * 2.5 * s, -h - k * 3 * s); } c.lineWidth = 0.6; c.stroke(); c.lineWidth = T.lw * Z; }
  c.fillStyle = T.ink; c.fillRect(-3 * s, -9 * s, 6 * s, 9 * s);
  c.fillStyle = T.window; for (const wx of [5, -11]) { c.fillRect(wx * s, -13 * s, 6 * s, 5 * s); c.strokeRect(wx * s, -13 * s, 6 * s, 5 * s); }
}
function drawBarn(c, s) {
  const w = 34 * s, h = 20 * s;
  shadow(c, w * 0.6);
  c.fillStyle = T.barn; c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w / 2, -h); c.lineTo(-w / 3, -h - 9 * s); c.lineTo(0, -h - 14 * s); c.lineTo(w / 3, -h - 9 * s); c.lineTo(w / 2, -h); c.lineTo(w / 2, 0); c.closePath(); c.fill();
  popShade(c, w * 0.15, -h - 14 * s, w * 0.35, h + 14 * s);
  c.stroke();
  c.fillStyle = T.barnTrim; c.fillRect(-7 * s, -14 * s, 14 * s, 14 * s); c.strokeRect(-7 * s, -14 * s, 14 * s, 14 * s);
  c.beginPath(); c.moveTo(-7 * s, -14 * s); c.lineTo(7 * s, 0); c.moveTo(7 * s, -14 * s); c.lineTo(-7 * s, 0); c.stroke();
}
function drawSilo(c, s) {
  const w = 12 * s, h = 36 * s;
  shadow(c, w);
  c.fillStyle = T.silo; c.fillRect(-w / 2, -h, w, h);
  popShade(c, w * 0.1, -h, w * 0.4, h);
  c.strokeRect(-w / 2, -h, w, h);
  c.beginPath(); c.arc(0, -h, w / 2, Math.PI, 0); c.fillStyle = T.siloTop; c.fill(); c.stroke();
  c.strokeStyle = 'rgba(20,18,16,.45)'; c.lineWidth = 0.8;
  for (let y = -h + 6 * s; y < 0; y += 6 * s) { c.beginPath(); c.moveTo(-w / 2, y); c.lineTo(w / 2, y); c.stroke(); }
}
function drawTrailer(c, s, o) {
  const w = 34 * s, h = 12 * s;
  shadow(c, w * 0.55);
  c.fillStyle = o.col; c.fillRect(-w / 2, -h - 3 * s, w, h);
  popShade(c, w * 0.15, -h - 3 * s, w * 0.35, h);
  c.strokeRect(-w / 2, -h - 3 * s, w, h);
  c.fillStyle = o.stripe; c.fillRect(-w / 2, -8 * s, w, 2.5 * s);
  c.fillStyle = T.window; c.fillRect(-12 * s, -12 * s, 6 * s, 4 * s); c.strokeRect(-12 * s, -12 * s, 6 * s, 4 * s);
  c.fillRect(6 * s, -12 * s, 6 * s, 4 * s); c.strokeRect(6 * s, -12 * s, 6 * s, 4 * s);
  c.fillStyle = T.ink; c.beginPath(); c.arc(-8 * s, -2 * s, 2.5 * s, 0, 6.283); c.arc(8 * s, -2 * s, 2.5 * s, 0, 6.283); c.fill();
}
function drawCar(c, s, o) {
  const w = 18 * s, h = 6 * s;
  if (o.state !== 'wreck') shadow(c, w * 0.6);
  if (o.flip) { c.scale(1, -1); c.translate(0, 10 * s); }
  c.fillStyle = o.col; c.beginPath(); c.moveTo(-w / 2, -2 * s); c.lineTo(-w / 2, -h - 2 * s); c.lineTo(-4 * s, -h - 2 * s); c.lineTo(-2 * s, -h - 6 * s); c.lineTo(5 * s, -h - 6 * s); c.lineTo(7 * s, -h - 2 * s); c.lineTo(w / 2, -h - 2 * s); c.lineTo(w / 2, -2 * s); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = T.ink; c.beginPath(); c.arc(-5 * s, -2 * s, 2.2 * s, 0, 6.283); c.arc(5 * s, -2 * s, 2.2 * s, 0, 6.283); c.fill();
  if (o.dent || o.state === 'wreck') { c.lineWidth = 1; c.beginPath(); c.moveTo(-3 * s, -9 * s); c.lineTo(-1 * s, -7 * s); c.lineTo(1 * s, -9.5 * s); c.lineTo(3 * s, -7 * s); c.stroke(); }
}
function drawCowSmall(c, s, o) {
  const lying = o.state === 'dazed';
  if (!o.rot) shadow(c, 9 * s);
  if (lying) { c.rotate(Math.PI / 2 * (o.dir || 1)); c.translate(-6 * s, -2 * s); }
  HMA.drawCow(c, 0, -10 * s, 9 * s, 'pop', 0, null);
  if (lying) stars(c, 0, -22 * s, s);
}
function drawTramp(c, s) {
  shadow(c, 13 * s);
  c.beginPath(); c.moveTo(-9 * s, -5 * s); c.lineTo(-10 * s, 0); c.moveTo(9 * s, -5 * s); c.lineTo(10 * s, 0); c.stroke();
  c.fillStyle = T.tramp; c.beginPath(); c.ellipse(0, -6 * s, 12 * s, 4 * s, 0, 0, 6.283); c.fill();
  c.strokeStyle = T.trampRim; c.lineWidth = 2.5 * Z; c.stroke(); c.strokeStyle = T.ink; c.lineWidth = 1; c.stroke();
}
function drawTree(c, s, o) {
  const zapped = o.state === 'zapped', pop = true;
  if (o.state === 'fallen') c.rotate(1.35 * (o.fall || 1));
  shadow(c, 8 * s);
  c.fillStyle = T.trunk; c.fillRect(-1.8 * s, -10 * s, 3.6 * s, 10 * s); c.strokeRect(-1.8 * s, -10 * s, 3.6 * s, 10 * s);
  c.fillStyle = zapped ? T.ink : T.tree;
  if (pop) {
    c.beginPath(); c.arc(-4 * s, -14 * s, 6 * s, 0, 6.283); c.arc(4 * s, -15 * s, 6 * s, 0, 6.283); c.arc(0, -20 * s, 6.5 * s, 0, 6.283); c.fill();
    c.beginPath(); c.arc(-4 * s, -14 * s, 6 * s, 2.0, 5.2); c.stroke(); c.beginPath(); c.arc(4 * s, -15 * s, 6 * s, 4.2, 7.6); c.stroke(); c.beginPath(); c.arc(0, -20 * s, 6.5 * s, 3.4, 6.0); c.stroke();
    c.save(); c.beginPath(); c.arc(4 * s, -15 * s, 6 * s, 0, 6.283); c.clip(); HMA.hatchRect(c, 0, -22 * s, 10 * s, -8 * s, 2.5 * Z, -0.9, 'rgba(18,13,28,.6)', 0.9); c.restore();
  } else {
    // Kiefer im Holzschnitt-Stil: gestapelte Wolkenkissen
    for (const [dx, dy, r] of [[-4, -13, 5.5], [4, -15, 5], [0, -20, 5.5]]) {
      c.beginPath(); c.ellipse(dx * s, dy * s, r * s * 1.2, r * s * 0.75, 0, 0, 6.283); c.fill(); c.lineWidth = 0.8; c.stroke();
      c.beginPath(); c.arc(dx * s, (dy + 1) * s, r * s * 0.6, Math.PI + 0.4, -0.4); c.stroke();
    }
  }
}
function stars(c, x, y, s) {
  c.fillStyle = true ? '#d4ff3a' : '#d6452b'; c.strokeStyle = T.ink; c.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const a = S.t * 5 + i * 2.1, sx = x + Math.cos(a) * 7 * s, sy = y + Math.sin(a) * 2.5 * s;
    c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 1.2 * s : 3 * s, b = k / 10 * 6.283 - 1.57; c.lineTo(sx + Math.cos(b) * r, sy + Math.sin(b) * r); } c.closePath(); c.fill(); c.stroke();
  }
}
function drawWreck(c, s, col, col2, pts, size) {
  shadow(c, size * s * 0.9);
  c.fillStyle = col; c.beginPath(); c.moveTo(-size * s, 0);
  for (const [px, py] of pts) c.lineTo(px * size * s, -py * size * s);
  c.lineTo(size * s, 0); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = col2 || T.ink; c.lineWidth = (true ? 2.4 : 1.4) * Z;
  for (let i = 0; i < 4; i++) { const [a, b] = pts[i], [d, e] = pts[i + 2]; c.beginPath(); c.moveTo(a * size * s, -b * size * s * 0.6); c.lineTo(d * size * s * 1.2, -e * size * s * 0.3); c.stroke(); }
}

/* Wolkenbällchen als fertige Bilder zwischenspeichern (Schatten und Schraffur sind teuer) */
const puffCache = new Map();
function puffSprite(r, dkKey, col, lw) {
  const k = r + '|' + dkKey; let sp = puffCache.get(k); if (sp) return sp;
  const R = r + lw + 1; sp = document.createElement('canvas'); sp.width = sp.height = Math.ceil(R * 2 * DPR); sp.r = R;
  const c = sp.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0); const x = R, y = R;
  { const g = c.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r); const cc = col.match(/\d+/g).map(Number), lt = `rgb(${cc.map(v => Math.round(v + (255 - v) * 0.45)).join(',')})`; g.addColorStop(0, lt); g.addColorStop(1, col);
    c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fillStyle = g; c.fill(); }
  c.save(); c.beginPath(); c.arc(x, y, r, 0, 6.283); c.clip();
  c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 1.05, 0, 6.283); c.rect(x - r * 2, y - r * 2, r * 4, r * 4);
  c.fillStyle = T.cloudShade; c.fill('evenodd');
  if (r > 22) HMA.hatchRect(c, x, y, x + r, y + r, 4, -0.9, 'rgba(18,13,28,.55)', 1.2);
  c.restore();
  c.beginPath(); c.arc(x, y, r, 0, 6.283); c.strokeStyle = T.ink; c.lineWidth = lw; c.stroke();
  puffCache.set(k, sp); if (puffCache.size > 260) puffCache.delete(puffCache.keys().next().value);
  return sp;
}
function drawSky(c, gx, gy) {
  const pop = true;
  const cx = gx + 20 * Z, cy = gy - H * 0.4;
  // Schatten der Gewitterwolke auf dem Boden (vom Licht links oben nach rechts unten versetzt)
  if (V.grow > 0.3) {
    const sx = gx + 70 * Z, sy = gy + 30 * Z, rr = 230 * Z * V.grow;
    const sg = c.createRadialGradient(sx, sy, rr * 0.2, sx, sy, rr); sg.addColorStop(0, `rgba(30,22,48,${0.28 * V.grow})`); sg.addColorStop(1, 'rgba(30,22,48,0)');
    c.save(); c.translate(sx, sy); c.scale(1, TILT); c.translate(-sx, -sy); c.fillStyle = sg; c.beginPath(); c.arc(sx, sy, rr, 0, 6.283); c.fill(); c.restore();
  }
  // Regen + Hagel
  if (V.rain > 0.02) {
    const x0 = cx + 30 * Z, x1 = cx + 170 * Z;
    c.save();
    c.beginPath(); c.moveTo(x0, cy); c.lineTo(x1, cy); c.lineTo(x1 - 30 * Z, gy + 40 * Z); c.lineTo(x0 - 30 * Z, gy + 40 * Z); c.closePath();
    { const g = c.createLinearGradient(x0 - 30 * Z, 0, x1, 0); g.addColorStop(0, `rgba(${T.rain},0)`); g.addColorStop(0.5, `rgba(${T.rain},${0.22 * V.rain})`); g.addColorStop(1, `rgba(${T.rain},0)`); c.fillStyle = g; }
    c.fill(); c.clip();
    c.beginPath();
    if (pop) {
      c.lineWidth = 2.2;
      const off = (S.t * 420) % (26 * Z);
      for (let x = x0 - 40 * Z; x < x1; x += 11 * Z) {
        const e = Math.sin(clamp((x - x0 + 40 * Z) / (x1 - x0 + 40 * Z), 0, 1) * Math.PI);
        c.beginPath(); c.strokeStyle = `rgba(${T.rain},${0.85 * V.rain * e})`;
        for (let y = cy - 26 * Z + off; y < gy + 40 * Z; y += 26 * Z) { c.moveTo(x, y); c.lineTo(x - 5 * Z, y + 15 * Z); }
        c.stroke();
      }
      c.beginPath();
    } else {
      // Hiroshige-Regen: feine, lange, fast senkrechte Linien
      c.strokeStyle = `rgba(${T.rain},${0.55 * V.rain})`; c.lineWidth = 0.7;
      const off = (S.t * 300) % (60 * Z);
      for (let x = x0 - 60 * Z; x < x1 + 20 * Z; x += 3.2 * Z) { const y = cy - 60 * Z + off + ((x * 7.3) % 40); c.moveTo(x, y); c.lineTo(x - 9 * Z, y + gy - cy + 80 * Z); }
    }
    c.stroke();
    if (V.hail > 0.05) {
      c.fillStyle = '#fff'; c.strokeStyle = T.ink; c.lineWidth = pop ? 1.5 : 0.8;
      for (let i = 0; i < 30; i++) {
        const hx = x0 - 20 * Z + ((i * 73) % 140) * Z, hy = cy + ((S.t * 420 + i * 97) % (gy - cy + 40 * Z));
        c.beginPath(); c.arc(hx - (hy - cy) * 0.18, hy, 2.8 * Z * V.hail, 0, 6.283); c.fill(); c.stroke();
      }
    }
    c.restore();
  }
  // Amboss
  if (V.anvil > 0.02 && V.grow > 0.5) {
    c.globalAlpha = clamp(V.anvil * (V.grow - 0.4), 0, 0.9);
    c.globalAlpha *= 0.55; c.fillStyle = T.anvil;
    c.beginPath(); c.ellipse(cx + 40 * Z, cy - 95 * Z, 230 * Z, 34 * Z, -0.05, 0, 6.283); c.fill();
    if (!pop) { for (let k = 0; k < 4; k++) HMA.curl(c, cx - 120 * Z + k * 80 * Z, cy - 95 * Z, 12 * Z, T.ink, 0.8, k % 2 ? 1 : -1); }
    c.globalAlpha = 1;
  }
  const g = V.grow;
  const dk = clamp(V.dark * 2.4, 0, 1);
  const Lc = hex(T.cloudLight), Dc = hex(T.cloudDark);
  const mixc = (t, k = 1) => rgb(Lc.map((v, i) => lerp(v, Dc[i], clamp(t, 0, 1)) * k));
  // alle Wolkenbällchen sammeln: Turm + rotierende Basis
  const P = [];
  S.tower.forEach(p => { const r = p.r * Z * clamp(g * 1.4 - p.k * 0.15, 0, 1.2); if (r >= 1) P.push({ x: cx + p.dx * Z, y: cy - p.up * Z * clamp(g * 1.3, 0, 1), r, top: true }); });
  S.puffs.forEach(p => { const a = p.a + V.rotA * (0.6 + p.k * 0.5); P.push({ x: cx + Math.cos(a) * p.rad * Z * (0.4 + 0.6 * g), y: cy + Math.sin(a) * p.rad * 0.3 * Z * (0.4 + 0.6 * g) + p.dy * Z, r: p.r * Z * (0.25 + 0.75 * g) }); });
  P.sort((a, b) => a.y - b.y);
  const union = () => { c.beginPath(); for (const p of P) { c.moveTo(p.x + p.r, p.y); c.arc(p.x, p.y, p.r, 0, 6.283); } };
  let minY = 1e9, maxY = -1e9, minX = 1e9, maxX = -1e9;
  for (const p of P) { minY = Math.min(minY, p.y - p.r); maxY = Math.max(maxY, p.y + p.r); minX = Math.min(minX, p.x - p.r); maxX = Math.max(maxX, p.x + p.r); }
  // 1) Außenkontur: dick umranden, dann füllen -> nur der Umriss bleibt
  union(); c.strokeStyle = T.ink; c.lineWidth = 3.2; c.lineJoin = 'round'; c.stroke();
  union(); c.fillStyle = mixc(dk + 0.15); c.fill();
  c.save(); union(); c.clip();
  // 2) jedes Bällchen mit Licht von links oben (Blumenkohl-Volumen)
  for (const p of P) {
    const gr = c.createRadialGradient(p.x - p.r * 0.45, p.y - p.r * 0.5, p.r * 0.1, p.x, p.y, p.r * 1.05);
    gr.addColorStop(0, mixc(dk * 0.35 - 0.25)); gr.addColorStop(0.6, mixc(dk * 0.75)); gr.addColorStop(1, mixc(dk + 0.35));
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fillStyle = gr; c.fill();
    // innere Kante oben links als feine Tuschelinie
    c.beginPath(); c.arc(p.x, p.y, p.r * 0.98, Math.PI * 1.05, Math.PI * 1.7); c.strokeStyle = 'rgba(26,20,38,.55)'; c.lineWidth = 1.1; c.stroke();
  }
  // 3) dunkle, schraffierte Wolkenbasis
  const by0 = cy + 4 * Z;
  const bg = c.createLinearGradient(0, by0, 0, maxY); bg.addColorStop(0, 'rgba(30,22,48,0)'); bg.addColorStop(1, `rgba(30,22,48,${0.3 + dk * 0.25})`);
  c.fillStyle = bg; c.fillRect(minX, by0, maxX - minX, maxY - by0);
  HMA.hatchRect(c, minX, by0 + 8 * Z, maxX, maxY, 3.4, -0.85, `rgba(26,20,38,${0.2 + dk * 0.2})`, 0.8);
  HMA.hatchRect(c, cx + 20 * Z, maxY - 22 * Z, maxX, maxY, 3.4, 0.85, `rgba(26,20,38,${0.12 + dk * 0.15})`, 0.7);
  // 4) Rotationsbänder (Mesozyklon)
  if (V.rot > 0.2) {
    c.strokeStyle = `rgba(255,255,255,${0.35 * clamp(V.rot, 0, 1)})`; c.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { const a = V.rotA * 1.2 + i * 0.7; c.beginPath(); c.ellipse(cx, cy + 6 * Z, (70 + i * 12) * Z, (16 + i * 3) * Z, 0, a, a + 0.7); c.stroke(); }
  }
  c.restore();
  // 5) Wallcloud: abgesenkter, zerfranster Block mit senkrechten Streifen
  if (V.wall > 0.02) {
    const wy = cy + 30 * Z * V.wall, rw = 60 * Z * V.wall, rh = 16 * Z * V.wall;
    const wall = () => { c.beginPath(); c.moveTo(gx - rw, wy - rh * 0.6);
      for (let i = 0; i <= 28; i++) { const t = i / 28, x = gx - rw + t * rw * 2; c.lineTo(x, wy + rh * (0.55 + 0.12 * Math.sin(i * 1.9 + S.t * 1.5) + 0.25 * Math.sin(t * 3.14))); }
      c.lineTo(gx + rw, wy - rh * 0.6); c.quadraticCurveTo(gx, wy - rh * 1.3, gx - rw, wy - rh * 0.6); c.closePath(); };
    wall(); const wg = c.createLinearGradient(0, wy - rh, 0, wy + rh); wg.addColorStop(0, mixc(dk * 0.6)); wg.addColorStop(1, mixc(dk + 0.35, 0.9)); c.fillStyle = wg; c.fill();
    c.save(); wall(); c.clip(); c.strokeStyle = 'rgba(26,20,38,.22)'; c.lineWidth = 0.7;
    c.beginPath(); for (let x = gx - rw; x < gx + rw; x += 7 * Z) { c.moveTo(x, wy - rh); c.lineTo(x + Math.sin(x) * 2, wy + rh); } c.stroke();
    HMA.hatchRect(c, gx, wy - rh, gx + rw, wy + rh, 2.6, -0.85, 'rgba(26,20,38,.35)', 0.8); c.restore();
    wall(); c.strokeStyle = 'rgba(26,20,38,.7)'; c.lineWidth = 1.4; c.stroke();
  }
}

function drawTornado(c, gx, gy) {
  if (V.funnel < 0.02 || V.alpha < 0.02) return;
  const cy = gy - H * 0.4;
  const ef = Math.max(S.ef, 0);
  const topX = gx + V.tilt * 110 * Z, topY = cy + 30 * Z * Math.max(V.wall, 0.3);
  const wb = (10 + ef * 7) * Z * V.width, wt = (52 + ef * 16) * Z * lerp(1, 0.45, V.tilt);
  const len = V.funnel, by = topY + (gy - topY) * len, N = 36, Lp = [], Rp = [];
  for (let i = 0; i <= N; i++) {
    const f = i / N, y = topY + (by - topY) * f;
    // zerfranste Ränder: Rauschen in der Breite
    const rag = 1 + 0.06 * Math.sin(f * 37 + S.t * 9) + 0.04 * Math.sin(f * 83 - S.t * 13);
    const w = lerp(wt, wb * (len < 0.95 ? 0.5 : 1), Math.pow(f, 0.55)) * rag;
    const x = lerp(topX, gx, f) + Math.sin(f * 7 - S.t * 4) * 3.5 * Z * f + V.tilt * Math.sin(f * 3.14) * 40 * Z;
    Lp.push([x - w / 2, y]); Rp.push([x + w / 2, y]);
  }
  c.save(); c.globalAlpha = clamp(V.alpha, 0, 1);
  const shape = () => { c.beginPath(); c.moveTo(Lp[0][0], Lp[0][1]); for (const p of Lp) c.lineTo(p[0], p[1]); for (let i = N; i >= 0; i--) c.lineTo(Rp[i][0], Rp[i][1]); c.closePath(); };
  // Kondensationsrüssel: zylindrisch beleuchtet (links hell, rechts dunkel)
  { const m = N >> 1, g = c.createLinearGradient(Lp[m][0], 0, Rp[m][0], 0);
    g.addColorStop(0, '#cbc1d6'); g.addColorStop(0.3, '#a598b8'); g.addColorStop(0.7, '#5e5274'); g.addColorStop(1, '#2e2640'); c.fillStyle = g; }
  shape(); c.fill();
  c.save(); shape(); c.clip();
  // Streifen (Striations): viele feine, gebogene Querlinien, die sich drehen
  for (let k = 0; k < 46; k++) {
    const f = ((k / 46) + S.t * 0.22) % 1, i = Math.min(N - 1, Math.floor(f * N)), fr = f * N - i;
    const lx = lerp(Lp[i][0], Lp[i + 1][0], fr), rx = lerp(Rp[i][0], Rp[i + 1][0], fr), y = lerp(Lp[i][1], Lp[i + 1][1], fr), w = rx - lx;
    const ph = (S.t * 1.6 + k * 0.41) % 1;
    c.strokeStyle = k % 3 ? 'rgba(26,20,38,.35)' : 'rgba(255,255,255,.45)'; c.lineWidth = k % 3 ? 0.8 : 1.1;
    c.beginPath(); c.moveTo(lx + w * ph * 0.5, y); c.quadraticCurveTo(lx + w * (ph * 0.5 + 0.25), y + w * 0.1, lx + w * Math.min(ph * 0.5 + 0.55, 1), y - 1); c.stroke();
  }
  // Schattenseite schraffiert
  c.beginPath(); for (let i = 0; i <= N; i++) { const mx = (Lp[i][0] + Rp[i][0]) / 2 + (Rp[i][0] - Lp[i][0]) * 0.15; i ? c.lineTo(mx, Lp[i][1]) : c.moveTo(mx, Lp[i][1]); }
  for (let i = N; i >= 0; i--) c.lineTo(Rp[i][0] + 20, Rp[i][1]); c.closePath(); c.save(); c.clip();
  HMA.hatchRect(c, Math.min(...Lp.map(p => p[0])), topY, Math.max(...Rp.map(p => p[0])) + 10, by, 3, -0.8, 'rgba(26,20,38,.4)', 0.9);
  c.restore();
  c.restore();
  shape(); c.strokeStyle = T.ink; c.lineWidth = 2.6; c.lineJoin = 'round'; c.stroke();
  // Pop-Akzent: pinkes Streiflicht an der Lichtkante
  c.beginPath(); for (let i = 2; i < N - 2; i++) { const p = Lp[i]; i === 2 ? c.moveTo(p[0] + 2.5, p[1]) : c.lineTo(p[0] + 2.5, p[1]); }
  c.strokeStyle = 'rgba(255,46,136,.75)'; c.lineWidth = 1.8; c.stroke();
  // Trümmer- und Staubwolke am Boden
  if (len > 0.95) {
    const R = wb * 2.1 + 12 * Z, lumps = [];
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + S.t * 0.8, rr = R * (0.5 + 0.3 * Math.sin(i * 1.7 + S.t * 2)); lumps.push([gx + Math.cos(a) * rr, gy - 6 * Z + Math.sin(a) * rr * 0.32 - Math.abs(Math.cos(a)) * 4 * Z, (7 + (i % 4) * 2.5) * Z * (0.6 + ef * 0.12)]); }
    const du = () => { c.beginPath(); for (const [x, y, r] of lumps) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.283); } };
    c.globalAlpha *= 0.85;
    du(); c.strokeStyle = T.ink; c.lineWidth = 1.6; c.stroke();
    du(); c.fillStyle = '#b8a283'; c.fill();
    c.save(); du(); c.clip();
    for (const [x, y, r] of lumps) { const gr = c.createRadialGradient(x - r * 0.4, y - r * 0.5, 0, x, y, r); gr.addColorStop(0, '#e6d8bf'); gr.addColorStop(1, '#957b5a'); c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fillStyle = gr; c.fill(); }
    HMA.hatchRect(c, gx, gy - R * 0.2, gx + R * 1.3, gy + R, 2.6, -0.85, 'rgba(26,20,38,.25)', 0.7);
    c.restore();
    for (let i = 0; i < 40; i++) {
      const a = i * 2.39996 - S.t * (4 + ef * 0.5), r = wb * (0.9 + (i % 5) * 0.5) + 6 * Z;
      const px = gx + Math.cos(a) * r, py = gy - 8 * Z + Math.sin(a) * r * 0.35 - (i % 7) * 5 * Z;
      c.save(); c.translate(px, py); c.rotate(a * 3); c.fillStyle = i % 4 ? T.ink : '#8a5a3a';
      c.fillRect(-1.5 * Z, -0.8 * Z, (2.5 + (i % 3)) * Z, (1.2 + (i % 2)) * Z); c.restore();
    }
  }
  c.restore();
}
function drawBolt(c, b) {
  const a = 1 - b.t / 0.35, pop = true;
  c.lineJoin = 'miter';
  c.beginPath(); b.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
  if (pop) { c.strokeStyle = `rgba(18,13,28,${a})`; c.lineWidth = 8; c.stroke(); c.globalAlpha = a; c.strokeStyle = T.bolt; c.lineWidth = 4; c.stroke(); c.globalAlpha = 1; }
  else { c.globalAlpha = a; c.strokeStyle = T.bolt; c.lineWidth = 1.6; c.stroke(); c.globalAlpha = 1; }
}
function drawBubble(c, b) {
  const o = b.o, [x, y0] = proj(o.x, o.y), y = y0 - (o.z || 0) * Z - 40 * Z;
  const a = b.t < 0.15 ? b.t / 0.15 : b.t > b.dur - 0.3 ? (b.dur - b.t) / 0.3 : 1;
  c.globalAlpha = clamp(a, 0, 1);
  c.font = bf(Math.round(12 * Z));
  const words = b.text.split(' '), lines = []; let line = '';
  for (const w of words) { const tt = line ? line + ' ' + w : w; if (c.measureText(tt).width > 150 * Z && line) { lines.push(line); line = w; } else line = tt; }
  lines.push(line);
  const tw = Math.max(...lines.map(l => c.measureText(l).width)) + 16 * Z, th = lines.length * 15 * Z + 10 * Z;
  const bx = clamp(x - tw / 2, 6, W - tw - 6), by = clamp(y - th, 70, H - th - 110);
  c.fillStyle = true ? '#fff' : '#fbf5e8'; c.strokeStyle = T.ink; c.lineWidth = T.bubbleLW;
  c.beginPath(); c.roundRect ? c.roundRect(bx, by, tw, th, true ? 4 : 12 * Z) : c.rect(bx, by, tw, th); c.fill(); c.stroke();
  const tx = clamp(x, bx + 12, bx + tw - 12);
  c.beginPath(); c.moveTo(tx - 6 * Z, by + th - 1); c.lineTo(tx, by + th + 10 * Z); c.lineTo(tx + 6 * Z, by + th - 1); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(tx - 6 * Z, by + th); c.lineTo(tx, by + th + 10 * Z); c.lineTo(tx + 6 * Z, by + th); c.stroke();
  c.fillStyle = T.ink; c.textAlign = 'center'; c.textBaseline = 'top';
  lines.forEach((l, i) => c.fillText(l, bx + tw / 2, by + 6 * Z + i * 15 * Z));
  c.globalAlpha = 1;
}
function drawSfx(c, s) {
  let x = s.x, y = s.y;
  if (!s.screen) { [x, y] = proj(s.wx, s.wy); y -= 44 * Z; }
  const k = s.t < 0.12 ? s.t / 0.12 : 1, a = s.t > 0.8 ? (1.1 - s.t) / 0.3 : 1;
  c.save(); c.translate(x, y); c.rotate(s.rot); c.scale(k * s.scale, k * s.scale); c.globalAlpha = clamp(a, 0, 1);
  c.font = `${34 * Z}px ${T.font}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineJoin = 'round'; c.lineWidth = true ? 10 : 5; c.strokeStyle = T.sfxStroke; c.strokeText(s.text, 0, 0);
  c.fillStyle = s.screen ? T.sfxFill : (true ? '#fff' : T.ink); c.fillText(s.text, 0, 0);
  c.restore();
}
function drawSpeedlines(c) {
  const a = S.speedlines, pop = true;
  c.save(); c.globalAlpha = clamp(a, 0, 1);
  const cx = W / 2, cy = H * 0.45;
  c.fillStyle = pop ? T.ink : '#d6452b';
  const n = pop ? 70 : 40;
  for (let i = 0; i < n; i++) {
    const ang = i / n * 6.283 + Math.sin(i * 12.9) * 0.03;
    const r0 = Math.min(W, H) * (0.32 + ((i * 37) % 10) / 40), r1 = Math.max(W, H);
    const w = pop ? 0.012 + ((i * 7) % 5) / 400 : 0.003;
    c.beginPath(); c.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    c.lineTo(cx + Math.cos(ang - w) * r1, cy + Math.sin(ang - w) * r1); c.lineTo(cx + Math.cos(ang + w) * r1, cy + Math.sin(ang + w) * r1); c.closePath(); c.fill();
  }
  c.restore();
}

/* =====================================================================
   9. ABLAUF
   ===================================================================== */
let last = 0, raf = 0;
function loop(ts) {
  if (!S.running) return;
  const dt = Math.min((ts - last) / 1000 || 0, 0.05) * (S.fast ? 3 : 1) * TEST_SPEED;
  last = ts;
  update(dt);
  if (S.running) { if (PROF) { const t0 = performance.now(); render(); (window.__rt = window.__rt || []).push(performance.now() - t0); } else render(); }
  raf = requestAnimationFrame(loop);
}

function start() {
  FX.init();
  
  const e = env(sel.u, sel.v);
  const o = decide(e);
  Object.assign(S, { running: true, t: 0, idx: 0, pt: 0, kind: o.kind, ef: o.ef, env: e, outcome: o, score: 0, combo: 0, lastHit: -9,
    stats: {}, track: 0, flash: 0, speedlines: 0, caption: '', nextLine: 0, fast: false, panel: null, panelQ: [], seen: {}, slow: 1, clingAt: 0 });
  S.timeline = makeTimeline(o);
  tor.x = 0; tor.y = 0; tor.h0 = rand(-0.75, -0.4); tor.h = tor.h0; tor.seed = rand(0, 6); tor.phase = 0;
  tor.speed = 55 + Math.max(o.ef, 1) * 6;
  cam.x = tor.x; cam.y = tor.y - 40;
  S.puffs = Array.from({ length: 28 }, () => ({ a: rand(0, 6.283), rad: rand(15, 175), dy: rand(-12, 16), r: rand(22, 46), k: Math.random() }));
  S.tower = Array.from({ length: 14 }, (_, i) => ({ dx: rand(-60, 75) * (1 - i / 20), up: 18 + i * 10, r: rand(22, 36) - i * 0.8, k: i * 0.3 }));
  Object.assign(V, { grow: 0.05, dark: 0, rot: 0, rotA: 0, funnel: 0, width: 1, alpha: 1, tilt: 0, rain: 0, hail: 0, wall: 0, wind: 0, anvil: 0, dutch: 0, menace: 0 });
  tint = [255, 255, 255]; tintT = [255, 255, 255];
  genWorld(); clearTiles();
  $('#setup').classList.add('hidden'); $('#result').classList.add('hidden'); $('#sim').classList.remove('hidden');
  $('#score').textContent = '0'; $('#combo').textContent = '';
  const efEl = $('#ef'); efEl.textContent = 'EF–'; efEl.classList.remove('hot');
  $('#fast').classList.remove('on');
  resize();
  enterPhase(S.timeline[0].n);
  last = performance.now();
  cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  window.scrollTo(0, 0);
}

const FACTS = [
  'Pro Grad Erwärmung kann Luft rund 7 % mehr Wasserdampf aufnehmen. Und Wasserdampf ist der Treibstoff jedes Gewitters.',
  'Ob der Klimawandel mehr Tornados bringt, ist wissenschaftlich noch offen: Hitze und Feuchte nehmen zu, die Windscherung könnte eher abnehmen. Ehrliche Antwort: Wir wissen es noch nicht sicher.',
  'In den USA verlagert sich die Tornado-Aktivität seit Jahrzehnten von den Great Plains nach Osten, Richtung Mississippi-Tal.',
  'Tornados kommen zunehmend gebündelt: weniger Tornado-Tage, dafür an diesen Tagen mehr Tornados auf einmal.',
  'Auch in Deutschland werden jedes Jahr Dutzende Tornados bestätigt. Die meisten sind schwach, aber nicht alle.',
  'Der Golf von Mexiko wird wärmer. Wärmeres Wasser schickt mehr Feuchte über das Land, mehr Futter für Unwetter.',
  'Hagel richtet in den USA jedes Jahr Milliardenschäden an, oft mehr als Tornados selbst.'
];
const TIPS = [
  'Für echte Warnungen die WarnWetter-App vom DWD (Deutscher Wetterdienst) oder NINA installieren. Kostet nix, bringt Minuten.',
  'Bei Tornado-Warnung: unterstes Stockwerk, innerster Raum, weg von Fenstern. Nicht filmen. Wirklich nicht.',
  'Weniger fossile Energie heißt weniger Wärme in Luft und Meer und damit weniger Treibstoff für Extremwetter. Ökostrom und Bahn sind langweilig, aber das Gegenteil von einem Tornado.',
  'Bäume pflanzen hält keinen Tornado auf, kühlt aber Städte bei Hitze und bindet CO₂. Und es macht gute Laune.',
  'Trampolin festbinden. Gilt auch ohne Klimakrise.'
];
const TITLES = ['EF0 – Gartenmöbel-Umverteiler', 'EF1 – Dachdecker-Konjunkturprogramm', 'EF2 – Chuck verschüttet seinen Kaffee',
  'EF3 – Chuck Barometer ist sprachlos', 'EF4 – Versicherungen in Schockstarre', 'EF5 – Legendär. Leider.'];

function drawPortrait(kind) {
  const cv = $('#rPortrait'), c = cv.getContext('2d');
  const d = Math.min(devicePixelRatio || 1, 2.5), w = cv.clientWidth || 110, h = cv.clientHeight || 150;
  cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0);
  const pop = true;
  c.fillStyle = pop ? (kind === 'tornado' ? '#ff2e88' : '#25e0ff') : (kind === 'tornado' ? '#f3c9c4' : '#efe0b5');
  c.fillRect(0, 0, w, h);
  if (pop) { for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; c.beginPath(); c.moveTo(w / 2, h * 0.4); c.lineTo(w / 2 + Math.cos(a) * w, h * 0.4 + Math.sin(a) * w); c.lineTo(w / 2 + Math.cos(a + 0.1) * w, h * 0.4 + Math.sin(a + 0.1) * w); c.closePath(); c.fillStyle = i % 2 ? 'rgba(255,255,255,.3)' : 'rgba(18,13,28,.1)'; c.fill(); } }
  else { c.fillStyle = 'rgba(242,184,176,.6)'; c.fillRect(0, h * 0.25, w * 0.8, h * 0.06); HMA.curl(c, w * 0.8, h * 0.15, 10, T.ink, 1); }
  HMA.drawFigure(c, { pose: pop ? 'pose' : (kind === 'tornado' ? 'point' : 'calm'), ch: HMA.CHUCK['pop'], style: 'pop', x: w * 0.5, y: h * 1.72, h: h * 1.5, expr: pop ? 'smug' : 'calm' });
}

function finish() {
  S.running = false; FX.wind(0); HMA.haptic('medium');
  const e = S.env, o = S.outcome, st = S.stats;
  const best = store.get('hma.tornado.best', 0);
  const isBest = S.score > best;
  if (isBest) store.set('hma.tornado.best', S.score);
  let title, sub, sfx = 'ドーン';
  switch (o.kind) {
    case 'tornado': title = TITLES[o.ef]; sub = `Bahnlänge ${(S.track * 0.01).toFixed(1).replace('.', ',')} km. Alle saßen dank Warn-App rechtzeitig im Keller, nur die Frisuren hat's erwischt.`; break;
    case 'supercell': title = 'Superzelle ohne Rüssel'; sub = o.fail ? 'Die Zutaten waren gut, trotzdem hat\'s nicht gereicht. Manchmal will die Atmosphäre einfach nicht. Echte Meteorologen hassen diesen Trick.' : 'Hagel ja, Tornado nein. Unten drehte sich nicht genug, oder die Wolkenbasis war zu hoch.'; sfx = 'バラバラ'; break;
    case 'pulse': title = 'Gewitter ohne Drehung'; sub = 'Viel Regen, viel Blitz, keine Rotation. Ohne Windscherung fällt das Gewitter in sich zusammen.'; sfx = 'ザーザー'; break;
    case 'cap': title = 'Der Deckel hält'; sub = 'Eine warme Schicht in der Höhe hat alles unten gehalten. Kein Auslöser, kein Gewitter.'; sfx = 'シーン'; break;
    default: title = 'Schäfchenwolken'; sub = 'Zu trocken oder zu stabil. Die Atmosphäre hatte heute einfach keine Lust.'; sfx = 'シーン';
  }
  $('#rTitle').textContent = title; $('#rSub').textContent = sub; $('#rSfx').textContent = sfx;
  $('#rScore').textContent = S.score.toLocaleString('de-DE');
  $('#rBest').textContent = isBest && S.score > 0 ? 'Neuer Rekord!' : 'Rekord ' + Math.max(best, S.score).toLocaleString('de-DE');
  $('#rBest').classList.toggle('new', isBest && S.score > 0);
  const rows = [['Häuser', st.house], ['Scheunen', st.barn], ['Silos', st.silo], ['Wohnwagen', st.trailer], ['Autos', st.car],
    ['Fliegende Kühe', st.cow], ['Trampoline', st.trampoline], ['Bäume', st.tree], ['Hageldellen', st.dent], ['Blitztreffer', st.zap],
    ['Ruinierte Frisuren', st.person]].filter(r => r[1]);
  rows.push(['Verletzte', '0']);
  $('#rStats').innerHTML = rows.map(([k, v]) => `<li><span>${k}</span><b>${v}</b></li>`).join('');
  const miss = [];
  if (o.kind !== 'tornado') {
    if (e.cape < 1000) miss.push('Zu wenig Labilität (CAPE): unten nicht schwül genug oder oben nicht kalt genug.');
    if (e.init < 0.35) miss.push('Kein Auslöser: Weit weg von der Trockenlinie hält der Deckel. Setz den Startpunkt knapp östlich davon.');
    if (e.shear < 15) miss.push('Zu wenig Windscherung: Ohne Jetstream dreht sich nichts.');
    if (e.lcl > 1300) miss.push('Wolkenbasis zu hoch: Unten ist die Luft zu trocken, der Wirbel erreicht den Boden nicht.');
  }
  $('#rWhy').innerHTML = miss.length ? '<h4>Was gefehlt hat</h4><ul>' + miss.map(m => `<li>${m}</li>`).join('') + '</ul>' : '';
  $('#rFact').textContent = pick(FACTS);
  $('#rTip').textContent = pick(TIPS);
  $('#result').classList.remove('hidden'); $('#sheet').scrollTop = 0;
  drawPortrait(o.kind);
}

function backToSetup() {
  S.running = false; cancelAnimationFrame(raf); FX.wind(0);
  $('#result').classList.add('hidden'); $('#sim').classList.add('hidden'); $('#setup').classList.remove('hidden');
  sizeMap(); updateReadout();
}

$('#go').addEventListener('click', () => { HMA.haptic('medium'); start(); });
$('#again').addEventListener('click', start);
$('#tweak').addEventListener('click', backToSetup);
$('#fast').addEventListener('click', () => { S.fast = !S.fast; $('#fast').classList.toggle('on', S.fast); });
const muteBtn = $('#mute');
muteBtn.classList.toggle('off', FX.muted);
muteBtn.addEventListener('click', () => { FX.init(); FX.setMuted(!FX.muted); muteBtn.classList.toggle('off', FX.muted); });
document.addEventListener('visibilitychange', () => { if (document.hidden) FX.wind(0); });
window.addEventListener('resize', () => { if (S.running) resize(); else { sizeMap(); drawMap(); } });
HMA.onStyle(() => {  if (S.running) { texture = HMA.pattern(ctx, 'pop'); } else { drawMap(); if (!$('#result').classList.contains('hidden')) drawPortrait(S.kind); } });

sizeMap(); updateReadout();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!S.running) drawMap(); });
if (QS.get('autostart')) setTimeout(start, 300);
function applyPreset(pr) {
  for (const [id, key] of [['#s-td', 'td'], ['#s-t', 't'], ['#s-c', 'cold'], ['#s-s', 'shear']]) { P[key] = pr[key]; const el = $(id); el.value = pr[key]; el.dispatchEvent(new Event('input')); }
  if (pr.u !== undefined) { sel.u = pr.u; sel.v = pr.v; setHint('Rezept geladen. Startpunkt gesetzt, du kannst ihn auf der Karte noch verschieben.'); }
  updateReadout();
}
$('#quit').addEventListener('click', () => { HMA.haptic('light'); backToSetup(); });
window.__tc = { S, V, env, P, sel, panel, applyPreset };
})();
