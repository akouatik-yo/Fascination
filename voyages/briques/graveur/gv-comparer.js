/* Le Graveur à deux mains · deux feuilles côte à côte, qui ne diffèrent que d'un réglage : même départ, même durée,
   dessinées en même temps. Global GV.comparer. */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  const DUREE_DESSIN = 9; // secondes pour dessiner les deux feuilles

  function variables(o) {
    const N = GV.noyau, p = o.parametres, R = GV.reglages, signe = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + N.fr(Math.abs(v));
    const borne = N.clamp, V = [];
    if (o.machine === 'pendules') {
      const a = R.lireAccord(p);
      V.push({ id: 'desaccord', nom: 'Désaccord', depart: Math.abs(a.desaccord) < 0.05 ? 0.4 : 0, de: +a.desaccord.toFixed(2), pas: 0.05, min: -3, max: 3, texte: (v) => (Math.abs(v) < 0.005 ? 'accord juste' : signe(v) + ' %'), appliquer: (v) => R.accorder(p, a.id, v) });
      const I = R.intervalles, i0 = I.findIndex((x) => x.id === a.id);
      V.push({ id: 'intervalle', nom: 'Intervalle', depart: (i0 + 1) % I.length, de: i0, pas: 1, min: 0, max: I.length - 1, tourne: true, texte: (v) => I[v].nom.toLowerCase(), appliquer: (v) => R.accorder(p, I[v].id, a.desaccord) });
      const d0 = Math.round((((p.p[1] - p.p[0]) * 180) / Math.PI % 360 + 360) % 360);
      V.push({ id: 'lacher', nom: 'Instant du lâcher', depart: (d0 + 45) % 360, de: d0, pas: 15, min: 0, max: 345, tourne: true, texte: (v) => v + '°', appliquer: (v) => Object.assign({}, p, { p: [p.p[0], p.p[0] + (v * Math.PI) / 180, p.p[2]] }) });
      const f0 = +p.d[0].toFixed(4);
      V.push({ id: 'frottement', nom: 'Frottement', depart: +(f0 / 2).toFixed(4), de: f0, pas: 0.001, min: 0, max: 0.04, texte: (v) => (v > 0 ? 'l’élan baisse de moitié en ' + Math.round(Math.LN2 / v) + ' s' : 'aucun'), appliquer: (v) => Object.assign({}, p, { d: p.d.map((x, i) => (i < 2 ? (f0 ? (x * v) / f0 : v) : x)) }) });
      const e0 = p.plateau ? Math.round(p.a[2]) : 0;
      V.push({ id: 'feuille', nom: 'Élan de la feuille', depart: e0 ? Math.max(0, e0 - 30) : 40, de: e0, pas: 5, min: 0, max: 85, texte: (v) => (v ? v + ' mm' : 'immobile'), appliquer: (v) => Object.assign({}, p, { plateau: v > 0, a: [p.a[0], p.a[1], v] }) });
    } else if (o.machine === 'compas') {
      const roues = GV.cine.COFFRET.roues, suivante = (r) => roues.find((x) => x > r && x < p.R - 8) || roues.slice().reverse().find((x) => x < r);
      const passes = (cle, v) => Object.assign({}, p, { [cle]: v }, p.passes ? { passes: p.passes.map((q, i) => (i ? q : Object.assign({}, q, { [cle]: v }))) } : {});
      V.push({ id: 'roue', nom: 'La roue', depart: suivante(p.r), de: p.r, liste: roues.filter((x) => p.dehors || x < p.R - 8), texte: (v) => v + ' dents', appliquer: (v) => passes('r', v) });
      const t0 = +(+p.trou).toFixed(2);
      V.push({ id: 'trou', nom: 'Le trou de la plume', depart: +(t0 > 0.5 ? t0 - 0.2 : t0 + 0.2).toFixed(2), de: t0, pas: 0.05, min: 0.1, max: 1, texte: (v) => 'à ' + Math.round(v * 100) + ' % du rayon', appliquer: (v) => passes('trou', v) });
    } else if (o.machine === 'train') {
      V.push({ id: 'b', nom: 'La seconde roue', depart: p.b - 1, de: p.b, pas: 1, min: 40, max: 80, texte: (v) => v + ' dents', appliquer: (v) => Object.assign({}, p, { b: v }) });
      V.push({ id: 'pb', nom: 'Calage du maneton', depart: +(p.pb + 0.8).toFixed(2), de: +(+p.pb).toFixed(2), pas: 0.2, min: -3.2, max: 6.4, texte: (v) => Math.round((v * 180) / Math.PI) + '°', appliquer: (v) => Object.assign({}, p, { pb: v }) });
    } else if (o.machine === 'fils') {
      const e0 = Math.round(p.G[1][0] - p.G[0][0]), m = (p.G[0][0] + p.G[1][0]) / 2;
      V.push({ id: 'guides', nom: 'Écart des guides', depart: e0 > 260 ? e0 - 70 : e0 + 70, de: e0, pas: 10, min: 160, max: 340, texte: (v) => v + ' mm', appliquer: (v) => Object.assign({}, p, { G: [[m - v / 2, p.G[0][1]], [m + v / 2, p.G[1][1]]] }) });
      V.push({ id: 'moufle', nom: 'La corde de droite', depart: p.rapport[1] === 1 ? 1 : 0, de: p.rapport[1] === 1 ? 0 : 1, pas: 1, min: 0, max: 1, tourne: true, texte: (v) => (v ? 'mouflée' : 'directe'),
        appliquer: (v) => { const k = v ? 0.5 : 1; const q = Object.assign({}, p, { rapport: [1, k] });
          /* la main droite fait le même geste : sa corde bouge de moitié (ou du double) */
          if (p.manivelles) q.manivelles = Object.assign({}, p.manivelles, { amp: [p.manivelles.amp[0], (p.manivelles.amp[1] * k) / p.rapport[1]] }), q.gestes = [];
          else if (p.gestes && p.gestes.length) { const l0 = p.gestes[0].l[1]; q.gestes = p.gestes.map((g) => ({ t: g.t, l: [g.l[0], l0 + ((g.l[1] - l0) * k) / p.rapport[1]], leve: g.leve })); }
          return q; } });
    }
    return V;
  }

  function creer(at) {
    const { el, E } = at, N = GV.noyau;
    let ouvert = false, o = null, V = [], v = null, valeur = 0, A = null, B = null, k = 0, raf = 0, avant = 0;
    const fond = el('div', 'gv-compare', '', { role: 'dialog', 'aria-label': 'Comparer deux feuilles', hidden: '' });
    const tete = el('header', '', '<h2>Un seul réglage change</h2>');
    const bFermer = el('button', 'e-rond', ECRIN.ICONES.fermer, { type: 'button', 'aria-label': 'Fermer la comparaison' }); tete.appendChild(bFermer);
    const feuilles = el('div', 'gv-deuxfeuilles');
    const faire = (titre) => { const f = el('figure', '', ''), c = el('canvas'), t = el('figcaption', '', ''); f.append(c, t); feuilles.appendChild(f); return { f, c, t, titre, couche: null, oe: null, i: 0 }; };
    const gauche = faire('Ta feuille'), droite = faire('Avec un changement');
    const pied = el('footer', '', ''), choix = el('div', 'gv-pastilles'), mol = el('div', 'gv-compare-mol'), actions = el('div', 'gv-pastilles');
    pied.append(choix, mol, actions); fond.append(tete, feuilles, pied); E.racine.appendChild(fond);
    const bouton = (cls, texte, f, presse) => { const x = el('button', cls, texte, { type: 'button' }); if (presse != null) x.setAttribute('aria-pressed', String(!!presse)); x.addEventListener('click', f); return x; };

    function preparer(vue, oe) {
      vue.oe = oe; vue.i = 1;
      const boite = vue.f.clientWidth, haut = vue.f.clientHeight - 26, cote = Math.max(120, Math.min(boite, haut)), k2 = Math.min(2, devicePixelRatio || 1);
      vue.c.style.width = vue.c.style.height = cote + 'px'; vue.c.width = vue.c.height = Math.round(cote * k2);
      N.papier2D(vue.c.getContext('2d'), 0, 0, vue.c.width, vue.c.width, oe.support.rendu);
    }
    function dessiner(vue) {
      const n = vue.oe.points.length / 4, a = Math.max(1, Math.floor(n * k));
      if (a <= vue.i) return;
      N.tracer2D(vue.c.getContext('2d'), vue.oe, { x: 0, y: 0, l: vue.c.width }, { de: vue.i, a, largeur: Math.max(0.6, (vue.oe.outil.largeur * vue.c.width) / 240) });
      vue.i = a;
    }
    function boucle(t) {
      raf = 0; if (!ouvert) return;
      const dt = avant ? Math.min(0.1, (t - avant) / 1000) : 0; avant = t;
      k = Math.min(1, k + dt / DUREE_DESSIN); dessiner(gauche); dessiner(droite);
      if (k < 1) raf = requestAnimationFrame(boucle);
    }
    const lancer = () => { k = 0; avant = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(boucle); };

    /* la feuille modifiée : mêmes réglages sauf un, même durée simulée */
    function variante() {
      const p = v.appliquer(valeur);
      const duree = A.parametres.duree != null ? A.parametres.duree : GV.cine.duree(o.machine, A.parametres);
      const q = Object.assign({}, p, A.parametres.passes ? {} : { duree });
      const oe = N.oeuvre(Object.assign({}, A, { id: null, nom: '', points: null, couches: null, jusqua: undefined, parametres: q }));
      N.recalculer(oe); return oe;
    }
    function legendes() {
      gauche.t.innerHTML = '<b>' + gauche.titre + '</b> · ' + at.esc(v.nom.toLowerCase()) + ' : ' + at.esc(v.texte(v.de));
      droite.t.innerHTML = '<b>' + at.esc(v.nom) + ' : ' + at.esc(v.texte(valeur)) + '</b>';
    }
    function changer(nv) {
      if (v.liste) { const i = v.liste.indexOf(valeur); valeur = v.liste[N.clamp(i + nv, 0, v.liste.length - 1)]; }
      else if (v.tourne) { const n = (v.max - v.min) / v.pas + 1; valeur = v.min + ((((Math.round((valeur - v.min) / v.pas) + nv) % n) + n) % n) * v.pas; }
      else valeur = +N.clamp(valeur + nv * v.pas, v.min, v.max).toFixed(4);
      B = variante(); commander(); relancer();
    }
    function commander() {
      choix.textContent = ''; V.forEach((x) => choix.appendChild(bouton('', x.nom, () => { v = x; valeur = v.depart; B = variante(); commander(); relancer(); }, x === v)));
      mol.textContent = '';
      mol.append(bouton('gv-cran', at.ICONES.moins, () => changer(-1)), el('b', '', at.esc(v.texte(valeur))), bouton('gv-cran', at.ICONES.plus, () => changer(1)));
      legendes();
    }
    function relancer() { preparer(gauche, A); preparer(droite, B); lancer(); }

    function fermer() { if (!ouvert) return false; ouvert = false; fond.hidden = true; cancelAnimationFrame(raf); return true; }
    bFermer.addEventListener('click', fermer);
    actions.append(
      bouton('', 'Redessiner', () => relancer()),
      bouton('', 'Prendre celle de droite', () => { const oe = B; fermer(); at.aller(oe.machine === 'train' ? 'compas' : oe.machine, { charger: Object.assign({}, oe) }); }),
      bouton('', 'Garder les deux', async () => { const a = at.inst(); if (!a) return; await at.carnet.garder(Object.assign({}, A, { nom: 'Comparaison, avant' })); await at.carnet.garder(Object.assign({}, B, { nom: 'Comparaison : ' + v.nom.toLowerCase() + ' ' + v.texte(valeur) })); E.toast('Les deux feuilles sont dans le carnet.'); }),
    );
    if (globalThis.SOCLE && SOCLE.retour) SOCLE.retour.ajouter(fermer);
    addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });
    addEventListener('resize', () => { if (ouvert) relancer(); });

    return {
      ouvrir(oeuvre) {
        if (!oeuvre) { E.toast('Laisse d’abord la plume dessiner un peu.'); return false; }
        o = oeuvre; V = variables(o);
        if (!V.length) { E.toast('Cette feuille ne se compare pas.'); return false; }
        /* la feuille entière, à la même durée que sa variante */
        A = N.oeuvre(Object.assign({}, o, { jusqua: undefined, points: null, couches: null })); N.recalculer(A);
        v = V[0]; valeur = v.depart; B = variante();
        ouvert = true; fond.hidden = false; commander(); relancer(); return true;
      },
      fermer, ouvert: () => ouvert, changer, variables: () => V.map((x) => x.id), choisir(id) { const x = V.find((y) => y.id === id); if (x) { v = x; valeur = v.depart; B = variante(); commander(); relancer(); } },
      get oeuvres() { return [A, B]; },
    };
  }
  GV.comparer = { creer, variables };
})();
