/* Voyages — Laboratoire : interface autour de la scène (tiroir de matériel et de réactifs, expériences guidées, fiches). */
(function () {
  'use strict';
  var LB = window.LB, S = LB.scene, T = LB.TYPES, $ = LB.$, esc = LB.esc, onglet = 'verre';
  var LETTRE = { serieux: 's', fou: 'f', maison: 'm' };

  function reactifs() { var R = window.LB_REACTIFS || LB.REACTIFS_SECOURS || {}; return Object.keys(R).map(function (k) { return R[k]; }); }
  function flaconPour(R) {
    var m = LB.mode, sol = R.etat === 'poudre' || R.etat === 'solide';
    if (m === 'maison') return sol ? 'bol' : 'bocal-maison';
    if (sol) return 'flacon-poudre'; if (m === 'fou') return R.etat === 'gaz' ? 'bocal-etiquette' : 'flacon-carre-fou'; return R.danger >= 2 || R.id === 'lugol' || R.id === 'agno3' ? 'flacon-ambre' : 'flacon-clair';
  }
  LB.flaconPour = flaconPour;
  function permis(R) { var m = LB.mode; if (R.etat === 'gaz' || R.produit) return false; if (m === 'maison') return !!R.maison; if (m === 'serieux') return !(R.danger >= 3 || R.simulation); return true; }
  function tuile(nom, sous, fond, fn) { var b = document.createElement('button'); b.className = 'tuile'; b.innerHTML = '<i style="background-image:' + (fond || 'none') + '"></i>' + esc(nom) + (sous ? '<small>' + esc(sous) + '</small>' : ''); b.onclick = fn; return b; }
  function vignette(type) { var t = T[type], im = LB.img(t.img); try { if (im && im.toDataURL) return 'url(' + im.toDataURL() + ')'; } catch (e) { /* rien */ } return 'url("' + LB.imgSrc(t.img) + '")'; }
  function point(c) { return 'radial-gradient(circle at 50% 50%,' + c + ' 0 34%,rgba(160,175,185,.9) 35% 39%,transparent 41%)'; }

  var ONGLETS = [['verre', 'Verrerie'], ['appareil', 'Appareils'], ['outil', 'Outils'], ['reactif', 'Produits'], ['echange', 'Échantillons']];
  function remplir() {
    var td = $('#tiroir'), m = LETTRE[LB.mode]; td.innerHTML = '<div class="onglets"></div><div class="grille"></div>'; var og = $('.onglets', td), gr = $('.grille', td);
    ONGLETS.forEach(function (o) { var b = document.createElement('button'); b.className = 'lb-btn' + (o[0] === onglet ? ' sel' : ''); b.textContent = o[1]; b.onclick = function () { onglet = o[0]; remplir(); }; og.appendChild(b); });
    var x = document.createElement('button'); x.className = 'lb-btn rond'; x.textContent = '×'; x.setAttribute('aria-label', 'Fermer'); x.onclick = function () { td.hidden = true; }; og.appendChild(x);
    if (onglet === 'reactif') {
      reactifs().filter(permis).sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr'); }).forEach(function (R) { gr.appendChild(tuile(R.nom, R.formule, point(R.couleur || '#ccc'), function () { var o = S.ajouter(flaconPour(R), { reactif: R.id }); if (o) { LB.annul.noter(); S.choisir(o); LB.son.jouer('tic'); } td.hidden = true; })); });
    } else if (onglet === 'echange') {
      (LB.echange ? LB.echange.catalogue() : []).forEach(function (e) { gr.appendChild(tuile(e.nom, e.sous, e.fond, function () { LB.annul.noter(); var o = LB.echange.poser(e); if (o) S.choisir(o); td.hidden = true; })); });
    } else {
      Object.keys(T).filter(function (k) { var t = T[k]; if (t.pose.indexOf(m) < 0) return false; if (t.flacon) return false; if (onglet === 'verre') return t.famille === 'verre' && !t.outil; if (onglet === 'appareil') return t.famille === 'appareil' || t.famille === 'support'; return t.famille === 'outil'; })
        .forEach(function (k) { gr.appendChild(tuile(T[k].nom, '', vignette(k), function () { LB.annul.noter(); var o = S.ajouter(k); if (o) { S.choisir(o); LB.son.jouer('tic'); } td.hidden = true; })); });
    }
    if (!gr.children.length) gr.innerHTML = '<p style="grid-column:1/-1;color:#9aa5ae">Rien dans cette catégorie pour cette paillasse.</p>';
  }
  function basculer() { var td = $('#tiroir'); td.hidden = !td.hidden; if (!td.hidden) remplir(); }

  /* ---------- expériences ---------- */
  function exps() { return (window.LB_EXPERIENCES || []).filter(function (x) { return x.categorie === LB.mode; }); }
  function listeExp() {
    var d = $('#fiche'), l = exps(); var h = '<h2>' + (LB.mode === 'maison' ? 'À faire à la maison' : LB.mode === 'fou' ? 'Expériences du savant fou' : 'Expériences') + '</h2>';
    if (!l.length) h += '<p>Aucune expérience dans ce fichier.</p>'; h += '<div class="liste">';
    l.forEach(function (x, i) { h += '<button class="lb-btn exp" data-i="' + i + '">' + esc(x.titre) + '<small>' + esc(x.resume || '') + ' · ' + (x.duree_min || '?') + ' min' + (x.simulation_seule ? ' · simulation seule' : '') + '</small></button>'; }); h += '</div>';
    LB.fiche(h); $('#fiche').querySelectorAll('.exp').forEach(function (b) { b.onclick = function () { $('#fiche').close(); LB.guide.lancer(l[+b.dataset.i]); }; });
  }

  var cur = null, etape = 0, journal = [], tVer = 0, replie = true;
  LB.guide = {
    courante: function () { return cur; },
    noter: function (r) { if (!r) return; [].concat(r).forEach(function (x) { if (x && journal.indexOf(x) < 0) journal.push(x); }); },
    fermer: function () { cur = null; $('#guide').hidden = true; },
    lancer: function (x) {
      cur = x; etape = 0; journal = []; replie = true; LB.annul.noter(); var d = LB.decors[LB.mode]; if (x.categorie !== LB.mode && LB.mode) { /* même mode en principe */ }
      // matériel : on installe ce qui manque
      (x.materiel || []).forEach(function (m) {
        if (m.indexOf('reactif:') === 0) { var id = m.slice(8), R = (window.LB_REACTIFS || {})[id]; if (R && !S.objs.some(function (o) { return o.reactif === id; })) S.ajouter(flaconPour(R), { reactif: id }); }
        else if (T[m] && !T[m].appareil && !S.objs.some(function (o) { return o.type === m; })) S.ajouter(m);
        else if (T[m] && T[m].appareil && !S.objs.some(function (o) { return o.type === m; })) S.ajouter(m);
      });
      S.ranger_flacons(); S.dirty = true; dessiner(); if (x.simulation_seule) LB.toast('Cette expérience n\'existe que dans l\'écran : ne la reproduis jamais.', 4200);
    },
    fiche: function () { if (cur) fiche(cur); }
  };
  function dessiner() {
    var g = $('#guide'); if (!cur) { g.hidden = true; return; } g.hidden = false; g.className = replie ? 'replie' : '';
    var fin = etape >= cur.etapes.length, txt = fin ? 'Expérience terminée' : cur.etapes[etape].texte;
    if (replie) {
      g.innerHTML = '<div class="une"><span><b>' + (etape + 1 > cur.etapes.length ? cur.etapes.length : etape + 1) + '/' + cur.etapes.length + '</b> ' + esc(txt) + '</span><button class="lb-btn" id="g-ouvre" aria-label="Déplier">&#9662;</button><button class="lb-btn fort" id="g-suiv">' + (fin ? 'OK' : '&#8250;') + '</button></div>';
      $('#g-ouvre', g).onclick = function () { replie = false; dessiner(); };
    } else {
      var h = '<h3>' + esc(cur.titre) + '</h3><ol>'; cur.etapes.forEach(function (e, i) { h += '<li class="' + (i < etape ? 'fait' : i === etape ? 'cur' : '') + '">' + esc(e.texte) + '</li>'; }); h += '</ol><div class="rang"><button class="lb-btn fort" id="g-suiv">' + (fin ? 'Terminé' : 'Étape suivante') + '</button><button class="lb-btn" id="g-fiche">Fiche</button><button class="lb-btn" id="g-ouvre">Replier</button><button class="lb-btn" id="g-x">Fermer</button></div>';
      g.innerHTML = h; $('#g-ouvre', g).onclick = function () { replie = true; dessiner(); }; $('#g-fiche', g).onclick = function () { fiche(cur); }; $('#g-x', g).onclick = LB.guide.fermer;
    }
    $('#g-suiv', g).onclick = function () { if (fin) { fiche(cur, true); LB.guide.fermer(); } else { etape++; dessiner(); } };
  }
  function fiche(x, fin) {
    var h = '<h2>' + esc(x.titre) + '</h2><p>' + esc(x.resume || '') + '</p>';
    if (x.mineur_avec_adulte || x.danger >= 1) h += '<div class="alerte"><b>Sécurité.</b> ' + (x.mineur_avec_adulte ? 'Si tu es mineur, fais cette expérience avec un adulte. ' : '') + (x.securite || []).map(esc).join(' ') + '</div>'; else if (x.securite && x.securite.length) h += '<p>' + x.securite.map(esc).join(' ') + '</p>';
    if (x.liste_courses) h += '<h4>De quoi faire chez toi</h4><p>' + (Array.isArray(x.liste_courses) ? x.liste_courses.map(esc).join(', ') : esc(x.liste_courses)) + '</p>';
    if (fin || etape >= x.etapes.length - 1) { h += '<h4>Ce que tu vois</h4><p>' + esc(x.observe || '') + '</p><h4>Pourquoi</h4><p>' + esc(x.pourquoi || '') + '</p>'; if (x.histoire) h += '<h4>Le petit plus</h4><p>' + esc(x.histoire) + '</p>'; }
    else h += '<p style="color:#9aa5ae">Ce que tu verras et l\'explication apparaissent à la fin de l\'expérience.</p>';
    LB.fiche(h);
  }
  // vérification automatique des étapes (contenu d'un récipient, règle déclenchée, température)
  setInterval(function () {
    if (!cur || $('#paillasse').hidden || !window.LBCHIMIE || !LBCHIMIE.verifierEtape) return; var e = cur.etapes[etape]; if (!e || !e.verifie) return;
    var ok = S.objs.some(function (o) { return T[o.type].vol && LBCHIMIE.verifierEtape(o.contenu, e.verifie, {}, journal); });
    if (ok) { etape++; LB.son.jouer('tink', .5); dessiner(); }
  }, 600);

  document.addEventListener('DOMContentLoaded', function () {
    $('#b-materiel').onclick = basculer; $('#b-experiences').onclick = listeExp; $('#b-ranger').onclick = function () { if (S.objs.length && confirm('Tout ranger et repartir d\'une paillasse propre ?')) { S.ranger(); LB.guide.fermer(); } };
  });
  var ouvrir0 = LB.ouvrir; LB.ouvrir = function (mode, exp) { ouvrir0(mode, exp); if (mode === 'maison' && !exp) setTimeout(listeExp, 250); };
})();
