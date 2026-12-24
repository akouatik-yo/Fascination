/* Le Cristal · l'atelier des pierres : la croissance dans un travailleur, jamais dans le fil de la page (voir CONTRAT.md).
   const A = CR.pierreAtelier() ; A.pousser(o, place, { peau(p), corps(X) }) ; A.lame({…}) → Promise ; A.profil(…) ; A.detruire()
   o : celui de CR.pierreCroissance.pousser ; la version cuite d'avance (cr-pierre-depart.js) est jointe toute seule quand elle existe.
   Sans travailleur (interdit, muet plus de 15 s, en erreur) le même code tourne dans la page. */
(function (CR) {
  'use strict';
  function etabli(CR, envoyer) {       // le même des deux côtés
    const P = CR.pierreCroissance, places = {}, tampons = (x, L) => { if (x && x.buffer instanceof ArrayBuffer) L.push(x.buffer); else if (Array.isArray(x)) { if (x.length < 8) x.forEach((y) => tampons(y, L)); } else if (x && typeof x === 'object') for (const k in x) tampons(x[k], L); return L; };
    return (m) => {
      if (m.t === 'pousser') {
        const R = P.preparer(m.o, (k, v) => envoyer({ n: m.n, k, v }, tampons(v, []))); places[m.place] = R.G; const v = { d: R.d, g: R.g, s: R.s };
        envoyer({ n: m.n, k: 'corps', v: Object.assign(v, { L: R.G.cristaux.map(P.alleger), duree: R.G.duree, lieu: R.lieu, mineral: R.G.mineral }) }, tampons({ d: R.d, g: R.g, s: R.s }, []));
      } else if (m.t === 'peau') { const v = P.peau(m.graine, 'quartz'); envoyer({ n: m.n, k: 'fini', v }, tampons(v, [])); }
      else if (m.t === 'lame') { const G = places[m.place], v = G ? P.lame(G, m.N, m.A, m.B, m.cote) : null; envoyer({ n: m.n, k: 'fini', v }, tampons(v, [])); }
      else if (m.t === 'profil') { const v = P.profil(P.duo(m.graine).cristaux[0], m.cote); envoyer({ n: m.n, k: 'fini', v }, tampons(v, [])); }
    };
  }
  CR.pierreAtelier = function () {
    const enCours = new Map(); let n = 0, w = null, ici = null, mort = false, garde = 0;
    const recevoir = (m) => { const d = enCours.get(m.n); if (!d || mort) return; clearTimeout(garde); if (d.f[m.k]) d.f[m.k](m.v); if (m.k !== 'peau') enCours.delete(m.n); };
    function secours() { if (mort || ici) return; clearTimeout(garde); if (w) { try { w.terminate(); } catch (e) { /* */ } w = null; } ici = etabli(CR, (m) => recevoir(m)); for (const d of [...enCours.values()]) setTimeout(() => !mort && ici(d.m), 0); }
    try {
      const src = '(' + function (F, E) { const CR = {}; F(CR); const faire = E(CR, (m, L) => self.postMessage(m, L)); self.onmessage = (e) => faire(e.data); } + ')(' + CR.pierreCroissance.fabrique + ',' + etabli + ');';
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); w = new Worker(url); setTimeout(() => URL.revokeObjectURL(url), 4000);
      w.onmessage = (e) => recevoir(e.data); w.onerror = (e) => { console.warn('atelier des pierres : ' + (e.message || 'travailleur refusé')); secours(); };
    } catch (e) { secours(); }
    const demander = (m, f) => { m.n = ++n; enCours.set(m.n, { m, f }); if (ici) setTimeout(() => !mort && ici(m), 0); else { w.postMessage(m); clearTimeout(garde); garde = setTimeout(secours, 15000); } return m.n; };
    const cuits = {};
    return {
      pousser(o, place, f) { const cle = (o.mineral || 'quartz') + ':' + o.graine; o = Object.assign({}, o); if (!(o.ajoutes && o.ajoutes.length) && !(o.retires && o.retires.length) && CR.pierreDepart && CR.pierreDepart[cle]) { if (!cuits[cle]) { const s = atob(CR.pierreDepart[cle]), B = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) B[i] = s.charCodeAt(i); cuits[cle] = new Uint16Array(B.buffer); } o.cuit = cuits[cle]; } return demander({ t: 'pousser', o, place: place || 0 }, f); },
      peau: (graine, fini) => demander({ t: 'peau', graine }, { fini }),
      oublier: (k) => enCours.delete(k),
      lame: (o) => new Promise((ok) => demander(Object.assign({ t: 'lame' }, o), { fini: ok })), profil: (o) => new Promise((ok) => demander(Object.assign({ t: 'profil' }, o), { fini: ok })),
      dansLaPage: () => !!ici, detruire() { mort = true; clearTimeout(garde); enCours.clear(); if (w) w.terminate(); }
    };
  };
})(window.CR);
