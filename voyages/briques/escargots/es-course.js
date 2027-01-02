/* La course d'escargots · tout se déduit de l'heure : rien ne tourne entre deux visites.
   Une course dure trois jours et fait le tour de la pièce (64 m de moulure). */
(function (r) {
  'use strict';
  const ES = r.ES = r.ES || {};
  const DUREE = ES.DUREE = 3 * 864e5, TOUR = ES.TOUR = 64, DEPART = Date.UTC(2024, 0, 1, 7), PAS = 6e5, NP = DUREE / PAS;
  ES.COUREURS = [
    { nom: 'Émeraude', coque: '#1f8a62', filet: '#f0d488', motif: 'raies' },
    { nom: 'Nacre', coque: '#e8dcec', filet: '#c9a24e', motif: 'nacre' },
    { nom: 'Rubis', coque: '#a8203c', filet: '#ffd98a', motif: 'perles' },
    { nom: 'Lapis', coque: '#23388c', filet: '#f0d488', motif: 'etoiles' },
    { nom: 'Ambre', coque: '#d8862a', filet: '#fff0c0', motif: 'cabochons' }
  ];
  const alea = (g) => () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cache = new Map();
  /* la course entière, de dix minutes en dix minutes */
  ES.course = (n) => {
    if (cache.has(n)) return cache.get(n);
    const h = alea(Math.imul(n, 2654435761) ^ 0x5eed);
    const c = ES.COUREURS.map(() => ({ s: [0], etat: ['depart'], allure: .82 + h() * .34, reste: 0, quoi: 'avance', arrive: null }));
    let rencontre = 0;
    for (let k = 1; k <= NP; k++) {
      c.forEach((e) => {
        let s = e.s[k - 1];
        if (e.arrive != null) { e.s[k] = s; e.etat[k] = 'arrive'; return; }
        if (e.reste <= 0) {
          const v = h(), nuit = ((k * PAS / 36e5 + 7) % 24) < 6;
          if (v < (nuit ? .045 : .012)) { e.quoi = 'sieste'; e.reste = 6 + Math.floor(h() * 20); }
          else if (v > .993) { e.quoi = 'demi'; e.reste = 2 + Math.floor(h() * 5); }
          else if (v > .975) { e.quoi = 'gourmand'; e.reste = 2 + Math.floor(h() * 4); }
          else if (v > .955) { e.quoi = 'sprint'; e.reste = 3 + Math.floor(h() * 5); }
          else e.quoi = 'avance';
        }
        e.reste--;
        const v = TOUR / (NP * .74) * e.allure * (.6 + h() * .8);   // 74 % du temps suffit à qui ne flâne pas
        s += e.quoi === 'sieste' || e.quoi === 'gourmand' || e.quoi === 'cause' ? 0 : e.quoi === 'demi' ? -v : e.quoi === 'sprint' ? v * 2.1 : v;
        s = Math.max(0, s);
        if (s >= TOUR) { s = TOUR; e.arrive = k; }
        e.s[k] = s; e.etat[k] = e.arrive != null ? 'arrive' : e.quoi;
      });
      if (--rencontre < 0) for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
        const a = c[i], b = c[j];
        if (rencontre < 0 && a.etat[k] === 'avance' && b.etat[k] === 'avance' && Math.abs(a.s[k] - b.s[k]) < .12 && k > 12 && h() < .25) { a.quoi = b.quoi = 'cause'; a.reste = b.reste = 3; rencontre = 30; }
      }
    }
    const rang = [0, 1, 2, 3, 4].sort((i, j) => (c[i].arrive || 1e9) - (c[j].arrive || 1e9) || c[j].s[NP] - c[i].s[NP]);
    const res = { n, coureurs: c, rang, vainqueur: rang[0] };
    cache.set(n, res); if (cache.size > 4) cache.delete(cache.keys().next().value);
    return res;
  };
  ES.numero = (t) => Math.floor((t - DEPART) / DUREE);
  /* où en sont-ils à l'instant t (ms) ? */
  ES.etat = (t) => {
    const n = ES.numero(t), C = ES.course(n), x = (t - DEPART - n * DUREE) / PAS, k = Math.min(NP - 1, Math.floor(x)), f = x - k;
    return { n, reste: (NP - x) * PAS, coureurs: C.coureurs.map((e, i) => ({ i, s: e.s[k] + (e.s[k + 1] - e.s[k]) * f, etat: e.etat[k + 1], fini: e.arrive != null && e.arrive <= x, rang: e.arrive != null && e.arrive <= x ? C.rang.indexOf(i) + 1 : 0 })) };
  };
  /* les traces : le pari, les boutons gagnés, ce qu'on avait vu la dernière fois */
  ES.visiter = (traces, t) => {
    const T = Object.assign({ boutons: 3, pari: null, vu: null, paye: null }, traces || {}), e = ES.etat(t);
    let gain = null;
    if (T.pari && T.pari.n < e.n) { const w = ES.course(T.pari.n).vainqueur; gain = { gagne: w === T.pari.i, vainqueur: w }; if (gain.gagne) T.boutons += 5; else T.boutons = Math.max(1, T.boutons); T.pari = null; }
    const depuis = T.vu && T.vu.n === e.n ? T.vu.s : null;
    T.vu = { n: e.n, s: e.coureurs.map((c) => c.s), t };
    return { traces: T, etat: e, gain, depuis };
  };
  ES.parier = (T, i, t) => { const n = ES.numero(t); if ((T.pari && T.pari.n === n) || T.boutons < 1 || ES.etat(t).coureurs.some((c) => c.fini)) return false; T.boutons--; T.pari = { n, i }; return true; };
  if (typeof module !== 'undefined') module.exports = ES;
})(typeof window !== 'undefined' ? window : globalThis);
