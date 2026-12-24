/* Voyages — briques/travailleur · une simulation lente dans un worker, mélangée à l'affichage, et le doigt filtré
 *
 * Trois outils qui étaient recopiés (lave, sable) et que d'autres modules réécrivaient chacun à sa façon :
 *
 *   TRAVAILLEUR.unEuro(minCutoff, beta, dCutoff)  → { filtre(v, tSecondes), f(v, tMillisecondes), reset() }
 *       Le filtre One Euro (Casiez, Roussel et Vogel, CHI 2012) : un doigt lent ne tremble plus, un geste vif n'est pas retardé.
 *       Même calcul, bit à bit, que `unEuro` de briques/lave et de briques/sable (essai : travailleur-demo.html?essai).
 *
 *   TRAVAILLEUR.coureur(recevoir, { source, repli, delai })  → { demarrer(m), envoyer(m, transferts), regler(m), dansLaPage, detruire() }
 *       Lance `source` (le texte d'un script de worker, voir TRAVAILLEUR.source) dans un worker ; si le worker ne part pas ou se tait
 *       (fichier ouvert hors serveur, bloqueur, erreur au premier message, ou rien reçu `delai` ms après `demarrer`, 8000 par défaut), la simulation tourne dans la page : `repli(recevoir)`
 *       doit rendre { handle(m), stop() }. Le dernier message `demarrer` est rejoué dans le repli.
 *
 *   TRAVAILLEUR.source({ fabriques: [fonction…], amorce: 'code' })  → texte du script de worker
 *       Les fonctions (des fabriques sans état global, comme LAVE_NOYAU ou SABLE_NOYAU) sont recopiées par leur texte ; `amorce` les
 *       appelle et branche `postMessage` / `onmessage`.
 *
 *   TRAVAILLEUR.melange({ ecart, min, max, lissage })  → { recevoir(tMs) → emplacement, poids(tMs) → 0..1, vers(tMs), ecart, nombre }
 *       Le mélange des deux derniers états : la simulation envoie ses champs à son rythme (10 à 30 par seconde), l'affichage tourne
 *       à 60 ; on garde les deux derniers sur deux emplacements (0 et 1) et le nuanceur mélange `mix(e0, e1, poids)`.
 *       `recevoir` rend l'emplacement où écrire le nouvel état (l'autre que le plus récent) ; `poids` est la part de l'emplacement 1
 *       (lave : `blend`), qui glisse de l'ancien état vers le nouveau pendant l'écart habituel entre deux envois.
 *
 *   TRAVAILLEUR.flux(coureur, { tampons, accepte, typeRendre })  → { recevoir(img), prendre(), rendre(img), liberer() }
 *       Le tampon rendu au worker : la page ne garde que l'image la plus récente, l'envoie au GPU une fois par image affichée, et
 *       rend aussitôt au worker les tableaux dépassés (il les réécrit au lieu d'en allouer de neufs : plus de dents de scie du
 *       ramasse-miettes, voir le relevé de lave). Le worker doit répondre au message { type: 'rendre', <clé>: tableau… }.
 *
 * Origine : briques/lave (coureur, unEuro, mélange, repris de la bibliothèque `lava` de César Venzac, MIT, pour le pilotage du worker
 * et le mélange) et briques/sable (tampons rendus). Algorithme One Euro publié (BSD-3-Clause, Inria), réécrit ici.
 */
