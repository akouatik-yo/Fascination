/* Voyages — Cultures : station « Bactéries sur gélose ».
   Une boîte de Petri : on strie (isolement), on dépose des gouttes (dilutions), on étale et on pose des disques d'antibiotiques (antibiogramme),
   on incube à la température choisie, on laisse vieillir. On touche une colonie pour la découvrir ou la regarder au microscope. */
(function () {
  'use strict';
  if (!window.CU || !window.CUB_SIM || !window.CUB_RENDU) return;
  var CU = window.CU, el = CU.el, clamp = CU.clamp, B = window.CUB_SIM, ESP = B.ESP;

  var CSS = '.cub{position:absolute;inset:0;display:flex;flex-direction:column;gap:8px;padding:8px 10px 10px;overflow:auto;-webkit-overflow-scrolling:touch}' +
    '.cub .ban{position:relative;border-radius:14px;overflow:hidden;min-height:120px;flex:0 0 auto;background:#0b0a08 center/cover;border:1px solid var(--trait,#5b4a2e)}.cub .ban .mot{position:absolute;left:12px;bottom:10px;font:italic 16px Georgia,serif;color:#fff;text-shadow:0 1px 6px #000}' +
    '.cub .grille{display:grid;grid-template-columns:1fr 1fr;gap:8px}.cub .cc{display:flex;flex-direction:column;text-align:left;background:var(--panneau,#221b13);border:1px solid var(--trait,#5b4a2e);border-radius:12px;padding:0;overflow:hidden;color:var(--texte,#f1e8d6);min-height:44px;cursor:pointer}' +
    '.cub .cc:active{transform:scale(.98)}.cub .cc .im{height:92px;background:#222 center/cover}.cub .cc b{display:block;padding:6px 9px 0;font:600 15px Georgia,serif;color:#f3e3b8}.cub .cc span{display:block;padding:0 9px 8px;font-size:12.5px;color:var(--etiq,#c9b78e);line-height:1.25}' +
    '.cub .boite{position:relative;flex:0 0 auto;align-self:center;width:100%;max-width:min(100%,calc(100vh - 360px));aspect-ratio:1;border-radius:50%;overflow:hidden;background:#16120d;touch-action:none;border:1px solid var(--trait,#5b4a2e)}' +
    '.cub .boite canvas{display:block;width:100%;height:100%;touch-action:none}.cub .leg{color:#f4ecd8;font:600 12.5px ui-monospace,Menlo,monospace;text-align:center;min-height:36px;line-height:1.4}' +
    '.cub .zone{position:relative;flex:0 0 auto;align-self:center;width:100%;display:flex;flex-direction:column;align-items:center;gap:6px}.cub .carte{position:absolute;left:8px;right:8px;top:8px;background:rgba(20,16,11,.93);border:1px solid var(--trait,#5b4a2e);border-radius:12px;padding:9px 10px;font-size:13px;color:var(--texte,#f1e8d6);z-index:3}' +
    '.cub .carte h4{margin:0 0 2px;font:600 16px Georgia,serif;color:#f3e3b8}.cub .carte .bt{display:flex;gap:8px;margin-top:8px}.cub .carte .bt .cu-btn{flex:1;min-height:44px}' +
    '.cub .pan{display:flex;flex-direction:column;gap:8px;flex:0 0 auto}.cub .defil{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;-webkit-overflow-scrolling:touch}.cub .puce{flex:0 0 auto;min-height:44px;padding:0 12px;border-radius:22px;border:1px solid var(--trait,#5b4a2e);background:var(--panneau,#221b13);color:var(--texte,#f1e8d6);font-size:13.5px;display:flex;align-items:center;gap:7px;cursor:pointer}' +
    '.cub .puce.on{border-color:var(--accent,#e2b65a);box-shadow:0 0 0 1px var(--accent,#e2b65a) inset;color:#fff}.cub .puce i{width:14px;height:14px;border-radius:50%;display:inline-block;border:1px solid rgba(255,255,255,.4)}' +
    '.cub .petit{font-size:12.5px;color:var(--etiq,#c9b78e);line-height:1.35}.cub .barre-lien{display:flex;gap:8px}.cub .barre-lien .cu-btn{flex:1;min-height:44px}.cub .cu-btn{min-height:44px}' +
    '@media (orientation:landscape) and (min-width:760px){.cub.vue{flex-direction:row;align-items:flex-start}.cub.vue .zone{flex:1 1 55%}.cub.vue .boite{max-width:calc(100vh - 130px)}.cub.vue .pan{flex:0 0 340px;max-height:100%;overflow:auto}.cub .grille{grid-template-columns:repeat(3,1fr)}}';
  var COURT = { ecoli: 'E. coli', staph: 'Staph. doré', pseudomonas: 'Pyocyanique', serratia: 'Serratia', bacillus: 'Bacille du foin', proteus: 'Proteus', micrococcus: 'Micrococcus', strepto: 'Streptocoque', mixte: 'Prélèvement mêlé' };
  var PASTILLE = { ecoli: '#e2dac4', staph: '#e8be4a', pseudomonas: '#77c9a8', serratia: '#d6283a', bacillus: '#dccaa6', proteus: '#e6dece', micrococcus: '#f4d628', strepto: '#cfc8bc', mixte: 'conic-gradient(#e2dac4,#e8be4a,#77c9a8,#dccaa6,#e2dac4)' };
  var DECOR = 'images/cellules/', IMGS = ['gel-nutritive', 'gel-sang', 'gel-mh', 'gel-macconkey', 'col-creme', 'col-ridee', 'col-rouge', 'col-muqueuse'];
  function fmtT(h) { var j = Math.floor(h / 24); return 'jour ' + j + ' · ' + Math.floor(h - j * 24) + ' h'; }
  function injecter() { if (document.getElementById('cub-css')) return; var s = el('style'); s.id = 'cub-css'; s.textContent = CSS; document.head.append(s); }

  CU.station({
    id: 'bacteries', titre: 'Bactéries sur gélose', sous: 'Stries, colonies, antibiogramme', ordre: 25, couleurs: ['#3b2a1c', '#1a120b'], texte: '#f5e3c4', vignette: 'images/cellules/gel-sang.webp',
    monter: function (hote, ctx) {
      injecter(); var racine = el('div', 'cub'); hote.append(racine); var actif = null, vivant = true, images = {}, spDepart = null;
      IMGS.forEach(function (k) { ctx.img(DECOR + k + '.webp').then(function (im) { if (im) images[k] = im; }); });
      ctx.titre('Bactéries sur gélose', 'Choisis une boîte');
      ctx.surFiche(function () { return 'bacteries'; });
      /* ---------- écran 1 : choisir une boîte ---------- */
      function accueil() {
        arreter(); racine.innerHTML = ''; racine.className = 'cub'; ctx.titre('Bactéries sur gélose', 'Choisis une boîte');
        var ban = el('div', 'ban'); ban.style.backgroundImage = 'url(' + ctx.imgUrl(DECOR + 'paillasse-labo.webp') + ')'; ban.append(el('div', 'mot', 'Une boîte, des milliards de bactéries')); racine.append(ban);
        var gr = el('div', 'grille'); racine.append(gr);
        Object.keys(B.MILIEUX).forEach(function (k) { var M = B.MILIEUX[k], b = el('button', 'cc', '<div class="im" style="background-image:url(' + ctx.imgUrl(DECOR + M.img + '.webp') + ');background-position:center"></div><b>' + M.nom + '</b><span>' + M.note + '</span>'); b.type = 'button'; b.addEventListener('click', function () { ctx.son.clic(); boite({ milieu: k }); }); gr.append(b); });
        var air = el('button', 'cc', '<div class="im" style="background-image:url(' + ctx.imgUrl(DECOR + 'gel-nutritive.webp') + ');background-position:center"></div><b>Boîte laissée ouverte</b><span>Une heure dans une cuisine : qu\'est-ce qui est tombé dedans ?</span>'); air.type = 'button';
        air.addEventListener('click', function () { ctx.son.clic(); boite({ milieu: 'nutritive', air: true }); }); gr.append(air);
        var rb = el('div', 'barre-lien'); rb.append(CU.ui.bouton('Mon tiroir', { icone: 'note', onclick: tiroir })); racine.append(el('div', 'petit', 'Chaque boîte contient de la gélose (un bouillon solidifié) : c\'est le garde-manger des bactéries.'), rb);
      }
      function tiroir() {
        var f = CU.ui.feuille('Boîtes rangées'); racine.append(f.el); if (window.ECHANTILLON && CU.recevoir) ECHANTILLON.liste().filter(function (e) { return e.origine && e.origine.module === 'laboratoire' && e.support === 'boite-petri' && e.vivant; }).slice(0, 6).forEach(function (e) { var b = CU.ui.bouton(e.nom, { onclick: function () { f.fermer(); CU.recevoir(e.id); } }); b.style.width = '100%'; b.style.marginBottom = '6px'; f.corps.append(b); });
        var L = window.ECHANTILLON ? ECHANTILLON.liste().filter(function (e) { return e.origine && e.origine.module === 'cultures' && e.vue && e.vue.culture && e.vue.culture.type === 'gelose'; }) : [];
        if (!L.length) f.corps.append(el('p', 'petit', 'Aucune boîte rangée. Dans une boîte, touche une colonie puis « Regarder au microscope » : la boîte est rangée ici.'));
        L.slice(0, 10).forEach(function (e) { var b = CU.ui.bouton(e.nom, { onclick: function () { f.fermer(); boite({ reprise: e.vue.culture }); } }); b.style.width = '100%'; b.style.marginBottom = '6px'; f.corps.append(b); });
        f.ouvrir();
      }
      function arreter() { if (actif) { actif.arret = true; actif = null; } }

      /* ---------- écran 2 : la boîte ---------- */
      function boite(o) {
        arreter(); racine.innerHTML = ''; racine.className = 'cub vue';
        var P = B.creer({ graine: (Math.random() * 1e9) | 0, milieu: o.reprise ? o.reprise.etat.milieu : o.milieu, T_C: o.reprise ? o.reprise.etat.T_C : 37 });
        if (o.reprise) P.restaurer(o.reprise.etat);
        var M = B.MILIEUX[P.milieu]; ctx.titre(M.nom, 'Boîte de Petri');
        var etat = { outil: 'observer', sp: spDepart || 'ecoli', dil: 2, ab: 'AMP', sale: true, sel: null, trace: null, qual: 1, derniere: 0, premier: !o.reprise };
        var zone = el('div', 'zone'), bx = el('div', 'boite'), cnv = el('canvas'), leg = el('div', 'leg'), carte = el('div', 'carte'); carte.hidden = true;
        var taille = Math.min(900, Math.round(Math.max(520, Math.min(window.devicePixelRatio || 1, 2) * 420))); cnv.width = cnv.height = taille; bx.append(cnv); zone.append(bx, carte); zone.append(leg);
        var rendu = CUB_RENDU.creer(cnv, P, { img: images });
        var pan = el('div', 'pan'); racine.append(zone, pan);
        var rg = ctx.regie({ unite: 'jour', vitesses: [{ id: 'pause', icone: 'pause', hParS: 0 }, { id: 'x1', icone: 'lecture', hParS: 1 }, { id: 'x2', icone: 'rapide', hParS: 6 }, { id: 'film', icone: 'film', hParS: 24 }], depart: 'pause', max_h: 14 * 24, instantanes: true });
        rg.tH = P.t; pan.append(rg.el);
        rg.surTic(function (dtH) { P.avancer(dtH); etat.sale = true; });
        rg.surInstantane({ prendre: function () { return P.instantane(); }, restaurer: function (s) { P.restaurer(s); etat.sale = true; } });
        // outils
        var outils = CU.ui.rang([{ id: 'observer', texte: 'Regarder', icone: 'loupe' }, { id: 'strier', texte: 'Strier', icone: 'pincee' }, { id: 'goutte', texte: 'Goutte', icone: 'goutte' }, { id: 'disque', texte: 'Disques', icone: 'plus' }], 'observer', function (id) { etat.outil = id; ligne(); carte.hidden = true; etat.sel = null; etat.sale = true; ctx.toast(AIDE[id], 3200); });
        var AIDE = { observer: 'Touche une colonie pour la découvrir. Pince pour zoomer.', strier: 'Trace un trait avec le doigt : l\'öse dépose des bactéries, de moins en moins.', goutte: 'Touche la gélose pour déposer une goutte de la dilution choisie.', disque: 'Étale d\'abord une bactérie en nappe, puis pose des disques d\'antibiotiques.' };
        pan.append(outils);
        var lig = el('div'); pan.append(lig);
        function chips(items, actifId, fn, couleur) { var d = el('div', 'defil'); items.forEach(function (it) { var b = el('button', 'puce' + (it.id === actifId ? ' on' : ''), (couleur ? '<i style="background:' + (PASTILLE[it.id] || '#888') + '"></i>' : '') + it.t); b.type = 'button'; b.addEventListener('click', function () { ctx.son.clic(); fn(it.id); [].forEach.call(d.children, function (c) { c.classList.remove('on'); }); b.classList.add('on'); }); d.append(b); }); return d; }
        function especes() { return B.ORDRE.concat(['mixte']).map(function (k) { return { id: k, t: COURT[k] }; }); }
        function ligne() {
          lig.innerHTML = '';
          if (etat.outil === 'strier' || etat.outil === 'goutte' || etat.outil === 'disque') lig.append(el('div', 'petit', etat.outil === 'disque' ? 'Bactérie à étaler :' : 'Bactérie déposée :'), chips(especes(), etat.sp, function (k) { etat.sp = k; }, true));
          if (etat.outil === 'goutte') lig.append(el('div', 'petit', 'Dilution (de moins en moins de bactéries) :'), chips([{ id: 0, t: 'pur' }, { id: 1, t: '÷ 10' }, { id: 2, t: '÷ 100' }, { id: 3, t: '÷ 1000' }], etat.dil, function (k) { etat.dil = +k; }));
          if (etat.outil === 'disque') {
            var bl = el('div', 'barre-lien'); bl.append(CU.ui.bouton('Étaler en nappe', { icone: 'goutte', onclick: function () { if (P.etaler(etat.sp)) { ctx.son.souffle(); demarrer(); ctx.toast('Nappe étalée. Pose maintenant des disques.'); } else ctx.toast(P.refus || 'Ça ne pousse pas ici.', 4200); etat.sale = true; } }));
            lig.append(bl, el('div', 'petit', 'Antibiotique du prochain disque :'), chips(Object.keys(B.ANTIBIOS).map(function (k) { return { id: k, t: B.ANTIBIOS[k].nom }; }), etat.ab, function (k) { etat.ab = k; }));
          }
        }
        ligne();
        // température d'incubation
        var tc = el('div'); tc.append(el('div', 'petit', 'Incubateur :'), chips([{ id: 4, t: 'Frigo 4 °C' }, { id: 22, t: '22 °C' }, { id: 30, t: '30 °C' }, { id: 37, t: '37 °C' }, { id: 44, t: '44 °C' }], P.T_C, function (k) { P.T_C = +k; etat.sale = true; if (+k >= 44) ctx.toast('Très chaud : beaucoup de bactéries ne supportent pas.', 3500); if (+k === 4) ctx.toast('Au frigo, presque rien ne pousse.', 3000); })); pan.append(tc);
        var bas = el('div', 'barre-lien'); bas.append(CU.ui.bouton('Photo', { icone: 'photo', onclick: function () { selDessin(); ctx.photo(cnv, 'gelose'); } }), CU.ui.bouton('Nouvelle boîte', { icone: 'neuf', onclick: accueil })); pan.append(bas);
        if (o.air && etat.premier) { airOuvert(); }
        if (o.recu && etat.premier) { var Rr = P.rng; for (var ir = 0; ir < 34; ir++) { var ar = Rr() * 6.283, rr = Math.sqrt(Rr()) * 38; P.semer(o.recu, Math.cos(ar) * rr, Math.sin(ar) * rr); } ctx.titre(o.nom || M.nom, 'Ensemencée au laboratoire'); demarrer(); ctx.toast('Ta boîte arrive du laboratoire : les colonies apparaissent en un jour ou deux.', 5200); }

        function airOuvert() { // une heure à l'air libre : quelques particules, des spores, un doigt posé…
          var R = P.rng, n = 10 + (R() * 12 | 0); for (var i = 0; i < n; i++) { var a = R() * 6.283, r = Math.sqrt(R()) * 38; P.semer('mixte', Math.cos(a) * r, Math.sin(a) * r); } etat.sale = true; demarrer(); P.contam = { t: 60 + R() * 70, x: (R() - .5) * 60, y: (R() - .5) * 60 }; }
        function demarrer() { if (etat.premier || (rg.courant && rg.courant.id === 'pause')) { etat.premier = false; rg.vitesse('x2'); } }
        // gestes : un doigt = outil ; deux doigts = zoom ; double tape = zoom
        var ptrs = {}, pinch = null, vue = { cx: 0, cy: 0, z: 1 }, dernierTap = 0, depl = null, trace = null;
        function xy(e) { var r = cnv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cnv.width, (e.clientY - r.top) / r.height * cnv.height]; }
        function dansBoite(m) { return Math.hypot(m[0], m[1]) <= B.RP - 1; }
        cnv.addEventListener('pointerdown', function (e) {
          cnv.setPointerCapture(e.pointerId); ptrs[e.pointerId] = xy(e); e.preventDefault(); var ids = Object.keys(ptrs);
          if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: vue.z }; trace = null; depl = null; return; }
          var p = ptrs[e.pointerId]; depl = { p: p, cx: vue.cx, cy: vue.cy, bouge: 0, t: e.timeStamp };
          if (etat.outil === 'strier') { var m = rendu.mm(p[0], p[1]); trace = [m]; }
        });
        cnv.addEventListener('pointermove', function (e) {
          if (!ptrs[e.pointerId]) return; ptrs[e.pointerId] = xy(e); var ids = Object.keys(ptrs);
          if (ids.length === 2 && pinch) { var a = ptrs[ids[0]], b = ptrs[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); vue.z = clamp(pinch.z * d / pinch.d, 1, 8); borner(); etat.sale = true; return; }
          if (!depl) return; var p = ptrs[e.pointerId]; depl.bouge = Math.max(depl.bouge, Math.hypot(p[0] - depl.p[0], p[1] - depl.p[1]));
          if (etat.outil === 'strier' && trace) { var m = rendu.mm(p[0], p[1]); var l = trace[trace.length - 1]; if (Math.hypot(m[0] - l[0], m[1] - l[1]) > 0.6) { trace.push(m); etat.sale = true; } }
          else if (vue.z > 1 && depl.bouge > 4) { var s = rendu.px_par_mm(); vue.cx = depl.cx - (p[0] - depl.p[0]) / s; vue.cy = depl.cy - (p[1] - depl.p[1]) / s; borner(); etat.sale = true; }
        });
        function fin(e) {
          var p = ptrs[e.pointerId]; delete ptrs[e.pointerId]; if (Object.keys(ptrs).length < 2) pinch = null; if (!depl || !p) return; var d = depl; depl = null;
          if (etat.outil === 'strier' && trace) { if (trace.length > 2) { var n = P.strie(trace, etat.sp); if (!n && P.refus) { ctx.toast(P.refus, 4200); P.refus = null; } else { ctx.son.souffle(); demarrer(); } } trace = null; etat.sale = true; return; }
          if (d.bouge > 8) return; var m = rendu.mm(p[0], p[1]), now = e.timeStamp;
          if (etat.outil === 'observer') {
            if (now - dernierTap < 320) { vue.z = vue.z > 1.5 ? 1 : 3.2; vue.cx = vue.z > 1 ? m[0] : 0; vue.cy = vue.z > 1 ? m[1] : 0; borner(); dernierTap = 0; etat.sale = true; return; } dernierTap = now; choisir(m);
          } else if (etat.outil === 'goutte') { if (dansBoite(m)) { var k = P.goutte(m[0], m[1], etat.dil, etat.sp); if (!k && P.refus) { ctx.toast(P.refus, 4200); P.refus = null; } else { ctx.son.bulle(); demarrer(); if (!k) ctx.toast('Trop dilué : aucune bactérie dans la goutte.', 2500); } etat.sale = true; } }
          else if (etat.outil === 'disque') { if (!P.lawns.length) { ctx.toast('Étale d\'abord une bactérie en nappe.', 3000); return; } if (P.disque(m[0], m[1], etat.ab)) { ctx.son.tic(); etat.sale = true; } else ctx.toast('Pas ici : trop près du bord ou d\'un autre disque (7 au plus).', 2600); }
        }
        cnv.addEventListener('wheel', function (e) { e.preventDefault(); vue.z = clamp(vue.z * Math.exp(-e.deltaY * 0.0012), 1, 8); borner(); etat.sale = true; }, { passive: false }); // souris
        cnv.addEventListener('pointerup', fin); cnv.addEventListener('pointercancel', function (e) { delete ptrs[e.pointerId]; depl = null; pinch = null; trace = null; });
        function borner() { var l = Math.max(0, B.RP * (1 - 1 / vue.z)); var d = Math.hypot(vue.cx, vue.cy); if (d > l) { vue.cx *= l / d; vue.cy *= l / d; } }
        function choisir(m) {
          var best = null, bd = 1e9; P.colonies.forEach(function (c) { if (c.r < 0.12) return; var d = Math.hypot(c.x - m[0], c.y - m[1]) - c.r; if (d < bd) { bd = d; best = c; } });
          var tol = 2.2 / vue.z; if (best && bd < tol) { etat.sel = best; carteColonie(best); } else if (P.contam && P.t > P.contam.t && Math.hypot(P.contam.x - m[0], P.contam.y - m[1]) < Math.min(13, 0.3 + (P.t - P.contam.t) * .11) + 1) { etat.sel = null; carteMoisi(); } else { etat.sel = null; carte.hidden = true; }
          var dsq = null; P.discs.forEach(function (dq) { if (Math.hypot(dq.x - m[0], dq.y - m[1]) < 3.4) dsq = dq; }); if (dsq && !best) { carteDisque(dsq); } etat.sale = true;
        }
        function carteColonie(c) {
          var s = ESP[c.sp], diam = (2 * c.r).toFixed(1).replace('.', ',');
          carte.innerHTML = '<h4>' + s.nom + '</h4><div>' + s.court + ' · Gram ' + s.gram + ' · ' + s.forme + '<br>Colonie : ' + diam + ' mm, ' + s.relief + ' · âge ' + fmtT(P.t - c.t0) + (c.mort ? ' · morte (trop chaud)' : '') + '</div><div class="petit">' + s.fait + '</div><div class="bt"></div>';
          carte.querySelector('.bt').append(CU.ui.bouton('Regarder au microscope', { icone: 'micro', onclick: function () { versMicro(c); } }), CU.ui.bouton('Fermer', { onclick: function () { carte.hidden = true; etat.sel = null; etat.sale = true; } })); carte.hidden = false;
        }
        function carteMoisi() { carte.innerHTML = '<h4>Une moisissure de l\'air</h4><div>Une spore est tombée quand le couvercle a bougé. Son feutrage blanc s\'étend vite, puis devient gris-vert quand elle fabrique ses propres spores.</div><div class="bt"></div>'; carte.querySelector('.bt').append(CU.ui.bouton('Fermer', { onclick: function () { carte.hidden = true; } })); carte.hidden = false; }
        function carteDisque(d) { var A = B.ANTIBIOS[d.ab], txt = ''; P.lawns.forEach(function (lw) { var z = P.zoneDisque(d, lw.sp); txt += ESP[lw.sp].court + ' : ' + (z ? 'zone claire de ' + Math.round(z) + ' mm (sensible)' : 'pas de zone : elle résiste') + '<br>'; }); carte.innerHTML = '<h4>Disque de ' + A.nom + '</h4><div>' + (txt || 'Étale une bactérie pour voir l\'effet.') + 'Plus la zone claire est large, plus la bactérie est sensible.</div><div class="bt"></div>'; carte.querySelector('.bt').append(CU.ui.bouton('Fermer', { onclick: function () { carte.hidden = true; } })); carte.hidden = false; }
        function versMicro(c) {
          var s = ESP[c.sp], etatP = P.instantane(); etatP.nut = etatP.nut.map(function (v) { return Math.round(v * 100) / 100; });
          var spec = { nom: s.court + ' · colonie de ' + (2 * c.r).toFixed(1).replace('.', ',') + ' mm', genre: 'bacteries', espece: c.sp, support: 'boite-petri', ageH: P.t - c.t0, temperature_C: P.T_C, milieu: 'gelose', taille_mm: 2 * c.r, notes: [s.nom + ' · Gram ' + s.gram + ' · ' + s.forme], culture: { type: 'gelose', etat: etatP }, population: Math.round(Math.PI * c.r * c.r * 2e7) };
          try { var v = document.createElement('canvas'); v.width = 160; v.height = 160; v.getContext('2d').drawImage(cnv, 0, 0, 160, 160); spec.image = v.toDataURL('image/webp', .7); } catch (x) { /* pas de vignette */ }
          ctx.versMicroscope(spec);
        }
        function selDessin() { rendu.dessiner(vue); }
        function tracerSel() { // anneau autour de la colonie choisie, et trait de strie en cours
          var C = cnv.getContext('2d'), s = rendu.px_par_mm(), W = cnv.width;
          if (etat.sel) { var c = etat.sel, x = W / 2 + (c.x - vue.cx) * s, y = W / 2 + (c.y - vue.cy) * s; C.save(); C.strokeStyle = 'rgba(255,255,255,.9)'; C.lineWidth = 2; C.setLineDash([6, 5]); C.beginPath(); C.arc(x, y, c.r * s + 7, 0, 6.283); C.stroke(); C.restore(); }
          if (trace && trace.length > 1) { C.save(); C.strokeStyle = 'rgba(255,255,230,.8)'; C.lineWidth = 2.5; C.lineCap = 'round'; C.beginPath(); trace.forEach(function (m, i) { var x = W / 2 + (m[0] - vue.cx) * s, y = W / 2 + (m[1] - vue.cy) * s; i ? C.lineTo(x, y) : C.moveTo(x, y); }); C.stroke(); C.restore(); }
        }
        function legende() {
          var n = P.compter(), L = [fmtT(P.t) + ' · ' + P.T_C + ' °C']; if (n) L.push(n + ' colonie' + (n > 1 ? 's' : '')); if (P.sec > 0.4) L.push('la gélose sèche'); var cu = P.colonies.filter(function (c) { return c.mort; }).length; if (cu) L.push('certaines ont cuit');
          if (P.T_C <= 5 && P.colonies.length) L.push('rien ne pousse au frigo'); if (P.contam && P.t > P.contam.t) L.push('une moisissure s\'est invitée'); leg.innerHTML = L.map(function (x) { return '<div>' + x + '</div>'; }).join('');
        }
        var moi = { arret: false, rendu: rendu }; actif = moi; var dl = 0;
        function boucle(now) {
          if (!vivant || moi.arret) return; requestAnimationFrame(boucle);
          if ((etat.sale || trace) && now - dl > (etat.qual < 1 ? 90 : 50)) { dl = now; var t0 = performance.now(); rendu.dessiner(vue); tracerSel(); etat.sale = false; legende(); var c = performance.now() - t0; etat.cout = etat.cout ? etat.cout * .9 + c * .1 : c; if (etat.cout > 60 && cnv.width > 560) { cnv.width = cnv.height = Math.round(cnv.width * .75); rendu = moi.rendu = CUB_RENDU.creer(cnv, P, { img: images }); rendu.dessiner(vue); tracerSel(); etat.qual = .75; etat.cout = 0; } }
        }
        requestAnimationFrame(boucle); ctx.son.nappe(true, { grave: .05, niveau: .02 });
        ctx.toast(o.air ? 'Boîte laissée à l\'air libre. Laisse le temps passer !' : 'Dépose des bactéries : strie, goutte ou nappe.', 3500);
      }
      accueil();
      // « Voir dans la scène » (cu-fiches.js) : une boîte de gélose nutritive, la bactérie choisie prête à être déposée
      return { demonter: function () { vivant = false; arreter(); ctx.son.nappe(false); }, redim: function () { }, voir: function (k) { if (k && k.recu) { spDepart = B.ESP[k.recu] ? k.recu : null; boite({ milieu: k.recu === 'strepto' ? 'sang' : 'nutritive', recu: k.recu, nom: String(k.nom || '').replace(/^Boîte ensemencée : /, '').replace(/^./, function (c) { return c.toUpperCase(); }) }); } else if (B.ESP[k]) { spDepart = k; boite({ milieu: 'nutritive' }); } } };
    }
  });
})();
