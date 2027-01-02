/* pi-jeu.js : « la pince trop tendre » posée dans la pièce (contrat JX). Glisser pour placer, toucher pour descendre. */
(function (r) {
  'use strict';
  const PI = r.PI = r.PI || {};
  let T, M, mach, peaux = {}, sorties = [], doigt = null, S;
  const tous = () => PI.PELUCHES.map((d) => d.id), def = (id) => PI.PELUCHES.find((d) => d.id === id);

  /* la petite voix de chacune */
  const voix = (P, n = 2, monte = 1.25) => { const f = P.def.voix; for (let i = 0; i < n; i++) S.note({ f: f * (1 + i * .12), f2: f * monte * (1 + i * .12), d: .13, v: .09, forme: 'triangle', retard: i * .11 }); };
  const ronron = () => { S.note({ f: 92, f2: 86, d: .14, v: .035, forme: 'sawtooth' }); S.bruit({ f: 900, q: 6, d: .08, v: .015 }); };
  const jingle = (n) => [0, 4, 7, 12, 16, 19].slice(0, 3 + n).forEach((d, i) => S.note({ f: 523 * Math.pow(2, d / 12), d: .5, v: .1, retard: i * .09 }));

  function evenements(J) {
    for (const e of M.ev) {
      if (e.k === 'descend') { mach.t = 0; mach.piece.visible = true; S.note({ f: 1760, d: .25, v: .07 }); S.note({ f: 2637, d: .3, v: .05, retard: .07 }); voix({ def: { voix: 300 } }, 1); }
      else if (e.k === 'serre') S.bruit({ f: 300, f2: 180, d: .3, v: .1, type: 'lowpass' });
      else if (e.k === 'pris') voix(e.P, 1, 1.5);
      else if (e.k === 'vide') S.note({ f: 330, f2: 250, d: .25, v: .07 });
      else if (e.k === 'decroche') { S.bruit({ f: 2200, q: 3, d: .05, v: .08 }); voix(e.P, 1, .7); }
      else if (e.k === 'morte') S.note({ f: 240, f2: 90, d: .55, v: .1, forme: 'triangle' });
      else if (e.k === 'pousse') voix(e.P, 2, 1.1);
      else if (e.k === 'lache') S.bruit({ f: 600, f2: 200, d: .2, v: .06 });
      else if (e.k === 'gagne') gagner(J, e.P);
    }
    M.ev.length = 0;
  }
  function gagner(J, P) {
    if (J.gagnes.includes(P.id)) return;
    J.gagnes.push(P.id); const m = peaux[P.id]; delete peaux[P.id]; if (!m) return;
    sorties.push({ id: P.id, P, m, t: -sorties.length * .45 }); J.garder();
  }
  /* elle tombe dans le bac, sort, s'ébroue, et s'en va s'asseoir */
  function sortir(J, dt) {
    const F = PI.FOSSE, [x0, y0, z] = mach.porte;
    for (let i = sorties.length - 1; i >= 0; i--) {
      const s = sorties[i], m = s.m; s.t += dt; const t = s.t; m.visible = t > .35; m.userData.poser(0, 0, 0); m.quaternion.identity();
      
      if (t < 1) { const k = Math.max(0, (t - .35) / .65); m.position.set(x0, y0 - (1 - k) * .02 + Math.sin(k * Math.PI) * .04, z - .14 + k * .17); m.scale.setScalar(.75 + .25 * k); }
      else if (t < 2) { if (!s.dit) { s.dit = 1; jingle(Math.min(3, sorties.length)); S.bruit({ f: 1500, q: .8, d: .5, v: .07 }); } const a = Math.sin((t - 1) * 38) * .3 * Math.sin((t - 1) * Math.PI); m.position.set(x0, y0, z + .03); m.rotation.set(0, a, a * .6); m.scale.setScalar(1); m.userData.poser(a, 0, 1); }
      else if (t < 2.7) { m.position.set(x0, y0, z + .03); m.userData.poser(0, .45, 0); if (!s.voix) { s.voix = 1; voix(s.P, 3); } }
      else { const k = t - 2.7, b = (k * 2.6) % 1; m.position.set(x0 + k * .6, y0 + Math.sin(b * Math.PI) * .11 + k * .06, z + .04); m.rotation.y = 1.1; m.scale.setScalar(Math.max(.01, 1 - Math.max(0, k - 1.1) * 1.4)); }
      if (t > 4.6) { J.objet.remove(m); m.geometry.userData.lisse.dispose(); m.geometry.dispose(); m.material.dispose(); sorties.splice(i, 1); if (J.options.assise) J.options.assise(s.id); }
    }
  }
  function habiller(J) {
    for (const P of M.P) if (!peaux[P.id]) { const m = PI.peluche(T, P.def); m.material.userData.jx = 1; JX.cachable(m.material); m.material.customProgramCacheKey = () => 'pi-velours-jx'; J.objet.add(m); peaux[P.id] = m; }
  }
  const montrer = () => { for (const P of M.P) peaux[P.id].userData.suivre(P); mach.suivre(M); };

  JX.jeu({
    nom: 'pince', objet: { dist: 2.8, el: -15, champ: 33, cible: [0, -.13, 0] },
    preparer(J) {
      T = r.THREE; S = JX.son; peaux = {}; sorties = [];
      const e = J.lire() || {}; J.gagnes = (e.gagnes || []).filter(def);
      mach = PI.machine(J, T, J.options.meuble !== false); mach.t = 9; mach.k = 0;
      M = J.monde = PI.monde(); let ids = tous().filter((i) => !J.gagnes.includes(i));
      if (ids.length < 3) ids = tous();      /* quand toutes sont parties, des cousines prennent la relève */
      M.parties = e.parties || 0; M.ignore = e.ignore || 0; M.remplir(ids, e.reste); habiller(J); montrer();
      J.ombre = J.ombres(40); J.minuteur = 0;
    },
    reveiller(J) { M.calme = 0; const batt = () => { J.minuteur = r.setTimeout(() => { if (!J.eveil) return; J.vivre = 1.2; mach.k++; mach.clignoter(mach.k); J.demander(); batt(); }, 2600 + Math.random() * 2500); }; batt(); J.vivre = 2; },
    endormir(J) { r.clearTimeout(J.minuteur); doigt = null; },
    etat: (J) => ({ gagnes: J.gagnes, reste: M.places(), parties: M.parties, ignore: M.ignore }),
    pas(dt, J) {
      const C = M.pince, avant = C.etat;
      M.pas(dt); evenements(J); sortir(J, dt);
      const roule = Math.hypot(C.vX, C.vZ) > .05 || (C.etat !== 'libre' && C.etat !== 'lache' && C.etat !== 'serre');
      J.son = (J.son || 0) - dt; if (roule && J.son < 0) { J.son = .13; ronron(); }
      mach.t += dt; if (mach.piece.visible) { const k = mach.t / .5; mach.piece.position.y = PI.FOSSE.sol - .02 - k * .17; mach.piece.rotation.z = k * 7; if (k > 1) mach.piece.visible = false; }
      if (avant !== C.etat && C.etat === 'libre') J.garder();
      J.vivre = Math.max(0, (J.vivre || 0) - dt);
      const fete = sorties.length > 0; J.bat = (J.bat || 0) + dt; if ((fete || C.etat !== 'libre') && J.bat > .22) { J.bat = 0; mach.clignoter(++mach.k, fete); }
      return M.agit() || fete || !!doigt || J.vivre > 0;
    },
    dessiner(J) {
      montrer(); let i = 0;
      for (const P of M.P) for (const p of P.pts) { const h = p.y - p.r - PI.FOSSE.sol; if (i < 40 && h < .07 && !(p.x > PI.FOSSE.trou.x && p.z > PI.FOSSE.trou.z)) J.ombre.poser(i++, p.x, PI.FOSSE.sol + .004, p.z, p.r * 1.35, 1 - Math.max(0, h) * 8); }
      for (; i < 40; i++) J.ombre.oter(i);
    },
    fermer() { peaux = {}; sorties = []; },
    bas(p, J) { if (doigt) return; doigt = { id: p.id, x: p.x, y: p.y, tx: M.pince.tx, tz: M.pince.tz, glisse: false, t: performance.now() }; M.calme = 0; J.demander(); },
    bouge(p, J) {
      if (!doigt || p.id !== doigt.id) return; const dx = p.x - doigt.x, dy = p.y - doigt.y;
      if (Math.hypot(dx, dy) > 12) doigt.glisse = true; if (!doigt.glisse) return;
      const a = J.projeter(0, -.3, 0), b = J.projeter(1, -.3, 0), px = Math.max(100, Math.abs(b.x - a.x));
      M.viser(doigt.tx + dx / px * 1.15, doigt.tz + dy / px * 2.1); M.calme = 0; J.demander();
    },
    haut(p, J, annule) {
      if (!doigt || p.id !== doigt.id) return; const d = doigt; doigt = null;
      if (!d.glisse && !annule && !M.descendre()) voix({ def: { voix: 440 } }, 1);
      M.calme = 0; J.demander();
    },
  });
  PI.gagnes = () => { try { return (JSON.parse(r.localStorage.getItem('jx.pince')) || {}).gagnes || []; } catch (e) { return []; } };
})(typeof window !== 'undefined' ? window : globalThis);
