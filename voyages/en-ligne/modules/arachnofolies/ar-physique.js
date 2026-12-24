// Arachnofolies — physique : types de soie (SILK_*) et leurs matériaux (SOIE_MATERIAUX), tiges souples de Bézier
// (Stem) et terrains (PRESETS), réseau 3D XPBD-Verlet de câbles unilatéraux (WebNode, WebEdge, WebWorld : sous-pas
// fixes, sans allocation dans la boucle, masses inverses, treuil capillaire de la glu), transport d'ondes sur le
// graphe (WebWaveTransport, partage d'énergie aux jonctions), échantillonnage des huit pattes (GoertzelBand,
// EightEarPerception ; la décision de l'araignée vit dans le module d'écoute), coupure, relâchement et réparation.
// Concepts de particules et contraintes d'après verlet-js (MIT, 2013), réécrits en 3D.
// Dépend de : ar-outils.js.
'use strict';

// ---------- Types de soie ----------
const SILK_MA    = 0; // Major ampullate: bridge, anchors, frame, radii, hub
const SILK_MI    = 1; // Minor ampullate: auxiliary (temporary) spiral
const SILK_FLAG  = 2; // Flagelliform + aggregate glue: capture spiral
const SILK_DRAG  = 3; // Active dragline / drop line / provisional radius
const SILK_SIGIL = 4; // Magical spider prism-crystal silk: sacred sigils, star chords & harmonic bridges
const SILK_CRIB  = 5; // Soie cribellée : laine peignée par le calamistrum (uloboride, hyptiote, Deinopis), sans glu
const SILK_PIRI  = 6; // Soie piriforme : disques d'attache, cément des jonctions
const SILK_ACI   = 7; // Soie aciniforme : nappes, tubes, emmaillotage, stabilimentum (fibres fines, sèches, mates)

// Matériaux (valeurs relatives au moteur ; raideurs d'après Gosline, Vollrath, Blackledge : l'ampullacée majeure est
// raide et casse vers 25-30 % d'allongement, la flagelliforme s'étire 2 à 3 fois sa longueur).
// ea : raideur axiale ; pre : précontrainte (part de la longueur retirée au repos) ; masse : masse d'un sous-nœud ;
// rayon : rayon optique (unités toile) utilisé par le rendu ; treuil : glu qui rembobine le mou (Vollrath et Edmonds 1989).
const SOIE_MATERIAUX = {
  ampullacee:    { kind: 0, ea: 5.2e6, pre: 0.062, masse: 0.92, rayon: 0.24, treuil: false, segLen: 26 },
  mineure:       { kind: 1, ea: 7.2e5, pre: 0.048, masse: 0.42, rayon: 0.15, treuil: false, segLen: 26 },
  flagelliforme: { kind: 2, ea: 2.1e5, pre: 0.0,   masse: 0.34, rayon: 0.17, treuil: true,  segLen: 22 },
  glu:           { kind: 2, ea: 1.6e5, pre: 0.0,   masse: 0.30, rayon: 0.15, treuil: true,  segLen: 18 },
  cribellee:     { kind: 5, ea: 3.0e5, pre: 0.01,  masse: 0.38, rayon: 0.34, treuil: false, segLen: 22 },
  piriforme:     { kind: 6, ea: 4.0e6, pre: 0.05,  masse: 0.30, rayon: 0.20, treuil: false, segLen: 8 },
  aciniforme:    { kind: 7, ea: 1.2e6, pre: 0.03,  masse: 0.25, rayon: 0.10, treuil: false, segLen: 18 },
  songe:         { kind: 4, ea: 8.6e6, pre: 0.084, masse: 0.60, rayon: 0.30, treuil: false, segLen: 20 },
};

// ---------- Flexible Natural Stems (Cubic Bezier) ----------
class Stem {
  constructor(id, pts, rBase, rTip, z, kind = 'reed', twigs = []) {
    this.id = id;
    // pts: [x0,y0, x1,y1, x2,y2, x3,y3]
    this.basePts = pts.slice();
    this.rBase = rBase;
    this.rTip = rTip;
    this.z = z;
    this.kind = kind; // 'reed' | 'umbel' | 'grass'
    this.twigs = twigs; // [{s, ang, len, r, nodes}]
    this.bendX = 0; this.bendY = 0;
    this.targetBendX = 0; this.targetBendY = 0;
    this.pullX = 0; this.pullY = 0;
    this.swayPhase = id * 1.9 + 0.4;
    this.swayAmp = kind === 'grass' ? 5.5 : 3.2;
    this.nodes = [];
    for (let s = 0.16; s < 0.92; s += 0.18 + (id % 2) * 0.04) this.nodes.push(s);
    this._sway = 0;
  }
  update(dt, time, wind) {
    this._sway = (Math.sin(time * 0.62 + this.swayPhase) * 0.65 +
                  Math.sin(time * 1.37 + this.swayPhase * 1.7) * 0.35 + wind * 0.5) * this.swayAmp;
    const k = 1 - Math.exp(-dt * 9);
    this.bendX = lerp(this.bendX, this.targetBendX + clamp(this.pullX * 0.00002, -8, 8), k);
    this.bendY = lerp(this.bendY, this.targetBendY + clamp(this.pullY * 0.000012, -5, 5), k);
    this.pullX *= 0.6; this.pullY *= 0.6;
  }
  sample(s, out = null) {
    const t = clamp(s, 0, 1);
    const mt = 1 - t;
    const b = this.basePts;
    const bx = mt*mt*mt*b[0] + 3*mt*mt*t*b[2] + 3*mt*t*t*b[4] + t*t*t*b[6];
    const by = mt*mt*mt*b[1] + 3*mt*mt*t*b[3] + 3*mt*t*t*b[5] + t*t*t*b[7];
    const flex = t * t;
    const x = bx + (this.bendX + this._sway) * flex;
    const y = by + this.bendY * flex;
    const r = lerp(this.rBase, this.rTip, t);
    const z = this.z + Math.sin(t * 2.4 + this.id) * 4;
    if (out) { out.x = x; out.y = y; out.z = z; out.r = r; return out; }
    return { x, y, z, r };
  }
  tangent(s) {
    const e = 0.01;
    const a = this.sample(clamp(s - e, 0, 1));
    const b = this.sample(clamp(s + e, 0, 1));
    const dx = b.x - a.x, dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    return { x: dx / l, y: dy / l };
  }
  nearestS(wx, wy, steps = 28) {
    let bestS = 0.5, bestD2 = 1e18, bestP = null;
    const p = { x: 0, y: 0, z: 0, r: 0 };
    for (let i = 0; i <= steps; i++) {
      const s = 0.05 + (i / steps) * 0.90;
      this.sample(s, p);
      const dx = p.x - wx, dy = p.y - wy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; bestS = s; bestP = { x: p.x, y: p.y, z: p.z, r: p.r }; }
    }
    return { s: bestS, d2: bestD2, p: bestP };
  }
  resetBend() { this.targetBendX = 0; this.targetBendY = 0; }
}

const PRESETS = {
  classic: {
    name: 'Aube classique',
    stems: () => [
      new Stem(0, [-370, 420, -330, 120, -295, -135, -355, -420], 11.5, 4.2, 4, 'umbel', [
        { s: 0.32, ang: -2.52, len: 122, r: 3.4 },
        { s: 0.72, ang: -2.18, len: 94, r: 2.8 },
      ]),
      new Stem(1, [355, 430, 315, 145, 290, -110, 335, -415], 10.5, 3.8, -5, 'reed', [
        { s: 0.38, ang: -0.62, len: 112, r: 3.1 },
        { s: 0.76, ang: -0.94, len: 88, r: 2.4 },
      ]),
      new Stem(2, [-140, 450, -105, 335, -35, 275, 48, 255], 5.6, 1.8, 12, 'grass', []),
      new Stem(3, [460, 295, 320, 270, 200, 290, 92, 340], 5.2, 1.7, -8, 'grass', []),
    ],
    primaries: [{ stemId: 0, s: 0.77 }, { stemId: 1, s: 0.74 }],
    extras: [{ stemId: 0, s: 0.24 }, { stemId: 1, s: 0.23 }, { stemId: 2, s: 0.72 }],
  },
  narrow: {
    name: 'Couloir étroit',
    stems: () => [
      new Stem(0, [-195, 430, -172, 150, -160, -130, -185, -420], 10.8, 4.0, 3, 'reed', [
        { s: 0.62, ang: -2.5, len: 90, r: 2.8 },
      ]),
      new Stem(1, [205, 430, 178, 130, 162, -140, 190, -425], 10.0, 3.6, -4, 'reed', [
        { s: 0.44, ang: -0.45, len: 88, r: 2.6 },
      ]),
      new Stem(2, [-345, 420, -290, 240, -245, 110, -265, -240], 6.2, 2.1, -18, 'grass', []),
      new Stem(3, [295, 435, 230, 305, 100, 278, -40, 305], 5.0, 1.7, 9, 'grass', []),
    ],
    primaries: [{ stemId: 0, s: 0.80 }, { stemId: 1, s: 0.78 }],
    extras: [{ stemId: 0, s: 0.20 }, { stemId: 1, s: 0.22 }],
  },
  asym: {
    name: 'Fourche asymétrique',
    stems: () => [
      new Stem(0, [-265, 430, -245, 180, -275, -80, -395, -415], 12.0, 4.4, 5, 'umbel', [
        { s: 0.42, ang: 0.56, len: 132, r: 3.6 },
      ]),
      new Stem(1, [420, 415, 365, 220, 240, 45, 105, -275], 9.8, 3.2, -5, 'umbel', [
        { s: 0.54, ang: -0.35, len: 112, r: 2.8 },
      ]),
      new Stem(2, [-455, -205, -255, -265, -105, -275, 45, -230], 5.6, 1.9, -10, 'grass', []),
      new Stem(3, [145, 450, 205, 330, 315, 285, 445, 295], 5.8, 2.0, 10, 'grass', []),
    ],
    primaries: [{ stemId: 0, s: 0.79 }, { stemId: 1, s: 0.84 }],
    extras: [{ stemId: 0, s: 0.25 }, { stemId: 1, s: 0.24 }, { stemId: 3, s: 0.42 }],
  },
};

