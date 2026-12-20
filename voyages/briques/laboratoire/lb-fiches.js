/* Voyages — Laboratoire : les fiches (format de la brique atlas : planche illustrée, étiquette de preuve, références, bouton d'action).
   Une fiche par expérience (46), plus deux fiches de notions (comment ça marche, sécurité). Le contenu est celui des anciennes fenêtres de texte
   (résumé, sécurité, de quoi faire chez toi, ce que tu vois, pourquoi, le petit plus) : il est seulement mis en page et illustré.
   La planche est dessinée ici : le décor du mode et le matériel de l'expérience posés sur la paillasse, avec les photos déjà dans le module.
   LB.atlas = { ouvrir(groupe?), fiche(id) } — créé à la première demande (les expériences et les réactifs sont alors chargés). */
(function () {
  'use strict';
  var LB = window.LB, esc = LB.esc;

  var GROUPES = { serieux: 'Le laboratoire', fou: 'Savant fou', maison: 'À la maison', notion: 'Notions' };
  var NIVEAUX = ['', 'Débutant', 'Intermédiaire', 'Avancé'];
  var RISQUES = ['aucun risque notable', 'vigilance', 'danger', 'danger fort : simulation seulement'];

  // Références : des ouvrages et des organismes où l'on trouve ces expériences et leurs explications (titre, éditeur).
  var REFS = {
    demos: 'Chemical Demonstrations: A Handbook for Teachers of Chemistry (quatre volumes), University of Wisconsin Press, 1983-1992.',
    rsc: 'Learn Chemistry, « Classic chemistry experiments » et fiches d’activités, Royal Society of Chemistry.',
    jce: 'Journal of Chemical Education, rubrique des démonstrations de cours, American Chemical Society.',
    central: 'Chemistry: The Central Science, Pearson Education (manuel de chimie générale).',
    elements: 'Chemistry of the Elements, Butterworth-Heinemann (les métaux, les halogènes, les oxydes).',
    crc: 'CRC Handbook of Chemistry and Physics, CRC Press (couleurs des ions, solubilités, densités).',
    inrs: 'Fiches toxicologiques et fiches de données de sécurité des produits, INRS (inrs.fr).',
    cuisine: 'On Food and Cooking: The Science and Lore of the Kitchen, Scribner (la chimie de la cuisine : œuf, lait, chou rouge, levure).',
    biochimie: 'Principles of Biochemistry, W. H. Freeman (fermentation, enzymes, levure).',
    feynman: 'The Feynman Lectures on Physics, volume II (électromagnétisme), Addison-Wesley.'
  };
  var REFS_DE = {
    indicateurs_ph: ['central', 'rsc', 'inrs'], titrage: ['central', 'crc'], pluie_or: ['elements', 'demos', 'inrs'], cuivre_ammoniac: ['elements', 'crc'], cuivre_soude: ['elements', 'crc'],
    sang_pharaon: ['demos', 'elements'], tests_flamme: ['rsc', 'central'], metaux_acide: ['central', 'elements'], depot_cuivre: ['central', 'rsc'], co2_bougie: ['rsc', 'central'],
    electrolyse_eau: ['central', 'rsc'], horloge_iode: ['demos', 'jce'], bleu_bouteille: ['demos', 'jce'], luminol: ['demos', 'jce'], fluorescence: ['demos', 'rsc'], glace_chaude: ['demos', 'rsc'],
    acide_dans_eau: ['inrs', 'central'], reaction_oscillante: ['jce', 'demos'],
    sodium_torpille: ['elements', 'inrs'], serpent_carbone: ['demos', 'jce'], volcan_cendres: ['demos', 'inrs'], ours_hurleur: ['demos', 'inrs'], thermite: ['elements', 'inrs'],
    flamme_spontanee: ['demos', 'inrs'], dentifrice_geant: ['demos', 'rsc'], fantome_blanc: ['demos', 'elements'], arbre_argent: ['rsc', 'elements'], gaz_brun: ['elements', 'inrs'],
    eclair_magnesium: ['rsc', 'inrs'], bulle_hydrogene: ['demos', 'rsc'], bobine_tesla: ['feynman'],
    volcan_maison: ['rsc', 'cuisine'], chou_rouge: ['rsc', 'cuisine'], dentifrice_elephant: ['rsc', 'demos'], tour_densite: ['rsc', 'cuisine'], encre_citron: ['rsc'], plastique_lait: ['rsc', 'cuisine'],
    fluide_maizena: ['rsc', 'feynman'], cristaux_sel: ['rsc', 'central'], chromato_feutre: ['rsc'], oeuf_vinaigre: ['rsc', 'cuisine'], lampe_lave: ['rsc'], ballon_levure: ['biochimie', 'rsc'],
    lait_magique: ['cuisine', 'rsc'], raisins_danse: ['rsc'], glace_sel: ['rsc', 'central']
  };

  var cache = null;

  // ---------- la planche : le décor du mode, le matériel de l'expérience sur la paillasse ----------
  function couvrir(g, im, x, y, w, h) { // « cover » : l'image remplit la zone, rognée au centre
    var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height; if (!iw || !ih) return false;
    var k = Math.max(w / iw, h / ih), sw = w / k, sh = h / k; g.drawImage(im, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h); return true;
  }
  function prete(im) { return im && (im.naturalWidth > 0 || im.getContext); }
  function flaconDe(R, mode) {
    var sol = R.etat === 'poudre' || R.etat === 'solide';
    if (mode === 'maison') return sol ? 'bol' : 'bocal-maison';
    if (sol) return 'flacon-poudre'; if (mode === 'fou') return R.etat === 'gaz' ? 'bocal-etiquette' : 'flacon-carre-fou';
    return R.danger >= 2 || R.id === 'lugol' || R.id === 'agno3' ? 'flacon-ambre' : 'flacon-clair';
  }
  function objetsDe(x) {
    var T = LB.TYPES, RE = window.LB_REACTIFS || {}, out = [], vus = {};
    (x.materiel || []).forEach(function (m) {
      var it = null;
      if (m.indexOf('reactif:') === 0) { var R = RE[m.slice(8)]; if (!R) return; var t = flaconDe(R, x.categorie); if (T[t]) it = { img: T[t].img, legende: (R.formule && R.formule.length <= 7 && R.formule !== 'mélange') ? R.formule : R.nom, couleur: R.couleur, reactif: true }; }
      else if (T[m]) { if (vus[m]) return; vus[m] = 1; it = { img: T[m].img, legende: '' }; }
      if (it) out.push(it);
    });
    return out;
  }
  function planche(x) {
    return function (c, W, H) {
      var g = c.getContext('2d'), d = LB.decors[x.categorie] || {}, objets = objetsDe(x).slice(0, 7), s = W / 390;
      function dessiner() {
        g.clearRect(0, 0, W, H); g.fillStyle = d.couleur || '#cfd3d6'; g.fillRect(0, 0, W, H);
        var f = LB.img('decor/' + d.fond, dessiner); if (prete(f)) couvrir(g, f, 0, 0, W, H);
        var yb = H * (d.banc || 0.68);
        var p = d.paillasse ? LB.img('decor/' + d.paillasse, dessiner) : null;
        g.fillStyle = d.paillasseCouleur || '#1b1d20'; g.fillRect(0, yb, W, H - yb);
        if (prete(p)) { couvrir(g, p, 0, yb, W, H - yb); if (d.paillasseTeinte) { g.fillStyle = d.paillasseTeinte; g.fillRect(0, yb, W, H - yb); } }
        var degrade = g.createLinearGradient(0, yb - 2 * s, 0, yb + 14 * s); degrade.addColorStop(0, 'rgba(0,0,0,.35)'); degrade.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = degrade; g.fillRect(0, yb - 2 * s, W, 16 * s);
        var voile = g.createLinearGradient(0, 0, 0, H); voile.addColorStop(0, 'rgba(8,10,14,.18)'); voile.addColorStop(1, 'rgba(8,10,14,.42)'); g.fillStyle = voile; g.fillRect(0, 0, W, H);
        // le matériel : une rangée sur la paillasse, ombres douces, légendes sous les flacons
        var n = objets.length; if (!n) return;
        var ht = H * 0.5, sol = yb + (H - yb) * 0.62, imgs = objets.map(function (o) { return LB.img(o.img, dessiner); });
        var larg = imgs.map(function (im) { if (!prete(im)) return ht * 0.5; var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height; return ht * (iw / ih); });
        var tot = larg.reduce(function (a, b) { return a + b; }, 0) + (n - 1) * 10 * s, k = Math.min(1, (W * 0.92) / tot), x0 = (W - tot * k) / 2;
        objets.forEach(function (o, i) {
          var im = imgs[i], w = larg[i] * k, h = ht * k, cx = x0 + w / 2;
          g.save(); g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(cx, sol, w * 0.5, 5 * s, 0, 0, 6.2832); g.fill(); g.restore();
          if (prete(im)) g.drawImage(im, x0, sol - h, w, h);
          if (o.legende && c.parentNode && c.parentNode.className === 'atl-planche') {
            g.save(); g.font = '700 ' + Math.round(12 * s) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; var t = String(o.legende), tw = g.measureText(t).width + 22 * s;
            while (t.length > 3 && tw > Math.max(w, 44 * s) + 14 * s) { t = t.slice(0, -2).replace(/[\s.,]+$/, '') + '…'; tw = g.measureText(t).width + 22 * s; }
            g.fillStyle = 'rgba(10,12,16,.72)'; g.beginPath(); g.roundRect ? g.roundRect(cx - tw / 2, sol + 7 * s, tw, 19 * s, 9 * s) : g.rect(cx - tw / 2, sol + 7 * s, tw, 19 * s); g.fill();
            g.fillStyle = o.couleur || '#ccc'; g.beginPath(); g.arc(cx - tw / 2 + 10 * s, sol + 16.5 * s, 4 * s, 0, 6.2832); g.fill();
            g.fillStyle = '#f2f5f7'; g.textAlign = 'left'; g.fillText(t, cx - tw / 2 + 18 * s, sol + 10.5 * s); g.restore();
          }
          x0 += w + 10 * s * k;
        });
      }
      dessiner();
    };
  }

  // ---------- les fiches ----------
  function sectionsHtml(l) { return l.map(function (s) { return '<h4>' + esc(s[0]) + '</h4><p>' + esc(s[1]) + '</p>'; }).join(''); }
  var AIDE = [
    ['Prendre et poser', 'Glisse un objet du bout du doigt. Il s’aimante sur la paillasse et sur les appareils.'],
    ['Verser', 'Amène un flacon au-dessus d’un récipient : il se cale. Écarte ensuite le doigt sur le côté pour l’incliner, plus tu inclines, plus ça coule. Un double appui verse une petite dose d’un coup.'],
    ['Pipette', 'Appuie sur la poire, plonge la pipette, relâche : elle aspire. Appuie sur la poire au-dessus d’un récipient : une goutte tombe.'],
    ['Spatule', 'Plonge-la dans un pot de poudre, amène-la au-dessus du récipient et incline-la comme pour verser.'],
    ['Appareils', 'Touche un appareil pour le régler : bec, agitateur, balance, centrifugeuse. Pose un récipient dessus pour le chauffer ou l’agiter.'],
    ['Les petits plus', 'Touche un objet pour voir ce qu’il contient et ses actions (boucher, secouer, vider). La flèche en haut annule le dernier geste.']
  ];
  var SECURITE = 'Dans l’écran, tu peux tout faire. Dans la vraie vie, pas question de reproduire une réaction marquée « simulation seulement ». Les fiches « À la maison » donnent les consignes : lunettes, aération, ne rien goûter ; si tu es mineur, fais-les avec un adulte.';

  function fichesDe() {
    var l = (window.LB_EXPERIENCES || []).map(function (x) {
      var sim = !!x.simulation_seule;
      return {
        id: x.id, nom: x.titre, groupe: GROUPES[x.categorie] || 'Le laboratoire', preuve: sim ? 'int' : 'doc', scene: x.id, exp: x,
        preuveTexte: sim ? 'Le phénomène est réel, mais il est dangereux : il n’existe que dans l’écran, et la scène le montre librement (durées, quantités, effets). Ne le reproduis jamais.'
          : 'Cette expérience existe en vrai ; ce qu’on y voit et son explication s’appuient sur des ouvrages de chimie. Dans l’écran, les quantités sont des doses relatives, pas des mesures.',
        faits: [['Durée', (x.duree_min || '?') + ' min'], ['Niveau', NIVEAUX[x.niveau] || 'Débutant'], ['Risque', RISQUES[x.danger || 0]]],
        texte: x.resume || '', refs: REFS_DE[x.id] || ['rsc'], planche: planche(x)
      };
    });
    l.push({ id: 'aide', nom: 'Comment ça marche', groupe: GROUPES.notion, preuve: 'int', preuveTexte: 'Le mode d’emploi de l’écran : les gestes sont ceux de l’application, pas ceux d’un vrai laboratoire.',
      texte: 'Tout se fait au doigt : prendre, verser, chauffer, mélanger. Voici les gestes, un par un.', sections: AIDE, planche: planche({ categorie: 'serieux', materiel: ['becher', 'pipette', 'balance', 'erlenmeyer'] }), refs: [] });
    l.push({ id: 'securite', nom: 'Sécurité', groupe: GROUPES.notion, preuve: 'doc', preuveTexte: 'Règles de base de la chimie en classe et à la maison, conformes aux consignes de sécurité des organismes de prévention.',
      texte: SECURITE, alerte: true, planche: planche({ categorie: 'serieux', materiel: ['becher', 'erlenmeyer', 'eprouvette', 'flacon-ambre'] }), refs: ['inrs', 'rsc'] });
    return l;
  }

  // les blocs propres à une fiche : alerte de sécurité, de quoi faire chez toi, ce que tu vois et pourquoi, le petit plus, bouton « faire »
  function complement(f, racine) {
    var x = f.exp, h = '';
    if (f.sections) h += sectionsHtml(f.sections);
    if (f.alerte) h += '<div class="atl-alerte"><b>À retenir.</b> Lunettes, aération, ne rien goûter, ne rien sentir de près. Si tu es mineur, fais les expériences avec un adulte.</div>';
    if (x) {
      var sec = (x.securite || []).map(esc).join(' ');
      if (x.mineur_avec_adulte || x.danger >= 1) h += '<div class="atl-alerte"><b>Sécurité.</b> ' + (x.mineur_avec_adulte ? 'Si tu es mineur, fais cette expérience avec un adulte. ' : '') + sec + '</div>';
      else if (sec) h += '<p>' + sec + '</p>';
      if (x.liste_courses) h += '<h4>De quoi faire chez toi</h4><p>' + (Array.isArray(x.liste_courses) ? x.liste_courses.map(esc).join(', ') : esc(x.liste_courses)) + '</p>';
      var cur = LB.guide && LB.guide.courante && LB.guide.courante(), enCours = cur && cur.id === x.id && !LB._finExp;
      if (enCours) h += '<p class="atl-legende">Ce que tu verras et l’explication apparaissent à la fin de l’expérience.</p>';
      else {
        h += '<details' + (LB._finExp ? ' open' : '') + '><summary>Ce que tu vois, et pourquoi</summary><p>' + esc(x.observe || '') + '</p><p>' + esc(x.pourquoi || '') + '</p></details>';
        if (x.histoire) h += '<details><summary>Le petit plus</summary><p>' + esc(x.histoire) + '</p></details>';
      }
    }
    var bloc = document.createElement('div'); bloc.innerHTML = h; while (bloc.firstChild) racine.appendChild(bloc.firstChild);
  }

  function creer() {
    var E = ATLAS.hoteDialog(document.getElementById('atlas'), { toast: function (t) { LB.toast(t); } });
    var A = ATLAS.creer({
      ecrin: E, titre: 'Atlas du laboratoire', recherche: 'Chercher une expérience…', fiches: fichesDe(), refs: REFS, libelles: {},
      groupes: [GROUPES.serieux, GROUPES.fou, GROUPES.maison, GROUPES.notion], complement: complement,
      voirTexte: 'Faire cette expérience', voir: function (f) { if (f.exp) LB.faire(f.exp); }
    });
    return { A: A, E: E };
  }
  var inst = null;
  function atlas() { if (!inst) inst = creer(); return inst; }
  // lance une expérience, depuis n'importe quel écran
  LB.faire = function (x) {
    var paillasse = document.getElementById('paillasse');
    if (!paillasse.hidden && LB.mode === x.categorie) LB.guide.lancer(x); else LB.ouvrir(x.categorie, x);
  };
  LB.atlas = {
    ouvrir: function (groupe) { var a = atlas(); a.A.ouvrir(groupe === undefined ? '' : GROUPES[groupe] || groupe); },
    fiche: function (id, fin) { var a = atlas(); LB._finExp = !!fin; a.A.fiche(id); LB._finExp = false; },
    ouverte: function () { return !!(inst && inst.E.ouverte()); },
    fermer: function () { if (inst) inst.E.fermerFeuille(); }
  };
})();
