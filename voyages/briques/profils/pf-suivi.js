/* Voyages · profils · suivi : dans la page d'un module, chargé en dernier, avec sa liste (modules/<id>.js).
   PF.module(id, def) puis def.suivre(S) quand la page est prête. Rien par image, rien dans le module ne peut casser d'ici.
   Les annonces vont dans localStorage « voyages.profils.fil », ramassé par la boutique. */
(function (g) {
  'use strict';
  if (g.PF) return;
  const K = { courant: 'voyages.profils.courant', fil: 'voyages.profils.fil', comptes: 'voyages.profils.compteurs', demande: 'voyages.profils.demande', temoin: 'voyages.profils.echange' };
  const lsLire = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const lsMettre = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const profil = () => lsLire(K.courant) || 'p1';
  const muet = () => lsLire('voyages-journal:essais') !== null || lsLire(K.temoin) !== null;
  const essayer = (f, a) => { try { return f.apply(null, a || []); } catch (e) { console.warn('profils', e); } };

  function outils(module) {
    /* Le fil ne jette jamais rien : une seule entrée par découverte, par médaille et par record (la meilleure valeur remplace la
       précédente), sa taille est donc bornée par les listes. Les compteurs n'y passent pas (« compteurs », un nombre chacun).
       Si l'écriture est refusée (stockage plein), l'annonce reste en attente et repart à la suivante. */
    const deja = new Set(), attente = new Map(), meilleurs = new Map();
    const sens = (id) => { const d = g.PF.definitions[module], r = d && (d.records || []).find((x) => x.id === id); return r && r.sens === 'moins' ? -1 : 1; };
    const vider = () => {
      if (!attente.size) return;
      const l = lsJSON(K.fil, []);
      for (const [sig, e] of attente) {
        const i = l.findIndex((x) => x && x.p + '/' + x.m + '/' + x.t + '/' + x.id === sig);
        if (i < 0) l.push(e);
        else if (e.t === 'record' && (e.v - l[i].v) * sens(e.id) > 0) l[i] = e;      // (numéro neuf : le noyau ne la retirera pas avec l'ancienne)
      }
      if (lsMettre(K.fil, JSON.stringify(l))) attente.clear();
    };
    const annoncer = (t, id, v) => {
      if (muet()) return;
      const p = profil(), sig = p + '/' + module + '/' + t + '/' + id;
      if (t === 'record') { const a = meilleurs.get(sig); if (a !== undefined && (v - a) * sens(id) <= 0) return vider(); meilleurs.set(sig, v); }
      else { if (deja.has(sig)) return vider(); deja.add(sig); }
      attente.set(sig, { n: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), p, m: module, t, id, v, q: Date.now() });
      vider();
    };
    let demande = null, complement;
    const d = lsJSON(K.demande, null);                            // consommée une fois
    if (d && d.module === module) { try { localStorage.removeItem(K.demande); } catch (e) { /* */ } if (Date.now() - d.quand < 120000) { demande = d.cle; complement = d.ouvrir; } }
    const S = {
      module, demande, complement,                             // demande = la clé de la création ; complement = son « ouvrir »
      fini() { S.demande = null; },
      vu(id) { essayer(annoncer, ['vu', String(id)]); },
      medaille(id) { essayer(annoncer, ['medaille', String(id)]); },
      record(id, v) { v = +v; if (isFinite(v)) essayer(annoncer, ['record', String(id), v]); },
      compter(id, n) {
        if (n === undefined) n = 1;
        const p = profil(), c = lsJSON(K.comptes, {}), a = +(((c[p] || {})[module] || {})[id]) || 0;
        if (!n || muet()) return a + n;
        c[p] = c[p] || {}; c[p][module] = c[p][module] || {}; c[p][module][id] = a + n; lsMettre(K.comptes, JSON.stringify(c));
        return a + n;
      },
      /* interroge l'état, au moins toutes les 700 ms, pas quand la page est cachée. Rend un arrêt. */
      chaque(ms, fn) { const t = setInterval(() => { if (!document.hidden) essayer(fn); }, Math.max(700, +ms || 0)); return () => clearInterval(t); },
      /* apres(retour, arguments, objet) : après l'appel d'origine ; si le retour est une promesse, quand elle est tenue, avec sa valeur */
      espionner(objet, methode, apres) {
        try {
          const f = objet && objet[methode]; if (typeof f !== 'function') return false;
          objet[methode] = function (...a) {
            const r = f.apply(this, a), moi = this;
            if (r && typeof r.then === 'function') r.then((v) => essayer(apres, [v, a, moi]), () => {});
            else essayer(apres, [r, a, moi]);
            return r;
          };
          return true;
        } catch (e) { return false; }
      },
      /* fn(élément, événement) quand on touche un élément du sélecteur (ou son intérieur), même créé plus tard */
      touche(selecteur, fn) {
        const h = (e) => { let c = null; try { c = e.target && e.target.closest && e.target.closest(selecteur); } catch (x) { /* */ } if (c) essayer(fn, [c, e]); };
        document.addEventListener('click', h, true); return () => document.removeEventListener('click', h, true);
      },
      /* fn(clé, valeur) quand le module écrit une clé qui commence par prefixe (valeur lue du JSON si possible) */
      stock(prefixe, fn) { ecoutes.push([prefixe, fn]); espionnerStock(); },
    };
    return S;
  }
  const ecoutes = []; let pose = false;
  function espionnerStock() {
    if (pose) return; pose = true;
    try {
      const P = Storage.prototype, f = P.setItem;
      P.setItem = function (k, v) {
        const r = f.apply(this, arguments);
        if (this === g.localStorage) for (const [p, fn] of ecoutes) if (String(k).startsWith(p)) { let x = v; try { x = JSON.parse(v); } catch (e) { /* */ } essayer(fn, [String(k), x]); }
        return r;
      };
    } catch (e) { /* */ }
  }

  g.PF = {
    definitions: {},
    module(id, def) {
      g.PF.definitions[id] = def;
      try {
        if (!def.suivre) return;
        const S = outils(id);
        /* après tous les scripts, et après l'écran d'attente s'il y en a un */
        const lancer = () => { const A = g.VOYAGES_ATTENTE; if (document.readyState === 'loading' || (A && A.couvre)) return setTimeout(lancer, 400); essayer(def.suivre.bind(def), [S]); };
        setTimeout(lancer, 300);
      } catch (e) { console.warn('profils', e); }
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
