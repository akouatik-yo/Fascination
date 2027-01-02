/* Voyages — briques/raccord · la première preuve « sans couture » : le feu du module (briques/feu) brûle dans l'âtre du salon.
   SALONFEU.ouvrir(hote, { vue }) → promesse. La caméra de référence est la vue « foyer » (cotes : calques de la cheminée). */
(function (racine) {
  'use strict';
  const MR = racine.MR, MANOIR = racine.MANOIR, RACCORD = racine.RACCORD, SALONFEU = racine.SALONFEU = {};
  const borne = MR.borne, rnd = (a, b) => a + Math.random() * (b - a);

  /* ---- les cotes, en fraction de l'image 3:2 des calques ---- */
  const ARCHE = { cx: 0.5, demi: 0.1695, naissance: 0.609, sommet: 0.372, sole: 0.857 };
  const CADRE = [0.322, 0.362, 0.678, 0.878];
  const Wm = 1534, Hm = Wm / 1.5, ux = (x) => (x - CADRE[0]) * Wm, uy = (y) => (y - CADRE[1]) * Hm;   // unités du moteur
  const ATRE = { ox: ux(ARCHE.cx - ARCHE.demi), ow: 2 * ARCHE.demi * Wm, oy: uy(ARCHE.sommet), floor: uy(0.808), yF: uy(0.835), yB: uy(0.79), cx: ux(0.5), L: 278 };
  ATRE.oh = ATRE.floor - ATRE.oy;
  function forme(g, col) {
    const cx = ux(ARCHE.cx), rx = ARCHE.demi * Wm, n = uy(ARCHE.naissance), ry = n - uy(ARCHE.sommet), sole = uy(ARCHE.sole);
    g.beginPath(); g.moveTo(cx - rx, sole); g.lineTo(cx - rx, n);
    if (col) { const a = Math.asin(Math.min(0.9, col / rx)); g.ellipse(cx, n, rx, ry, 0, Math.PI, 1.5 * Math.PI - a); g.lineTo(cx - col, -12); g.lineTo(cx + col, -12); g.ellipse(cx, n, rx, ry, 0, 1.5 * Math.PI + a, 2 * Math.PI); }
    else g.ellipse(cx, n, rx, ry, 0, Math.PI, 2 * Math.PI);
    g.lineTo(cx + rx, sole); g.closePath();
  }
  /* de près du feu le cadre est plus serré que celui de la pièce : les trois cercles de sol de la vue « foyer » se placent selon la forme de l'écran,
     de part et d'autre de la chouette en paysage, sur le tapis en portrait */
  const CERCLES = { paysage: { chouette: [-7.2, 0.35, 3.9], tapis: [-7.2, 0.35, -4.1], ras: [-7.2, 0.35, 4.9] }, portrait: { chouette: [-5.3, 0.03, 0.98], tapis: [-3.9, 0.03, 0], ras: [-5.3, 0.03, -0.98] } };
  const PRES = { foyer: 0.95, ras: 0.75, tapis: 0.6 };   // vues où l'on touche ; et le volume qu'on y entend
  const NOMINAL = { lum: 0.15, teinte: [2.25, 0.58, 0.08] };   // ce qu'émet le feu ordinaire (mesuré) : la pièce est peinte pour lui

  /* une lettre cachetée, que le tiroir du module brûle comme du papier */
  function lettre() {
    const c = document.createElement('canvas'); c.width = 200; c.height = 132; const g = c.getContext('2d');
    g.fillStyle = '#eee2c4'; g.beginPath(); g.roundRect(3, 3, 194, 126, 5); g.fill();
    g.strokeStyle = '#b7a27a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(5, 126); g.lineTo(82, 68); g.moveTo(195, 126); g.lineTo(118, 68); g.stroke();
    g.fillStyle = '#e3d3ac'; g.beginPath(); g.moveTo(4, 5); g.lineTo(100, 82); g.lineTo(196, 5); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#9e1f1c'; g.beginPath(); g.arc(100, 78, 20, 0, 7); g.fill(); g.strokeStyle = '#6d100f'; g.beginPath(); g.arc(100, 78, 12, 0, 7); g.stroke();
    return c;
  }

  SALONFEU.ouvrir = async (hote, opts = {}) => {
    const S = { m: null, tiroir: null, plan: null, masque: null, lueur: { lum: 0, t: NOMINAL.teinte.slice() }, force: 0.14, teinte: [1, 1, 1], C: null, vue: '', large: 0, n: 0, du: 0, palier: 0, lent: 0, vif: 0, braise: 1, depuis: 0, monte: 0, t: 0, cadence: [] };
    let imN = 0, imT = 0;
    const son = racine.FEU_SON ? racine.FEU_SON.creer() : null;
    const tete = document.createElement('div'); tete.className = 'rc-hud';

    const vie = RACCORD.vie({
      preparer: async () => {
        const e = MANOIR.interne();
        await racine.FEU.preparer(e.toile);   // les nuanceurs d'abord, un par un : la pièce continue de vivre
        /* le moteur du module, sur le même contexte ; une braise d'abord, puis le feu prend sous les yeux */
        S.m = racine.FEU.creer(tete, {
          scene: 'foyer', son, qualite: 'normale', auto: false, qualiteAuto: false, intensite: 0.75,
          calque: { canvas: e.toile, W: Math.round((CADRE[2] - CADRE[0]) * Wm), H: Math.round((CADRE[3] - CADRE[1]) * Hm), U: 600, atre: ATRE, forme, echelle: { legere: 0.66, normale: 0.92, haute: 1.1 }, duree: 3, braises: 0.13, dureeSel: 75,
            ampleur: 1.25, braisier: 1.9,
            /* deux bûches en croix et une par-dessus ; le lit de braises plus bas qu'elles, là où la grille le laisse voir */
            buches: [['chene', -0.29, -0.9, 1.05, 0.25], ['chene', 0.31, -0.95, 1.0, -0.27], ['bouleau', 0.02, -2.25, 0.92, -0.07]],
            lit: { y: uy(0.818), w: 310, h: 40 } },
        });
        for (const b of S.m.buches) { b.glow = 0.75; b.char = Math.max(b.char, 0.3); }
        S.tiroir = racine.FEU_OBJETS.creer(S.m, { son, plus: { lettre: {
          n: 'Lettre cachetée', dessin: lettre(), t: 0.15, al: 0.5, d: 9, mo: 0.5, br: 0.4, co: 1, no: 1, reste: 'cendre', cr: 4, quand: 4,
          f: { n: 5, g: 1.9, c: 0.95, s: 0.6, r: 0.42, et: 6 }, s: { d: 0.5, c: [0.34, 0.32, 0.3] }, note: '',
          p(o, A) { if (o.tf > 0.6 && o.tf < 6 && A.cadence(o, 'floc', 0.16)) A.debris({ img: 'flocon', x: o.x + rnd(-0.5, 0.5) * o.hw, y: o.y - rnd(0, 0.5) * o.hh, vx: rnd(-40, 40), vy: -rnd(110, 260), w: rnd(0.016, 0.03) * A.U(), braise: 0.6, noirci: 0.5, vie: rnd(0.9, 2), vole: 1 }); if (A.a(o, 0.2)) A.son('wouf', 0.4); },
        } } });
      },
      reveiller: (dormi) => { if (dormi > 1) S.m.vieillir(dormi); if (dormi > 60) S.tiroir.vider(); S.du = 0.035; },   // après une minute, les choses lancées ont fini de brûler
    });

    /* ---- chaque image de la pièce : faire avancer le feu s'il se voit, puis suivre sa lumière ---- */
    const avant = (dt) => {
      const e = MANOIR.interne(), C = e.C; if (!C) return; S.C = C; S.vue = e.vue.id;
      S.large = S.plan.voit(C, e.w, e.hh) || (e.trans && S.large) || 0;
      const pres = S.vue in PRES;
      S.t += dt;
      /* la cadence réellement montrée, par tranches de deux secondes (elle part avec chaque remarque) */
      const h = performance.now(); if (!imT || h - imT > 5000) { imT = h; imN = 0; } imN++; if (h - imT >= 2000) { S.cadence.push(Math.round(imN * 1000 / (h - imT))); if (S.cadence.length > 30) S.cadence.shift(); imT = h; imN = 0; }
      /* la braise d'attente s'efface quand le vrai feu prend */
      /* le passage ne doit pas se voir : le vrai feu (bûches et flammes) monte en fondu sur le tas, qui ne s'efface qu'ensuite */
      if (S.depuis > 0 || S.lueur.lum > NOMINAL.lum * 0.04) S.depuis += Math.min(dt, 0.1);
      S.monte = borne(S.depuis / 3.5, 0, 1); S.braise = 1 - borne((S.depuis - 2.5) / 3.5, 0, 1);
      if (S.vue === 'foyer') for (const c of e.cercles) { const p = CERCLES[e.w < e.hh ? 'portrait' : 'paysage'][c.vers]; if (p) c.pos = p; }
      if (vie.suivre(S.large > 0)) {
        S.du += dt; S.n++;
        const loin = !pres && S.large < 260; if (loin !== S.loin) S.m.leger(S.loin = loin);
        /* de loin, le même feu, moins souvent ; en dernier recours, une image sur deux de près aussi */
        const pas = pres ? (S.palier > 1 ? 2 : 1) : S.large > 150 ? 2 : 3;
        if (S.n % pas === 0 || S.du > 0.2) { S.m.tracer(Math.min(0.035, S.du)); S.du = 0; }
        const c = S.m.lueur, lum = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2];
        const k = 1 - Math.exp(-dt / 0.18); S.lueur.lum += (lum - S.lueur.lum) * k;
        if (lum > 0.002) for (let i = 0; i < 3; i++) S.lueur.t[i] += (c[i] / lum - S.lueur.t[i]) * k;
        juger(e, dt, pres);
      } else if (vie.etat === 'endormie' && son) { S.m.vieillir(dt); }
      /* la pièce répond : puissance et teinte réelles du feu, lissées ; sans feu, il reste la braise */
      if (vie.etat === 'eveillee' || vie.etat === 'endormie') {
        const r = S.lueur.lum / NOMINAL.lum, vise = borne(0.14 + 0.82 * Math.pow(r, 0.6), 0.14, 1.5);
        const k = 1 - Math.exp(-dt / 0.25); S.force += (vise - S.force) * k;
        for (let i = 0; i < 3; i++) { const t = borne(1 + (S.lueur.t[i] / NOMINAL.teinte[i] - 1) * 0.55 * Math.min(1, r * 2), 0.45, 2.1); S.teinte[i] += (t - S.teinte[i]) * k; }
        const n = 0.3 * S.teinte[0] + 0.55 * S.teinte[1] + 0.15 * S.teinte[2]; for (let i = 0; i < 3; i++) S.teinte[i] /= Math.max(0.6, n);
      }
      if (S.braise > 0.001) { const b = S.braise, f = 0.3 + 0.05 * Math.sin(S.t * 1.7), rouge = [1.45, 0.74, 0.5]; S.force = Math.max(S.force * (1 - b), f * b); for (let i = 0; i < 3; i++) S.teinte[i] += (rouge[i] - S.teinte[i]) * b * 0.25; }
      if (son) son.volume(PRES[S.vue] || (S.large > 0 ? borne(S.large / 500, 0.22, 0.5) : 0.14));
      hud(e); barre.classList.toggle('la', pres);
      e.o.marges = { bas: pres ? 100 : 0 };
    };
    /* paliers : si la pièce traîne près du feu, calcul plus léger, puis une image sur deux */
    const juger = (e, dt, pres) => {
      if (!pres || e.trans || S.palier > 1 || navigator.webdriver) { S.lent = 0; return; }
      if (S.vif < 5) { S.vif += dt; return; }
      S.lent = e.cadence > 46 ? S.lent + dt : Math.max(0, S.lent - dt);
      if (S.lent > 4) { S.lent = S.vif = 0; if (++S.palier === 1) S.m.regler({ qualite: 'legere' }); }
    };
    /* visée et traînées des lancers : la toile du moteur étalée sur son plan */
    const hud = (e) => {
      if (!S.m) return;
      const W = Math.round((CADRE[2] - CADRE[0]) * Wm), H = Math.round((CADRE[3] - CADRE[1]) * Hm);
      if (!(S.vue in PRES) || e.trans || !S.large) { tete.style.display = 'none'; return; }
      tete.style.display = '';
      tete.style.transform = RACCORD.matrice(W, H, [[CADRE[0], CADRE[1]], [CADRE[2], CADRE[1]], [CADRE[0], CADRE[3]], [CADRE[2], CADRE[3]]].map(([x, y]) => S.plan.ecran(e.C, x, y, e.w, e.hh)));
    };

    tete.style.width = Math.round((CADRE[2] - CADRE[0]) * Wm) + 'px'; tete.style.height = Math.round((CADRE[3] - CADRE[1]) * Hm) + 'px';
    S.plan = RACCORD.plan({ camera: { pos: [0.27, 2.16, 0], az: 270, demi: 26.3, aspect: 1.5 }, profondeur: 8.1, cadre: CADRE, arche: ARCHE, suie: 0.68, plaque: { cx: 0.5, demi: 0.094, naissance: 0.665, sommet: 0.546 } });

    const ouverture = MANOIR.ouvrir(hote, {
      scene: 'scenes/salon', vue: opts.vue || 'foyer', titre: 'Le salon', champs: { foyer: 32 }, espaceCercles: 240,
      avant, lumiere: () => ({ force: S.force, teinte: S.teinte }),
      dessiner: (C, v) => {
        const masque = v.id === 'foyer' ? S.masque : null;
        /* le feu d'abord, la braise par-dessus ; la suie n'est posée qu'une fois : par la braise tant qu'elle est là, par le feu ensuite */
        const feu = S.m && S.m.sortie && S.lueur.lum > 0 && (vie.etat === 'eveillee' || vie.etat === 'endormie');
        if (feu && S.monte > 0) S.plan.dessiner(C, v, S.m.sortie.tex, { masque, force: 0.76, voile: S.monte * S.monte * (3 - 2 * S.monte), sansSuie: S.braise > 0.001 });
        if (S.braise > 0.001) S.plan.dessiner(C, v, null, { masque, braise: S.braise, t: S.t });   // la suie vient d'elle tant qu'elle est là
      },
    });
    hote.append(tete);
    const barre = document.createElement('div'); barre.className = 'rc-barre';
    await ouverture;
    MR.image('raccord/salon-atre.png').then((im) => MR.televerser(im, { brut: true })).then((t) => { S.masque = t; });
    /* contexte graphique perdu (appli mise de côté) : le manoir se rouvre seul, pas le moteur du feu ; on recharge la page */
    MANOIR.interne().toile.addEventListener('webglcontextrestored', () => location.reload());
    hote.append(tete, barre);
    S.plan.preparer();

    /* ---- le tiroir de la barre du bas ---- */
    const bouton = (parent, nom, contenu, faire, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'rc-b' + (cls ? ' ' + cls : ''); b.setAttribute('aria-label', nom); b.title = nom; if (contenu instanceof Node) b.append(contenu); else b.textContent = contenu; b.onclick = faire; parent.append(b); return b; };
    const pret = () => vie.etat === 'eveillee';
    /* un point au hasard de l'âtre, en unités du moteur */
    const auFeu = () => [ATRE.cx + rnd(-0.16, 0.16) * ATRE.ow, ATRE.floor - rnd(0.14, 0.24) * ATRE.oh];
    const lancer = (id) => { if (!pret()) return; const [x, y] = auFeu(); S.tiroir.lancerVers(id, x, y); };
    const saler = (sel) => { if (!pret()) return; const [x, y] = auFeu(); S.m.regler({ outil: 'sels', sel }); S.m.pointeur('bas', x, y); S.m.pointeur('haut', x, y); S.m.regler({ outil: 'souffle' }); };
    const rang = document.createElement('div'); rang.className = 'rc-rang';
    const tiroirs = document.createElement('div'); tiroirs.className = 'rc-tiroir'; barre.append(rang, tiroirs);
    const vignette = (id) => {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      if (id === 'lettre') { g.drawImage(lettre(), 2, 12, 60, 40); return c; }
      const im = new Image(); im.onload = () => { const [x, y, l, h] = racine.FEU_OBJETS.CASES[id], k = 60 / Math.max(l, h); g.drawImage(im, x, y, l, h, 32 - l * k / 2, 32 - h * k / 2, l * k, h * k); }; im.src = racine.FEU_IMAGES2.objets; return c;
    };
    for (const [id, nom] of [['lettre', 'Une lettre'], ['pommedepin', 'Une pomme de pin'], ['guimauve', 'Une guimauve'], ['mais', 'Un épi de maïs'], ['boisflotte', 'Du bois flotté'], ['sapin', 'Une branche de sapin']]) bouton(tiroirs, nom, vignette(id), () => lancer(id)).dataset.id = id;
    const sp = racine.FEU_SPECTRE;
    for (const k of sp.ORDRE) { const i = document.createElement('i'); i.style.background = sp.SELS[k].css; bouton(tiroirs, 'Sel de ' + sp.SELS[k].nom, i, () => saler(k), 'rc-sel').dataset.sel = k; }
    const ouvrirTiroir = bouton(rang, 'Lancer quelque chose dans le feu', 'Lancer', () => ouvrir(!barre.classList.contains('ouvert')));
    const ouvrir = (o) => { barre.classList.toggle('ouvert', o); ouvrirTiroir.setAttribute('aria-expanded', o); ouvrirTiroir.textContent = o ? '✕' : 'Lancer'; };
    S.fermerTiroir = () => ouvrir(false);
    bouton(rang, 'Ajouter une bûche', 'Une bûche', () => { if (pret()) S.m.ajouterBuche(); });
    let sonner = false, voulu = true;
    const bSon = bouton(rang, 'Son', 'Son', () => { voulu = !sonner; allumerSon(voulu); });
    const allumerSon = (on) => { if (!son || on === sonner) return; sonner = on; son.allumer(on); bSon.setAttribute('aria-pressed', on); };

    /* ---- le doigt : de près on touche au feu, de loin on s'en approche ---- */
    const ou = (x) => { const e = MANOIR.interne(), b = hote.getBoundingClientRect(), p = S.C && S.plan.image(S.C, x.clientX - b.left, x.clientY - b.top, e.w, e.hh); return p && { x: p[0], y: p[1], u: [ux(p[0]), uy(p[1])] }; };
    let pris = null, toque = null;
    const surToile = (x) => x.target === MANOIR.interne().toile;
    hote.addEventListener('pointerdown', (x) => {
      if (voulu && x.isTrusted) allumerSon(true);
      if (!surToile(x) || pris !== null) return;
      const p = ou(x); if (!p || !S.large || !S.plan.dans(p.x, p.y, 0.008)) return;
      S.fermerTiroir();
      if (!(S.vue in PRES) || !pret()) { toque = { id: x.pointerId, x: x.clientX, y: x.clientY }; return; }
      x.stopPropagation(); x.preventDefault(); pris = x.pointerId;
      try { MANOIR.interne().toile.setPointerCapture(x.pointerId); } catch (err) { /* rien */ }
      S.m.regler({ outil: S.m.surBuche(...p.u) ? 'buches' : 'souffle' });   // sur une bûche : on tisonne ; ailleurs : on souffle
      S.m.pointeur('bas', ...p.u, x.timeStamp);
    }, true);
    hote.addEventListener('pointermove', (x) => { if (x.pointerId !== pris) return; x.stopPropagation(); const p = ou(x); if (p) S.m.pointeur('bouge', ...p.u); }, true);
    const fin = (x) => {
      if (x.pointerId === pris) { pris = null; x.stopPropagation(); const p = ou(x) || { u: [0, 0] }; S.m.pointeur(x.type === 'pointerup' ? 'haut' : 'annule', ...p.u, x.timeStamp); }
      if (toque && x.pointerId === toque.id) { if (x.type === 'pointerup' && Math.hypot(x.clientX - toque.x, x.clientY - toque.y) < 10 && !(S.vue in PRES)) MANOIR.aller('foyer'); toque = null; }
    };
    hote.addEventListener('pointerup', fin, true); hote.addEventListener('pointercancel', fin, true);
    vie.preparer();
    SALONFEU.etat = S; SALONFEU.vie = vie; SALONFEU.lancer = lancer; SALONFEU.saler = saler;
    return SALONFEU;
  };
})(typeof window !== 'undefined' ? window : globalThis);
