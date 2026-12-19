/* Laboratoire — interface chimie pour la coquille et le moteur d'effets.
   window.LB_REACTIFS[id] = { nom, formule, etat, couleur, opacite, densite, danger:0..3, texte, maison, simulation }
   LBCHIMIE.vide(T?)                           → contenu vide { liquides:[], solides:[], gaz:[], T, pression, marques }
   LBCHIMIE.ajouter(contenu, id, quantite, ctx) → { contenu, effets:[{ type, params, delai }], messages:[], regles:[] }   (mL pour liquides, g pour solides)
   LBCHIMIE.pas(contenu, dt, ctx)              → { contenu, effets, messages }   (dissipation des gaz, retour à la température ambiante, règles thermiques)
   LBCHIMIE.contenuFX(contenu, ctx)            → objet à passer à fx.contenu(id, …) (liquides par phase, solides typés, T, agite, bouche)
   LBCHIMIE.aspectDe(contenu)                  → couleur, trouble, pH, solides, couches pour le dessin
   LBCHIMIE.verifierEtape(contenu, verifie, ctx, journal) → booléen (étape d'expérience atteinte ?)
   LBCHIMIE.verifierTout() → { ok, problemes[] } (tests d'expériences et audit « À la maison »)
   1 dose interne = 10 mL ou 10 g. Les noms de types d'effets sont dans le contrat des effets. */
