/* La comédie : ce qu'un escargot veut, où il regarde, comment il le prend. Chaque réglage de l'acteur est un petit ressort que l'humeur tire ;
   rien n'est joué d'avance, tout part de l'instant où l'on en est.
   ES.comedie(acteur, caractère, graine) → { pas(dt, monde), toucher(point), goutte(point), humeur }
   monde : { bouge, sens, vitesse (mm/s), dort, cause, mange, course, oeil (point de la caméra), voisin (point ou null), double } */
(function (r) {
  'use strict';
  const ES = r.ES = r.ES || {}, { mix, borne, doux } = ES.formes, V = (T, a) => new T.Vector3(...a);
  /* debout : part du temps où il décolle l'avant (le reste du temps, le pied est à plat jusque sous la tête) ; leve : de combien ;
     haut, bas : paupières au repos ; pup : pupille ; curieux, peur, orgueil, lent : de 0 à 1 ; levre : sourire de repos */
  ES.CARACTERES = {
    senateur: { debout: .16, haut: .64, bas: .88, pup: .50, leve: .42, curieux: .25, peur: .12, orgueil: .55, lent: .75, levre: -.15, moue: .1, tete: 0, cligne: 5.5, ecart: .1 },
    frisson: { debout: .26, haut: 1.14, bas: 1.06, pup: .36, leve: .50, curieux: .55, peur: 1, orgueil: 0, lent: .05, levre: -.35, moue: 0, tete: .1, cligne: 1.9, ecart: .5 },
    zeste: { debout: .34, haut: 1.02, bas: .98, pup: .62, leve: .72, curieux: 1, peur: .3, orgueil: .1, lent: .2, levre: .75, moue: 0, tete: .15, cligne: 3.2, ecart: .8 },
    mousseline: { debout: .04, haut: .30, bas: .70, pup: .58, leve: .16, curieux: .12, peur: .2, orgueil: .1, lent: 1, levre: .35, moue: 0, tete: -.1, cligne: 3.8, ecart: .15 },
    marquis: { debout: .40, haut: .52, bas: .72, pup: .46, leve: 1.05, curieux: .3, peur: .35, orgueil: 1, lent: .45, levre: .1, moue: .45, tete: .3, cligne: 4.6, ecart: .1 }
  };
  const ressort = (f, z = 1) => ({ x: 0, v: 0, f, z });
  const tirer = (s, but, dt, k = 1) => { const w = 6.2832 * s.f * k, n = Math.max(1, Math.ceil(w * dt / .5)), h = dt / n; for (let i = 0; i < n; i++) { s.v += (w * w * (but - s.x) - 2 * s.z * w * s.v) * h; s.x += s.v * h; } return s.x; };
  const hasard = (g) => () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const onde = (t, p) => .6 * Math.sin(t + p) + .3 * Math.sin(t * 2.31 + p * 1.7) + .15 * Math.sin(t * 4.7 + p * 3.1);

  ES.comedie = (T, A, nom, graine = 1) => {
    const c = ES.CARACTERES[nom], h = hasard(graine * 7919), E = A.etat, R = {}, son = (q, k) => { if (o.son) o.son(q, k, A); };
    const s = (n, f, z) => (R[n] = R[n] || ressort(f, z));
    for (const [n, f, z] of [['leve', .55, .9], ['cou', .42, .95], ['etire', .5, .9], ['gonfle', .5, .7], ['rentre', .55, 1], ['queue', .3, 1], ['roulis', .8, .45], ['tangage', .8, .45], ['sourire', .9, 1], ['moue', .9, 1], ['mache', 3, 1], ['onde', .8, 1], ['allure', .5, 1]]) s(n, f, z);
    for (let i = 0; i < 2; i++) { s('l' + i, .75, .75); s('az' + i, .6, .8); s('el' + i, .6, .8); s('rx' + i, 2.6, .9); s('ry' + i, 2.6, .9); s('h' + i, 5, 1); s('b' + i, 5, 1); s('p' + i, 1.5, 1); s('pl' + i, 1.5, 1); s('ml' + i, 1.1, .8); s('se' + i, 4, 1); s('te' + i, .6, .9); R['l' + i].x = 1; R['h' + i].x = c.haut; R['b' + i].x = c.bas; R['p' + i].x = c.pup; R['ml' + i].x = 1; }
    const o = { c, humeur: 'calme', t: h() * 50, acte: null, son: null, avance: 0, vite: 1 };
    let clin = 1 + h() * 3, clinT = [9, 9], regards = [null, null], prochain = [0, 0], tete = 0, mache = 0, recul = 0;
    /* une scène : une suite de temps, chacun dit ce qu'il tire ; fin → la suivante, ou rien */
    const jouer = (humeur, temps) => { o.humeur = humeur; o.acte = { i: 0, t: 0, temps, humeur }; };
    let prochainLever = 2 + h() * 5 / Math.max(.05, c.debout);
    /* quoi : 'oeil', 'voisin', 'loin' (il hume) */
    o.lever = (quoi = 'loin', d = 2.2 + 2.4 * h(), k = 1) => { o.lever_ = { quoi, d, h: c.leve * k }; prochain = [o.t + d, o.t + d]; regards = [0, 1].map(() => quoi === 'loin' ? { rx: (h() - .5) * .8, ry: .32 } : { pt: quoi }); };
    const cligner = (i = 2, d = .0) => { if (i !== 1) clinT[0] = -d; if (i !== 0) clinT[1] = -d - (i === 2 ? h() * .07 : 0); };

    /* ——— touché du bout du doigt ——— */
    o.toucher = (pt) => {
      o.doigt = pt ? pt.clone() : null; const fois = o.acte && o.acte.humeur === 'vexe' ? 1 : 0; son('sursaut', 1);
      const sursaut = { d: .34, e: { l: [.10, .16], ml: .2, fermer: 1, gonfle: .7, leve: .05, etire: -.55, cou: 0, rentre: c.peur > .8 ? .42 : .10 + fois * .25, allure: 0, vif: 7, moue: .5 } };
      const cache = (d) => ({ d, e: { l: [.06, .06], ml: .15, fermer: 1, gonfle: .4, leve: .02, etire: -.5, rentre: c.peur > .8 ? .55 : .14 + fois * .3, allure: 0, tremble: c.peur, moue: .6 } });
      if (c.peur > .8) jouer('effraye', [sursaut, cache(1.6), { d: 1.0, e: { l: [.34, .05], haut: [1.1, 0], bas: [1, 0], pup: .22, regard: 'doigt', rentre: .25, leve: .1, etire: -.3, allure: 0, tremble: .6 } }, { d: .8, e: { l: [.10, .05], fermer: 1, rentre: .32, leve: .05, etire: -.35, allure: 0 } }, { d: 1.5, e: { l: [.7, .55], haut: [1.15, 1.15], pup: .25, regard: 'doigt', rentre: 0, leve: .12, etire: -.1, allure: 0, tremble: .35, sourire: -.8 } }, { d: 5, e: { regard: 'devant', haut: [1.1, 1.1], pup: .3, leve: 0, tend: .8, etire: .8, allure: 2.1, sourire: -.5, derriere: .25 } }]);
      else if (c.lent > .9) jouer('reveillee', [sursaut, cache(.9), { d: 2.2, e: { l: [.75, .2], haut: [.55, -.1], pup: .6, regard: 'doigt', leve: .12, allure: 0, moue: .5 } }, { d: 1.6, e: { l: [.7, .3], haut: [.12, -.1], leve: .08, allure: 0, moue: .2, sourire: .2 } }, { d: 3, e: { haut: [.25, .2], allure: .7 } }]);
      else if (c.orgueil > .8) jouer('vexe', [sursaut, cache(.7), { d: 1.2, e: { l: [.5, .8], haut: [.75, .75], regard: 'doigt', leve: .5, allure: 0, moue: 1, sourire: -.8 } }, { d: 2.4, e: { l: [1.15, 1.15], haut: [.18, .18], ry: .35, rx: -.7, cou: -.6, leve: 1.35, etire: .2, allure: 0, moue: .8, sourire: -.5, gonfle: .5 } }, { d: 4, e: { haut: [.34, .34], rx: -.5, ry: .2, leve: .95, cou: -.35, allure: .9, moue: .5, sourire: -.3 } }]);
      else if (c.curieux > .8) jouer('intrigue', [sursaut, cache(.45), { d: .9, e: { l: [.8, .3], haut: [1.12, .6], pup: .5, regard: 'doigt', leve: .5, allure: 0 } }, { d: 2.6, e: { l: [1.25, 1.2], haut: [1.15, 1.15], pup: .74, regard: 'doigt', leve: .95, etire: .6, vers: 1, allure: 0, sourire: 1, mache: .5 } }, { d: 2.5, e: { haut: [1.05, 1.05], regard: 'doigt', leve: 0, etire: .6, allure: .8, sourire: .9 } }]);
      else jouer('vexe', [sursaut, cache(1.1), { d: 1.3, e: { l: [.45, .08], haut: [.5, 0], bas: [.8, 0], pup: .4, regard: 'doigt', leve: .15, etire: -.25, allure: 0, moue: .8, sourire: -.6 } }, { d: 1.7, e: { l: [.85, .8], haut: [.42, .36], bas: [.6, .6], pup: .38, regard: 'doigt', leve: .5, etire: 0, allure: 0, moue: 1, sourire: -1, soupir: 1 } }, { d: 1.1, e: { l: [.95, .95], haut: [.08, .08], rx: -.3, ry: .1, leve: .0, cou: -.25, allure: 0, moue: .9, sourire: -.9 } }, { d: 5, e: { l: [1, 1], haut: [.42, .42], rx: -.1, ry: -.02, leve: 0, tend: 1, cou: -.12, etire: .6, allure: 1.9, moue: .7, sourire: -.6, derriere: .3 } }]);
    };
    /* ——— une goutte d'eau : bonheur sans mélange ——— */
    o.goutte = (pt) => { o.doigt = pt ? pt.clone() : null; son('goutte', 1); jouer('ravi', [{ d: .5, e: { l: [.5, .55], fermer: 1, leve: .3, allure: 0, vif: 3 } }, { d: 1.2, e: { l: [1.1, 1.1], haut: [1.15, 1.15], pup: .8, regard: 'doigt', leve: .8, allure: 0, sourire: 1 } }, { d: 4.2, e: { l: [1.05, 1], haut: [.14, .14], bas: [.5, .5], leve: .95, cou: 0, balance: 1, allure: 0, sourire: 1.1, mache: 1, mouille: 1, gonfle: .5 } }, { d: 2.4, e: { haut: [.8, .8], pup: .75, regard: 'oeil', leve: .6, allure: .2, sourire: 1.1, mouille: 1 } }, { d: 6, e: { allure: 1.5, leve: 0, sourire: .9, etire: .5, mouille: .6 } }]); };
    /* ——— on vient de lui coudre un bouton ——— */
    o.fier = () => jouer('fier', [{ d: .5, e: { l: [.75, .7], haut: [.3, .3], leve: .3, allure: 0, vif: 3 } }, { d: 2.4, e: { l: [1.1, 1.2], haut: [1.1, 1.1], pup: .7, rx: 1.15, ry: .1, cou: .45, leve: .75, allure: 0, sourire: .7 } }, { d: 2.4, e: { l: [1.12, 1.12], haut: [.6, .6], pup: .6, regard: 'oeil', cou: .15, leve: 1.05, allure: 0, sourire: 1.1, gonfle: .8 } }, { d: 5, e: { allure: 1.6, leve: 0, sourire: .9, etire: .5 } }]);
    o.double = (pt) => { if (o.acte) return; o.doigt = pt ? pt.clone() : null; jouer('double', [{ d: 1.6, e: { l: [1.15, 1.2], haut: [1.1, 1.1], regard: 'doigt', leve: .9, allure: .4 } }, { d: 2, e: { haut: [.4, .4], leve: .05, l: [.7, .7], gonfle: .3, allure: .4, sourire: -.8, moue: .6 } }, { d: 4, e: { etire: .8, leve: 0, tend: .9, allure: 1.5, haut: [.7, .7] } }]); };

    /* ——— la vie ordinaire ——— */
    const choisir = (i, M) => {
      const q = h(), dev = { rx: (h() - .5) * 1.3 + (i ? -.35 : .35), ry: (h() - .42) * .7 };
      if (M.cause && M.voisin && q < .8) return { pt: 'voisin' };
      if (q < .36 + .25 * c.curieux && M.oeil) return { pt: 'oeil' };
      if (M.voisin && q < .72) return { pt: 'voisin' };
      if (c.orgueil > .8 && q < .85) return { rx: -.1 + h() * .4, ry: .25 };
      return q > .9 ? { rx: i ? -1.9 : 1.9, ry: .05 } : dev;
    };
    const centre = new T.Vector3(), viser = (i, p) => A.viser(i, p);

    o.pas = (dt, M) => {
      o.t += dt; const t = o.t, a = o.acte; let e = null, kV = 1;
      if (a) { a.t += dt; while (o.acte && a.t > a.temps[a.i].d) { a.t -= a.temps[a.i].d; a.i++; if (a.i >= a.temps.length) { o.acte = null; o.humeur = 'calme'; } else if (a.temps[a.i].e.soupir) son('soupir', 1); else if (a.temps[a.i].e.allure > 1.4) son('effort', 1); else if (a.temps[a.i].e.mache) son('mache', 1); } if (o.acte) e = a.temps[a.i].e; }
      const dort = M.dort && !e, B = { leve: o.lever_ ? o.lever_.h : 0, tend: 0, etire: .25, cou: c.tete, gonfle: 0, rentre: 0, allure: M.bouge ? 1 : 0, sourire: c.levre, moue: c.moue, mache: 0 };
      if (dort) Object.assign(B, { rentre: M.profond ? 1 : .0, leve: 0, etire: -.25, allure: 0, moue: 0, sourire: .3 });
      if (M.mange && !e) Object.assign(B, { leve: 0, etire: -.05, allure: 0, mache: 1, sourire: .5, tend: .3 });
      if (M.course === 'arrive' && !e) Object.assign(B, { allure: 0, sourire: 1, leve: B.leve + .12, gonfle: .5 });
      if (M.cause && !e) Object.assign(B, { leve: Math.sin(t * .31 + graine * 2) > .1 ? .6 * c.leve + .2 : .0, allure: 0, mache: Math.sin(t * .9) > 0 ? .8 : 0, sourire: .6 });
      if (M.course === 'sprint' && !e) Object.assign(B, { leve: 0, tend: 1, etire: .9, allure: 2, moue: .3 });
      if (e) { for (const k of Object.keys(B)) if (e[k] != null) B[k] = e[k]; kV = e.vif || 1; }
      /* se redresser : un événement, avec sa raison ; il décolle l'avant, tient la pose, se repose de tout son poids */
      if (e || dort || M.mange || M.course === 'sprint') o.lever_ = null;
      else if (o.lever_) { if ((o.lever_.d -= dt) < 0) { o.lever_ = null; prochainLever = 3.4 / Math.max(.03, c.debout) * (1 - c.debout) * (.6 + .8 * h()); } }
      else if ((prochainLever -= dt) < 0) o.lever(h() < .5 && M.voisin ? 'voisin' : h() < .35 + .4 * c.curieux ? 'oeil' : 'loin');
      if (o.lever_) B.allure *= .25;
      /* la tête cherche, hésite, suit ce que regardent les yeux */
      if (t > tete) { tete = t + 3 + h() * 6; o.teteBut = (h() - .5) * 1.1 * (.35 + c.curieux); }
      const vers = e && e.vers && o.doigt ? borne(viser(0, o.doigt)[0], -1, 1) : null;
      const cou = e && e.cou != null ? e.cou : vers != null ? E.cou + vers * .5 : B.cou + (dort || e ? 0 : o.teteBut || 0) + .10 * onde(t * .5, 1);
      const souffle = Math.sin(t * 1.5), trem = e && e.tremble ? e.tremble * .05 * Math.sin(t * 47) : 0;
      const avantL = R.leve.x; E.leve = Math.max(0, tirer(R.leve, B.leve * (1 + .10 * onde(t * .62, 2)), dt, kV * (B.leve < R.leve.x ? 1.25 : 1)) + trem * Math.min(1, B.leve * 4)); if (R.leve.x < 0) { if (R.leve.v < -.05) { const f = Math.min(1, -R.leve.v * 1.6); R.gonfle.v += f * 2.2; R.etire.v -= f * .9; R.tangage.v += f * .25; } R.leve.x = 0; R.leve.v = Math.max(0, R.leve.v); }
      if (avantL > .10 && R.leve.x <= .10) son('ventouse', 1); const suit = !e && !dort && regards[0] && regards[0].pt === 'voisin' ? .42 * borne(R.rx0.x, -1.7, 1.7) : 0; /* il tourne le cou vers celui qui le suit */
      E.cou = tirer(R.cou, cou + suit + (e && e.balance ? .32 * Math.sin(t * 2.2) : 0), dt, kV) + trem * .6;
      E.etire = tirer(R.etire, B.etire + .30 * Math.sin(E.phase * .62) * Math.min(1, R.allure.x), dt, kV); E.elan = 2.4 * Math.sin(E.phase * .62 - 1.3) * Math.min(1, R.allure.x); E.gonfle = tirer(R.gonfle, B.gonfle + .10 * souffle, dt, kV);
      E.rentre = borne(tirer(R.rentre, B.rentre, dt, kV * (B.rentre < R.rentre.x ? .55 : 1)), 0, 1); E.queue = tirer(R.queue, -.15 - E.cou * .35 + .12 * onde(t * .3, 5), dt);
      /* la coquille suit avec un temps de retard : elle roule et tangue */
      const al = tirer(R.allure, B.allure, dt, kV > 1 ? 3 : 1); E.roulis = tirer(R.roulis, .035 * Math.sin(E.phase * .62 + 1.2) * al - E.cou * .10 + R.leve.v * .02, dt); E.tangage = tirer(R.tangage, .025 * Math.sin(E.phase * .62) * al + R.etire.v * .05 + R.leve.v * .03, dt);
      E.onde = tirer(R.onde, al > .05 ? Math.min(1.35, .75 + al * .3) : .18, dt); E.phase += dt * (al > .05 ? mix(.6, 1.7, borne(al / 2)) * 1.5 : .25); o.vite = al;
      E.sourire = tirer(R.sourire, B.sourire, dt); E.moue = tirer(R.moue, B.moue, dt); mache = e && e.mache != null ? e.mache : B.mache; E.mache = borne(tirer(R.mache, mache * (.5 + .5 * Math.sin(t * 6.5)) * .9 + (c.curieux > .8 && !e ? .12 * Math.max(0, Math.sin(t * .7)) : 0), dt), 0, 1);
      if (dort) { E.tangage += .012 * Math.sin(t * 1.15); E.roulis += .010 * Math.sin(t * 1.15 + .7); }
      E.souffle = .5 + .5 * Math.sin(t * .45 + 2) ** 3;
      /* les yeux : chacun le sien */
      clin -= dt; if (clin < 0) { clin = c.cligne * (.5 + h()); cligner(h() < .22 ? (h() < .5 ? 0 : 1) : 2); if (c.peur > .8 && h() < .5) clin = .42; }
      for (let i = 0; i < 2; i++) {
        const y = E.yeux[i], cote = i ? -1 : 1;
        if (t > prochain[i]) { const ens = h() > c.ecart; regards[i] = choisir(i, M); if (ens) regards[1 - i] = regards[i].pt ? regards[i] : { rx: regards[i].rx * .85, ry: regards[i].ry }; prochain[i] = t + mix(.7, 3.6, c.lent) * (.5 + h()); if (ens) prochain[1 - i] = prochain[i] + h() * .5; }
        let g = regards[i] || { rx: 0, ry: 0 }; if (e && e.regard === 'devant') g = { rx: 0, ry: 0 }; else if (e && e.regard) g = { pt: e.regard }; else if (e && e.rx != null) g = { rx: e.rx, ry: e.ry || 0 };
        if (e && e.derriere && Math.sin(t * 1.1) > .55 && i === 0) g = { rx: 1.9, ry: .05 };
        let rx = g.rx || 0, ry = g.ry || 0; const p = g.pt === 'oeil' ? M.oeil : g.pt === 'voisin' ? M.voisin : g.pt === 'doigt' ? (o.doigt || M.oeil) : null;
        if (p && A.tiges[i].centre) { const v = viser(i, p); rx = borne(v[0], -2, 2); ry = borne(v[1], -.7, .9); }
        const sac = .025 * Math.sin(t * 9 + i * 2) * (c.peur > .8 ? 1.6 : .4);
        y.rx = tirer(R['rx' + i], rx + sac, dt); y.ry = tirer(R['ry' + i], ry, dt);
        const ten = tirer(R['te' + i], e && e.tend != null ? e.tend : B.tend, dt); const l = e && e.l ? e.l[i] : dort ? .30 : M.mange ? .7 : 1 + .05 * cote; y.l = Math.max(.02, tirer(R['l' + i], l + (l > .3 ? .07 * onde(t * .8, i * 3) : 0), dt, kV * (l < R['l' + i].x ? 1 : .8)));
        /* la tige se penche vers ce qu'on regarde, et fouille l'air */
        y.az = tirer(R['az' + i], .40 * cote * (1 - .55 * ten) + R['rx' + i].x * .22 + .14 * onde(t * .7, i * 4 + 1), dt); y.el = tirer(R['el' + i], .98 - .40 * ten - .18 * Math.abs(R['rx' + i].x) * .5 + .10 * onde(t * .55, i * 5 + 2) + R['ry' + i].x * .12 - (dort ? .5 : 0), dt); y.courbe = .25 * onde(t * .6, i * 2 + 7);
        y.plis = tirer(R['pl' + i], l < .5 ? 1 : .1, dt); clinT[i] += dt; const k = clinT[i], ferme = k > 0 && k < .34 ? (k < .09 ? k / .09 : k < .15 ? 1 : 1 - (k - .15) / .19) : 0;
        let ha = c.haut, ba = c.bas; if (dort) { ha = -.24; ba = .12; } if (M.cause && !e) ha = Math.max(ha, .9); if (e) { if (e.haut) ha = e.haut[i]; if (e.bas) ba = e.bas[i]; if (e.fermer) { ha = -.24; ba = .12; } }
        const pv = R['ry' + i].x; if (ha > .1) ha += pv * .18; ha = tirer(R['h' + i], ha, dt, kV > 1 ? 2 : 1); ba = tirer(R['b' + i], ba, dt, kV > 1 ? 2 : 1); y.haut = mix(ha, -.24, ferme); y.bas = mix(ba, .12, ferme); y.serre = tirer(R['se' + i], (e && e.fermer ? .8 : 0) + ferme * .25 + (ha < .3 && !dort ? .2 : 0), dt);
        const lum = .03 * Math.sin(t * 2.3) + .02 * Math.sin(t * 7.1); y.pup = borne(tirer(R['p' + i], (e && e.pup ? e.pup : c.pup + (g.pt ? .08 : 0)) + lum, dt), .16, .82);
        const m = E.petits[i]; m.l = tirer(R['ml' + i], (e && e.ml != null ? e.ml : dort ? .3 : 1) + .12 * onde(t * 1.3, i * 2), dt, kV); m.az = .5 * cote + .25 * onde(t * 1.1, i * 3 + 2); const Q0 = A.tiges[2 + i].u.uQ.value[0], Lp = A.e.petit * m.l, sol = Math.asin(borne((Q0.y - .55) / Math.max(1, Lp), 0, .95)), tape = .5 + .5 * Math.sin(t * 2.1 + i * 2.4 + Math.sin(t * .7)); /* elles tâtent le bois, l'une après l'autre */ m.el = R.leve.x < .2 ? -sol * mix(.62, 1, tape) - .06 : -.28 + .22 * onde(t * 1.4, i * 4);
      }
      o.mouille = mix(o.mouille || 0, e && e.mouille ? e.mouille : 0, Math.min(1, dt * 1.5)); void centre; void recul; void doux; void V;
      A.poser(t); return al;
    };
    o.cligner = cligner; return o;
  };
})(typeof window !== 'undefined' ? window : globalThis);
