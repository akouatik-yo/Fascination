/* L'Auberge · le théâtre des points : une personne réduite à treize lanternes aux articulations.
   Immobiles, elles ne disent rien ; en mouvement, on reconnaît aussitôt un geste. (D'après G. Johansson, 1973.)
   Mouvements calculés (chaîne d'articulations), aucune capture de personne. */
(function (AU) {
  'use strict';
  const N = AU.noyau, TAU = Math.PI * 2;
  const SERIF = "'Voyages Serif', Georgia, serif";
  const { sin, cos, max, abs } = Math;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  /* une pose : hauteur et place du bassin, inclinaison, et pour chaque côté (0 gauche, 1 droite) les angles des jambes et des bras */
  function squelette(p) {
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    /* membre pendant : « avant » bascule vers z, « côté » écarte vers x */
    const membre = (long, avant, cote) => [long * sin(cote) * cos(avant), -long * cos(avant) * cos(cote), long * sin(avant)];
    const bassin = [p.x || 0, p.y || 0.96, p.z || 0], pen = p.penche || 0, t = p.tourne || 0;
    const buste = add(bassin, [0, 0.54 * cos(pen), 0.54 * sin(pen)]);
    const J = { tete: add(buste, [0, 0.27 * cos(pen + (p.nuque || 0)), 0.27 * sin(pen + (p.nuque || 0))]), cou: buste, bassin };
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, ja = p.jambe[i], br = p.bras[i];
      const h = J['h' + i] = add(bassin, [s * 0.11 * cos(t), 0, -s * 0.11 * sin(t)]);
      const g = J['g' + i] = add(h, membre(0.45, ja[0], s * (ja[2] || 0)));
      J['c' + i] = add(g, membre(0.45, ja[0] - ja[1], s * (ja[2] || 0) * 0.8));
      const e = J['e' + i] = add(buste, [s * 0.2 * cos(t), -0.05, -s * 0.2 * sin(t)]);
      const co = J['k' + i] = add(e, membre(0.31, br[0], s * (br[2] == null ? 0.1 : br[2])));
      J['p' + i] = add(co, membre(0.28, br[0] + br[1], s * (br[2] == null ? 0.08 : br[2] * (br[3] == null ? 1 : br[3]))));
    }
    return J;
  }
  const POINTS = ['tete', 'e0', 'e1', 'k0', 'k1', 'p0', 'p1', 'h0', 'h1', 'g0', 'g1', 'c0', 'c1'];
  const OS = [['c0', 'g0', 0.085], ['g0', 'h0', 0.11], ['c1', 'g1', 0.085], ['g1', 'h1', 0.11], ['h0', 'h1', 0.14], ['bassin', 'cou', 0.24], ['e0', 'e1', 0.14], ['e0', 'k0', 0.08], ['k0', 'p0', 0.062], ['e1', 'k1', 0.08], ['k1', 'p1', 0.062], ['cou', 'tete', 0.075]];
  const flex = (x, a) => a * max(0, x);
  const GESTES = {
    marche: { nom: 'Elle marche', d: 1.15, pose: (f) => { const a = f * TAU; return { y: 0.93 + 0.025 * cos(2 * a), penche: 0.05, tourne: 0.08 * sin(a), jambe: [0, 1].map((i) => { const b = a + i * Math.PI; return [0.42 * sin(b), 0.08 + flex(cos(b), 0.95)]; }), bras: [0, 1].map((i) => { const b = a + i * Math.PI; return [-0.38 * sin(b), 0.3 + flex(-sin(b), 0.3)]; }) }; } },
    course: { nom: 'Elle court', d: 0.74, pose: (f) => { const a = f * TAU; return { y: 0.9 + 0.07 * abs(sin(a)), penche: 0.2, tourne: 0.14 * sin(a), jambe: [0, 1].map((i) => { const b = a + i * Math.PI; return [0.75 * sin(b) + 0.15, 0.3 + flex(cos(b), 1.7)]; }), bras: [0, 1].map((i) => { const b = a + i * Math.PI; return [-0.85 * sin(b), 1.55]; }) }; } },
    danse: { nom: 'Elle valse', d: 2.4, pose: (f) => { const a = f * TAU; return { x: 0.28 * sin(a), z: 0.14 * sin(2 * a), y: 0.94 + 0.05 * abs(sin(3 * a)), tourne: a, penche: 0.04, jambe: [[0.3 * sin(3 * a), 0.1 + flex(cos(3 * a), 0.6), 0.1], [-0.3 * sin(3 * a), 0.1 + flex(-cos(3 * a), 0.6), 0.1]], bras: [[0.5, 0.7, 1.25, 0.6], [1.1 + 0.2 * sin(a), 0.9, 0.7, 0.3]] }; } },
    salut: { nom: 'Elle salue bien bas', d: 3.2, pose: (f) => { const q = clamp(sin(f * TAU) * 1.5, 0, 1), e = q * q * (3 - 2 * q); return { y: 0.93 - 0.05 * e, z: -0.1 * e, penche: 1.1 * e, nuque: 0.3 * e, jambe: [[0.05, 0.05], [-0.35 * e, 0.25 * e]], bras: [[0.1 - 0.5 * e, 0.2], [0.2 + 1.0 * e, 1.4 * e + 0.1, 0.15 + 0.3 * e]] }; } },
    saut: { nom: 'Elle saute en écartant bras et jambes', d: 1.1, pose: (f) => { const q = (1 - cos(f * TAU)) / 2; return { y: 0.92 + 0.14 * abs(sin(f * TAU)), jambe: [[0, 0.1, 0.45 * q], [0, 0.1, 0.45 * q]], bras: [[0.05, 0.1, 0.25 + 2.5 * q], [0.05, 0.1, 0.25 + 2.5 * q]] }; } },
    scie: { nom: 'Elle scie du bois', d: 1.3, pose: (f) => { const s = sin(f * TAU); return { y: 0.82, penche: 0.6 + 0.1 * s, tourne: 0.2 * s, jambe: [[0.75, 0.75], [-0.25, 0.3]], bras: [[0.5, 0.35], [0.2 + 0.75 * s, 1.25 - 0.85 * s]] }; } },
    balai: { nom: 'Elle balaie', d: 1.8, pose: (f) => { const s = sin(f * TAU); return { y: 0.9, x: 0.08 * s, penche: 0.38, tourne: 0.35 * s, jambe: [[0.22, 0.2, 0.12], [-0.12, 0.15, 0.12]], bras: [[0.75 + 0.3 * s, 0.5, -0.1 + 0.3 * s], [0.35 + 0.25 * s, 1.0, -0.35 + 0.25 * s]] }; } },
    chaise: { nom: 'Elle s’assoit et se relève', d: 3.6, pose: (f) => { const q = clamp(sin(f * TAU) * 1.4 + 0.2, 0, 1), e = q * q * (3 - 2 * q); return { y: 0.94 - 0.42 * e, z: -0.24 * e, penche: 0.75 * sin(e * Math.PI) + 0.08 * e, jambe: [[1.45 * e, 1.5 * e, 0.06], [1.45 * e, 1.5 * e, 0.06]], bras: [[0.45 * e, 0.9 * e], [0.45 * e, 0.9 * e]] }; } }
  };
  AU.silhouettes = { GESTES, POINTS, squelette };

  AU.bancs.silhouettes = {
    id: 'silhouettes', nom: 'Le théâtre des points', phrase: 'Treize lanternes. Que fait la personne ?',
    creer(hote, ctx) {
      const T = N.toile(hote, { budget: 2.2e6 }), cv = T.canvas, c = cv.getContext('2d');
      const cles = Object.keys(GESTES);
      let W = 2, H = 2, k = 1, actif = true, sale = true;
      let geste = cles[Date.now() % cles.length], joue = false, desync = false, revele = false, angle = 1.15, vitesse = 1, t = 0.18, prise = null;
      const salir = () => { sale = true; };
      const al = N.alea(11), decal = POINTS.map(() => al());
      function scene() { const m = ctx.marges(), y0 = m.haut * k, h = H - (m.haut + m.bas) * k; const u = Math.min(W / 1.7, h / 2.5); return { cx: W / 2, sol: y0 + h / 2 + u * 0.98, u, y0, h }; }
      const projeter = (P, p) => { const x = p[0] * cos(angle) + p[2] * sin(angle), z = -p[0] * sin(angle) + p[2] * cos(angle), f = 4.2 / (4.2 - z * 0.9); return [P.cx + x * P.u * f, P.sol - p[1] * P.u * f, z, f]; };
      function composer() {
        const P = scene(), G = GESTES[geste], f = t / G.d;
        const g = c.createRadialGradient(P.cx, P.sol - P.u, 0, P.cx, P.sol - P.u, Math.max(W, H) * 0.75); g.addColorStop(0, '#1c1830'); g.addColorStop(1, '#050409'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        /* plancher et rideaux */
        const bois = AU.pretes && AU.pretes['au-tx-parquet'];
        c.save(); c.beginPath(); c.ellipse(P.cx, P.sol, Math.min(W * 0.52, P.u * 1.3), P.u * 0.26, 0, 0, TAU); c.clip();
        if (bois) c.drawImage(bois, P.cx - P.u * 1.3, P.sol - P.u * 0.3, P.u * 2.6, P.u * 0.6); else { c.fillStyle = '#3a2416'; c.fillRect(0, P.sol - P.u, W, 2 * P.u); }
        const o = c.createRadialGradient(P.cx, P.sol, 0, P.cx, P.sol, P.u * 1.2); o.addColorStop(0, 'rgba(10,6,20,.45)'); o.addColorStop(1, 'rgba(4,2,8,.92)'); c.fillStyle = o; c.fillRect(0, 0, W, H); c.restore();
        const lr = Math.max(26 * k, W * 0.09);
        for (const s of [0, 1]) for (let i = 0; i < 3; i++) { const x = s ? W - lr + i * lr / 3 : i * lr / 3, d = c.createLinearGradient(x, 0, x + lr / 3, 0); d.addColorStop(0, '#1c060a'); d.addColorStop(0.5, '#611a22'); d.addColorStop(1, '#1c060a'); c.fillStyle = d; c.fillRect(x, 0, lr / 3 + 1, H); }
        const J = squelette(G.pose(f % 1));
        if (revele) {
          const os = OS.map(([a, b, ep]) => ({ a: projeter(P, J[a]), b: projeter(P, J[b]), ep })).sort((x, y) => x.a[2] + x.b[2] - y.a[2] - y.b[2]);
          c.lineCap = 'round';
          for (const o2 of os) { const z = (o2.a[2] + o2.b[2]) / 2, v = Math.round(clamp(78 + z * 70, 45, 120)); c.strokeStyle = 'rgb(' + v + ',' + Math.round(v * 0.82) + ',' + Math.round(v * 1.25) + ')'; c.lineWidth = o2.ep * P.u * (o2.a[3] + o2.b[3]) / 2; c.beginPath(); c.moveTo(o2.a[0], o2.a[1]); c.lineTo(o2.b[0], o2.b[1]); c.stroke(); }
          const h = projeter(P, J.tete); c.fillStyle = '#5e4d80'; c.beginPath(); c.arc(h[0], h[1], P.u * 0.13 * h[3], 0, TAU); c.fill();
        }
        POINTS.forEach((n, i) => {
          /* désynchronisé : chaque point garde sa trajectoire, mais à son propre moment */
          const p = projeter(P, desync ? squelette(G.pose((f + decal[i]) % 1))[n] : J[n]);
          const r = P.u * 0.032 * p[3];
          const h = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 4.5); h.addColorStop(0, 'rgba(255,205,120,.75)'); h.addColorStop(1, 'rgba(255,160,60,0)'); c.fillStyle = h; c.fillRect(p[0] - r * 5, p[1] - r * 5, r * 10, r * 10);
          c.fillStyle = '#fff4d2'; c.beginPath(); c.arc(p[0], p[1], r, 0, TAU); c.fill();
        });
        c.textAlign = 'center'; c.textBaseline = 'middle';
        const titre = revele ? G.nom : 'Que fait la personne ?', sous = desync ? 'Les mêmes trajets, chacun à son heure : la personne a disparu.' : joue ? 'Tourne la scène avec ton doigt.' : 'Immobiles, ces lumières ne disent presque rien.';
        const y = P.y0 + 20 * k; c.fillStyle = '#f4dfae'; c.font = 'bold ' + 19 * k + 'px ' + SERIF; c.fillText(titre, P.cx, y);
        c.fillStyle = '#cbbfd8'; let tt = 13.5 * k; c.font = 'italic ' + tt + 'px ' + SERIF; while (c.measureText(sous).width > W - 2 * lr - 8 * k && tt > 9 * k) { tt *= 0.95; c.font = 'italic ' + tt + 'px ' + SERIF; } c.fillText(sous, P.cx, y + 24 * k);
      }
      const bas = (e) => { try { cv.setPointerCapture(e.pointerId); } catch (x) { /* déjà relâché */ } prise = { id: e.pointerId, x: e.clientX, y: e.clientY, a: angle, t }; };
      const bouge = (e) => { if (!prise || prise.id !== e.pointerId) return; angle = prise.a + (e.clientX - prise.x) * 0.012; if (!joue) t = max(0, prise.t + (prise.y - e.clientY) * 0.006); salir(); };
      const fin = () => { prise = null; };
      cv.addEventListener('pointerdown', bas); cv.addEventListener('pointermove', bouge); cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
      AU.charger && AU.charger(['au-tx-parquet'], salir);
      const change = () => { salir(); ctx.emettre('reglages'); };
      const inst = {
        taille(l, h, dpr) { const q = T.tailler(l, h, dpr, ctx.qualite.niveau === 'eco' ? 0.75 : 1); W = q.w; H = q.h; k = q.k; salir(); },
        image(temps, dt) { if (!actif) return; if (joue) { t += Math.min(0.05, dt) * vitesse; salir(); } if (sale) { composer(); sale = false; } },
        regler(cle, v) { if (cle === 'angle') angle = v * Math.PI / 180; if (cle === 'vitesse') vitesse = v; salir(); },
        reglages: () => [{ cle: 'angle', nom: 'Orientation', type: 'curseur', min: -180, max: 180, pas: 5, valeur: Math.round(angle * 180 / Math.PI), unite: '°' }, { cle: 'vitesse', nom: 'Vitesse', type: 'curseur', min: 0.3, max: 1.5, pas: 0.05, valeur: vitesse }],
        prereglages: () => cles.map((id, i) => ({ id, nom: 'Numéro ' + (i + 1), phrase: 'à deviner' })),
        appliquer(id) { if (!GESTES[id]) return; geste = id; revele = false; desync = false; t = 0.18; change(); },
        actions: () => [{ id: 'jouer', nom: joue ? 'Figer' : 'Mettre en mouvement', vif: !joue }, { id: 'desync', nom: 'Désaccorder', actif: desync }, { id: 'autre', nom: 'Autre geste' }],
        agir(a) {
          if (a === 'jouer') { joue = !joue; ctx.son.jouer('mecanisme', { force: 0.4 }); }
          if (a === 'desync') desync = !desync;
          if (a === 'autre') { geste = cles[(cles.indexOf(geste) + 3) % cles.length]; revele = false; desync = false; t = 0.18; }
          change();
        },
        reveler(oui) { revele = oui; if (oui) { ctx.son.jouer('revele'); ctx.emettre('decouvert'); } salir(); },
        revele: () => revele,
        recommencer() { joue = false; desync = false; revele = false; angle = 1.15; t = 0.18; change(); },
        legende: () => (revele ? { titre: 'Le mouvement fait la personne', texte: 'Treize points suffisent : dès qu’ils bougent ensemble, ton cerveau retrouve un corps, son geste, presque son humeur. Donne à chacun son propre moment et, avec les mêmes trajets, il ne reste qu’un essaim. (Gunnar Johansson, 1973.)' } : null),
        doux(oui) { if (oui) joue = false; change(); },
        actif(oui) { actif = oui; if (oui) salir(); else prise = null; },
        etat: () => ({ v: 1, banc: 'silhouettes', geste, angle, vitesse, desync }),
        restaurer(e) { if (!e) return; if (GESTES[e.geste]) geste = e.geste; if (e.angle != null) angle = e.angle; if (e.vitesse) vitesse = e.vitesse; desync = !!e.desync; change(); },
        photo() { const p = document.createElement('canvas'); p.width = W; p.height = H; p.getContext('2d').drawImage(cv, 0, 0); return Promise.resolve(p); },
        detruire() { cv.remove(); },
        vu: () => ({ geste, joue, t })
      };
      return inst;
    }
  };
})(window.AU);