(function (g) {
  'use strict';
  var L = g.LBCHIMIE, R = L.REACTIFS, DOSE = 10;
  var RE = g.LB_REACTIFS = {};
  Object.keys(R).forEach(function (k) {
    var r = R[k];
    RE[k] = { id: k, nom: r.nom, formule: r.formule, etat: r.etat === 'metal' ? 'solide' : r.etat === 'pate' ? 'liquide' : r.etat, couleur: r.couleur, opacite: Math.max(r.trouble, r.teinte > .3 ? .15 : 0),
      densite: r.dens, danger: r.d[0], pictos: r.d.slice(1), texte: r.note, maison: r.maison, simulation: r.sim || r.d[0] >= 3, produit: r.produit };
  });
  var liquide = function (id) { var r = R[id]; return r && (r.etat === 'liquide' || r.etat === 'pate'); };

  L.vide = function (T) { return { liquides: [], solides: [], gaz: [], T: T == null ? 20 : T, pression: 0, marques: {} }; };
  function vers(c) { // format de A → interne
    var it = {}, add = function (id, v) { it[id] = (it[id] || 0) + v / DOSE; };
    (c.liquides || []).forEach(function (o) { add(o.id, o.volume); });
    (c.solides || []).forEach(function (o) { add(o.id, o.masse); });
    var gz = {}; (c.gaz || []).forEach(function (o) { gz[o.id] = o.dose != null ? o.dose : (o.quantite || 0) / DOSE; });
    return { T: c.T == null ? 20 : c.T, items: it, gaz: gz, pression: c.pression || 0, marques: c.marques || {} };
  }
  function depuis(i) { // interne → format de A
    var o = L.vide(i.T); o.pression = i.pression; o.marques = i.marques;
    Object.keys(i.items).forEach(function (id) {
      var v = i.items[id] * DOSE; if (v < .05 || !R[id]) return;
      if (liquide(id)) o.liquides.push({ id: id, volume: Math.round(v * 10) / 10 }); else o.solides.push({ id: id, masse: Math.round(v * 10) / 10 });
    });
    Object.keys(i.gaz).forEach(function (id) { if (i.gaz[id] > .02) o.gaz.push({ id: id, dose: Math.round(i.gaz[id] * 100) / 100 }); });
    return o;
  }
  /* ---------- traduction vers le contrat des effets (CONTRAT-FX.md §5 et §6) ---------- */
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var POUR_A = { gonfle: 1, texture: 1, etouffe: 1, revele: 1, givre: 1, lampe_lave: 1, bulles_attachees: 1 }; // gestes et décors : rendus par la coquille ou à demander à B
  function foncer(h, k) { var a = parseInt(h.slice(1, 3), 16), b = parseInt(h.slice(3, 5), 16), c = parseInt(h.slice(5, 7), 16); var m = function (v) { v = Math.round(255 - (255 - v) * k); return (v < 16 ? '0' : '') + v.toString(16); }; return '#' + m(a) + m(b) + m(c); }
  function traduire(f, aspect) {
    var p = {}, k, t = f.type;
    for (k in f) if (k !== 'type') p[k] = f[k];
    var d = p.delai; delete p.delai;
    var out;
    switch (t) {
      case 'bulles': out = { type: 'bulles', params: { debit: p.debit, duree: p.duree, taille: p.debit > .7 ? 'moyennes' : 'fines', depuis: p.surface === 'solide' ? 'solides' : /electrode/.test(p.surface || '') ? 'point' : 'fond', gaz: p.gaz, electrode: /electrode/.test(p.surface || '') ? p.surface : undefined } }; break;
      case 'ebullition': out = { type: 'bulles', params: { debit: p.intensite, duree: p.duree, taille: 'grosses', depuis: 'fond' } }; break;
      case 'mousse': out = { type: 'mousse', params: { volume: Math.round(p.hauteur * (p.debordement ? 420 : 200)), duree: Math.min(25, p.duree || 12), couleur: p.couleur === 'contenu' ? foncer(aspect.couleur, .55) : p.couleur, tenue: p.solide ? 999 : 45, rigide: !!p.solide, vapeur: p.gaz === 'vapeur' || p.gaz === 'o2' && p.hauteur > .8 } }; break;
      case 'virage': out = { type: 'transition', params: { front: p.soudain ? 'uniforme' : p.sens === 'diffusion' ? 'vague' : 'point', duree: p.duree, vers: p.vers } }; break;
      case 'diffusion': out = { type: 'transition', params: { front: 'vague', duree: p.duree } }; break;
      case 'fumee': out = { type: 'fumee', params: { sorte: p.gaz === 'vapeur' ? 'vapeur' : p.nappe ? 'brouillard' : /^(no2)$/.test(p.gaz || '') ? 'gaz' : 'fumee', debit: p.densite, chaleur: p.gaz === 'vapeur' ? .6 : 0, couleur: p.couleur, duree: p.duree, depuis: p.source } }; break;
      case 'flamme': out = { type: 'flamme', params: { sel: p.sel || null, couleur: p.sel ? undefined : p.couleur, sorte: p.source === 'bouche' ? 'jet' : p.source === 'spatule' ? 'boule' : 'surface', taille: p.taille, duree: p.duree, translucide: p.translucide } }; break;
      case 'etincelles': out = { type: 'etincelles', params: { nombre: Math.round(p.densite * 140), vitesse: Math.round((p.vitesse || 1) * 320), couleur: p.couleur, temperature: p.rebonds ? 3200 : undefined, sorte: p.rebonds ? 'gerbe' : 'fontaine', duree: p.duree } }; break;
      case 'explosion': out = { type: 'explosion', params: { puissance: p.puissance, couleur: p.couleur, fumee: p.puissance > .3 ? .6 : 0, eclats: p.puissance > .2 } }; break;
      case 'projection': out = { type: 'explosion', params: { puissance: clamp(p.intensite * .22, .05, .3), couleur: p.couleur === 'contenu' ? aspect.couleur : undefined, eclats: true, fumee: 0, gouttes: true } }; break;
      case 'lueur': out = p.eblouissant ? { type: 'flash', params: { duree: Math.min(3, p.duree), couleur: p.couleur, intensite: p.intensite } } : p.volume ? { type: 'luminescence', params: { couleur: p.couleur, intensite: p.intensite, montee: 1.2, descente: 4, duree: p.duree } } : null; break;
      case 'cristaux': out = { type: 'cristallisation', params: { motif: p.cubes ? 'cubes' : p.aiguilles ? 'aiguilles' : p.ramifie ? 'dendrites' : p.front ? 'prismes' : 'prismes', depart: p.front ? 'point' : p.ramifie ? 'parois' : 'fond', couleur: p.couleur, duree: p.duree } }; break;
      case 'oscille': out = { type: 'oscillation', params: { couleurs: [p.couleurA, p.couleurB], periode: p.periode, cycles: Math.round(p.duree / p.periode), front: 'ondes' } }; break;
      case 'bouchon': out = { type: 'bouchon', params: { vitesse: p.puissance } }; break;
      case 'migration': out = { type: 'chromatographie', params: { duree: p.duree, encres: [{ couleur: '#1c1c20', composants: p.bandes.map(function (c, i) { return { couleur: c, rf: .25 + i * .22 }; }) }] } }; break;
      case 'precipite': case 'chaleur': out = null; break; // le précipité est dans le contenu ; la chaleur dans T
      default: out = { type: t, params: p };
    }
    if (out) { Object.keys(out.params).forEach(function (q) { if (out.params[q] === undefined) delete out.params[q]; }); out.delai = d; if (POUR_A[t]) out.pour = 'A'; }
    return out;
  }

  /* Contenu déclaratif pour fx.contenu(id, …) : une phase = un liquide (couleur moyenne), solides typés. */
  var PHASE = function (id, c) { if (id === 'huile') return 'huile'; if (id === 'miel') return 'miel'; if ((id === 'liquide_vaisselle' || id === 'sirop') && (c.items.huile > .05 || c.items.miel > .05)) return id; return 'eau'; };
  var SOL = { zinc: ['morceau'], fer: ['morceau'], cuivre: ['ruban'], ruban_mg: ['ruban'], caco3: ['morceau'], oeuf: ['morceau'], oeuf_nu: ['morceau'], comprime: ['morceau'], raisin: ['morceau'], ours: ['morceau'], glace: ['flotte'], sodium: ['morceau'],
    pbi2: ['precipite', { paillettes: true }], cuoh2: ['precipite'], fe_oh3: ['precipite'], agcl: ['precipite'], mno2: ['precipite'], caseine: ['gel'], carbone: ['poudre'], mgo: ['poudre'],
    cristaux: ['cristaux', { motif: 'prismes' }], ag: ['cristaux', { motif: 'arbre' }], cu_depot: ['cristaux', { motif: 'dendrites' }], fe_fondu: ['morceau'], alu_oxyde: ['morceau'], verre_fondu: ['morceau'] };
  L.contenuFX = function (contenu, ctx) {
    ctx = ctx || {}; var i = vers(contenu), A = L.aspect(i), phases = {}, out = { liquides: [], solides: [], T: contenu.T, ebullition: i.items.ethanol > .3 && !(i.items.eau > .1) ? 78 : 100, agite: ctx.agite ? 1 : 0, barreau: !!ctx.barreau, bouche: !!ctx.ferme };
    Object.keys(i.items).forEach(function (id) {
      var r = R[id], v = i.items[id]; if (!r || v < .005) return;
      if (r.etat === 'liquide' || r.etat === 'pate') { var ph = PHASE(id, i); (phases[ph] = phases[ph] || { ids: [], vol: 0, dens: 0 }); phases[ph].ids.push(id); phases[ph].vol += v; phases[ph].dens += r.dens * v; }
    });
    Object.keys(phases).forEach(function (ph) {
      var P = phases[ph], a = L.aspect(i, { liquides: P.ids, sansSolutes: ph !== 'eau' }), visq = P.ids.indexOf('miel') >= 0 ? .9 : P.ids.indexOf('oobleck') >= 0 ? .8 : 0;
      var fluo = null, fl = 0; if (i.items.fluoresceine > .03 && ctx.uv) { fluo = '#b5ff20'; fl = 1; }
      out.liquides.push({ id: ph, volume: Math.round(P.vol * DOSE * 10) / 10, couleur: a.couleur, opacite: Math.round(a.trouble * 100) / 100, phase: ph, densite: Math.round(P.dens / P.vol * 100) / 100, visqueux: visq, fluo: fluo || undefined, fluoForce: fl || undefined });
    });
    A.solides.forEach(function (s) { var m = SOL[s.id] || ['poudre'], o = { id: s.id, type: m[0], masse: Math.round(s.dose * DOSE * 10) / 10, couleur: s.couleur }; if (m[1]) Object.assign(o, m[1]); if (m[0] === 'precipite') o.sedimente = 25; out.solides.push(o); });
    Object.keys(i.items).forEach(function (id) { var r = R[id]; if (r && r.produit && SOL[id] && !A.solides.some(function (s) { return s.id === id; })) { /* déjà compté */ } });
    return out;
  };

  function sortie(res, nouveau) {
    var effets = [], messages = [], regles = [], asp = L.aspect(vers(nouveau));
    res.evenements.forEach(function (ev) {
      regles.push(ev.regle);
      ev.fx.forEach(function (f) { var o = traduire(f, asp); if (!o) return; if (o.delai == null) o.delai = ev.t; o.regle = ev.regle; if (ev.son) o.son = ev.son; if (ev.noir) o.noir = true; effets.push(o); });
      if (ev.obs && messages.indexOf(ev.obs) < 0) messages.push(ev.obs);
    });
    return { contenu: nouveau, effets: effets, messages: messages, regles: regles };
  }
  L.ajouter = function (contenu, id, quantite, ctx) {
    ctx = ctx || {}; var i = vers(contenu);
    if (!R[id]) return { contenu: contenu, effets: [], messages: ['Produit inconnu.'], regles: [] };
    i.items[id] = (i.items[id] || 0) + quantite / DOSE;
    var res = L.reagir(i, ctx);
    return sortie(res, depuis(res.contenu));
  };
  L.pas = function (contenu, dt, ctx) {
    ctx = ctx || {}; var i = vers(contenu); if (ctx.T != null) i.T = ctx.T;
    var res = L.reagir(i, ctx); var c = L.dissiper(res.contenu, dt, ctx);
    return sortie(res, depuis(c));
  };
  L.aspectDe = function (contenu) {
    var i = vers(contenu), a = L.aspect(i); a.couches = L.couches(i, !!contenu.agite); return a;
  };
  L.verifierEtape = function (contenu, v, ctx, journal) {
    if (!v) return true; var i = vers(contenu); journal = journal || [];
    if (v.contient) for (var k = 0; k < v.contient.length; k++) if ((i.items[v.contient[k]] || 0) < .03) return false;
    if (v.regle && journal.indexOf(v.regle) < 0) return false;
    if (v.T && v.T.min != null && contenu.T < v.T.min) return false;
    if (v.effet && journal.indexOf(v.effet) < 0) return false;
    return true;
  };

  /* Tests : chaque expérience déclenche ce qu'elle annonce ; audit de sécurité de « À la maison ». */
  L.verifierTout = function () {
    var pb = [], X = g.LB_EXPERIENCES || [], n = { serieux: 0, fou: 0, maison: 0 };
    var interdits = /javel|chlore|flamme|bougie|bunsen|allum|feu\b|acide chlorhydrique|soude|ammoniaque|sodium|nitrate|mélange explosif/i;
    X.forEach(function (x) {
      n[x.categorie]++;
      ['id', 'titre', 'resume', 'observe', 'pourquoi', 'histoire', 'etapes', 'securite'].forEach(function (k) { if (x[k] == null || x[k] === '') pb.push(x.id + ' : champ ' + k + ' manquant'); });
      if (x.essai) {
        var i = { T: x.essai.T == null ? 20 : x.essai.T, items: Object.assign({}, x.essai.items), gaz: {}, pression: 0, marques: {} };
        var res = L.reagir(i, x.essai.ctx || {}), vus = res.evenements.map(function (e) { return e.regle; });
        (x.essai.attendu || []).forEach(function (a) { if (vus.indexOf(a) < 0) pb.push(x.id + ' : règle « ' + a + ' » non déclenchée (' + vus.join(',') + ')'); });
      }
      x.materiel.forEach(function (m) { if (m.indexOf('reactif:') === 0 && !R[m.slice(8)]) pb.push(x.id + ' : réactif inconnu ' + m); });
      x.etapes.forEach(function (s) { if (s.verifie && s.verifie.regle && !L.REGLES.some(function (r) { return r.id === s.verifie.regle; })) pb.push(x.id + ' : règle inconnue ' + s.verifie.regle); });
      if (x.danger >= 3 && !x.simulation_seule) pb.push(x.id + ' : danger 3 sans simulation_seule');
      if (x.categorie === 'maison') {
        if (x.danger > 1) pb.push(x.id + ' : danger trop élevé pour la maison');
        if (!x.liste_courses || !x.liste_courses.length) pb.push(x.id + ' : liste de courses manquante');
        if (!x.securite || (x.danger >= 1 && !x.securite.length)) pb.push(x.id + ' : consignes de sécurité manquantes');
        if (x.simulation_seule) pb.push(x.id + ' : simulation_seule inattendu');
        x.materiel.forEach(function (m) { if (m.indexOf('reactif:') === 0) { var r = R[m.slice(8)]; if (!r || !r.maison || r.sim || r.d[0] > 1) pb.push(x.id + ' : produit non domestique ' + m); } });
        Object.keys((x.essai && x.essai.items) || {}).forEach(function (k) { if (!R[k].maison) pb.push(x.id + ' : essai avec produit non domestique ' + k); });
        if (x.essai && x.essai.ctx && x.essai.ctx.flamme) pb.push(x.id + ' : flamme interdite à la maison');
        var txt = x.etapes.map(function (s) { return s.texte; }).concat(x.liste_courses).join(' ').replace(/(pas de|jamais de|sans) flamme/gi, '');
        if (interdits.test(txt)) pb.push(x.id + ' : mot interdit dans les étapes (' + (txt.match(interdits) || [])[0] + ')');
        (L.reagir({ T: 20, items: x.essai.items, gaz: {}, pression: 0, marques: {} }, x.essai.ctx || {}).evenements).forEach(function (e) { if (e.danger > 1) pb.push(x.id + ' : règle de danger ' + e.danger + ' (' + e.regle + ')'); });
        if (x.danger >= 1 && !x.mineur_avec_adulte && x.danger > 0) pb.push(x.id + ' : mention adulte requise');
        var m = x.securite.join(' ') + ' ' + x.etapes.map(function (s) { return s.texte; }).join(' ');
        if (x.mineur_avec_adulte && !/mineur|adulte/i.test(m)) pb.push(x.id + ' : mention mineur/adulte absente du texte');
      }
    });
    if (n.serieux + n.fou + n.maison < 30) pb.push('moins de 30 expériences');
    if (n.maison < 10) pb.push('moins de 10 expériences À la maison');
    return { ok: !pb.length, problemes: pb, compte: n };
  };
})(typeof window !== 'undefined' ? window : globalThis);
