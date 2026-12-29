/* Fracas — fc-machine.js : LA machine, d'un seul tenant.
 *  Dans le monde : plateforme courbe, rail, crémaillère, chariot à roues dentées, canon, tuyau souple.
 *  Soudé à droite (toujours à la même place à l'écran) : le pupitre — râtelier de boules, creuset à deux berceaux,
 *  levier « retour d'un tir », molette du plateau, bande d'inclinaison, potentiomètre de puissance, bouton BIM.
 *  FC.machine(s) → M : { valeurs, surChange, surTir, surAnnuler, surChoisir, surFusion, charger(id), creuset(a,b), tirer(),
 *    recul(), maj(dt), niveau(n, m), stock(obj), annulable(b), pret(b), marges(), ralenti(b), surRalenti }
 *  Unités du pupitre : des « points » d'un dessin de 300 de large ; 1 point = k pixels à l'écran. */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {});
  const T = () => g.THREE;
  const TAU = Math.PI * 2, borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const BORNES = { plateau: [-40, 40], inclinaison: [0, 55], puissance: [0.1, 1] };
  const PAS = { plateau: 0.5, inclinaison: 0.5, puissance: 0.01 };
  const COUL = {
    petrole: 0x3f7390, petroleF: 0x2a5068, petroleC: 0x5b93ab, rouge: 0xd5231c, rougeF: 0x8f1712, laiton: 0xe2a92c, laitonC: 0xf6cf63,
    cuivre: 0xc96f35, acier: 0x9aa7b3, noir: 0x1c1a22, bois: 0x7a4a2a, creme: 0xf6e3b0, jaune: 0xf5c518, blanc: 0xfdf7ea, liquide: 0xe8d62a,
  };

  /* ───────── matières et formes : celles du rendu (fc-rendu-encre.js) ───────── */
  function mat(couleur, o) {
    o = o || {};
    return FC.encre({ couleur: '#' + ('000000' + couleur.toString(16)).slice(-6), matiere: o.matiere, brillance: o.brillant, metal: o.metal, lumineux: o.emis, deuxFaces: o.double });
  }
  const metal = (c, o) => mat(c, Object.assign({ matiere: 'metal', brillant: 0.85, metal: 0.8 }, o));
  // aplat hors encre : la couleur arrive telle quelle à l'écran (flammes, liquide, affiches, points)
  function plat(couleur, o) {
    o = o || {}; const TH = T(), c = new TH.Color(couleur).convertLinearToSRGB();
    const m = new TH.ShaderMaterial({
      uniforms: { c: { value: c }, map: { value: o.map || null }, o: { value: 1 } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * ' + (o.instances ? 'instanceMatrix * ' : '') + 'vec4(position, 1.0); }',
      fragmentShader: o.map ? 'uniform sampler2D map; uniform float o; varying vec2 vU; void main(){ vec4 t = texture2D(map, vU); t.a *= o; if (t.a < ' + (o.seuil ? '0.5' : '0.02') + ') discard; gl_FragColor = t; }' : 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 0.02); }',
      transparent: !!o.map, depthWrite: !o.map, side: o.side || TH.FrontSide,
    });
    m.toneMapped = false;
    return m;
  }

  /* ───────── petites formes ───────── */
  const memoG = new Map(); let pans = (r, n) => n; if (FC.geo && FC.geo.pans) pans = FC.geo.pans;
  const memo = (k, f) => { k += '/' + (FC.geo.grain || 0); let v = memoG.get(k); if (!v) memoG.set(k, (v = f())); return v; };
  // les tout petits pavés (dents, crans) : douze triangles suffisent sous le trait d'encre
  const brique = (w, h, d) => memo('q' + [w, h, d].join(), () => new (T().BoxGeometry)(w, h, d));
  const boite = (w, h, d, r) => memo('b' + [w, h, d, r].join(), () => FC.geo.boite(w, h, d, r == null ? Math.min(w, h, d) * 0.18 : r));
  const cyl = (rHaut, rBas, h, n, ouvert) => memo('c' + [rHaut, rBas, h, n, ouvert].join(), () => ouvert ? new (T().CylinderGeometry)(rHaut, rBas, h, pans(Math.max(rHaut, rBas), n || 24), 1, true) : FC.geo.cylindre(rBas, h, n || 24, Math.min(rBas, h) * 0.12, rHaut));
  const sph = (r, a, b, th) => memo('s' + [r, a, b, th].join(), () => new (T().SphereGeometry)(r, pans(r, a || 18, 6), Math.min(b || 12, Math.max(4, Math.round(pans(r, a || 18, 6) * 0.6))), 0, TAU, 0, th || Math.PI));
  const tore = (r, t, a, b, arc) => memo('t' + [r, t, a, b, arc].join(), () => new (T().TorusGeometry)(r, t, pans(t, a || 10, 5), Math.max(3, Math.min(b || 32, Math.ceil(pans(r + t, 999, 8) * (arc || TAU) / TAU))), arc || TAU));
  const tour = (profil, n) => FC.geo.tour(profil, n || 36, 0.012);
  const tube = (pts, r, seg, rad) => FC.geo.tube(pts, r, seg || 40, rad || 10);
  // une roue dentée : module m, n dents ; les dents sont centrées sur les angles k·2π/n
  function dents(m, n, epais, ajours) {
    const TH = T(), rp = m * n / 2, ra = rp + m * 0.95, rf = rp - m * 1.15, s = new TH.Shape(), pas = TAU / n;
    for (let i = 0; i < n; i++) {
      const a = i * pas;
      const pts = [[a - pas * 0.36, rf], [a - pas * 0.17, ra], [a + pas * 0.17, ra], [a + pas * 0.36, rf]];
      for (let j = 0; j < 4; j++) { const [t, r] = pts[j]; const x = Math.cos(t) * r, y = Math.sin(t) * r; if (i === 0 && j === 0) s.moveTo(x, y); else s.lineTo(x, y); }
    }
    s.closePath();
    if (ajours) {
      const ri = rp * 0.3, re = rf * 0.76;
      for (let i = 0; i < ajours; i++) {
        const a0 = i / ajours * TAU + 0.16, a1 = (i + 1) / ajours * TAU - 0.16, h = new TH.Path();
        h.absarc(0, 0, re, a0, a1, false); h.absarc(0, 0, ri, a1, a0, true); h.closePath(); s.holes.push(h);
      }
    }
    s.isShape = true;
    return FC.geo.plaque(s, epais, Math.min(m * 0.14, epais * 0.2), 8);
  }
  // angle de la roue menée (nb dents), placée dans la direction phi de la meneuse (na dents, angle ta)
  const engrene = (ta, na, nb, phi) => phi + Math.PI - Math.PI / nb + (na / nb) * (phi - ta);

  /* un « lot » pose des pièces ; FC.encrer les fondra (une fois, sur l'ensemble) */
  class Lot {
    constructor() { this.l = []; }
    ajoute(geo, matiere, x, y, z, rx, ry, rz, sx, sy, sz, sansTrait) {
      const m = new (T().Mesh)(geo, matiere);
      m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); m.scale.set(sx || 1, sy || sx || 1, sz || sx || 1);
      if (sansTrait) m.userData.sansTrait = true;
      this.l.push(m);
      return m;
    }
    fin(parent) { for (const m of this.l) parent.add(m); return parent; }
  }
  const pivot = (parent) => { const G = new (T().Group)(); G.userData.mobile = true; if (parent) parent.add(G); return G; };
  // des bandes obliques taillées dans la géométrie (nettes à toute distance) : surface(u, v) → [x, y, z]
  function bandes(surface, nb, penche, nv, parite) {
    const TH = T(), geos = [[], []];
    const lim = Math.ceil(Math.abs(penche));
    for (let k = -lim; k < nb + lim; k++) {
      const P = geos[((k % 2) + 2) % 2], n = 3;
      const uv = (i, j) => { const v = j / nv, q = k + i / n; return [borne((q - penche * v) / nb, parite ? 0 : -9, parite ? 1 : 9), v]; };
      for (let j = 0; j < nv; j++) for (let i = 0; i < n; i++) {
        const a = uv(i, j), b = uv(i + 1, j), c = uv(i + 1, j + 1), d = uv(i, j + 1);
        for (const t of [a, b, c, a, c, d]) P.push(...surface(t[0], t[1]));
      }
    }
    return geos.map((P) => { const g = new TH.BufferGeometry(); g.setAttribute('position', new TH.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; });
  }

  /* ───────── toiles (graduations, chiffres, textes) ───────── */
  function toile(w, h, dessine) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'), tex = new (T().CanvasTexture)(c);
    tex.anisotropy = 4; tex.userData.jetable = true;
    const t = { c, x, tex, refaire(...a) { x.clearRect(0, 0, w, h); dessine(x, w, h, ...a); tex.needsUpdate = true; t.args = a; }, args: [] };
    t.refaire();
    return t;
  }
  const POLICE = '"Bangers","Lilita One","Arial Black",sans-serif';
  function ecrire(x, texte, cx, cy, taille, couleur, bord) {
    x.font = taille + 'px ' + POLICE; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    if (bord) { x.strokeStyle = bord; x.lineWidth = taille * 0.24; x.strokeText(texte, cx, cy); }
    x.fillStyle = couleur; x.fillText(texte, cx, cy);
  }
  const pancarte = (w, h, z, tex) => {
    const TH = T(), m = new TH.Mesh(new TH.PlaneGeometry(w, h), plat(0xffffff, { map: tex }));
    m.position.z = z; m.renderOrder = 4; m.userData.garder = true; return m;
  };
  function bouffee() {
    return memo('bouffee', () => {
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      const bulles = [[64, 70, 34], [40, 66, 22], [88, 64, 24], [56, 44, 22], [78, 46, 18]];
      x.fillStyle = '#171019'; for (const [a, b, r] of bulles) { x.beginPath(); x.arc(a, b, r + 5, 0, TAU); x.fill(); }
      x.fillStyle = '#d9d0c4'; for (const [a, b, r] of bulles) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); }
      x.fillStyle = '#fffaf0'; for (const [a, b, r] of bulles) { x.beginPath(); x.arc(a - r * 0.2, b - r * 0.25, r * 0.66, 0, TAU); x.fill(); }
      return new (T().CanvasTexture)(c);
    });
  }

  /* ───────── têtes de boules (râtelier, creuset) ───────── */
  const TEINTES = [0x2b2b33, 0xd5231c, 0x2f8fd8, 0x55b04a, 0xf0a21c, 0x8a4fc0, 0x8fd8e8, 0xe86aa0, 0x8a5a32, 0xc9ccd4, 0xf5d21c, 0x1f9c8c, 0xef6a2a, 0x6b7cf0, 0xa0d63a, 0xf2eee2];
  function empreinte(id) { let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); return h >>> 0; }
  /* les têtes peintes pour le projet (fc-images-jeu.js) : une planche de 6 × 4 */
  const PLANCHE = ['enclume', 'plume', 'bombe', 'braise', 'rebond', 'grappe', 'neige', 'eau', 'colle', 'retard', 'aimant', 'foudre', 'huile', 'mousse', 'sable', 'verre', 'bombe|colle', 'neige|foudre', 'braise|huile', 'grappe|neige', 'bombe|aimant', 'colle|mousse', 'plume|grappe', 'braise|foudre'];
  let casesMemo = null, planche = null;
  function cases() {
    if (casesMemo) return casesMemo;
    casesMemo = {};
    PLANCHE.forEach((n, i) => { const q = n.split('|'); const id = q.length > 1 ? FC.fusion && FC.fusion(q[0], q[1]) : n; if (id) casesMemo[id] = i; });
    return casesMemo;
  }
  function texturePlanche() {
    if (planche) return planche;
    const img = new Image(); planche = new (T().Texture)(img); planche.anisotropy = 4;
    img.onload = () => { planche.needsUpdate = true; }; img.src = FC.imagesJeu.munitions;
    return planche;
  }
  function vignette(i, taille) {
    const TH = T(), geo = new TH.PlaneGeometry(taille, taille), uv = geo.attributes.uv, c = i % 6, l = Math.floor(i / 6);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (c + uv.getX(k)) / 6, (3 - l + uv.getY(k)) / 4);
    const m = new TH.Mesh(geo, memo('matPlanche', () => plat(0xffffff, { map: texturePlanche(), seuil: true })));
    m.userData.garder = true; m.renderOrder = 3; return m;
  }
  function tete(id, rayon) {
    const TH = T(), G = new TH.Group();
    if (FC.imagesJeu) {
      const k = cases(); let i = k[id], second = null;
      if (i == null && id.indexOf('+') > 0) { const q = id.split('+'); i = k[q[0]]; second = k[q[1]]; if (i == null) { i = second; second = null; } }
      if (i != null) {
        const v = vignette(i, rayon * 3.1); v.position.z = rayon * 0.3; G.add(v);
        if (second != null) { const w = vignette(second, rayon * 1.5); w.position.set(rayon * 0.75, -rayon * 0.55, rayon * 0.5); w.renderOrder = 4; G.add(w); }
        return G;
      }
    }
    let mod = null;
    if (FC.modele && FC.fabriqueMunition && FC.fabriqueMunition(id)) { try { mod = FC.modele(id); } catch (e) { mod = null; } }
    if (mod && mod.isObject3D) {
      mod.updateMatrixWorld(true); const b = new TH.Box3().setFromObject(mod), t = b.getSize(new TH.Vector3()), c = b.getCenter(new TH.Vector3());
      const d = Math.max(t.x, t.y, t.z);
      if (d > 1e-5 && isFinite(d)) {
        const e = rayon * 2.15 / d; const porte = new TH.Group(); mod.position.sub(c); porte.add(mod); porte.scale.setScalar(e); G.add(porte);
        G.traverse((o) => { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; });
        return G;
      }
    }
    const def = (FC.munitions && FC.munitions[id]) || {}, h = empreinte(id), coul = def.couleur != null ? new TH.Color(def.couleur).getHex() : TEINTES[h % TEINTES.length];
    const lot = new Lot();
    lot.ajoute(sph(rayon, 24, 18), mat(coul, { brillant: 0.7 }), 0, 0, 0);
    for (const s of [-1, 1]) {
      lot.ajoute(sph(rayon * 0.26, 12, 10), mat(COUL.blanc), s * rayon * 0.32, rayon * 0.2, rayon * 0.86);
      lot.ajoute(sph(rayon * 0.11, 8, 6), mat(COUL.noir), s * rayon * (0.3 - (h & 1) * 0.04), rayon * (0.18 + ((h >> 3) & 1) * 0.05), rayon * 1.09, 0, 0, 0, 1, 1, 1, true);
      lot.ajoute(boite(rayon * 0.42, rayon * 0.1, rayon * 0.1, rayon * 0.04), mat(COUL.noir), s * rayon * 0.34, rayon * 0.52, rayon * 0.9, 0, s * 0.35, s * (((h >> 5) & 1) ? 0.32 : -0.28), 1, 1, 1, true);
    }
    const bouche = (h >> 7) % 3;
    if (bouche === 0) lot.ajoute(tore(rayon * 0.26, rayon * 0.06, 6, 14, Math.PI), mat(COUL.noir), 0, -rayon * 0.24, rayon * 0.93, 0.25, 0, Math.PI, 1, 1, 1, true);
    else if (bouche === 1) lot.ajoute(sph(rayon * 0.17, 12, 8), mat(COUL.noir), 0, -rayon * 0.34, rayon * 0.9, 0, 0, 0, 1.4, 1, 0.5, true);
    else lot.ajoute(tore(rayon * 0.22, rayon * 0.055, 6, 14, Math.PI), mat(COUL.noir), 0, -rayon * 0.46, rayon * 0.86, -0.25, 0, 0, 1, 1, 1, true);
    lot.ajoute(cyl(rayon * 0.2, rayon * 0.24, rayon * 0.26, 12), mat(COUL.laiton, { brillant: 0.6 }), 0, rayon * 1.02, 0);
    lot.ajoute(tube([[0, rayon * 1.1, 0], [rayon * 0.14, rayon * 1.34, 0], [rayon * 0.36, rayon * 1.36, 0]], rayon * 0.06, 10, 6), mat(0xd8b878), 0, 0, 0);
    lot.fin(G);
    G.userData.mobile = true;
    FC.encrer(G, { gardeDem: true }); G.userData.etat.gras = 1.3;
    return G;
  }

  /* le pupitre passe toujours devant la scène (le plancher du décor le couperait) : sa profondeur est tassée au premier plan */
  function devant(G) {
    G.traverse((o) => {
      if (!o.isMesh || o.userData.devant) return;
      o.userData.devant = true;
      const avantRendu = o.onBeforeRender;
      o.onBeforeRender = function (r, ...reste) { r.getContext().depthRange(0, 0.04); avantRendu.call(this, r, ...reste); };
      o.onAfterRender = function (r) { r.getContext().depthRange(0, 1); };
    });
    return G;
  }

  /* ═════════ la machine ═════════ */
  FC.machine = function (s) {
    const TH = T();
    const scene = (s && (s.scene3D || s.three || (s.isScene ? s : s.scene))) || new TH.Scene();
    const camera = () => (s && (s.camera3D || s.cam || s.cameraThree)) || null;
    const M = {
      valeurs: { plateau: 0, inclinaison: 20, puissance: 0.6 },
      bornes: JSON.parse(JSON.stringify(BORNES)),
      charge: null, berceaux: [null, null],
      surChange: null, surTir: null, surAnnuler: null, surChoisir: null, surTiroir: null, arme: null, surFusion: null, surRalenti: null, surSon: null,
    };
    const monde = new TH.Group(); monde.name = 'machine-monde'; scene.add(monde);
    const pupitre = new TH.Group(); pupitre.name = 'machine-pupitre'; pupitre.visible = false; scene.add(pupitre);
    // une petite lampe propre au pupitre : lisible même dans un niveau sombre
    let niv = null, mo = null, stock = {}, ordre = [], annulable = false, pretTir = true, ralenti = false, indice = false, poidsVisibles = false, feutre = false, invite = false;
    let W = 1280, H = 800, k = 1.4, D = { w: 300, h: 380 }, sale = true;
    const son = (n, p) => { if (M.surSon) M.surSon(n, p); };
    const bruit = () => { if (M.surChange) M.surChange(M.valeurs); };

    /* ——— le canon et la voie : dans le monde ——— */
    const LB = 0.8, HP = 0.4;                       // pivot → bouche ; rail → pivot
    let U = 1;                                       // taille de la machine
    const enRail = () => !!(mo && mo.rail);
    function canonDe(p, inc, x) {
      if (enRail()) { const q = FC.origine(mo, x === undefined ? { inclinaison: inc } : { inclinaison: inc, x }); return { p: new TH.Vector3(q.x, q.y, q.z), d: new TH.Vector3(q.dx, q.dy, q.dz) }; }
      const K = mo && mo.canon && typeof mo.canon === 'object' ? mo.canon : null;
      if (K) {      // l'arc du moteur : pivot = (cx + r·sin θ, y, cz − r·cos θ), bouche = pivot + tube·direction
        const a = p * Math.PI / 180, i = inc * Math.PI / 180;
        const d = new TH.Vector3(Math.sin(a) * Math.cos(i), Math.sin(i), -Math.cos(a) * Math.cos(i));
        return { p: new TH.Vector3(K.cx + K.r * Math.sin(a) + d.x * K.tube, K.y + d.y * K.tube, K.cz - K.r * Math.cos(a) + d.z * K.tube), d };
      }
      if (mo) {
        if (typeof mo.canon === 'function') { const c = mo.canon(p, inc); if (c) return { p: new TH.Vector3(c.x, c.y, c.z), d: new TH.Vector3(c.dx, c.dy, c.dz).normalize() }; }
        if (mo.viser) {
          try {
            const pts = mo.viser({ munition: M.charge, plateau: p, inclinaison: inc, puissance: M.valeurs.puissance });
            if (pts && pts.length > 1) {
              const lit = (q) => Array.isArray(q) ? new TH.Vector3(q[0], q[1], q[2]) : new TH.Vector3(q.x, q.y, q.z);
              const a = lit(pts[0]), b = lit(pts[1]);
              const d = b.sub(a); if (d.lengthSq() > 1e-10) return { p: a, d: d.normalize() };
            }
          } catch (e) { /* le moteur n'est pas encore prêt */ }
        }
      }
      const a = p * Math.PI / 180, i = inc * Math.PI / 180;
      const d = new TH.Vector3(-Math.sin(a) * Math.cos(i), Math.sin(i), -Math.cos(a) * Math.cos(i));
      return { p: new TH.Vector3(Math.sin(a) * 4.2 + d.x * LB, 0.5 + d.y * LB, Math.cos(a) * 4.2 + d.z * LB), d };
    }
    const pivotDe = (p, inc, x) => { const c = canonDe(p, inc, x); return c.p.addScaledVector(c.d, -LB * U); };

    /* le tuyau souple est refait à la volée : il porte lui-même les attributs d'une pièce fondue (couleur, matière, hachures) */
    function tuyauGeo(pts2, r) {
      const geo = FC.geo.tube(pts2, r, 32, 9), n = geo.attributes.position.count, enc = mat(0x8a3a24, { brillant: 0.25 }).userData.encre;
      const aC = new Float32Array(n * 4), aM = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { aC.set(enc.c, i * 4); aM.set([enc.m[0], enc.m[1], enc.m[2], 0.47], i * 4); }
      geo.setAttribute('aC', new TH.BufferAttribute(aC, 4)); geo.setAttribute('aM', new TH.BufferAttribute(aM, 4)); geo.setAttribute('aN', geo.attributes.normal);
      return geo;
    }
    /* le même tuyau, retordu sur place : ni géométrie ni tampon neufs quand le canon avance (il avance sans cesse sur le rail) */
    const TS = 18, TR = 8, tq = [0, 1, 2, 3, 4].map(() => new TH.Vector3());
    function tuyauSouple(geo, p, r) {
      if (!geo) {
        const n = (TS + 1) * (TR + 1), I = [], enc = mat(0x8a3a24, { brillant: 0.25 }).userData.encre, aC = new Float32Array(n * 4), aM = new Float32Array(n * 4); geo = new TH.BufferGeometry();
        for (let i = 0; i < n; i++) { aC.set(enc.c, i * 4); aM.set([enc.m[0], enc.m[1], enc.m[2], 0.47], i * 4); }
        for (let i = 0; i < TS; i++) for (let j = 0; j < TR; j++) { const a = i * (TR + 1) + j, b = a + TR + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
        for (const [nom, w] of [['position', 3], ['normal', 3], ['aH', 2]]) { const t = new TH.BufferAttribute(new Float32Array(n * w), w); t.setUsage(TH.DynamicDrawUsage); geo.setAttribute(nom, t); }
        geo.setAttribute('aC', new TH.BufferAttribute(aC, 4)); geo.setAttribute('aM', new TH.BufferAttribute(aM, 4)); geo.setAttribute('aN', geo.attributes.normal); geo.setIndex(I); geo.boundingSphere = new TH.Sphere(new TH.Vector3(), 99);
        geo.courbe = new TH.CatmullRomCurve3(p, false, 'centripetal', 0.5);
      }
      const c = geo.courbe, P0 = geo.attributes.position.array, N0 = geo.attributes.normal.array, H0 = geo.attributes.aH.array, [t, n, b, q, av] = tq; c.points = p; let L = 0;
      for (let i = 0; i <= TS; i++) {
        c.getPoint(i / TS, q); c.getPoint(Math.min(1, i / TS + 0.004), t); c.getPoint(Math.max(0, i / TS - 0.004), b); t.sub(b).normalize();
        if (!i) { n.set(0, 1, 0); if (Math.abs(t.y) > 0.9) n.set(1, 0, 0); } else L += q.distanceTo(av);
        av.copy(q); n.addScaledVector(t, -n.dot(t)).normalize(); b.crossVectors(t, n);
        for (let j = 0; j <= TR; j++) { const a = j / TR * TAU, co = Math.cos(a), si = Math.sin(a), k = i * (TR + 1) + j, x = n.x * co + b.x * si, y = n.y * co + b.y * si, z = n.z * co + b.z * si; P0[k * 3] = q.x + x * r; P0[k * 3 + 1] = q.y + y * r; P0[k * 3 + 2] = q.z + z * r; N0[k * 3] = x; N0[k * 3 + 1] = y; N0[k * 3 + 2] = z; H0[k * 2] = L; H0[k * 2 + 1] = j / TR * Math.max(1, Math.round(r * 12)) / 2; }
      }
      for (const nom of ['position', 'normal', 'aH']) geo.attributes[nom].needsUpdate = true;
      return geo;
    }
    function neutre(r, sc, cam, geo, m) {            // les matières sont partagées : aucun état d'un voisin ne doit déteindre
      const u = m.uniforms; if (!u || !u.uE1) return;
      u.uE1.value.set(0, 0, 0, 0); u.uE2.value.set(0, 0, 0, 0); u.uE3.value.set(0, 0, 0, 0); u.uDem.value.set(1, 1, 1); if (u.uUni) u.uUni.value = 0;
      if (u.uTeinte) u.uTeinte.value.set(1, 1, 1); if (u.uGras) u.uGras.value = 1.75;
      m.uniformsNeedUpdate = true;
    }
    const sansOmbre = (G) => G.traverse((o) => { if (o.userData.trait) o.layers.set(2); });
    let voie = null, pts = [], longueurs = [], chariot, fut, roues = [], pignon, roueInc, tuyau = null, attache = null;
    const piv = new TH.Vector3();
    const TUY = { a: new TH.Vector3(), b: new TH.Vector3(), va: new TH.Vector3(1e9, 0, 0), vb: new TH.Vector3() };
    function pointVoie(p) {                          // position du pivot (au sol du rail) pour un plateau donné
      const [a, b] = M.bornes.plateau, u = borne((p - a) / (b - a), 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), f = u - i;
      return pts[i].clone().lerp(pts[i + 1], f);
    }
    function construireVoie() {
      if (voie) { monde.remove(voie); FC.jeter(voie); }
      voie = new TH.Group(); monde.add(voie);
      const [a, b] = M.bornes.plateau, n = 40; pts = [];
      const demi = enRail() ? mo.rail.demi : 0;
      for (let i = 0; i <= n; i++) { const q = enRail() ? pivotDe(0, 0, -demi + 2 * demi * i / n) : pivotDe(a + (b - a) * i / n, 14); q.y -= HP * U; pts.push(q); }
      const prolonge = (i, j) => pts[i].clone().addScaledVector(pts[i].clone().sub(pts[j]).normalize(), 0.62 * U);
      const axe = [prolonge(0, 1), ...pts, prolonge(n, n - 1)];
      const courbe = new TH.CatmullRomCurve3(axe), N = 90, L = courbe.getLength();
      const radial = (u) => { const t = courbe.getTangentAt(u); return new TH.Vector3(-t.z, 0, t.x).normalize(); };   // vers l'arrière (côté joueur)
      const ligne = (dz, dy) => { const r = []; for (let i = 0; i <= N; i++) { const u = i / N, p = courbe.getPointAt(u), v = radial(u); r.push(p.addScaledVector(v, dz * U).add(new TH.Vector3(0, dy * U, 0))); } return r; };
      const lot = new Lot();
      // la plateforme : un tablier épais, bord laiton, bande de chantier
      const profil = [[-0.42, -0.19], [-0.42, -0.33], [0.46, -0.33], [0.46, -0.19]];
      const tablier = (prof, matiere, trait) => {
        const pos = [], uv = [], lignes = prof.map(([dz, dy]) => ligne(dz, dy));
        for (let j = 0; j < prof.length; j++) {
          const A = lignes[j], B = lignes[(j + 1) % prof.length];
          for (let i = 0; i < N; i++) {
            const q = [A[i], B[i], B[i + 1], A[i], B[i + 1], A[i + 1]], u0 = i / N * L, u1 = (i + 1) / N * L;
            const t = [[u0, 0], [u0, 1], [u1, 1], [u0, 0], [u1, 1], [u1, 0]];
            for (let h = 0; h < 6; h++) { pos.push(q[h].x, q[h].y, q[h].z); uv.push(t[h][0], t[h][1]); }
          }
        }
        for (const [i, sens] of [[0, 1], [N, -1]]) {
          const c = lignes.map((l) => l[i]), q = sens > 0 ? [c[0], c[2], c[1], c[0], c[3], c[2]] : [c[0], c[1], c[2], c[0], c[2], c[3]];
          for (const v of q) { pos.push(v.x, v.y, v.z); uv.push(0, 0); }
        }
        const geo = new TH.BufferGeometry(); geo.setAttribute('position', new TH.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new TH.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
        lot.ajoute(geo, matiere, 0, 0, 0, 0, 0, 0, 1, 1, 1, !trait);
      };
      tablier(profil, mat(COUL.petrole, { double: true }), true);
      {
        const [j, n2] = bandes((u, v) => { const q = courbe.getPointAt(borne(u, 0, 1)), r = radial(borne(u, 0, 1)); return [q.x + r.x * 0.468 * U, q.y + (-0.315 + 0.08 * v) * U, q.z + r.z * 0.468 * U]; }, Math.round(L / (0.11 * U)) * 2, 1.4, 1, true);
        lot.ajoute(j, mat(COUL.jaune, { double: true }), 0, 0, 0, 0, 0, 0, 1, 1, 1, true);
        lot.ajoute(n2, mat(COUL.noir, { double: true }), 0, 0, 0, 0, 0, 0, 1, 1, 1, true);
      }
      tablier([[0.44, -0.165], [0.44, -0.2], [0.49, -0.2], [0.49, -0.165]], metal(COUL.laiton, { double: true }), true);
      // traverses, rails, crémaillère, boulons
      const ns = Math.max(8, Math.floor(L / (0.2 * U)));
      for (let i = 0; i <= ns; i++) {
        const u = i / ns, p = courbe.getPointAt(u), t = courbe.getTangentAt(u), ry = Math.atan2(-t.z, t.x);
        lot.ajoute(boite(0.09 * U, 0.06 * U, 0.72 * U, 0.015 * U), mat(COUL.bois), p.x, p.y - 0.16 * U, p.z, 0, ry, 0);
        for (const dz of [-0.23, 0.23]) { const v = radial(u); lot.ajoute(sph(0.019 * U, 6, 4), mat(COUL.acier), p.x + v.x * dz * U, p.y - 0.115 * U, p.z + v.z * dz * U, 0, 0, 0, 1, 1, 1, true); }
        const v = radial(u); lot.ajoute(sph(0.035 * U, 8, 6), mat(COUL.laiton, { brillant: 0.5 }), p.x + v.x * 0.455 * U, p.y - 0.275 * U, p.z + v.z * 0.455 * U);
      }
      for (const dz of [-0.23, 0.23]) lot.ajoute(tube(ligne(dz, -0.105), 0.028 * U, N, 7), mat(COUL.acier, { brillant: 0.6 }), 0, 0, 0);
      const nd = Math.floor(L / (0.052 * U));
      for (let i = 0; i < nd; i++) { const u = (i + 0.5) / nd, p = courbe.getPointAt(u), t = courbe.getTangentAt(u); lot.ajoute(brique(0.026 * U, 0.05 * U, 0.07 * U), mat(COUL.laiton), p.x, p.y - 0.115 * U, p.z, 0, Math.atan2(-t.z, t.x), 0, 1, 1, 1, true); }
      // butoirs aux deux bouts, avec ressort
      for (const [u, sens] of [[0.012, 1], [0.988, -1]]) {
        const p = courbe.getPointAt(u), t = courbe.getTangentAt(u), ry = Math.atan2(-t.z, t.x);
        lot.ajoute(boite(0.11 * U, 0.3 * U, 0.62 * U, 0.04 * U), mat(COUL.rouge, { brillant: 0.4 }), p.x, p.y - 0.02 * U, p.z, 0, ry, 0);
        for (let i = 0; i < 4; i++) lot.ajoute(tore(0.07 * U, 0.016 * U, 6, 14), mat(COUL.acier), p.x + t.x * sens * (0.08 + i * 0.035) * U, p.y + 0.02 * U, p.z + t.z * sens * (0.08 + i * 0.035) * U, 0, ry + Math.PI / 2, 0, 1, 1, 1, true);
        lot.ajoute(sph(0.075 * U, 12, 8), mat(COUL.noir), p.x + t.x * sens * 0.24 * U, p.y + 0.02 * U, p.z + t.z * sens * 0.24 * U);
      }
      lot.fin(voie);
      FC.encrer(voie); sansOmbre(voie);
      attache = ligne(0.3, -0.26)[N];
      longueurs = [0]; for (let i = 1; i < pts.length; i++) longueurs.push(longueurs[i - 1] + pts[i].distanceTo(pts[i - 1]));
    }
    const RW = 0.14, NW = 18, MW = RW * 2 / NW, NI = 14, DW = MW * (NW + NI) / 2;   // roues et roue folle qui engrènent
    function construireCanon() {
      chariot = new TH.Group(); monde.add(chariot);
      let lot = new Lot();
      // châssis : deux flasques, traverse, ressorts, tourillons
      lot.ajoute(boite(0.76, 0.11, 0.5, 0.035), mat(COUL.petrole), 0, -0.24, 0);
      lot.ajoute(boite(0.56, 0.07, 0.06, 0.02), mat(COUL.petroleF), 0, -0.29, 0.27);
      for (const sx of [-1, 1]) {
        const sh = new TH.Shape(); sh.moveTo(-0.24, 0); sh.lineTo(0.24, 0); sh.lineTo(0.15, 0.17); sh.quadraticCurveTo(0.08, 0.3, 0, 0.3); sh.quadraticCurveTo(-0.08, 0.3, -0.15, 0.17); sh.closePath();
        const joue = new TH.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 2 });
        lot.ajoute(joue, mat(COUL.petroleC), sx * 0.27 - 0.035, -0.2, 0, 0, Math.PI / 2, 0);
        lot.ajoute(cyl(0.075, 0.075, 0.05, 20), mat(COUL.laiton, { brillant: 0.6 }), sx * 0.325, 0, 0, 0, 0, Math.PI / 2);
        lot.ajoute(cyl(0.03, 0.03, 0.08, 12), mat(COUL.laitonC, { brillant: 0.8 }), sx * 0.335, 0, 0, 0, 0, Math.PI / 2);
        for (let i = 0; i < 5; i++) lot.ajoute(tore(0.042, 0.012, 6, 14), mat(COUL.acier), sx * 0.15, -0.19 + i * 0.026, 0.19, Math.PI / 2 - 0.12, 0, 0, 1, 1, 1, true);
        lot.ajoute(cyl(0.05, 0.05, 0.025, 14), mat(COUL.laiton), sx * 0.15, -0.055, 0.19);
        for (const by of [-0.24]) for (const bx of [0.1, 0.34]) lot.ajoute(sph(0.022, 8, 6), mat(COUL.laiton, { brillant: 0.5 }), sx * bx, by, 0.256);
      }
      lot.fin(chariot);
      // roues dentées (face au joueur) et roue folle
      roues = [];
      for (const [x, n, c] of [[-DW, NW, COUL.laiton], [DW, NW, COUL.laiton], [0, NI, COUL.cuivre]]) {
        const r = pivot(); r.position.set(x, -0.3, 0.335);
        const l = new Lot();
        l.ajoute(dents(MW, n, 0.055, n === NW ? 6 : 4), mat(c, { brillant: 0.5 }), 0, 0, 0);
        const ri = MW * n / 2 * 0.66;
        for (let i = 0; i < (n === NW ? 3 : 2); i++) l.ajoute(boite(ri * 1.9, 0.022, 0.026, 0.008), mat(COUL.rouge, { brillant: 0.4 }), 0, 0, -0.012, 0, 0, i * Math.PI / (n === NW ? 3 : 2), 1, 1, 1, true);
        l.ajoute(cyl(0.038, 0.038, 0.09, 14), mat(COUL.laitonC, { brillant: 0.7 }), 0, 0, 0.01, Math.PI / 2, 0, 0);
        l.ajoute(cyl(0.016, 0.016, 0.11, 6), mat(COUL.noir), 0, 0, 0.012, Math.PI / 2, 0, 0, 1, 1, 1, true);
        l.fin(r); chariot.add(r); roues.push(r);
      }
      // le canon
      fut = pivot(chariot);
      const corps = new TH.Group(); fut.add(corps);
      corps.rotation.x = -Math.PI / 2;             // le fût est tourné autour de y, puis couché vers l'avant
      lot = new Lot();
      const rouge = mat(COUL.rouge, { brillant: 0.85 });
      lot.ajoute(sph(0.075, 16, 12), rouge, 0, -0.39, 0);
      lot.ajoute(cyl(0.035, 0.055, 0.07, 12), mat(COUL.laiton, { brillant: 0.7 }), 0, -0.32, 0);
      lot.ajoute(tour([[0.0, -0.31], [0.12, -0.3], [0.19, -0.25], [0.225, -0.17], [0.23, -0.02], [0.23, 0.14], [0.205, 0.2], [0.17, 0.23]]), rouge, 0, 0, 0);
      lot.ajoute(tore(0.228, 0.025, 8, 36), mat(COUL.laiton, { brillant: 0.7 }), 0, -0.16, 0, Math.PI / 2);
      lot.ajoute(tore(0.232, 0.03, 8, 36), mat(COUL.laiton, { brillant: 0.7 }), 0, 0.13, 0, Math.PI / 2);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; lot.ajoute(sph(0.017, 6, 4), mat(COUL.laitonC), Math.cos(a) * 0.228, 0.05, Math.sin(a) * 0.228); }
      const rf = (y) => y < 0.3 ? 0.172 - (y - 0.22) / 0.08 * 0.017 : 0.155 - (y - 0.3) / 0.38 * 0.017;
      lot.ajoute(tour([[0.172, 0.22], [0.155, 0.3], [rf(0.37), 0.37]]), rouge, 0, 0, 0);
      lot.ajoute(tour([[rf(0.6), 0.6], [0.138, 0.68], [0.15, 0.72], [0.18, 0.745], [0.185, 0.79], [0.165, 0.815], [0.115, 0.81]]), rouge, 0, 0, 0);
      {
        const [j, n2] = bandes((u, v) => { const y = 0.37 + 0.23 * v, r = rf(y) + 0.002, a = u * TAU; return [Math.cos(a) * r, y, -Math.sin(a) * r]; }, 10, 4, 5);
        lot.ajoute(j, mat(COUL.jaune, { brillant: 0.7 }), 0, 0, 0, 0, 0, 0, 1, 1, 1, true);
        lot.ajoute(n2, mat(COUL.noir, { brillant: 0.7 }), 0, 0, 0, 0, 0, 0, 1, 1, 1, true);
        for (const y of [0.37, 0.6]) lot.ajoute(tore(rf(y) + 0.006, 0.012, 8, 40), metal(COUL.laiton), 0, y, 0, Math.PI / 2);
      }
      lot.ajoute(cyl(0.112, 0.105, 0.12, 24, true), mat(COUL.noir, { double: true }), 0, 0.75, 0, 0, 0, 0, 1, 1, 1, true);
      lot.ajoute(cyl(0.105, 0.105, 0.01, 24), mat(COUL.noir), 0, 0.69, 0, 0, 0, 0, 1, 1, 1, true);
      lot.ajoute(tore(0.165, 0.018, 8, 36), mat(COUL.laiton, { brillant: 0.7 }), 0, 0.3, 0, Math.PI / 2);
      // dôme de pression, volant et tuyaux (au-dessus, côté z+ du corps couché)
      lot.ajoute(cyl(0.055, 0.075, 0.09, 16), mat(COUL.laiton, { brillant: 0.7 }), 0, -0.08, 0.25, Math.PI / 2);
      lot.ajoute(sph(0.055, 14, 8), mat(COUL.laiton, { brillant: 0.7 }), 0, -0.08, 0.3);
      lot.ajoute(tube([[0, -0.08, 0.31], [0.0, 0.0, 0.34], [0.07, 0.09, 0.3], [0.11, 0.12, 0.2]], 0.022, 20), mat(COUL.cuivre, { brillant: 0.6 }), 0, 0, 0);
      lot.ajoute(tube([[-0.19, -0.2, 0.08], [-0.27, -0.14, 0.12], [-0.27, 0.02, 0.1], [-0.2, 0.08, 0.08]], 0.024, 20), mat(COUL.cuivre, { brillant: 0.6 }), 0, 0, 0);
      lot.ajoute(tore(0.055, 0.012, 6, 18), mat(COUL.rouge), 0.1, -0.12, 0.29, 0.5, 0.4, 0);
      lot.ajoute(boite(0.1, 0.012, 0.012, 0.004), mat(COUL.rouge), 0.1, -0.12, 0.29, 0.5, 0.4, 0, 1, 1, 1, true);
      lot.ajoute(cyl(0.012, 0.012, 0.08, 8), mat(COUL.acier), 0.085, -0.11, 0.25, Math.PI / 2 - 0.4);
      // mire
      lot.ajoute(boite(0.02, 0.05, 0.07, 0.006), mat(COUL.laiton), 0, 0.74, 0.19);
      lot.fin(corps);
      // secteur denté d'inclinaison et son pignon
      roueInc = pivot(fut); roueInc.position.set(0.37, 0, 0);
      let l = new Lot(); l.ajoute(dents(0.0145, 22, 0.04, 5), mat(COUL.laiton, { brillant: 0.4 }), 0, 0, 0, 0, Math.PI / 2, 0); l.fin(roueInc);
      pignon = pivot(chariot);
      const dpi = 0.0145 * (22 + 9) / 2, phi = -2.45;    // en bas, vers l'arrière
      pignon.position.set(0.37, Math.sin(phi) * dpi, -Math.cos(phi) * dpi); pignon.userData.phi = phi;
      l = new Lot(); l.ajoute(dents(0.0145, 9, 0.05, 0), mat(COUL.cuivre, { brillant: 0.4 }), 0, 0, 0, 0, Math.PI / 2, 0);
      l.ajoute(cyl(0.022, 0.022, 0.08, 10), mat(COUL.acier), 0, 0, 0, 0, 0, Math.PI / 2); l.fin(pignon);
      FC.encrer(chariot); sansOmbre(chariot);
    }
    /* ——— fumées ——— */
    const nuages = [];
    let nuageProchain = 0;
    function fumee(pos, taille, vie, vx, vy, vz, parent) {
      let n = nuages[nuageProchain % 28];
      if (!n) { n = { s: new TH.Mesh(memo('plan1', () => new TH.PlaneGeometry(1, 1)), plat(0xffffff, { map: bouffee() })), t: 0, v: new TH.Vector3() }; n.s.frustumCulled = false; n.s.renderOrder = 6; n.s.userData.garder = true; nuages[nuageProchain % 28] = n; }
      nuageProchain++; n.s.layers.set(2);
      // une bouffée née sur le pupitre passe devant avec lui ; les autres vivent dans la scène
      if (parent) { if (!n.s.userData.devant) devant(n.s); } else if (n.s.userData.devant) { n.s.onBeforeRender = () => {}; n.s.onAfterRender = () => {}; n.s.userData.devant = false; }
      (parent || monde).add(n.s); n.s.position.copy(pos); n.v.set(vx, vy, vz); n.t = 0; n.vie = vie; n.taille = taille; n.s.visible = true; n.roule = Math.random() * 0.8 - 0.4; n.parent = parent || null;
    }

    /* ——— la trajectoire : TOUT le vol jusqu'au premier contact, des perles qui rapetissent, une cible à l'arrivée ———
       Deux passes : franches quand on les voit, pâles quand elles passent derrière un objet. Leur ombre au sol dit la profondeur. */
    const NP = 56, PASP = 0.52;
    let points = null, pointsBord = null, fantomes = null, ombres = null, marque = null, viseSale = true, derniereVisee = 0, impact = null;
    function construirePoints() {
      const boule = new TH.SphereGeometry(1, 10, 6);
      points = new TH.InstancedMesh(boule, plat(0xfff6dc, { instances: true }), NP);
      pointsBord = new TH.InstancedMesh(new TH.SphereGeometry(1.5, 10, 6), plat(0x17101c, { instances: true, side: TH.BackSide }), NP);
      const pale = plat(0xfff6dc, { instances: true }); pale.fragmentShader = 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 0.02); if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard; }'; pale.depthTest = false; pale.depthWrite = false;
      fantomes = new TH.InstancedMesh(boule, pale, NP);
      const sol = plat(0x3a2530, { instances: true }); sol.fragmentShader = 'uniform vec3 c; void main(){ if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard; gl_FragColor = vec4(c, 0.02); }';
      ombres = new TH.InstancedMesh(new TH.CircleGeometry(1, 10).rotateX(-Math.PI / 2), sol, NP);
      fantomes.renderOrder = 4; points.renderOrder = 6; pointsBord.renderOrder = 5;
      for (const o of [ombres, fantomes, points, pointsBord]) { o.frustumCulled = false; o.count = 0; o.layers.set(2); monde.add(o); }
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      const anneau = (r, l, coul) => { x.strokeStyle = coul; x.lineWidth = l; x.beginPath(); x.arc(64, 64, r, 0, TAU); x.stroke(); };
      anneau(40, 14, '#17101c'); anneau(40, 7, '#fff6dc'); anneau(6, 12, '#17101c'); anneau(6, 6, '#ff4a36');
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; for (const [l, coul] of [[12, '#17101c'], [5, '#fff6dc']]) { x.strokeStyle = coul; x.lineWidth = l; x.lineCap = 'round'; x.beginPath(); x.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40); x.lineTo(64 + Math.cos(a) * 55, 64 + Math.sin(a) * 55); x.stroke(); } }
      const m = plat(0xffffff, { map: new TH.CanvasTexture(c) }); m.depthTest = false; m.transparent = true;
      marque = new TH.Mesh(new TH.PlaneGeometry(1, 1), m); marque.renderOrder = 7; marque.visible = false; marque.frustumCulled = false; marque.userData.garder = true; marque.layers.set(2); monde.add(marque);
    }
    let chemin = [], cheminL = 0;
    /* le premier contact de la boule (rayon r) entre deux points de la courbe, ou null. La question est posée au moteur physique
       lui-même (vraies formes : cloche creuse, bacs, table, parois), pas à des boîtes englobantes. */
    let forme = null, formeR = 0; const rot0 = { x: 0, y: 0, z: 0, w: 1 };
    const solide = (col) => { const o = mo.parCol.get(col.handle); return !o || (!o.projectile && !o.mort); };
    const pris = (q) => mo.w.intersectionWithShape(q, rot0, forme, undefined, undefined, undefined, undefined, solide);
    function contact(a, b, r) {
      const n = Math.max(1, Math.ceil(a.distanceTo(b) / (r * 0.6)));
      for (let i = 1; i <= n; i++) {
        const f = i / n, q = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
        if (pris(q)) {      // on resserre entre le dernier point libre et le premier point pris
          let bas = (i - 1) / n, haut = f;
          for (let k = 0; k < 7; k++) { const m = (bas + haut) / 2; if (pris({ x: a.x + (b.x - a.x) * m, y: a.y + (b.y - a.y) * m, z: a.z + (b.z - a.z) * m })) haut = m; else bas = m; }
          return new TH.Vector3().lerpVectors(a, b, haut);
        }
      }
      return null;
    }
    function reglagesVisee() { return { munition: M.charge || 'boule', plateau: M.valeurs.plateau, inclinaison: M.valeurs.inclinaison, puissance: M.valeurs.puissance }; }
    function viser() {
      viseSale = false; chemin = []; impact = null; cheminL = 0;
      if (!mo || !mo.viser) return;
      let r = null;
      const arme = M.arme && niv.mode === 'armageddon';

      try { r = arme ? mo.viserArme(M.arme, reglagesVisee()) : mo.viser(reglagesVisee(), 220); } catch (e) { return; }
      if (!r || r.length < 6) return;
      const mu = FC.munition ? FC.munition(M.charge || 'boule') : null, rayon = arme ? 0.1 : (mu && mu.rayon) || 0.2;
      if (formeR !== rayon) { formeR = rayon; forme = new g.RAPIER.Ball(rayon); }
      let L = 0, av = null;
      for (let i = 0; i + 2 < r.length; i += 3) {
        const v = new TH.Vector3(r[i], r[i + 1], r[i + 2]);
        if (av) {
          const c = contact(av, v, rayon);
          if (c) { L += c.distanceTo(av); chemin.push({ v: c, L }); impact = c; break; }
          L += v.distanceTo(av);
        }
        chemin.push({ v, L }); av = v;
        if (L > 30 || v.y < -1) break;
      }
      cheminL = L;
    }
    const tmpM = () => memo('m4', () => new TH.Matrix4());
    function dessinerPoints(t) {
      if (!points) return;
      const m4 = tmpM(); let n = 0, no = 0;
      if (chemin.length > 1) {
        const pas = Math.max(PASP, cheminL / (NP - 1));
        let j = 1;
        for (let i = 0; i < NP; i++) {
          const L = 0.35 + (i + (t * 1.6) % 1) * pas; if (L > cheminL - (impact ? 0.4 : 0.1)) break;
          while (j < chemin.length - 1 && chemin[j].L < L) j++;
          const a = chemin[j - 1], b = chemin[j], f = borne((L - a.L) / Math.max(1e-6, b.L - a.L), 0, 1);
          const x = a.v.x + (b.v.x - a.v.x) * f, y = a.v.y + (b.v.y - a.v.y) * f, z = a.v.z + (b.v.z - a.v.z) * f;
          const r = U * (0.042 - 0.03 * borne(L / Math.max(4, cheminL), 0, 1));
          m4.makeScale(r, r, r); m4.setPosition(x, y, z); points.setMatrixAt(n, m4); pointsBord.setMatrixAt(n, m4); fantomes.setMatrixAt(n, m4); n++;
          const p = mo.plateau;
          if (y > 0.1 && (p ? Math.hypot(x - p.x, z - p.z) < p.rayon : z < mo.table.z1)) { m4.makeScale(r * 1.1, 1, r * 1.1); m4.setPosition(x, 0.015, z); ombres.setMatrixAt(no++, m4); }
        }
      }
      points.count = pointsBord.count = fantomes.count = n; ombres.count = no;
      for (const o of [points, pointsBord, fantomes, ombres]) o.instanceMatrix.needsUpdate = true;
      marque.visible = !!impact && n > 0;
      if (marque.visible) { const cam = camera(); marque.position.copy(impact); if (cam) marque.quaternion.copy(cam.quaternion); const k = 0.4 * (1 + 0.07 * Math.sin(t * 7)); marque.scale.set(k, k, k); }
    }

    /* ——— le pupitre ——— */
    const P = {};                                   // pièces animées
    const etatPupitre = FC.etatNeutre(); etatPupitre.gras = 1.2;
    let zones = [];                                  // { nom, x, y, r | w,h, z } en points du dessin
    let arme = null, armeId = null, sans = {}, bimMot = 'BIM !', replie = false;
    M.rails = function (b) { replie = !!b; if (W) taille(W, H); return M; };
    /* l'arme remplace le tube du canon, sur le même chariot */
    function armer(id) {
      if (id === armeId) return; armeId = id;
      if (arme) { arme.parent.remove(arme); arme = null; }
      if (fut) fut.visible = !id;
      if (id && chariot && FC.armeModele) { arme = FC.armeModele(id); arme.scale.setScalar(0.74); arme.traverse((o) => { o.frustumCulled = false; if (o.userData.trait) o.layers.set(2); }); fut.parent.add(arme); arme.rotation.copy(fut.rotation); arme.position.copy(fut.position); }
    }
    M.armer = function (id) { M.arme = id; armer(id); viseSale = true; majCases(); return M; };
    function viderGroupe(G) { FC.jeter(G); while (G.children.length) G.remove(G.children[0]); }
    function disposition() {
      const nb = Math.max(1, ordre.length), parRang = nb <= 6 ? nb : Math.ceil(nb / 2), rangs = nb <= 6 ? 1 : 2;
      const w = 300, hr = sans.creuset ? 92 : rangs === 1 ? 56 : 92, hc = sans.creuset ? -6 : rangs === 1 ? 88 : 66;
      const h = 154 + 60 + hc + hr + 14;
      return { w, h, hr, hc, rangs, parRang, yBas: 84, yMol: 182, yCreu: 214 + hc / 2, yRat: 214 + hc + hr / 2 + 4, slot: Math.min(58, 290 / parRang) };
    }
    function plaque(w, h, r, prof, biseau) {
      const sh = new TH.Shape();
      sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
      sh.lineTo(w / 2, h / 2 - r); sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
      sh.lineTo(-w / 2 + r, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
      sh.lineTo(-w / 2, -h / 2 + r); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
      return new TH.ExtrudeGeometry(sh, { depth: prof, bevelEnabled: true, bevelSize: biseau, bevelThickness: biseau, bevelSegments: 2, curveSegments: 6 });
    }
    function panneau(lot, cx, cy, w, h, z, couleur) {
      lot.ajoute(plaque(w, h, 14, 10, 4), mat(couleur == null ? COUL.petrole : couleur), cx, cy, z - 14);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        lot.ajoute(sph(4.2, 8, 6, Math.PI / 2), mat(COUL.laitonC, { brillant: 0.6 }), cx + sx * (w / 2 - 8), cy + sy * (h / 2 - 8), z, Math.PI / 2);
      }
    }
    const piece = (nom, x, y, z, parent) => { const G = pivot(parent || pupitre); G.position.set(x, y, z || 0); P[nom] = G; return G; };

    function construirePupitre() { const g0 = FC.geo.grain; if (FC.allege) FC.geo.grain = FC.allege.pupitre; try { batirPupitre(); } finally { FC.geo.grain = g0; } }
    function batirPupitre() {
      viderGroupe(pupitre); for (const c in P) delete P[c];
      D = disposition(); zones = [];
      const cx = D.w / 2;
      const lot = new Lot();
      const laiton = metal(COUL.laiton), laitonC = metal(COUL.laitonC, { brillant: 1 }), cuivre = metal(COUL.cuivre),
        acier = metal(COUL.acier), noir = mat(COUL.noir), bleu = mat(COUL.petrole), bleuF = mat(COUL.petroleF), bleuC = mat(COUL.petroleC), rouge = mat(COUL.rouge, { brillant: 0.8 });

      // socle : il descend sous l'écran et porte tout
      lot.ajoute(plaque(312, 210, 20, 30, 6), bleuF, cx, 64, -56);
      panneau(lot, cx, D.yBas + 1, 302, 160, 0, COUL.petrole);
      panneau(lot, cx, D.yMol, 302, 52, -2, COUL.petroleC);
      if (!sans.creuset) {
      // épine dorsale derrière le creuset et le râtelier
      lot.ajoute(boite(26, D.hc + 8, 16, 6), bleuF, 14, 210 + D.hc / 2, -34);
      lot.ajoute(boite(26, D.hc + 8, 16, 6), bleuF, 286, 210 + D.hc / 2, -34);
      for (let i = 0; i < 2; i++) lot.ajoute(cyl(6, 6, D.hc + 14, 10), cuivre, i ? 286 : 14, D.yCreu, -20);
      lot.ajoute(tube([[14, 205, -22], [10, D.yCreu + 20, -16], [70, D.yCreu - 30, -30], [cx - 30, D.yCreu - 34, -26]], 5, 30), cuivre, 0, 0, 0);
      lot.ajoute(tube([[286, 205, -22], [292, D.yCreu + 24, -16], [240, D.yCreu + 40, -40], [cx + 44, D.yCreu + 6, -30]], 5, 30), cuivre, 0, 0, 0);
      for (const [x, y] of [[14, 214], [286, 214], [14, D.yCreu + 16], [286, D.yCreu + 16]]) { lot.ajoute(tore(7.5, 2.6, 6, 16), laiton, x, y, -20, Math.PI / 2); }

      }

      /* la bande d'inclinaison */
      const bx = 36, by = D.yBas, bh = 134;
      lot.ajoute(plaque(48, bh + 12, 10, 8, 3), laiton, bx, by, -2);
      lot.ajoute(boite(9, bh - 22, 8, 4), noir, bx + 9, by, 9);
      P.grad = toile(64, 384, (x, w, h) => {
        const [a, b] = M.bornes.inclinaison;
        x.strokeStyle = x.fillStyle = '#2a1a10'; x.lineCap = 'round';
        for (let v = Math.ceil(a / 5) * 5; v <= b; v += 5) { const y = h - 24 - (v - a) / (b - a) * (h - 48), gros = v % 15 === 0; x.lineWidth = gros ? 7 : 3; x.beginPath(); x.moveTo(gros ? 38 : 48, y); x.lineTo(62, y); x.stroke(); if (gros) ecrire(x, String(v), 20, y, 40, '#2a1a10'); }
      });
      const gr = pancarte(21, bh - 4, 13, P.grad.tex); gr.position.set(bx - 9, by, 13.5); pupitre.add(gr);
      const curseur = piece('curseur', bx + 9, by, 16);
      { const l = new Lot(); l.ajoute(boite(38, 20, 16, 8), rouge, 0, 0, 4); for (let i = -1; i <= 1; i++) l.ajoute(boite(30, 2.2, 3, 1), mat(COUL.rougeF), 0, i * 5.5, 12.5, 0, 0, 0, 1, 1, 1, true); l.fin(curseur); }
      P.curseurY = [by - (bh - 38) / 2, by + (bh - 38) / 2];
      zones.push({ nom: 'inclinaison', x: bx, y: by, w: 58, h: bh + 16, z: 16 });

      const pq = sans.puissance ? new TH.Group() : pupitre, lq = sans.puissance ? new Lot() : lot;
      /* le potentiomètre de puissance */
      const px = 126, py = D.yBas - 3, pr = 57;
      lq.ajoute(cyl(pr + 6, pr + 9, 9, 44), laiton, px, py, 3, Math.PI / 2);
      P.cadran = toile(256, 256, (x, w) => {
        const c = w / 2; x.fillStyle = '#f7e6b4'; x.beginPath(); x.arc(c, c, c - 3, 0, TAU); x.fill();
        const A = (v) => Math.PI * (0.75 + 1.5 * v);
        const arc = (a, b, coul) => { x.strokeStyle = coul; x.lineWidth = 15; x.beginPath(); x.arc(c, c, c - 34, A(a), A(b)); x.stroke(); };
        arc(0, 0.45, '#3f9a5a'); arc(0.45, 0.78, '#f0a21c'); arc(0.78, 1, '#d5231c');
        if (feutre) {                                   // niveau du silence : au-delà de 34 %, le canon réveille — zone grisée et hachurée
          const [fa, fb] = M.bornes.puissance, u = borne((0.34 - fa) / (fb - fa), 0, 1); arc(u, 1, '#77728f');
          x.strokeStyle = '#241a22'; x.lineWidth = 3; for (let v = u + 0.012; v < 1; v += 0.028) { const a = A(v); x.beginPath(); x.moveTo(c + Math.cos(a - 0.05) * (c - 42), c + Math.sin(a - 0.05) * (c - 42)); x.lineTo(c + Math.cos(a + 0.05) * (c - 26), c + Math.sin(a + 0.05) * (c - 26)); x.stroke(); }
        }
        x.strokeStyle = '#2a1a10';
        for (let i = 0; i <= 20; i++) { const a = A(i / 20), gros = i % 5 === 0; x.lineWidth = gros ? 7 : 3; x.beginPath(); x.moveTo(c + Math.cos(a) * (c - 8), c + Math.sin(a) * (c - 8)); x.lineTo(c + Math.cos(a) * (c - (gros ? 30 : 22)), c + Math.sin(a) * (c - (gros ? 30 : 22))); x.stroke(); }
        ecrire(x, P.force != null ? Math.round(P.force * 100) + ' %' : 'FORCE', c, c + 90, 40, '#2a1a10');
      });
      const cad = new TH.Mesh(new TH.CircleGeometry(pr, 48), plat(0xffffff, { map: P.cadran.tex }));
      cad.position.set(px, py, 8.2); cad.userData.garder = true; pq.add(cad);
      const bouton = piece('pot', px, py, 9, pq);
      { const l = new Lot();
        l.ajoute(cyl(25, 29, 16, 40), noir, 0, 0, 8, Math.PI / 2);
        for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; l.ajoute(brique(4.6, 6, 15), noir, Math.cos(a) * 26, Math.sin(a) * 26, 8, 0, 0, a + Math.PI / 2, 1, 1, 1, true); }
        l.ajoute(cyl(14, 17, 8, 28), laitonC, 0, 0, 19, Math.PI / 2);
        const ag = new TH.Shape(); ag.moveTo(-5, 0); ag.lineTo(5, 0); ag.lineTo(0.8, 50); ag.lineTo(-0.8, 50); ag.closePath();
        l.ajoute(new TH.ExtrudeGeometry(ag, { depth: 2.5, bevelEnabled: false }), rouge, 0, 0, 23);
        l.ajoute(sph(6, 12, 8), laiton, 0, 0, 25);
        l.fin(bouton); }
      if (!sans.puissance) zones.push({ nom: 'puissance', x: px, y: py, r: pr + 6, z: 20 });

      /* le gros bouton BIM */
      const bbx = sans.puissance ? 172 : 240, bby = D.yBas - 14;
      lot.ajoute(plaque(108, 104, 16, 10, 4), mat(COUL.jaune), bbx, bby - 2, -12);
      {
        const [j, n2] = bandes((u, v) => [bbx - 52 + 104 * u, bby - 52 + 100 * v, 2.6], 10, 5, 1, true);
        lot.ajoute(n2, mat(COUL.noir), 0, 0, 0, 0, 0, 0, 1, 1, 1, true); void j;
      }
      lot.ajoute(cyl(47, 52, 14, 40), laiton, bbx, bby, 12, Math.PI / 2);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; lot.ajoute(sph(5, 8, 6), acier, bbx + Math.cos(a) * 58, bby + Math.sin(a) * 56, 12); }
      const bim = piece('bim', bbx, bby, 18);
      { const l = new Lot();
        l.ajoute(cyl(41, 42, 14, 40), rouge, 0, 0, 4, Math.PI / 2);
        l.ajoute(sph(41, 36, 14, Math.PI / 2), rouge, 0, 0, 10, Math.PI / 2, 0, 0, 1, 0.5, 1);
        l.fin(bim); }
      P.bimTexte = toile(256, 128, (x, w, h) => ecrire(x, bimMot, w / 2, h / 2 + 4, 82, '#fff6dc', '#5e0d09'));
      const tx = pancarte(72, 36, 31.5, P.bimTexte.tex); tx.position.y = -2; tx.material.depthTest = false; bim.add(tx);
      zones.push({ nom: 'bim', x: bbx, y: bby, r: 50, z: 30 });
      // voyant « prêt » et petit manomètre au-dessus
      const voyant = piece('voyant', 277, 143, 6);
      { const l = new Lot(); l.ajoute(cyl(9, 10, 6, 16), laiton, 0, 0, -2, Math.PI / 2); l.fin(voyant);
        P.lampe = new TH.Mesh(sph(6.5, 12, 8), plat(0x55e06a)); P.lampe.position.z = 3; P.lampe.userData.garder = true; voyant.add(P.lampe); }
      lot.ajoute(cyl(17, 18, 8, 24), laiton, 201, 142, 2, Math.PI / 2);
      lot.ajoute(cyl(13, 13, 2, 24), mat(COUL.creme), 201, 142, 7, Math.PI / 2);
      const mano = piece('mano', 201, 142, 9.5); { const l = new Lot(); l.ajoute(boite(2.4, 14, 2, 1), rouge, 0, 5, 0); l.ajoute(sph(2.6, 8, 6), noir, 0, 0, 0); l.fin(mano); }
      // interrupteur du ralenti
      const tx2 = 243;
      lot.ajoute(boite(30, 16, 8, 6), noir, tx2, 144, 2);
      const inter = piece('inter', tx2, 144, 8); { const l = new Lot(); l.ajoute(cyl(3, 4, 16, 10), acier, 0, 6, 0); l.ajoute(sph(6, 12, 8), laitonC, 0, 15, 0); l.fin(inter); }
      P.tortue = toile(176, 64, (x, w, h, on) => ecrire(x, 'TORTUE', w / 2, h / 2 + 4, 56, on ? '#8ef0a0' : '#fff6dc', '#17101c'));
      const tt = pancarte(62, 23, 16, P.tortue.tex); tt.position.set(tx2 - 3, 132, 16); tt.material.depthTest = false; pupitre.add(tt);
      zones.push({ nom: 'ralenti', x: tx2, y: 146, w: 46, h: 36, z: 12 });

      /* la molette du plateau : un tambour vertical qui dépasse d'une fente, et son petit train d'engrenages */
      const mx = 134, my = D.yMol;
      lot.ajoute(plaque(168, 40, 14, 8, 3), laiton, mx, my, -6);
      lot.ajoute(boite(148, 32, 10, 8), noir, mx, my, 0);
      const mol = piece('molette', mx, my, -10);
      const tambour = piece('tambour', 0, 0, 0, mol);
      // le tambour est un cylindre d'axe vertical très large : on n'en voit que l'avant
      mol.scale.set(1, 1, 0.36);
      { const l = new Lot(), R = 70;
        l.ajoute(cyl(R, R, 24, 72, true), laiton, 0, 0, 0);
        for (let i = 0; i < 56; i++) { const a = i / 56 * TAU; l.ajoute(brique(3.8, i % 7 === 0 ? 28 : 24, 9), i % 7 === 0 ? rouge : laitonC, Math.sin(a) * R, 0, Math.cos(a) * R, 0, a, 0, 1, 1, 1, i % 7 !== 0); }
        l.ajoute(tore(R, 3.4, 8, 72), laiton, 0, 13, 0, Math.PI / 2, 0, 0, 1, 1, 1, true);
        l.ajoute(tore(R, 3.4, 8, 72), laiton, 0, -13, 0, Math.PI / 2, 0, 0, 1, 1, 1, true);
        l.fin(tambour); }
      for (const s of [-1, 1]) lot.ajoute(boite(13, 42, 34, 5), bleuF, mx + s * 80, my, 4);
      // index et lectures : chaque commande porte son chiffre
      lot.ajoute(cyl(0.1, 6, 9, 3), rouge, mx, my + 18, 20, 0, 0, Math.PI);
      const ecran = (coul, texte) => toile(192, 72, (x, w, h, v) => { x.fillStyle = '#10202c'; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 18); x.fill(); x.lineWidth = 6; x.strokeStyle = '#f6cf63'; x.stroke(); v = v || 0; ecrire(x, texte(v), w / 2, h / 2 + 5, 64, coul); });
      const chiffre = (v) => Math.abs(v).toFixed(v % 1 ? 1 : 0) + '°';
      P.lecture = ecran('#8ef0e0', (v) => (v > 0 ? '▶ ' : v < 0 ? '◀ ' : '') + chiffre(v));
      const lec = pancarte(60, 23, 30, P.lecture.tex); lec.position.set(mx, my + 28, 30); lec.material.depthTest = false; pupitre.add(lec);
      P.lectureI = ecran('#ffd36a', (v) => '▲ ' + chiffre(v));
      const lecI = pancarte(56, 22, 30, P.lectureI.tex); lecI.position.set(31, by + bh / 2 + 18, 30); lecI.material.depthTest = false; pupitre.add(lecI);
      zones.push({ nom: 'plateau', x: mx, y: my, w: 180, h: 50, z: 18 });
      // engrenages (module 2.6) : la molette les entraîne, ils s'engrènent pour de bon
      P.train = [];
      const gm = 2.6, G1 = 14, G2 = 10, G3 = 12, c1 = [274, my - 1];
      const phi1 = -0.5 * Math.PI, c2 = [c1[0] + Math.cos(phi1) * gm * (G1 + G2) / 2, c1[1] + Math.sin(phi1) * gm * (G1 + G2) / 2];
      const phi2 = -0.15, c3 = [c2[0] + Math.cos(phi2) * gm * (G2 + G3) / 2, c2[1] + Math.sin(phi2) * gm * (G2 + G3) / 2];
      for (const [c, n, coul, zz] of [[c1, G1, laiton, 6], [c2, G2, cuivre, 6], [c3, G3, acier, 6]]) {
        const G = pivot(pupitre); G.position.set(c[0], c[1], zz);
        const l = new Lot(); l.ajoute(dents(gm, n, 7, n > 11 ? 4 : 0), coul, 0, 0, 0); l.ajoute(cyl(3.4, 3.4, 12, 10), noir, 0, 0, 1, Math.PI / 2); l.fin(G);
        P.train.push(G);
      }
      P.trainDef = [G1, G2, G3, phi1, phi2];

      const pc = sans.creuset ? new TH.Group() : pupitre, lc = sans.creuset ? new Lot() : lot;
      /* le creuset et ses deux berceaux */
      const cux = cx + 8, cuy = D.yCreu, e = D.rangs === 1 ? 1 : 0.78;
      lc.ajoute(boite(250, 10, 40, 4), bleuF, cx, cuy - 36 * e, -6);
      lc.ajoute(tour([[0.1, -22], [22, -21], [28, -6], [33, 16], [36, 20], [33, 23], [29, 19]], 36), cuivre, cux, cuy, 4, 0, 0, 0, e, e, e);
      lc.ajoute(tore(33.5 * e, 3 * e, 8, 36), laiton, cux, cuy + 19 * e, 4, Math.PI / 2);
      for (let i = 0; i < 9; i++) { const a = -0.2 + i / 8 * (Math.PI + 0.4); lc.ajoute(sph(2.2, 6, 4), laitonC, cux + Math.cos(a) * 30 * e, cuy + 6 * e, 4 + Math.sin(a) * 30 * e); }
      lc.ajoute(cyl(18 * e, 22 * e, 10 * e, 24), noir, cux, cuy - 28 * e, 4);
      P.liquide = new TH.Mesh(new TH.CircleGeometry(30 * e, 32), plat(COUL.liquide)); P.liquide.userData.garder = true;
      P.liquide.rotation.x = -Math.PI / 2; P.liquide.position.set(cux, cuy + 17 * e, 4); pc.add(P.liquide);
      P.bulles = [];
      for (let i = 0; i < 5; i++) { const b = new TH.Mesh(sph(6 * e, 8, 6), plat(i % 2 ? 0xfff9b0 : 0xf2d21c)); b.userData.garder = true; b.position.set(cux, cuy + 18 * e, 4); pc.add(b); P.bulles.push(b); }
      P.flammes = [];
      for (let i = 0; i < 5; i++) { const f = new TH.Mesh(new TH.ConeGeometry(4.2 * e, 15 * e, 10), plat(i % 2 ? 0x7fe0ff : 0x2a7dff)); f.userData.garder = true; f.position.set(cux + (i - 2) * 7 * e, cuy - 29 * e, 26 * e); pc.add(f); P.flammes.push(f); }
      P.cux = cux; P.cuy = cuy; P.ce = e;
      if (!sans.creuset) zones.push({ nom: 'creuset', x: cux, y: cuy, r: 36 * e, z: 20 });
      P.berceaux = [];
      for (let i = 0; i < 2; i++) {
        const x = cux + (i ? 72 : -72), y = cuy - 8 * e;
        lc.ajoute(sph(22 * e, 24, 10, Math.PI / 2), metal(COUL.laiton, { double: true }), x, y, 8, Math.PI, 0, 0, 1, 0.78, 1);
        lc.ajoute(tore(22 * e, 2.6 * e, 8, 28), laitonC, x, y, 8, Math.PI / 2);
        lc.ajoute(cyl(5 * e, 7 * e, 14 * e, 10), laiton, x, y - 21 * e, 8);
        const G = piece('berceau' + i, x, y + 3 * e, 8, pc); P.berceaux[i] = G;
        if (!sans.creuset) zones.push({ nom: 'berceau' + i, x, y: y + 3 * e, r: 27 * e, z: 8 });
      }
      P.fusionne = toile(256, 72, (x, w, h) => ecrire(x, 'TOUCHE : FUSION !', w / 2, h / 2 + 3, 38, '#fff27a', '#3a1c00'));
      const fu = pancarte(136, 38, 44, P.fusionne.tex); fu.position.set(cux, cuy + 42 * e, 44); fu.material.depthTest = false; fu.visible = false; pc.add(fu); P.affiche = fu;
      /* le levier « retour d'un tir » : à gauche du creuset */
      const lx = 36, ly = cuy - 22 * e;
      lc.ajoute(boite(40, 18, 30, 7), laiton, lx, ly, 0);
      lc.ajoute(boite(8, 6, 26, 2), noir, lx, ly + 9, 2);
      const lev = piece('levier', lx, ly + 2, 14, pc);
      { const l = new Lot(); l.ajoute(cyl(3.6, 4.6, 40 * e, 12), acier, 0, 20 * e, 0); l.fin(lev);
      }
      { const l = new Lot(); l.ajoute(sph(11.5 * e, 18, 12), mat(COUL.rouge, { brillant: 0.95 }), 0, 43 * e, 0); l.fin(lev); }
      P.retour = toile(176, 64, (x, w, h, on) => ecrire(x, 'RETOUR', w / 2, h / 2 + 4, 56, on ? '#ffe27a' : '#dbe6ee', '#17101c'));
      const re = pancarte(66, 24, 30, P.retour.tex); re.position.set(lx + 2, ly - 8, 30); re.material.depthTest = false; pc.add(re);
      if (!sans.creuset) zones.push({ nom: 'retour', x: lx + 2, y: ly + 20 * e, w: 52, h: 66, z: 14 });

      /* la munition en main, en grand et seule (ni étagère ni coupelle : elle les traversait) ; un toucher ouvre tout le reste */
      {
        P.cases = {};
        const y = D.yRat;
        const R = Math.min(30, D.hr * 0.42);
        P.enMain = pivot(pupitre); P.enMain.position.set(50, y, 14); P.enMainId = null;
        const rayonMain = R;
        P.nomMain = toile(384, 160, (x, w, h, nom, n) => {
          x.fillStyle = '#fff3cf'; x.strokeStyle = '#17101c'; x.lineWidth = 7; x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, 26); x.fill(); x.stroke();
          if (!nom) return;
          let t = 58; x.font = t + 'px ' + POLICE; while (x.measureText(nom).width > w - 34 && t > 26) { t -= 2; x.font = t + 'px ' + POLICE; }
          ecrire(x, nom, w / 2, 48, t, '#17101c');
          x.fillStyle = '#d5231c'; x.beginPath(); x.roundRect(22, 90, w - 44, 54, 16); x.fill(); x.stroke();
          ecrire(x, (n === Infinity ? '∞' : '×' + n) + '   CHANGER ▲', w / 2, 120, 38, '#fff6dc');
        });
        const q = pancarte(188, 78, 20, P.nomMain.tex); q.position.set(192, y, 20); q.material.depthTest = false; pupitre.add(q);
        P.rayonMain = rayonMain;
        zones.push({ nom: 'tiroir', x: cx, y, w: 290, h: D.hr, z: 16 });
      }

      // poids lisibles, ou tirs comptés : écrits sur le râtelier quand le niveau le demande
      P.kg = [];
      if (poidsVisibles && M.charge) for (const id of [M.charge]) {
        const c = { x: 50, y: D.yRat, rayon: P.rayonMain }, mu = FC.munition ? FC.munition(id) : FC.munitions && FC.munitions[id]; if (!mu) continue;
        const t = toile(128, 48, (x, w, h) => { x.fillStyle = '#ffe27a'; x.strokeStyle = '#17101c'; x.lineWidth = 6; x.beginPath(); x.roundRect(5, 5, w - 10, h - 10, 12); x.fill(); x.stroke(); ecrire(x, String(Math.round(mu.masse * 10) / 10).replace('.', ',') + ' kg', w / 2, h / 2 + 3, 38, '#17101c'); });
        const q = pancarte(48, 18, 34, t.tex); q.position.set(c.x, c.y + c.rayon + 9, 34); q.material.depthTest = false; pupitre.add(q);
      }
      if (niv && niv.tirs) {
        const t = toile(256, 64, (x, w, h) => { x.fillStyle = '#d5231c'; x.strokeStyle = '#17101c'; x.lineWidth = 7; x.beginPath(); x.roundRect(5, 5, w - 10, h - 10, 14); x.fill(); x.stroke(); ecrire(x, niv.tirs === 1 ? 'UN SEUL TIR !' : niv.tirs + ' TIRS, PAS PLUS', w / 2, h / 2 + 3, 36, '#fff6dc'); });
        const q = pancarte(130, 33, 36, t.tex); q.position.set(cx, D.yRat + (D.rangs === 1 ? 36 : 58), 36); q.material.depthTest = false; pupitre.add(q);
      }
      P.lueurs = [];
      for (let i = 0; i < 2; i++) { const a = new TH.Mesh(tore(28 * e, 3.2, 8, 36), plat(0xfff27a)); a.position.set(cux + (i ? 72 : -72), cuy - 8 * e, 9); a.rotation.x = Math.PI / 2 - 0.45; a.userData.garder = true; a.visible = false; pupitre.add(a); P.lueurs.push(a); }

      lot.fin(pupitre);
      FC.encrer(pupitre, { gardeDem: true, etat: etatPupitre });
      // cheminée qui crache un peu
      P.cheminee = new TH.Vector3(292, D.yRat + 40, -20);
      // boule tenue au doigt
      P.tenue = new TH.Group(); P.tenue.position.z = 70; P.tenue.visible = false; pupitre.add(P.tenue);
      pupitre.traverse((o) => { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; o.layers.set(2); });
      pupitre.visible = true;
      majCases(); majBerceaux(); majLectures(true);
      devant(pupitre);
      sale = false;
    }

    function majCases() {
      if (!P.enMain) return;
      const id = M.arme || M.charge, mu = !id ? null : M.arme ? FC.armes[id] : FC.munition ? FC.munition(id) : FC.munitions[id];
      const n = !id ? 0 : M.arme ? Infinity : Math.max(0, (stock[id] || 0) - M.berceaux.filter((x) => x === id).length);
      if (P.enMainId !== id) {
        P.enMainId = id; while (P.enMain.children.length) P.enMain.remove(P.enMain.children[0]);
        if (id) { let t; if (M.arme) { const m2 = FC.armeModele(id); m2.rotation.y = 1.25; const k2 = P.rayonMain / 0.85; m2.scale.setScalar(k2); m2.position.x = 0.28 * k2; t = new TH.Group(); t.add(m2); } else t = tete(id, P.rayonMain); t.traverse((o) => { o.layers.set(2); o.frustumCulled = false; }); P.enMain.add(devant(t)); }
        if (poidsVisibles) sale = true;
      }
      const cle = (mu ? mu.nom : '') + n;
      armer(M.arme);
      if (P.nomMain.cle !== cle) { P.nomMain.cle = cle; P.nomMain.refaire(mu ? mu.nom : '', n); }
    }
    function majBerceaux() {
      if (!P.berceaux) return;
      for (let i = 0; i < 2; i++) {
        const G = P.berceaux[i]; while (G.children.length) G.remove(G.children[0]);
        if (M.berceaux[i]) { const t = tete(M.berceaux[i], 17 * P.ce); t.traverse((o) => o.layers.set(2)); G.add(devant(t)); }
      }
      P.affiche.visible = !!(M.berceaux[0] && M.berceaux[1]) && !P.cuisson;
    }
    let luP = null, luI = null;
    let luT = -9;
    function majLectures(force) {
      const v = M.valeurs;
      if (!force && FC.allege && temps - luT < 0.12) return; luT = temps; /* huit fois par seconde : chaque texte refait est une image renvoyée à la carte */
      if (P.lecture && (force || v.plateau !== luP)) { P.lecture.refaire(v.plateau); luP = v.plateau; }
      if (P.lectureI && (force || v.inclinaison !== luI)) { P.lectureI.refaire(v.inclinaison); luI = v.inclinaison; }
      if (P.cadran && (force || v.puissance !== P.force)) { P.force = v.puissance; P.cadran.refaire(); }
    }

    /* ——— placement : le pupitre reste collé au coin droit de l'écran, quelle que soit la caméra ——— */
    const cam0 = { cle: '' };
    let origine = { x: 0, y: 0 }, distance = 5, ecart = { droite: 0, bas: 0, haut: 0 };
    let ret = 0, retBut = 0, kPlein = 1.4;          // 0 = tout sous la main ; 1 = la machine s'efface un peu
    function taille(l, h) {
      W = l; H = h;
      const d = D;
      kPlein = Math.min((H - 16) / (d.h - 8), (W * (replie ? 0.205 : 0.268)) / d.w, 1.45);   // sur le rail, la machine se replie pour laisser courir le chariot
      ajuster();
    }
    function ajuster() {
      k = kPlein * (1 - 0.2 * ret);
      // place prise à droite et en bas par les menus ouverts : le pupitre glisse (et rapetisse s'il le faut), la scène ne bouge pas
      if (ecart.bas || ecart.haut) k = Math.min(k, (H - ecart.bas - ecart.haut - 8) / (D.h + (ecart.haut ? 44 : 0)));   // les pancartes dépassent le dessus du pupitre
      origine = { x: W - D.w * k - 22 - ecart.droite, y: H - 16 - ecart.bas + ret * H * 0.02 };          // rien d'important à moins de 24 points d'un bord ; coin bas gauche du dessin, en pixels
      cam0.cle = ''; marges();
    }
    function marges() {
      const bord = 22;
      // peu de marge en bas : le montage d'abord, le canon peut dépasser un peu (sa bouche et la trajectoire restent)
      const m = { haut: H < 500 ? 40 : 66, bas: Math.round(H * (H < 500 ? 0.13 : 0.15)), gauche: 0, droite: Math.round(D.w * kPlein * (1 - 0.2 * ret) + bord) };
      M._marges = m;
      if (s && s.marge) { try { s.marge(m); } catch (e) { /* le rendu garde son cadrage */ } }
      return m;
    }
    M.ecarter = function (droite, bas, haut) { if (droite === ecart.droite && bas === ecart.bas && haut === ecart.haut) return M; ecart = { droite, bas, haut }; if (D) ajuster(); return M; };
    M.retrait = function (v) { retBut = borne(v, 0, 1); return M; };
    M.retire = () => ret;
    const v1 = () => new TH.Vector3();
    function surEcran(px, py, dist, cam) {             // point du monde à la distance voulue sous le pixel
      const a = v1().set(px / W * 2 - 1, -(py / H) * 2 + 1, 0.5).unproject(cam);
      const o = v1().setFromMatrixPosition(cam.matrixWorld), avant = v1().set(0, 0, -1).transformDirection(cam.matrixWorld);
      const r = a.sub(o).normalize();
      return o.addScaledVector(r, dist / Math.max(0.2, r.dot(avant)));
    }
    function placer(cam) {
      cam.updateMatrixWorld();
      const cle = cam.matrixWorld.elements.join() + cam.projectionMatrix.elements.join() + W + 'x' + H + 'x' + D.h;
      if (cle === cam0.cle) return false;
      cam0.cle = cle;
      const o = v1().setFromMatrixPosition(cam.matrixWorld), avant = v1().set(0, 0, -1).transformDirection(cam.matrixWorld);
      const milieu = pointVoie(0).sub(o).dot(avant);
      distance = Math.max(cam.near * 1.12, milieu * 0.72);
      const c = surEcran(origine.x + D.w * k / 2, origine.y - D.h * k / 2, distance, cam);
      const d = surEcran(origine.x + D.w * k / 2 + 100, origine.y - D.h * k / 2, distance, cam);
      const unPoint = c.distanceTo(d) / 100 * k;
      pupitre.quaternion.setFromRotationMatrix(cam.matrixWorld);
      pupitre.quaternion.multiply(new TH.Quaternion().setFromEuler(new TH.Euler(-0.07, -0.075, 0)));
      pupitre.scale.setScalar(unPoint);
      pupitre.position.copy(c).sub(v1().set(D.w / 2, D.h / 2, 0).multiplyScalar(unPoint).applyQuaternion(pupitre.quaternion));
      pupitre.updateMatrixWorld(true);
      return true;
    }
    function projeter(x, y, z, cam) {                  // point du dessin → pixel
      const v = v1().set(x, y, z || 0).applyMatrix4(pupitre.matrixWorld).project(cam);
      return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H };
    }
    function zoneSous(px, py) {
      const cam = camera(); if (!cam || !pupitre.visible) return null;
      let mieux = null, md = 1e9;
      for (const z of zones) {
        const c = projeter(z.x, z.y, z.z, cam);
        let dedans, d;
        if (z.r) { const r = Math.max(23, z.r * k); d = Math.hypot(px - c.x, py - c.y) / r; dedans = d <= 1.02; }
        else { const w = Math.max(46, z.w * k) / 2, h = Math.max(46, z.h * k) / 2; const ux = Math.abs(px - c.x) / w, uy = Math.abs(py - c.y) / h; d = Math.max(ux, uy); dedans = d <= 1; }
        if (dedans && d < md) { md = d; mieux = { z, c }; }
      }
      return mieux;
    }
    function dansPupitre(px, py) { return pupitre.visible && px > origine.x - 4 && py > origine.y - D.h * k - 4; }

    /* ——— les doigts ——— */
    function regler(nom, val) {
      if (nom === 'plateau' && enRail()) { const d = val - M.valeurs.plateau; if (d) { mo.tourner(d); M.valeurs.plateau = val; if (M.surChange) M.surChange(M.valeurs); } return; }
      const [a, b] = M.bornes[nom], p = PAS[nom];
      const v = Math.round(borne(val, a, b) / p) * p, av = M.valeurs[nom];
      const net = Math.round(v * 1000) / 1000;
      if (net === av) return;
      M.valeurs[nom] = net; viseSale = true;
      const cran = nom === 'puissance' ? 0.04 : 2;
      if (Math.floor(net / cran) !== Math.floor(av / cran)) son('cran', { nom, v: net });
      bruit();
    }
    const doigts = new Map();
    let pince = null, toucher = { t: 0, x: 0, y: 0 };
    let elCible = null;
    function brancher(el) {
      elCible = el;
      el.addEventListener('pointerdown', bas); el.addEventListener('pointermove', bouge);
      el.addEventListener('pointerup', haut); el.addEventListener('pointercancel', haut);
      el.addEventListener('wheel', molette, { passive: false }); // souris : la molette cadre, comme les deux doigts
      addEventListener('keydown', touche);
    }
    function molette(e) { if (!pupitre.visible || !M.surPlan) return; e.preventDefault(); M.surPlan(Math.exp(-e.deltaY * 0.0012), 0, 0); }
    const pos = (e) => { const r = elCible.getBoundingClientRect(); return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) }; };
    function bas(e) {
      const p = pos(e), t = zoneSous(p.x, p.y);
      const d = { x: p.x, y: p.y, x0: p.x, y0: p.y, t: e.timeStamp, t0: e.timeStamp, nom: null, val: 0, c: null, id: null };
      if (t) {
        d.nom = t.z.nom; d.c = t.c; d.id = t.z.id;
        if (d.nom === 'plateau' || d.nom === 'inclinaison' || d.nom === 'puissance') { d.val = M.valeurs[d.nom]; son('prise', { nom: d.nom }); }
        if (d.nom === 'bim') { P.enfonce = 1; if (M.arme) { M.gachette = M.appui = true; son('prise', { nom: 'bim' }); } }
              } else if (dansPupitre(p.x, p.y)) d.nom = 'rien';
      else {
        d.nom = 'scene';
        const autre = [...doigts.values()].find((q) => q.nom === 'scene' || q.nom === 'pince');
        if (autre) {      // un second doigt : on ne vise plus, on cadre ; la visée d'avant est rendue
          if (autre.vise) { regler('plateau', autre.p0); regler('inclinaison', autre.i0); autre.vise = false; }
          autre.nom = d.nom = 'pince'; pince = null;
        }
      }
      doigts.set(e.pointerId, d);
      try { elCible.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
      e.preventDefault();
    }
    // lent = fin ; vif = ample
    const allure = (dist, dt) => { const v = dist / Math.max(4, dt); return 0.28 + 0.9 * borne((v - 0.05) / 0.6, 0, 1); };
    function bouge(e) {
      const d = doigts.get(e.pointerId); if (!d) return;
      const p = pos(e), dx = p.x - d.x, dy = p.y - d.y, dt = e.timeStamp - d.t, g2 = allure(Math.hypot(dx, dy), dt);
      d.x = p.x; d.y = p.y; d.t = e.timeStamp;
      if (d.nom === 'pince') {
        const deux = [...doigts.values()].filter((q) => q.nom === 'pince');
        if (deux.length === 2) {
          const [a, b] = deux, e2 = Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
          if (pince && M.surPlan) M.surPlan(e2 / pince.e, cx - pince.cx, cy - pince.cy);
          pince = { e: e2, cx, cy };
        }
      } else if (d.nom === 'plateau') { d.val = borne(d.val + dx / k * (enRail() ? 1.3 : 0.32) * g2, ...M.bornes.plateau); regler('plateau', d.val); }
      else if (d.nom === 'inclinaison') { d.val = borne(d.val - dy / k * 0.5 * g2, ...M.bornes.inclinaison); regler('inclinaison', d.val); }
      else if (d.nom === 'puissance') {
        // tourner autour du bouton, ou glisser en hauteur
        const a0 = Math.atan2(p.y - dy - d.c.y, p.x - dx - d.c.x), a1 = Math.atan2(p.y - d.c.y, p.x - d.c.x);
        let da = a1 - a0; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU;
        const loin = Math.hypot(p.x - d.c.x, p.y - d.c.y) > 18 * k;
        const tourne = loin ? da / (Math.PI * 1.5) : 0, tire = -dy / (170 * k) * g2;
        const radialement = Math.abs(dy) > Math.abs(da) * Math.hypot(p.x - d.c.x, p.y - d.c.y) * 1.2;
        d.val = borne(d.val + (radialement || !loin ? tire : tourne * (0.5 + 0.5 * g2)), ...M.bornes.puissance); regler('puissance', d.val);
      } else if (d.nom === 'scene') {
        if (!d.vise && Math.hypot(p.x - d.x0, p.y - d.y0) > 9) { d.vise = true; d.p0 = d.vp = M.valeurs.plateau; d.i0 = d.vi = M.valeurs.inclinaison; }
        if (d.vise) {
          d.vp = borne(d.vp + dx * (enRail() ? 0.3 : 0.11) * g2 * (1280 / Math.max(844, W)), ...M.bornes.plateau); d.vi = borne(d.vi - dy * 0.13 * g2 * (800 / Math.max(390, H)), ...M.bornes.inclinaison);
          regler('plateau', d.vp); regler('inclinaison', d.vi);
        }
      }
      e.preventDefault();
    }
    const dispo = (id) => (stock[id] || 0) - M.berceaux.filter((x) => x === id).length;
    function haut(e) {
      const d = doigts.get(e.pointerId); if (!d) return; doigts.delete(e.pointerId);
      if (enRail() && (d.nom === 'plateau' || d.nom === 'scene')) mo.lacher();
      if (d.nom === 'bim') M.gachette = false;
      if (!pupitre.visible) return;
      const p = pos(e), t = zoneSous(p.x, p.y), sur = t && t.z.nom, petit = Math.hypot(p.x - d.x0, p.y - d.y0) < 14, glisse = Math.hypot(p.x - d.x0, p.y - d.y0) < 32;   // un doigt qui glisse un peu en se levant ouvre quand même
      if (e.type === 'pointercancel') { P.tenue.visible = false; return; }
      if (d.nom === 'pince') { pince = null; return; }
      if (d.nom === 'scene' && !d.vise && petit) {
        if (e.timeStamp - toucher.t < 450 && Math.hypot(p.x - toucher.x, p.y - toucher.y) < 40) { toucher.t = 0; if (M.surRecadrer) M.surRecadrer(); }
        else toucher = { t: e.timeStamp, x: p.x, y: p.y };
      }
      if (d.nom === 'bim') { if (sur === 'bim' && !M.arme) declencher(); }
      else if (d.nom === 'retour') { if (sur === 'retour') annuler(); }
      else if (d.nom === 'ralenti') { if (sur === 'ralenti') basculerRalenti(); }
      else if (d.nom === 'creuset') { if (sur === 'creuset' || glisse) { if (M.berceaux[0] && M.berceaux[1]) fusionner(); else if (M.surTiroir) M.surTiroir(); } }
      else if (d.nom === 'tiroir') { if ((sur === 'tiroir' || glisse) && M.surTiroir) M.surTiroir(); }
      else if (d.nom === 'berceau0' || d.nom === 'berceau1') {
        const i = d.nom === 'berceau1' ? 1 : 0;
        if (M.berceaux[i]) { M.berceaux[i] = null; son('clac'); } else if (M.charge && dispo(M.charge) > 0) { poser(i, M.charge); }
        apresStock();
      }
    }
    function touche(e) {
      if (!pupitre.visible || e.target && /INPUT|TEXTAREA/.test(e.target.tagName) || g.MENU && g.MENU.dansMenu && g.MENU.dansMenu(e.target)) return;
      const f = e.shiftKey ? 0.5 : 2;
      if (e.key === 'ArrowLeft') regler('plateau', M.valeurs.plateau - f);
      else if (e.key === 'ArrowRight') regler('plateau', M.valeurs.plateau + f);
      else if (e.key === 'ArrowUp') regler('inclinaison', M.valeurs.inclinaison + f);
      else if (e.key === 'ArrowDown') regler('inclinaison', M.valeurs.inclinaison - f);
      else if (e.key === '+' || e.key === '=') regler('puissance', M.valeurs.puissance + 0.02 * f);
      else if (e.key === '-') regler('puissance', M.valeurs.puissance - 0.02 * f);
      else if (e.key === ' ' || e.key === 'Enter') { if (M.arme) M.gachette = M.appui = true; else declencher(); }
      else return;
      e.preventDefault();
    }
    function poser(i, id) {
      if (dispo(id) <= 0) { son('non'); return; }
      M.berceaux[i] = id; son('pose', { i }); P.secousse = 0.4;
    }
    function choisir(id) {
      if (!(stock[id] > 0)) { son('non'); return; }
      M.charger(id); son('charge', { id });
      if (M.surChoisir) M.surChoisir(id);
    }
    function apresStock() { majCases(); majBerceaux(); }
    M.regler = regler; M.declencher = () => declencher();   // pour la manette (fracas-menu.js)
    function declencher() {
      P.enfonce = 1;
      if (!pretTir || !M.charge || !(dispo(M.charge) > 0)) { son('non'); P.secousse = 0.5; return; }
      if (M.surTir) M.surTir(Object.assign({ munition: M.charge }, M.valeurs));
    }
    function annuler() {
      if (!annulable) { son('non'); P.tire = 0.3; return; }
      P.tire = 1; son('levier');
      if (M.surAnnuler) M.surAnnuler();
    }
    function basculerRalenti() { M.ralenti(!ralenti); son('clac'); if (M.surRalenti) M.surRalenti(ralenti); }
    function fusionner() {
      const [a, b] = M.berceaux;
      if (!a || !b || P.cuisson) { son('non'); P.secousse = 0.3; return; }
      P.cuisson = { t: 0, a, b }; P.affiche.visible = false; son('bouillon');
    }

    /* ——— interface publique ——— */
    M.charger = function (id) { M.charge = id; viseSale = true; majCases(); return M; };
    M.creuset = function (a, b) { M.berceaux = [a || null, b || null]; apresStock(); return M; };
    M.stock = function (st, o) {
      stock = st || {};
      const liste = o || Object.keys(stock);
      let change = false;
      for (const id of liste) if (!ordre.includes(id)) { ordre.push(id); change = true; }
      for (let i = 0; i < 2; i++) if (M.berceaux[i] && !(stock[M.berceaux[i]] > 0)) M.berceaux[i] = null;
      if (change) { sale = true; }
      else apresStock();
      viseSale = true;
      return M;
    };
    M.indiceCreuset = function (b) { indice = !!b; return M; };
    // la première fois : la molette frémit et BIM respire (aucun texte)
    M.invite = function (b) { invite = !!b; return M; };
    // le joueur tient-il une commande de la machine ? (les minuteurs ralentissent)
    M.tenu = () => { for (const d of doigts.values()) if (d.nom && d.nom !== 'rien' && d.nom !== 'scene') return true; else if (d.nom === 'scene' && d.vise) return true; return false; };
    M.annulable = function (b) { annulable = !!b; if (P.retour && P.retour.args[0] !== annulable) P.retour.refaire(annulable); return M; };
    M.pret = function (b) { pretTir = !!b; viseSale = true; return M; };
    M.ralenti = function (b) { ralenti = !!b; if (P.tortue) P.tortue.refaire(ralenti); return M; };
    M.tirer = function () { M.recul(); return M; };
    M.recul = function () {
      // les armes à tir continu tressautent sans enfumer le plateau
      if (M.arme && !/bazooka|grenade|dynamite|confettis|foudre/.test(M.arme)) { P.recul = Math.max(P.recul || 0, 0.32); P.secousse = Math.max(P.secousse || 0, 0.2); return M; }
      P.recul = 1; P.secousse = 1;
      const c = canonDe(M.valeurs.plateau, M.valeurs.inclinaison);
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * TAU, r = i < 2 ? 0.1 : 0.7;
        fumee(c.p, (0.26 + Math.random() * 0.3) * U, 0.55 + Math.random() * 0.6, c.d.x * (i < 4 ? 1.7 : 0.6) + Math.cos(a) * r * 0.5, c.d.y * 1.2 + Math.random() * 0.5, c.d.z * (i < 4 ? 1.7 : 0.6) + Math.sin(a) * r * 0.3);
      }
      return M;
    };
    M.niveau = function (n, m) {
      niv = n; mo = m; indice = false; feutre = !!(m && m.bruitSeuil != null || n && (n.bruit || n.seuilBruit));
      poidsVisibles = !!(n && (n.poids || n.afficherPoids || (n.objets || []).some((o) => o.type === 'fleau')));
      const can = (m && m.canon && typeof m.canon === 'object') ? m.canon : FC.CANON;
      const bo = (n && n.bornes) || (can && can.plateauMax != null ? { plateau: [-can.plateauMax, can.plateauMax], inclinaison: [can.inclinaisonMin, can.inclinaisonMax] } : FC.bornes || {});
      M.bornes = { plateau: bo.plateau || BORNES.plateau.slice(), inclinaison: bo.inclinaison || BORNES.inclinaison.slice(), puissance: bo.puissance || BORNES.puissance.slice() };
      M.arme = null; M.gachette = false; platVu = null; sans = {};
      if (m && m.rail) {
        M.bornes.plateau = [-1e7, 1e7]; M.bornes.inclinaison = (n.bornes && n.bornes.inclinaison) || [-8, 55];
        const cmd = n.commandes || (n.mode === 'armageddon' ? ['inclinaison'] : ['inclinaison', 'puissance']);
        if (cmd.indexOf('puissance') < 0) sans.puissance = true; if (cmd.indexOf('inclinaison') < 0) sans.inclinaison = true;
        if (n.mode === 'armageddon' || Object.keys(n.munitions || {}).length < 2) sans.creuset = true;
        if (n.mode === 'armageddon') sans.puissance = true;
      }
      U = (n && n.tailleMachine) || (m && m.rail ? 1.25 : FC.tailleMachine || (can && can.tube ? can.tube / LB : 1.5));
      const d = (n && n.visee) || {};
      M.valeurs.plateau = d.plateau != null ? d.plateau : 0; M.valeurs.inclinaison = d.inclinaison != null ? d.inclinaison : 20; M.valeurs.puissance = d.puissance != null ? d.puissance : 0.6;
      M.berceaux = [null, null]; M.charge = null; ordre = []; P.cuisson = null;
      stock = {};
      if (!chariot) { construireCanon(); construirePoints(); }
      bimMot = n && n.mode === 'armageddon' ? 'FEU !' : 'BIM !';
      armer(null);
      chariot.scale.setScalar(U);
      construireVoie(); sale = true; viseSale = true; cam0.cle = '';
      return M;
    };
    M.rafraichir = function () { sale = true; cam0.cle = ''; if (P.lecture) majLectures(true); };
    M.marges = marges;
    M.taille = function (l, h) { taille(l, h); return M; };
    M.brancher = brancher;
    M.visible = function (v) { monde.visible = v; pupitre.visible = v; };
    // pour les essais : centre à l'écran de chaque commande
    M.zones = function () { const cam = camera(); if (!cam) return []; return zones.map((z) => { const c = projeter(z.x, z.y, z.z, cam); return { nom: z.nom, id: z.id, x: Math.round(c.x), y: Math.round(c.y), w: Math.round((z.r ? Math.max(23, z.r * k) * 2 : Math.max(46, z.w * k))), h: Math.round((z.r ? Math.max(23, z.r * k) * 2 : Math.max(46, z.h * k))) }; }); };
    M.echelle = () => k;
    M.chemin = () => ({ points: chemin.map((c) => c.v), impact });

    let temps = 0, futInc = null, platVu = null;
    M.maj = function (dt, t) {
      temps = t != null ? t : temps + dt;
      if (!pts.length) return;
      if (sale && (ordre.length || M.arme)) { construirePupitre(); taille(W, H); }
      const cam = camera();
      if (ret !== retBut) {
        ret += (retBut - ret) * Math.min(1, dt * (retBut < ret ? 9 : 3.5));
        if (Math.abs(ret - retBut) < 0.004) ret = retBut;
        monde.position.y = -0.2 * U * ret;
        ajuster();
      }
      if (cam) placer(cam);

      // chariot et canon
      const v = M.valeurs;
      if (enRail()) { if (!M.tenu() && mo.angle != null) v.plateau = Math.round(mo.angle * 2) / 2; if (platVu == null) platVu = v.plateau; }
      if (platVu == null) platVu = v.plateau;
      platVu += (v.plateau - platVu) * Math.min(1, dt * 14);
      if (Math.abs(platVu - v.plateau) < 0.01) platVu = v.plateau;
      futInc = futInc == null ? v.inclinaison : futInc + (v.inclinaison - futInc) * Math.min(1, dt * 14);
      const c = canonDe(platVu, futInc);
      if (arme) { arme.rotation.copy(fut.rotation); arme.position.copy(fut.position); }
      piv.copy(c.p).addScaledVector(c.d, -LB * U);
      P.recul = Math.max(0, (P.recul || 0) - dt * 1.8);
      const rec = P.recul > 0 ? Math.sin(Math.min(1, (1 - P.recul) * 5) * Math.PI / 2) * P.recul * P.recul : 0;
      const plat = Math.atan2(-c.d.x, -c.d.z);
      chariot.position.copy(piv);
      chariot.rotation.set(0, plat, 0);
      chariot.translateZ(rec * 0.17 * U);
      chariot.position.y += Math.abs(Math.sin(rec * 9)) * 0.035 * U;
      fut.rotation.set(Math.asin(borne(c.d.y, -1, 1)), 0, 0);
      fut.position.z = rec * 0.13;
      const respire = 1 + 0.008 * Math.sin(temps * 2.3) + rec * 0.07; fut.scale.set(respire, respire, 1 - rec * 0.05);
      // les roues tournent de ce que le chariot parcourt, la roue folle à contresens
      const [a0, b0] = enRail() ? [-mo.rail.demi, mo.rail.demi] : M.bornes.plateau, u = borne(((enRail() ? c.p.x : platVu) - a0) / (b0 - a0), 0, 1) * (pts.length - 1), i = borne(Math.floor(u), 0, pts.length - 2);
      const parcouru = longueurs[i] + (longueurs[i + 1] - longueurs[i]) * (u - i) - rec * 0.1;
      const ang = -parcouru / (RW * U);
      roues[0].rotation.z = ang;
      roues[2].rotation.z = engrene(ang, NW, NI, 0);
      roues[1].rotation.z = engrene(roues[2].rotation.z, NI, NW, 0);
      // secteur et pignon d'inclinaison (leur axe est x : on travaille dans le plan vertical)
      const ai = futInc * Math.PI / 180 * 1.0, phi = pignon.userData.phi;
      roueInc.rotation.x = ai;
      // dans le plan (−z, y), l'angle d'une roue tournée autour de x est celui de la rotation
      pignon.rotation.x = engrene(ai, 22, 9, phi);

      // tuyau souple entre le chariot et le pupitre
      // le tuyau n'est refait que si l'un de ses bouts a vraiment bougé (la caméra dérive sans cesse)
      chariot.updateMatrixWorld(true);
      const a = chariot.localToWorld(TUY.a.set(0.36, -0.24, 0.12));
      const b = pupitre.localToWorld(TUY.b.set(-4, 112, -16));
      if (pupitre.visible && (a.distanceToSquared(TUY.va) > 0.0004 * U * U || b.distanceToSquared(TUY.vb) > 0.004)) {
        TUY.va.copy(a); TUY.vb.copy(b);
        // il repose sur le bout de la plateforme, puis monte au pupitre : jamais sous le plancher
        const bout = attache.clone(); bout.y += 0.2 * U + monde.position.y;
        const pts2 = [a, a.clone().add(new TH.Vector3(0.24 * U, -0.02, 0.1)), bout.clone().lerp(a, 0.3).setY(bout.y), bout, b];
        const geo = FC.allege ? tuyauSouple(tuyau && tuyau[0].geometry, pts2, 0.055 * U) : tuyauGeo(pts2, 0.055 * U);
        if (!tuyau) {
          const M3 = FC.materiaux();
          tuyau = [new TH.Mesh(geo, M3[0]), new TH.Mesh(geo, M3[2])];
          for (const o of tuyau) { o.frustumCulled = false; o.onBeforeRender = neutre; monde.add(o); }
          tuyau[1].layers.set(2); tuyau[1].renderOrder = 1;
        } else if (geo !== tuyau[0].geometry) { tuyau[0].geometry.dispose(); tuyau[0].geometry = tuyau[1].geometry = geo; }
      }

      // fumées
      for (const n of nuages) {
        if (!n || !n.s.visible) continue;
        n.t += dt; const q = n.t / n.vie;
        if (q >= 1) { n.s.visible = false; continue; }
        n.s.position.addScaledVector(n.v, dt); n.v.multiplyScalar(Math.exp(-dt * 3)); n.v.y += dt * 0.5;
        const e2 = n.taille * (0.45 + 0.75 * Math.sqrt(q)); n.s.scale.set(e2, e2, 1); n.s.material.uniforms.o.value = q < 0.6 ? 1 : (1 - q) / 0.4;
        if (cam && !n.parent) n.s.quaternion.setFromRotationMatrix(cam.matrixWorld); else n.s.quaternion.identity();
        n.s.rotateZ(n.roule);
      }

      // trajectoire
      if (temps - derniereVisee > (viseSale || (mo && mo.plateau) ? 0.05 : 0.4)) { viser(); derniereVisee = temps; }
      if (points) { const vu = pretTir && ret < 0.15; points.visible = pointsBord.visible = fantomes.visible = ombres.visible = vu; dessinerPoints(temps); marque.visible = marque.visible && vu; }

      if (!pupitre.visible || !P.curseur) return;
      majLectures(false);
      // commandes
      const [ia, ib] = M.bornes.inclinaison;
      P.curseur.position.y = P.curseurY[0] + (P.curseurY[1] - P.curseurY[0]) * (v.inclinaison - ia) / (ib - ia);
      const [fa, fb] = M.bornes.puissance, fu = (v.puissance - fa) / (fb - fa);
      P.pot.rotation.z = Math.PI * 0.75 - Math.PI * 1.5 * fu + Math.sin(temps * 31) * 0.012 * fu * fu;
      let am = v.plateau * 0.09;
      if (invite && !v.plateau) { const q = temps % 2.8; if (q < 0.7) am += Math.sin(q * 38) * 0.16 * (1 - q / 0.7); }
      P.tambour.rotation.y = am;
      const [G1, G2, G3, phi1, phi2] = P.trainDef;
      const t1 = v.plateau * 0.11 + (P.recul || 0) * 2;
      P.train[0].rotation.z = t1;
      P.train[1].rotation.z = engrene(t1, G1, G2, phi1);
      P.train[2].rotation.z = engrene(P.train[1].rotation.z, G2, G3, phi2);
      // bouton
      P.enfonce = Math.max(0, (P.enfonce || 0) - dt * 4);
      const tenu = [...doigts.values()].some((d) => d.nom === 'bim');
      P.bim.position.z = 18 - (tenu ? 11 : P.enfonce * 9);
      P.bim.scale.setScalar((sans.puissance ? 1.18 : 1) * (invite && !tenu ? 1 + 0.09 * Math.max(0, Math.sin(temps * 3.6)) : 1));
      const pr = pretTir && M.charge && dispo(M.charge) > 0;
      P.lampe.material.uniforms.c.value.setHex(pr ? (Math.sin(temps * 5) > -0.4 ? 0x55ff6a : 0x2f9a3c) : 0xd5231c).convertLinearToSRGB();
      P.mano.rotation.z = 1.9 - 3.8 * fu + Math.sin(temps * 17) * 0.05 + (P.recul || 0) * Math.sin(temps * 60);
      P.inter.rotation.z = ralenti ? -0.55 : 0.55;
      P.tire = Math.max(0, (P.tire || 0) - dt * 2.2);
      P.levier.rotation.x = -0.25 + Math.sin(Math.min(1, P.tire) * Math.PI) * 0.95;
      P.levier.rotation.z = annulable ? Math.sin(temps * 3) * 0.04 : 0.18;
      // creuset
      const cuit = P.cuisson;
      if (cuit) {
        cuit.t += dt;
        const q = cuit.t / 1.1;
        for (let j = 0; j < 2; j++) { const G = P.berceaux[j]; G.position.x += (P.cux - G.position.x) * Math.min(1, dt * 5 * q); G.position.y += (P.cuy + 26 - G.position.y) * Math.min(1, dt * 6 * q); G.scale.setScalar(Math.max(0.05, 1 - q * q)); }
        if (Math.random() < dt * 30) fumee(v1().set(P.cux + (Math.random() - 0.5) * 30, P.cuy + 30, 20), 34, 0.8, (Math.random() - 0.5) * 30, 60, 0, pupitre);
        if (cuit.t > 1.1) {
          P.cuisson = null;
          for (let j = 0; j < 2; j++) { const G = P.berceaux[j]; G.position.set(P.cux + (j ? 72 : -72), P.cuy - 8 * P.ce + 3 * P.ce, 8); G.scale.setScalar(1); }
          M.berceaux = [null, null];
          for (let j = 0; j < 8; j++) fumee(v1().set(P.cux + (Math.random() - 0.5) * 60, P.cuy + 20 + Math.random() * 30, 40), 50, 0.9, (Math.random() - 0.5) * 120, 40 + Math.random() * 70, 10, pupitre);
          P.secousse = 1;
          if (M.surFusion) M.surFusion(cuit.a, cuit.b);
          apresStock();
        }
      }
      const feu = P.cuisson ? 2.1 : M.berceaux[0] || M.berceaux[1] ? 1.3 : 1;
      P.flammes.forEach((f, j) => { const e2 = feu * (0.75 + 0.3 * Math.sin(temps * 14 + j * 2.1) + 0.15 * Math.sin(temps * 23 + j)); f.scale.set(1, e2, 1); f.position.y = P.cuy - 29 * P.ce + (e2 - 1) * 6; });
      P.bulles.forEach((b, j) => { const u2 = (temps * (0.55 + j * 0.09) * (P.cuisson ? 2.6 : 1) + j * 0.37) % 1, a = j * 2.4; b.position.set(P.cux + Math.cos(a) * 19 * P.ce, P.cuy + (16 + u2 * (P.cuisson ? 16 : 8)) * P.ce, 4 + Math.sin(a) * 16 * P.ce); b.scale.setScalar(Math.sin(u2 * Math.PI) * (P.cuisson ? 1.5 : 1) + 0.02); });
      if (P.affiche.visible) P.affiche.scale.setScalar(1 + 0.08 * Math.sin(temps * 8));
      // la première fois qu'un mélange serait utile : les berceaux clignotent doucement
      if (P.lueurs) for (let j = 0; j < 2; j++) { const a = P.lueurs[j]; a.visible = indice && !M.berceaux[j] && !P.cuisson && Math.sin(temps * 3.4 + j * 1.3) > -0.35; if (a.visible) a.scale.setScalar(1 + 0.07 * Math.sin(temps * 3.4 + j * 1.3)); }
      // la munition en main vit un peu
      if (P.enMain) { P.enMain.position.y = D.yRat - 1 + Math.abs(Math.sin(temps * 3)) * 2.6; P.enMain.rotation.y = Math.sin(temps * 1.7) * 0.28; }
      // secousses et vapeur
      P.secousse = Math.max(0, (P.secousse || 0) - dt * 3);
      if (P.secousse > 0) { const a = P.secousse * P.secousse * 0.02; pupitre.rotateZ(Math.sin(temps * 70) * a * 0.6); P.secoue = true; cam0.cle = ''; }
      else if (P.secoue) { P.secoue = false; cam0.cle = ''; }
      P.souffle = (P.souffle || 0) - dt;
      if (P.souffle < 0) { P.souffle = 0.5 + Math.random() * 1.2; fumee(P.cheminee.clone(), 26, 1.4, 8, 30, 0, pupitre); }
    };
    return M;
  };
  FC.machine.encre = mat;
  FC.machine.aChauffer = () => (FC.imagesJeu ? [memo('matPlanche', () => plat(0xffffff, { map: texturePlanche(), seuil: true }))] : []);   // la vignette d'une boule n'apparaît parfois qu'après le premier tir
  FC.machine.peindre = function (id, ctx, x, y, taille) {
    if (!FC.imagesJeu) return false;
    let i = cases()[id]; if (i == null && id.indexOf('+') > 0) i = cases()[id.split('+')[0]];
    if (i == null) return false;
    const img = new Image();
    img.onload = () => ctx.drawImage(img, (i % 6) * 176, Math.floor(i / 6) * 176, 176, 176, x, y, taille, taille);
    img.src = FC.imagesJeu.munitions; return true;
  };
  FC.machine.tete = tete;
})(typeof window !== 'undefined' ? window : globalThis);
