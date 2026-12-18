// Arachnofolies — l'araignée articulée : huit pattes en cinématique inverse 3D ancrées aux fils réels du réseau
// (pas de patinage), marche en tétrapodes alternés, poids réparti sur les fils, posture tête en bas au moyeu,
// alerte et test de traction, dessin à taille réelle (Spider). Morphologie par espèce et masquage : ARAIGNEE.
// Dépend de : ar-outils.js, ar-physique.js.
'use strict';

const LEG_SPECS = [
  // pair, side(-1=L,+1=R), baseAng, restR, sockX, sockY, fem, tib, met, group
  { pair: 0, side: -1, ang: -0.50, r: 28, sx:  6.2, sy: -3.2, l1: 14.5, l2: 14.0, l3: 11.5, grp: 0, thick: 1.85 },
  { pair: 0, side:  1, ang:  0.50, r: 28, sx:  6.2, sy:  3.2, l1: 14.5, l2: 14.0, l3: 11.5, grp: 1, thick: 1.85 },
  { pair: 1, side: -1, ang: -1.16, r: 24, sx:  4.2, sy: -4.2, l1: 12.6, l2: 12.2, l3:  9.8, grp: 1, thick: 1.68 },
  { pair: 1, side:  1, ang:  1.16, r: 24, sx:  4.2, sy:  4.2, l1: 12.6, l2: 12.2, l3:  9.8, grp: 0, thick: 1.68 },
  { pair: 2, side: -1, ang: -1.86, r: 18, sx:  1.6, sy: -4.4, l1:  9.5, l2:  9.2, l3:  7.4, grp: 0, thick: 1.50 },
  { pair: 2, side:  1, ang:  1.86, r: 18, sx:  1.6, sy:  4.4, l1:  9.5, l2:  9.2, l3:  7.4, grp: 1, thick: 1.50 },
  { pair: 3, side: -1, ang: -2.48, r: 26, sx: -0.9, sy: -3.8, l1: 13.5, l2: 13.2, l3: 10.6, grp: 1, thick: 1.72 },
  { pair: 3, side:  1, ang:  2.48, r: 26, sx: -0.9, sy:  3.8, l1: 13.5, l2: 13.2, l3: 10.6, grp: 0, thick: 1.72 },
];

class Spider {
  constructor(world) {
    this.world = world;
    this.x = 0; this.y = 0; this.z = 6;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.angle = Math.PI * 0.5;
    this.abdomenYaw = 0;
    this.abdomenDip = 0;
    this.spinX = 0; this.spinY = 0; this.spinZ = 6;
    this.mouthX = 0; this.mouthY = 0;
    this.scale = 1.0; // échelle du dessin (corps dessiné ≈ 30 unités à 1) ; fixée par la morphologie
    this.morpho = null;
    this.breath = 0;
    this.stepCooldown = 0;
    this.activeGroup = 0;
    this.groupTimer = 0;
    this.alertTimer = 0;
    this.alertAngle = Math.PI * 0.5;
    this.alertSource = null;
    this.pluckTest = 0;
    this.groomTimer = 0;
    this.recycledPellet = 0; // tiny eaten auxiliary silk ball held under chelicerae during stage 6!
    this.mode = 'wait';
    this.legs = LEG_SPECS.map((spec, i) => ({
      id: i,
      spec,
      // Current world foot position
      x: 0, y: 0, z: 0,
      // Anchored physics edge reference (so tarsus rides live silk waves with zero skating!)
      edge: null,
      edgeT: 0.5,
      // Swing state
      swinging: false,
      swingT: 0,
      swingDur: 0.16,
      fromX: 0, fromY: 0, fromZ: 0,
      toX: 0, toY: 0, toZ: 0,
      toEdge: null,
      toEdgeT: 0.5,
      probeSeed: (i * 1.73) % TAU,
      holdLock: 0, // seconds to deliberately keep contact with previous radius
      pullingSilk: false,
    }));
    ARAIGNEE.appliquer(this, 'epeire');
  }

  snapToCue(cue) {
    this.x = cue.x; this.y = cue.y; this.z = (cue.z || 0) + 5.5;
    this.vx = this.vy = this.vz = 0;
    this.angle = cue.angle;
    this.abdomenYaw = cue.abdomenYaw || 0;
    this.abdomenDip = cue.abdomenDip || 0;
    this.mode = cue.mode || 'wait';
    const ca = Math.cos(this.angle), sa = Math.sin(this.angle);
    for (const leg of this.legs) {
      const a = this.angle + leg.spec.ang;
      const r = leg.spec.r * this.scale;
      const tx = this.x + Math.cos(a) * r;
      const ty = this.y + Math.sin(a) * r;
      const snap = this._findBestFoothold(tx, ty, 28, leg.spec.pair, true);
      leg.swinging = false;
      leg.holdLock = 0;
      leg.pullingSilk = false;
      if (snap) {
        leg.edge = snap.edge; leg.edgeT = snap.t;
        leg.x = snap.x; leg.y = snap.y; leg.z = snap.z;
      } else {
        leg.edge = null;
        leg.x = tx; leg.y = ty; leg.z = (cue.z || 0);
      }
    }
    this._updateLandmarks();
  }

