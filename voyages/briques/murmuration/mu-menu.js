/* La murmuration · les menus communs (../menu). Les commandes du moteur restent dans les « coulisses » (MU.coulisses) : ici on les
   actionne, on lit leur état, et on sort leurs panneaux dans des feuilles. Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const MU = window.MU, MENU = window.MENU;
  if (!MU || !MENU || !MU.coulisses) return;
  const $ = MU.$;
  const clic = (s) => { const b = $(s); if (b) b.click(); };
  const outilEl = (titre) => $('footer button[title="' + titre + '"]');
  const E = () => MU.etat();
  const J = () => window.MUJournee && window.MUJournee.actif;
  const vol = () => !!(window.MUVol && window.MUVol.actif);
  const fini = () => document.body.classList.contains('finj');
  const nuees = () => MU.lieu === 'marais' || MU.lieu === 'plage';
  const enVue = () => nuees() && !E().labo && !J();

  /* ── les icônes propres à la nuée sont dans mn-icones.js ── */

  /* ── action : d'un coup, à la bonne commande ── */
  const agir = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire }, plus);
  const sur = (id, nom, icone, sel, plus) => agir(id, nom, icone, () => clic(sel), plus);
  const glisser = (id, nom, icone, sel, texte, plus) => Object.assign({ id, nom, icone, type: 'curseur', pas: 'any',
    min: () => +$(sel).min || 0, max: () => +$(sel).max || 1, lire: () => +$(sel).value,
    ecrire: (v) => { const r = $(sel); r.value = v; r.dispatchEvent(new Event('input')); }, texte }, plus);

  const LIEUX = [{ id: 'marais', nom: 'Le marais', icone: 'oiseau' }, { id: 'plage', nom: 'La plage', icone: 'horizon' },
    { id: 'verger', nom: 'Le verger de juin', icone: 'soleil' }, { id: 'pre', nom: 'Le pré d’automne', icone: 'lieux' }];
  function aller(id) {
    if (J()) window.MUJournee.arreter(false);
    if (vol()) window.MUVol.sortir();
    if (E().labo) clic('#quit');
    if (E().musee) clic('#exit');
    if (N) N.fermerFeuille();
    if (id === 'journee') { MU.aller('marais'); window.MUJournee.lancer(); }
    else MU.aller(id);
    if (N) N.rafraichir();
  }
  const lieux = () => ({ id: 'lieux', nom: 'Lieux', icone: 'lieux', type: 'choix', choix: LIEUX, lire: () => MU.lieu, ecrire: aller });

  /* ── la rangée du bas, selon l'écran ── */
  const outil = (id, nom, icone, titre) => ({ id, nom, icone, type: 'outil', lire: () => E().outil === titre, ecrire: () => outilEl(titre).click() });
  function labo() {
    const resultats = !$('#results').hidden;
    if (resultats) return [
      glisser('instant', 'Instant', 'chrono', '#clock', () => $('#moment').textContent, { pas: 1 }),
      { id: 'volet', nom: 'Les deux vols', icone: 'deux', type: 'choix', choix: [{ id: 'split', nom: 'Volet A / B' }, { id: 'print', nom: 'Estampe' }], lire: () => ($('#print').classList.contains('on') ? 'print' : 'split'), ecrire: (v) => clic('#' + v) },
      sur('ecart', 'Écart', 'ecart', '#first'),
      { id: 'suivre', nom: 'Suivre', icone: 'suivre', type: 'bascule', lire: () => $('#follow').classList.contains('on'), ecrire: () => clic('#follow'), visible: () => !$('#follow').hidden },
      sur('origine', 'Origine', 'origine', '#source'),
      agir('enquete', 'Enquête', 'enquete', () => { clic('#inspect'); panneau('#facts', 'Qui a remarqué quoi ?', 'enquete'); }),
      agir('estampe', 'Réglages', 'reglages', () => { clic('#adjust'); panneau('#options', 'Deux trajectoires', 'estampe'); }),
      sur('png', 'Image PNG', 'emporter', '#saveInk', { visible: () => !$('#saveInk').hidden }),
      sur('quitter', 'Quitter', 'fermer', '#quit')];
    if ($('#choices').hidden) return [sur('quitter', 'Quitter', 'fermer', '#quit')];
    return [
      sur('ici', 'Mon instant', 'coche', '#here'), sur('bordure', 'Bordure', 'bordure', '#edge'), sur('coude', 'Coude', 'coude', '#bend'),
      sur('pique', 'Piqué', 'faucon', '#stoop'), sur('surprise', 'Surprise', 'hasard', '#gift'),
      glisser('hesitation', 'Hésitation', 'hesitation', '#lag', (v) => Math.round(v * 1000 / 30) + ' ms', { pas: 1 }),
      sur('calculer', 'Calculer', 'calculer', '#compute'), sur('temoin', 'Témoin', 'temoin', '#zero'),
      sur('quitter', 'Quitter', 'fermer', '#retreat')];
  }
  function musee() {
    return [
      sur('direct', 'Direct', 'direct', '#exit'),
      { id: 'angles', nom: 'Angles', icone: 'angles', type: 'groupe', elements: [
        sur('rive', 'La rive', 'horizon', '#watch'), sur('profil-vol', 'De profil', 'oiseau', '#quarter'), sur('plongee', 'Plongée', 'pique', '#dive'),
        sur('travelling', 'Travelling', 'camera', '#travel'), sur('oeilvent', 'Œil du vent', 'regarder', '#magic'),
        sur('fenetre', () => $('#mark').textContent, 'recentrer', '#mark')] },
      { id: 'camera', nom: 'Caméra', icone: 'camera', type: 'choix',
        choix: [{ id: 'locked', nom: 'Verrouiller' }, { id: 'move', nom: 'Déplacer' }, { id: 'orbit', nom: 'Orbite' }, { id: 'focus', nom: 'Approcher un oiseau' }],
        lire: () => (E().verrou ? 'locked' : E().orbite ? 'orbit' : E().approche ? 'focus' : 'move'), ecrire: (v) => clic('#' + v) },
      glisser('moment', 'Instant', 'chrono', '#scrub', () => $('#stamp').textContent),
      { id: 'os', nom: 'Sous les plumes', icone: 'squelette', type: 'bascule', lire: () => E().os, ecrire: () => clic('#bones') },
      sur('triptyque', 'Triptyque', 'triptyque', '#png'),
      { id: 'intervalle', nom: 'Écart', icone: 'intervalle', type: 'choix', choix: () => Array.from($('#interval').options).map((o) => ({ id: o.value, nom: o.text })), lire: () => $('#interval').value, ecrire: (v) => { $('#interval').value = v; } },
      sur('reprendre', 'Reprendre ici', 'reprendre', '#branch')];
  }
  function bas() {
    if (E().labo) return labo();
    if (E().musee) return musee();
    if (J()) return [agir('arreter', 'Arrêter', 'fermer', () => window.MUJournee.arreter(false)), lieux()];
    if (fini()) return [agir('rejouer', 'Rejouer', 'reprendre', () => clic('#finj #rejouer')), agir('fin-rive', 'La rive', 'horizon', () => clic('#finj #fin-rive')), lieux()];
    if (vol()) return [sur('atterrir', 'La rive', 'horizon', '#vol-rive'),
      { id: 'stable', nom: 'Horizon stable', icone: 'temoin', type: 'bascule', lire: () => window.MUVol.stable, ecrire: () => clic('#vol-stable') }, lieux()];
    if (MU.lieu === 'verger') return [
      sur('approcher', 'Approcher', 'approcher', '#approcher', { visible: () => MU.lieux.verger.cadrage() !== 'branche' }),
      sur('eloigner', 'Reculer', 'eloigner', '#reculer', { visible: () => MU.lieux.verger.cadrage() !== 'verger' }),
      agir('taper', 'Taper des mains', 'surprise', () => MU.lieux.verger.clap()), lieux()];
    if (MU.lieu === 'pre') return [agir('taper', 'Taper des mains', 'surprise', () => MU.lieux.pre.envol()), lieux()];
    if (E().spectacle) return [sur('fin', 'Fin du spectacle', 'fermer', '#endShow'), sur('main', 'Rendre la main', 'guider', '#pilot'), lieux()];
    return [
      outil('trouee', 'Trouée', 'trouee', 'Trouée'), outil('guider', 'Guider', 'guider', 'Guider'), outil('regarder', 'Tourner', 'regarder', 'Vue'),
      outil('suivre', 'Suivre', 'suivre', 'Suivre'), outil('lacher', 'Lâcher', 'lacher', 'Lâche'),
      agir('faucon', () => $('#hunt').textContent, 'faucon', () => clic('#hunt'), { actif: () => E().faucon === 2 || E().outil === 'Faucon' }),
      agir('prise', () => (E().prise ? $('#take').textContent.replace('●', '').trim() : 'Prise'), 'prise', () => clic('#take'), { actif: () => E().prise > 0 }),
      sur('voler', 'Voler', 'voler', '#voler', { visible: () => MU.lieu === 'marais' }),
      lieux()];
  }

  /* ── les panneaux du moteur en feuilles : on les sort des coulisses, on les y remet en fermant ── */
  let ouverte = null;
  function panneau(sel, titre, id, avant) {
    const n = $(sel);
    if (!n) return;
    if (ouverte === id) { N.fermerFeuille(); return; }
    N.fermerFeuille();
    const suivre = new MutationObserver(() => { if (n.hidden) N.fermerFeuille(); });
    const f = N.feuille({ id, titre, cote: 'gauche', contenu: (h) => { n.hidden = false; if (avant) avant(h); h.appendChild(n); },
      fermer: () => { suivre.disconnect(); ouverte = null; n.hidden = true; MU.coulisses.appendChild(n); } });
    ouverte = id;
    suivre.observe(n, { attributes: true, attributeFilter: ['hidden'] });
    return f;
  }
  const bouton = (parent, texte, id, faire) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mu-bouton mu-large'; b.textContent = texte; b.setAttribute('data-mn', id); b.addEventListener('click', faire); parent.appendChild(b); return b; };

  /* le grand panneau « Réglages et carnet » du moteur, partagé entre Carnet, Musée et Expert */
  const carnet = document.createElement('div'), pageMusee = document.createElement('div'), expert = document.createElement('div');
  for (const [n, id] of [[carnet, 'mu-carnet'], [pageMusee, 'mu-musee'], [expert, 'mu-expert']]) { n.id = id; n.className = 'mu-panneau'; n.hidden = true; MU.coulisses.appendChild(n); }
  {
    let ou = carnet, h2 = 0;
    for (const x of Array.from($('#settings').childNodes)) {
      if (x.nodeName === 'H2') { h2++; ou = h2 === 1 ? carnet : h2 === 2 ? pageMusee : expert; const t = document.createElement('h3'); t.textContent = x.textContent; ou.appendChild(t); x.remove(); }
      else if (x.nodeName === 'DETAILS' && h2 > 2) carnet.appendChild(x);
      else ou.appendChild(x);
    }
  }
  function ouvrirMusee() {
    panneau('#mu-musee', 'Le musée', 'musee', (h) => {
      const d = document.createElement('div');
      /* depuis le musée, on repasse d'abord par le direct : la scène laissée en attente n'est pas perdue */
      const ouvrir = (cmd) => { N.fermerFeuille(); if (E().musee) clic('#exit'); if (cmd === '#window' && !nuees()) aller('marais'); clic(cmd); N.rafraichir(); };
      bouton(d, 'Revoir ma prise', 'revoir', () => ouvrir('#museum')).hidden = !E().prisegardee;
      bouton(d, 'Entre deux ailes', 'entre', () => ouvrir('#window'));
      h.appendChild(d);
    });
  }
  function ouvrirSpectacles() {
    panneau('#stage', 'Spectacles', 'spectacles', (h) => {
      const d = document.createElement('div');
      bouton(d, 'Une journée entière', 'journee', () => aller('journee'));
      h.appendChild(d);
    });
  }
  function ouvrirExpert() {
    panneau('#mu-expert', 'Expert', 'expert', (h) => {
      if (!window.MUMesure) return;
      const d = document.createElement('div');
      bouton(d, 'Mesurer la fluidité', 'mesurer', () => { N.fermerFeuille(); clic('#mesurer'); });
      h.appendChild(d);
    });
  }
  /* un spectacle choisi depuis un autre lieu : on revient d'abord à la nuée */
  for (const s of ['#silver', '#ember', '#natural', '#lit']) $(s).addEventListener('click', () => { if (!nuees()) aller('marais'); }, true);
  const gauche = [
    agir('spectacles', 'Spectacle', 'spectacle', ouvrirSpectacles, { visible: () => !E().labo && !E().musee }),
    agir('musee', 'Musée', 'musee', ouvrirMusee, { visible: () => !E().labo }),
    agir('plume', 'La plume', 'plume', () => { if (E().labo) return; if (!nuees()) aller('marais'); if (vol()) window.MUVol.sortir(); if (J()) window.MUJournee.arreter(false); clic('#quill'); }, { actif: () => E().labo }),
    agir('carnet', 'Carnet', 'carnet', () => panneau('#mu-carnet', 'Carnet', 'carnet')),
    agir('expert', 'Expert', 'expert', ouvrirExpert, { visible: () => !E().labo && !E().musee })
  ];

  /* ── le temps passé dans le lieu, et l'heure du marais ── */
  let secondes = 0, ici = MU.lieu;
  setInterval(() => { if (document.hidden) return; if (MU.lieu !== ici) { ici = MU.lieu; secondes = 0; } else if (!E().pause) secondes++; }, 1000);
  const heure = () => {
    if (MU.lieu !== 'marais' || E().labo || E().musee) return '';
    const m = Math.round(16 * 60 + 40 + MU.nuee().hour * 80);
    return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0');
  };
  const enCours = () => $('#run').textContent === 'Pause';
  const resultats = () => E().labo && !$('#results').hidden;
  const temps = {
    pause: {
      visible: () => !E().labo || resultats(),
      lire: () => (E().labo ? !enCours() : E().musee ? !E().joue : E().pause),
      ecrire: (v) => { if (E().labo) { if (enCours() === v) clic('#run'); } else if (E().musee) { if (E().joue === v) clic('#play'); } else if (E().pause !== v) (outilEl('Pause') || outilEl('Reprise')).click(); }
    },
    vitesse: {
      visible: () => !E().labo || resultats(),
      choix: () => (E().labo ? Array.from($('#rate').options).map((o) => ({ id: +o.value / 30, nom: o.text })) : [{ id: 0.2, nom: 'Très lent' }, { id: 0.5, nom: 'Lent' }, { id: 1, nom: 'Normal' }, { id: 2, nom: 'Rapide' }]),
      lire: () => (E().labo ? +$('#rate').value / 30 : E().lent ? 0.2 : MU.vitesseChoisie),
      ecrire: (v) => { if (E().labo) { $('#rate').value = String(Math.round(v * 30)); return; } if (E().lent) MU.$('footer button[title="⅕ ×"]').click(); MU.vitesseChoisie = v; }
    },
    avancer: { faire: () => clic(E().labo ? '#goNext' : '#next'), visible: () => E().musee || resultats() },
    reculer: { faire: () => clic(E().labo ? '#goBack' : '#back'), visible: () => E().musee || resultats() },
    chrono: () => (resultats() ? $('#moment').textContent : E().musee ? $('#stamp').textContent : secondes),
    heure
  };

  let N = null;
  N = MENU.creer({
    module: 'murmuration', nom: 'La Murmuration', icone: 'oiseau',
    peau: { matiere: 'verre', accent: '#ffdfaa', fond: '#1f1b22', trait: '#fff4df' },
    vue: {
      zoom: { faire: (f) => (MU.lieu === 'verger' ? clic(f > 1 ? '#approcher' : '#reculer') : MU.zoomer(f)), visible: () => !E().labo && MU.lieu !== 'pre' && !J() },
      recentrer: { visible: () => MU.lieu !== 'pre' && !J(), faire: () => {
        if (E().labo) return clic('#centerInk');
        if (E().musee) return clic('#mark');
        if (MU.lieu === 'verger') return MU.lieux.verger.cadrer('verger');
        if (vol()) window.MUVol.sortir();
        if (window.MUVol) window.MUVol.finSurvol();
        outilEl('Rive').click();
      } },
      photo: () => MU.photo(),
      neon: { lire: () => E().neon > 0, ecrire: (v) => MU.neon(v), visible: () => enVue() && !E().musee },
      oeil: (cache) => { document.getElementById('ui').hidden = cache; const f = document.getElementById('finj'); if (f) f.style.visibility = cache ? 'hidden' : ''; }
    },
    son: MU.sons && {
      muet: { lire: () => !MU.sons.actif, ecrire: (v) => MU.sons.activer(!v) },
      volume: { lire: () => volume, ecrire: (v) => { volume = v; if (MU.sons.moteur) MU.sons.moteur.volume(0.85 * v); } }
    },
    temps,
    reglages: [
      { id: 'compteur', nom: 'Compter les oiseaux', icone: 'calculer', type: 'bascule', lire: () => E().rive, ecrire: () => clic('#numbers') },
      { id: 'trainees', nom: 'Traînées de néon', icone: 'neon', type: 'bascule', lire: () => E().trainees, ecrire: () => clic('#trail') },
      { id: 'horizon', nom: 'Horizon stable en vol', icone: 'horizon', type: 'bascule', lire: () => !!(window.MUVol && window.MUVol.stable), ecrire: () => clic('#vol-stable') }
    ],
    gauche, bas,
    scene: () => MU.lieu, aller
  });
  let volume = 1;
  /* « Économie » des réglages généraux : ce module n'a qu'un niveau, la définition la plus basse de son juge est imposée */
  const images = (v) => MU.definition(v.qualite === 'eco' ? 0.75 : 0);
  MENU.sur('general', images);
  if (MENU.general.lire().qualite === 'eco') images(MENU.general.lire());
  MU.ecouter('lieu', () => setTimeout(() => N.rafraichir(), 0));
})();