// ---------- 3D Hybrid XPBD-Verlet Web Network ----------
// Structural Particle / PinConstraint / Constraint concepts adapted from
// subprotocol/verlet-js (MIT, 2013), rewritten in 3D without inner-loop
// allocations with fixed sub-steps, unilateral cables, and inverse masses.
class WebNode {
  constructor(id, x, y, z, mass = 1.0) {
    this.id = id;
    this.x = x; this.y = y; this.z = z;
    this.px = x; this.py = y; this.pz = z;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.fx = 0; this.fy = 0; this.fz = 0;
    this.mass = mass;
    this.invMass = mass > 0 ? 1 / mass : 0;
    this.pin = false;
    this.pinX = x; this.pinY = y; this.pinZ = z;
    this.stemId = -1;
    this.stemS = 0;
    this.isJunction = false;
    this.attachTime = -1;
    this.attachLabel = '';
    this.role = '';
    this.active = true;
    this.sx = 0; this.sy = 0; this.sp = 1; // cached screen projection
    this.remnant = null; // tiny curled auxiliary silk fluff
    this.extraDrop = 0;  // dewdrop radius if sitting right on this junction
    this.charge = 0;     // masse ajoutée (rosée, proie), en multiple de la masse propre : pèse avec la gravité
    this.energy = 0;
    this._i = -1;        // rang dans les tableaux du pas de calcul
  }
  setMass(m) {
    this.mass = m;
    this.invMass = this.pin ? 0 : (m > 0 ? 1 / m : 0);
  }
  pinToStem(stemId, s, stem) {
    this.pin = true;
    this.invMass = 0;
    this.stemId = stemId;
    this.stemS = s;
    if (stem) {
      const p = stem.sample(s);
      this.x = this.px = this.pinX = p.x;
      this.y = this.py = this.pinY = p.y;
      this.z = this.pz = this.pinZ = p.z;
    }
  }
  pinToPos(x, y, z) {
    this.pin = true; this.invMass = 0;
    this.stemId = -1;
    this.x = this.px = this.pinX = x;
    this.y = this.py = this.pinY = y;
    this.z = this.pz = this.pinZ = z;
  }
  unpin() {
    this.pin = false; this.stemId = -1;
    this.invMass = this.mass > 0 ? 1 / this.mass : 1;
  }
}

class WebEdge {
  constructor(id, a, b, opts) {
    this.id = id;
    this.a = a;
    this.b = b;
    this.kind = opts.kind ?? SILK_MA;
    this.role = opts.role ?? 'radius';
    this.ea = opts.ea ?? 5.0e6;
    this.rest = opts.rest;
    this.baseRest = opts.rest;
    this.radius = opts.radius ?? 0.55;
    this.uOffset = opts.uOffset ?? 0;
    this.strandId = opts.strandId ?? -1;
    this.radiusIdx = opts.radiusIdx ?? -1;
    this.turnIdx = opts.turnIdx ?? -1;
    this.sectorGain = opts.sectorGain ?? 1.0;
    this.active = true;
    this.alpha = opts.alpha ?? 1.0;
    this.strain = 0;
    this.tension = 0;
    this.windlass = opts.windlass ?? (this.kind === SILK_FLAG);
    this.drops = null; // [{t, r, seed, big}]
    this.lambda = 0;
  }
}

// ---------- Sub-sampled graph wave transport (web network, not a drawn ring) ----------
// A travelling wave packet follows only active edges. At a real node it splits by
// direction/impedance; slack, silk type and repeated junction losses alter its path.
class WebWaveTransport {
  constructor(world) {
    this.world = world;
    this.packets = [];
    this.nextId = 1;
    this.speedScale = 1;
    this.enabled = true;
    this.cap = 720;
    this._scratch = [];
  }
  reset() { this.packets.length = 0; this.nextId = 1; }
  _length(e) { return hypot3(e.b.x - e.a.x, e.b.y - e.a.y, e.b.z - e.a.z); }
  _speed(e, mode) {
    const len = Math.max(0.5, this._length(e));
    const ext = len / Math.max(0.5, e.rest || len);
    const tension = clamp(Math.sqrt(Math.max(0.09, ext - 0.82)), 0.3, 1.2);
    const material = Math.sqrt(clamp(e.ea / 5.2e6, 0.11, 2.2));
    const base = mode === 0 ? 1450 : (mode === 1 ? 930 : 650); // longitudinal / lateral / transverse
    const slackPenalty = ext < 1 ? 0.23 + ext * 0.77 : 1;
    return base * material * tension * slackPenalty * clamp(e.sectorGain || 1, 0.62, 1.5);
  }
  _push(edge, pos, dir, mode, amp, phase, width, age = 0) {
    if (!edge || !edge.active || amp < 0.008 || this.packets.length >= this.cap) return;
    this.packets.push({
      id: this.nextId++, edge, pos: clamp(pos, 0, 1), dir: dir < 0 ? -1 : 1,
      mode, amp: clamp(amp, 0, 2.5), phase, width: Math.max(5, width), age,
      alive: true,
    });
  }
  emit(edge, t, strength = 0.6, mix = null, width = 17) {
    if (!this.enabled || !edge || !edge.active) return;
    const m = mix || [0.78, 0.58, 1.0];
    const s = clamp(strength, 0.015, 2.1);
    for (let mode = 0; mode < 3; mode++) {
      const a = s * m[mode];
      this._push(edge, t, -1, mode, a, this.world.simTime * (mode + 3.7), width);
      this._push(edge, t, 1, mode, a, this.world.simTime * (mode + 3.7) + 0.3, width);
    }
  }
  _branch(packet, node, overshoot) {
    const world = this.world;
    const incident = [];
    const inX = packet.dir > 0 ? packet.edge.b.x - packet.edge.a.x : packet.edge.a.x - packet.edge.b.x;
    const inY = packet.dir > 0 ? packet.edge.b.y - packet.edge.a.y : packet.edge.a.y - packet.edge.b.y;
    const inZ = packet.dir > 0 ? packet.edge.b.z - packet.edge.a.z : packet.edge.a.z - packet.edge.b.z;
    const inLen = hypot3(inX, inY, inZ) || 1;
    const inc = world.incidentEdges(node);
    for (let ii = 0; ii < inc.length; ii++) {
      const e = inc[ii];
      if (!e.active || e === packet.edge) continue;
      let other = null;
      if (e.a === node) other = e.b;
      else if (e.b === node) other = e.a;
      if (!other) continue;
      const ox = other.x - node.x, oy = other.y - node.y, oz = other.z - node.z;
      const ol = hypot3(ox, oy, oz) || 1;
      const align = clamp((inX * ox + inY * oy + inZ * oz) / (inLen * ol), -1, 1);
      incident.push({ edge: e, other, align, dir: e.a === node ? 1 : -1 });
    }
    // A boundary reflects a small, rapidly damped echo; a cut cannot transmit through its gap.
    if (!incident.length) {
      this._push(packet.edge, packet.dir > 0 ? 1 : 0, -packet.dir, packet.mode, packet.amp * 0.17, packet.phase + 0.7, packet.width * 1.2, packet.age);
      return;
    }
    const allowed = incident.filter(q => q.align > -0.92);
    const outs = allowed.length ? allowed : incident;
    let total = 0;
    for (const q of outs) total += Math.max(0.12, 0.45 + 0.55 * q.align);
    const nodeMassLoss = node === world.hubNode ? 0.72 : (node.isJunction ? 0.78 : 0.88);
    for (const q of outs) {
      const directional = Math.max(0.12, 0.45 + 0.55 * q.align);
      const impedance = Math.sqrt(clamp(q.edge.ea / Math.max(1, packet.edge.ea), 0.18, 3.2));
      const silkLoss = q.edge.kind === SILK_FLAG ? 0.68 : (q.edge.kind === SILK_MI ? 0.83 : 1.0);
      const amp = packet.amp * nodeMassLoss * (directional / total) * impedance * silkLoss;
      const pos = q.dir > 0 ? 0 : 1;
      this._push(q.edge, pos, q.dir, packet.mode, amp, packet.phase + 0.21 * (1 - q.align), packet.width * (q.edge.kind === SILK_FLAG ? 1.35 : 1.0), packet.age);
    }
    // Real junctions reflect some vibration; this weak echo is useful to the feet, not a target beacon.
    if (node.isJunction && packet.amp > 0.12) {
      this._push(packet.edge, packet.dir > 0 ? 1 : 0, -packet.dir, packet.mode, packet.amp * 0.09, packet.phase + 1.1, packet.width * 1.3, packet.age);
    }
  }
  step(dt) {
    if (!this.enabled || !this.packets.length) return;
    const dts = dt * this.speedScale;
    const src = this.packets;
    this.packets = [];
    const keep = this._scratch;
    keep.length = 0;
    for (let i = 0; i < src.length; i++) {
      const p = src[i];
      const e = p.edge;
      if (!e.active || p.age > 2.8 || p.amp < 0.012) continue;
      const len = Math.max(0.5, this._length(e));
      const speed = this._speed(e, p.mode);
      const distance = speed * dts;
      const sign = p.dir;
      const next = p.pos + sign * distance / len;
      const travel = Math.abs(distance);
      const loss = p.mode === 0 ? 0.00125 : (p.mode === 1 ? 0.0022 : 0.0031);
      const slackLoss = len / Math.max(0.5, e.rest) < 1 ? 0.006 : 0;
      p.amp *= Math.exp(-(loss + slackLoss) * travel);
      p.age += dts;
      if (next > 1 || next < 0) {
        const atB = next > 1;
        const node = atB ? e.b : e.a;
        const over = atB ? (next - 1) * len : -next * len;
        this._branch(p, node, over);
      } else {
        p.pos = next;
        keep.push(p);
      }
    }
    // Branching queues children for the next sample; packets never recurse in one substep.
    const children = this.packets;
    this.packets = keep.concat(children).slice(0, this.cap);
    this._scratch = src;
  }
  sampleAt(edge, t) {
    let l = 0, a = 0, x = 0;
    const len = Math.max(0.5, this._length(edge));
    for (let i = 0; i < this.packets.length; i++) {
      const p = this.packets[i];
      if (p.edge !== edge || !edge.active) continue;
      const d = (p.pos - t) * len;
      const q = d / p.width;
      if (Math.abs(q) > 3.4) continue;
      const envelope = Math.exp(-0.5 * q * q) * p.amp;
      const phase = p.phase + p.age * (p.mode === 0 ? 30 : (p.mode === 1 ? 75 : 132));
      const value = envelope * Math.sin(phase);
      if (p.mode === 0) l += value;
      else if (p.mode === 1) a += value;
      else x += value;
    }
    return { longitudinal: l, lateral: a, transverse: x };
  }
}

