/* L'Aquarium des lois minuscules · le carnet des univers.
   Une fiche garde l'état complet, la loi, le cadrage et la matière (instance.etat()) ; un toucher remet l'expérience en marche.
   Les départs préparés ont des vignettes cuites d'avance (images/, par vignettes.mjs) ; seules les découvertes de la
   personne sont photographiées en direct.
   Stockage : brique coffre (export et import compris). */
(function (LO) {
  'use strict';
  const N = LO.noyau, el = N.el, esc = N.esc;
  const CLASSES = { menagerie: 'creatures', jardin: 'motifs', damier: 'circuits', destins: 'bifurcations' };
  const NOMS_CLASSES = { tout: 'Tout', creatures: 'Créatures', motifs: 'Motifs', bifurcations: 'Bifurcations', circuits: 'Circuits' };
  const NOMS_BANCS = { menagerie: 'Ménagerie', jardin: 'Jardin', damier: 'Damier', destins: 'Deux destins' };
  /* les départs mis en avant : [banc, préréglage, vignette] ; les chemins sont écrits en entier : l'assembleur les inclut */
  const DEPARTS = [
    ['menagerie', 'raie', 'images/menagerie-raie.webp'], ['menagerie', 'cuve', 'images/menagerie-cuve.webp'], ['menagerie', 'rencontre', 'images/menagerie-rencontre.webp'],
    ['menagerie', 'orbium', 'images/menagerie-orbium.webp'], ['menagerie', 'anneau', 'images/menagerie-anneau.webp'], ['menagerie', 'roue', 'images/menagerie-roue.webp'],
    ['destins', 'papillon', 'images/destins-papillon.webp'], ['destins', 'guerit', 'images/destins-guerit.webp'], ['destins', 'raie', 'images/destins-raie.webp'],
    ['jardin', 'archipels', 'images/jardin-archipels.webp'], ['jardin', 'constellation', 'images/jardin-constellation.webp'], ['jardin', 'ballet', 'images/jardin-ballet.webp'],
    ['jardin', 'migration', 'images/jardin-migration.webp'], ['jardin', 'cathedrale', 'images/jardin-cathedrale.webp'], ['jardin', 'flottes', 'images/jardin-flottes.webp'],
    ['jardin', 'canon', 'images/jardin-canon.webp'], ['jardin', 'porte-non', 'images/jardin-porte-non.webp'],
    ['damier', 'ville', 'images/damier-ville.webp'], ['damier', 'add', 'images/damier-add.webp'], ['damier', 'carrousel', 'images/damier-carrousel.webp'], ['damier', 'xou', 'images/damier-xou.webp']
  ];
  let coffre = null, filtre = 'tout';
  const K = () => coffre || (coffre = window.COFFRE.creer({ cle: 'lois', version: 1 }));

  /* une image 320 × 240 recadrée au centre, en JPEG */
  function fiche(source) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 240;
    const k = Math.max(320 / source.width, 240 / source.height), l = source.width * k, h = source.height * k;
    const g = c.getContext('2d'); g.fillStyle = '#02050a'; g.fillRect(0, 0, 320, 240); g.drawImage(source, (320 - l) / 2, (240 - h) / 2, l, h);
    return c.toDataURL('image/jpeg', 0.84);
  }

  function lancerDepart(app, b, p) {
    app.E.fermerFeuille();
    app.aller(b, (v) => {
      v.dessin = false; v.inst.appliquer(p); v.inst.pause(false);
      if (v.histo) v.histo.vider();
      app.majBarre(); app.E.reveiller();
    });
  }
  async function garder(app) {
    const inst = app.instance(), banc = app.banc(), m = inst.moteur;
    if (!m) { app.toast('Rien à garder ici.'); return; }
    const etat = inst.etat();
    let loi = '';
    try { const l = m.loi(); loi = l.regle || (l.type === 'lenia' ? 'μ ' + N.nombre(l.mu, 0.001) + ' · σ ' + N.nombre(l.sigma, 0.0001) : 'WireWorld'); } catch (e) { /* */ }
    let vignette = null;
    try { vignette = fiche(await inst.photo(360)); } catch (e) { console.warn(e); }
    const d = new Date(), nom = NOMS_BANCS[banc] + ' · ' + d.getHours() + ' h ' + String(d.getMinutes()).padStart(2, '0');
    await K().sauver(null, { banc, etat, classe: CLASSES[banc], loi, generation: m.generation }, { nom, vignette });
    app.toast('Découverte gardée dans le carnet.');
  }
  /* un greffon : la forme la plus proche du milieu, avec sa marge et sa loi, valeurs exactes (le banc la prélève) */
  async function greffer(app) {
    const inst = app.instance();
    if (!inst.prelever || !inst.etres) return;
    const centre = inst.sonder(window.innerWidth / 2, window.innerHeight / 2), m = inst.moteur, tore = (d, n) => ((d % n) + n + n / 2) % n - n / 2;
    const etres = inst.etres().slice().sort((a, b) => Math.hypot(tore(a.x - centre.x, m.l), tore(a.y - centre.y, m.h)) - Math.hypot(tore(b.x - centre.x, m.l), tore(b.y - centre.y, m.h)));
    const g = etres.length ? inst.prelever(etres[0].x, etres[0].y, etres[0].rayon * 1.9) : null;
    if (!g) { app.toast('Aucune forme à recueillir ici.'); return; }
    let vignette = null;
    try { vignette = fiche(await inst.photo(360)); } catch (e) { console.warn(e); }
    const nom = 'Greffon · ' + g.couches.map((c) => c.nom).join(', ');
    await K().sauver(null, { banc: 'menagerie', greffon: g, classe: 'creatures', loi: 'greffon de ' + g.cote + ' cellules', generation: g.generation }, { nom, vignette });
    app.toast('Greffon gardé : la forme et sa loi, valeur par valeur.');
  }
  function reprendre(app, d) {
    app.E.fermerFeuille();
    app.aller(d.banc, (v) => {
      try {
        v.dessin = false;
        if (d.greffon) { app.majBarre(); v.inst.ouvrirGreffon(d.greffon); return; }
        v.inst.restaurer(d.etat); v.inst.pause(false);
        if (v.histo) v.histo.vider();
        app.majBarre(); app.E.reveiller();
      } catch (e) { console.warn(e); app.toast('Cette fiche ne peut pas être rouverte.', 4000); }
    });
  }

  function ouvrir(app) {
    const boite = el('div', 'lo-carnet');
    const bouton = (ou, texte, cls, fn) => { const b = el('button', 'lo-puce ' + (cls || ''), texte, { type: 'button' }); b.addEventListener('click', fn); ou.appendChild(b); return b; };

    const haut = el('div', 'lo-choix');
    bouton(haut, 'Garder cette découverte', 'lo-fort', async () => { await garder(app); liste(); });
    if (app.instance().prelever) bouton(haut, 'Garder la forme (greffon)', '', async () => { await greffer(app); liste(); });
    boite.appendChild(haut);

    if (LO.spectacle) {
      const s = el('button', 'lo-nuit', '<b>Le grand aquarium de nuit</b><small>' + esc(LO.spectacle.resume()) + '</small>', { type: 'button' });
      s.addEventListener('click', () => { app.E.fermerFeuille(); LO.spectacle.lancer(app); });
      boite.appendChild(s);
    }

    boite.appendChild(el('h3', '', 'Départs préparés'));
    const prets = el('div', 'lo-departs');
    for (const [b, p, image] of DEPARTS) {
      const def = app.def(b);
      if (!def || def.bouchon) continue;
      const nom = NOMS_PRETS[b + '/' + p];
      if (!nom) continue;
      const c = el('button', 'lo-depart', '', { type: 'button' });
      c.appendChild(el('img', '', null, { alt: '', src: image }));
      c.appendChild(el('span', '', '<b>' + esc(nom) + '</b><small>' + esc(NOMS_BANCS[b]) + '</small>'));
      c.addEventListener('click', () => lancerDepart(app, b, p));
      prets.appendChild(c);
    }
    boite.appendChild(prets);

    boite.appendChild(el('h3', '', 'Mes découvertes'));
    const filtres = el('div', 'lo-choix'), fiches = el('div', 'lo-fiches'), bas = el('div', 'lo-choix');
    boite.append(filtres, fiches, bas);
    for (const id in NOMS_CLASSES) bouton(filtres, NOMS_CLASSES[id], '', () => { filtre = id; liste(); }).dataset.classe = id;
    bouton(bas, 'Tout exporter', '', async () => { try { await K().exporter(); } catch (e) { app.toast('Export impossible.'); } });
    bouton(bas, 'Importer', '', () => {
      const i = el('input', '', null, { type: 'file', accept: '.json,application/json' });
      i.addEventListener('change', async () => {
        const f = i.files && i.files[0];
        if (!f) return;
        if (f.size > 40e6) { app.toast('Fichier trop gros (40 Mo au plus).'); return; }
        try { const n = (await K().importer(f)).length; app.toast(n + ' fiche' + (n > 1 ? 's' : '') + ' importée' + (n > 1 ? 's' : '') + '.'); liste(); }
        catch (e) { app.toast(e.message, 4000); }
      });
      i.click();
    });

    async function liste() {
      [...filtres.children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.classe === filtre)));
      const toutes = await K().liste();
      const pleines = (await Promise.all(toutes.map((r) => K().lire(r.id)))).filter(Boolean);
      const vues = pleines.filter((f) => f.donnees && (filtre === 'tout' || f.donnees.classe === filtre));
      fiches.innerHTML = '';
      if (!vues.length) fiches.appendChild(el('p', 'e-note', pleines.length ? 'Rien dans ce classement.' : 'Rien de gardé pour l’instant. Quand un monde te plaît, garde-le ici.'));
      for (const f of vues) {
        const d = f.donnees, c = el('article', 'lo-fiche');
        const voir = el('button', 'lo-fiche-voir', (f.vignette ? '<img alt="" src="' + esc(f.vignette) + '">' : '<span></span>') + '<span><b>' + esc(f.nom) + '</b><small>' + esc([NOMS_BANCS[d.banc], d.loi, d.greffon ? '' : 'gén. ' + d.generation].filter(Boolean).join(' · ')) + '</small></span>', { type: 'button', 'aria-label': 'Reprendre ' + f.nom });
        voir.addEventListener('click', () => reprendre(app, d));
        c.appendChild(voir);
        const actions = el('div', 'lo-choix');
        if (d.banc !== 'destins' && !d.greffon) bouton(actions, 'Comparer', '', () => { app.E.fermerFeuille(); app.copier(d.etat); });
        bouton(actions, 'Renommer', '', () => {
          const champ = el('input', 'lo-nom', null, { type: 'text', maxlength: 60, 'aria-label': 'Nouveau nom' }); champ.value = f.nom;
          const ok = el('button', 'lo-puce lo-fort', 'Valider', { type: 'button' });
          const valider = async () => { if (champ.value.trim()) await K().renommer(f.id, champ.value.trim()); liste(); };
          ok.addEventListener('click', valider); champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') valider(); });
          actions.innerHTML = ''; actions.append(champ, ok); champ.focus();
        });
        bouton(actions, 'Dupliquer', '', async () => { await K().sauver(null, d, { nom: f.nom + ' (copie)', vignette: f.vignette }); liste(); });
        const eff = bouton(actions, 'Effacer', '', async () => {
          if (eff.dataset.sur) { await K().supprimer(f.id); liste(); }
          else { eff.dataset.sur = '1'; eff.textContent = 'Effacer : sûr ?'; setTimeout(() => { eff.dataset.sur = ''; eff.textContent = 'Effacer'; }, 3000); }
        });
        c.appendChild(actions);
        fiches.appendChild(c);
      }
    }
    app.E.feuille('Le carnet des univers', boite);
    liste();
  }

  const NOMS_PRETS = {
    'menagerie/raie': 'La raie', 'menagerie/cuve': 'La cuve vivante', 'menagerie/rencontre': 'Les rencontres', 'menagerie/orbium': 'L’orbium', 'menagerie/anneau': 'L’anneau qui respire', 'menagerie/roue': 'La roue',
    'destins/papillon': 'Une seule cellule', 'destins/guerit': 'L’écart s’éteint', 'destins/raie': 'Un cheveu de loi',
    'jardin/archipels': 'Les archipels', 'jardin/constellation': 'La constellation', 'jardin/ballet': 'Le ballet des canons', 'jardin/migration': 'La migration',
    'jardin/cathedrale': 'La cathédrale', 'jardin/flottes': 'Les flottes', 'jardin/canon': 'Le canon à planeurs', 'jardin/porte-non': 'La porte NON',
    'damier/ville': 'La ville de cuivre', 'damier/add': 'L’additionneur', 'damier/carrousel': 'Le carrousel', 'damier/xou': 'La porte OU exclusif'
  };

  LO.carnet = { ouvrir, garder, greffer, reprendre, coffre: K, DEPARTS };
})(window.LO);
