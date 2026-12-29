/* Voyages — bac à sable générique : poser des objets au sol, les arranger, les relier, les allumer
   Ce module ne sait rien des feux d'artifice : il gère une scène d'objets posés sur un sol (plan y = 0),
   la sélection, les gestes (doigt et souris), les formes, les mèches, un graphe d'allumage avec propagation
   physique (chaleur, souffle), une petite physique de corps (glisser, basculer, voler, s'empiler), annuler et
   refaire, la sauvegarde locale, et dessine son interface sur un calque 2D. L'hôte fournit la projection et
   le rendu des objets, et reçoit les déclenchements. Interface complète : NOTES.md, « Le bac à sable ».

   const bac = BAC_A_SABLE.creer({
     hote,                                   // élément qui reçoit les gestes (le calque 2D y est ajouté)
     projeter(x, y, z) → { x, y, k },        // monde (m) → pixels CSS ; k = pixels par mètre à cette profondeur
     versSol(sx, sy) → { x, z } | null,      // pixels CSS → point du sol
     gabarit(donnees) → { r, h, masse, expo, meche, empilable }   // taille (m), masse (kg), exposition de la mèche (0..1),
                                                                   // retard de la mèche (s), empilable
     declencher(obj) → { duree } | null,     // l'objet part (sa mèche a fini de brûler) ; l'hôte lance l'effet
     surChange(raison), surSelection(ids), surAllumage(obj), surEtat(obj),   // facultatifs
     cle: 'voyages-bac',                     // préfixe de la sauvegarde locale
     limites: { x: [-30, 30], z: [20, 110] } // où l'on peut poser
   })
   bac.outil(nom, options)   nom : 'choisir' | 'poser' | 'meche' | 'briquet' | 'forme' | 'ordre'
   bac.poser(donnees, x, z, o), .dupliquer(), .supprimer(), .empiler(), .disposer(forme, p), .pivoter(deg), .incliner(deg)
   bac.selection(ids?), .tout(), .rien(), .relier(a, b, o), .allumer(ids, { intervalle }), .allumerTout({ souffle })
   bac.miroir({ axe? }) (copie symétrique de la sélection, mèches comprises), .palette(valeurs, ecrire(donnees, valeur, i, n) → donnees)
   bac.evenement({ type: 'explosion'|'depart'|'coup'|'fin', x, y, z, energie, dir }, obj)   (l'hôte le rapporte)
   bac.maj(dt, { chaleur(x, z, r) })        à chaque image : mèches, propagation, physique, dessin du calque
   bac.annuler(), .refaire(), .remettre() (l'état d'avant la mise à feu), .vider(), .sauver(nom), .charger(nom), .sauvegardes(),
   bac.exporter() → objet JSON, .importer(json), .objets, .meches, .ordre, .pose(obj) → { x, y, z, axe, lacet } */
