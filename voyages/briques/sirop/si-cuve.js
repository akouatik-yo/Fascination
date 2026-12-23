/* La Lettre dans le sirop · une cuve = la matière (si-taylor.js) + le journal de ce qu'on lui a fait. Employé par « lettre » et « deux-lettres ».
   Tout ce qui change la matière est une ligne du journal, à l'angle où c'est arrivé :
     ['p', phi, id]                       une composition de si-plume.js        ['m', phi, texte, encre]      un mot calligraphié
     ['g', phi, x, y, R, encre, q]        une goutte                            ['s', phi, x0, y0, x1, y1, Ra, Rb, encre, q]   un bout de trait
     ['d', phi, x, y, dx, dy, R]          un dérangement                        ['c', phi0, t0, t1, t2]       la diffusion subie par la couche posée à phi0
   Annuler = rejouer sans le dernier geste (la diffusion, elle, a bien eu lieu : elle reste). Rouvrir = rejouer. Deux diffusions qui
   se suivent s'additionnent exactement (les covariances s'ajoutent) : le journal ne grossit donc qu'avec les gestes, et il est borné. */
(function (SI) {
  'use strict';
  const N = SI.noyau, OPS = 5000, r5 = (x) => Math.round(x * 1e5) / 1e5;

  function creer(C, o) {
    o = o || {};
    const m = SI.taylor.creer(C, o), K = { m, journal: [], depart: 'vide', surChange: null };
    let muet = false, reperes = [], gestes = 0;

    m.surCuisson = (phi0, tau) => {
      if (muet) return; const J = K.journal;
      for (let i = J.length - 1; i >= 0 && J[i][0] === 'c'; i--) if (J[i][1] === r5(phi0)) { for (let k = 0; k < 3; k++) J[i][2 + k] += tau[k]; return; }
      J.push(['c', r5(phi0), tau[0], tau[1], tau[2]]);
    };
    function executer(L) {      // les bouts de trait qui se suivent partent d'un seul coup
      for (let i = 0; i < L.length; i++) {
        const p = L[i], t = p[0];
        if (t === 'c') { m.subir(p[1], [p[2], p[3], p[4]]); continue; }
        m.phi = p[1];
        if (t === 's') { const S = []; let j = i; while (j < L.length && L[j][0] === 's' && L[j][1] === p[1]) S.push(L[j++].slice(2, 10)); m.segments(S); i = j - 1; }
        else if (t === 'g') m.goutte(p[2], p[3], p[4], p[5], p[6]);
        else if (t === 'd') m.deranger(p[2], p[3], p[4], p[5], p[6]);
        else if (t === 'p' || t === 'm') {
          const k = t === 'p' ? SI.plume.composer(p[2], o.eco ? 1536 : 2048) : SI.plume.ecrire(p[2], p[3], o.eco ? 1536 : 2048);
          if (k) { if (k.canvas) m.imprimer(k.canvas, k.encres, k.forces, 1); if (k.traits.length) m.segments(k.traits); for (const g of k.gouttes) m.goutte(...g); }
        }
      }
    }
    const sansBruit = (f) => { const phi = m.phi; muet = true; try { f(); } finally { muet = false; m.phi = phi; } };
    K.agir = (p, debut) => { for (let i = 1; i < p.length; i++) if (typeof p[i] === 'number') p[i] = r5(p[i]); sansBruit(() => executer([p])); if (debut) p.debut = true; K.journal.push(p); if (K.journal.length > OPS) eclaircir(); };
    K.rejouer = () => sansBruit(() => { m.vider(); executer(K.journal); });
    K.vider = () => { K.journal = []; m.vider(); reperes = []; };
    K.partir = (quoi) => { K.depart = quoi; K.vider(); m.phi = 0; if (typeof quoi === 'object') K.agir(['m', 0, quoi.mot, quoi.encre]); else if (quoi !== 'vide') K.agir(['p', 0, quoi]); K.repere(); };
    K.annuler = () => { let i = K.journal.length - 1; while (i >= 0 && !K.journal[i].debut) i--; if (i < 0) return false; K.journal = K.journal.slice(0, i).concat(K.journal.slice(i).filter((p) => p[0] === 'c')); K.rejouer(); K.repere(); return true; };
    K.peutAnnuler = () => K.journal.some((p) => p.debut);
    /* journal trop long : dans la moitié la plus ancienne, deux bouts de trait qui se suivent n'en font plus qu'un */
    function eclaircir() {
      const J = K.journal, moitie = J.length >> 1, R = [];
      for (let i = 0; i < J.length; i++) {
        const a = J[i], b = J[i + 1];
        if (i < moitie && b && a[0] === 's' && b[0] === 's' && !b.debut && a[1] === b[1] && a[8] === b[8] && a[4] === b[2] && a[5] === b[3]) { const c = a.slice(); c[4] = b[4]; c[5] = b[5]; c[7] = b[7]; if (a.debut) c.debut = true; R.push(c); i++; } else R.push(a);
      }
      if (R.length > OPS * 0.95) { let k = R.findIndex((p, i) => i > 0 && p.debut && i > OPS * 0.1); if (k > 0) for (let i = 0; i < k; i++) delete R[i].debut; }      // les plus vieux gestes ne s'annulent plus
      K.journal = R;
    }

    /* ── le temps : la diffusion continue même manivelle arrêtée ── */
    K.avancer = (dt, avant) => m.diffuser(dt, avant);

    /* ── le motif est-il revenu ? on compare la matière à ce qu'elle était, au même angle, après le dernier geste ── */
    const F = 96;
    const serre = (x0, x1) => { const t = new Float32Array(F * F * 5); for (let i = 0; i < F * F; i++) { for (let k = 0; k < 4; k++) t[i * 5 + k] = x0[i * 4 + k]; if (x1) t[i * 5 + 4] = x1[i * 4]; } return t; };
    const prise = () => { const [x0, x1] = K.grille(F); return serre(x0, x1); };
    /* le repère se relit sans attendre la carte : il n'a d'usage qu'après un grand tour, bien plus tard */
    const priseApres = (r) => {
      const p = peindre(F), d = SI.noyau.differe(C.gl), x0 = d.lire(cg.a.f, F, F, true), x1 = p ? d.lire(cg.b.f, F, F, true) : null;
      const guet = () => { if (C.gl.isContextLost()) return; if (d.pret()) r.t = serre(x0, x1); else setTimeout(guet, 16); };
      r.attendre = () => { d.maintenant(); r.t = serre(x0, x1); };
      setTimeout(guet, 16);
    };
    K.repere = () => { reperes = reperes.filter((r) => Math.abs(r.phi - m.phi) > 0.15); if (m.compte().encre) { const r = { phi: m.phi, t: null, loin: false }; reperes.push(r); priseApres(r); } while (reperes.length > 3) reperes.shift(); };
    /* à appeler à chaque image ; rend null, ou la qualité 0..1 du motif qui vient de revenir */
    K.revenu = () => {
      let q = null;
      for (const r of reperes) { const d = Math.abs(m.phi - r.phi); if (d > 1.2) r.loin = true; else if (r.loin && d < 0.012) { if (!r.t) r.attendre(); r.loin = false; q = ressemblance(r.t, prise()); } }
      return q;
    };
    function ressemblance(a, b) { let n = 0, s = 0; for (let i = 0; i < a.length; i++) { n += Math.abs(a[i] - b[i]); s += a[i] + b[i]; } return s > 0 ? 1 - n / s : 0; }
    K.ressemblance = ressemblance;

    /* ── lectures ── */
    let cg = null;
    const peindre = (l) => {
      if (!cg || cg.l !== l) { if (cg) { C.liberer(cg.a); C.liberer(cg.b); } cg = { l, a: C.cible(l, l, {}), b: C.cible(l, l, {}) }; }
      const p = m.aPermanganate(); m.voir([cg.a, p ? cg.b : null], new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1])); return p;
    };
    K.grille = (l) => {          // concentrations sur le carré [-1, 1]², ligne 0 en bas
      const p = peindre(l); return [C.lire(cg.a), p ? C.lire(cg.b) : null];
    };
    const champDe = (l, x, y, vPhi, temps) => {
      const R1 = SI.taylor.R1, A = -(R1 * R1) / (1 - R1 * R1);
      const c = new Float32Array(l * l * 5), vit = new Float32Array(l * l * 2), vort = new Float32Array(l * l), solide = new Uint8Array(l * l);
      for (let j = 0; j < l; j++) for (let i = 0; i < l; i++) {
        const q = j * l + i, s = ((l - 1 - j) * l + i) * 4, X = (i + 0.5) / l * 2 - 1, Y = 1 - (j + 0.5) / l * 2, r = Math.hypot(X, Y);
        c[q * 5] = x[s]; c[q * 5 + 1] = x[s + 1]; c[q * 5 + 2] = x[s + 2]; c[q * 5 + 3] = x[s + 3]; if (y) c[q * 5 + 4] = y[s];
        if (r < R1 || r > 1) solide[q] = 1; else { const w = vPhi * SI.taylor.w(r); vit[q * 2] = -w * Y * l / 2; vit[q * 2 + 1] = -w * X * l / 2; vort[q] = 2 * A * vPhi; }
      }
      return { l, h: l, c, vit, vort, solide, forme: 'couronne', r1: R1, temps: temps || 0 };
    };
    K.champ = (demande, vPhi, temps) => { const l = Math.min(1024, demande || 512), [x, y] = K.grille(l); return champDe(l, x, y, vPhi, temps); };
    /* la même lecture sans attendre la carte : rend une fonction qui donne le champ quand il est arrivé, null avant */
    K.champDiffere = (demande, vPhi, temps) => {
      const l = Math.min(1024, demande || 512), p = peindre(l), d = SI.noyau.differe(C.gl);
      const x = d.lire(cg.a.f, l, l, true), y = p ? d.lire(cg.b.f, l, l, true) : null;
      return Object.assign(() => (d.pret() ? champDe(l, x, y, vPhi, temps) : null), { l, h: l });
    };

    /* ── état ── la diffusion pas encore cuite est ajoutée au journal enregistré ── */
    K.etat = () => {
      const J = K.journal.map((p) => { const q = p[0] === 'c' ? [p[0], p[1]].concat(p.slice(2).map((x) => +x.toPrecision(7))) : p.slice(); if (p.debut) q.push('*'); return q; });
      for (const c of m.couches()) if (c.tau[0] > 0) J.push(['c', r5(c.phi0)].concat(c.tau.map((x) => +x.toPrecision(7))));
      return { depart: K.depart, phi: m.phi, journal: J };
    };
    K.restaurer = (e) => { K.depart = e.depart || 'vide'; K.journal = (e.journal || []).map((p) => { const q = p.slice(); if (q[q.length - 1] === '*') { q.pop(); q.debut = true; } return q; }); m.phi = e.phi || 0; K.rejouer(); reperes = []; };
    K.restaurerContexte = () => { cg = null; m.restaurerContexte(); K.rejouer(); };
    K.detruire = () => { if (cg) { C.liberer(cg.a); C.liberer(cg.b); } m.detruire(); };
    return K;
  }
  SI.cuve = { creer };
})(window.SI);