// ---------- Goertzel frequency sampler (adapted from Ravenstine/goertzeljs) ----------
// Copyright (c) 2014 Benjamin Titcomb — MIT. Used on the eight contact-only sample streams.
class GoertzelBand {
  constructor(frequencies = [7, 15, 23], sampleRate = 600, windowSize = 64) {
    this.frequencies = frequencies;
    this.coeff = frequencies.map(f => 2 * Math.cos(2 * Math.PI * f / sampleRate));
    this.sine = frequencies.map(f => Math.sin(2 * Math.PI * f / sampleRate));
    this.cosine = frequencies.map(f => Math.cos(2 * Math.PI * f / sampleRate));
    this.windowSize = windowSize;
    this.reset();
  }
  reset(clearResult = true) {
    this.q1 = [0,0,0]; this.q2 = [0,0,0]; this.power = 0; this.count = 0;
    if (clearResult) this.result = [0,0,0];
  }
  process(sample) {
    this.power += sample * sample;
    this.count++;
    for (let i = 0; i < 3; i++) {
      const q0 = sample + this.coeff[i] * this.q1[i] - this.q2[i];
      this.q2[i] = this.q1[i]; this.q1[i] = q0;
    }
    if (this.count >= this.windowSize) {
      const denom = Math.max(1e-9, this.power * this.count);
      for (let i = 0; i < 3; i++) {
        const re = this.q1[i] - this.q2[i] * this.cosine[i];
        const im = this.q2[i] * this.sine[i];
        this.result[i] = Math.sqrt(Math.max(0, re * re + im * im)) / Math.sqrt(denom);
      }
      this.reset(false);
      return true;
    }
    return false;
  }
}

// Eight local transducers: a swinging leg is explicitly disconnected from the signal.
class EightEarPerception {
  constructor() {
    this.states = Array.from({ length: 8 }, () => ({
      contact: false, x: 0, y: 0, z: 0, angle: 0,
      long: 0, lateral: 0, transverse: 0, energy: 0,
      onsetAt: null, lastOnset: -10, rising: 0,
      framePeak: 0, frameLong: 0, frameLat: 0, frameTrans: 0,
      spectrum: [0,0,0], fft: new GoertzelBand(),
    }));
    this.snapshot = this.states.map(() => ({ contact: false, x: 0, y: 0, z: 0, angle: 0, long: 0, lateral: 0, transverse: 0, energy: 0, arrival: null, spectrum: [0,0,0] }));
    this.time = 0;
  }
  beginFrame() {
    for (const s of this.states) { s.framePeak = 0; s.frameLong = 0; s.frameLat = 0; s.frameTrans = 0; }
  }
  sampleSubstep(legs, wave, dt, time, hub) {
    this.time = time;
    for (let i = 0; i < 8; i++) {
      const s = this.states[i], leg = legs[i];
      const edge = leg && !leg.swinging && leg.edge && leg.edge.active ? leg.edge : null;
      s.contact = !!edge;
      if (edge) {
        const t = clamp(leg.edgeT, 0, 1);
        s.x = lerp(edge.a.x, edge.b.x, t);
        s.y = lerp(edge.a.y, edge.b.y, t);
        s.z = lerp(edge.a.z, edge.b.z, t);
        s.angle = Math.atan2(s.y - (hub ? hub.y : 0), s.x - (hub ? hub.x : 0));
        const v = wave.sampleAt(edge, t);
        // Read local line motion only; the source location and source class never enter this object.
        const dx = edge.b.x - edge.a.x, dy = edge.b.y - edge.a.y, dz = edge.b.z - edge.a.z;
        const length = Math.hypot(dx, dy, dz) || 1;
        const ux = dx / length, uy = dy / length, uz = dz / length;
        const avx = lerp(edge.a.vx, edge.b.vx, t), avy = lerp(edge.a.vy, edge.b.vy, t), avz = lerp(edge.a.vz, edge.b.vz, t);
        const actualLong = clamp((avx * ux + avy * uy + avz * uz) * 0.0014, -0.16, 0.16);
        const actualLat = clamp((-avx * uy + avy * ux) * 0.0012, -0.12, 0.12);
        const actualTrans = clamp(avz * 0.0012, -0.14, 0.14);
        const inLong = v.longitudinal + actualLong;
        const inLat = v.lateral + actualLat;
        const inTrans = v.transverse + actualTrans;
        const attack = 1 - Math.exp(-dt * 155);
        const release = Math.exp(-dt * 23);
        const smooth = (old, input) => Math.abs(input) > Math.abs(old) ? lerp(old, input, attack) : old * release;
        s.long = smooth(s.long, inLong);
        s.lateral = smooth(s.lateral, inLat);
        s.transverse = smooth(s.transverse, inTrans);
        const mag = Math.hypot(s.long * 0.95, s.lateral * 0.72, s.transverse);
        if (mag > s.framePeak) {
          s.framePeak = mag; s.frameLong = s.long; s.frameLat = s.lateral; s.frameTrans = s.transverse;
        }
        if (mag > 0.032 && time - s.lastOnset > 0.075) {
          const delta = mag - s.energy;
          if (delta > 0.012) { s.onsetAt = time; s.lastOnset = time; s.rising = clamp(delta, 0, 1); }
        }
        const mix = inLong * 0.7 + inLat * 0.55 + inTrans * 0.9;
        if (s.fft.process(mix)) s.spectrum = s.fft.result.slice();
        s.energy = lerp(s.energy, mag, mag > s.energy ? attack : (1 - release));
      } else {
        const release = Math.exp(-dt * 30);
        s.long *= release; s.lateral *= release; s.transverse *= release; s.energy *= release;
        s.rising = 0;
        s.x = leg ? leg.x : s.x; s.y = leg ? leg.y : s.y; s.z = leg ? leg.z : s.z;
      }
    }
  }
  read() {
    for (let i = 0; i < 8; i++) {
      const s = this.states[i], d = this.snapshot[i];
      d.contact = s.contact; d.x = s.x; d.y = s.y; d.z = s.z; d.angle = s.angle;
      d.long = s.framePeak > 0 ? s.frameLong : s.long;
      d.lateral = s.framePeak > 0 ? s.frameLat : s.lateral;
      d.transverse = s.framePeak > 0 ? s.frameTrans : s.transverse;
      d.energy = s.energy; d.framePeak = s.framePeak;
      d.arrival = s.onsetAt; d.rising = s.rising; d.spectrum = s.spectrum;
    }
    return this.snapshot;
  }
  reset() {
    for (const s of this.states) {
      s.contact = false; s.long = s.lateral = s.transverse = s.energy = 0;
      s.onsetAt = null; s.lastOnset = -10; s.rising = 0; s.fft.reset(); s.spectrum = [0,0,0];
    }
  }
}

// The animal's decision boundary intentionally accepts only the eight readouts and short memory.
const AR_VIDE = Object.freeze([]);

