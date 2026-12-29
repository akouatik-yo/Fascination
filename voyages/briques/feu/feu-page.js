/* Voyages — briques/feu · la page autonome (index.html) : scènes, outils, réglages, son, micro, immersion */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const memo = (() => { try { return JSON.parse(localStorage.getItem('voyages-feu') || '{}') || {}; } catch (e) { return {}; } })();
  const garder = () => { try { localStorage.setItem('voyages-feu', JSON.stringify(memo)); } catch (e) { /* rien */ } };
  const prm = new URLSearchParams(location.search);
  const r = Object.assign({ scene: 'foyer', outil: 'souffle', sel: 'cu', intensite: 0.65, tirage: 0.06, auto: true, gravite: 1, oxygene: 21, halo: 1, fumee: true, etincelles: true, qualite: 'auto' }, memo);
  if (prm.get('scene')) r.scene = prm.get('scene');
  if (prm.get('q')) r.qualite = prm.get('q');
  if (prm.has('banc')) r.banc = true;

  const SCENES = {
    foyer: { titre: 'Le Foyer', sous: 'bûches, braises et pierre', voir: 'Un feu de bois dans une cheminée de pierre, des bûches sur un lit de braises', note: 'Glisse une bûche pour découvrir les braises qui couvaient dessous, touche-la pour la retourner, ajoute du bois frais : il fume, sèche, puis s’enflamme au contact des autres.' },
    front: { titre: 'Front de feu', sous: 'dans l’herbe sèche, la nuit', voir: 'Un front de flammes qui court d’un bord à l’autre dans l’herbe sèche, devant une lisière, la nuit', note: 'Sept foyers mobiles s’intensifient, se creusent et fusionnent d’un bord à l’autre. Chaque outil agit à l’endroit visé.' },
    atelier: { titre: 'L’atelier', sous: 'construire, allumer, éteindre', voir: 'Une clairière au crépuscule où l’on assemble des pièces de bois, de paille, de pierre ou d’acier pour y mettre le feu', note: 'Choisis une pièce et pose-la, relie-la par des clous ou des cordes, allume, puis éteins. Les matières se comportent comme les vraies : le gros bois se protège par son charbon, l’acier plie, le plâtre tient longtemps.' },
    epreuves: { titre: 'Les épreuves', sous: 'propager, ralentir, éteindre, tout cramer', voir: 'Seize petits problèmes de feu, chacun avec plusieurs solutions', note: 'Seize situations. Il y a toujours plus d’une façon de s’en tirer ; les étoiles récompensent l’élégance, et personne ne tient le chronomètre.' },
    geant: { titre: 'L’homme de bois', sous: 'un désert de sel, la nuit', voir: 'Une effigie de bois de vingt-six mètres qui brûle dans un désert de sel, devant une foule', note: 'Regarde, ou prends la torche et allume où tu veux, quand tu veux. L’effigie est une vraie charpente : ce qui brûle casse et tombe.' },
    boule: { titre: 'Boule de feu', sous: 'une coquille de flammes en volume', voir: 'Une boule de feu qui bout et lance des flammes dans toutes les directions, sur fond noir', note: 'Sans pesanteur : l’air chaud fuit le cœur dans toutes les directions. Chaque réaction part dans la direction locale des flammes, même sous la boule.' },
  };
  const OUT = {
    souffle: 'Souffler · glisse sur le feu pour l’attiser et le coucher',
    eau: 'Eau · vise puis lâche : la flamme recule, la vapeur monte',
    essence: 'Essence · vise puis lâche : une flambée brève qui court',
    petard: 'Pétard · la mèche grésille, puis il éclate',
    sels: 'Sels · chaque élément colore la flamme de ses raies',
    lycopode: 'Lycopode · un nuage de spores qui s’embrase en anneau',
    comete: 'Comète · un cœur de magnésium blanc qui sème des étincelles',
    buches: 'Bûches · glisse pour déplacer, touche pour retourner',
    lancer: 'Lancer · vise puis lâche ; reprends du doigt ce qui est dans le feu',
    torche: 'Torche · touche ce que tu veux enflammer',
  };
  if (!SCENES[r.scene]) r.scene = 'foyer';

  /* le moteur */
  const son = window.FEU_SON ? window.FEU_SON.creer() : null;
  const m = window.FEU.creer($('scene'), Object.assign({}, r, { son, quandMicro: (on, msg) => { micActif = on; montrer(); if (msg) dire(msg); } }));
  window.__feu = m; // pour les essais
  setTimeout(() => { $('attente').style.opacity = 0; }, 300);
  const tiroir = window.FEU_OBJETS ? window.FEU_OBJETS.creer(m, { son, dire: (t, ms) => dire(t, ms) }) : null;
  window.__tiroir = tiroir;
  if (tiroir) tiroir.choisir(r.objet);

  let micActif = false, bulleT = 0;
  function dire(t, ms) { const b = $('bulle'); b.textContent = t; b.style.opacity = 1; clearTimeout(bulleT); bulleT = setTimeout(() => { b.style.opacity = 0; }, ms || 3800); }

  function regler(o) { Object.assign(r, o); Object.assign(memo, o); garder(); m.regler(o); montrer(); }

  const SP = window.FEU_SPECTRE;
  function montrer() {
    const S = SCENES[r.scene];
    $('tTitre').textContent = S.titre; $('tSous').textContent = S.sous;
    $('scene').setAttribute('aria-label', S.voir);
    if (r.outil === 'buches' && r.scene !== 'foyer') { r.outil = 'souffle'; }
    if (window.FEU_PAGE && window.FEU_PAGE.quandChange) window.FEU_PAGE.quandChange();
  }
  async function micro() {
    if (micActif) { await m.souffleMicro(false); micActif = false; montrer(); return; }
    const res = await m.souffleMicro(true, window.FEU_SON && window.FEU_SON.Souffle);
    micActif = !!res.actif; montrer();
    if (!res.actif && res.erreur) dire(res.erreur, 4500); else if (res.actif) dire('Souffle doucement vers l’appareil.', 2500);
  }
  function rallumer() { m.regler({ scene: r.scene === 'foyer' ? 'front' : 'foyer' }); m.regler({ scene: r.scene }); }
  let enPause = false;
  const pause = (v) => { enPause = v === undefined ? !enPause : !!v; m.regler({ pause: enPause }); };
  let sonActif = false;
  const majSon = (on) => { sonActif = on; if (son) son.allumer(on); };
  montrer();

  /* le doigt sur le feu */
  const sc = $('scene');
  const pos = (e) => { const b = sc.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  let actif = null;
  /* le doigt va au moteur, sauf avec l'outil « Lancer » : il vise, lâche et reprend les choses du tiroir */
  let chez = m;
  sc.addEventListener('pointerdown', (e) => {
    if (actif !== null && actif !== e.pointerId) return;   // un seul doigt à la fois
    actif = e.pointerId;
    try { sc.setPointerCapture(e.pointerId); } catch (err) { /* rien */ }
    const j = jeuActif();
    chez = tiroir && r.outil === 'lancer' && tiroir.possible() ? tiroir : j && j.prend() ? j : m;
    const [x, y] = pos(e); chez.pointeur('bas', x, y, e.timeStamp);
    veiller();
  });
  sc.addEventListener('pointermove', (e) => { if (e.pointerId !== actif) return; const [x, y] = pos(e); chez.pointeur('bouge', x, y); });
  const fin = (type) => (e) => { if (e.pointerId !== actif) return; actif = null; const [x, y] = pos(e); chez.pointeur(type, x, y, e.timeStamp); };
  sc.addEventListener('pointerup', fin('haut'));
  sc.addEventListener('pointercancel', fin('annule'));

  /* immersion : les commandes s'effacent après un moment sans geste sur elles */
  let calme = 0;
  const reveil = () => { document.body.classList.remove('calme'); clearTimeout(calme); calme = setTimeout(() => { document.body.classList.add('calme'); }, 6000); };
  ['pointermove', 'pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, reveil, { passive: true }));
  reveil();

  /* l'écran reste allumé pendant la contemplation (si le navigateur le permet) */
  let verrou = null;
  async function veiller() { try { if (!verrou && navigator.wakeLock && !document.hidden) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } } catch (e) { verrou = null; } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && verrou === null && memo.vu) veiller(); if (document.hidden && micActif) { micActif = false; montrer(); } });
  memo.vu = 1;

  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const act = (id) => { if (window.FEU_PAGE.menu) window.FEU_PAGE.menu.actionner(id); };
    if (e.key === ' ') { e.preventDefault(); act('pause'); }
    else if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey) act('photo');
    else if (e.key === 'f' || e.key === 'F') act('plein');
    else if (e.key === 'm' || e.key === 'M') act('son');
    else if (/^[1-3]$/.test(e.key)) regler({ scene: ['foyer', 'front', 'boule'][+e.key - 1] });
  });
  /* les scènes à structures (géant, atelier, épreuves) : chacune s'enregistre dans jeux[scène], on entre et on sort avec la scène */
  const jeux = {}; let jeu = null;
  const jeuActif = () => jeu;
  function changerDeJeu(id) {
    const neuf = jeux[id] || null;
    if (jeu) { try { jeu.sortir(); } catch (e) { console.warn(e); } }
    jeu = neuf;
    if (jeu) { try { jeu.entrer(id); } catch (e) { console.warn(e); } }
  }
  m.sur('scene', (id) => changerDeJeu(id));
  window.FEU_PAGE = { jeux, jeu: jeuActif, demarrerJeu: () => changerDeJeu(r.scene), son, tiroir, m, r, regler, SCENES, OUT, SP, dire, micro, micActif: () => micActif, rallumer, pause, enPause: () => enPause, sonActif: () => sonActif, majSon };
})();
