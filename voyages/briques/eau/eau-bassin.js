/* L'Eau — « Le bassin » : un long canal de laboratoire vu de profil, dans la coque commune.
   Hôte de canal-vue.js (la vitre, l'eau, la règle ; V.dessiner à chaque image) et de canal-instruments.js (sondes, traceurs, vitesses, Iribarren ;
   I.enregistrer à chaque image), branché sur le noyau 1D de briques/houle (HOULE.creer avec un FOND à ny = 1, batteurs, tsunami de laboratoire).
   Les sept bassins sont ceux de EAU_LIEUX ; les expériences guidées de EAU_EXPERIENCES passent par `appliquer(action)` et `lire(cle)`.
   Point d'accroche du rendu de l'eau (agent B) : tout passe par `V.dessiner(champs, t, dt)` ; une couche d'instruments se range dans V.couches.
   Pour changer le rendu, retoucher canal-vue.js : cet espace ne dessine rien lui-même. */
(function (g) {
  'use strict';
  const fr = (v, n) => (+v).toFixed(n == null ? 1 : n).replace('.', ',');
  const BATTEURS = [['houle', 'Houle'], ['solitaire', 'Onde solitaire'], ['onde-N', 'Onde en N'], ['soulevement', 'Fond qui se soulève'], ['groupe', 'Vague scélérate'], ['impulsion', 'Coup de volet']];

  function creer(ctx) {
    const { hote, E, EAU } = ctx, ui = EAU.ui, h = ui.h, L = g.EAU_LIEUX;
    const canvas = h('canvas', 'eau-cv eau-bassin', '', { 'aria-label': 'Un canal de laboratoire vu de profil, avec une vague' });
    hote.appendChild(canvas);
    const surTaille = () => { if (V) V.redimensionner(); }; window.addEventListener('resize', surTaille);
    const S = { id: null, lieu: null, bat: { type: 'houle', H: 0.3, T: 6 }, pause: false, vitesse: 1, ralenti: true, vEff: 1, tSeul: 0, camera: 'suivi', pret: false, mort: false };
    let H = null, V = null, I = null, fond = null, cfgV = null, hall = null, lect = null, tLect = 0, echelle = 1, tNoyau = 0, derniers = null, tAttente = 0;
    const ids = L.bassins;

    function batteurPar(lieu) { const b = Object.assign({}, lieu.batteurDefaut || { type: 'houle', H: 0.3, T: 6 }); if (b.type === 'solitaire' && b.H < 0.2) b.H = 0.2; return b; }   // à l'ouverture, une onde qu'on voit (les 6 cm de la loi de Green se lancent par l'expérience)
    function monter(id) {
      const lieu = L.lieu(ids.indexOf(id) >= 0 ? id : ids[1]);
      if (H) { try { H.detruire(); } catch (x) { /* rien */ } }
      S.id = lieu.id; S.lieu = lieu; fond = L.fond1D(lieu);
      H = HOULE.creer({ fond, qualite: 'auto' });   // zone du batteur : celle du noyau (5 profondeurs ; 4 m affaiblissait l'onde de moitié)
      H.vitesse = S.vitesse;
      S.bat = batteurPar(lieu);
      if (!V) {
        cfgV = { fond, niveau: 0, decor: hall, batteur: S.bat, res: Math.max(0.35, Math.min(1, 0.55 * echelle)) };
        V = CANAL_VUE.creer(canvas, cfgV);
        I = CANAL_INSTRUMENTS.creer(V, { fond, niveau: 0, batteur: S.bat, noyau: H });
        V.etat.outil = 'sonde';
      } else {
        cfgV.batteur = S.bat; V.fond(fond, 0); I.effacer(); I.regler(S.bat);
        I.etat.t = 0;
      }
      // le noyau est la source ; `noyau` des instruments pointe sur le nouveau pilote
      H.pret.then(() => { if (S.mort) return; if (S.ralenti) H.fenetre('auto'); H.batteur(S.bat); S.pret = true; });
      S.pret = false; tAttente = 0; S.camera = 'suivi'; V.regler({ suivi: true });
      lieuxListe.forEach((l) => { l.actif = l.id === lieu.id; });
      EAU.ecrire('bassin', lieu.id);
    }
    function lancer(b) {
      S.bat = Object.assign({}, b); cfgV.batteur = S.bat; I.regler(S.bat); I.effacer && 0;
      if (H) H.batteur(S.bat);
      tAttente = 0;
    }
    function calme() { if (H) H.batteur(null); S.bat = Object.assign({}, S.bat, { H: 0 }); cfgV.batteur = S.bat; I.regler(S.bat); }
    const defauts = { houle: { H: 0.3, T: 6 }, solitaire: { H: 0.3 }, 'onde-N': { H: 0.12, retrait: 1 }, soulevement: { x: 12, largeur: 10, hauteur: 0.25, duree: 1.0 }, groupe: { H: 0.25, T: 2.2, xFoyer: 60, tFoyer: 40 }, impulsion: { H: 0.1, duree: 1.5 } };
    function camera(c) {
      S.camera = c; if (!fond || !V) { S.camVoulue = c; return; } const Lx = fond.nx * fond.dx;
      if (c === 'suivi') V.regler({ suivi: true, fenetre: 18 });
      else if (c === 'ensemble') V.regler({ suivi: false, fenetre: Lx, centre: Lx / 2 });
      else V.regler({ suivi: false, fenetre: 18, centre: Lx * 0.85 });
    }

    // ───────────── panneaux ─────────────
    function panneau(onglet, r) {
      if (onglet === 'regarder') {
        const v = ui.sect('Vue');
        v.appendChild(ui.puces([['suivi', 'Suit l’onde'], ['ensemble', 'Tout le canal'], ['plage', 'Sur la plage']], S.camera, camera));
        v.appendChild(ui.puces([['auto', 'Hauteurs : auto'], [1, '×1'], [2, '×2'], [4, '×4']], V.etat.exag, (x) => V.regler({ exag: x })));
        v.appendChild(ui.note('La vitre est un vrai canal de 100 m, vu de côté. Les hauteurs sont agrandies si la vague est petite : le coefficient est écrit en bas à gauche.'));
        v.appendChild(ui.rang({ nom: 'Définition de l’eau', min: 0.35, max: 1, pas: 0.05, val: V.etat.res, fmt: (x) => Math.round(x * 100) + ' %', change: (x) => V.regler({ res: x }) }));
        r.appendChild(v);
        const t = ui.sect('Temps');
        t.appendChild(ui.puces([[0.25, '× 0,25'], [0.5, '× 0,5'], [1, 'normal'], [2, '× 2']], S.vitesse, (x) => { S.vitesse = x; }));
        t.appendChild(ui.boutons([[S.ralenti ? 'Vitesse réelle' : 'Au ralenti', (b) => { S.ralenti = !S.ralenti; H.fenetre(S.ralenti ? 'auto' : null); b.textContent = S.ralenti ? 'Vitesse réelle' : 'Au ralenti'; }]]));
        t.appendChild(ui.note('Au ralenti, une fenêtre de particules montre la lèvre qui se jette, comme une caméra rapide de laboratoire. Si ton appareil ne suit pas, passe en vitesse réelle : la vague est alors dessinée sans cette fenêtre.'));
        t.appendChild(ui.boutons([[S.pause ? 'Reprendre' : 'Pause', (b) => { S.pause = !S.pause; H.pause(S.pause); b.textContent = S.pause ? 'Reprendre' : 'Pause'; }], ['Remettre au repos', () => { H.redemarrer(); H.batteur(S.bat.H ? S.bat : null); I.effacer(); }]]));
        r.appendChild(t);
        const e = ui.sect('Tsunami', 'Les laboratoires fabriquent un tsunami en soulevant le fond d’un coup. Regarde la surface se lever, puis la vague très longue avancer.');
        e.appendChild(ui.boutons([['Soulever le fond', () => { evenement('tsunami'); E.tiroir(null); }, true], ['Lire la fiche', () => EAU.atlas && EAU.atlas.fiche('tsunami')]]));
        r.appendChild(e);
      } else if (onglet === 'faconner') {
        const b = ui.sect('Fabriquer une vague', 'Choisis le batteur, règle la hauteur, puis lance-le.');
        b.appendChild(ui.puces(BATTEURS, S.bat.type, (t) => { S.bat = Object.assign({}, defauts[t], { type: t }); r.innerHTML = ''; r.appendChild(h('h3', '', 'Façonner')); panneau('faconner', r); }));
        const t0 = S.bat.type;
        if (t0 !== 'soulevement') b.appendChild(ui.rang({ nom: 'Hauteur', min: 0.04, max: 0.8, pas: 0.01, val: S.bat.H || defauts[t0].H || 0.2, fmt: (x) => fr(x, 2) + ' m', change: (x) => { S.bat.H = x; } }));
        else { b.appendChild(ui.rang({ nom: 'Soulèvement', min: 0.05, max: 0.6, pas: 0.01, val: S.bat.hauteur, fmt: (x) => fr(x, 2) + ' m', change: (x) => { S.bat.hauteur = x; } })); b.appendChild(ui.rang({ nom: 'Largeur', min: 2, max: 25, pas: 1, val: S.bat.largeur, fmt: (x) => Math.round(x) + ' m', change: (x) => { S.bat.largeur = x; } })); b.appendChild(ui.rang({ nom: 'Position', min: 4, max: 40, pas: 1, val: S.bat.x, fmt: (x) => Math.round(x) + ' m', change: (x) => { S.bat.x = x; } })); }
        if (S.bat.T != null && t0 !== 'groupe') b.appendChild(ui.rang({ nom: 'Période', min: 2, max: 12, pas: 0.5, val: S.bat.T, fmt: (x) => fr(x) + ' s', change: (x) => { S.bat.T = x; } }));
        b.appendChild(ui.boutons([['Lancer', () => { lancer(S.bat); E.tiroir(null); }, true], ['Calme', () => calme()]]));
        r.appendChild(b);
        r.appendChild(ui.note('Le fond du bassin se change dans « Lieux » : sept profils (plat, plages 1:5, 1:20, 1:50, marche, barre, mur).'));
      } else if (onglet === 'mesurer') {
        const o = ui.sect('Instruments', 'Choisis un outil, puis touche l’eau : une sonde trace la hauteur dans le temps, un capteur lit la pression, les traceurs montrent les orbites.');
        o.appendChild(ui.puces([['sonde', 'Sonde'], ['pression', 'Pression'], ['traceurs', 'Traceurs']], V.etat.outil, (x) => { V.etat.outil = x; }));
        o.appendChild(ui.bascule('Courbes des sondes', I.afficher.courbes, (x) => { I.afficher.courbes = x; }));
        o.appendChild(ui.bascule('Champ de vitesses', I.afficher.vitesses, (x) => { I.afficher.vitesses = x; }, 'Comme la vélocimétrie des laboratoires.'));
        o.appendChild(ui.bascule('Nombre d’Iribarren et montée', I.afficher.infos, (x) => { I.afficher.infos = x; }));
        o.appendChild(ui.boutons([['Effacer les instruments', () => I.effacer()], ['Exporter les mesures', () => { try { SOCLE.exporter(I.csv(), 'bassin-mesures.csv', 'text/csv').then(() => E.toast('Mesures exportées.')); } catch (x) { E.toast('Pose d’abord une sonde.'); } }]]));
        r.appendChild(o);
        const m = ui.sect('Ce que mesure le bassin'); lect = ui.lecture(null, ''); m.appendChild(lect); r.appendChild(m); lecture();
        const p = ui.sect('Pourquoi ces lois ?'); p.appendChild(ui.boutons([['Fiche de ce bassin', () => EAU.atlas && EAU.atlas.fiche('lieu-' + S.id)]])); r.appendChild(p);
      }
    }
    function lecture() {
      if (!lect) return;
      const m = I.mesures(), c = H.mesure && H.mesure();
      const l = [S.lieu.nom];
      if (m) { l.push('Batteur : ' + (m.H ? fr(m.H, 2) + ' m' : '') + (m.T ? ', période ' + fr(m.T) + ' s' : '')); if (m.xi != null) l.push('ξ = ' + fr(m.xi, 2) + ' : déferlement ' + m.type); if (m.runupLoi != null) l.push('Montée sur la plage, loi de Synolakis : ' + fr(m.runupLoi, 2) + ' m' + (m.runupMesure != null && m.runupMesure > -1e8 ? ' ; mesurée : ' + fr(m.runupMesure, 2) + ' m' : '')); }
      if (c && c.ms != null) l.push('Calcul : ' + (H.coeur || '…') + (H.dansLaPage ? ' (dans la page)' : ' (en arrière-plan)'));
      lect.textContent = l.join('\n');
    }

    // ───────────── événement, expériences ─────────────
    function evenement(id) { if (id === 'tsunami') lancer(Object.assign({ type: 'soulevement' }, defauts.soulevement)); }
    function appliquer(a) {
      if (a.lieu) { if (ids.indexOf(a.lieu) >= 0) monter(a.lieu); }
      else if (a.camera) camera(a.camera === 'suivi' || a.camera === 'ensemble' || a.camera === 'plage' ? a.camera : 'suivi');
      else if (a.batteur) lancer(a.batteur);
      else if (a.sonde != null) I.sonde(a.sonde);
      else if (a.traceurs != null) I.traceurs(a.traceurs, 5);
      else if (a.vitesses != null) I.afficher.vitesses = !!a.vitesses;
      else if (a.evenement) evenement(a.evenement);
    }
    const lire = (cle) => { void cle; return I.mesures(); };

    const lieuxListe = ids.map((id) => { const l = L.lieu(id); return { id, nom: l.nom, court: l.nomCourt, note: l.legende, groupe: 'Les sept bassins', actif: false }; });
    const lancee = EAU.images(['eau-decor-hall-canal']).then((im) => { hall = im['eau-decor-hall-canal'] || null; if (S.mort) return; monter(S.voulu || ctx.sous || EAU.lire('bassin', 'bassin-plongeante')); S.pret = true; if (S.camVoulue) camera(S.camVoulue); });
    return {
      titreLieux: 'Les bassins', lieux: lieuxListe,
      ouvrirLieu(id) { if (!V) { S.voulu = id; return; } monter(id); E.toast(L.lieu(id).nom + '.'); },
      ou: () => S.id, pause(v) { S.pause = !!v; }, enPause: () => !!S.pause,
      lieu(id) { if (ids.indexOf(id) < 0) return; if (!V) S.voulu = id; else monter(id); }, camera, evenement(id) { if (V) evenement(id); }, appliquer(a) { if (V) appliquer(a); }, lire,
      maree01() {}, heure() {}, facteurHoule(f) { if (S.bat.H && f && Math.abs(f - 1) > 0.01 && S.bat.type !== 'soulevement') { /* la houle d'un bassin se règle au batteur */ } }, facteurVent() {}, rayons() {},
      panneau,
      qualite(q) { echelle = q.echelle || 1; if (V) V.regler({ res: Math.max(0.35, Math.min(1, 0.55 * echelle)) }); },
      tsunami() { if (V) evenement('tsunami'); },
      fiche: () => 'lieu-' + S.id,
      photo: () => canvas,
      image(dt) {
        if (!V || !H || !S.pret) return;
        H.pas(dt); const ch = H.champs(); if (!ch) return;
        derniers = ch;
        if (!S.pause) { I.enregistrer(ch, ch.t, dt); }
        const fen = S.ralenti ? H.etatFenetre() : null, m = H.mesure() || {}, rc = (fen && fen.mesure && fen.mesure.ralentiConseille) || 1, ve = S.vitesse * (fen ? rc : 1);
        if (Math.abs(ve - S.vEff) > 1e-6) { S.vEff = ve; H.vitesse = ve; }
        V.dessiner(ch, ch.t, dt, fen);
        // les ondes uniques s'éteignent : on les relance de temps en temps pour que le bassin reste vivant
        tAttente += dt; if (!S.pause && S.bat.H && S.bat.type !== 'houle' && S.bat.type !== 'groupe' && tAttente > 55) { tAttente = 0; H.redemarrer(); H.batteur(S.bat); I.effacer(); }
        tLect += dt; if (tLect > 0.4) { tLect = 0; lecture(); }
      },
      detruire() { S.mort = true; window.removeEventListener('resize', surTaille); try { V && V.detruire(); H && H.detruire(); } catch (x) { /* rien */ } canvas.remove(); },
      _H: () => H, _V: () => V, _I: () => I, _champs: () => derniers, _etat: S, _prete: lancee
    };
  }

  (window.EAU_ESPACES = window.EAU_ESPACES || []).push({
    id: 'bassin', nom: 'Le bassin', court: 'Bassin', resume: 'Une vague vue de profil, derrière une vitre, comme dans un laboratoire.',
    icone: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="1.5"/><path d="M3 12c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></svg>',
    creer
  });
})(typeof window !== 'undefined' ? window : globalThis);
