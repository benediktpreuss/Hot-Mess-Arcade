/* Tornado Creator – Hot Mess Arcade
 * Vereinfachtes, aber echtes Rezept: Feuchte + Labilität (CAPE) + Windscherung + Auslöser + tiefe Wolkenbasis.
 * Alles Erfundene ist erfunden. Die Zutaten nicht.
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
const INK = '#141210', PAPER = '#f3ecdf', HOT = '#e8351e', ACID = '#ffd23f', CARD = '#fffaf0';
const FONT = '"Dela Gothic One","Hiragino Sans","Hiragino Kaku Gothic ProN",Impact,sans-serif';
const QS = new URLSearchParams(location.search);
const TEST_SPEED = +QS.get('speed') || 1;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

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
  if (u < ud) { td -= 7 + (ud - u) * 45; t += 1.5; }       // westlich der Trockenlinie: Wüstenluft
  if (mtn) { t -= 9; td -= 6; }
  td = Math.min(td, t - 0.5);
  const t500 = -p.cold - (0.55 - v) * 5;
  const shear = p.shear * (0.55 + 0.75 * (1 - v));          // Jetstream liegt im Norden
  const lcl = Math.max(0, 125 * (t - td));                  // Faustformel Wolkenbasis
  const tp500 = -3 + 1.3 * (td - 18) + 0.35 * (t - 30);     // grob: Temperatur eines gehobenen Luftpakets
  const li = t500 - tp500;                                  // Lifted Index
  const cape = li < 0 ? Math.min(6000, 200 * Math.pow(-li, 1.15)) : 0;
  const srh = 8 * shear + 0.1 * shear * shear;              // Helizität (Drehbereitschaft), grob aus der Scherung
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
const MAP_TOWNS = [['Pancake Flats', 0.6, 0.27], ['Silo Springs', 0.37, 0.4], ['Trailer Ridge', 0.31, 0.66],
  ['Grill Junction', 0.4, 0.75], ['Okay Falls', 0.97, 0.43]];

function sizeMap() {
  MDPR = Math.min(window.devicePixelRatio || 1, 2.5);
  MW = mapC.parentElement.clientWidth - 0;
  MH = Math.round(clamp(MW * 0.95, 260, 520));
  mapC.width = Math.round(MW * MDPR); mapC.height = Math.round(MH * MDPR);
  mapC.style.height = MH + 'px';
  mctx.setTransform(MDPR, 0, 0, MDPR, 0, 0);
}
const mx = u => u * MW, my = v => v * MH;

function arrow(c, pts, w, col, label, lx, ly) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  const path = () => { c.beginPath(); c.moveTo(mx(pts[0][0]), my(pts[0][1]));
    if (pts.length === 3) c.quadraticCurveTo(mx(pts[1][0]), my(pts[1][1]), mx(pts[2][0]), my(pts[2][1]));
    else for (let i = 1; i < pts.length; i++) c.lineTo(mx(pts[i][0]), my(pts[i][1])); };
  c.strokeStyle = INK; c.lineWidth = w + 5; path(); c.stroke();
  c.strokeStyle = col; c.lineWidth = w; path(); c.stroke();
  const a = pts[pts.length - 1], b = pts[pts.length - 2];
  const ang = Math.atan2(my(a[1]) - my(b[1]), mx(a[0]) - mx(b[0]));
  const hx = mx(a[0]), hy = my(a[1]), s = w * 1.3 + 8;
  c.beginPath(); c.moveTo(hx + Math.cos(ang) * s, hy + Math.sin(ang) * s);
  c.lineTo(hx + Math.cos(ang + 2.3) * s, hy + Math.sin(ang + 2.3) * s);
  c.lineTo(hx + Math.cos(ang - 2.3) * s, hy + Math.sin(ang - 2.3) * s); c.closePath();
  c.fillStyle = col; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
  if (label) tag(c, label, mx(lx), my(ly), col);
}
function tag(c, text, x, y, col) {
  c.font = '800 11px -apple-system,BlinkMacSystemFont,sans-serif';
  const w = c.measureText(text).width + 10;
  c.fillStyle = col || CARD; c.strokeStyle = INK; c.lineWidth = 2;
  c.fillRect(x - w / 2, y - 9, w, 18); c.strokeRect(x - w / 2, y - 9, w, 18);
  c.fillStyle = (col && col !== CARD && col !== ACID) ? '#fff' : INK;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 0.5);
}

function drawMap() {
  const c = mctx;
  c.clearRect(0, 0, MW, MH);
  c.fillStyle = '#efe4c9'; c.fillRect(0, 0, MW, MH);
  // Halbton-Ebene
  c.fillStyle = 'rgba(20,18,16,.10)';
  for (let y = 4; y < MH; y += 7) for (let x = (y % 14 ? 3 : 6); x < MW; x += 7) { c.beginPath(); c.arc(x, y, 0.9, 0, 6.29); c.fill(); }
  // Risikokarte
  if (showRisk) {
    const nx = 26, ny = 24;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = (i + 0.5) / nx, v = (j + 0.5) / ny;
      if (isGulf(u, v)) continue;
      const e = env(u, v);
      if (e.init < 0.35 || e.cape < 250) continue;
      const a = clamp(e.stp / 5, 0, 1) * 0.75;
      if (a < 0.03) continue;
      c.fillStyle = `rgba(232,53,30,${a})`;
      c.fillRect(mx(i / nx), my(j / ny), MW / nx + 0.5, MH / ny + 0.5);
    }
  }
  // Golf
  c.beginPath(); c.moveTo(0, MH);
  for (let u = 0; u <= 1.0001; u += 0.02) c.lineTo(mx(u), my(Math.min(coastV(u), 1)));
  c.lineTo(MW, MH); c.closePath();
  c.fillStyle = '#3c78db'; c.fill();
  c.save(); c.clip();
  c.fillStyle = 'rgba(255,255,255,.28)';
  for (let y = 2; y < MH; y += 6) for (let x = (y % 12 ? 2 : 5); x < MW; x += 6) { c.beginPath(); c.arc(x, y, 1.1, 0, 6.29); c.fill(); }
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5;
  for (let k = 0; k < 6; k++) { const yy = my(0.86 + k * 0.025); c.beginPath(); for (let x = 0; x < MW; x += 10) c.lineTo(x, yy + Math.sin(x * 0.08 + k) * 2); c.stroke(); }
  c.restore();
  c.beginPath(); for (let u = 0; u <= 1.0001; u += 0.02) { const y = my(Math.min(coastV(u), 1)); u === 0 ? c.moveTo(mx(u), y) : c.lineTo(mx(u), y); }
  c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
  // Rockies
  for (let v = 0.04; v < 0.98; v += 0.085) for (let u = 0.0; u < 0.16; u += 0.045) {
    const ox = ((v * 100) % 2) * 0.02, x = mx(u + ox), y = my(v), s = MW * 0.045;
    c.beginPath(); c.moveTo(x - s * 0.7, y + s * 0.5); c.lineTo(x, y - s * 0.6); c.lineTo(x + s * 0.7, y + s * 0.5); c.closePath();
    c.fillStyle = '#8f8a83'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.moveTo(x - s * 0.22, y - s * 0.22); c.lineTo(x, y - s * 0.6); c.lineTo(x + s * 0.22, y - s * 0.22); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.stroke();
  }
  // Trockenlinie
  const ud = drylineU(P);
  c.setLineDash([7, 6]); c.strokeStyle = '#8a5a2b'; c.lineWidth = 3.5;
  c.beginPath();
  for (let v = 0.12; v <= Math.min(coastV(ud), 1) - 0.02; v += 0.02) { const x = mx(ud + Math.sin(v * 14) * 0.012); v <= 0.121 ? c.moveTo(x, my(v)) : c.lineTo(x, my(v)); }
  c.stroke(); c.setLineDash([]);
  // Strömungspfeile
  const wMoist = 3 + (P.td - 8) / 16 * 9;
  arrow(c, [[0.64, 0.9], [0.6, 0.7], [0.53, 0.45]], wMoist, '#1fa392');
  arrow(c, [[0.86, 0.88], [0.84, 0.68], [0.76, 0.5]], wMoist * 0.8, '#1fa392', 'feuchtwarm', 0.86, 0.72);
  arrow(c, [[0.09, 0.57], [0.17, 0.55], [ud - 0.02, 0.57]], 4, '#c58b4e', 'trocken', 0.16, 0.63);
  arrow(c, [[0.06, 0.2], [0.17, 0.17], [0.3, 0.26]], 3 + (P.cold - 4) / 18 * 8, '#7fb2e6', 'Höhenkälte', 0.2, 0.31);
  const wJet = 2 + P.shear / 35 * 11;
  arrow(c, [[0.03, 0.11], [0.3, 0.02], [0.55, 0.1], [0.78, 0.15], [0.97, 0.07]], wJet, HOT, 'Jetstream', 0.55, 0.035);
  // Sonne
  const sx = mx(0.9), sy = my(0.3), sr = 9 + (P.t - 18) * 0.55;
  c.strokeStyle = INK; c.lineWidth = 2.5;
  for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; c.beginPath(); c.moveTo(sx + Math.cos(a) * (sr + 3), sy + Math.sin(a) * (sr + 3)); c.lineTo(sx + Math.cos(a) * (sr + 7 + (P.t - 18) * 0.4), sy + Math.sin(a) * (sr + 7 + (P.t - 18) * 0.4)); c.stroke(); }
  c.beginPath(); c.arc(sx, sy, sr, 0, 6.283); c.fillStyle = ACID; c.fill(); c.stroke();
  // Orte
  for (const [n, u, v] of MAP_TOWNS) {
    c.beginPath(); c.arc(mx(u), my(v), 3.5, 0, 6.283); c.fillStyle = INK; c.fill();
    c.font = '700 10px -apple-system,sans-serif'; c.textBaseline = 'middle'; c.fillStyle = INK;
    const right = u > 0.8; c.textAlign = right ? 'right' : 'left';
    c.fillText(n, mx(u) + (right ? -6 : 6), my(v));
  }
  // Beschriftungen
  tag(c, 'Rockies', mx(0.085), my(0.03) + 12);
  tag(c, 'Trockenlinie', mx(ud), my(0.82) - 2, '#8a5a2b');
  tag(c, 'Great Plains', mx(0.5), my(0.19));
  tag(c, 'Golf von Mexiko', mx(0.66), my(0.94), '#3c78db');
  // Startpunkt
  const px = mx(sel.u), py = my(sel.v);
  c.strokeStyle = INK; c.lineWidth = 3;
  for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, r1 = 15, r2 = k % 2 ? 22 : 28; c.beginPath(); c.moveTo(px + Math.cos(a) * r1, py + Math.sin(a) * r1); c.lineTo(px + Math.cos(a) * r2, py + Math.sin(a) * r2); c.stroke(); }
  c.beginPath(); c.arc(px, py, 10, 0, 6.283); c.fillStyle = HOT; c.fill(); c.stroke();
  c.beginPath(); c.arc(px, py, 3.5, 0, 6.283); c.fillStyle = '#fff'; c.fill();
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
  const chips = [
    ['Feuchte', e.td >= 15], ['Labilität', e.cape >= 1000], ['Drehung', e.shear >= 15],
    ['Auslöser', e.init >= 0.35], ['Tiefe Basis', e.lcl <= 1300]
  ];
  $('#chips').innerHTML = chips.map(([n, ok]) => `<span class="chip ${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'} ${n}</span>`).join('');
  $('#v-stp').textContent = e.stp.toFixed(1);
  $('#stpbar').style.width = clamp(e.stp / 8 * 100, 0, 100) + '%';
  $('#prog').textContent = forecast(e);
  drawMap();
}

function setHint(text, warn) {
  const h = $('#maphint'); h.textContent = text; h.classList.toggle('warn', !!warn);
}

mapC.addEventListener('click', ev => {
  const r = mapC.getBoundingClientRect();
  const u = clamp((ev.clientX - r.left) / r.width, 0, 1), v = clamp((ev.clientY - r.top) / r.height, 0, 1);
  if (isGulf(u, v)) { setHint('Wasser! Hier gibt es höchstens Wasserhosen, und die Fische haben schon genug Stress. Tipp aufs Land.', true); return; }
  sel = { u, v };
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
   3. SOUND (Web Audio, alles synthetisch)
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
  tone(type, f0, f1, dur, vol) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, t = c.currentTime;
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
  setMuted(m) { this.muted = m; store.set('hma.muted', m); if (this.ctx) this.wind(0); }
};

/* =====================================================================
   4. SIMULATION – WELT
   ===================================================================== */
