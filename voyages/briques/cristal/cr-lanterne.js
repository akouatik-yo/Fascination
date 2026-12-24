/* Le Cristal · le banc de la lanterne des neiges (CR.bancs.lanterne).
   La pièce, les plaques au râtelier, la mise au point, la distance, le quartz interposé, la vue rapprochée du mur.
   Gestes : glisser sur le mur = mise au point ; pincer = avancer ou reculer la lanterne ; tourner à deux doigts = tourner
   la plaque ; toucher une plaque = la glisser dans la coulisse ; toucher le quartz = l'interposer ; le faire rouler =
   déplacer les images ; toucher deux fois le mur = s'en approcher. */
(function (CR) {
  'use strict';
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const doux = (x) => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
  const mel = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
  const DEG = Math.PI / 180;

  const CADRES = {
    portrait: { oeil: [0.522, 1.18, 3.7], vise: [0.011, 0.593, 0.5], fov: 46.5 * DEG, cible: [0.007, 0.9, 0], rayon: 0.64, base: [-0.037, 0, 1.384], ratelier: [0.366, 1.55], coussin: [0.287, 1.105] },
    paysage: { oeil: [0.51, 0.8, 3.16], vise: [-0.02, 0.49, 0.45], fov: 40 * DEG, cible: [0.5, 0.8, 0], rayon: 0.55, base: [-0.56, 0, 1.5], ratelier: [1.0, 1.15], coussin: [0.55, 1.17] }
  };

  const RAT = 1.3; /* le râtelier et ses plaques, à la taille du doigt */

  CR.bancs.lanterne = {
    id: 'lanterne', nom: 'La lanterne', phrase: 'Tes cristaux projetés sur le mur de la cabane.',
    creer(hote, ctx) {
      const N = ctx.noyau, O = CR.lanterneOptique, Rd = CR.lanterneRendu, m = Rd.math;
      const toile = N.el('canvas', 'cr-toile');
      toile.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none;display:block;opacity:0;transition:opacity .45s';
      hote.style.background = '#120b07';
      N.image('lanterne-mur').then((i) => { if (i) hote.style.background = 'linear-gradient(rgba(6,5,9,.78),rgba(6,5,9,.78)),url("' + i.src + '") center/cover #120b07'; });
      hote.appendChild(toile);
      const etiquette = N.el('div', 'cr-etiquette cr-lanterne-etiquette');
      etiquette.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);pointer-events:none;font:500 14px/1.3 system-ui,sans-serif;color:#e9eef7;background:rgba(7,11,24,.66);padding:7px 14px;border-radius:999px;white-space:nowrap;opacity:0;transition:opacity .5s';
      hote.appendChild(etiquette);
      let R = null;
      try { R = Rd.creer(toile); } catch (e) { console.error(e); }
      if (!R) hote.appendChild(N.el('p', 'cr-lanterne-sans', 'La lanterne a besoin de WebGL 2 pour s’allumer.'));

      /* ── l'état ── */
      const E = { plaque: 'flocon', mise: 0, recul: 1, rotation: 0, quartz: false, roulis: 14, bascule: 8, vue: 'salle', zoom: 1, panX: 0, panY: 0 };
      let l = 390, h = 844, dpr = 1, nomCadre = 'portrait', K = CADRES.portrait, d0 = 1.7, miseSuit = true;
      let vueK = 0, quartzA = 0, insertion = null, actif = true, temps = 0, etiquetteFin = 0, aPreparer = ['givre', 'quartz'], images = 0, vite = 0, mondeSale = true, cam = null;
      const monde = { plaques: [], lueurs: [], optique: { verreSale: true, glisse: 0 }, lampe: [0, 0, 0], rebond: [0.3, 0.4, 0.55] };
      const recues = new Map();

      function plaques() {
        const liste = O.ESSAIS.map((e) => ({ id: e.id, nom: e.nom, essai: true }));
        for (const [id, p] of recues) liste.push({ id, nom: p.nom, p });
        const cab = ctx.plaques || CR.plaques;
        if (cab && cab.liste) {
          try { for (const p of cab.liste().slice(-6)) if (p && p.carte) liste.push({ id: 'c:' + (p.id !== undefined ? p.id : p.date), nom: p.nom || 'Ma pièce', p }); } catch (e) { console.warn(e); }
        }
        return liste;
      }
      const laquelle = (id) => plaques().find((x) => x.id === id);
      /* la plaque prête sur la carte graphique */
      function preparer(id) {
        const x = laquelle(id);
        if (!x || !R) return false;
        const p = x.essai ? O.essai(id) : x.p;
        if (!p) return false;
        try { R.plaque(id, p); return true; } catch (e) { console.warn('plaque illisible', e); return false; }
      }
      /* le râtelier : les trois plaques à portée de main, hors celle de la lanterne */
      function auRatelier() {
        const tous = plaques(), miennes = tous.filter((x) => !x.essai).reverse(), essais = tous.filter((x) => x.essai);
        return miennes.concat(essais).filter((x) => x.id !== E.plaque && (!insertion || x.id !== insertion.id)).slice(0, 3);
      }

      /* ── la géométrie du moment ── */
      function poser() {
        const th = [K.cible[0], 0, K.cible[2]], base = [th[0] + (K.base[0] - th[0]) * E.recul, 0, th[2] + (K.base[2] - th[2]) * E.recul];
        const avant = monde.pose && monde.pose.d;
        monde.pose = Rd.viser(base, K.cible);
        d0 = Rd.viser(K.base, K.cible).d;
        monde.d0 = d0; monde.rayon = (K.rayon * monde.pose.d) / d0;
        if (miseSuit || !E.mise) E.mise = monde.pose.d;
        monde.socleSale = true;
        if (avant !== monde.pose.d) R && (R.optiqueSale = true);
        const [rx, rz] = K.ratelier, lacet = Math.atan2(K.oeil[0] - rx, K.oeil[2] - rz);
        monde.ratelier = m.chaine(m.tr(rx, 0, rz), m.ry(lacet), m.echelle(RAT));
        monde.ratelierPos = [rx, rz, lacet];
        monde.coussin = m.tr(K.coussin[0], 0, K.coussin[1]);
        mondeSale = true;
        if (R) R.decorSale = R.murSale = true;
      }
      function placePlaque(i) {
        return m.chaine(monde.ratelier, m.tr((i - 1) * 0.091, 0.028 + Rd.PLAQUE_C / 2, -0.002), m.rx(-0.17), m.rz((i - 1) * -0.035), m.ident());
      }
      /* la coulisse : longue monture de bois, en travers devant le coffre */
      function placeCoulisse(dx) { return m.chaine(monde.pose.corps, m.tr(-0.012 + dx, 0.158, 0.11)); }

      function composer() {
        const liste = auRatelier();
        monde.plaques = [];
        liste.forEach((x, i) => { if (R && R.plaques[x.id]) monde.plaques.push({ id: x.id, m: placePlaque(i), i }); });
        let dx = 0;
        if (insertion) {
          const u = insertion.t / 1.5;
          if (u < 0.45) {
            /* la plaque quitte le râtelier et se présente à l'entrée de la coulisse */
            const k = doux(u / 0.45), a = m.appliquer(placePlaque(insertion.place), [0, 0, 0]), b = m.appliquer(placeCoulisse(-0.23), [0, 0, 0]);
            const p = mel(a, b, k); p[1] += Math.sin(Math.PI * k) * 0.14;
            const lac = mel(monde.ratelierPos[2], monde.pose.lacet, k);
            monde.plaques.push({ id: insertion.id, m: m.chaine(m.tr(p[0], p[1], p[2]), m.ry(lac), m.rx(mel(-0.17, -monde.pose.tangage, k))) });
          } else {
            const k = doux((u - 0.45) / 0.45);
            if (k < 1) monde.plaques.push({ id: insertion.id, m: m.chaine(monde.pose.corps, m.tr(-0.23 + 0.2 * k, 0.158, 0.11)) });
            dx = -0.022 * Math.sin(Math.PI * borne((u - 0.8) / 0.2, 0, 1));
          }
        }
        monde.coulisse = placeCoulisse(dx);
        /* le quartz : couché sur son coussin, ou porté par son bras devant l'objectif */
        const k = doux(quartzA), po = monde.pose;
        const dessus = [K.coussin[0], 0.092, K.coussin[1]], devant = m.appliquer(po.corps, Rd.QUARTZ_LOCAL), p = mel(dessus, devant, k);
        p[1] += Math.sin(Math.PI * k) * 0.2;
        monde.quartzM = m.chaine(m.tr(p[0], p[1], p[2]), m.ry(mel(0.6, po.lacet, k)), m.rx(mel(-1.47, -po.tangage, k)), m.ry(E.bascule * DEG * k), m.rz(E.roulis * DEG + mel(0.3, 0, k)), m.echelle(mel(1.75, 1.4, k)));
        monde.quartzPos = p; monde.quartzPose = k;
        monde.bras = E.quartz || quartzA > 0.02;
        monde.lueurs = [
          { p: m.plus(po.hublot, m.fois(m.unit(m.appliquer(po.corps, [-1, 0, 0], 0)), 0.012)), r: 0.085, c: [0.20, 0.075, 0.012] },
          { p: po.couronne, r: 0.11, c: [0.20, 0.085, 0.018] },
          { p: m.plus(po.L, m.fois(po.a, 0.012)), r: 0.17, c: [0.16, 0.125, 0.078] }
        ];
      }

      function reglerOptique() {
        const o = monde.optique, q = doux((quartzA - 0.72) / 0.28);
        o.id = E.plaque; o.rotation = -E.rotation * DEG; o.flou = O.rayonFlou(monde.pose.d, E.mise);
        o.quartz = q; o.facettes = O.facettesQuartz(E.roulis * DEG, E.bascule * DEG); o.dispersion = O.DISPERSION;
        o.age = 1; o.vite = vite > 0;
        if (insertion) {
          const k = doux((insertion.t / 1.5 - 0.45) / 0.45);
          if (insertion.t / 1.5 >= 0.45) { o.id = insertion.id; o.ancienne = E.plaque; o.glisse = k >= 0.999 ? 0 : 2.12 * (1 - k); if (!insertion.vu) { insertion.vu = true; o.verreSale = true; } }
        }
      }

      function cadrage() {
        const asp = l / h, mg = ctx.marges ? ctx.marges() : { haut: 0, bas: 0 };
        const dec = borne(((mg.bas || 0) - (mg.haut || 0)) / h, -0.1, 0.14);
        /* de près : la pièce projetée remplit l'écran, on lit le fil du bois sous la lumière (pincer pour aller plus près) */
        const T = K.cible, fov = 34 * DEG, demi = Math.tan(fov / 2);
        const dist = (K.rayon * 0.9) / (demi * Math.min(1, asp)) / E.zoom;
        const vise = [T[0] + E.panX, T[1] + E.panY + (asp < 1 ? 0.13 : 0), 0], oeil = [vise[0] + dist * 0.07, vise[1] - dist * 0.04, dist];
        const k = doux(vueK);
        monde.pres = k;
        return { oeil: mel(K.oeil, oeil, k), vise: mel(K.vise, vise, k), fov: mel(K.fov, fov, k), decalage: mel(dec * 0.7, dec, k) };
      }

      /* ── étiquette ── */
      function dire(texte, duree) { etiquette.textContent = texte; etiquette.style.opacity = '1'; etiquetteFin = temps + (duree || 1.8); }

      /* ── actions ── */
      function choisir(id) {
        if (id === E.plaque || insertion || !preparer(id)) return false;
        const place = Math.max(0, auRatelier().findIndex((x) => x.id === id));
        insertion = { id, t: 0, place };
        ctx.son.jouer('plaque', { force: 0.7 });
        dire(laquelle(id).nom, 2.2);
        return true;
      }
      function interposer(oui) {
        E.quartz = !!oui;
        ctx.son.jouer('tinte', { force: 0.6, hauteur: oui ? 0.7 : 0.4 });
        if (oui) dire('Le quartz : une image par face', 2.6);
        if (R) R.decorSale = true;
        ctx.emettre('reglages'); ctx.emettre('action');
      }
      function approcher(oui) {
        E.vue = oui ? 'mur' : 'salle';
        if (!oui) { E.zoom = 1; E.panX = E.panY = 0; }
        ctx.emettre('reglages');
      }
      function regler(cle, v) {
        if (cle === 'plaque') choisir(v);
        else if (cle === 'mise') { E.mise = borne(+v, d0 * 0.6, d0 * 1.5); miseSuit = false; }
        else if (cle === 'distance') { const k = borne(+v / d0, 0.72, 1.3); E.recul = k; poser(); }
        else if (cle === 'rotation') E.rotation = ((+v + 540) % 360) - 180;
        else if (cle === 'quartz') return interposer(v === true || v === 'true' || v === 1);
        else if (cle === 'roulis') E.roulis = ((+v % 360) + 360) % 360;
        else if (cle === 'bascule') E.bascule = borne(+v, -30, 30);
        if (R) R.optiqueSale = true;
        if (cle === 'roulis' || cle === 'bascule') mondeSale = true;
      }

      /* ── gestes ── */
      const doigts = new Map();
      let dernierToucher = null, pince = null;
      const ou = (e) => { const r = toile.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      function cibleSous(x, y) {
        if (!cam) return { quoi: 'mur' };
        const pres = (p, rayon) => { const s = R.projeter(cam, p, l, h); const d = Math.hypot(s[0] - x, s[1] - y); return d < rayon ? d : 1e9; };
        const rayonPx = (p, metres) => { const dd = Math.hypot(...m.moins(p, cam.oeil)); return (metres * (h / 2)) / (Math.tan(K.fov / 2) * dd); };
        let best = { quoi: 'mur', d: 1e9 };
        if (E.vue === 'salle') {
          const q = pres(monde.quartzPos, Math.max(30, rayonPx(monde.quartzPos, 0.06)));
          if (q < best.d) best = { quoi: 'quartz', d: q };
          for (const p of monde.plaques) {
            if (p.i === undefined) continue;
            const c = m.appliquer(p.m, [0, 0, 0]), d = pres(c, Math.max(26, rayonPx(c, 0.052 * RAT)));
            if (d < best.d) best = { quoi: 'plaque', id: p.id, d };
          }
          const bouton = m.appliquer(monde.pose.corps, [-0.07, 0.15, 0.215]), d = pres(bouton, Math.max(30, rayonPx(bouton, 0.05)));
          if (d < best.d) best = { quoi: 'molette', d };
        }
        return best;
      }
      const poserDoigt = (e) => {
        if (!R) return;
        const [x, y] = ou(e);
        try { toile.setPointerCapture(e.pointerId); } catch (err) { /* */ }
        doigts.set(e.pointerId, { x, y, x0: x, y0: y, t0: e.timeStamp, cible: cibleSous(x, y), bouge: false });
        if (doigts.size === 2) { const [a, b] = [...doigts.values()]; pince = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), recul: E.recul, zoom: E.zoom, rot: E.rotation }; a.bouge = b.bouge = true; }
      };
      const bougerDoigt = (e) => {
        const d = doigts.get(e.pointerId);
        if (!d) return;
        const [x, y] = ou(e), dx = x - d.x, dy = y - d.y;
        d.x = x; d.y = y;
        if (Math.hypot(x - d.x0, y - d.y0) > 9) d.bouge = true;
        if (!d.bouge) return;
        if (doigts.size >= 2 && pince) {
          const [a, b] = [...doigts.values()], dist = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
          const k = dist / Math.max(20, pince.d);
          let tour = (ang - pince.a) / DEG; tour = ((tour + 540) % 360) - 180;
          if (Math.abs(tour) > 4) { E.rotation = ((pince.rot + tour + 540) % 360) - 180; R.optiqueSale = true; vite = 8; }
          if (E.vue === 'mur') { E.zoom = borne(pince.zoom * k, 0.6, 3.2); R.decorSale = R.murSale = true; }
          else if (Math.abs(k - 1) > 0.04) { E.recul = borne(pince.recul / k, 0.72, 1.3); poser(); vite = 8; dire('Lanterne à ' + N.nombre(monde.pose.d, 0.01) + ' m'); }
          return;
        }
        if (d.cible.quoi === 'quartz' && E.quartz) {
          E.roulis = (E.roulis + dx * 0.55 + 360) % 360; E.bascule = borne(E.bascule + dy * 0.22, -30, 30);
          R.optiqueSale = true; mondeSale = true; vite = 8;
        } else if (E.vue === 'mur') {
          const k = (2 * Math.tan(17 * DEG) * cam.oeil[2]) / h;
          E.panX = borne(E.panX - dx * k, -0.7, 0.7); E.panY = borne(E.panY + dy * k, -0.6, 0.6);
          R.decorSale = R.murSale = true;
        } else {
          E.mise = borne(E.mise + dx * d0 * 0.0017, d0 * 0.6, d0 * 1.5); miseSuit = false; R.optiqueSale = true; vite = 8;
          const net = Math.abs(E.mise - monde.pose.d) < 0.015;
          dire(net ? 'Net' : 'Mise au point ' + N.nombre(E.mise, 0.01) + ' m');
        }
      };
      const leverDoigt = (e) => {
        const d = doigts.get(e.pointerId);
        if (!d) return;
        doigts.delete(e.pointerId);
        if (doigts.size < 2) pince = null;
        if (e.type === 'pointercancel' || d.bouge || e.timeStamp - d.t0 > 450) { if (d.bouge) ctx.emettre('action'); return; }
        const c = d.cible;
        if (c.quoi === 'plaque') { choisir(c.id); dernierToucher = null; }
        else if (c.quoi === 'quartz') { interposer(!E.quartz); dernierToucher = null; }
        else if (c.quoi === 'molette') { E.mise = monde.pose.d; miseSuit = true; R.optiqueSale = true; dire('Net'); ctx.son.jouer('metal', { force: 0.4 }); }
        else if (dernierToucher && e.timeStamp - dernierToucher.t < 420 && Math.hypot(d.x - dernierToucher.x, d.y - dernierToucher.y) < 40) { approcher(E.vue !== 'mur'); dernierToucher = null; }
        else dernierToucher = { t: e.timeStamp, x: d.x, y: d.y };
      };
      toile.addEventListener('wheel', (e) => { // souris : la molette approche, comme le pincement
        e.preventDefault(); if (!R) return;
        const k = Math.exp(-e.deltaY * 0.0012);
        if (E.vue === 'mur') { E.zoom = borne(E.zoom * k, 0.6, 3.2); R.decorSale = R.murSale = true; }
        else { E.recul = borne(E.recul / k, 0.72, 1.3); poser(); vite = 8; }
      }, { passive: false });
      toile.addEventListener('pointerdown', poserDoigt);
      toile.addEventListener('pointermove', bougerDoigt);
      toile.addEventListener('pointerup', leverDoigt);
      toile.addEventListener('pointercancel', leverDoigt);

      /* ── images incluses, avec un repli peint ── */
      function planchesDeRepli() {
        const c = document.createElement('canvas'); c.width = 1024; c.height = 576;
        const x = c.getContext('2d'), a = N.alea(31);
        for (let i = 0; i < 5; i++) {
          const y = i * 120 - 24; x.fillStyle = 'hsl(24,38%,' + (11 + a() * 6) + '%)'; x.fillRect(0, y, 1024, 118);
          for (let k = 0; k < 260; k++) { x.strokeStyle = 'rgba(' + (a() < 0.5 ? '12,7,3,' : '110,72,40,') + (0.12 + a() * 0.25) + ')'; x.lineWidth = 0.5 + a() * 1.6; const px = a() * 1024, py = y + a() * 118; x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + 60, py + a() * 5 - 2.5, px + 120, py + a() * 5 - 2.5, px + 60 + a() * 220, py); x.stroke(); }
          x.fillStyle = '#050302'; x.fillRect(0, y + 115, 1024, 5);
        }
        return c;
      }
      const imagesLues = [];
      function chargerImages() {
        if (!R) return;
        imagesLues[imagesLues.length] = N.image('lanterne-mur').then((i) => { R.image('mur', i || planchesDeRepli()); images++; });
        imagesLues[imagesLues.length] = N.image('lanterne-noyer').then((i) => { if (i) R.image('noyer', i); images++; });
        imagesLues[imagesLues.length] = N.image('cuve-chene').then((i) => { if (i) R.image('chene', i); images++; });
        imagesLues[imagesLues.length] = N.image('lanterne-laiton').then((i) => { if (i) R.image('laiton', i); images++; });
      }

      poser();
      chargerImages();
      let lues = false;
      const plaquesLues = O.charger().then(() => { lues = true; preparer(E.plaque); mondeSale = true; if (R) R.optiqueSale = true; });
      if (R) R.surRetour = () => { monde.optique.verreSale = true; chargerImages(); poser(); };
      let oublier = null;
      if (CR.plaques && CR.plaques.ecouter) oublier = CR.plaques.ecouter(() => { if (R) R.decorSale = true; aRevoir = true; ctx.emettre('reglages'); });
      let aRevoir = true;

      /* ── une image ── */
      function image(t, dt) {
        if (!actif || !R || !R.pret) return;
        if (toile.style.opacity !== '1' && monde.pose) toile.style.opacity = '1';
        dt = Math.min(0.5, Math.max(0, dt || 0));
        temps = t;
        if (vite > 0 && --vite === 0) R.optiqueSale = true; /* le geste fini, on reprend l'image avec plus de prises */
        /* les plaques du râtelier se préparent l'une après l'autre, sans retenir la première image */
        if (aPreparer.length && lues && images >= 1) { preparer(aPreparer.shift()); mondeSale = true; }
        else if (aRevoir && !aPreparer.length) { aRevoir = false; for (const x of auRatelier()) preparer(x.id); mondeSale = true; }
        /* transitions */
        const vk = E.vue === 'mur' ? 1 : 0;
        if (vueK !== vk) { vueK = vk > vueK ? Math.min(1, vueK + dt / 0.9) : Math.max(0, vueK - dt / 0.9); R.decorSale = R.murSale = true; }
        const qk = E.quartz ? 1 : 0;
        if (quartzA !== qk) { const avant = quartzA; quartzA = qk > quartzA ? Math.min(1, quartzA + dt / 0.9) : Math.max(0, quartzA - dt / 0.9); mondeSale = true; if (quartzA > 0.7 || avant > 0.7) R.optiqueSale = true; if ((avant <= 0.02) !== (quartzA <= 0.02)) R.decorSale = true; }
        if (insertion) {
          insertion.t += dt; mondeSale = true; R.decorSale = true;
          if (insertion.t / 1.5 >= 0.45) R.optiqueSale = true;
          if (insertion.t >= 1.5) {
            E.plaque = insertion.id; insertion = null; monde.optique.glisse = 0; monde.optique.verreSale = true; R.optiqueSale = true; aRevoir = true;
            ctx.son.jouer('bois', { force: 0.5 }); ctx.emettre('reglages'); ctx.emettre('action');
          }
        }
        if (mondeSale) { composer(); mondeSale = false; }
        reglerOptique();
        const c = cadrage();
        cam = R.camera(c, l / h);
        monde.net = Math.hypot(...m.moins(K.cible, cam.oeil)) * (E.vue === 'mur' ? 1 : 0.82);
        const lampe = 5.0; monde.lampe = [lampe, lampe * 0.9, lampe * 0.76];
        monde.rebond = E.plaque === 'quartz' ? [0.42, 0.45, 0.55] : [0.24, 0.36, 0.58];
        R.rendre(monde, cam, t, dt);
        if (etiquetteFin && t > etiquetteFin) { etiquette.style.opacity = '0'; etiquetteFin = 0; }
      }

      function taille(nl, nh, nd) {
        l = Math.max(2, nl); h = Math.max(2, nh); dpr = nd || 1;
        const nom = l / h < 0.9 ? 'portrait' : 'paysage';
        if (nom !== nomCadre) { nomCadre = nom; miseSuit = true; }
        K = CADRES[nom];
        const ech = (ctx.qualite && ctx.qualite.echelle) || 1;
        let k = Math.min(dpr, 2) * ech;
        if (l * h * k * k > 2.0e6 * ech * ech) k = Math.sqrt((2.0e6 * ech * ech) / (l * h));
        const w = Math.max(2, Math.round(l * k)), ht = Math.max(2, Math.round(h * k));
        if (toile.width !== w || toile.height !== ht) { toile.width = w; toile.height = ht; }
        if (R) R.taille(w, ht);
        const mg = ctx.marges ? ctx.marges() : { haut: 0 };
        etiquette.style.top = (mg.haut || 0) + 14 + 'px';
        poser();
      }

      function photo(largeur) {
        return new Promise((ok) => {
          const w = Math.round(borne(largeur || 1600, 320, 2400)), ht = Math.round(w * 0.82);
          const sortie = document.createElement('canvas'); sortie.width = w; sortie.height = ht;
          if (!R) return ok(sortie);
          const garde = { l, h, vueK, zoom: E.zoom, panX: E.panX, panY: E.panY, W: toile.width, H: toile.height };
          l = w; h = ht; vueK = 1; E.zoom = 0.78; E.panX = E.panY = 0; toile.width = w; toile.height = ht; R.taille(w, ht);
          composer();
          const cadre = cadrage(); cadre.decalage = 0;
          const c2 = R.camera(cadre, w / ht);
          R.decorSale = R.murSale = R.optiqueSale = true; reglerOptique(); monde.optique.vite = false;
          R.rendre(monde, c2, temps, 0.016);
          sortie.getContext('2d').drawImage(toile, 0, 0);
          l = garde.l; h = garde.h; vueK = garde.vueK; E.zoom = garde.zoom; E.panX = garde.panX; E.panY = garde.panY; toile.width = garde.W; toile.height = garde.H; R.taille(garde.W, garde.H);
          R.decorSale = R.murSale = true; mondeSale = true; image(temps, 0);
          ok(sortie);
        });
      }

      return {
        taille, image, photo,
        pretes: () => Promise.all([R && R.mure, plaquesLues, ...imagesLues]),
        actif(oui) { actif = !!oui; if (!actif) { doigts.clear(); pince = null; } else if (R) R.decorSale = R.murSale = R.optiqueSale = true; },
        regler(cle, v) { regler(cle, v); ctx.emettre('action'); },
        reglages() {
          return [
            { cle: 'plaque', nom: 'Plaque', type: 'choix', valeur: E.plaque, options: plaques().map((x) => ({ id: x.id, nom: x.nom })) },
            { cle: 'mise', nom: 'Mise au point', type: 'curseur', min: +(d0 * 0.6).toFixed(2), max: +(d0 * 1.5).toFixed(2), pas: 0.01, unite: 'm', valeur: +E.mise.toFixed(2), groupe: 'lumiere' },
            { cle: 'distance', nom: 'Distance au mur', type: 'curseur', min: +(d0 * 0.74).toFixed(2), max: +(d0 * 1.28).toFixed(2), pas: 0.01, unite: 'm', valeur: +((monde.pose && monde.pose.d) || d0).toFixed(2), groupe: 'lumiere' },
            { cle: 'rotation', nom: 'Tourner la plaque', type: 'curseur', min: -180, max: 180, pas: 1, unite: '°', valeur: Math.round(E.rotation), groupe: 'lumiere' },
            { cle: 'quartz', nom: 'Quartz interposé', type: 'bascule', valeur: E.quartz, groupe: 'outil' },
            { cle: 'roulis', nom: 'Faire rouler le quartz', type: 'curseur', min: 0, max: 359, pas: 1, unite: '°', valeur: Math.round(E.roulis), groupe: 'outil' },
            { cle: 'bascule', nom: 'Pencher le quartz', type: 'curseur', min: -30, max: 30, pas: 1, unite: '°', valeur: Math.round(E.bascule), groupe: 'outil' }
          ];
        },
        prereglages() {
          return [
            { id: 'net', nom: 'Projection nette', phrase: 'La plaque droite, sans quartz.' },
            { id: 'brume', nom: 'Hors du foyer', phrase: 'Tourne la molette pour retrouver l’image.' },
            { id: 'quartz', nom: 'À travers le quartz', phrase: 'Une image par face de la pointe.' }
          ];
        },
        appliquer(id) {
          E.rotation = 0; E.recul = 1; miseSuit = true; poser();
          if (id === 'brume') { E.mise = d0 * 0.72; miseSuit = false; if (E.quartz) interposer(false); }
          else if (id === 'quartz') interposer(true);
          else if (E.quartz) interposer(false);
          if (R) R.optiqueSale = true;
          ctx.emettre('reglages');
        },
        actions() {
          return [{ id: 'mur', nom: E.vue === 'mur' ? 'La pièce' : 'Le mur', actif: E.vue === 'mur' }, { id: 'quartz', nom: 'Quartz', actif: E.quartz }];
        },
        action(id) { if (id === 'mur') approcher(E.vue !== 'mur'); else if (id === 'quartz') interposer(!E.quartz); },
        legende() {
          if (E.quartz) return { titre: 'Le quartz interposé', texte: 'Chaque face de la pointe dévie sa part de lumière : tu vois une image par face. Optique simplifiée : images réduites, écarts très resserrés.' };
          return { titre: 'La lanterne', texte: 'Glisse sur le mur pour la mise au point. Touche une plaque du râtelier pour la mettre dans la coulisse.' };
        },
        ouvrirSur(cible, donnees) {
          if (cible === 'plaque' && donnees && donnees.carte) { const id = 'r:' + (donnees.id !== undefined ? donnees.id : donnees.date); recues.set(id, donnees); choisir(id); ctx.emettre('reglages'); }
        },
        etat() { return { v: 1, banc: 'lanterne', plaque: E.plaque, mise: miseSuit ? null : +E.mise.toFixed(3), recul: +E.recul.toFixed(3), rotation: +E.rotation.toFixed(1), quartz: E.quartz, roulis: +E.roulis.toFixed(1), bascule: +E.bascule.toFixed(1), vue: E.vue }; },
        restaurer(e) {
          if (!e) return;
          for (const k of ['recul', 'rotation', 'roulis', 'bascule']) if (typeof e[k] === 'number') E[k] = e[k];
          if (e.mise === null) miseSuit = true; else if (typeof e.mise === 'number') { E.mise = e.mise; miseSuit = false; }
          if (typeof e.quartz === 'boolean') { E.quartz = e.quartz; quartzA = e.quartz ? 1 : 0; }
          if (e.vue === 'mur' || e.vue === 'salle') { E.vue = e.vue; vueK = e.vue === 'mur' ? 1 : 0; }
          if (e.plaque && preparer(e.plaque)) { E.plaque = e.plaque; insertion = null; monde.optique.glisse = 0; monde.optique.verreSale = true; aRevoir = true; }
          poser(); if (R) R.optiqueSale = true; ctx.emettre('reglages');
        },
        /* pour les contrôles : où toucher */
        reperes() {
          if (!cam) return null;
          const s = (p) => R.projeter(cam, p, l, h).slice(0, 2);
          return { compteurs: Object.assign({}, R.compteurs), quartz: s(monde.quartzPos), plaques: monde.plaques.filter((p) => p.i !== undefined).map((p) => ({ id: p.id, xy: s(m.appliquer(p.m, [0, 0, 0])) })), mur: s(K.cible), pret: R.pret && lues && images >= 4 && !aPreparer.length && !insertion };
        },
        detruire() {
          actif = false; if (oublier) oublier();
          if (R) R.liberer();
          toile.remove(); etiquette.remove();
        }
      };
    }
  };
})(window.CR);
