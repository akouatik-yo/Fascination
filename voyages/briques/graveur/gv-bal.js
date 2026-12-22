/* Le Graveur à deux mains · « Le bal des machines » : une douzaine de minutes de dessin mécanique, en six actes.
   La brique « voyage » tient l'horloge et la barre ; chaque acte conduit un banc par le contrat commun (aller, appliquer,
   regler, vue, mains). Rien n'est filmé : les machines tournent. Global GV.bal. */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});

  /* ───────── la signature (acte VI) : trois machines sur la même feuille, réductions au pantographe ───────── */
  function signature() {
    const N = GV.noyau, R = GV.reglages, roues = (p) => Object.assign({ machine: 'compas', angleTrou: 0, depart: 0, module: 1.35, train: null, vitesse: 0.25, dehors: false }, p);
    const orbe = N.copie(R.trouver('pendules', 'orbe').parametres);
    const passes = [
      roues({ R: 96, r: 28, dehors: true, trou: 0.92, couleur: '#e8a860' }),
      roues({ R: 96, r: 28, dehors: true, trou: 0.55, couleur: '#c07848' }),
      roues({ R: 150, r: 52, trou: 0.85, echelle: 0.76, couleur: '#8fc4f0' }),
      roues({ R: 150, r: 52, trou: 0.6, echelle: 0.76, couleur: '#b8a0ee' }),
      Object.assign(orbe, { machine: 'pendules', echelle: 0.5, couleur: '#ffe6b8' }),
    ];
    return N.oeuvre({ id: 'signature', machine: 'compas', nom: 'La rosace des veilleurs', parametres: { passes }, support: { rendu: 'noir' }, outil: { largeur: 0.26, couleur: '#e8a860' } });
  }

  const ACTES = [
    { id: 'pendules', titre: 'I · Les pendules s’accordent', sous: 'Unisson : les deux poids battent presque ensemble.', duree: 100 },
    { id: 'dentelle', titre: 'II · La dentelle', sous: 'Un désaccord d’un tout petit peu, et la figure se met à tourner.', duree: 115 },
    { id: 'roues', titre: 'III · Le ballet des roues', sous: 'Le nombre de dents décide du nombre de pétales.', duree: 132 },
    { id: 'cordes', titre: 'IV · Le duo des cordes', sous: 'Deux mains, deux cordes, une seule plume.', duree: 105 },
    { id: 'cuivre', titre: 'V · Le cuivre et la presse', sous: 'Le trait devient sillon, le sillon devient estampe.', duree: 150 },
    { id: 'signature', titre: 'VI · La rosace des veilleurs', sous: 'Trois machines sur la même feuille, sur fond de nuit.', duree: 108 },
  ];
  const FONDU = 2.6; /* secondes de fondu enchaîné : l'acte qui finit s'efface sur celui qui commence, jamais de noir */

  /* la scène nue de l'acte VI : une feuille seule, rendue par le trait de l'atelier */
  let toile = null; /* un seul contexte graphique, gardé : en rendre un à chaque bal déclencherait la garde contre les pertes */
  function scene(at) {
    if (toile) { const g = toile.getContext('webgl2'); if (g && g.isContextLost()) toile = null; }
    const div = at.el('div', 'gv-bal-scene'), cv = toile || (toile = document.createElement('canvas')), legende = at.el('div', 'gv-bal-legende', '<b>La rosace des veilleurs</b><small>festons, nébuleuse et unisson · composée au Graveur</small>');
    div.append(cv, legende); at.scene.appendChild(div);
    const o = signature(); GV.noyau.recalculer(o);
    let gl = null, tr = null, prog = null, c2 = null, i = 0, cote = 0;
    const n = o.points.length / 4;
    function preparer() {
      try {
        if (GV.trait) {
          gl = cv.getContext('webgl2', { alpha: true, antialias: true });
          tr = GV.trait.creer(gl, { taille: at.qualite.echelle < 0.7 ? 1024 : 2048, support: o.support, outil: o.outil });
          const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
          prog = gl.createProgram();
          gl.attachShader(prog, sh(gl.VERTEX_SHADER, '#version 300 es\nout vec2 v;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);v=vec2(q.x,1.-q.y);gl_Position=vec4(q*2.-1.,0.,1.);}'));
          gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision mediump float;in vec2 v;out vec4 o;uniform sampler2D t;void main(){o=texture(t,v);}'));
          gl.linkProgram(prog);
          return;
        }
      } catch (e) { console.warn('GV bal : trait indisponible', e); tr = null; }
      c2 = cv.getContext('2d');
    }
    function taille() {
      const c = Math.round(Math.max(120, Math.min(at.scene.clientWidth - 16, at.scene.clientHeight - 170))); if (c === cote) return; cote = c;
      const k = Math.min(2, devicePixelRatio || 1) * Math.max(0.75, at.qualite.echelle);
      cv.style.width = cv.style.height = c + 'px'; cv.width = cv.height = Math.round(c * k);
      if (c2) { GV.noyau.papier2D(c2, 0, 0, cv.width, cv.width, o.support.rendu); const fin = i; i = 1; jusqua(fin); }
    }
    function jusqua(a) {
      a = Math.min(n, a); if (a <= i) return;
      if (tr) {
        /* passe par passe, pour que chacune garde son encre */
        let d = i;
        while (d < a) {
          let k = 0; const C = o.couches || []; while (k + 1 < C.length && C[k + 1].i0 <= d) k++;
          const fin = Math.min(a, C[k + 1] ? C[k + 1].i0 : n);
          tr.ajouter(o.points.subarray(d * 4, fin * 4), { couleur: (C[k] && C[k].couleur) || o.outil.couleur, largeur: o.outil.largeur });
          d = fin;
        }
      } else GV.noyau.tracer2D(c2, o, { x: 0, y: 0, l: cv.width }, { de: Math.max(1, i), a, largeur: Math.max(0.6, (o.outil.largeur * cv.width) / 240) });
      i = a;
    }
    /* contexte repris puis rendu par le système : on oublie tout et on redessine (CONTRAT, gv-trait) */
    const perdu = (ev) => ev.preventDefault();
    const revenu = () => { if (gl && GV.trait.oublier) GV.trait.oublier(gl); tr = null; prog = null; preparer(); const fin = i; i = 0; jusqua(fin); };
    cv.addEventListener('webglcontextlost', perdu); cv.addEventListener('webglcontextrestored', revenu);
    preparer(); taille();
    return {
      oeuvre: o,
      canvas: cv,
      /* k : 0..1 du dessin */
      montrer(k) {
        if (gl && gl.isContextLost()) return;
        taille(); jusqua(Math.floor(n * Math.min(1, k)));
        legende.classList.toggle('visible', k > 0.93);
        if (tr) {
          const t = tr.texture(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
          gl.useProgram(prog); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      },
      detruire() { cv.removeEventListener('webglcontextlost', perdu); cv.removeEventListener('webglcontextrestored', revenu); if (tr) tr.detruire(); if (prog) gl.deleteProgram(prog); div.remove(); },
    };
  }

  function creer(at) {
    const { E, el } = at;
    if (!globalThis.VOYAGE || !globalThis.ETATS) return null;
    let V = null, acte = -1, faites = 0, vitesse = 1, enPause = false, sc = null, horlogeCuivre = 0, avantLocal = 0, attente = -1, efface = 0;
    /* l'image de l'acte qui finit, posée par-dessus celui qui commence, puis effacée */
    const fantome = el('canvas', 'gv-fantome'); E.racine.insertBefore(fantome, E.ui);
    function photographier() {
      const src = at.scene.querySelector('.gv-hote.actif canvas');
      if (!src || !src.width || !src.height) { fantome.style.transition = 'none'; fantome.style.opacity = '0'; return; }
      const r = src.getBoundingClientRect(), k = Math.min(1, 1100 / Math.max(src.width, src.height));
      fantome.width = Math.round(src.width * k); fantome.height = Math.round(src.height * k);
      Object.assign(fantome.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', transition: 'none', opacity: '1' });
      const c = fantome.getContext('2d');
      /* un banc en 2D laisse le fond de la scène transparent : on le peint dessous */
      c.fillStyle = '#24140b'; c.fillRect(0, 0, fantome.width, fantome.height);
      try { c.drawImage(src, 0, 0, fantome.width, fantome.height); } catch (e) { fantome.style.opacity = '0'; }
    }
    const regler = (cle, v) => { const a = at.inst(); if (a && a.regler && a.reglages && a.reglages().some((r) => r.cle === cle)) a.regler(cle, v); };
    const vue = (id) => { const a = at.inst(); if (a && a.vue && a.vues && a.vues().some((v) => v.id === id)) a.vue(id); };
    const appliquer = (id) => { const a = at.inst(); if (a && a.appliquer) a.appliquer(id); };

    /* le duo : la table rejoue elle-même le geste calculé à deux manivelles, un peu plus vite (jamais de main dessus : on peut la prendre) */
    function mener(montage) { appliquer(montage); regler('cadence', 2.6); }

    /* les rendez-vous de chaque acte : [seconde dans l'acte, ce qui se passe] ; le premier installe la scène */
    const PARTITION = {
      pendules: [[0, () => { at.aller('pendules'); appliquer('orbe'); regler('cadence', 1.6); vue('machine'); }], [46, () => vue('feuille')], [74, () => vue('plume')], [86, () => vue('feuille')]],
      dentelle: [[0, () => { at.aller('pendules'); appliquer('couronne'); regler('cadence', 1.6); vue('machine'); }], [26, () => vue('feuille')], [42, () => regler('desaccord', 0.22)], [66, () => vue('dessous')], [84, () => vue('feuille')]],
      roues: [[0, () => { at.aller('compas'); appliquer('anneaux'); vue('machine'); }], [20, () => vue('feuille')], [44, () => { appliquer('verre'); vue('machine'); }], [60, () => vue('feuille')], [88, () => { appliquer('train-trefle'); vue('machine'); }], [106, () => vue('feuille')]],
      cordes: [[0, () => { at.aller('fils'); mener('fleur'); vue('feuille'); }], [24, () => vue('machine')], [40, () => vue('feuille')], [52, () => { mener('voile'); vue('cote'); }], [74, () => vue('feuille')]],
      cuivre: [[0, () => {
        at.aller('cuivre'); at.derniere = GV.reglages.oeuvre('pendules', GV.reglages.trouver('pendules', 'losanges')); at.preparerPlaque();
        const a = at.inst(); if (a.montrer) a.montrer('graver', 0); regler('duree', 40); horlogeCuivre = 0;
      }]],
      signature: [[0, () => { sc = scene(at); }]],
    };

    /* l'atelier du cuivre avance tout seul d'un moment à l'autre (comme un doigt sur « Continuer ») */
    function conduireCuivre(dt) {
      horlogeCuivre += dt; if (horlogeCuivre < 1.2) return;
      const a = at.inst(); if (!a || at.courant !== 'cuivre' || !a.actions) return;
      const e = a.etape, b = a.actions()[0]; if (!b || e === 'montrer' || e === 'papier') return;
      if (e === 'graver') { if (b.nom === 'Encrer') { a.agir('suite'); horlogeCuivre = 0; } return; }
      if (!b.actif) { a.agir('suite'); horlogeCuivre = 0; }
    }

    function finActe() { if (sc) { sc.detruire(); sc = null; } }
    function rendezVous(local) {
      const id = ACTES[acte].id, P = PARTITION[id];
      while (faites < P.length && local >= P[faites][0]) { try { P[faites][1](); } catch (e) { console.error('GV bal', id, e); } faites++; }
    }
    let local = 0;
    function appliquerImage(etat, info) {
      local = info.local;
      if (info.index !== acte) { attente = info.index; return; } // on photographie l'image en cours avant de changer de scène
      rendezVous(info.local);
      const id = ACTES[acte].id, dt = Math.max(0, Math.min(1, info.local - avantLocal)); avantLocal = info.local;
      if (id === 'cuivre') conduireCuivre(dt);
      if (sc) sc.montrer(0.03 + info.local / 88);
    }
    /* juste après l'image du banc (même tâche : le canevas est encore lisible) */
    at.parImage.push(() => {
      if (!V || !V.enCours()) return;
      if (attente >= 0) {
        photographier(); finActe(); acte = attente; attente = -1; faites = 0; avantLocal = 0; efface = 3;
        rendezVous(local);
        if (sc) sc.montrer(0.03 + local / 88);
      } else if (efface && !--efface) { fantome.style.transition = 'opacity ' + FONDU + 's ease'; fantome.style.opacity = '0'; }
    });
    /* la brique relit `vitesse` à chaque image : on garde la main dessus */
    const options = {
      ecrin: E, hote: E.ui, nom: 'Le Graveur à deux mains', album: 'Le bal des machines', boucle: false, vitesse: 1, dureeTitre: 6500,
      tableaux: () => ACTES.map((a) => ({ id: a.id, titre: a.titre, sous: a.sous, etat: {}, fondu: 0, maintien: a.duree, style: 'coupe' })),
      appliquer: appliquerImage,
      surDebut() { acte = -1; attente = -1; enPause = false; at.majOutils(); setTimeout(() => at.mesurer(true), 0); },
      surFin(fini) {
        finActe(); acte = -1; attente = -1; fantome.style.transition = 'none'; fantome.style.opacity = '0';
        setTimeout(() => { at.mesurer(true); at.majOutils(); E.reveiller(); if (fini) E.toast('Le bal est fini. Les machines sont à toi.', 4000); }, 0);
      },
    };
    V = VOYAGE.creer(options);
    /* le titre doit rester lisible quand les outils s'effacent */
    const titre = E.ui.querySelector('.voy-titre'); if (titre) E.racine.appendChild(titre);
    /* sur la barre : garder la feuille qui se dessine, et la cadence */
    const barre = E.ui.querySelector('.voy-boutons');
    const bGarder = el('button', '', 'Garder', { type: 'button' }), bAllure = el('button', '', '×1', { type: 'button', 'aria-label': 'Cadence du bal' });
    bGarder.addEventListener('click', () => at.garder(sc ? sc.oeuvre : undefined));
    const cadencer = (v) => { vitesse = options.vitesse = v; bAllure.textContent = '×' + String(v).replace('.', ','); };
    bAllure.addEventListener('click', () => { const v = [1, 1.5, 2, 0.5]; cadencer(v[(v.indexOf(vitesse) + 1) % v.length]); });
    if (barre) barre.prepend(bGarder, bAllure);
    /* la brique ne dit pas quand elle est en pause : on écoute */
    const pause0 = V.pause; V.pause = (v) => { enPause = v === undefined ? !enPause : !!v; pause0(v); };
    return {
      demarrer() { finActe(); acte = -1; cadencer(1); V.demarrer(); },
      arreter: () => V.arreter(), enCours: () => V.enCours(), duree: () => Math.round(V.duree() / 60) + ' min',
      allure: () => (enPause ? 0 : vitesse), sceneSeule: () => !!sc,
      /* pour les contrôles : se placer dans un acte */
      aller(i, ou) { let t = 0; for (let j = 0; j < i; j++) t += ACTES[j].duree; finActe(); acte = -1; V.demarrer(t + (ou == null ? 4 : ou)); },
      cadencer, get acte() { return acte; },
      actes: ACTES.map((a) => a.titre), total: () => V.duree(), barre: V,
    };
  }
  GV.bal = { creer, signature, ACTES };
})();