const cvs = $('#world'), ctx = cvs.getContext('2d');
let W = 0, H = 0, DPR = 1, Z = 1;
const TILT = 0.62;
let halftone = null;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  W = innerWidth; H = innerHeight;
  cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
  cvs.style.width = W + 'px'; cvs.style.height = H + 'px';
  Z = clamp(W / 400, 0.85, 1.6);
  const p = document.createElement('canvas'); p.width = p.height = 6;
  const pc = p.getContext('2d'); pc.fillStyle = 'rgba(20,18,16,.10)'; pc.beginPath(); pc.arc(3, 3, 1, 0, 6.29); pc.fill();
  halftone = ctx.createPattern(p, 'repeat');
}

const TOWN_NAMES = ['Pancake Flats', 'Silo Springs', 'Trailer Ridge', 'Meh City', 'Grill Junction', 'Okay Falls', 'Windy Bottom',
  'Dusty Elbow', 'Neu-Kuhburg', 'Tumbleweed Creek', 'Big Hat', 'Bisonbach', 'Hupfeldorf', 'Sweet Nothing', 'Lower Muddle', 'Barbecue Bend'];
const PEOPLE_LINES = ['Meine Frisur!!', 'Ich hatte gerade gesaugt!', 'Wer hat das Haus bestellt?', 'Erderwärmung? Gibt\'s doch gar nicht!',
  'Ich war nur kurz Milch holen!', 'Mein Trampolin! Es war SO jung!', 'Ich ruf meinen Anwalt an!', 'Nie wieder Grillen im Mai!',
  'Mamaaa?!', 'Ich spür meine Föhnwelle nicht mehr!', 'Das zahlt die Versicherung nie!', 'Wieso klingelt die Warn-App erst JETZT?!',
  'Ich wollte doch nur ins Bett!', 'Mein Vorgarten ist jetzt woanders!', 'Wer hat den Wind so laut gestellt?'];
const COW_LINES = ['MUUUH?!', 'Ich bin eine Kuh, kein Flugzeug!', 'Muh. Nie wieder Weide.', 'Wo ist mein Gras hin?'];
const HOUSE_COLS = ['#f2c14e', '#8ecae6', '#f28482', '#cdb4db', '#a7c957', '#ffffff', '#f4a261'];
const ROOF_COLS = ['#6b4f3a', '#3d405b', '#9b2226', '#555b6e'];
const SHIRTS = ['#e63946', '#457b9d', '#2a9d8f', '#f4a261', '#8338ec', '#ffbe0b', '#ffffff'];
const CAR_COLS = ['#e63946', '#1d3557', '#ffbe0b', '#2a9d8f', '#f1faee', '#6c757d'];
const POINTS = { house: 100, barn: 150, silo: 200, trailer: 60, car: 40, cow: 50, trampoline: 30, tree: 15, person: 10, dent: 40, zap: 25 };

let objs = [], debris = [], fields = [], roads = [], signs = [], popups = [], bubbles = [], sfxs = [], bolts = [];
const tor = { x: 0, y: 0, h: -0.6, h0: -0.6, speed: 60, phase: 0 };
const cam = { x: 0, y: 0, shake: 0 };
const S = { running: false, t: 0, idx: 0, pt: 0, timeline: [], kind: '', ef: -1, env: null, score: 0, combo: 0, lastHit: -9,
  stats: {}, track: 0, fast: false, flash: 0, speedlines: 0, puffs: [], tower: [], caption: '', nextLine: 0, R: 20, outcome: null };
const V = { grow: 0, dark: 0, rot: 0, rotA: 0, funnel: 0, width: 1, alpha: 1, tilt: 0, rain: 0, hail: 0, wall: 0, green: 0, wind: 0, anvil: 0 };
const VT = { ...V };

function mk(type, x, y, extra) {
  const o = { type, x, y, state: 'ok', z: 0, vx: 0, vy: 0, vz: 0, rot: 0, vr: 0, t: 0, ...extra };
  objs.push(o); return o;
}

