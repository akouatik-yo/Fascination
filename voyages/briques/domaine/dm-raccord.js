/* Le domaine — les pièces finies (briques/manoir) et les expériences qui s'y jouent sans changer de page (briques/raccord).
   DM.pieces.sorties(id, lieux) ; .toucher(id, touche) ; .preparer(id) ; .options(id, hote, vue) ; .quitter(id) ; .revenir(id) ; .oublier().
   Les expériences sont les fichiers mêmes de briques/raccord : chacune croit ouvrir sa pièce (MANOIR.ouvrir), le domaine reçoit ses options et les donne à la
   pièce déjà ouverte. Leurs scripts ne sont chargés qu'à l'approche (balises <script type="dm/differe" data-piece="…">, que l'assembleur copie). */
(function () {
  'use strict';
  const DM = window.DM;
  let ICI; try { ICI = new URL('.', (document.currentScript && document.currentScript.src) || location.href).href; } catch (e) { ICI = 'file:///'; }
  const RAC = new URL('../raccord/', ICI).href, MIC = new URL('../microcosmes/', ICI).href;
  const app = (p) => [p[0], p[2], p[1]];      // notre repère local (X est, Y sud, h) → appareil (X, h, Z)

  /* ---------- les pièces : leurs portes (repère local de la scène), les vues à viser, les objets qu'on touche ---------- */
  const porte = (vers, nom, x, y, h = .05, secret = false) => ({ vers, nom, pos: app([x, y, h]), classe: secret ? 'dm-secret' : 'dm-passage' });
  const P = DM.pieces = {
    'salle-de-jeu': { xp: 'salle' },     // tous ses jeux (briques/salle) ; ses sorties sont dans sa scène
    salon: { xp: 'feu', objets: { lave: ['lave', 'lave'] } },     // ses sorties sont dans sa scène
    bibliotheque: {
      origine: [-18, 0, -16],     // (sa scène ne la donne pas)
      sorties: [porte('hall/ronde', 'Le hall', 6.5, 6.5), porte('verriere/etagere', 'Derrière le livre rouge', -6.4, -6.4, .05, true), porte('cathedrale/orgue', 'Le tuyau d’orgue', -8.9, 1.9, .05, true)],
      objets: { herbier: ['herbier', 'herbier'], graveur: ['graveur', 'graveur'], cherche: ['cherche', 'cherche'] },
    },
    cathedrale: {
      xp: 'rosace', vues: { transept: 'seuil', ouest: 'nef', absidiole: 'orgue', choeur: 'scene' },
      sorties: [porte('salon/tapis', 'Le salon', 8.1, -2.9), porte('foudre/escalier', 'L’escalier de la tour', -8.1, 12.7), porte('bibliotheque/cartes', 'Le tuyau aux livres', 7.4, -19.6, .2, true)],
      objets: { kaleidoscope: ['', 'verre'], resonance: ['resonance', 'onde'], lumiere: ['lumiere', 'prisme'], sillage: ['sillage', 'sillage'], lutherie: ['lutherie', 'pupitre'] },
    },
    verriere: {
      xp: 'microscope', vues: { etagere: 'paillasse', serre: 'arche', labo: 'paillasse', palmiers: 'canopee' },
      sorties: [porte('salle-a-manger/seuil', 'La salle à manger', -14.6, 3.5), porte('bibliotheque/passage', 'Derrière l’étagère', -6.3, 1.1, .05, true)],
      objets: { paillasse: ['paillasse', 'usage-paillasse'], blob: ['blob', 'gelee'], ferrofluide: ['ferrofluide', 'aimant'], lois: ['lois', 'lois'], pendules: ['lois', 'lois'], maladroits: ['maladroits', 'maladroits'], aquareve: ['aquareve', 'aquareve'] },
    },
  };
  /* une porte ne s'annonce que des vues qui la voient (à défaut : de la plus proche) */
  const voyantes = (lieux, pos) => {
    const L = lieux.vues.map((v) => { const dx = pos[0] - v.pos[0], dz = pos[2] - v.pos[2], d = Math.hypot(dx, dz), da = ((Math.atan2(dx, -dz) * 180 / Math.PI - v.az + 540) % 360) - 180; return { id: v.id, d, vu: Math.abs(da) < (v.champ || 45) - 6 && d > 1.5 }; });
    const l = L.filter((q) => q.vu).map((q) => q.id); return l.length ? l : [L.sort((a, b) => a.d - b.d)[0].id];
  };
  P.sorties = (id, lieux) => (lieux.sorties || (P[id] && P[id].sorties) || []).map((s) => (s.de ? s : Object.assign({}, s, { de: voyantes(lieux, s.pos) })));
  P.vueDe = (id, vid) => (P[id] && P[id].vues && P[id].vues[vid]) || vid;

  /* ---------- charger à l'approche ---------- */
  const lire = (url, type) => new Promise((ok, non) => { const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = type || 'blob'; x.onload = () => ((x.status === 200 || x.status === 0) && x.response ? ok(x.response) : non(new Error('absent : ' + url))); x.onerror = () => non(new Error('absent : ' + url)); x.send(); });
  const blob = async (url) => URL.createObjectURL(await lire(url));
  const scripts = new Map();
  const script = (src) => {
    if (!scripts.has(src)) scripts.set(src, new Promise((ok, non) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = () => { scripts.delete(src); non(new Error('script : ' + src)); }; document.body.appendChild(s); }));
    return scripts.get(src);
  };
  const donnees = {};
  /* ce que pc-sujets attend de la paillasse, et les images des six lames, lisibles par la carte graphique même en file:// */
  async function socleMicroscope() {
    const PC = (window.PC = window.PC || {});
    PC.hasard = PC.hasard || ((g) => () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; });
    PC.souffle = PC.souffle || (() => new Promise((ok) => setTimeout(ok, 0)));
    if (donnees.lames) return;
    const I = (donnees.lames = {});
    await Promise.all(['lames/fond-eau', 'lames/la-oignon', 'lames/la-neurones', 'vivants/vi-paramecie', 'vivants/vi-volvox', 'vivants/vi-tardigrade', 'vivants/vi-rotifere'].map(async (f) => { I['images/' + f + '.webp'] = await blob(MIC + 'images/' + f + '.webp'); }));
    const M = window.MCIMAGES, charger = M.charger;
    M.charger = (url, repli) => { if (M.cache[url]) return M.cache[url]; if (!I[url]) return charger(url, repli);
      return (M.cache[url] = new Promise((ok) => { const i = new Image(); i.onload = async () => { try { i._bm = await createImageBitmap(i); } catch (e) { /* sans travailleur */ } ok(i); }; i.onerror = () => ok(M.repli('clair', 256, 3)); i.src = I[url]; })); };
  }
  const pretes = new Map();
  P.preparer = (id) => {
    const xp = P[id] && P[id].xp; if (!xp) return Promise.resolve();
    if (!pretes.has(id)) pretes.set(id, (async () => {
      for (const b of document.querySelectorAll('script[type="dm/differe"][data-piece~="' + id + '"]')) { if (window.MR && window.MR.creneau) await window.MR.creneau(); if (/pc-sujets\.js$/.test(b.src)) await socleMicroscope(); await script(b.src); }   // (un script par image)
      if (xp === 'feu' && !donnees.atre) { donnees.atre = await blob(RAC + 'salon-atre.png'); const MR = window.MR, src = MR.src; MR.src = (c) => (c === 'raccord/salon-atre.png' ? donnees.atre : src(c)); }
      if (xp === 'rosace') donnees.rosace = donnees.rosace || { verre: await blob(RAC + 'rosace-verre.webp'), masque: await blob(RAC + 'rosace-masque.png') };
      if (xp === 'microscope') donnees.mesures = donnees.mesures || JSON.parse(await (await lire(RAC + 'microscope-vue.json')).text());
    })().catch((e) => { pretes.delete(id); throw e; }));
    return pretes.get(id);
  };

  /* ---------- une expérience dans une pièce déjà ouverte ---------- */
  let ici = null;                 // la pièce à l'écran (null : aucune)
  const installees = new Map(), sons = [];
  /* les sons que les expériences créent, rangés par pièce : on les coupe quand on sort */
  function ecouterSons() {
    const suivre = (objet, nom) => { const o = objet && objet[nom]; if (!o || o.dm) return; objet[nom] = function (...a) { const s = o.apply(this, a); if (s && s.allumer) { const vrai = s.allumer.bind(s), n = { piece: ici, vrai, voulu: false }; s.allumer = (oui) => { n.voulu = !!oui; vrai(oui && ici === n.piece); }; sons.push(n); } return s; }; objet[nom].dm = true; };
    suivre(window.RACCORD, 'son'); suivre(window.FEU_SON, 'creer');
  }
  /* l'âtre du salon vit aussi en rêve (flammes froides) */
  const veille = (id) => P[id] && P[id].xp === 'feu';
  const enReve = () => { const m = window.MANOIR && window.MANOIR.interne(); return !!(m && m.reve); };
  /* la page de l'expérience : ses boutons dans un calque à elle, ses écouteurs actifs seulement quand on est chez elle */
  function mandataire(reel, id, liens) {
    const boite = DM.el('div', 'dm-xp', reel); boite.dataset.piece = id;
    const guet = (cible, n, f, o) => { const g = function (ev) { if (ici === id && (!enReve() || veille(id))) return f.call(this, ev); }; cible.addEventListener(n, g, o); liens.push(() => cible.removeEventListener(n, g, o)); };
    return {
      boite, guet,
      hote: {
        addEventListener: (n, f, o) => guet(reel, n, f, o), removeEventListener() {},
        append: (...x) => boite.append(...x), appendChild: (x) => boite.appendChild(x),
        getBoundingClientRect: () => reel.getBoundingClientRect(), querySelector: (s) => reel.querySelector(s), dispatchEvent: (e) => reel.dispatchEvent(e),
        get clientWidth() { return reel.clientWidth; }, get clientHeight() { return reel.clientHeight; }, get classList() { return reel.classList; },
      },
    };
  }
  const OUVRIR = {
    salle: (hote, vue) => {
      window.SALLE.BASE = new URL('../', ICI).href;
      /* les bornes ouvrent la page du jeu par le chemin ordinaire ; à défaut, par-dessus la pièce */
      window.SALLE.ouvrirModule = (id) => DM.jouer(id);
      return window.SALLE.ouvrir(hote, { vue });
    },
    feu: (hote, vue) => window.SALONFEU.ouvrir(hote, { vue }),
    rosace: (hote, vue) => window.ROSACE.ouvrir(hote, { images: donnees.rosace, vue }),
    microscope: (hote, vue) => window.MICROSCOPE.ouvrir(hote, { mesures: donnees.mesures, vue }),
  };
  /* les options de la pièce (avec celles de son expérience) ; entrer() est appelé une fois la pièce à l'écran */
  P.options = async (id, reel, vue) => {
    const xp = P[id] && P[id].xp;
    if (!xp) return { opts: {}, entrer: async () => {} };
    if (installees.has(id)) return { opts: installees.get(id).opts, entrer: async () => {} };
    await P.preparer(id); ecouterSons();
    const liens = [], m = mandataire(reel, id, liens), M = window.MANOIR, vraie = M.ouvrir;
    let capte = null, ouverte = null, fini;
    M.ouvrir = (h, o) => { capte = o; return new Promise((ok) => { ouverte = ok; }); };
    try { fini = OUVRIR[xp](m.hote, vue); } finally { M.ouvrir = vraie; }   // (chaque expérience appelle MANOIR.ouvrir avant tout arrêt)
    if (!capte) throw new Error('l’expérience « ' + xp + ' » n’a pas ouvert sa pièce');
    const opts = Object.assign({}, capte);
    if (xp === 'microscope') { const mes = donnees.mesures; opts.retoucherXp = (L) => { for (const v of L.vues) if (v.id === mes.vue) Object.assign(v, { champ: mes.champ, arrivee: mes.arrivee }); }; }
    if (xp === 'rosace' && opts.avant) {
      /* la rosace teint les vues de toutes les pièces en mémoire : on ne lui montre que la sienne */
      const avant = opts.avant; opts.avant = (dt) => { const D = M.interne().decor, toutes = D.scenes; D.scenes = new Map([...toutes].filter(([c]) => /cathedrale\/?$/.test(c))); try { avant(dt); } finally { D.scenes = toutes; } };
    }
    /* en rêve, l'expérience dort, sauf celle qui a son visage de rêve (ses boutons et son son avec elle) : la pièce garde sa lumière peinte */
    if (!veille(id)) { const avant = opts.avant, dessiner = opts.dessiner, lumiere = opts.lumiere; let dort = false;
      opts.avant = (dt) => { if (enReve() !== dort) { dort = !dort; m.boite.hidden = dort; for (const s of sons) s.vrai(!dort && s.voulu && s.piece === id); } if (!dort && avant) avant(dt); };
      if (dessiner) opts.dessiner = (C, v) => { if (!enReve()) dessiner(C, v); };
      if (lumiere) opts.lumiere = () => (enReve() ? null : lumiere()); }
    const rec = { opts, liens, boite: m.boite };
    installees.set(id, rec);
    return {
      opts,
      entrer: async () => {
        /* les écouteurs posés sur la fenêtre, et le « retour » qu'une expérience prend : les siens chez elle seulement */
        const ajoute = window.addEventListener, retour = window.voyagesBack;
        window.addEventListener = (n, f, o) => m.guet({ addEventListener: ajoute.bind(window), removeEventListener: window.removeEventListener.bind(window) }, n, f, o);
        try { ouverte(window.MANOIR); await new Promise((ok) => setTimeout(ok, 0)); } finally { window.addEventListener = ajoute; window.voyagesBack = retour; }
        fini.catch((e) => console.warn('expérience ' + xp, e));
      },
    };
  };
  /* on n'est plus devant (pièce quittée, module ouvert, application mise de côté) : elle s'endort ; au retour elle est comme on l'a laissée */
  P.revenir = (id) => {
    ici = id;
    for (const [k, r] of installees) r.boite.hidden = k !== id;
    for (const s of sons) s.vrai(s.voulu && s.piece === id);
  };
  P.quitter = () => { ici = null; if (window.SALLE) window.SALLE.quitter(); for (const r of installees.values()) r.boite.hidden = true; for (const s of sons) s.vrai(false); };
  /* vrai tant qu'on est entré dans un objet (l'oculaire) ; reculer() en sort */
  P.dedans = () => (ici === 'salle-de-jeu' && !!window.SALLE && window.SALLE.dedans()) || ici === 'verriere' && !!(window.MICROSCOPE && window.MICROSCOPE.T && window.MICROSCOPE.T.etat !== 'dehors');
  /* « retour » : un pas en arrière dans la salle de jeu (se lever, revenir), ou sortir de l'oculaire */
  P.reculer = () => (ici === 'salle-de-jeu' && window.SALLE ? window.SALLE.reculer() : P.dedans() ? (window.MICROSCOPE.T.sortir(), true) : false);
  /* le manoir se ferme : les expériences avec lui */
  P.oublier = () => { P.quitter(); if (window.SALLE) window.SALLE.fermer(); for (const r of installees.values()) { r.liens.forEach((f) => f()); r.boite.remove(); } installees.clear(); sons.length = 0; };
})();