/* Le cœur du pas (ar-toile.c), quatre fils à la fois. Absent (vieille WebView) : la même méthode en JavaScript, dans WebWorld. */
const TOILE_WASM = 'AGFzbQEAAAABDgJgA39/fwBgBH9/f38AAwMCAAEFAwEAEAYIAX8BQYCIBAsHHwMGbWVtb3J5AgAHcHJlZGlyZQAACHJlbGFjaGVyAAEKkgwCnQEDAX8DewF9AkAgAkEBSA0AA0ACQCAAIAEoAgBqIgP9AAAAIgQgA/0AABD95QEgA/0AADD95gEiBSAF/eYBIgb9HwIgBv0fACAG/R8BkpIiB0MAAERCXkUNACAFQwAA4EAgB5GV/RP95gEhBQsgAyAE/QsAECADIAUgA/0AACD95AEgBP3kAf0LAAAgAUEEaiEBIAJBf2oiAg0ACwsL8AoMBH8BewF/AnsBfwF7AX8GewF/AXsBfwl7AkAgAkEBSA0AIAJBf2ohBEEAIQUDQCAAIAEgBCAFIAMbQdAAbGoiAigCAGoiBiAAIAIoAhBqIgf9AAAAIgggACACKAIUaiIJ/QAAACIK/Q0AAQIDEBESEwQFBgcUFRYXIgsgACACKAIYaiIM/QAAACINIAAgAigCHGoiDv0AAAAiD/0NAAECAxAREhMEBQYHFBUWFyIQ/Q0AAQIDBAUGBxAREhMUFRYXIhEgBv0AAAAiEiAAIAIoAgRqIgb9AAAAIhP9DQABAgMQERITBAUGBxQVFhciFCAAIAIoAghqIhX9AAAAIhYgACACKAIMaiIX/QAAACIY/Q0AAQIDEBESEwQFBgcUFRYXIhn9DQABAgMEBQYHEBESExQVFhciGv3lASIb/Qx3zCsyd8wrMnfMKzJ3zCsyIAggCv0NCAkKCxgZGhsMDQ4PHB0eHyIcIA0gD/0NCAkKCxgZGhsMDQ4PHB0eHyId/Q0AAQIDBAUGBxAREhMUFRYXIh4gEiAT/Q0ICQoLGBkaGwwNDg8cHR4fIhIgFiAY/Q0ICQoLGBkaGwwNDg8cHR4fIhP9DQABAgMEBQYHEBESExQVFhciFv3lASIIIAj95gEgGyAb/eYBIAsgEP0NCAkKCwwNDg8YGRobHB0eHyIQIBQgGf0NCAkKCwwNDg8YGRobHB0eHyIU/eUBIgogCv3mAf3kAf3kAf3rAf3jASIP/QxCYGU8QmBlPEJgZTxCYGU8/eYB/QwAAAAAAAAAAAAAAAAAAAAAIg0gDyAC/QAAICIY/eUBIgsgC/0MAAAAAAAAAAAAAAAAAAAAACIZ/UX9UiAC/QAAQCIfIA0gC/0MbxKDum8Sg7pvEoO6bxKDuv1D/VIiIP1S/QwzM7M+MzOzPjMzsz4zM7M+IAsgGP3nAf0MMzOzvjMzs74zM7O+MzOzvv3kASILIAv95gH9DAAA8EAAAPBAAADwQAAA8ED95gH9DAAAgD8AAIA/AACAPwAAgD/95AH9DAAAgD8AAIA/AACAPwAAgD8gHyANIAsgGf1E/VL9UiAg/VIiGP3mASAPIAL9AAAwIBIgE/0NCAkKCwwNDg8YGRobHB0eHyILIBwgHf0NCAkKCwwNDg8YGRobHB0eHyIN/eQBIBj95gH95AH95gH95wEiEiAL/eYBIg/95gEgGv3kASITIAogD/3mASAU/eQBIhT9DQABAgMQERITBAUGBxQVFhciGCAIIA/95gEgFv3kASIPIAv9DQABAgMQERITBAUGBxQVFhciFv0NAAECAwQFBgcQERITFBUWF/0LAAAgBiAYIBb9DQgJCgsMDQ4PGBkaGxwdHh/9CwAAIBUgEyAU/Q0ICQoLGBkaGwwNDg8cHR4fIhMgDyAL/Q0ICQoLGBkaGwwNDg8cHR4fIgv9DQABAgMEBQYHEBESExQVFhf9CwAAIBcgEyAL/Q0ICQoLDA0ODxgZGhscHR4f/QsAACAHIBEgGyASIA395gEiC/3mAf3lASIbIBAgCiAL/eYB/eUBIgr9DQABAgMQERITBAUGBxQVFhciDyAeIAggC/3mAf3lASIIIA39DQABAgMQERITBAUGBxQVFhciC/0NAAECAwQFBgcQERITFBUWF/0LAAAgCSAPIAv9DQgJCgsMDQ4PGBkaGxwdHh/9CwAAIAwgGyAK/Q0ICQoLGBkaGwwNDg8cHR4fIhsgCCAN/Q0ICQoLGBkaGwwNDg8cHR4fIgj9DQABAgMEBQYHEBESExQVFhf9CwAAIA4gGyAI/Q0ICQoLDA0ODxgZGhscHR4f/QsAACAFQQFqIQUgBEF/aiIEQX9HDQALCws=';
const TOILE = (() => {
  try { const b = atob(TOILE_WASM), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new WebAssembly.Module(u); }
  catch (e) { return null; }
})();
const PN = 16;        // par nœud : x y z masse inverse · position d'avant · poussée du pas · amortissement

class WebWorld {
  constructor() {
    this.nodes = [];
    this.edges = [];
    this.strands = new Map(); // strandId -> { id, kind, role, edges:[], nodes:[], radiusIdx, turnIdx, auxKey, active }
    this.nextNodeId = 1;
    this.nextEdgeId = 1;
    this.nextStrandId = 1;
    this.stems = [];
    this.primaries = [];
    this.extras = [];
    this.presetKey = 'classic';
    this.lastAttachments = []; // ring buffer of recent junctions
    this.hubNode = null;
    this.plan = null;
    this.magicSpider = false;
    this.onClear = [];      // rappels après clearWeb() (la harpe, la rosée…)
    this.topoVersion = 0;   // change à chaque modification de la topologie (cache d'adjacence)
    this._adj = null; this._adjVersion = -1;
    this.cutEdges = []; this.cutStubs = [];
    this.magicArch = 'rose'; // 'rose' | 'vortex' | 'hyperbolic' | 'cathedral'
    this.sectorDiff = true;
    this.inspectTension = false;
    this.showAttachMarks = true;
    this.simTime = 0;
    this.wind = 0;
    this.grabs = new Map(); // pointerId -> { node, wx, wy, wz, edge, t, lastX, lastY }
    this.probeTrans = 0;
    this.probeHub = 0;
    this.lastPluckNode = null;
    this.gravity = 1550;
    this.rng = mulberry32(4217);
    /* pas de calcul : nœuds (x y z, position d'avant, inverse de masse, poussées, amortissement en z) et arêtes, à plat */
    this._N = new Float64Array(0); this._E = new Float64Array(0); this._EI = new Int32Array(0); this._act = new Int32Array(0);
    this._w = null;      // le même en WebAssembly : { x (fonctions), N, E, EI, act, oE, oA (adresses), ng (groupes) }
    if (TOILE) try { this._w = { x: new WebAssembly.Instance(TOILE, {}).exports, nN: -1, nE: -1, ng: 0 }; } catch (e) { this._w = null; }
    this._pos = new Int32Array(0); this._R = new Int32Array(0);
    this._hors = [];     // nœuds tenus par une arête mais absents de la liste
    this.signalTransport = new WebWaveTransport(this);
    this.ears = new EightEarPerception();
  }

  loadPreset(key) {
    const p = PRESETS[key] || PRESETS.classic;
    this.presetKey = key in PRESETS ? key : 'classic';
    this.stems = p.stems();
    this.primaries = p.primaries.map(a => ({ stemId: a.stemId, s: a.s }));
    this.extras = p.extras.map(a => ({ stemId: a.stemId, s: a.s }));
    for (const st of this.stems) st.update(1, 0, 0);
  }

  getStem(id) { return this.stems.find(s => s.id === id) || this.stems[0]; }

  clearWeb() {
    this.nodes.length = 0;
    this.edges.length = 0;
    this.strands.clear();
    this.lastAttachments.length = 0;
    this.grabs.clear();
    this.hubNode = null;
    this.lastPluckNode = null;
    this.nextNodeId = 1;
    this.nextEdgeId = 1;
    this.nextStrandId = 1;
    this.rng = mulberry32(4217);
    this.signalTransport.reset();
    this.ears.reset();
    this.cutEdges.length = 0; this.cutStubs.length = 0;
    this.topoVersion++;
    for (const f of this.onClear) f(this);
  }

  addNode(x, y, z = 0, mass = 1.0, role = '') {
    const n = new WebNode(this.nextNodeId++, x, y, z, mass);
    n.role = role;
    this.nodes.push(n);
    return n;
  }

  markJunction(node, label = '', record = true) {
    node.isJunction = true;
    node.attachTime = this.simTime;
    if (label) node.attachLabel = label;
    if (record) {
      this.lastAttachments.push({ node, time: this.simTime, label });
      if (this.lastAttachments.length > 28) this.lastAttachments.shift();
    }
  }

  sectorFactorAt(x, y) {
    if (!this.sectorDiff) return 1.0;
    const hx = this.plan ? this.plan.hub.x : 0;
    const hy = this.plan ? this.plan.hub.y : -16;
    const ang = Math.atan2(y - hy, x - hx);
    // Upper-left windward sector (-2.8 to -0.9 rad) taught; lower-right softer
    const proj = Math.cos(ang + 2.15);
    return clamp(1.0 + proj * 0.42, 0.56, 1.44);
  }