function genWorld() {
  objs = []; debris = []; fields = []; roads = []; signs = []; popups = []; bubbles = []; sfxs = []; bolts = [];
  const h = tor.h0;
  const L = tor.speed * (S.timeline.reduce((a, p) => a + p.dur, 0) + 6);
  const fx = Math.cos(h), fy = Math.sin(h), px = -Math.sin(h), py = Math.cos(h);
  const at = (d, lat) => [fx * d + px * lat, fy * d + py * lat];
  const names = [...TOWN_NAMES].sort(() => Math.random() - 0.5);
  // Felder überall
  for (let d = -500; d < L + 600; d += 110) for (let lat = -700; lat <= 700; lat += rand(120, 200)) {
    const [x, y] = at(d + rand(-40, 40), lat);
    fields.push({ x, y, w: rand(90, 190), h: rand(70, 150), col: pick(['#dccf98', '#c4cf8c', '#d4b98e', '#cbd9a3', '#e3d6a6']), dir: Math.random() < 0.5 ? 0 : 1 });
  }
  // Highway parallel zur Zugbahn
  const hl = rand(140, 220) * (Math.random() < 0.5 ? -1 : 1);
  { const a = at(-800, hl), b = at(L + 800, hl); roads.push([a[0], a[1], b[0], b[1]]); }
  for (let d = -300; d < L + 400; d += rand(200, 340)) {
    const [x, y] = at(d, hl + rand(-6, 6));
    mk('car', x + rand(-20, 20), y, { col: pick(CAR_COLS) });
  }
  // Siedlungen
  let d = 380;
  while (d < L + 300) {
    const lat = (Math.random() * 2 - 1) * Math.abs(Math.random() * 2 - 1) * 320;
    const [cx, cy] = at(d, lat);
    const r = Math.random();
    if (r < 0.36) town(cx, cy, names.pop() || 'Nirgendwo');
    else if (r < 0.66) farm(cx, cy);
    else if (r < 0.82) trailerPark(cx, cy, names.pop() || 'Mobile Acres');
    else pasture(cx, cy);
    d += rand(230, 360);
  }
  // Einzelne Bäume
  for (let k = 0; k < L / 14; k++) { const [x, y] = at(rand(-400, L + 400), rand(-650, 650)); mk('tree', x, y, { s: rand(0.8, 1.3) }); }
  // Startbereich: ein paar Kühe zum Aufwärmen
  for (let k = 0; k < 4; k++) { const [x, y] = at(rand(150, 400), rand(-120, 120)); mk('cow', x, y, { dir: Math.random() < 0.5 ? -1 : 1 }); }
}
function town(cx, cy, name) {
  const rows = randi(2, 3), cols = randi(3, 5), sp = 48;
  roads.push([cx - 700, cy + 6, cx + 700, cy + 6]);
  roads.push([cx + rand(-30, 30), cy - 400, cx + rand(-30, 30), cy + 400]);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const x = cx + (j - (cols - 1) / 2) * sp + rand(-6, 6), y = cy + (i - (rows - 1) / 2) * sp * 0.95 + (i >= rows / 2 ? 24 : -24) + rand(-4, 4);
    mk('house', x, y, { col: pick(HOUSE_COLS), roof: pick(ROOF_COLS), people: randi(1, 3) });
    if (Math.random() < 0.35) mk('trampoline', x + rand(12, 20), y - rand(8, 14), {});
    if (Math.random() < 0.45) mk('car', x - rand(14, 20), y + 6, { col: pick(CAR_COLS) });
    if (Math.random() < 0.3) mk('tree', x + rand(-22, 22), y - 18, { s: rand(0.8, 1.1) });
  }
  signs.push({ x: cx - (cols / 2) * sp - 30, y: cy + 14, name });
}
function farm(cx, cy) {
  mk('barn', cx, cy, {}); mk('silo', cx + 34, cy - 6, {}); if (Math.random() < 0.6) mk('silo', cx + 52, cy - 4, {});
  mk('house', cx - 42, cy + 8, { col: pick(HOUSE_COLS), roof: pick(ROOF_COLS), people: randi(1, 3) });
  fields.push({ x: cx - 80, y: cy + 25, w: 200, h: 120, col: '#c4d68a', dir: 1, fence: true });
  for (let k = 0, n = randi(4, 8); k < n; k++) mk('cow', cx - 70 + rand(0, 180), cy + 40 + rand(0, 90), { dir: Math.random() < 0.5 ? -1 : 1 });
  if (Math.random() < 0.5) mk('car', cx - 20, cy + 20, { col: pick(CAR_COLS) });
}
function trailerPark(cx, cy, name) {
  roads.push([cx - 140, cy, cx + 140, cy]);
  const n = randi(6, 11);
  for (let k = 0; k < n; k++) {
    const row = k % 2, x = cx - 110 + Math.floor(k / 2) * 46 + rand(-4, 4), y = cy + (row ? 22 : -22);
    mk('trailer', x, y, { col: pick(['#fdfcdc', '#e0fbfc', '#ffd6a5', '#caffbf', '#fff']), stripe: pick(['#3d405b', '#e07a5f', '#81b29a']), people: randi(0, 2) });
    if (Math.random() < 0.3) mk('trampoline', x + 12, y + (row ? 18 : -18), {});
  }
  signs.push({ x: cx - 150, y: cy + 12, name });
}
function pasture(cx, cy) {
  fields.push({ x: cx - 110, y: cy - 60, w: 230, h: 140, col: '#bfd38a', dir: 0, fence: true });
  for (let k = 0, n = randi(5, 10); k < n; k++) mk('cow', cx - 90 + rand(0, 200), cy - 40 + rand(0, 110), { dir: Math.random() < 0.5 ? -1 : 1 });
  if (Math.random() < 0.6) mk('barn', cx + 140, cy - 20, {});
}

/* ---------- Zeitleiste je Ergebnis ---------- */
function makeTimeline(o) {
  const life = o.kind === 'tornado' ? 14 + o.ef * 7 + rand(0, 4) : 0;
  switch (o.kind) {
    case 'blue': return [{ n: 'cumulus', dur: 6 }, { n: 'clear', dur: 2 }];
    case 'cap': return [{ n: 'cumulus', dur: 5 }, { n: 'collapse', dur: 3.5 }, { n: 'clear', dur: 1.5 }];
    case 'pulse': return [{ n: 'cumulus', dur: 4 }, { n: 'storm', dur: 10 }, { n: 'clear', dur: 3 }];
    case 'supercell': return [{ n: 'cumulus', dur: 4 }, { n: 'supercell', dur: 6 }, { n: 'hail', dur: 8 }, { n: 'clear', dur: 3 }];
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
  Object.assign(VT, { rot: 0, funnel: 0, rain: 0, hail: 0, wall: 0, green: 0, width: 1, tilt: 0, alpha: 1 });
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
      Object.assign(VT, { grow: 0.85, dark: 0.24, rain: 1, wind: 0.1, anvil: 1 });
      caption('Gewitter! Es blitzt und schüttet, aber ohne Windscherung dreht sich nichts. Onkel Earls Grillgut säuft ab.');
      break;
    case 'supercell':
      Object.assign(VT, { grow: 1, dark: 0.3, rot: 1, rain: 0.8, green: 0.5, wind: 0.13, anvil: 1 });
      caption('Die Wolke dreht sich! Das ist eine Superzelle: ein Gewitter mit rotierendem Aufwind, dem Mesozyklon.');
      break;
    case 'hail':
      Object.assign(VT, { grow: 1, dark: 0.34, rot: 0.7, rain: 1, hail: 1, green: 0.7, wind: 0.16, anvil: 1 });
      caption('Hagel wie Golfbälle! Autos kriegen Dellen. Unten dreht sich aber nicht genug für einen Tornado.');
      break;
    case 'wall':
      Object.assign(VT, { grow: 1, dark: 0.36, rot: 1.4, rain: 0.9, wall: 1, funnel: 0.35, green: 0.6, wind: 0.18, anvil: 1 });
      caption('Unter der Wolke senkt sich eine Wallcloud ab. Die Sirenen heulen. Alle ab in den Keller. Chuck lockert die Krawatte.');
      break;
    case 'tornado':
      Object.assign(VT, { grow: 1, dark: 0.38 + ef * 0.02, rot: 2, rain: 0.8, wall: 1, funnel: 1, green: 0.4, wind: 0.32 + ef * 0.06, anvil: 1, width: 1 });
      caption(`BODENKONTAKT! Tornado der Stärke EF${ef} – auf der EF-Skala von 0 (Äste knicken) bis 5 (Häuser weg).`);
      S.speedlines = 0.9; S.flash = 0.8;
      sfxText(ef >= 3 ? 'ズドーン!' : 'ドン!', W / 2, H * 0.36, 1.4);
      FX.crash(); FX.thump();
      S.nextLine = S.t + 6;
      break;
    case 'rope':
      Object.assign(VT, { grow: 0.9, dark: 0.25, rot: 1, rain: 0.4, wall: 0.5, funnel: 1, width: 0.22, tilt: 1, green: 0.2, wind: 0.12, anvil: 1 });
      caption('Der Tornado wird dünn wie ein Spaghetto … dreht sich ein letztes Mal … und tschüss.');
      break;
    case 'clear':
      Object.assign(VT, { grow: 0.3, dark: 0, rain: 0, wall: 0, funnel: 0, alpha: 0, wind: 0.02, anvil: 0.3 });
      if (S.kind === 'blue') caption('Ein paar Schäfchenwolken. Zu trocken oder zu stabil. Die Kühe sind enttäuscht, du auch.');
      break;
  }
  if (n === 'clear' && S.kind === 'tornado') VT.alpha = 0;
}

