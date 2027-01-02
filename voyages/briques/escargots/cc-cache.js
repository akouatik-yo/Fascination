/* Cache-cache · la logique : à chaque visite, une peluche se cache ailleurs. Sans écran.
   Une cachette : { az, el, dist } depuis le point de vue (degrés, mètres ; même repère que lieux.json),
   sortie : [droite, haut] en mètres pour se montrer, taille (m). La carte des distances de la vue la cache à moitié. */
(function (r) {
  'use strict';
  const CC = r.CC = r.CC || {};
  CC.PELUCHES = ['lapin', 'ours', 'renard', 'pieuvre', 'chat', 'grenouille', 'elephant'];
  CC.cachettes = {};                       // { idVue: [cachette, …] } — à remplir avec les vues de la pièce
  CC.ajouter = (vue, liste) => (CC.cachettes[vue] = (CC.cachettes[vue] || []).concat(liste));
  const RAD = Math.PI / 180;
  /* les bonnes cachettes de la pièce, en points du plan (est, nord, hauteur) ; hauteurs à ajuster sur les vues finales */
  CC.PIECE = [
    { nom: 'derrière la malle', plan: [-2.7, -6.1, .55], taille: .45 }, { nom: 'sous la barque', plan: [-3, -2.3, .2], taille: .35 },
    { nom: 'derrière la baleine', plan: [3.5, 3.5, 3.6], taille: .5 }, { nom: 'étagère nord', plan: [6.2, 6.8, 1.6], taille: .45 },
    { nom: 'rideau de la cabine', plan: [-8.05, -6, .3], taille: .45 }
  ];
  /* pour une vue { pos (repère de l'appareil : est, haut, sud), az, champ } : ajoute celles qui tombent dans son cadre */
  CC.pourVue = (id, vue) => {
    const l = [];
    for (const c of CC.PIECE) {
      const d = [c.plan[0] - vue.pos[0], c.plan[2] - vue.pos[1], -c.plan[1] - vue.pos[2]], n = Math.hypot(...d), az = Math.atan2(d[0], -d[2]) / RAD, el = Math.asin(d[1] / n) / RAD;
      if (Math.abs((((az - vue.az) % 360) + 540) % 360 - 180) < (vue.champ || 45) * .85) l.push({ az, el, dist: n, taille: c.taille, sortie: [az > vue.az ? -.4 : .4, 0], penche: az > vue.az ? .3 : -.3, nom: c.nom });
    }
    if (l.length) CC.ajouter(id, l);
    return l.length;
  };
  /* une visite : garde la peluche déjà cachée tant qu'elle n'est pas trouvée depuis moins d'une heure */
  CC.visiter = (traces, t, hasard = Math.random) => {
    const T = Object.assign({ assises: [], cachee: null, dernier: null, trouvees: 0 }, traces || {});
    if (T.cachee && (!(CC.cachettes[T.cachee.vue] || [])[T.cachee.i] || t - T.cachee.t > 36e5)) T.cachee = null;
    if (!T.cachee) {
      const prises = new Set(T.assises.map((a) => a.vue + ':' + a.i));
      const places = Object.entries(CC.cachettes).flatMap(([vue, l]) => l.map((c, i) => ({ vue, i }))).filter((p) => !prises.has(p.vue + ':' + p.i) && (!T.dernier || p.vue + ':' + p.i !== T.dernier));
      if (places.length) {
        const p = places[Math.floor(hasard() * places.length)], libres = CC.PELUCHES.filter((e) => !T.assises.some((a) => a.espece === e)), l = libres.length ? libres : CC.PELUCHES;
        T.cachee = { vue: p.vue, i: p.i, espece: l[Math.floor(hasard() * l.length)], t };
      }
    }
    return T;
  };
  /* trouvée : elle garde la place ; cinq au plus restent assises, la plus ancienne retourne jouer */
  CC.trouver = (T) => {
    const c = T.cachee; if (!c) return null;
    T.assises = T.assises.filter((a) => a.espece !== c.espece).concat([{ vue: c.vue, i: c.i, espece: c.espece }]).slice(-5);
    T.dernier = c.vue + ':' + c.i; T.cachee = null; T.trouvees++; return c;
  };
  /* on l'entend pouffer : 0 (loin) à 1 (on la regarde). regard = { vue, az, el } ; voisines = distance en vues */
  CC.proximite = (T, regard, voisines) => {
    const c = T.cachee; if (!c) return 0;
    if (regard.vue !== c.vue) return .18 / (voisines && voisines(regard.vue, c.vue) || 2);
    const k = CC.cachettes[c.vue][c.i], a = Math.acos(Math.max(-1, Math.min(1, Math.sin(k.el * RAD) * Math.sin(regard.el * RAD) + Math.cos(k.el * RAD) * Math.cos(regard.el * RAD) * Math.cos((k.az - regard.az) * RAD)))) / RAD;
    return .25 + .75 * Math.max(0, 1 - a / 60);
  };
  if (typeof module !== 'undefined') module.exports = CC;
})(typeof window !== 'undefined' ? window : globalThis);
