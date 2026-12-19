/* Voyages — Cultures : station « Cultures de cellules ».
   Incubateur → on choisit une culture → on la regarde en contraste de phase ou en fluorescence, on accélère le temps,
   on règle la température, on fait la blessure, on regarde battre le tapis, et on peut l'envoyer au microscope (CU.echange). */
(function () {
  'use strict';
  if (!window.CU || !window.CUC_SIM || !window.CUC_RENDU) return;
  var CU = window.CU, el = CU.el, clamp = CU.clamp, S = window.CUC_SIM;

  var CSS = '.cuc{position:absolute;inset:0;display:flex;flex-direction:column;gap:8px;padding:8px 10px 10px;overflow:auto;-webkit-overflow-scrolling:touch}' +
    '.cuc .ban{position:relative;border-radius:14px;overflow:hidden;min-height:150px;flex:0 0 auto;background:#0b0a08 center/cover;border:1px solid var(--trait,#5b4a2e)}' +
    '.cuc .ban .jauges{position:absolute;left:8px;bottom:8px;display:flex;gap:6px;flex-wrap:wrap}.cuc .led{background:rgba(10,8,5,.78);color:#9fe6a8;font:600 12px ui-monospace,Menlo,monospace;padding:4px 8px;border-radius:8px;border:1px solid #2b4a30}' +
    '.cuc .ban .mot{position:absolute;right:10px;top:8px;font:italic 15px Georgia,serif;color:#fff;text-shadow:0 1px 6px #000}' +
    '.cuc .grille{display:grid;grid-template-columns:1fr 1fr;gap:8px}.cuc .cc{display:flex;flex-direction:column;text-align:left;background:var(--panneau,#221b13);border:1px solid var(--trait,#5b4a2e);border-radius:12px;padding:0;overflow:hidden;color:var(--texte,#f1e8d6);min-height:44px;cursor:pointer}' +
    '.cuc .cc:active{transform:scale(.98)}.cuc .cc .im{height:86px;background:#222 center/cover}.cuc .cc b{display:block;padding:6px 9px 0;font:600 15px Georgia,serif;color:#f3e3b8}.cuc .cc span{display:block;padding:0 9px 8px;font-size:12.5px;color:var(--etiq,#c9b78e);line-height:1.25}' +
    '.cuc .champ{position:relative;flex:0 0 auto;border-radius:14px;overflow:hidden;background:#000;border:1px solid var(--trait,#5b4a2e);touch-action:none;align-self:center;width:100%;max-width:min(100%,calc((100vh - 330px)*1.55))}' +
    '.cuc .champ canvas{display:block;width:100%;height:auto;touch-action:none}.cuc .champ .legende{position:absolute;left:8px;top:6px;color:#f4ecd8;font:600 12.5px ui-monospace,Menlo,monospace;text-shadow:0 1px 4px #000;pointer-events:none;line-height:1.35}' +
    '.cuc .champ .echelle{position:absolute;right:10px;bottom:8px;color:#fff;font:600 11px ui-monospace,Menlo,monospace;text-shadow:0 1px 3px #000;text-align:center;pointer-events:none}.cuc .champ .echelle i{display:block;height:3px;background:#fff;margin-top:2px;box-shadow:0 0 3px #000}' +
    '.cuc .champ .note{position:absolute;left:10px;bottom:8px;max-width:62%;color:#fff;font:italic 14px var(--ecrit,Georgia,serif);text-shadow:0 1px 5px #000;pointer-events:none}' +
    '.cuc .champ .trace{position:absolute;left:8px;bottom:30px;width:42%;height:34px;pointer-events:none;opacity:.9}' +
    '.cuc .pan{display:flex;flex-direction:column;gap:8px;flex:0 0 auto}.cuc .ligne{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.cuc .ligne>*{flex:1 1 auto}' +
    '.cuc .milieu{display:flex;align-items:center;gap:10px;font-size:12.5px;color:var(--etiq,#c9b78e)}.cuc .vase{position:relative;width:72px;height:36px;border-radius:8px;overflow:hidden;background:center/cover;flex:0 0 auto}.cuc .vase i{position:absolute;inset:0;mix-blend-mode:multiply;opacity:.5;transition:background .8s}' +
    '.cuc .cu-btn{min-height:44px}.cuc .petit{font-size:12.5px;color:var(--etiq,#c9b78e);line-height:1.35}.cuc .barre-lien{display:flex;gap:8px}.cuc .barre-lien .cu-btn{flex:1}' +
    '@media (orientation:landscape) and (min-width:760px){.cuc.vue{flex-direction:row;align-items:flex-start}.cuc.vue .champ{flex:1 1 60%;max-width:none;align-self:flex-start}.cuc.vue .pan{flex:0 0 330px;max-height:100%;overflow:auto}.cuc .grille{grid-template-columns:repeat(3,1fr)}.cuc .ban{min-height:200px}}';

  var CULT = {
    fibroblastes: { nom: 'Fibroblastes', court: 'Cellules de peau en fuseau', unite: 'jour', max_h: 8 * 24, vit: [0.5, 8, 30], note: 'Elles rampent, s\'alignent, se divisent… puis s\'arrêtent quand elles se touchent.', vignette: '../microcosmes/images/lames/la-fibroblastes.webp', vase: 'flasque', T: 37, mm: 8, fluo: true, latin: 'Fibroblastes de peau, lignée en culture', doubl: 'environ 24 h' },
    cicatrisation: { nom: 'Cicatrisation', court: 'Une blessure qui se referme', unite: 'heure', max_h: 48, vit: [0.05, 1, 4], note: 'Gratte le tapis avec le doigt : les bords avancent pour refermer la plaie.', vignette: '../microcosmes/images/lames/la-cicatrisation.webp', vase: 'plaque', T: 37, mm: 14, fluo: true, outil: 'griffe', latin: 'Cellules épithéliales de rein de chien (MDCK)', doubl: 'environ 18 h' },
    neurones: { nom: 'Neurones', court: 'Ils tendent leurs prolongements', unite: 'jour', max_h: 14 * 24, vit: [0.5, 8, 30], note: 'L\'axone cherche un voisin. Vers le jour 6, passe en fluorescence : ils s\'allument.', vignette: '../microcosmes/images/lames/la-neurones.webp', vase: 'plaque', T: 37, mm: 14, fluo: true, latin: 'Neurones d\'hippocampe de rat embryonnaire', doubl: 'ne se divisent plus' },
    cardiomyocytes: { nom: 'Cellules cardiaques', court: 'Un tapis qui se met à battre', unite: 'jour', max_h: 10 * 24, vit: [0.5, 6, 24], note: 'Au jour 3, quelques îlots battent chacun leur rythme. Vers le jour 5, tout bat ensemble.', vignette: '../microcosmes/images/lames/la-cardiaque.webp', vase: 'plaque', T: 37, mm: 8, fluo: true, battement: true, latin: 'Cardiomyocytes issus de cellules souches (hiPSC)', doubl: 'ne se divisent plus' },
    levures: { nom: 'Levures', court: 'Elles bourgeonnent', unite: 'heure', max_h: 30, vit: [0.1, 1, 3], note: 'Une petite cellule pousse sur une grande, puis se détache : environ 90 minutes.', vignette: '../microcosmes/images/vivants/vi-levures.webp', vase: 'tube', T: 30, mm: 0.05, latin: 'Saccharomyces cerevisiae', doubl: '90 min à 30 °C', defTemp: [10, 42] }
  };
  var ORDRE = ['fibroblastes', 'cicatrisation', 'neurones', 'cardiomyocytes', 'levures'];
  var DECOR = 'images/cellules/';

  function injecterCSS() { if (document.getElementById('cuc-css')) return; var s = el('style'); s.id = 'cuc-css'; s.textContent = CSS; document.head.append(s); }
  function fmtT(h, unite) { var j = Math.floor(h / 24); return unite === 'jour' ? 'jour ' + j + ' · ' + Math.floor(h - j * 24) + ' h' : (h < 10 ? h.toFixed(1).replace('.', ',') : Math.round(h)) + ' h'; }
  function couleurMilieu(ph) { // rouge de phénol : rose à pH 7,4, orange vers 7, jaune sous 6,8, violet si alcalin
    if (ph >= 7.6) return 'rgb(210,110,200)'; if (ph >= 7.2) return 'rgb(246,170,170)'; if (ph >= 6.95) return 'rgb(250,190,140)'; if (ph >= 6.75) return 'rgb(250,215,120)'; return 'rgb(245,230,110)';
  }

  CU.station({
    id: 'cellules', titre: 'Cultures de cellules', sous: 'Incubateur, flasques, microscope inversé', ordre: 20, couleurs: ['#2a3550', '#141a2a'], texte: '#dbe6ff', vignette: 'images/cellules/incubateur.webp',
    monter: function (hote, ctx) {
      injecterCSS();
      var racine = el('div', 'cuc'); hote.append(racine); var actif = null, vivant = true;
      ctx.titre('Cultures de cellules', 'Incubateur à 37 °C');
      ctx.surFiche(function () { return ficheGenerale(); });

      function ficheGenerale() {
        return '<h3>Cultiver des cellules</h3><p>Des cellules de peau, de rein, de cerveau ou de cœur peuvent vivre hors du corps, dans une boîte : un <b>milieu de culture</b> (sucres, acides aminés, vitamines), <b>37 °C</b> et <b>5 % de CO₂</b>. L\'incubateur règle tout cela.</p>' +
          '<p>Le milieu contient un indicateur coloré, le <b>rouge de phénol</b> : rose quand tout va bien, orange puis jaune quand les cellules l\'ont acidifié. C\'est le signal pour changer le milieu.</p><p>En vrai, on regarde ces cellules avec un <b>microscope inversé</b> (l\'objectif est sous la boîte) en contraste de phase : les cellules sont presque transparentes, la phase fait apparaître leur contour.</p>';
      }

      // ------------------------------------------------ écran 1 : l'incubateur
      function incubateur() {
        arreter(); racine.innerHTML = ''; racine.className = 'cuc'; ctx.titre('Cultures de cellules', 'Incubateur à 37 °C');
        var ban = el('div', 'ban'); ban.style.backgroundImage = 'url(' + ctx.imgUrl(DECOR + 'incubateur.webp') + ')'; ban.style.backgroundPosition = 'center 38%';
        ban.append(el('div', 'jauges', '<span class="led">37,0 °C</span><span class="led">CO₂ 5 %</span><span class="led">humidité 95 %</span>'), el('div', 'mot', 'Choisis une culture'));
        var gr = el('div', 'grille');
        ORDRE.forEach(function (k) {
          var c = CULT[k], b = el('button', 'cc', '<div class="im"></div><b>' + c.nom + '</b><span>' + c.court + '</span>'); b.type = 'button';
          if (k === 'levures') { try { var sm = S.creer('levures', { graine: 3 }); sm.avancer(5 * 3600); var cc = document.createElement('canvas'); CUC_RENDU.creer(cc, sm, {}).dessiner(0, {}); b.querySelector('.im').style.backgroundImage = 'url(' + cc.toDataURL('image/webp', .6) + ')'; } catch (e) { /* vignette facultative */ } }
          else ctx.img(c.vignette).then(function (im) { if (im) b.querySelector('.im').style.backgroundImage = 'url(' + im.src + ')'; });
          b.addEventListener('click', function () { ctx.son.clic(); ouvrir(k); }); gr.append(b);
        });
        var rangees = el('div', 'barre-lien'); var tiroir = CU.ui.bouton('Mon tiroir', { icone: 'note', onclick: function () { feuilleTiroir(); } }); rangees.append(tiroir);
        racine.append(ban, gr, el('div', 'petit', 'Ici, une culture vit sur des heures et des jours. Accélère le temps, ou range-la au microscope pour la regarder de plus près.'), rangees);
        ctx.son.nappe(true, { grave: .15, niveau: .03 });
      }
      function feuilleTiroir() {
        var f = CU.ui.feuille('Cultures rangées'); racine.append(f.el); var liste = window.ECHANTILLON ? ECHANTILLON.liste().filter(function (e) { return e.origine && e.origine.module === 'cultures' && e.vue && e.vue.culture; }) : [];
        if (!liste.length) f.corps.append(el('p', 'petit', 'Rien de rangé pour l\'instant. Dans une culture, touche « Regarder au microscope » : elle arrive ici, et dans le tiroir commun des microscopes.'));
        liste.slice(0, 12).forEach(function (e) {
          var cu = e.vue.culture, b = CU.ui.bouton((CULT[cu.type] ? CULT[cu.type].nom : e.nom) + ' · ' + fmtT(cu.ageH, CULT[cu.type] ? CULT[cu.type].unite : 'heure'), { onclick: function () { f.fermer(); ouvrir(cu.type, cu); } }); b.style.width = '100%'; b.style.marginBottom = '6px'; f.corps.append(b);
        });
        f.ouvrir();
      }

      // ------------------------------------------------ écran 2 : une culture
      function arreter() { if (actif) { actif.arret(); actif = null; } }
      function ouvrir(type, reprise) {
        arreter(); var C = CULT[type]; racine.innerHTML = ''; racine.className = 'cuc vue'; ctx.titre(C.nom, C.court);
        var etat = { mode: 'phase', outil: false, ralenti: false, fin: false, sale: true, qualite: 1, derniereImage: 0, derniereSim: 0, rythmeSon: -1 };
        var reg = reprise ? reprise.reglage : { T_C: C.T, nutriments: 1, CO2: 0.05 };
        var sim = S.creer(type, { graine: reprise ? reprise.graine : (Math.random() * 1e9) | 0, reglage: reg });
        var ageH0 = reprise ? reprise.ageH : 0; if (ageH0) sim.avancer(ageH0 * 3600, type === 'neurones' ? 900 : 300);
        if (type === 'cicatrisation' && !reprise) sim.avancer(0);
        var champ = el('div', 'champ'), cnv = el('canvas'), leg = el('div', 'legende'), ech = el('div', 'echelle'), note = el('div', 'note'); champ.append(cnv, leg, ech, note);
        var rendu = CUC_RENDU.creer(cnv, sim, { resolution: 1 });
        var trace = null, tx = null, hist = []; if (C.battement) { trace = el('canvas', 'trace'); trace.width = 220; trace.height = 52; champ.append(trace); tx = trace.getContext('2d'); }
        var pan = el('div', 'pan'); racine.append(champ, pan);
        var reg_ = ctx.regie({ unite: C.unite, vitesses: [{ id: 'pause', icone: 'pause', hParS: 0 }, { id: 'x1', icone: 'lecture', hParS: C.vit[0] }, { id: 'x2', icone: 'rapide', hParS: C.vit[1] }, { id: 'film', icone: 'film', hParS: C.vit[2] }], depart: 'x1', max_h: C.max_h, instantanes: true });
        reg_.tH = ageH0;
        pan.append(reg_.el);
        reg_.surTic(function (dtH) { sim.avancer(dtH * 3600, type === 'neurones' ? 900 : type === 'levures' ? 120 : 180); etat.sale = true; });
        reg_.surInstantane({ prendre: function () { return sim.instantane(); }, restaurer: function (o) { sim.restaurer(o); etat.sale = true; } });

        // modes d'observation
        if (C.fluo) pan.append(CU.ui.rang([{ id: 'phase', texte: 'Contraste de phase', icone: 'oeil' }, { id: 'fluo', texte: 'Fluorescence', icone: 'soleil' }], 'phase', function (m) { etat.mode = m; etat.sale = true; if (m === 'fluo') ctx.toast(fluoMsg(type), 4200); }));
        if (C.battement) pan.append(CU.ui.rang([{ id: 'reel', texte: 'Vraie vitesse' }, { id: 'lent', texte: 'Ralenti ×20' }], 'reel', function (m) { etat.ralenti = m === 'lent'; }));
        // température
        var T = sim.reglage.T_C, cur = CU.ui.curseur('Température', C.defTemp ? C.defTemp[0] : 30, C.defTemp ? C.defTemp[1] : 42, 0.5, T, function (v) { sim.reglage.T_C = v; maj(); });
        pan.append(cur);
        var milieu = el('div', 'milieu'), vase = el('div', 'vase'), teinte = el('i'); vase.style.backgroundImage = 'url(' + ctx.imgUrl(DECOR + (C.vase === 'plaque' ? 'plaque-6puits.webp' : 'flasque-t75.webp')) + ')'; vase.append(teinte);
        var texteMilieu = el('span', null, ''); milieu.append(vase, texteMilieu);
        if (type !== 'levures') { var rem = CU.ui.bouton('Changer le milieu', { icone: 'goutte', onclick: function () { sim.reglage.nutriments = 1; sim.milieuT0H = reg_.tH; ctx.son.souffle(); ctx.toast('Milieu frais : les cellules repartent.'); maj(); } }); milieu.append(rem); }
        pan.append(milieu);
        var outils = el('div', 'barre-lien');
        if (C.outil === 'griffe') { var bg = CU.ui.bouton('Gratter', { icone: 'plus', on: false, onclick: function () { etat.outil = !etat.outil; bg.classList.toggle('on', etat.outil); ctx.toast(etat.outil ? 'Glisse le doigt sur les cellules pour les gratter.' : 'Grattage terminé.', 2500); } }); outils.append(bg); }
        outils.append(CU.ui.bouton('Photo', { icone: 'photo', onclick: function () { rendu.dessiner(tempsReel(), { mode: etat.mode }); ctx.photo(cnv, C.nom.toLowerCase()); } }));
        outils.append(CU.ui.bouton('Regarder au microscope', { icone: 'micro', onclick: function () { versMicroscope(); } }));
        pan.append(outils); if (!reprise) pan.append(el('div', 'petit', C.note));
        var neuf = CU.ui.bouton('Nouvelle culture', { icone: 'neuf', onclick: function () { ouvrir(type); } }); pan.append(neuf);
        var retour = CU.ui.bouton('Incubateur', { icone: 'retour', onclick: function () { incubateur(); } }); pan.append(retour);

        // geste : gratter
        var drag = null;
        cnv.addEventListener('pointerdown', function (e) { if (!etat.outil || type !== 'cicatrisation') return; var p = pos(e); drag = p; cnv.setPointerCapture(e.pointerId); e.preventDefault(); });
        cnv.addEventListener('pointermove', function (e) { if (!drag) return; var p = pos(e); var n = sim.griffer(drag[0], drag[1], p[0], p[1], 20); drag = p; if (n) { sim.trou0 = Math.max(sim.trou0, sim.trou()); etat.sale = true; if (Math.random() < .3) ctx.son.tic(); } });
        cnv.addEventListener('pointerup', function () { drag = null; }); cnv.addEventListener('pointercancel', function () { drag = null; });
        function pos(e) { var r = cnv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * sim.w_um, (e.clientY - r.top) / r.height * sim.h_um]; }

        function tempsReel() { return performance.now() / 1000; }
        var tBat = 0;
        function fluoMsg(t) { return t === 'neurones' ? 'Noyaux en bleu, neurones en vert ; le calcium qui monte fait flasher la cellule.' : t === 'cardiomyocytes' ? 'Un indicateur de calcium : la cellule s\'allume quand elle se contracte.' : 'Noyaux en bleu, cytoplasme en vert. Les chromosomes d\'une cellule qui se divise brillent.'; }
        function maj() {
          var st = sim.stats(), vieux = Math.max(0, reg_.tH - (sim.milieuT0H || 0)), dens = type === 'fibroblastes' ? clamp(st.confluence * 1.3, .2, 1) : type === 'cicatrisation' ? clamp(sim.cells.length / 600, .2, 1) : type === 'levures' ? clamp(sim.cells.length / 150, .1, 1) : .35;
          var ph2 = clamp(7.42 - 0.9 * clamp(vieux / (type === 'levures' ? 14 : type === 'cicatrisation' ? 40 : 96) * dens * 1.4, 0, 1), 6.5, 7.5); teinte.style.background = couleurMilieu(ph2); sim.ph = ph2;
          texteMilieu.textContent = type === 'levures' ? 'Eau sucrée' : (ph2 > 7.15 ? 'Milieu rose : tout va bien.' : ph2 > 6.9 ? 'Milieu qui vire à l\'orange.' : 'Milieu jaune : il faut le changer !');
          if (type !== 'levures') sim.reglage.nutriments = ph2 > 6.95 ? 1 : clamp(0.35 + (ph2 - 6.6) * 1.6, 0.35, 1);
          var t = sim.reglage.T_C, f = S.facteurT(t, S.CROIS[type]); var L = [];
          L.push(C.nom + ' · ' + fmtT(reg_.tH, C.unite));
          if (type === 'fibroblastes') L.push(st.n + ' cellules · tapis ' + Math.round(st.confluence * 100) + ' % · ' + st.mitoses + ' en division');
          else if (type === 'cicatrisation') L.push('plaie : ' + Math.round(st.trou_um) + ' µm · fermée à ' + Math.round(st.ferme * 100) + ' %');
          else if (type === 'neurones') L.push('prolongements : ' + (st.longueur_um / 1000).toFixed(1).replace('.', ',') + ' mm · synapses ' + st.synapses);
          else if (type === 'cardiomyocytes') L.push(st.centres === 0 ? 'ça ne bat pas encore' : st.centres > 1 ? st.centres + ' foyers qui battent chacun à leur rythme' : 'un seul cœur : ' + st.bpm + ' battements/min');
          else L.push(st.n + ' cellules · ' + st.bourgeons + ' bourgeons');
          if (f < 0) L.push('trop chaud : elles meurent'); else if (f === 0) L.push('trop froid : plus rien ne pousse'); else if (f < 0.45) L.push('température basse : tout est ralenti');
          leg.innerHTML = L.map(function (x) { return '<div>' + x + '</div>'; }).join('');
          var barre = type === 'levures' ? 10 : type === 'cardiomyocytes' ? 50 : 100, pxw = cnv.getBoundingClientRect().width || 300;
          ech.innerHTML = barre + ' µm<i style="width:' + Math.max(18, barre / sim.w_um * pxw) + 'px"></i>';
        }
        var dernierMaj = 0;
        function boucle(now) {
          if (!vivant || actif !== moi) return;
          var tR = tempsReel(), dt = Math.min(0.1, (now - (boucle.p || now)) / 1000); boucle.p = now;
          if (type === 'neurones' || type === 'cardiomyocytes') { tBat += dt * (etat.ralenti ? 0.05 : 1); }
          if (type === 'neurones') { sim.tick(dt, tR); }
          var dyn = type === 'neurones' || type === 'cardiomyocytes' || (type === 'levures') || (type === 'fibroblastes' && reg_.courant && reg_.courant.hParS > 0.0001 && false);
          var act = reg_.courant && reg_.courant.hParS > 0;
          var intervalle = (type === 'cardiomyocytes' || type === 'neurones') ? 40 : act ? 70 : 220;
          if (now - etat.derniereImage > intervalle && (etat.sale || dyn || act)) {
            etat.derniereImage = now; var t0 = performance.now();
            rendu.dessiner(type === 'cardiomyocytes' ? tBat : tR, { mode: etat.mode, vitOnde: 30 }); etat.sale = false;
            var cout = performance.now() - t0; etat.cout = etat.cout ? etat.cout * .9 + cout * .1 : cout;
            if (etat.cout > 55 && etat.qualite > 0.6) { etat.qualite = 0.7; cnv.style.imageRendering = 'auto'; actif.rendu = rendu = CUC_RENDU.creer(cnv, sim, { resolution: 0.7 }); etat.cout = 0; }
            if (tx) traceBattement(tBat);
          }
          if (now - dernierMaj > 250) { dernierMaj = now; maj(); }
          if (C.battement && ctx.son.actif && etat.mode !== 'x') { var st = sim.stats(); if (st.centres === 1 && st.bpm) { var per = 60 / st.bpm, k = Math.floor(tBat / per); if (k !== etat.rythmeSon) { if (etat.rythmeSon >= 0 && !etat.ralenti) ctx.son.tic(); etat.rythmeSon = k; } } }
          requestAnimationFrame(boucle);
        }
        function traceBattement(t) { // moyenne de la contraction sur le champ, en courbe qui défile
          var s = 0, n = 0; sim.cells.forEach(function (a, i) { if (i % 3) return; s += sim.contraction(a, t, 30); n++; });
          hist.push(n ? s / n : 0); if (hist.length > 110) hist.shift(); tx.clearRect(0, 0, 220, 52); tx.strokeStyle = 'rgba(160,255,190,.95)'; tx.lineWidth = 2; tx.beginPath();
          hist.forEach(function (v, i) { var x = i * 2, y = 48 - v * 44; i ? tx.lineTo(x, y) : tx.moveTo(x, y); }); tx.stroke();
        }
        function versMicroscope() {
          var st = sim.stats(), ageH = reg_.tH;
          var spec = { nom: C.nom + ' · ' + fmtT(ageH, C.unite), genre: type === 'levures' ? 'levures' : 'cellules', espece: type, support: C.vase === 'tube' ? 'lame' : 'boite-petri', ageH: ageH, temperature_C: sim.reglage.T_C, milieu: 'milieu-culture', taille_mm: C.mm,
            notes: [C.latin, 'Doublement : ' + C.doubl], culture: { type: type, graine: sim.graine, ageH: ageH, reglage: sim.reglage }, population: Math.max(1, st.n || 1) };
          try { cnv.getContext('2d'); spec.image = vignette(cnv); } catch (e) { /* pas de vignette */ }
          ctx.versMicroscope(spec);
        }
        function vignette(c) { var t = document.createElement('canvas'); t.width = 160; t.height = Math.round(160 * c.height / c.width); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); return t.toDataURL('image/webp', 0.7); }

        ctx.surFiche(function () { return '<h3>' + C.nom + '</h3><p><b>' + C.latin + '</b></p><p>' + ficheTexte(type) + '</p><p class="petit">Division : ' + C.doubl + '.</p>'; });
        var moi = { arret: function () { reg_.pause && 0; }, rendu: rendu }; actif = moi; maj(); requestAnimationFrame(boucle);
        ctx.son.nappe(true, { grave: .1, niveau: .025 });
      }
      function ficheTexte(t) {
        return { fibroblastes: 'Les fibroblastes fabriquent la « colle » de la peau. En boîte, ils rampent à environ 0,4 µm par minute (une dizaine de micromètres par heure), s\'alignent entre voisins et se divisent. Quand ils se touchent, ils s\'arrêtent : c\'est l\'<b>inhibition de contact</b>. Une division dure environ 45 minutes : la cellule s\'arrondit, puis les deux moitiés se séparent.',
          cicatrisation: 'On gratte un tapis de cellules épithéliales : c\'est une « blessure » miniature. Les cellules du bord avancent (environ 8 µm par heure), poussées et tirées par leurs voisines, jusqu\'à refermer la plaie en un jour ou deux. C\'est le même principe que la cicatrisation de ta peau.',
          neurones: 'Les neurones d\'un embryon de rat poussent en quelques jours : le prolongement le plus long devient l\'<b>axone</b> (environ 30 µm par heure), les autres des <b>dendrites</b>. Quand ils se touchent, ils forment des synapses et, après une semaine, le réseau s\'active spontanément.',
          cardiomyocytes: 'Des cellules de cœur obtenues à partir de cellules souches se mettent à battre toutes seules, d\'abord par petits îlots, puis ensemble (une cinquantaine de battements par minute à une centaine). L\'onde de contraction traverse le tapis à quelques centimètres par seconde : en vrai, c\'est trop rapide à voir, d\'où le ralenti.',
          levures: 'La levure de boulanger se multiplie par <b>bourgeonnement</b> : un bourgeon pousse sur la cellule mère, reçoit un noyau, puis se détache en laissant une cicatrice. À 30 °C avec du sucre, une génération dure environ 90 minutes. Trop froid, elle ralentit ; au-delà de 45 °C, elle meurt.' }[t];
      }
      incubateur();
      return { demonter: function () { vivant = false; arreter(); ctx.son.nappe(false); }, redim: function () { if (actif && actif.rendu) { /* le canvas s'adapte en CSS */ } } };
    }
  });
})();
