/* Voyages · profils — le registre des visiteurs, l'atelier du portrait, et les outils d'écran communs (PF.ui).
   Entrées : le livre du comptoir (recoin gs-comptoir, point « registre »), le petit portrait sous le bouton du son (profil),
   et l'ouverture de la boutique quand plusieurs visiteurs sont inscrits. */
(function () {
  'use strict';
  const PF = (window.PF = window.PF || {});
  const BT = window.BT;
  if (!BT || !PF.avatar) return;
  const A = PF.avatar;
  const UI = (PF.ui = PF.ui || {});
  const ICI = A.base;
  const imgBoutique = (f) => ((BT.D && BT.D.images) || 'images/') + 'ui/' + f; // (images/ à côté de la page d'accueil)

  // les matières de la boutique, en adresses entières (la feuille de style n'est pas au même endroit dans l'application)
  for (const m of ['papier', 'velours', 'noyer']) document.documentElement.style.setProperty('--pf-' + m, `url("${new URL(imgBoutique('tx-' + m + '.webp'), document.baseURI).href}")`);

  /* ---------- petits outils ---------- */
  const el = (tag, classe, parent, texte) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  const bouton = (classe, parent, texte, clic, label) => {
    const b = el('button', classe, parent, texte); b.type = 'button'; if (label) b.setAttribute('aria-label', label);
    b.addEventListener('click', (e) => { e.stopPropagation(); if (BT.son) BT.son.eveiller(); clic(b, e); }); return b;
  };
  const son = (n, niveau) => { try { BT.son.jouer(n, { niveau: niveau == null ? 0.3 : niveau }); } catch (e) { /* */ } };
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const date = (t, an) => { const d = new Date(t); if (!t || isNaN(d)) return ''; return (d.getDate() === 1 ? '1er' : d.getDate()) + ' ' + MOIS[d.getMonth()] + (an || d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); };
  const duree = (ms) => { const m = Math.round((ms || 0) / 60000); if (m < 1) return ms > 0 ? 'moins d’une minute' : 'pas encore'; if (m < 60) return m + ' min'; return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
  const pourcent = (x) => { x = x || 0; if (x <= 0) return 0; if (x >= 1) return 100; return Math.max(1, Math.min(99, Math.floor(x * 100))); };

  /* au toucher, le clavier d'Android recouvre le bas de l'écran (plein écran immersif : la page n'est pas redimensionnée) :
     le champ en cours de frappe monte en haut ; toucher ailleurs ou « Entrée » le remet à sa place */
  function auDessusDuClavier(champ, hote) {
    champ.enterKeyHint = 'done';
    let t = 0;
    // (toujours avec un délai : rien ne doit bouger sous le doigt avant que son toucher soit arrivé à destination)
    champ.addEventListener('focus', () => { clearTimeout(t); if ('ontouchstart' in window) t = setTimeout(() => hote.classList.add('clavier'), 250); });
    champ.addEventListener('blur', () => { clearTimeout(t); t = setTimeout(() => hote.classList.remove('clavier'), 350); });
    champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') champ.blur(); });
    hote.addEventListener('pointerdown', (e) => { if (document.activeElement === champ && e.target !== champ && !e.target.closest('button')) champ.blur(); });
  }

  /* ---------- les écrans, empilés ---------- */
  const pile = [];
  const majPause = () => { if (pile.some((q) => q.opaque)) BT.pause('profils'); else BT.reprise('profils'); document.body.classList.toggle('pf-ouvert', pile.length > 0); };
  /* o : { nom (classe), opaque, retour() → vrai s'il a su revenir d'un cran, fini() } */
  function ecran(o) {
    const d = el('div', 'pf-ecran pf-' + o.nom, document.body);
    const q = { el: d, opaque: !!o.opaque, retour: o.retour, fini: o.fini, ferme: false };
    // un toucher commencé avant l'écran (appui long, double toucher) n'y actionne rien en se relevant
    let arme = false;
    d.addEventListener('pointerdown', () => { arme = true; }, true);
    d.addEventListener('click', (e) => { if (!arme && e.detail !== 0 && e.isTrusted) { e.stopPropagation(); e.preventDefault(); } }, true);
    q.fermer = () => {
      if (q.ferme) return; q.ferme = true; const i = pile.indexOf(q); if (i >= 0) pile.splice(i, 1);
      d.classList.remove('vu'); d.style.pointerEvents = 'none'; setTimeout(() => d.remove(), 260); majPause();
      if (q.fini) q.fini();
    };
    pile.push(q); majPause();
    requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('vu')));
    return q;
  }
  const fermerTout = () => { while (pile.length) pile[pile.length - 1].fermer(); };
  const revenir = () => { const q = pile[pile.length - 1]; if (!q) return false; if (!(q.retour && q.retour())) q.fermer(); return true; };

  /* un carton épinglé : titre, contenu, boutons [[texte, classe, clic]] */
  function carton(titre, batir, boutons) {
    const q = ecran({ nom: 'carton' });
    const f = el('div', 'pf-papier', q.el); el('i', 'pf-epingle', f);
    if (titre) el('div', 'pf-titre', f, titre);
    const c = el('div', 'pf-corps', f); if (batir) batir(c, q);
    const l = el('div', 'pf-actions', f);
    for (const [t, classe, clic] of boutons || []) bouton('pf-btn ' + (classe || ''), l, t, () => clic(q));
    const ne = performance.now(); // (le toucher qui a ouvert le carton ne le referme pas)
    let dehors = false; // (un toucher commencé sur le carton, qui a bougé entre-temps, ne le referme pas)
    q.el.addEventListener('pointerdown', (e) => { dehors = e.target === q.el; });
    q.el.addEventListener('click', (e) => { if (e.target === q.el && dehors && performance.now() - ne > 450) q.fermer(); });
    son('froisse', 0.25);
    return q;
  }
  function dire(texte) {
    const t = el('div', 'pf-mot', document.body, texte); t.setAttribute('role', 'status');
    if (pile.some((q) => q.el.classList.contains('pf-atelier'))) t.classList.add('haut'); // en bas, il cacherait les boutons
    setTimeout(() => t.classList.add('part'), 2600); setTimeout(() => t.remove(), 3200);
  }
  const erreur = (e) => dire((e && e.message) || 'Quelque chose a coincé.');

  /* ---------- un portrait encadré ---------- */
  function portrait(parent, avatar, hauteur, classe) {
    const a = A.normaliser(avatar), K = A.CADRES[a.cadre], h = Math.round(hauteur), l = Math.round(h * K.l / K.h);
    const d = el('span', 'pf-cadre ' + (classe || ''), parent); d.style.width = l + 'px'; d.style.height = h + 'px';
    const t = el('canvas', '', d), o = K.o, m = 0.012;
    t.style.left = (o[0] - m) * 100 + '%'; t.style.top = (o[1] - m) * 100 + '%'; t.style.width = (o[2] + 2 * m) * 100 + '%'; t.style.height = (o[3] + 2 * m) * 100 + '%';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    t.width = Math.max(8, Math.round((o[2] + 2 * m) * l * dpr)); t.height = Math.max(8, Math.round((o[3] + 2 * m) * h * dpr));
    const c = el('img', '', d); c.alt = ''; c.draggable = false; c.src = A.cadreSrc(a.cadre);
    d.pret = A.peindre(t, a);
    d.maj = (av, hh) => {
      const nv = portrait(document.createDocumentFragment(), av, hh || h, classe);
      nv.pret.then(() => { if (d.isConnected) d.replaceWith(nv); }); return nv;
    };
    return d;
  }

  Object.assign(UI, { el, bouton, son, date, duree, pourcent, ecran, fermerTout, revenir, carton, dire, erreur, portrait, imgBoutique, pile });

  /* ---------- la boutique sait qu'un écran est ouvert ---------- */
  const bloqueAvant = () => (BT.interface.plan) || (BT.carnet && BT.carnet.ouvert) || document.querySelector('#carte.visible');
  const retourAvant = window.voyagesRetour;
  window.voyagesRetour = () => (pile.length ? revenir() : retourAvant ? retourAvant() : false);

  /* un changement de visiteur : un voile avec le portrait, puis la boutique se recharge */
  async function entrer(p) {
    const q = ecran({ nom: 'passage', opaque: true, retour: () => true });
    const c = el('div', 'pf-passage-corps', q.el);
    portrait(c, p.avatar, Math.min(innerHeight * 0.5, 260));
    el('div', 'pf-plume pf-passage-nom', c, p.nom);
    el('div', 'pf-passage-mot', c, 'La boutique se range à ta façon…');
    son('sonnette', 0.3);
    try { sessionStorage.setItem('voyages.profils.entre', '1'); } catch (e) { /* */ }
    await new Promise((r) => setTimeout(r, 700));
    try { const change = await PF.entrer(p.id); if (!change) fermerTout(); } catch (e) { q.fermer(); erreur(e); }
  }
  UI.entrer = entrer;

  /* =================================================================== le registre */
  let registre = null;
  function ouvrirRegistre(o) {
    o = o || {};
    if (registre || (BT.modules && BT.modules.courant)) return;
    const q = (registre = ecran({ nom: 'registre', opaque: true, fini: () => { registre = null; detacher(); try { sessionStorage.setItem('voyages.profils.entre', '1'); } catch (e) { /* */ } majMedaillon(); } }));
    const scene = el('div', 'pf-livre', q.el);
    const fondLivre = el('img', 'pf-livre-img', scene); fondLivre.alt = ''; fondLivre.draggable = false; fondLivre.src = imgBoutique('ui-carnet.webp');
    const g = el('div', 'pf-page g', scene), d = el('div', 'pf-page d', scene);
    bouton('pf-rond pf-fermer', q.el, '', () => q.fermer(), 'Refermer le registre');
    let feuillet = 0;

    function peindreRegistre() {
      // le livre remplit l'écran (16:9 rogné sur les bords), les pages sont placées dans son repère
      const vw = innerWidth, vh = innerHeight, l = Math.max(vw, vh * 16 / 9), h = l * 9 / 16;
      scene.style.width = l + 'px'; scene.style.height = h + 'px'; scene.style.left = (vw - l) / 2 + 'px'; scene.style.top = (vh - h) / 2 + 'px';
      g.textContent = ''; d.textContent = '';
      const pl = l * 0.335, ph = Math.min(h * 0.675, vh - 12);
      for (const p of [g, d]) p.style.fontSize = Math.max(12, Math.min(22, ph / 22)) + 'px';
      const liste = PF.liste(), moi = PF.courant(), seul = !!(PF.unSeul && PF.unSeul());

      const tete = el('div', 'pf-tete', g);
      el('div', 'pf-grand', tete, 'Registre des visiteurs');
      el('div', 'pf-sous', tete, liste.length > 1 ? 'Qui entre aujourd’hui ? Touche ton portrait.' : (moi && moi.signe ? 'Voici ta page.' : 'La première page attend ta signature.'));

      const bas = el('div', 'pf-reg-bas', d);
      // combien de portraits tiennent sur chaque page : jusqu'à quatre, une rangée de grands portraits ; au-delà, deux rangées de trois
      const peu = liste.length <= 4;
      const colonnes = peu ? 2 : 3, lignes = peu ? 1 : 2;
      const hg = ph - tete.offsetHeight - 6, hd = ph - 66;
      const parG = colonnes * lignes, parFeuillet = parG * 2;
      const nbF = Math.max(1, Math.ceil(liste.length / parFeuillet));
      feuillet = Math.min(feuillet, nbF - 1);
      const vus = liste.slice(feuillet * parFeuillet, (feuillet + 1) * parFeuillet);
      const hauteurPortrait = (hp) => Math.max(70, Math.min((hp - 4) / lignes - (peu ? 56 : 44), (pl / colonnes) * (peu ? 0.98 : 1.04), 290));
      const ht = Math.min(hauteurPortrait(hg), hauteurPortrait(hd));
      const grille = (page, l2, debut) => {
        const z = el('div', 'pf-grille' + (peu ? '' : ' serre'), page);
        z.style.gridTemplateColumns = `repeat(${Math.max(1, Math.min(colonnes, l2.length))}, ${Math.floor(pl / colonnes)}px)`;
        l2.forEach((p, i) => signature(z, p, ht, debut + i, liste.length));
        return z;
      };
      const zg = grille(g, vus.slice(0, parG), feuillet * parFeuillet);
      zg.style.height = hg + 'px';
      const droite = vus.slice(parG);
      const zd = el('div', 'pf-reg-haut', d); zd.style.height = hd + 'px';
      if (droite.length) grille(zd, droite, feuillet * parFeuillet + parG);
      else if (!seul) {
        // la page vierge : la sienne à signer, ou une nouvelle
        const aMoi = moi && !moi.signe;
        const v = bouton('pf-vierge', zd, '', () => (aMoi ? signer(moi) : signer(null)), aMoi ? 'Signer ma page' : 'Signer une nouvelle page');
        const pv = el('img', 'pf-vierge-plume', v); pv.alt = ''; pv.src = ICI + 'images/' + 'plume.svg';
        el('span', 'pf-vierge-t', v, aMoi ? 'Signe le registre' : 'Une page blanche');
        el('span', 'pf-vierge-s', v, aMoi ? 'Choisis un surnom et compose ton portrait.' : 'Pour un nouveau visiteur.');
        v.style.height = Math.min(hd - 16, ht + 60) + 'px'; v.style.width = Math.min(pl - 16, Math.max(200, ht * 1.1)) + 'px';
      } else el('div', 'pf-sous pf-seul', zd, 'Sur cet appareil, la boutique ne garde qu’une seule page.');

      if (!seul) {
        if (droite.length || !(moi && !moi.signe)) { if (droite.length) bouton('pf-btn pf-encre', bas, moi && !moi.signe ? 'Signer ma page' : 'Nouveau visiteur', () => signer(moi && !moi.signe ? moi : null)); }
        else bouton('pf-btn pf-encre', bas, 'Nouveau visiteur', () => signer(null));
        bouton('pf-btn pf-encre pale', bas, 'Accueillir d’un autre appareil', () => accueillir());
      }
      // tourner la page
      if (nbF > 1) {
        const pg = el('div', 'pf-pages', scene);
        for (const ancien of scene.querySelectorAll('.pf-pages')) if (ancien !== pg) ancien.remove();
        const prec = bouton('pf-rond pf-tourne', pg, '‹', () => { feuillet = (feuillet + nbF - 1) % nbF; son('froisse', 0.3); peindreRegistre(); }, 'Page précédente');
        el('span', 'pf-folio', pg, (feuillet + 1) + ' / ' + nbF);
        const suiv = bouton('pf-rond pf-tourne', pg, '›', () => { feuillet = (feuillet + 1) % nbF; son('froisse', 0.3); peindreRegistre(); }, 'Page suivante');
        prec.disabled = feuillet === 0; suiv.disabled = feuillet === nbF - 1;
      } else for (const ancien of scene.querySelectorAll('.pf-pages')) ancien.remove();

      // les coins de l'écran : les pages arrachées, et le registre des essais tant que dure la période de tests
      for (const x of q.el.querySelectorAll('.pf-coin')) x.remove();
      const corbeille = PF.corbeille ? PF.corbeille() : [];
      if (corbeille.length) bouton('pf-coin gauche', q.el, 'Pages arrachées (' + corbeille.length + ')', () => pagesArrachees());
      if (BT.essais && BT.essais.actif && o.pt) bouton('pf-coin droite', q.el, 'Registre des essais', () => { const pt = o.pt; q.fermer(); BT.essais.ouvrir(pt); });
    }

    function signature(z, p, ht, rang) {
      const c = el('div', 'pf-signature' + (p.courant ? ' courant' : ''), z);
      c.style.setProperty('--penche', ((rang * 37) % 5 - 2) * 0.55 + 'deg');
      const zone = el('span', 'pf-zone', c);
      const b = bouton('pf-portrait-btn', zone, '', () => { if (longue) return; if (p.courant) { q.fermer(); if (o.pt || o.deLancement) return; } else entrer(p); }, 'Portrait ' + (rang + 1) + (p.courant ? ' (page ouverte)' : ''));
      portrait(b, p.avatar, ht);
      let longue = false, m = null;
      const stop = () => { clearTimeout(m); m = null; };
      const long = () => { stop(); if (longue) return; longue = true; menu(p); };
      b.addEventListener('pointerdown', () => { longue = false; stop(); m = setTimeout(long, 480); });
      b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
      b.addEventListener('contextmenu', (e) => { e.preventDefault(); long(); }); // l'appui long du système
      bouton('pf-plus', zone, '⋯', () => menu(p), 'Autres choix pour le portrait ' + (rang + 1));
      // un long surnom dans une colonne étroite (deux rangées de trois) : plus petit, sur deux lignes, jamais coupé
      if (z.classList.contains('serre') && p.nom.length > 9) c.classList.add('long');
      el('div', 'pf-plume', c, p.nom);
    }

    function menu(p) {
      son('tic', 0.3);
      const k = carton(null, (c) => {
        const h = el('div', 'pf-menu-tete', c); portrait(h, p.avatar, Math.min(120, innerHeight * 0.26));
        const t = el('div', '', h); el('div', 'pf-plume pf-menu-nom', t, p.nom);
        el('div', 'pf-menu-note', t, 'Inscrit le ' + date(p.cree));
        el('div', 'pf-menu-note', t, pourcent(p.resume && p.resume.part) + ' % de la boutique découverte');
      }, []);
      const l = k.el.querySelector('.pf-actions'); l.classList.add('colonne');
      const ajoute = (t, classe, f) => bouton('pf-btn ' + classe, l, t, () => { k.fermer(); f(); });
      if (p.courant) { ajoute('Ouvrir mon portrait', 'or', () => UI.profil(p.id)); ajoute('Retoucher ou renommer', '', () => signer(p)); }
      else { ajoute('Entrer', 'or', () => entrer(p)); ajoute('Visiter', '', () => UI.profil(p.id)); ajoute('Retoucher ou renommer', '', () => signer(p)); }
      if (!(PF.unSeul && PF.unSeul())) { ajoute('Emporter dans un fichier', '', () => emporter(p)); ajoute('Supprimer…', 'rouge', () => supprimer(p)); }
    }

    function pagesArrachees() {
      const k = carton('Pages arrachées', (c) => {
        el('p', '', c, 'Une page supprimée attend trente jours avant de disparaître.');
        for (const p of PF.corbeille()) {
          const l = el('div', 'pf-arrachee', c); portrait(l, p.avatar, 64);
          const t = el('div', '', l); el('div', 'pf-plume', t, p.nom); el('div', 'pf-menu-note', t, 'encore ' + p.reste + (p.reste > 1 ? ' jours' : ' jour'));
          bouton('pf-btn or', l, 'Recoller', () => PF.reprendre(p.id).then(() => { k.fermer(); peindreRegistre(); }).catch(erreur));
        }
      }, [['Refermer', '', (k2) => k2.fermer()]]);
    }

    function supprimer(p) {
      let champ;
      const k = carton('Arracher cette page ?', (c) => {
        el('p', '', c, 'Pour être sûr, recopie le nom écrit sous le portrait :');
        el('div', 'pf-plume pf-modele', c, p.nom);
        champ = el('input', 'pf-champ', c); champ.type = 'text'; champ.maxLength = 16; champ.autocomplete = 'off'; champ.spellcheck = false; champ.setAttribute('aria-label', 'Recopier le nom');
        el('p', 'pf-menu-note pf-delai', c, 'La page reste récupérable trente jours.');
      }, [['Garder la page', 'or', (k2) => k2.fermer()], ['Arracher', 'rouge', async (k2) => {
        try { if (await PF.jeter(p.id, champ.value)) { k2.fermer(); son('froisse', 0.5); peindreRegistre(); } else { champ.classList.add('faux'); setTimeout(() => champ.classList.remove('faux'), 500); dire('Ce n’est pas tout à fait le même nom.'); } } catch (e) { erreur(e); }
      }]]);
      auDessusDuClavier(champ, k.el);
    }

    const relancer = () => { if (!q.ferme) peindreRegistre(); };
    window.addEventListener('resize', relancer);
    const off = PF.surChange ? PF.surChange(relancer) : null;
    function detacher() { window.removeEventListener('resize', relancer); if (off) off(); }
    q.relancer = relancer;
    peindreRegistre();
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(relancer);
    son('froisse', 0.35);
    return q;
  }
  UI.registre = ouvrirRegistre;

  async function emporter(p) {
    dire('Je referme la valise…');
    try {
      const r = await PF.emporter(p.id);
      if (r && r.ok) carton('La valise est prête', (c) => {
        el('p', '', c, 'Le fichier « ' + r.nom + ' » contient cette page du registre, ses découvertes et ses créations.');
        el('p', '', c, 'Sur l’autre appareil, ouvre le registre et touche « Accueillir d’un autre appareil ».');
        if (r.gros) el('p', 'pf-menu-note', c, 'La valise est lourde (' + Math.round(r.taille / 1048576) + ' Mo) : le transport prendra un moment.');
      }, [['Très bien', 'or', (k) => k.fermer()]]);
      else dire('La valise n’est pas partie.');
    } catch (e) { erreur(e); }
  }
  UI.emporter = emporter;

  function accueillir() {
    const i = el('input', '', document.body); i.type = 'file'; i.accept = '.json,application/json'; i.style.display = 'none';
    i.addEventListener('change', async () => {
      const f = i.files && i.files[0]; i.remove(); if (!f) return;
      dire('Un visiteur arrive…');
      try { const r = await PF.accueillir(f); son('sonnette', 0.4); if (registre) registre.relancer(); dire(r.nom + ' a maintenant sa page dans le registre.'); } catch (e) { erreur(e); }
    });
    i.click();
  }
  UI.accueillir = accueillir;

  /* =================================================================== l'atelier du portrait */
  const ONGLETS = [['tete', 'Tête'], ['coiffe', 'Coiffe'], ['lunettes', 'Visage'], ['habit', 'Habit'], ['cadre', 'Cadre'], ['fond', 'Fond']];
  const SURNOMS = ['Plume', 'Boulon', 'Noisette', 'Comète', 'Bigoudi', 'Pixel', 'Galipette', 'Réglisse', 'Luciole', 'Pirouette', 'Cornichon', 'Nébuleuse', 'Bricole', 'Mirabelle'];
  /* profil : null pour une nouvelle page ; sinon on retouche (ou on signe) celle-là */
  function signer(profil, apres) {
    const nouveau = !profil, premiere = profil && !profil.signe;
    let av = A.normaliser(profil && profil.avatar ? profil.avatar : A.hasard()), onglet = 'tete', occupe = false;
    const q = ecran({ nom: 'atelier', opaque: true, fini: () => window.removeEventListener('resize', disposer) });
    const decor = el('img', 'pf-at-decor', q.el); decor.alt = ''; decor.draggable = false; decor.src = ICI + 'images/' + 'fond-atelier.webp';
    el('div', 'pf-at-ombre', q.el);
    const gauche = el('div', 'pf-at-g', q.el), droite = el('div', 'pf-at-d', q.el);
    const chevalet = el('div', 'pf-chevalet', gauche);
    const ligne = el('div', 'pf-at-nom', gauche);
    const champ = el('input', 'pf-champ pf-plume', ligne); champ.type = 'text'; champ.maxLength = 16; champ.autocomplete = 'off'; champ.spellcheck = false;
    champ.placeholder = 'Ton surnom'; champ.setAttribute('aria-label', 'Ton surnom'); champ.value = profil && profil.signe ? profil.nom : '';
    champ.autocapitalize = 'words'; auDessusDuClavier(champ, q.el);
    const de = bouton('pf-rond pf-de', ligne, '', () => { const c = av.cadre; av = A.hasard(); if (Math.random() < 0.5) av.cadre = c; son('tintement', 0.25); de.classList.remove('roule'); void de.offsetWidth; de.classList.add('roule'); grand(); tuiles(); }, 'Au hasard');
    de.innerHTML = '<svg viewBox="0 0 32 32"><rect x="4" y="4" width="24" height="24" rx="6" fill="#f6ead0" stroke="#5a3a10" stroke-width="2"/><g fill="#5a1c2a"><circle cx="11" cy="11" r="2.6"/><circle cx="21" cy="11" r="2.6"/><circle cx="16" cy="16" r="2.6"/><circle cx="11" cy="21" r="2.6"/><circle cx="21" cy="21" r="2.6"/></g></svg>';

    const onglets = el('div', 'pf-onglets', droite);
    const feuille = el('div', 'pf-at-feuille', droite);
    const choix = el('div', 'pf-tuiles', feuille);
    const couleurs = el('div', 'pf-teintes', feuille);
    const pied = el('div', 'pf-at-pied', droite);
    bouton('pf-btn', pied, 'Annuler', () => q.fermer());
    const ok = bouton('pf-btn or', pied, nouveau || premiere ? 'Signer le registre' : 'Garder ce portrait', async () => {
      if (occupe) return;
      let nom = champ.value.trim();
      if (!nom && nouveau) { champ.value = SURNOMS[(Math.random() * SURNOMS.length) | 0]; champ.classList.add('faux'); setTimeout(() => champ.classList.remove('faux'), 500); dire('Voici un surnom au hasard. Change-le si tu veux, puis signe.'); return; }
      occupe = true; ok.disabled = true;
      try {
        son('plume', 0.4);
        if (nouveau) { const id = await PF.creer(nom, av); q.fermer(); const p = PF.liste().find((x) => x.id === id); if (apres) apres(p); else entrer(p); }
        else { await PF.modifier(profil.id, { nom: nom || undefined, avatar: av }); q.fermer(); majMedaillon(); if (registre) registre.relancer(); if (apres) apres(); }
      } catch (e) { erreur(e); occupe = false; ok.disabled = false; }
    });

    let cadre = null;
    /* le décor couvre l'écran ; le chevalet (au milieu de sa moitié gauche) vient sous le portrait, qui repose sur sa tablette */
    function installer() {
      const vw = innerWidth, vh = innerHeight, k = Math.max(vw / 1536, vh / 1024);
      const tablette = Math.min(vh - (vh < 500 ? 86 : 108), 665 * k), cx = gauche.offsetLeft + gauche.offsetWidth / 2;
      decor.style.width = 1536 * k + 'px'; decor.style.height = 1024 * k + 'px';
      decor.style.left = Math.min(0, cx - 465 * k) + 'px'; decor.style.top = tablette - 665 * k + 'px';
      chevalet.style.height = tablette - chevalet.offsetTop + 4 + 'px';
    }
    function grand() {
      installer();
      const K = A.CADRES[av.cadre], hMax = chevalet.clientHeight || 240, lMax = chevalet.clientWidth || 220;
      const h = Math.min(hMax - 12, lMax * 0.94 * K.h / K.l);
      const nv = portrait(document.createDocumentFragment(), av, h, 'pf-grand-portrait');
      const jeton = (chevalet.jeton = {});
      const poser = () => { if (chevalet.jeton !== jeton) return; if (cadre) cadre.remove(); chevalet.appendChild(nv); cadre = nv; };
      if (cadre) nv.pret.then(poser); else poser();
    }
    function tuiles() {
      choix.textContent = ''; couleurs.textContent = '';
      const cote = innerHeight < 500 ? 76 : Math.min(128, Math.max(92, droite.clientWidth / 7)), dpr = Math.min(2, window.devicePixelRatio || 1);
      choix.style.gridTemplateColumns = `repeat(auto-fill, minmax(${cote}px, 1fr))`;
      A.PIECES[onglet].forEach((id) => {
        const t = bouton('pf-tuile' + (av[onglet] === id ? ' choisie' : ''), choix, '', () => {
          av[onglet] = id; son('tic', 0.25); grand();
          for (const x of choix.children) x.classList.toggle('choisie', x === t);
          nuancier();
        }, id ? A.NOMS[id] : 'Rien');
        if (!id) { el('span', 'pf-rien', t, 'Rien'); return; }
        if (onglet === 'cadre') { const i = el('img', '', t); i.src = A.cadreSrc(id); i.alt = ''; return; }
        const c = el('canvas', '', t); c.width = c.height = Math.round(cote * dpr);
        if (onglet === 'fond') A.vignetteFond(c, id, av.teintes.fond);
        else A.vignette(c, onglet, id, av.teintes[onglet] || 0);
      });
      nuancier();
    }
    // les teintes : la pièce elle-même, dans sa couleur (le fond, pareil)
    function nuancier() {
      couleurs.textContent = '';
      if (A.TEINTES[onglet] && (onglet === 'fond' || av[onglet])) A.TEINTES[onglet].forEach((coul, i) => {
        const b = bouton('pf-teinte' + ((av.teintes[onglet] || 0) === i ? ' choisie' : ''), couleurs, '', () => { av.teintes[onglet] = i; son('tic', 0.25); grand(); const y = choix.scrollTop; tuiles(); choix.scrollTop = y; }, i ? 'Teinte ' + (i + 1) : 'Couleur d’origine');
        const r = el('span', '', b);
        const c = el('canvas', '', r); c.width = c.height = 72;
        if (onglet === 'fond') A.vignetteFond(c, av.fond, i); else A.vignette(c, onglet, av[onglet], i);
      });
      couleurs.hidden = !couleurs.firstChild;
    }
    function changer(k) { onglet = k; for (const b of onglets.children) { b.classList.toggle('choisi', b.dataset.k === k); b.setAttribute('aria-selected', b.dataset.k === k); } choix.scrollTop = 0; tuiles(); }
    for (const [k, nom] of ONGLETS) { const b = bouton('pf-onglet', onglets, nom, () => { son('froisse', 0.2); changer(k); }); b.dataset.k = k; }
    function disposer() { if (document.activeElement === champ) return; grand(); tuiles(); } // le clavier qui s'ouvre ne redessine rien
    window.addEventListener('resize', disposer);
    changer('tete'); grand();
    return q;
  }
  UI.signer = signer;

  /* =================================================================== dans la boutique */
  let medaillon = null, dernier = '';
  function majMedaillon() {
    if (!medaillon) return;
    const p = PF.courant(); if (!p) return;
    const cle = JSON.stringify(p.avatar); if (cle === dernier) return; dernier = cle;
    const c = medaillon.querySelector('canvas');
    A.peindre(c, p.avatar);
  }
  /* sur le comptoir : le registre ouvert sur son lutrin, posé à la place du livre fermé ; la sonnette et la boîte à clés,
     redécoupées dans la plaque peinte, restent devant lui */
  const DEVANT = [
    [[444, 603], [449, 595], [457, 592], [465, 595], [471, 603], [472, 617], [468, 626], [468, 652], [500, 665], [526, 694], [541, 736], [546, 782], [559, 802], [561, 838], [544, 876], [504, 899], [457, 905], [404, 897], [364, 868], [352, 834], [356, 797], [371, 779], [376, 736], [393, 692], [420, 661], [446, 651], [444, 624], [437, 617]],
    [[616, 772], [798, 604], [846, 577], [1000, 690], [1000, 1000], [616, 1000]],
  ];
  function poserLutrin(lieu) {
    if (!lieu || lieu.id !== 'grande-salle/gs-comptoir') return;
    const monde = document.querySelector('#monde'), fond = (lieu.calques || []).find((c) => c.fond);
    if (!monde || !fond || monde.querySelector('.pf-lutrin')) return;
    const L = lieu.largeur, H = lieu.hauteur;
    const poser = (classe, src, x, y, l, h, style) => { const i = el('img', classe, monde); i.alt = ''; i.draggable = false; i.src = src; i.style.cssText = `position:absolute;left:${x * L}px;top:${y * H}px;width:${l * L}px;height:${h * H}px;pointer-events:none;${style || ''}`; return i; };
    poser('pf-lutrin', ICI + 'images/' + 'registre.webp', 0.421, 0.315, 0.385, 0.385 * L / H * 996 / 1381,
      `filter:brightness(.84) sepia(.22) saturate(1.12) drop-shadow(${L * 0.008}px ${H * 0.017}px ${L * 0.01}px rgba(20,8,0,.7))`);
    for (const P of DEVANT) poser('pf-lutrin-devant', fond.src, 0, 0, 1, 1, 'clip-path:polygon(' + P.map((q) => q[0] / 10 + '% ' + q[1] / 10 + '%').join(',') + ')');
  }
  async function brancher() {
    if (!PF.pret || !document.querySelector('#interface')) return;
    await PF.pret;
    // la boutique finit de se monter (bt-demarrage attend aussi le noyau)
    for (let i = 0; i < 200 && !(BT.vue && BT.vue.donnees && BT.interface && BT.interface.son); i++) await BT.attendre(50);
    if (!BT.vue.donnees || !BT.interface.son) return;
    medaillon = bouton('bouton b-profil', document.querySelector('#interface'), '', () => { if (BT.vue.occupe || BT.modules.courant || BT.modules.present || BT.bloque()) return; UI.profil(); }, 'Mon portrait');
    const c = el('canvas', '', medaillon); c.width = c.height = 112;
    majMedaillon();
    if (PF.surChange) PF.surChange(majMedaillon);
    const bloque = BT.bloque;
    BT.bloque = () => pile.length > 0 || (bloque ? bloque() : bloqueAvant());
    // le livre du comptoir
    if (BT.ecouteursLieu) BT.ecouteursLieu.push(poserLutrin);
    poserLutrin(BT.vue.lieu);
    if (BT.essais) {
      const avant = BT.essais.surPoint;
      BT.essais.surPoint = (pt) => { if (pt.id !== 'registre') return avant(pt); setTimeout(() => ouvrirRegistre({ pt }), 260); return true; };
    }
    // à l'ouverture, plusieurs visiteurs : « qui entre ? »
    let deja = false, serie = false;
    try { deja = !!sessionStorage.getItem('voyages.profils.entre'); serie = localStorage.getItem('voyages-journal:essais') !== null; } catch (e) { /* */ }
    if (!deja && !serie && !/[?&]calage/.test(location.search) && PF.liste().length > 1) ouvrirRegistre({ deLancement: true });
  }
  if (document.readyState === 'complete') brancher(); else window.addEventListener('DOMContentLoaded', () => setTimeout(brancher, 0));
})();
