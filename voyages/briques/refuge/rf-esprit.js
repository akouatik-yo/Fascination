/* Le refuge vivant — rf-esprit.js (agent E) : besoins, humeur, mémoire, relations, choix des activités, parole et écoute.

   RF.esprit.pas(dt, monde, decor)       besoins et humeur de chacun, écoute, choix d'activité (chacun réfléchit à son tour)
   RF.esprit.toucher(c, geste, info)     l'enfant : 'caresse' | 'chatouille' | 'appel' (info = point au sol) | 'fruit' | 'reveil'
                                         | 'pose' (info { lacet } ou { vers }) | 'tiens' | 'tapote' | 'chatouille-vite' | 'masse' | 'retourne'
   RF.esprit.parler(monde, decor, c, acte, o)  un énoncé (o = { cible, objet, lieu, intensite }) : RF.langue.dire, puis
                                          RF.voix.jouer, puis chaque auditeur à portée passe par RF.langue.entendre et
                                          réagit à ce qu'IL a compris (rien s'il n'a pas compris)
   RF.esprit.lien(a, b) → { fam, ami, amour, conf, resp, jeu, lecon }   relation de a vers b (c.relations[b.id])
   RF.esprit.intention(c) → { activite, cible, libelle }                pour la fiche (aucun mot de la langue)
   RF.esprit.ACTES : les actes de parole utilisés (sens stable de chaque énoncé) et la réaction qu'ils déclenchent

   Besoins (c.besoins, 0 = manque, 1 = comblé) : nourriture, repos, securite, affection, jeu, curiosite, estime.
   Humeur (c.humeur, 0..1) : plaisir, eveil. Mémoire : c.memoire = { episodes: [≤ 32], sources: { id: confiance } }.
   Compétences (c.competences, 0..1) nées de la pratique : cueillir, guetter, creuser, soigner, conter, eclairer, enseigner, danser.
   c.etat : clé de l'activité (libellés enfant dans RF.esprit.LIBELLES). Transitoire : c._a (activité), c._p (projet de groupe),
   c._forme (formes voulues, lues par rf-mouvement), c._ouie (énoncés compris en attente de réaction). */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
  const D2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
  const D = (a, b) => Math.sqrt(D2(a, b));

  // ---------- hasard à graine du monde (état sérialisé dans monde.societe.alea) ----------
  function alea(monde) {
    if (!monde._rng) {
      const g = RF.PCG ? RF.PCG((monde.graine || 1) * 7919 + 17) : null;
      if (g && monde.societe && Array.isArray(monde.societe.alea)) g.reprendre(monde.societe.alea);
      Object.defineProperty(monde, '_rng', { value: g || { suivant: Math.random, entier: (n) => Math.floor(Math.random() * n), entre: (a, b) => a + (b - a) * Math.random(), choisir: (l) => l[Math.floor(Math.random() * l.length)], etat: () => null }, enumerable: false, configurable: true, writable: true });
    }
    return monde._rng;
  }

  // ---------- le temps (monde.temps = { t, jour, heure }) ----------
  const dureeJour = () => RF.JOUR_SECONDES || 90;
  function moment(monde) {
    const h = monde.temps ? ((monde.temps.heure ?? (monde.temps.jour % 1)) % 1 + 1) % 1 : .4;
    // une longue journée (600 s) puis une courte nuit (120 s) ; le soir : veillée, puis retour au nid
    return { h, nuit: h < .2 || h > .85, aube: h >= .2 && h < .27, soir: h >= .73 && h <= .85, midi: h > .45 && h < .6, jour: h >= .2 && h <= .85 };
  }

  // ---------- relations ----------
  function lien(a, b) {
    const id = typeof b === 'string' ? b : b.id;
    a.relations = a.relations || {};
    let r = a.relations[id];
    if (!r) r = a.relations[id] = { fam: 0, ami: 0, amour: 0, conf: .3, resp: .3, jeu: 0, lecon: 0 };
    return r;
  }
  function renforcer(a, b, champ, v, retour = .8) {
    if (!a || !b || a === b) return;
    const r = lien(a, b); r[champ] = clamp(r[champ] + v);
    if (champ !== 'fam') r.fam = clamp(r.fam + Math.abs(v) * .3);
    if (retour) { const s = lien(b, a); s[champ] = clamp(s[champ] + v * retour * (.7 + (b.traits.sociabilite || .5) * .5)); if (champ !== 'fam') s.fam = clamp(s.fam + Math.abs(v) * .3); }
  }
  // L'amour : entre grands, jamais entre un parent et son petit ni entre petits d'une même mitose.
  // Frères et sœurs : nés de la même mitose (même portée), ou élevés ensemble par le même parent (âges proches).
  function peutAimer(a, b) {
    if (a.stade === 'juvenile' || b.stade === 'juvenile' || a.parent === b.id || b.parent === a.id) return false;
    if (a.portee != null && a.portee === b.portee) return false;
    if (a.parent && a.parent === b.parent && Math.abs(a.age - b.age) < 12) return false;
    return true;
  }
  // Un fusionné peut se fondre de nouveau après un temps de repos : quand ses petits sont devenus grands.
  function auRepos(monde, c) {
    if (!c.fusion || c.derniereNaissance == null) return false;
    const AGE = (RF.societe && RF.societe.AGE_ADULTE) || 20;
    if ((Number.isFinite(monde.temps.vie) ? monde.temps.vie : monde.temps.jour) - c.derniereNaissance < AGE * .75) return true;
    return monde.creatures.some((o) => o.parent === c.id && o.stade === 'juvenile' && !o._absent);
  }
  // Deux adultes qui s'aiment d'amour (une seule fois par couple) : la chronique le raconte.
  function amoureux(monde, a, b) {
    const r = lien(a, b), s = lien(b, a);
    if (r.amour > .45 && s.amour > .45 && !r.dit && a.stade !== 'juvenile' && b.stade !== 'juvenile') {
      r.dit = s.dit = 1;
      if (RF.societe && RF.societe.noter) RF.societe.noter(monde, 'amour', [a.id, b.id], a.nom + ' et ' + b.nom + ' s\u2019aiment d\u2019amour tendre.', 2, { lieu: { x: a.x, y: a.y, z: a.z } });
    }
  }
  // Oubli très lent des liens faibles (garde les relations creuses en mémoire).
  function oublierLiens(c, dtJours) {
    if (!c.relations) return;
    for (const id in c.relations) {
      const r = c.relations[id];
      r.ami = Math.max(0, r.ami - .01 * dtJours * (r.ami < .3 ? 1 : .3));
      r.jeu = Math.max(0, r.jeu - .05 * dtJours);
      if (r.fam < .02 && r.ami < .02 && r.amour < .02 && r.lecon < .02) delete c.relations[id];
    }
  }

  // ---------- mémoire épisodique ----------
  function souvenir(c, quoi, qui, plaisir, monde) {
    c.memoire = c.memoire || { episodes: [], sources: {} };
    const e = c.memoire.episodes;
    e.push({ j: Math.round((monde && monde.temps ? monde.temps.jour : 0) * 100) / 100, quoi, qui: qui || null, p: Math.round(plaisir * 100) / 100 });
    if (e.length > 32) e.shift();
  }

  // ---------- parole ----------
  // Acte → { portee (unités), reaction (ce que fait l'auditeur qui a compris) }. Le sens de chaque énoncé est stable.
  const ACTES = {
    'appeler-festin': { portee: 30, fort: true },   // la bauge est pleine, tout le monde vient
    'avertir': { portee: 26, fort: true },          // pluie ou vent qui arrive : on rentre au nid
    'rentrer': { portee: 9 },                       // c'est l'heure du nid (parent → petits, ancien → village)
    'reveiller': { portee: 8 },
    'inviter': { portee: 7 },                       // viens jouer (à quelqu'un)
    'accepter': { portee: 6 }, 'refuser': { portee: 6 },
    'saluer': { portee: 5 },
    'consoler': { portee: 4 },
    'gronder': { portee: 7 },                       // rappel de la règle à un voyou
    'pardonner': { portee: 5 },
    'aimer': { portee: 4 },                         // déclaration, chant à deux
    'demander': { portee: 5 }, 'donner': { portee: 5 }, 'remercier': { portee: 5 },
    'montrer': { portee: 6 },                       // enseigner une découverte (objet = clé)
    'raconter': { portee: 9 },                      // conte d'une découverte
    'appeler': { portee: 14, fort: true },          // appeler quelqu'un par son nom : il vient
    'accueillir': { portee: 12 },                   // bienvenue au nouveau-né, au voyageur
    'chanter': { portee: 14 },                      // chant d'un rite
    'indiquer': { portee: 8 },                      // des fruits là-bas (lieu)
    'surprendre': { portee: 4 }, 'rire': { portee: 6 },
    'quitter': { portee: 10 },                      // au revoir, je pars en voyage
    'rassembler': { portee: 20, fort: true },       // conseil, veillée : venez en cercle
    'ouvrir-festin': { portee: 14, fort: true },    // les petits, à vous : on saute dans la bauge
    'tour-festin': { portee: 12 },                  // à ton tour (et à ton groupe) de passer à la bauge
  };
  const CONCEPTS = {
    'appeler-festin': ['bauge', 'plein', 'tous', 'venir'], 'avertir': ['attention', 'objet', 'nid'], 'rentrer': ['nid', 'venir'],
    'reveiller': ['soleil', 'debout'], 'inviter': ['toi', 'jouer'], 'accepter': ['oui'], 'refuser': ['non'], 'saluer': ['bonjour'],
    'consoler': ['doux', 'ami'], 'gronder': ['non', 'regle'], 'pardonner': ['ami', 'encore'], 'aimer': ['toi', 'amour'],
    'demander': ['fruit', 'moi'], 'donner': ['fruit', 'toi'], 'remercier': ['bien'], 'montrer': ['regarder', 'objet'],
    'raconter': ['ancien', 'objet'], 'appeler': ['nom', 'venir'], 'accueillir': ['petit', 'nous'], 'chanter': ['chant', 'objet'],
    'indiquer': ['fruit', 'la-bas'], 'surprendre': ['hop'], 'rire': ['joie'], 'quitter': ['moi', 'partir'], 'rassembler': ['tous', 'cercle'],
    'ouvrir-festin': ['petit', 'manger'], 'tour-festin': ['toi', 'manger'],
  };
  // Sons et cris sans mots (rf-son, rf-voix), jamais pendant les jours simulés d'un coup.
  function sonner(monde, f, ...args) { try { if (!monde._muet && RF.son && typeof RF.son[f] === 'function' && !RF.son._bouchon) RF.son[f](...args); } catch (e) { /* son absent */ } }
  function cri(monde, c, genre, force) { try { if (!monde._muet && RF.voix && typeof RF.voix.cri === 'function' && !RF.voix._bouchon) RF.voix.cri(c, genre, force ?? .7); } catch (e) { /* voix absente */ } }

  function emettre(type, evt) { try { if (RF.emit) RF.emit(type, evt); } catch (e) { /* abonné fautif */ } }

  function parler(monde, decor, c, acte, o) {
    o = o || {};
    if (!c || c._absent) return null;
    const def = ACTES[acte] || { portee: 6 };
    const cadre = {
      acte, sens: acte, concepts: (CONCEPTS[acte] || []).map((k) => (k === 'objet' ? (o.objet || 'chose') : k === 'nom' && o.cible ? 'nom:' + (o.cible.nom || o.cible) : k)),
      cible: o.cible ? (o.cible.id || o.cible) : null, objet: o.objet || null,
      lieu: o.lieu ? 'labas' : null, vers: o.lieu ? { x: o.lieu.x, z: o.lieu.z } : null, melodie: acte === 'chanter' && o.objet ? [o.objet] : undefined,
      intensite: clamp(o.intensite ?? (def.fort ? .85 : .5)), humeur: c.humeur, monde,
    };
    let e = null;
    try { e = RF.langue && RF.langue.dire ? RF.langue.dire(c, cadre) : null; } catch (err) { e = null; }
    if (!e || typeof e !== 'object') e = { sons: [], geste: null, duree: .6 };
    if (!e.acte) e.acte = acte;
    if (!e.sens) e.sens = acte;
    if (e.locuteur == null) e.locuteur = c.id;
    if (e.cible == null && cadre.cible) e.cible = cadre.cible;
    if (e.objet == null && cadre.objet) e.objet = cadre.objet;
    if (e.x == null) { e.x = c.x; e.z = c.z; }
    if (o.source) e.source = o.source;
    const portee = Math.max(+e.portee || 0, def.portee) * (c.dans != null ? .7 : 1);
    // le corps parle aussi : geste (formes) et teinte, le temps de l'énoncé
    c._dit = { acte, t: Math.max(.4, +e.duree || .6), t0: 0, e, geste: lireGeste(e.geste) };
    const S = monde.societe;
    if (S) { const st = S.stats.paroles[acte] || (S.stats.paroles[acte] = { dits: 0, entendus: 0, compris: 0 }); st.dits++; }
    emettre('parole', { acteurs: e.cible ? [c.id, e.cible] : [c.id], lieu: { x: c.x, y: c.y, z: c.z }, enonce: e });
    try { if (RF.voix && RF.voix.jouer && !monde._muet) RF.voix.jouer(e, c); } catch (err) { /* voix absente */ }
    // les auditeurs
    const idx = index(monde);
    const g = alea(monde);
    for (const a of monde.creatures) {
      if (a === c || a._absent) continue;
      const d2 = D2(a, c);
      let p = portee;
      if ((a.dans ?? null) !== (c.dans ?? null)) p *= .6;
      if (d2 > p * p) continue;
      if (a.dort && !def.fort && acte !== 'reveiller' && !(acte === 'appeler' && e.cible === a.id)) continue;
      let r = null;
      try { r = RF.langue && RF.langue.entendre ? RF.langue.entendre(a, e) : { compris: true, acte }; } catch (err) { r = null; }
      const sens = comprendre(r);
      if (S) { const st = S.stats.paroles[acte]; st.entendus++; if (sens === acte) st.compris++; }
      if (!sens) { (a._ouie = a._ouie || []).push({ sens: null, acte, de: c.id, t: .4 + g.suivant() * .5, e }); continue; }
      const pourMoi = r && r.pourMoi != null ? r.pourMoi : (!e.cible || e.cible === a.id);
      (a._ouie = a._ouie || []).push({ sens, de: c.id, pourMoi, t: .25 + g.suivant() * .7 * (1 - (a.traits.energie || .5) * .5), e, objet: e.source || (r && r.objet) || e.objet, lieu: o.lieu || null });
      if (a._ouie.length > 6) a._ouie.shift();
    }
    void idx;
    return e;
  }
  // Ce que l'auditeur a compris : le nom de l'acte (ou null). Accepte plusieurs formes de réponse de RF.langue.entendre.
  function comprendre(r) {
    if (!r) return null;
    if (typeof r === 'string') return ACTES[r] ? r : null;
    if (r.compris === false) return null;
    const s = r.reaction || r.acte || r.sens;
    if (typeof s === 'string' && ACTES[s]) return s;
    if (Array.isArray(r.concepts)) {
      let best = null, bs = 0;
      for (const k in CONCEPTS) { const l = CONCEPTS[k]; let n = 0; for (const x of l) if (r.concepts.includes(x)) n++; const sc = n / l.length; if (sc > bs) { bs = sc; best = k; } }
      return bs >= .6 ? best : null;
    }
    return null;
  }
  function lireGeste(g) {
    if (!g) return null;
    const f = {};
    const un = (x, w = .6) => { if (typeof x === 'string') f[x] = Math.max(f[x] || 0, w); else if (x && (x.forme || x.nom)) f[x.forme || x.nom] = Math.max(f[x.forme || x.nom] || 0, +x.poids || +x.w || w); };
    if (Array.isArray(g)) g.forEach((x) => un(x)); else if (typeof g === 'string') un(g); else if (typeof g === 'object') { if (g.forme || g.nom) un(g); else for (const k in g) if (typeof g[k] === 'number') f[k] = g[k]; }
    return Object.keys(f).length ? f : null;
  }

  // ---------- index et contexte ----------
  function index(monde) {
    if (!monde._index || monde._indexN !== monde.creatures.length || monde._indexRef !== monde.creatures) {
      const m = new Map(); for (const c of monde.creatures) m.set(c.id, c);
      Object.defineProperty(monde, '_index', { value: m, enumerable: false, configurable: true, writable: true });
      Object.defineProperty(monde, '_indexN', { value: monde.creatures.length, enumerable: false, configurable: true, writable: true });
      Object.defineProperty(monde, '_indexRef', { value: monde.creatures, enumerable: false, configurable: true, writable: true });
    }
    return monde._index;
  }
  function invalider(monde) { if (monde._index) monde._indexN = -1; }
  function trouver(monde, id) {
    if (id == null) return null;
    let c = index(monde).get(id);
    if (!c || c.id !== id) { invalider(monde); c = index(monde).get(id); }
    return c || null;
  }
  function famille(monde, c) { return (monde.familles || []).find((f) => f.id === c.famille) || null; }
  function maCellule(monde, decor, c) {
    const nav = RF.mouvement && RF.mouvement.navigation(decor);
    if (!nav || !nav.cellules.length) return null;
    const f = famille(monde, c);
    const k = f && Number.isInteger(f.cellule) ? f.cellule : Math.abs(hash(c.id));
    return nav.cellules[k % nav.cellules.length];
  }
  function hash(s) { let h = 0; s = String(s); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }
  const comp = (c, k) => (c.competences && c.competences[k]) || 0;
  function pratiquer(c, k, v = .02) { c.competences = c.competences || {}; c.competences[k] = clamp((c.competences[k] || 0) + v * (1 - (c.competences[k] || 0) * .6)); }
  const connait = (c, cle) => !!(c.savoirs && c.savoirs[cle] > .1);
  const libre = (c) => !c._absent && !c._p && !c.dort && !c.mitose && !c.fusionEnCours;
  const MV = () => RF.mouvement;

  // ---------- les sources de fruits ----------
  const FRUITS = { datte: '#b8662a', figue: '#a8325c', pomme: '#cfae3a', mure: '#3b1f4a', merise: '#9b1b2a', prune: '#5a2a6a', coing: '#ddbf45', sureau: '#2c1a3c', melon: '#e3b043', baie: '#8a2040' };
  function fruitDe(s) {
    const t = String(s.fruit || s.type || '').toLowerCase();
    for (const k in FRUITS) if (t.includes(k)) return k;
    if (/dattier|palm/.test(t)) return 'datte'; if (/figuier|barbarie|cactus/.test(t)) return 'figue'; if (/pommier/.test(t)) return 'pomme';
    if (/murier|ronce/.test(t)) return 'mure'; if (/merisier|cerisier/.test(t)) return 'merise'; if (/prunier/.test(t)) return 'prune';
    if (/coloquinte/.test(t)) return 'melon'; if (/eau|source|ruisseau|mare/.test(t)) return null;
    return ['pomme', 'baie', 'figue'][Math.abs(hash(s.id)) % 3];
  }
  // Une source « en hauteur » (dattes perchées) demande de savoir empiler des galets ; un arbre dont le décor donne
  // un point de cueillette au sol est à portée de tous.
  function sourceHaute(s, decor) {
    if (s.haut) return true;
    if ((s.cueillette && s.cueillette.length) || Number.isInteger(s.point)) return false;
    const p = MV().P3(s.pos); return !!p && p.y - (MV().sol(decor, p.x, p.z) || 0) > 1.6;
  }
  function sourcesFruit(decor) { return (decor && decor.sources || []).filter((s) => fruitDe(s)); }

  // ---------- les activités ----------
  // Chaque activité : score(c, x) → nombre ; debut(c, x, a) → false si impossible ; pas(c, x, a, dt) → true quand c'est fini.
  const A = {};
  const aller = (c, x, but, o) => MV().aller(c, but, o, x.decor);
  const arrive = (c) => MV().arrive(c);

  // Une place à soi dans la chambre familiale : les petits dans la chambre des petits (s'il y en a une), les grands
  // sur les places du plancher, chacun la sienne (rang dans la famille) pour que la famille se blottisse sans s'empiler.
  function placeAuNid(monde, decor, c, cel) {
    if (!cel) return null;
    const f = famille(monde, c);
    const rang = f ? Math.max(0, f.membres.indexOf(c.id)) : Math.abs(hash(c.id));
    // les places les plus proches du centre d'abord : la famille se serre au milieu de sa chambre
    if (!cel._placesTriees) Object.defineProperty(cel, '_placesTriees', { value: cel.places.slice().sort((p, q) => D2(p, cel.centre) - D2(q, cel.centre)), enumerable: false });
    const pl = cel._placesTriees;
    if (rang >= pl.length && cel.petits && cel.petits.length && c.stade === 'juvenile') return cel.petits[rang % cel.petits.length];
    return pl.length ? pl[rang % pl.length] : cel.centre;
  }
  function allerAuNid(c, x, a, vitesse) {
    const cel = maCellule(x.monde, x.decor, c); a.cel = cel;
    const p = placeAuNid(x.monde, x.decor, c, cel);
    if (cel && p) aller(c, x, { cellule: cel.id, point: p }, { vitesse: vitesse || .9, proche: .15 });
    else if (cel) aller(c, x, { cellule: cel.id }, { vitesse: vitesse || .9 });
    return cel;
  }
  A.dormir = {
    score: (c, x) => (x.m.nuit ? 2.2 + (1 - c.besoins.repos) : Math.pow(1 - c.besoins.repos, 2) * 1.6 + (c.stade === 'juvenile' && x.m.midi ? .55 + (c.age < 10 ? .4 : 0) : 0)),   // sieste des petits au nid
    debut(c, x, a) { allerAuNid(c, x, a, x.m.nuit || x.m.soir ? 1.7 : .9); return true; },
    pas(c, x, a, dt) {
      if (a.phase === 0) {
        if (arrive(c) && (c.dans != null || !a.cel || a.t > 90)) { a.phase = 1; a.t = 0; c.dort = true; c._blotti = true; }
        else if (arrive(c) || a.t > 45 && !a.relance) { a.relance = true; allerAuNid(c, x, a, 1.1); }
        return false;
      }
      c._forme = { galette: .8 };
      if (c.besoins.repos > .97 && !x.m.nuit && a.t > 8) { c.dort = false; c._blotti = false; return true; }
      if (x.m.aube && c.besoins.repos > .8 && x.g.suivant() < dt * .3) { c.dort = false; c._blotti = false; return true; }
      return false;
    },
    fin(c) { c.dort = false; c._blotti = false; },
  };

  // Garder les petits à la maison : le fusionné reste au nid avec ses juvéniles (toilette, câlins, portage).
  A.garder = {
    score(c, x) {
      if (!c.fusion || x.m.nuit) return 0;
      let n = 0; for (const o of x.monde.creatures) if (o.parent === c.id && o.stade === 'juvenile' && !o._absent) n++;
      return n ? .75 + n * .25 + (1 - c.besoins.affection) * .3 : 0;
    },
    debut(c, x, a) { allerAuNid(c, x, a); a.duree = 40 + x.g.suivant() * 35; return !!a.cel; },
    pas(c, x, a, dt) {
      if (a.phase === 0) {
        if (arrive(c) || a.t > 60) {
          a.phase = 1; a.t = 0;
          // les petits qui ne font rien d'important rentrent avec lui
          for (const o of x.monde.creatures) if (o.parent === c.id && o.stade === 'juvenile' && !o._p && !o.dort && (!o._a || ['suivre', 'errer', 'jouer', 'explorer', 'inviter'].includes(o._a.type))) { finir(o, x); const b = { type: 'calin', phase: 0, t: 0, o: c.id }; if (A.calin.debut(o, x, b)) { o._a = b; o.etat = 'calin'; } }
        }
        return false;
      }
      c._forme = a.t % 8 < 4 ? { vague: .5 } : { coeur: .35, galette: .2 };
      c._blotti = true; c._ronronT = .5;
      // à la maison, le parent montre aux petits ce qu'il sait (une découverte)
      if ((a.lecon = (a.lecon ?? 6) - dt) <= 0) {
        a.lecon = 10 + x.g.suivant() * 8;
        const mes = Object.keys(c.savoirs || {}).filter((k) => c.savoirs[k] > .3);
        const petit = x.monde.creatures.find((o) => o.parent === c.id && o.stade === 'juvenile' && !o.dort && D(o, c) < 2.5 && mes.some((k) => !connait(o, k)));
        if (petit) {
          const k = mes.filter((k) => !connait(petit, k))[0];
          parler(x.monde, x.decor, c, 'montrer', { cible: petit, objet: k });
          a.eleve = petit.id; a.cle = k; a.tLecon = 3;
        }
      }
      if (a.tLecon > 0 && (a.tLecon -= dt) <= 0) {
        const el = trouver(x.monde, a.eleve);
        if (el && RF.culture) { RF.culture.apprendre(x.monde, el, a.cle, el._compris === 'montrer' ? .5 : .2, c); renforcer(c, el, 'lecon', .15); pratiquer(c, 'enseigner', .03); }
      }
      c.besoins.affection = clamp(c.besoins.affection + dt * .01);
      return a.t > a.duree;
    },
    fin(c) { c._blotti = false; },
  };
  // Câlin au nid (un petit avec son parent, ou des petits de la même famille) : on se serre, on ronronne.
  A.calin = {
    score(c, x) {
      if (x.m.nuit || c.stade !== 'juvenile' || !c.parent) return 0;
      const p = trouver(x.monde, c.parent);
      return p && p._a && p._a.type === 'garder' && p._a.phase === 1 ? 1.2 : .12 * (1 - c.besoins.affection);
    },
    debut(c, x, a) { allerAuNid(c, x, a); a.duree = 15 + x.g.suivant() * 20; return !!a.cel; },
    pas(c, x, a, dt) {
      if (a.phase === 0) { if (arrive(c) || a.t > 60) { a.phase = 1; a.t = 0; } return false; }
      c._forme = { boule: .4, coeur: .25 }; c._blotti = true; c._ronronT = .5;
      c.besoins.affection = clamp(c.besoins.affection + dt * .02); c.besoins.securite = clamp(c.besoins.securite + dt * .02);
      if (a.t > 3 && a.t % 6 < dt && x.g.suivant() < .4) MV().sauter(c, .12);   // petits sauts de joie
      return a.t > a.duree;
    },
    fin(c) { c._blotti = false; },
  };
  // Réserve : quand la bauge est pleine, on rapporte un fruit au nid (la réserve de la famille, au fond de la chambre).
  A.reserve = {
    score(c, x) {
      const b = x.monde.bauge; if (!b || x.m.nuit || c.stade === 'juvenile' || b.fruits < b.capacite || !x.sources.length) return 0;
      const cel = maCellule(x.monde, x.decor, c); if (!cel) return 0;
      const r = (x.S.reserves = x.S.reserves || {})[cel.id] || 0;
      return r >= 3 ? 0 : .5 * (.6 + c.traits.prudence);
    },
    debut(c, x, a) { const s = x.sources.filter((s) => (x.S.sources[s.id] || {}).fruits >= 1)[0]; if (!s) return false; a.src = s; aller(c, x, { source: s.id }, { proche: .45 }); return true; },
    pas(c, x, a) {
      if (a.phase === 0) { if (arrive(c) || a.t > 45) { const st = x.S.sources[a.src.id]; if (!st || st.fruits < 1) return true; st.fruits -= 1; c.porte = { fruit: fruitDe(a.src), n: 1 }; a.phase = 1; a.t = 0; const cel = maCellule(x.monde, x.decor, c); a.cel = cel; if (cel) aller(c, x, { cellule: cel.id, place: 0 }); } return false; }
      c._forme = { coupe: .85 };
      if (arrive(c) || a.t > 60) {
        c.porte = null;
        if (a.cel) { const R = (x.S.reserves = x.S.reserves || {}); R[a.cel.id] = (R[a.cel.id] || 0) + 1; emettre('reserve', { acteurs: [c.id], cellule: a.cel.id, fruits: R[a.cel.id], lieu: { x: c.x, y: c.y, z: c.z } }); }
        return true;
      }
      return false;
    },
    fin(c) { c.porte = null; },
  };

  A.abri = {   // pluie ou vent : on file au nid le plus proche (ou dans la salle commune), serrés les uns contre les autres
    score: () => 0,
    debut(c, x, a) {
      const nav = MV().navigation(x.decor); if (!nav) return false;
      const l = nav.commune ? nav.cellules.concat([nav.commune]) : nav.cellules;
      let best = null, bd = Infinity;
      const mien = maCellule(x.monde, x.decor, c);
      for (const cel of l) { const d = D(c, cel.entree) + Math.abs((c.y || 0) - cel.sol) * 2 - (cel === mien ? 8 : 0); if (d < bd) { bd = d; best = cel; } }   // sa propre chambre si elle n'est pas trop loin
      if (!best) return false;
      a.cel = best;
      const p = best === mien ? placeAuNid(x.monde, x.decor, c, best) : null;
      aller(c, x, p ? { cellule: best.id, point: p } : { cellule: best.id }, { vitesse: 1.7, proche: .2 }); return true;
    },
    pas(c, x, a) {
      if (a.phase === 0) { if (arrive(c) || a.t > 45) { a.phase = 1; a.t = 0; c._blotti = true; } return false; }
      c._forme = { boule: .6 };
      const met = x.monde.meteo;
      return (!met || met.type === 'beau') && !met.annonce && a.t > 3;
    },
    fin(c) { c._blotti = false; },
  };

  A.cueillir = {
    score(c, x) {
      const b = x.monde.bauge; if (!b || b.fruits + x.S.enRoute >= b.capacite || x.S.festin) return 0;
      if (!x.sources.length || x.m.nuit) return 0;
      const part = x.S.cueilleurs / Math.max(1, x.monde.creatures.length);
      const ordre = x.regle('qui-cueille');
      const manque = 1 - (b.fruits + x.S.enRoute) / b.capacite;   // le village a besoin de fruits
      const faim = 1 - c.besoins.nourriture;
      let s = (.55 + faim * .6 + faim * faim * .9 + (1 - c.besoins.estime) * .3 + manque * .4) * (.75 + comp(c, 'cueillir')) * (c.stade === 'juvenile' ? (c.age > 8 ? .45 : .1) : c.stade === 'ancien' ? .75 : 1.2);
      if (ordre === 'les-cueilleurs' && c.specialite !== 'cueilleur' && !c.voyou) s *= .35;
      // la faim passe avant tout le reste (sauf pour les tout-petits)
      return s * clamp(1.7 - part * 3.5) + (c.stade === 'juvenile' ? 0 : Math.pow(faim, 3) * 1.4 * clamp(1.4 - part * 2));
    },
    debut(c, x, a) {
      const conn = (c.memoire && c.memoire.sources) || {};
      let best = null, bs = -1;
      for (const s of x.sources) {
        const st = x.S.sources[s.id]; if (!st || st.fruits < 1) continue;
        if (sourceHaute(s, x.decor) && !connait(c, 'empiler')) continue;
        const k = conn[s.id] ?? 0;
        const sc = (k > .05 ? 1 + k : .15) * st.fruits / (1 + D(c, MV().P3(s.pos)) * .12) * (.7 + x.g.suivant() * .6);
        if (sc > bs) { bs = sc; best = s; }
      }
      if (!best) return false;
      a.src = best; x.S.cueilleurs++; a.compte = true;
      aller(c, x, { source: best.id }, { proche: .45 });
      return true;
    },
    pas(c, x, a, dt) {
      const st = x.S.sources[a.src.id];
      if (a.phase === 0) { if (arrive(c) || a.t > 45) { a.phase = 1; a.t = 0; } return false; }
      if (a.phase === 1) {   // détacher le fruit (pseudopode ; secouer l'arbre si on sait)
        c._forme = connait(c, 'secouer-arbre') ? { tortillon: .5 } : { pseudopode: .7, colonne: .3 };
        if (a.t < (connait(c, 'secouer-arbre') ? 1.6 : 3.2)) return false;
        if (!st || st.fruits < 1) { if (c.memoire) c.memoire.sources[a.src.id] = Math.max(0, (c.memoire.sources[a.src.id] || 0) - .3); return true; }
        try { if (connait(c, 'secouer-arbre') && x.decor.secouer) x.decor.secouer(a.src.id); if (typeof a.src.cueillir === 'function') a.src.cueillir(); } catch (e) { /* décor sans fruits visibles */ }
        let n = connait(c, 'porter-coupe') ? 2 : 1;
        n = Math.min(n, Math.floor(st.fruits)); st.fruits -= n;
        if (connait(c, 'secouer-arbre') && x.g.suivant() < .35) st.fruits = Math.min(st.max, st.fruits + .5);
        c.porte = { fruit: fruitDe(a.src), n };
        x.S.enRoute += n; a.enRoute = n;
        c.memoire = c.memoire || { episodes: [], sources: {} };
        c.memoire.sources[a.src.id] = clamp((c.memoire.sources[a.src.id] || 0) + .2);
        RF.culture && RF.culture.essayer(x.monde, x.decor, c, { source: a.src }, 'cueillir');
        // un eclaireur ou un cueilleur qui croise quelqu'un qui ne connaît pas l'arbre le lui indique
        a.phase = 2; a.t = 0;
        aller(c, x, { x: x.bauge.x + (x.g.suivant() - .5) * x.bauge.r, z: x.bauge.z + (x.g.suivant() - .5) * x.bauge.r }, { proche: x.bauge.r * .6 });
        return false;
      }
      if (a.phase === 2) {
        c._forme = { coupe: .85 };
        if (!a.dit && a.t > 2 && x.g.suivant() < dt * .25) {
          const autre = voisinLibre(c, x, 5, (o) => o.stade !== 'juvenile' && !(o.memoire && o.memoire.sources && o.memoire.sources[a.src.id] > .1));
          if (autre) { parler(x.monde, x.decor, c, 'indiquer', { cible: autre, objet: 'fruit', source: a.src.id, lieu: MV().P3(a.src.pos) }); a.dit = true; }
        }
        if (arrive(c) || a.t > 50) {
          const n = c.porte ? c.porte.n : 0;
          c.porte = null; x.S.enRoute = Math.max(0, x.S.enRoute - (a.enRoute || 0)); a.enRoute = 0;
          if (RF.societe && RF.societe.deposer) RF.societe.deposer(x.monde, x.decor, c, n, fruitDe(a.src));
          pratiquer(c, 'cueillir', .03);
          c.besoins.estime = clamp(c.besoins.estime + .07 * n);
          return true;
        }
      }
      return false;
    },
    fin(c, x, a) { if (a.compte) x.S.cueilleurs = Math.max(0, x.S.cueilleurs - 1); if (a.enRoute) x.S.enRoute = Math.max(0, x.S.enRoute - a.enRoute); c.porte = null; },
  };

  A.jouer = {   // sur un agrès naturel
    score: (c, x) => (!x.jeux.length ? 0 : (1 - c.besoins.jeu) * (.5 + c.traits.jeu) * (c.stade === 'juvenile' ? 1.5 : c.stade === 'ancien' ? .3 : .8) * (x.m.nuit ? (c.voyou ? .6 : .03) : 1)),
    debut(c, x, a) {
      const occ = x.S.agres;
      let best = null, bs = -1;
      for (const ag of x.jeux) {
        const o = occ[ag.id] && occ[ag.id].occupants.length || 0;
        const maitrise = (c.memoire && c.memoire.agres && c.memoire.agres[ag.id]) || 0;
        const p = MV().P3((ag.ancres || [])[0] || ag.pos); if (!p) continue;
        const sc = (1 + maitrise + (RF.culture ? RF.culture.attrait(c, ag) : 0)) / (1 + o * 1.5) / (1 + D(c, p) * .08) * (.5 + x.g.suivant());
        if (sc > bs) { bs = sc; best = ag; }
      }
      if (!best) return false;
      if (best.famille === 'physique') return !!(RF.agres && RF.agres.inscrire(c, best, a));
      a.ag = best; aller(c, x, { agres: best.id }, { proche: .4 });
      return true;
    },
    pas(c, x, a, dt) {
      if (a.j) { c.besoins.jeu = clamp(c.besoins.jeu + dt * .05); return RF.agres.activite(c, a, dt); }
      if (a.phase === 0) { if (arrive(c) || a.t > 35) { a.phase = 1; a.t = 0; a.duree = 5 + x.g.suivant() * 5; occuper(x, a.ag, c, true); } return false; }
      const fin = RF.culture ? RF.culture.jouerAgres(x.monde, x.decor, c, a.ag, a.t, dt) : a.t > a.duree;
      c.besoins.jeu = clamp(c.besoins.jeu + dt * .045);
      c.humeur.plaisir = clamp(c.humeur.plaisir + dt * .01);
      c.humeur.eveil = clamp(c.humeur.eveil + dt * .02);
      if (fin || a.t > a.duree) {
        c.memoire = c.memoire || { episodes: [], sources: {} }; c.memoire.agres = c.memoire.agres || {};
        c.memoire.agres[a.ag.id] = clamp((c.memoire.agres[a.ag.id] || 0) + .1);
        RF.culture && RF.culture.essayer(x.monde, x.decor, c, { agres: a.ag }, 'jouer');
        return true;
      }
      return false;
    },
    fin(c, x, a) { if (a.j) return RF.agres.quitter(c, a); if (a.ag) occuper(x, a.ag, c, false); },
  };
  function occuper(x, ag, c, oui) {
    const o = x.S.agres[ag.id] || (x.S.agres[ag.id] = { occupants: [], force: 0, phase: 0 });
    const i = o.occupants.indexOf(c.id);
    if (oui && i < 0) o.occupants.push(c.id); else if (!oui && i >= 0) o.occupants.splice(i, 1);
    ag.etat = o;
  }

  A.inviter = {   // jouer avec un ami : invitation en mots, il accepte ou refuse en mots
    score(c, x) { if (x.m.nuit && !c.voyou) return 0; return (1 - c.besoins.jeu) * (.3 + c.traits.sociabilite) * (c.stade === 'juvenile' ? 1.2 : c.stade === 'ancien' ? .2 : .6); },
    debut(c, x, a) {
      const ami = voisinLibre(c, x, 9, (o) => o.stade !== 'ancien' || c.stade === 'ancien', (o) => lien(c, o).ami + lien(c, o).jeu * .5 + (o.stade === c.stade ? .2 : 0));
      if (!ami) return false;
      a.ami = ami.id; aller(c, x, { x: ami.x, z: ami.z }, { proche: 1.1 });
      return true;
    },
    pas(c, x, a, dt) {
      const ami = trouver(x.monde, a.ami);
      if (!ami || ami._absent) return true;
      if (a.phase === 0) {
        if (D(c, ami) < 1.4 || arrive(c)) { parler(x.monde, x.decor, c, 'inviter', { cible: ami }); a.phase = 1; a.t = 0; c._forme = { etoile: .5 }; }
        else if (a.t > 4 && D(c, ami) > 2) { aller(c, x, { x: ami.x, z: ami.z }, { proche: 1.1 }); a.t = 0; a.essais = (a.essais || 0) + 1; if (a.essais > 3) return true; }
        return false;
      }
      if (a.phase === 1) { if (a.reponse === true) { a.phase = 2; a.t = 0; } else if (a.reponse === false || a.t > 4) { c.humeur.plaisir = clamp(c.humeur.plaisir - .03); return true; } return false; }
      // poursuite et rebonds à deux
      if (a.t > 9) { renforcer(c, ami, 'ami', .05); renforcer(c, ami, 'jeu', .2); return true; }
      if (!a.cours || arrive(c)) { const ang = x.g.suivant() * 6.283; aller(c, x, { x: ami.x + Math.cos(ang) * .9, z: ami.z + Math.sin(ang) * .9 }, { vitesse: 1.4, proche: .3 }); a.cours = true; if (x.g.suivant() < .4) MV().sauter(c, .25 + c.traits.energie * .3); }
      c._forme = { etoile: .3, goutte: .3 };
      c.besoins.jeu = clamp(c.besoins.jeu + dt * .06);
      return false;
    },
  };

  A.explorer = {
    score: (c, x) => (x.m.nuit ? 0 : (1 - c.besoins.curiosite) * (.3 + c.traits.curiosite) * (c.stade === 'juvenile' ? .5 : .75) * (1 + comp(c, 'eclairer'))),
    debut(c, x, a) {
      const nav = MV().navigation(x.decor);
      let p;
      if (nav && nav.points.length && x.g.suivant() < .6) p = { nav: x.g.entier(nav.points.length) };
      else { const b = x.decor.bornes || { x0: -15, x1: 15, z0: -4, z1: 6 }; p = { x: mix(b.x0, b.x1, x.g.suivant()), z: mix(b.z0, b.z1, x.g.suivant()) }; }
      aller(c, x, p, { proche: .5 });
      return true;
    },
    pas(c, x, a) {
      if (a.phase === 0) { if (arrive(c) || a.t > 40) { a.phase = 1; a.t = 0; } return false; }
      c._forme = { colonne: .4, pseudopode: .3 };
      if (a.t > 2.5) {
        c.besoins.curiosite = clamp(c.besoins.curiosite + .3);
        pratiquer(c, 'eclairer', .015);
        c.memoire = c.memoire || { episodes: [], sources: {} };
        for (const s of x.sources) { const p = MV().P3(s.pos); if (D(c, p) < 5 && !(c.memoire.sources[s.id] > .05)) { c.memoire.sources[s.id] = .5; pratiquer(c, 'eclairer', .04); souvenir(c, 'arbre', s.id, .7, x.monde); } }
        RF.culture && RF.culture.essayer(x.monde, x.decor, c, { lieu: { x: c.x, y: c.y, z: c.z } }, 'explorer');
        return true;
      }
      return false;
    },
  };

  A.toiletter = {   // lisser la fourrure d'un proche (soigneur)
    score: (c, x) => (x.m.nuit ? 0 : (1 - c.besoins.affection) * (.3 + c.traits.tendresse) * (c.stade === 'juvenile' ? .3 : .85) * (1 + comp(c, 'soigner') * .5)),
    debut(c, x, a) {
      const o = voisinLibre(c, x, 10, null, (o) => lien(c, o).ami + lien(c, o).amour * 1.5 + lien(c, o).fam * .5 + (o.parent === c.id ? 1 : 0) + (1 - o.besoins.affection) * .5);
      if (!o) return false;
      a.o = o.id; o._p = o._p || { type: 'toilette', par: c.id, t: 0 };
      aller(c, x, { x: o.x, z: o.z }, { proche: .55 });
      return true;
    },
    pas(c, x, a, dt) {
      const o = trouver(x.monde, a.o); if (!o) return true;
      if (a.phase === 0) { if (D(c, o) < .8 || arrive(c)) { a.phase = 1; a.t = 0; } else if (a.t > 12) return true; return false; }
      c._forme = { vague: .5 }; o._formeP = { galette: .4 }; c._blotti = o._blotti = true; c._frotte = .6;
      MV().tenir(o, { x: o.x, y: o.y, z: o.z });
      if (a.t > 5) {
        c.besoins.affection = clamp(c.besoins.affection + .25); o.besoins.affection = clamp(o.besoins.affection + .35);
        o.humeur.plaisir = clamp(o.humeur.plaisir + .1);
        renforcer(c, o, 'ami', .04); renforcer(c, o, 'conf', .03);
        if (peutAimer(c, o) && (lien(c, o).amour > .2 || (lien(c, o).ami > .5 && lien(o, c).ami > .45))) { renforcer(c, o, 'amour', .06); amoureux(x.monde, c, o); }
        pratiquer(c, 'soigner', .015);
        return true;
      }
      return false;
    },
    fin(c, x, a) { const o = trouver(x.monde, a.o); if (o) { if (o._p && o._p.type === 'toilette') { o._p = null; o._formeP = null; } o._blotti = false; MV().arreter(o); } c._blotti = false; },
  };

  A.consoler = {
    score(c, x) { if (c.stade === 'juvenile' || x.m.nuit) return 0; const o = voisinLibre(c, x, 8, (o) => o.humeur.plaisir < .3 && !(o._console > x.monde.temps.t)); return o ? (.25 + c.traits.tendresse * .6) * (1 + comp(c, 'soigner')) : 0; },
    debut(c, x, a) { const o = voisinLibre(c, x, 8, (o) => o.humeur.plaisir < .3 && !(o._console > x.monde.temps.t), (o) => lien(c, o).ami + lien(c, o).fam); if (!o) return false; o._console = x.monde.temps.t + 30; a.o = o.id; aller(c, x, { x: o.x, z: o.z }, { proche: .6 }); return true; },
    pas(c, x, a) {
      const o = trouver(x.monde, a.o); if (!o) return true;
      if (a.phase === 0) { if (D(c, o) < .9 || arrive(c)) { parler(x.monde, x.decor, c, 'consoler', { cible: o }); a.phase = 1; a.t = 0; } else if (a.t > 12) return true; return false; }
      c._forme = { coeur: .3, vague: .3 };
      if (a.t > 3) { renforcer(c, o, 'ami', .06); pratiquer(c, 'soigner', .04); return true; }
      return false;
    },
  };

  A.guetter = {   // monter sur un point haut et surveiller le ciel
    score(c, x) { if (c.stade === 'juvenile' || x.m.nuit) return 0; return (.12 + (x.S.guetteurs ? 0 : .6) + (x.monde.meteo && x.monde.meteo.type === 'beau' && x.monde.meteo.annonce ? .3 : 0)) * (.5 + c.traits.prudence) * (1 + comp(c, 'guetter') * 2) * (c.specialite === 'guetteur' ? 1.5 : 1); },
    debut(c, x, a) {
      const ag = x.agres.filter((g) => RF.culture && RF.culture.familleAgres(g) === 'guet');
      let but = null;
      if (ag.length) { const g = ag[x.g.entier(ag.length)]; but = { agres: g.id }; a.ag = g; }
      else { const nav = MV().navigation(x.decor); if (nav && nav.points.length) { let hi = 0; nav.points.forEach((p, i) => { if (p.y > nav.points[hi].y) hi = i; }); but = { nav: hi }; } }
      if (!but) return false;
      aller(c, x, but, { proche: .3 }); x.S.guetteurs++; a.compte = true;
      return true;
    },
    pas(c, x, a, dt) {
      if (a.phase === 0) { if (arrive(c) || a.t > 40) { a.phase = 1; a.t = 0; a.duree = 18 + x.g.suivant() * 14; } return false; }
      c._forme = { colonne: .85 };
      c.guette = true;
      pratiquer(c, 'guetter', dt * .002);
      // le guetteur sent venir la pluie ou le vent et prévient le village
      const met = x.monde.meteo;
      if (met && met.annonce && !met.averti && x.monde.temps.t > met.annonce - 22 * (.5 + comp(c, 'guetter'))) {
        met.averti = c.id; parler(x.monde, x.decor, c, 'avertir', { objet: met.prochain || 'pluie', intensite: 1 });
        pratiquer(c, 'guetter', .05); c.besoins.estime = clamp(c.besoins.estime + .2);
        emettre('alerte', { acteurs: [c.id], lieu: { x: c.x, y: c.y, z: c.z }, objet: met.prochain });
      }
      return a.t > a.duree;
    },
    fin(c, x, a) { c.guette = false; if (a.compte) x.S.guetteurs = Math.max(0, x.S.guetteurs - 1); },
  };

  A.creuser = {   // agrandir la cellule familiale (il faut avoir découvert qu'on peut creuser)
    score(c, x) { if (!connait(c, 'creuser-chambre') || x.m.nuit || c.stade === 'juvenile') return 0; const cel = maCellule(x.monde, x.decor, c); const k = cel ? (x.S.cellules[cel.id] || {}).creuse || 0 : 9; return k >= 4 ? 0 : .22 * (.5 + c.traits.energie) * (1 + comp(c, 'creuser') * 2); },
    debut(c, x, a) { const cel = maCellule(x.monde, x.decor, c); if (!cel) return false; a.cel = cel; aller(c, x, { cellule: cel.id }); return true; },
    pas(c, x, a) {
      if (a.phase === 0) { if (arrive(c) || a.t > 40) { a.phase = 1; a.t = 0; } return false; }
      c._forme = { pseudopode: .6, tortillon: .4 };
      if (a.t > 10) {
        const s = x.S.cellules[a.cel.id] || (x.S.cellules[a.cel.id] = { creuse: 0 });
        s.creuse = Math.min(4, (s.creuse || 0) + 1);
        pratiquer(c, 'creuser', .05); c.besoins.estime = clamp(c.besoins.estime + .15);
        try { if (x.decor.creuser) x.decor.creuser(a.cel.id, s.creuse); } catch (e) { /* décor sans creusage */ }
        emettre('creuse', { acteurs: [c.id], lieu: { x: c.x, y: c.y, z: c.z }, cellule: a.cel.id, niveau: s.creuse });
        return true;
      }
      return false;
    },
  };

  A.soleil = {   // bain de soleil, ou sieste à l'ombre au désert à midi
    score: (c, x) => (x.m.nuit ? 0 : (1 - c.besoins.repos) * .5 + (x.m.midi ? .25 : .05)),
    debut(c, x, a) {
      const b = x.decor.bornes || { x0: -10, x1: 10, z0: -3, z1: 5 };
      const ombre = x.m.midi && connait(c, 'ombre');
      aller(c, x, ombre ? { x: mix(b.x0, b.x1, x.g.suivant()), z: b.z0 + .5 } : { x: c.x + (x.g.suivant() - .5) * 6, z: c.z + (x.g.suivant() - .5) * 3 }, { proche: .4 });
      a.duree = 10 + x.g.suivant() * 12; return true;
    },
    pas(c, x, a, dt) { if (a.phase === 0) { if (arrive(c) || a.t > 25) { a.phase = 1; a.t = 0; } return false; } c._forme = { galette: .9 }; c.besoins.repos = clamp(c.besoins.repos + dt * .02); c.humeur.eveil = damp(c.humeur.eveil, .1, .3, dt); return a.t > a.duree; },
  };

  A.suivre = {   // le petit reste près de son parent fusionné (et se fait porter s'il est tout jeune)
    score(c, x) { if (c.stade !== 'juvenile' || !c.parent) return 0; const p = trouver(x.monde, c.parent); if (!p || p._absent) return 0; return .4 + (c.age < 2 ? 1.2 : 0) + clamp(D(c, p) / 8) * .6; },
    debut(c, x, a) { a.p = c.parent; a.duree = 8 + x.g.suivant() * 10; return true; },
    pas(c, x, a) {
      const p = trouver(x.monde, a.p); if (!p) return true;
      const d = D(c, p);
      if (c.age < 1.5 && d < 1.2 && MV().vitesse(p) > .5 && !p.mitose && !p.fusionEnCours) { MV().porter(c, p); a.porte = true; c._forme = { galette: .4 }; }
      else if (a.porte && (MV().vitesse(p) < .1 && a.t > 3)) { MV().lacher(c); a.porte = false; }
      else if (!a.porte && d > 1.3 && (arrive(c) || a.t % 2 < .05)) aller(c, x, { x: p.x, z: p.z }, { proche: .7, vitesse: 1.2 });
      if (d < 1.5) { c.besoins.securite = clamp(c.besoins.securite + .01); c.besoins.affection = clamp(c.besoins.affection + .004); }
      return a.t > a.duree && !a.porte;
    },
    fin(c) { MV().lacher(c); },
  };

  A.farce = {   // les voyous (et quelques grands petits) se cachent pour faire sursauter un ami ; tout finit en rire
    score: (c, x) => (c.voyou ? .45 * (.4 + c.traits.jeu) : c.stade === 'juvenile' && c.age > 3 ? .08 * c.traits.jeu : 0) * (1 - c.besoins.jeu + .3),
    debut(c, x, a) {
      const o = voisinLibre(c, x, 10, (o) => !o.dort, (o) => lien(c, o).ami + .2);
      if (!o) return false;
      a.o = o.id;
      const cache = x.agres.length ? x.agres.reduce((m, g) => { const p = MV().P3((g.ancres || [])[0] || g.pos); return p && (!m || D(p, o) < D(m, o)) ? p : m; }, null) : null;
      const p = cache && D(cache, o) < 5 ? cache : { x: o.x + (x.g.suivant() - .5) * 2, z: o.z + 1.2 };
      aller(c, x, p, { proche: .5 }); return true;
    },
    pas(c, x, a) {
      const o = trouver(x.monde, a.o); if (!o) return true;
      if (a.phase === 0) { c._forme = { galette: .6 }; if (arrive(c) || a.t > 15) { a.phase = 1; a.t = 0; aller(c, x, { x: o.x, z: o.z }, { proche: .9, vitesse: .6 }); } return false; }
      if (a.phase === 1) { c._forme = { galette: .7 }; if (D(c, o) < 1.2 || a.t > 8) { a.phase = 2; a.t = 0; MV().sauter(c, .55, { x: c.x + (o.x - c.x) * .4, z: c.z + (o.z - c.z) * .4 }); parler(x.monde, x.decor, c, 'surprendre', { cible: o, intensite: .9 }); } return false; }
      c._forme = { etoile: .9 };
      if (a.t > 1.6 && !a.fin) {
        a.fin = true;
        renforcer(c, o, 'ami', .04); renforcer(c, o, 'jeu', .15);
        c.besoins.jeu = clamp(c.besoins.jeu + .3);
        souvenir(c, 'farce', o.id, .9, x.monde);
        if (RF.societe && RF.societe.noter) RF.societe.noter(x.monde, 'farce', [c.id, o.id], c.nom + ' se cache et fait sursauter ' + o.nom + '. Tout le monde finit par rire.', 1, { lieu: { x: c.x, y: c.y, z: c.z } });
        RF.culture && RF.culture.essayer(x.monde, x.decor, c, { lieu: { x: c.x, y: c.y, z: c.z } }, 'farce');
      }
      return a.t > 3;
    },
  };

  A.enseigner = {   // le passeur (ou le parent) montre une découverte à un petit ou à un ami
    score(c, x) { if (c.stade === 'juvenile' || x.m.nuit || !c.savoirs) return 0; return .25 * (.4 + c.traits.sociabilite) * (1 + comp(c, 'enseigner') * 2.5) * (c.specialite === 'passeur' ? 1.6 : 1); },
    debut(c, x, a) {
      const mes = Object.keys(c.savoirs || {}).filter((k) => c.savoirs[k] > .4);
      if (!mes.length) return false;
      const el = voisinLibre(c, x, 12, (o) => mes.some((k) => !connait(o, k)), (o) => (o.parent === c.id ? 1.5 : 0) + (o.stade === 'juvenile' ? .8 : 0) + lien(c, o).ami);
      if (!el) return false;
      const k = mes.filter((k) => !connait(el, k));
      a.el = el.id; a.cle = k[x.g.entier(k.length)];
      aller(c, x, { x: el.x, z: el.z }, { proche: .8 }); return true;
    },
    pas(c, x, a) {
      const el = trouver(x.monde, a.el); if (!el) return true;
      if (a.phase === 0) { if (D(c, el) < 1.1 || arrive(c)) { parler(x.monde, x.decor, c, 'montrer', { cible: el, objet: a.cle }); a.phase = 1; a.t = 0; } else if (a.t > 15) return true; return false; }
      c._forme = { pseudopode: .6 };
      if (a.t > 4) {
        const ecoute = el._compris === 'montrer';
        if (RF.culture) RF.culture.apprendre(x.monde, el, a.cle, ecoute ? .5 : .2, c);
        renforcer(c, el, 'lecon', .2); renforcer(c, el, 'resp', .03, .2);
        pratiquer(c, 'enseigner', .05);
        if (el._p && el._p.type === 'lecon') el._p = null;
        return true;
      }
      return false;
    },
  };

  A.visiter = {   // passer du temps avec son amour ou son ami : chant à deux, formes de cœur
    score(c, x) {
      if (c.stade === 'juvenile') return 0;
      let best = 0;
      const seul = !auRepos(x.monde, c) && !Object.values(c.relations).some((r) => r.amour > .3);   // cherche l'amour
      for (const id in c.relations) { const r = c.relations[id], o = trouver(x.monde, id); if (!o) continue; best = Math.max(best, peutAimer(c, o) ? r.amour * 1.6 + r.ami * 1.1 + (seul ? .35 : 0) : r.ami * .3); }
      return Math.min(1.6, best) * (.6 + (1 - c.besoins.affection) * .9) * (x.m.nuit ? .2 : 1) * (.5 + c.besoins.nourriture * .5);
    },
    debut(c, x, a) {
      let bo = null, bs = 0;
      for (const id in c.relations) { const o = trouver(x.monde, id); if (!o || o._absent || o.dort || o._p) continue; const r = c.relations[id]; const s = (peutAimer(c, o) && !auRepos(x.monde, o) ? r.amour * 1.6 + r.ami * 1.1 + r.fam * .3 : r.ami * .3) + x.g.suivant() * .3; if (s > bs) { bs = s; bo = o; } }
      if (!bo) return false; a.o = bo.id; aller(c, x, { x: bo.x, z: bo.z }, { proche: .7 });
      // l'autre, s'il ne fait rien d'important, vient à notre rencontre
      if (!bo._p && !bo.dort && (!bo._a || ['errer', 'explorer', 'jouer', 'soleil', 'inviter'].includes(bo._a.type))) {
        finir(bo, x); bo._a = { type: 'visiter', phase: 0, t: 0, o: c.id, retour: true }; bo.etat = 'visiter'; a.retour = true;
        MV().aller(bo, { x: (bo.x + c.x) / 2, z: (bo.z + c.z) / 2 }, { proche: .7 }, x.decor);
      }
      return true;
    },
    pas(c, x, a, dt) {
      const o = trouver(x.monde, a.o); if (!o) return true;
      if (a.phase === 0) {
        if (D(c, o) < 1.4) { a.phase = 1; a.t = 0; MV().arreter(c); }
        else if (a.t > 35 || o.dort || o._p) return true;
        else if (arrive(c) || (a.vise = (a.vise || 0) - dt) <= 0) { a.vise = 3; aller(c, x, { x: o.x, z: o.z }, { proche: .8 }); }
        return false;
      }
      if (D(c, o) > 2.5) { a.phase = 0; return false; }
      // l'autre, s'il ne fait rien d'important, s'arrête et passe ce moment avec nous
      if (!a.retour && !o._p && !o.dort && (!o._a || ['errer', 'explorer', 'jouer', 'soleil', 'visiter', 'inviter'].includes(o._a.type))) {
        a.retour = true; finir(o, x); o._a = { type: 'visiter', phase: 1, t: 0, o: c.id, retour: true }; o.etat = 'visiter'; MV().arreter(o);
      }
      const amour = lien(c, o).amour;
      // l'amour naît d'une amitié forte entre grands qui se recherchent : il grandit pendant qu'on est ensemble
      if (peutAimer(c, o) && lien(c, o).ami > .32 && lien(o, c).ami > .28) renforcer(c, o, 'amour', dt * .05 * (.5 + c.traits.tendresse), .9);
      c._forme = amour > .3 ? { coeur: .5 + amour * .4 } : { vague: .3 };
      c._blotti = true;
      if (!a.chant && a.t > 1 && amour > .35 && !(c._aimeT > x.monde.temps.t)) { parler(x.monde, x.decor, c, 'aimer', { cible: o }); a.chant = true; c._aimeT = x.monde.temps.t + 60; }
      if (a.t > 6) {
        c.besoins.affection = clamp(c.besoins.affection + .3);
        renforcer(c, o, 'ami', .06);
        // l'amour naît d'une amitié forte entre adultes qui se recherchent
        if (peutAimer(c, o)) amoureux(x.monde, c, o);
        c._blotti = false;
        return true;
      }
      return false;
    },
    fin(c) { c._blotti = false; },
  };

  A.errer = {
    score: () => .12,
    debut(c, x, a) { aller(c, x, { x: c.x + (x.g.suivant() - .5) * 4, z: c.z + (x.g.suivant() - .5) * 3 }, { vitesse: .6, proche: .3 }); a.duree = 3 + x.g.suivant() * 4; return true; },
    pas(c, x, a) { return (arrive(c) && a.t > 1) || a.t > a.duree + 6; },
  };

  // Voisin libre le plus intéressant dans un rayon.
  function voisinLibre(c, x, r, filtre, score) {
    let best = null, bs = -Infinity;
    for (const o of x.monde.creatures) {
      if (o === c || !libre(o) || D2(o, c) > r * r) continue;
      if (filtre && !filtre(o)) continue;
      const s = (score ? score(o) : 0) - D(o, c) * .05 + x.g.suivant() * .2;
      if (s > bs) { bs = s; best = o; }
    }
    return best;
  }

  // ---------- réactions à ce qui a été compris ----------
  function reagir(c, x, h) {
    const de = trouver(x.monde, h.de);
    c._compris = h.sens;
    if (!h.sens) {
      // pas compris : il regarde (un juvénile s'intéresse, un adulte hausse les épaules), et l'appel au festin se
      // suit quand même à vue, plus tard, si beaucoup de monde passe
      if (de) c._regarde = { id: de.id, t: 1.2 };
      return;
    }
    if (c.dort && !['reveiller', 'avertir', 'appeler-festin', 'appeler'].includes(h.sens)) return;
    const projet = c._p;
    switch (h.sens) {
      case 'appeler-festin':
        if (RF.societe && RF.societe.rejoindre) { c.dort = false; RF.societe.rejoindre(x.monde, x.decor, c, 'festin', 'mot'); }
        break;
      case 'avertir':
        if (!projet || projet.type !== 'festin') { c.dort = false; changer(c, x, 'abri'); c._averti = x.monde.temps.t; }
        break;
      case 'rentrer':
        if ((c.stade === 'juvenile' || c.voyou) && !projet && h.pourMoi !== false) changer(c, x, 'dormir');
        break;
      case 'reveiller': if (c.dort && c.besoins.repos > .5) { c.dort = false; finir(c, x); } break;
      case 'inviter':
        if (!h.pourMoi || !de) break;
        {
          const oui = libre(c) && !(c._a && ['cueillir', 'guetter'].includes(c._a.type) && c._a.phase > 0) && (1 - c.besoins.jeu) + lien(c, de).ami * .6 + c.traits.jeu * .3 > .55;
          parler(x.monde, x.decor, c, oui ? 'accepter' : 'refuser', { cible: de });
          if (oui) { finir(c, x); c._a = { type: 'jouerAvec', phase: 0, t: 0, o: de.id }; c.etat = 'jouer'; }
        }
        break;
      case 'accepter': if (h.pourMoi && c._a && c._a.type === 'inviter') c._a.reponse = true; break;
      case 'refuser': if (h.pourMoi && c._a && c._a.type === 'inviter') c._a.reponse = false; break;
      case 'saluer':
        if (de && h.pourMoi && !h.e.reponse) { renforcer(c, de, 'fam', .03, .5); c._salues = c._salues || {}; c._salues[de.id] = x.monde.temps.t; if (x.g.suivant() < .8) { const r = parler(x.monde, x.decor, c, 'saluer', { cible: de }); if (r) r.reponse = true; } }
        break;
      case 'consoler': if (h.pourMoi) { c.humeur.plaisir = clamp(c.humeur.plaisir + .25); c.besoins.affection = clamp(c.besoins.affection + .2); } break;
      case 'gronder':
        if (h.pourMoi && de) {
          c._forme = { galette: .9 }; c._honte = 3;
          c.traits.conformite = clamp(c.traits.conformite + .02);
          if (RF.societe && RF.societe.grondé) RF.societe.grondé(x.monde, x.decor, c, de);
        }
        break;
      case 'pardonner': if (h.pourMoi && de) { renforcer(c, de, 'ami', .05); c.humeur.plaisir = clamp(c.humeur.plaisir + .15); } break;
      case 'aimer':
        if (h.pourMoi && de && peutAimer(c, de)) { const r = lien(c, de); if (r.ami > .4 || r.amour > .2) { renforcer(c, de, 'amour', .03, .5); c._forme = { coeur: .7 }; if (!h.e.reponse && (!c._repondu || x.monde.temps.t - c._repondu > 30)) { c._repondu = x.monde.temps.t; const r = parler(x.monde, x.decor, c, 'aimer', { cible: de }); if (r) r.reponse = true; } } }
        break;
      case 'montrer': if (h.pourMoi && !projet) { c._p = { type: 'lecon', par: h.de, t: 0 }; MV().arreter(c); } break;
      case 'raconter': if (RF.culture && h.objet) RF.culture.apprendre(x.monde, c, h.objet, .25, de); break;
      case 'appeler':
        if (h.pourMoi && de && !projet) { c.dort = false; finir(c, x); aller(c, x, { x: de.x, z: de.z }, { proche: .8 }); c._a = { type: 'errer', phase: 0, t: 0, duree: 6 }; c.etat = 'venir'; }
        break;
      case 'accueillir': if (!projet && libre(c) && de && x.g.suivant() < .6) { finir(c, x); c._a = { type: 'errer', phase: 0, t: 0, duree: 8 }; aller(c, x, { x: de.x, z: de.z }, { proche: 1.4 }); c.etat = 'accueillir'; } break;
      case 'indiquer':
        if (h.lieu || h.objet) { c.memoire = c.memoire || { episodes: [], sources: {} }; if (h.objet) c.memoire.sources[h.objet] = Math.max(c.memoire.sources[h.objet] || 0, .45); }
        break;
      case 'surprendre': if (h.pourMoi) { c.herisse = 1; c.humeur.eveil = 1; MV().sauter(c, .3); c._rire = 1.2 + x.g.suivant(); cri(x.monde, c, 'surprise', .8); } break;
      case 'ouvrir-festin': case 'tour-festin': if (RF.societe && RF.societe.signal) RF.societe.signal(x.monde, c, h.sens); break;
      case 'rassembler': if (RF.societe && RF.societe.rejoindre && libre(c)) RF.societe.rejoindre(x.monde, x.decor, c, null, 'mot'); break;
      case 'quitter': if (de && lien(c, de).ami > .3) c.humeur.plaisir = clamp(c.humeur.plaisir - .05); break;
      default: break;
    }
  }

  function finir(c, x) {
    const a = c._a;
    if (a && A[a.type] && A[a.type].fin) { try { A[a.type].fin(c, x, a); } catch (e) { /* rien */ } }
    c._a = null;
  }
  function changer(c, x, type) {
    finir(c, x);
    const a = { type, phase: 0, t: 0 };
    if (A[type] && A[type].debut(c, x, a) !== false) { c._a = a; c.etat = type; }
  }

  // jouer avec : celui qui a accepté l'invitation court avec l'autre
  A.jouerAvec = {
    score: () => 0, debut: () => true,
    pas(c, x, a, dt) {
      const o = trouver(x.monde, a.o); if (!o || a.t > 9) return true;
      if (!a.cours || arrive(c)) { const ang = x.g.suivant() * 6.283; aller(c, x, { x: o.x + Math.cos(ang) * 1.1, z: o.z + Math.sin(ang) * 1.1 }, { vitesse: 1.3, proche: .3 }); a.cours = true; if (x.g.suivant() < .5) MV().sauter(c, .2 + c.traits.energie * .3); }
      c._forme = { etoile: .35 };
      c.besoins.jeu = clamp(c.besoins.jeu + dt * .06);
      return false;
    },
  };

  // ---------- un pas de l'esprit ----------
  function contexte(monde, decor) {
    const S = monde.societe;
    // compteurs recalculés à chaque pas (aucune fuite possible si une activité est interrompue n'importe comment)
    let cu = 0, er = 0, gu = 0;
    for (const c of monde.creatures) {
      const a = c._a; if (!a || c._absent || c._p) continue;
      if (a.type === 'cueillir') { cu++; if (c.porte) er += c.porte.n || 1; }
      else if (a.type === 'guetter') gu++;
    }
    S.cueilleurs = cu; S.enRoute = er; S.guetteurs = gu;
    const b = decor && decor.bauge ? MV().P3(decor.bauge.centre) : { x: 0, y: 0, z: 0 };
    return {
      monde, decor, S, g: alea(monde), m: moment(monde),
      sources: sourcesFruit(decor), agres: (decor && decor.agres) || [],
      jeux: ((decor && decor.agres) || []).filter((g) => !RF.culture || RF.culture.familleAgres(g) !== 'passage'),
      bauge: { x: b.x, y: b.y, z: b.z, r: (decor && decor.bauge && decor.bauge.rayon) || 1.5 },
      regle: (cle) => { const r = (monde.coutumes || []).find((q) => q.genre === 'regle' && q.cle === cle); return r ? r.valeur : null; },
    };
  }

  function besoins(c, x, dt) {
    const j = dt / dureeJour();
    const b = c.besoins, juv = c.stade === 'juvenile';
    b.nourriture = clamp(b.nourriture - j * (juv ? .26 : c.stade === 'ancien' ? .17 : .2), .03, 1);   // un festin tous les 3 jours environ suffit
    // le repos suit la lumière et non le rythme de vie : on tient toute la longue journée, avec une sieste ou deux
    b.repos = clamp(b.repos + (c.dort ? j * 3.2 : -dt / (juv ? 380 : c.stade === 'ancien' ? 420 : 520)), .02, 1);
    const dehors = c.dans == null;
    const met = x.monde.meteo && x.monde.meteo.type !== 'beau' && x.monde.temps.t >= x.monde.meteo.debut;
    b.securite = clamp(b.securite + j * (dehors ? (met ? -7 : x.m.nuit ? -1.5 : .3) : 3), .02, 1);
    b.affection = clamp(b.affection - j * (juv ? 1.3 : .9), .02, 1);
    b.jeu = clamp(b.jeu - j * (juv ? 1.8 : c.stade === 'ancien' ? .35 : .75) * (c.dort ? .2 : 1), .02, 1);
    b.curiosite = clamp(b.curiosite - j * .9 * (.3 + c.traits.curiosite), .02, 1);
    b.estime = clamp(b.estime - j * .45, .02, 1);
    // humeur : le plaisir suit les besoins comblés, l'éveil suit l'activité et le moment
    const moy = (b.nourriture + b.repos + b.securite + b.affection + b.jeu + b.estime) / 6;
    const h = c.humeur;
    h.plaisir = damp(h.plaisir, clamp(.15 + moy * .9), .08, dt);
    h.eveil = damp(h.eveil, c.dort ? .05 : x.m.nuit ? .2 : .35 + c.traits.energie * .3, .15, dt);
    c.herisse = damp(c.herisse || 0, 0, 1.2, dt);
    c.enduit = Math.max(0, (c.enduit || 0) - dt / (c.stade === 'juvenile' ? 22 : 32));
    // compétences : on oublie un peu ce qu'on ne pratique pas
    if (c.competences) for (const k in c.competences) c.competences[k] = Math.max(0, c.competences[k] - j * .004);
  }

  // Formes de tous les jours : l'humeur, puis l'activité (posée par l'activité), puis le geste de la parole.
  const GESTE = new Float32Array(12);
  function formesHumeur(c, dt) {
    const h = c.humeur, f = c._forme || (c._forme = {});
    if (!c.dort) {
      if (h.plaisir > .75 && h.eveil > .6) f.etoile = Math.max(f.etoile || 0, (h.plaisir - .75) * 2);
      if (h.eveil < .2) f.galette = Math.max(f.galette || 0, .3);
      if (c.herisse > .4) f.colonne = Math.max(f.colonne || 0, c.herisse * .5);
      if (c._honte > 0) { c._honte -= dt; f.galette = Math.max(f.galette || 0, .8); }
    }
    if (c._dit) {
      c._dit.t -= dt; c._dit.t0 += dt;
      if (RF.langue && RF.langue.gesteA && c._dit.e && Array.isArray(c._dit.e.geste)) {
        try {
          const g = RF.langue.gesteA(c._dit.e, c._dit.t0, GESTE);
          const FO = RF.FORMES || [];
          for (let i = 0; i < 12; i++) if (g.formes[i] > .01 && FO[i]) f[FO[i]] = Math.max(f[FO[i]] || 0, g.formes[i]);
          c.lueur = g.teinte; if (g.herisse) c.herisse = Math.max(c.herisse || 0, g.herisse);
        } catch (e) { /* geste illisible */ }
      } else if (c._dit.geste) for (const k in c._dit.geste) f[k] = Math.max(f[k] || 0, c._dit.geste[k]);
      if (c._dit.t <= -.4) { c._dit = null; c.lueur = null; }
    }
    if (c._rire > 0) { c._rire -= dt; f.etoile = Math.max(f.etoile || 0, .6); if (c._rire <= 0 && RF.esprit) c._rireDit = true; }
  }

  function penser(c, x) {
    let best = null, bs = 0;
    const spec = { cueilleur: 'cueillir', guetteur: 'guetter', creuseur: 'creuser', soigneur: 'toiletter', eclaireur: 'explorer', passeur: 'enseigner' }[c.specialite];
    // une spécialité déjà très répandue au village motive moins (le village a besoin de tout le monde)
    const nSpec = c.specialite ? x.monde.creatures.reduce((n, o) => n + (o.specialite === c.specialite ? 1 : 0), 0) : 0;
    const bonusSpec = nSpec > x.monde.creatures.length / 6 ? 1.05 : 1.3;
    for (const k in A) {
      const def = A[k]; if (!def.score) continue;
      let s = 0;
      try { s = def.score(c, x); } catch (e) { s = 0; }
      if (!(s > 0)) continue;
      if (k === spec) s *= bonusSpec;
      if (c._dernier === k) s *= .75;   // on varie un peu
      s *= .8 + x.g.suivant() * .4;
      if (s > bs) { bs = s; best = k; }
    }
    if (!best) best = 'errer';
    const a = { type: best, phase: 0, t: 0 };
    if (A[best].debut(c, x, a) === false) { const b = { type: 'errer', phase: 0, t: 0 }; A.errer.debut(c, x, b); c._a = b; c.etat = 'errer'; return; }
    c._a = a; c._dernier = best;
    c.etat = best;
  }

  function saluer(c, x) {
    if (c.stade === 'juvenile' || c.voyou || c._p || c.dort) return;
    const force = (x.monde.coutumes || []).find((q) => q.cle === 'salut');
    if (!force || !force.valeur) return;
    c._salues = c._salues || {};
    for (const o of x.monde.creatures) {
      if (o === c || o._absent || o.dort || o.stade === 'juvenile' || D2(o, c) > 1.6) continue;
      const vu = c._salues[o.id];
      if (vu && x.monde.temps.t - vu < dureeJour() * 2) continue;
      c._salues[o.id] = x.monde.temps.t;
      if (x.g.suivant() < force.force * (.4 + c.traits.conformite * .8)) { parler(x.monde, x.decor, c, 'saluer', { cible: o }); renforcer(c, o, 'fam', .02, .6); }
      return;
    }
  }

  function pas(dt, monde, decor) {
    if (!monde || !monde.creatures || !decor || !RF.mouvement) return;
    if (!monde.societe && RF.societe && RF.societe.preparer) RF.societe.preparer(monde, decor);
    if (!monde.societe) return;
    const x = contexte(monde, decor);
    const j = dt / dureeJour();
    // la nuit tombe : chacun rentre dormir dans sa chambre (sauf moments de groupe et voyous qui traînent)
    const nuit = x.m.nuit;
    if (nuit && monde.societe._nuitVue === false) {
      for (const c of monde.creatures) if (!c._absent && !c._p && !c.dort && !(c._a && ['dormir', 'abri'].includes(c._a.type)) && !(c.voyou && x.g.suivant() < .4)) { c._pense = 0; changer(c, x, 'dormir'); }
    }
    monde.societe._nuitVue = nuit;
    for (const c of monde.creatures) {
      if (c._absent) continue;
      if (!c.besoins || !c.humeur || !c.traits) continue;
      c._forme = c._formeP ? Object.assign({}, c._formeP) : {};
      besoins(c, x, dt);
      if (c._rireDit) { c._rireDit = false; cri(monde, c, 'rire', .6); parler(monde, decor, c, 'rire', { intensite: .6 }); }
      // ronron (dodo, blotti, chouchouté, caressé, fusion) et frottement (roulade, toilette) : lus par rf-voix
      const ronron = c.fusionEnCours ? 1 : c._ronronT > 0 ? .9 : (c._p && c._p.type === 'toilette') ? .8 : c._blotti ? .55 : c.dort ? .25 : c.humeur.plaisir > .8 && c.humeur.eveil < .35 ? .3 : 0;
      if (c._ronronT > 0) c._ronronT -= dt;
      c.ronron = damp(c.ronron || 0, ronron, 2, dt);
      c.frotte = damp(c.frotte || 0, c._frotte || 0, 6, dt); c._frotte = 0;
      // écoute : réactions en attente
      if (c._ouie && c._ouie.length) {
        for (let i = 0; i < c._ouie.length; i++) { const h = c._ouie[i]; h.t -= dt; if (h.t <= 0) { c._ouie.splice(i--, 1); reagir(c, x, h); } }
      }
      if (c._regarde) { c._regarde.t -= dt; if (c._regarde.t <= 0) c._regarde = null; }
      if (c._tenue > 0) {   // le doigt de l'enfant est posé sur elle : elle reste, tournée vers lui
        c._tenue -= dt; if (c._tenue <= 0 && RF.mouvement) RF.mouvement.arreter(c);
        formesHumeur(c, dt); continue;
      }
      if (c._p) { formesHumeur(c, dt); continue; }   // un projet de groupe guide la créature (rf-societe)
      if (c.mitose || c.fusionEnCours) { formesHumeur(c, dt); continue; }
      const a = c._a;
      if (a) {
        a.t += dt;
        let fini = false;
        try { fini = A[a.type] ? A[a.type].pas(c, x, a, dt) : true; } catch (e) { fini = true; console.error('[RF esprit] ' + a.type, e); }
        if (fini || a.t > 120) { finir(c, x); c._pense = .2 + x.g.suivant() * .8; }
      } else {
        c._pense = (c._pense ?? x.g.suivant()) - dt;
        if (c._pense <= 0) { penser(c, x); c._pense = 0; }
      }
      if (!c.dort && (c._salueT = (c._salueT || 0) - dt) <= 0) { c._salueT = 1 + x.g.suivant(); saluer(c, x); }
      formesHumeur(c, dt);
      if (j > 0 && x.g.suivant() < j * 2) oublierLiens(c, .5);
    }
    if (monde._rng && monde._rng.etat) monde.societe.alea = monde._rng.etat();
  }

  // ---------- l'enfant touche ----------
  const x_ = (c) => !c.dort;
  function toucher(c, geste, info) {
    const monde = RF.monde; if (!c || !monde) return;
    const t = c.traits || {};
    switch (geste) {
      case 'caresse':
        c._ronronT = 2.5;
        c.humeur.plaisir = clamp(c.humeur.plaisir + .03 * (.5 + (t.sensibilite ?? .5)));
        c.besoins.affection = clamp(c.besoins.affection + .02);
        c.confianceEnfant = clamp((c.confianceEnfant || .2) + .01);
        c._forme = Object.assign(c._forme || {}, { galette: .25 });
        if (c.dort) c.humeur.eveil = Math.max(0, c.humeur.eveil - .02);
        break;
      case 'chatouille':
        c.herisse = .6; c.humeur.eveil = clamp(c.humeur.eveil + .25); c.humeur.plaisir = clamp(c.humeur.plaisir + .05);
        if (RF.mouvement) RF.mouvement.sauter(c, .25); c._rire = .9; cri(monde, c, 'rire', .7);
        break;
      case 'appel':
        if (info && info.lieu) info = info.lieu;
        if (info && RF.mouvement && !c._p && !c.dort && (c.confianceEnfant || .3) + (t.curiosite || .5) * .5 > .4) {
          c._a = { type: 'errer', phase: 0, t: 0, duree: 8 }; c.etat = 'venir';
          RF.mouvement.aller(c, { x: info.x, z: info.z }, { proche: .6 }, c._m && c._m.decor);
        }
        break;
      case 'fruit':
        c.besoins.nourriture = clamp(c.besoins.nourriture + .25); c.enduit = Math.min(1, (c.enduit || 0) + .4);
        c.humeur.plaisir = clamp(c.humeur.plaisir + .1); c.confianceEnfant = clamp((c.confianceEnfant || .2) + .05);
        break;
      case 'reveil': if (c.dort) { c.dort = false; c._blotti = false; c._a = null; } break;
      case 'pose': {   // le doigt se pose : elle se tourne vers lui et s'appuie (effet immédiat, pas de saut tant qu'il reste)
        if (c.dort) { c.dort = false; c._blotti = false; c._a = null; }
        c._tenue = .5; c._ronronT = Math.max(c._ronronT || 0, 1.2);
        c.confianceEnfant = clamp((c.confianceEnfant || .2) + .004);
        c.humeur.plaisir = clamp(c.humeur.plaisir + .01);
        c._forme = Object.assign(c._forme || {}, { galette: .18 });
        if (RF.mouvement && info) {
          const lacet = info.lacet != null ? info.lacet : (info.vers ? Math.atan2(-(info.vers.z - c.z), info.vers.x - c.x) : null);
          RF.mouvement.tenir(c, { x: c.x, y: c._yb != null ? c._yb : c.y, z: c.z }, lacet == null ? undefined : lacet);
        }
        break;
      }
      case 'tiens': c._tenue = .5; c._ronronT = Math.max(c._ronronT || 0, 1); break;
      case 'tapote': {   // petit coup bref : sursaut, rebond, couinement
        c._tenue = 0; if (RF.mouvement) RF.mouvement.arreter(c);
        c.herisse = .5; c.humeur.eveil = clamp(c.humeur.eveil + .12);
        c.confianceEnfant = clamp((c.confianceEnfant || .2) + .01);
        c._ronronT = 0;
        if (RF.mouvement) RF.mouvement.sauter(c, .18 + .08 * (t.energie ?? .5));
        cri(monde, c, 'surprise', .55);
        break;
      }
      case 'chatouille-vite':
        c.herisse = .8; c.humeur.eveil = clamp(c.humeur.eveil + .3); c.humeur.plaisir = clamp(c.humeur.plaisir + .08);
        c._forme = Object.assign(c._forme || {}, { tortillon: .8 }); c._rire = .9; c._ronronT = 0;
        if (RF.mouvement && x_(c)) RF.mouvement.sauter(c, .14);
        cri(monde, c, 'rire', .8);
        break;
      case 'masse': c._ronronT = 3; c.humeur.plaisir = clamp(c.humeur.plaisir + .03); c._tenue = .6; c._forme = Object.assign(c._forme || {}, { galette: .4 }); break;
      case 'retourne':   // dessous ou flanc bas : elle se renverse et se roule
        c._tenue = 1.4; c.roulis = 0; c._forme = Object.assign(c._forme || {}, { galette: .5, tortillon: .5 });
        c._roule = 1.4; c._ronronT = 2; c.humeur.plaisir = clamp(c.humeur.plaisir + .06); cri(monde, c, 'rire', .5);
        break;
      default: break;
    }
  }

  const LIBELLES = {
    dormir: 'Fait dodo', abri: 'Rentre au nid', garder: 'Garde ses petits au nid', calin: 'Fait un câlin au nid', reserve: 'Range un fruit dans la réserve', cueillir: 'Cherche des fruits', jouer: 'Joue', inviter: 'Cherche un copain de jeu', jouerAvec: 'Joue avec un ami',
    explorer: 'Explore', toiletter: 'Fait la toilette d\u2019un proche', consoler: 'Console un ami', guetter: 'Guette le ciel', creuser: 'Creuse le nid',
    soleil: 'Se repose', suivre: 'Reste près de son parent', farce: 'Prépare une farce', enseigner: 'Montre quelque chose', visiter: 'Rend visite',
    errer: 'Se promène', venir: 'Arrive', accueillir: 'Va dire bonjour', festin: 'Festin !', veillee: 'Veillée', conseil: 'Conseil des anciens',
    fusion: 'Fusionne', mitose: 'Donne naissance', voyage: 'Part en voyage', bebe: 'Découvre le monde', toilette: 'Se fait chouchouter', lecon: 'Apprend',
  };
  function intention(c) {
    const a = c._a, p = c._p;
    const type = p ? p.type : a ? a.type : c.dort ? 'dormir' : 'errer';
    const cible = a ? (a.o || a.ami || a.el || (a.src && a.src.id) || (a.ag && a.ag.id) || null) : p ? p.par || null : null;
    return { activite: type, cible, libelle: LIBELLES[c.etat] || LIBELLES[type] || '' };
  }

  RF.esprit = { auRepos, peutAimer, invalider, sonner, cri, pas, toucher, parler, lien, renforcer, intention, souvenir, alea, moment, maCellule, famille, trouver, index, pratiquer, connait, libre, fruitDe, sourcesFruit, FRUITS, ACTES, CONCEPTS, LIBELLES, A, changer, finir };
})();
