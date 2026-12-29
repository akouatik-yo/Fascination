/* Le Temps des rouages · les menus communs (../menu) et la manette de l'établi (../manette). Les machines gardent leurs boutons,
   cachés : ici on les range et on les actionne. Tableau « ancien → nouveau » : NOTES.md. */
'use strict';
(function () {
  const RO = globalThis.RO, MENU = globalThis.MENU;
  if (!RO || !MENU || typeof document === 'undefined') return;
  const d = document, Y = RO.voyage, racine = d.documentElement;
  const style = d.createElement('style');
  style.textContent = '#ro-coin,#ro-ui nav,#ro-panneau,#ro-g,#ro-d,#ro-sous,#ro-ui [id^=ro-petits-]>div,.et-haut{display:none!important}'
    + '.et-tiroir{left:max(62px,var(--mn-gauche,0px))!important;bottom:var(--mn-bas,0px)!important}.et-sel{margin-bottom:var(--mn-bas,0px);left:0!important;right:0!important;transform:none!important;justify-content:center;pointer-events:none}.et-sel>*{pointer-events:auto}'
    + '#ro-fiche{bottom:max(64px,var(--mn-bas,0px))!important}';
  d.head.appendChild(style);

  const ic = MENU.icone;
  ic('ro-roue', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3');
  ic('ro-force', 'M4 12h14M13 6l6 6-6 6');
  ic('ro-eclate', 'M12 3v5M12 16v5M3 12h5M16 12h5M9 9h6v6H9z');
  ic('ro-temps', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>');
  ic('ro-panne', 'M14 6a4 4 0 0 0-5 5l-6 6 3 3 6-6a4 4 0 0 0 5-5l-3 3-3-1-1-3z');

  const atel = () => (RO.vue === 'etabli' ? RO.etabli.bac : RO.vue === 'reparer' ? RO.reparer.atelier : null);
  const texte = (e) => (e.textContent || '').trim();
  const haut = () => [...d.querySelectorAll('.et-haut button')];
  const appuyer = (nom) => { const b = haut().find((e) => texte(e) === nom); if (b) b.click(); };
  const dessinDe = (n) => (/éclat/i.test(n) ? 'ro-eclate' : /remettre|zéro|recommencer/i.test(n) ? 'recommencer' : /annuler/i.test(n) ? 'annuler' : /ralenti|retard/i.test(n) ? 'vitesse' : /réparer/i.test(n) ? 'ro-panne'
    : /dessin|limer/i.test(n) ? 'plume' : /aube|aujourd|éclipse/i.test(n) ? 'soleil' : /arrêter/i.test(n) ? 'pause' : /goupilles|cadenas|gorges|coffre/i.test(n) ? 'outils' : 'ro-roue');

  /* les boutons et curseurs des petites machines */
  const bruts = () => [...d.querySelectorAll('#ro-petits-' + RO.vue + ' > div button, #ro-petits-' + RO.vue + ' > div input[type=range], #ro-sous button, #ro-sous input[type=range]')]
    .filter((e) => !e.classList.contains('ro-tiroir') && !(RO.vue === 'automate' && texte(e) === 'Déranger'));
  const nomDe = (e) => (e.tagName === 'INPUT' ? e.getAttribute('aria-label') || (e.parentNode.querySelector('span') && texte(e.parentNode.querySelector('span'))) || 'Réglage' : texte(e));
  const enRetrait = (e) => !!(e.closest('.ro-cache') || (e.closest('.ro-rang') && e.closest('.ro-rang') !== d.querySelector('#ro-sous .ro-rang')));
  function element(e) {
    const nom = nomDe(e), vrai = () => bruts().find((x) => nomDe(x) === nom), id = 'm-' + nom.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (e.tagName === 'INPUT') return { id, nom, icone: 'vitesse', type: 'curseur', min: +e.min, max: +e.max, pas: +e.step || 1, lire: () => +((vrai() || e).value), ecrire: (v) => { const r = vrai(); if (r) { r.value = v; r.dispatchEvent(new Event('input')); } } };
    return { id, nom, icone: dessinDe(nom), type: 'action', faire: () => { const b = vrai(); if (b) b.click(); setTimeout(() => N.rafraichir(), 60); }, actif: () => !!(vrai() && vrai().classList.contains('ici')) };
  }

  const horloge = () => [
    { id: 'force', nom: () => (Y.mode === 'force' ? 'Revenir' : 'Suivre la force'), icone: 'ro-force', type: 'action', actif: () => Y.mode === 'force', faire: () => RO.coquille.fondre(() => { RO.coquille.ouvrirPanneau(null); Y.suivre(); }) },
    { id: 'eclater', nom: 'Éclater', icone: 'ro-eclate', type: 'curseur', min: 0, max: 1000, pas: 1, lire: () => Math.round((Y.eclateVers || 0) * 1000), ecrire: (v) => Y.eclater(v) },
    { id: 'le-temps', nom: 'Le temps', icone: 'ro-temps', type: 'curseur', min: -1000, max: 1000, pas: 1, lire: () => Math.round((Y.s || 0) * 1000), ecrire: (v) => Y.vitesse(Math.abs(v) < 50 ? 0 : v / 1000) },
    { id: 'maintenant', nom: 'Maintenant', icone: 'reprendre', type: 'action', faire: () => { Y.maintenant(); RO.coquille.dire('L’heure qu’il est.', 2); } },
    { id: 'remettre', nom: 'Tout remettre', icone: 'recommencer', type: 'action', visible: () => !!Y.modifie, faire: () => RO.coquille.fondre(() => Y.remettre()) }];

  function bas() {
    const v = RO.vue; if (!v || v === 'attente') return [];
    if (v === 'horloge') return horloge();
    if (v === 'etabli') return [{ id: 'annuler', nom: 'Annuler', icone: 'annuler', type: 'action', faire: () => atel().annuler() },
      { id: 'vider', nom: 'Tout vider', icone: 'corbeille', type: 'action', faire: () => appuyer('Tout vider') }];
    if (v === 'reparer') return [{ id: 'annuler', nom: 'Annuler', icone: 'annuler', type: 'action', faire: () => appuyer('Annuler') },
      { id: 'recommencer', nom: 'Recommencer', icone: 'recommencer', type: 'action', faire: () => appuyer('Recommencer') },
      { id: 'la-panne', nom: 'La panne', icone: 'aide', type: 'action', faire: () => appuyer('?') },
      { id: 'panne-suivante', nom: 'Suivant', icone: 'suivant', type: 'action', visible: () => haut().some((b) => texte(b) === 'Suivant ›'), faire: () => appuyer('Suivant ›') }];
    const l = bruts(); let devant = l.filter((e) => !enRetrait(e)), reste = l.filter(enRetrait);
    if (devant.length > 8) { reste = devant.slice(7).concat(reste); devant = devant.slice(0, 7); }
    const out = devant.map(element);
    if (reste.length) out.push({ id: 'deranger', nom: 'Déranger', icone: 'plus', type: 'groupe', elements: reste.map(element) });
    return out;
  }

  /* la colonne de gauche */
  function feuille(titre, liste) {
    const c = d.createElement('div');
    N.feuille({ titre, contenu: c, cote: 'gauche' });
    N.lister(liste, c);
  }
  const aller = (id) => { N.fermerFeuille(); if (RO.vue !== id && RO.aller) { if (RO.vue === 'attente' || !RO.vue) return setTimeout(() => aller(id), 300); RO.aller(id); } };
  const gauche = () => [
    { id: 'exemples', nom: 'Exemples', icone: 'fiches', type: 'action', visible: () => RO.vue === 'etabli', faire: () => feuille('Des montages tout faits', RO.etabli.calcul.EXEMPLES.map((x, i) => ({ id: 'exemple-' + i, nom: x.nom, icone: 'ro-roue', type: 'action', faire: () => { atel().charger(x.f()); N.fermerFeuille(); atel().dire(x.nom); } }))) },
    { id: 'pannes', nom: 'Les pannes', icone: 'fiches', type: 'action', visible: () => RO.vue === 'reparer', faire: () => { const f = (JSON.parse(localStorage.getItem('ro-reparer') || 'null') || {}).faits || {}; feuille('Les pannes', RO.reparer.PANNES.map((p, i) => ({ id: 'panne-' + (i + 1), nom: (i + 1) + '. ' + (p.nom || 'Panne') + (f[i] ? ' ✓' : ''), icone: 'ro-panne', type: 'action', faire: () => { N.fermerFeuille(); RO.reparer.ouvrir(i); } }))); } },
    { id: 'etabli', nom: 'L’établi', icone: 'atelier', type: 'action', visible: () => RO.vue !== 'etabli', faire: () => aller('etabli') },
    { id: 'reparer', nom: 'Réparer', icone: 'ro-panne', type: 'action', visible: () => RO.vue !== 'reparer', faire: () => aller('reparer') }];

  const lire = (k) => { try { return localStorage.getItem('ro-etabli-' + k); } catch (e) { return null; } };
  const sauver = {
    liste: () => [1, 2, 3].filter(lire).map((k) => ({ id: String(k), nom: 'Montage ' + k, date: 0 })),
    enregistrer() {
      if (RO.vue !== 'etabli') return N.toast('Les montages se gardent à l’établi.');
      const k = [1, 2, 3].find((i) => !lire(i)) || 3; try { localStorage.setItem('ro-etabli-' + k, JSON.stringify(atel().et)); N.toast('Gardé en ' + k + '.'); if (MENU.reussir) MENU.reussir('etabli'); } catch (e) { N.toast('Impossible de garder ici.'); }
    },
    ouvrir(k) { N.fermerFeuille(); const poser = (n) => { if (RO.vue === 'etabli') atel().charger(JSON.parse(lire(k))); else if (n < 30) setTimeout(() => poser(n + 1), 300); }; aller('etabli'); poser(0); },
    supprimer(k) { localStorage.removeItem('ro-etabli-' + k); }
  };

  const voisine = (s) => { const l = RO.galerie(); if (l.length) aller(l[(l.indexOf(RO.vue) + s + l.length) % l.length]); };
  const hz = () => RO.vue === 'horloge' && Y && Y.m;
  let avant = 1;
  const N = MENU.creer({
    module: 'rouages', nom: 'Le Temps des rouages', icone: 'ro-roue',
    peau: { matiere: 'laiton', accent: '#e8c070', fond: '#1c160d', trait: '#f0dcae' },
    vue: {
      zoom: { faire: (f) => { if (atel()) atel().voir(1 / f, 0, 0); else if (hz()) Y.but.d = Math.max(450, Math.min(Y.d0() * 1.5, Y.but.d / f)); }, visible: () => !!(atel() || hz()) },
      recentrer: { faire: () => atel().manette.cadrer(), visible: () => !!atel() },
      photo: () => { const s = RO.toile; try { const o = RO.vues[RO.vue]; if (o && o.rendre) o.rendre(); } catch (e) { /* l'image en cours */ } const c = d.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); return c; }
    },
    son: { muet: { lire: () => !(RO.sons && RO.sons.actif()), ecrire: (v) => { if (RO.sons && RO.sons.actif() === !!v) RO.sons.basculer(); } } },
    temps: {
      pause: { lire: () => !!hz() && Y.m.vitesse === 0, ecrire: (v) => { if (!hz()) return; if (v) { avant = Y.m.vitesse || 1; Y.m.vitesse = 0; } else if (!Y.m.vitesse) Y.m.vitesse = avant; }, visible: () => !!hz() },
      heure: () => (hz() ? new Date(Y.m.temps() * 1000).toISOString().slice(11, 16) : ''),
      precedent: { faire: () => voisine(-1), nom: 'Machine précédente' }, suivant: { faire: () => voisine(1), nom: 'Machine suivante' }
    },
    reglages: [{ id: 'revoir', nom: 'Revoir l’ouverture', icone: 'recommencer', type: 'action', actif: () => false, visible: () => RO.vue === 'horloge', faire: () => { N.fermerFeuille(); d.getElementById('ro-revoir').click(); } }],
    sauver, gauche, bas,
    scene: () => (RO.vue === 'attente' ? undefined : RO.vue),
    aller
  });

  /* les barres se rebâtissent à chaque machine : on relit quand elles changent ; les serrures ouvertes sont des réussites */
  let vu = '';
  setInterval(() => {
    const s = RO.vue + '|' + bruts().map(nomDe).join() + '|' + haut().length;
    if (s !== vu) { vu = s; N.rafraichir(); }
    if (RO.vue === 'serrures' && RO.serrures && RO.serrures.etat && RO.serrures.etat.ouverte && MENU.reussir) MENU.reussir('serrures');
  }, 700);

  /* la manette de l'établi et de l'atelier de réparation */
  const MT = globalThis.MANETTE;
  if (MT && MT.atelier) for (const [id, nom] of [['etabli', 'L’établi'], ['reparer', 'L’atelier de réparation']]) {
    const m = () => (RO.vue === id && atel() ? atel().manette : null), a = { id: 'rouages-' + id, nom, actif: () => !!m() && !d.querySelector('.et-dessin'), axes: { gd: true, hb: true, rot: 'z', taille: [8, 96] }, pas: { move: 4, fin: 1, rot: 15, taille: 1 }, vitesse: 90, eviter: ['.et-tiroir', '.et-sel'] };
    for (const k of ['choisie', 'bouger', 'projeter', 'valider', 'annuler', 'jeter', 'voisine', 'voisins', 'cadrer']) a[k] = (...x) => m()[k](...x);
    if (id === 'etabli') a.copier = () => m().copier();
    MT.atelier(a);
  }
})();
