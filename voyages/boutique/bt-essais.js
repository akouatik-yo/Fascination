/* Voyages · boutique — le « Registre des essais » : pendant la période de tests, le registre posé sur le comptoir (recoin gs-comptoir, point « registre »)
   ouvre la liste de TOUS les modules installés, éveillés ou non dans le décor, avec un bouton qui ouvre chacun par la mécanique habituelle
   (même entrée, même retour : languette, bouton retour d'Android, voyagesBack du module).
   La liste suit le catalogue (scenes/modules.json + notes.json, tels que bt-scenes.js les assemble) : un module ajouté apparaît tout seul.
   Pour couper l'accès quand les tests seront finis : ACCES_TEST = false (ci-dessous). */
(function () {
  'use strict';
  const ACCES_TEST = true;
  const BT = window.BT, { $, el } = BT;
  const E = (BT.essais = { ouvert: false, actif: ACCES_TEST });
  const POINT = 'registre';

  // les modules installés : tout ce que le catalogue sait ouvrir (les endormis sans page n'y sont pas)
  /* un module à plusieurs portes dans le décor (le labo : microscopes, paillasse, étuve) n'a qu'une ligne ici, par sa porte principale */
  const PRINCIPALE = { paillasse: 'paillasse' };
  E.liste = () => {
    const notes = (BT.D && BT.D.notes) || {};
    return Array.from(BT.modules.catalogue.values()).filter((m) => !m.futur && m.chemin && !(PRINCIPALE[m.chemin] && m.hash !== PRINCIPALE[m.chemin])).map((m) => {
      const n = notes[m.id] || {};
      return { m, titre: n.titre || m.nom || m.id, texte: n.texte || '', porte: !!m.hash && !PRINCIPALE[m.chemin] };
    });
  };

  E.surPoint = (pt) => {
    if (!ACCES_TEST || pt.id !== POINT) return false;
    setTimeout(() => E.ouvrir(pt), 260); return true;
  };

  E.ouvrir = (pt) => {
    const V = BT.vue; if (E.ouvert || V.occupe || BT.modules.courant || BT.modules.present) return;
    E.ouvert = true; E.pt = pt;
    let fond = $('#essais'); if (!fond) { fond = el('div', '', document.body); fond.id = 'essais'; }
    fond.textContent = ''; fond.classList.add('visible');
    const livre = el('div', 'essais-livre', fond), tete = el('div', 'essais-tete', livre);
    el('h2', '', tete, 'Registre des essais');
    el('p', '', tete, 'Pendant les tests, chaque module installé s’ouvre d’ici, qu’il soit éveillé ou non dans le décor.');
    const liste = el('div', 'essais-liste', livre);
    for (const it of E.liste()) {
      const l = el('div', 'essais-ligne' + (it.porte ? ' porte' : ''), liste);
      if (it.m.vignette) { const im = el('img', 'essais-vig', l); im.src = it.m.vignette; im.alt = ''; im.draggable = false; im.addEventListener('error', () => im.remove()); }
      else el('span', 'essais-vig mono', l, it.titre.replace(/^(Le |La |Les |L’|L')/i, '').charAt(0).toUpperCase());
      const t = el('div', 'essais-txt', l); el('b', '', t, it.titre);
      if (it.porte) el('i', '', t, 'une entrée de ' + ({nimbus:'Nimbus', resonance:'Résonance'}[it.m.chemin] || 'son module'));
      const b = el('button', 'essais-ouvrir', l, 'Ouvrir'); b.type = 'button';
      b.addEventListener('click', (e) => { e.stopPropagation(); E.entrer(it.m.id); });
    }
    const x = el('button', 'bouton b-fermer', livre); x.type = 'button'; x.setAttribute('aria-label', 'Fermer'); x.appendChild(BT.svg(BT.icones.fermer));
    x.addEventListener('click', E.fermer); fond.addEventListener('click', (e) => { if (e.target === fond) E.fermer(); });
    BT.son.jouer('froisse', { niveau: 0.35 });
  };

  E.fermer = () => { if (!E.ouvert) return; E.ouvert = false; const f = $('#essais'); if (f) f.classList.remove('visible'); };

  E.entrer = async (id) => {
    const pt = E.pt; E.fermer(); if (!pt) return;
    await BT.attendre(120);
    BT.son.eveiller && BT.son.eveiller();
    // même mécanique d'ouverture que la boutique, avec l'entrée par défaut (zoom sur le registre) : les entrées sur mesure sont liées à l'objet de chaque module
    await BT.modules.ouvrir(id, pt, { crochet: BT.entrees.zoom });
  };
})();