  // Create a subdivided physics strand between node A and node B
  addStrand(a, b, opts = {}) {
    const id = this.nextStrandId++;
    const mat = opts.materiau ? SOIE_MATERIAUX[opts.materiau] : null;
    if (mat) {
      opts = Object.assign({ kind: mat.kind, ea: mat.ea, prestress: mat.pre, nodeMass: mat.masse, radius: mat.rayon, segLen: mat.segLen }, opts);
    }
    const kind = opts.kind ?? SILK_MA;
    const role = opts.role ?? 'radius';
    const segLen = opts.segLen ?? (kind === SILK_FLAG ? 22 : 28);
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const dist = Math.max(2, hypot3(dx, dy, dz));
    const count = opts.subdivs != null ? opts.subdivs : clamp(Math.round(dist / segLen), 1, 14);
    const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
    const sGain = opts.sectorGain ?? this.sectorFactorAt(mx, my);
    const prestressBase = opts.prestress ?? (
      role === 'bridge' || role === 'anchor' ? 0.088 :
      role === 'frame' ? 0.082 :
      role === 'radius' ? 0.062 :
      role === 'hub' ? 0.068 :
      kind === SILK_MI ? 0.048 :
      kind === SILK_FLAG ? 0.056 : 0.04
    );
    const prestress = clamp(prestressBase * (kind === SILK_MA && role === 'radius' ? sGain : (role === 'frame' ? lerp(1, sGain, 0.45) : 1)), -0.08, 0.16);
    const eaBase = opts.ea ?? (
      role === 'bridge' || role === 'anchor' ? 1.15e7 :
      role === 'frame' ? 9.2e6 :
      role === 'radius' ? 5.2e6 :
      role === 'hub' ? 5.0e6 :
      kind === SILK_MI ? 7.2e5 :
      kind === SILK_FLAG ? 2.1e5 : 2.6e6
    );
    const ea = eaBase * (kind === SILK_MA ? lerp(0.82, 1.24, (sGain - 0.56) / 0.88) : 1);
    const nodeMass = opts.nodeMass ?? (
      role === 'bridge' || role === 'frame' || role === 'anchor' ? 1.25 :
      role === 'radius' ? 0.92 :
      kind === SILK_MI ? 0.42 :
      kind === SILK_FLAG ? 0.34 : 0.55
    );
    const radius = opts.radius ?? (
      role === 'bridge' ? 0.40 :
      role === 'anchor' || role === 'frame' ? 0.34 :
      role === 'radius' ? 0.24 :
      role === 'hub' ? 0.20 :
      kind === SILK_MI ? 0.15 :
      kind === SILK_FLAG ? 0.17 :
      kind === SILK_CRIB ? 0.34 :
      kind === SILK_ACI ? 0.10 : 0.2
    );

    const nodes = [a];
    const edges = [];
    const sag = opts.sag ?? 0;
    const zArc = opts.zArc ?? 0;
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const arch = 4 * t * (1 - t);
      const n = this.addNode(
        a.x + dx * t,
        a.y + dy * t + sag * arch,
        a.z + dz * t + zArc * arch,
        nodeMass,
        role
      );
      nodes.push(n);
    }
    nodes.push(b);

