/* Le Tisserand du chaos · le défilé des matières : un voyage d'un peu moins de douze minutes (brique `voyage`).
   Chaque plan emploie un banc tel qu'il est, par son contrat ; tout est calculé pendant qu'on regarde.
   Aucune coupe : avant de changer de banc ou de matière, l'image sortante est photographiée, posée par-dessus,
   et s'efface en se rapprochant tandis que la suivante apparaît dessous. */
(function (CH) {
  'use strict';
  const N = CH.noyau;
  const essayer = (f) => { try { f(); } catch (e) { console.warn('défilé : ' + e.message); } };
  const regl = (i, ...l) => l.forEach(([c, v]) => essayer(() => i.regler(c, v)));
  let calme = false;                                       // mouvement réduit : ni rapprochements, ni voyages, ni dérive
  const vers = (i, q, d) => calme || essayer(() => i._ && i._.regard && i._.regard.aller(q, d));
  const respirer = (i, o) => calme || regl(i, ['souffle', o]);   // dentelle : jamais une image fixe
  const doux = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

  /* plan : banc, durée (s), titre et sous-titre (au début d'un acte), entrer(inst), pendant(inst, k 0..1) */
  const PLANS = [
    { banc: 'deux-fils', duree: 62, titre: 'I · Deux fils dans la nuit', sous: 'Ils partent presque du même point.', entrer: (i) => { i.appliquer('orage'); regl(i, ['matiere', 'soie'], ['courbe', false], ['renouveler', false], ['voile', true]); } },
    { banc: 'deux-fils', duree: 38, suite: true, entrer: (i) => vers(i, { zoom: 0.52 }, 30) },
    { banc: 'voliere', duree: 40, titre: 'II · Sculptures', sous: 'Verre, or, écume : les mêmes équations.', entrer: (i) => { i.appliquer('dadras'); regl(i, ['matiere', 'meduse']); vers(i, { zoom: 0.8 }, 34); } },
    { banc: 'voliere', duree: 36, entrer: (i) => { i.appliquer('halvorsen'); regl(i, ['matiere', 'or']); vers(i, { zoom: 0.75 }, 32); } },
    { banc: 'voliere', duree: 32, entrer: (i) => { i.appliquer('aizawa'); regl(i, ['matiere', 'ecume']); vers(i, { zoom: 0.7 }, 30); } },
    { banc: 'voliere', duree: 32, entrer: (i) => { i.appliquer('thomas'); regl(i, ['matiere', 'soie'], ['voyage', calme ? 'libre' : 'traversee']); } },
    { banc: 'dentelle', duree: 32, titre: 'III · Dentelle', sous: 'Une règle d’une ligne, des millions de fois.', entrer: (i) => { i.appliquer('coquille'); respirer(i, { regle: 0.06 }); } },
    { banc: 'dentelle', duree: 30, entrer: (i) => { i.appliquer('agate'); respirer(i, { regle: 0.05, tour: -0.5 }); } },
    { banc: 'dentelle', duree: 30, entrer: (i) => { i.appliquer('anemone'); regl(i, ['expo', 0.55]); respirer(i, { tour: 0.7, approche: 0.5 }); } },   // la règle ne bouge pas : la dérive brouillerait le feuilletage
    { banc: 'traversees', duree: 55, titre: 'IV · La feuille', sous: 'Chaque passage laisse un point.', entrer: (i) => { i.appliquer('lorenz'); regl(i, ['vue', 'volume']); } },
    { banc: 'traversees', duree: 45, entrer: (i) => { i.appliquer('thomas'); regl(i, ['vue', 'volume']); } },
    { banc: 'tailleur', duree: 48, titre: 'V · L’étoffe', sous: 'Ici les taches deviennent rayures.', entrer: (i) => { i.appliquer('metamorphose'); regl(i, ['matiere', 'email']); }, pendant: (i, k) => i.regarder({ z: 1 + 0.25 * doux(k), x: 0.5, y: 0.5 }) },
    { banc: 'tailleur', duree: 36, suite: true, pendant: (i, k) => i.regarder({ z: 1.25 + 2.2 * doux(k), x: 0.5, y: 0.5 - 0.06 * doux(k) }) },
    { banc: 'tailleur', duree: 30, entrer: (i) => { regl(i, ['matiere', 'velours']); i.regarder({ z: 2.6 }); }, pendant: (i, k) => i.regarder({ z: 2.6 - 1.2 * doux(k), x: 0.5, y: 0.44 + 0.2 * doux(k) }) },
    { banc: 'tailleur', duree: 30, entrer: (i) => { regl(i, ['matiere', 'soie']); i.regarder({ z: 1.4 }); }, pendant: (i, k) => i.regarder({ z: 1.4 + 1.1 * doux(k), x: 0.5 + 0.1 * doux(k), y: 0.64 }) },
    /* VI : le couplage du fil et de l’étoffe (la nappe vivante dans le volume, banc `couplage`) */
    { banc: 'couplage', duree: 90, titre: 'VI · La graine d’orage', sous: 'Les passages du fil fécondent l’étoffe.', entrer: (i) => i.appliquer('corail') },
    { banc: 'deux-fils', duree: 56, titre: 'Le fil seul', sous: 'Même départ : les deux n’en font qu’un.', entrer: (i) => { i.appliquer('jumeaux'); regl(i, ['courbe', false], ['matiere', 'soie']); vers(i, { zoom: 1.25 }, 50); } }
  ];

  CH.spectacle = function (app) {
    if (!window.VOYAGE || !window.ETATS) return null;
    const { E, ctx } = app;
    const calque = N.el('canvas', 'ch-fondu', null, { 'aria-hidden': 'true' }); app.scene.appendChild(calque);
    let plan = -1, occupe = false, depuis = null, pauseAvant = false;

    async function photographier() {
      const i = app.instance(), h = app.hote();
      if (!i || i.bouchon || !h) return false;
      const c = await i.photo(Math.round(h.clientWidth * (app.banc() === 'dentelle' ? 1 : Math.min(1.5, window.devicePixelRatio || 1))));
      calque.width = c.width; calque.height = c.height; calque.getContext('2d').drawImage(c, 0, 0);
      return true;
    }
    async function entrer(k) {
      occupe = true;
      const p = PLANS[k];
      try {
        calque.classList.remove('part');
        if (plan < 0 || !(await photographier())) { calque.width = calque.height = 2; const g = calque.getContext('2d'); g.fillStyle = '#03040a'; g.fillRect(0, 0, 2, 2); }
        calque.classList.add('la'); void calque.offsetWidth;
        app.ouvrir(p.banc);
        const i = app.instance();
        if (p.entrer && !i.bouchon) essayer(() => p.entrer(i));
        if (i.pause) i.pause(false);
      } catch (e) { console.warn('défilé : ' + e.message); }
      plan = k; occupe = false;
      /* deux images pour que la nouvelle scène soit peinte, puis l'ancienne se retire */
      requestAnimationFrame(() => requestAnimationFrame(() => calque.classList.add('part')));
    }

    const V = window.VOYAGE.creer({
      ecrin: E, nom: 'Le Tisserand du chaos', album: 'Le défilé des matières', boucle: false, depuisNoir: false, dureeTitre: 5000,
      tableaux: () => PLANS.map((p, k) => ({ id: 'p' + k, titre: p.titre || '', sous: p.sous || '', etat: {}, fondu: 0, maintien: p.duree, style: 'velours' })),
      appliquer(etat, info) {
        if (occupe) return;
        if (info.index !== plan) {
          /* un plan « suite » ne change ni le banc ni la matière : pas de fondu à faire */
          if (PLANS[info.index].suite && info.index === plan + 1) { plan = info.index; const i = app.instance(); if (PLANS[plan].entrer) essayer(() => PLANS[plan].entrer(i)); } else entrer(info.index);
          return;
        }
        const p = PLANS[plan], i = app.instance();
        if (p.pendant && !ctx.reduit && i && !i.bouchon) essayer(() => p.pendant(i, info.local / p.duree));
      },
      surDebut() { depuis = app.banc(); plan = -1; document.body.classList.add('ch-voyage'); },
      surFin() {
        document.body.classList.remove('ch-voyage'); calque.classList.remove('la', 'part');
        const i = app.instance(); if (i && i.pause) i.pause(pauseAvant); if (i && app.banc() === 'voliere') essayer(() => i.regler('voyage', 'libre'));
        if (i && app.banc() === 'dentelle') essayer(() => i.regler('souffle', null));
        plan = -1; app.relire(); E.reveiller();
      }
    });
    const pauser = V.pause;
    let enPause = false;
    V.pause = (v) => { enPause = v === undefined ? !enPause : !!v; pauser(enPause); const i = app.instance(); if (i && i.pause) i.pause(enPause); };
    return {
      demarrer(depuisSeconde) { calme = !!ctx.reduit; calque.classList.toggle('calme', calme); enPause = false; const i = app.instance(); pauseAvant = !!(i && i.enPause && i.enPause()); return V.demarrer(depuisSeconde); },
      arreter: () => V.arreter(), suivant: () => V.suivant(), aller: (k) => V.aller(k), enCours: () => V.enCours(), temps: () => V.temps(),
      duree: () => PLANS.reduce((a, p) => a + p.duree, 0), plans: PLANS, get plan() { return plan; }, get occupe() { return occupe; }, V
    };
  };
})(window.CH);
