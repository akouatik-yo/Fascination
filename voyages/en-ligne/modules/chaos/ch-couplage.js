/* Le Tisserand du chaos · le couplage : les traversées fécondent l'étoffe, et l'étoffe peut retoucher la règle du fil.
   La feuille posée dans l'attracteur EST l'étoffe : le champ de Gray-Scott vit dans son plan, on le voit en perspective, percé
   par les fils.
   Fil → étoffe : chaque passage, dans les deux sens, laisse une goutte de lumière ; s'il tombe sur une place reposée, il y
     dépose aussi une goutte de produit v (disque de rayon fixe, u = 0,5 et v = 0,25 à 0,35 ; la règle du tailleur) au point
     correspondant du champ. Une place qui vient de recevoir une goutte se repose `repos` battements, et au plus GOUTTES
     gouttes tombent par battement : l'apport total est borné, le motif a le temps de pousser.
   Étoffe → fil : quand l'étoffe répond, un rond de COEUR mailles, là où passent les fils, reçoit une autre règle (f = 0,014,
     k = 0,045), celle d'un milieu qui ne se pose jamais : des ondes y naissent et s'y éteignent, toutes les quatre secondes
     environ. La moyenne de v dans ce coeur, comparée à sa propre moyenne lente, déplace un coefficient du système dans une plage
     bornée (le système n'est alors plus autonome : sa règle change avec le temps). Le fil respire donc au pouls de l'étoffe.
   Temps : des battements de durée fixe (30 par seconde). À chaque battement, les trajectoires avancent du même temps, les
   gouttes tombent, le champ avance du même nombre de pas. Rien ne dépend de la cadence d'affichage ni de la caméra.
   La jumelle « sans le fil » part de la même étoffe nue et ne reçoit que ce que la personne y sème : l'étoffe nue (u = 1,
   v = 0) est un équilibre exact, elle n'est donc calculée qu'à partir du premier geste. */