    let uOff = opts.uOffset ?? 0;
    for (let i = 0; i < count; i++) {
      const na = nodes[i], nb = nodes[i + 1];
      const segD = Math.max(0.8, hypot3(nb.x - na.x, nb.y - na.y, nb.z - na.z));
      const e = new WebEdge(this.nextEdgeId++, na, nb, {
        kind, role, ea,
        rest: segD * (1 - prestress),
        radius,
        uOffset: uOff,
        strandId: id,
        radiusIdx: opts.radiusIdx ?? -1,
        turnIdx: opts.turnIdx ?? -1,
        sectorGain: sGain,
        alpha: opts.alpha ?? 1.0,
      });
      uOff += segD;
      if (opts.populateDrops === true && (kind === SILK_FLAG || kind === SILK_SIGIL || role === 'frame' || role === 'radius' || role === 'bridge')) {
        this._seedDropsOnEdge(e);
      }
      this.edges.push(e);
      edges.push(e);
    }
    const strand = {
      id, kind, role, nodes, edges,
      radiusIdx: opts.radiusIdx ?? -1,
      turnIdx: opts.turnIdx ?? -1,
      auxKey: opts.auxKey ?? '',
      active: true,
      a, b,
      uEnd: uOff,
    };
    this.strands.set(id, strand);
    this.topoVersion++;
    return strand;
  }

  _seedDropsOnEdge(e) {
    const r = this.rng;
    const drops = [];
    if (e.kind === SILK_FLAG) {
      // Sparse medium dew pearls plus rare hero refractive drop (micro glue beads are shaded in GLSL)
      const n = r() < 0.72 ? (1 + (r() < 0.45 ? 1 : 0)) : 0;
      for (let i = 0; i < n; i++) {
        const isHero = r() < 0.055;
        drops.push({
          t: 0.16 + r() * 0.68,
          r: isHero ? (2.8 + r() * 2.5) : (0.95 + r() * 0.95),
          big: isHero,
          seed: r() * 100,
          wobble: 0,
        });
      }
    } else if (e.kind === SILK_SIGIL || e.role === 'radius' || e.role === 'frame' || e.role === 'bridge') {
      const prob = e.kind === SILK_SIGIL ? 0.52 : 0.34;
      if (r() < prob) {
        const isHero = r() < (e.kind === SILK_SIGIL ? 0.28 : (e.role === 'bridge' ? 0.22 : 0.09));
        drops.push({
          t: 0.2 + r() * 0.6,
          r: isHero ? (3.2 + r() * 2.9) : (1.1 + r() * 1.15),
          big: isHero,
          seed: r() * 100,
          wobble: 0,
        });
      }
    }
    if (drops.length) e.drops = drops;
  }

  // Split an active edge at parameter t to create a TRUE force-sharing junction
  splitEdge(edge, t, label = '', record = true) {
    t = clamp(t, 0, 1);
    const len = hypot3(edge.b.x - edge.a.x, edge.b.y - edge.a.y, edge.b.z - edge.a.z);
    if (t * len < 3.6) { this.markJunction(edge.a, label, record); return edge.a; }
    if ((1 - t) * len < 3.6) { this.markJunction(edge.b, label, record); return edge.b; }

    const na = edge.a, nb = edge.b;
    const m = this.addNode(
      lerp(na.x, nb.x, t),
      lerp(na.y, nb.y, t),
      lerp(na.z, nb.z, t),
      lerp(na.mass, nb.mass, t) * 1.05,
      edge.role
    );
    // Preserve linear momentum / wave phase across split
    m.px = lerp(na.px, nb.px, t);
    m.py = lerp(na.py, nb.py, t);
    m.pz = lerp(na.pz, nb.pz, t);
    m.vx = lerp(na.vx, nb.vx, t);
    m.vy = lerp(na.vy, nb.vy, t);
    m.vz = lerp(na.vz, nb.vz, t);
    this.markJunction(m, label, record);

    const oldRest = edge.rest;
    const oldBase = edge.baseRest;
    edge.b = m;
    edge.rest = Math.max(0.4, oldRest * t);
    edge.baseRest = Math.max(0.4, oldBase * t);

    const e2 = new WebEdge(this.nextEdgeId++, m, nb, {
      kind: edge.kind, role: edge.role, ea: edge.ea,
      rest: Math.max(0.4, oldRest * (1 - t)),
      radius: edge.radius,
      uOffset: edge.uOffset + edge.rest,
      strandId: edge.strandId,
      radiusIdx: edge.radiusIdx,
      turnIdx: edge.turnIdx,
      sectorGain: edge.sectorGain,
      alpha: edge.alpha,
    });
    e2.baseRest = Math.max(0.4, oldBase * (1 - t));
    if (edge.drops) {
      const d1 = [], d2 = [];
      for (const d of edge.drops) {
        if (d.t < t) d1.push({ ...d, t: d.t / t });
        else d2.push({ ...d, t: (d.t - t) / (1 - t) });
      }
      edge.drops = d1.length ? d1 : null;
      e2.drops = d2.length ? d2 : null;
    }
    this.edges.push(e2);
    this.topoVersion++;

    const st = this.strands.get(edge.strandId);
    if (st) {
      const idx = st.edges.indexOf(edge);
      if (idx >= 0) {
        st.edges.splice(idx + 1, 0, e2);
        st.nodes.splice(idx + 1, 0, m);
      }
    }
    return m;
  }

  // Find or create a true junction on a given strand at approximate world point (wx, wy)
  attachToStrand(strand, wx, wy, label = '', record = true) {
    if (!strand || !strand.active || !strand.edges.length) {
      const n = this.addNode(wx, wy, 0, 0.9, 'junction');
      this.markJunction(n, label, record);
      return n;
    }
    let bestE = strand.edges[0], bestT = 0.5, bestD2 = 1e18;
    for (const e of strand.edges) {
      if (!e.active) continue;
      const r = distToSegSq(wx, wy, e.a.x, e.a.y, e.b.x, e.b.y);
      if (r.d2 < bestD2) { bestD2 = r.d2; bestE = e; bestT = r.t; }
    }
    return this.splitEdge(bestE, bestT, label, record);
  }

  // Remove a strand (e.g., provisional radius reeled up, or auxiliary segment eaten)
  removeStrand(strand, leaveRemnants = false) {
    if (!strand || !strand.active) return;
    strand.active = false;
    if (leaveRemnants && strand.edges.length) {
      const ends = [strand.a, strand.b];
      for (const n of ends) {
        if (n && n.active && n.role === 'radius') {
          n.remnant = { size: 1.05 + this.rng() * 0.65, ang: this.rng() * TAU };
        }
      }
    }
    for (const e of strand.edges) e.active = false;
    this.topoVersion++;
    // Deactivate unshared interior nodes (keep junction ends)
    for (let i = 1; i < strand.nodes.length - 1; i++) {
      const n = strand.nodes[i];
      if (!n.isJunction && !n.pin) n.active = false;
    }
  }

  // Tighten or slacken a strand dynamically (e.g. spider pulls bridge taut from middle)
  tightenStrand(strand, factor) {
    if (!strand || !strand.active) return;
    for (const e of strand.edges) {
      if (e.active) e.rest = Math.max(0.4, e.rest * factor);
    }
  }

  // Apply crisp micro-impulse at a node (spider cementing attachment or leg tap)
  impulse(node, dvx, dvy, dvz) {
    if (!node || !node.active || node.invMass === 0) return;
    const scale = 1 / 600;
    node.px -= dvx * scale;
    node.py -= dvy * scale;
    node.pz -= dvz * scale;
    node.energy = clamp(node.energy + hypot3(dvx, dvy, dvz) * 0.008, 0, 1);
  }

  // Arêtes actives incidentes à un nœud (cache reconstruit quand la topologie change)
  incidentEdges(node) {
    if (this._adjVersion !== this.topoVersion || !this._adj) {
      const adj = new Map();
      for (const e of this.edges) {
        if (!e.active) continue;
        let la = adj.get(e.a); if (!la) adj.set(e.a, la = []); la.push(e);
        let lb = adj.get(e.b); if (!lb) adj.set(e.b, lb = []); lb.push(e);
      }
      this._adj = adj; this._adjVersion = this.topoVersion;
    }
    return this._adj.get(node) || AR_VIDE;
  }

  // Coupe une arête (bloque forces et ondes, laisse deux brins effilochés qui pendent)
  cutEdge(edge, withSnap = true) {
    if (!edge || !edge.active || edge.cut) return false;
    edge.active = false;
    edge.cut = true;
    this.cutEdges.push(edge);
    this.topoVersion++;
    const a = edge.a, b = edge.b;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.max(4, Math.hypot(dx, dy));
    const ux = dx / len, uy = dy / len;
    this.cutStubs.push({ node: a, ang: Math.atan2(uy, ux), len: Math.min(13, len * 0.44), kind: edge.kind, radius: edge.radius, phase: this.rng() * TAU, edge });
    this.cutStubs.push({ node: b, ang: Math.atan2(-uy, -ux), len: Math.min(13, len * 0.44), kind: edge.kind, radius: edge.radius, phase: this.rng() * TAU, edge });
    if (withSnap) {
      const recoil = edge.kind === SILK_MA ? 185 : 95;
      this.impulse(a, -ux * recoil, -uy * recoil, 110);
      this.impulse(b, ux * recoil, uy * recoil, -110);
    }
    return true;
  }

  // Relâche un brin entier (moins de tension : les ondes passent moins bien)
  slackenStrand(strand, factor = 1.18) {
    if (!strand || !strand.active) return false;
    for (const e of strand.edges) {
      if (!e.active) continue;
      if (e.savedRest == null) { e.savedRest = e.rest; e.savedEa = e.ea; }
      e.slackened = true;
      e.rest = Math.min(e.savedRest * 1.38, e.rest * factor);
      e.ea = Math.max(e.savedEa * 0.25, e.ea * 0.55);
    }
    return true;
  }

  // Répare toutes les arêtes coupées ou relâchées
  repairWeb() {
    for (const e of this.cutEdges) { e.active = true; e.cut = false; }
    this.cutEdges.length = 0;
    this.cutStubs.length = 0;
    for (const e of this.edges) {
      if (e.slackened) { e.slackened = false; e.rest = e.savedRest; e.ea = e.savedEa; }
    }
    this.topoVersion++;
  }

  // Sample a point along a strand at normalized u in [0, 1]
  sampleStrand(strand, u, out = null) {
    const res = out || { x: 0, y: 0, z: 0 };
    if (!strand || !strand.edges.length) return res;
    u = clamp(u, 0, 1);
    let total = 0;
    const lens = [];
    for (const e of strand.edges) {
      const l = hypot3(e.b.x - e.a.x, e.b.y - e.a.y, e.b.z - e.a.z);
      lens.push(l); total += l;
    }
    let target = u * total;
    for (let i = 0; i < strand.edges.length; i++) {
      const e = strand.edges[i], l = lens[i] || 1e-5;
      if (target <= l || i === strand.edges.length - 1) {
        const t = clamp(target / l, 0, 1);
        res.x = lerp(e.a.x, e.b.x, t);
        res.y = lerp(e.a.y, e.b.y, t);
        res.z = lerp(e.a.z, e.b.z, t);
        return res;
      }
      target -= l;
    }
    return res;
  }

  // Re-apply sector tension multiplier live when toggled in UI
  refreshSectorTensions() {
    for (const e of this.edges) {
      if (!e.active || e.kind !== SILK_MA) continue;
      const mx = (e.a.x + e.b.x) * 0.5, my = (e.a.y + e.b.y) * 0.5;
      const ng = this.sectorFactorAt(mx, my);
      const ratio = ng / (e.sectorGain || 1);
      e.sectorGain = ng;
      if (e.role === 'radius') {
        e.ea = 5.2e6 * lerp(0.82, 1.24, (ng - 0.56) / 0.88);
        e.rest = e.baseRest * clamp(1 / (0.94 + 0.06 * ratio), 0.90, 1.08);
      }
    }
  }

  _loger(W, nN, nE, refaire) { // place les tableaux dans la mémoire du WebAssembly : nœuds (plus un nœud inerte), actifs, groupes de quatre
    const fA = 4 * PN * (nN + 1), fE = (fA + 4 * nN + 15) & ~15, fin = fE + 80 * W.ng, mem = W.x.memory;
    if (fin > mem.buffer.byteLength) mem.grow(Math.ceil((fin - mem.buffer.byteLength) / 65536) + 4);
    if (!W.N || W.N.buffer !== mem.buffer || W.nN !== nN || refaire) {
      W.nN = nN; W.oA = fA; W.oE = fE;
      W.N = new Float32Array(mem.buffer, 0, PN * (nN + 1)); W.act = new Int32Array(mem.buffer, fA, nN);
      W.E = new Float32Array(mem.buffer, fE, 20 * W.ng); W.EI = new Int32Array(mem.buffer, fE, 20 * W.ng);
      W.N.fill(0, PN * nN);
      for (let g = 0; g < W.ng; g++) for (let l = 0; l < 4; l++) { const o = 20 * g + l; W.EI[o] = W.EI[o + 4] = 4 * PN * nN; W.E[o + 8] = W.E[o + 12] = 1; W.EI[o + 16] = 0; }   // places vides : le nœud inerte
    }
  }
  /* Range les arêtes par groupes de quatre sans nœud commun (rang dans _pos) : quatre brins avancent de front, chacun d'un bout à
     l'autre dans l'ordre de ses segments (la tension court le long du brin), les plus longs d'abord. */
  _ordonner(R, n, nNoeuds) {
    if (this._pos.length < n) this._pos = new Int32Array(n + 256);
    const pos = this._pos, pris = new Int32Array(nNoeuds), brins = [], parBrin = new Map(), rang = new Map(), E = this._actEdges;
    for (let k = 0; k < n; k++) {
      const id = E[k].strandId; let b = id >= 0 ? parBrin.get(id) : null;
      if (!b) { b = { l: [], i: 0 }; brins.push(b); if (id >= 0) parBrin.set(id, b); }
      b.l.push(k); rang.set(E[k], k);
    }
    for (const [id, b] of parBrin) { // un fil coupé en deux range son second morceau en fin de liste : le brin, lui, connaît l'ordre réel
      const st = this.strands.get(id); if (!st || b.l.length < 2) continue;
      const l = []; for (const e of st.edges) { const k = rang.get(e); if (k !== undefined) l.push(k); }
      if (l.length === b.l.length) b.l = l;
    }
    brins.sort((x, y) => y.l.length - x.l.length);
    let g = 0, faits = 0, debut = 0;
    while (faits < n) {
      let m = 0;
      for (let q = debut; q < brins.length && m < 4; q++) {
        const b = brins[q]; if (b.i >= b.l.length) continue;
        const k = b.l[b.i], u = R[2 * k], v = R[2 * k + 1];
        if (pris[u] === g + 1 || pris[v] === g + 1) continue;
        pris[u] = pris[v] = g + 1; b.i++; pos[k] = 4 * g + m++;
      }
      while (debut < brins.length && brins[debut].i >= brins[debut].l.length) debut++;
      faits += m; g++;
    }
    this._w.ng = g;
  }
  _predire(N, A, nAct) {
    for (let i = 0; i < nAct; i++) {
      const o = A[i], x = N[o], y = N[o + 1], z = N[o + 2];
      let vx = (x - N[o + 4]) * N[o + 12];
      let vy = (y - N[o + 5]) * N[o + 13];
      let vz = (z - N[o + 6]) * N[o + 14];
      // Clamp runaway per-substep velocity for bulletproof stability on touch
      const v2 = vx * vx + vy * vy + vz * vz;
      if (v2 > 49) {
        const sc = 7 / Math.sqrt(v2);
        vx *= sc; vy *= sc; vz *= sc;
      }
      N[o + 4] = x; N[o + 5] = y; N[o + 6] = z;
      N[o] = x + vx + N[o + 8]; N[o + 1] = y + vy + N[o + 9]; N[o + 2] = z + vz + N[o + 10];
    }
  }
  _relacher(N, EI, ED, eCount, rev, invH2) {
    for (let q = 0; q < eCount; q++) {
      const o = 3 * (rev ? eCount - 1 - q : q), a = EI[o], b = EI[o + 1];
      const wA = N[a + 3], wB = N[b + 3], wSum = wA + wB;
      if (wSum === 0) continue;
      const dx = N[b] - N[a], dy = N[b + 1] - N[a + 1], dz = N[b + 2] - N[a + 2];
      const len2 = dx * dx + dy * dy + dz * dz;
      if (len2 < 1e-8) continue;
      const rest = ED[o], len = Math.sqrt(len2);
      let C = len - rest, alphaTilde = ED[o + 2];
      if (C <= 0) {
        // Dry MA / MI silk is a true unilateral cable: slackens cleanly, never pushes!
        if (EI[o + 2] === 0 || !(-C > 0.001)) continue;
        // Capillary windlass (Vollrath & Edmonds 1989): glue droplets spool slack silk,
        // keeping a tiny gentle residual tension instead of total sagging.
        // Tension résiduelle presque constante (tension de surface de la glu), faible : la gravité et la
        // rosée dessinent des chaînettes entre les rayons au lieu de tirer toute la toile vers le moyeu.
        C = len * 0.014;
        alphaTilde = (rest / (ED[o + 1] * 0.35)) * invH2;
      } else if (EI[o + 2] === 1 && C > rest * 0.35) {
        // Flagelliform J-curve strain stiffening at high extension
        const ext = (C / rest) - 0.35;
        alphaTilde = (rest / (ED[o + 1] * (1 + ext * ext * 7.5))) * invH2;
      }
      const corr = C / ((wSum + alphaTilde) * len);
      const cx = dx * corr, cy = dy * corr, cz = dz * corr;
      if (wA > 0) { N[a] += cx * wA; N[a + 1] += cy * wA; N[a + 2] += cz * wA; }
      if (wB > 0) { N[b] -= cx * wB; N[b + 1] -= cy * wB; N[b + 2] -= cz * wB; }
    }
  }

  // Fixed-timestep 3D XPBD-Verlet solver (10 substeps x 2 sweeps at 600 Hz)
  step(fixedDt, substeps = 10, iters = 2, sensoryLegs = null) {
    this.simTime += fixedDt;
    const t = this.simTime;
    this.ears.beginFrame();
    // Vent : brise lente (trois sinus) + rafales (bruit lent élevé au carré), dosé par AR.doux.vent
    // (0,25 = la brise du module reçu).
    const vReg = AR.doux.vent;
    const base = Math.sin(t * 0.43) * 0.55 + Math.sin(t * 1.13 + 0.7) * 0.30 + Math.cos(t * 2.1) * 0.15;
    const gn = Math.sin(t * 0.31 + 1.3) * 0.6 + Math.sin(t * 0.77 + 4.1) * 0.4;
    this.gust = Math.max(0, gn) ** 2 * vReg * 2.4;
    this.wind = base * vReg * 4 * (1 + this.gust);

    for (const st of this.stems) st.update(fixedDt, t, this.wind);

    // Sync pinned anchor nodes to stems
    const nodes = this.nodes;
    const edges = this.edges;
    const tmpP = { x: 0, y: 0, z: 0, r: 0 };
    const fEnergie = Math.exp(-fixedDt * 2.6);
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n.active) continue;
      if (n.pin && n.stemId >= 0) {
        const st = this.stems[n.stemId];
        if (st) {
          st.sample(n.stemS, tmpP);
          n.pinX = tmpP.x; n.pinY = tmpP.y; n.pinZ = tmpP.z;
        }
      }
      n.energy *= fEnergie;
    }

    const h = fixedDt / substeps;
    const invH = 1 / h;
    const invH2 = invH * invH;
    const h2 = h * h;
    const gravY = this.gravity;
    const dampXY = Math.exp(-1.95 * h);
    const dampZ_MA = Math.exp(-1.28 * h);
    const dampZ_FLAG = Math.exp(-2.35 * h);

    // Nœuds et arêtes passent dans des tableaux plats le temps des sous-pas (mêmes opérations, même ordre)
    const actEdges = this._actEdges || (this._actEdges = []);
    const nCount = nodes.length;
    // les rangs restent bons tant que la toile n'a pas changé de forme ; une arête peut s'éteindre ou s'allumer sans prévenir : elle est comparée
    let memes = this._topoVue === this.topoVersion && this._nVus === nCount && this._hors.length === 0;
    let eCount = 0;
    for (let i = 0; i < edges.length; i++) if (edges[i].active) { if (actEdges[eCount] !== edges[i]) { actEdges[eCount] = edges[i]; memes = false; } eCount++; }
    actEdges.length = eCount;
    this._topoVue = this.topoVersion; this._nVus = nCount;
    const grabs = this.grabs.size > 0 ? Array.from(this.grabs.values()) : null;
    const hors = this._hors;
    if (!memes) { hors.length = 0; for (let i = 0; i < nCount; i++) nodes[i]._i = i; }
    const rang = (n) => {
      if (nodes[n._i] === n || hors[n._i - nCount] === n) return n._i;
      hors.push(n); return (n._i = nCount + hors.length - 1);
    };
    if (grabs) { // un fil tenu peut avoir quitté la liste (toile refaite sous le doigt)
      const avant = hors.length;
      for (const gr of grabs) { if (gr.edge) { rang(gr.edge.a); rang(gr.edge.b); } if (gr.node) rang(gr.node); }
      if (hors.length !== avant) memes = false;
    }
    if (!memes) {
      if (this._R.length < 2 * eCount) this._R = new Int32Array(2 * eCount + 256);
      for (let k = 0; k < eCount; k++) { const e = actEdges[k]; this._R[2 * k] = rang(e.a); this._R[2 * k + 1] = rang(e.b); }
    }
    const tot = nCount + hors.length, R = this._R, W = this._w;
    let N, A;
    if (W) {
      if (!memes) this._ordonner(R, eCount, tot);
      this._loger(W, tot, eCount, !memes);
      const pos = this._pos, E = W.E;
      for (let k = 0; k < eCount; k++) {
        const e = actEdges[k], g = pos[k] >> 2, l = 20 * g + (pos[k] & 3);
        if (!memes) { W.EI[l] = 4 * PN * R[2 * k]; W.EI[l + 4] = 4 * PN * R[2 * k + 1]; }
        E[l + 8] = e.rest; E[l + 12] = (e.rest / e.ea) * invH2; W.EI[l + 16] = e.windlass ? -1 : 0;
      }
      N = W.N; A = W.act;
    } else {
      if (this._EI.length < 3 * eCount) { this._EI = new Int32Array(3 * eCount + 384); this._E = new Float64Array(3 * eCount + 384); memes = false; }
      const EI = this._EI, ED = this._E;
      for (let k = 0; k < eCount; k++) {
        const e = actEdges[k], o = 3 * k;
        if (!memes) { EI[o] = PN * R[2 * k]; EI[o + 1] = PN * R[2 * k + 1]; }
        EI[o + 2] = e.windlass ? 1 : 0;
        ED[o] = e.rest; ED[o + 1] = e.ea; ED[o + 2] = (e.rest / e.ea) * invH2;
      }
      if (this._N.length < PN * tot) { this._N = new Float64Array(PN * tot + 1024); this._act = new Int32Array(tot + 80); }
      N = this._N; A = this._act;
    }
    let nAct = 0;
    const breezeZ = this.wind * 520, breezeX = this.wind * 260, gust5 = this.gust * 0.5;
    for (let i = 0; i < tot; i++) {
      const n = i < nCount ? nodes[i] : hors[i - nCount], o = PN * i, w = n.invMass, wh2 = w * h2;
      N[o + 3] = w;
      if (i < nCount && n.active) {
        if (w === 0) { n.x = n.px = n.pinX; n.y = n.py = n.pinY; n.z = n.pz = n.pinZ; }   // tenu : immobile pendant tout le pas
        else A[nAct++] = W ? 4 * o : o;
      }
      N[o] = n.x; N[o + 1] = n.y; N[o + 2] = n.z; N[o + 4] = n.px; N[o + 5] = n.py; N[o + 6] = n.pz;
      // Front de rafale qui traverse la toile ; la voile (surface de soie et de rosée portée par le nœud)
      // prend le vent : la spirale chargée frémit plus que les rayons. Lu une fois par pas : en 1/60 s, un fil ne bouge pas à cette échelle.
      const gust = (0.65 + 0.35 * Math.sin(t * 1.9 + n.x * 0.011 + n.y * 0.009) + gust5 * Math.sin(t * 5.3 + n.x * 0.03 - n.y * 0.02)) * (1 + n.charge * 0.35);
      N[o + 8] = (breezeX * gust + n.fx) * wh2; N[o + 9] = (gravY * (1 + n.charge) + n.fy) * wh2; N[o + 10] = (breezeZ * gust + n.fz) * wh2;
      N[o + 12] = N[o + 13] = dampXY; N[o + 14] = n.role === 'capture' ? dampZ_FLAG : dampZ_MA; N[o + 7] = N[o + 11] = N[o + 15] = 0;   // les quatrièmes places aussi : la mémoire du WebAssembly garde d'anciennes valeurs
    }
    const rendrePos = () => { for (let i = 0; i < nCount; i++) { const n = nodes[i], o = PN * i; n.x = N[o]; n.y = N[o + 1]; n.z = N[o + 2]; } };
    const rendre = () => { // les positions reviennent aux nœuds
      for (let i = 0; i < tot; i++) { const n = i < nCount ? nodes[i] : hors[i - nCount], o = PN * i; n.x = N[o]; n.y = N[o + 1]; n.z = N[o + 2]; n.px = N[o + 4]; n.py = N[o + 5]; n.pz = N[o + 6]; }
    };

    for (let s = 0; s < substeps; s++) {
      // 1) Predict positions (Verlet + time-step invariant anisotropic drag)
      if (W) W.x.predire(0, W.oA, nAct); else this._predire(N, A, nAct);

      // Soft finger pull constraints (multi-touch!)
      if (grabs) {
        for (let g = 0; g < grabs.length; g++) {
          const gr = grabs[g];
          if (gr.barycentric && gr.edge && gr.edge.active) {
            const e = gr.edge, u = gr.t, v = 1 - u, a = PN * e.a._i, b = PN * e.b._i, wa = N[a + 3], wb = N[b + 3];
            const weight = wa * v * v + wb * u * u;
            if (weight > 0) {
              const dx = (gr.wx - (N[a] * v + N[b] * u)) * .42 / weight;
              const dy = (gr.wy - (N[a + 1] * v + N[b + 1] * u)) * .42 / weight;
              const dz = (gr.wz - (N[a + 2] * v + N[b + 2] * u)) * .42 / weight;
              N[a] += dx * wa * v; N[a + 1] += dy * wa * v; N[a + 2] += dz * wa * v;
              N[b] += dx * wb * u; N[b + 1] += dy * wb * u; N[b + 2] += dz * wb * u;
            }
            continue;
          }
          const n = gr.node;
          if (!n || !n.active || n.invMass === 0) continue;
          const k = 0.42, o = PN * n._i;
          N[o] += (gr.wx - N[o]) * k;
          N[o + 1] += (gr.wy - N[o + 1]) * k;
          N[o + 2] += (gr.wz - N[o + 2]) * k;
        }
      }

      // 2) Alternating Gauss-Seidel XPBD unilateral cable relaxation
      for (let it = 0; it < iters; it++) if (W) W.x.relacher(0, W.oE, W.ng, it & 1); else this._relacher(N, this._EI, this._E, eCount, (it & 1) === 1, invH2);

      if (this.signalTransport.packets.length) rendrePos();       // les ondes lisent les longueurs du moment
      else if (sensoryLegs) for (let i = 0; i < 8; i++) {      // sans onde, seules les pattes lisent leur fil
        const leg = sensoryLegs[i], e = leg && !leg.swinging && leg.edge && leg.edge.active ? leg.edge : null;
        if (!e) continue;
        for (let q = 0; q < 2; q++) { const n = q ? e.b : e.a, o = PN * n._i; if (nodes[n._i] === n || hors[n._i - nCount] === n) { n.x = N[o]; n.y = N[o + 1]; n.z = N[o + 2]; } }
      }
      this.signalTransport.step(h);
      if (sensoryLegs) this.ears.sampleSubstep(sensoryLegs, this.signalTransport, h, t - fixedDt + (s + 1) * h, this.hubNode);
    }
    rendre();

    // Clear per-frame external forces & compute velocities + edge strain/energy
    for (let i = 0; i < nCount; i++) {
      const n = nodes[i];
      if (!n.active) continue;
      n.vx = (n.x - n.px) * invH;
      n.vy = (n.y - n.py) * invH;
      n.vz = (n.z - n.pz) * invH;
      n.fx = 0; n.fy = 0; n.fz = 0;
      const spd = hypot3(n.vx, n.vy, n.vz);
      if (spd > 28) n.energy = Math.max(n.energy, clamp((spd - 28) / 260, 0, 1));
    }

    for (let k = 0; k < eCount; k++) {
      const e = actEdges[k], oa = PN * R[2 * k], ob = PN * R[2 * k + 1];
      const len = hypot3(N[ob] - N[oa], N[ob + 1] - N[oa + 1], N[ob + 2] - N[oa + 2]);
      const st = Math.max(0, (len - e.rest) / (e.rest || 1));
      e.strain = lerp(e.strain, clamp(st * 7.5, 0, 1.5), 0.35);
      e.tension = st * e.ea;
      if (e.a.pin && e.a.stemId >= 0) {
        const s = this.stems[e.a.stemId];
        if (s) { s.pullX += (e.b.x - e.a.x) * st * 12; s.pullY += (e.b.y - e.a.y) * st * 12; }
      }
      if (e.b.pin && e.b.stemId >= 0) {
        const s = this.stems[e.b.stemId];
        if (s) { s.pullX += (e.a.x - e.b.x) * st * 12; s.pullY += (e.a.y - e.b.y) * st * 12; }
      }
      if (e.drops) {
        const avgVz = Math.abs(e.a.vz + e.b.vz) * 0.5;
        for (const d of e.drops) {
          d.wobble = lerp(d.wobble, clamp(avgVz * 0.004, 0, 0.55), 0.25);
        }
      }
    }

    // Update live vibration probes for drawer
    const lp = this.lastPluckNode && this.lastPluckNode.active ? Math.abs(this.lastPluckNode.vz) : 0;
    const hp = this.hubNode && this.hubNode.active ? hypot3(this.hubNode.vx, this.hubNode.vy, this.hubNode.vz) : 0;
    this.probeTrans = lerp(this.probeTrans, clamp(lp / 180, 0, 1), 0.22);
    this.probeHub = lerp(this.probeHub, clamp(hp / 85, 0, 1), 0.22);
  }

  projectAll() {
    const out = { x: 0, y: 0, p: 1 };
    const nodes = this.nodes;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n.active) continue;
      worldToScreen(n.x, n.y, n.z, out);
      n.sx = out.x; n.sy = out.y; n.sp = out.p;
    }
  }

  findNearestEdgeScreen(sx, sy, maxPx = 28) {
    let best = null, bestT = 0, bestD2 = maxPx * maxPx;
    const edges = this.edges;
    for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    if (!e.active || e.kind === SILK_DRAG) continue;
    const r = distToSegSq(sx, sy, e.a.sx, e.a.sy, e.b.sx, e.b.sy);
      if (r.d2 < bestD2) { bestD2 = r.d2; best = e; bestT = r.t; }
    }
    return best ? { edge: best, t: bestT, dist: Math.sqrt(bestD2) } : null;
  }

  findNearestNodeWorld(wx, wy, maxD = 26, filter = null) {
    let best = null, bestD2 = maxD * maxD;
    for (const n of this.nodes) {
      if (!n.active) continue;
      if (filter && !filter(n)) continue;
      const dx = n.x - wx, dy = n.y - wy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = n; }
    }
    return best;
  }

  // Approximate free vibrating span length for musical pitch transposition
  freeSpanLength(edge) {
    if (!edge) return 120;
    const st = this.strands.get(edge.strandId);
    if (!st) return edge.rest * 4;
    let sum = 0;
    for (const e of st.edges) if (e.active) sum += e.rest;
    return Math.max(18, sum);
  }

  stats() {
    let ae = 0, jn = 0, rem = 0;
    for (const e of this.edges) if (e.active) ae++;
    for (const n of this.nodes) if (n.active) {
      if (n.isJunction) jn++;
      if (n.remnant) rem++;
    }
    return { ae, jn, rem };
  }
}