(function () {
  'use strict';
  const TAU = Math.PI * 2, rnd = Math.random;
  const ra = (a, b) => a + (b - a) * rnd();
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const G = 9.81;

  function creer(opt) {
    const hote = opt.hote;
    const calque = document.createElement('canvas');
    calque.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
    hote.appendChild(calque);
    const cx2 = calque.getContext('2d');
    const lim = Object.assign({ x: [-30, 30], z: [20, 110] }, opt.limites || {});
    const cle = opt.cle || 'voyages-bac';

    const B = {
      objets: [], meches: [], ordre: [], sel: new Set(), t: 0, actif: true,
      outilCour: 'choisir', optOutil: {}, aPoser: null, forme: 'ligne', espacement: 1.6,
    };
    let idSuiv = 1;
    const parId = (id) => B.objets.find((o) => o.id === id);
    const notifier = (r) => { if (opt.surChange) opt.surChange(r); };

    // ───── les objets ─────
    function nouvel(donnees, x, z, o) {
      const g = opt.gabarit(donnees) || {};
      return Object.assign({
        id: idSuiv++, donnees, x, y: 0, z, lacet: 0, incl: 0, azim: 0,
        r: g.r || 0.2, h: g.h || 0.4, masse: g.masse || 1, expo: g.expo != null ? g.expo : 0.5, retard: g.meche != null ? g.meche : 2, empilable: g.empilable !== false,
        etat: 'pret', support: 0, vx: 0, vy: 0, vz: 0, wi: 0, tAllume: 0, chaleur: 0, brule: 0,
      }, o || {});
    }
    // la pose d'un objet : sa base et son axe (le haut de l'objet), pour l'hôte et pour l'effet qui part
    function axe(o) { const s = Math.sin(o.incl); return [s * Math.cos(o.azim), Math.cos(o.incl), s * Math.sin(o.azim)]; }
    function pose(o) { return { x: o.x, y: o.y, z: o.z, axe: axe(o), lacet: o.lacet }; }
    B.pose = pose; B.axe = axe;

    // ───── annuler / refaire / sauvegarder ─────
    const pile = [], refaire = [];
    const cliche = () => JSON.stringify({ o: B.objets.map(statique), m: B.meches.map((m) => ({ id: m.id, de: m.de, vers: m.vers, points: m.points, vitesse: m.vitesse })), ordre: B.ordre.slice(), id: idSuiv });
    function statique(o) { return { id: o.id, donnees: o.donnees, x: +o.x.toFixed(3), y: +o.y.toFixed(3), z: +o.z.toFixed(3), lacet: +o.lacet.toFixed(4), incl: +o.incl.toFixed(4), azim: +o.azim.toFixed(4), support: o.support || 0 }; }
    function restaurer(s) {
      const d = typeof s === 'string' ? JSON.parse(s) : s;
      idSuiv = d.id || 1;
      B.objets = (d.o || []).map((q) => { const o = nouvel(q.donnees, q.x, q.z, { id: q.id }); o.y = q.y || 0; o.lacet = q.lacet || 0; o.incl = q.incl || 0; o.azim = q.azim || 0; o.support = q.support || 0; return o; });
      B.meches = (d.m || []).map((m) => Object.assign({ etat: 'eteinte', avance: 0 }, m, { longueur: longueurChemin(m.points) }));
      B.ordre = (d.ordre || []).filter((id) => parId(id));
      for (const o of B.objets) if (o.id >= idSuiv) idSuiv = o.id + 1;
      B.sel = new Set([...B.sel].filter((id) => parId(id)));
      notifier('restaurer');
    }
    let avantFeu = null;
    function memoriser() {
      pile.push(cliche()); if (pile.length > 120) pile.shift(); refaire.length = 0; autoSauver();
    }
    function autoSauver() { try { localStorage.setItem(cle + ':auto', cliche()); } catch (e) { /* stockage refusé */ } }
    B.annuler = function () { if (!pile.length) return false; refaire.push(cliche()); restaurer(pile.pop()); avantFeu = null; autoSauver(); return true; };
    B.refaire = function () { if (!refaire.length) return false; pile.push(cliche()); restaurer(refaire.pop()); autoSauver(); return true; };
    B.peutAnnuler = () => pile.length > 0; B.peutRefaire = () => refaire.length > 0;
    B.remettre = function () { if (!avantFeu) return false; restaurer(avantFeu); avantFeu = null; return true; };
    B.aRemettre = () => !!avantFeu;
    B.vider = function () { memoriser(); B.objets = []; B.meches = []; B.ordre = []; B.sel.clear(); avantFeu = null; notifier('vider'); };
    B.exporter = () => JSON.parse(cliche());
    B.importer = (j) => { memoriser(); restaurer(j); };
    B.sauver = function (nom) { try { localStorage.setItem(cle + ':' + nom, cliche()); const l = B.sauvegardes(); if (!l.includes(nom)) { l.push(nom); localStorage.setItem(cle + ':liste', JSON.stringify(l)); } return true; } catch (e) { return false; } };
    B.charger = function (nom) { try { const s = localStorage.getItem(cle + ':' + nom); if (!s) return false; memoriser(); restaurer(s); return true; } catch (e) { return false; } };
    B.oublier = function (nom) { try { localStorage.removeItem(cle + ':' + nom); localStorage.setItem(cle + ':liste', JSON.stringify(B.sauvegardes().filter((x) => x !== nom))); } catch (e) { /* stockage refusé */ } };
    B.sauvegardes = () => { try { return JSON.parse(localStorage.getItem(cle + ':liste') || '[]') || []; } catch (e) { return []; } };
    B.reprendre = function () { try { const s = localStorage.getItem(cle + ':auto'); if (s) { restaurer(s); return true; } } catch (e) { /* rien */ } return false; };

    // ───── édition ─────
    const dansLimites = (x, z) => ({ x: clamp(x, lim.x[0], lim.x[1]), z: clamp(z, lim.z[0], lim.z[1]) });
    B.poser = function (donnees, x, z, o) {
      const p = dansLimites(x, z), ob = nouvel(donnees, p.x, p.z, o);
      if (!(o && o.sansMemo)) memoriser();
      B.objets.push(ob); notifier('poser'); return ob;
    };
    B.selection = function (ids) { if (ids) { B.sel = new Set(ids); if (opt.surSelection) opt.surSelection([...B.sel]); } return [...B.sel]; };
    B.tout = () => B.selection(B.objets.map((o) => o.id));
    B.rien = () => B.selection([]);
    const choisis = () => B.objets.filter((o) => B.sel.has(o.id));
    B.dupliquer = function () {
      const src = choisis(); if (!src.length) return [];
      memoriser();
      const c = centre(src), dx = 1.2 + rayonGroupe(src, c) * 0.6, nv = [];
      const map = {};
      for (const o of src) { const n = nouvel(o.donnees, clamp(o.x + dx, lim.x[0], lim.x[1]), o.z, { lacet: o.lacet, incl: o.incl, azim: o.azim, y: o.y }); map[o.id] = n.id; nv.push(n); }
      for (const n of nv) { const o = src[nv.indexOf(n)]; n.support = o.support && map[o.support] ? map[o.support] : 0; if (!n.support) n.y = 0; }
      B.objets.push(...nv); B.selection(nv.map((n) => n.id)); notifier('dupliquer'); return nv;
    };
    // le miroir (d'après « Composer » de Lumière) : une copie symétrique de la sélection de l'autre côté d'un axe
    // vertical — le milieu de la plage (x = 0), ou, si la sélection y est déjà centrée, son bord droit
    B.miroir = function (o) {
      const src = choisis(); if (!src.length) return [];
      const c = centre(src), r = rayonGroupe(src, c);
      let axe = o && o.axe != null ? o.axe : 0;
      if (o == null || o.axe == null) { if (Math.abs(c.x - axe) < Math.max(0.6, r * 0.35)) axe = Math.max(...src.map((q) => q.x + q.r)) + 0.6; }
      memoriser();
      const map = {}, nv = [];
      for (const q of src) {
        const n = nouvel(q.donnees, clamp(2 * axe - q.x, lim.x[0], lim.x[1]), q.z, { lacet: -q.lacet, incl: q.incl, azim: Math.PI - q.azim, y: q.y });
        map[q.id] = n.id; nv.push(n);
      }
      nv.forEach((n, i) => { const q = src[i]; n.support = q.support && map[q.support] ? map[q.support] : 0; if (!n.support) n.y = 0; });
      // les mèches entre deux pièces choisies, en miroir elles aussi
      for (const m of B.meches.slice()) if (map[m.de] && map[m.vers]) B.meches.push(Object.assign(JSON.parse(JSON.stringify(m)), { id: idSuiv++, de: map[m.de], vers: map[m.vers], points: (m.points || []).map(([x, z]) => [2 * axe - x, z]), etat: 'eteinte', avance: 0 }));
      B.objets.push(...nv); B.selection(src.map((q) => q.id).concat(nv.map((n) => n.id))); notifier('miroir'); return nv;
    };
    // une palette sur la sélection, rangée de gauche à droite : l'hôte écrit chaque valeur dans ses données
    B.palette = function (valeurs, ecrire) {
      const l = choisis().sort((a, b) => a.x - b.x || a.z - b.z); if (!l.length || !valeurs || !valeurs.length) return;
      memoriser();
      l.forEach((q, i) => { const d = ecrire(JSON.parse(JSON.stringify(q.donnees)), valeurs[i % valeurs.length], i, l.length); if (d) q.donnees = d; });
      notifier('palette');
    };
    B.supprimer = function () {
      const ids = new Set(B.sel); if (!ids.size) return;
      memoriser();
      B.objets = B.objets.filter((o) => !ids.has(o.id));
      for (const o of B.objets) if (ids.has(o.support)) { o.support = 0; o.y = 0; }
      B.meches = B.meches.filter((m) => !ids.has(m.de) && !ids.has(m.vers));
      B.ordre = B.ordre.filter((id) => !ids.has(id));
      B.sel.clear(); if (opt.surSelection) opt.surSelection([]); notifier('supprimer');
    };
    function centre(l) { let x = 0, z = 0; for (const o of l) { x += o.x; z += o.z; } return { x: x / l.length, z: z / l.length }; }
    function rayonGroupe(l, c) { let r = 0; for (const o of l) r = Math.max(r, Math.hypot(o.x - c.x, o.z - c.z) + o.r); return r; }
    B.pivoter = function (deg, memo) {
      const l = choisis(); if (!l.length) return; if (memo !== false) memoriser();
      const c = centre(l), a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
      for (const o of l) { const dx = o.x - c.x, dz = o.z - c.z; o.x = c.x + dx * ca - dz * sa; o.z = c.z + dx * sa + dz * ca; o.lacet += a; o.azim += a; }
      notifier('pivoter');
    };
    // incliner : vers la droite de l'écran par défaut, ou vers un azimut donné (rad)
    B.incliner = function (deg, azim, memo) {
      const l = choisis(); if (!l.length) return; if (memo !== false) memoriser();
      for (const o of l) { o.incl = clamp(deg * Math.PI / 180, 0, Math.PI / 2); if (azim != null) o.azim = azim; }
      notifier('incliner');
    };
    /* les pièces choisies déplacées d'un cran (manette) : mètres au sol, degrés ; faux si le bord de la plage arrête tout */
    B.deplacer = function (d, memo) {
      const l = choisis(); if (!l.length) return false;
      if (memo !== false) memoriser();
      let bouge = false;
      for (const o of l) {
        const q = dansLimites(o.x + (d.dx || 0), o.z + (d.dz || 0)); if (q.x !== o.x || q.z !== o.z) bouge = true;
        o.x = q.x; o.z = q.z; if (o.support && !B.sel.has(o.support)) { o.support = 0; o.y = 0; }
      }
      if (d.dx || d.dz) notifier('deplacer');
      if (d.lacet) { B.pivoter(d.lacet, false); bouge = true; }
      if (d.incl) { for (const o of l) { let a = (o.azim === Math.PI ? -1 : 1) * o.incl + d.incl * Math.PI / 180; a = clamp(a, -Math.PI / 2, Math.PI / 2); o.incl = Math.abs(a); o.azim = a < 0 ? Math.PI : 0; } notifier('incliner'); bouge = true; }
      return bouge;
    };
    // un tas : les objets choisis rassemblés en couches, les uns sur les autres, un peu de travers
    B.empiler = function () {
      const l = choisis(); if (l.length < 2) return;
      memoriser();
      const c = centre(l);
      l.sort((a, b) => b.r * b.h * 0 + (b.r - a.r));          // les plus larges dessous
      let couche = 0, i = 0;
      const bas = [];
      while (i < l.length) {
        const nb = couche === 0 ? Math.min(l.length - i, 7, Math.max(1, Math.round(l.length * 0.45))) : Math.min(l.length - i, Math.max(1, Math.ceil(bas.length * 0.75)));
        const cette = l.slice(i, i + nb); i += nb;
        cette.forEach((o, k) => {
          if (couche === 0) {
            const a = k === 0 ? 0 : (k - 1) / 6 * TAU, d = k === 0 ? 0 : (o.r + l[0].r) * 1.05;
            o.x = c.x + Math.cos(a) * d; o.z = c.z + Math.sin(a) * d * 0.9; o.y = 0; o.support = 0;
            o.incl = ra(0, 0.12); o.azim = rnd() * TAU;
          } else {
            const s = bas[(k * 2 + couche) % bas.length];
            o.x = s.x + ra(-0.5, 0.5) * s.r; o.z = s.z + ra(-0.5, 0.5) * s.r; o.y = s.y + s.h * Math.cos(s.incl); o.support = s.id;
            o.incl = ra(0.1, 0.55); o.azim = rnd() * TAU;
          }
        });
        bas.length = 0; bas.push(...cette); couche++;
      }
      notifier('empiler');
    };
    // disposer les objets choisis (ou de nouveaux exemplaires) selon une forme
    // forme : 'ligne' | 'arc' | 'cercle' | 'grille' | 'V' | 'coeur' | 'trace' ; p : { a: {x,z}, b: {x,z}, points: [{x,z}], n, donnees }
    function pointsForme(forme, p, n) {
      const a = p.a, b = p.b || a, out = [];
      const L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      if (forme === 'ligne') for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0.5; out.push({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u }); }
      else if (forme === 'arc') {
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, fl = L * 0.35;
        for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0.5, s = Math.sin(u * Math.PI); out.push({ x: a.x + (b.x - a.x) * u + nx * fl * s, z: a.z + (b.z - a.z) * u + nz * fl * s }); }
        void mx; void mz;
      } else if (forme === 'cercle') for (let i = 0; i < n; i++) { const t = i / n * TAU; out.push({ x: a.x + Math.cos(t) * L, z: a.z + Math.sin(t) * L }); }
      else if (forme === 'grille') {
        const c = Math.max(1, Math.round(Math.sqrt(n * Math.abs((b.x - a.x) / ((b.z - a.z) || 1)))) || Math.ceil(Math.sqrt(n))), r = Math.ceil(n / c);
        for (let i = 0; i < n; i++) { const u = c > 1 ? (i % c) / (c - 1) : 0.5, v = r > 1 ? Math.floor(i / c) / (r - 1) : 0.5; out.push({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * v }); }
      } else if (forme === 'V') {
        // la pointe en a, les branches ouvertes vers b
        const dx = (b.x - a.x), dz = (b.z - a.z), px = -dz * 0.6, pz = dx * 0.6;
        for (let i = 0; i < n; i++) { const g = i % 2 ? 1 : -1, u = Math.ceil(i / 2) / Math.ceil((n - 1) / 2 || 1); out.push({ x: a.x + (dx + g * px) * u, z: a.z + (dz + g * pz) * u }); }
      } else if (forme === 'coeur') {
        for (let i = 0; i < n; i++) { const t = i / n * TAU, hx = 16 * Math.pow(Math.sin(t), 3) / 16, hz = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16; out.push({ x: a.x + hx * L, z: a.z - hz * L * 0.8 }); }
      } else if (forme === 'trace') {
        const pts = p.points || [a, b], tot = longueurChemin(pts.map((q) => [q.x, q.z]));
        for (let i = 0; i < n; i++) out.push(surChemin(pts, n > 1 ? i / (n - 1) * tot : tot / 2));
      }
      return out;
    }
    function longueurChemin(pts) { let L = 0; for (let i = 1; i < (pts || []).length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
    function surChemin(pts, d) {
      for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); if (d <= l || i === pts.length - 1) { const u = l ? Math.min(1, d / l) : 0; return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * u, z: pts[i - 1].z + (pts[i].z - pts[i - 1].z) * u }; } d -= l; }
      return pts[0];
    }
    function longueurForme(forme, p) {
      const a = p.a, b = p.b || a, L = Math.hypot(b.x - a.x, b.z - a.z);
      if (forme === 'cercle') return TAU * L; if (forme === 'coeur') return 5.2 * L; if (forme === 'arc') return L * 1.3; if (forme === 'V') return L * 2.2;
      if (forme === 'grille') return Math.abs(b.x - a.x) * Math.max(1, Math.abs(b.z - a.z) / B.espacement) + Math.abs(b.z - a.z);
      if (forme === 'trace') return longueurChemin((p.points || []).map((q) => [q.x, q.z]));
      return L;
    }
    B.disposer = function (forme, p) {
      let l = choisis();
      memoriser();
      if (!l.length && p.donnees) {
        const n = clamp(p.n || Math.round(longueurForme(forme, p) / B.espacement) + 1, 2, 60);
        l = []; for (let i = 0; i < n; i++) { const o = nouvel(p.donnees, 0, 0); l.push(o); B.objets.push(o); }
      }
      if (!l.length) { pile.pop(); return []; }
      const pts = pointsForme(forme, p, l.length);
      l.forEach((o, i) => { const q = dansLimites(pts[i].x, pts[i].z); o.x = q.x; o.z = q.z; o.y = 0; o.support = 0; o.incl = 0; });
      // libérer ce qui reposait sur eux
      for (const o of B.objets) if (o.support && l.some((q) => q.id === o.support)) { o.support = 0; o.y = 0; }
      B.selection(l.map((o) => o.id)); notifier('disposer'); return l;
    };
    // une mèche entre deux objets (ou depuis un point du sol) ; o : { points, vitesse (m/s) }
    B.relier = function (a, b, o) {
      const A = parId(a), Bo = parId(b); if (!Bo || a === b) return null;
      memoriser();
      const pts = (o && o.points) || [[A ? A.x : Bo.x - 1, A ? A.z : Bo.z], [Bo.x, Bo.z]];
      const m = { id: idSuiv++, de: A ? a : 0, vers: b, points: pts, vitesse: (o && o.vitesse) || B.vitesseMeche || 0.8, etat: 'eteinte', avance: 0, longueur: longueurChemin(pts) };
      B.meches.push(m); notifier('relier'); return m;
    };
    B.vitesseMeche = 0.8;

    // ───── allumer ─────
    function allumer(o, cause) {
      if (!o || o.etat !== 'pret') return false;
      if (!avantFeu) avantFeu = cliche();
      o.etat = 'meche'; o.tAllume = B.t; o.cause = cause || 'main';
      // les mèches qui partent de cet objet prennent feu avec lui
      for (const m of B.meches) if (m.de === o.id && m.etat === 'eteinte') { m.etat = 'brule'; m.avance = 0; }
      if (opt.surAllumage) opt.surAllumage(o);
      return true;
    }
    B.allumerObjet = (id, cause) => allumer(parId(id), cause);
    B.allumer = function (ids, o) {
      const l = (ids || [...B.sel]).map(parId).filter(Boolean), dt = (o && o.intervalle != null) ? o.intervalle : 0;
      l.forEach((ob, i) => { if (dt > 0 && i > 0) differes.push({ t: B.t + i * dt, fn: () => allumer(ob, 'ordre') }); else allumer(ob, 'main'); });
    };
    B.allumerOrdre = function (intervalle) { B.allumer(B.ordre.slice(), { intervalle: intervalle != null ? intervalle : 1.2 }); };
    // tout faire péter : tout part en même temps, mèches courtes, un grand souffle au centre
    B.allumerTout = function (o) {
      const l = B.objets.filter((q) => q.etat === 'pret'); if (!l.length) return;
      const c = centre(l);
      for (const q of l) { if (allumer(q, 'tout')) q.retardForce = ra(0.05, 0.6); }
      if (o && o.souffle) differes.push({ t: B.t + 0.3, fn: () => B.evenement({ type: 'explosion', x: c.x, y: 0.2, z: c.z, energie: o.souffle }) });
    };
    // allumer une mèche par son bout libre (au briquet)
    function allumerMeche(m) { if (m.etat === 'eteinte') { if (!avantFeu) avantFeu = cliche(); m.etat = 'brule'; m.avance = 0; } }
    const differes = [];

    // ───── propagation : ce que l'hôte rapporte (explosions, départs, coups) ─────
    // une explosion pousse, fait basculer et peut allumer les voisins ; un départ souffle un peu ; un coup de batterie
    // secoue la pièce elle-même (recul) ; la chaleur des étincelles est lue dans maj()
    B.evenement = function (e, source) {
      if (e.type === 'fin') { if (source) { source.etat = 'fini'; source.brule = 1; if (opt.surEtat) opt.surEtat(source); } return; }
      const E = e.energie || 1;
      const R = e.type === 'explosion' ? 1.6 + 2.2 * Math.sqrt(E) : 0.8 + 1.2 * Math.sqrt(E);
      for (const o of B.objets) {
        if (o === source) {
          if (e.type === 'coup' || e.type === 'depart') {   // recul : la pièce tressaute, d'autant plus qu'elle penche
            const k = E * 0.25 / Math.max(0.3, o.masse);
            o.wi += (o.incl > 0.15 ? 1 : ra(-1, 1)) * k * 0.8; o.vy += k * 0.2;
            if (e.dir) { o.vx -= e.dir[0] * k * 0.3; o.vz -= e.dir[2] * k * 0.3; }
          }
          continue;
        }
        const dx = o.x - e.x, dz = o.z - e.z, dy = (o.y + o.h * 0.5) - (e.y || 0), d2 = dx * dx + dz * dz + dy * dy * 0.5, d = Math.sqrt(d2);
        if (d > R * 1.6) continue;
        const f = E / (d2 + 0.25);
        if (e.type === 'explosion' || (e.type !== 'fin' && d < R)) {
          // le souffle : une impulsion qui écarte, soulève et fait pencher (plus fort sur les objets légers)
          const J = f * (e.type === 'explosion' ? 2.2 : 0.6) / Math.max(0.2, o.masse);
          const ux = dx / (d || 1), uz = dz / (d || 1);
          if (J > 0.15) {
            o.vx += ux * J; o.vz += uz * J; o.vy += J * (e.type === 'explosion' ? 0.55 : 0.2) * (0.6 + rnd() * 0.8);
            const az = Math.atan2(uz, ux), cur = o.incl;
            o.azim = cur < 0.05 ? az : o.azim + (az - o.azim) * 0.5; o.wi += J * ra(0.6, 1.4) * (1 / Math.max(0.15, o.h));
            if (o.support) { o.support = 0; }
          }
          // l'allumage par la flamme du souffle
          if (o.etat === 'pret') {
            const p = 1 - Math.exp(-f * o.expo * (e.type === 'explosion' ? 0.9 : 0.25));
            if (rnd() < p) allumer(o, e.type);
          }
        }
      }
    };

    // ───── chaque image ─────
    B.maj = function (dt, src) {
      B.t += dt;
      for (let i = differes.length - 1; i >= 0; i--) if (differes[i].t <= B.t) { const d = differes[i]; differes.splice(i, 1); d.fn(); }
      // mèches qui brûlent
      for (const m of B.meches) {
        if (m.etat !== 'brule') continue;
        m.avance += m.vitesse * dt;
        if (m.avance >= m.longueur) { m.etat = 'finie'; allumer(parId(m.vers), 'meche'); }
      }
      // objets dont la mèche brûle : ils partent après leur retard
      for (const o of B.objets) {
        if (o.etat === 'meche') {
          // une mèche allumée par une autre, par une étincelle ou un souffle prend feu plus près de la pièce : le retard est plus court
          const r = o.retardForce != null ? o.retardForce : (o.cause === 'meche' || o.cause === 'ordre' ? Math.min(o.retard, 0.4) : o.cause === 'main' || o.cause === 'briquet' ? o.retard : Math.min(o.retard, 1.2));
          if (B.t - o.tAllume >= r) {
            o.etat = 'actif'; o.retardForce = null;
            const res = opt.declencher ? opt.declencher(o) : null;
            o.fin = B.t + ((res && res.duree) || 4) + 0.5;
            if (opt.surEtat) opt.surEtat(o);
          }
        } else if (o.etat === 'actif' && o.fin && B.t > o.fin + 6) { o.etat = 'fini'; o.brule = 1; }
        if (o.etat === 'actif') o.brule = Math.min(1, o.brule + dt * 0.12);
      }
      // propagation par la chaleur des étincelles : la mèche exposée prend feu selon l'énergie reçue
      if (src && src.chaleur) {
        for (const o of B.objets) {
          if (o.etat !== 'pret') continue;
          // la mèche dépasse du corps : on lit la chaleur dans un rayon un peu plus grand que lui
          const e = src.chaleur(o.x, o.z, 0.8 + o.r);
          o.chaleur = o.chaleur * Math.exp(-dt / 0.4) + e * dt;
          const p = 1 - Math.exp(-e * o.expo * dt * 0.4);
          if (rnd() < p) allumer(o, 'etincelle');
        }
      }
      physique(dt);
      dessiner();
    };

    // ───── la physique des corps : poids, sol, frottement, bascule, piles, chocs ─────
    function physique(dt) {
      const n = Math.max(1, Math.ceil(dt / (1 / 120)));
      const h = dt / n;
      for (let s = 0; s < n; s++) {
        for (const o of B.objets) {
          let sol = 0;
          if (o.support) { const su = parId(o.support); if (su && Math.hypot(su.x - o.x, su.z - o.z) < su.r + o.r * 0.6 && su.incl < 1.1) sol = su.y + su.h * Math.cos(su.incl) * 0.95; else o.support = 0; }
          const enLair = o.y > sol + 0.002 || o.vy > 0.01;
          if (enLair) {
            o.vy -= G * h; o.x += o.vx * h; o.y += o.vy * h; o.z += o.vz * h;
            const dr = Math.exp(-0.3 * h); o.vx *= dr; o.vz *= dr;
            o.incl += o.wi * h;
            if (o.y <= sol) {                     // atterrissage : un rebond mou, le frottement prend le relais
              o.y = sol; if (o.vy < -2.5) { o.vy *= -0.18; o.wi += ra(-1, 1) * 2; } else o.vy = 0;
            }
          } else {
            o.y = sol; o.vy = 0;
            const sp = Math.hypot(o.vx, o.vz);
            if (sp > 0) { const fr = Math.max(0, sp - 6 * h) / sp; o.vx *= fr; o.vz *= fr; o.x += o.vx * h; o.z += o.vz * h; }
            // bascule : au-delà de l'angle critique, la pièce tombe ; en deçà, elle se redresse
            const crit = Math.atan2(o.r, o.h * 0.5);
            if (o.incl > crit) o.wi += G / Math.max(0.1, o.h) * Math.sin(o.incl) * h * 1.2;
            else o.wi -= G / Math.max(0.1, o.h) * o.incl * h * 3;
            o.wi *= Math.exp(-4 * h);
            o.incl += o.wi * h;
          }
          if (o.incl < 0) { o.incl = -o.incl; o.azim += Math.PI; o.wi = -o.wi * 0.3; }
          if (o.incl > Math.PI / 2) { o.incl = Math.PI / 2; o.wi = -o.wi * 0.2; }
          if (o.x < lim.x[0] - 8) { o.x = lim.x[0] - 8; o.vx = 0; } if (o.x > lim.x[1] + 8) { o.x = lim.x[1] + 8; o.vx = 0; }
          if (o.z < lim.z[0] - 6) { o.z = lim.z[0] - 6; o.vz = 0; } if (o.z > lim.z[1] + 10) { o.z = lim.z[1] + 10; o.vz = 0; }
        }
        // chocs : deux objets au même niveau ne se chevauchent pas (disques)
        const L = B.objets;
        for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
          const a = L[i], b = L[j];
          if (a.support === b.id || b.support === a.id || Math.abs(a.y - b.y) > Math.max(a.h, b.h) * 0.8) continue;
          const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = (a.r + b.r) * 0.92;
          if (d < m && d > 1e-5) {
            const p = (m - d) * 0.5, ux = dx / d, uz = dz / d, wa = b.masse / (a.masse + b.masse), wb = 1 - wa;
            a.x -= ux * p * wa * 2; a.z -= uz * p * wa * 2; b.x += ux * p * wb * 2; b.z += uz * p * wb * 2;
            const rv = (b.vx - a.vx) * ux + (b.vz - a.vz) * uz;
            if (rv < 0) { const imp = -rv * 0.6; a.vx -= ux * imp * wa; a.vz -= uz * imp * wa; b.vx += ux * imp * wb; b.vz += uz * imp * wb; }
          }
        }
      }
    }

    // ───── gestes ─────
    const doigts = new Map();
    let geste = null;
    const rect = () => hote.getBoundingClientRect();
    const local = (e) => { const r = rect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    // tous les points d'un tracé rapide (évènements groupés du navigateur) ; sans eux, le seul évènement reçu
    const echantillons = (e) => { let l = null; try { l = e.getCoalescedEvents ? e.getCoalescedEvents() : null; } catch (x) { l = null; } return l && l.length ? l : [e]; };
    // les points que le navigateur prévoit : pour l'aperçu d'un tracé en cours seulement, jamais pour un geste définitif
    const predits = (e) => { let l = null; try { l = e.getPredictedEvents ? e.getPredictedEvents() : null; } catch (x) { l = null; } return l && l.length ? l.slice(0, 3).map(local) : null; };
    // l'objet sous le doigt : distance au segment base-sommet projeté
    function sous(p, rayonMin) {
      let best = null, bd = 1e9;
      for (const o of B.objets) {
        const b = opt.projeter(o.x, o.y, o.z), a = axe(o), t = opt.projeter(o.x + a[0] * o.h, o.y + a[1] * o.h, o.z + a[2] * o.h);
        const vx = t.x - b.x, vy = t.y - b.y, L2 = vx * vx + vy * vy || 1, u = clamp(((p.x - b.x) * vx + (p.y - b.y) * vy) / L2, 0, 1);
        const d = Math.hypot(p.x - b.x - vx * u, p.y - b.y - vy * u) - Math.max(rayonMin || 16, o.r * b.k);
        const dd = d - (100 - o.z) * 0.01;            // à égalité, le plus proche de l'œil
        if (d < 0 && dd < bd) { bd = dd; best = o; }
      }
      return best;
    }
    function poignee() {            // la poignée d'inclinaison au-dessus d'un objet seul choisi
      if (B.sel.size !== 1) return null;
      const o = parId([...B.sel][0]); if (!o) return null;
      const a = axe(o), t = opt.projeter(o.x + a[0] * o.h, o.y + a[1] * o.h, o.z + a[2] * o.h);
      return { o, x: t.x, y: t.y - 34 };
    }
    hote.addEventListener('wheel', (e) => { // souris : la molette approche ; avec Maj, elle tourne ce qui est choisi (comme deux doigts)
      if (!B.actif) return; e.preventDefault();
      const d = e.deltaY || e.deltaX; // avec Maj, le navigateur peut donner le mouvement à l'horizontale
      if (e.shiftKey && B.sel.size) { if (d) B.pivoter(d > 0 ? -7.5 : 7.5); }
      else if (opt.surPince) opt.surPince(Math.exp(-d * 0.0012), local(e).x);
    }, { passive: false });
    hote.addEventListener('pointerdown', (e) => {
      if (!B.actif) return;
      const p = local(e); doigts.set(e.pointerId, p);
      try { hote.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
      if (doigts.size === 2) { const [a, b] = [...doigts.values()]; geste = { type: 'deux', a0: Math.atan2(b.y - a.y, b.x - a.x), d0: Math.hypot(b.x - a.x, b.y - a.y), memo: false, ang: 0 }; return; }
      if (doigts.size > 2) return;
      const s = versSolP(p), ob = sous(p), ou = B.outilCour;
      const po = poignee();
      if (po && Math.hypot(p.x - po.x, p.y - po.y) < 26) { geste = { type: 'incliner', o: po.o, p0: p }; memoriser(); return; }
      if (ou === 'poser') { geste = { type: 'poser', p0: p, s }; return; }
      if (ou === 'briquet') { geste = { type: 'briquet', chemin: [p] }; brule(p); return; }
      if (ou === 'meche') { geste = { type: 'meche', de: ob, chemin: s ? [[s.x, s.z]] : [], ecran: [p] }; return; }
      if (ou === 'forme') { geste = { type: 'forme', a: s, b: s, pts: s ? [s] : [], ecran: [p] }; return; }
      if (ou === 'ordre') { if (ob) { const i = B.ordre.indexOf(ob.id); memoriser(); if (i >= 0) B.ordre.splice(i, 1); else B.ordre.push(ob.id); notifier('ordre'); } geste = null; return; }
      // choisir : sur un objet → déplacer (sa sélection) ; dans le vide → lasso
      if (ob) {
        const dejaSeul = B.sel.size === 1 && B.sel.has(ob.id);
        if (!B.sel.has(ob.id)) B.selection(e.shiftKey ? [...B.sel, ob.id] : [ob.id]);
        else if (e.shiftKey) { B.sel.delete(ob.id); B.selection([...B.sel]); }
        geste = { type: 'deplacer', p0: p, s0: s, bouge: false, depart: choisis().map((o) => ({ o, x: o.x, z: o.z })), tasCycle: ob, dejaSeul };
      } else geste = { type: 'lasso', chemin: [p] };
    });
    // le point du sol sous le doigt ; au-delà de la limite du fond, ramené le long du rayon de l'œil (x/z constant) :
    // un tracé qui frôle l'horizon reste à l'écran au lieu de partir sur les côtés (tracé libre en portrait)
    function versSolP(p) {
      const s = opt.versSol(p.x, p.y); if (!s) return null;
      if (s.z > lim.z[1]) { const k = lim.z[1] / s.z; return { x: s.x * k, z: lim.z[1] }; }
      return s;
    }
    hote.addEventListener('pointermove', (e) => {
      if (!B.actif || !doigts.has(e.pointerId)) return;
      const p = local(e); doigts.set(e.pointerId, p);
      if (!geste) return;
      if (geste.type === 'deux' && doigts.size >= 2) {
        const [a, b] = [...doigts.values()], an = Math.atan2(b.y - a.y, b.x - a.x), d = Math.hypot(b.x - a.x, b.y - a.y);
        let da = an - geste.a0; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU;
        if (B.sel.size) { if (!geste.memo) { memoriser(); geste.memo = true; } B.pivoter(-(da - geste.ang) * 180 / Math.PI, false); geste.ang = da; }
        else if (opt.surPince) opt.surPince(d / geste.d0, (a.x + b.x) / 2);
        geste.d0 = B.sel.size ? geste.d0 : d;
        return;
      }
      const s = versSolP(p);
      if (geste.type === 'deplacer' && s && geste.s0) {
        if (!geste.bouge && Math.hypot(p.x - geste.p0.x, p.y - geste.p0.y) > 6) { geste.bouge = true; memoriser(); }
        if (geste.bouge) for (const d of geste.depart) { const q = dansLimites(d.x + s.x - geste.s0.x, d.z + s.z - geste.s0.z); d.o.x = q.x; d.o.z = q.z; if (d.o.support && !B.sel.has(d.o.support)) { d.o.support = 0; d.o.y = 0; } }
        if (geste.bouge) notifier('deplacer');
      } else if (geste.type === 'incliner') {
        const o = geste.o, b = opt.projeter(o.x, o.y, o.z), dx = p.x - b.x, dy = b.y - p.y;
        const ang = Math.atan2(Math.abs(dx), Math.max(1, dy)); o.incl = clamp(ang, 0, Math.PI / 2);
        o.azim = dx >= 0 ? 0 : Math.PI; notifier('incliner');
      } else if (geste.type === 'lasso' || geste.type === 'briquet' || geste.type === 'meche' || geste.type === 'forme') {
        // les tracés gardent chaque point reçu (évènements groupés), dans l'ordre ; l'aperçu prédit ne sert qu'au dessin
        for (const q of echantillons(e)) {
          const pq = q === e ? p : local(q);
          if (geste.type === 'lasso' || geste.type === 'briquet') { geste.chemin.push(pq); if (geste.type === 'briquet') brule(pq); }
          else {
            const sq = q === e ? s : versSolP(pq); if (!sq) continue;
            if (geste.type === 'meche') { const l = geste.chemin[geste.chemin.length - 1]; if (!l || Math.hypot(sq.x - l[0], sq.z - l[1]) > 0.25) { geste.chemin.push([sq.x, sq.z]); geste.ecran.push(pq); } }
            else { geste.b = sq; const l = geste.pts[geste.pts.length - 1]; if (!l || Math.hypot(sq.x - l.x, sq.z - l.z) > 0.3) geste.pts.push(sq); geste.ecran.push(pq); if (!geste.a) geste.a = sq; }
          }
        }
        geste.predit = geste.type === 'forme' ? null : predits(e);
      }
    });
    const lever = (e) => {
      if (!doigts.has(e.pointerId)) return;
      const p = local(e); doigts.delete(e.pointerId);
      if (!geste) return;
      const g = geste;
      if (g.type === 'deux') { if (doigts.size === 0) geste = null; return; }
      geste = null;
      if (g.type === 'poser') { const s = versSolP(p); if (s && B.aPoser) { const o = B.poser(B.aPoser, s.x, s.z, { lacet: 0 }); B.selection([o.id]); } }
      else if (g.type === 'deplacer') {
        if (!g.bouge && g.tasCycle) {      // toucher deux fois un tas : on passe à l'objet suivant du tas
          const voisins = B.objets.filter((o) => Math.hypot(o.x - g.tasCycle.x, o.z - g.tasCycle.z) < g.tasCycle.r * 1.5).sort((a, b) => a.y - b.y);
          if (voisins.length > 1 && B.sel.size === 1 && g.dejaSeul) { const i = voisins.indexOf(g.tasCycle); B.selection([voisins[(i + 1) % voisins.length].id]); }
        }
        if (g.bouge) { autoSauver(); notifier('deplace'); }
      } else if (g.type === 'incliner') { autoSauver(); }
      else if (g.type === 'lasso') {
        if (g.chemin.length < 4) { B.rien(); return; }
        const ids = B.objets.filter((o) => { const b = opt.projeter(o.x, o.y + o.h * 0.4, o.z); return dansPolygone(b, g.chemin); }).map((o) => o.id);
        B.selection(e.shiftKey ? [...B.sel, ...ids] : ids);
      } else if (g.type === 'meche') {
        const vers = sous(p, 22);
        if (vers && g.chemin.length >= 1) { const pts = g.chemin.slice(); pts.push([vers.x, vers.z]); if (g.de) pts[0] = [g.de.x, g.de.z]; B.relier(g.de ? g.de.id : 0, vers.id, { points: simplifier(pts, 0.15) }); }
      } else if (g.type === 'forme') {
        if (g.a && g.b) B.disposer(B.forme, { a: g.a, b: g.b, points: g.pts, donnees: B.aPoser });
      }
    };
    hote.addEventListener('pointerup', lever); hote.addEventListener('pointercancel', lever);
    // le briquet : ce qu'il touche prend feu (objets, bouts de mèche)
    function brule(p) {
      const o = sous(p, 20); if (o) allumer(o, 'briquet');
      for (const m of B.meches) {
        if (m.etat !== 'eteinte' || m.de) continue;
        const q = opt.projeter(m.points[0][0], 0, m.points[0][1]); if (Math.hypot(q.x - p.x, q.y - p.y) < 24) allumerMeche(m);
      }
    }
    function dansPolygone(pt, poly) {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (((a.y > pt.y) !== (b.y > pt.y)) && (pt.x < (b.x - a.x) * (pt.y - a.y) / (b.y - a.y) + a.x)) c = !c; }
      return c;
    }
    // simplification récursive d'un tracé de points [x, z] (on garde le point le plus éloigné de la corde)
    function simplifier(pts, eps) {
      if (pts.length < 3) return pts;
      const [a, b] = [pts[0], pts[pts.length - 1]]; let dm = 0, im = 0;
      for (let i = 1; i < pts.length - 1; i++) { const d = distSeg(pts[i], a, b); if (d > dm) { dm = d; im = i; } }
      if (dm > eps) return simplifier(pts.slice(0, im + 1), eps).slice(0, -1).concat(simplifier(pts.slice(im), eps));
      return [a, b];
    }
    function distSeg(p, a, b) { const vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1, u = clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / L2, 0, 1); return Math.hypot(p[0] - a[0] - vx * u, p[1] - a[1] - vz * u); }

    // ───── le calque : sélection, poignée, lasso, mèches, ordre, guides ─────
    let dpr = 1;
    function dessiner() {
      const r = rect(); dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (calque.width !== w || calque.height !== h) { calque.width = w; calque.height = h; }
      const c = cx2; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, r.width, r.height);
      if (!B.actif) return;
      c.lineCap = 'round'; c.lineJoin = 'round';
      // mèches : un cordon sombre bordé de clair ; la partie qui brûle, une étincelle
      for (const m of B.meches) {
        const P = m.points.map((q) => opt.projeter(q[0], 0.02, q[1]));
        c.beginPath(); P.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)));
        c.strokeStyle = m.etat === 'finie' ? 'rgba(40,36,32,.55)' : 'rgba(255,235,200,.35)'; c.lineWidth = 3.2; c.stroke();
        c.strokeStyle = m.etat === 'finie' ? 'rgba(20,18,16,.8)' : 'rgba(70,52,34,.95)'; c.lineWidth = 1.6; c.stroke();
        if (m.etat === 'brule') {
          const q = pointMeche(m, m.avance), s = opt.projeter(q.x, 0.05, q.z);
          const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, 12); g.addColorStop(0, 'rgba(255,240,190,1)'); g.addColorStop(0.3, 'rgba(255,150,60,.7)'); g.addColorStop(1, 'rgba(255,90,20,0)');
          c.fillStyle = g; c.beginPath(); c.arc(s.x, s.y, 12, 0, TAU); c.fill();
        }
        if (!m.de && m.etat === 'eteinte') { const s = P[0]; c.fillStyle = 'rgba(255,210,150,.85)'; c.beginPath(); c.arc(s.x, s.y, 3.5, 0, TAU); c.fill(); }
      }
      // sélection : une ellipse au pied, et la poignée d'inclinaison
      for (const o of B.objets) {
        if (!B.sel.has(o.id)) continue;
        const b = opt.projeter(o.x, o.y, o.z), rx = Math.max(10, o.r * b.k * 1.5);
        c.strokeStyle = 'rgba(255,210,140,.9)'; c.lineWidth = 1.6; c.setLineDash([4, 3]);
        c.beginPath(); c.ellipse(b.x, b.y, rx, rx * 0.38, 0, 0, TAU); c.stroke(); c.setLineDash([]);
      }
      const po = poignee();
      if (po) {
        const b = opt.projeter(po.o.x, po.o.y, po.o.z), a = axe(po.o), t = opt.projeter(po.o.x + a[0] * po.o.h, po.o.y + a[1] * po.o.h, po.o.z + a[2] * po.o.h);
        c.strokeStyle = 'rgba(255,210,140,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(po.x, po.y); c.stroke();
        c.fillStyle = 'rgba(20,16,12,.75)'; c.strokeStyle = 'rgba(255,210,140,.95)'; c.lineWidth = 1.6;
        c.beginPath(); c.arc(po.x, po.y, 11, 0, TAU); c.fill(); c.stroke();
        c.beginPath(); c.moveTo(po.x - 5, po.y + 3); c.lineTo(po.x, po.y - 4); c.lineTo(po.x + 5, po.y + 3); c.stroke();
        void b;
      }
      // l'ordre d'allumage : des numéros
      B.ordre.forEach((id, i) => {
        const o = parId(id); if (!o) return;
        const a = axe(o), t = opt.projeter(o.x + a[0] * o.h, o.y + a[1] * o.h, o.z + a[2] * o.h);
        c.fillStyle = 'rgba(255,196,107,.95)'; c.beginPath(); c.arc(t.x, t.y - 16, 9, 0, TAU); c.fill();
        c.fillStyle = '#1a1208'; c.font = '600 11px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), t.x, t.y - 15.5);
      });
      // gestes en cours
      if (geste && (geste.type === 'lasso' || geste.type === 'briquet') && geste.chemin.length > 1) {
        c.beginPath(); geste.chemin.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)));
        if (geste.type === 'lasso') { c.closePath(); c.fillStyle = 'rgba(255,210,140,.08)'; c.fill(); c.strokeStyle = 'rgba(255,210,140,.8)'; c.setLineDash([5, 4]); c.lineWidth = 1.4; c.stroke(); c.setLineDash([]); }
        else { c.strokeStyle = 'rgba(255,150,60,.55)'; c.lineWidth = 6; c.stroke(); c.strokeStyle = 'rgba(255,230,170,.8)'; c.lineWidth = 1.5; c.stroke(); }
      }
      if (geste && geste.type === 'meche' && geste.ecran.length > 1) {
        c.beginPath(); geste.ecran.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.strokeStyle = 'rgba(255,220,170,.8)'; c.lineWidth = 2; c.setLineDash([6, 4]); c.stroke(); c.setLineDash([]);
      }
      // le prolongement prévu par le navigateur : un aperçu du tracé en cours, rien d'autre (jamais enregistré)
      if (geste && geste.predit && (geste.type === 'lasso' || geste.type === 'briquet' || geste.type === 'meche')) {
        const der = geste.type === 'meche' ? geste.ecran[geste.ecran.length - 1] : geste.chemin[geste.chemin.length - 1];
        if (der) { c.beginPath(); c.moveTo(der.x, der.y); for (const q of geste.predit) c.lineTo(q.x, q.y); c.strokeStyle = 'rgba(255,220,170,.4)'; c.lineWidth = geste.type === 'briquet' ? 3 : 1.4; c.stroke(); }
      }
      if (geste && geste.type === 'forme' && geste.a && geste.b) {
        const n = Math.max(2, Math.min(60, Math.round(longueurForme(B.forme, { a: geste.a, b: geste.b, points: geste.pts }) / B.espacement) + 1));
        const sel = choisis().length, pts = pointsForme(B.forme, { a: geste.a, b: geste.b, points: geste.pts }, sel || n);
        c.fillStyle = 'rgba(255,210,140,.85)';
        for (const q of pts) { const s = opt.projeter(q.x, 0, q.z); c.beginPath(); c.ellipse(s.x, s.y, 5, 2.2, 0, 0, TAU); c.fill(); }
      }
    }
    function pointMeche(m, d) {
      const pts = m.points.map((q) => ({ x: q[0], z: q[1] })); return surChemin(pts, d);
    }
    B.pointMeche = pointMeche;

    B.outil = function (nom, o) { B.outilCour = nom; B.optOutil = o || {}; if (o && o.donnees) B.aPoser = o.donnees; if (o && o.forme) B.forme = o.forme; geste = null; dessiner(); };
    B.activer = function (on) { B.actif = !!on; calque.style.display = on ? '' : 'none'; if (!on) { geste = null; doigts.clear(); } };
    B.dessiner = dessiner;
    B.detruire = () => { calque.remove(); };
    B.memoriser = memoriser;
    B.parId = parId;
    return B;
  }
  window.BAC_A_SABLE = { creer, version: 1 };
})();
