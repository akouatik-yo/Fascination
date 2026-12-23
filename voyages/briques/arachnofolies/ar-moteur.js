// Arachnofolies — moteur : canevas et couches (fond WebGL, tiges arrière, soie WebGL, avant-plan 2D), décor de
// prairie (tiges souples, moucheron, pollen à contre-jour, lames de bokeh, photo de fond cadrée), caméra (cadrage,
// suivi doux, contemplation), gestes (tirer un fil, gratter, plier une tige, pincer pour zoomer, double toucher),
// boucle à pas fixe (physique 60 Hz × 10 sous-pas), crochets pour les autres modules, API MOTEUR.
// Dépend de : tous les fichiers ar-* précédents. Dernier script du moteur.
'use strict';

// ---------- Décor : tiges, moucheron, pollen, bokeh ----------
function drawStem(ctx, stem, time, isBack) {
  const sun = sunScreenUV();
  const steps = 26;
  const pts = [];
  const p = { x: 0, y: 0, z: 0, r: 0 };
  const s = { x: 0, y: 0, p: 1 };
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    stem.sample(u, p);
    worldToScreen(p.x, p.y, p.z, s);
    pts.push({ x: s.x, y: s.y, r: p.r * cam.zoom * s.p, u, z: p.z });
  }

  ctx.save();
  // Slight atmospheric softening for slightly deeper stems
  const depthBlur = isBack ? 0.88 : 1.0;

  // Draw twigs first so main culm joins cleanly over them
  for (const tw of stem.twigs) {
    const base = stem.sample(tw.s);
    const tipX = base.x + Math.cos(tw.ang) * tw.len + (stem.bendX + stem._sway) * 0.4;
    const tipY = base.y + Math.sin(tw.ang) * tw.len;
    const midX = (base.x + tipX) * 0.5;
    const midY = (base.y + tipY) * 0.5 - tw.len * 0.12;
    const bS = worldToScreen(base.x, base.y, base.z);
    const mS = worldToScreen(midX, midY, base.z - 2);
    const tS = worldToScreen(tipX, tipY, base.z - 4);
    const rw = Math.max(0.8, tw.r * cam.zoom * bS.p);
    ctx.strokeStyle = isBack ? 'rgba(26,38,24,0.88)' : 'rgba(22,34,20,0.96)';
    ctx.lineWidth = rw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bS.x, bS.y);
    ctx.quadraticCurveTo(mS.x, mS.y, tS.x, tS.y);
    ctx.stroke();
    // Sunlit rim line on twig
    ctx.strokeStyle = `rgba(218,194,118,${0.32 * depthBlur})`;
    ctx.lineWidth = Math.max(0.5, rw * 0.28);
    ctx.beginPath();
    ctx.moveTo(bS.x + rw * 0.28, bS.y - rw * 0.15);
    ctx.quadraticCurveTo(mS.x + rw * 0.22, mS.y - rw * 0.22, tS.x, tS.y);
    ctx.stroke();
  }

  // Build tapered ribbon polygon for main culm
  const left = [], right = [];
  for (let i = 0; i <= steps; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(steps, i + 1)];
    const dx = b.x - a.x, dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    const r = Math.max(1.0, pts[i].r);
    left.push({ x: pts[i].x + nx * r, y: pts[i].y + ny * r });
    right.push({ x: pts[i].x - nx * r, y: pts[i].y - ny * r });
  }
  ctx.beginPath();
  ctx.moveTo(left[0].x, left[0].y);
  for (let i = 1; i <= steps; i++) ctx.lineTo(left[i].x, left[i].y);
  for (let i = steps; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
  ctx.closePath();

  const mid = pts[steps >> 1];
  const sunX = sun.x * cam.w, sunY = sun.y * cam.h;
  const sdx = sunX - mid.x, sdy = sunY - mid.y;
  const sdl = Math.hypot(sdx, sdy) || 1;
  const gx = Math.max(3,mid.r);
  const gy = 0;
  const nt = cam.night || 0;
  const grad = ctx.createLinearGradient(mid.x - gx, mid.y - gy, mid.x + gx, mid.y + gy);
  if (nt > 0.5) {
    grad.addColorStop(0.0, '#010307');
    grad.addColorStop(0.55, '#050b14');
    grad.addColorStop(0.86, '#102033');
    grad.addColorStop(0.97, '#345376');
    grad.addColorStop(1.0, '#7ca4cc');
  } else if (stem.kind === 'umbel') {
    grad.addColorStop(0.0, '#0f1610');
    grad.addColorStop(0.45, '#1f281b');
    grad.addColorStop(0.78, '#4c4728');
    grad.addColorStop(0.95, '#b69c54');
    grad.addColorStop(1.0, '#f0d88b');
  } else {
    grad.addColorStop(0.0, '#0c1510');
    grad.addColorStop(0.48, '#1a2d1d');
    grad.addColorStop(0.80, '#44592c');
    grad.addColorStop(0.95, '#b9ba62');
    grad.addColorStop(1.0, '#f2e69c');
  }
  ctx.globalAlpha = isBack ? 0.90 : 0.98;
  ctx.fillStyle = grad;
  ctx.fill();

  // Swollen botanical culm nodes / leaf-sheath joints
  ctx.globalAlpha = 1;
  for (const ns of stem.nodes) {
    stem.sample(ns, p);
    const sp = worldToScreen(p.x, p.y, p.z);
    const t = stem.tangent(ns);
    const ang = Math.atan2(t.y, t.x);
    const nr = Math.max(1.4, p.r * cam.zoom * sp.p);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(18,22,13,0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 0, nr * 0.42, nr * 1.24, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,196,118,0.34)';
    ctx.lineWidth = Math.max(0.5, nr * 0.16);
    ctx.beginPath();
    ctx.moveTo(nr * 0.2, -nr * 1.05);
    ctx.lineTo(nr * 0.2, nr * 1.05);
    ctx.stroke();
    ctx.restore();

    // Occasional tiny dewdrop perched right on the backlit stem node
    if (nr > 2.2) {
      const dx = sp.x + (sdx / sdl) * nr * 0.95;
      const dy = sp.y + (sdy / sdl) * nr * 0.65;
      ctx.fillStyle = 'rgba(255,244,200,0.78)';
      ctx.beginPath();
      ctx.arc(dx, dy, Math.max(0.8, nr * 0.22), 0, TAU);
      ctx.fill();
    }
  }

  // Crisp backlit rim stroke (golden dawn or faint silver moonlight)
  const sideArr = (sdx < 0) ? right : left;
  ctx.strokeStyle = nt > 0.5
    ? `rgba(148,188,236,${(isBack ? 0.14 : 0.26)})`
    : `rgba(255,232,162,${(isBack ? 0.36 : 0.56) * (1 - nt * 0.7)})`;
  ctx.lineWidth = Math.max(0.8, Math.min(2.6, cam.zoom * 1.15));
  ctx.beginPath();
  ctx.moveTo(sideArr[0].x, sideArr[0].y);
  for (let i = 1; i <= steps; i++) ctx.lineTo(sideArr[i].x, sideArr[i].y);
  ctx.stroke();

  ctx.restore();
}

