/* Voyages — L'Eau : le rendu de l'eau de la plage (global EAU_RENDU). Brique du rendu (B).
   Une eau transparente et vraie, vue depuis le sable :
   - absorption et diffusion en trois canaux (eau claire : le rouge s'éteint en 2 à 3 m, le bleu porte à 30 m ; ordre de
     grandeur de Pope et Fry 1997 ; coefficients du lieu `eau.sigA` / `eau.sigS` et curseur de clarté) : la couleur du lagon
     naît du trajet (sable blanc vu à travers 1 à 2 m d'eau), le bleu profond du tombant au-delà du récif ;
   - réfraction vraie : le rayon de Snell est suivi jusqu'au fond (pas un décalage d'écran) ; caustiques animées ;
   - diffusion simple du soleil dans une tranche d'eau d'épaisseur connue (les rubans donnent l'épaisseur sous chaque point) :
     une lèvre mince à contre-jour s'allume vert d'eau, la face épaisse reste profonde ; diffusion multiple approchée ;
   - reflet du ciel réel (brique `ciel`, atlas d'EAU_CIEL) et du décor selon Fresnel ; éclats du soleil par une loi de pentes
     gaussienne (celle du chemin de soleil de Nimbus) ; houle lointaine et clapot d'après la mer de Nimbus (`merPente` :
     dix trains d'ondes effacés selon l'empreinte du pixel), atténués dans le lagon abrité ;
   - décor : une image générée et détourée (ciel et mer retirés), posée en bande sur l'horizon, éclairée par la lumière du
     moment et voilée par la distance ; textures générées du sable, du corail et de l'écume (`FILE-eau.md`) ;
   - écume : EAU_ECUME ; lames : EAU_RUBANS ; embruns : EAU_EMBRUNS ; fin d'image : brique `tirage` (« develop » de Nimbus).
   Le prototype P0 décrit son fond (plage, lagon, platier, tombant du récif) en GLSL ; la suite lira le FOND du noyau
   (CONTRAT.md § 1) dans une texture, derrière la même fonction `fondY`.
   Repère : X le long du rivage, Y vers le haut, Z vers le large (CONTRAT.md § 0).
   Dépend de : gl/gl.js, tirage/tirage.js, eau-ciel.js, eau-profils.js, eau-ecume.js, eau-rubans.js, eau-embruns.js.
   Écrit pour Voyages (GPL-3.0).

   const R = EAU_RENDU.creer(C, { qualite: 'eco' | 'beau', scene: EAU_RENDU.LAGON_P0,
     images: { decor (eau-decor-lagon-lointain : bande avec l'île au-dessus, sans l'île au-dessous), ecumeFine, ecumeEpaisse, ecumeTrainees (ou ecumes déjà rangées),
               sableRides (eau-sable-rides-sous-eau), corail (eau-recif-corail), sablePlage (eau-sable-coquillier) } })
   R.rendre(dt, { t, e (CIEL_REEL.etatCiel), cam: { pos, lacet, tangage, champ, hMin }, hauteur, clarte, vent, embruns, gel })
   R.sons() → { niveau: { deferle, swash, azimut }, evenements: [EVENEMENTS_EAU] }   (pour EAU_SON : S.niveau(r.niveau) ; S.evenements(r.evenements))
   R.mesures → { ms }   R.restaurer()   R.liberer()
   Lieux (CONTRAT § 4) : creer(C, { lieu, images }) puis R.rendre(dt, { …, lieu, cam: caméra du LIEU ({ pos, cible, focale }), champs: H.champs(), lames: H.cretes(), fond });
   EAU_RENDU.imagesPour(lieu) → { decor, ecumeFine, … } : ids d'EAU_IMAGES à charger et à passer tels quels dans `images`. */
