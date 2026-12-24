/* Microcosmes — des échantillons aux scènes (ce que lisent les appareils).
   MCSCENES.liste(appareil?) → [{ id, nom, appareils, groupe, vignette }]
   MCSCENES.creer(idOuEchantillon, appareilId) → Promise<scene>   (appareilId : 'stereo'|'droit'|'inverse'|'meb'|'met')
   scene = { id, nom, niveaux:[{albedo,hauteur,fluo,bire,w_um}], relief_um, z0_um, repete, vivants:null|{pas,dessiner,compte}, info, echantillon, effets, compat,
             optique:{detailMin_um,absorbance,polarisable,indice}, decouvertes[], toucher(x,y,vue), signaler(evt), compteur(), regler({accel,temperature_C,parcours}), pas(dt,vue), temps_film_s }
   Contrat complet : CONTRAT.md. Les vivants sont à leur vraie vitesse ; le film des cultures est accéléré par scene.regler({accel}). */
(function (g) {
  'use strict';
  var R = function () { return g.ESPECES_REF; }, E = function () { return g.ECHANTILLON; };
  var NAGEURS = ['paramecie', 'euglene', 'volvox', 'rotifere', 'tardigrade', 'vorticelle', 'amibe', 'stentor', 'daphnie', 'nematode'];
  var RHO = { paramecie: 12, euglene: 30, volvox: 2.5, rotifere: 5, tardigrade: 2.5, vorticelle: 10, amibe: 4, stentor: 2.5, daphnie: 2.5, nematode: 5 };
  var DENS = { paramecie: [60, 60], euglene: [100, 100], volvox: [10, 12], rotifere: [20, 24], tardigrade: [8, 10], vorticelle: [40, 40], amibe: [14, 16], stentor: [10, 12], daphnie: [10, 12], nematode: [24, 28] };
  var RELIEF = { elodee: 25, oignon: 15, stomates: 15, spirogyre: 30, 'sang-grenouille': 4, gecko: 60, diatomee: 20, morpho: 15, lotus: 15, pollen: 30, requin: 40, radiolaire: 40, mouche: 60, coccolithophore: 6, bois: 40, nacre: 3, chloroplaste: 0.07, muscle: 0.07, mitochondrie: 0.07,
    'tete-mouche': 3000, 'aile-papillon': 800, etamine: 2500, sable: 1500, sel: 1500, plume: 2000 };
  var UNIQUE = ['diatomee', 'pollen', 'radiolaire', 'coccolithophore', 'chloroplaste', 'mitochondrie', 'sang-grenouille', 'tete-mouche', 'etamine', 'mouche'];
  var RESO = { stereo: 15, droit: 0.27, inverse: 0.5, meb: 0.005, met: 0.0003, modele: 0 };
  var GROUPE = { droit: 'Lames', stereo: 'Loupe', inverse: 'Cultures', meb: 'Surfaces', met: 'Coupes' };
  var COLO = { 'sang-grenouille': 'Coloré (May-Grünwald-Giemsa) : noyaux violets, cytoplasme rose orangé.', oignon: 'Couleur naturelle de la vacuole (anthocyanes).', yaourt: 'Coloré au bleu de méthylène.', chloroplaste: 'Contrasté à l\'uranyle et au plomb.', muscle: 'Contrasté à l\'uranyle et au plomb.', mitochondrie: 'Contrasté à l\'uranyle et au plomb.' };
  var FAITS = {
    paramecie: ['Cherche les deux vacuoles étoilées', 'Elles se remplissent puis se vident tour à tour : la paramécie évacue ainsi l\'eau qui entre sans cesse. Elle nage à environ 1 mm par seconde, en tournant sur elle-même.'],
    euglene: ['La tache rouge', 'Cette tache pigmentée aide l\'euglène à sentir d\'où vient la lumière : elle nage vers elle pour nourrir ses chloroplastes.'],
    volvox: ['Des colonies filles', 'Les sphères à l\'intérieur sont les petits du volvox : ils sortiront quand la colonie mère s\'ouvrira.'],
    rotifere: ['La couronne de cils', 'Ses cils battent en rond et semblent tourner comme une roue (c\'est une illusion !). Ils apportent la nourriture jusqu\'à la bouche.'],
    tardigrade: ['Quatre paires de pattes', 'Chacune finit par des griffes. Le tardigrade peut se dessécher et « dormir » des années avant de repartir.'],
    vorticelle: ['Le ressort', 'Le pied de la vorticelle se rétracte en moins d\'un centième de seconde au moindre choc, puis se redéploie en quelques secondes.'],
    amibe: ['Les faux pieds', 'L\'amibe avance en poussant des pseudopodes : son intérieur coule de l\'arrière vers l\'avant, à 1 ou 2 µm par seconde.'],
    stentor: ['La trompette', 'Un des plus grands êtres unicellulaires : jusqu\'à 2 mm. Il se contracte en boule quand on le dérange.'],
    daphnie: ['Le cœur', 'Dans sa carapace transparente, on voit battre son cœur, 3 à 5 fois par seconde. Ses antennes battent à peu près au même rythme.'],
    nematode: ['Un ver qui ondule', 'Il n\'a pas de pattes : il avance en faisant onduler son corps comme un petit serpent.']
  };
  var PLUS = { elodee: 'Regarde les grains verts : ce sont les chloroplastes. Ils circulent le long des parois, à 3 ou 9 µm par seconde (la cyclose).',
    oignon: 'La couleur vient de la grande vacuole de chaque cellule. Dans l\'eau salée, elle rétrécit : c\'est la plasmolyse.',
    stomates: 'Deux cellules de garde en forme de haricot ouvrent et ferment le pore par où la feuille respire.',
    spirogyre: 'Le chloroplaste est un ruban qui s\'enroule en hélice dans chaque cellule.',
    'sang-grenouille': 'Les globules rouges de grenouille ont un noyau (ceux de l\'humain n\'en ont plus).',
    fibroblastes: 'Les prolongements fins ancrent la cellule au fond de la boîte.', yaourt: 'Les bâtonnets et les chaînettes sont des ferments lactiques. Ils tremblent mais ne nagent pas.',
    gecko: 'Chaque soie se divise en milliers de spatules : c\'est la multitude des contacts qui fait adhérer le gecko.',
    diatomee: 'La coque de silice est percée de rangées régulières de pores, à peu près 0,3 µm l\'un de l\'autre.',
    pollen: 'Les épines aident le grain à s\'accrocher aux poils des insectes.',
    chloroplaste: 'Les piles sombres sont les grana ; c\'est là que la lumière est captée.', muscle: 'Chaque bande entre deux traits sombres (stries Z) est un sarcomère : l\'unité qui se raccourcit.',
    mitochondrie: 'Les replis de la membrane interne, les crêtes, augmentent la surface qui produit l\'énergie.' };

  function e2cle(e) { return (e.sujet && e.sujet.espece) || 'elodee'; }
  function vig(cle, app) { var s = R().ESPECES[cle]; if (!s) return null; if (s.vivant && s.image === null && cle !== 'levures') return 'images/vivants/vi-' + cle + '.webp'; if (cle === 'levures') return 'images/vivants/vi-levures.webp'; return s.image; }
  function liste(app) {
    var out = [], apps = app ? [app] : E().APPAREILS;
    // d'abord ce qui vient des autres modules (cultures rangées, lames du laboratoire) : le tiroir commun de la brique « echantillon »
    apps.forEach(function (a) { E().liste().filter(function (e) { return e.origine && e.origine.module !== 'microcosmes' && R().ESPECES[e2cle(e)] && E().compatible(e, a).niveau !== 'impossible'; }).slice(0, 8).forEach(function (e) { out.push({ id: e.id, espece: e2cle(e), nom: e.nom, appareils: [a], groupe: 'Rang\u00e9s', vignette: (e.vue && e.vue.vignette) || vig(e2cle(e), a), range: true }); }); });
    apps.forEach(function (a) { E().pretsPour(a).forEach(function (e) { var cle = e2cle(e), s = R().ESPECES[cle]; out.push({ id: e.id, espece: cle, nom: s.nom, appareils: [a], groupe: GROUPE[a], vignette: vig(cle, a) }); }); });
    return out;
  }

  function fondu(img, noir) { // bords fondus vers la couleur moyenne : plus de miroir visible, la lame finit proprement
    var w = Math.min(img.width || 1024, 1536), c = document.createElement('canvas'); c.width = c.height = w; var x = c.getContext('2d'); x.drawImage(img, 0, 0, w, w);
    var col = '#000'; if (!noir) { try { var t = document.createElement('canvas'); t.width = t.height = 8; var q = t.getContext('2d'); q.drawImage(img, 0, 0, 8, 8); var d = q.getImageData(0, 0, 8, 8).data, r = 0, gg = 0, b = 0, i; for (i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } var n = d.length / 4; col = 'rgb(' + Math.round(r / n) + ',' + Math.round(gg / n) + ',' + Math.round(b / n) + ')'; } catch (e) { col = '#888'; } }
    var f = w * 0.07;
    [[0, 0, 0, f, 0, 0, w, f], [0, w, 0, w - f, 0, w - f, w, f], [0, 0, f, 0, 0, 0, f, w], [w, 0, w - f, 0, w - f, 0, f, w]].forEach(function (a) { var gr = x.createLinearGradient(a[0], a[1], a[2], a[3]); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(a[4], a[5], a[6], a[7]); });
    return c;
  }
  function canauxFluo(img, entier) { // image RGB (bleu = noyaux, vert, rouge) → R = DAPI, G = GFP, B = RFP
    var c; if (entier) { c = document.createElement('canvas'); c.width = c.height = Math.min(img.width || 1024, 1536); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); } else c = fondu(img, true); var x = c.getContext('2d', { willReadFrequently: true }); try { var d = x.getImageData(0, 0, c.width, c.height), p = d.data, i, t; for (i = 0; i < p.length; i += 4) { t = p[i]; p[i] = Math.min(255, p[i + 2] * (entier ? 1 : 1.25)); p[i + 2] = Math.min(255, t * (entier ? 1 : 1.1)); } x.putImageData(d, 0, 0); } catch (e) { return null; } return c;
  }
  function canalGris(img, fort) { var w = 1024, c = document.createElement('canvas'); c.width = c.height = w; var x = c.getContext('2d'); x.filter = 'grayscale(1) contrast(' + (fort || 1.3) + ')'; x.drawImage(img, 0, 0, w, w); return c; }
  function fluoDe(img) { // noyaux (zones les plus sombres) → canal DAPI ; GFP et RFP vides
    var w = 512, c = document.createElement('canvas'); c.width = c.height = w; var x = c.getContext('2d'); x.drawImage(img, 0, 0, w, w);
    try { var d = x.getImageData(0, 0, w, w), p = d.data, i, L; for (i = 0; i < p.length; i += 4) { L = (p[i] + p[i + 1] + p[i + 2]) / 3; var v = Math.max(0, Math.min(255, (120 - L) * 4)); p[i] = v; p[i + 1] = 0; p[i + 2] = 0; p[i + 3] = 255; } x.putImageData(d, 0, 0); } catch (err) { return null; }
    return c;
  }

  function creer(arg, app) {
    var e = arg;
    if (typeof arg === 'string') { var m = /^pret-[a-z]+-(.+)$/.exec(arg); e = E().sortir(arg) || E().depuisEspece(m ? m[1] : arg, { appareil: app }); if (m) e.id = arg; }
    var cle = e2cle(e), s = R().ESPECES[cle]; if (!s) return Promise.reject(new Error('Espèce inconnue : ' + cle));
    e = JSON.parse(JSON.stringify(e)); var compat = E().compatible(e, app);
    var nage = NAGEURS.indexOf(cle) >= 0, lev = cle === 'levures', bac = cle === 'yaourt', cyc = cle === 'elodee' && app === 'droit', pre = nage || lev;
    var urlAlbedo = pre ? (app === 'inverse' ? 'images/lames/fond-culture.webp' : 'images/lames/fond-eau.webp') : (s.image || 'images/lames/la-' + cle + '.webp');
    var vivUrl = (nage || lev) ? 'images/vivants/vi-' + cle + '.webp' : null;
    var w_um = pre ? (lev ? 640 : (cle === 'daphnie' ? 4000 : 3000)) : s.w_um;
    if (app === 'stereo' && s.appareil !== 'stereo' && !pre) w_um = Math.max(w_um, 2000);
    if (app === 'stereo' && pre) w_um = 12000;
    var P = [cyc ? Promise.resolve(null) : g.MCIMAGES.charger(urlAlbedo, function () { return g.MCIMAGES.repli(app === 'inverse' ? 'phase' : app === 'meb' ? 'meb' : app === 'met' ? 'met' : app === 'stereo' ? 'stereo' : 'clair', 512, cle.length * 31); }),
      vivUrl ? g.MCIMAGES.charger(vivUrl, function () { return null; }) : Promise.resolve(null),
      (app === 'inverse' && !pre && cle !== 'yaourt') ? g.MCIMAGES.charger('images/fluo/fl-' + cle + '.webp', function () { return null; }) : Promise.resolve(null), cle === 'fibroblastes' && app === 'inverse' ? g.MCIMAGES.charger('images/lames/fond-culture.webp', function () { return null; }) : Promise.resolve(null)];
    return Promise.all(P).then(function (res) {
      var alb = res[0], sprite = res[1], fl = res[2], cy = null, t0 = e.vivant ? e.vivant.depuis : 0;
      if (cyc) { cy = g.MCVIVANT.cyclose({ graine: 101 }); alb = cy.albedo; w_um = cy.w_um; }
      if (alb && !cyc && (app === 'meb' || app === 'met') && s.appareil !== app) alb = canalGris(alb, app === 'met' ? 1.1 : 1.4);
      var sc = { id: e.id, nom: e.nom || s.nom, espece: cle, appareil: app, echantillon: e, compat: compat, effets: compat.effets, repete: UNIQUE.indexOf(cle) < 0 || pre,
        relief_um: pre ? (nage ? 120 : 8) : (RELIEF[cle] || (app === 'inverse' ? 6 : app === 'stereo' ? 2000 : 15)), temps_film_s: 0, accel: 1, vivants: null, parcours: 0 };
      if (cle === 'sang-grenouille') sc.repete = false;
      sc.z0_um = sc.relief_um / 2;
      var hauteur = cyc ? cy.hauteur : null, niv = { albedo: alb, hauteur: hauteur, fluo: null, bire: null, w_um: w_um };
      // une culture vivante garde sa photo entière (aucun bord fondu) : elle se répète en miroir au-delà du champ photographié
      if (app === 'inverse' && (!pre || lev) && alb && alb.width && g.MCCULTURES) { sc.vie = g.MCCULTURES.creer({ cle: cle, echantillon: e, photo: alb, fluo: fl && fl.width ? fl : null, w_um: w_um, fondImage: res[3] }); }
      if (sc.vie) { sc.repete = true; sc.relief_um = 1.6; sc.z0_um = 0.8; niv.fluo = fl && fl.width ? canauxFluo(sc.vie.fluoImage || fl, true) : null; if (sc.vie.albedo) { niv.albedo = sc.vie.albedo; niv.w_um = w_um = sc.vie.w_um; if (sc.vie.fluoToile) { sc.vie.canaux = function () { return canauxFluo(sc.vie.fluoToile, true); }; niv.fluo = sc.vie.canaux(); } } }
      else if (!pre && !cyc && alb && alb.width && UNIQUE.indexOf(cle) < 0) { niv.albedo = alb = fondu(alb, false); sc.repete = false; }
      if (!sc.vie && app === 'inverse' && !pre && cle !== 'yaourt' && alb && alb.width) niv.fluo = (fl && fl.width ? canauxFluo(fl) : null) || fluoDe(alb);
      sc.niveaux = [niv];
      var det = Math.max(RESO[app], w_um / 1536 * 1.5); if (app === 'meb' || app === 'met' || pre) det = Math.max(RESO[app], w_um / 1536 * 1.2);
      sc.optique = { detailMin_um: det, absorbance: (e.colorations[0] && e.colorations[0].couleur) || null, polarisable: false, indice: app === 'droit' && e.preparation.huile ? 1.515 : 1 };
      var pop = function () { if (!e.vivant || !E().etat) return 1; var et = E().etat(e, t0 + sc.temps_film_s * 1000), p = et.populations[0]; return p ? Math.min(1, 0.35 + 0.65 * Math.sqrt(p.part)) : 1; };
      // vivants
      var demi = w_um * (pre ? 1.2 : 1);
      if (nage) { var d = DENS[cle]; var n = Math.max(2, Math.min(d[1], d[0])); demi = app === 'stereo' ? 6000 : Math.sqrt(n / RHO[cle]) * 500; sc.vivants = g.MCVIVANT.groupe({ especes: [{ cle: cle, n: app === 'stereo' ? Math.min(4, n) : n }], demi_um: demi, graine: 17 + cle.length, images: (function () { var o = {}; o[cle] = sprite; return o; })() }); }
      else if (lev && !sc.vie) sc.vivants = g.MCVIVANT.groupe({ especes: [{ cle: 'levures', n: 150 }], demi_um: 350, graine: 29, images: { levures: sprite }, population: pop });
      else if (bac) sc.vivants = g.MCVIVANT.bacteries({ n: sc.vie ? 260 : 70, demi_um: sc.vie ? 66 : 26, graine: 31, population: pop });
      else if (cyc) sc.vivants = cy;
      else if (cle === 'cardiomyocytes' && !sc.vie) sc.vivants = battement(sc, e);
      var vv = sc.vivants; sc.vivants = vv ? vv : null; sc.agents = vv && vv.agents;
      // informations
      var at = s.atlas !== undefined ? R().ATLAS[s.atlas] : null;
      sc.info = { sujet: s.nom + (s.latin ? ' · ' + s.latin : ''), notice: (s.court ? s.court + ' ' : '') + (at ? at.notice : '') + (PLUS[cle] ? ' ' + PLUS[cle] : ''),
        colore: COLO[cle] || (e.colorations.length ? 'Coloré.' : 'Sans coloration.'), fixe: !!(e.preparation.fixation) || app === 'meb' || app === 'met', vivant: !!(e.vivant && e.vivant.etat === 'vivant' && app !== 'meb' && app !== 'met'),
        echelle: at ? at.echelle : null, mot: s.action || null };
      // découvertes
      var D = [];
      D.push({ id: 'ensemble', titre: 'Vue d\'ensemble', texte: s.court || ('Voici ' + s.nom.toLowerCase() + '.'), cond: { champMin: w_um * (pre ? 0.15 : 0.5) } });
      D.push({ id: 'detail', titre: 'De plus près', texte: PLUS[cle] || ('À cette échelle tu distingues des détails d\'environ ' + (Math.max(det, w_um / 400)).toPrecision(2) + ' µm.'), cond: { champMax: Math.max(det * 120, w_um / (pre ? 12 : 6)) } });
      D.push({ id: 'limite', titre: 'Grossissement vide', texte: 'Tu es à la limite : l\'image grandit encore, mais elle ne montre plus de nouveau détail (environ ' + (det < 0.01 ? (det * 1000).toPrecision(2) + ' nm' : det.toPrecision(2) + ' µm') + ' pour cet appareil).', cond: { pxUm: 2 / det } });
      if (FAITS[cle]) D.push({ id: 'touche-' + cle, titre: FAITS[cle][0], texte: FAITS[cle][1], cond: { touche: cle } });
      if (nage) D.push({ id: 'suivi', titre: 'Tu l\'as suivie !', texte: 'Elle file à sa vraie vitesse : pour la garder dans le champ, il faut déplacer la lame sans cesse. Active le ralenti pour t\'entraîner.', cond: { suivi_s: 8 } });
      D.push({ id: 'mesure', titre: 'Mesure faite', texte: 'Avec deux points sur l\'échelle, tu viens de mesurer une vraie taille.', cond: { evt: 'mesure' } });
      D.push({ id: 'photo', titre: 'Premier cliché', texte: 'Ta photo garde l\'échelle : on peut toujours retrouver la taille réelle.', cond: { evt: 'photo' } });
      D.forEach(function (x) { x.trouvee = false; x.t = 0; }); sc.decouvertes = D;
      var nouvelle = function (x) { if (x.trouvee) return null; x.trouvee = true; return { id: x.id, titre: x.titre, texte: x.texte, nouvelle: true }; };
      sc.signaler = function (evt) { var r = null; D.forEach(function (x) { if (x.cond.evt === evt) r = r || nouvelle(x); }); return r; };
      sc.toucher = function (x, y, vue) {
        if (!sc.agents) return null; var best = null, bd = 1e18;
        sc.agents.forEach(function (a) { if (a.cle === undefined && !a.taille_um) return; var q = Math.hypot(a.x - x, a.y - y), rr = (a.taille_um || (a.l || 1)) * 0.7; if (q < rr && q < bd) { bd = q; best = a; } });
        if (!best || !best.cle) return null; var r = null; D.forEach(function (d2) { if (d2.cond.touche === best.cle) r = nouvelle(d2) || { id: d2.id, titre: d2.titre, texte: d2.texte, nouvelle: false }; }); return r;
      };
      sc.compteur = function () { return { trouvees: D.filter(function (x) { return x.trouvee; }).length, total: D.length }; };
      sc.nouvelles = [];
      var suivi = 0;
      sc.pas = function (dt, vue) {
        dt = Math.min(dt || 0, 0.3); sc.temps_film_s += dt * (sc.accel || 1); if (vue && sc.vivants && sc.vivants.pas) sc.vivants.pas(dt, vue);
        if (!vue) return;
        if (cy) cy.parcours = sc.parcours;
        var ppu = vue.px_par_um || 0, ch = vue.champ_um || 0;
        D.forEach(function (x) {
          if (x.trouvee) return; var c = x.cond, ok = false;
          if (c.champMin !== undefined) ok = ch >= c.champMin; else if (c.champMax !== undefined) ok = ch <= c.champMax; else if (c.pxUm !== undefined) ok = ppu >= c.pxUm;
          if (ok) { x.t += dt; if (x.t > 1.2) sc.nouvelles.push(nouvelle(x)); } else x.t = 0;
        });
        if (nage && sc.agents) { var W = (vue.largeur_px || 390) / (ppu || 1) / 2, H = (vue.hauteur_px || 390) / (ppu || 1) / 2, ok2 = sc.agents.some(function (a) { return Math.abs(a.x - vue.cx) < W * 0.3 && Math.abs(a.y - vue.cy) < H * 0.3 && a.taille_um * ppu > 6 && (a.v || 0) > 40; });
          suivi = ok2 ? suivi + dt : Math.max(0, suivi - dt * 2); D.forEach(function (x) { if (x.cond.suivi_s && !x.trouvee && suivi >= x.cond.suivi_s) sc.nouvelles.push(nouvelle(x)); }); }
      };
      sc.dernieresDecouvertes = function () { var o = sc.nouvelles; sc.nouvelles = []; return o; };
      sc.regler = function (o) { if (o.accel) sc.accel = o.accel; if (o.parcours !== undefined) sc.parcours = o.parcours; if (o.temperature_C !== undefined && e.vivant) e.vivant.temperature_C = o.temperature_C; };
      if (sc.vie) sc.vie.temperatureFixe = !!(e.vue && e.vue.culture);
      sc.etatCulture = function () { return e.vivant ? E().etat(e, t0 + sc.temps_film_s * 1000) : null; };
      return sc;
    });
  }

  /* Cœur en culture : la photo est fixe ; une vague de contraction (assombrissement) la traverse au rythme des battements (≈ 1 Hz à 37 °C, plus lent au froid) */
  function battement(sc, e) {
    var t = 0, G = { compte: 1, pas: function (dt, vue) { var T = e.vivant ? e.vivant.temperature_C : 37, f = Math.max(0.15, E().facteurT(T, { T_min: 25, T_opt: 37, T_max: 41 }) || 0.15); t += dt * ((vue && vue.vitesse) || 1) * f; },
      dessiner: function (ctx, vue) {
        var W = vue.largeur_px || ctx.canvas.width, H = vue.hauteur_px || ctx.canvas.height, ph = (t % 1), pulse = Math.pow(Math.max(0, Math.sin(ph * Math.PI)), 3);
        ctx.fillStyle = 'rgba(30,30,30,' + (0.07 * pulse).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
        var x = ph * (W * 1.6) - W * 0.3, gr = ctx.createLinearGradient(x - W * 0.25, 0, x + W * 0.25, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      }, plusProche: function () { return null; } };
    return G;
  }
  function sortirPret(id, app) { var l = E().pretsPour(app); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }

  var API = { liste: liste, creer: creer, textes: { PLUS: PLUS, FAITS: FAITS, COLO: COLO } };   // textes : lus par les fiches (mc-fiches.js)
  g.MCSCENES = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
