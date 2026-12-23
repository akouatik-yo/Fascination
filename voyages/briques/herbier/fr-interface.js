/* L'Herbier de l'infini — fr-interface.js : le voyage démarre seul, l'habillage s'efface, l'exploration et les
   ateliers sont à un doigt. Ne parle au moteur que par le contrat (CONTRAT.md, global FR). */
(function (g) {
  'use strict';
  const H = g.HERB, h = H.h, S = g.SOCLE || {};
  const racine = document.getElementById('hb-interface');
  const toile = document.getElementById('fr-toile');
  let M = null;

  /* ---------- petits éléments ---------- */
  const toastE = h('div', { class: 'toast', role: 'status' });
  let tt = 0;
  function toast(t) { toastE.textContent = t; toastE.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toastE.classList.remove('on'), 2400); }

  const titreF = h('h2', null), contenuF = h('div', { class: 'contenu' });
  const feuilleE = h('section', { class: 'feuille-bas', role: 'dialog' }, h('header', null, titreF, h('button', { 'aria-label': 'Fermer', onclick: () => fermerFeuille() }, '×')), contenuF);
  let surFermeture = null;
  function feuille(titre, corps, fermeture) {
    fermerFeuille();
    titreF.textContent = titre; contenuF.textContent = ''; contenuF.append(corps); contenuF.scrollTop = 0;
    surFermeture = fermeture || null; feuilleE.classList.add('on');
  }
  function fermerFeuille() {
    if (!feuilleE.classList.contains('on')) return false;
    feuilleE.classList.remove('on');
    if (surFermeture) { surFermeture(); surFermeture = null; }
    return true;
  }
  const cartes = (l) => h('div', { class: 'cartes' }, l.map((c) => h('button', { class: c.actif ? 'actif' : null, onclick: c.choisir }, c.titre, c.note ? h('small', null, c.note) : null)));
  function segments(noms, actif, fn) {
    const boite = h('div', { class: 'segments' });
    noms.forEach((n, i) => boite.append(h('button', { class: i === actif ? 'actif' : null, onclick: (e) => { [...boite.children].forEach((b) => b.classList.toggle('actif', b === e.currentTarget)); fn(i); } }, n)));
    return boite;
  }
  const bascule = (nom, val, fn) => { const c = h('input', { type: 'checkbox', onchange: (e) => fn(e.target.checked) }); c.checked = val; return h('label', { class: 'ligne' }, nom, c); };
  const curseur = (nom, val, min, max, fn, pas) => h('label', { class: 'curseur' }, nom, h('input', { type: 'range', min, max, step: pas || (max - min) / 200, value: val, oninput: (e) => fn(parseFloat(e.target.value)) }));
  function barre(outils) {
    return outils.filter(Boolean).map((o) => h('button', { class: o.actif ? 'actif' : null, onclick: (e) => o.faire(e.currentTarget) }, o.nom));
  }

  /* ---------- ateliers ---------- */
  const onglets = h('div', { class: 'onglets' }), scene = h('div', { class: 'scene' }), noteE = h('div', { class: 'note' }), outilsE = h('div', { class: 'barre' });
  const btnRetour = h('button', { class: 'retour', onclick: () => reculer() }, '‹ Voyage');
  const atelierE = h('div', { class: 'atelier', hidden: true }, h('header', null, btnRetour, onglets), scene, noteE, outilsE);
  let courant = null, retourVers = null, reprendreVoyage = false;

  const ctxAtelier = () => ({
    scene, toast, feuille, fermerFeuille, cartes, segments, bascule, curseur,
    note: (t) => { noteE.textContent = t; },
    son: (type, n) => H.son.geste(type, n),
    outils: (l) => { outilsE.textContent = ''; outilsE.append(...barre(l)); },
    confier(spec) {
      const l = H.stock.lire('confies', []).filter((s) => JSON.stringify(s.etat) !== JSON.stringify(spec.etat));
      l.unshift(spec); H.stock.ecrire('confies', l.slice(0, 12));
      const p = H.stock.lire('planche', null) || H.cyano.planche('Mes découvertes');
      if (p.poses.length >= 12) return toast('La feuille est pleine : retire un spécimen');
      const n = p.poses.length;
      p.poses.push(H.cyano.pose(spec, 0.5 + 0.18 * Math.cos(n * 2.4), 0.5 + 0.2 * Math.sin(n * 2.4), 0.5, 0));
      H.stock.ecrire('planche', p);
      toast('Déposé sur la planche bleue'); H.son.geste('papier');
    },
    exporter: (donnee, nom) => S.exporter(donnee, nom),
    ouvrir: (id, etat, retour) => ouvrirAtelier(id, etat, retour)
  });

  function demonter() {
    if (courant && courant.inst.demonter) courant.inst.demonter();
    courant = null; scene.textContent = ''; noteE.textContent = ''; outilsE.textContent = '';
  }
  function ouvrirAtelier(id, etat, retour) {
    if (id === 'julia' || id === 'mandelbrot') {
      if (!M) return toast('Le moteur fractal n’est pas disponible ici');
      fermerAtelier();
      M.explorer();
      const e = etat || {};
      if (id === 'julia') M.julia([e.cr, e.ci]); else M.famille('M');
      retourVers = retour; majHabit();
      return;
    }
    const a = H.ateliers.trouver(id);
    if (!a) return;
    fermerFeuille();
    if (atelierE.hidden) {
      /* le voyage attend pendant qu'on est à l'établi */
      reprendreVoyage = !!(M && M.mode === 'voyage' && !M.voyage.etat.enPause);
      if (M) { if (reprendreVoyage) M.voyage.pause(); M.gestes(false); }
      atelierE.hidden = false;
    }
    demonter();
    retourVers = retour || null;
    btnRetour.textContent = '‹ ' + (retourVers ? 'Revenir à ' + retourVers.nom : M ? 'Retour' : 'Accueil');
    [...onglets.children].forEach((b) => b.classList.toggle('actif', b.dataset.id === id));
    const b = onglets.querySelector('[data-id="' + id + '"]');
    if (b) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    courant = { id, inst: a.monter(ctxAtelier(), etat ? H.copie(etat) : null) };
    H.stock.ecrire('atelier', id);
  }
  function fermerAtelier() {
    if (atelierE.hidden) return false;
    demonter(); atelierE.hidden = true; retourVers = null;
    if (M) { M.gestes(true); if (reprendreVoyage) M.voyage.reprendre(); }
    majHabit();
    return true;
  }
  function reculer() {
    if (retourVers) { const r = retourVers; retourVers = null; ouvrirAtelier(r.id, r.etat); return true; }
    return fermerAtelier();
  }
  for (const a of H.ateliers.tous()) if (!a.cache) onglets.append(h('button', { 'data-id': a.id, onclick: () => ouvrirAtelier(a.id) }, a.nom));

  /* ---------- habillage du voyage et de l'exploration ---------- */
  const chapitreE = h('div', { class: 'chapitre' });
  const barreE = h('div', { class: 'barre' }), fil = h('div', { class: 'fil' });
  const habit = h('div', { class: 'habit' }, h('div', { class: 'tete' }, h('h1', null, 'L’Herbier de l’infini'), chapitreE), barreE, fil);

  function majHabit() {
    barreE.textContent = '';
    if (!M) {
      chapitreE.textContent = 'Le voyage n’est pas disponible sur cet appareil ; les ateliers, oui.' + (H.panne ? ' (' + H.panne + ')' : '');
      barreE.append(...barre([{ nom: 'Ateliers', faire: () => ouvrirAtelier(H.stock.lire('atelier', 'fougere')) }, { nom: 'Aide', faire: aide }]));
      return;
    }
    const son = { nom: 'Son', actif: H.son.actif, faire: (b) => { b.classList.toggle('actif', H.son.basculer()); } };
    const ateliers = { nom: 'Ateliers', faire: () => ouvrirAtelier(H.stock.lire('atelier', 'fougere')) };
    if (M.mode === 'voyage') {
      const pause = M.voyage.etat.enPause;
      barreE.append(...barre([
        { nom: pause ? 'Reprendre' : 'Pause', faire: () => { M.voyage.basculer(); majHabit(); } },
        { nom: 'Explorer', faire: () => { M.explorer(); majHabit(); toast('Un doigt déplace, deux doigts plongent, double toucher approche'); } },
        son, ateliers, { nom: 'Réglages', faire: reglages }, { nom: 'Aide', faire: aide }
      ]));
    } else {
      chapitreE.textContent = 'Exploration libre';
      barreE.append(...barre([
        { nom: 'Voyage', faire: () => { M.voyage.demarrer({ a: M.voyage.etat.t || 0 }); majHabit(); } },
        { nom: 'Surprends-moi', faire: () => M.surprendre() },
        { nom: 'Vue entière', faire: () => M.remonter({ duree: 3 }) },
        { nom: 'Julia', faire: carteJulia },
        { nom: 'Matières', faire: matieres },
        { nom: 'Lieux', faire: lieux },
        { nom: 'À la planche', faire: confierVue },
        { nom: 'Photo', faire: photo },
        son, ateliers, { nom: 'Réglages', faire: reglages }, { nom: 'Aide', faire: aide }
      ]));
    }
  }

  async function photo() {
    toast('Je calcule une grande image…');
    try { const b = await M.photo({ largeur: 3000 }); S.exporter(b, 'herbier.png'); } catch (e) { console.error(e); toast('La photo n’a pas abouti'); }
  }
  function confierVue() {
    const v = M.vue();
    if (v.h < 1e-11) return toast('Trop profond pour le papier : remonte un peu');
    const julia = v.fam === 'J';
    ctxAtelier().confier({ moteur: julia ? 'julia' : 'mandelbrot', nom: julia ? 'Julia' : 'Mandelbrot', etat: { x: +v.cx, y: +v.cy, hauteur: v.h, cr: julia ? +v.c[0] : undefined, ci: julia ? +v.c[1] : undefined } });
  }

  function matieres() {
    const corps = h('div', null);
    const l = (g.FR && g.FR.MATIERES) || [];
    const r = M.reglages || {};
    corps.append(cartes(l.map((m) => ({ titre: m.nom, note: m.sous, actif: r.matiere === m.id, choisir: () => { M.regler({ matiere: m.id, couleurs: null }); matieres(); } }))));
    [...corps.firstChild.children].forEach((b, i) => { b.style.borderLeft = '10px solid transparent'; b.style.borderImage = l[i].apercu + ' 1'; b.style.borderImage = l[i].apercu + ' 1 / 0 0 0 10px'; });
    corps.append(
      curseur('Décalage des couleurs', r.phase || 0, 0, 1, (v) => M.regler({ phase: v })),
      curseur('Resserrer les bandes', r.densite || 1, 0.25, 4, (v) => M.regler({ densite: v })),
      curseur('Relief', r.relief == null ? 0.6 : r.relief, 0, 1, (v) => M.regler({ relief: v })),
      curseur('Filigrane', r.filigrane == null ? 0.5 : r.filigrane, 0, 1, (v) => M.regler({ filigrane: v })),
      bascule('Faire défiler lentement les couleurs', !!r.phaseAnimee, (v) => M.regler({ phaseAnimee: v })));
    const defaut = (((l.find((m) => m.id === r.matiere) || l[0] || {}).couleurs) || [[0.05, 0.1, 0.2], [0.2, 0.6, 0.6], [0.95, 0.8, 0.45]]);
    const comp = (r.couleurs || defaut).map((c) => '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''));
    corps.append(h('h3', null, 'Composer ma palette'), h('div', { class: 'rang' }, comp.map((c, i) => h('input', { type: 'color', value: c, 'aria-label': 'Couleur ' + (i + 1), oninput: (e) => { comp[i] = e.target.value; M.regler({ couleurs: comp.map(H.hexRgb) }); } }))));
    feuille('Les matières', corps);
  }

  function reglages() {
    const r = M ? M.reglages || {} : {}, corps = h('div', null);
    if (M) {
      corps.append(
        curseur('Allure du voyage', r.vitesse || 1, 0.5, 2, (v) => M.regler({ vitesse: v })),
        h('h3', null, 'Finesse'),
        segments(['Économe', 'Automatique', 'Belle'], ['eco', 'auto', 'beau'].indexOf(r.qualite || 'auto'), (i) => M.regler({ qualite: ['eco', 'auto', 'beau'][i] })),
        h('h3', null, 'Effets facultatifs'),
        h('p', { class: 'petit' }, 'Coupés d’origine : la fractale se suffit.'),
        segments(['Sans miroir', '2', '3', '4', '6'], [0, 2, 3, 4, 6].indexOf(r.miroir || 0), (i) => M.regler({ miroir: [0, 2, 3, 4, 6][i] })),
        bascule('Spirale sans fin (effet Drost)', !!r.drost, (v) => M.regler({ drost: v })),
        bascule('Diagnostic (relevé à lire ou à photographier)', !!r.hud, (v) => M.regler({ hud: v })));
    }
    corps.append(h('h3', null, 'Son'), curseur('Volume', H.son.volume, 0, 1, (v) => H.son.regler(v)));
    if (M) {
      const f = h('input', { type: 'file', accept: 'audio/*', class: 'cache', onchange: (e) => { if (e.target.files[0]) { if (!H.son.actif) H.son.basculer(); H.son.ecouter(e.target.files[0], M); fermerFeuille(); majHabit(); toast('Le voyage suit ta musique'); } } });
      corps.append(h('div', { class: 'rang' }, h('button', { onclick: () => f.click() }, 'Voyager sur ma musique'),
        H.son.musique ? h('button', { onclick: () => { H.son.ecouter(null); fermerFeuille(); } }, 'Arrêter la musique') : null, f));
    }
    if (S.plein && S.plein.disponible()) corps.append(h('h3', null, 'Écran'), h('div', { class: 'rang' }, h('button', { onclick: () => S.plein.basculer() }, 'Plein écran')));
    feuille('Réglages', corps);
  }

  /* la carte : Mandelbrot entier, une pointe qu'on promène, Julia change sous le doigt */
  async function carteJulia() {
    const l = Math.round(Math.min(g.innerWidth - 40, g.innerHeight * 0.34, 340));
    const k = Math.min(2, g.devicePixelRatio || 1);
    const carte = h('canvas', { class: 'carte-c', width: l * k, height: l * k, style: 'width:' + l + 'px;height:' + l + 'px' });
    const lecture = h('p', { class: 'petit' }, 'Promène la pointe : chaque point de la carte est un autre monde.');
    const fond = h('canvas', { width: l * k, height: l * k });
    const E = 2.7, X0 = -0.65;
    let c = null;
    const v = M.vue();
    c = v.fam === 'J' && v.c ? [+v.c[0], +v.c[1]] : [-0.7269, 0.1889];
    const dessiner = () => {
      const x = carte.getContext('2d');
      x.drawImage(fond, 0, 0);
      const px = l * k / 2 + (c[0] - X0) * l * k / E, py = l * k / 2 - c[1] * l * k / E;
      x.strokeStyle = '#fff'; x.lineWidth = 2 * k; x.beginPath(); x.arc(px, py, 9 * k, 0, 7); x.moveTo(px - 15 * k, py); x.lineTo(px - 5 * k, py); x.moveTo(px + 5 * k, py); x.lineTo(px + 15 * k, py); x.moveTo(px, py - 15 * k); x.lineTo(px, py - 5 * k); x.moveTo(px, py + 5 * k); x.lineTo(px, py + 15 * k); x.stroke();
    };
    let attente = 0;
    const aller = (px, py) => {
      c = [X0 + (px / l - 0.5) * E, (0.5 - py / l) * E];
      lecture.textContent = 'c = ' + c[0].toFixed(4) + (c[1] >= 0 ? ' + ' : ' − ') + Math.abs(c[1]).toFixed(4) + ' i';
      dessiner();
      if (!attente) attente = requestAnimationFrame(() => { attente = 0; M.julia(c); });
    };
    H.gestes(carte, { prise: (x, y) => { aller(x, y); return { tout: true }; }, tirer: (o, x, y) => aller(x, y) });
    const corps = h('div', null, carte, lecture, h('div', { class: 'rang' },
      h('button', { onclick: () => { c[0] += 0.0005; M.julia(c); dessiner(); } }, 'c → un cheveu'),
      h('button', { onclick: () => { c[1] += 0.0005; M.julia(c); dessiner(); } }, 'c ↑ un cheveu'),
      h('button', { onclick: () => { M.famille('M'); fermerFeuille(); } }, 'Revenir à Mandelbrot')));
    feuille('La carte de Julia', corps);
    M.julia(c);
    fond.getContext('2d').fillStyle = '#0d1426'; fond.getContext('2d').fillRect(0, 0, l * k, l * k); dessiner();
    try {
      const im = await M.vignette({ fam: 'M', cx: String(X0), cy: '0', h: E, angle: 0, c: null, matiere: (M.reglages || {}).matiere }, l * k, l * k);
      fond.getContext('2d').drawImage(im, 0, 0, l * k, l * k);
    } catch (e) { H.ateliers.trouver('mandelbrot').specimen({ x: X0, y: 0, hauteur: E }, fond); }
    dessiner();
  }

  function lieux() {
    const corps = h('div', null);
    const bruts = (g.FR && (g.FR.LIEUX || g.FR.lieux)) || [];
    const liste = (Array.isArray(bruts) ? bruts : Object.values(bruts)).map((l) => ({ nom: l.nom || l.titre || 'Lieu', vue: l.vue || l }));
    const epingles = H.stock.lire('epingles', []);
    const tuile = (p) => {
      const boite = h('canvas', { width: 160, height: 200 });
      M.vignette(p.vue, 160, 200).then((im) => boite.getContext('2d').drawImage(im, 0, 0, 160, 200)).catch(() => {});
      return h('button', { class: 'vignette', onclick: () => { fermerFeuille(); M.allerA(H.copie(p.vue), { duree: 5 }); } }, boite, h('span', null, p.nom));
    };
    corps.append(h('div', { class: 'rang' }, h('button', { onclick: () => {
      epingles.unshift({ nom: 'Découverte ' + (epingles.length + 1), vue: M.vue() });
      H.stock.ecrire('epingles', epingles.slice(0, 24)); toast('Épinglé'); lieux();
    } }, 'Épingler cet endroit')));
    if (epingles.length) corps.append(h('h3', null, 'Tes épingles'), h('div', { class: 'vignettes' }, epingles.map(tuile)),
      h('div', { class: 'rang' }, h('button', { onclick: () => { H.stock.ecrire('epingles', epingles.slice(1)); lieux(); } }, 'Retirer la dernière épingle')));
    if (liste.length) corps.append(h('h3', null, 'Lieux de l’herbier'), h('div', { class: 'vignettes' }, liste.map(tuile)));
    feuille('Les lieux', corps);
  }

  function aide() {
    const corps = h('div', null);
    const bloc = (titre, ...p) => corps.append(h('h3', null, titre), ...p.map((t) => h('p', null, t)));
    bloc('Le voyage', 'Il part tout seul et dure une vingtaine de minutes, un peu plus si ta tablette calcule lentement : il préfère ralentir que flouter. Glisse un doigt pour le faire dévier, sans l’arrêter. « Pause » le retient, « Explorer » te laisse les commandes à l’endroit exact où tu es.');
    bloc('En exploration', 'Un doigt déplace. Deux doigts pincent et tournent. Double toucher : plonger. Double toucher à deux doigts : remonter. « Julia » ouvre la carte : un point choisi, un monde.');
    bloc('Aux ateliers', 'La fougère, les flammes et la papeterie se manipulent au doigt. « À la planche » dépose ta trouvaille sur la feuille bleue ; « Au livre » la relie, et chaque motif y reste vivant.');
    bloc('Ce qui est calculé', 'Mandelbrot : la suite z → z² + c depuis z = 0 ; un point de l’image est un c. Julia : la même suite, c fixé ; un point de l’image est le départ z.',
      'Loin dans le zoom, les nombres ordinaires ne suffisent plus : une orbite est calculée avec beaucoup de chiffres, et chaque pixel n’en suit que l’écart (méthode des perturbations).',
      'La planche bleue et le livre recalculent les ensembles en précision ordinaire : ils n’acceptent pas les vues plus étroites que 10⁻¹¹.');
    bloc('Merci', 'Perturbation : K. I. Martin. Rebasage : Zhuoran. Itérations remises à l’échelle : Pauldelbrot et Claude Heiland-Allen. Fougère : Michael Barnsley. Flammes fractales : Scott Draves et Erik Reckase. Cyanotype : John Herschel, Anna Atkins. Première version née d’un duel sur arena.ai.');
    feuille('Aide', corps);
  }

  /* ---------- démarrage ---------- */
  racine.append(habit, atelierE, feuilleE, toastE);

  if (g.FR && g.FR.creerMoteur) {
    try {
      M = g.FR.creerMoteur(toile, { qualite: 'auto', matiere: 'herbier', voyage: true, surErreur: (m) => toast(m) });
    } catch (e) { console.error(e); M = null; }
  }
  const panne = M && M.erreur;
  if (panne) M = null;
  H.moteur = M; H.panne = panne ? String(panne).split('\n')[0].slice(0, 140) : '';
  if (M) {
    M.sur('mode', () => majHabit());
    M.sur('avis', (e) => toast(e.texte));
    M.sur('chapitre', (e) => { chapitreE.textContent = e.titre + (e.sous ? ' · ' + e.sous : ''); });
    M.sur('stats', () => { const e = M.voyage.etat; fil.style.width = M.mode === 'voyage' && e.duree ? (100 * e.t / e.duree) + '%' : '0'; });
    H.son.brancher(M);
  }
  majHabit();

  /* l'habillage s'efface ; un simple glissement (déviation) ne le rappelle pas plus longtemps qu'il faut */
  if (S.effacer) S.effacer({ cible: document.body, delai: 6, garder: () => feuilleE.classList.contains('on') || !M });
  if (S.veille) S.veille.tout({ racine: null, cbCache: () => H.son.suspendre(), cbVisible: () => H.son.reprendre() });
  if (S.retour) S.retour.ajouter(() => {
    if (fermerFeuille()) return true;
    if (!atelierE.hidden) return reculer();
    if (retourVers) { const r = retourVers; retourVers = null; ouvrirAtelier(r.id, r.etat); return true; }
    return false;
  });
  H.interface = { ouvrirAtelier, fermerAtelier, feuille, fermerFeuille, toast };
})(window);