// Hidden naturalistic detail: tiny peaceful morning midge (chironomid) resting on a twig
function drawRestingMidge(ctx, world, time) {
  const st = world.stems[1] || world.stems[0];
  if (!st || !st.twigs.length) return;
  const tw = st.twigs[0];
  const base = st.sample(tw.s);
  const tipX = base.x + Math.cos(tw.ang) * tw.len * 0.68 + (st.bendX + st._sway) * 0.28;
  const tipY = base.y + Math.sin(tw.ang) * tw.len * 0.68 - tw.len * 0.06;
  const p = worldToScreen(tipX, tipY, base.z - 2);
  const sc = cam.zoom * p.p;
  if (sc < 0.45) return;

  const flutter = Math.min(1, (Math.abs(st.pullX) + Math.abs(st.bendX - st.targetBendX) * 60) * 0.015);
  const antTwitch = Math.sin(time * 5.2) * 0.14 + (Math.sin(time * 13.7) > 0.85 ? 0.25 : 0);
  ctx.save();
  ctx.translate(p.x, p.y - 2.6 * sc);
  ctx.rotate(tw.ang + 0.35);

  // Delicate gossamer folded wings with tiny iridescent glint
  const wingSpread = 0.28 + flutter * Math.sin(time * 48) * 0.45;
  for (const sgn of [-1, 1]) {
    ctx.save();
    ctx.rotate(-0.18 + sgn * wingSpread);
    ctx.fillStyle = `rgba(225,244,236,${0.28 + 0.16 * Math.sin(time * 1.4 + sgn)})`;
    ctx.strokeStyle = 'rgba(255,242,196,0.38)';
    ctx.lineWidth = Math.max(0.4, 0.25 * sc);
    ctx.beginPath();
    ctx.ellipse(-4.2 * sc, sgn * 1.2 * sc, 4.4 * sc, 1.05 * sc, sgn * 0.1, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Slender segmented body
  ctx.fillStyle = '#3b4a2b';
  ctx.beginPath();
  ctx.ellipse(-2.5 * sc, 0, 5.2 * sc, 0.72 * sc, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#6c7c3e';
  ctx.beginPath();
  ctx.ellipse(1.2 * sc, -0.3 * sc, 1.5 * sc, 1.05 * sc, 0, 0, TAU);
  ctx.fill();
  // Hair-thin legs touching twig
  ctx.strokeStyle = 'rgba(42,36,24,0.65)';
  ctx.lineWidth = Math.max(0.35, 0.22 * sc);
  for (const lx of [-1.2, 0.5, 2.0]) {
    ctx.beginPath();
    ctx.moveTo(lx * sc, 0.4 * sc);
    ctx.lineTo((lx - 0.8) * sc, -1.6 * sc);
    ctx.lineTo((lx + 0.6) * sc, 2.8 * sc);
    ctx.stroke();
  }
  // Feathered quivering antennae
  for (const sgn of [-1, 1]) {
    ctx.strokeStyle = 'rgba(248,228,172,0.58)';
    ctx.beginPath();
    ctx.moveTo(2.6 * sc, -0.3 * sc);
    ctx.quadraticCurveTo(4.8 * sc, (-1.8 + sgn * 0.7 + antTwitch) * sc, 6.2 * sc, (-0.9 + sgn * 1.2 + antTwitch) * sc);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- Soft Drifting Backlit Pollen Motes (rare gentle landing on capture silk!) ----------
class PollenField {
  constructor(count = 26) {
    const r = mulberry32(991);
    this.motes = [];
    for (let i = 0; i < count; i++) {
      this.motes.push({
        x: (r() - 0.5) * 900,
        y: (r() - 0.5) * 620,
        z: (r() - 0.45) * 180,
        r: 0.75 + r() * 1.35,
        vx: -8 - r() * 12,
        vy: -2 + r() * 5,
        ph: r() * TAU,
        stuckEdge: null,
        stuckT: 0.5,
        stuckLife: 0,
      });
    }
    this.lastStick = 0;
  }
  update(dt, time, world, builder) {
    for (const m of this.motes) {
      if (m.stuckEdge) {
        if (!m.stuckEdge.active || m.stuckLife <= 0) {
          m.stuckEdge = null;
          m.z += 12;
        } else {
          m.stuckLife -= dt;
          m.x = lerp(m.stuckEdge.a.x, m.stuckEdge.b.x, m.stuckT);
          m.y = lerp(m.stuckEdge.a.y, m.stuckEdge.b.y, m.stuckT);
          m.z = lerp(m.stuckEdge.a.z, m.stuckEdge.b.z, m.stuckT) + 0.6;
        }
        continue;
      }
      m.x += (m.vx + Math.sin(time * 0.6 + m.ph) * 6 + world.wind * 10) * dt;
      m.y += (m.vy + Math.cos(time * 0.8 + m.ph) * 4) * dt;
      if (m.x < -520) m.x = 520;
      if (m.x > 520) m.x = -520;
      if (m.y < -360) m.y = 360;
      if (m.y > 360) m.y = -360;

      // Rarely (every ~14s), a mote passing right near the web plane sticks softly to a capture strand!
      if (Math.abs(m.z) < 7 && time - this.lastStick > 14 && builder.progress > 0.7) {
        for (let i = 0; i < world.edges.length; i += 7) {
          const e = world.edges[i];
          if (!e.active || e.kind !== SILK_FLAG) continue;
          const res = distToSegSq(m.x, m.y, e.a.x, e.a.y, e.b.x, e.b.y);
          if (res.d2 < 36) {
            m.stuckEdge = e; m.stuckT = res.t; m.stuckLife = 18;
            this.lastStick = time;
            world.impulse(e.a, m.vx * 1.4, 8, -14);
            world.impulse(e.b, m.vx * 1.4, 8, -14);
            break;
          }
        }
      }
    }
  }
  draw(ctx, time) {
    const p = { x: 0, y: 0, p: 1 };
    const sun = sunScreenUV();
    for (const m of this.motes) {
      worldToScreen(m.x, m.y, m.z, p);
      if (p.x < -30 || p.x > cam.w + 30 || p.y < -30 || p.y > cam.h + 30) continue;
      const coc = clamp(Math.abs(m.z - cam.focusZ) * 0.045, 0, 5.5);
      const r = m.r * cam.zoom * p.p + coc;
      const dx = p.x / cam.w - sun.x, dy = p.y / cam.h - sun.y;
      const glow = 0.28 + 0.72 * Math.exp(-(dx * dx + dy * dy) * 3.5);
      const alpha = (m.stuckEdge ? 0.78 : (0.16 + 0.34 * glow) * (1 / (1 + coc * 0.55))) * (0.7 + 0.3 * Math.sin(time * 2.1 + m.ph));
      if (coc > 1.2) {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 1.6);
        g.addColorStop(0, `rgba(255,238,176,${alpha})`);
        g.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.6, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255,240,182,${alpha})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.7, r), 0, TAU); ctx.fill();
      }
    }
  }
}

// ---------- Soft Extreme-Foreground Framing Bokeh Blades (fast multi-pass, no ctx.filter!) ----------
function drawForegroundBokeh(ctx, time) {
  ctx.save();
  ctx.lineCap = 'round';
  const px = -cam.gazeX * 26 - cam.x * 0.14;
  const py = -cam.gazeY * 18 - cam.y * 0.08;
  const sway = Math.sin(time * 0.75) * 14;
  const blades = [
    [-16 + px * 0.6, cam.h + 36, cam.w * 0.06 + px + sway * 0.5, cam.h * 0.78 + py, cam.w * 0.12 + px + sway, cam.h * 0.60 + py, 1.0],
    [cam.w + 18 + px * 0.5, cam.h + 36, cam.w * 0.93 + px - sway * 0.4, cam.h * 0.83 + py, cam.w * 0.86 + px - sway * 0.8, cam.h * 0.71 + py, 0.85],
    [-20 + px * 0.4, cam.h * 0.22 + py, cam.w * 0.04 + px + sway * 0.3, cam.h * 0.12 + py, cam.w * 0.10 + px + sway * 0.6, -18 + py, 0.55],
  ];
  const passes = [[44, 0.07], [26, 0.11], [13, 0.17]];
  for (const [x0, y0, cx, cy, x1, y1, scale] of blades) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    for (const [w, a] of passes) {
      ctx.strokeStyle = `rgba(6,13,9,${a * scale})`;
      ctx.lineWidth = w * scale;
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- Photo de fond cadrée (portrait ou paysage) ----------
// Bandeau net au centre, haut et bas prolongés par la même image floue et assombrie (en attendant le cadrage
// commun des voyages). Mise en cache par image et par rapport d'aspect.
function arCadrerPhoto(img, w, h) {
  if (!img || !img.naturalWidth) return img;
  if (img._arBuffer && img._arRatio === w / h) return img._arBuffer;
  const b = document.createElement('canvas'), q = b.getContext('2d');
  const f = Math.min(1.3, 1750 / Math.max(w, h));
  const x = b.width = Math.ceil(w * f), y = b.height = Math.ceil(h * f);
  img._arBuffer = b; img._arRatio = w / h;
  const dest = Math.min(y, x / img.naturalWidth * img.naturalHeight * 1.52);
  if (dest >= y - 1) q.drawImage(img, 0, 0, x, y);
  else {
    const top = (y - dest) * 0.46, mask = q.createLinearGradient(0, top, 0, top + dest);
    q.drawImage(img, 0, top, x, dest);
    q.globalCompositeOperation = 'destination-in';
    for (const [k, col] of [[0, 'transparent'], [0.15, 'black'], [0.84, 'black'], [1, 'transparent']]) mask.addColorStop(k, col);
    q.fillStyle = mask; q.fillRect(0, 0, x, y);
    q.globalCompositeOperation = 'destination-over';
    q.filter = 'blur(18px) brightness(65%)';
    q.drawImage(img, -40, -40, x + 80, y + 80);
  }
  return b;
}

// ---------- Objets du moteur (noms historiques gardés : les modules portés les utilisent) ----------
const world = new WebWorld();
RESEAU.monde = world;
const builder = new WebBuilder(world);
const spider = new Spider(world);
const pollen = new PollenField(28);
let cBg = null, cBack = null, cSilk = null, cStage = null, ctxBack = null, ctxStage = null;
let bgGL = null, silkGL = null;

// État de la boucle et des gestes
let supportMode = false, addingAnchor = false, activePinDrag = null;
let userInteracted = false, idleTime = 0;
let lastTapTime = 0, lastTapX = 0, lastTapY = 0;
let touchOffsetOn = true;

const MOTEUR = {
  demarre: false,
  fondImage: null,          // photo de fond (Image) ou null : fond procédural WebGL
  echelleTemps: 1,          // ralenti global (1 = temps réel)
  fige: false,              // la physique est tenue par un autre module (mesures)
  suiviAraignee: false,     // caméra qui suit l'araignée
  autofocus: true,          // le plan de netteté suit la toile au centre de l'image
  // Crochets : tableaux de fonctions appelées par la boucle (voir CONTRAT.md)
  crochets: {
    avantPas: [],   // f(dt) avant chaque pas de physique fixe
    apresPas: [],   // f(dt) après chaque pas
    image: [],      // f(dt, temps) une fois par image, avant le rendu
    fond: [],       // f(ctxBack, temps) après les tiges arrière (sous la soie)
    soie: [],       // f(silkGL, temps) : ajouter des segments de soie (même rendu que la toile)
    objets: [],     // f(ctxStage, temps) avant l'araignée
    dessus: [],     // f(ctxStage, temps) tout à la fin (calques, repères)
    pointeur: [],   // f(evenement, type, pt) : rendre true pour intercepter ('down'|'move'|'up')
    pincement: [],  // f(edge, t, force) quand un fil est pincé ou gratté (son, harpe)
  },
  // Son : branché plus tard par le module son (fonctions vides par défaut)
  son: { pincer() {}, ambiance() {} },
  message(txt) { for (const f of this.ecouteursMessage) f(txt); },
  ecouteursMessage: [],
};

function arAppeler(liste, ...args) {
  for (let i = 0; i < liste.length; i++) {
    try { if (liste[i](...args) === true) return true; } catch (err) { console.warn('crochet', err); }
  }
  return false;
}

function haptic(ms = 8) {
  if (!navigator.vibrate) return;
  try { navigator.vibrate(ms); } catch (_) {}
}

// ---------- Cadrage ----------
function computeFitView() {
  const portrait = cam.h > cam.w * 1.05;
  const targetSpanX = portrait ? 610 : 880;
  const targetSpanY = portrait ? 780 : 620;
  cam.fitZoom = clamp(Math.min(cam.w / targetSpanX, cam.h / targetSpanY), 0.52, 2.2);
  cam.minZoom = cam.fitZoom * 0.68;
}

function fitCamera(instant = false) {
  computeFitView();
  let cx = 0, cy = -8;
  if (world.plan) {
    cx = world.plan.hub.x * 0.45;
    cy = world.plan.hub.y + 18;
  }
  cam.tx = cx; cam.ty = cy; cam.tzoom = cam.fitZoom * (AR.espece && AR.espece.horizontale ? 1.5 : 1.06);
  cam.tfocusZ = 0;
  if (instant) {
    cam.x = cam.tx; cam.y = cam.ty; cam.zoom = cam.tzoom; cam.focusZ = 0;
  }
}

function focusOnPoint(wx, wy, wz = 0, zoom = 3.2) {
  userInteracted = true;
  cam.autoOrbit = false;
  cam.tx = wx; cam.ty = wy; cam.tfocusZ = wz;
  cam.tzoom = clamp(zoom, cam.minZoom, cam.maxZoom);
}

function arRedimensionner() {
  if (!cStage) return;
  const r = cStage.parentElement.getBoundingClientRect();
  const w = Math.max(16, r.width || window.innerWidth), h = Math.max(16, r.height || window.innerHeight);
  cam.w = w; cam.h = h;
  const q = AR.reglages.qualite;
  cam.dpr = Math.min(window.devicePixelRatio || 1, q < 0.8 ? 1 : (q > 1.2 ? 2.5 : 2), Math.max(1, Math.sqrt(3300000 / (w * h))));
  if (bgGL) bgGL.resize(w, h);
  if (silkGL) silkGL.resize(w, h);
  for (const c of [cBack, cStage]) { c.width = Math.round(w * cam.dpr); c.height = Math.round(h * cam.dpr); }
  ctxBack.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0);
  ctxStage.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0);
  if (typeof ROSEE !== 'undefined' && ROSEE.redimensionner) ROSEE.redimensionner(w, h);
  const oldFit = cam.fitZoom || 1;
  computeFitView();
  if (!userInteracted) fitCamera(true);
  else cam.tzoom = clamp(cam.tzoom * (cam.fitZoom / oldFit), cam.minZoom, cam.maxZoom);
}

// ---------- Fond : photo (aube) ou nuanceur ----------
function arDessinerPhoto(t) {
  const im = MOTEUR.fondImage, a = 1 - AR.doux.nuit;
  if (!im || !im.naturalWidth || a < 0.005) return false;
  const w = cam.w, h = cam.h;
  ctxBack.save();
  ctxBack.globalAlpha = Math.min(1, a);
  const k = Math.min(0.09, 0.016 + 0.015 * cam.zoom / cam.fitZoom);
  const x = -k * w - Math.sin(t * 0.083) * w * 0.009 - Math.tanh(cam.x / 200) * k * w * 0.7;
  const y = -h * k - Math.tanh(cam.y / 180) * k * h * 0.7;
  ctxBack.drawImage(arCadrerPhoto(im, w, h), x, y, w * (1 + k * 2), h * (1 + k * 2));
  ctxBack.fillStyle = 'rgba(0,20,19,.17)';
  ctxBack.fillRect(0, 0, w, h);
  ctxBack.restore();
  return a > 0.995;
}

// ---------- Gestes ----------
const arPointeurs = new Map();
let arPince = null;

function effectivePos(rawX, rawY, type) {
  const off = (type === 'touch' && touchOffsetOn && !supportMode) ? -22 : 0;
  return { x: rawX, y: rawY + off };
}
function arPosLocale(e) {
  const r = cStage.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

function findStemHit(wx, wy, maxD = 26) {
  let best = null, bestD2 = maxD * maxD;
  for (const st of world.stems) {
    const r = st.nearestS(wx, wy, 30);
    const pad = r.p.r + 14;
    if (r.d2 < Math.max(bestD2, pad * pad)) { bestD2 = r.d2; best = { stem: st, s: r.s, p: r.p }; }
  }
  return best;
}

function findSupportPinHit(sx, sy) {
  const hitR = 26;
  for (let i = 0; i < world.primaries.length; i++) {
    const a = world.primaries[i];
    const p = world.getStem(a.stemId).sample(a.s);
    const s = worldToScreen(p.x, p.y, p.z);
    if (hypot2(s.x - sx, s.y - sy) < hitR) return { kind: 'primary', idx: i, ref: a };
  }
  for (let i = 0; i < world.extras.length; i++) {
    const a = world.extras[i];
    const p = world.getStem(a.stemId).sample(a.s);
    const s = worldToScreen(p.x, p.y, p.z);
    if (hypot2(s.x - sx, s.y - sy) < hitR) return { kind: 'extra', idx: i, ref: a };
  }
  return null;
}

function releaseGrab(pt, flingVx = 0, flingVy = 0) {
  const gr = world.grabs.get(pt.id);
  if (!gr) return;
  world.grabs.delete(pt.id);
  const n = gr.node;
  if (n && n.active) {
    const pullD = hypot2(n.x - gr.origX, n.y - gr.origY);
    const zKick = clamp(pullD * 4.2 + hypot2(flingVx, flingVy) * 0.12, 35, 340) * (world.rng() < 0.5 ? 1 : -1);
    world.impulse(n, flingVx * 0.18, flingVy * 0.18, zKick);
    world.lastPluckNode = n;
    const strength = clamp(pullD / 65, 0.12, 1.0);
    const pan = (pt.x / cam.w) * 2 - 1;
    MOTEUR.son.pincer(world.freeSpanLength(gr.edge), gr.edge ? gr.edge.kind : SILK_MA, gr.edge ? gr.edge.sectorGain : 1, strength, pan);
    // Aucune coordonnée ne va à l'araignée : le geste injecte seulement une onde dans le réseau.
    if (gr.edge && gr.edge.active) world.signalTransport.emit(gr.edge, clamp(gr.t, 0, 1), 0.22 + strength * 0.7, [0.8, 0.6, 1.0], 14);
    arAppeler(MOTEUR.crochets.pincement, gr.edge, gr.t, strength);
    haptic(Math.round(6 + strength * 9));
  }
  pt.grab = null;
}

function strumSegment(pt, prevX, prevY, curX, curY, speedPx) {
  const edges = world.edges;
  let hits = 0;
  for (let i = 0; i < edges.length && hits < 3; i++) {
    const e = edges[i];
    if (!e.active || e.kind === SILK_DRAG) continue;
    if (pt.lastStrumEdge === e.id && performance.now() - pt.lastStrumTime < 90) continue;
    const ix = segIntersect2D(prevX, prevY, curX, curY, e.a.sx, e.a.sy, e.b.sx, e.b.sy);
    if (!ix) continue;
    const n = ix.u < 0.5 ? (e.a.invMass > 0 ? e.a : e.b) : (e.b.invMass > 0 ? e.b : e.a);
    if (!n || n.invMass === 0) continue;
    const dx = curX - prevX, dy = curY - prevY;
    const dl = Math.hypot(dx, dy) || 1;
    const kick = clamp(speedPx * 0.18, 45, 240);
    world.impulse(n, (dx / dl) * kick * 0.55, (dy / dl) * kick * 0.55, kick * (ix.u < 0.5 ? 1 : -1));
    world.lastPluckNode = n;
    pt.lastStrumEdge = e.id;
    pt.lastStrumTime = performance.now();
    const strength = clamp(kick / 220, 0.12, 0.85);
    MOTEUR.son.pincer(world.freeSpanLength(e), e.kind, e.sectorGain, strength * 0.72, (curX / cam.w) * 2 - 1);
    world.signalTransport.emit(e, clamp(ix.u, 0, 1), 0.18 + strength * 0.55, [0.7, 0.9, 0.8], 11);
    arAppeler(MOTEUR.crochets.pincement, e, ix.u, strength);
    haptic(6);
    hits++;
  }
}

function arPointerDown(e) {
  e.preventDefault();
  cStage.setPointerCapture(e.pointerId);
  const loc = arPosLocale(e);
  if (arAppeler(MOTEUR.crochets.pointeur, e, 'down', loc)) return;
  userInteracted = true;
  cam.autoOrbit = false;
  idleTime = 0;
  MOTEUR.suiviAraignee = false;

  const now = performance.now() * 0.001;
  const eff = effectivePos(loc.x, loc.y, e.pointerType);
  const pt = {
    id: e.pointerId, type: e.pointerType,
    rawX: loc.x, rawY: loc.y, x: eff.x, y: eff.y, lastX: eff.x, lastY: eff.y,
    downX: loc.x, downY: loc.y, downTime: now, moved: 0,
    fx: new OneEuroFilter(3.5, 0.025), fy: new OneEuroFilter(3.5, 0.025),
    mode: 'idle', grab: null, stem: null, stemStartBendX: 0, stemStartBendY: 0, stemStartWx: 0, stemStartWy: 0,
    pin: null, lastStrumEdge: -1, lastStrumTime: 0,
  };
  pt.fx.reset(eff.x, now); pt.fy.reset(eff.y, now);
  arPointeurs.set(e.pointerId, pt);

  if (arPointeurs.size === 2 && !cam.locked && !supportMode) {
    for (const p of arPointeurs.values()) { if (p.grab) releaseGrab(p, 0, 0); p.mode = 'pinch'; p.stem = null; }
    const [a, b] = Array.from(arPointeurs.values());
    arPince = {
      dist: Math.max(10, hypot2(b.rawX - a.rawX, b.rawY - a.rawY)),
      mx: (a.rawX + b.rawX) * 0.5, my: (a.rawY + b.rawY) * 0.5,
      zoom: cam.tzoom, cx: cam.tx, cy: cam.ty,
    };
    return;
  }

  if (supportMode) {
    const wp = screenToWorld(loc.x, loc.y, 0);
    if (addingAnchor) {
      const sh = findStemHit(wp.x, wp.y, 44);
      if (sh) { world.extras.push({ stemId: sh.stem.id, s: sh.s }); addingAnchor = false; MOTEUR.message('Appui complémentaire ajouté'); }
      return;
    }
    const ph = findSupportPinHit(loc.x, loc.y);
    if (ph) { pt.mode = 'pin'; pt.pin = ph; activePinDrag = ph; return; }
  }

  // 1) Tirer le fil le plus proche (rayon de toucher généreux)
  const hitR = e.pointerType === 'touch' ? 30 : 20;
  const hit = world.findNearestEdgeScreen(eff.x, eff.y, hitR);
  if (hit) {
    const eHit = hit.edge;
    const node = hit.t < 0.5 ? (eHit.a.invMass > 0 ? eHit.a : eHit.b) : (eHit.b.invMass > 0 ? eHit.b : eHit.a);
    if (node && node.invMass > 0) {
      const wp = screenToWorld(eff.x, eff.y, node.z);
      const gr = { node, edge: eHit, t: hit.t, wx: wp.x, wy: wp.y, wz: node.z + 10, origX: node.x, origY: node.y };
      world.grabs.set(pt.id, gr);
      pt.grab = gr; pt.mode = 'grab';
      haptic(5);
      return;
    }
  }
  // 2) Plier une tige
  const wp0 = screenToWorld(loc.x, loc.y, 0);
  const sh = findStemHit(wp0.x, wp0.y, e.pointerType === 'touch' ? 30 : 18);
  if (sh) {
    pt.mode = 'stem'; pt.stem = sh.stem;
    pt.stemStartBendX = sh.stem.targetBendX; pt.stemStartBendY = sh.stem.targetBendY;
    pt.stemStartWx = wp0.x; pt.stemStartWy = wp0.y;
    return;
  }
  // 3) Caméra verrouillée : gratter les fils ; sinon déplacer la vue
  pt.mode = cam.locked ? 'strum' : 'pan';
}

function arPointerMove(e) {
  const now = performance.now() * 0.001;
  const loc = arPosLocale(e);
  if (arAppeler(MOTEUR.crochets.pointeur, e, 'move', loc)) return;
  if (e.pointerType === 'mouse' && arPointeurs.size === 0) {
    cam.tgazeX = ((loc.x / cam.w) * 2 - 1) * 0.34;
    cam.tgazeY = ((loc.y / cam.h) * 2 - 1) * 0.24;
    return;
  }
  const pt = arPointeurs.get(e.pointerId);
  if (!pt) return;
  pt.rawX = loc.x; pt.rawY = loc.y;
  const eff = effectivePos(loc.x, loc.y, e.pointerType);
  const prevX = pt.x, prevY = pt.y;
  pt.x = pt.fx.filter(eff.x, now);
  pt.y = pt.fy.filter(eff.y, now);
  const dx = pt.x - prevX, dy = pt.y - prevY;
  const stepD = Math.hypot(dx, dy);
  pt.moved += stepD;

  if (pt.mode === 'pinch' && arPince && arPointeurs.size >= 2) {
    const [a, b] = Array.from(arPointeurs.values());
    const nd = Math.max(10, hypot2(b.rawX - a.rawX, b.rawY - a.rawY));
    const nmx = (a.rawX + b.rawX) * 0.5, nmy = (a.rawY + b.rawY) * 0.5;
    const nz = clamp(arPince.zoom * (nd / arPince.dist), cam.minZoom, cam.maxZoom);
    const wx = (arPince.mx - cam.w * 0.5) / arPince.zoom + arPince.cx;
    const wy = (arPince.my - cam.h * 0.5) / arPince.zoom + arPince.cy;
    cam.tzoom = nz;
    cam.tx = wx - (nmx - cam.w * 0.5) / nz;
    cam.ty = wy - (nmy - cam.h * 0.5) / nz;
    return;
  }
  if (pt.mode === 'pin' && pt.pin) {
    const wp = screenToWorld(loc.x, loc.y, 0);
    const sh = findStemHit(wp.x, wp.y, 140);
    if (sh) { pt.pin.ref.stemId = sh.stem.id; pt.pin.ref.s = clamp(sh.s, 0.08, 0.92); }
    return;
  }
  if (pt.mode === 'grab' && pt.grab) {
    const wp = screenToWorld(pt.x, pt.y, pt.grab.node.z);
    pt.grab.wx = wp.x; pt.grab.wy = wp.y;
    const pullD = hypot2(wp.x - pt.grab.origX, wp.y - pt.grab.origY);
    pt.grab.wz = pt.grab.node.z + clamp(pullD * 0.35, 6, 36);
    const slipLimit = pt.grab.edge && pt.grab.edge.kind === SILK_FLAG ? 95 : 74;
    if (pullD > slipLimit || (stepD > 26 && pullD > 22)) {
      releaseGrab(pt, (dx / 0.016) / cam.zoom, (dy / 0.016) / cam.zoom);
      pt.mode = 'strum';
      pt.lastStrumTime = performance.now();
    }
    pt.lastX = pt.x; pt.lastY = pt.y;
    return;
  }
  if (pt.mode === 'strum') {
    strumSegment(pt, prevX, prevY, pt.x, pt.y, stepD / 0.016);
    pt.lastX = pt.x; pt.lastY = pt.y;
    return;
  }
  if (pt.mode === 'stem' && pt.stem) {
    const wp = screenToWorld(loc.x, loc.y, 0);
    pt.stem.targetBendX = clamp(pt.stemStartBendX + (wp.x - pt.stemStartWx) * 1.15, -135, 135);
    pt.stem.targetBendY = clamp(pt.stemStartBendY + (wp.y - pt.stemStartWy) * 0.45, -55, 55);
    return;
  }
  if (pt.mode === 'pan') {
    cam.tx = clamp(cam.tx - dx / cam.zoom, -460, 460);
    cam.ty = clamp(cam.ty - dy / cam.zoom, -380, 380);
  }
}

function arPointerUp(e) {
  const loc = arPosLocale(e);
  arAppeler(MOTEUR.crochets.pointeur, e, 'up', loc);
  const pt = arPointeurs.get(e.pointerId);
  if (!pt) return;
  const now = performance.now();
  if (pt.mode === 'grab' && pt.grab) releaseGrab(pt, 0, 0);
  if (pt.mode === 'pin' && pt.pin) {
    activePinDrag = null;
    if (pt.moved < 8 && pt.pin.kind === 'extra' && now - lastTapTime < 320) {
      world.extras.splice(pt.pin.idx, 1);
      MOTEUR.message('Appui complémentaire retiré');
    }
  } else if (pt.moved < 10 && !supportMode && arPointeurs.size === 1) {
    // Double toucher : plongée macro (ou retour au plan large)
    if (now - lastTapTime < 310 && hypot2(loc.x - lastTapX, loc.y - lastTapY) < 38) {
      if (cam.tzoom > cam.fitZoom * 2.0) fitCamera(false);
      else {
        const wp = screenToWorld(pt.x, pt.y, 0);
        focusOnPoint(wp.x, wp.y, 0, clamp(cam.fitZoom * 3.1, 2.2, 4.4));
      }
      lastTapTime = 0;
    } else { lastTapTime = now; lastTapX = loc.x; lastTapY = loc.y; }
  }
  arPointeurs.delete(e.pointerId);
  if (arPointeurs.size < 2) arPince = null;
}

function arMolette(e) {
  e.preventDefault();
  userInteracted = true; cam.autoOrbit = false;
  const loc = arPosLocale(e);
  const factor = Math.exp(-e.deltaY * 0.0014);
  const nz = clamp(cam.tzoom * factor, cam.minZoom, cam.maxZoom);
  const wx = (loc.x - cam.w * 0.5) / cam.tzoom + cam.tx;
  const wy = (loc.y - cam.h * 0.5) / cam.tzoom + cam.ty;
  cam.tzoom = nz;
  cam.tx = wx - (loc.x - cam.w * 0.5) / nz;
  cam.ty = wy - (loc.y - cam.h * 0.5) / nz;
}

// ---------- Boucle ----------
const FIXED_DT = 1 / 60;
let arAccum = 0, arLastFrame = 0, arFocusTour = 0;

function arPasImage(now) {
  if (document.hidden) { arLastFrame = now; return; }
  if (builder.enSaut) { // ouverture : la toile se rejoue par tranches de 14 ms avant la première image
    arLastFrame = now;
    if (!builder.avancerSaut(14)) return;
    spider.snapToCue(builder.cue);
    if (!userInteracted) fitCamera(true);
  }
  if (arQuandPret) { const f = arQuandPret; arQuandPret = null; f(); }
  if (AR.reglages.qualite < 0.8 && now - arLastFrame < 31) return;
  const rawDt = clamp((now - arLastFrame) * 0.001, 0.001, 0.05);
  arLastFrame = now;
  const time = now * 0.001;
  AR.suivre(rawDt);
  cam.night = AR.doux.nuit;

  // Contemplation : la caméra respire doucement quand personne ne touche
  if (!userInteracted) {
    idleTime += rawDt;
    cam.tgazeX = Math.sin(idleTime * 0.24) * 0.20;
    cam.tgazeY = Math.cos(idleTime * 0.17) * 0.11;
    if (idleTime > 4.2 && !builder.done) {
      cam.tzoom = cam.fitZoom * lerp(1.06, 1.92, smoothstep(4.2, 11.0, idleTime));
      cam.tx = lerp(0, spider.x * 0.82, smoothstep(4.2, 11.0, idleTime));
      cam.ty = lerp(8, spider.y * 0.82, smoothstep(4.2, 11.0, idleTime));
    } else if (builder.done) {
      cam.tzoom = cam.fitZoom * 1.06;
      cam.tx = world.plan ? world.plan.hub.x * 0.4 : 0;
      cam.ty = world.plan ? world.plan.hub.y + 16 : 8;
    }
  }
  if (MOTEUR.suiviAraignee) { cam.tx = spider.x; cam.ty = spider.y; cam.tzoom = Math.min(cam.maxZoom, cam.fitZoom * 5.4); }
  // Mise au point automatique : en gros plan, le plan de netteté suit la toile au centre de l'image
  if (MOTEUR.autofocus && (arFocusTour = (arFocusTour + 1) % 6) === 0) {
    const rr = Math.max(6, 0.3 * Math.min(cam.w, cam.h) / cam.zoom);
    let sz = 0, sw = 0;
    const ns = world.nodes;
    for (let i = 0; i < ns.length; i += 2) {
      const n = ns[i];
      if (!n.active) continue;
      const dx = n.x - cam.x, dy = n.y - cam.y, d2 = dx * dx + dy * dy;
      if (d2 > rr * rr) continue;
      const wgt = 1 - d2 / (rr * rr);
      sz += n.z * wgt; sw += wgt;
    }
    cam.tfocusZ = sw > 0.5 ? sz / sw : 0;
  }

  const ck = 1 - Math.exp(-rawDt * (userInteracted ? 7.5 : 1.4));
  cam.x = lerp(cam.x, cam.tx, ck);
  cam.y = lerp(cam.y, cam.ty, ck);
  cam.zoom = lerp(cam.zoom, cam.tzoom, ck);
  cam.focusZ = lerp(cam.focusZ, cam.tfocusZ, ck);
  const gk = 1 - Math.exp(-rawDt * 5.2);
  cam.gazeX = lerp(cam.gazeX, cam.tgazeX, gk);
  cam.gazeY = lerp(cam.gazeY, cam.tgazeY, gk);

  const TS = MOTEUR.echelleTemps;
  if (!MOTEUR.fige) builder.step(rawDt * TS);

  arAccum = Math.min(arAccum + rawDt * TS, FIXED_DT * 3);
  while (arAccum >= FIXED_DT) {
    arAccum -= FIXED_DT;
    if (MOTEUR.fige) continue;
    arAppeler(MOTEUR.crochets.avantPas, FIXED_DT);
    spider.update(FIXED_DT, time, builder);
    if (typeof ROSEE !== 'undefined' && ROSEE.pas) ROSEE.pas(FIXED_DT);
    world.step(FIXED_DT, 10, 2, spider.legs);
    arAppeler(MOTEUR.crochets.apresPas, FIXED_DT);
  }

  pollen.update(rawDt, time, world, builder);
  MOTEUR.son.ambiance(rawDt, world.wind);
  arAppeler(MOTEUR.crochets.image, rawDt, time);
  world.projectAll();
  arRendu(time);
}

function arRendu(time) {
  // 1) Fond : photo d'aube, sinon nuanceur (toujours rendu la nuit pour le ciel étoilé)
  ctxBack.clearRect(0, 0, cam.w, cam.h);
  const photoPleine = !!(MOTEUR.fondImage && MOTEUR.fondImage.naturalWidth) && AR.doux.nuit < 0.005;
  if (bgGL && bgGL.ok) { if (!photoPleine) bgGL.render(time); }
  else drawFallbackBg(ctxBack);
  arDessinerPhoto(time);
  // 2) Tiges arrière et moucheron
  for (const st of world.stems) if (st.z < 0) drawStem(ctxBack, st, time, true);
  drawRestingMidge(ctxBack, world, time);
  arAppeler(MOTEUR.crochets.fond, ctxBack, time);

  // 3) Soie (WebGL 2 instancié)
  if (silkGL && silkGL.ok) {
    SOIE.dessiner(world, {
      araignee: spider, chantier: builder, temps: time, inspect: world.inspectTension,
      lueurs: g => arAppeler(MOTEUR.crochets.soie, g, time),
    });
  }

  // 4) Avant-plan 2D
  ctxStage.clearRect(0, 0, cam.w, cam.h);
  if (!silkGL || !silkGL.ok) drawFallbackSilk(ctxStage, world, spider, builder);
  for (const st of world.stems) if (st.z >= 0) drawStem(ctxStage, st, time, false);
  drawJunctionsAndRemnants(ctxStage, world, time);
  drawCutStubs(ctxStage, world, time);
  arAppeler(MOTEUR.crochets.objets, ctxStage, time);
  spider.draw(ctxStage, time);
  pollen.draw(ctxStage, time);
  drawForegroundBokeh(ctxStage, time);
  if (supportMode) drawSupportOverlay(ctxStage, world, activePinDrag);
  if (world.grabs.size > 0) {
    ctxStage.save();
    for (const gr of world.grabs.values()) {
      const s = worldToScreen(gr.wx, gr.wy, gr.wz);
      ctxStage.strokeStyle = 'rgba(248,224,168,0.72)';
      ctxStage.lineWidth = 1.1;
      ctxStage.beginPath();
      ctxStage.moveTo(s.x - 5, s.y); ctxStage.lineTo(s.x + 5, s.y);
      ctxStage.moveTo(s.x, s.y - 5); ctxStage.lineTo(s.x, s.y + 5);
      ctxStage.stroke();
    }
    ctxStage.restore();
  }
  arAppeler(MOTEUR.crochets.dessus, ctxStage, time);
  // photo : les couches WebGL ne se lisent que dans la tâche qui vient de les dessiner (pas de preserveDrawingBuffer)
  if (arApresRendu) { const f = arApresRendu; arApresRendu = null; try { f(); } catch (e) { console.error(e); } }
}
let arApresRendu = null, arQuandPret = null;

let arEnPause = false, arRaf = 0;
function arBoucle(now) {
  if (arEnPause) { arRaf = 0; return; }
  arRaf = requestAnimationFrame(arBoucle);
  arPasImage(now);
}

// ---------- API ----------
Object.assign(MOTEUR, {
  // Appelle f juste après le prochain dessin complet des couches (pour la photo).
  apresRendu(f) { arApresRendu = f; },
  // Appelle f quand la toile d'ouverture est posée (juste avant sa première image).
  quandPret(f) { arQuandPret = f; },
  // Crée les quatre couches dans `conteneur` (élément positionné), branche les gestes et lance la boucle.
  // opts : { fond: Image|url, terrain: 'classic'|'narrow'|'asym', debut: 0..1 (avancement du chantier), gestes: true }
  demarrer(conteneur, opts = {}) {
    if (this.demarre) return this;
    this.demarre = true;
    const mk = (id, cls) => { const c = document.createElement('canvas'); c.id = id; c.className = 'ar-couche ' + (cls || ''); conteneur.appendChild(c); return c; };
    cBg = mk('ar-fond'); cBack = mk('ar-arriere'); cSilk = mk('ar-soie'); cStage = mk('ar-scene');
    for (const c of [cBg, cBack, cSilk, cStage]) Object.assign(c.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
    cStage.style.touchAction = 'none';
    ctxBack = cBack.getContext('2d');
    ctxStage = cStage.getContext('2d');
    bgGL = new BgGL(cBg);
    silkGL = new SilkGL(cSilk);
    SOIE.gl = silkGL;
    if (typeof ROSEE !== 'undefined' && ROSEE.installer) ROSEE.installer(silkGL);
    if (opts.fond) this.fond(opts.fond);
    if (opts.gestes !== false) {
      cStage.addEventListener('pointerdown', arPointerDown);
      cStage.addEventListener('pointermove', arPointerMove);
      cStage.addEventListener('pointerup', arPointerUp);
      cStage.addEventListener('pointercancel', arPointerUp);
      cStage.addEventListener('wheel', arMolette, { passive: false });
    }
    window.addEventListener('resize', arRedimensionner);
    const esp = ORBE.choisir(opts.espece || 'epeire');
    world.loadPreset(opts.terrain || esp.terrain || 'classic');
    arRedimensionner();
    builder.rebuild(opts.debut != null ? opts.debut : 0.90, true);   // rejouée par tranches, sous le voile (arPasImage)
    fitCamera(true);
    arLastFrame = performance.now();
    requestAnimationFrame(arBoucle);
    return this;
  },
  fond(src) {
    if (!src) { this.fondImage = null; return; }
    if (typeof src === 'string') { const im = new Image(); im.src = src; this.fondImage = im; }
    else this.fondImage = src;
  },
  // Reconstruit la toile (nouvelle espèce, nouveaux appuis) au point d'avancement donné.
  reconstruire(debut = 0.9) {
    builder.rebuild(debut);
    spider.snapToCue(builder.cue);
    if (!userInteracted) fitCamera(true);
  },
  terrain(cle, debut = 0.9) { world.loadPreset(cle); this.reconstruire(debut); },
  // Change d'espèce orbitèle (clé de ORBE.ESPECES ou objet) et reconstruit la toile
  espece(e, debut = 1) {
    const esp = ORBE.choisir(e);
    if (esp.terrain && esp.terrain !== world.presetKey && PRESETS[esp.terrain]) world.loadPreset(esp.terrain);
    this.reconstruire(debut);
    return esp;
  },
  cadrer(instant = false) { userInteracted = false; idleTime = 0; fitCamera(instant); },
  viser(wx, wy, wz = 0, zoom = 3.2) { focusOnPoint(wx, wy, wz, zoom); },
  appuis(on) { supportMode = !!on; if (!on) { addingAnchor = false; activePinDrag = null; } return validateAnchors(world); },
  ajouterAppui() { addingAnchor = true; },
  redimensionner() { arRedimensionner(); },
  // Arrête vraiment la boucle (ni physique ni rendu) ; pause(false) la relance sans saut de temps.
  pause(on) {
    arEnPause = !!on;
    if (!arEnPause && this.demarre && !arRaf) { arLastFrame = performance.now(); arAccum = 0; arRaf = requestAnimationFrame(arBoucle); }
    return arEnPause;
  },
  estEnPause() { return arEnPause; },
  // Réglages communs en un seul appel (heure : 0 aube … 1 nuit ; araignees : true = visibles)
  regler(o = {}) {
    const r = AR.reglages;
    if (o.rosee != null) r.rosee = clamp(+o.rosee, 0, 1);
    if (o.vent != null) r.vent = clamp(+o.vent, 0, 1);
    if (o.heure != null) r.nuit = clamp(+o.heure, 0, 1);
    if (o.nuit != null) r.nuit = clamp(+o.nuit, 0, 1);
    if (o.araignees != null) r.araigneesMasquees = !o.araignees;
    if (o.qualite != null) { r.qualite = o.qualite === 'eco' ? 0.6 : (o.qualite === 'fin' ? 1.4 : (typeof o.qualite === 'number' ? o.qualite : 1)); arRedimensionner(); }
    if (o.iridescence != null) r.iridescence = clamp(+o.iridescence, 0, 1.5);
    return this.reglages();
  },
  reglages() { const r = AR.reglages; return { rosee: r.rosee, vent: r.vent, heure: r.nuit, araignees: !r.araigneesMasquees, qualite: r.qualite, iridescence: r.iridescence }; },
  // Le chantier pour la frise de l'interface
  chantier: {
    etapes: STAGES.map(s => ({ id: s.id, nom: s.name, court: s.short })),
    aller(i) { builder.jumpToStage(i); spider.snapToCue(builder.cue); },
    allerA(f) { builder.jumpTo(f); spider.snapToCue(builder.cue); },
    vitesse(v) { builder.speed = clamp(+v, 0.1, 30); },
    lecture(on) { builder.playing = !!on; },
    progression() { return builder.progress; },
    etape() { return builder.stage; },
  },
});
Object.defineProperty(MOTEUR, 'interaction', {
  get() { return userInteracted; },
  set(v) { userInteracted = !!v; if (!v) idleTime = 0; },
});
