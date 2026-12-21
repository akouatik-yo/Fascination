/* Le refuge vivant — rf-corps.js (agent R : le corps, v2)
   Le corps du moteur reçu : une sphère déformée par sept réglages (shape, height, stretch, bend, twist, bud, reach),
   plus quatre ajouts maison (élargissement, penche, cœur, vague). Ce fichier est l'adaptateur entre le contrat de la
   créature (écrit par l'esprit, le mouvement et la société) et ces réglages, et le miroir CPU de la déformation
   (collisions, sélection au doigt, cadrage). La déformation elle-même est en GLSL dans rf-fourrure.js (CORPS).

   ── CONTRAT : la créature telle que le rendu la lit à chaque image (champs facultatifs entre crochets)
     id, x, y, z              y = BAS du corps (point d'appui, le sol sous la créature), en unités du monde
     lacet, tangage, roulis   radians (ordre YXZ de three.js) ; lacet 0 : l'avant (axe +x local) regarde +x du monde ;
                              pour regarder vers (dx, dz) : lacet = atan2(−dz, dx) = RF.corps.lacetVers(dx, dz)
     taille                   facteur (1 = adulte ordinaire) ; rayon monde = 0,25 × taille (RF.corps.ECHELLE)
     formes                   Float32Array(12) ou tableau, poids 0..1, ordre RF.corps.FORMES (boule = neutre) ;
                              v2 : « etoile » se lit comme un hérissement, « coupe » comme une galette
     ressort                  [écrasement (-0,5 étiré .. 0,6 aplati), penche avant x, penche côté z]
     enduit, [enduitCouleur]  purée des fruits 0..1 (poils agglutinés, brillants) ; couleur '#rrggbb' ou [r,g,b]
     herisse                  -1 (lissé) .. 1 (hérissé)
     [teinte]                 lueur de la toison qui accompagne la parole : '#rrggbb' ou [r,g,b], [teinteForce] 0..1 ;
                              ou [lueur] [r,g,b] (petites valeurs, écrite par l'esprit)
     profil                   clés de pelage (root, mid, tip, otherColor, pattern, gradient, furType, furOther, marking,
                              twoTone, twoTexture, length, density, softness, wave, tuft, shape)
     brosses                  doigts qui caressent : [{ id, x, y, z, vx, vy, vz, force }] (point et vitesse du monde) ;
                              deux au plus sont dessinés
     fusion                   null ou { membres: [ids d'origine], [pelages: [profils des membres]] } : individu
                              fusionné ; pelage mêlé (seconde teinte tirée du second membre)
     [morph]                  { evt, type: 'fusion' | 'mitose', phase: 0..1 } sur CHAQUE participant d'un même
                              évènement (au plus 6 participants, 2 évènements à la fois) :
                                fusion N → 1 : les N participants s'approchent (positions données par l'esprit) ;
                                  le rendu les fond en une masse (métaboules) dont le centre glisse vers le barycentre
                                  et le rayon vers celui du fusionné (∛Σr³) ; à phase 1 l'esprit remplace les N par
                                  l'individu fusionné au barycentre : bascule invisible.
                                mitose 1 → 1 + (N − 1) : le fusionné donne N − 1 petits qui bourgeonnent et se détachent.
                              Format de l'esprit aussi reconnu : fusionEnCours { progres, avec, taille }, mitose { k,
                              progres, profils }. Aide : RF.corps.morph(liste, evt, type, phase).
     [inertie]                poil qui flotte (sinon calculé par le rendu à la réception d'un saut)
     contacts                 v2 : ignoré (la peau n'est plus creusée par les voisines)
     [_absent] ou [visible === false]  : non dessinée.
*/
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});

  const FORMES = ['boule', 'galette', 'colonne', 'goutte', 'coupe', 'pseudopode', 'arche', 'etoile', 'coeur', 'vague', 'tortillon', 'bourgeon'];
  const F = {}; FORMES.forEach((n, i) => (F[n] = i));
  const ECHELLE = 0.25; // rayon monde d'une créature de taille 1

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  function poids(c, i) { const f = c.formes; return f ? clamp(+f[i] || 0) : 0; }

  /* ── Adaptateur : formes, ressorts, profil → réglages du corps reçu ──
     out : { shape, height, stretch, bend, twist, bud, reach, large, pencheX, pencheZ, goutte, coeur, vague, herisse } */
  function reglages(c, out) {
    out = out || {};
    const p = c.profil || {};
    const ga = Math.min(1, poids(c, F.galette) + poids(c, F.coupe) * 0.8), co = poids(c, F.colonne), go = poids(c, F.goutte);
    const ps = Math.min(1, poids(c, F.pseudopode) + poids(c, F.etoile) * 0.25), ar = poids(c, F.arche);
    const s = c.ressort ? clamp(+c.ressort[0] || 0, -0.5, 0.6) : 0;
    out.shape = Number.isFinite(p.shape) ? p.shape : 0.5;
    out.height = (1 - ga * 0.48 + co * 0.62 - ar * 0.05) * (1 - s);
    out.large = (1 + ga * 0.28 - co * 0.16) / Math.sqrt(Math.max(0.3, 1 - s));
    out.stretch = go * 0.22;
    out.reach = ps;
    out.bend = ar;
    out.twist = poids(c, F.tortillon) * 2.2;
    out.bud = poids(c, F.bourgeon);
    out.pencheX = c.ressort ? clamp(+c.ressort[1] || 0, -0.5, 0.5) : 0;
    out.pencheZ = c.ressort ? clamp(+c.ressort[2] || 0, -0.5, 0.5) : 0;
    out.goutte = go; out.coeur = poids(c, F.coeur); out.vague = poids(c, F.vague);
    out.herisse = clamp((+c.herisse || 0) + poids(c, F.etoile) * 0.7, -1, 1);
    return out;
  }
  const _r = {};

  /* ── Géométrie CPU, miroir de deform() (sans le grain ni les termes locaux) ── */
  // Demi-axes locaux (x avant, y haut, z côté) du corps, en unités du monde. r : réglages déjà calculés (facultatif).
  function demiAxes(c, out, r) {
    out = out || [0, 0, 0];
    r = r || reglages(c, _r);
    const R = ECHELLE * (c.taille || 1), sh = r.shape;
    const reach = r.reach * 0.75;
    let x = (1 + sh * 0.2 + r.stretch) * (1 + reach * 0.41) * (1 - reach * 0.23) * r.large;
    let y = r.height * (0.94 - sh * 0.09) * (1 + r.bud * 0.02);
    let z = (0.96 - sh * 0.055 - r.stretch * 0.28) * (1 - reach * 0.25) * r.large * (1 + r.coeur * 0.08);
    out[0] = x * R; out[1] = y * R; out[2] = z * R;
    return out;
  }
  const _ax = [0, 0, 0];
  // Hauteur du centre au-dessus de y (le bas), compte tenu de l'orientation (comme halfHeight de la reçue).
  function demiHauteur(c, roulisEnPlus) {
    demiAxes(c, _ax);
    const tg = c.tangage || 0, roll = (c.roulis || 0) + (roulisEnPlus || 0), cp = Math.cos(tg);
    return Math.hypot(_ax[0] * cp * Math.sin(roll), _ax[1] * cp * Math.cos(roll), _ax[2] * Math.sin(tg)) + 0.022 * ECHELLE * (c.taille || 1);
  }
  function rayon(c) { return ECHELLE * (c.taille || 1); }
  function rayonHorizontal(c) { demiAxes(c, _ax); return Math.max(_ax[0], _ax[2]); }
  function centre(c, out) { out = out || { x: 0, y: 0, z: 0 }; out.x = c.x; out.y = c.y + demiHauteur(c); out.z = c.z; return out; }

  // Ressorts amortis (écrasement, penche x, penche z) : facultatif pour l'esprit.
  // choc : impulsion verticale (vitesse d'arrivée au sol, positive) ; accel : [ax, az] accélération horizontale locale.
  function amortir(c, dt, choc, accel) {
    if (!c.ressort) c.ressort = [0, 0, 0];
    const v = c._vres || (c._vres = [0, 0, 0]);
    if (choc) v[0] += clamp(choc / 7.8, 0, 1) * 6.5;
    if (accel) { v[1] -= accel[0] * 0.05; v[2] -= accel[1] * 0.05; }
    const k = [120, 60, 60], amort = [9, 6, 6];
    for (let i = 0; i < 3; i++) {
      v[i] += (-k[i] * c.ressort[i] - amort[i] * v[i]) * dt;
      c.ressort[i] = clamp(c.ressort[i] + v[i] * dt, i ? -0.5 : -0.4, i ? 0.5 : 0.6);
    }
    return c.ressort;
  }

  // Pose d'un évènement de fusion ou de mitose sur ses participants (aide pour l'esprit).
  function morph(liste, evt, type, phase) {
    for (const c of liste) { if (!c) continue; c.morph = phase == null ? null : { evt, type, phase: clamp(phase) }; }
  }
  // Rayon du fusionné qui conserve le volume (pour l'esprit : taille du fusionné = ∛Σ taille³).
  function tailleFusion(tailles) { let s = 0; for (const t of tailles) s += t * t * t; return Math.cbrt(s); }

  // Pelage mêlé d'un fusionné (aide facultative pour l'esprit : un profil moyen pour les réglages de fibre).
  function melanger(profils) {
    const out = Object.assign({}, profils[0]);
    const num = ['size', 'shape', 'length', 'density', 'softness', 'wave', 'tuft', 'gradient'];
    for (const k of num) { let s = 0, n = 0; for (const p of profils) if (Number.isFinite(p[k])) { s += p[k]; n++; } if (n) out[k] = s / n; }
    out.length = Math.min(1.45, (out.length || 1) * 1.08);
    return out;
  }

  // Rayon contre la créature (ellipsoïde orienté) : rend { t, local: [x,y,z] sur la sphère unité } ou null.
  // o, d : origine et direction du rayon (objets {x,y,z} ou THREE.Vector3). q : quaternion (x,y,z,w) du corps.
  function toucheEllipsoide(o, d, cx, cy, cz, q, ax, marge) {
    const qx = -q[0], qy = -q[1], qz = -q[2], qw = q[3];
    const rot = (x, y, z, out) => {
      const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
      out[0] = ix * qw + iw * -qx + iy * -qz - iz * -qy;
      out[1] = iy * qw + iw * -qy + iz * -qx - ix * -qz;
      out[2] = iz * qw + iw * -qz + ix * -qy - iy * -qx;
      return out;
    };
    const lo = rot(o.x - cx, o.y - cy, o.z - cz, [0, 0, 0]), ld = rot(d.x, d.y, d.z, [0, 0, 0]);
    const m = marge || 1;
    const sx = ax[0] * m, sy = ax[1] * m, sz = ax[2] * m;
    const ox = lo[0] / sx, oy = lo[1] / sy, oz = lo[2] / sz, dx = ld[0] / sx, dy = ld[1] / sy, dz = ld[2] / sz;
    const a = dx * dx + dy * dy + dz * dz, b = ox * dx + oy * dy + oz * dz, cc = ox * ox + oy * oy + oz * oz - 1;
    const disc = b * b - a * cc;
    if (disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) / a;
    if (t < 0) return null;
    const px = ox + dx * t, py = oy + dy * t, pz = oz + dz * t, l = Math.hypot(px, py, pz) || 1;
    return { t, local: [px / l, py / l, pz / l] };
  }

  RF.corps = {
    FORMES, F, ECHELLE,
    reglages, demiAxes, demiHauteur, rayon, rayonHorizontal, centre, amortir, morph, tailleFusion, melanger,
    toucheEllipsoide,
    lacetVers: (dx, dz) => Math.atan2(-dz, dx),
    // nombre de petits d'une mitose : membres du fusionné − 1 (au moins 1)
    petitsDeMitose: (c) => Math.max(1, ((c && c.fusion && c.fusion.membres && c.fusion.membres.length) || 2) - 1),
  };
})();
