/* Les maladroits — ml-lignee.js : la note, la naissance, les générations, le travailleur.
 *
 *  ML.lignee(plan, { graine, terrain, duree=12, varier=false, base:commande|[commandes], pris:1, nom }) → L
 *    L.generation(cb, progres) → Promise<individus>     fait naître HUIT petits (tous visibles, aucun essai caché), les essaie vraiment, les note. cb(individus, L)
 *    L.individus [{ id, gen, parents:[id], role, commande, plan, note, mesures, graine }]   dans l'ordre de naissance (mêmes places sur la table)
 *    L.parents (ceux dont naîtront les prochains) · L.choisir([ids]) (le choix de l'enfant qui regarde prime sur la note) · L.choisir(null) (retour au choix par la note)
 *    L.record · L.fondateurs · L.arbre [{ id, gen, parents, role, note, idee }] · L.archive { cle:{ nom, individu } } · L.idees (les fois où tout a basculé)
 *    L.individu(id) → avec sa commande si elle est encore gardée · L.annuler() · L.exporter() → JSON · L.importer(json)
 *  ML.essayer(plan, commande, { terrain, duree, graine }) → { note, mesures }  (sur place)      ML.essai(tache) → { avancer(nPas) → fini, resultat() }
 *  ML.noter(mesures, plan) → { note, details }      ML.commande.neuve(plan, graine) · muter · croiser
 *  ML.calcul.essayer(taches, progres) → Promise (dans 1 à 2 travailleurs, ou dans la page par tranches de 6 ms) · ML.calcul.annuler()
 *
 *  LA NOTE (en points ; 1 point = 1 cm d'avancée franche) :
 *    avancée   = 0,55 × chemin franc + 0,45 × (chemin « régulier » : le moins bon tiers de la course, compté trois fois). Un départ chanceux suivi d'une sieste vaut donc moitié moins.
 *                Le chemin franc ne compte QUE les centimètres gagnés pendant qu'un appui tient : ceux où l'appui glisse sont retirés à proportion,
 *                et en l'air seuls les 0,3 premières secondes de chaque vol comptent (un petit bond oui, une catapulte non).
 *                Un centimètre gagné corps porté et à l'endroit rapporte le plein ; vautré ou en roulant, le quart (on apprend à marcher, mais on ne méprise personne).
 *    debout    = 4 points pour rester à l'endroit (même couchée), jusqu'à 18 pour le temps passé dressé (corps décollé, à l'endroit, à proportion de la hauteur), 2 de plus par vraie remise debout (4 au plus), 2 pour s'être hissé haut
 *    retrait   = réceptions trop dures (au-delà de 7 fois le poids), vols de plus de 0,6 s, plus d'un cinquième du temps en l'air (le frétillement n'est pas une démarche), muscles à fond tout le temps
 *    Une créature qui rampe (plan.rampe) n'a pas de points « debout » : elle est faite pour vivre au ras de la table. */