(function (CH) {
  'use strict';
  const N = CH.noyau, D = Math.PI / 180;
  const NT = 96, POINTS = 288, COTE = 512, GOUTTES = 6, BATTEMENT = 1 / 30, PLACES = 64, SONDE = 40, COEUR = 66, POULS = [0.014, 0.045];
  const TROIS = Math.asin(1 / Math.sqrt(3));

  const COMPOSITIONS = [
    { id: 'corail', nom: 'Le papillon se pose', phrase: 'chaque passage du fil laisse une goutte ; la nacre pousse à partir de là', systeme: 'lorenz', plan: { az: 0, el: 74 * D, c: [0.02], demi: 1.36 }, f: 0.0545, k: 0.062, Du: 0.45, pas: 5, matiere: 'email', rayon: 4, repos: 900, verni: 1, ambiance: 0.62, coef: ['rho', 4],
      vue: { azimut: 0.62, elevation: 0.42, debord: 1.04, portrait: { azimut: 0.62, elevation: 0.38, roulis: 0.85, debord: 0.84 } } },
    { id: 'broche', nom: 'Le triskèle brodé', phrase: 'trois bras de fil dessinent la même spirale ; l’or la recopie et la déborde', systeme: 'halvorsen', plan: { az: 135 * D, el: TROIS, c: [0], demi: 1.3 }, f: 0.029, k: 0.057, Du: 0.34, pas: 3, matiere: 'soie', rayon: 4, repos: 1200, verni: 0.5, ambiance: 0.6, eclat: 1, coef: ['a', 0.12],
      lueur: 0.28,
      table: { tour: 135 * D, haut: 0.6, debord: 1.12, portrait: { tour: 135 * D, haut: 0.9, debord: 1 } } },
    { id: 'mitose', nom: 'La lanterne aux trois étages', phrase: 'trois étoffes coupent la même sphère ; sur chacune, des cercles de cellules se divisent', systeme: 'aizawa', plan: { az: 0, el: 90 * D, c: [-0.5, 0.02, 0.52], demi: 1.02 }, f: 0.0367, k: 0.0649, Du: 0.5, tailles: [0.8, 0.5, 0.36], pas: 5, matiere: 'marin', rayon: 4, repos: 900, verni: 0.8, ambiance: 0.95, etages: [0.6, 0.8, 1.05], voile: 0.3, ourlet: 0.9, coef: ['a', 0.05],
      vue: { azimut: 0.5, elevation: 0.42, debord: 1.1, portrait: { azimut: 0.5, elevation: 0.5, debord: 1.13 } } }
  ];

  CH.bancs.couplage = {
    partagee: true, programmes: () => [...CH.fils.programmes(), ...CH.nappe.programmes(), ...CH.grayscott.programmes(), ...CH.matieres.etoffe.programmes()],
    id: 'couplage', nom: 'Le couplage', phrase: 'les passages du fil fécondent l’étoffe',
    creer(hote, ctx) {
      const P = N.partage(), gl = P.gl, cv = P.canvas, S = CH.section; P.prendre(hote);
      const F = CH.fils.creer(gl, { fils: NT, points: POINTS }), V = CH.nappe(gl), C = N.vgl(gl);
      const R = CH.fils.regard(hote, ctx, Object.assign({ balance: 0.4 }, COMPOSITIONS[0].vue)), J0 = CH.fils.juge();
      const schema = N.el('div', 'ch-liens'), noms = [N.el('div', 'ch-plat-nom ch-jum', 'avec le fil'), N.el('div', 'ch-plat-nom ch-jum', 'sans le fil')]; hote.append(schema, ...noms);
      const champs = [], J = CH.grayscott.creer(gl, { l: COTE, h: COTE }), RJ = CH.matieres.etoffe.creer(gl); let jVit = false, jRetard = 0;
      let comp, sys, p, feuilles = [], troupe, L = 2, H = 2, dim = { w: 2, h: 2, k: 1 }, pause = false, eveil = true, t = 0, q = J0.lire(ctx, 0), miroir = null, fenJ = null;
      let matiere = 'email', injecter = true, retro = false, jumelle = false, voirV = 'volume', force = 1, cadence = 1, outil = 'regarder';
      let battements = 0, passages = 0, semees = 0, attente = [], acc = 0, coef = 0, base = 0, plage = 1, moyenne = 0, lente = -1, elan = 0, apparait = 0, jalons = [];
      const plat = { x: 0.5, y: 0.5, z: 1 }, lecteur = { f: null, t: new Float32Array(SONDE * SONDE * 4) };

      const cellule = (f, s, u) => [(0.5 + 0.48 * s / f.demi) * COTE, (0.5 - 0.48 * u / f.demi) * COTE];
      const champDe = (m) => ({ tex: m.tex, l: m.l, h: m.h, canal: 1, bas: 0, haut: 0.36 });

      function choisir(id) {
        comp = Object.assign({}, COMPOSITIONS.find((c) => c.id === id) || COMPOSITIONS[0]);
        sys = CH.systemes[comp.systeme]; p = sys.defauts(); matiere = comp.matiere; apparait = 0;
        const a = comp.plan; while (champs.length < a.c.length) champs.push({ M: CH.grayscott.creer(gl, { l: COTE, h: COTE }), R: CH.matieres.etoffe.creer(gl) });
        feuilles = a.c.map((c, k) => {
          const f = S.feuille({ c: [0, 0, 0], az: a.az, el: a.el, demi: a.demi, sens: 0 }); f.c = f.n.map((x) => x * c); f.maj(); f.niveau = c;
          return Object.assign(f, { M: champs[k].M, R: champs[k].R, cle: 'k' + k, gouttes: [], repos: new Float64Array(PLACES * PLACES).fill(-1e9), parUnite: 0.48 / a.demi, etendue: a.demi / 0.48 * 0.5, fen: null, sale: true });
        });
        coef = sys.params.findIndex((x) => x.cle === comp.coef[0]); base = p[coef]; plage = comp.coef[1];
        battement(); recommencer(); R.cadrer(vueDe(comp)); 
        plat.x = plat.y = 0.5; plat.z = 1;
      }
      function nuage() { R.nuage((i, o) => { const d = F.donnees, k = (((i * 37) % NT) * F.points + (i * 101) % F.points) * 4; o[0] = d[k]; o[1] = d[k + 1]; o[2] = d[k + 2]; return true; }); }
      /* une composition donne sa vue, ou la place de l'oeil par rapport à la feuille (vue comme une table) */
      function vueDe(c) { if (!c.table) return c.vue; const n = feuilles[0].n, a = c.table, b = a.portrait; return Object.assign(S.vueSur(n, a.haut, a.tour, { debord: a.debord }), { portrait: S.vueSur(n, b.haut, b.tour, { debord: b.debord }) }); }
      const nu = new Float32Array(COTE * COTE * 2); for (let i = 0; i < COTE * COTE; i++) nu[2 * i] = 1;
      function regler(m) { const i = comp.tailles ? feuilles.findIndex((f) => f.M === m) : -1; m.loi.f = comp.f; m.loi.k = comp.k; m.loi.Du = i >= 0 ? comp.tailles[i] : comp.Du || 1; m.loi.Dv = m.loi.Du / 2; }      // diffusions plus faibles : motif plus fin, mêmes formes
      /* le coeur : la règle de l'étoffe y change en douceur, sur une douzaine de mailles */
      function battement() {
        const f = feuilles[feuilles.length >> 1]; for (const g of feuilles) if (g !== f || !retro) g.M.zones(null); if (!retro) return; const [cx, cy] = cellule(f, ...(comp.sonde || [0, 0]));
        f.M.zones((x, y) => { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), a = Math.max(0, Math.min(1, (COEUR - d) / 14 + 0.5)), w = a * a * (3 - 2 * a); return [comp.f + (POULS[0] - comp.f) * w, comp.k + (POULS[1] - comp.k) * w]; });
      }
      function habiller() { F.vider(); F.palette(sys.soie); for (let i = 0; i < NT; i++) F.habiller(i, { eclat: 0.3 + 0.7 * ((i * 0.618) % 1), gros: 0.75 + 0.5 * ((i * 0.377) % 1) }); }
      function recommencer() {
        p[coef] = base; habiller();
        for (const f of feuilles) { regler(f.M); f.M.ecrire(nu); f.M.generation = 0; f.M.germe(1); f.R.oublier(); f.gouttes = []; f.repos.fill(-1e9); f.sale = true; }
        regler(J); J.ecrire(nu); J.generation = 0; J.germe(1); jVit = false; jRetard = 0; RJ.oublier(); jSale = true;
        battements = passages = semees = 0; attente = []; moyenne = 0; lente = -1; elan = 0; jalons = [];
        /* les fils ont déjà un chemin derrière eux ; l'étoffe, elle, est nue */
        chantier.lancer(tisser());
      }
      const chantier = N.chantier();
      function* tisser() {      // par tranches : d'un bloc, l'image se figeait
        troupe = yield* S.troupeEnTranches(sys, NT, 4, p);
        for (let k = 0; k < POINTS; k++) { filer(null); if (k % 4 === 3) yield; } const avant = comp.chauffe === undefined ? 90 : comp.chauffe; for (let k = 0; k < avant; k++) { battre(true); yield; }
        nuage();
      }
      let jSale = true;
      /* le fil avance d'un temps ; vu(k, s, u) à chaque passage de la feuille k */
      function filer(vu) {
        const n = sys.couture;
        for (let i = 0; i < NT; i++) { for (let k = 0; k < n; k++) if (!troupe.pas(i, vu ? feuilles : null, p, vu)) F.couper(i); const e = troupe.etats[i]; F.ajouter(i, e.m[0], e.m[1], e.m[2], sys.vitesse(e.e, p)); }
      }
      /* un battement : le fil, les gouttes, le champ */
      let du = 0;
      function battre(muet) {
        const pp = sys.couture * sys.dt; du += sys.allure * cadence * BATTEMENT; if (cadence > 0 && battements % 48 === 0) { jalons.push({ b: battements, e: troupe.etats.map((x) => x.e.slice()), du }); if (jalons.length > 14) jalons.shift(); }
        while (du >= pp) { du -= pp; filer((k, s, u) => { passages++; attente.push(k, s, u); }); }
        let tombees = 0;
        for (let i = 0; i < attente.length; i += 3) {
          const f = feuilles[attente[i]], s = attente[i + 1], u = attente[i + 2], [x, y] = cellule(f, s, u);
          if (!muet || battements > 0) f.gouttes.push(s / f.etendue, u / f.etendue, battements, 1);
          if (!injecter || tombees >= GOUTTES) continue;
          const pl = Math.floor(y / COTE * PLACES) * PLACES + Math.floor(x / COTE * PLACES); if (battements - f.repos[pl] < comp.repos) continue;
          f.repos[pl] = battements; tombees++; semees++; f.M.germe(battements * 31 + i); f.M.trait(x, y, x, y, comp.rayon, 'semer', force);      // le grain de la goutte ne dépend que du calendrier
          const g = f.gouttes; g[g.length - 1] = 2.6;
        }
        attente = [];
        for (const f of feuilles) { f.M.pas(comp.pas); f.sale = true; while (f.gouttes.length && battements - f.gouttes[2] > 75) f.gouttes.splice(0, 4); if (f.gouttes.length > 2400) f.gouttes.splice(0, f.gouttes.length - 2400); }
        if (jVit) { J.pas(comp.pas); jSale = true; }
        if (battements % 6 === 0) sonder();
        battements++;
      }
      /* étoffe → fil : le petit rond de la feuille du milieu où passent les fils */
      function sonder() {
        const f = feuilles[feuilles.length >> 1]; if (!lecteur.f) lecteur.f = gl.createFramebuffer(); const [x, y] = cellule(f, ...(comp.sonde || [0, 0])).map((v) => Math.round(v - SONDE / 2));
        if (!retro) { if (p[coef] !== base) p[coef] = base; return; }
        gl.bindFramebuffer(gl.FRAMEBUFFER, lecteur.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, f.M.tex, 0); gl.readPixels(x, y, SONDE, SONDE, gl.RGBA, gl.FLOAT, lecteur.t); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        let s = 0, c = 0; for (let j = 0; j < SONDE; j++) for (let i = 0; i < SONDE; i++) if ((i - SONDE / 2) ** 2 + (j - SONDE / 2) ** 2 < SONDE * SONDE / 4) { s += lecteur.t[4 * (j * SONDE + i) + 1]; c++; }
        moyenne = s / c; if (lente < 0) lente = Math.min(moyenne, 0.095); lente += (moyenne - lente) * 0.02;                    // moyenne lente : une dizaine de secondes
        elan += (Math.tanh((moyenne - lente) / 0.038) - elan) * 0.3; p[coef] = base + plage * elan;
      }

      /* ── image ── */
      const optionsFils = () => ({ long: POINTS - 8, nb: NT, tolerance: Math.min(0.12, q.tolerance), rayon: 0.0019, ouverture: 0.004, plancher: 0.14, eclatTete: 2.2, tauTete: 12, front: 3, exposition: 1.9 * (comp.eclat || 1) * (sys.lumiere || 1) * apparait, halo: 0.06, t, avance: 1, frac: 1 });
      function preparer(cam) {
        const cote = q.part < 0.5 ? 768 : q.part < 0.9 ? 1024 : 1536;
        for (const [k, f] of feuilles.entries()) {
          const fen = V.fenetre(cam, f, dim.w, dim.h, cote, f.fen), bouge = fen !== f.fen; f.fen = fen;
          if (f.sale) { f.R.lire(champDe(f.M)); V.relief(f.cle, f.M); }
          if (f.sale || bouge || f.style !== matiere) V.tuile(f.cle, f.R, champDe(f.M), fen, matiere, t);
          f.sale = false; f.style = matiere;
          const g = []; for (let i = 0; i < f.gouttes.length; i += 4) { const a = (battements - f.gouttes[i + 2]) / 75; if (a < 1) g.push(f.gouttes[i], f.gouttes[i + 1], a, f.gouttes[i + 3]); }
          V.lumieres(k, F, f, { long: POINTS - 8, avance: 1, force: 24 / NT * (comp.lueur || 1) }, g);
        }
        if (jumelle) { const f = feuilles[feuilles.length >> 1]; if (jSale) { RJ.lire(champDe(J)); V.relief('jumelle', J); } if (jSale || fenJ !== f.fen || RJ.style !== matiere) V.tuile('jumelle', RJ, champDe(J), f.fen, matiere, t); jSale = false; fenJ = f.fen; RJ.style = matiere; }
      }
      function peindreVolume(cam, cible) {
        preparer(cam);
        const n = feuilles[0].n, o = Object.assign(optionsFils(), { cible, plan: [...n, 0], vue: [0, 0, dim.w, dim.h] }), oeil = N.vec.scal(n, cam.oeil), niv = feuilles.map((f) => f.niveau), nf = niv.length;
        let ici = 0; while (ici < nf && oeil > niv[ici]) ici++;                    // la tranche où se trouve l'oeil
        const bornes = (i) => [i ? niv[i - 1] : -9, i < nf ? niv[i] : 9], ordre = [];
        for (let i = 0; i < ici; i++) ordre.push(['fils', i], ['nappe', i]); for (let i = nf; i > ici; i--) ordre.push(['fils', i], ['nappe', i - 1]); ordre.push(['fils', ici]);
        let premier = true;
        for (const [quoi, i] of ordre) {
          if (quoi === 'fils') { F.tranche(cam, Object.assign({}, o, { tranche: [...bornes(i), 1], fond: premier, melange: premier ? null : 'ecran' })); premier = false; }
          else {
            const f = feuilles[i], dessus = oeil > f.niveau; let mir = null;
            if (q.part > 0.5 || nf === 1) {      // le reflet des fils qui sont du côté de l'oeil
              const mw = dim.w >> 1, mh = dim.h >> 1; if (!miroir || miroir.w !== mw || miroir.h !== mh) { if (miroir) C.liberer(miroir); miroir = C.cible(mw, mh, { format: 'rgba16f' }); }
              C.versCible(miroir); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); const b = dessus ? [f.niveau, Math.min(9, f.niveau + 0.9)] : [Math.max(-9, f.niveau - 0.9), f.niveau];
              F.accumuler(V.miroir(cam, f), Object.assign({}, o, { tranche: [...b, 0], tolerance: 1.4, part: 0.7, gain: 2.2 }), miroir); mir = miroir;
            }
            V.peindre(cam, i, f, { cible, w: dim.w, h: dim.h, cle: f.cle, fen: f.fen, t, miroir: mir, verni: comp.verni, ambiance: comp.ambiance * (comp.etages ? comp.etages[i] : 1), ourlet: comp.ourlet, jumelle: jumelle && i === (nf >> 1), apparait, voile: comp.voile });
          }
        }
      }
      function peindrePlat(cible) {
        const f = feuilles[feuilles.length >> 1], z = Math.max(dim.w, dim.h) / COTE * plat.z; if (f.sale) { f.R.lire(champDe(f.M)); f.sale = false; f.style = null; }
        const vue = jumelle ? [dim.w >> 1, dim.h] : [dim.w, dim.h], c = [plat.x * COTE, plat.y * COTE];
        f.R.dessiner(champDe(f.M), { cible, vue, centre: c, zoom: z, style: matiere, t, incline: 0.3 });
        if (jumelle) { if (jSale) { RJ.lire(champDe(J)); jSale = false; RJ.style = null; } RJ.dessiner(champDe(J), { cible, coin: [dim.w - vue[0], 0], vue, centre: c, zoom: z, style: matiere, t, incline: 0.3 }); }
      }
      function dessiner(cible, cam) { if (voirV === 'plat') peindrePlat(cible); else peindreVolume(cam, cible); }
      function ecrire() {
        const m = ctx.marges(), montre = retro || !injecter; schema.style.display = montre ? '' : 'none'; schema.style.top = m.haut + 4 + 'px';
        if (montre) { const x = sys.params[coef]; schema.innerHTML = (injecter ? '' : '<span class="coupe"><b>fil → étoffe</b> coupé</span>') + (retro ? '<span><b>étoffe → fil</b> ' + N.esc(x.nom.split(' ')[0]) + ' = ' + N.nombre(p[coef], plage < 0.2 ? 0.001 : 0.01) + '</span>' : ''); }
        noms.forEach((n, i) => { n.style.display = jumelle ? '' : 'none'; n.style.left = i ? '50%' : '0'; n.style.width = '50%'; n.style.textAlign = 'center'; n.style.top = m.haut + 6 + 'px'; });
      }

      /* ── gestes : le regard tourne autour du volume ; à plat, on glisse et on pince ; avec l'outil, le doigt sème ── */
      const doigts = new Map(); let pince = null, dernier = null;
      const local = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      /* le point du champ sous le doigt : { f, x, y, droite (côté jumelle) } */
      function viser(a) {
        const droite = jumelle && a[0] > L / 2;
        if (voirV === 'plat') { const z = Math.max(L, H) / COTE * plat.z, lx = jumelle ? L / 2 : L, ox = droite ? L / 2 : 0; return { f: feuilles[feuilles.length >> 1], x: plat.x * COTE + (a[0] - ox - lx / 2) / z, y: plat.y * COTE + (a[1] - H / 2) / z / 0.96, droite }; }
        const r = N.rayon(R.camera(0), a[0], a[1], L, H); let mieux = null;
        for (const f of feuilles) { const k = N.vec.scal(f.n, r.d), d = (f.niveau - N.vec.scal(f.n, r.o)) / k; if (!(d > 0)) continue; const w = [0, 1, 2].map((i) => r.o[i] + d * r.d[i] - f.c[i]), s = N.vec.scal(w, f.e1), u = N.vec.scal(w, f.e2); if (Math.hypot(s, u) > f.etendue * 0.8 || (mieux && mieux.d < d)) continue; const [x, y] = cellule(f, s, u); mieux = { f, x, y, d, droite }; }
        return mieux;
      }
      function semer(a, b) {
        for (const m of [b.f.M, b.f === feuilles[feuilles.length >> 1] ? J : null]) if (m) m.trait(a.x, a.y, b.x, b.y, 5.5, 'semer', 1);
        if (!jVit && b.f === feuilles[feuilles.length >> 1]) { jVit = true; J.generation = b.f.M.generation; } b.f.sale = jSale = true;
      }
      const mien = () => outil === 'semer' || voirV === 'plat';
      const prises = [
        ['pointerdown', (e) => { if (!mien()) return; e.stopImmediatePropagation(); try { hote.setPointerCapture(e.pointerId); } catch (x) { /* simulé */ } doigts.set(e.pointerId, local(e)); pince = null; dernier = null; if (outil === 'semer' && doigts.size === 1) { dernier = viser(local(e)); if (dernier) { semer(dernier, dernier); ctx.son.jouer && ctx.son.jouer('seme', { force: 0.4 }); } } }],
        ['pointermove', (e) => {
          if (!doigts.has(e.pointerId)) return; e.stopImmediatePropagation(); const a = doigts.get(e.pointerId), b = local(e); doigts.set(e.pointerId, b);
          if (outil === 'semer' && doigts.size === 1) { const v = viser(b); if (v && dernier && v.f === dernier.f) semer(dernier, v); dernier = v; return; }
          if (voirV !== 'plat') return; const z = Math.max(L, H) * plat.z; plat.x -= (b[0] - a[0]) / z / doigts.size; plat.y -= (b[1] - a[1]) / z / doigts.size;
          if (doigts.size === 2) { const [m, n] = [...doigts.values()], d = Math.hypot(m[0] - n[0], m[1] - n[1]); if (pince) plat.z = Math.max(0.6, Math.min(12, plat.z * d / pince)); pince = d; }
        }],
        ...['pointerup', 'pointercancel'].map((n) => [n, (e) => { if (!doigts.delete(e.pointerId)) return; e.stopImmediatePropagation(); pince = null; dernier = null; if (outil === 'semer') ctx.emettre('action'); }]),
        ['wheel', (e) => { if (voirV !== 'plat') return; e.stopImmediatePropagation(); e.preventDefault(); plat.z = Math.max(0.6, Math.min(12, plat.z * Math.exp(-e.deltaY * 0.0012))); }]
      ];
      prises.forEach((x) => hote.addEventListener(x[0], x[1], { capture: true, passive: false }));

      let secours = null, depuis = 0;
      const lacher = P.garde({
        perdu() { eveil = false; C.perdu = true; },
        restaure() {
          C.perdu = false; F.restaurer(); V.restaurer(); miroir = null; lecteur.f = null; for (const c of champs) { c.M.restaurerGL(); c.R.restaurer(); } J.restaurerGL(); RJ.restaurer();
          if (secours && secours.length === feuilles.length) feuilles.forEach((f, i) => { regler(f.M); f.M.ecrire(secours[i]); f.sale = true; f.fen = null; }); else recommencer(); J.ecrire(nu); jVit = false; jSale = true; eveil = true;
        }
      });
      const retirer = ctx.qualite.ecouter(() => { if (eveil) tailler(); });
      function tailler() { dim = P.tailler(L, H, window.devicePixelRatio || 1, Math.sqrt(q.echelle)); F.taille(dim.w, dim.h); }

      choisir('corail');
      const inst = {
        taille(l, h) { L = Math.max(1, l); H = Math.max(1, h); R.taille(L, H); tailler(); },
        image(temps, dt) {
          if (!eveil || C.perdu) return; t = temps; if (chantier.enCours && !chantier.avancer(14)) return; J0.image(); q = J0.lire(ctx, dt); apparait += (1 - apparait) * (1 - Math.exp(-dt * 1.6)); if (apparait > 0.995) apparait = 1;
          if (!pause) { acc += Math.min(dt, 0.1); let n = 0; while (acc >= BATTEMENT && n < 2) { battre(); acc -= BATTEMENT; n++; } if (n >= 2) acc = 0; }
          depuis += dt; if (depuis > 45) { depuis = 0; secours = feuilles.map((f) => f.M.lire()); }
          const cam = R.camera(dt); if (!this._.muet) dessiner(null, cam); ecrire();
          ctx.son.mesure('couplage', { total: passages, activite: Math.min(1, battements / 4000) });
        },
        pause(o) { pause = !!o; }, enPause: () => pause,
        recommencer() { recommencer(); },
        avancer(n) { chantier.finir(); for (let i = 0; i < n; i++) battre(true); },
        regler(c, v) {
          if (c === 'matiere') matiere = v;
          else if (c === 'vue') { voirV = v; for (const f of feuilles) { f.sale = true; f.style = null; } jSale = true; }
          else if (c === 'injecter') injecter = !!v;
          else if (c === 'retro') { retro = !!v; lente = -1; elan = 0; battement(); if (!retro) p[coef] = base; }
          else if (c === 'jumelle') { jumelle = !!v; jSale = true; }
          else if (c === 'force') force = +v; else if (c === 'cadence') cadence = +v; else if (c === 'rayon' || c === 'repos') comp[c] = +v;
          else if (c === 'f' || c === 'k') { comp[c] = +v; for (const f of feuilles) f.M.loi[c] = +v; J.loi[c] = +v; battement(); }
          else return; ctx.emettre('reglages');
        },
        reglages: () => [
          { cle: 'matiere', nom: 'Matière', type: 'choix', valeur: matiere, options: CH.matieres.etoffe.styles.map((s) => ({ id: s.id, nom: s.nom })), groupe: 'matiere' },
          { cle: 'vue', nom: 'Ce qu’on regarde', type: 'choix', valeur: voirV, options: [{ id: 'volume', nom: 'L’étoffe dans le volume' }, { id: 'plat', nom: 'L’étoffe à plat' }], groupe: 'matiere' },
          { cle: 'jumelle', nom: 'À côté, la même étoffe sans le fil', type: 'bascule', valeur: jumelle, groupe: 'matiere' },
          { cle: 'injecter', nom: 'Les passages nourrissent l’étoffe', type: 'bascule', valeur: injecter, groupe: 'loi' },
          { cle: 'retro', nom: 'L’étoffe retouche la règle du fil', type: 'bascule', valeur: retro, groupe: 'loi' },
          { cle: 'force', nom: 'Force d’une goutte', type: 'curseur', min: 0.2, max: 1, pas: 0.05, valeur: force, groupe: 'loi' },
          { cle: 'rayon', nom: 'Rayon d’une goutte', type: 'curseur', min: 3, max: 9, pas: 0.5, valeur: comp.rayon, unite: 'mailles', groupe: 'loi' },
          { cle: 'repos', nom: 'Repos d’une place semée', type: 'curseur', min: 30, max: 3000, pas: 30, valeur: comp.repos, unite: 'battements', groupe: 'loi' },
          { cle: 'f', nom: 'f : apport de nourriture', type: 'curseur', min: 0.006, max: 0.09, pas: 0.0005, valeur: comp.f, groupe: 'loi' },
          { cle: 'k', nom: 'k : retrait du produit', type: 'curseur', min: 0.04, max: 0.07, pas: 0.0001, valeur: comp.k, groupe: 'loi' },
          { cle: 'cadence', nom: 'Cadence du fil', type: 'curseur', min: 0, max: 3, pas: 0.05, valeur: cadence, groupe: 'temps' }
        ],
        prereglages: () => COMPOSITIONS.map((c) => ({ id: c.id, nom: c.nom, phrase: c.phrase })),
        appliquer(id) { choisir(id); tailler(); ctx.emettre('reglages'); ctx.emettre('neuf'); },
        actions: () => [{ id: 'plat', nom: voirV === 'plat' ? 'Dans le volume' : 'À plat', actif: voirV === 'plat' }, { id: 'jumelle', nom: 'Sans le fil', actif: jumelle }, { id: 'retro', nom: 'Respirer', actif: retro }],
        action(id) { if (id === 'plat') inst.regler('vue', voirV === 'plat' ? 'volume' : 'plat'); else inst.regler(id, id === 'jumelle' ? !jumelle : !retro); },
        outils: () => [
          { id: 'regarder', nom: 'Regarder', icone: '<svg viewBox="0 0 24 24"><path d="M2 12c4-7 16-7 20 0-4 7-16 7-20 0z"/><circle cx="12" cy="12" r="3"/></svg>', actif: outil === 'regarder' },
          { id: 'semer', nom: 'Semer', icone: '<svg viewBox="0 0 24 24"><path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/></svg>', actif: outil === 'semer' }],
        outil(id) { outil = id; doigts.clear(); },
        legende: () => (retro ? { titre: 'L’étoffe répond', texte: 'Au milieu, l’étoffe bat comme un pouls ; à chaque onde, elle retouche un peu la règle du fil, et le volume respire.' } : jumelle ? { titre: 'Avec et sans le fil', texte: 'La même étoffe, la même règle. À droite, rien ne tombe : elle reste nue.' } : { titre: comp.nom, texte: comp.phrase.charAt(0).toUpperCase() + comp.phrase.slice(1) + '.' }),
        etat: () => (chantier.finir(), { v: 2, banc: 'couplage', composition: comp.id, loi: { f: comp.f, k: comp.k, rayon: comp.rayon, repos: comp.repos }, matiere, injecter, retro, jumelle, vue: voirV, force, cadence, passages, semees, battements, coefficient: p[coef], sonde: [moyenne, lente, elan], du, regard: R.lire(),
          jalon: jalons.length ? { e: jalons[0].e, du: jalons[0].du, n: battements - jalons[0].b } : null, fils: troupe.etats.map((x) => x.e.slice()), repos: feuilles.map((f) => N.coder(f.repos)), champs: feuilles.map((f) => f.M.etat()), temoin: jVit ? J.etat() : null }),
        restaurer(e) {
          if (!e || e.v === 1) { if (e && e.composition) choisir(e.composition); return; }
          if (e.composition) choisir(e.composition); chantier.finir(); if (e.loi) { Object.assign(comp, e.loi); for (const f of feuilles) regler(f.M); regler(J); battement(); }
          for (const c of ['injecter', 'retro', 'jumelle', 'force', 'cadence']) if (e[c] !== undefined) inst.regler(c, e[c]); if (e.matiere) matiere = e.matiere; if (e.vue) voirV = e.vue;
          if (e.champs) feuilles.forEach((f, i) => { if (e.champs[i]) { f.M.restaurer(e.champs[i]); f.R.oublier(); f.sale = true; f.gouttes = []; } if (e.repos) f.repos.set(N.decoder(e.repos[i])); });
          if (e.temoin) { J.restaurer(e.temoin); jVit = true; } else { J.ecrire(nu); jVit = false; } jSale = true; RJ.oublier();
          const poser = (l) => l.forEach((x, i) => { const s = troupe.etats[i]; for (let c = 0; c < 3; c++) s.e[c] = x[c]; N.monde(sys, s.e, s.m); });
          if (e.coefficient !== undefined) p[coef] = e.coefficient;
          if (e.fils) {      // le chemin récent des fils est refait depuis un jalon, puis les états exacts sont reposés
            habiller(); const pp = sys.couture * sys.dt; if (e.jalon) { poser(e.jalon.e); let d = e.jalon.du; for (let k = 0; k < e.jalon.n; k++) { d += sys.allure * cadence * BATTEMENT; while (d >= pp) { d -= pp; filer(null); } } } poser(e.fils);
          }
          if (e.battements !== undefined) { battements = e.battements; passages = e.passages; semees = e.semees; du = e.du; [moyenne, lente, elan] = e.sonde; } if (e.regard) R.poser(e.regard); jalons = []; ctx.emettre('reglages');
        },
        actif(o) { eveil = !!o; if (o) { P.prendre(hote); tailler(); for (const f of feuilles) f.sale = true; } else doigts.clear(); },
        photo(largeur) {
          chantier.finir(); const w0 = cv.width, h0 = cv.height, d0 = dim, w = Math.min(2600, largeur || 2000), h = Math.round(w * H / L), cam = R.camera(0);
          cv.width = w; cv.height = h; dim = { w, h, k: w / L }; F.taille(w, h); dessiner(null, cam);
          const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(cv, 0, 0);
          cv.width = w0; cv.height = h0; dim = d0; F.taille(d0.w, d0.h); return Promise.resolve(c);
        },
        _: { get passages() { return passages; }, get semees() { return semees; }, get M() { return feuilles[feuilles.length >> 1].M; }, J, F, V, regard: R, coefficient: () => p[coef], sonde: () => [moyenne, lente, elan], f: () => feuilles[0], feuilles: () => feuilles, battements: () => battements, clair() { chantier.finir(); apparait = 1; } },
        detruire() { retirer(); lacher(); R.detruire(); prises.forEach((x) => hote.removeEventListener(x[0], x[1], { capture: true })); F.detruire(); V.detruire(); if (miroir) C.liberer(miroir); if (lecteur.f) gl.deleteFramebuffer(lecteur.f); for (const c of champs) { c.M.detruire(); c.R.detruire(); } J.detruire(); RJ.detruire(); schema.remove(); noms.forEach((n) => n.remove()); }
      };
      return inst;
    }
  };
})(window.CH);