(function () {
  'use strict';

  /* ── bruit raccordable 256² (quatre canaux indépendants) ── */
  function texBruit(n) {
    const d = new Uint8Array(n * n * 4);
    const h = (x, y, s) => { let v = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
    const vn = (u, v, p, s) => {
      const x = u * p, y = v * p, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const g = (a, b) => h(((a % p) + p) % p, ((b % p) + p) % p, s);
      const a = g(x0, y0), b = g(x0 + 1, y0), c = g(x0, y0 + 1), e = g(x0 + 1, y0 + 1);
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + e) * sx * sy;
    };
    const fbm = (u, v, p, o, s) => { let t = 0, a = 0.5, w = 0; for (let i = 0; i < o; i++) { t += a * vn(u, v, p, s + i * 7); w += a; a *= 0.5; p *= 2; } return t / w; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n, v = y / n, o = (y * n + x) * 4;
      d[o] = fbm(u, v, 8, 4, 1) * 255; d[o + 1] = fbm(u, v, 16, 3, 2) * 255; d[o + 2] = fbm(u, v, 32, 3, 3) * 255; d[o + 3] = vn(u, v, 64, 4) * 255;
    }
    return d;
  }

  /* ── le lieu du prototype : le lagon (choix 1 du commanditaire) ── */
  const LAGON_P0 = {
    id: 'lagon', nom: 'Le lagon', cap: 250,                       // la mer vers l'ouest-sud-ouest : le couchant derrière la vague
    lieu: { nom: 'un lagon de Polynésie', lat: -16.5, lng: -151.75 },
    eau: { sigA: [0.40, 0.058, 0.05], sigS: [0.03, 0.04, 0.05] },  // m⁻¹ : eau tropicale très claire
    vague: { H: 2.2, T: 15, c: 5.2, angle: 32, Tb: 2.7, marge: 2.6, xPic: -8 },
    vent: { vitesse: 6 },
    // la côte de l'île (image détourée) : bande d'azimut (degrés, 0 = le large, + vers la droite), rivage un peu sous l'horizon
    decor: { rayon: 2200, repetition: 27, ile: 6 },   // m ; degrés (largeur d'une image) ; degrés (azimut de l'île, 0 = le large)
    cameras: {
      plage: { nom: 'Depuis la plage', pos: [-3, 2.3, -9], lacet: 2, tangage: -2.6, champ: 24, hMin: 19 },
      dune: { nom: 'Depuis la dune', pos: [-6, 5.2, -14], lacet: 3, tangage: -2.0, champ: 24, hMin: 22 },
      rivage: { nom: 'Au bord de l\'eau', pos: [-6, 2.1, -8], lacet: 22, tangage: -10, champ: 40, hMin: 34 },
      chenal: { nom: 'Depuis le chenal', pos: [24, 1.6, 47], lacet: -118, tangage: 2.6, champ: 30, hMin: 28 },
      ras: { nom: 'Au ras de l\'eau', pos: [-1, 0.4, 16], lacet: 4, tangage: 3.4, champ: 30, hMin: 26 },
    },
  };
  // ce que le rendu ajoute aux LIEUX d'EAU_LIEUX (CONTRAT.md § 4) : direction du large (cap, degrés depuis le nord vers l'est,
  // pour la lumière du vrai ciel), décor (mode 0 : bande du lagon avec l'île ; 1 : une image de côte en miroir, côté terre),
  // largeur angulaire d'une image (°), rayon du décor (m). Les lieux sans entrée prennent DEFAUT_LIEU.
  const SCENES_LIEU = {
    lagon: { cap: 250, decor: 'eau-decor-lagon-lointain', mode: 0, rep: 27, rayon: 2200 },
    landes: { cap: 272, decor: 'eau-decor-dunes-landes', mode: 1, rep: 34, rayon: 1500 },
    teahupoo: { cap: 205, decor: 'eau-decor-montagne-tahiti', mode: 1, rep: 64, rayon: 4500 },
    pipeline: { cap: 330, decor: 'eau-decor-cote-maui', mode: 1, rep: 44, rayon: 2500 },
    jaws: { cap: 15, decor: 'eau-decor-cote-maui', mode: 1, rep: 50, rayon: 3000 },
    nazare: { cap: 282, decor: 'eau-decor-promontoire-nazare', mode: 1, rep: 48, rayon: 3500 },
    mavericks: { cap: 262, decor: 'eau-decor-cote-californie', mode: 1, rep: 46, rayon: 3500 },
    belharra: { cap: 315, decor: 'eau-decor-falaise-basque', mode: 1, rep: 50, rayon: 6000 },
    mundaka: { cap: 350, decor: 'eau-decor-estuaire', mode: 1, rep: 40, rayon: 2500 },
    mascaret: { cap: 0, decor: 'eau-decor-estuaire', mode: 1, rep: 40, rayon: 1500 },
    baie: { cap: 270, decor: 'eau-decor-cote-californie', mode: 1, rep: 46, rayon: 12000 },
  };
  const DEFAUT_LIEU = { cap: 270, decor: 'eau-decor-dunes-landes', mode: 1, rep: 40, rayon: 2500 };
  // les images que le rendu attend pour un lieu (ids d'EAU_IMAGES) : la coque les charge et les passe à creer({ images })
  function imagesPour(lieu) {
    const sl = (lieu && SCENES_LIEU[lieu.id]) || (lieu ? DEFAUT_LIEU : SCENES_LIEU.lagon);
    const sable = lieu && (lieu.clarte != null && lieu.clarte < 0.6) ? 'eau-sable-mouille' : 'eau-sable-coquillier';
    return { decor: sl.decor, ecumeFine: 'eau-ecume-fine', ecumeEpaisse: 'eau-ecume-epaisse', ecumeTrainees: 'eau-ecume-trainees',
      sableRides: 'eau-sable-rides-sous-eau', corail: lieu && !/lagon|teahupoo|pipeline/.test(lieu.id) ? 'eau-basalte-noir' : 'eau-recif-corail', sablePlage: sable };
  }
  // une caméra d'un LIEU ({ pos: [x, y, altitude], cible, focale } en coordonnées de carte) → caméra du rendu
  function cameraDeLieu(c) {
    if (!c || !c.cible) return c;
    const D = 180 / Math.PI, f = [c.cible[0] - c.pos[0], c.cible[2] - c.pos[2], c.cible[1] - c.pos[1]];
    const l = Math.hypot(f[0], f[1], f[2]) || 1, foc = c.focale || 28;
    return { pos: [c.pos[0], Math.max(c.pos[2], 0.25), c.pos[1]], lacet: Math.atan2(f[0], f[2]) * D, tangage: Math.asin(f[1] / l) * D,
      champ: 2 * Math.atan(12 / foc) * D, hMin: 2 * Math.atan(18 / foc) * D * 0.62 };
  }
  /* ── cadrage sur la casse réelle (CONTRAT § 3 et LIEU.cadre) ──
     La caméra d'un lieu n'est plus une position fixe : elle se place par rapport à la lame qui casse (la plus haute dont l'âge
     est entre −0,3 et 1,2), ou, faute de lame, au milieu de la zone de casse `lieu.cadre.y`. Trois manières de regarder :
     'plage' (depuis la terre, en face, au téléobjectif : la vague occupe environ un tiers de la hauteur de l'image ;
     en hauteur si la caméra du lieu est perchée : falaise, promontoire), 'chenal' (de côté, à hauteur d'œil, depuis l'épaule
     encore lisse : on voit dans le tube) et 'ras' (au ras de l'eau, devant la vague). Tout est lissé : la caméra glisse. */
  const MANIERE = { plage: 'plage', dune: 'plage', falaise: 'plage', promontoire: 'plage', motu: 'plage', berge: 'plage', pont: 'plage', cap: 'plage',
    chenal: 'chenal', bateau: 'chenal', ras: 'ras' };
  function cadreur() {
    let cible = null, pos = null, lameId = null, tPerdu = 0, zone = null;
    const lisse = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    function solA(ch, x, y) {
      const i = Math.max(0, Math.min(ch.nx - 1, Math.floor((x - (ch.origine ? ch.origine.x : 0)) / ch.dx))), j = Math.max(0, Math.min(ch.ny - 1, Math.floor((y - (ch.origine ? ch.origine.y : 0)) / ch.dx)));
      return { b: ch.b[j * ch.nx + i], eta: ch.eta[j * ch.nx + i] };
    }
    return function cadrer(lieu, camLieu, ch, lames, dt) {
      const maniere = MANIERE[camLieu && camLieu.id] || null;
      if (!maniere || !ch) return null;
      // la lame à regarder : la même tant qu'elle vit, sinon la plus haute qui casse
      let L = (lames || []).find((l) => l.id === lameId && l.points && l.points.length > 2);
      if (!L) {
        // la plus belle : haute, plongeante, le tube en train de se former (âge réduit 0 → 1,2) ; même règle que les rubans
        let best = null, hb = 0;
        for (const l of lames || []) {
          if (!l.points || l.points.length < 3) continue;
          for (const p of l.points) {
            const a = (p.age != null ? p.age : l.age) / (2.7 * Math.sqrt(Math.max(p.H, 0.4) / 2.2));
            if (a < -0.5 || a > 2) continue;
            const v = p.H * (l.famille === 'plongeant' ? 1.5 : 1) * (a > 0 && a < 1.2 ? 1.5 : 1);
            if (v > hb) { hb = v; best = l; }
          }
        }
        L = best; lameId = best ? best.id : null;
      }
      let P, d, H;
      if (L) {
        // le point où ça casse : le plus haut parmi ceux dont l'âge est petit (le tube), sinon le plus haut
        let pk = L.points[0], sc = -1;
        for (const p of L.points) { const a = p.age != null ? p.age : L.age; const v = p.H * (a > -0.3 && a < 1.5 ? 1.5 : 1); if (v > sc) { sc = v; pk = p; } }
        P = [pk.x, pk.y]; d = [pk.dirX || 0, pk.dirY || -1]; H = Math.max(0.8, pk.H);
        const dl = Math.hypot(d[0], d[1]) || 1; d = [d[0] / dl, d[1] / dl];
        tPerdu = 0;
      } else {
        const cy = lieu.cadre && lieu.cadre.y ? (lieu.cadre.y[0] + lieu.cadre.y[1]) / 2 : (ch.ny * ch.dx) * 0.6;
        P = [(ch.origine ? ch.origine.x : 0) + ch.nx * ch.dx / 2, cy]; d = [0, -1]; H = Math.max(0.8, (lieu.houle && lieu.houle.Hs) || 1.5);
        tPerdu += dt;
      }
      const a = [-d[1], d[0]];   // le long de la crête
      // le côté vers lequel la lame court (l'épaule pas encore cassée) : c'est de là qu'on voit dans le tube
      let sensPeel = 1;
      if (L) {
        const pts = L.points, i0 = pts.indexOf(pts.reduce((m, q) => (q.H > m.H ? q : m), pts[0]));
        const pa = pts[Math.max(0, i0 - 3)], pb = pts[Math.min(pts.length - 1, i0 + 3)];
        const ag = (q) => (q.age != null ? q.age : L.age);
        const da = [pb.x - pa.x, pb.y - pa.y], s0 = Math.sign(da[0] * a[0] + da[1] * a[1]) || 1;
        sensPeel = (ag(pb) < ag(pa) ? 1 : -1) * s0;
      }
      // la zone de casse : moyenne glissante (≈ 6 s) des points qui cassent ; la caméra se pose par rapport à elle et ne bouge
      // presque plus ; seule la visée suit la vague du moment (qui avance de c ≈ 10 m/s vers le rivage)
      const Pc = P.slice();
      const aPk = L ? (() => { const pk = L.points.reduce((m, q) => (q.H > m.H ? q : m), L.points[0]); return (pk.age != null ? pk.age : L.age) / (2.7 * Math.sqrt(Math.max(pk.H, 0.4) / 2.2)); })() : 9;
      if (!zone) zone = { P: P.slice(), d: d.slice(), H, peel: sensPeel, n: 0 };
      if (L && aPk > -0.2 && aPk < 0.9) {
        const k = zone.n < 1 ? 1 : 1 - Math.exp(-dt / 6), kH = H > zone.H ? 1 - Math.exp(-dt / 2) : k;
        zone.P = lisse(zone.P, P, k); zone.d = lisse(zone.d, d, k); zone.H += (H - zone.H) * kH; zone.peel += (sensPeel - zone.peel) * k; zone.n++;
      }
      { const dl = Math.hypot(zone.d[0], zone.d[1]) || 1; d = [zone.d[0] / dl, zone.d[1] / dl]; }
      P = zone.P.slice(); H = zone.H; sensPeel = zone.peel >= 0 ? 1 : -1;
      a[0] = -d[1]; a[1] = d[0];
      let p, viseY = 0.45 * H, champH;
      if (maniere === 'plage') {
        // depuis la terre : le premier sol émergé dans le sens de la houle (d pointe vers le rivage) ; perché si la caméra du lieu l'est
        let x = P[0], y = P[1], k = 0;
        for (; k < 400; k++) { x += d[0] * 4; y += d[1] * 4; if (solA(ch, x, y).b > 0.3) break; }
        const perche = camLieu.pos && camLieu.pos[2] > 6 ? camLieu.pos[2] : 0;
        const s = solA(ch, x, y);
        // trop loin (lagon, récif au large) : on s'avance dans l'eau, à 40 H au plus
        let dist = Math.hypot(x - P[0], y - P[1]);
        const dmax = perche ? 60 * H : Math.max(60, 40 * H);   // au téléobjectif depuis le sable, comme les photographes
        if (dist > dmax) { x = P[0] + d[0] * dmax; y = P[1] + d[1] * dmax; dist = dmax; }
        // jamais dans la vague : au moins 9 H (les lames plus petites qui reforment devant ne bouchent pas le téléobjectif)
        const dmin = perche ? 0 : 9 * H;
        if (dist < dmin) { x = P[0] + d[0] * dmin; y = P[1] + d[1] * dmin; dist = dmin; }
        const s2 = solA(ch, x, y);
        // l'œil : 1,7 m au-dessus du sol, ou un peu plus haut (dune, bateau) pour voir par-dessus les mousses du bord
        const yeux = perche ? Math.max(perche, s2.b + 2) : Math.max(s2.b, s2.eta, 0) + Math.max(1.7, 0.3 * H);
        // de trois quarts (≈ 25°) : on voit la lèvre courir le long de la crête et l'intérieur du tube
        p = [x + a[0] * dist * 0.45 * sensPeel, yeux, y + a[1] * dist * 0.45 * sensPeel];
        // perché (falaise, promontoire) : le point de vue du lieu est choisi sur le terrain ; on le garde, seule la visée suit la casse
        if (perche) p = [camLieu.pos[0], Math.max(perche, solA(ch, camLieu.pos[0], camLieu.pos[1]).b + 2), camLieu.pos[1]];
        champH = 2.8 * H;   // hauteur de scène visible au plan de la vague : la vague ≈ 40 % de l’image
      } else if (maniere === 'chenal') {
        // de côté, depuis l'épaule (vers où la lame n'a pas encore cassé), un peu au large, à hauteur d'œil
        let sens = 1;
        if (L) { const i0 = L.points.indexOf(L.points.reduce((m, q) => (q.H > m.H ? q : m), L.points[0])); const pa = L.points[Math.max(0, i0 - 3)], pb = L.points[Math.min(L.points.length - 1, i0 + 3)]; sens = ((pb.age != null ? pb.age : 0) < (pa.age != null ? pa.age : 0)) ? 1 : -1; const da = [pb.x - pa.x, pb.y - pa.y]; if (da[0] * a[0] + da[1] * a[1] < 0) sens = -sens; }
        const D = Math.max(18, 7 * H);
        const x = P[0] + a[0] * sens * D + d[0] * 0.8 * H, y = P[1] + a[1] * sens * D + d[1] * 0.8 * H;   // un peu côté rivage de la zone : on voit la face quand elle casse
        p = [x, Math.max(0, solA(ch, x, y).eta) + Math.max(1.5, 0.25 * H), y];
        champH = 2.4 * H;
      } else {
        // au ras de l'eau, devant la vague
        const D = Math.max(10, 4.5 * H), x = P[0] + d[0] * D, y = P[1] + d[1] * D;
        p = [x, Math.max(0, solA(ch, x, y).eta) + 0.45, y];
        champH = 3.4 * H;
      }
      // la visée : entre la zone et la vague du moment (sans quitter la zone de plus de 3 H)
      const dv = [Pc[0] - P[0], Pc[1] - P[1]], lv = Math.hypot(dv[0], dv[1]), cap = Math.min(1, 3 * H / Math.max(lv, 1e-3));
      const vise = [P[0] + dv[0] * cap * 0.6, viseY, P[1] + dv[1] * cap * 0.6];
      // lissage : la caméra et la visée glissent (les lames du noyau bougent par à-coups, ~10 fois par seconde)
      const k = pos ? 1 - Math.exp(-dt * 0.5) : 1, kc = pos ? 1 - Math.exp(-dt * 1.5) : 1;
      pos = pos ? lisse(pos, p, k) : p; cible = cible ? lisse(cible, vise, kc) : vise;
      // contrainte dure : l'œil jamais sous la surface ni derrière une lame. On échantillonne η le long de la visée ;
      // si une crête coupe la ligne œil → cible (à 40 cm près), l'œil monte aussitôt (il redescend ensuite en douceur)
      {
        const e0 = solA(ch, pos[0], pos[2]);
        let need = Math.max(e0.eta, e0.b, 0) + (maniere === 'ras' ? 0.45 : 1.2);
        for (let i = 1; i < 24 && maniere !== 'chenal'; i++) {
          const f = i / 24 * 0.85, sx = pos[0] + (cible[0] - pos[0]) * f, sz = pos[2] + (cible[2] - pos[2]) * f, q = solA(ch, sx, sz);
          const haut = Math.max(q.eta, q.b) + 0.4;
          need = Math.max(need, (haut - cible[1] * f) / (1 - f));
        }
        if (pos[1] < need) pos[1] = need;
      }
      const f = [cible[0] - pos[0], cible[1] - pos[1], cible[2] - pos[2]], dist = Math.hypot(f[0], f[1], f[2]) || 1;
      const D2R = 180 / Math.PI;
      const champ = Math.min(55, Math.max(3.5, 2 * Math.atan(champH / 2 / dist) * D2R));
      return { pos: pos.slice(), lacet: Math.atan2(f[0], f[2]) * D2R, tangage: Math.asin(f[1] / dist) * D2R, champ, hMin: champ * 1.1, auto: maniere, H, lame: lameId };
    };
  }
  function bordRecif(X, xPic) { return 34 + 5 * Math.exp(-Math.pow((X - xPic) / 15, 2)) + 1.2 * Math.sin(X * 0.05 + 1); }
  // le fond sans ses détails (pour le processeur : profondeur sous les crêtes, embruns)
  function fondY(X, Z, xPic) {
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const zr = bordRecif(X, xPic);
    let y = -0.07 * Z;
    y = y + (Math.max(-3.3, -0.56 - 0.2 * (Z - 8)) - y) * sm(5, 11, Z);
    y = y + (-0.95 - y) * sm(zr - 14, zr - 6, Z);
    const tomb = Math.max(-38, -6 - (Z - zr - 4) * 0.35);
    return y + (tomb - y) * sm(zr - 0.5, zr + 4, Z);
  }

  /* ── GLSL commun ── */
  const ENTETE = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform mat4 uVP; uniform vec3 uCamP; uniform float uT, uExpo, uPix, uXPic;
uniform vec3 uSigA, uSigS; uniform sampler2D uBruit; uniform vec3 uVent;   // uVent.x : vitesse du vent (m/s), de la terre vers le large
uniform float uNoyau;                       // 1 : la scène vient du noyau (champs, LAMES) ; 0 : le prototype P0 (lagon synthétique)
uniform sampler2D uChamps, uMasque, uMat;   // champs : (η, fond, écume, mouillé) ; masque des couloirs des rubans ; matériaux du FOND
uniform vec4 uDom;                          // origine.x, origine.y (Z), dx, marge d'adoucissement (m)
uniform vec2 uDomN;                         // nx, ny
uniform vec3 uDecorMode;                    // x : 0 bande avec l'île (lagon), 1 image unique en miroir ; y, z : demi-largeur et fondu (rad) du côté terre (mode 1)
uniform vec2 uDecorCentre; uniform float uLamMin;
uniform sampler2D uDecor, uSableRides, uCorail, uSablePlage; uniform vec4 uDecorCyl;   // rayon du cylindre du décor (m), largeur d'une répétition (rad), hauteur (m), azimut de l'île
`;
  const CHAMPS = `
vec2 uvDom(vec2 q){ return (q - uDom.xy) / (uDom.z * uDomN); }
// adoucissement près des bords du domaine (la mer au-delà est sans houle simulée)
float fenetreDom(vec2 q){
  vec2 a = (q - uDom.xy), b = uDom.xy + uDom.z * uDomN - q;
  return smoothstep(0., uDom.w, a.x) * smoothstep(0., uDom.w, b.x) * smoothstep(0., uDom.w * 1.5, b.y);
}
// mode réalisateur (uCalme = 1) : au large du bord, la houle et l'écume du noyau restent en fond, adoucies, pour ne pas se battre
// avec la vague héros ; le bord (nappe, sable mouillé) est intact
uniform float uCalme;
float calme(float fond){ return mix(1., .3, uCalme * smoothstep(.6, 3., -fond)); }
float champEta(vec2 q){ if (uNoyau < .5) return 0.; vec4 c = textureLod(uChamps, uvDom(q), 0.); return c.r * calme(c.g) * fenetreDom(q); }
vec4 champs(vec2 q){ vec4 c = textureLod(uChamps, uvDom(q), 0.); c.r *= calme(c.g); c.b *= mix(1., .35, uCalme * smoothstep(.15, .8, -c.g)); return c; }
bool dansDom(vec2 q){ vec2 u = uvDom(q); return uNoyau > .5 && u.x > .002 && u.y > .002 && u.x < .998 && u.y < .998; }
`;
  const FOND = CHAMPS + `
const float IOR = 1.333;
float bordRecif(float X){ return 34. + 5. * exp(-pow((X - uXPic) / 15., 2.)) + 1.2 * sin(X * .05 + 1.); }
// altitude du fond (m) : plage, lagon, platier corallien, tombant du récif
float fondY(vec2 q){
  if (uNoyau > .5) return champs(q).g;
  float X = q.x, Z = q.y, zr = bordRecif(X);
  float y = -.07 * Z;
  y = mix(y, max(-3.3, -.56 - .2 * (Z - 8.)), smoothstep(5., 11., Z));
  y += (texture(uBruit, q / 61.).g - .5) * .5 * smoothstep(7., 14., Z) * (1. - smoothstep(zr - 14., zr - 8., Z));
  float platier = -.95 + (texture(uBruit, q / 13.).b - .5) * .45 + (texture(uBruit, q / 3.1).a - .5) * .12;
  y = mix(y, platier, smoothstep(zr - 14., zr - 6., Z));
  float tomb = max(-38., -6. - (Z - zr - 4.) * .35) + (texture(uBruit, q / 23.).r - .5) * 2.;
  return mix(y, tomb, smoothstep(zr - .5, zr + 4., Z));
}
vec3 lin(vec3 c){ return c * c * (.3 + .7 * c); }
// couleur du fond (albédo) : sable corallien blanc à rides, patates de corail dans le lagon, platier, tombant
vec3 fondAlbedo(vec2 q, float y){
  float zr = bordRecif(q.x);
  vec2 dq = (texture(uBruit, q / 17.).rg - .5) * 2.;
  vec3 tr = lin(texture(uSableRides, (q + dq) / .9).rgb);
  vec3 tp = lin(texture(uSablePlage, (q - dq * .12) / .55).rgb * .6 + texture(uSablePlage, q / 2.3 + .31).rgb * .4);
  float g = texture(uBruit, q * .21).a;
  vec3 sable = mix(tp, tr, smoothstep(.2, 1.4, -y));
  float lu = dot(sable, vec3(.3, .55, .15));
  sable = mix(vec3(lu), sable, .25) * vec3(1.04, 1.02, .95) * (.85 + .25 * g) * 1.3;
  float patate = smoothstep(.6, .68, texture(uBruit, q / 21.).r) * smoothstep(9., 15., q.y);
  float corail = max(patate, smoothstep(zr - 13., zr - 7., q.y)) * (.75 + .25 * smoothstep(.3, .6, g));
  float roche = 0.;
  if (uNoyau > .5){
    // matériaux du FOND (CONTRAT § 1) : 0 sable, 1 roche, 2 corail, 3 galets, 4 vase, 5 herbier, 6 béton
    float m = textureLod(uMat, uvDom(q), 0.).r * 255.;
    corail = (abs(m - 2.) < .5 ? 1. : 0.) * (.75 + .25 * smoothstep(.3, .6, g)) + patate * .3 * step(m, .5) * smoothstep(-1., -3., y);
    roche = (abs(m - 1.) < .5 || abs(m - 3.) < .5 || abs(m - 6.) < .5) ? 1. : 0.;
  }
  vec3 cor = lin(texture(uCorail, (q + dq * .5) / 2.3).rgb) * (.75 + .4 * texture(uBruit, q * .13).b);
  vec3 c = mix(sable, cor, corail);
  c = mix(c, vec3(.11, .11, .12) * (.7 + .6 * texture(uBruit, q * .3).g), roche);
  if (uNoyau > .5) return c;
  return mix(c, vec3(.2, .22, .22), smoothstep(zr + 2., zr + 14., q.y));
}
`;
  const OPTIQUE = `
float gBulles = 0.;   // diffusion des bulles (m⁻¹), posée par l'appelant : 0 en eau calme, forte dans la lèvre et l'écume
float gCorps = 0.;    // 1 : face d'une vague (eau brassée, chargée, couleur propre turquoise ; reflet seulement rasant)
float gPied = 0.;     // 0 près de la crête … 1 au pied de la face (plus sombre, plus vert)
float gScint = 1., gEclatS2 = 1.;   // scintillement et finesse des éclats du soleil (la mer : un chemin de paillettes)
float fresnel(float c){ c = clamp(c, 0., 1.); float m = 1. - c; float m2 = m * m; return .02 + .98 * m2 * m2 * m; }
float hg(float c, float g){ float g2 = g * g; return (1. - g2) / (12.566 * pow(max(1e-4, 1. + g2 - 2. * g * c), 1.5)); }
float phaseEau(float c){ return .62 * hg(c, .86) + .38 * .0796; }
// caustiques : deux réseaux cellulaires qui ondulent (F2 − F1 petit = foyer lumineux)
float caustiques(vec2 q){
  float c = 0.;
  for (int L = 0; L < 2; L++){
    float sc = L == 0 ? .75 : 1.55;
    vec2 p = q * sc + (L == 0 ? vec2(uT * .09, -uT * .05) : vec2(-uT * .11, uT * .08));
    vec2 i = floor(p), f = fract(p); float f1 = 9., f2 = 9.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
      vec2 gg = vec2(x, y); vec2 h = hash22(i + gg);
      vec2 h2 = hash22(i + gg + 17.3); vec2 o = gg + .15 + .7 * h2 + .22 * sin(uT * (.5 + .6 * h) + 6.283 * h) - f;   // foyers placés au hasard : pas de grille
      float d = dot(o, o); if (d < f1){ f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    float e = sqrt(f2) - sqrt(f1);
    c += exp(-e * e * 45.);
  }
  return c * .55;
}
// lumière renvoyée par le fond (radiance, sans exposition), sous prof m d'eau
vec3 fondLumiere(vec3 B, float prof){
  vec3 st = uSigA + uSigS;
  vec3 a = fondAlbedo(B.xz, B.y);
  vec3 Ls = refract(-uSoleil, vec3(0., 1., 0.), 1. / IOR); float cs = max(-Ls.y, .1);
  vec3 Es = uSoleilE * max(uSoleil.y, 0.) * (1. - fresnel(max(uSoleil.y, 0.))) * exp(-st * prof / cs);
  if (prof > .03 && prof < 9.){
    float ca = caustiques(B.xz - Ls.xz / cs * prof);
    Es *= mix(1., .28 + 1.75 * ca, exp(-prof / 4.5) * smoothstep(.03, .5, prof));
  }
  vec3 Ea = ambiance(vec3(0., 1., 0.)) * exp(-(uSigA + .3 * uSigS) * prof) + uLuneE * max(uLune.y, 0.) * exp(-st * prof);
  return a * (Es + Ea) / 3.14159;
}
// le rayon réfracté (P, T) jusqu'au fond : distance (1e4 s'il remonte) et point touché
float versFond(vec3 P, vec3 T, out vec3 B){
  if (T.y > -.015){ B = P + T * 1e4; return 1e4; }
  float t = max(0., (P.y - fondY(P.xz)) / -T.y);
  for (int k = 0; k < 3; k++){ vec3 Q = P + T * t; t = max(0., t + (Q.y - fondY(Q.xz)) / -T.y * .85); }
  B = P + T * t; return t;
}
// lumière diffusée vers l'œil sur un trajet l dans une tranche d'eau d'épaisseur ep (sous la normale n)
vec3 diffusee(vec3 n, vec3 T, float l, float ep, float profMoy, float ouv){
  vec3 ss = uSigS + gBulles, st = uSigA + ss;
  float cv = max(dot(T, -n), .08);
  float sl = dot(n, uSoleil);
  vec3 Is, Lw;
  if (sl > 0.){
    Lw = refract(-uSoleil, n, 1. / IOR); float cs = max(dot(Lw, -n), .08);
    float k = cv / cs;
    Is = (1. - exp(-st * l * (1. + k))) / (st * (1. + k)) * (1. - fresnel(sl)) * mix(.25, 1., ouv);
  } else {
    // le soleil entre par l'autre face de la tranche et la traverse : la lèvre à contre-jour
    Lw = refract(-uSoleil, -n, 1. / IOR); if (dot(Lw, Lw) < .5) Lw = -n;
    float cs = max(dot(Lw, n), .08);
    float kap = 1. - cv / cs;
    vec3 integ = abs(kap) < 1e-3 ? vec3(l) : (1. - exp(-st * kap * l)) / (st * kap);
    Is = exp(-st * min(2.2 * ep / cs + .4, 40.)) * max(integ, vec3(0.)) * (1. - fresnel(-sl));   // la lumière a traversé la crête : un trajet plus long que l'épaisseur locale
  }
  vec3 Ls = uSoleilE * ss * phaseEau(dot(Lw, -T)) * Is;   // angle entre la lumière qui avance et la direction vers l'œil
  // lumière diffuse descendue dans l'eau : elle s'éteint avec la profondeur (Kd) qui croît le long du rayon (cv par mètre) :
  // intégrale exacte de exp(−st·x)·exp(−Kd·cv·x) sur le trajet (une eau profonde garde ainsi sa couleur de surface)
  vec3 E0 = ambiance(vec3(0., 1., 0.)) * mix(.4, 1., ouv) + uSoleilE * max(uSoleil.y, 0.) * .9;
  vec3 Kd = uSigA + .3 * ss, kk = st + Kd * cv;
  vec3 La = E0 * exp(-Kd * min(profMoy, 30.)) * .16 * ss * (1. - exp(-kk * l)) / kk;
  return Ls + La;
}
// éclat du soleil : facettes à pentes gaussiennes (variance s2), disque du Soleil compris
vec3 eclat(vec3 n, vec3 V, float s2){
  if (uSoleil.y < -.01) return vec3(0.);
  vec3 h = normalize(uSoleil + V); float nh = max(dot(n, h), 1e-3);
  float S2 = s2 + 2e-5, t2 = (1. - nh * nh) / (nh * nh);
  float D = exp(-t2 / (2. * S2)) / (6.2832 * S2 * nh * nh * nh * nh);
  return uSoleilE * fresnel(max(dot(h, V), 0.)) * D / (4. * max(dot(n, V), .08)) * step(0., dot(n, uSoleil));
}
`;
  // le décor lointain : une bande détourée (motu à cocotiers, île haute bleutée) posée sur un cylindre de rayon R autour du lagon,
  // répétée sans fin par ses bords (une seule fois avec l'île, ailleurs sans) : l'horizon est continu sur 360° ; le cylindre
  // est vu depuis la caméra (parallaxe vraie, légère à cette distance) ; éclairé par la lumière du moment, voilé par la distance
  const DECOR = `
vec4 decor(vec3 d, float lod){
  vec2 c = uCamP.xz - uDecorCentre, dh = d.xz;
  float A = dot(dh, dh); if (A < 1e-8) return vec4(0.);
  float B = dot(c, dh), Cc = dot(c, c) - uDecorCyl.x * uDecorCyl.x;
  float t = (-B + sqrt(max(0., B * B - A * Cc))) / A;
  vec3 P = uCamP + d * t;
  float v = P.y / uDecorCyl.z;
  if (!(v >= -.02 && v <= 1.)) return vec4(0.);
  lod = lod > 0. ? min(lod, 6.) : 0.;
  float phi = atan(P.x - uDecorCentre.x, P.z - uDecorCentre.y);
  float u = (phi - uDecorCyl.w) / uDecorCyl.y + .5;
  float k = floor(u);
  vec4 tx;
  if (uDecorMode.x < .5) tx = textureLod(uDecor, vec2(fract(u), (1. - clamp(v, 0., 1.)) * .5 + (k == 0. ? 0. : .5)), lod);
  else {
    // une image de côte répétée en miroir (raccord continu), seulement du côté de la terre ; le rivage de l'image à 70 % de sa hauteur
    float fu = fract(u); fu = mod(k, 2.) < .5 ? fu : 1. - fu;
    float terre = smoothstep(uDecorMode.y - uDecorMode.z, uDecorMode.y + uDecorMode.z, abs(phi));
    tx = textureLod(uDecor, vec2(fu, .7 * (1. - clamp(v, 0., 1.))), lod) * terre;
  }
  if (tx.a < .01) return vec4(0.);
  vec3 alb = lin(min(tx.rgb / max(tx.a, .03), vec3(1.)));
  vec3 vh = normalize(vec3(d.x, 0., d.z) + 1e-5);
  float face = .6 + .4 * dot(normalize(vec3(uSoleil.x, 0., uSoleil.z) + 1e-5), -vh);
  vec3 l = alb * (uSoleilE * max(uSoleil.y + .12, 0.) * .5 * face + ambiance(-vh) * .5 + ambiance(vec3(0., 1., 0.)) * .5 + uLuneE) * 1.25 / 3.14159;
  l = mix(l, uCielHor * .9, mix(.22, .5, smoothstep(.3, .9, v)));
  return vec4(l, tx.a);
}
`;
  // la mer : pente (gradient de la surface) de la houle lointaine, du clapot et des rides (d'après merPente de Nimbus)
  const MER = `
vec2 penteMer(vec2 P, float pied, float prof, out float s2){
  // le lagon est abrité par le récif (P0 : derrière le bord du récif ; noyau : là où l'eau est peu profonde)
  float abri = uNoyau > .5 ? mix(.28, 1., smoothstep(1.5, 9., prof)) : mix(.28, 1., smoothstep(bordRecif(P.x) - 8., bordRecif(P.x) + 40., P.y));
  float vent = .35 + uVent.x / 12.;
  vec2 g = vec2(0.);
  // variance des pentes non dessinées : loi de Cox et Munk (1954) au large, σ² = 0,003 + 0,00512·U ; lagon : presque un miroir
  s2 = mix(.0012 + .0012 * uVent.x / 8., .6 * (.003 + .00512 * uVent.x), abri * abri);
  float lam = 64.;
  vec2 gauchi = (texture(uBruit, P / 260. + vec2(uT * .002, 0.)).rg - .5) * 3.2;
  for (int i = 0; i < 10; i++){
    float fi = float(i);
    if (lam > uLamMin * 1.5){ lam *= .66; continue; }
    float k = 6.2832 / lam, w = sqrt(9.81 * k * tanh(min(k * max(prof, .3), 9.)));
    float a = 3.1416 + .25 + (fract(sin(fi * 12.9898) * 43758.55) - .5) * (.6 + .3 * fi);   // vers la terre, éventail qui s'ouvre
    vec2 d = vec2(sin(a), cos(a));
    float ak = (fi < 2.5 ? .03 + .05 * abri * abri : (.05 + .014 * sin(fi * 3.1)) * (1. + .7 * abri * abri)) * vent * (fi < 3.5 ? abri : mix(.6, 1., abri));
    float fade = 1. - smoothstep(.3, 1.1, pied / lam);
    g += d * (ak * cos(dot(d, P + gauchi * (1. + .2 * fi)) * k - w * uT + fi * 1.913)) * fade;
    s2 += .5 * ak * ak * (1. - fade);
    lam *= .66;
  }
  float f1 = 1. - smoothstep(.25, 1., pied / 2.6), f2 = 1. - smoothstep(.25, 1., pied / .7);
  vec2 n1 = texture(uBruit, P / 19. + vec2(uT * .013, uT * .005)).ra - .5;
  vec2 n2 = texture(uBruit, P / 5.3 + vec2(-uT * .027, uT * .019) + n1 * .3).rg - .5;
  g += (n1 * f1 * .1 + n2 * f2 * .07) * vent * mix(.55, 1., abri);
  s2 += (.006 * (1. - f1) + .003 * (1. - f2)) * vent * vent;
  return g;
}
`;
  // l'eau vue en un point de surface : réfraction, fond, tranche, diffusion, reflet, éclats
  const SURFACE = `
vec2 penteSurface(vec2 P, float pied, float prof, out float s2){
  vec2 g = penteMer(P, pied, prof, s2);
  if (uNoyau > .5 && dansDom(P)){
    float e = uDom.z;
    g += vec2(champEta(P + vec2(e, 0.)) - champEta(P - vec2(e, 0.)), champEta(P + vec2(0., e)) - champEta(P - vec2(0., e))) / (2. * e);
  }
  return g;
}
// écume au point q : la carte transportée par le noyau, ou (P0) la nappe des passages
vec2 ecumeIci(vec2 q){
  // la carte du noyau sature vite (0,5 à 1 sur de grandes nappes) : on la ramène à une couverture qui s'effiloche ;
  // seule l'écume toute neuve (tout près de 1) devient une nappe pleine
  if (uNoyau > .5){ vec4 ch = champs(q); float e = clamp(ch.b, 0., 1.); return vec2((1. - exp(-e * 1.5)) * 1.05, clamp(1.15 - e * 1.1, .12, 1.)); }
  return ecumePassage(q, bordRecif(q.x));
}
`;
  const OMBRER = `
// ce qu'on voit derrière une tranche d'eau mince (crête vue en transparence) quand rien d'autre n'est donné
vec3 derriereVue(vec3 d){
  vec3 dh = normalize(vec3(d.x, max(d.y, .03), d.z));
  vec3 c = cielDir(dh, 2.5); vec4 dc = decor(dh, 2.); c = mix(c, dc.rgb, dc.a);
  vec3 mer = uCielHor * .1 + cielDir(vec3(d.x, abs(d.y) + .05, d.z), 3.) * .06;
  return mix(mer, c, smoothstep(-.08, .1, d.y));
}
vec3 refletDe(vec3 R, float s2, float ouv){
  // une face qui surplombe (la lèvre vue d'en dessous) renvoie la mer qui est devant elle, pas le ciel
  if (gCorps > .5 && R.y < -.02){
    vec3 mer = cielDir(normalize(vec3(R.x, -R.y, R.z)), 3.) * .12 + vec3(.02, .09, .1) * (ambiance(vec3(0., 1., 0.)) + uSoleilE * max(uSoleil.y, 0.)) / 3.14159;
    return mix(mer, uCielHor * .4, exp(R.y * 12.)) * mix(.3, 1., ouv);
  }
  R.y = max(abs(R.y), .002);   // le dos d'une vague (reflet vers le bas) est caché par la crête d'avant, qui renvoie le ciel
  R.y += sqrt(s2) * 1.8;        // les pentes trop fines pour être dessinées tournent les facettes vers l'œil : elles renvoient un ciel plus haut
  R = normalize(R);
  float lod = clamp(sqrt(s2) * 18., 0., 4.);
  vec3 c = cielDir(R, lod);
  vec4 dc = decor(R, lod + 1.);
  c = mix(c, dc.rgb, dc.a);
  return mix(uCielHor * .05 + uSigS * 2., c, ouv);
}
// P : point de la surface ; n : normale ; V : vers l'œil ; ep : épaisseur sous la surface (m, le long de -n) ;
// ouv : part du ciel vue ; derriere : radiance derrière la tranche si elle est traversée ; trans : transmittance (sortie)
vec3 eauOmbrer(vec3 P, vec3 n, vec3 V, float ep, float ouv, float s2, vec3 derriere, out float trans){
  s2 = s2 > 1e-5 ? min(s2, .5) : 1e-5; ep = ep > 0. ? ep : 0.; ouv = clamp(ouv, 0., 1.);   // jamais de valeur indéfinie dans l'image flottante
  float nv = max(dot(n, V), 0.);
  float F = fresnel(max(nv, sqrt(s2) * 1.8));   // mer rugueuse : jamais tout à fait rasante
  // la face d'une vague : le ciel ne s'y reflète qu'en incidence rasante (sa surface remuée éparpille le reste)
  if (gCorps > 0.){ float m = 1. - nv, m2 = m * m, m4 = m2 * m2; F = mix(F, .02 + .98 * m4 * m4, gCorps); }
  vec3 T = refract(-V, n, 1. / IOR);
  if (dot(T, T) < .5) T = -n;
  vec3 st = uSigA + uSigS + gBulles + gCorps * .45;
  float cv = max(dot(T, -n), .2);
  float le = ep / cv;
  vec3 B; float lb = le > .02 ? versFond(P, T, B) : 1e4;
  float l = min(lb, le);
  vec3 Lb = lb <= le ? fondLumiere(B, max(0., -B.y)) : derriere;
  vec3 Tr = exp(-st * l);
  trans = (Tr.g + Tr.b) * .5;
  vec3 Ld = diffusee(n, T, l, ep, max(0., -P.y), ouv);   // profondeur du point de départ sous le niveau (la lumière y est déjà affaiblie)
  // une tranche mince entre l'œil et le soleil s'allume : la lumière la traverse et se diffuse vers l'avant
  // (crête et lèvre à contre-jour ; plusieurs diffusions, d'où un trajet compté une fois et demie)
  if (ep < 6. && uSoleil.y > -.02){
    vec3 ss = uSigS + gBulles;
    float ca = dot(-uSoleil, V);
    vec3 tr2 = exp(-(uSigA + ss) * (1.5 * ep + .25)) * (1. - exp(-(ss + .02) * (ep + .3)));
    Ld += uSoleilE * tr2 * phaseEau(ca) * 2.2 * exp(-ep / 2.5) * mix(.4, 1., ouv);
  }
  // couleur propre de la face (diffusion multiple dans une eau brassée) : turquoise, plus sombre et plus verte vers le pied
  if (gCorps > 0.){
    vec3 sse = uSigS + gBulles + .35, alb = sse / (sse + uSigA * 6.);
    vec3 E = ambiance(vec3(0., 1., 0.)) * mix(.35, 1., ouv) + uSoleilE * max(uSoleil.y, 0.) * .7 * mix(.4, 1., ouv);
    vec3 corps = alb * E / 3.14159 * .55 * mix(1., .3, gPied) * mix(vec3(1.), vec3(.72, 1., .8), gPied);
    Ld = mix(Ld, Ld * .5 + corps, gCorps * (1. - trans));
  }
  vec3 c = (Lb * Tr + Ld) * (1. - F);
  c += refletDe(reflect(-V, n), s2, ouv) * F;
  c += eclat(n, V, s2 * gEclatS2) * ouv * gScint;
  return c;
}
`;

  const GLSL = ENTETE + VGL.GLSL.hash + EAU_CIEL.GLSL + FOND + OPTIQUE + DECOR + MER + EAU_ECUME.GLSL + EAU_ECUME.GLSL_P0 + EAU_ECUME.GLSL_RIVE + SURFACE + OMBRER;

  /* ── la mer : grille polaire autour de la caméra jusqu'à 25 km (pas géométrique, comme l'horizon d'`ondes`) ── */
  const NA_MER = 112, NR_MER = 90;
  // en-tête commun des nuanceurs de sommets qui lisent les champs du noyau
  const VS_TETE = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform mat4 uVP; uniform vec3 uCamP; uniform sampler2D uBruit, uChamps; uniform float uXPic, uNoyau; uniform vec4 uDom; uniform vec2 uDomN;
` + CHAMPS;
  // mer lointaine : grille polaire autour de la caméra jusqu'à 25 km ; mer du domaine : une case du noyau par sommet, à la hauteur η
  const VS_MER = VS_TETE + `
uniform float uGrille;
out vec3 vP;
void main(){
  if (uGrille > .5){
    int nx = int(uDomN.x);
    int i = gl_VertexID % nx, j = gl_VertexID / nx;
    vec2 q = uDom.xy + (vec2(i, j) + .5) * uDom.z;
    vP = vec3(q.x, champEta(q), q.y);
  } else {
    int ia = gl_VertexID % ${NA_MER + 1}, ir = gl_VertexID / ${NA_MER + 1};
    float a = float(ia) / ${NA_MER}. * 6.2831853;
    float r = .6 * (exp(float(ir) * .1185) - 1.);
    vP = vec3(uCamP.x + r * sin(a), 0., uCamP.z + r * cos(a));
  }
  gl_Position = uVP * vec4(vP, 1.);
}`;
  const FS_MER = GLSL + `
uniform sampler2D uCrete; uniform vec4 uRub[2]; uniform vec4 uRubA;   // P0 : uRub[k] = (Ppk.x, Ppk.z, l0, l1) ; uRubA = (a.x, a.z, d.x, d.z)
uniform int uNRub; uniform float uNV, uGrille;
in vec3 vP; out vec4 o;
// le couloir couvert par un ruban (la vague y est dessinée par le ruban) : on n'y dessine pas la mer
bool dansCouloir(vec2 q){
  if (uNoyau > .5) return textureLod(uMasque, uvDom(q), 0.).r > .5;
  for (int k = 0; k < 2; k++){
    if (k >= uNRub) break;
    float l = dot(q - uRub[k].xy, uRubA.xy);
    float u = (l - uRub[k].z) / (uRub[k].w - uRub[k].z);
    if (u <= 0. || u >= 1.) continue;
    float fi = u * (uNV - 1.); int i0 = int(floor(fi)); float fr = fi - float(i0); int i1 = min(i0 + 1, int(uNV) - 1);
    vec4 a0 = texelFetch(uCrete, ivec2(i0, k * 2), 0), a1 = texelFetch(uCrete, ivec2(i1, k * 2), 0);
    vec4 b0 = texelFetch(uCrete, ivec2(i0, k * 2 + 1), 0), b1 = texelFetch(uCrete, ivec2(i1, k * 2 + 1), 0);
    vec2 c = mix(a0.xy, a1.xy, fr); float H = mix(b0.x, b1.x, fr);
    if (abs(dot(q - c, uRubA.zw)) < 5. * H - .01) return true;
  }
  return false;
}
void main(){
  vec3 P = vP;
  // la mer lointaine ne recouvre pas le domaine simulé
  if (uGrille < .5 && dansDom(P.xz)) discard;
  float prof = P.y - fondY(P.xz);
  if (prof < -.03) discard;
  if (dansCouloir(P.xz)) discard;
  vec3 dv = uCamP - P; float dist = length(dv); vec3 V = dv / dist;
  if (length(P.xz - uDecorCentre) > uDecorCyl.x - 2. && decor(-V, 0.).a > .5) discard;   // derrière la côte du décor, plus de mer
  float pied = dist * uPix / max(V.y, .015);
  float s2; vec2 g = penteSurface(P.xz, pied, prof, s2);
  vec3 n = normalize(vec3(-g.x, 1., -g.y));
  // face raide d'une vague du noyau vue de dos ou en rasant (la normale fuit l'œil) : on la redresse vers l'œil, sinon la réfraction n'existe pas (NaN)
  if (dot(n, V) < .03) n = normalize(n + V * (.03 - dot(n, V)) * 1.2);
  float tr;
  // le chemin du soleil se brise en paillettes qui scintillent (loi de Nimbus : facettes résolues + rugosité, scintillement sur les crêtes)
  float sc = texture(uBruit, P.xz / 1.3 + vec2(uT * .07, -uT * .05)).g * texture(uBruit, P.xz / .47 - vec2(uT * .11, uT * .04)).a;
  gScint = mix(.12 + 3.2 * smoothstep(.22, .45, sc), 1., smoothstep(.35, 1.4, pied / .8));
  gEclatS2 = .5;
  vec3 c = eauOmbrer(P, n, V, 1e4, 1., s2, vec3(0.), tr);
  // écume : la carte du noyau, ou (P0) la nappe laissée par les ressauts
  vec2 ef = ecumeIci(P.xz);
  if (ef.x > .015){
    float cov = ecumeMotif(P.xz, ef.x, ef.y, 0., uOndeD);
    cov = mix(cov, ef.x * .45, smoothstep(.06, .6, pied));
    c = mix(c, ecumeLumiere(n, 1., 1.) * (.65 + .4 * cov), cov * (.3 + .5 * smoothstep(.2, .9, cov)) * smoothstep(.0, .35, ef.x));
  }
  c = mix(c, uCielHor, (1. - exp(-dist / 14000.)) * .7);   // voile de l'horizon
  if (any(isnan(c)) || any(isinf(c))) c = uCielHor * .2;
  c = max(c, vec3(0.));
  float a = uNoyau > .5 ? smoothstep(.004, .05, prof) : smoothstep(-.03, .06, prof);   // la lame qui s'étale sur le sable reste transparente
  o = vec4(c * uExpo * a, a);
}`;

  /* ── la plage (le fond au-dessus et au bord de l'eau) ── */
  const NX_T = 180, NZ_T = 72;
  const VS_TERRE = VS_TETE + `
uniform float uGrille;
out vec3 vP;
float fondP0(vec2 q){ float y = -.07 * q.y; return mix(y, -.56 - .06 * (q.y - 8.), smoothstep(5., 11., q.y)); }
void main(){
  if (uGrille > .5){
    int nx = int(uDomN.x);
    int i = gl_VertexID % nx, j = gl_VertexID / nx;
    vec2 q = uDom.xy + (vec2(i, j) + .5) * uDom.z;
    vP = vec3(q.x, champs(q).g, q.y);
  } else {
    int ix = gl_VertexID % ${NX_T + 1}, iz = gl_VertexID / ${NX_T + 1};
    float u = float(ix) / ${NX_T}., v = float(iz) / ${NZ_T}.;
    float X = mix(-160., 160., u), Z = mix(-60., 9., pow(v, .8));
    vP = vec3(X, fondP0(vec2(X, Z)) + (texture(uBruit, vec2(X, Z) / 40.).r - .5) * .12 * smoothstep(-1., -8., Z), Z);
  }
  gl_Position = uVP * vec4(vP, 1.);
}`;
  const FS_TERRE = GLSL + `
in vec3 vP; out vec4 o;
void main(){
  vec3 P = vP;
  float eauIci = uNoyau > .5 ? champEta(P.xz) - P.y : -P.y;
  if (eauIci > .25) discard;   // sous l'eau : la mer s'en charge
  vec3 n = normalize(cross(dFdy(P), dFdx(P))); if (n.y < 0.) n = -n;
  n = normalize(n + vec3((texture(uBruit, P.xz * 1.7).rg - .5) * .25 * smoothstep(.0, .5, -eauIci), 0.).xzy);
  vec3 dv = uCamP - P; float dist = length(dv); vec3 V = dv / dist;
  vec3 a = fondAlbedo(P.xz, P.y);
  // jet de rive : la nappe qui monte, sa frange d'écume, le resac ; le sable mouillé qui sèche (P0 : synthétique ; noyau : son estran)
  vec4 jr = uNoyau > .5 ? vec4(0., 0., champs(P.xz).a, 0.) : (P.z > -9. ? jetDeRive(P.xz) : vec4(0.));
  float mouille = max(smoothstep(-.12, -.02, eauIci), jr.z * .9);
  vec3 alb = mix(a, a * a * vec3(.95, .9, .82), mouille);   // le sable mouillé fonce et se sature (l'eau entre les grains)
  vec3 lum = alb * (uSoleilE * max(dot(n, uSoleil), 0.) + ambiance(n) + uLuneE * max(dot(n, uLune), 0.)) / 3.14159;
  // le sable mouillé (sans nappe) est un miroir doux qui ternit en séchant
  float F = fresnel(max(dot(n, V), 0.)) * mouille * mouille;
  lum = mix(lum, refletDe(reflect(-V, n), .01, 1.), F * .6);
  lum += eclat(n, V, .01) * mouille * .3;
  if (jr.x > .001){
    // la nappe : une eau très mince et transparente, qui coule (stries vers la mer au resac) et reflète le ciel
    vec2 fl = vec2(0., -1.) * mix(1., -1.2, jr.w);
    vec2 g = (texture(uBruit, P.xz * vec2(1.2, .35) + fl * uT * .25).rg - .5) * .12;
    vec3 nw = normalize(vec3(g.x, 1., g.y));
    vec3 tr = exp(-(uSigA + uSigS) * jr.x * 3.);
    float Fw = fresnel(max(dot(nw, V), 0.));
    vec3 eau = lum * tr * (1. - Fw) + refletDe(reflect(-V, nw), .002, 1.) * Fw + eclat(nw, V, .003) * 1.5;
    lum = mix(lum, eau, smoothstep(.0, .006, jr.x));
    float cov = ecumeMotif(P.xz * 1.6, jr.y, .2 + .7 * jr.w, .3 * jr.w, vec2(0., 1.));
    lum = mix(lum, ecumeLumiere(nw, 1., 1.), smoothstep(.15, .6, cov) * .9);
  }
  // la plage lointaine se voile (perspective aérienne)
  lum = mix(lum, uCielHor * .9, (1. - exp(-dist / (uNoyau > .5 ? 900. : 220.))) * .75);
  o = vec4(lum * uExpo, 1.);
}`;

  /* ── le décor (plein écran, avant la géométrie) ── */
  const FS_DECOR = GLSL + `
in vec2 vUv; out vec4 o;
uniform vec3 uCF, uCR, uCU; uniform vec2 uTan;
void main(){
  vec2 p = (vUv * 2. - 1.) * uTan;
  vec3 d = normalize(uCF + uCR * p.x + uCU * p.y);
  vec4 c = decor(d, 0.);
  if (c.a < .003) discard;
  o = vec4(c.rgb * uExpo * c.a, c.a);
}`;
  const FS_COPIE = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o; uniform sampler2D uS;
void main(){ o = texture(uS, vUv); }`;

  /* ── maillages (tampons d'indices seuls ; les sommets sont numérotés) ── */
  function grille(gl, nx, ny) {
    const idx = new Uint32Array(nx * ny * 6); let k = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const eb = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, eb, n: idx.length, liberer() { gl.deleteBuffer(eb); gl.deleteVertexArray(vao); } };
  }

  /* ── caméra : même projection que `CIEL.rendre` (lacet, tangage, champ vertical) ── */
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function camera(cam, w, h) {
    const asp = w / h, D = Math.PI / 180;
    let champ = cam.champ || 30;
    let tg = cam.tangage || 0;
    if (cam.hMin) {
      const c2 = Math.max(champ, 2 * Math.atan(Math.tan(cam.hMin * D / 2) / asp) / D);
      // en portrait, le champ s'ouvre en hauteur : on baisse le regard pour que l'eau du premier plan remplisse le bas
      tg -= (c2 - champ) * 0.32; champ = c2;
    }
    const ps = (cam.lacet || 0) * D, th = tg * D;
    const f = [Math.sin(ps) * Math.cos(th), Math.sin(th), Math.cos(ps) * Math.cos(th)];
    const r = norm(cross([0, 1, 0], f)), u = cross(f, r);
    const e = cam.pos, n = 0.2, fa = 40000, t = Math.tan(champ * D / 2), fy = 1 / t;
    const V = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1];
    const P = [fy / asp, 0, 0, 0, 0, fy, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0];
    const M = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + j] * V[i * 4 + k]; M[i * 4 + j] = s; }
    return { VP: M, f, r, u, champ, asp, tan: t, pos: e, pix: 2 * t / h };
  }

  function creer(C, opts) {
    opts = opts || {};
    const gl = C.gl;
    const SC = opts.scene || LAGON_P0;
    let lieu = opts.lieu || null;
    const sceneLieu = () => (lieu && SCENES_LIEU[lieu.id]) || (lieu ? DEFAUT_LIEU : null);
    const Q = { eco: { budget: 0.4e6, face: 48, embruns: 400 }, beau: { budget: 1.6e6, face: 96, embruns: 2400 } };
    const qualite = Q[opts.qualite] || Q.beau;
    const im = opts.images || {};
    let P = {}, tB = null, tx = {}, mer = null, terre = null, T = null, K = null, RB = null, EM = null, copie = null, scene = null, W = 0, H = 0;
    let tCh = null, tMat = null, dom = null, grilleDom = null, chDonnees = null, fondMat = null;
    const cadrer = cadreur();
    // mode réalisateur : statistiques du lieu (mesurées sur le noyau) → vagues héros ; caméras composées comme P0
    let stats = null, sens0 = 1, statsLieu = null;   // créés avec les rubans (RB)
    const VERS_P0 = { plage: 'plage', motu: 'plage', berge: 'plage', pont: 'plage', cap: 'plage', dune: 'dune', falaise: 'dune', promontoire: 'dune', chenal: 'chenal', bateau: 'chenal', ras: 'ras', rivage: 'rivage' };
    let poseH = null;
    // la caméra P0 de même nom, transportée sur la vague héros : même composition (vague, ciel, horizon), à l'échelle H / H₀ ;
    // en miroir si la vague du lieu déroule dans l'autre sens. La vue chenal vise donc toujours l'endroit où la lèvre se jette.
    function cameraHeros(id, LH, ch, dt) {
      const c0 = LAGON_P0.cameras[VERS_P0[id] || 'plage'], vg = LAGON_P0.vague, th = vg.angle * Math.PI / 180, D = Math.PI / 180;
      const a0 = [Math.cos(th), Math.sin(th)], d0 = [Math.sin(th), -Math.cos(th)], av0 = vg.c * 0.5 * vg.Tb, P0 = [vg.xPic + d0[0] * av0, bordRecif(vg.xPic, vg.xPic) + vg.marge + d0[1] * av0];
      const sc = Math.max(0.5, LH.H / vg.H), m = LH.sens * sens0, a = LH.a, d = LH.d;
      // plus près que P0 (la vague doit occuper une bonne part de l'image), sans téléobjectif : on avance le long du même regard
      const pres = { plage: 0.55, dune: 0.6, chenal: 0.75, ras: 0.9, rivage: 0.7 }[VERS_P0[id] || 'plage'];
      const r = [c0.pos[0] - P0[0], c0.pos[2] - P0[1]], ra = (r[0] * a0[0] + r[1] * a0[1]) * sc * m * pres, rd = (r[0] * d0[0] + r[1] * d0[1]) * sc * pres;
      // l'ancre : la crête au moment où la lèvre se jette (âge 0,5), là où P0 compose aussi son image
      const avH = LH.c * 0.5 * LH.Tb, Ax = LH.pic[0] + d[0] * avH, Az = LH.pic[1] + d[1] * avH;
      const x = Ax + a[0] * ra + d[0] * rd, z = Az + a[1] * ra + d[1] * rd;
      const f0 = [Math.sin(c0.lacet * D), Math.cos(c0.lacet * D)], fa = (f0[0] * a0[0] + f0[1] * a0[1]) * m, fd = f0[0] * d0[0] + f0[1] * d0[1];
      const f = [a[0] * fa + d[0] * fd, a[1] * fa + d[1] * fd];
      const ox = ch.origine ? ch.origine.x : 0, oy = ch.origine ? ch.origine.y : 0;
      const ix = Math.max(0, Math.min(ch.nx - 1, Math.floor((x - ox) / ch.dx))), iy = Math.max(0, Math.min(ch.ny - 1, Math.floor((z - oy) / ch.dx)));
      const b = ch.b[iy * ch.nx + ix], eta = ch.eta[iy * ch.nx + ix];
      const y = Math.max(c0.pos[1] * sc * Math.sqrt(pres), b > 0.05 ? b + 1.7 : Math.max(0, eta) + (id === 'ras' ? 0.4 : 1));
      const cible = { pos: [x, y, z], lacet: Math.atan2(f[0], f[1]) / D };
      if (!poseH || poseH.id !== id + (lieu && lieu.id)) poseH = { id: id + (lieu && lieu.id), pos: cible.pos.slice(), lacet: cible.lacet, t: performance.now() };
      else {
        // lissage en temps réel (le dt reçu peut être celui de la simulation, ralentie ou accélérée)
        const now = performance.now(), dtr = Math.min(0.5, Math.max(0, (now - (poseH.t || now)) / 1000)); poseH.t = now;
        const k = 1 - Math.exp(-dtr / 1.5);
        for (let i = 0; i < 3; i++) poseH.pos[i] += (cible.pos[i] - poseH.pos[i]) * k;
        let dl = cible.lacet - poseH.lacet; dl = ((dl + 540) % 360) - 180; poseH.lacet += dl * k;
        poseH.pos[1] = Math.max(poseH.pos[1], y * 0.999);
      }
      // le regard vertical : celui de P0 vers sa vague, recalculé pour cette distance et cette hauteur d'œil
      const dist0 = Math.hypot(r[0], r[1]), vise0 = Math.atan2(0.4 * vg.H - c0.pos[1], dist0) / D;
      const distH = Math.hypot(Ax - poseH.pos[0], Az - poseH.pos[2]) || 1, viseH = Math.atan2(0.4 * LH.H - poseH.pos[1], distH) / D;
      return { pos: poseH.pos.slice(), lacet: poseH.lacet, tangage: viseH + (c0.tangage - vise0), champ: c0.champ, hMin: c0.hMin, auto: 'heros', H: LH.H, cible: cible.pos, sc, m };
    }
    const mes = { ms: 0, n: 0 };
    // les trois écumes dans les canaux d'une seule texture (R dentelle, G épaisse, B traînées) : données déjà rangées
    // (images.ecumes) ou les trois images du module (images.ecumeFine, ecumeEpaisse, ecumeTrainees), rangées ici
    function ecumesRangees() {
      if (im.ecumes) return im.ecumes;
      if (!im.ecumeFine) return null;
      const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n;
      const c2 = cv.getContext('2d', { willReadFrequently: true }), sortie = c2.createImageData(n, n);
      [im.ecumeFine, im.ecumeEpaisse || im.ecumeFine, im.ecumeTrainees || im.ecumeFine].forEach((img, k) => {
        c2.clearRect(0, 0, n, n); c2.drawImage(img, 0, 0, n, n);
        const d = c2.getImageData(0, 0, n, n).data;
        for (let i = 0; i < n * n; i++) sortie.data[i * 4 + k] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.55 + d[i * 4 + 2] * 0.15) | 0;
      });
      for (let i = 0; i < n * n; i++) sortie.data[i * 4 + 3] = 255;
      c2.putImageData(sortie, 0, 0);
      return cv;
    }
    const texImage = (img, def) => img ? C.texture(0, 0, { source: img, repete: true, mip: true, aniso: true }) : C.texture(1, 1, { donnees: new Uint8Array(def) });

    function init() {
      P = {
        mer: C.programme(VS_MER, FS_MER, 'eau mer'), terre: C.programme(VS_TERRE, FS_TERRE, 'eau plage'),
        decor: C.programme(null, FS_DECOR, 'eau décor'), copie: C.programme(null, FS_COPIE, 'eau copie'),
      };
      tB = C.texture(256, 256, { donnees: texBruit(256), repete: true, mip: true });
      tx = {
        decor: im.decor ? C.texture(0, 0, { source: im.decor, mip: true, premult: true, repete: true }) : C.texture(1, 1, { donnees: new Uint8Array([0, 0, 0, 0]) }),
        ecumes: texImage(ecumesRangees(), [200, 200, 160, 255]), rides: texImage(im.sableRides, [205, 190, 160, 255]),
        corail: texImage(im.corail, [120, 105, 90, 255]), plage: texImage(im.sablePlage, [215, 200, 170, 255]),
      };
      mer = grille(gl, NA_MER, NR_MER); terre = grille(gl, NX_T, NZ_T);
      T = TIRAGE.creer(C, { niveaux: 6 });
      K = EAU_CIEL.creer(C, { face: qualite.face });
      RB = EAU_RUBANS.creer(C, { GLSL, CHAMPS });
      tCh = tMat = grilleDom = null; dom = null; fondMat = null;
      const vide = C.texture(1, 1, { format: 'r8', donnees: new Uint8Array([0]) });
      tx.vide = vide;
      EM = EAU_EMBRUNS.creer(C, { max: qualite.embruns });
      W = H = 0; scene = copie = null;
    }
    init();
    const cylindre = () => {
      const D = Math.PI / 180, sl = sceneLieu();
      const iw = im.decor ? (im.decor.naturalWidth || im.decor.width) : 1, ih = im.decor ? (im.decor.naturalHeight || im.decor.height) : 1;
      if (!sl) { const d = SC.decor, rep = d.repetition * D; return [d.rayon, rep, d.rayon * rep * ih / 2 / iw, d.ile * D]; }
      const rep = sl.rep * D;
      return sl.mode === 0 ? [sl.rayon, rep, sl.rayon * rep * ih / 2 / iw, 6 * D] : [sl.rayon, rep, sl.rayon * rep * 0.7 * ih / iw, Math.PI];
    };
    // les champs du noyau dans une texture (η mêlé des deux derniers états, fond, écume, mouillé) ; grille de la mer du domaine
    function majChamps(ch, fond) {
      const nx = ch.nx, ny = ch.ny, n = nx * ny;
      if (!dom || dom.nx !== nx || dom.ny !== ny) {
        if (tCh) C.liberer(tCh); if (grilleDom) grilleDom.liberer();
        tCh = C.texture(nx, ny, { format: 'rgba16f' });
        grilleDom = grille(gl, nx - 1, ny - 1);
        chDonnees = new Float32Array(n * 4); fondMat = null;
      }
      dom = { nx, ny, dx: ch.dx, ox: ch.origine ? ch.origine.x : 0, oy: ch.origine ? ch.origine.y : 0 };
      const w = ch.poids != null ? ch.poids : 1, e0 = ch.eta0 || ch.eta;
      for (let i = 0; i < n; i++) {
        const o = i * 4;
        chDonnees[o] = e0[i] + (ch.eta[i] - e0[i]) * w; chDonnees[o + 1] = ch.b[i];
        chDonnees[o + 2] = ch.ecume ? ch.ecume[i] : 0; chDonnees[o + 3] = ch.mouille ? ch.mouille[i] : 0;
      }
      C.envoyer(tCh, chDonnees);
      // matériaux du FOND (une fois par fond)
      if (fond && fond.mat && fond.mat.length === n && fondMat !== fond.mat) {
        fondMat = fond.mat; if (tMat) C.liberer(tMat);
        tMat = C.texture(nx, ny, { format: 'r8', donnees: fond.mat, filtre: 'proche' });
      }
    }

    function taille() {
      const t = C.taille({ budget: qualite.budget, dprMax: 1.5 });
      if (t.w !== W || t.h !== H || !scene) {
        W = t.w; H = t.h; T.taille(W, H);
        if (scene) C.liberer(scene); if (copie) C.liberer(copie);
        scene = T.scene({ profondeur: true });
        copie = C.cible(W, H, { format: 'rgba16f' });
      }
      return t;
    }

    // essais : lire l'image flottante en cours (et revenir dessus pour la suite du dessin)
    function lireDiag() { const a = C.lire(scene); C.versCible(scene); return a; }
    let camVue = null, herosVue = null;
    function rendre(dt, o) {
      const t0 = performance.now();
      taille();
      const e = o.e;
      if (o.lieu && o.lieu !== lieu) lieu = o.lieu;
      const noyau = !!(lieu && o.champs && o.champs.eta);
      const sl = sceneLieu();
      // mode réalisateur pour les vues depuis la plage, le chenal, le ras de l'eau ; le drone et les vues de science restent sur le noyau
      const heros = noyau && o.realisateur !== false && o.cam && VERS_P0[o.cam.id];
      let lamesH = null;
      if (heros && (!stats || statsLieu !== lieu.id)) { stats = RB.statistiques(); statsLieu = lieu.id; sens0 = 1; }   // P0 déroule vers +a (le récif bombé et la crête à 32° : τ(l) croît avec l)
      herosVue = null;
      if (heros) { stats.maj(o.lames, lieu, o.champs.t); lamesH = RB.lamesHeros(Object.assign(stats.etat(lieu, o.champs), { cle: lieu.id }), o.champs.t, o.champs, Math.max(0.001, dt || 0.016)); herosVue = lamesH; }
      let camL = heros ? cameraHeros(o.cam.id, lamesH, o.champs, dt) : noyau && o.cadrage !== false ? cadrer(lieu, o.cam, o.champs, o.lames, Math.max(0.001, dt || 0.016)) : null;
      if (!camL) camL = cameraDeLieu(o.cam);
      else camL.pos[1] = Math.max(camL.pos[1], 0.3);
      if (noyau && camL && camL.pos && !camL.auto) {
        // l'œil n'est jamais sous le sol ni dans l'eau : au moins 1,6 m au-dessus d'un sol émergé, 0,3 m au-dessus de l'eau
        const ch = o.champs, ix = Math.max(0, Math.min(ch.nx - 1, Math.floor((camL.pos[0] - (ch.origine ? ch.origine.x : 0)) / ch.dx))),
          iy = Math.max(0, Math.min(ch.ny - 1, Math.floor((camL.pos[2] - (ch.origine ? ch.origine.y : 0)) / ch.dx))), b = ch.b[iy * ch.nx + ix];
        const sol = b > 0.05 ? b + 1.6 : Math.max(0, ch.eta[iy * ch.nx + ix]) + 0.3;
        if (camL.pos[1] < sol) camL = Object.assign({}, camL, { pos: [camL.pos[0], sol, camL.pos[2]] });
      }
      camVue = camL;
      const cam = camera(camL, W, H);
      K.maj(e, sl ? sl.cap : SC.cap);
      const L = K.lumiere;
      const cc = K.camCiel(cam.f);
      const camC = { lacet: cc.lacet, tangage: cc.tangage, champ: cam.champ };
      const expo = K.exposition(e, camC, o.ev != null ? o.ev : -0.45);
      // la vague : crêtes synthétiques (P0) ; ensuite : HOULE.cretes() (CONTRAT.md § 3)
      const vg = Object.assign({}, SC.vague, { H: o.hauteur || SC.vague.H });
      let lames;
      if (noyau) { majChamps(o.champs, o.fond); lames = lamesH || RB.lamesNoyau(o.lames, o.champs, camL && camL.lame, dt); }
      else lames = RB.lamesP0(vg, o.t, fondY);
      // clarté : celle du curseur, sinon celle du lieu ; turbidité du lieu (sédiments, matière organique)
      const clar = o.clarte != null ? o.clarte : (lieu && lieu.clarte != null ? lieu.clarte : 1);
      const turb = lieu && lieu.eau && lieu.eau.turbidite ? lieu.eau.turbidite : 0;
      const k = 1 + (1 - clar) * 3.5;
      const sigA = SC.eau.sigA.map((x, i) => x * (i === 0 ? 1 : k) + turb * [0.02, 0.05, 0.16][i]);
      const sigS = SC.eau.sigS.map((x, i) => x * (1 + (1 - clar) * 6) + turb * [0.5, 0.45, 0.35][i]);
      const D = noyau ? dom : { nx: 1, ny: 1, dx: 1, ox: 0, oy: 0 };
      const centre = noyau ? [D.ox + D.nx * D.dx / 2, D.oy + D.ny * D.dx / 2] : [0, 0];
      const U = Object.assign(K.uniformes(), {
        uVP: cam.VP, uCamP: cam.pos, uT: o.t, uExpo: expo, uPix: cam.pix, uXPic: vg.xPic,
        uNoyau: noyau ? 1 : 0, uCalme: lamesH ? 1 : 0, uChamps: noyau ? tCh : tx.vide, uMat: tMat || tx.vide, uMasque: tx.vide,
        uDom: [D.ox, D.oy, D.dx, Math.min(40, D.dx * 8)], uDomN: [D.nx, D.ny], uLamMin: noyau ? Math.max(8, D.dx * 5) : 1e4,
        uDecorMode: [sl ? sl.mode : 0, 1.25, 0.35], uDecorCentre: centre,
        uSigA: sigA, uSigS: sigS,
        uBruit: tB, uVent: [o.vent != null ? o.vent : SC.vent.vitesse, 0, 1],
        uDecor: tx.decor, uDecorCyl: cylindre(), uEcumes: tx.ecumes, uSableRides: tx.rides, uCorail: tx.corail, uSablePlage: tx.plage,
      });
      // 1. le ciel, au fond ; 2. le décor lointain
      K.fond(scene, e, camC, expo);
      C.passe(P.decor, scene, Object.assign({}, U, { uCF: cam.f, uCR: cam.r, uCU: cam.u, uTan: [cam.tan * cam.asp, cam.tan] }), { melange: 'premult' });
      // 3. la plage, la mer, le corps des vagues
      C.versCible(scene);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE);
      C.melange(null);
      if (o.diag) o.diag.fond = lireDiag();
      const UM = RB.uniformesMer(lames);
      U.__onde = { uOnde: UM.uOnde, uOndeD: UM.uOndeD };
      if (noyau) U.uMasque = UM.uMasque;
      const Gt = noyau ? grilleDom : terre;
      C.utiliser(P.terre, Object.assign({}, U, U.__onde, { uGrille: noyau ? 1 : 0 })); gl.bindVertexArray(Gt.vao); gl.drawElements(gl.TRIANGLES, Gt.n, gl.UNSIGNED_INT, 0);
      if (o.diag) o.diag.terre = lireDiag();
      C.melange('premult');
      C.utiliser(P.mer, Object.assign({}, U, UM, { uGrille: 0 })); gl.bindVertexArray(mer.vao); gl.drawElements(gl.TRIANGLES, mer.n, gl.UNSIGNED_INT, 0);
      if (noyau) { C.utiliser(P.mer, Object.assign({}, U, UM, { uGrille: 1 })); gl.bindVertexArray(grilleDom.vao); gl.drawElements(gl.TRIANGLES, grilleDom.n, gl.UNSIGNED_INT, 0); }
      if (o.diag) o.diag.mer = lireDiag();
      C.melange(null);
      if (!(o.sauter && o.sauter.corps)) RB.dessiner(U, lames, 'corps');
      if (o.diag) o.diag.apresCorps = lireDiag();
      // 4. la lèvre, à travers laquelle on voit ce qui est déjà dessiné (la paroi du tube, le ciel)
      gl.disable(gl.DEPTH_TEST);
      C.passe(P.copie, copie, { uS: scene });
      C.versCible(scene); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      if (!(o.sauter && o.sauter.levre)) RB.dessiner(Object.assign({}, U, { uCopie: copie, uEcran: [W, H] }), lames, 'levre');
      if (o.diag) o.diag.levre = lireDiag();
      // 5. embruns
      if (o.embruns !== false) {
        EM.avancer(o.gel ? 0 : dt, lames, { vent: U.uVent[0], t: o.t });
        gl.depthMask(false); C.melange('premult');
        EM.dessiner(Object.assign({}, U, { uEcran: [W, H] }));
        gl.depthMask(true); C.melange(null);
        if (o.diag) o.diag.embruns = lireDiag();
      }
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
      // 6. fin d'image
      T.composer(scene, null, { courbe: o.courbe || 'develop', nuit: L.nuit, halo: 0.14, seuil: [1.6, 4.5], vignette: 0.3, grain: 1.2 / 255, t: o.t });
      mes.ms = mes.ms * 0.9 + (performance.now() - t0) * 0.1; mes.n++;
      ecouter(lames, cam, o.t);
      return { lames, expo, cam };
    }

    // ce que l'eau fait entendre (CONTRAT.md § 5) : niveaux continus et événements, pour EAU_SON (R.sons() après chaque image)
    const ouie = { niveau: { deferle: 0, swash: 0, azimut: 0 }, evenements: [] }, agesPrec = new Map(), dernierClaque = new Map();
    function ecouter(L, cam, t) {
      let def = 0, sw = 0, az = 0, wAz = 0;
      const vu = new Set();
      (L.dessinees || []).forEach((I, r) => {
        if (!I) return;
        const cle = I.id != null ? 'n' + I.id : 'p' + I.tRef;
        vu.add(cle);
        const prec = agesPrec.get(cle), ages = Float32Array.from(I.age);
        let iClaque = -1, hMax = 0;
        for (let i = 0; i < I.age.length; i += 2) {
          const H = I.H[i]; if (H < 0.3) continue;
          const dx = I.x[i] - cam.pos[0], dz = I.z[i] - cam.pos[2], d = Math.hypot(dx, dz) + 1;
          const a = I.age[i];
          if (a > 0.3 && a < 1.5) {
            const w = H * H / (d * 0.15 + 1);
            def += w; const lat = (dx * cam.r[0] + dz * cam.r[2]) / d; az += lat * w; wAz += w;
            if (I.z[i] - 0 < 12 && a > 1.1) sw += H / (d * 0.05 + 1);
          }
          if (prec && prec[i] < 0.75 && a >= 0.75 && H > hMax) { hMax = H; iClaque = i; }
        }
        agesPrec.set(cle, ages);
        const tl = dernierClaque.get(cle) || -1e9;
        if (iClaque >= 0 && t - tl > 0.3) {
          dernierClaque.set(cle, t);
          const dx = I.x[iClaque] - cam.pos[0], dz = I.z[iClaque] - cam.pos[2], d = Math.hypot(dx, dz);
          ouie.evenements.push({ type: 'claque-levre', x: I.x[iClaque], y: I.z[iClaque], energie: Math.min(1, hMax / 3), distance: d, azimut: (dx * cam.r[0] + dz * cam.r[2]) / Math.max(1, d), t });
        }
      });
      for (const k of Array.from(agesPrec.keys())) if (!vu.has(k)) { agesPrec.delete(k); dernierClaque.delete(k); }
      ouie.niveau = { deferle: Math.min(1, def / 6), swash: Math.min(1, sw / 2), azimut: wAz > 0 ? az / wAz : 0 };
      if (ouie.evenements.length > 12) ouie.evenements.splice(0, ouie.evenements.length - 12);
    }
    function sons() { const r = { niveau: ouie.niveau, evenements: ouie.evenements.slice() }; ouie.evenements.length = 0; return r; }

    // amener les embruns à l'instant t comme s'ils avaient vécu (après un saut du curseur d'âge, pour une photo)
    function prechauffer(t, o, duree) {
      EM.vider();
      if (lieu) return;
      const vg = Object.assign({}, SC.vague, { H: o.hauteur || SC.vague.H });
      for (let k = Math.round((duree || 1.5) / 0.04); k > 0; k--) EM.avancer(0.04, RB.lamesP0(vg, t - k * 0.04, fondY), { vent: o.vent != null ? o.vent : SC.vent.vitesse, t });
    }

    return {
      rendre, prechauffer, sons, taille, camera: (cam) => camera(cam, W || 1, H || 1), get mesures() { return mes; }, get camVue() { return camVue; }, get heros() { return herosVue; }, get ciel() { return K; },
      get rubans() { return RB; }, get embruns() { return EM; }, scene: SC, get lieu() { return lieu; },
      restaurer() { init(); },
      liberer() { for (const k in P) C.liberer(P[k]); C.liberer(tB); for (const k in tx) C.liberer(tx[k]); mer.liberer(); terre.liberer(); T.liberer(); K.liberer(); RB.liberer(); EM.liberer(); C.liberer(scene); C.liberer(copie); if (tCh) C.liberer(tCh); if (tMat) C.liberer(tMat); if (grilleDom) grilleDom.liberer(); },
    };
  }

  window.EAU_RENDU = { creer, LAGON_P0, SCENES_LIEU, imagesPour, cameraDeLieu, fondY, bordRecif, camera, get GLSL() { return GLSL; } };
})();
