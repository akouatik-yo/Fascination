/* Le Temps des rouages — moteur : pur calcul (ni DOM ni WebGL), testable dans Node.
   Tous les rapports sont des fractions entières exactes. Aucune allocation dans pas(). Format : CONTRAT.md, « Ajouts (A) ». */
'use strict';
var RO = typeof RO !== 'undefined' ? RO : (typeof globalThis !== 'undefined' && globalThis.RO) || {};
if (typeof globalThis !== 'undefined') globalThis.RO = RO;
if (typeof module !== 'undefined') module.exports = RO;
(function () {
  const TAU = 2 * Math.PI;
  const pgcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; };
  const mod = (a, m) => { const r = a % m; return r < 0 ? r + m : r; };
  /* (n·num) mod m sans dépasser 2^53 (n, num, m entiers) */
  const mulmod = (n, num, m) => { const p = n * num; if (Math.abs(p) < 9e15) return mod(p, m);
    if (typeof BigInt === 'function') return mod(Number(BigInt(n) * BigInt(num) % BigInt(m)), m); return mod((n % m) * num, m); };
  const copie = (o) => JSON.parse(JSON.stringify(o));
  const JOUR0 = Date.UTC(2000, 0, 1) / 1000; // époque de l'horloge : 1er janvier 2000, 0 h (un samedi)
  const L0 = 993.6; // longueur (mm) du balancier qui bat la seconde

  /* échappement à ancre : position de la roue (en demi-dents) au temps x (en battements) : chute, petit rebond, recul */
  const RECUL = 0.13;
  const roueEch = (x) => { const v = x + 0.2, k = Math.floor(v), w = v - k; let d;
    if (w < 0.08) { const e = w / 0.08; d = e * e; }
    else { d = 1; if (w < 0.16) d -= 0.06 * Math.sin(Math.PI * (w - 0.08) / 0.08); const s = Math.sin(Math.PI * (w - 0.08) / 0.92); d -= RECUL * s * s; }
    return k - 1 + d; };

  /* géométrie d'un engrènement : axes parallèles à z, ou autre (`axe`, pour le planétaire horizontal et ses renvois coniques) */
  const scal = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const vect = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const axeDe = (a) => a.axe || [0, 0, 1];
  const centre = (a, p) => { if (!a.axe) return [a.p[0], a.p[1], p.z || 0]; const n = a.axe, z = p.z || 0; return [a.p[0] + n[0] * z, a.p[1] + n[1] * z, (a.z || 0) + n[2] * z]; };
  const dansPlan = (d, n) => { const k = scal(d, n); return [d[0] - k * n[0], d[1] - k * n[1], d[2] - k * n[2]]; };
  /* angle (convention du repère de la pièce) d'une direction du plan de la roue : 0 = e0 (haut, ou l'arrière pour un axe vertical) */
  const angleDans = (d, n) => { const e0 = Math.abs(n[1]) > 0.5 ? [0, 0, -1] : [0, 1, 0]; const e1 = vect(n, e0); return Math.atan2(scal(d, e1), scal(d, e0)); };
  function engrenement(A, a, B, b) {
    const na = axeDe(A), nb = axeDe(B), Ca = centre(A, a), Cb = centre(B, b), D = [Cb[0] - Ca[0], Cb[1] - Ca[1], Cb[2] - Ca[2]];
    const para = Math.abs(scal(na, nb)) > 0.99, interne = a.type === 'interieure' || b.type === 'interieure';
    let u = dansPlan(D, na), v = dansPlan([-D[0], -D[1], -D[2]], nb), sens, d = Math.hypot(u[0], u[1], u[2]);
    if (para) { sens = (interne ? 1 : -1) * Math.sign(scal(na, nb));
      if (interne) { if (a.type === 'interieure') v = u.slice(); else u = v.slice(); } }
    else { const lu = Math.hypot(u[0], u[1], u[2]) || 1, ra = (a.module || 1) * a.dents / 2, P = [Ca[0] + u[0] / lu * ra, Ca[1] + u[1] / lu * ra, Ca[2] + u[2] / lu * ra];
      sens = Math.sign(scal(vect(na, [P[0] - Ca[0], P[1] - Ca[1], P[2] - Ca[2]]), vect(nb, [P[0] - Cb[0], P[1] - Cb[1], P[2] - Cb[2]]))) || 1; }
    return { para, interne, d, sens, ba: angleDans(u, na), bb: angleDans(v, nb) };
  }

  function creer(mecanisme) {
    const origine = copie(mecanisme);
    let M = copie(mecanisme);
    const m = { vitesse: 1, surEvenement: null, etat: { marche: true, bloque: [], casse: false, libre: [], arretes: [], nonEngrenes: [], amplitude: 1 } };
    const dire = (nom, a, b) => { if (m.surEvenement) m.surEvenement(nom, a, b); };

    /* ---- graphe (reconstruit à chaque modification) ---- */
    let arbres, pieces, idxA, idxP, N, NP;
    let src, num, den, acc, base, genre, parent, rapport, T, calage, ordre;
    let sources = []; // { genre:'regle'|'saut'|'coup'|'libre', n, f }
    let cames = [], diffs = [], sauts = [], poids = [], cliquets = [], sonnerie = null, ech = null;
    const temps = { x: 0, visuel: 0 };         // x : temps d'horloge en battements depuis l'époque
    const cal = { q: 0, prog: 0 };             // calendrier perpétuel : quantième (0..30) et cran du programme (depuis 2000)
    const son = { restants: 0, fait: 0, phase: 0, quarts: 0, total: 0 };
    const remontage = { t: 0 };
    let sautQ = null, chutes = {}, bat = 1;                 // durée nominale d'un battement (s)

    const P = (id) => { const i = idxP.get(id); return i === undefined ? null : pieces[i]; };

    function resoudre(garder) {
      const vieux = garder ? { T, idxA, calage, idxP, src, num, den, base, sources } : null;
      bat = M.battement || 1;
      arbres = M.arbres; pieces = M.pieces; N = arbres.length; NP = pieces.length;
      idxA = new Map(arbres.map((a, i) => [a.id, i])); idxP = new Map(pieces.map((p, i) => [p.id, i]));
      src = new Int16Array(N).fill(-1); num = new Array(N).fill(0); den = new Array(N).fill(1);
      acc = new Float64Array(N); base = new Float64Array(N); genre = new Int8Array(N).fill(0); // 0 immobile, 1 source, 2 came, 3 différentiel, 4 dérivé, 5 oscillant
      parent = new Int16Array(N).fill(-1); rapport = new Float64Array(N); T = new Float64Array(N); calage = new Float64Array(NP);
      ordre = [];
      const ancS = vieux ? vieux.sources : null;
      sources = [{ cle: 'regle', genre: 'regle', n: ancS ? ancS[0].n : 0, f: ancS ? ancS[0].f : 0, actif: false }]; // la roue d'échappement reste où elle en était
      cames = []; diffs = []; sauts = []; poids = []; cliquets = []; sonnerie = null; ech = null; sautQ = null;
      const liaisons = M.liaisons || [];
      const ap = (id) => { const p = P(id); return p ? idxA.get(p.arbre) : undefined; };
      const et = m.etat; et.bloque = []; et.casse = false; et.libre = []; et.arretes = []; et.nonEngrenes = [];

      /* engrènements : arêtes entre arbres */
      const adj = Array.from({ length: N }, () => []), mailles = Array.from({ length: NP }, () => []);
      const bloques = [];
      for (const l of liaisons) {
        if (l.type !== 'engrene') continue;
        const a = P(l.a), b = P(l.b); if (!a || !b) continue;
        const i = idxA.get(a.arbre), j = idxA.get(b.arbre);
        const g = engrenement(arbres[i], a, arbres[j], b), interne = g.interne;
        if (g.para && !l.sansEntraxe) {
          const mo = a.module || b.module, voulu = interne ? mo * Math.abs(a.dents - b.dents) / 2 : mo * (a.dents + b.dents) / 2;
          if (g.d > voulu + 0.9 * mo) { et.nonEngrenes.push([a.id, b.id]); continue; }           // trop loin : ne se touchent pas
          if (g.d < voulu - 0.35 * mo || Math.abs((a.module || mo) - (b.module || mo)) > 0.02 * mo) { bloques.push([i, a.id, b.id]); } // trop près ou pas le même pas : ça coince
        }
        adj[i].push({ j, n: g.sens * a.dents, d: b.dents, a: a.id, b: b.id });
        adj[j].push({ j: i, n: g.sens * b.dents, d: a.dents, a: b.id, b: a.id });
        const ia = idxP.get(a.id), ib = idxP.get(b.id);
        mailles[ia].push({ p: ib, sens: g.sens, ba: g.ba, bb: g.bb }); mailles[ib].push({ p: ia, sens: g.sens, ba: g.bb, bb: g.ba });
      }
      /* composantes reliées par les dents */
      const comp = new Int16Array(N).fill(-1); let nc = 0;
      for (let i = 0; i < N; i++) { if (comp[i] >= 0) continue; const pile = [i]; comp[i] = nc;
        while (pile.length) { const k = pile.pop(); for (const e of adj[k]) if (comp[e.j] < 0) { comp[e.j] = nc; pile.push(e.j); } } nc++; }
      const compBloquee = new Uint8Array(nc);
      for (const [i, a, b] of bloques) { compBloquee[comp[i]] = 1; et.bloque.push(a, b); }

      const poser = (i, s, n, d) => { const g = pgcd(n, d); n /= g; d /= g; if (d < 0) { d = -d; n = -n; } src[i] = s; num[i] = n; den[i] = d; genre[i] = 1; };
      const file = [];
      const chemin = new Map();
      const propager = () => {
        while (file.length) {
          const i = file.shift(); ordre.push(i);
          for (const e of adj[i]) {
            const j = e.j;
            let n2 = 0, d2 = 1;
            if (genre[i] === 1) { n2 = num[i] * e.n; d2 = den[i] * e.d; const g = pgcd(n2, d2); n2 /= g; d2 /= g; if (d2 < 0) { d2 = -d2; n2 = -n2; } }
            if (genre[j] === 0) {
              chemin.set(j, { de: i, a: e.a, b: e.b });
              if (genre[i] === 1) poser(j, src[i], n2, d2); else { genre[j] = 4; parent[j] = i; rapport[j] = e.n / e.d; }
              file.push(j);
            } else if (genre[i] === 1 && genre[j] === 1 && (src[j] !== src[i] || num[j] !== n2 || den[j] !== d2)) {
              /* boucle incompatible : on nomme les pièces des deux chemins */
              if (!compBloquee[comp[i]]) { compBloquee[comp[i]] = 1; const noms = new Set([e.a, e.b]);
                for (const depart of [i, j]) { let k = depart, garde = 0; while (chemin.has(k) && garde++ < N) { const c = chemin.get(k); noms.add(c.a); noms.add(c.b); k = c.de; } }
                for (const x of noms) if (!et.bloque.includes(x)) et.bloque.push(x); }
            }
          }
        }
      };

      /* 1. la force : quels tambours ? */
      for (const l of liaisons) if (l.type === 'poids' && P(l.tambour)) poids.push(Object.assign({ ar: ap(l.tambour), parTour: TAU * l.r / (l.brins || 1) }, l));
      const moteurs = new Set(poids.map((w) => comp[w.ar]));

      /* 2. le régulateur : roue d'échappement + ancre + balancier présents */
      for (const l of liaisons) {
        if (l.type !== 'echappement') continue;
        const r = P(l.roue), b = P(l.balancier), an = P(l.ancre);
        if (!b) continue;
        const ib = idxA.get(b.arbre); genre[ib] = 5;
        ech = { bal: ib, L: (b.forme && b.forme.L) || L0 * bat * bat, amp: (l.amplitude || 2.4) / 360, roue: -1 };
        if (r && an) { const ir = idxA.get(r.arbre); ech.roue = ir;
          if (moteurs.has(comp[ir]) && !compBloquee[comp[ir]]) { poser(ir, 0, (l.sens || -1), 2 * r.dents); sources[0].actif = true; file.push(ir); propager(); } }
      }
      /* 3. sauts : chaque arbre sauteur est une source qui avance par crans */
      for (const l of liaisons) {
        if (l.type !== 'saut') continue;
        const j = idxA.get(l.vers), d = idxA.get(l.de); if (j === undefined || d === undefined) continue;
        const anc = ancS && ancS.find((s) => s.cle === 'saut:' + l.vers);
        const s = sources.length; sources.push({ cle: 'saut:' + l.vers, genre: 'saut', n: anc ? anc.n : 0, f: 0, vu: anc ? anc.vu : 0, actif: true });
        poser(j, s, l.sens || -1, l.sur);
        sauts.push(Object.assign({ j, d, s, compte: null }, l)); file.push(j);
      }
      propager();
      /* 4. sonnerie : l'arbre des chevilles avance coup par coup, s'il a son poids */
      for (const l of liaisons) {
        if (l.type !== 'sonnerie') continue;
        const j = idxA.get(l.chevilles); if (j === undefined) continue;
        sonnerie = Object.assign({ j, s: -1, volantPresent: !l.volant || !!P(l.volant) }, l);
        if (genre[j] === 0 && moteurs.has(comp[j]) && !compBloquee[comp[j]]) {
          const anc = ancS && ancS.find((s) => s.cle === 'coup');
          const s = sources.length; sources.push({ cle: 'coup', genre: 'coup', n: anc ? anc.n : 0, f: anc ? anc.f : 0, actif: true });
          poser(j, s, l.sens || -1, l.nChevilles || 8); sonnerie.s = s; file.push(j); propager(); }
      }
      /* 5. poids non retenus : l'aval du tambour dévale */
      for (const w of poids) {
        const i = w.ar; if (compBloquee[comp[i]]) continue;
        if (genre[i] === 0) { const anc = ancS && ancS.find((s) => s.cle === 'libre:' + w.tambour);
          const s = sources.length; sources.push({ cle: 'libre:' + w.tambour, genre: 'libre', n: anc ? anc.n : 0, f: anc ? anc.f : 0, v: anc ? anc.v : 0, actif: true, depart: anc ? anc.depart : (chutes[w.tambour] || 0) / w.parTour, max: w.course / w.parTour });
          poser(i, s, w.sens || 1, 1); file.push(i); propager();
          for (let k = 0; k < N; k++) if (comp[k] === comp[i] && src[k] === s) et.libre.push(arbres[k].id); }
      }
      /* 6. cames, différentiels */
      for (const l of liaisons) {
        if (l.type !== 'came') continue;
        const c = P(l.came), lv = P(l.levier); if (!c || !lv) continue;
        const i = idxA.get(lv.arbre), ic = idxA.get(c.arbre); genre[i] = 2;
        cames.push({ i, ic, r: c.forme.contour, r0: l.r0, dir: l.dir / TAU, gain: (l.sens || 1) / (TAU * l.L) }); file.push(i);
      }
      propager();
      for (const l of liaisons) {
        if (l.type !== 'differentiel') continue;
        const a = idxA.get(l.a), b = idxA.get(l.b), c = idxA.get(l.sortie);
        if (a === undefined || b === undefined || c === undefined || (l.satellite && !P(l.satellite))) continue;
        genre[c] = 3; diffs.push({ a, b, c, sat: l.satellite ? idxP.get(l.satellite) : -1 }); file.push(c); propager();
      }
      /* 7. ce qui n'est entraîné par rien */
      for (let i = 0; i < N; i++) if (genre[i] === 0 && adj[i].length) et.arretes.push(arbres[i].id);
      for (let i = 0; i < N; i++) if (compBloquee[comp[i]] && genre[i] !== 5) { genre[i] = 0; src[i] = -1; }

      for (const l of liaisons) if (l.type === 'cliquet' && P(l.roue) && P(l.cliquet)) cliquets.push({ c: idxP.get(l.cliquet), dents: P(l.roue).dents });

      /* continuité : un arbre dont le rapport n'a pas changé garde sa base ; sinon il repart d'où il est */
      for (let i = 0; i < N; i++) {
        const v = vieux ? vieux.idxA.get(arbres[i].id) : undefined;
        base[i] = arbres[i].cale || 0;
        if (genre[i] === 1) acc[i] = mulmod(sources[src[i]].n, num[i], 2 * den[i]);
        if (v !== undefined) {
          const vs = vieux.src[v];
          if (genre[i] === 1 && vs >= 0 && vieux.sources[vs].cle === sources[src[i]].cle && vieux.num[v] === num[i] && vieux.den[v] === den[i]) base[i] = vieux.base[v];
          else if (genre[i] === 1) { const s = sources[src[i]]; base[i] = vieux.T[v] - (acc[i] + (s.genre === 'saut' ? s.vu - s.n : s.f) * num[i]) / den[i]; }
          else if (genre[i] === 0 || genre[i] === 4) base[i] = vieux.T[v];
          T[i] = vieux.T[v];
        } else if (genre[i] === 0) base[i] = arbres[i].cale || 0;
        if (genre[i] === 0) T[i] = base[i];
      }
      actualiser();
      if (vieux) for (const i of ordre) { const v = vieux.idxA.get(arbres[i].id); if (genre[i] === 4 && v !== undefined) { base[i] = vieux.T[v] - rapport[i] * T[parent[i]]; T[i] = vieux.T[v]; } else calculer(i); } // dans l'ordre de la force
      actualiser();

      cal2 = { mailles };
      recaler(vieux);
      compter();
      etatMarche();
    }

    /* calage des dents : une dent tombe toujours dans un creux */
    let cal2 = null;
    function recaler(vieux) {
      const { mailles } = cal2; calage = new Float64Array(NP);
      const vus = new Uint8Array(NP);
      const ancien = (i) => { if (!vieux) return undefined; const v = vieux.idxP.get(pieces[i].id); return v === undefined ? undefined : vieux.calage[v]; };
      const parArbre = Array.from({ length: N }, () => []);
      for (let k = 0; k < NP; k++) { const i = idxA.get(pieces[k].arbre); if (i !== undefined) parArbre[i].push(k); }
      const depart = [];
      for (const i of ordre) for (const k of parArbre[i]) if (mailles[k].length) depart.push(k);
      for (let k = 0; k < NP; k++) depart.push(k);
      for (const k of depart) {
        if (vus[k]) continue; vus[k] = 1; const a0 = ancien(k); calage[k] = a0 !== undefined ? a0 : (pieces[k].phase || 0);
        const file2 = [k];
        while (file2.length) {
          const ia = file2.shift(), a = pieces[ia];
          for (const e of mailles[ia]) {
            if (vus[e.p]) continue; vus[e.p] = 1; file2.push(e.p);
            const b = pieces[e.p];
            const ta = TAU * T[idxA.get(a.arbre)] + calage[ia], tb = TAU * T[idxA.get(b.arbre)];
            const ua = (e.ba - ta) * a.dents / TAU, ub = e.sens > 0 ? ua + 0.5 : 0.5 - ua, bb = e.bb;
            const pas = TAU / b.dents; let c = bb - ub * pas - tb; const a1 = ancien(e.p) !== undefined ? ancien(e.p) : (b.phase || 0);
            c += Math.round((a1 - c) / pas) * pas; calage[e.p] = c;
          }
        }
      }
    }

    /* tours de chaque arbre */
    function calculer(i) {
      const g = genre[i];
      if (g === 1) { const s = sources[src[i]]; const f = s.genre === 'saut' ? s.vu - s.n : s.f; T[i] = base[i] + (acc[i] + f * num[i]) / den[i]; }
      else if (g === 2) { for (let c = 0; c < cames.length; c++) if (cames[c].i === i) T[i] = base[i] + levee(cames[c]); }
      else if (g === 4) T[i] = base[i] + rapport[i] * T[parent[i]];
      else if (g === 3) { for (let c = 0; c < diffs.length; c++) if (diffs[c].c === i) T[i] = (arbres[i].cale || 0) + (T[diffs[c].a] + T[diffs[c].b]) / 2; }
    }
    function actualiser() {
      for (let k = 0; k < ordre.length; k++) calculer(ordre[k]);
      if (ech) T[ech.bal] = ech.amp * m.etat.amplitude * Math.sin(Math.PI * (temps.visuel + 0.1));
    }
    function levee(c) {
      const n = c.r.length; const u = mod(c.dir - T[c.ic], 1) * n; const i = Math.floor(u) % n, f = u - Math.floor(u);
      return (c.r[i] * (1 - f) + c.r[(i + 1) % n] * f - c.r0) * c.gain;
    }

    /* ---- avance des sources ---- */
    function avancer(s, dn) { // dn : avance réelle (en unités de la source)
      const v = s.f + dn, k = Math.floor(v); s.f = v - k; if (!k) return; s.n += k;
      for (let i = 0; i < N; i++) if (genre[i] === 1 && sources[src[i]] === s) acc[i] = mod(acc[i] + mulmod(k, num[i], 2 * den[i]), 2 * den[i]);
    }
    function caler(s, n, f) { s.n = n; s.f = f; for (let i = 0; i < N; i++) if (genre[i] === 1 && sources[src[i]] === s) acc[i] = mulmod(n, num[i], 2 * den[i]); }

    /* tours complets faits par l'arbre i au temps x (pour les sauts et les quarts) */
    const tourne = (i, x, k) => Math.floor((num[i] < 0 ? -1 : 1) * (base[i] + x * num[i] / den[i]) * (k || 1) + 1e-9);
    function compter() { for (const s of sauts) s.compte = genre[s.d] === 1 && src[s.d] === 0 ? tourne(s.d, temps.x) : null; }

    /* ---- calendrier perpétuel ---- */
    function longueurMois(prog) {
      const c = P(sautQ.programme), t = c && c.forme.crans;
      if (!t) return 31;
      const k = mod(prog, 48); let l = t[k % t.length];
      if (k % 48 === 1 && sautQ.siecle) { const annee = 2000 + Math.floor(prog / 12); if (mod(annee, 100) === 0 && mod(annee, 400) !== 0 && P(sautQ.siecle)) l = 28; }
      return l;
    }
    function unCran(s, sens) {
      const S = sources[s.s];
      if (s.regle === 'perpetuel') {
        sautQ = s; const sp = sauts.find((x) => x.vers === s.arbreProgramme), SP = sp ? sources[sp.s] : null;
        if (sens > 0) {
          const L = longueurMois(cal.prog);
          if (cal.q + 1 >= L) { caler(S, S.n + Math.max(1, s.sur - cal.q), 0); cal.q = 0; cal.prog++; if (SP) caler(SP, SP.n + 1, 0); dire('saut', 'mois', cal.prog); }
          else { cal.q++; caler(S, S.n + 1, 0); }
        } else {
          if (cal.q === 0) { cal.prog--; if (SP) caler(SP, SP.n - 1, 0); cal.q = longueurMois(cal.prog) - 1; caler(S, S.n - (s.sur - cal.q), 0); }
          else { cal.q--; caler(S, S.n - 1, 0); }
        }
      } else if (s.regle !== 'programme') caler(S, S.n + sens, 0);
      dire('saut', s.vers, S.n);
    }

    /* ---- sonnerie ---- */
    const marteaux = (x) => (Array.isArray(x) ? x : x ? [x] : []).filter((id) => P(id)); // un ou plusieurs marteaux par timbre
    function lancerSonnerie(quart) {
      if (!sonnerie || sonnerie.s < 0) return;
      const q = quart === 0 ? 4 : quart; let h = 0;
      if (quart === 0) { const ih = idxA.get(sonnerie.heures); if (ih !== undefined) { h = Math.floor(mod(-T[ih], 1) * 12 + 0.02) % 12; if (h === 0) h = 12; } }
      son.q = marteaux(sonnerie.marteauQuarts); son.h = marteaux(sonnerie.marteauHeures);
      son.quarts = son.q.length ? q : 0; son.total = son.quarts + (son.h.length ? h : 0);
      son.restants = son.total; son.fait = 0; son.phase = 0;
    }
    function sonner(dt) {
      if (!sonnerie || sonnerie.s < 0 || son.restants <= 0) return;
      const S = sources[sonnerie.s], cadence = sonnerie.volantPresent ? 1.1 : 6; // sans volant, le rouage s'emballe
      let d = dt * cadence; if (d > 1 - son.phase) d = 1 - son.phase;
      const avant = son.phase; son.phase += d; avancer(S, d);
      if (avant < 0.8 && son.phase >= 0.8) dire('coup', son.fait < son.quarts ? 'quart' : 'heure', son.fait);
      if (son.phase >= 1 - 1e-9) { son.phase = 0; son.fait++; son.restants--; }
    }

    function etatMarche() { const e = m.etat; e.marche = sources[0].actif && e.bloque.length === 0; e.casse = e.bloque.length > 0; }

    m.pas = function (dt) {
      const v = m.vitesse, et = m.etat;
      const T1 = ech ? bat * Math.sqrt(ech.L / (L0 * bat * bat)) : bat; // durée d'un battement, en secondes
      temps.visuel += (Math.abs(v) <= 5 ? dt * v : dt) / T1;
      et.amplitude += ((sources[0].actif ? 1 : 0) - et.amplitude) * Math.min(1, dt / (sources[0].actif ? 2 : 25));
      const R = sources[0];
      if (R.actif) {
        const x0 = temps.x; temps.x += dt * v / T1;
        const pos = Math.abs(v) <= 5 ? roueEch(temps.x) : temps.x, k = Math.floor(pos);
        if (Math.abs(v) <= 5 && Math.floor(temps.x + 0.2) !== Math.floor(x0 + 0.2)) dire('tic', Math.floor(temps.x + 0.2) & 1);
        if (Math.abs(k - R.n) > 1e6) caler(R, k, pos - k); else { avancer(R, k - (R.n + R.f)); R.f = pos - k; }
        if (sonnerie && sonnerie.s >= 0) { // à chaque quart de tour de l'arbre des minutes
          const im = idxA.get(sonnerie.minute);
          if (im !== undefined && genre[im] === 1 && src[im] === 0) {
            const q0 = tourne(im, x0, 4), q1 = tourne(im, temps.x, 4);
            if (q1 === q0 + 1 && Math.abs(v) <= 60) { actualiser(); lancerSonnerie(mod(q1, 4)); }
          }
        }
        for (let a = 0; a < sauts.length; a++) { const s = sauts[a]; if (s.compte === null) continue;
          const c = tourne(s.d, temps.x); let garde = 0;
          while (s.compte < c && garde++ < 40000) { unCran(s, 1); s.compte++; }
          while (s.compte > c && garde++ < 40000) { unCran(s, -1); s.compte--; } }
      }
      for (let k = 1; k < sources.length; k++) {
        const s = sources[k];
        if (s.genre === 'saut') { const e = s.n - s.vu; if (e) { const p = Math.max(4, Math.abs(e) * 8) * dt; s.vu = Math.abs(e) <= p ? s.n : s.vu + Math.sign(e) * p; } }
        else if (s.genre === 'libre') { if (s.depart + s.n + s.f < s.max) { s.v = Math.min(0.3, s.v + 0.2 * dt); avancer(s, s.v * dt); } else s.v = 0; }
      }
      sonner(dt * Math.min(Math.abs(v), 4));
      if (remontage.t > 0) remontage.t = Math.max(0, remontage.t - dt / 6);
      actualiser();
    };

    /* ---- réglage à l'heure ---- */
    m.regler = function (date) {
      const s = typeof date === 'number' ? date : Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()) / 1000;
      const S = s - JOUR0; temps.x = S / bat; temps.visuel = mod(temps.x, 2); m.etat.amplitude = sources[0].actif ? 1 : 0;
      const d = new Date(s * 1000);
      cal.q = d.getUTCDate() - 1; cal.prog = (d.getUTCFullYear() - 2000) * 12 + d.getUTCMonth();
      const jours = Math.floor(S / 86400);
      const k0 = Math.floor(temps.x); caler(sources[0], k0, temps.x - k0);
      for (const sa of sauts) {
        const so = sources[sa.s];
        let n = jours;
        if (sa.regle === 'perpetuel') n = cal.prog * sa.sur + cal.q;
        else if (sa.regle === 'programme') n = cal.prog;
        so.vu = n; caler(so, n, 0);
      }
      for (const so of sources) if (so.genre === 'coup') caler(so, 0, 0);
      son.restants = 0; son.phase = 0;
      let decale = false; for (let i = 0; i < N; i++) if (genre[i] === 1 && base[i] !== (arbres[i].cale || 0)) { base[i] = arbres[i].cale || 0; decale = true; }
      actualiser(); if (decale) recaler(null);
      compter();
      return m;
    };
    /* faire passer des jours sans rejouer les secondes (voyage dans le temps, essais) */
    m.jours = (n) => { temps.x += n * 86400 / bat; const k = Math.floor(temps.x); caler(sources[0], k, temps.x - k);
      for (const s of sauts) if (s.compte !== null) { const c = tourne(s.d, temps.x); let g = 0; while (s.compte < c && g++ < 4e5) { unCran(s, 1); s.compte++; } while (s.compte > c && g++ < 4e5) { unCran(s, -1); s.compte--; } }
      for (const so of sources) if (so.genre === 'saut') so.vu = so.n; actualiser(); };

    /* ---- lectures ---- */
    m.angle = (id) => { const i = idxP.get(id); if (i === undefined) return 0; const p = pieces[i]; let a = TAU * T[idxA.get(p.arbre)] + calage[i];
      if (remontage.t > 0) { if (p.remonte) a += TAU * p.remonte * remontage.t;
        for (let c = 0; c < cliquets.length; c++) if (cliquets[c].c === i) a += 0.22 * mod(remontage.t * 3 * cliquets[c].dents, 1); }
      if (sonnerie && son.restants > 0 && id === (son.fait < son.quarts ? son.q[son.fait % son.q.length] : son.h[(son.fait - son.quarts) % son.h.length])) a += 0.42 * ((p.forme && p.forme.sens) || 1) * (son.phase < 0.8 ? son.phase / 0.8 : Math.max(0, 1 - (son.phase - 0.8) / 0.04));
      for (let c = 0; c < diffs.length; c++) if (diffs[c].sat === i) a = (T[diffs[c].b] - T[diffs[c].a]) * TAU; // rotation propre du satellite
      return a; };
    m.angleArbre = (id) => { const i = idxA.get(id); return i === undefined ? 0 : TAU * T[i]; };
    m.tours = (id) => { const i = idxA.get(id); return i === undefined ? 0 : T[i]; };
    m.vitesseDe = (id) => { const p = P(id); const i = p ? idxA.get(p.arbre) : idxA.get(id); if (i === undefined) return 0;
      if (genre[i] === 4) return rapport[i] * m.vitesseDe(arbres[parent[i]].id);
      if (genre[i] === 3) { const d = diffs.find((x) => x.c === i); return (m.vitesseDe(arbres[d.a].id) + m.vitesseDe(arbres[d.b].id)) / 2; }
      if (genre[i] !== 1) return 0; const s = sources[src[i]], r = TAU * num[i] / den[i];
      if (s.genre === 'regle') return s.actif ? r * m.vitesse / (ech ? bat * Math.sqrt(ech.L / (L0 * bat * bat)) : bat) : 0;
      if (s.genre === 'libre') return r * (s.v || 0); if (s.genre === 'coup') return son.restants > 0 ? r * 1.1 : 0; return 0; };
    m.sens = (id) => Math.sign(m.vitesseDe(id));
    /* rapport exact d'un arbre : [num, den, genre de la source] : tours par unité de la source */
    m.rapport = (id) => { const i = idxA.get(id); if (i === undefined || genre[i] !== 1) return null; return [num[i], den[i], sources[src[i]].genre]; };
    /* la force, du tambour jusqu'à la pièce id */
    m.chaine = (id) => {
      const p = P(id); if (!p) return [];
      const adj = new Map();
      const ajoute = (a, b, pa, pb) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push({ b, pa, pb }); };
      for (const l of M.liaisons) {
        if (l.type === 'engrene') { const a = P(l.a), b = P(l.b); if (a && b) { ajoute(a.arbre, b.arbre, a.id, b.id); ajoute(b.arbre, a.arbre, b.id, a.id); } }
        else if (l.type === 'came') { const a = P(l.came), b = P(l.levier); if (a && b) ajoute(a.arbre, b.arbre, a.id, b.id); }
        else if (l.type === 'saut') ajoute(l.de, l.vers, null, null);
        else if (l.type === 'differentiel') { ajoute(l.a, l.sortie, null, l.satellite || null); ajoute(l.b, l.sortie, null, l.satellite || null); }
      }
      const deja = new Set(), file = [];
      for (const w of poids) { const a = P(w.tambour).arbre; deja.add(a); file.push([a, [w.tambour]]); }
      while (file.length) {
        const [a, suite] = file.shift();
        if (a === p.arbre) { if (suite[suite.length - 1] !== id) suite.push(id); return suite; }
        for (const e of adj.get(a) || []) { if (deja.has(e.b)) continue; deja.add(e.b); const s2 = suite.slice(); for (const x of [e.pa, e.pb]) if (x && !s2.includes(x)) s2.push(x); file.push([e.b, s2]); }
      }
      return [];
    };
    /* poids : position des masses et réserve (remontage chaque semaine) */
    m.poids = () => poids.map((w) => {
      const i = w.ar, so = genre[i] === 1 ? sources[src[i]] : null; let tours = 0;
      if (so) { const semaine = mod(temps.x * bat - 432000, 604800); // remontage le jeudi à 0 h
        tours = so.genre === 'regle' ? semaine / bat * Math.abs(num[i] / den[i]) : so.genre === 'coup' ? semaine / 3600 * 7.5 * Math.abs(num[i] / den[i]) : so.depart + so.n + so.f; }
      const chute = Math.min(w.course, (tours * w.parTour + (so && so.genre !== 'libre' ? 0.08 * w.course : 0)) * (1 - remontage.t));
      return { id: w.tambour, x: w.x, y: w.y0 - chute, z: w.z, chute, reste: 1 - chute / w.course, r: w.r }; });
    m.remonter = () => { remontage.t = 1; dire('remontage'); };
    m.sonner = (quart) => { lancerSonnerie(quart || 0); };
    m.sonnerie = () => son;
    m.calendrier = () => ({ quantieme: cal.q + 1, mois: mod(cal.prog, 12) + 1, annee: 2000 + Math.floor(cal.prog / 12) });
    m.temps = () => temps.x * bat + JOUR0;

    /* ---- modifications ---- */
    m.modifier = function (mo) {
      if (mo.tout) { const t = m.temps(); chutes = {}; M = copie(origine); resoudre(false); m.regler(t); return m.etat; }
      const liste = (x) => (x === undefined ? [] : Array.isArray(x) ? x : [x]);
      const avant = m.poids();
      for (const id of liste(mo.retirer)) M.pieces = M.pieces.filter((p) => p.id !== id);
      for (const id of liste(mo.remettre)) { const p = origine.pieces.find((q) => q.id === id); if (p && !M.pieces.some((q) => q.id === id)) M.pieces.push(copie(p)); }
      for (const r of liste(mo.remplacer)) {
        const p = M.pieces.find((q) => q.id === r.id); if (!p) continue;
        if (r.L !== undefined) p.forme = Object.assign({}, p.forme, { L: r.L });
        if (r.matiere) p.matiere = r.matiere;
        if (r.forme) p.forme = Object.assign({}, p.forme, r.forme);
        if (r.module !== undefined) p.module = r.module;
        if (r.dents !== undefined) {
          p.dents = r.dents;
          if (r.module === undefined && r.ajuste !== false) { // on garde les arbres à leur place : le couple change de pas
            const l = M.liaisons.filter((x) => x.type === 'engrene' && (x.a === r.id || x.b === r.id));
            if (l.length === 1) { const q = M.pieces.find((x) => x.id === (l[0].a === r.id ? l[0].b : l[0].a));
              if (q && p.type !== 'interieure' && q.type !== 'interieure') { const A = M.arbres.find((a) => a.id === p.arbre), B = M.arbres.find((a) => a.id === q.arbre);
                p.module = q.module = 2 * Math.hypot(A.p[0] - B.p[0], A.p[1] - B.p[1]) / (p.dents + q.dents); } }
          }
        }
      }
      if (mo.ajouter) { for (const a of liste(mo.ajouter.arbres)) M.arbres.push(copie(a)); for (const p of liste(mo.ajouter.pieces)) M.pieces.push(copie(p)); for (const l of liste(mo.ajouter.liaisons)) M.liaisons.push(copie(l)); }
      for (const q of avant) chutes[q.id] = q.chute;
      resoudre(true); actualiser();
      if (m.etat.bloque.length) dire('blocage', m.etat.bloque);
      return m.etat;
    };

    Object.defineProperty(m, 'mecanisme', { get: () => M });
    resoudre(false); actualiser();
    return m;
  }
  RO.moteur = { creer, roueEchappement: roueEch, L0, JOUR0 };
})();
