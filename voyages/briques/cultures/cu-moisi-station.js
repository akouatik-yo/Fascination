/* Cultures / moisissures : la station. Une tranche, des conditions, des spores ; on regarde le temps passer, puis on s'approche à la loupe. */
(function () {
  'use strict';
  var ESP = CUM_ESPECES.liste, SUP = CUM_SUPPORTS.liste, N = 256;
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var TEMPS = [{ id: 'froid', texte: '6 °', T: 6, titre: 'Au frigo, 6 degrés' }, { id: 'frais', texte: '16 °', T: 16, titre: 'Frais, 16 degrés' }, { id: 'tiede', texte: '24 °', T: 24, titre: 'Tiède, 24 degrés' }, { id: 'chaud', texte: '34 °', T: 34, titre: 'Chaud, 34 degrés' }];

  CU.station({
    id: 'moisissures', titre: 'Moisissures', sous: 'Laisse moisir, regarde grandir', ordre: 10, couleurs: ['#34503f', '#121c16'], texte: '#e6f2dc', vignette: 'images/moisi/accueil.webp',
    monter: function (hote, ctx) {
      var etat = { supId: 'pain-mie', T: 'tiede', eau: 'humide', lumiere: true, couvert: false, graine: (Math.random() * 1e9) | 0, esp: null, q: 1, sale: true, sel: null };
      var S = null, rendu = null, gl = null, sup = null, texPretes = false, morte = false, imgSup = null;
      hote.innerHTML = '<div class="mo"><div class="gauche"><div class="vue"><canvas></canvas><div class="coin hg" data-z="bar"></div><div class="coin hd" data-z="photo"></div><div class="coin bg" data-z="loupe"></div><div class="echelle"><i></i><span></span></div></div><div data-z="regie"></div></div><div class="bas"></div></div>';
      var vue = hote.querySelector('.vue'), cv = vue.querySelector('canvas'), bas = hote.querySelector('.bas'), echelle = vue.querySelector('.echelle');
      var V = { cx: 0.5, cy: 0.5, demi: 0.5 };
      var r = ctx.regie({ unite: 'jour', depart: 'pause', max_h: 40 * 24, instantanes: true, vitesses: [
        { id: 'pause', icone: 'pause', hParS: 0, titre: 'Pause' }, { id: 'x1', icone: 'lecture', hParS: 4, titre: 'Un jour toutes les 6 secondes' },
        { id: 'x2', icone: 'rapide', hParS: 16, titre: 'Accéléré' }, { id: 'film', icone: 'film', hParS: 40, titre: 'Film accéléré' }] });
      hote.querySelector('[data-z="regie"]').append(r.el);

      // ---------- boutons sur la vue ----------
      var bPlus = ctx.ui.bouton('', { rond: true, icone: 'plus', titre: 'Zoom avant', onclick: function () { zoomer(1.6); } }), bMoins = ctx.ui.bouton('', { rond: true, icone: 'moins', titre: 'Zoom arrière', onclick: function () { zoomer(1 / 1.6); } });
      var bLoupe = el('div'); bLoupe.style.cssText = 'display:flex;gap:6px'; bLoupe.append(bMoins, bPlus); vue.querySelector('[data-z="loupe"]').append(bLoupe);
      vue.querySelector('[data-z="photo"]').append(ctx.ui.bouton('', { rond: true, icone: 'photo', titre: 'Photo', onclick: function () { dessiner(true); ctx.photo(cv, 'moisissure-' + etat.supId + '-j' + Math.floor(r.tH / 24)); } }));
      var barre = vue.querySelector('[data-z="bar"]'); barre.style.cssText += ';font:600 12px ui-monospace,Menlo,monospace;text-shadow:0 1px 3px #000;pointer-events:none;max-width:60%';
      function el(t) { return document.createElement(t); }

      // ---------- le panneau du bas ----------
      function groupe(lib) { var g = el('div'); g.className = 'groupe'; var l = el('div'); l.className = 'lib'; l.textContent = lib; g.append(l); bas.append(g); return g; }
      var note = el('div'); note.className = 'note'; bas.append(note);
      var gc = groupe('Conditions'), cond = el('div'); cond.className = 'cond'; gc.append(cond);
      var rEau = ctx.ui.rang([{ id: 'humide', texte: 'Humide', icone: 'goutte' }, { id: 'sec', texte: 'Sec', icone: 'sec' }], etat.eau, function (v) { etat.eau = v; appliquer(); }, 'cu-rang');
      var rLum = ctx.ui.rang([{ id: 'jour', texte: 'Lumière', icone: 'soleil' }, { id: 'nuit', texte: 'Noir', icone: 'lune' }], 'jour', function (v) { etat.lumiere = v === 'jour'; appliquer(); });
      var rCou = ctx.ui.rang([{ id: 'air', texte: 'À l\'air', icone: 'air' }, { id: 'couvert', texte: 'Couvert', icone: 'couvert' }], 'air', function (v) { etat.couvert = v === 'couvert'; appliquer(); });
      var rTem = ctx.ui.rang(TEMPS.map(function (t) { return { id: t.id, texte: t.texte, icone: t.id === 'froid' ? 'flocon' : t.id === 'chaud' ? 'flamme' : null, titre: t.titre }; }), etat.T, function (v) { etat.T = v; appliquer(); });
      cond.append(rEau, rLum, rCou, rTem);
      // téléphone couché : les conditions se replient sur une ligne qui les résume (sur les autres écrans, rien ne change)
      var bRep = el('button'); bRep.type = 'button'; bRep.className = 'repli'; bRep.setAttribute('aria-expanded', 'false'); gc.insertBefore(bRep, cond);
      function resumer() { bRep.textContent = 'Conditions : ' + [etat.eau === 'sec' ? 'sec' : 'humide', etat.lumiere ? 'lumière' : 'noir', etat.couvert ? 'couvert' : 'à l\u2019air', TEMPS.filter(function (x) { return x.id === etat.T; })[0].texte].join(' · '); }
      bRep.onclick = function () { ctx.son.clic(); bRep.setAttribute('aria-expanded', String(gc.classList.toggle('ouvert'))); };
      var gs = groupe('Sur quoi ?'), railS = el('div'); railS.className = 'rail'; gs.append(railS);
      SUP.forEach(function (s) { var b = el('button'); b.className = 'pastille'; b.type = 'button'; b.dataset.id = s.id; b.innerHTML = '<span class="pt" style="background-image:url(' + CU.imgUrl(s.photo) + ');background-color:' + s.couleur + '"></span>' + s.court; b.onclick = function () { ctx.son.clic(); etat.supId = s.id; nouvelle(); }; railS.append(b); });
      var gp = groupe('Une pincée de spores'), railE = el('div'); railE.className = 'rail'; gp.append(railE);
      ESP.forEach(function (e) { var b = el('button'); b.className = 'pastille'; b.type = 'button'; b.dataset.id = e.id; b.innerHTML = '<span class="pt' + (e.genre === 'moisissures' ? '' : ' rond') + '" style="background-image:url(' + CU.imgUrl('images/moisi/tx-' + e.id + '-s.webp') + ');background-color:' + e.couleurs[1] + '"></span>' + e.nom.replace('Aspergillus ', 'Asperg. '); b.onclick = function () { ctx.son.clic(); choisirEsp(etat.esp === e.id ? null : e.id); }; railE.append(b); });
      var ga = el('div'); ga.className = 'actions'; bas.append(ga);
      ga.append(ctx.ui.bouton('Une tranche oubliée', { icone: 'film', titre: 'Laisser la nature faire', onclick: oubliee }), ctx.ui.bouton('Nouvelle tranche', { icone: 'neuf', onclick: function () { nouvelle(); } }),
        ctx.ui.bouton('Au microscope', { icone: 'micro', onclick: versMicro }), ctx.ui.bouton('Voir toute la tranche', { icone: 'loupe', onclick: function () { cible = { cx: 0.5, cy: 0.5, demi: 0.5 }; } }));

      function choisirEsp(id) { etat.esp = id; [].forEach.call(railE.children, function (b) { b.classList.toggle('on', b.dataset.id === id); }); majNote(); }
      function majSup() { [].forEach.call(railS.children, function (b) { b.classList.toggle('on', b.dataset.id === etat.supId); }); }
      function majNote(txt) {
        if (txt) { note.textContent = txt; return; }
        if (etat.esp) { var e = CUM_ESPECES.par[etat.esp]; note.textContent = 'Touche la tranche pour y laisser une pincée de ' + e.nom + '. Touche à nouveau la pastille pour arrêter.'; }
        else if (r.tH < 1 && !S.bilan().couverture) note.textContent = 'Il y a déjà des spores invisibles sur la tranche, comme sur tout pain. Appuie sur lecture et laisse faire, ou ajoute une pincée.';
        else note.textContent = 'Touche une colonie pour savoir qui elle est. Pince l\'écran pour t\'approcher.';
      }

      // ---------- la simulation ----------
      function appliquer() {
        var t = TEMPS.filter(function (x) { return x.id === etat.T; })[0].T;
        resumer();
        S.cond = { eau: etat.eau, T: t, lumiere: etat.lumiere, couvert: etat.couvert }; rendu.cond = (etat.couvert && etat.eau === 'humide') ? 0.8 : (etat.couvert ? 0.35 : 0); etat.sale = true;
      }
      // on ne dessine qu'avec la photo du support et les textures en place : la toile reste telle quelle le temps de quelques images
      var attendSup = null, attendTex = false;
      function poserSupport() {
        var s = sup; attendSup = s;
        CU.img(s.photo).then(function (im) { if (morte || sup !== s) return; attendSup = null; rendu.fournirSupport(im, s); etat.sale = true; });
      }
      function nouvelle(preset) {
        sup = CUM_SUPPORTS.par[etat.supId]; etat.graine = (Math.random() * 1e9) | 0; etat.sel = null; rendu.sel = [-1, -1];
        S = CUM_SIM.creer({ N: N, support: sup, graine: etat.graine }); S.inoculum(preset ? 7 : 3 + ((Math.random() * 3) | 0), !!preset); appliquer();
        r.tH = 0; r._snaps = []; r._vmax = 0; r._dette = 0; r.surInstantane(handlers);
        poserSupport(); majSup(); majNote(); V.cx = 0.5; V.cy = 0.5; V.demi = 0.5; cible = null; etat.sale = true; fermerCarte();
        ctx.titre('Moisissures', sup.nom);
      }
      var handlers = { prendre: function () { return S.instantane(); }, restaurer: function (o) { S.restaurer(o); etat.sale = true; } };
      function oubliee() {
        etat.eau = 'humide'; etat.T = 'tiede'; etat.lumiere = true; etat.couvert = false; rEau.choisir('humide'); rTem.choisir('tiede'); rLum.choisir('jour'); rCou.choisir('air');
        nouvelle(true); r.vitesse('film'); ctx.toast('Une tranche oubliée dans un coin humide… regarde les colonies se rencontrer.', 4200);
      }

      // ---------- boucle : simulation + rendu à la demande ----------
      r.surTic(function (dtH) { S.pas(dtH); etat.sale = true; });
      var dernierJour = 0, faibleDepuis = 0, nImage = 0;
      r.surImage(function (now) {
        if (morte) return;
        var j = Math.floor(r.tH / 24); if (j !== dernierJour) { if (j > dernierJour && r.courant.hParS > 0) ctx.son.tic(); dernierJour = j; if (!etat.esp) majNote(); }
        if (cible) { V.cx += (cible.cx - V.cx) * 0.18; V.cy += (cible.cy - V.cy) * 0.18; V.demi += (cible.demi - V.demi) * 0.18; if (Math.abs(cible.demi - V.demi) < 0.0008 && Math.abs(cible.cx - V.cx) < 0.0008) { V.cx = cible.cx; V.cy = cible.cy; V.demi = cible.demi; cible = null; } etat.sale = true; }
        if (!etat.sale) return;
        var enMarche = r.courant.hParS > 0;
        // qualité adaptative : jamais la cadence (un écran peut être plafonné) ; une image sur vingt est chronométrée jusqu'au dernier pixel
        if (enMarche && etat.q > 0.5 && ++nImage % 20 === 0) { rendu.attendre(); var tq = performance.now(); dessiner(); rendu.attendre(); if (performance.now() - tq > 34) { if (++faibleDepuis >= 3) { etat.q = Math.max(0.5, etat.q * 0.82); faibleDepuis = 0; etat.sale = true; } } else faibleDepuis = 0; return; }
        dessiner();
      });
      function dessiner(force) {
        if (attendSup || attendTex) return;
        if (!rendu) return; var w = vue.clientWidth, h = vue.clientHeight; rendu.dimensionner(w, h, etat.q);
        if (S.sale) { S.emballer(); rendu.majSim(S); }
        rendu.dry = clamp((1 - S.eau) * Math.min(1, r.tH / 120), 0, 1); rendu.lite = etat.q < 0.7 ? 1 : 0; rendu.vue.cx = V.cx; rendu.vue.cy = V.cy; rendu.vue.demi = V.demi; rendu.dessiner(performance.now(), sup); etat.sale = false;
        var b = S.bilan(); barre.textContent = Math.round(b.couverture * 100) + ' % de la surface · ×' + (0.5 / V.demi).toFixed(V.demi < 0.3 ? 1 : 0);
        // échelle
        var mm = sup.taille_mm * V.demi * 2, pxPerMm = w / mm, ch = [0.5, 1, 2, 5, 10, 20, 50], v = 10; for (var i = 0; i < ch.length; i++) if (ch[i] * pxPerMm >= 45) { v = ch[i]; break; }
        echelle.firstChild.style.width = (v * pxPerMm) + 'px'; echelle.lastChild.textContent = v + ' mm';
      }
      function zoomer(f, px, py) {
        var nd = clamp(V.demi / f, 1 / 28, 0.5), ancre = px == null ? { x: 0.5, y: 0.5 } : { x: px, y: py };
        var ux = V.cx + (ancre.x - 0.5) * 2 * V.demi, uy = V.cy + (ancre.y - 0.5) * 2 * V.demi;
        var cx = ux - (ancre.x - 0.5) * 2 * nd, cy = uy - (ancre.y - 0.5) * 2 * nd; cible = null;
        V.demi = nd; V.cx = clamp(cx, nd, 1 - nd); V.cy = clamp(cy, nd, 1 - nd); etat.sale = true;
      }

      // ---------- le doigt : déplacer, pincer, toucher ----------
      var cible = null, ptrs = {}, tap = null, pincement = null;
      function uvDe(e) { var b = vue.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height }; }
      vue.addEventListener('pointerdown', function (e) { if (e.target.closest('.cu-btn,.carte-id')) return; vue.setPointerCapture(e.pointerId); ptrs[e.pointerId] = { x: e.clientX, y: e.clientY }; var n = Object.keys(ptrs).length; tap = n === 1 ? { x: e.clientX, y: e.clientY, t: e.timeStamp, ok: true } : null; if (n === 2) { var p = Object.keys(ptrs).map(function (k) { return ptrs[k]; }); pincement = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) }; } cible = null; });
      vue.addEventListener('pointermove', function (e) {
        var p0 = ptrs[e.pointerId]; if (!p0) return; var b = vue.getBoundingClientRect(), n = Object.keys(ptrs).length;
        if (n === 1) { var dx = e.clientX - p0.x, dy = e.clientY - p0.y; if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) tap.ok = false; if (!tap || !tap.ok) { V.cx = clamp(V.cx - dx / b.width * 2 * V.demi, V.demi, 1 - V.demi); V.cy = clamp(V.cy - dy / b.height * 2 * V.demi, V.demi, 1 - V.demi); etat.sale = true; } p0.x = e.clientX; p0.y = e.clientY; }
        else if (n === 2) { p0.x = e.clientX; p0.y = e.clientY; var q = Object.keys(ptrs).map(function (k) { return ptrs[k]; }), d = Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y); if (pincement && d > 0) { var mx = ((q[0].x + q[1].x) / 2 - b.left) / b.width, my = ((q[0].y + q[1].y) / 2 - b.top) / b.height; zoomer(d / pincement.d, mx, my); pincement.d = d; } }
      });
      function fin(e) {
        if (!ptrs[e.pointerId]) return; delete ptrs[e.pointerId];
        if (tap && tap.ok && e.timeStamp - tap.t < 450 && e.type === 'pointerup') toucher(uvDe(e));
        tap = null; pincement = null; var k = Object.keys(ptrs); if (k.length === 1) { tap = { x: ptrs[k[0]].x, y: ptrs[k[0]].y, t: 0, ok: false }; }
      }
      vue.addEventListener('pointerup', fin); vue.addEventListener('pointercancel', fin);
      vue.addEventListener('wheel', function (e) { e.preventDefault(); var p = uvDe(e); zoomer(e.deltaY < 0 ? 1.18 : 1 / 1.18, p.x, p.y); }, { passive: false });
      function versUv(p) { return { u: V.cx + (p.x - 0.5) * 2 * V.demi, v: V.cy + (p.y - 0.5) * 2 * V.demi }; }
      function toucher(p) {
        var q = versUv(p); fermerCarte();
        if (etat.esp) { var n = S.semer(q.u, q.v, CUM_ESPECES.par[etat.esp].num, 9); if (n) { ctx.son.souffle(); majNote('Les spores sont posées ; elles attendent des conditions favorables pour germer.'); etat.sale = true; } else ctx.toast('Pose les spores sur la tranche, pas à côté.'); return; }
        var s = S.sonder(q.u, q.v);
        if (!s) { etat.sel = null; rendu.sel = [-1, -1]; etat.sale = true; return; }
        etat.sel = { esp: s.esp.id, ageH: s.ageH }; rendu.sel = [-1, -1]; ctx.son.clic(); carte(s);
      }
      var carteEl = null;
      function fermerCarte() { if (carteEl) { carteEl.remove(); carteEl = null; } }
      function carte(s) {
        var e = s.esp, c = el('div'); c.className = 'carte-id'; var j = Math.floor(s.ageH / 24), h = Math.floor(s.ageH - j * 24), ray = S.rayonMm(e.num);
        c.innerHTML = '<h3>' + e.nom + '</h3><p><i>' + e.latin + '</i> · ' + (e.genre === 'bacteries' ? 'bactérie' : e.genre === 'levures' ? 'levure' : 'moisissure') + '</p><p>' + e.texte + '</p><p><b>Âge : ' + j + ' j ' + h + ' h</b>' + (ray > 0.4 ? ' · diamètre ≈ ' + Math.round(ray * 2) + ' mm' : '') + '</p>';
        var rg = el('div'); rg.className = 'cu-rang'; rg.append(ctx.ui.bouton('Au microscope', { icone: 'micro', onclick: function () { versMicro(e.id, s.ageH); } }), ctx.ui.bouton('Fermer', { onclick: fermerCarte }));
        c.append(rg); vue.append(c); carteEl = c;
      }
      function versMicro(id, ageH) {
        if (typeof id !== 'string') { id = etat.sel ? etat.sel.esp : null; ageH = etat.sel ? etat.sel.ageH : null; }
        if (!id) { var b = S.bilan(), best = 0; for (var k in b.par) if (b.par[k] > best) { best = b.par[k]; id = ESP[k - 1].id; } ageH = r.tH; }
        if (!id) { ctx.toast('Touche d\'abord une colonie, ou attends qu\'il y en ait une.'); return; }
        var e = CUM_ESPECES.par[id];
        ctx.versMicroscope({ nom: e.nom + ' sur ' + sup.nom.toLowerCase(), genre: e.genre, espece: id, support: sup.id === 'gelose' ? 'boite-petri' : 'lame', ageH: Math.max(1, ageH || r.tH), temperature_C: TEMPS.filter(function (x) { return x.id === etat.T; })[0].T, milieu: sup.id === 'gelose' ? 'gelose' : 'pain', taille_mm: 0.5, notes: [e.texte] });
      }

      // ---------- fiche : l'espèce choisie, sinon la notion (cu-fiches.js) ----------
      ctx.surFiche(function () { return etat.esp ? 'moi-' + etat.esp : 'moisissures'; });

      // ---------- démarrage ----------
      var garde = null;
      function demarrerRendu(garder) {
        var c = cv.getContext ? ctx.gl(cv) : null; if (!c) { ctx.toast('Ton appareil ne sait pas afficher cette scène.', 6000); return; }
        gl = c; if (!garde && window.SOCLE && SOCLE.gardeGL) garde = SOCLE.gardeGL(cv, { perdu: function () { etat.sale = false; }, restaure: function () { if (!morte) demarrerRendu(true); } });
        try { rendu = CUR_RENDU.creer(cv, gl, N); } catch (e) { ctx.toast('Le rendu n\'a pas démarré : ' + e.message, 8000); if (window.console) console.error(e); return; }
        // textures macro : les images (les procédurales ne sont calculées que si l'une manque), une couche par image affichée
        var file = Promise.resolve(); attendTex = true;
        var poser = function (i, nom, couleur, genre, graine) {
          var p = CU.img(nom);
          file = file.then(function () { return p; }).then(function (im) { return new Promise(function (ok) { requestAnimationFrame(function () { if (!morte) rendu.couche(i, im || rendu.procedurale(couleur, genre, graine)); ok(); }); }); });
        };
        ESP.forEach(function (e, k) { [0, 1].forEach(function (t) { poser(k * 2 + t, 'images/moisi/' + e.tex[t] + '.webp', e.couleurs[t === 0 ? 0 : 1], 'poudre', k * 2 + t + 1); }); });
        poser(rendu.indices.duvet, 'images/moisi/tx-duvet.webp', '#ffffff', 'duvet', 77);
        var plat = document.createElement('canvas'); plat.width = plat.height = 4; var gp = plat.getContext('2d'); gp.fillStyle = '#808080'; gp.fillRect(0, 0, 4, 4); rendu.couche(rendu.indices.gouttes, plat);
        if (garder && S) { rendu.sel = [-1, -1]; etat.sel = null; poserSupport(); S.sale = true; appliquer(); }
        else nouvelle();
        etat.sale = true;
        file.then(function () { if (morte) return; rendu.finirTextures(); attendTex = false; etat.sale = true; });
      }
      r.surChangeVitesse(function (v) { ctx.son.nappe(v.hParS > 0, { grave: clamp(v.hParS / 40, 0, 1) * 0.8, niveau: 0.045 }); });
      demarrerRendu(); choisirEsp(null);
      CU.moisi = { etat: etat, V: function () { return V; }, S: function () { return S; }, r: r, rendu: function () { return rendu; }, nouvelle: nouvelle, appliquer: appliquer, dessiner: dessiner, zoomer: zoomer, oubliee: oubliee, toucher: toucher };
      return { voir: function (id) { choisirEsp(id); }, demonter: function () { morte = true; if (garde) { garde.detruire(); garde = null; } try { if (rendu) rendu.detruire(); } catch (e) { /* rien */ } CU.moisi = null; }, redim: function () { etat.sale = true; } };
    }
  });
})();
