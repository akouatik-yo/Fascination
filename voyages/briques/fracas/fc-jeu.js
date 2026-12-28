/* Fracas — fc-jeu.js : la boucle à pas fixe, le niveau courant, l'annulation, les étoiles, le carnet, l'habillage.
 *  FC.jeu.demarrer()  ; pour les essais : FC.jeu.{ m, s, M, charger(i|id), tirer(reglages), annuler(), etat() } */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {});
  const PAS = 1 / 60, CLE = 'voyages.fracas.';
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lire = (k, d) => { try { const v = localStorage.getItem(CLE + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const garder = (k, v) => { try { localStorage.setItem(CLE + k, JSON.stringify(v)); } catch (e) { /* mémoire fermée : on joue quand même */ } };
  const el = (balise, classe, texte, parent) => { const e = document.createElement(balise); if (classe) e.className = classe; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  const hasard = (l) => l[(Math.random() * l.length) | 0];

  const RATES = ['Le canon fait semblant de n’avoir rien vu.', 'C’était presque ça. Presque, vu de très loin.', 'Plus une seule boule. Le décor, lui, va très bien.', 'Belle tentative. Surtout le bruit.', 'Le nain de jardin note quelque chose dans son carnet.', 'Techniquement, tu as touché quelque chose.', 'Les boules sont parties. La dignité avec.'];
  const GAGNES = ['Personne n’a compris comment. Même pas toi.', 'Propre. Enfin, façon de parler.', 'Le canon bombe le torse.', 'On efface les traces et on dit que c’était prévu.', 'Magnifique désastre.'];
  const BULLES = { curieux: ['Hmm ?', 'Qu’est-ce que c’est ?'], peur: ['Oh non.', 'Pas par ici !', 'Je le sens mal.'], trempe: ['Merci pour la douche.', 'Je suis trempé !'], brule: ['Aïe aïe aïe !', 'Ça chauffe !'], gele: ['Brrrr.', 'J’ai le bec gelé.'], electrise: ['Bzzz ?!', 'Ça picote !'], content: ['Bravo !', 'Encore !', 'Splendide !'], sonne: ['Qui a fait ça ?', 'Je vois des étoiles.'], vexe: ['Très drôle.', 'C’est petit.'] };

  const J = (FC.jeu = { m: null, s: null, M: null, C: null, niveau: null, index: 0 });
  let sousAffiche = 1, racine, toile, ui = {}, pile = [], fin = null, ralenti = false, acc = 0, avant = 0, temps = 0, bulle = null, derniereBulle = 0, dernierTir = -1e9, calmeDepuis = 0, finDepuis = 0, pause = false, vuMonde = 0, gagneVu = false;
  const progres = Object.assign({ etoiles: {}, courant: null }, lire('progression', {}));

  const niveaux = () => (FC.niveaux || []);
  const nbEtoiles = (e) => (typeof e === 'number' ? e : Array.isArray(e) ? e.filter(Boolean).length : e && typeof e === 'object' ? e.n || 0 : 0);
  const total = (st) => Object.values(st || {}).reduce((a, b) => a + (b > 0 ? b : 0), 0);

  /* ───── l'habillage ───── */
  function bouton(parent, classe, titre, html, f) {
    const b = el('button', 'fc-btn ' + classe, null, parent); b.type = 'button'; b.title = titre; b.setAttribute('aria-label', titre); b.innerHTML = html;
    b.addEventListener('click', (e) => { e.preventDefault(); allumerSon(); f(b); });
    return b;
  }
  const ICONES = {
    niveaux: '<svg viewBox="0 0 24 24"><path d="M12 3L2 12h3v9h5v-6h4v6h5v-9h3z"/></svg>',
    carnet: '<svg viewBox="0 0 24 24"><path d="M5 3h13a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2zM5 19a2 2 0 0 1 2-2h13M9 7h7M9 11h5" fill="none" stroke-width="2.2"/></svg>',
    son: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-5v16l-5-5H4z"/><path d="M16 8c2 2 2 6 0 8M19 5c4 4 4 10 0 14" fill="none" stroke-width="2.2"/></svg>',
    coupe: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-5v16l-5-5H4z"/><path d="M16 9l6 6M22 9l-6 6" fill="none" stroke-width="2.4"/></svg>',
    refaire: '<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.5-5.4M17 2v5h-5" fill="none" stroke-width="2.6"/></svg>',
  };
  function habiller() {
    const u = el('div', 'fc-ui', null, racine);
    const titre = el('div', 'fc-titre', null, u);
    const l1 = el('div', 'fc-titre-ligne', null, titre);
    ui.num = el('b', null, '01', l1); ui.nom = el('span', null, '', l1);
    ui.phrase = el('small', null, '', titre);
    ui.buts = el('ul', 'fc-buts', null, u);
    ui.titre = titre;
    titre.addEventListener('pointerdown', (e) => { e.stopPropagation(); deplier(4500); });
    ui.buts.addEventListener('pointerdown', (e) => { e.stopPropagation(); deplier(4500); });
    const barre = el('div', 'fc-barre', null, u); ui.barre = barre;
    bouton(barre, 'fc-b-niveaux', 'La maison', ICONES.niveaux, choisirNiveau);
    bouton(barre, 'fc-b-carnet', 'Le carnet', ICONES.carnet, () => J.C.ouvrir());
    ui.son = bouton(barre, 'fc-b-son', 'Le son', ICONES.son, () => { const v = !FC.son.voulu(); FC.son.allumer(v); garder('son', v); ui.son.innerHTML = v ? ICONES.son : ICONES.coupe; });
    bouton(barre, 'fc-b-refaire', 'Recommencer', ICONES.refaire, () => refaire());
    ui.message = el('div', 'fc-message', null, u);
    ui.vite = el('button', 'fc-btn fc-large fc-vite', 'Maintiens : avance rapide ▶▶', u); ui.vite.type = 'button';
    const tenirVite = (v) => { vite = v; ui.vite.classList.toggle('fc-fort', v); };
    ui.vite.addEventListener('pointerdown', (e) => { e.preventDefault(); allumerSon(); tenirVite(true); try { ui.vite.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) ui.vite.addEventListener(t, () => tenirVite(false));
    ui.u = u;
    const portrait = el('div', 'fc-portrait', null, racine); el('div', 'fc-tourne', '⟲', portrait); el('p', null, 'Tourne l’écran : le canon a besoin de place.', portrait);
  }
  let messageT = 0;
  function dire(texte, duree) { ui.message.textContent = texte; ui.message.classList.add('fc-vu'); clearTimeout(messageT); messageT = setTimeout(() => ui.message.classList.remove('fc-vu'), duree || 2600); }

  // après quelques secondes, le titre et les buts se replient en deux petites pastilles (un toucher les rouvre)
  let repli = 0, faits = -1;
  let vite = false, immobile = 0;
  function majVite(dt) {
    const m = J.m, attend = m.minuteur > 0 && m.tirs > 0 && !enFin && !J.M.tenu();
    if (!attend || !(m.calme || immobiles())) { immobile = 0; vite = false; } else immobile += dt;
    const montrer = vite || immobile > 3;
    if (ui.vite.classList.contains('fc-vu') !== montrer) ui.vite.classList.toggle('fc-vu', montrer);
    if (!vite) ui.vite.classList.remove('fc-fort');
  }
  function deplier(duree) {
    ui.titre.classList.remove('fc-replie'); ui.buts.classList.remove('fc-replie'); clearTimeout(repli);
    placerButs();
    repli = setTimeout(replier, duree);
  }
  function replier() { clearTimeout(repli); ui.titre.classList.add('fc-replie'); ui.buts.classList.add('fc-replie'); ui.buts.style.top = ''; }
  // les buts se posent sous le titre déplié, quelle que soit la longueur de la phrase
  function placerButs() { if (!ui.titre.classList.contains('fc-replie')) ui.buts.style.top = (ui.titre.offsetTop + ui.titre.offsetHeight + 8) + 'px'; }
  let butsCle = '';
  function majButs() {
    const b = J.m && J.m.but; if (!b) return;
    const liste = b.liste && b.liste.length ? b.liste : [{ texte: b.texte, fait: b.gagne, progres: b.total ? b.fait / b.total : 0 }];
    const cle = liste.map((x) => x.texte + (x.fait === true || x.fait === 1 ? '1' : '0') + Math.round((x.progres || 0) * 10)).join('|');
    if (cle === butsCle) return; butsCle = cle;
    ui.buts.textContent = '';
    const nb = liste.filter((x) => x.fait === true || x.fait === 1).length;
    el('li', 'fc-resume' + (nb === liste.length ? ' fc-fait' : ''), '◎ ' + nb + '/' + liste.length, ui.buts);
    if (faits >= 0 && nb !== faits) deplier(2600);
    faits = nb;
    for (const x of liste) {
      if (!x.texte) continue;
      const li = el('li', x.fait === true || x.fait === 1 ? 'fc-fait' : null, null, ui.buts);
      el('i', null, x.fait === true || x.fait === 1 ? '✔' : '', li); el('span', null, x.texte, li);
    }
  }

  function choisirNiveau() {
    if (FC.accueil) { allumerSon(); FC.accueil.maison(); return; }
    if (ui.choix) return;
    const v = el('div', 'fc-voile', null, racine); ui.choix = v;
    const b = el('div', 'fc-livre', null, v);
    const t = el('header', null, null, b); el('h2', null, 'Les niveaux', t);
    el('span', null, Object.values(progres.etoiles).reduce((a, x) => a + x, 0) + ' ★', t);
    const x = el('button', 'fc-btn', '✕', t); x.setAttribute('aria-label', 'Fermer');
    const fermer = () => { v.remove(); ui.choix = null; };
    x.onclick = fermer; v.addEventListener('pointerdown', (e) => { if (e.target === v) fermer(); });
    const gr = el('div', 'fc-niveaux', null, b);
    for (const mode of FC.modes || []) {
      const c = el('button', 'fc-carte fc-mode', null, gr); c.type = 'button';
      el('b', null, mode.nom, c); el('span', null, mode.phrase || '', c);
      c.onclick = () => { fermer(); allumerSon(); mode.ouvrir(); };
    }
    niveaux().forEach((n, i) => {
      const c = el('button', 'fc-carte' + (i === J.index ? ' fc-ici' : ''), null, gr); c.type = 'button';
      el('b', null, String(n.numero != null ? n.numero : i + 1).padStart(2, '0'), c); el('span', null, n.nom || n.id, c);
      el('em', null, '★★★'.slice(0, progres.etoiles[n.id] || 0) + '☆☆☆'.slice(0, 3 - (progres.etoiles[n.id] || 0)), c);
      c.onclick = () => { fermer(); charger(i); };
    });
  }

  /* ───── la fin d'un niveau ───── */
  function textesEtoiles(n) {
    return (n.etoiles || []).map((c) => c.texte || (c.tirs != null ? 'en ' + c.tirs + ' tir' + (c.tirs > 1 ? 's' : '') : c.intacts ? 'sans rien abîmer de précieux' : c.temps != null ? 'en moins de ' + c.temps + ' s' : c.sansFusion ? 'sans fusion' : c.decouvertes != null ? c.decouvertes + ' découvertes' : ''));
  }
  function fermerFin() { if (fin) { fin.remove(); fin = null; } }
  function panneau(gagne) {
    fermerFin();
    const n = J.niveau;
    if (n.fin) { try { if (n.fin(gagne, J) === true) return; } catch (e) { console.error(e); } }
    fin = el('div', 'fc-fin ' + (gagne ? 'fc-gagne' : 'fc-rate'), null, racine);
    el('h2', null, gagne ? 'GAGNÉ !' : 'RATÉ !', fin);
    const rangee = el('div', 'fc-rangee', null, fin);
    const actions = el('div', 'fc-actions', null, fin);
    const act = (texte, classe, f) => { const b = el('button', 'fc-btn fc-large ' + classe, texte, actions); b.type = 'button'; b.onclick = () => { allumerSon(); f(); }; return b; };
    if (gagne) {
      const nb = borne(nbEtoiles(J.m.etoiles) || 1, 1, 3);
      for (let i = 0; i < 3; i++) { const e = el('i', 'fc-etoile' + (i < nb ? ' fc-pleine' : ''), '★', rangee); e.style.animationDelay = 0.25 + i * 0.22 + 's'; }
      const t = textesEtoiles(n).filter(Boolean);
      el('p', 'fc-blague', n.bravo || hasard(GAGNES), fin);
      if (t.length) el('p', 'fc-petit', 'Étoiles : ' + t.join(' · '), fin);
      if (J.index >= 0 && nb > (progres.etoiles[n.id] || 0)) { progres.etoiles[n.id] = nb; garder('progression', progres); }
      act('↻ Rejouer', '', () => refaire());
      if (J.niveau.mode === 'armageddon') el('p', 'fc-petit', 'Vidé en ' + J.m.chrono.toFixed(1).replace('.', ',') + ' s', fin);
      const apres = FC.suivantDuChapitre && FC.suivantDuChapitre(n.id);
      if (apres) act('Suivant ▶', 'fc-fort', () => FC.ouvrirNiveau(apres));
      else if (J.index >= 0 && J.index + 1 < niveaux().length) act('Suivant ▶', 'fc-fort', () => charger(J.index + 1));
      else act('La maison', 'fc-fort', () => { fermerFin(); choisirNiveau(); });
      FC.son.commande('gagne');
    } else {
      rangee.remove();
      el('p', 'fc-blague', blague(n, J.m.but), fin);
      if (pile.length) act('↶ Annuler le dernier tir', 'fc-fort', annuler);
      act('↻ Recommencer', pile.length ? '' : 'fc-fort', () => refaire());
      FC.son.commande('perdu');
    }
    fin.appendChild(actions);
    const x = el('button', 'fc-btn fc-croix', '✕', fin); x.setAttribute('aria-label', 'Regarder encore'); x.onclick = fermerFin;
    const page = document.querySelector('.fc-collee'); if (page) placerPage(page);
  }

  const RAISONS = { sec: 'Le poisson aurait aimé de l’eau. Juste un peu.', vu: 'Tante Odette a tout vu.', penche: 'Ça penche. Ça penche beaucoup trop.', casse: 'Il y avait marqué FRAGILE.', brule: 'Ça sent le roussi.', trempe: 'Trempé. Personne n’avait demandé.', gele: 'Surgelé, sans son accord.', renverse: 'Sens dessus dessous.', abime: 'Un peu cabossé. Beaucoup, même.', electrise: 'Décoiffé à vie.', tombe: 'Par-dessus bord.', temps: 'Trop tard. L’horloge ne plaisante pas.', bruit: 'Chut, on avait dit.' };
  function blague(n, b) {
    const r = b && b.raison;
    if (n.echecs && r && n.echecs[r]) return hasard([].concat(n.echecs[r]));
    // « plus de boules » ou une raison sans blague à elle : les blagues du niveau
    const l = [].concat(n.echec || n.blague || n.blagues || []);
    if (l.length) return hasard(l);
    return (r && RAISONS[r]) || (typeof r === 'string' && r.includes(' ') ? r : hasard(RATES));
  }

  /* ───── les niveaux à minuteur : une horloge dans la scène ; les niveaux à bruit : des « Z » ───── */
  let horloge = null, zz = null;
  function preparerHorloge(n) {
    const T = g.THREE;
    if (horloge) { J.s.scene3D.remove(horloge.g); horloge = null; }
    if (zz) { zz.remove(); zz = null; }
    if (J.m.bruitSeuil != null || n.bruit || n.seuilBruit) { zz = el('div', 'fc-z', null, ui.u); for (let i = 0; i < 7; i++) el('i', null, 'Z', zz).style.fontSize = 70 + i * 9 + '%'; }
    if (!n.minuteur || !T || !FC.encre) return;
    const G = new T.Group(), ta = J.m.table || { z0: -4 };
    const p = n.horloge || [-3.6, 4.6, ta.z0 + 0.3];
    G.position.set(p[0], p[1], p[2]);
    const corps = new T.Group(); G.add(corps);
    const M = (geo, c, mat, x, y, z) => { const m = FC.maille(geo, { couleur: c, matiere: mat }, [x || 0, y || 0, z || 0]); corps.add(m); return m; };
    const disque = FC.geo.cylindre(0.72, 0.22, 36, 0.04); const socle = M(disque, '#d8202c', 'lisse'); socle.rotation.x = Math.PI / 2;
    M(FC.geo.tore(0.7, 0.07), '#e9b53c', 'metal', 0, 0, 0.11);
    for (const s of [-1, 1]) { M(FC.geo.boule(0.24, 0.2, 0.18, 18), '#e9b53c', 'metal', s * 0.46, 0.68, 0); M(FC.geo.cylindre(0.05, 0.22, 10, 0.01), '#9fb0bf', 'metal', s * 0.4, 0.55, 0); M(FC.geo.boule(0.1, 0.14, 0.1, 10), '#25222c', 'lisse', s * 0.4, -0.72, 0); }
    FC.encrer(corps);
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const tex = new T.CanvasTexture(c);
    const mat = new T.ShaderMaterial({ uniforms: { map: { value: tex } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 vU; void main(){ gl_FragColor = vec4(texture2D(map, vU).rgb, 1.0); }' });
    mat.toneMapped = false;
    const cadran = new T.Mesh(new T.CircleGeometry(0.63, 40), mat); cadran.position.z = 0.125; G.add(cadran);
    J.s.scene3D.add(G);
    horloge = { g: G, c, tex, total: n.minuteur, vu: -1 };
  }
  function majHorloge() {
    if (zz) { const b = borne(J.m.bruit || 0, 0, 1), seuil = J.m.bruitSeuil || 0.82, k = Math.round(b * 7); [...zz.children].forEach((e, i) => { e.className = i < k ? (b > seuil * 0.8 ? 'fc-trop' : 'fc-allume') : ''; }); zz.style.top = (ui.buts.offsetTop + ui.buts.offsetHeight + 4) + 'px'; }
    if (!horloge) return;
    const reste = Math.max(0, J.m.minuteur != null ? J.m.minuteur : horloge.total - (J.m.temps || 0)), q = Math.round(reste * 4);
    horloge.g.rotation.z = reste < 10 && reste > 0 && !pause ? Math.sin(temps * 38) * 0.06 : 0;
    if (q === horloge.vu) return; horloge.vu = q;
    const x = horloge.c.getContext('2d'), R = 128, part = reste / horloge.total;
    x.fillStyle = '#fff3d0'; x.fillRect(0, 0, 256, 256);
    x.fillStyle = reste < 10 ? '#ff7a5a' : '#f6cf63'; x.beginPath(); x.moveTo(R, R); x.arc(R, R, 112, -Math.PI / 2, -Math.PI / 2 + part * Math.PI * 2); x.closePath(); x.fill();
    x.strokeStyle = '#241a22'; x.lineCap = 'round';
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.lineWidth = i % 3 ? 4 : 9; x.beginPath(); x.moveTo(R + Math.cos(a) * 118, R + Math.sin(a) * 118); x.lineTo(R + Math.cos(a) * (i % 3 ? 104 : 96), R + Math.sin(a) * (i % 3 ? 104 : 96)); x.stroke(); }
    const a = -Math.PI / 2 + part * Math.PI * 2; x.lineWidth = 9; x.beginPath(); x.moveTo(R, R); x.lineTo(R + Math.cos(a) * 96, R + Math.sin(a) * 96); x.stroke();
    x.font = '76px "Bangers","Arial Black",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 12; x.strokeStyle = '#fff3d0'; x.strokeText(Math.ceil(reste), R, R + 52); x.fillStyle = '#241a22'; x.fillText(Math.ceil(reste), R, R + 52);
    horloge.tex.needsUpdate = true;
  }

  // un mélange est-il utile ici ? (pour faire clignoter les berceaux tant qu'on n'a jamais fondu)
  const melangeUtile = (n) => !!(n.indiceFusion || n.fusionUtile || (n.solutions || []).some((so) => (so.tirs || []).some((t) => String(t.munition).includes('+'))));

  /* pendant le vol et la chaîne : la machine s'efface un peu et la caméra suit doucement l'action */
  let spectacle = null, base = null;
  function collerPages() {
    // la page attend la fin de la chaîne : elle ne couvre pas l'action
    if (spectacle || !J.m.tirs || !attentes.length || (!J.m.calme && !immobiles() && temps - dernierTir < 14)) return;
    const l = attentes; attentes = [];
    for (const id of l) if (J.C.decouvre(id)) FC.son.commande('page');
  }
  // ce que l'on regarde : le cadrage du niveau, plus ce que les doigts ont approché ou glissé
  const coup = { x: 0, y: 0, z: 1 };      // l'écart au cadrage, fait par les doigts
  const planDeBase = () => ({ x: base.x + coup.x, y: base.y + coup.y, zoom: coup.z });
  function approcher(k, dx, dy) {
    if (!base || !J.s.camera) return;
    const c = J.s.camera3D, mpp = c ? 2 * (J.s.distance || 14) * Math.tan(c.fov * Math.PI / 360) / innerHeight : 0.01;
    coup.z = borne(coup.z * k, 1, 3);
    const jeu = 1 - 1 / coup.z;
    coup.x = borne(coup.x - dx * mpp, -base.l * jeu / 2 - 0.6, base.l * jeu / 2 + 0.6);
    coup.y = borne(coup.y + dy * mpp, -base.h * jeu / 2 - 0.4, base.h * jeu / 2 + 0.4);
    J.s.camera(planDeBase());
  }
  function recadrer() { coup.x = coup.y = 0; coup.z = 1; if (base) J.s.camera(planDeBase()); }
  function suivre(dt) {
    const sp = spectacle;
    if (sp && (J.M.tenu() || enFin || J.m.temps - sp.t > 9 || (J.m.temps - sp.t > 1.6 && (J.m.calme || (immobiles() && J.m.temps - sp.bouge > 1.5))))) {
      spectacle = null; if (sp.approche && base) J.s.camera(planDeBase());       // on recule pour voir le résultat
    }
    J.M.retrait(spectacle && !J.M.tenu() ? 1 : 0);
    collerPages();
    // un seul rapproché par chaîne, sur le premier maillon qui réagit, puis le recul
    if (spectacle && spectacle.cible && !spectacle.approche && base && J.m.temps - spectacle.t > 0.5) {
      spectacle.approche = true; const c = spectacle.cible;
      J.s.camera({ x: base.x + borne(c.x - base.x, -base.l / 2, base.l / 2) * 0.55, y: base.y + borne(c.y - base.y, -base.h / 2, base.h / 2) * 0.45, zoom: 1.25 });
    }
  }
  // plus aucun objet ne bouge (une flamme ou un courant peuvent durer : ils ne retiennent ni la caméra ni le joueur)
  function immobiles() {
    for (const o of J.m.objets) if (!o.temoin && !o.fixe && !o.debris && !o.nage && Math.hypot(o.vx || 0, o.vy || 0, o.vz || 0) > 0.2) { if (spectacle) spectacle.bouge = J.m.temps; return false; }
    return true;
  }
  const MAILLONS = { casse: 1, explose: 1, feu: 1, eteint: 1, fuite: 1, affaisse: 1, declenche: 1, coupe: 1, eclate: 1, gel: 1, vapeur: 1, court: 1, ouvre: 1, fonte: 1, reveille: 1 };

  /* le montage (objets, cibles, contrepoids, attaches ; ni témoins ni décor) doit remplir environ les trois quarts de la zone libre.
     niveau.vue ne fait que corriger : lacet, tangage, zoom (facteur), dx, dy (mètres). */
  function cadrage(m, n) {
    if (m.rail) {
      let haut = 1.4; for (const o of m.objets) if (o.type !== '_platine' && !o.debris && o.y < 9) haut = Math.max(haut, o.y + (o.ey || 0.4));
      const r = m.plateau.rayon, l = Math.max(2 * r + 1.6, 2 * m.rail.demi + 2.2, 6.4), h = haut + 2.6;
      const L = innerWidth, H = innerHeight, mg = J.M.marges(), lu = Math.max(200, L - mg.gauche - mg.droite), tv = Math.tan((H < 500 ? 16 : 22) * Math.PI / 360);
      const d = (m.rail.demi + 0.75) * H / (lu * tv) + (m.rail.z - m.plateau.z) * Math.cos(0.27);
      return { x: 0, y: (haut - 1.1) / 2, l: Math.max(l, d * 2 * tv * lu / H), h, z: m.plateau.z, tangage: 0.27, haut };
    }
    let x0 = -0.6, x1 = 0.6, y0 = 0, y1 = 1.6;                    // le canon reste dans l'axe
    const prendre = (x, y, ex, ey) => { if (!(Math.abs(x) < 7.5 && y < 9 && y > -1.5)) return; x0 = Math.min(x0, x - ex); x1 = Math.max(x1, x + ex); y0 = Math.min(y0, Math.max(-0.8, y - ey)); y1 = Math.max(y1, y + ey); };
    for (const o of m.objets || []) {
      if (o.temoin || o.debris || o.projectile || o.decor) continue;
      const t = o.taille || [1, 1, 1];
      prendre(o.x, o.y, o.ex || t[0] / 2, o.ey || t[1] / 2);
    }
    for (const l of m.liens || []) { if (l.ax != null) prendre(l.ax, l.ay, 0, 0); if (l.bx != null) prendre(l.bx, l.by, 0, 0); }
    const bw = x1 - x0, bh = y1 - y0, c = n.vue || {}, z = c.zoom || 1;
    const v = { x: (x0 + x1) / 2 + (c.dx || 0), y: y0 + bh / 2 + (c.dy || 0), l: Math.max(5.4, bw / 0.8) / z, h: Math.max(3.1, bh / 0.8) / z };
    if (c.tangage != null) v.tangage = c.tangage;
    if (c.lacet != null) v.lacet = c.lacet;
    if (c.z != null) v.z = c.z;
    v.haut = y1;
    return v;
  }
  // la bouche du canon reste dans l'image : on baisse d'abord le regard tant que le haut a de la place, puis on recule
  function voirLaBouche(m, v, haut) {
    const T = g.THREE; if (!T || !J.s.camera3D || !m.canon) return v;
    const L = innerWidth, H = innerHeight, mg = J.M.marges(), cam = new T.PerspectiveCamera(J.s.camera3D.fov, L / H, 0.5, 90);
    const b = m.canon(0, 20), lu = Math.max(80, L - mg.gauche - mg.droite), hu = Math.max(80, H - mg.haut - mg.bas), tv = Math.tan(cam.fov * Math.PI / 360);
    const ecran = (x, y, z) => {
      const d = Math.max(v.h * H / hu, v.l * (L / lu) / (L / H)) / 2 / tv, ta = v.tangage != null ? v.tangage : 0.105, la = v.lacet || 0;
      cam.position.set(v.x + Math.sin(la) * Math.cos(ta) * d, v.y + Math.sin(ta) * d, (v.z || 0) + Math.cos(la) * Math.cos(ta) * d); cam.lookAt(v.x, v.y, v.z || 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
      cam.projectionMatrix.elements[9] = -(mg.bas - mg.haut) / H; cam.projectionMatrix.elements[8] = -(mg.gauche - mg.droite) / L;
      const q = new T.Vector3(x, y, z).project(cam);
      return { x: (q.x + 1) / 2 * L, y: (1 - q.y) / 2 * H };
    };
    const ecranY = (x, y, z) => ecran(x, y, z).y;
    const bas = H - (H < 500 ? 42 : 92);
    for (let i = 0; i < 24 && ecranY(b.x, b.y, b.z) > bas; i++) {
      if (ecranY(v.x, haut, 0) > mg.haut + 24) v.y -= 0.1;
      else { v.h *= 1.05; v.l *= 1.05; v.y -= 0.04; }
    }
    // sur la tablette, la machine se voit d'un seul tenant : le chariot et ses roues aussi, sans rapetisser la scène de plus d'un cinquième
    if (H >= 500 && b.dz != null) {
      const t = 1.3, px = b.x - b.dx * t, py = Math.max(0.15, b.y - b.dy * t - 0.55), pz = b.z - b.dz * t, h0 = v.h;
      for (let i = 0; i < 30 && ecranY(px, py, pz) > H - 14; i++) {
        if (ecranY(v.x, haut, 0) > mg.haut + 58) v.y -= 0.08;
        else if (v.h < h0 * 1.2) { v.h *= 1.025; v.l *= 1.025; v.y -= 0.035; }
        else break;
      }
      // et le canon ne sort pas par un côté
      for (let i = 0; i < 12 && ecran(px, py, pz).x < 110 && v.h < h0 * 1.2; i++) { v.h *= 1.02; v.l *= 1.02; v.x -= 0.07; }
    }
    return v;
  }

  /* la page de carnet se colle là où elle ne cache rien : le coin ou le bord qui porte le moins de choses */
  function placerPage(page) {
    if (!J.m || !J.s || !J.s.ecran) return;
    const L = innerWidth, H = innerHeight, l = page.offsetWidth, h = page.offsetHeight, droite = L - J.M.marges().droite;
    const places = [[24, H - h - 14], [24, Math.round((H - h) / 2) + 20], [Math.max(24, droite - l - 10), H - h - 14], [Math.round((droite - l) / 2), 24], [Math.max(24, droite - l - 10), 84]];
    const points = [];
    for (const o of J.m.objets) { if (o.debris || o.projectile || o.decor) continue; const t = o.taille || [1, 1, 1], p = J.s.ecran(o.x, o.y, o.z), q = J.s.ecran(o.x + t[0] / 2, o.y + t[1] / 2, o.z); points.push([p.x, p.y, Math.abs(q.x - p.x), Math.abs(q.y - p.y), o.temoin ? 0.4 : 1]); }
    // le panneau de fin et ses boutons ne se recouvrent jamais
    const pf = fin && !page.contains(fin) ? { x: fin.offsetLeft - fin.offsetWidth / 2, y: fin.offsetTop, l: fin.offsetWidth, h: fin.offsetHeight } : null;
    let mieux = places[0], peu = 1e9;
    for (let i = 0; i < places.length; i++) {
      const [x, y] = places[i]; let gene = i * 0.05;
      if (pf) { const dx = Math.min(x + l, pf.x + pf.l + 16) - Math.max(x, pf.x - 16), dy = Math.min(y + h, pf.y + pf.h + 16) - Math.max(y, pf.y - 16); if (dx > 0 && dy > 0) gene += 100 + dx * dy / 100; }
      for (const [px, py, ex, ey, poids] of points) { const dx = Math.min(x + l, px + ex) - Math.max(x, px - ex), dy = Math.min(y + h, py + ey) - Math.max(y, py - ey); if (dx > 0 && dy > 0) gene += poids * (0.3 + dx * dy / Math.max(1, 4 * ex * ey)); }
      if (gene < peu) { peu = gene; mieux = places[i]; }
    }
    page.style.left = mieux[0] + 'px'; page.style.top = mieux[1] + 'px'; page.style.bottom = 'auto';
  }

  /* ───── le niveau ───── */
  let chargement = 0;
  const prevenir = (fait, total) => { g.VOYAGES_PREPARE = fait == null ? null : { scene: 'fracas', fait, total }; };
  /* pendant l'ouverture d'un niveau, l'ancien reste affiché et rien d'autre ne tourne : elle est deux fois plus courte */
  let enCharge = false;
  async function charger(quoi) { const r = chargement; try { return await charger1(quoi); } finally { if (chargement === r + 1 || chargement === r) enCharge = false; avant = performance.now(); } }
  async function charger1(quoi) {
    const L = niveaux(); const libre = !!quoi && typeof quoi === 'object';
    if (!libre && !L.length) return false;
    let i = libre ? L.indexOf(quoi) : typeof quoi === 'number' ? quoi : L.findIndex((n) => n.id === quoi);
    if (i < 0 && !libre) i = 0;
    if (i >= L.length) i = 0;
    const n = libre ? quoi : L[i], rang = ++chargement;
    if (!libre) { progres.courant = n.id; garder('progression', progres); }   // avant tout chargement : une page qui tombe rouvre au bon niveau
    // les modèles du niveau sont fabriqués un par un, en rendant la main : la première image ne se fige pas
    const neuf = n !== J.niveau; if (neuf && FC.allege) enCharge = true;
    const voile = neuf && J.niveau ? el('div', 'fc-attente', 'Tante Odette range…', racine) : null;
    if (J.s.prechauffer && neuf) {
      try { await J.s.prechauffer(n, (f, t) => prevenir(f, t)); } catch (e) { console.warn(e); }
      prevenir(null);
      if (rang !== chargement) { if (voile) voile.remove(); return false; }
    }
    fermerFin(); if (J.tiroir) J.tiroir.fermer(); if (J.effetsArmes) { J.effetsArmes.vider(); J.effetsArmes.volutes(n.mode === 'armageddon' || n.mode === 'agilite'); } angleVu = 0; grosses.length = 0; grosRalenti = 0; pile = []; butsCle = ''; acc = 0; calmeDepuis = 0; finDepuis = 0; dernierTir = -1e9; gagneVu = false; enFin = null;
    if (J.m && J.m.liberer) J.m.liberer();
    J.index = i; J.niveau = n;
    J.m = FC.monde(n, n.graine || 1);
    J.m.strict = true;
    // (à l'ouverture seulement : le monde, le décor puis la machine, en rendant la main entre deux)
    const respirer = async () => { if (enCharge) await souffler(); return rang === chargement; };
    if (!await respirer()) { if (voile) voile.remove(); return false; }
    J.M.rails(J.m.rail ? true : false);
    const vue = cadrage(J.m, n);
    const chap = FC.decorDuChapitre && FC.decorDuChapitre(n.id);
    J.s.monde(J.m, Object.assign({}, n, { vue }, chap ? { decor: chap } : null, J.m.rail ? { solBas: 1.25, sansRideaux: true, temoins: [] } : null));
    if (!await respirer()) { if (voile) voile.remove(); return false; }
    // le rendu a pu ajouter son propre tangage : la bouche du canon est vérifiée sur le plan définitif
    const plan = voirLaBouche(J.m, Object.assign({}, J.s.vueBase || vue), vue.haut);
    if (J.s.vueBase) Object.assign(J.s.vueBase, plan);
    J.s.camera(Object.assign({ coupe: true }, plan));
    base = Object.assign({}, plan); coup.x = coup.y = 0; coup.z = 1;
    J.M.niveau(n, J.m);
    if (!await respirer()) { if (voile) voile.remove(); return false; }
    majStock(true);
    preparerChrono(n);
    ui.num.textContent = (FC.numeroDansChapitre && FC.numeroDansChapitre(n.id)) || (n.numero != null || i >= 0 ? String(n.numero != null ? n.numero : i + 1).padStart(2, '0') : '★'); ui.nom.textContent = n.nom || n.id; ui.phrase.textContent = n.phrase || '';
    J.M.annulable(false); J.M.pret(true);
    J.M.indiceCreuset(!!n.creuset || (melangeUtile(n) && !lire('fondu', false)));
    preparerHorloge(n);
    faits = -1; spectacle = null; attentes = []; vite = false; immobile = 0; ui.vite.classList.remove('fc-vu'); J.M.retrait(0);
    if (bulle) { bulle.e.remove(); bulle = null; }
    traiter(); majButs(); majHorloge();
    FC.son.taire();
    // l'image du décor doit être là avant de lever le voile (avec un délai de garde)
    if (neuf && J.s.fondDecor && J.s.fondDecor.pret) await Promise.race([J.s.fondDecor.pret, new Promise((f) => setTimeout(f, 3000))]);
    // les nuanceurs du niveau, un par un sous le voile : au premier dessin ils figeaient l'image
    if (neuf && J.s.preparer && rang === chargement) { J.M.maj(0, temps); try { await Promise.race([J.s.preparer((f, t) => prevenir(f, t)), new Promise((f) => setTimeout(f, 8000))]); } catch (e) { console.warn(e); } if (rang !== chargement) { if (voile) voile.remove(); return false; } prevenir(null); }
    if (neuf && FC.allege && J.s.amorcer) { if (J.effetsArmes) J.effetsArmes.amorcer(true); try { await J.s.amorcer(); } catch (e) { console.warn(e); } if (J.effetsArmes) J.effetsArmes.amorcer(false); if (rang !== chargement) { if (voile) voile.remove(); return false; } }
    if (voile) voile.remove();
    // le texte se replie une fois le niveau visible ; la toute première fois, il attend le premier tir
    deplier(lire('tire', false) ? (innerHeight < 500 ? 4200 : 6000) : 60000);
    avant = performance.now();
    if (J.surCharge) { try { J.surCharge(n); } catch (e) { console.error(e); } }
    return true;
  }
  // le niveau en cours, de nouveau (qu'il soit ou non dans la liste)
  const refaire = () => charger(J.index >= 0 ? J.index : J.niveau);
  // le moteur tient le stock ; la machine le montre
  function majStock(neuf) {
    if (J.niveau.mode === 'armageddon') { J.M.stock({}, []); if (neuf || !J.M.arme) J.M.armer(J.armesDuNiveau()[0]); return; }
    const st = J.m.stock || (J.m.stock = Object.assign({}, J.niveau.munitions));
    const ordre = Object.keys(J.niveau.munitions || {}).concat(Object.keys(st)).filter((x, i, l) => l.indexOf(x) === i);
    J.M.stock(st, ordre.filter((id) => (J.niveau.munitions || {})[id] != null || st[id] > 0));
    if (neuf || !(st[J.M.charge] > 0)) {
      const id = ordre.find((x) => st[x] > 0);
      if (id) J.M.charger(id); else J.M.charger(null);
    }
  }
  const instantane = () => ({ photo: J.m.photo ? J.m.photo() : null, stock: Object.assign({}, J.m.stock), charge: J.M.charge });
  function empiler(p) { if (!p.photo) return; pile.push(p); if (pile.length > 12) pile.shift(); J.M.annulable(true); }

  function tirer(r) {
    if (!J.m || !J.M.charge && !(r && r.munition)) return false;
    const ordreTir = Object.assign({ munition: J.M.charge }, J.M.valeurs, r);
    if (!(J.m.stock[ordreTir.munition] > 0) && !String(ordreTir.munition).includes('+')) { dire('Plus une seule de celles-là.'); FC.son.commande('non'); return false; }
    const p = instantane();
    const o = J.m.tirer(ordreTir);
    if (o === null) { FC.son.commande('non'); if (plusDeTirs()) dire('C’était le seul tir. « Retour » le rend.', 3200); return false; }
    empiler(p);
    fermerFin(); finDepuis = 0; calmeDepuis = 0; dernierTir = temps; enFin = null;
    J.M.tirer(); J.M.pret(false); rearmer = temps + 0.35; replier(); spectacle = { t: J.m.temps, cible: null, approche: false, bouge: J.m.temps };
    if (coup.z !== 1 || coup.x || coup.y) recadrer();
    traiter(); majStock(false);
    return true;
  }
  let rearmer = 0, enFin = null;
  const plusDeTirs = () => !!(J.niveau.tirs && J.m.tirs >= J.niveau.tirs);
  function annuler() {
    const p = pile.pop(); if (!p) return false;
    fermerFin(); J.m.restaurer(p.photo); spectacle = null; vite = false; immobile = 0;
    const st = J.m.stock; for (const k of Object.keys(st)) if (p.stock[k] == null) delete st[k]; Object.assign(st, p.stock);
    if (J.m.evenements) J.m.evenements.length = 0;
    if (J.s.effets && J.s.effets.vider) J.s.effets.vider();
    if (J.s.nappe && J.s.nappe.laver) J.s.nappe.laver();
    finDepuis = 0; calmeDepuis = 0; dernierTir = -1e9; enFin = null; gagneVu = false; butsCle = '';
    majStock(false); if (p.charge && st[p.charge] > 0) J.M.charger(p.charge);
    J.M.annulable(pile.length > 0); J.M.pret(true);
    if (horloge) horloge.vu = -1;
    majButs(); majHorloge(); dire('Hop. Comme si de rien n’était.', 1600);
    return true;
  }
  function fusionner(a, b) {
    const p = instantane();
    const id = J.m.fusionner ? J.m.fusionner(a, b) : null;
    if (!id) {
      const pourquoi = (FC.fusionRatee && FC.fusionRatee(a, b)) || 'Elles refusent de se mélanger. Reprends-les.';
      dire(pourquoi, 4200); FC.son.commande('rate'); majStock(false); return false;
    }
    empiler(p);
    FC.son.commande('fusion'); majStock(false); J.M.charger(id); majStock(false);
    garder('fondu', true); J.M.indiceCreuset(false);
    const mu = FC.munitions && FC.munitions[id];
    if (mu) { dire(mu.nom + ' ! ' + (mu.effet || ''), 4200); J.C.recette(id); }
    return true;
  }

  /* ───── les évènements du monde ───── */
  let attentes = [];
  function traiter() {
    const m = J.m, ev = m.evenements; if (!ev || !ev.length) return;
    for (const e of ev) {
      J.s.evenement(e); grosseChaine(e); if (e.type === 'vague' && J.s.effets) { J.s.effets.mot('VAGUE ' + e.n + ' / ' + e.sur + ' !', e.x, e.y, e.z, { style: 'or', taille: 1.1, duree: 1, vy: 0 }); if (J.s.secouer) J.s.secouer(.5); }
      if (J.effetsArmes && (e.arme || e.type === 'gobe')) J.effetsArmes.evenement(e);
      FC.son.evenement(e, m);
      if (e.type === 'tic' && e.reste <= 10) FC.son.commande('cran', { nom: 'tic', v: 0 });
      // rien n'est montré avant que le joueur ait fait quelque chose : une découverte du décor attend le premier tir
      if (e.type === 'decouverte') attentes.push(e.regle || e.id);
      if (spectacle && !J.m.rail && !spectacle.cible && MAILLONS[e.type] && e.z < 4.5) spectacle.cible = { x: e.x, y: e.y };
      else if (e.type === 'humeur' && m.tirs) parler(e);
    }
    ev.length = 0;
  }
  function parler(e) {
    const l = BULLES[e.humeur]; if (!l || temps - derniereBulle < 2.6 || !J.s.ecran) return;
    const o = J.m.objets.find((x) => x.id === e.id); if (!o) return;
    derniereBulle = temps;
    if (bulle) bulle.e.remove();
    bulle = { e: el('div', 'fc-bulle', hasard(l), ui.u), id: e.id, fin: temps + 2.2 };
    placerBulle();
  }
  function placerBulle() {
    if (!bulle) return;
    const o = J.m.objets.find((x) => x.id === bulle.id);
    if (!o || temps > bulle.fin) { bulle.e.remove(); bulle = null; return; }
    const p = J.s.ecran(o.x, o.y + ((o.taille && o.taille[1]) || 0.8) / 2 + 0.25, o.z);
    bulle.e.style.transform = 'translate(' + Math.round(borne(p.x, 90, innerWidth - 90)) + 'px,' + Math.round(borne(p.y, 90, innerHeight - 40)) + 'px) translate(-30%,-100%)';
  }

  function juger() {
    const m = J.m, b = m.but; if (!b || enFin || J.niveau.sansJuge) return;
    if (J.niveau.mode === 'armageddon' && !b.gagne) return;
    if (b.gagne) {
      if (!gagneVu) { gagneVu = true; finDepuis = temps; }
      if (temps - finDepuis > 3.6 || (temps - finDepuis > 1.5 && m.calme)) { enFin = 'gagne'; panneau(true); }
      return;
    }
    const plusRien = total(m.stock) === 0 && m.tirs > 0;
    if (b.rate || plusRien) {
      if (!finDepuis) finDepuis = temps;
      if (m.calme) { if (!calmeDepuis) calmeDepuis = temps; } else calmeDepuis = 0;
      // on laisse les chaînes aller au bout : le calme, ou quatorze secondes
      if ((calmeDepuis && temps - calmeDepuis > 1) || temps - finDepuis > 14 || (b.rate && !plusRien && temps - finDepuis > 3)) { enFin = 'rate'; panneau(false); }
    } else { finDepuis = 0; calmeDepuis = 0; }
  }

  /* ───── la boucle ───── */
  function boucle(t) {
    requestAnimationFrame(boucle);
    const dt = Math.min(0.25, Math.max(0, (t - avant) / 1000)); avant = t;
    if (!J.m || document.hidden || enCharge) return;
    // l'affiche couvre tout : la scène n'est retracée que de loin en loin (le monde, lui, attend)
    const couvert = !!(FC.accueil && FC.accueil.couvert()); J.s.sansJuge = couvert; /* l'affiche retrace de loin en loin : ces images-là ne disent rien de la tablette */
    if (couvert) { if ((sousAffiche += dt) > 0.4) { sousAffiche = 0; J.s.dessiner(1, dt); } return; }
    // à minuteur : tant qu'on tient une commande, le monde avance au quart (l'horloge aussi) ; un livre ouvert l'arrête
    const vit = pause || document.querySelector('.fc-voile, .fc-tir-voile') ? 0 : vite ? 8 : grosRalenti > 0 ? 0.3 : Math.min(ralenti ? 0.25 : 1, J.m.minuteur != null && J.M.tenu() ? 0.25 : 1);
    acc += dt * vit; temps += dt;
    const t0 = performance.now();
    let n = 0;
    while (acc >= PAS && n < (vite ? 48 : 16)) {
      J.m.pas(); detente(); acc -= PAS; n++;
      traiter();
      if (performance.now() - t0 > 24) break;
    }
    if (acc > PAS * 2) acc = PAS * 2;          // trop lent : le temps du jeu ralentit plutôt que de s'emballer
    if (rearmer && temps >= rearmer) { rearmer = 0; J.M.pret(!plusDeTirs()); }
    suivre(dt); majVif(dt); majChrono(); if (J.effetsArmes) { if (J.m.angle != null) { J.effetsArmes.tourner(J.m.angle - angleVu, J.m.plateau); angleVu = J.m.angle; } J.effetsArmes.maj(dt * Math.min(1, vit)); }
    if (grosRalenti > 0) grosRalenti -= dt;
    let fait = false;
    J.s.avantRendu = () => { fait = true; J.M.maj(dt * (ralenti ? 0.35 : 1), temps); };
    J.s.dessiner(borne(acc / PAS, 0, 1), dt * Math.min(1, vit));
    if (!fait) J.M.maj(dt * (ralenti ? 0.35 : 1), temps);
    FC.son.image(J.m, dt);
    placerBulle();
    majHorloge(); majVite(dt);
    if ((vuMonde += dt) > 0.15) { vuMonde = 0; majButs(); juger(); }
  }

  /* les grosses chaînes : une secousse et un bref ralenti (le chrono suit le monde, il n'y perd rien) */
  let angleVu = 0, grosRalenti = 0, grosDernier = -9; const grosses = [];
  function grosseChaine(e) {
    if (J.niveau.mode !== 'armageddon' || (e.type !== 'casse' && e.type !== 'tombe' && e.type !== 'explose')) return;
    const n = e.type === 'explose' ? 3 : 1; for (let i = 0; i < n; i++) grosses.push(temps);
    while (grosses.length && temps - grosses[0] > 0.45) grosses.shift();
    if (grosses.length >= 14 && temps - grosDernier > 4) { grosDernier = temps; grosRalenti = 0.6; grosses.length = 0; if (J.s.secouer) J.s.secouer(0.9); }
  }
  /* sur le rail : le chrono, les médailles, ce qui reste */
  let chrono = null;
  function preparerChrono(n) {
    if (chrono) { chrono.e.remove(); chrono = null; }
    if (n.mode !== 'armageddon' && !(n.mode === 'agilite' && n.temps)) return;
    const e = el('div', 'fc-chrono', null, ui.u), t = n.temps || { or: 45, argent: 75, bronze: 120 };
    chrono = { e, b: el('b', null, '', e), s: el('span', null, '', e), t: n.mode === 'armageddon' ? el('small', null, '', e) : null };
    if (chrono.t) chrono.t.innerHTML = '★★★ ' + t.or + ' s<br>★★ ' + t.argent + ' s';
  }
  function majChrono() {
    if (!chrono) return;
    const m = J.m, arm = J.niveau.mode === 'armageddon', v = arm ? m.chrono || 0 : m.restant || 0;
    const ecrire = (e, t) => { if (e.vu !== t) { e.vu = t; e.textContent = t; } };   // récrire le même texte refait toute la page
    ecrire(chrono.b, (arm ? v : Math.ceil(v)).toFixed(arm ? 1 : 0).replace('.', ',') + ' s');
    const nv = arm && m.niveau.vagues ? m.niveau.vagues.length + 1 : 0;
    ecrire(chrono.s, arm ? Math.max(0, m.but.total - m.but.fait) + ' à virer' + (nv ? ' · vague ' + Math.min(nv, (m.e.vague || 0) + 1) + ' sur ' + nv : '') : '');
  }
  // la détente tenue : l'arme tire à chaque pas, à sa cadence
  function detente() {
    if (!(J.M.gachette || J.M.appui) || !J.M.arme || enFin || J.m.but.gagne) return;
    const avant = J.m.e.armes && J.m.e.armes[J.M.arme];
    J.m.arme(J.M.arme, { inclinaison: J.M.valeurs.inclinaison });
    if (J.m.e.armes && avant !== J.m.e.armes[J.M.arme]) { J.M.appui = false; J.M.recul(); } // un appui bref tire toujours un coup, même pendant le rechargement
  }
  /* quelque chose bouge-t-il pour de bon ? (une commande tenue, des pièces lancées, de la matière en l'air) : sinon l'ombre portée
     n'est refaite qu'une image sur trois */
  let sage = 0;
  function majVif(dt) {
    let n = J.M.tenu() || J.M.gachette || J.M.appui || (J.m.substances && J.m.substances.n > 0) ? 1 : 0;
    if (!n) for (const o of J.m.objets) if (!o.fixe && !o.dort && !o.temoin && Math.hypot(o.vx || 0, o.vy || 0, o.vz || 0) > 0.15) { n = 1; break; }
    sage = n ? 0 : sage + dt; J.s.vif = sage < 0.7;
  }
  let sonAllume = false;
  function allumerSon() { if (sonAllume) return; sonAllume = true; FC.son.allumer(lire('son', true)); }
  function tailler() {
    const l = innerWidth, h = innerHeight;
    if (!J.s) return;
    J.s.taille(l, h);
    // focale longue : le canon (au premier plan) reste dans l'image et ne mange pas la scène
    if (J.s.camera3D) J.s.camera3D.fov = h < 500 ? 16 : 22;
    J.M.taille(l, h);
    const m = J.M.marges();
    ui.u.style.setProperty('--pupitre', m.droite + 'px');
  }

  const souffler = () => new Promise((f) => setTimeout(f, 0));
  J.demarrer = async function () {
    racine = document.body;
    const prep = (fait) => { g.VOYAGES_PREPARE = fait == null ? null : { scene: 'fracas', fait, total: 4 }; };
    prep(0);
    toile = document.getElementById('fc-toile') || el('canvas', null, null, racine); toile.id = 'fc-toile';
    habiller();
    const voulu = location.hash.slice(1), affiche = !voulu && !!FC.accueil;
    if (affiche) FC.accueil.titre();
    const attente = el('div', 'fc-attente', 'On huile le canon…', racine);
    if (affiche) attente.style.display = 'none';
    ui.son.innerHTML = lire('son', true) ? ICONES.son : ICONES.coupe;
    J.C = FC.carnet(racine, { connues: lire('carnet', []), surChange: (l) => garder('carnet', l), surPage: placerPage });
    try {
      if (document.fonts && document.fonts.load) await Promise.race([Promise.all([document.fonts.load('32px Bangers'), document.fonts.load('20px "Lilita One"')]), new Promise((f) => setTimeout(f, 1500))]);
      if (FC.pret) await FC.pret;
      if (FC.prechauffer) await FC.prechauffer();
      prep(1); await souffler();
      J.s = FC.scene(toile);
      J.M = FC.machine(J.s);
      if (FC.effetsArmes) J.effetsArmes = FC.effetsArmes(J.s);
      J.M.brancher(toile);
      J.M.surSon = (n, p) => FC.son.commande(n, p);
      J.M.surTir = (r) => tirer(r);
      J.M.surAnnuler = annuler;
      J.M.surChoisir = () => {};
      J.tiroir = FC.tiroir(J); J.M.surTiroir = () => { allumerSon(); J.tiroir.ouvrir(); };
      J.M.surFusion = fusionner;
      J.M.surPlan = approcher; J.M.surRecadrer = recadrer;
      J.M.surRalenti = (b) => { ralenti = b; dire(b ? 'Tortue : tout au ralenti.' : 'Lièvre : à vitesse normale.', 1400); };
      tailler();
      prep(2); await souffler();
      const salle = voulu && (FC.armageddon || []).find((n) => n.id === voulu);
      if (!await charger(salle || voulu || progres.courant || 0)) throw new Error('aucun niveau');
      tailler();
      prep(3); await souffler();
      // la machine est posée avant de compiler ; aucune image n'est tracée avant que tout soit prêt
      J.M.maj(0, 0);
      if (J.s.preparer) await Promise.race([J.s.preparer((f, t) => prevenir(f, t)), new Promise((f) => setTimeout(f, 8000))]);
    } catch (e) {
      console.error(e); attente.style.display = ''; attente.textContent = 'Le canon s’est coincé : ' + (e && e.message); prep(null); return;
    }
    attente.remove(); prep(null);
    // reprise après une perte : l'adresse portait le niveau, on l'efface pour que la prochaine ouverture repasse par le titre
    if (voulu && g.history && history.replaceState && lire('reprise', null) === voulu) { garder('reprise', null); history.replaceState(null, '', location.pathname + location.search); }
    /* la carte graphique reprise par le système (mémoire, veille) : la page se relance sur le niveau en cours */
    if (g.SOCLE && g.SOCLE.gardeGL) g.SOCLE.gardeGL(toile, {
      perdu() { enCharge = true; FC.son.taire(); const id = J.niveau && J.niveau.id; if (id) { garder('reprise', id); if (g.history && history.replaceState) history.replaceState(null, '', '#' + id); } },
      restaure() { location.reload(); }
    });
    if (FC.accueil) FC.accueil.pret();
    if (lire('son', true)) FC.son.preparer();
    addEventListener('resize', () => { tailler(); });
    addEventListener('pointerdown', allumerSon, { capture: true, once: true });
    addEventListener('keydown', allumerSon, { once: true });
    // toucher la scène pendant le vol (sans glisser) : la grappe se sépare
    let appui = null;
    toile.addEventListener('pointerdown', (e) => { appui = { x: e.clientX, y: e.clientY }; });
    toile.addEventListener('pointerup', (e) => { if (appui && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) < 12 && J.m && J.m.eclater && temps - dernierTir < 3 && e.clientX < innerWidth - J.M.marges().droite) J.m.eclater(); });
    document.addEventListener('visibilitychange', () => { avant = performance.now(); });
    avant = performance.now(); requestAnimationFrame(boucle);
    J.pret = true;
  };
  J.choisirMunition = (id) => { if (J.niveau.mode === 'armageddon') { J.M.armer(id); J.M.gachette = J.M.appui = false; return true; } if (!(J.m.stock[id] > 0)) return false; J.M.charger(id); FC.son.commande('charge', { id }); return true; };
  J.armesDuNiveau = () => { const l = (J.niveau.armes || Object.keys(FC.armes || {})).map((a) => FC.arme(a)).filter((a) => FC.armes[a]); return l.filter((a, i) => l.indexOf(a) === i); };
  J.charger = charger; J.tirer = tirer; J.annuler = annuler; J.fusionner = fusionner;
  J.pause = (b) => { pause = b; };
  J.etat = () => ({ niveau: J.niveau && J.niveau.id, tirs: J.m && J.m.tirs, stock: J.m && Object.assign({}, J.m.stock), but: J.m && J.m.but, fin: enFin, pile: pile.length, valeurs: J.M && Object.assign({}, J.M.valeurs), charge: J.M && J.M.charge, scene: J.s && J.s.mesures });
  // avancer le monde sans dessiner (essais)
  J.avancer = (s) => { const n = Math.round(s / PAS); for (let i = 0; i < n; i++) { J.m.pas(); traiter(); } temps += s; majButs(); juger(); return J.etat(); };
})(typeof window !== 'undefined' ? window : globalThis);
