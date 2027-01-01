/* Voyages · profils · noyau (boutique seulement). Global PF. Voir CONTRAT.md et NOTES.md.
   Règle d'or : une sauvegarde de profil n'est jamais effacée d'un endroit avant d'être écrite et validée ailleurs.
   - les clés du profil courant vivent dans localStorage, sous leurs noms d'origine ;
   - celles des autres dans IndexedDB « voyages-profils », magasin « cles » ;
   - l'échange écrit d'abord, en UNE transaction, la photo du sortant et le témoin ; tant que le témoin est là, on peut finir ou annuler. */
(function (g) {
  'use strict';
  const BASE = 'voyages-profils', MAGASINS = ['profils', 'cles', 'suivi', 'etat'];
  const K = { courant: 'voyages.profils.courant', temoin: 'voyages.profils.echange', fil: 'voyages.profils.fil', comptes: 'voyages.profils.compteurs', demande: 'voyages.profils.demande', secours: 'voyages.profils.secours', tour: 'voyages.profils.tour' };
  const JETE_MS = 30 * 86400e3, GROS = 50 * 1048576, FORMAT = 'voyages-profil', VERSION = 1;
  /* clés de l'APPAREIL, jamais échangées (tout le reste appartient au profil, y compris les clés encore inconnues) */
  const APPAREIL = [
    /^voyages\.profils\./, /^voyages-journal/, /^voyages\.autorisations\./,
    /^[\w.-]+:qualite2?:/, /^ro-finesse/,                       // qualité réglée pour cette machine
    /^[^:]*[-.](mesures?|banc)\d*$/, /^pc-etalon$/,             // mesures et étalonnages
    /^voyages-attente$/, /^bt\.calage$/,                        // réglages d'essai
    /^voyages\.grenier\.vg\d*\./, /^coffre:_t$/,                // caches refabricables
    /^vy-dm-carnet/,                                            // le carnet de l'architecte (notes sur la maquette du domaine)
  ];
  const deProfil = (k) => !APPAREIL.some((r) => r.test(k));
  const LS = () => g.localStorage;
  const lsLire = (k) => { try { return LS().getItem(k); } catch (e) { return null; } };
  const lsJSON = (k, d) => { try { const v = JSON.parse(LS().getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const lsMettre = (k, v) => { try { LS().setItem(k, v); return true; } catch (e) { return false; } };
  const lsOter = (k) => { try { LS().removeItem(k); } catch (e) { /* */ } };
  const clesLS = () => { const l = []; try { for (let i = 0; i < LS().length; i++) l.push(LS().key(i)); } catch (e) { /* */ } return l; };
  const photo = () => { const o = {}; for (const k of clesLS()) if (deProfil(k)) { const v = lsLire(k); if (v !== null) o[k] = v; } return o; };
  const pareil = (a, b) => { const x = Object.keys(a); return x.length === Object.keys(b).length && x.every((k) => b[k] === a[k]); };
  const enSerie = () => lsLire('voyages-journal:essais') !== null;           // série du robot d'essai : on n'enregistre rien
  const maintenant = () => Date.now();
  const nouvelId = () => 'p' + maintenant().toString(36) + Math.random().toString(36).slice(2, 6);
  const propre = (nom) => Array.from(String(nom == null ? '' : nom).normalize('NFC').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim()).slice(0, 16).join('').trim();
  const semblable = (a, b) => propre(a).toLocaleLowerCase('fr') === propre(b).toLocaleLowerCase('fr');

  /* coupures simulées par les essais : PF._coupe(étape) → true arrête net, sans rattrapage */
  const COUPURE = { coupure: true };
  const cran = (e) => { if (PF._coupe && PF._coupe(e)) throw COUPURE; };
  const passer = (x) => { if (x === COUPURE) throw x; };

  /* ------------------------------------------------------------------ la base */
  let db = null;
  const demande = (r) => new Promise((ok, ko) => { r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  function ouvrirDB() {
    return new Promise((ok) => {
      let fini = false; const rendre = (v) => { if (!fini) { fini = true; ok(v); } else if (v) v.close(); };
      try {
        const r = indexedDB.open(BASE, 1);
        r.onupgradeneeded = () => { const d = r.result; for (const m of MAGASINS) if (!d.objectStoreNames.contains(m)) d.createObjectStore(m); };
        r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); rendre(r.result); };
        r.onerror = () => rendre(null);
        setTimeout(() => rendre(null), 8000);
      } catch (e) { rendre(null); }
    });
  }
  const memoire = { profils: new Map(), cles: new Map(), suivi: new Map(), etat: new Map() };
  async function lire(mag, cle) {
    if (!db) return memoire[mag].get(cle);
    return demande(db.transaction(mag).objectStore(mag).get(cle));
  }
  async function tout(mag) {
    if (!db) return [...memoire[mag].values()];
    return demande(db.transaction(mag).objectStore(mag).getAll());
  }
  /* écritures groupées, atomiques : [[magasin, clé, valeur]] ; valeur undefined = effacer. Rend quand c'est validé sur le disque. */
  function ecrire(ops) {
    if (!db) {
      for (const [m, c, v] of ops) v === undefined ? memoire[m].delete(c) : memoire[m].set(c, v);
      if (etat.sansBase) lsMettre(K.secours, JSON.stringify({ profils: [...memoire.profils], suivi: [...memoire.suivi] }));
      return Promise.resolve();
    }
    return new Promise((ok, ko) => {
      let tx;
      try {
        tx = db.transaction([...new Set(ops.map((o) => o[0]))], 'readwrite', { durability: 'strict' });
        tx.oncomplete = () => ok(); tx.onabort = tx.onerror = () => ko(tx.error || new Error('écriture refusée'));
        for (const [m, c, v] of ops) { const s = tx.objectStore(m); v === undefined ? s.delete(c) : s.put(v, c); }
      } catch (e) { try { tx && tx.abort(); } catch (x) { /* */ } ko(e); }
    });
  }

  /* ------------------------------------------------------------------ état en mémoire */
  const etat = { courant: 'p1', profils: new Map(), sansBase: false, ecouteurs: [], panne: false, bancal: false };
  const emettre = () => { for (const f of etat.ecouteurs) { try { f(); } catch (e) { console.error(e); } } };
  /* toutes les opérations qui écrivent passent l'une après l'autre */
  let file = Promise.resolve();
  const serie = (f) => { const p = file.then(f); file = p.catch(() => {}); return p; };

  const suiviNeuf = (id) => ({ id, modules: {}, medailles: {}, journal: [], notes: {}, appliques: [] });
  const lireSuivi = async (id) => Object.assign(suiviNeuf(id), await lire('suivi', id));
  const ficheModule = (s, m) => s.modules[m] || (s.modules[m] = { vus: {}, temps: 0, visites: 0, records: {} });
  const noterJournal = (s, quoi, module, id) => { s.journal.push({ quand: maintenant(), quoi, module: module || null, id: id || null }); if (s.journal.length > 600) s.journal.splice(1, s.journal.length - 600); };

  const PF = (g.PF = Object.assign(g.PF || {}, { definitions: {}, _coupe: (g.PF && g.PF._coupe) || null, erreur: null }));

  /* ------------------------------------------------------------------ les listes des modules */
  PF.module = (id, def) => { PF.definitions[id] = def; };
  let listesP = null;
  /* toutes les listes : dans l'application, un seul fichier (modules.js, fait par l'assembleur) ; en développement, un par module du catalogue */
  PF.charger = () => listesP || (listesP = (async () => {
    const ici = PF.racine;
    const script = (src) => new Promise((ok) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = () => ok(true); s.onerror = () => { s.remove(); ok(false); }; document.head.appendChild(s); });
    if (g.PF_LISTES_GROUPEES) { await script(ici + 'listes.js'); return; }
    const M = g.BT && g.BT.modules, cat = M ? [...M.catalogue.values()] : [];
    if (!cat.length) { listesP = null; return; }
    await Promise.all([...new Set(cat.filter((m) => !m.futur && m.chemin).map((m) => m.chemin))].filter((c) => !PF.definitions[c]).map((c) => script(ici + 'modules/' + c + '.js')));
  })());
  PF.racine = (() => { try { return document.currentScript.src.replace(/[^/]*$/, ''); } catch (e) { return ''; } })();

  function partDe(def, fiche) {
    const d = (def && def.decouvertes) || []; let t = 0, v = 0;
    for (const x of d) { const p = x.poids > 0 ? x.poids : 1; t += p; if (fiche && fiche.vus[x.id]) v += p; }
    return t ? v / t : 0;
  }
  const total = (s) => { const ids = Object.keys(PF.definitions); return ids.length ? ids.reduce((n, m) => n + partDe(PF.definitions[m], s.modules[m]), 0) / ids.length : 0; };
  const resumeDe = (s) => ({ part: total(s), medailles: Object.keys(s.medailles).length, temps: Object.values(s.modules).reduce((n, m) => n + (m.temps || 0), 0), decouvertes: Object.values(s.modules).reduce((n, m) => n + Object.keys(m.vus || {}).length, 0) });
  /* un suivi modifié et le résumé gardé sur la fiche du profil, ensemble */
  async function garderSuivi(s, autres) {
    const p = etat.profils.get(s.id); const ops = [['suivi', s.id, s]].concat(autres || []);
    if (p) { const r = resumeDe(s); if (!Object.keys(PF.definitions).length && p.resume) r.part = p.resume.part; p.resume = r; ops.push(['profils', s.id, p]); }
    await ecrire(ops);
  }

  /* les quatre gestes du suivi, sur un suivi en mémoire ; rend true si quelque chose a changé */
  const appliquer = {
    vu(s, m, id, quand) {
      const f = ficheModule(s, m); if (f.vus[id]) return false; f.vus[id] = quand || maintenant();
      const def = PF.definitions[m]; if (def && !f.complet && partDe(def, f) >= 1) { f.complet = f.vus[id]; noterJournal(s, 'complet', m); }
      return true;
    },
    medaille(s, m, id) { const c = m + '/' + id; if (s.medailles[c]) return false; s.medailles[c] = maintenant(); noterJournal(s, 'medaille', m, id); return true; },
    record(s, m, id, v) {
      v = +v; if (!isFinite(v)) return false;
      const f = ficheModule(s, m), def = PF.definitions[m], r = def && (def.records || []).find((x) => x.id === id), a = f.records[id];
      if (a !== undefined && !(r && r.sens === 'moins' ? v < a : v > a)) return false;
      f.records[id] = v; const d = s.journal.find((j) => j.quoi === 'record' && j.module === m && j.id === id && maintenant() - j.quand < 3600e3);
      if (d) d.quand = maintenant(); else noterJournal(s, 'record', m, id);
      return true;
    },
  };

  /* le « fil » : ce que la page d'un module a annoncé. On valide dans la base, puis on retire du fil. */
  async function ramasser() {
    const l = lsJSON(K.fil, []); if (etat.bancal || !Array.isArray(l) || !l.length) return false;
    await PF.charger();
    const suivis = new Map();
    for (const e of l) {
      if (!e || !e.p || !e.m || !e.n) continue;
      if (etat.profils.size && !etat.profils.has(e.p)) continue;
      let s = suivis.get(e.p); if (!s) suivis.set(e.p, (s = await lireSuivi(e.p)));
      if (s.appliques.indexOf(e.n) >= 0) continue;
      s.appliques.push(e.n); if (s.appliques.length > 300) s.appliques.splice(0, s.appliques.length - 300);
      if (e.t === 'vu') appliquer.vu(s, e.m, e.id, e.q); else if (e.t === 'medaille') appliquer.medaille(s, e.m, e.id); else if (e.t === 'record') appliquer.record(s, e.m, e.id, e.v);
    }
    for (const s of suivis.values()) await garderSuivi(s);
    if (etat.panne) return suivis.size > 0;                   // base en panne : le fil reste, il sera repris
    const faits = new Set(l.map((e) => e && e.n)), reste = lsJSON(K.fil, []).filter((e) => e && !faits.has(e.n));
    if (reste.length) lsMettre(K.fil, JSON.stringify(reste)); else lsOter(K.fil);
    return suivis.size > 0;
  }

  /* les outils S dans la boutique (pour deja) : écrivent dans un suivi déjà lu */
  function outils(s, m, touche) {
    return {
      module: m, demande: null, fini() {},
      vu: (id) => { if (appliquer.vu(s, m, id)) touche.oui = true; },
      medaille: (id) => { if (appliquer.medaille(s, m, id)) touche.oui = true; },
      record: (id, v) => { if (appliquer.record(s, m, id, v)) touche.oui = true; },
      compter: (id, n) => { const c = lsJSON(K.comptes, {}); const a = ((c[s.id] || {})[m] || {})[id] || 0; if (n) { c[s.id] = c[s.id] || {}; c[s.id][m] = c[s.id][m] || {}; c[s.id][m][id] = a + n; lsMettre(K.comptes, JSON.stringify(c)); } return a + (n || 0); },
      chaque() {}, espionner() {}, touche() {}, stock() {},
    };
  }
  /* lire(cle) d'une liste. « coffre:module/id » n'est dans localStorage qu'en repli : sinon la fiche est prise dans le coffre (fiches). */
  const liseur = (cles, fiches) => (cle) => {
    const v = cles ? (cle in cles ? cles[cle] : null) : lsLire(cle);
    if (v === null || v === undefined) { const f = fiches && String(cle).startsWith('coffre:') && fiches.get(String(cle).slice(7)); return f || null; }
    try { return JSON.parse(v); } catch (e) { return v; }
  };
  async function fichesCoffre(id) {
    const m = new Map();
    try { const b = await lireBase(g.PFG.nom('voyages-coffre', id)); const c = b && b.magasins.find((x) => x.nom === 'creations'); if (c) for (const [k, v] of c.entrees) m.set(k, v); } catch (e) { console.warn(e); }
    return m;
  }
  /* déduit ce qui est déjà fait des sauvegardes du profil courant */
  async function deduire(seul) {
    if (enSerie() || etat.bancal) return;
    await PF.charger();
    const id = etat.courant, s = await lireSuivi(id), touche = { oui: false };
    const ids = (seul ? [seul] : Object.keys(PF.definitions)).filter((m) => PF.definitions[m] && PF.definitions[m].deja);
    /* le coffre n'est relu que si une liste le demande */
    const lit = ids.some((m) => String(PF.definitions[m].deja).includes('coffre:')), lire_ = liseur(null, lit ? await fichesCoffre(id) : null), coffre = coffreDe(id, null);
    for (const m of ids) {
      try { await Promise.race([Promise.resolve(PF.definitions[m].deja(outils(s, m, touche), lire_, coffre)), new Promise((r) => setTimeout(r, 3000))]); } catch (e) { console.warn('profils, deja ' + m, e); }
    }
    const p = etat.profils.get(id);
    if (touche.oui || (p && (!p.resume || Math.abs((p.resume.part || 0) - total(s)) > 1e-9))) await garderSuivi(s);
  }
  async function actualiser() { await ramasser(); await deduire(); }

  /* ------------------------------------------------------------------ l'échange */
  function geler() { try { if (g.BT && g.BT.stock) g.BT.stock.ecrire = () => {}; } catch (e) { /* */ } }
  let ecrireBT = null;
  function degeler() { try { if (ecrireBT && g.BT && g.BT.stock) g.BT.stock.ecrire = ecrireBT; } catch (e) { /* */ } }
  /* remplace les clés de profil de localStorage par `cles`. Peut lever (stockage plein) ; on peut toujours recommencer depuis la base.
     localStorage n'arrive sur le disque que plus tard, mais dans l'ordre : la marque passe à « ~ » AVANT la première clé ôtée et ne
     reprend un nom qu'APRÈS la dernière posée. Un disque resté au milieu se reconnaît donc, même après la fin de l'échange.
     « tour » compte les échanges : un disque en retard d'un aller-retour se reconnaît aussi. */
  async function poser(cles, id) {
    const tour = ((await lire('etat', 'tour')) || 0) + 1;
    cran('marque'); LS().setItem(K.courant, '~');              // (plus court que ce qu'il remplace : passe même plein)
    for (const k of clesLS()) if (deProfil(k)) { cran('oter'); LS().removeItem(k); }
    for (const k of Object.keys(cles)) { if (!deProfil(k)) continue; cran('mettre'); LS().setItem(k, cles[k]); }
    cran('tour'); LS().setItem(K.tour, String(tour));
    cran('courant'); LS().setItem(K.courant, id);
    cran('pose');
    return tour;
  }
  async function conclure(id, tour) {
    await ecrire([['etat', 'courant', id], ['etat', 'tour', tour], ['etat', 'echange', undefined]]);
    etat.courant = id; lsOter(K.temoin); cran('conclu');
  }
  async function echanger(vers) {
    if (etat.sansBase) throw new Error('Cet appareil ne garde qu’un seul profil.');
    if (enSerie()) throw new Error('Une série d’essais est en cours : on ne change pas de profil.');
    const de = etat.courant; if (vers === de) return false;
    if (g.BT && g.BT.modules && g.BT.modules.courant) throw new Error('Ferme d’abord le module.');
    if (!etat.profils.has(vers)) throw new Error('Ce profil n’existe pas.');
    if (await lire('etat', 'echange')) throw new Error('Un changement de profil n’est pas terminé : relance Voyages.');
    try { await actualiser(); } catch (e) { passer(e); console.warn(e); }
    const nouv = await lire('cles', vers); if (!nouv || !nouv.cles) throw new Error('La sauvegarde de ce profil est introuvable : rien n’a changé.');
    if (g.BT && g.BT.stock) ecrireBT = g.BT.stock.ecrire;
    geler(); PF.occupe = true;
    let fait = false;
    try {
      let sortant;
      cran('avant-photo');
      for (let essai = 0; ; essai++) {
        sortant = photo();
        await ecrire([['cles', de, { cles: sortant, quand: maintenant() }], ['etat', 'echange', { de, vers, quand: maintenant() }]]);
        cran('apres-photo');
        if (pareil(sortant, photo())) break;                 // rien n'a bougé pendant l'écriture
        if (essai > 3) { await ecrire([['etat', 'echange', undefined]]); throw new Error('La sauvegarde bouge encore : réessaie.'); }
      }
      lsMettre(K.temoin, JSON.stringify({ de, vers }));      // (facultatif : la base fait foi)
      cran('temoin');
      try { await conclure(vers, await poser(nouv.cles, vers)); }
      catch (e) {
        passer(e);
        try { await conclure(de, await poser(sortant, de)); }  // on revient : la place du sortant est libre, il tient
        catch (x) { passer(x); etat.bancal = true; if (!PF._sansRecharge) g.location.reload(); throw x; }   // le témoin reste : le lancement finira
        throw new Error('Pas assez de place pour ouvrir ce profil : rien n’a changé.');
      }
      fait = true;
    } finally { degeler(); if (!fait) PF.occupe = false; }
    return true;
  }

  /* au lancement : finir (ou annuler) un échange coupé, et remettre d'accord localStorage et la base */
  async function mettreDeCote(motif) {
    const cles = photo(); if (!Object.keys(cles).length) return;
    const l = ((await lire('etat', 'secours')) || []).slice(-4); l.push({ quand: maintenant(), motif, courant: lsLire(K.courant), cles });
    await ecrire([['etat', 'secours', l]]);
  }
  async function reprendreEchange() {
    const e = await lire('etat', 'echange'); if (!e) return false;
    const a = await lire('cles', e.de), b = await lire('cles', e.vers);
    const vu = photo(), connues = (k) => (a && a.cles[k] === vu[k]) || (b && b.cles[k] === vu[k]);
    if (Object.keys(vu).some((k) => !connues(k))) await mettreDeCote('reprise d’un échange');
    for (const [snap, id] of [[b, e.vers], [a, e.de]]) {
      if (!snap) continue;
      try { await conclure(id, await poser(snap.cles, id)); return true; } catch (x) { passer(x); PF.erreur = x; }
    }
    throw new Error('échange impossible à terminer');          // le témoin reste : on réessaiera
  }

  async function demarrer() {
    let base = null;
    if (g.indexedDB) base = await ouvrirDB();
    if (!base) {
      etat.sansBase = true; etat.panne = !!g.indexedDB;
      const s = lsJSON(K.secours, null); if (s) { try { memoire.profils = new Map(s.profils); memoire.suivi = new Map(s.suivi); } catch (e) { /* */ } }
      etat.courant = (g.PFG && g.PFG.courant()) || 'p1';
      if (!memoire.profils.has(etat.courant)) memoire.profils.set(etat.courant, ficheNeuve(etat.courant, 'Visiteur'));
      for (const p of memoire.profils.values()) etat.profils.set(p.id, p);
      return { reprise: false };
    }
    db = base;
    for (const p of await tout('profils')) etat.profils.set(p.id, p);
    let courant = await lire('etat', 'courant'), reprise = false;
    if (await lire('etat', 'echange')) {
      try { reprise = await reprendreEchange(); } catch (x) { passer(x); etat.bancal = true; PF.erreur = x; console.error('profils', x); }
      courant = await lire('etat', 'courant'); if (!courant) courant = (g.PFG && g.PFG.courant()) || 'p1';
      etat.courant = courant; return { reprise };
    }
    lsOter(K.temoin);
    if (!courant) {                                            // premier lancement : tout ce qui existe est au premier profil
      courant = (g.PFG && g.PFG.courant()) || 'p1';            // (base perdue mais profil connu : on garde ses bases suffixées)
      const p = etat.profils.get(courant) || ficheNeuve(courant, 'Visiteur');
      await ecrire([['profils', courant, p], ['etat', 'courant', courant], ['suivi', courant, await lireSuivi(courant)]]);
      etat.profils.set(courant, p); lsMettre(K.courant, courant);
    } else {
      const ls = lsLire(K.courant), tour = (await lire('etat', 'tour')) || 0;
      if (ls !== courant || (+lsLire(K.tour) || 0) !== tour) {
        const snap = await lire('cles', courant), vide = !Object.keys(photo()).length;
        /* localStorage en retard ou resté au milieu d'un échange (coupure avant son écriture sur disque), ou effacé : la photo du
           profil courant fait foi. Sans marque mais plein (restauration du robot d'essai) : il appartient au profil courant. */
        if (snap && (ls === '~' || etat.profils.has(ls) || (!ls && vide))) {
          if (ls !== '~') await mettreDeCote('désaccord au lancement');
          try { await conclure(courant, await poser(snap.cles, courant)); reprise = true; } catch (x) { passer(x); etat.bancal = true; PF.erreur = x; }
        } else { lsMettre(K.tour, String(tour)); lsMettre(K.courant, courant); }
      }
    }
    etat.courant = courant;
    if (!etat.profils.has(courant)) { const p = ficheNeuve(courant, 'Visiteur'); etat.profils.set(courant, p); await ecrire([['profils', courant, p]]); }
    return { reprise };
  }
  const ficheNeuve = (id, nom, avatar) => ({ id, nom: propre(nom) || 'Visiteur', signe: false, avatar: avatar || null, cree: maintenant(), vuLe: maintenant(), jete: null, resume: { part: 0, medailles: 0, temps: 0, decouvertes: 0 } });

  /* purge : profils jetés depuis plus de 30 jours */
  async function purger() {
    if (etat.sansBase) return;
    for (const p of [...etat.profils.values()]) {
      if (!p.jete || p.id === etat.courant || maintenant() - p.jete < JETE_MS) continue;
      await ecrire([['profils', p.id, undefined], ['cles', p.id, undefined], ['suivi', p.id, undefined]]);
      etat.profils.delete(p.id);
      for (const b of g.PFG.bases) await detruireBase(g.PFG.nom(b, p.id));
      const c = lsJSON(K.comptes, {}); if (c[p.id]) { delete c[p.id]; lsMettre(K.comptes, JSON.stringify(c)); }
    }
  }

  PF.pret = serie(async () => {
    try {
      const r = await demarrer();
      if (r.reprise && !PF._sansRecharge) { g.location.reload(); await new Promise(() => {}); }   // la boutique a pu lire les clés d'avant
      try { await purger(); } catch (e) { passer(e); console.warn(e); }
    } catch (e) {
      passer(e); PF.erreur = e; console.error('profils', e);
      etat.courant = (g.PFG && g.PFG.courant()) || 'p1';
      if (!etat.profils.has(etat.courant)) etat.profils.set(etat.courant, ficheNeuve(etat.courant, 'Visiteur'));
    }
  });
  /* le reste peut attendre que la boutique soit montrée */
  PF.pret.then(() => setTimeout(() => serie(actualiser).then(emettre).catch((e) => console.warn(e)), 1500)).catch(() => {});

  /* ------------------------------------------------------------------ l'API */
  const copie = (p) => (p ? Object.assign({}, p, { courant: p.id === etat.courant }) : null);
  PF.liste = () => [...etat.profils.values()].filter((p) => !p.jete).sort((a, b) => a.cree - b.cree).map(copie);
  PF.corbeille = () => [...etat.profils.values()].filter((p) => p.jete).sort((a, b) => b.jete - a.jete).map((p) => Object.assign(copie(p), { reste: Math.max(0, Math.ceil((p.jete + JETE_MS - maintenant()) / 86400e3)) }));
  PF.courant = () => copie(etat.profils.get(etat.courant));
  PF.unSeul = () => etat.sansBase;
  PF.surChange = (f) => { etat.ecouteurs.push(f); return () => { etat.ecouteurs = etat.ecouteurs.filter((x) => x !== f); }; };

  async function creerDedans(nom, avatar) {
    if (etat.sansBase) throw new Error('Cet appareil ne garde qu’un seul profil.');
    const id = nouvelId(), p = ficheNeuve(id, nom, avatar); p.signe = !!propre(nom);
    const s = suiviNeuf(id); noterJournal(s, 'arrivee');
    await ecrire([['profils', id, p], ['cles', id, { cles: {}, quand: maintenant() }], ['suivi', id, s]]);
    etat.profils.set(id, p); return id;
  }
  PF.creer = async (nom, avatar) => { await PF.pret; const id = await serie(() => creerDedans(nom, avatar)); emettre(); return id; };
  PF.entrer = async (id) => {
    await PF.pret;
    const change = await serie(async () => {
      const p = etat.profils.get(id); if (!p || p.jete) throw new Error('Ce profil n’existe pas.');
      const c = await echanger(id); p.vuLe = maintenant(); await ecrire([['profils', id, p]]); return c;
    });
    if (change && !PF._sansRecharge) { geler(); g.location.reload(); }
    else { PF.occupe = false; emettre(); }
    return change;
  };
  PF.modifier = async (id, o) => {
    await PF.pret;
    await serie(async () => {
      const p = etat.profils.get(id); if (!p) throw new Error('Ce profil n’existe pas.');
      o = o || {}; if (o.nom !== undefined && propre(o.nom)) { p.nom = propre(o.nom); p.signe = true; } if (o.avatar !== undefined) p.avatar = o.avatar;
      await ecrire([['profils', id, p]]);
    });
    emettre(); return true;
  };
  /* rend false si le nom recopié n'est pas le bon. Jeter le profil courant fait d'abord entrer un autre (la boutique se recharge). */
  PF.jeter = async (id, recopie) => {
    await PF.pret;
    const r = await serie(async () => {
      const p = etat.profils.get(id); if (!p || p.jete) return { ok: false };
      if (etat.sansBase || !semblable(recopie, p.nom)) return { ok: false };
      let change = false;
      if (id === etat.courant) {
        let autre = [...etat.profils.values()].filter((x) => !x.jete && x.id !== id).sort((a, b) => b.vuLe - a.vuLe)[0];
        const vers = autre ? autre.id : await creerDedans('', null);
        change = await echanger(vers);
      }
      p.jete = maintenant(); await ecrire([['profils', id, p]]);
      return { ok: true, change };
    });
    if (r.change && !PF._sansRecharge) { geler(); g.location.reload(); } else { PF.occupe = false; if (r.ok) emettre(); }
    return r.ok;
  };
  PF.reprendre = async (id) => {
    await PF.pret;
    await serie(async () => { const p = etat.profils.get(id); if (!p) throw new Error('Ce profil n’existe plus.'); p.jete = null; await ecrire([['profils', id, p]]); });
    emettre(); return true;
  };

  PF.bilan = async (id) => {
    await PF.pret; await PF.charger();
    id = id || etat.courant;
    const s = await serie(async () => { if (id === etat.courant) await actualiser(); return lireSuivi(id); });
    const modules = {};
    for (const m of new Set(Object.keys(PF.definitions).concat(Object.keys(s.modules)))) {
      const f = s.modules[m] || { vus: {}, temps: 0, visites: 0, records: {} };
      modules[m] = { part: partDe(PF.definitions[m], f), vus: Object.assign({}, f.vus), temps: f.temps, visites: f.visites, records: Object.assign({}, f.records) };
    }
    return { id, total: total(s), modules, medailles: Object.assign({}, s.medailles), journal: s.journal.slice() };
  };
  /* petites choses gardées avec le profil (la disposition du cabinet, par exemple) */
  PF.note = async (cle, id) => { await PF.pret; const s = await lireSuivi(id || etat.courant); return s.notes[cle] === undefined ? null : s.notes[cle]; };
  PF.noter = async (cle, valeur, id) => { await PF.pret; await serie(async () => { const s = await lireSuivi(id || etat.courant); s.notes[cle] = valeur; await garderSuivi(s); }); };

  /* ------------------------------------------------------------------ pendant qu'un module est ouvert */
  let ouvert = null;                                            // { m, depuis (0 si caché) }
  async function compterTemps(fin) {
    const o = ouvert; if (!o) return;
    const t = maintenant(), ms = o.depuis ? Math.max(0, Math.min(t - o.depuis, 120000)) : 0, id = etat.courant;
    o.depuis = fin || document.hidden ? 0 : t;
    if (!ms || enSerie()) return;
    const s = await lireSuivi(id); ficheModule(s, o.m).temps += ms; await garderSuivi(s);
  }
  PF.ouvertModule = (m) => {
    if (ouvert) PF.fermeModule(ouvert.m);
    ouvert = { m, depuis: document.hidden ? 0 : maintenant() };
    return serie(async () => {
      if (enSerie()) return;
      await PF.charger();
      const s = await lireSuivi(etat.courant), f = ficheModule(s, m);
      if (!f.visites) noterJournal(s, 'module', m); f.visites++; await garderSuivi(s);
    }).catch((e) => console.warn('profils', e));
  };
  PF.fermeModule = () => {
    const o = ouvert; if (!o) return Promise.resolve(); const depuis = o.depuis; ouvert = null;
    return serie(async () => {
      ouvert = { m: o.m, depuis }; try { await compterTemps(true); } finally { ouvert = null; }
      await ramasser(); await deduire(o.m);
    }).then(emettre).catch((e) => console.warn('profils', e));
  };
  /* l'application peut être tuée module ouvert : on note le temps au fil de l'eau */
  setInterval(() => { if (ouvert) serie(async () => { await compterTemps(false); await ramasser(); }).catch(() => {}); }, 30000);
  if (g.document) document.addEventListener('visibilitychange', () => {
    if (!ouvert) return;
    if (document.hidden) serie(async () => { await compterTemps(false); await ramasser(); }).catch(() => {});
    else ouvert.depuis = maintenant();
  });
  /* un autre onglet (ordinateur) a changé de profil : on repart sur le bon */
  if (g.addEventListener) g.addEventListener('storage', (e) => { if (e.key === K.courant && e.newValue && e.newValue !== '~' && e.newValue !== etat.courant && !PF._sansRecharge) g.location.reload(); });

  /* ------------------------------------------------------------------ bases de créations : lire et écrire telles quelles */
  const ouvrirBrute = (nom, version, batir) => new Promise((ok, ko) => {
    const r = version ? g.PFG.ouvrir(nom, version) : g.PFG.ouvrir(nom); let absente = false;
    r.onupgradeneeded = (e) => { if (batir) batir(r.result); else if (!e.oldVersion) { absente = true; r.transaction.abort(); } };
    r.onsuccess = () => ok(r.result); r.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); absente ? ok(null) : ko(r.error); };
    setTimeout(() => ko(new Error('base occupée : ' + nom)), 8000);
  });
  const detruireBase = (nom) => new Promise((ok) => { try { const r = g.PFG.detruire(nom); r.onsuccess = r.onerror = () => ok(); r.onblocked = () => ok(); setTimeout(ok, 5000); } catch (e) { ok(); } });
  async function lireBase(nom) {
    if (!g.PFG || !g.PFG.ouvrir) return null;
    const d = await ouvrirBrute(nom); if (!d) return null;
    try {
      const noms = [...d.objectStoreNames], magasins = [];
      if (noms.length) {
        const tx = d.transaction(noms);
        await Promise.all(noms.map((n) => new Promise((ok, ko) => {
          const s = tx.objectStore(n), m = { nom: n, keyPath: s.keyPath, autoIncrement: s.autoIncrement, index: [...s.indexNames].map((i) => { const x = s.index(i); return { nom: i, keyPath: x.keyPath, unique: x.unique, multiEntry: x.multiEntry }; }), entrees: [] };
          magasins.push(m);
          const r = s.openCursor(); r.onerror = () => ko(r.error); r.onsuccess = () => { const c = r.result; if (!c) return ok(); m.entrees.push([c.primaryKey, c.value]); c.continue(); };
        })));
      }
      magasins.sort((a, b) => (a.nom < b.nom ? -1 : 1));
      return { version: d.version, magasins };
    } finally { d.close(); }
  }
  async function ecrireBase(nom, b) {
    await detruireBase(nom);
    const d = await ouvrirBrute(nom, b.version, (d) => {
      for (const m of b.magasins) {
        const o = {}; if (m.keyPath !== null && m.keyPath !== undefined) o.keyPath = m.keyPath; if (m.autoIncrement) o.autoIncrement = true;
        const s = d.createObjectStore(m.nom, o); for (const i of m.index || []) s.createIndex(i.nom, i.keyPath, { unique: i.unique, multiEntry: i.multiEntry });
      }
    });
    try {
      const noms = b.magasins.filter((m) => m.entrees.length).map((m) => m.nom); if (!noms.length) return;
      await new Promise((ok, ko) => {
        const tx = d.transaction(noms, 'readwrite', { durability: 'strict' }); tx.oncomplete = ok; tx.onabort = tx.onerror = () => ko(tx.error || new Error('écriture refusée'));
        try { for (const m of b.magasins) { if (!m.entrees.length) continue; const s = tx.objectStore(m.nom); for (const [c, v] of m.entrees) s.keyPath === null ? s.put(v, c) : s.put(v); } } catch (e) { try { tx.abort(); } catch (x) { /* */ } ko(e); }
      });
    } finally { d.close(); }
  }

  /* ---------- créations ---------- */
  /* accès aux créations gardées d'un profil : coffre.liste(module), coffre.lire(module, id), coffre.base(nom) ; coffre.creer({cle}) imite COFFRE */
  function coffreDe(id, cles) {
    let tousP = null;
    const toutes = () => tousP || (tousP = (async () => {
      let l = [];
      try { const b = await lireBase(g.PFG.nom('voyages-coffre', id)); const m = b && b.magasins.find((x) => x.nom === 'creations'); if (m) l = m.entrees.map((e) => e[1]); } catch (e) { console.warn(e); }
      const vus = new Set(l.map((e) => e.cle)), src = cles || photo();
      for (const k of Object.keys(src)) if (k.startsWith('coffre:')) { try { const e = JSON.parse(src[k]); if (e && e.cle && !vus.has(e.cle)) l.push(e); } catch (x) { /* */ } }
      return l;
    })());
    const resume = (e) => ({ id: e.id, module: e.module, nom: e.nom, vignette: e.vignette || null, cree: e.cree, modifie: e.modifie, taille: e.taille || 0, version: e.version });
    const C = {
      liste: async (m) => (await toutes()).filter((e) => e.module === m).map(resume).sort((a, b) => b.modifie - a.modifie),
      lire: async (m, i) => { const e = (await toutes()).find((x) => x.module === m && x.id === i); if (!e) return null; try { return Object.assign(resume(e), { donnees: JSON.parse(e.donnees) }); } catch (x) { return null; } },
      base: async (nom) => { const b = await lireBase(g.PFG.nom(nom, id)); if (!b) return null; const o = {}; for (const m of b.magasins) o[m.nom] = m.entrees; return o; },
      creer: (o) => { const m = (o && (o.cle || o.module)) || ''; return { liste: () => C.liste(m), lire: (i) => C.lire(m, i) }; },
    };
    return C;
  }
  PF.creations = async (id) => {
    await PF.pret; await PF.charger(); id = id || etat.courant;
    const cles = id === etat.courant ? null : ((await lire('cles', id)) || { cles: {} }).cles;
    const coffre = coffreDe(id, cles), lireCle = liseur(cles, await fichesCoffre(id)), l = [];
    for (const m of Object.keys(PF.definitions)) {
      const d = PF.definitions[m]; if (!d.creations) continue;
      try {
        const r = await Promise.race([Promise.resolve(d.creations(lireCle, coffre)), new Promise((ok) => setTimeout(() => ok([]), 5000))]);
        for (const c of r || []) l.push(Object.assign({}, c, { module: m, profil: id }));
      } catch (e) { console.warn('profils, créations ' + m, e); }
    }
    return l.sort((a, b) => (+new Date(b.date || 0)) - (+new Date(a.date || 0)));
  };
  /* rouvre une création du profil courant dans son module ; rend false si ce n'est pas possible */
  PF.rouvrir = (c) => {
    const M = g.BT && g.BT.modules;
    if (!c || !M || M.courant || (c.profil && c.profil !== etat.courant)) return false;
    const fiches = [...M.catalogue.values()].filter((x) => x.chemin === c.module && !x.futur), f = fiches.find((x) => !x.hash) || fiches[0];
    if (!f) return false;
    lsMettre(K.demande, JSON.stringify({ module: c.module, cle: c.cle, ouvrir: typeof c.ouvrir === 'function' ? undefined : c.ouvrir, quand: maintenant() }));
    g.dispatchEvent(new CustomEvent('pf-rouvrir', { detail: c }));
    const E = g.BT.entrees; M.ouvrir(f.id, { id: 'pf', cx: 0, cy: 0, rect: [0, 0, 1, 1], def: {} }, { crochet: E.eclat || E.zoom });
    return true;
  };

  /* ---------- le fichier à emporter ---------- */
  const b64 = async (blob) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => ko(r.error); r.readAsDataURL(blob); });
  const octets = (s) => { const bin = atob(s), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };
  const TABLEAUX = ['Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array', 'DataView'];
  async function coder(v) {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (v === undefined) return { $u: 1 };
    if (typeof v === 'number') return isFinite(v) && !Object.is(v, -0) ? v : { $n: Object.is(v, -0) ? '-0' : String(v) };
    if (typeof v === 'bigint') return { $g: String(v) };
    if (v instanceof Blob) { const o = { $b: await b64(v), type: v.type }; if (typeof File !== 'undefined' && v instanceof File) { o.nom = v.name; o.modifie = v.lastModified; } return o; }
    if (v instanceof ArrayBuffer) return { $a: await b64(new Blob([v])) };
    if (ArrayBuffer.isView(v)) return { $t: v.constructor.name, d: await b64(new Blob([v])) };
    if (v instanceof Date) return { $d: v.getTime() };
    if (v instanceof Map) return { $m: await coder([...v]) };
    if (v instanceof Set) return { $s: await coder([...v]) };
    if (Array.isArray(v)) { const a = []; for (const x of v) a.push(await coder(x)); return a; }
    const o = {}; let piege = false; for (const k of Object.keys(v)) { if (k[0] === '$' || k === '__proto__') piege = true; o[k] = await coder(v[k]); }
    return piege ? { $o: Object.entries(o) } : o;
  }
  function decoder(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(decoder);
    if ('$u' in v) return undefined;
    if ('$n' in v) return Number(v.$n);
    if ('$g' in v) return BigInt(v.$g);
    if ('$b' in v) return v.nom !== undefined ? new File([octets(v.$b)], v.nom, { type: v.type, lastModified: v.modifie }) : new Blob([octets(v.$b)], { type: v.type });
    if ('$a' in v) return octets(v.$a).buffer;
    if ('$t' in v) { if (TABLEAUX.indexOf(v.$t) < 0) throw new Error('type inconnu'); const b = octets(v.d).buffer; return new g[v.$t](b); }
    if ('$d' in v) return new Date(v.$d);
    if ('$m' in v) return new Map(decoder(v.$m));
    if ('$s' in v) return new Set(decoder(v.$s));
    const o = {}, poseK = (k, x) => Object.defineProperty(o, k, { value: decoder(x), enumerable: true, writable: true, configurable: true });
    if ('$o' in v) { for (const [k, x] of v.$o) poseK(k, x); return o; }
    for (const k of Object.keys(v)) poseK(k, v[k]); return o;
  }
  async function paquet(id) {
    const p = etat.profils.get(id); if (!p) throw new Error('Ce profil n’existe pas.');
    if (id === etat.courant && etat.bancal) throw new Error('Un changement de profil n’est pas terminé : relance Voyages.');
    if (id === etat.courant) await actualiser();
    const cles = id === etat.courant ? photo() : ((await lire('cles', id)) || {}).cles;
    if (!cles) throw new Error('La sauvegarde de ce profil est introuvable.');
    const bases = {};
    if (g.PFG) for (const n of g.PFG.bases) {
      const b = await lireBase(g.PFG.nom(n, id)); if (!b) continue;
      for (const m of b.magasins) { const e = []; for (const [c, v] of m.entrees) e.push([await coder(c), await coder(v)]); m.entrees = e; }
      bases[n] = b;
    }
    const s = await lireSuivi(id); delete s.id; delete s.appliques;
    return { format: FORMAT, version: VERSION, date: new Date().toISOString(), profil: { nom: p.nom, signe: p.signe, avatar: p.avatar, cree: p.cree }, cles, suivi: s, compteurs: lsJSON(K.comptes, {})[id] || {}, bases };
  }
  /* écrit en morceaux (un Blob), pour ne pas tenir une seule chaîne géante */
  function enBlob(P) {
    const l = ['{\n']; const tete = ['format', 'version', 'date', 'profil', 'cles', 'suivi', 'compteurs'];
    for (const k of tete) l.push(JSON.stringify(k) + ': ' + JSON.stringify(P[k], null, k === 'cles' || k === 'suivi' || k === 'profil' ? 1 : 0) + ',\n');
    l.push('"bases": {');
    Object.keys(P.bases).forEach((n, i) => {
      const b = P.bases[n]; l.push((i ? ',' : '') + '\n' + JSON.stringify(n) + ': {"version":' + b.version + ',"magasins":[');
      b.magasins.forEach((m, j) => {
        l.push((j ? ',' : '') + '\n {"nom":' + JSON.stringify(m.nom) + ',"keyPath":' + JSON.stringify(m.keyPath) + ',"autoIncrement":' + !!m.autoIncrement + ',"index":' + JSON.stringify(m.index) + ',"entrees":[');
        m.entrees.forEach((e, x) => l.push((x ? ',' : '') + '\n  ', JSON.stringify(e)));
        l.push(']}');
      });
      l.push(']}');
    });
    l.push('}\n}\n');
    return new Blob(l, { type: 'application/json' });
  }
  PF.fichier = async (id) => { await PF.pret; return serie(async () => enBlob(await paquet(id || etat.courant))); };
  PF.peser = async (id) => { const b = await PF.fichier(id); return { taille: b.size, gros: b.size > GROS }; };
  PF.emporter = async (id) => {
    await PF.pret; id = id || etat.courant;
    const blob = await PF.fichier(id), p = etat.profils.get(id);
    const court = p.nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'profil';
    const nom = 'voyages-profil-' + court + '-' + new Date().toISOString().slice(0, 10) + '.json';
    let ou = false;
    if (g.SOCLE && g.SOCLE.exporter) ou = await g.SOCLE.exporter(blob, nom, 'application/json', { mode: 'enregistrer' });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); ou = 'telechargement'; }
    return { ok: !!ou, ou, nom, taille: blob.size, gros: blob.size > GROS };
  };

  const ILLISIBLE = 'Ce fichier n’est pas un profil Voyages, ou il est abîmé.';
  const objet = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
  /* toujours un profil de plus ; la fiche n'est écrite qu'en dernier : un fichier abîmé ne laisse rien derrière lui */
  PF.accueillir = async (source) => {
    await PF.pret;
    if (etat.sansBase) throw new Error('Cet appareil ne garde qu’un seul profil.');
    let P; try { P = JSON.parse(typeof source === 'string' ? source : await source.text()); } catch (e) { throw new Error(ILLISIBLE); }
    if (!objet(P) || P.format !== FORMAT) throw new Error(ILLISIBLE);
    if (!(P.version >= 1)) throw new Error(ILLISIBLE);
    if (P.version > VERSION) throw new Error('Ce profil vient d’une version plus récente de Voyages : mets d’abord cet appareil à jour.');
    if (!objet(P.profil) || !objet(P.cles) || !objet(P.bases)) throw new Error(ILLISIBLE);
    const cles = {}, bases = {};
    try {
      for (const k of Object.keys(P.cles)) { if (typeof P.cles[k] !== 'string') throw 0; if (deProfil(k)) cles[k] = P.cles[k]; }
      for (const n of Object.keys(P.bases)) {
        if (!g.PFG || g.PFG.bases.indexOf(n) < 0) continue;
        const b = P.bases[n]; if (!(b.version >= 1) || !Array.isArray(b.magasins)) throw 0;
        bases[n] = { version: b.version, magasins: b.magasins.map((m) => ({ nom: m.nom, keyPath: m.keyPath, autoIncrement: m.autoIncrement, index: m.index, entrees: m.entrees.map((e) => [decoder(e[0]), decoder(e[1])]) })) };
      }
    } catch (e) { throw new Error(ILLISIBLE); }
    const r = await serie(async () => {
      const id = nouvelId(), p = ficheNeuve(id, P.profil.nom, objet(P.profil.avatar) ? P.profil.avatar : null);
      /* même surnom déjà dans le registre (le fichier revient sur l'appareil d'où il vient) : « Lune 2 », pour ne pas les confondre */
      const pris = new Set([...etat.profils.values()].filter((q) => !q.jete).map((q) => q.nom.toLowerCase())), base = p.nom;
      for (let n = 2; pris.has(p.nom.toLowerCase()); n++) { const fin = ' ' + n; p.nom = propre(Array.from(base).slice(0, 16 - fin.length).join('')) + fin; }
      p.signe = !!P.profil.signe; p.cree = +P.profil.cree || p.cree;
      const s = suiviNeuf(id), q = objet(P.suivi) ? P.suivi : {};
      if (objet(q.modules)) for (const [m, f] of Object.entries(q.modules)) if (objet(f)) s.modules[m] = Object.assign({}, f, { vus: objet(f.vus) ? f.vus : {}, records: objet(f.records) ? f.records : {}, temps: +f.temps || 0, visites: +f.visites || 0 });
      if (objet(q.medailles)) s.medailles = q.medailles;
      if (Array.isArray(q.journal)) s.journal = q.journal.filter(objet);
      if (objet(q.notes)) s.notes = q.notes;
      try {
        for (const n of Object.keys(bases)) await ecrireBase(g.PFG.nom(n, id), bases[n]);
        p.resume = resumeDe(s);
        await ecrire([['cles', id, { cles, quand: maintenant() }], ['suivi', id, s], ['profils', id, p]]);
      } catch (e) {
        for (const n of Object.keys(bases)) await detruireBase(g.PFG.nom(n, id));
        throw new Error('Impossible d’accueillir ce profil (place insuffisante ?). Rien n’a changé.');
      }
      etat.profils.set(id, p);
      if (objet(P.compteurs)) { const c = lsJSON(K.comptes, {}); c[id] = P.compteurs; lsMettre(K.comptes, JSON.stringify(c)); }
      return { id, nom: p.nom };
    });
    emettre(); return r;
  };

  /* pour les essais */
  PF._interne = { deProfil, photo, lire, tout, lireBase, ecrireBase, etat: () => etat, attendre: () => file };
})(typeof window !== 'undefined' ? window : globalThis);