/* =====================================================================
   5. TREFFER, FLUG & SLAPSTICK
   ===================================================================== */
function addScore(base, o, label) {
  const now = S.t;
  S.combo = (now - S.lastHit < 1.3) ? S.combo + 1 : 1;
  S.lastHit = now;
  const mult = Math.min(S.combo, 5);
  const pts = base * mult;
  S.score += pts;
  popups.push({ x: o.x, y: o.y, z: 30, text: (label ? label + ' ' : '') + '+' + pts, t: 0, big: base >= 100 });
  $('#score').textContent = S.score.toLocaleString('de-DE');
  $('#combo').textContent = mult > 1 ? 'COMBO ×' + mult : '';
}
function toOrbit(o, mul = 1, light = false) {
  o.state = 'orbit'; o.t = 0;
  o.ang = Math.atan2(o.y - tor.y, o.x - tor.x);
  o.orbR = clamp(Math.hypot(o.x - tor.x, o.y - tor.y), 10, S.R);
  o.angSpd = -rand(4, 7);                       // gegen den Uhrzeigersinn, wie auf der Nordhalbkugel
  o.orbDur = rand(0.6, 1.4) * mul;
  o.zT = rand(40, 120) * (light ? 1.6 : 1);
  o.vr = rand(-9, 9); o.light = light;
}
function wreck(o) {
  o.state = 'wreck';
  o.wpts = []; for (let i = 0; i < 7; i++) o.wpts.push([rand(-1, 1), rand(0.1, 0.75)]);
}
function debrisBurst(o, col, n, kind = 'plank') {
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(o.y - tor.y, o.x - tor.x) + rand(-0.8, 0.8);
    const sp = rand(80, 260);
    debris.push({ x: o.x, y: o.y, z: rand(5, 20), vx: Math.cos(a) * sp * 0.4 - Math.sin(a) * sp, vy: Math.sin(a) * sp * 0.4 + Math.cos(a) * sp,
      vz: rand(70, 230), rot: rand(0, 6), vr: rand(-12, 12), col, kind, w: kind === 'corn' ? 2 : rand(4, 10), landed: false, t: 0 });
  }
  if (debris.length > 650) debris.splice(0, debris.length - 650);
}
function spawnPeople(o, n) {
  for (let i = 0; i < n; i++) {
    const p = mk('person', o.x + rand(-6, 6), o.y + rand(-4, 4), { shirt: pick(SHIRTS), hair: randi(0, 2) });
    toOrbit(p, rand(0.6, 1.1), true);
    S.stats.person = (S.stats.person || 0) + 1;
  }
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
    case 'barn': wreck(o); debrisBurst(o, '#b23a2a', 9); addScore(base, o); FX.crash(); if (Math.random() < 0.5) sfxAtWorld('バキバキ!', o); break;
    case 'silo': wreck(o); debrisBurst(o, '#9aa6b2', 4); debrisBurst(o, '#f2c14e', 30, 'corn'); addScore(base, o, 'Popcorn-Regen'); FX.crash(); break;
    case 'trailer': toOrbit(o, 1.1); spawnPeople(o, o.people); addScore(base, o); FX.crash(); break;
    case 'car': toOrbit(o, 0.9); addScore(base, o); FX.thump(); break;
    case 'cow': toOrbit(o, 1.0, true); addScore(base, o); FX.moo(); bubbleAt(o, 'MUUUH?!'); break;
    case 'trampoline': toOrbit(o, 0.7, true); addScore(base, o); FX.boing(); break;
    case 'tree': o.state = 'fallen'; o.fall = Math.sign(Math.cos(tor.h)) || 1; debrisBurst(o, '#3c7a45', 5, 'leaf'); addScore(base, o); break;
  }
}
function land(o) {
  o.z = 0; o.vz = 0;
  for (let k = 0; k < 4; k++) debris.push({ x: o.x + rand(-8, 8), y: o.y + rand(-4, 4), z: 2, vx: rand(-40, 40), vy: rand(-20, 20), vz: rand(20, 60), rot: 0, vr: 0, col: 'rgba(150,120,80,.6)', kind: 'dust', w: rand(6, 12), landed: false, t: 0 });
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
function bubbleAt(o, text) {
  if (bubbles.length >= 3) bubbles.shift();
  bubbles.push({ o, text, t: 0, dur: 2.6 });
}
function sfxText(text, x, y, scale = 1) { sfxs.push({ text, x, y, t: 0, rot: rand(-0.25, 0.25), scale, screen: true }); }
function sfxAtWorld(text, o) { sfxs.push({ text, wx: o.x, wy: o.y, t: 0, rot: rand(-0.3, 0.3), scale: 0.8 }); }

/* =====================================================================
   6. UPDATE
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

function update(dt) {
  S.t += dt; S.pt += dt;
  const ph = S.timeline[S.idx];
  if (S.pt >= ph.dur) {
    S.idx++; S.pt = 0;
    if (S.idx >= S.timeline.length) { finish(); return; }
    enterPhase(S.timeline[S.idx].n);
  }
  const n = S.timeline[S.idx].n;
  // weich zu den Zielwerten blenden
  for (const k in VT) V[k] = ease(V[k], VT[k], k === 'funnel' ? 1.6 : k === 'width' ? 0.9 : 1.2, dt);
  if (n === 'rope' && S.pt > S.timeline[S.idx].dur * 0.55) VT.alpha = 0;
  V.rotA += V.rot * dt * 0.8;
  FX.wind(V.wind);

  // Sturm zieht
  tor.phase += dt;
  tor.h = tor.h0 + 0.18 * Math.sin(tor.phase * 0.33 + tor.seed) + (n === 'rope' ? -(S.pt * 0.15) : 0);
  const vx = Math.cos(tor.h) * tor.speed, vy = Math.sin(tor.h) * tor.speed;
  tor.x += vx * dt; tor.y += vy * dt;
  const touching = (n === 'tornado' || (n === 'rope' && V.alpha > 0.4));
  if (touching) S.track += tor.speed * dt;
  S.R = (16 + Math.max(S.ef, 0) * 10) * (n === 'rope' ? 0.45 : 1);

  // Kamera
  cam.x = ease(cam.x, tor.x + Math.cos(tor.h) * 70, 2, dt);
  cam.y = ease(cam.y, tor.y + Math.sin(tor.h) * 70 - 40, 2, dt);
  cam.shake = touching ? (0.6 + S.ef * 0.5) : n === 'hail' ? 0.4 : 0;

  // Treffer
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
    for (const o of objs) if (o.type === 'car' && o.state === 'ok' && !o.dent && Math.hypot(o.x - hx, o.y - hy) < 80) {
      o.dent = true; S.stats.dent = (S.stats.dent || 0) + 1; addScore(POINTS.dent, o, 'Delle'); FX.burst(0.2, 3000, 0.15);
    }
  }
  // Blitze
  if ((n === 'storm' || n === 'supercell' || n === 'hail' || n === 'wall' || n === 'tornado') && Math.random() < dt * (n === 'storm' ? 0.7 : 0.4)) lightning();

  // Objekte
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

  // Trümmer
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
  // Blitz trifft vielleicht einen Baum
  const tree = objs.find(o => o.type === 'tree' && o.state === 'ok' && Math.abs(proj(o.x, o.y)[0] - x) < 30 * Z && Math.abs(proj(o.x, o.y)[1] - gy) < 50 * Z);
  if (tree) { tree.state = 'zapped'; S.stats.zap = (S.stats.zap || 0) + 1; addScore(POINTS.zap, tree, 'Blitz'); sfxAtWorld('ビリッ!', tree); }
}

/* =====================================================================
   7. ZEICHNEN
   ===================================================================== */
function proj(x, y) { return [(x - cam.x) * Z + W / 2, (y - cam.y) * Z * TILT + H * 0.64]; }

function render() {
  const c = ctx;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const shx = cam.shake ? rand(-1, 1) * cam.shake : 0, shy = cam.shake ? rand(-1, 1) * cam.shake : 0;
  c.save(); c.translate(shx, shy);
  c.fillStyle = '#e9dfc6'; c.fillRect(-10, -10, W + 20, H + 20);

  // Felder
  for (const f of fields) {
    const [x0, y0] = proj(f.x, f.y), w = f.w * Z, h = f.h * Z * TILT;
    if (x0 > W + 10 || y0 > H + 10 || x0 + w < -10 || y0 + h < -10) continue;
    c.fillStyle = f.col; c.fillRect(x0, y0, w, h);
    c.strokeStyle = 'rgba(20,18,16,.18)'; c.lineWidth = 1;
    c.beginPath();
    if (f.dir) for (let x = x0 + 5; x < x0 + w; x += 7 * Z) { c.moveTo(x, y0); c.lineTo(x, y0 + h); }
    else for (let y = y0 + 4; y < y0 + h; y += 5 * Z) { c.moveTo(x0, y); c.lineTo(x0 + w, y); }
    c.stroke();
    if (f.fence) { c.strokeStyle = INK; c.lineWidth = 1.5; c.setLineDash([4, 3]); c.strokeRect(x0, y0, w, h); c.setLineDash([]); }
  }
  // Straßen
  for (const r of roads) {
    const [ax, ay] = proj(r[0], r[1]), [bx, by] = proj(r[2], r[3]);
    c.lineCap = 'butt';
    c.strokeStyle = INK; c.lineWidth = 9 * Z; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    c.strokeStyle = '#8f897d'; c.lineWidth = 6.5 * Z; c.stroke();
    c.strokeStyle = ACID; c.lineWidth = 1.2 * Z; c.setLineDash([8 * Z, 8 * Z]); c.stroke(); c.setLineDash([]);
  }
  // Ortsschilder
  for (const s of signs) {
    const [x, y] = proj(s.x, s.y); if (x < -150 || x > W + 150 || y < -40 || y > H + 40) continue;
    c.font = `800 ${11 * Z}px -apple-system,sans-serif`; const w = c.measureText(s.name).width + 10 * Z;
    c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 18 * Z); c.stroke();
    c.fillStyle = '#2f7d4a'; c.fillRect(x - w / 2, y - 32 * Z, w, 15 * Z); c.strokeRect(x - w / 2, y - 32 * Z, w, 15 * Z);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s.name, x, y - 24.5 * Z);
  }
  // gelandete Trümmer
  for (const d of debris) if (d.landed) drawDebris(c, d);

  // Bodenobjekte + Tornado, nach y sortiert
  const ground = [];
  for (const o of objs) if (o.state !== 'orbit' && o.state !== 'fly') ground.push(o);
  ground.push({ isTor: true, y: tor.y });
  ground.sort((a, b) => a.y - b.y);
  const [tsx, tsy] = proj(tor.x, tor.y);
  for (const o of ground) {
    if (o.isTor) { drawTornado(c, tsx, tsy); continue; }
    const [x, y] = proj(o.x, o.y);
    if (x < -60 || x > W + 60 || y < -60 || y > H + 80) continue;
    drawObj(c, o, x, y, 0);
  }
  // Fliegendes (Schatten, dann Objekt)
  for (const o of objs) if (o.state === 'orbit' || o.state === 'fly') {
    const [x, y] = proj(o.x, o.y);
    c.fillStyle = 'rgba(20,18,16,.18)'; c.beginPath(); c.ellipse(x, y, 10 * Z, 3.5 * Z, 0, 0, 6.283); c.fill();
    drawObj(c, o, x, y - o.z * Z, o.rot);
  }
  for (const d of debris) if (!d.landed) drawDebris(c, d);

  // Wolke, Regen, Blitze
  drawSky(c, tsx, tsy);

  // Stimmung: Dunkelheit + grünlicher Himmel
  if (V.dark > 0.01) { c.fillStyle = `rgba(22,24,38,${V.dark})`; c.fillRect(-10, -10, W + 20, H + 20); }
  if (V.green > 0.01) { c.fillStyle = `rgba(60,110,70,${V.green * 0.16})`; c.fillRect(-10, -10, W + 20, H + 20); }
  c.restore();

  for (const b of bolts) drawBolt(c, b);
  if (S.flash > 0) { c.fillStyle = `rgba(255,255,255,${S.flash * 0.55})`; c.fillRect(0, 0, W, H); }

  // Popups, Sprechblasen, SFX
  for (const p of popups) {
    const [x, y] = proj(p.x, p.y);
    const a = 1 - p.t / 1.3, yy = y - p.z * Z - p.t * 50 * Z;
    c.globalAlpha = clamp(a * 1.5, 0, 1);
    c.font = `${(p.big ? 17 : 13) * Z}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 4; c.strokeStyle = INK; c.strokeText(p.text, x, yy);
    c.fillStyle = p.big ? ACID : '#fff'; c.fillText(p.text, x, yy);
    c.globalAlpha = 1;
  }
  for (const b of bubbles) drawBubble(c, b);
  for (const s of sfxs) drawSfx(c, s);
  if (S.speedlines > 0) drawSpeedlines(c);
  if (halftone) { c.fillStyle = halftone; c.fillRect(0, 0, W, H); }
}

function drawDebris(c, d) {
  const [x, y] = proj(d.x, d.y), yy = y - d.z * Z;
  if (x < -20 || x > W + 20 || yy < -20 || yy > H + 20) return;
  if (d.kind === 'dust') { c.fillStyle = d.col; c.globalAlpha = clamp(1 - d.t, 0, 1); c.beginPath(); c.arc(x, yy, d.w * Z * (1 + d.t), 0, 6.283); c.fill(); c.globalAlpha = 1; return; }
  c.save(); c.translate(x, yy); c.rotate(d.rot);
  if (d.kind === 'corn') { c.fillStyle = d.col; c.fillRect(-1.2 * Z, -1.2 * Z, 2.4 * Z, 2.4 * Z); }
  else if (d.kind === 'leaf') { c.fillStyle = d.col; c.beginPath(); c.ellipse(0, 0, 3 * Z, 1.5 * Z, 0, 0, 6.283); c.fill(); }
  else { c.fillStyle = d.col; c.strokeStyle = INK; c.lineWidth = 1; c.fillRect(-d.w / 2 * Z, -1.5 * Z, d.w * Z, 3 * Z); c.strokeRect(-d.w / 2 * Z, -1.5 * Z, d.w * Z, 3 * Z); }
  c.restore();
}

function drawObj(c, o, x, y, rot) {
  const s = Z * (o.s || 1);
  c.save(); c.translate(x, y);
  if (rot) { c.rotate(rot); c.translate(0, 8 * s); }
  c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 1.6 * Z;
  switch (o.type) {
    case 'house': o.state === 'wreck' ? drawWreck(c, s, o.col, o.roof, o.wpts, 13) : drawHouse(c, s, o); break;
    case 'barn': o.state === 'wreck' ? drawWreck(c, s, '#b23a2a', '#6b2a20', o.wpts, 17) : drawBarn(c, s); break;
    case 'silo': o.state === 'wreck' ? drawWreck(c, s, '#9aa6b2', '#6c7a89', o.wpts, 9) : drawSilo(c, s); break;
    case 'trailer': o.state === 'wreck' ? drawWreck(c, s, o.col, o.stripe, o.wpts, 15) : drawTrailer(c, s, o); break;
    case 'car': drawCar(c, s, o); break;
    case 'cow': drawCow(c, s, o); break;
    case 'trampoline': drawTramp(c, s); break;
    case 'tree': drawTree(c, s, o); break;
    case 'person': drawPerson(c, s, o); break;
  }
  c.restore();
}
function shadow(c, w) { c.fillStyle = 'rgba(20,18,16,.16)'; c.beginPath(); c.ellipse(0, 0, w, w * 0.3, 0, 0, 6.283); c.fill(); }
function drawHouse(c, s, o) {
  const w = 26 * s, h = 17 * s;
  shadow(c, w * 0.65);
  c.fillStyle = o.col; c.fillRect(-w / 2, -h, w, h); c.strokeRect(-w / 2, -h, w, h);
  c.fillStyle = o.roof; c.beginPath(); c.moveTo(-w / 2 - 3 * s, -h); c.lineTo(0, -h - 13 * s); c.lineTo(w / 2 + 3 * s, -h); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = INK; c.fillRect(-3 * s, -9 * s, 6 * s, 9 * s);
  c.fillStyle = '#cfe8ff'; c.fillRect(5 * s, -13 * s, 6 * s, 5 * s); c.strokeRect(5 * s, -13 * s, 6 * s, 5 * s);
  c.fillRect(-11 * s, -13 * s, 6 * s, 5 * s); c.strokeRect(-11 * s, -13 * s, 6 * s, 5 * s);
}
function drawBarn(c, s) {
  const w = 34 * s, h = 20 * s;
  shadow(c, w * 0.6);
  c.fillStyle = '#b23a2a'; c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w / 2, -h); c.lineTo(-w / 3, -h - 9 * s); c.lineTo(0, -h - 14 * s); c.lineTo(w / 3, -h - 9 * s); c.lineTo(w / 2, -h); c.lineTo(w / 2, 0); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.fillRect(-7 * s, -14 * s, 14 * s, 14 * s); c.strokeRect(-7 * s, -14 * s, 14 * s, 14 * s);
  c.beginPath(); c.moveTo(-7 * s, -14 * s); c.lineTo(7 * s, 0); c.moveTo(7 * s, -14 * s); c.lineTo(-7 * s, 0); c.stroke();
}
function drawSilo(c, s) {
  const w = 12 * s, h = 36 * s;
  shadow(c, w);
  c.fillStyle = '#b8c3cf'; c.fillRect(-w / 2, -h, w, h); c.strokeRect(-w / 2, -h, w, h);
  c.beginPath(); c.arc(0, -h, w / 2, Math.PI, 0); c.fillStyle = '#8f9cab'; c.fill(); c.stroke();
  c.strokeStyle = 'rgba(20,18,16,.5)'; c.lineWidth = 1;
  for (let y = -h + 6 * s; y < 0; y += 6 * s) { c.beginPath(); c.moveTo(-w / 2, y); c.lineTo(w / 2, y); c.stroke(); }
}
function drawTrailer(c, s, o) {
  const w = 34 * s, h = 12 * s;
  shadow(c, w * 0.55);
  c.fillStyle = o.col; c.fillRect(-w / 2, -h - 3 * s, w, h); c.strokeRect(-w / 2, -h - 3 * s, w, h);
  c.fillStyle = o.stripe; c.fillRect(-w / 2, -8 * s, w, 2.5 * s);
  c.fillStyle = '#cfe8ff'; c.fillRect(-12 * s, -12 * s, 6 * s, 4 * s); c.strokeRect(-12 * s, -12 * s, 6 * s, 4 * s);
  c.fillRect(6 * s, -12 * s, 6 * s, 4 * s); c.strokeRect(6 * s, -12 * s, 6 * s, 4 * s);
  c.fillStyle = INK; c.beginPath(); c.arc(-8 * s, -2 * s, 2.5 * s, 0, 6.283); c.arc(8 * s, -2 * s, 2.5 * s, 0, 6.283); c.fill();
}
function drawCar(c, s, o) {
  const w = 18 * s, h = 6 * s;
  if (o.state !== 'wreck') shadow(c, w * 0.6);
  if (o.flip) c.scale(1, -1), c.translate(0, 10 * s);
  c.fillStyle = o.col; c.beginPath(); c.moveTo(-w / 2, -2 * s); c.lineTo(-w / 2, -h - 2 * s); c.lineTo(-4 * s, -h - 2 * s); c.lineTo(-2 * s, -h - 6 * s); c.lineTo(5 * s, -h - 6 * s); c.lineTo(7 * s, -h - 2 * s); c.lineTo(w / 2, -h - 2 * s); c.lineTo(w / 2, -2 * s); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(-5 * s, -2 * s, 2.2 * s, 0, 6.283); c.arc(5 * s, -2 * s, 2.2 * s, 0, 6.283); c.fill();
  if (o.dent || o.state === 'wreck') { c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(-3 * s, -9 * s); c.lineTo(-1 * s, -7 * s); c.lineTo(1 * s, -9.5 * s); c.lineTo(3 * s, -7 * s); c.stroke(); }
}
function drawCow(c, s, o) {
  const lying = o.state === 'dazed';
  if (!o.rot) shadow(c, 9 * s);
  if (lying) c.rotate(Math.PI / 2 * (o.dir || 1)), c.translate(-6 * s, -2 * s);
  c.scale(o.dir || 1, 1);
  c.fillStyle = INK; c.fillRect(-7 * s, -5 * s, 2 * s, 5 * s); c.fillRect(5 * s, -5 * s, 2 * s, 5 * s);
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, -8 * s, 9 * s, 5 * s, 0, 0, 6.283); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.ellipse(-3 * s, -9 * s, 2.5 * s, 2 * s, 0.4, 0, 6.283); c.ellipse(4 * s, -7 * s, 2 * s, 1.6 * s, -0.3, 0, 6.283); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(10 * s, -11 * s, 3.6 * s, 3 * s, 0, 0, 6.283); c.fill(); c.stroke();
  c.fillStyle = '#f4b6c2'; c.beginPath(); c.ellipse(12.5 * s, -10 * s, 1.8 * s, 1.4 * s, 0, 0, 6.283); c.fill();
  if (lying) stars(c, 0, -18 * s, s);
}
function drawTramp(c, s) {
  shadow(c, 13 * s);
  c.strokeStyle = INK; c.lineWidth = 1.4 * Z;
  c.beginPath(); c.moveTo(-9 * s, -5 * s); c.lineTo(-10 * s, 0); c.moveTo(9 * s, -5 * s); c.lineTo(10 * s, 0); c.stroke();
  c.fillStyle = '#2b2d42'; c.beginPath(); c.ellipse(0, -6 * s, 12 * s, 4 * s, 0, 0, 6.283); c.fill();
  c.strokeStyle = '#3a86ff'; c.lineWidth = 2.5 * Z; c.stroke(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke();
}
function drawTree(c, s, o) {
  const zapped = o.state === 'zapped';
  if (o.state === 'fallen') c.rotate(1.35 * (o.fall || 1));
  shadow(c, 8 * s);
  c.fillStyle = '#6b4f3a'; c.fillRect(-1.8 * s, -10 * s, 3.6 * s, 10 * s); c.strokeRect(-1.8 * s, -10 * s, 3.6 * s, 10 * s);
  c.fillStyle = zapped ? '#2b2b2b' : '#3c7a45';
  c.beginPath(); c.arc(-4 * s, -14 * s, 6 * s, 0, 6.283); c.arc(4 * s, -15 * s, 6 * s, 0, 6.283); c.arc(0, -20 * s, 6.5 * s, 0, 6.283); c.fill();
  c.beginPath(); c.arc(-4 * s, -14 * s, 6 * s, 2.0, 5.2); c.stroke(); c.beginPath(); c.arc(4 * s, -15 * s, 6 * s, 4.2, 7.6); c.stroke(); c.beginPath(); c.arc(0, -20 * s, 6.5 * s, 3.4, 6.0); c.stroke();
  c.fillStyle = 'rgba(20,18,16,.25)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-3 * s + i * 1.6 * s, -12 * s + (i % 2) * 2 * s, 0.8 * s, 0, 6.283); c.fill(); }
}
function drawPerson(c, s, o) {
  const lying = o.state === 'dazed', run = o.state === 'run';
  if (!o.rot) shadow(c, 4 * s);
  if (lying) c.rotate(-Math.PI / 2), c.translate(4 * s, 0);
  const leg = run ? Math.sin(o.t * 18) * 3 * s : 0;
  c.lineWidth = 1.7 * Z; c.strokeStyle = INK;
  c.beginPath(); c.moveTo(0, -6 * s); c.lineTo(-2 * s + leg, 0); c.moveTo(0, -6 * s); c.lineTo(2 * s - leg, 0); c.stroke();
  c.fillStyle = o.shirt; c.fillRect(-2.6 * s, -12 * s, 5.2 * s, 6.5 * s); c.strokeRect(-2.6 * s, -12 * s, 5.2 * s, 6.5 * s);
  const flail = (o.state === 'orbit' || o.state === 'fly' || run) ? Math.sin(S.t * 25) * 3 * s : 0;
  c.beginPath(); c.moveTo(-2.6 * s, -11 * s); c.lineTo(-6 * s, -15 * s + flail); c.moveTo(2.6 * s, -11 * s); c.lineTo(6 * s, -15 * s - flail); c.stroke();
  c.fillStyle = '#f5d0a9'; c.beginPath(); c.arc(0, -15 * s, 3 * s, 0, 6.283); c.fill(); c.stroke();
  // zerzauste Frisur in Zacken
  c.beginPath();
  const spikes = o.state === 'ok' ? 0 : 5 + o.hair;
  for (let i = 0; i < spikes; i++) { const a = Math.PI + (i + 0.5) / spikes * Math.PI; c.moveTo(Math.cos(a) * 3 * s, -15 * s + Math.sin(a) * 3 * s); c.lineTo(Math.cos(a) * 6 * s, -15 * s + Math.sin(a) * 6 * s); }
  c.stroke();
  if (lying) stars(c, -4 * s, -20 * s, s);
}
function stars(c, x, y, s) {
  c.fillStyle = ACID; c.strokeStyle = INK; c.lineWidth = 1;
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
  c.strokeStyle = col2 || INK; c.lineWidth = 2.2 * Z;
  for (let i = 0; i < 4; i++) { const [a, b] = pts[i], [d, e] = pts[i + 2]; c.beginPath(); c.moveTo(a * size * s, -b * size * s * 0.6); c.lineTo(d * size * s * 1.2, -e * size * s * 0.3); c.stroke(); }
}

function drawSky(c, gx, gy) {
  const cx = gx + 20 * Z, cy = gy - H * 0.4;
  // Regen + Hagel
  if (V.rain > 0.02) {
    const x0 = cx + 30 * Z, x1 = cx + 170 * Z;
    c.save();
    c.beginPath(); c.moveTo(x0, cy); c.lineTo(x1, cy); c.lineTo(x1 - 30 * Z, gy + 40 * Z); c.lineTo(x0 - 30 * Z, gy + 40 * Z); c.closePath();
    c.fillStyle = `rgba(70,80,100,${0.28 * V.rain})`; c.fill(); c.clip();
    c.strokeStyle = `rgba(30,35,50,${0.5 * V.rain})`; c.lineWidth = 1.2;
    const off = (S.t * 380) % (24 * Z);
    c.beginPath();
    for (let x = x0 - 40 * Z; x < x1; x += 9 * Z) for (let y = cy - 24 * Z + off; y < gy + 40 * Z; y += 24 * Z) { c.moveTo(x, y); c.lineTo(x - 4 * Z, y + 14 * Z); }
    c.stroke();
    if (V.hail > 0.05) {
      c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 1;
      for (let i = 0; i < 30; i++) {
        const hx = x0 - 20 * Z + ((i * 73) % 140) * Z, hy = cy + ((S.t * 420 + i * 97) % (gy - cy + 40 * Z));
        c.beginPath(); c.arc(hx - (hy - cy) * 0.18, hy, 2.6 * Z * V.hail, 0, 6.283); c.fill(); c.stroke();
      }
    }
    c.restore();
  }
  // Amboss (oben breit ausgestrichen)
  if (V.anvil > 0.02 && V.grow > 0.5) {
    c.globalAlpha = clamp(V.anvil * (V.grow - 0.4), 0, 0.9);
    c.fillStyle = '#d9d6d2'; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.ellipse(cx + 40 * Z, cy - 95 * Z, 230 * Z, 34 * Z, -0.05, 0, 6.283); c.fill(); c.stroke();
    c.globalAlpha = 1;
  }
  // Quelltürme
  const g = V.grow;
  const col = mixGray(clamp(V.dark * 2.4, 0, 1));
  for (const p of S.tower) {
    const r = p.r * Z * clamp(g * 1.4 - p.k * 0.15, 0, 1.2);
    if (r < 1) continue;
    const x = cx + p.dx * Z, y = cy - p.up * Z * clamp(g * 1.3, 0, 1);
    c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2.2;
    c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); c.stroke();
  }
  // Mesozyklon-Scheibe
  const puffs = S.puffs.map(p => {
    const a = p.a + V.rotA * (0.6 + p.k * 0.5);
    return { x: cx + Math.cos(a) * p.rad * Z * (0.4 + 0.6 * g), y: cy + Math.sin(a) * p.rad * 0.3 * Z * (0.4 + 0.6 * g) + p.dy * Z, r: p.r * Z * (0.25 + 0.75 * g) };
  }).sort((a, b) => a.y - b.y);
  c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2.2;
  for (const p of puffs) { c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.283); c.fill(); c.stroke(); }
  // Drehstriche
  if (V.rot > 0.2) {
    c.strokeStyle = `rgba(255,255,255,${0.35 * clamp(V.rot, 0, 1)})`; c.lineWidth = 2;
    for (let i = 0; i < 5; i++) { const a = V.rotA * 1.2 + i * 1.256; c.beginPath(); c.ellipse(cx, cy + 8 * Z, (90 + i * 14) * Z, (20 + i * 4) * Z, 0, a, a + 0.9); c.stroke(); }
  }
  // Wallcloud
  if (V.wall > 0.02) {
    c.fillStyle = mixGray(1); c.strokeStyle = INK; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(gx, cy + 32 * Z * V.wall, 70 * Z * V.wall, 20 * Z * V.wall, 0, 0, 6.283); c.fill(); c.stroke();
  }
}
function mixGray(t) { const a = [250, 250, 247], b = [58, 59, 68]; return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`; }