  _findBestFoothold(tx, ty, maxDist, pair, preferRadii = false) {
    const edges = this.world.edges;
    let best = null, bestScore = maxDist * maxDist;
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (!e.active || e.kind === SILK_DRAG) continue;
      // Avoid grabbing sticky capture silk when dry radii/aux/frame are right nearby
      const stickyPenalty = e.kind === SILK_FLAG ? 2.1 : 1.0;
      const radBonus = (preferRadii && (e.role === 'radius' || e.role === 'hub')) ? 0.58 : (e.role === 'aux' ? 0.72 : 1.0);
      const r = distToSegSq(tx, ty, e.a.x, e.a.y, e.b.x, e.b.y);
      const score = r.d2 * stickyPenalty * radBonus;
      if (r.d2 <= maxDist * maxDist && score < bestScore) {
        bestScore = score;
        best = {
          edge: e, t: r.t,
          x: lerp(e.a.x, e.b.x, r.t),
          y: lerp(e.a.y, e.b.y, r.t),
          z: lerp(e.a.z, e.b.z, r.t),
        };
      }
    }
    return best;
  }

  notifyVibration(wx, wy, strength, builder) {
    if (strength < 0.28) return;
    const ang = Math.atan2(wy - this.y, wx - this.x);
    if (this.mode === 'wait' || builder.done) {
      this.alertTimer = Math.max(this.alertTimer, clamp(2.0 + strength * 2.2, 2.0, 4.8));
      this.alertAngle = ang;
      this.alertSource = { x: wx, y: wy };
      if (strength > 0.42) this.pluckTest = 0.55;
      this.groomTimer = 0;
    } else if (strength > 0.62) {
      // Mid-weaving strong tug: pause briefly and orient cautiously toward the disturbance!
      builder.alertPause = Math.max(builder.alertPause, 1.35);
      this.alertTimer = 1.6;
      this.alertAngle = ang;
      this.alertSource = { x: wx, y: wy };
    }
  }

  _updateLandmarks() {
    const ca = Math.cos(this.angle), sa = Math.sin(this.angle);
    this.mouthX = this.x + ca * 9.5 * this.scale;
    this.mouthY = this.y + sa * 9.5 * this.scale;
    // Pedicel junction between prosoma and opisthosoma
    const pedX = this.x - ca * 2.5 * this.scale;
    const pedY = this.y - sa * 2.5 * this.scale;
    const abdAng = this.angle + Math.PI + this.abdomenYaw;
    const abdLen = 17.5 * this.scale;
    this.spinX = pedX + Math.cos(abdAng) * abdLen;
    this.spinY = pedY + Math.sin(abdAng) * abdLen;
    this.spinZ = this.z - 2.0 - this.abdomenDip * 6.8;
  }

  update(dt, time, builder) {
    const cue = builder.cue;
    this.mode = cue.mode;
    this.breath = Math.sin(time * 2.4) * 0.5 + 0.5;
    const speedScale = builder.playing && !builder.done ? clamp(builder.speed, 0.2, 6) : 1;
    const kdt = Math.min(dt, 0.05);

    // Subtle recycled auxiliary-silk pellet carried during stage 6
    if (builder.stage === 6 && !builder.done) {
      this.recycledPellet = lerp(this.recycledPellet, 1.0, kdt * 0.8);
    } else {
      this.recycledPellet = lerp(this.recycledPellet, 0.0, kdt * 0.6);
    }

    // Track live alert/orientation timer
    if (this.alertTimer > 0) this.alertTimer = Math.max(0, this.alertTimer - kdt);
    if (this.pluckTest > 0) this.pluckTest = Math.max(0, this.pluckTest - kdt);

    // Subtle grooming when calmly resting at the hub
    if (builder.done && this.alertTimer <= 0) {
      this.groomTimer += kdt;
    } else {
      this.groomTimer = 0;
    }

    // Target body orientation & abdomen articulation
    let targetAng = cue.angle;
    if (builder.done) {
      targetAng = (this.override && this.override.angle != null) ? this.override.angle
        : (this.alertTimer > 0 ? this.alertAngle : Math.PI * 0.5); // head-down at rest!
    } else if (builder.alertPause > 0 && this.alertTimer > 0) {
      targetAng = this.alertAngle;
    }
    const turnRate = builder.done ? 4.8 : (9.5 * clamp(speedScale, 0.35, 3.5));
    this.angle += angleDiff(this.angle, targetAng) * (1 - Math.exp(-kdt * turnRate));
    this.abdomenYaw = lerp(this.abdomenYaw, cue.abdomenYaw || 0, 1 - Math.exp(-kdt * 12));
    this.abdomenDip = lerp(this.abdomenDip, cue.abdomenDip || 0, 1 - Math.exp(-kdt * 14));

    // Update planted legs to ride their live moving silk edges (zero skating!)
    let footSumX = 0, footSumY = 0, footSumZ = 0, planted = 0;
    let swingCount = 0;
    let swingGrp0 = 0, swingGrp1 = 0;
    for (const leg of this.legs) {
      if (leg.holdLock > 0) leg.holdLock = Math.max(0, leg.holdLock - kdt);
      if (leg.swinging) {
        swingCount++;
        if (leg.spec.grp === 0) swingGrp0++; else swingGrp1++;
      } else if (leg.edge && leg.edge.active) {
        leg.x = lerp(leg.edge.a.x, leg.edge.b.x, leg.edgeT);
        leg.y = lerp(leg.edge.a.y, leg.edge.b.y, leg.edgeT);
        leg.z = lerp(leg.edge.a.z, leg.edge.b.z, leg.edgeT);
        footSumX += leg.x; footSumY += leg.y; footSumZ += leg.z;
        planted++;
      } else {
        leg.edge = null;
      }
    }

    // Target body anchor: follows hub node dynamically when resting, or cue while building
    let goalX = cue.x, goalY = cue.y, goalZ = cue.z || 0;
    if (builder.done && (this.override || (this.world.hubNode && this.world.hubNode.active))) {
      // Behaviour target (decided from leg signals only) or the hub at rest
      const ov = this.override || builder.retreatNode || this.world.hubNode;
      goalX = ov.x;
      goalY = ov.y;
      goalZ = ov.z || 0;
      // Subtle forward lunge during alert pluck-test
      if (this.pluckTest > 0) {
        const pull = Math.sin((this.pluckTest / 0.55) * Math.PI) * 3.8;
        goalX -= Math.cos(this.angle) * pull;
        goalY -= Math.sin(this.angle) * pull;
      }
    }

    // Spring-damper body with real weight/inertia coupled to planted legs' vertical sag
    const avgFootZ = planted > 0 ? footSumZ / planted : goalZ;
    const avgFootY = planted > 0 ? footSumY / planted : goalY;
    const hoverZ = 5.4 - this.abdomenDip * 2.2 + this.breath * 0.45;
    const tx = goalX;
    const ty = lerp(goalY, avgFootY, planted >= 4 ? 0.34 : 0.08) + 1.4; // slight gravity hang!
    const tz = lerp(goalZ, avgFootZ, 0.72) + hoverZ;

    const stiff = (builder.done ? 95 : 155 * clamp(speedScale, 0.4, 3.0));
    const damp = (builder.done ? 13.5 : 17.5 * clamp(Math.sqrt(speedScale), 0.6, 2.5));
    this.vx += ((tx - this.x) * stiff - this.vx * damp) * kdt;
    this.vy += ((ty - this.y) * stiff - this.vy * damp) * kdt;
    this.vz += ((tz - this.z) * stiff - this.vz * damp) * kdt;
    this.x += this.vx * kdt;
    this.y += this.vy * kdt;
    this.z += this.vz * kdt;

    // Alternating staggered tetrapod stepping (never all 8 in sync!)
    this.groupTimer += kdt * clamp(speedScale, 0.3, 4);
    if (this.groupTimer > 0.14) { this.groupTimer = 0; this.activeGroup ^= 1; }
    if (this.stepCooldown > 0) this.stepCooldown -= kdt * clamp(speedScale, 0.28, 4.5);

    const bodySpd = Math.hypot(this.vx, this.vy);
    const outSign = (cue.reachTo)
      ? Math.sign(Math.cos(this.angle) * (cue.reachTo.y - this.y) - Math.sin(this.angle) * (cue.reachTo.x - this.x)) || 1
      : 1;

    // Evaluate desired foothold per leg & pick at most 1–2 legs to step at a time
    let bestCand = null, bestErr = 0;
    for (const leg of this.legs) {
      const sp = leg.spec;
      leg.pullingSilk = false;

      // Special heroic posture during capture silk drawing: outer leg IV holds the fresh silk near spinnerets!
      if (cue.pullLeg4 && sp.pair === 3 && sp.side === outSign && !builder.done && builder.alertPause <= 0) {
        leg.pullingSilk = true;
        leg.swinging = false;
        leg.edge = null;
        this._updateLandmarks();
        const da = builder.dragAnchor;
        const sx = da ? lerp(this.spinX, da.x, 0.22) : this.spinX;
        const sy = da ? lerp(this.spinY, da.y, 0.22) : this.spinY;
        const sz = da ? lerp(this.spinZ, da.z || 0, 0.22) : this.spinZ;
        leg.x = lerp(leg.x, sx, 1 - Math.exp(-kdt * 18));
        leg.y = lerp(leg.y, sy, 1 - Math.exp(-kdt * 18));
        leg.z = lerp(leg.z, sz, 1 - Math.exp(-kdt * 18));
        continue;
      }

      if (leg.swinging) {
        leg.swingT += (kdt * clamp(speedScale, 0.22, 5.5)) / leg.swingDur;
        if (leg.toEdge && leg.toEdge.active) {
          leg.toX = lerp(leg.toEdge.a.x, leg.toEdge.b.x, leg.toEdgeT);
          leg.toY = lerp(leg.toEdge.a.y, leg.toEdge.b.y, leg.toEdgeT);
          leg.toZ = lerp(leg.toEdge.a.z, leg.toEdge.b.z, leg.toEdgeT);
        }
        if (leg.swingT >= 1) {
          leg.swinging = false;
          leg.swingT = 0;
          leg.edge = leg.toEdge && leg.toEdge.active ? leg.toEdge : null;
          leg.edgeT = leg.toEdgeT;
          leg.x = leg.toX; leg.y = leg.toY; leg.z = leg.toZ;
          // Crisp tiny landing tap impulse onto the grasped silk thread!
          if (leg.edge && leg.edge.active) {
            const tap = sp.pair === 0 ? 16 : 22;
            this.world.impulse(leg.edge.a, 0, tap * (1 - leg.edgeT), -tap * 0.7 * (1 - leg.edgeT));
            this.world.impulse(leg.edge.b, 0, tap * leg.edgeT, -tap * 0.7 * leg.edgeT);
          }
        } else {
          const u = smoothstep(0, 1, leg.swingT);
          // Delicate tactile probing micro-arc during swing (clearly visible in slow-mo macro!)
          const probe = Math.sin(leg.swingT * Math.PI * 2.2 + leg.probeSeed) * Math.sin(leg.swingT * Math.PI) * (sp.pair === 0 ? 3.2 : 1.5);
          const lift = Math.sin(leg.swingT * Math.PI) * (7.5 + sp.pair * 0.8);
          leg.x = lerp(leg.fromX, leg.toX, u) + probe * Math.cos(this.angle + Math.PI * 0.5);
          leg.y = lerp(leg.fromY, leg.toY, u) + probe * Math.sin(this.angle + Math.PI * 0.5);
          leg.z = lerp(leg.fromZ, leg.toZ, u) + lift;
        }
        continue;
      }

      // Compute ideal anatomical foot location (with lead stride bias & hero void-bridging!)
      const a = this.angle + sp.ang;
      let idealR = sp.r * this.scale * (builder.done ? 1.05 : 0.96);
      if (this.pluckTest > 0 && sp.pair === 0) {
        idealR -= Math.sin((this.pluckTest / 0.55) * Math.PI) * 5.2;
      }
      const lead = clamp(bodySpd * 0.14, 0, 9.5);
      let idealX = this.x + Math.cos(a) * idealR + Math.cos(this.angle) * lead;
      let idealY = this.y + Math.sin(a) * idealR + Math.sin(this.angle) * lead;

      // Subtle idle front-leg grooming sweep when undisturbed at hub
      if (this.groomTimer > 9 && (this.groomTimer % 11) < 2.1 && leg.id === 0) {
        const gp = (this.groomTimer % 11) / 2.1;
        idealX = lerp(idealX, this.mouthX, Math.sin(gp * Math.PI) * 0.55);
        idealY = lerp(idealY, this.mouthY, Math.sin(gp * Math.PI) * 0.55);
      }

      // Hero void-bridging: front outer leg reaches purposefully toward next radius across the gap!
      let searchR = 26;
      if (cue.reachTo && sp.pair === 0 && sp.side === outSign && !builder.done) {
        const dReach = hypot2(cue.reachTo.x - this.x, cue.reachTo.y - this.y);
        if (dReach < 42) {
          idealX = lerp(idealX, cue.reachTo.x, 0.78);
          idealY = lerp(idealY, cue.reachTo.y, 0.78);
          searchR = 22;
        }
      }
      // Opposite rear/mid leg stays anchored on previous radius during the reach!
      if (cue.anchorFrom && sp.pair === 2 && sp.side === outSign && leg.edge && leg.edge.active) {
        const dPrev = hypot2(leg.x - cue.anchorFrom.x, leg.y - cue.anchorFrom.y);
        const dBody = hypot2(leg.x - this.x, leg.y - this.y);
        if (dPrev < 20 && dBody < 34) {
          leg.holdLock = 0.08;
        }
      }

      const err = hypot2(leg.x - idealX, leg.y - idealY);
      const maxStretch = (sp.l1 + sp.l2 + sp.l3) * this.scale * 0.94;
      const sockX = this.x + Math.cos(this.angle) * sp.sx - Math.sin(this.angle) * sp.sy;
      const sockY = this.y + Math.sin(this.angle) * sp.sx + Math.cos(this.angle) * sp.sy;
      const curSpan = hypot2(leg.x - sockX, leg.y - sockY);
      const lostEdge = !leg.edge || !leg.edge.active;
      const thresh = builder.done ? 9.5 : 10.5;
      const urgent = curSpan > maxStretch || err > 28;
      const grpAllowed = (sp.grp === this.activeGroup)
        ? (sp.grp === 0 ? swingGrp1 === 0 : swingGrp0 === 0)
        : urgent;

      if ((err > thresh || lostEdge || urgent) && (urgent || (grpAllowed && leg.holdLock <= 0))) {
        const score = err + (lostEdge ? 14 : 0) + (urgent ? 30 : 0);
        if (score > bestErr) {
          bestErr = score;
          bestCand = { leg, idealX, idealY, searchR, urgent };
        }
      }
    }

    if (bestCand && (bestCand.urgent || (this.stepCooldown <= 0 && swingCount < 3))) {
      const { leg, idealX, idealY, searchR } = bestCand;
      const snap = this._findBestFoothold(idealX, idealY, searchR, leg.spec.pair, builder.done || cue.mode === 'walk');
      leg.swinging = true;
      leg.swingT = 0;
      leg.swingDur = (leg.spec.pair === 0 ? 0.19 : 0.145) + (leg.id % 3) * 0.014;
      leg.fromX = leg.x; leg.fromY = leg.y; leg.fromZ = leg.z;
      if (snap) {
        leg.toEdge = snap.edge; leg.toEdgeT = snap.t;
        leg.toX = snap.x; leg.toY = snap.y; leg.toZ = snap.z;
      } else {
        leg.toEdge = null;
        leg.toX = idealX; leg.toY = idealY; leg.toZ = goalZ;
      }
      this.stepCooldown = 0.042;
    }

    this._updateLandmarks();

    // During attachment contact phase, gently nudge spinnerets right toward p1 for crisp precision
    if (cue.spinneretTo && cue.attachPhase > 0.36 && cue.attachPhase < 0.74) {
      const blend = Math.sin(((cue.attachPhase - 0.36) / 0.38) * Math.PI) * 0.78;
      this.spinX = lerp(this.spinX, cue.spinneretTo.x, blend);
      this.spinY = lerp(this.spinY, cue.spinneretTo.y, blend);
      this.spinZ = lerp(this.spinZ, cue.spinneretTo.z || 0, blend);
    }

    // Apply spider's genuine physical weight across all planted tarsus edges!
    const totalWeightY = 26000 * this.scale * this.scale;
    const totalWeightZ = 2200 + (cue.mode === 'attach' ? -cue.abdomenDip * 8500 : 0);
    if (planted > 0) {
      const perY = totalWeightY / planted;
      const perZ = totalWeightZ / planted;
      for (const leg of this.legs) {
        if (!leg.swinging && leg.edge && leg.edge.active) {
          const e = leg.edge, t = leg.edgeT;
          e.a.fy += perY * (1 - t); e.b.fy += perY * t;
          e.a.fz += perZ * (1 - t); e.b.fz += perZ * t;
        }
      }
    } else if (builder.done && this.world.hubNode && this.world.hubNode.active) {
      this.world.hubNode.fy += totalWeightY;
    }
  }

  // Analytical 3-segment arched 3D leg IK (socket -> knee(femur-patella) -> ankle(tibia-meta) -> tarsus)
  _solveLeg3D(leg) {
    const sp = leg.spec;
    const ca = Math.cos(this.angle), sa = Math.sin(this.angle);
    const sx = this.x + (ca * sp.sx - sa * sp.sy) * this.scale;
    const sy = this.y + (sa * sp.sx + ca * sp.sy) * this.scale;
    const sz = this.z - 0.8;

    const fx = leg.x, fy = leg.y, fz = leg.z;
    const dx = fx - sx, dy = fy - sy, dz = fz - sz;
    const horiz = Math.max(2, Math.hypot(dx, dy));
    const ux = dx / horiz, uy = dy / horiz;

    const L1 = sp.l1 * this.scale;
    const L2 = sp.l2 * this.scale;
    const L3 = sp.l3 * this.scale;
    const reach = L1 + L2 + L3;
    const slack = clamp(1 - horiz / reach, 0.08, 0.85);

    // Classic high arched arachnid knee lifting toward camera (+z)
    const kneeFrac = clamp(L1 / reach * 1.18, 0.28, 0.48);
    const kneeZ = Math.max(sz, fz) + (6.5 + slack * 15.5) * this.scale * (sp.pair === 2 ? 0.72 : 1.0);
    // Subtle natural splay bend perpendicular to leg axis
    const splay = sp.side * (sp.pair <= 1 ? -1 : 1) * (1.4 + slack * 2.2);
    const kx = sx + ux * horiz * kneeFrac - uy * splay;
    const ky = sy + uy * horiz * kneeFrac + ux * splay;
    const kz = kneeZ;

    // Ankle (tibia -> metatarsus) tapering gently downward
    const ankFrac = 0.72;
    const ax = sx + ux * horiz * ankFrac - uy * splay * 0.4;
    const ay = sy + uy * horiz * ankFrac + ux * splay * 0.4;
    const az = lerp(kz, fz, 0.62) + slack * 2.2;

    return {
      s: { x: sx, y: sy, z: sz },
      k: { x: kx, y: ky, z: kz },
      a: { x: ax, y: ay, z: az },
      f: { x: fx, y: fy, z: fz },
    };
  }

  _drawLegSegment(ctx, p0, p1, w0, w1, bands, sunDirX, sunDirY, showHairs, seed) {
    const dx = p1.x - p0.x, dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.4) return;
    const ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(p0.x, p0.y);
    ctx.rotate(ang);

    // Fine bristles / macrosetae (LOD: shown when zoomed close enough to appreciate)
    if (showHairs && len > 5.5) {
      const nHairs = clamp(Math.floor(len / 4.2), 2, 10);
      ctx.lineWidth = Math.max(0.45, Math.min(1.0, cam.zoom * 0.28));
      for (let i = 1; i <= nHairs; i++) {
        const u = i / (nHairs + 1);
        const hx = u * len;
        const hw = lerp(w0, w1, u) * 0.5;
        const hLen = lerp(w0, w1, u) * (0.95 + ((i * 37 + seed) % 7) * 0.14);
        for (const sgn of [-1, 1]) {
          const ha = sgn * (0.58 + ((i * 19 + seed) % 5) * 0.08);
          ctx.strokeStyle = sgn * (Math.cos(ang) * sunDirY - Math.sin(ang) * sunDirX) > 0
            ? 'rgba(246,204,132,0.48)' : 'rgba(56,28,12,0.52)';
          ctx.beginPath();
          ctx.moveTo(hx, sgn * hw * 0.85);
          ctx.lineTo(hx + Math.cos(ha) * hLen, sgn * hw + Math.sin(ha) * hLen);
          ctx.stroke();
        }
      }
    }

    // Tapered cylindrical silhouette
    ctx.beginPath();
    ctx.moveTo(0, -w0 * 0.5);
    ctx.lineTo(len, -w1 * 0.5);
    ctx.arc(len, 0, w1 * 0.5, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.lineTo(0, w0 * 0.5);
    ctx.arc(0, 0, w0 * 0.5, Math.PI * 0.5, -Math.PI * 0.5);
    ctx.closePath();

    // Base amber-ochre translucent chitin gradient across bands
    const grad = ctx.createLinearGradient(0, 0, len, 0);
    const pc = this.morpho.couleurs.patte;
    grad.addColorStop(0, pc[2]);
    for (let i = 0; i < bands.length; i++) {
      const [pos, dark] = bands[i];
      grad.addColorStop(clamp(pos, 0.02, 0.98), dark ? pc[1] : pc[0]);
    }
    grad.addColorStop(1, pc[2]);
    ctx.fillStyle = grad;
    ctx.fill();

    // Cross-sectional 3D cylindrical rim light facing dawn sun
    const nDotL = -Math.sin(ang) * sunDirX + Math.cos(ang) * sunDirY;
    const rimSide = nDotL >= 0 ? 1 : -1;
    const cGrad = ctx.createLinearGradient(0, -rimSide * w0 * 0.55, 0, rimSide * w0 * 0.55);
    cGrad.addColorStop(0, 'rgba(18,7,2,0.58)');
    cGrad.addColorStop(0.55, 'rgba(255,190,110,0.0)');
    cGrad.addColorStop(0.86, 'rgba(255,214,136,0.46)');
    cGrad.addColorStop(1, 'rgba(255,244,205,0.62)');
    ctx.fillStyle = cGrad;
    ctx.fill();

    ctx.restore();
  }

  draw(ctx, time) {
    if (ARAIGNEE.masquee()) { ARAIGNEE.dessinerLumiere(ctx, this, time); return; }
    const sun = sunScreenUV();
    const bs = worldToScreen(this.x, this.y, this.z);
    const zScale = cam.zoom * bs.p * this.scale;
    const sdx = sun.x * cam.w - bs.x, sdy = sun.y * cam.h - bs.y;
    const sdl = Math.hypot(sdx, sdy) || 1;
    const sunDirX = sdx / sdl, sunDirY = sdy / sdl;
    const showHairs = zScale > 0.72;

    // 1) Draw all 8 articulated legs (projected joints from 3D IK)
    const joints = this.legs.map(leg => {
      const ik = this._solveLeg3D(leg);
      return {
        leg,
        s: worldToScreen(ik.s.x, ik.s.y, ik.s.z),
        k: worldToScreen(ik.k.x, ik.k.y, ik.k.z),
        a: worldToScreen(ik.a.x, ik.a.y, ik.a.z),
        f: worldToScreen(ik.f.x, ik.f.y, ik.f.z),
      };
    });

    // Subtle soft ambient occlusion shadow cast on silk behind spider
    ctx.save();
    ctx.translate(bs.x - sunDirX * 3.5 * zScale, bs.y - sunDirY * 3.5 * zScale);
    ctx.rotate(this.angle);
    const sh = ctx.createRadialGradient(-6 * zScale, 0, 2 * zScale, -4 * zScale, 0, 22 * zScale);
    sh.addColorStop(0, 'rgba(4,8,6,0.28)');
    sh.addColorStop(1, 'rgba(4,8,6,0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(-5 * zScale, 0, 22 * zScale, 15 * zScale, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Draw legs behind body first (femur -> patella/tibia -> metatarsus/tarsus)
    for (const j of joints) {
      const th = j.leg.spec.thick * zScale;
      const seed = j.leg.id * 13;
      this._drawLegSegment(ctx, j.s, j.k, th * 1.12, th * 0.88,
        [[0.22, false], [0.48, true], [0.68, false], [0.88, true]], sunDirX, sunDirY, showHairs, seed);
      this._drawLegSegment(ctx, j.k, j.a, th * 0.84, th * 0.52,
        [[0.14, true], [0.36, false], [0.58, true], [0.78, false], [0.92, true]], sunDirX, sunDirY, showHairs, seed + 5);
      this._drawLegSegment(ctx, j.a, j.f, th * 0.48, Math.max(0.7, th * 0.19),
        [[0.30, false], [0.58, true], [0.82, false]], sunDirX, sunDirY, showHairs && zScale > 1.35, seed + 9);

      // Tiny glossy patella & tibia joint highlights
      if (zScale > 0.65) {
        ctx.fillStyle = 'rgba(255,220,152,0.52)';
        ctx.beginPath();
        ctx.arc(j.k.x + sunDirX * th * 0.18, j.k.y + sunDirY * th * 0.18, Math.max(0.7, th * 0.24), 0, TAU);
        ctx.fill();
      }
      // Distinct tarsal claw contact & grip highlight when clasped on a real silk thread
      if (!j.leg.swinging && j.leg.edge && zScale > 0.9) {
        ctx.fillStyle = 'rgba(38,16,6,0.72)';
        ctx.beginPath();
        ctx.arc(j.f.x, j.f.y, Math.max(0.9, 1.05 * zScale), 0, TAU);
        ctx.fill();
        if (zScale > 1.8) {
          ctx.fillStyle = 'rgba(255,244,205,0.6)';
          ctx.beginPath();
          ctx.arc(j.f.x + sunDirX * 0.5 * zScale, j.f.y + sunDirY * 0.5 * zScale, 0.42 * zScale, 0, TAU);
          ctx.fill();
        }
      }
    }

    // 2) Pedipalps (front sensory pair flanking chelicerae)
    const ca = Math.cos(this.angle), sa = Math.sin(this.angle);
    for (const sgn of [-1, 1]) {
      const p0 = worldToScreen(this.x + (ca * 7.5 - sa * sgn * 2.2) * this.scale, this.y + (sa * 7.5 + ca * sgn * 2.2) * this.scale, this.z - 0.5);
      const wiggle = Math.sin(time * 4.2 + sgn) * 0.35;
      const p1 = worldToScreen(this.x + (ca * 12.2 - sa * (sgn * 3.1 + wiggle)) * this.scale, this.y + (sa * 12.2 + ca * (sgn * 3.1 + wiggle)) * this.scale, this.z - 1.2);
      this._drawLegSegment(ctx, p0, p1, 1.45 * zScale, 0.65 * zScale, [[0.35, false], [0.7, true]], sunDirX, sunDirY, false, sgn + 30);
    }

    // Tiny recycled ball of auxiliary silk tucked beneath chelicerae during stage 6!
    if (this.recycledPellet > 0.1 && zScale > 1.05) {
      const mp = worldToScreen(this.mouthX + ca * 0.8, this.mouthY + sa * 0.8, this.z - 1.6);
      const pr = 1.65 * this.recycledPellet * zScale;
      ctx.fillStyle = `rgba(242,238,224,${0.72 * this.recycledPellet})`;
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, pr, 0, TAU);
      ctx.fill();
    }

    // 3) Opisthosoma (plump shouldered abdomen with dorsal folium & iconic diadem cross!)
    const pedW = { x: this.x - ca * 2.0 * this.scale, y: this.y - sa * 2.0 * this.scale, z: this.z + 0.6 };
    const pedS = worldToScreen(pedW.x, pedW.y, pedW.z);
    const abdAng = this.angle + Math.PI + this.abdomenYaw;
    const localSunX = Math.cos(-abdAng) * sunDirX - Math.sin(-abdAng) * sunDirY;
    const localSunY = Math.sin(-abdAng) * sunDirX + Math.cos(-abdAng) * sunDirY;

    ctx.save();
    ctx.translate(pedS.x, pedS.y);
    ctx.rotate(abdAng);
    const s = zScale * (1 + this.breath * 0.022);
    const dipSquash = 1 - this.abdomenDip * 0.08;
    const fa = this.morpho.forme === 'allongee' ? [1.35, 0.78] : (this.morpho.forme === 'ronde' ? [0.92, 1.12] : (this.morpho.forme === 'argiope' ? [1.18, 0.95] : [1, 1]));
    ctx.scale(dipSquash * fa[0], fa[1]);

    // Spinneret rosette at posterior tip (exact origin of drawn silk!)
    const spTipX = 17.6 * s;
    ctx.fillStyle = '#3b1908';
    ctx.beginPath();
    ctx.ellipse(spTipX, -1.0 * s, 1.9 * s, 1.15 * s, 0.25, 0, TAU);
    ctx.ellipse(spTipX,  1.0 * s, 1.9 * s, 1.15 * s, -0.25, 0, TAU);
    ctx.fill();
    if (this.mode === 'attach' || this.mode === 'walk' || this.mode === 'drift') {
      ctx.fillStyle = 'rgba(255,248,220,0.85)';
      ctx.beginPath();
      ctx.arc(spTipX + 1.1 * s, 0, Math.max(0.7, 0.9 * s), 0, TAU);
      ctx.fill();
    }

    // Heart-teardrop abdomen outline with subtle anterior shoulder humps
    const traceAbdomen = () => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(0.8 * s, -6.4 * s, 4.6 * s, -9.8 * s, 7.6 * s, -9.1 * s); // left shoulder hump
      ctx.bezierCurveTo(11.8 * s, -8.2 * s, 16.2 * s, -4.4 * s, 17.4 * s, 0);
      ctx.bezierCurveTo(16.2 * s,  4.4 * s, 11.8 * s,  8.2 * s, 7.6 * s,  9.1 * s); // right shoulder hump
      ctx.bezierCurveTo(4.6 * s,  9.8 * s, 0.8 * s,  6.4 * s, 0, 0);
      ctx.closePath();
    };

    // Base warm golden-chestnut dorsal volume
    traceAbdomen();
    const abdGrad = ctx.createRadialGradient(
      8.0 * s + localSunX * 3.8 * s, localSunY * 3.8 * s, 1.0 * s,
      8.6 * s, 0, 12.2 * s
    );
    const ac = this.morpho.couleurs.abdomen;
    abdGrad.addColorStop(0.00, ac[0]);
    abdGrad.addColorStop(0.38, ac[1]);
    abdGrad.addColorStop(0.74, ac[2]);
    abdGrad.addColorStop(1.00, ac[3]);
    ctx.fillStyle = abdGrad;
    ctx.fill();

    // Clip markings neatly inside abdomen silhouette
    ctx.save();
    traceAbdomen();
    ctx.clip();

    const motif = this.morpho.motif;
    if (typeof motif === 'function') motif(ctx, s, { localSunX, localSunY, time, spider: this });
    else if (motif === 'croix') {
    // Scalloped darker chestnut dorsal folium (leaf pattern)
    ctx.fillStyle = 'rgba(54,23,8,0.48)';
    ctx.beginPath();
    ctx.moveTo(4.8 * s, -5.6 * s);
    ctx.quadraticCurveTo(7.5 * s, -4.0 * s, 8.8 * s, -5.8 * s);
    ctx.quadraticCurveTo(11.2 * s, -4.2 * s, 12.6 * s, -4.8 * s);
    ctx.quadraticCurveTo(15.0 * s, -2.2 * s, 16.8 * s, 0);
    ctx.quadraticCurveTo(15.0 * s,  2.2 * s, 12.6 * s,  4.8 * s);
    ctx.quadraticCurveTo(11.2 * s,  4.2 * s, 8.8 * s,  5.8 * s);
    ctx.quadraticCurveTo(7.5 * s,  4.0 * s, 4.8 * s,  5.6 * s);
    ctx.quadraticCurveTo(3.2 * s,  2.5 * s, 3.6 * s, 0);
    ctx.quadraticCurveTo(3.2 * s, -2.5 * s, 4.8 * s, -5.6 * s);
    ctx.fill();

    // Subtle warm flank mottling
    ctx.fillStyle = 'rgba(226,162,92,0.22)';
    for (let i = 0; i < 6; i++) {
      const mx = (3.4 + i * 2.1) * s;
      const my = (6.8 - i * 0.62) * s;
      ctx.beginPath();
      ctx.ellipse(mx, -my, 1.4 * s, 0.7 * s, 0.35, 0, TAU);
      ctx.ellipse(mx,  my, 1.4 * s, 0.7 * s, -0.35, 0, TAU);
      ctx.fill();
    }

    // Iconic creamy-ivory guanine cross / diadem spots (organic broken spots, never a rigid +!)
    const drawSpot = (x, y, rx, ry, rot = 0, alpha = 0.92) => {
      ctx.save();
      ctx.translate(x * s, y * s);
      ctx.rotate(rot);
      ctx.fillStyle = `rgba(42,18,6,${alpha * 0.45})`;
      ctx.beginPath(); ctx.ellipse(0.15 * s, 0.15 * s, rx * s * 1.18, ry * s * 1.18, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(250,240,214,${alpha})`;
      ctx.beginPath(); ctx.ellipse(0, 0, rx * s, ry * s, 0, 0, TAU); ctx.fill();
      ctx.restore();
    };
    // Anterior median elongated tear-spot
    drawSpot(4.6, 0, 1.95, 0.92, 0, 0.95);
    // Lateral cross arms (slightly tilted ovoids)
    drawSpot(7.6, -2.85, 1.65, 0.95, -0.22, 0.95);
    drawSpot(7.6,  2.85, 1.65, 0.95,  0.22, 0.95);
    // Center bright ivory knot
    drawSpot(7.7, 0, 1.15, 0.85, 0, 0.88);
    // Posterior longitudinal series (tapering toward spinnerets)
    drawSpot(10.8, 0, 1.9, 0.88, 0, 0.93);
    drawSpot(13.8, 0, 1.35, 0.62, 0, 0.82);
    drawSpot(15.8, 0, 0.8, 0.40, 0, 0.65);
    // Flanking tiny diadem pearls & shoulder highlights
    drawSpot(5.4, -5.8, 0.72, 0.44, 0.4, 0.62);
    drawSpot(5.4,  5.8, 0.72, 0.44, -0.4, 0.62);
    drawSpot(11.1, -2.7, 0.62, 0.36, -0.3, 0.56);
    drawSpot(11.1,  2.7, 0.62, 0.36,  0.3, 0.56);
    drawSpot(13.6, -1.8, 0.48, 0.28, -0.2, 0.45);
    drawSpot(13.6,  1.8, 0.48, 0.28,  0.2, 0.45);

    } else ARAIGNEE.dessinerMotif(ctx, s, motif, this.morpho);

    // Subsurface scattering golden translucent backlit rim!
    const rimGrad = ctx.createRadialGradient(
      8.5 * s - localSunX * 2.5 * s, -localSunY * 2.5 * s, 5.2 * s,
      8.5 * s, 0, 10.6 * s
    );
    rimGrad.addColorStop(0.55, 'rgba(255,155,48,0)');
    rimGrad.addColorStop(0.86, 'rgba(255,178,72,0.34)');
    rimGrad.addColorStop(1.00, 'rgba(255,232,160,0.62)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(-2 * s, -12 * s, 22 * s, 24 * s);

    // Soft glossy dorsal sheen
    ctx.fillStyle = 'rgba(255,244,218,0.16)';
    ctx.beginPath();
    ctx.ellipse(6.5 * s + localSunX * 1.4 * s, localSunY * 2.2 * s, 4.2 * s, 2.0 * s, localSunY * 0.25, 0, TAU);
    ctx.fill();
    ctx.restore(); // end clip

    // Fine backlit fuzzy hairs along abdomen rim in close-up
    if (zScale > 1.25) {
      ctx.strokeStyle = 'rgba(252,218,154,0.42)';
      ctx.lineWidth = Math.max(0.45, 0.28 * zScale);
      for (let i = 0; i < 14; i++) {
        const u = (i + 0.5) / 14;
        const hx = (1.5 + u * 14.8) * s;
        const hy = Math.sin(u * Math.PI) * 8.9 * s * (1 - u * 0.22);
        for (const sgn of [-1, 1]) {
          const lit = sgn * localSunY > -0.25;
          if (!lit && (i & 1)) continue;
          ctx.beginPath();
          ctx.moveTo(hx, sgn * hy * 0.96);
          ctx.lineTo(hx + 0.9 * s, sgn * (hy + 1.15 * s));
          ctx.stroke();
        }
      }
    }
    ctx.restore(); // end abdomen

    // 4) Prosoma (cephalothorax) — pear-shaped, pale silky pubescence flanks & jewel eyes
    ctx.save();
    ctx.translate(bs.x, bs.y);
    ctx.rotate(this.angle);
    const ps = zScale;
    const lSunX = ca * sunDirX + sa * sunDirY;
    const lSunY = -sa * sunDirX + ca * sunDirY;

    ctx.beginPath();
    ctx.moveTo(-2.6 * ps, 0);
    ctx.bezierCurveTo(-2.2 * ps, -4.4 * ps, 1.8 * ps, -5.6 * ps, 5.2 * ps, -4.0 * ps);
    ctx.bezierCurveTo(7.4 * ps, -2.8 * ps, 9.0 * ps, -1.6 * ps, 9.3 * ps, 0);
    ctx.bezierCurveTo(9.0 * ps,  1.6 * ps, 7.4 * ps,  2.8 * ps, 5.2 * ps,  4.0 * ps);
    ctx.bezierCurveTo(1.8 * ps,  5.6 * ps, -2.2 * ps, 4.4 * ps, -2.6 * ps, 0);
    ctx.closePath();

    const pGrad = ctx.createRadialGradient(
      3.4 * ps + lSunX * 1.8 * ps, lSunY * 1.8 * ps, 0.5 * ps,
      3.4 * ps, 0, 6.8 * ps
    );
    const pcol = this.morpho.couleurs.prosome;
    pGrad.addColorStop(0, pcol[0]);
    pGrad.addColorStop(0.5, pcol[1]);
    pGrad.addColorStop(0.88, pcol[2]);
    pGrad.addColorStop(1, pcol[3]);
    ctx.fillStyle = pGrad;
    ctx.fill();

    // Pale silvery-cream fine hairs along cephalothorax sides & dark median stripe
    ctx.fillStyle = 'rgba(244,228,196,0.28)';
    ctx.beginPath();
    ctx.ellipse(2.6 * ps, -2.9 * ps, 3.0 * ps, 0.85 * ps, -0.18, 0, TAU);
    ctx.ellipse(2.6 * ps,  2.9 * ps, 3.0 * ps, 0.85 * ps,  0.18, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(32,12,4,0.48)';
    ctx.beginPath();
    ctx.ellipse(2.8 * ps, 0, 4.6 * ps, 0.9 * ps, 0, 0, TAU);
    ctx.fill();

    // Backlit rim on carapace
    ctx.strokeStyle = 'rgba(255,222,150,0.42)';
    ctx.lineWidth = Math.max(0.6, 0.45 * ps);
    ctx.stroke();

    // Cluster of tiny glossy dark ocelli (eyes) with golden morning catchlights in close-up!
    if (ps > 0.85) {
      const eyes = [
        [8.4, -0.85, 0.58], [8.4, 0.85, 0.58],
        [7.4, -0.75, 0.48], [7.4, 0.75, 0.48],
        [7.6, -2.05, 0.44], [7.6, 2.05, 0.44],
      ];
      for (const [ex, ey, er] of eyes) {
        ctx.fillStyle = '#0e0704';
        ctx.beginPath();
        ctx.arc(ex * ps, ey * ps, er * ps, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,248,218,0.92)';
        ctx.beginPath();
        ctx.arc((ex + er * 0.28) * ps, (ey - er * 0.28) * ps, Math.max(0.35, er * 0.32 * ps), 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
// ---------- Compressed State Storage (CompressionStream / DecompressionStream) ----------
async function compressJSON(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream === 'function') {
    const cs = new CompressionStream('gzip');
    const w = cs.writable.getWriter();
    w.write(bytes); w.close();
    const buf = await new Response(cs.readable).arrayBuffer();
    const arr = new Uint8Array(buf);
    let bin = ''; for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return 'gz:' + btoa(bin);
  }
  return 'raw:' + JSON.stringify(obj);
}
async function decompressJSON(str) {
  if (!str) return null;
  if (str.startsWith('gz:') && typeof DecompressionStream === 'function') {
    const bin = atob(str.slice(3));
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const ds = new DecompressionStream('gzip');
    const w = ds.writable.getWriter();
    w.write(arr); w.close();
    const txt = await new Response(ds.readable).text();
    return JSON.parse(txt);
  }
  if (str.startsWith('raw:')) return JSON.parse(str.slice(4));
  return JSON.parse(str);
}

// ---------- Minimal Offline PKZIP (STORE, no external lib) ----------

// ---------- Contrat : ARAIGNEE (morphologies par espèce, masquage) ----------
const ARAIGNEE = {
  // corps : longueur du corps de la femelle adulte (mm) ; le dessin mesure ≈ 30 unités à l'échelle 1 (1 u ≈ 0,7 mm)
  MORPHOS: {
    epeire: {
      nom: 'Épeire diadème', corps: 14, forme: 'epeire', motif: 'croix', pattes: [1, 1, 1, 1],
      couleurs: { abdomen: ['#df9952', '#b5682a', '#6d3512', '#2e1305'], prosome: ['#c6884c', '#86481c', '#3f1c08', '#220e03'], patte: ['#c98a47', '#3c1c09', '#4c260e'] },
    },
    argiope: {
      nom: 'Argiope frelon', corps: 16, forme: 'argiope', motif: 'argiope', pattes: [1.12, 1.08, 0.9, 1.05],
      couleurs: { abdomen: ['#fff3a8', '#f2d43a', '#b8961e', '#3a2c08'], prosome: ['#f4ecd6', '#c9bc96', '#6e6446', '#2a2616'], patte: ['#e8d9a0', '#1c160c', '#3a3020'] },
    },
    zygielle: {
      nom: 'Zygielle des fenêtres', corps: 7, forme: 'allongee', motif: 'feuille', pattes: [1.1, 1.05, 0.95, 1.0],
      couleurs: { abdomen: ['#e8e4d8', '#b9b2a0', '#6f6656', '#2e2a22'], prosome: ['#b8a07a', '#7e6a4a', '#3e3424', '#1e1a12'], patte: ['#c8b48a', '#4e4232', '#5a4c38'] },
    },
    uloboride: {
      nom: 'Uloboride', corps: 5, forme: 'allongee', motif: 'bandes', pattes: [1.4, 1.0, 0.8, 0.95],
      couleurs: { abdomen: ['#d8ccb4', '#a8987c', '#6a5c46', '#2e2820'], prosome: ['#c2b090', '#8a7858', '#4a3e2c', '#221c14'], patte: ['#cdbb98', '#5a4a36', '#6a5840'] },
    },
    nephile: {
      nom: 'Néphile dorée', corps: 35, forme: 'allongee', motif: 'bandes', pattes: [1.4, 1.3, 0.9, 1.25],
      couleurs: { abdomen: ['#f4e6b0', '#cdb46a', '#7a6232', '#2e2410'], prosome: ['#e0d8c0', '#9a8e6c', '#4c4430', '#1e1a10'], patte: ['#d6a63a', '#2a1c08', '#4a3410'] },
    },
  },
  appliquer(sp, morpho) {
    const m = typeof morpho === 'string' ? (this.MORPHOS[morpho] || this.MORPHOS.epeire) : (morpho || this.MORPHOS.epeire);
    sp.morpho = Object.assign({}, this.MORPHOS.epeire, m, { couleurs: Object.assign({}, this.MORPHOS.epeire.couleurs, m.couleurs || {}) });
    sp.scale = (sp.morpho.corps / 0.7) / 30;
    // longueurs de pattes par paire (spécifications copiées pour ne pas toucher LEG_SPECS)
    const k = sp.morpho.pattes || [1, 1, 1, 1];
    if (sp.legs) for (const leg of sp.legs) {
      const base = LEG_SPECS[leg.id];
      leg.spec = Object.assign({}, base, { l1: base.l1 * k[base.pair], l2: base.l2 * k[base.pair], l3: base.l3 * k[base.pair], r: base.r * (0.6 + 0.4 * k[base.pair]) });
    }
    return sp;
  },
  creer(morpho, monde = world) {
    const sp = new Spider(monde);
    this.appliquer(sp, morpho);
    return sp;
  },
  // Pilote minimal pour une araignée sans chantier (scènes de nappes, de terriers…)
  pilote() {
    return { cue: { x: 0, y: 0, z: 0, angle: Math.PI * 0.5, mode: 'wait', abdomenYaw: 0, abdomenDip: 0, attachPhase: 0, reachTo: null, anchorFrom: null, pullLeg4: false, spinneretTo: null },
      done: false, playing: true, speed: 1, stage: 0, alertPause: 0, dragAnchor: null, dragKind: SILK_DRAG, retreatNode: null };
  },
  masquee() { return !!AR.reglages.araigneesMasquees; },
  // À la place de l'araignée : un point de lumière doux (les fils et le chantier restent)
  dessinerLumiere(ctx, sp, time) {
    const p = worldToScreen(sp.x, sp.y, sp.z);
    const r = clamp(3.5 * cam.zoom, 2.5, 9);
    const a = 0.55 + 0.15 * Math.sin(time * 1.7);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.2);
    g.addColorStop(0, `rgba(255,246,220,${a})`);
    g.addColorStop(0.35, `rgba(255,228,170,${a * 0.45})`);
    g.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.2, 0, TAU); ctx.fill();
  },
  // Motifs dorsaux simples (repère de l'abdomen : x de 0 au pédicelle à 17,4 aux filières, y ±9)
  dessinerMotif(ctx, s, motif, m) {
    if (motif === 'argiope') {
      // bandes transversales noires sur fond jaune, liseré blanc vers l'avant
      ctx.fillStyle = 'rgba(250,248,236,0.85)';
      ctx.fillRect(0.5 * s, -10 * s, 2.6 * s, 20 * s);
      ctx.fillStyle = 'rgba(14,12,8,0.86)';
      for (let i = 0; i < 6; i++) {
        const x = (4.2 + i * 2.15) * s;
        ctx.beginPath();
        ctx.moveTo(x, -10 * s);
        for (let k = -4; k <= 4; k++) ctx.lineTo(x + (k % 2 ? 0.55 : -0.2) * s, k * 2.5 * s);
        ctx.lineTo(x + 0.9 * s, 10 * s); ctx.lineTo(x + 0.9 * s, -10 * s);
        ctx.fill();
      }
    } else if (motif === 'feuille') {
      // folium argenté en feuille avec bord sombre (zygielle)
      ctx.fillStyle = 'rgba(70,58,44,0.55)';
      ctx.beginPath();
      ctx.moveTo(2.5 * s, 0);
      ctx.bezierCurveTo(5 * s, -6.5 * s, 12 * s, -5 * s, 17 * s, 0);
      ctx.bezierCurveTo(12 * s, 5 * s, 5 * s, 6.5 * s, 2.5 * s, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(236,232,222,0.55)';
      ctx.beginPath();
      ctx.moveTo(3.5 * s, 0);
      ctx.bezierCurveTo(6 * s, -4.2 * s, 11 * s, -3.2 * s, 15 * s, 0);
      ctx.bezierCurveTo(11 * s, 3.2 * s, 6 * s, 4.2 * s, 3.5 * s, 0);
      ctx.fill();
    } else if (motif === 'bandes') {
      ctx.strokeStyle = 'rgba(30,24,16,0.45)';
      ctx.lineWidth = 1.1 * s;
      for (const y of [-3.2, 3.2]) { ctx.beginPath(); ctx.moveTo(2 * s, y * s); ctx.quadraticCurveTo(9 * s, y * 1.3 * s, 16.5 * s, y * 0.2 * s); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(250,244,226,0.35)';
      ctx.lineWidth = 0.7 * s;
      ctx.beginPath(); ctx.moveTo(2 * s, 0); ctx.lineTo(16.5 * s, 0); ctx.stroke();
    }
  },
};