ML.brique('lignee', function (ML) {
  'use strict';
  const borne = ML.borne, R4 = (x) => Math.round(x * 1e4) / 1e4, TAU = 2 * Math.PI;

  ML.noter = (m, plan) => {
    const f = m.fenetres, F = [], n = f.length;                                       // f : chemin compté cumulé toutes les 2 s
    if (n >= 4) { const d = f[0], pas = (n - 1) / 3; for (let k = 0; k < 3; k++) F.push(f[Math.round((k + 1) * pas)] - (k ? f[Math.round(k * pas)] : d)); }
    const franc = m.marchee, regulier = F.length ? 3 * Math.min(F[0], F[1], F[2]) : franc;
    let avance = 0.55 * franc + 0.45 * Math.min(regulier, franc); if (avance < 0) avance *= 0.35; // reculer debout vaut mieux que ne rien oser
    const D = Math.max(1, m.duree), rampe = !!plan.rampe;
    const debout = rampe ? 0 : 4 * m.endroit / D + 26 * Math.min(1, m.dresse / (D - 2.2)) + 2 * Math.min(2, Math.max(0, m.releves - 1)) + 2 * borne((m.hautMax - 0.45) / 0.5, 0, 1);
    let kg = m.masse || 0.2;
    const poids = kg * ML.gravite * ML.pasFixe;                                       // impulsion d'un pas de simple portance
    const retrait = 0.25 * Math.max(0, m.choc / poids - 60) * 0.05 + 8 * Math.max(0, m.volMax - 0.6) + 5 * Math.max(0, m.effort - 0.6) + 30 * Math.max(0, m.air / D - 0.2);
    return { note: R4(avance + debout - retrait), details: { avance: R4(avance), debout: R4(debout), retrait: R4(retrait) } };
  };

  ML.essai = (t) => {
    const M = ML.monde(t.terrain, t.graine, { leger: true }), A = M.poser(t.plan, t.commande, t.x || 0), N = Math.round((t.duree || 12) / ML.pasFixe);
    let k = 0;
    return {
      avancer(n) { while (n-- > 0 && k < N) { M.pas(); k++; } return k >= N; },
      resultat() { const m = A.mesures; m.masse = A.masse; const mm = {}; for (const c in m) mm[c] = Array.isArray(m[c]) ? m[c].map(R4) : R4(m[c]); const r = ML.noter(m, t.plan); return { note: r.note, details: r.details, mesures: mm }; },
    };
  };
  ML.essayer = (plan, commande, o) => { const e = ML.essai(Object.assign({ plan, commande }, o || {})); e.avancer(Infinity); return e.resultat(); };

  // ————————————————————————————————————————— la commande : naître, varier, se croiser
  const C = (ML.commande = {});
  const demi = (l) => Math.min(l.coulisse != null ? 9 : 1.3, ((l.max == null ? 1.2 : l.max) - (l.min == null ? -1.2 : l.min)) / 2);
  const bornes = (l) => [l.min == null ? (l.coulisse != null ? -0.6 : -1.2) : l.min, l.max == null ? (l.coulisse != null ? 0.6 : 1.2) : l.max];
  const muscles = (plan) => plan.liens.filter((l) => l.type === 'muscle');
  // les pattes jumelles (mêmes pièces, dans le même ordre) : { idLien: idLienJumeau }
  C.jumeaux = (plan) => {
    const ar = ML.plan.arbre(plan), par = {}, sig = {}, j = {};
    for (const p of plan.pieces) par[p.id] = p;
    for (const id of ar.ordre) { const q = ar.parent[id]; if (q) sig[q.lien] = (ar.parent[q.parent] ? sig[ar.parent[q.parent].lien] : '') + '>' + par[id].objet; }
    const vus = {};
    for (const l of muscles(plan)) { const s = sig[l.id]; if (!s) continue; if (vus[s]) { j[l.id] = vus[s]; j[vus[s]] = l.id; } else vus[s] = l.id; }
    return j;
  };
  const ranger = (c) => { // arrondi : la commande écrite, envoyée et rejouée est exactement la même
    c.h = R4(c.h); for (const k in c.liens) for (const g in c.liens[k]) c.liens[k][g] = R4(c.liens[k][g]);
    const r = c.reflexes; r.vif = R4(r.vif); r.retard = R4(r.retard); if (r.reprise) for (const g in r.reprise) r.reprise[g] = R4(r.reprise[g]);
    c.moteur = 2;                                                    // apprise avec la physique actuelle ; une commande gardée sans ce repère a été apprise avant : elle se rejoue, mais mérite qu’on réapprenne
    return c;
  };
  C.neuve = (plan, graine) => {
    const r = ML.hasard(graine), ju = C.jumeaux(plan), c = { v: 1, h: r.entre(0.45, 1.15), liens: {}, reflexes: { vif: r.entre(-0.4, 0.4), retard: r.entre(0.04, 0.16) } };
    const pareil = r() < 0.6, decal = r() < 0.6 ? Math.PI : r() * TAU;
    for (const l of muscles(plan)) {
      const d = demi(l), [a, b] = bornes(l), f = ju[l.id] && c.liens[ju[l.id]];
      if (f && pareil) { c.liens[l.id] = Object.assign({}, f, { phase: (f.phase + decal) % TAU }); continue; }
      c.liens[l.id] = { repos: borne(r.n() * (l.ample ? 0.1 : 0.22) * d, a, b), ampl: d * r.entre(l.ample || 0.12, l.ample ? 1 : 0.5), phase: r() * TAU, contact: r.n() * 0.12 * d, pench: r.n() * 0.3, elan: r.n() * 0.2, pli: borne((a + b) / 2 + r.n() * 0.55 * ((b - a) / 2), a, b), dos: plan.rampe ? 0 : r.entre(a, b) };
    }
    if (!plan.rampe) c.reflexes.reprise = { souffle: r.entre(0.45, 1), ramasse: r.entre(0.35, 0.8), pousse: r.entre(0.25, 1.1), patience: r.entre(0.35, 1.3) };
    return ranger(c);
  };
  C.muter = (plan, mere, graine, s, part) => {
    const r = ML.hasard(graine), ju = C.jumeaux(plan), c = ML.copie(mere), p = part == null ? 0.35 : part, vrai = () => r() < p;
    c.liens = c.liens || {}; c.reflexes = c.reflexes || {};
    if (vrai()) c.h = borne((c.h || 0.8) * (1 + 0.16 * s * r.n()), 0.2, 1.5);
    const fait = {}, ensemble = r() < 0.5;
    for (const l of muscles(plan)) {
      if (fait[l.id]) continue;
      const d = demi(l), [a, b] = bornes(l), g = [c.liens[l.id] || (c.liens[l.id] = { repos: 0, ampl: 0.2 * d, phase: 0, contact: 0, pench: 0, elan: 0, pli: 0 })];
      if (ensemble && ju[l.id] && c.liens[ju[l.id]]) { g.push(c.liens[ju[l.id]]); fait[ju[l.id]] = 1; }
      const bouge = (k, v, mi, ma) => { if (!vrai()) return; const e = v * s * r.n(); for (const q of g) q[k] = borne((q[k] || 0) + e, mi, ma); };
      bouge('repos', 0.2 * d, l.ample ? -0.25 * d : a, l.ample ? 0.25 * d : b); bouge('ampl', 0.17 * d, (l.ample || 0) * d, 1.1 * d);   // `ample` (facultatif) : un muscle qui doit se voir travailler bouge('contact', 0.16 * d, -d, d); bouge('pench', 0.25, -2, 2); bouge('elan', 0.2, -1.6, 1.6); bouge('pli', 0.3 * (b - a) / 2, a, b); if (!plan.rampe) bouge('dos', 0.4 * (b - a) / 2, a, b);
      if (vrai()) { const e = 0.55 * s * r.n(), q = g[r.entier(g.length)]; for (const z of r() < 0.5 ? [q] : g) z.phase = (((z.phase + e) % TAU) + TAU) % TAU; }
    }
    const f = c.reflexes, e = (k, o, v, mi, ma) => { if (vrai()) o[k] = borne((o[k] || 0) + v * s * r.n(), mi, ma); };
    f.vif = f.vif || 0; f.retard = f.retard || 0.06;
    e('vif', f, 0.25, -0.9, 0.9); e('retard', f, 0.03, 0.02, 0.4);
    if (f.reprise) { e('souffle', f.reprise, 0.15, 0.25, 1.8); e('ramasse', f.reprise, 0.15, 0.15, 1.4); e('pousse', f.reprise, 0.25, 0.12, 2); e('patience', f.reprise, 0.3, 0.2, 5); }
    return ranger(c);
  };
  C.croiser = (plan, A, B, graine) => { // patte par patte : on ne coupe pas une habitude en deux
    const r = ML.hasard(graine), ar = ML.plan.arbre(plan), c = ML.copie(A), choix = {};
    for (const id of ar.ordre) { const q = ar.parent[id]; if (!q) continue; const haut = ar.parent[q.parent]; choix[q.lien] = haut ? choix[haut.lien] : r() < 0.5; if (choix[q.lien] && B.liens[q.lien] && c.liens[q.lien]) c.liens[q.lien] = ML.copie(B.liens[q.lien]); }
    if (r() < 0.5) c.h = B.h; if (r() < 0.5) c.reflexes = ML.copie(B.reflexes);
    return ranger(c);
  };
  C.prolonger = (plan, mere, aieule, k) => { // refaire un pas dans la direction qui vient de réussir
    const c = ML.copie(mere), va = (m, a, d) => (m == null || a == null ? m : m + k * d(m - a)), id = (x) => x, ang = (x) => x - TAU * Math.floor((x + Math.PI) / TAU);
    c.h = borne(va(mere.h, aieule.h, id), 0.2, 1.5);
    for (const l of muscles(plan)) { const m = mere.liens[l.id], a = aieule.liens[l.id], q = c.liens[l.id], [u, v] = bornes(l); if (!m || !a) continue; for (const g in m) q[g] = va(m[g], a[g], g === 'phase' ? ang : id); q.repos = borne(q.repos, u, v); q.pli = borne(q.pli, u, v); q.dos = borne(q.dos || 0, u, v); q.ampl = Math.max(0, q.ampl); q.phase = ((q.phase % TAU) + TAU) % TAU; }
    return ranger(c);
  };

  // ————————————————————————————————————————— les cases de la diversité (façons de faire, pas vitesses)
  const allure = (m, plan) => {
    const tour = Math.abs(m.rotation) / TAU, air = m.air / Math.max(1, m.duree), i = [air < 0.06 ? 0 : air < 0.22 ? 1 : 2, m.tronc < 0.15 ? 0 : m.tronc < 0.6 ? 1 : 2, m.hauteur < 0.62 ? 0 : m.hauteur < 0.9 ? 1 : 2, tour < 0.7 ? 0 : 1];
    const noms = { roule: ['La roulade', 'La galipette', 'Le tonneau'], traine: ['Le fer à repasser', 'La serpillière', 'La limace décidée'], bond: ['Le bouchon de champagne', 'La puce lourde', 'Le petit bond'], haut: ['L’échasse', 'La duchesse', 'Le guetteur'], bas: ['Le tabouret vexé', 'La virgule', 'Le dos rond'], respire: ['La valse à petits pas', 'Le souffle court', 'Le pas de sénateur'], mixte: ['Le nez qui aide', 'La béquille', 'Le coup de menton'] };
    const g = i[3] ? 'roule' : i[0] === 2 ? 'bond' : i[1] === 2 ? 'traine' : i[1] === 1 ? 'mixte' : plan.rampe ? 'respire' : i[2] === 2 ? 'haut' : 'bas';
    return { cle: i.join(''), nom: noms[g][(i[0] + i[1] + i[2]) % 3], genre: g };
  };
  ML.allure = allure;

  // ————————————————————————————————————————— le calcul, dans un travailleur
  const calcul = (ML.calcul = { nombre: 0, dansLaPage: false });
  const boucle = (envoyer, tranche) => { // tourne dans le travailleur ET dans la page (repli)
    let file = [], enCours = null, arme = false, stop = false;
    const canal = tranche ? null : new MessageChannel();
    const plus = () => { if (arme || stop) return; arme = true; if (canal) canal.port2.postMessage(0); else setTimeout(tour, 0); };
    const tour = () => {
      arme = false; if (stop) return;
      const fin = performance.now() + (tranche || 40);
      while (performance.now() < fin) {
        if (!enCours) { const t = file.shift(); if (!t) return; try { enCours = { t, e: ML.essai(t.tache) }; } catch (x) { envoyer({ n: t.n, erreur: String(x && x.message).slice(0, 200) }); continue; } }
        let f; try { f = enCours.e.avancer(24); } catch (x) { envoyer({ n: enCours.t.n, erreur: String(x && x.message).slice(0, 200) }); enCours = null; continue; }
        if (f) { envoyer({ n: enCours.t.n, r: enCours.e.resultat() }); enCours = null; }
      }
      plus();
    };
    if (canal) canal.port1.onmessage = tour;
    return { handle(m) { if (m.f === 'annuler') { file = []; enCours = null; } else if (m.f === 'pret') envoyer({ pret: 1 }); else { file.push(m); plus(); } }, stop() { stop = true; } };
  };
  ML.boucleTravail = boucle;
  let equipe = null, attente = new Map(), numero = 0, tourne = 0;
  const former = () => {
    if (equipe) return equipe;
    const T = typeof TRAVAILLEUR !== 'undefined' ? TRAVAILLEUR : null; // eslint-disable-line no-undef
    const recevoir = (m) => { if (m.pret) return; const a = attente.get(m.n); if (!a) return; attente.delete(m.n); a(m); };
    const source = T && typeof Worker !== 'undefined' ? ML.sourceTravail('var B = ML.boucleTravail(function (m) { postMessage(m); }, 0); onmessage = function (e) { B.handle(e.data); };') : null;
    if (!source) { const B = boucle(recevoir, 6); equipe = [{ envoyer: B.handle, dansLaPage: true }]; } else {
      const nb = calcul.travailleurs || Math.max(1, Math.min(2, ((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4) - 2));
      equipe = [];
      for (let i = 0; i < nb; i++) { // un travailleur muet : `coureur` rejoue « pret » dans la page ; nos tâches en attente y sont rejouées aussi
        const enAttente = new Map(); let c = null;
        c = T.coureur((m) => { if (m.pret) { return; } enAttente.delete(m.n); recevoir(m); }, { source, delai: 5000, repli: (rec) => { calcul.dansLaPage = true; const B = boucle(rec, 6); setTimeout(() => { for (const m of enAttente.values()) B.handle(m); }, 0); return B; } });
        c.demarrer({ f: 'pret' });
        equipe.push({ envoyer(m) { if (m.f === 'annuler') enAttente.clear(); else enAttente.set(m.n, m); c.envoyer(m); }, detruire: c.detruire });
      }
    }
    calcul.nombre = equipe.length;
    return equipe;
  };
  calcul.essayer = (taches, progres) => {
    const E = former(); let faits = 0;
    return Promise.all(taches.map((tache) => new Promise((ok, non) => {
      const n = ++numero; attente.set(n, (m) => { if (m.annule) return non(new Error('annule')); if (m.erreur) return non(new Error(m.erreur)); faits++; if (progres) progres(faits / taches.length, tache, m.r); ok(m.r); });
      E[tourne++ % E.length].envoyer({ f: 'essai', n, tache });
    })));
  };
  calcul.annuler = () => { if (!equipe) return; for (const e of equipe) e.envoyer({ f: 'annuler' }); const a = attente; attente = new Map(); for (const f of a.values()) f({ annule: 1 }); };
  calcul.fermer = () => { calcul.annuler(); if (equipe) for (const e of equipe) if (e.detruire) e.detruire(); equipe = null; };

  // ————————————————————————————————————————— la lignée
  // huit places : deux enfants sages, trois curieux, un croisement, un qui prolonge la dernière trouvaille, un aventureux
  const ROLES = ['sage', 'curieux', 'aventureux', 'curieux', 'croise', 'sage', 'curieux', 'prolonge'];
  ML.lignee = (plan, o) => {
    o = o || {};
    const L = { v: 1, plan, nom: o.nom || plan.nom, graine: (o.graine == null ? plan.graine || 1 : o.graine) >>> 0, terrain: o.terrain || ML.terrains.table, duree: o.duree || 12, varier: !!o.varier, gen: 0, sigma: 1, individus: [], parents: [], record: null, fondateurs: [], arbre: [], archive: {}, idees: [], choix: null };
    const connus = new Map(); let tour = 0, sansMieux = 0;
    const garder = (i) => connus.set(i.id, i);
    const base = o.base ? [].concat(o.base) : null;
    const elire = () => {
      if (L.choix && L.choix.length) { const p = L.choix.map((id) => connus.get(id)).filter(Boolean); if (p.length) return p; }
      const l = L.individus.concat(L.parents.filter((p) => L.gen - p.gen < 7 && !L.individus.includes(p))).sort((a, b) => b.note - a.note), r = [];
      for (const i of l) { if (r.length && r.some((q) => Math.abs(q.note - i.note) < 1e-9)) continue; r.push(i); if (r.length === 3) break; }
      return r;
    };
    L.naitre = () => {
      const g = L.gen + 1, r = ML.hasard((L.graine ^ Math.imul(g, 0x9E3779B1)) >>> 0), P = g === 1 ? [] : elire(), nes = [];
      for (let k = 0; k < 8; k++) {
        const gr = r.graine(); let c, par = [], role = ROLES[k], pl = plan;
        if (g === 1) {
          role = 'fondateur'; c = base ? (base[k] ? ML.copie(base[k]) : C.muter(plan, base[k % base.length], gr, 0.8, 0.5)) : C.neuve(plan, gr);
          if (base && !base[k]) role = 'curieux';
        } else {
          const m = P[Math.min(P.length - 1, k < 4 ? 0 : k % P.length)];
          par = [m.id];
          if (role === 'croise' && P.length > 1) { const b = P[1 + r.entier(P.length - 1)]; const a = P[0]; par = [a.id, b.id]; c = C.muter(plan, C.croiser(plan, a.commande, b.commande, gr), r.graine(), 0.4 * L.sigma, 0.15); } else if (role === 'prolonge' && m.parents[0] && connus.get(m.parents[0])) { const f = connus.get(m.parents[0]); c = C.muter(plan, C.prolonger(plan, m.commande, f.commande, r.entre(0.5, 1.2)), gr, 0.3 * L.sigma, 0.15); } else if (role === 'aventureux') {
            const cases = Object.values(L.archive); const v = r() < 0.5 && cases.length > 1 ? cases[r.entier(cases.length)].individu : m; par = [v.id]; c = r() < 0.12 + 0.02 * Math.min(12, sansMieux) ? ((par = []), C.neuve(plan, gr)) : C.muter(plan, v.commande, gr, 2 * L.sigma, 0.5);
          } else c = role === 'sage' ? C.muter(plan, m.commande, gr, 0.45 * L.sigma, 0.3) : C.muter(plan, m.commande, gr, 1 * L.sigma, 0.35);
          if (L.varier) pl = ML.plan.varier((par[0] && connus.get(par[0]) && connus.get(par[0]).plan) || plan, r.graine(), 0.07);
        }
        if (g === 1 && L.varier) pl = ML.plan.varier(plan, r.graine());
        nes.push({ id: 'g' + g + '-' + (k + 1), gen: g, place: k, parents: par, role, commande: c, plan: pl, graine: gr, note: null, mesures: null, details: null });
      }
      return { gen: g, parents: P, nes };
    };
    L.tache = (i) => ({ plan: i.plan, commande: i.commande, terrain: L.terrain, duree: L.duree, graine: 1 });
    L.recevoir = (portee, res) => {
      const { nes, gen } = portee; nes.forEach((i, k) => { i.note = res[k].note; i.mesures = res[k].mesures; i.details = res[k].details; i.allure = allure(i.mesures, plan); });
      const avant = portee.parents.length ? Math.max(...portee.parents.map((p) => p.note)) : -Infinity, best = nes.reduce((a, b) => (b.note > a.note ? b : a));
      L.gen = gen; if (gen > 1) { if (best.note > avant) { L.sigma = Math.min(1.5, L.sigma * 1.22); } else L.sigma = Math.max(0.3, L.sigma * 0.93); }
      L.parents = portee.parents; L.individus = nes; L.choix = null;
      for (const i of nes) {
        garder(i);
        const A = L.archive[i.allure.cle]; if (!A || i.note > A.individu.note) L.archive[i.allure.cle] = { nom: i.allure.nom, individu: i };
        L.arbre.push({ id: i.id, gen, parents: i.parents, role: i.role, note: i.note });
      }
      if (gen === 1) L.fondateurs = nes;
      const rec = L.record;
      if (!rec || best.note > rec.note) {
        const saut = rec ? best.note - rec.note : 0; L.record = best; sansMieux = 0;
        if (rec && saut > Math.max(3, 0.3 * Math.abs(rec.note))) { const e = { id: best.id, gen, avant: rec.note, apres: best.note, mere: best.parents[0] || null, nom: best.allure.nom }; L.idees.push(e); L.arbre[L.arbre.length - 8 + best.place].idee = true; }
      } else sansMieux++;
      // mémoire : on garde les commandes des élus, du record, de l'archive, des fondateurs et des dix dernières générations
      if (gen % 10 === 0) { const vif = new Set(); const suivre = (i) => { while (i && !vif.has(i.id)) { vif.add(i.id); i = i.parents[0] && connus.get(i.parents[0]); } }; suivre(L.record); elire().forEach(suivre); L.fondateurs.forEach(suivre); for (const k in L.archive) suivre(L.archive[k].individu); for (const id of [...connus.keys()]) if (!vif.has(id) && connus.get(id).gen < gen - 10) connus.delete(id); }
      return nes;
    };
    L.generation = async (cb, progres) => {
      const moi = ++tour, portee = L.naitre(); L.enCours = portee;
      const res = await calcul.essayer(portee.nes.map(L.tache), progres);
      if (moi !== tour) throw new Error('annule');
      L.recevoir(portee, res); L.enCours = null; if (cb) cb(L.individus, L); return L.individus;
    };
    L.generationIci = () => { const p = L.naitre(); return L.recevoir(p, p.nes.map((i) => { const e = ML.essai(L.tache(i)); e.avancer(Infinity); return e.resultat(); })); };
    L.annuler = () => { tour++; L.enCours = null; calcul.annuler(); };
    L.choisir = (ids) => { L.choix = ids && ids.length ? ids.slice() : null; };
    L.elus = elire;
    L.individu = (id) => connus.get(id) || null;
    L.exporter = () => {
      const g = {}; const suivre = (i) => { while (i && !g[i.id]) { g[i.id] = i; i = i.parents[0] && connus.get(i.parents[0]); } };
      suivre(L.record); L.individus.forEach(suivre); L.parents.forEach(suivre); L.fondateurs.forEach(suivre); for (const k in L.archive) suivre(L.archive[k].individu);
      const mince = (i) => { const c = Object.assign({}, i); if (c.plan === plan) delete c.plan; return c; };
      return ML.copie({ v: 1, type: 'lignee', nom: L.nom, plan, graine: L.graine, terrain: L.terrain, duree: L.duree, varier: L.varier, gen: L.gen, sigma: L.sigma, sansMieux, choix: L.choix, arbre: L.arbre, idees: L.idees, gardes: Object.values(g).map(mince), ids: { individus: L.individus.map((i) => i.id), parents: L.parents.map((i) => i.id), record: L.record && L.record.id, fondateurs: L.fondateurs.map((i) => i.id), archive: Object.entries(L.archive).map(([k, a]) => [k, a.nom, a.individu.id]) } });
    };
    L.importer = (j) => {
      connus.clear(); for (const i of j.gardes) { i.plan = i.plan || plan; connus.set(i.id, i); }
      const v = (id) => connus.get(id); L.gen = j.gen; L.sigma = j.sigma; sansMieux = j.sansMieux || 0; L.graine = j.graine; L.terrain = j.terrain; L.duree = j.duree; L.varier = j.varier; L.arbre = j.arbre; L.idees = j.idees || []; L.choix = j.choix || null; L.nom = j.nom;
      L.individus = j.ids.individus.map(v); L.parents = j.ids.parents.map(v); L.record = j.ids.record && v(j.ids.record); L.fondateurs = j.ids.fondateurs.map(v); L.archive = {}; for (const [k, nom, id] of j.ids.archive) L.archive[k] = { nom, individu: v(id) };
      return L;
    };
    return L;
  };
  ML.lignee.depuis = (j) => ML.lignee(j.plan, { graine: j.graine }).importer(j);
}, { travail: true });