// ---------- Contrat : RESEAU (façade stable du réseau, voir CONTRAT.md) ----------
const RESEAU = {
  monde: null, // le WebWorld courant (le moteur y met `world`)
  vider() { this.monde.clearWeb(); },
  noeud(x, y, z = 0, o = {}) {
    const n = this.monde.addNode(x, y, z, o.masse ?? 1, o.role || '');
    if (o.fixe) n.pinToPos(x, y, z);
    return n;
  },
  ancrer(noeud, tige, s) {
    const i = this.monde.stems.indexOf(tige);
    noeud.pinToStem(i >= 0 ? i : tige.id, s, tige);
    return noeud;
  },
  fil(a, b, o = {}) {
    return this.monde.addStrand(a, b, {
      materiau: o.materiau || 'ampullacee', role: o.role || 'fil',
      subdivs: o.segments, segLen: o.longueurSegment, prestress: o.precontrainte,
      radius: o.rayon, sag: o.fleche, alpha: o.alpha, populateDrops: false,
    });
  },
  arete(a, b, o = {}) { return this.fil(a, b, Object.assign({}, o, { segments: 1 })).edges[0]; },
  attacher(brin, x, y) { return this.monde.attachToStrand(brin, x, y, '', false); },
  // Masse ajoutée persistante (proie, objet) ; la rosée s'y ajoute (ar-rosee.js recalcule n.charge)
  charge(noeud, masse) {
    if (!noeud || !(noeud.mass > 0)) return;
    const c = Math.max(0, masse / noeud.mass);
    noeud.charge += c - (noeud.chargeExterne || 0);
    noeud.chargeExterne = c;
  },
  // Charges additives (plusieurs modules peuvent charger le même nœud : harpe, proies…)
  ajouterCharge(noeud, masse) {
    if (!noeud || !(noeud.mass > 0) || !(masse > 0)) return;
    const c = masse / noeud.mass;
    noeud.chargeExterne = (noeud.chargeExterne || 0) + c;
    noeud.charge += c;
  },
  retirerCharge(noeud, masse) {
    if (!noeud || !(noeud.mass > 0) || !(masse > 0)) return;
    const c = Math.min(noeud.chargeExterne || 0, masse / noeud.mass);
    noeud.chargeExterne = (noeud.chargeExterne || 0) - c;
    noeud.charge = Math.max(0, noeud.charge - c);
  },
  chargeArete(arete, t, masse) {
    for (const [n, k] of [[arete.a, 1 - t], [arete.b, t]]) if (n.invMass > 0) this.charge(n, (n.chargeExterne || 0) * n.mass + masse * k);
  },
  impulsion(noeud, dvx, dvy, dvz) { this.monde.impulse(noeud, dvx, dvy, dvz); },
  onde(arete, t, force = 0.5) { this.monde.signalTransport.emit(arete, t, force); },
  couper(arete) { return this.monde.cutEdge(arete, true); },
  reparer() { this.monde.repairWeb(); },
};