function drawTornado(c, gx, gy) {
  if (V.funnel < 0.02 || V.alpha < 0.02) return;
  const cy = gy - H * 0.4;
  const ef = Math.max(S.ef, 0);
  const topX = gx + V.tilt * 110 * Z, topY = cy + 32 * Z * Math.max(V.wall, 0.3);
  const wb = (10 + ef * 7) * Z * V.width, wt = (52 + ef * 16) * Z * lerp(1, 0.45, V.tilt);
  const len = V.funnel;
  const by = topY + (gy - topY) * len;
  const N = 22, L = [], R = [];
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    const y = topY + (by - topY) * f;
    const w = lerp(wt, wb * (len < 0.95 ? 0.5 : 1), Math.pow(f, 0.55));
    const x = lerp(topX, gx, f) + Math.sin(f * 7 - S.t * 4) * 3.5 * Z * f + V.tilt * Math.sin(f * 3.14) * 40 * Z;
    L.push([x - w / 2, y]); R.push([x + w / 2, y]);
  }
  c.save(); c.globalAlpha = clamp(V.alpha, 0, 1);
  // Staubwolke am Boden
  if (len > 0.95) {
    c.fillStyle = 'rgba(140,112,80,.35)';
    c.beginPath(); c.ellipse(gx, gy - 4 * Z, wb * 2.4 + 10 * Z, wb * 0.8 + 6 * Z, 0, 0, 6.283); c.fill();
  }
  c.beginPath(); c.moveTo(L[0][0], L[0][1]);
  for (const p of L) c.lineTo(p[0], p[1]);
  for (let i = R.length - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
  c.closePath();
  const grad = c.createLinearGradient(L[N][0] - wt / 2, 0, R[N][0] + wt / 2, 0);
  grad.addColorStop(0, '#34343b'); grad.addColorStop(0.45, '#7b7b84'); grad.addColorStop(1, '#2a2a31');
  c.fillStyle = grad; c.fill();
  c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
  // Rotationsstreifen
  c.save(); c.clip();
  c.strokeStyle = 'rgba(255,255,255,.32)'; c.lineWidth = 1.6;
  for (let k = 0; k < 14; k++) {
    const f = ((k / 14) + S.t * 0.25) % 1, i = Math.floor(f * N);
    const [lx, ly] = L[i], [rx] = R[i], w = rx - lx;
    const off = ((S.t * 2.2 + k * 0.37) % 1);
    c.beginPath(); c.moveTo(lx + w * off * 0.6, ly); c.quadraticCurveTo(lx + w * (off * 0.6 + 0.2), ly + w * 0.12, lx + w * Math.min(off * 0.6 + 0.45, 1), ly + 2); c.stroke();
  }
  c.restore();
  // Trümmerwirbel
  if (len > 0.95) {
    for (let i = 0; i < 34; i++) {
      const a = i * 2.39996 - S.t * (4 + ef * 0.5), r = wb * (0.9 + (i % 5) * 0.45);
      const px = gx + Math.cos(a) * r, py = gy - 5 * Z + Math.sin(a) * r * 0.35 - (i % 7) * 4 * Z;
      c.fillStyle = i % 3 ? INK : '#8c6d4f';
      c.fillRect(px - 1.5 * Z, py - 1.5 * Z, (2 + (i % 3)) * Z, (2 + (i % 2)) * Z);
    }
  }
  c.restore();
}
function drawBolt(c, b) {
  const a = 1 - b.t / 0.35;
  c.lineJoin = 'miter';
  c.strokeStyle = `rgba(20,18,16,${a})`; c.lineWidth = 6;
  c.beginPath(); b.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
  c.strokeStyle = `rgba(255,250,200,${a})`; c.lineWidth = 3; c.stroke();
}
function drawBubble(c, b) {
  const o = b.o, [x, y0] = proj(o.x, o.y), y = y0 - (o.z || 0) * Z - 34 * Z;
  const a = b.t < 0.15 ? b.t / 0.15 : b.t > b.dur - 0.3 ? (b.dur - b.t) / 0.3 : 1;
  c.globalAlpha = clamp(a, 0, 1);
  c.font = `700 ${12 * Z}px -apple-system,BlinkMacSystemFont,sans-serif`;
  const words = b.text.split(' '), lines = []; let line = '';
  for (const w of words) { const tt = line ? line + ' ' + w : w; if (c.measureText(tt).width > 150 * Z && line) { lines.push(line); line = w; } else line = tt; }
  lines.push(line);
  const tw = Math.max(...lines.map(l => c.measureText(l).width)) + 16 * Z, th = lines.length * 15 * Z + 10 * Z;
  const bx = clamp(x - tw / 2, 6, W - tw - 6), by = clamp(y - th, 70, H - th - 110);
  c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2.5;
  c.beginPath(); c.roundRect ? c.roundRect(bx, by, tw, th, 10 * Z) : c.rect(bx, by, tw, th); c.fill(); c.stroke();
  const tx = clamp(x, bx + 12, bx + tw - 12);
  c.beginPath(); c.moveTo(tx - 6 * Z, by + th - 1); c.lineTo(tx, by + th + 10 * Z); c.lineTo(tx + 6 * Z, by + th - 1); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(tx - 6 * Z, by + th); c.lineTo(tx, by + th + 10 * Z); c.lineTo(tx + 6 * Z, by + th); c.stroke();
  c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'top';
  lines.forEach((l, i) => c.fillText(l, bx + tw / 2, by + 6 * Z + i * 15 * Z));
  c.globalAlpha = 1;
}
function drawSfx(c, s) {
  let x = s.x, y = s.y;
  if (!s.screen) { [x, y] = proj(s.wx, s.wy); y -= 40 * Z; }
  const k = s.t < 0.12 ? s.t / 0.12 : 1, a = s.t > 0.8 ? (1.1 - s.t) / 0.3 : 1;
  c.save(); c.translate(x, y); c.rotate(s.rot); c.scale(k * s.scale, k * s.scale); c.globalAlpha = clamp(a, 0, 1);
  c.font = `${34 * Z}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = INK; c.strokeText(s.text, 0, 0);
  c.fillStyle = s.screen ? ACID : '#fff'; c.fillText(s.text, 0, 0);
  c.restore();
}
function drawSpeedlines(c) {
  const a = S.speedlines;
  c.save(); c.globalAlpha = clamp(a, 0, 1);
  const cx = W / 2, cy = H * 0.45;
  c.fillStyle = INK;
  for (let i = 0; i < 70; i++) {
    const ang = i / 70 * 6.283 + Math.sin(i * 12.9) * 0.03;
    const r0 = Math.min(W, H) * (0.32 + ((i * 37) % 10) / 40), r1 = Math.max(W, H);
    const w = 0.012 + ((i * 7) % 5) / 400;
    c.beginPath(); c.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    c.lineTo(cx + Math.cos(ang - w) * r1, cy + Math.sin(ang - w) * r1); c.lineTo(cx + Math.cos(ang + w) * r1, cy + Math.sin(ang + w) * r1); c.closePath(); c.fill();
  }
  c.restore();
}

/* =====================================================================
   8. ABLAUF
   ===================================================================== */
let last = 0, raf = 0;
function loop(ts) {
  if (!S.running) return;
  const dt = Math.min((ts - last) / 1000 || 0, 0.05) * (S.fast ? 3 : 1) * TEST_SPEED;
  last = ts;
  update(dt);
  if (S.running) render();
  raf = requestAnimationFrame(loop);
}

function start() {
  FX.init();
  const e = env(sel.u, sel.v);
  const o = decide(e);
  Object.assign(S, { running: true, t: 0, idx: 0, pt: 0, kind: o.kind, ef: o.ef, env: e, outcome: o, score: 0, combo: 0, lastHit: -9,
    stats: {}, track: 0, flash: 0, speedlines: 0, caption: '', nextLine: 0, fast: false });
  S.timeline = makeTimeline(o);
  tor.x = 0; tor.y = 0; tor.h0 = rand(-0.75, -0.4); tor.h = tor.h0; tor.seed = rand(0, 6); tor.phase = 0;
  tor.speed = 55 + Math.max(o.ef, 1) * 6;
  cam.x = tor.x; cam.y = tor.y - 40;
  S.puffs = Array.from({ length: 26 }, (_, i) => ({ a: rand(0, 6.283), rad: rand(20, 175), dy: rand(-10, 18), r: rand(26, 54), k: Math.random() }));
  S.tower = Array.from({ length: 9 }, (_, i) => ({ dx: rand(-50, 70), up: 20 + i * 16, r: rand(26, 42) - i * 1.5, k: i * 0.5 }));
  Object.assign(V, { grow: 0.05, dark: 0, rot: 0, rotA: 0, funnel: 0, width: 1, alpha: 1, tilt: 0, rain: 0, hail: 0, wall: 0, green: 0, wind: 0, anvil: 0 });
  genWorld();
  $('#setup').classList.add('hidden'); $('#result').classList.add('hidden'); $('#sim').classList.remove('hidden');
  $('#score').textContent = '0'; $('#combo').textContent = '';
  const efEl = $('#ef'); efEl.textContent = o.kind === 'tornado' ? '?' : '–'; efEl.classList.remove('hot');
  $('#fast').classList.remove('on');
  resize();
  enterPhase(S.timeline[0].n);
  last = performance.now();
  cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  window.scrollTo(0, 0);
}
// EF-Anzeige erst bei Bodenkontakt aufdecken
const _enter = enterPhase;
enterPhase = function (n) { _enter(n); if (n === 'tornado') { const el = $('#ef'); el.textContent = 'EF' + S.ef; el.classList.add('hot'); } };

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

function finish() {
  S.running = false; FX.wind(0);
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
  $('#rBest').textContent = isBest && S.score > 0 ? 'NEUER REKORD!' : 'Rekord: ' + Math.max(best, S.score).toLocaleString('de-DE');
  const rows = [['Häuser', st.house], ['Scheunen', st.barn], ['Silos', st.silo], ['Wohnwagen', st.trailer], ['Autos', st.car],
    ['Fliegende Kühe', st.cow], ['Trampoline', st.trampoline], ['Bäume', st.tree], ['Hageldellen', st.dent], ['Blitztreffer', st.zap],
    ['Ruinierte Frisuren', st.person]].filter(r => r[1]);
  rows.push(['Verletzte', '0 (Comic-Physik)']);
  $('#rStats').innerHTML = rows.map(([k, v]) => `<li>${k}: <b>${v}</b></li>`).join('');
  // Was fehlte?
  const miss = [];
  if (o.kind !== 'tornado') {
    if (e.cape < 1000) miss.push('Zu wenig Labilität (CAPE): unten nicht schwül genug oder oben nicht kalt genug.');
    if (e.init < 0.35) miss.push('Kein Auslöser: Weit weg von der Trockenlinie hält der Deckel. Setz den Startpunkt knapp östlich davon.');
    if (e.shear < 15) miss.push('Zu wenig Windscherung: Ohne Jetstream dreht sich nichts.');
    if (e.lcl > 1300) miss.push('Wolkenbasis zu hoch: Unten ist die Luft zu trocken, der Wirbel erreicht den Boden nicht.');
  }
  $('#rWhy').innerHTML = miss.length ? '<b>Was gefehlt hat:</b><ul>' + miss.map(m => `<li>${m}</li>`).join('') + '</ul>' : '';
  $('#rFact').textContent = pick(FACTS);
  $('#rTip').textContent = pick(TIPS);
  $('#result').classList.remove('hidden');
}

function backToSetup() {
  S.running = false; cancelAnimationFrame(raf); FX.wind(0);
  $('#result').classList.add('hidden'); $('#sim').classList.add('hidden'); $('#setup').classList.remove('hidden');
  sizeMap(); updateReadout();
}

$('#go').addEventListener('click', start);
$('#again').addEventListener('click', start);
$('#tweak').addEventListener('click', backToSetup);
$('#fast').addEventListener('click', () => { S.fast = !S.fast; $('#fast').classList.toggle('on', S.fast); });
const muteBtn = $('#mute');
muteBtn.classList.toggle('off', FX.muted);
muteBtn.addEventListener('click', () => { FX.init(); FX.setMuted(!FX.muted); muteBtn.classList.toggle('off', FX.muted); });
document.addEventListener('visibilitychange', () => { if (document.hidden) FX.wind(0); });
window.addEventListener('resize', () => { if (S.running) resize(); else { sizeMap(); drawMap(); } });

sizeMap(); updateReadout();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!S.running) drawMap(); });
// Testhilfe: ?autostart=1
if (QS.get('autostart')) setTimeout(start, 300);
window.__tc = { S, V, env, P, sel };
})();