(function (g) {
  'use strict';

  function unEuro(minCutoff, beta, dCutoff) {
    let x = null, dx = 0, t0 = null;
    const alpha = (c, dt) => 1 / (1 + 1 / (2 * Math.PI * c * dt));
    const filtre = (v, t) => {
      const dt = t0 === null ? 1 / 60 : Math.min(1, Math.max(1e-4, t - t0));
      t0 = t;
      if (x === null) { x = v; return v; }
      const d = (v - x) / dt;
      dx += (d - dx) * alpha(dCutoff, dt);
      x += (v - x) * alpha(minCutoff + beta * Math.abs(dx), dt);
      return x;
    };
    return { reset() { x = null; dx = 0; t0 = null; }, filtre, f: (v, tMs) => filtre(v, tMs / 1000) };
  }

  function source(o) {
    return '"use strict";\n' + (o.fabriques || []).map((f) => f.toString()).join('\n') + '\n' + (o.amorce || '') + '\n';
  }

  function coureur(recevoir, o) {
    let worker = null, url = '', page = null, dernier = null, entendu = false, veille = 0;
    const delai = o.delai == null ? 8000 : o.delai;
    const guetter = () => { clearTimeout(veille); if (worker && !entendu && o.repli) veille = setTimeout(() => { if (entendu || !worker) return; if (g.document && g.document.hidden) guetter(); else versPage(); }, delai); };
    const versPage = () => {
      if (worker) worker.terminate();
      worker = null;
      if (page || !o.repli) return;
      page = o.repli(recevoir);
      if (dernier) page.handle(dernier);
    };
    try {
      if (o.sans || !g.Worker || !o.source) throw new Error('sans worker');
      url = URL.createObjectURL(new Blob([o.source], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = (e) => { entendu = true; recevoir(e.data); };
      worker.onerror = (e) => { if (e.preventDefault) e.preventDefault(); if (!entendu) versPage(); };
    } catch (e) { versPage(); }
    const envoyer = (m, tr) => { if (page) page.handle(m); else if (worker) worker.postMessage(m, tr || []); };
    return {
      demarrer(m) { dernier = m; envoyer(m); guetter(); },
      envoyer,
      regler(m) { if (dernier) Object.assign(dernier, m); envoyer({ type: 'set', ...m }); },
      get dansLaPage() { return !!page; },
      detruire() { clearTimeout(veille); if (worker) worker.terminate(); if (page) page.stop(); if (url) URL.revokeObjectURL(url); worker = null; },
    };
  }

  function melange(o) {
    o = o || {};
    const min = o.min == null ? 0.02 : o.min, max = o.max == null ? 0.5 : o.max, lissage = o.lissage == null ? 1 : o.lissage;
    let recent = 1, arrive = 0, nombre = 0, ecart = o.ecart == null ? 1 / 20 : o.ecart;
    return {
      recevoir(tMs) {
        const slot = recent === 0 ? 1 : 0;
        if (nombre) { const e = Math.max(min, Math.min(max, (tMs - arrive) / 1000)); ecart += (e - ecart) * lissage; }
        arrive = tMs; recent = slot; nombre++;
        return slot;
      },
      vers(tMs) { return nombre ? Math.min(1, (tMs - arrive) / 1000 / Math.max(ecart, 1e-3)) : 1; },
      poids(tMs) { const v = this.vers(tMs); return recent === 1 ? v : 1 - v; },
      get recent() { return recent; },
      get ecart() { return ecart; },
      get nombre() { return nombre; },
      get arrive() { return arrive; },
    };
  }

  function flux(run, o) {
    o = o || {};
    const accepte = o.accepte || (() => true), type = o.typeRendre || 'rendre';
    let attente = null, precedente = null, derniere = null, rendus = 0;
    const tampons = (img) => (o.tampons || Object.keys(img)).filter((k) => img[k] && img[k].buffer && img[k].byteLength !== undefined);
    function rendre(img) {
      if (!img) return;
      const m = { type }, tr = [];
      for (const k of tampons(img)) { m[k] = img[k]; tr.push(img[k].buffer); img[k] = null; }
      if (tr.length) { run.envoyer(m, tr); rendus++; }
    }
    return {
      recevoir(img) {
        if (!accepte(img)) { rendre(img); return false; }
        if (attente) rendre(attente);
        attente = img; return true;
      },
      prendre() {
        if (!attente) return null;
        const img = attente; attente = null;
        if (precedente) rendre(precedente);
        precedente = derniere; derniere = img;
        return img;
      },
      rendre,
      liberer() { rendre(attente); rendre(precedente); rendre(derniere); attente = precedente = derniere = null; },
      get derniere() { return derniere; },
      get precedente() { return precedente; },
      get rendus() { return rendus; },
    };
  }

  g.TRAVAILLEUR = { unEuro, coureur, source, melange, flux };
})(typeof window !== 'undefined' ? window : globalThis);
