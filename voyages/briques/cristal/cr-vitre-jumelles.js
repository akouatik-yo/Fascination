/* Le Cristal · la vitre : les jumelles et l'enquête (voir cr-vitre.js, qui l'emploie).
   La seconde vitre est une copie exacte de la première, au même instant. Le hasard dépend du lieu et de l'instant : sans geste,
   elles restent identiques ; un seul point chauffé, et l'écart naît là. L'enquête souffle en secret sur la seconde vitre, laisse
   le givre revenir, puis demande où. Quand il ne reste presque rien du souffle, elle le dit. */
(function (CR) {
  'use strict';
  const N = CR.noyau, borne = (v, a, b) => (v < a ? a : v > b ? b : v), CM = 60 / 2048;      // la fenêtre fait 60 cm de grand côté
  CR.vitreJumelles = function (o) {                   // o : { S, R, finesse, hote, ctx, alea }
    const S = CR.vitreSim.creer({ l: o.S.L, h: o.S.H, graine: o.S.graine, p: o.S.p }), couche = () => o.R().couche(S, o.finesse);
    let K = couche(), detail = 0, superpose = 0, voulu = false, volet = 0.5, tenu = null, e = null;
    const boite = N.el('div', 'cr-vitre-jumelles'); boite.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;opacity:0;transition:opacity .5s';
    boite.innerHTML = '<div class="v" style="position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:linear-gradient(#fff0,#ffe7c8cc 12%,#ffe7c8cc 88%,#fff0)"><i style="position:absolute;left:-17px;top:50%;width:36px;height:36px;margin-top:-18px;border-radius:50%;background:#0b1226b0;border:1.5px solid #ffe7c8;box-sizing:border-box;display:grid;place-items:center;color:#ffe7c8;font:15px/1 sans-serif;font-style:normal">‹ ›</i></div>'
      + '<span class="a" style="position:absolute;top:0;font:13px/1.3 var(--v-sans,sans-serif);color:#eef3ff;text-shadow:0 1px 4px #000,0 0 10px #000">intacte</span><span class="b" style="position:absolute;top:0;font:13px/1.3 var(--v-sans,sans-serif);color:#ffd9ad;text-shadow:0 1px 4px #000,0 0 10px #000">touchée</span>'
      + '<svg style="position:absolute;inset:0;width:100%;height:100%;overflow:visible"><g fill="none" stroke-width="2.2"><line stroke="#ffe7c8" stroke-dasharray="3 6"/><circle class="m" stroke="#eef3ff"/><circle class="p" stroke="#ff9a4a"/></g></svg>';
    o.hote.appendChild(boite); const ligne = boite.querySelector('.v'), ea = boite.querySelector('.a'), eb = boite.querySelector('.b'), svg = boite.querySelector('svg'), [tr, cm, cp] = [svg.querySelector('line'), svg.querySelector('.m'), svg.querySelector('.p')];
    const copier = () => { o.K().relever(); S.coller(o.S.copier()); K.rebatir(); o.K().rebatir(); };   // les deux cartes sont refaites de la même façon
    copier(); requestAnimationFrame(() => { boite.style.opacity = 1; });

    /* part des mailles qui diffèrent à moins de r du point */
    function ecart(x, y, r) { let n = 0, d = 0; const F = S.F, X0 = Math.max(0, (x - r) / F | 0), X1 = Math.min(S.fl - 1, (x + r) / F | 0), Y0 = Math.max(0, (y - r) / F | 0), Y1 = Math.min(S.fh - 1, (y + r) / F | 0); for (let j = Y0; j <= Y1; j++) for (let i = X0; i <= X1; i++) { if (Math.hypot(i * F - x, j * F - y) > r) continue; const k = j * S.fl + i, a = o.S.ep[k] > 60, b = S.ep[k] > 60; if (a || b) n++; if (a !== b) d++; } return n ? d / n : 0; }
    function couvert(T, x, y, r) { let n = 0, s = 0; for (let j = 0; j < T.gh; j++) for (let i = 0; i < T.gl; i++) if (Math.hypot(i * 8 + 4 - x, j * 8 + 4 - y) < r) { n++; s += Math.min(1, T.part[j * T.gl + i] * 2); } return s / Math.max(1, n); }

    const secret = (T, q, n) => { if (n < q.duree) { T.souffler(q.x, q.y, q.r, 1); T.doigt(q.x, q.y, q.x, q.y, 24, 0.8); } };
    const J = {
      S, ecart,
      get K() { return K; }, get volet() { return volet; }, set volet(v) { volet = borne(v, 0, 1); }, get enquete() { return e; }, get superpose() { return voulu; },
      get hate() { return e && e.phase === 'attente' ? 10 : e && e.phase === 'rejeu' ? 5 : 1; }, get fige() { return !!e && (e.phase === 'cherche' || e.phase === 'fini'); },
      superposer(v) { voulu = v == null ? !voulu : !!v; },
      recopier() { e = null; volet = 0.5; copier(); },
      /* un pas des deux vitres : l'appelant avance la première, ici la seconde */
      pas() {
        if (e && e.phase === 'attente') { secret(S, e.q, e.n); }
        if (e && e.phase === 'rejeu') secret(S, e.q, e.n);
        S.pas();
        if (!e) return; e.n++;
        if (e.phase === 'attente' && e.n > e.q.duree + 240) { const a = couvert(o.S, e.q.x, e.q.y, 90), b = couvert(S, e.q.x, e.q.y, 90); if (b > a * 0.86 || e.n > e.q.duree + 2700) { e.fin = S.copier(); e.total = e.n; e.reste = ecart(e.q.x, e.q.y, 130); e.phase = 'cherche'; volet = 0.5; o.ctx.emettre('reglages'); } }
        if (e.phase === 'rejeu' && e.n >= e.total) { S.coller(e.fin); K.rebatir(); e.phase = 'fini'; volet = 0.5; o.ctx.emettre('reglages'); }
      },
      premierePasse: () => !(e && e.phase === 'rejeu'),   // pendant le rejeu, seule la seconde vitre avance
      /* l'application souffle quelque part, sans le dire */
      enqueter(zone, essai) {
        const a = o.alea; copier(); voulu = false;
        const q = essai || { x: zone[0] + (0.14 + 0.72 * a()) * (zone[2] - zone[0]), y: zone[1] + (0.14 + 0.72 * a()) * (zone[3] - zone[1]), r: 55 + 65 * a(), duree: Math.round(14 + 60 * a()) };
        q.x = borne(q.x, 60, S.L - 60); q.y = borne(q.y, 60, S.H - 60);
        e = { phase: 'attente', q, n: 0, depart: S.copier() }; volet = 1; o.ctx.emettre('reglages');
      },
      designer(x, y) {
        if (!e || e.phase !== 'cherche') return; e.mien = [x, y]; e.cm = Math.hypot(x - e.q.x, y - e.q.y) * CM; e.indecis = e.reste < 0.07;
        S.coller(e.depart); K.rebatir(); e.n = 0; e.phase = 'rejeu'; volet = 0; o.ctx.son.jouer('tinte', { force: 0.4 }); o.ctx.emettre('reglages');
      },
      legende() {
        if (!e) return voulu ? { titre: 'L’une sur l’autre', texte: 'En lumière d’ambre, tout ce qui diffère entre les deux vitres. Le reste coïncide, cristal pour cristal.' } : { titre: 'Deux vitres jumelles', texte: 'Même givre, même hasard. Souffle en un seul point : il ne touche que la seconde. Fais glisser le trait pour comparer.' };
        if (e.phase === 'attente') return { titre: 'Un souffle, quelque part', texte: 'La seconde vitre vient d’être réchauffée en un point. On laisse le givre la recouvrir…' };
        if (e.phase === 'cherche') return { titre: 'Où était-ce ?', texte: 'Compare les dentelles, puis touche l’endroit où tu crois que le souffle est passé.' };
        const n = Math.round(e.cm), dist = n < 1 ? 'Tout contre le souffle.' : 'À ' + n + ' cm du souffle.';
        return { titre: e.indecis ? 'Le givre a tout refermé' : dist, texte: e.indecis ? 'Il ne reste presque rien de ce souffle : personne ne pouvait le retrouver.' : 'Le cercle orange est l’endroit du souffle. ' + (e.phase === 'rejeu' ? 'Regarde-le se refermer.' : 'La dentelle y a repoussé autrement.') };
      },
      /* gestes : vrai si le geste est pris (volet, désignation) */
      bas(id, x, lx) { if (tenu == null && Math.abs(x - lx) < 24) { tenu = id; return true; } return false; },
      glisse(id, x, l) { if (tenu !== id) return false; J.volet = x / l; return true; },
      haut(id) { if (tenu !== id) return false; tenu = null; return true; },
      get tient() { return tenu != null; },
      dessiner(vue, dt, K1) {                         // vue : { cam, k, l, h, … } ; K1 : la première vitre
        superpose += ((voulu ? 1 : 0) - superpose) * Math.min(1, dt * 5); const R = o.R(), x = Math.round(vue.l * volet);
        const cache = superpose > 0.99; K.viser(vue, dt);
        if (cache) R.dessiner(K, Object.assign({}, vue, { autre: K1, ecart: superpose }));
        else { if (x > 0) R.dessiner(K1, Object.assign({}, vue, { fenetre: [0, 0, x, vue.h], autre: K, ecart: superpose })); if (x < vue.l) R.dessiner(K, Object.assign({}, vue, { fenetre: [x, 0, vue.l - x, vue.h], autre: K1, ecart: superpose })); }
        detail = superpose;
      },
      poser(l, h, versEcran, marges) {                 // le trait, les noms, les cercles
        const x = l * volet, a = 1 - detail; ligne.style.left = x + 'px'; ligne.style.opacity = volet > 0.001 && volet < 0.999 ? a : 0; const y = marges.haut + 12; ea.style.cssText += ';top:' + y + 'px;right:' + (l - x + 12) + 'px;opacity:' + (volet > 0.2 && volet < 0.999 ? a : 0); eb.style.cssText += ';top:' + y + 'px;left:' + (x + 12) + 'px;opacity:' + (volet < 0.8 && volet > 0.001 ? a : 0);
        const vu = !!e && !!e.mien; svg.style.display = vu ? '' : 'none'; if (!vu) return; const m = versEcran(e.mien[0], e.mien[1]), p = versEcran(e.q.x, e.q.y), at = (n, o2) => { for (const k in o2) n.setAttribute(k, o2[k]); };
        at(cm, { cx: m[0], cy: m[1], r: 13 }); at(cp, { cx: p[0], cy: p[1], r: 26 }); const d = Math.hypot(p[0] - m[0], p[1] - m[1]); if (d > 42) at(tr, { x1: m[0] + (p[0] - m[0]) * 13 / d, y1: m[1] + (p[1] - m[1]) * 13 / d, x2: p[0] - (p[0] - m[0]) * 26 / d, y2: p[1] - (p[1] - m[1]) * 26 / d, opacity: 1 }); else at(tr, { opacity: 0 });
      },
      relever() { K.relever(); },
      remonter() { K = couche(); K.rebatir(); },       // après perte de contexte
      detruire() { K.liberer(); boite.remove(); }
    };
    return J;
  };
})(window.CR);
