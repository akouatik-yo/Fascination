/* Le Graveur à deux mains — gv-cuivre-banc.js : l'atelier du cuivre. Pose GV.bancs.cuivre (contrat commun, CONTRAT.md §6).
   Sept moments, une seule prise de vue : graver, encrer, essuyer, poser la feuille humide, tourner la roue, SOULEVER, regarder.
   Chaque moment se fait au doigt ; « Continuer » le fait à ta place, avec les mêmes gestes. */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  GV.bancs = GV.bancs || {};
  const GAUCHE = -330, DROITE = 330, DEMI = 148;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, k) => a + (b - a) * k, doux = (x) => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
  const ETAPES = ['graver', 'encrer', 'essuyer', 'papier', 'presse', 'soulever', 'montrer', 'comparer'];
  const TEXTES = {
    graver: 'Le burin ouvre le cuivre. Fais glisser un doigt : le reflet court dans les tailles.', encrer: 'Tamponne : l’encre doit entrer partout.',
    essuyer: 'Essuie la surface. L’encre reste au fond des sillons.', papier: 'Le papier humide se pose sur la plaque.', presse: 'Tourne la roue de la presse.',
    soulever: 'Tire la feuille vers le haut, doucement.', montrer: 'L’image est inversée : la gauche du cuivre est à droite sur le papier.',
    comparer: 'Ce calque porte le tirage. Rabats-le vers la droite : les deux dessins se superposent. Rouvre-le : il s’est retourné.',
  };
  const IC = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

  function creer(hote, ctx) {
    ctx = ctx || {};
    const M = GV.presse.math, dire = (n, d) => ne && ctx.evenement && ctx.evenement(n, d); let ne = false;       // rien ne sort avant la fin de creer()
    const cv = ctx.toile || document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none'; hote.appendChild(cv);
    let perduE = null; const niv = () => { const q = ctx.qualite || {}; return q.niveau === 'eco' || q.niveau === 'moyenne' || q.niveau === 'haute' ? q.niveau : (q.echelle || 1) > .9 ? 'haute' : (q.echelle || 1) > .6 ? 'moyenne' : 'eco'; }, BUD = { eco: 7e5, moyenne: 1.2e6, haute: 2.2e6 };
    const C = VGL.creer(cv, { nom: 'cuivre', antialias: false, depth: false, perdu() { perduE = etat(); }, restaure() { GV.trait.oublier(C); fabriquer(); ne = false; restaurer(perduE); ne = true; dire('etat'); } });      // l'anticrénelage est fait par la scène, selon la qualité
    if (!C) { hote.textContent = 'WebGL 2 est nécessaire pour cet atelier.'; return null; }
    let pl = null, sc = null, L = 1, H = 1, dpr = 1, mort = false;
    const reg = { matiere: 'fin', encre: 'noir', pression: .85, grain: .35, burin: .32, duree: 40, dessin: 'oeuvre' };
    let oe = null, pts = null, N = 0, i = 0, tg = 0;                       // gravure en cours
    let etape = 'graver', auto = false, tps = 0, avance = GAUCHE, sale = 0, imprime = false, pause = false;
    let calque = null, cq = 1, vq = 0, cb = 1, feuille = null, lange = null, copeaux = [], outil = null, lum = 1, prets = 0;
    const cam = { x: GAUCHE, y: -4, z: 0, w: 262, h: 300, az: 0, el: 56, r: 230 }, vise = Object.assign({}, cam); let orb = { az: 0, el: 0 }, zoom = 1, pan = [0, 0];

    function fabriquer() { pl = GV.cuivre.creer(C, { taille: niv() === 'eco' ? 1024 : 2048, largeur: reg.burin }); sc = GV.presse.creer(C, pl); pl.habiller(reg.matiere); }
    fabriquer();

    /* ───────── l'œuvre à graver ───────── */
    function oeuvreDefaut() {
      const R = GV.reglages && GV.reglages.pendules, r = R && (R.find((x) => x.id === 'couronne') || R[0]);
      if (r && GV.noyau && GV.noyau.oeuvre) { const o = GV.noyau.oeuvre({ machine: 'pendules', nom: r.nom, parametres: r.parametres }); GV.noyau.recalculer(o); return o; }
      return { nom: 'Essai', machine: 'pendules', parametres: {}, points: GV.trait.essai(0), outil: {}, support: {} };
    }
    function charger(o, opt) {
      if (!(opt && opt.garde)) { reg.dessin = 'oeuvre'; apportee = null; }
      oe = o; if ((!o.points || !o.points.length) && GV.noyau && GV.noyau.recalculer) GV.noyau.recalculer(o);
      pts = o.points; N = pts.length >> 2; i = 0; tg = 0; copeaux = []; pl.effacer(); ep = null; remettre(); aller('graver', true);
      if (opt && opt.fini) finirGravure();
    }
    function remettre() { avance = GAUCHE; feuille = null; lange = null; calque = null; imprime = false; auto = false; nettoyer(); }
    function graverJusqu(t) {
      let j = i; const tN = pts[N * 4 - 1] || 1, but = t * tN; while (j < N && pts[j * 4 + 3] <= but) j++;
      if (j > i) { pl.graver(pts.subarray(i * 4, j * 4)); i = j; }
    }
    function finirGravure() { if (i < N) pl.graver(pts.subarray(i * 4)); i = N; tg = 1; copeaux = copeaux.slice(-10); dire('etat'); }

    /* ───────── feuille et lange : profils ───────── */
    const DM = (a) => DEMI * (Math.abs(Math.sin(a)) + Math.abs(Math.cos(a)));
    // k : part soulevée (0..1) ; ang : biais du pli
    function feuilleA(k, ang, o) {
      const dm = DM(ang), c = mix(-dm - 2, dm + .5, k), long = Math.max(20, c + dm), th = mix(.55, 2.02, doux(k * 1.9)), ro = mix(20, 40, doux(k * 1.4));
      const f = feuille || { prof: new Float32Array(97 * 4) };
      f.c = c; f.axe = [Math.sin(ang), Math.cos(ang)]; f.pas = 300 * 1.42 / 95; f.k = k; f.ang = ang;
      GV.presse.profil((s) => th * (1 - Math.exp(-s / ro)) - .32 * Math.pow(s / long, 2) * (1 - k) - .12 * Math.sin(Math.min(1, s / long) * 3.1) * k, f.pas, f.prof);
      feuille = Object.assign(f, o); return f;
    }
    // k : part encore enroulée ; le feutre attend en rouleau contre le cylindre et se déroule sur le plateau (cote −1 : plaque à gauche)
    function langeA(k, cote) {
      const c = mix(-346, 244, k), f = lange || { prof: new Float32Array(97 * 4) }, L0 = c + 345, E = 5.2, RC = 9; f.c = c; f.axe = [-cote, 0]; f.pas = 662 / 95;
      // longueur enroulée L : rayon r tel que π(r² − rc²) = L·épaisseur ; dθ = ds / r
      const th = (x) => { const a = RC * RC + L0 * E / Math.PI, y = Math.max(RC * RC, a - x * E / Math.PI); return 2 * Math.PI / E * (Math.sqrt(a) - Math.sqrt(y)); };
      GV.presse.profil(th, f.pas, f.prof); lange = f;
    }

    /* ───────── passer d'un moment à l'autre ───────── */
    function aller(e, muet) {
      etape = e; tps = 0; auto = false; outil = null; orb = { az: 0, el: 0 }; zoom = 1; pan = [0, 0]; doigts.clear(); geste = null;
      if (e === 'graver') { feuille = lange = null; avance = GAUCHE; }
      if (e === 'encrer') { finirGravure(); }
      if (e === 'papier') { feuille = null; feuilleA(1, .14, { imp: 0, hum: .75, cuv: 0, M: M.trans(0, 40, 260) }); lange = null; }
      if (e === 'presse') { feuilleA(0, 0, { imp: 0, hum: .75, cuv: 0, M: null }); langeA(1, -1); roue = 0; vr = 0; }
      if (e === 'soulever') { tirer(); lange = null; leve = 0; vl = 0; pousse = 0; feuilleA(0, .3, { imp: 1, hum: .75, cuv: 1, M: null }); avance = DROITE; }
      if (e === 'montrer') { avance = DROITE; if (feuille) feuille.p0 = null; }
      if (e === 'comparer') { cq = cb = 1; vq = 0; calque = null; if (!feuille) avance = GAUCHE; }
      if (!muet) dire('dire', TEXTES[e]);
      dire('etat');
    }
    function tirer() { if (imprime) return; pl.imprimer({ pression: reg.pression, grain: reg.grain, matiere: reg.matiere }); imprime = true; }
    function suite() {
      if (auto) { auto = false; dire('etat'); return; }
      if (etape === 'graver') { if (i < N) finirGravure(); else aller('encrer'); return; }
      if (etape === 'montrer' || etape === 'comparer') { recommencer(); return; }
      auto = true; tps = 0; dire('etat');
    }
    // même plaque, nouvelle encre ; l'épreuve qu'on vient de tirer rejoint la pile, sous la loupe
    let ep = null, epV = 0; const nbE = () => pl.tirages;
    function recommencer() { if (imprime) { ep = pl.epreuve({ encre: reg.encre }); epV++; } remettre(); aller('encrer'); }
    const suivante = () => aller(ETAPES[ETAPES.indexOf(etape) + 1]);

    /* ───────── les gestes, faits par la machine ou par le doigt ───────── */
    // tout geste d'encrage est noté (au dixième de millimètre) : c'est ainsi que ton essuyage se retrouve à la réouverture
    let jo = [], jTrop = false, rejeu = false; const d1 = (x) => Math.round(borne(x, -400, 400) * 10) / 10, noter = (t, x, y) => { if (rejeu) return; if (jo.length > 27000) jTrop = true; else jo.push(t, Math.round(x * 10), Math.round(y * 10)); };
    function nettoyer() { pl.nettoyer(); jo = []; jTrop = false; sale = 0; dPos = null; }
    function rejouerEncre(j) { rejeu = true; pl.nettoyer(); dPos = null; for (let k = 0; k + 2 < j.length; k += 3) { const x = j[k + 1] / 10, y = j[k + 2] / 10; if (j[k] === 0) tamponner(x, y); else if (j[k] === 4) pl.encrerTout(1); else { if (j[k] === 1) dPos = null; essuyer(x, y, j[k] === 3 ? 29 : 27, j[k] === 3 ? .54 : .30); } } dPos = null; outil = null; rejeu = false; jo = Array.from(j); }
    const b64 = { coder(a) { const u = new Uint8Array(Int16Array.from(a).buffer); let t = ''; for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(t); }, lire(t) { const q = atob(t), u = new Uint8Array(q.length); for (let i = 0; i < q.length; i++) u[i] = q.charCodeAt(i); return new Int16Array(u.buffer); } };
    let dPos = null, roue = 0, vr = 0, leve = 0, vl = 0, pousse = 0, prem = 0;
    function tamponner(x, y) { x = d1(x); y = d1(y); noter(0, x, y); pl.tamponner(x, y, 29, .62); outil = { nom: 'tampon', x, y, t: 0 }; !rejeu && ctx.son && ctx.son.coup && ctx.son.coup('tampon', .5); }
    function essuyer(x, y, r, f) { x = d1(x); y = d1(y); if (dPos) { const d = Math.hypot(x - dPos[0], y - dPos[1]); if (d > .6) { noter(r === 29 ? 3 : 2, x, y); pl.essuyer(dPos[0], dPos[1], x, y, r || 27, (f || .30) * Math.min(1, d / 9)); sale = Math.min(1, sale + d * .0006); !rejeu && ctx.son && ctx.son.frotter && ctx.son.frotter('essuyage', Math.min(1, d / 14)); outil = { nom: 'chiffon', x, y, a: Math.atan2(y - dPos[1], x - dPos[0]) }; dPos = [x, y]; } } else { noter(1, x, y); dPos = [x, y]; outil = { nom: 'chiffon', x, y, a: 0 }; } }
    const TAMPS = []; for (let k = 0; k < 56; k++) { const a = k * 2.39996, r = 116 * Math.sqrt((k + .5) / 56); TAMPS.push([borne(r * Math.cos(a) * 1.22, -106, 106), borne(r * Math.sin(a) * 1.22, -106, 106)]); }
    // chemin d'essuyage : des aller-retour larges, puis de petits ronds de la paume
    function chemin(u) { if (u < .62) { const k = u / .62 * 11, n = Math.floor(k), f = doux(k - n), y = 120 - 240 * (n + .5 * f) / 11; return [(n % 2 ? 1 - 2 * f : 2 * f - 1) * 128, y + 6 * Math.sin(k * 3)]; } const k = (u - .62) / .38, a = k * 44, r = 92 * (1 - .75 * k); return [r * Math.cos(k * 9) + 26 * Math.cos(a), r * Math.sin(k * 9) + 26 * Math.sin(a)]; }
    function essuyerTout() { dPos = null; for (let k = 0; k <= 520; k++) { const c = chemin(k / 520); essuyer(c[0], c[1], 29, .54); } dPos = null; outil = null; sale = .8; }

    function avancer(dt) {
      tps += dt; const son = ctx.son;
      if (etape === 'graver') {
        if (i < N && !pause) {
          tg += dt / reg.duree; graverJusqu(tg); son && son.frotter && son.frotter('plume', .35);
          const j = Math.max(1, Math.min(N - 1, i)) * 4, x = pts[j], y = pts[j + 1], a = Math.atan2(y - pts[j - 3], x - pts[j - 4]);
          outil = { nom: 'burin', x, y, a, bas: pts[j + 2] > 0 };
          if (tps > prem && copeaux.length < 26) { prem = tps + .35 + Math.random() * .5; const v = a + Math.PI + (Math.random() - .5) * 1.6; copeaux.push({ x, y, z: 3, vx: Math.cos(v) * (20 + 40 * Math.random()), vy: Math.sin(v) * (20 + 40 * Math.random()), vz: 60 + 50 * Math.random(), a: Math.random() * 6, b: Math.random() * 6, s: .8 + Math.random() * 1.1 }); }
          if (i >= N) { outil = null; dire('etat'); dire('dire', 'La plaque est gravée. On peut l’encrer.'); }
        } else if (i >= N) outil = null;
      }
      for (const c of copeaux) if (c.z > 2.5) { c.vz -= 420 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.a += dt * 9; if (c.z <= 2.5) { c.z = Math.max(Math.abs(c.x) < 114 && Math.abs(c.y) < 114 ? 2.5 : .3, .3); c.z = Math.min(c.z, 2.5); c.b = 1.4 * (Math.random() - .5) + 1.57; } }
      if (etape === 'encrer') { if (outil) outil.t += dt; if (auto) { const n0 = Math.floor((tps - dt) * 11), n1 = Math.floor(tps * 11); for (let k = n0; k < n1; k++) if (TAMPS[k]) tamponner(TAMPS[k][0], TAMPS[k][1]); if (tps * 11 > TAMPS.length + 3) suivante(); } }
      if (etape === 'essuyer' && auto) { const D = 7.5, m = Math.max(1, Math.ceil(dt * 60)); for (let k = 1; k <= m; k++) { const c = chemin(Math.min(1, (tps - dt + dt * k / m) / D)); essuyer(c[0], c[1], 29, .54); } if (tps > D) { dPos = null; suivante(); } }
      if (etape === 'papier') { if (tps < 1.1) { const k = doux(tps / 1.1); feuille.M = M.trans(0, mix(40, 0, k), mix(260, 0, k)); } else { const k = doux((tps - 1.1) / 2.2); feuilleA(1 - k, .14 * (1 - k), { M: null }); if (tps - dt < 1.15) son && son.coup && son.coup('papier', .5); if (tps > 3.7) suivante(); } }
      if (etape === 'presse') {
        const pose = doux(tps / 1.7); if (roue <= 0) { roue = 0; langeA(1 - pose, -1); }
        if (pose >= 1) { if (auto) vr += (2.3 - vr) * Math.min(1, dt * 2.5); else vr *= Math.exp(-dt * 2.2); }
        const tot = (DROITE - GAUCHE) / M_RH; roue = borne(roue + (geste && geste.type === 'roue' ? 0 : vr * dt), 0, tot); avance = GAUCHE + roue * M_RH; if (Math.abs(vr) > .05 && son && son.frotter) son.frotter('presse', Math.min(1, Math.abs(vr) / 3));
        if (roue > 0 && roue < tot) { lange.c = -346; }
        if (roue >= tot) { if (!fin) { fin = tps; tirer(); feuille.imp = 1; feuille.cuv = 1; } langeA(doux((tps - fin - .3) / 1.7), 1); if (tps > fin + 2.3) { fin = 0; aller('soulever'); } } else fin = 0;
      }
      if (etape === 'soulever') {
        if (auto) pousse = Math.min(1, pousse + dt * (.10 + .16 * leve)); const b = pousse;
        vl += ((b - leve) * 26 - vl * 9) * dt; leve = borne(leve + vl * dt, 0, 1); feuilleA(leve, .30 * (1 - doux(leve * 1.25)), {});
        if (Math.abs(vl) > .04 && son && son.frotter) son.frotter('essuyage', Math.min(.5, Math.abs(vl)));
        if (leve > .985) aller('montrer');
      }
      if (etape === 'montrer') {
        const k = doux(tps / 2.6), th = 1.80; feuilleA(1, 0, {});
        if (!feuille.p0) feuille.p0 = Float32Array.from(feuille.prof); GV.presse.profil((s) => { const j = Math.min(96, Math.round(s / feuille.pas)); return mix(feuille.p0[j * 4 + 2], th + .05 * Math.sin(s / 95), k); }, feuille.pas, feuille.prof);
        const jm = DEMI / feuille.pas, a = Math.floor(jm) * 4, f = jm % 1, X = mix(feuille.prof[a], feuille.prof[a + 4], f), Z = mix(feuille.prof[a + 1], feuille.prof[a + 5], f), y0 = feuille.c - X;
        const bal = .035 * Math.sin(tps * .9) * k * Math.exp(-tps * .06), port = L < H, tx = avance, ty = mix(y0, port ? 70 : 40, k), tz = mix(Z, port ? 190 : 168, k) + 26 * Math.sin(k * Math.PI);
        feuille.M = M.chaine(M.trans(tx, ty, tz), M.tourne('z', bal), M.tourne('x', -th), M.tourne('z', Math.PI * doux((tps - .5) / 2.1)), M.tourne('x', th), M.trans(-avance, -y0, -Z)); feuille.hum = mix(.75, .35, doux(tps / 6));
      }
      if (etape === 'comparer') {
        const k = doux(tps / 1.7); if (feuille) { if (!feuille.m0) feuille.m0 = feuille.M || M.ID; feuille.M = M.mult(M.trans(0, 60 * k, 620 * k * k), feuille.m0); if (tps > 1.7) feuille = null; }
        avance = feuille || tps < 1.75 ? Math.min(avance, mix(DROITE, GAUCHE, doux((tps - .3) / 1.4))) : GAUCHE; if (tps < 1.7 && son && son.frotter) son.frotter('presse', .4);
        if (tps > 1.75) { if (!calque) pl.encrerCreux(); vq += ((cb - cq) * 42 - vq * 12) * dt; cq = borne(cq + vq * dt, -.01, 1.01); if (Math.abs(cb - cq) < 1e-3 && Math.abs(vq) < 1e-3) { cq = cb; vq = 0; } if (Math.abs(vq) > .3 && son && son.frotter) son.frotter('essuyage', Math.min(.4, Math.abs(vq) * .2));
          const f = calque || { prof: new Float32Array(97 * 4) }, th = Math.PI * borne(cq, 0, 1), ro = 2.4 + 46 * Math.pow(Math.sin(th), 1.5), sag = .5 * Math.sin(th) * Math.cos(th * .5); f.c = 148.2; f.axe = [-1, 0]; f.pas = 298 / 95; f.imp = 1; f.hum = 0; f.cuv = 0;
          GV.presse.profil((x) => th * (1 - Math.exp(-x / ro)) + (cq > .5 ? 1 : -1) * sag * .5 * Math.pow(x / 296, 1.6), f.pas, f.prof); const h = 1 - doux((tps - 1.75) / 1.1); f.M = h > .001 ? M.trans(-60 * h, 0, 300 * h) : M.ID; calque = f; }
      }
      const bl = etape === 'papier' || etape === 'presse' ? .86 : etape === 'soulever' ? mix(.80, 1.12, doux(leve * 1.6)) : 1; lum += (bl - lum) * Math.min(1, dt * 1.6); if (Math.abs(bl - lum) < .004) lum = bl;
    }
    let fin = 0; const M_RH = GV.presse.RH;

    /* ───────── la caméra : une seule prise, qui glisse ───────── */
    function viser() {
      const port = L < H, v = vise;
      if (etape === 'graver') Object.assign(v, { x: GAUCHE, y: port ? 12 : -3, z: 0, w: 288, h: 274, az: -6, el: 52, r: 230 });
      if (etape === 'encrer' || etape === 'essuyer') Object.assign(v, { x: GAUCHE, y: port ? 14 : 0, z: 6, w: 296, h: 306, az: -4, el: 47, r: 240 });
      if (etape === 'papier') Object.assign(v, { x: GAUCHE, y: 6, z: 20, w: 366, h: 400, az: -8, el: 36, r: 330 });
      if (etape === 'presse') { const k = (avance - GAUCHE) / (DROITE - GAUCHE); Object.assign(v, port ? { x: mix(-40, 90, k), y: -40, z: 4, w: 600, h: 700, az: mix(-30, -14, k), el: 25, r: 620 } : { x: mix(-70, 60, k), y: -30, z: 22, w: 900, h: 480, az: mix(-24, -12, k), el: 21, r: 640 }); }
      if (etape === 'soulever') { const k = doux(leve * 1.3); Object.assign(v, { x: DROITE, y: mix(0, 24, k), z: mix(10, 118, k), w: mix(322, 352, k), h: mix(330, 430, k), az: mix(-4, 9, k), el: mix(43, 23, k), r: 360 }); }
      if (etape === 'montrer') Object.assign(v, { x: DROITE, y: 30, z: port ? 140 : 112, w: 346, h: port ? 470 : 456, az: 5, el: 21, r: 380 });
    }
    const visees = () => { if (etape === 'comparer') { const k = doux((tps - .2) / 1.6); return { x: mix(DROITE, -478, k), y: mix(24, 14, k), z: mix(110, 0, k), w: mix(346, 540, k), h: mix(440, 290, k), az: mix(5, 0, k), el: mix(21, 56, k), r: 420 }; } return null; };
    function suivre(dt, saut) { viser(); const vs = visees(); if (vs) Object.assign(vise, vs); const k = saut ? 1 : 1 - Math.exp(-dt * (etape === 'presse' ? 1.5 : 2.1)); for (const n in vise) { cam[n] += (vise[n] - cam[n]) * k; if (Math.abs(vise[n] - cam[n]) < .06) cam[n] = vise[n]; } cam.r = vise.r; }      // au repos, la caméra s'arrête vraiment : l'image est alors tenue
    function camera(l, h) {
      const m = ctx.marges || {}, F = .46, a = l / h, mh = ((m.haut || 0) + (m.bas || 0)) / Math.max(1, H), ml = ((m.gauche || 0) + (m.droite || 0)) / Math.max(1, L), t = Math.tan(F / 2);
      const d = Math.max(cam.w / 2 / (t * a * (1 - ml)), cam.h / 2 / (t * (1 - Math.min(.5, mh)))) / zoom, az = (cam.az + orb.az) * Math.PI / 180, el = borne(cam.el + orb.el, 9, 86) * Math.PI / 180;
      const c = [cam.x + pan[0], cam.y + pan[1], cam.z], o = [c[0] + d * Math.sin(az) * Math.cos(el), c[1] - d * Math.cos(az) * Math.cos(el), c[2] + d * Math.sin(el)], r = M.regard(o, c), p = M.perspective(F, a, d * .25, d + 4200);
      p[8] = ((m.droite || 0) - (m.gauche || 0)) / Math.max(1, L); p[9] = ((m.haut || 0) - (m.bas || 0)) / Math.max(1, H);      // la scène se centre hors des marges
      return { PV: M.mult(p, r.m), oeil: o, cible: c, rayon: cam.r / Math.min(zoom, 2.2), base: r, p, t, a };
    }
    let kam = null;
    // doigt → plan z du monde, en mm autour du centre de la plaque
    function surPlaque(X, Y) { const nx = X / L * 2 - 1, ny = 1 - Y / H * 2, x = (nx + kam.p[8]) / kam.p[0], y = (ny + kam.p[9]) / kam.p[5], b = kam.base, d = [0, 1, 2].map((k) => b.x[k] * x + b.y[k] * y - b.z[k]), s = (2.2 - kam.oeil[2]) / d[2]; return [kam.oeil[0] + d[0] * s - avance, kam.oeil[1] + d[1] * s]; }
    function aEcran(p) { const m = kam.PV, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w + 1) / 2 * L, (1 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) / 2 * H]; }

    /* ───────── les doigts ───────── */
    const doigts = new Map(); let geste = null;
    const loc = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function bas(e) {
      if (!kam) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } const p = loc(e); doigts.set(e.pointerId, p);
      if (doigts.size === 2) { const [a, b] = [...doigts.values()]; geste = { type: 'pince', d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: zoom, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], pan: pan.slice() }; dPos = null; return; }
      if (doigts.size > 2) return;
      if (etape !== 'graver' && etape !== 'montrer') auto = false;
      if (etape === 'encrer') { const q0 = surPlaque(p[0], p[1]); tamponner(q0[0], q0[1]); geste = { type: 'tampon', p: q0 }; }
      else if (etape === 'essuyer') { dPos = null; const q0 = surPlaque(p[0], p[1]); essuyer(q0[0], q0[1]); geste = { type: 'essuie' }; }
      else if (etape === 'presse') { const c = aEcran(GV.presse.ROUE); geste = { type: 'roue', a: Math.atan2(p[1] - c[1], p[0] - c[0]), t: e.timeStamp }; }
      else if (etape === 'soulever') geste = { type: 'leve', y: p[1], x: p[0], b: pousse };
      else if (etape === 'comparer') geste = { type: 'page', x: p[0], b: cb };
      else geste = { type: 'orbite', p, o: Object.assign({}, orb) };
      dire('etat');
    }
    function bouge(e) {
      if (!doigts.has(e.pointerId)) return; const p = loc(e); doigts.set(e.pointerId, p); if (!geste) return;
      if (geste.type === 'pince') { const v = [...doigts.values()]; if (v.length < 2) return; const d = Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]), m = [(v[0][0] + v[1][0]) / 2, (v[0][1] + v[1][1]) / 2]; zoom = borne(geste.z * d / geste.d, 1, 9); const k = 2 * kam.t * (cam.w / 2 / (kam.t * kam.a)) / zoom / H; pan = [borne(geste.pan[0] - (m[0] - geste.m[0]) * k, -110, 110), borne(geste.pan[1] + (m[1] - geste.m[1]) * k * 1.3, -110, 110)]; if (zoom < 1.02) pan = [0, 0]; }
      else if (geste.type === 'tampon') { const q0 = surPlaque(p[0], p[1]); if (Math.hypot(q0[0] - geste.p[0], q0[1] - geste.p[1]) > 17) { tamponner(q0[0], q0[1]); geste.p = q0; } }
      else if (geste.type === 'essuie') { const q0 = surPlaque(p[0], p[1]); essuyer(q0[0], q0[1]); }
      else if (geste.type === 'roue') { const c = aEcran(GV.presse.ROUE), a = Math.atan2(p[1] - c[1], p[0] - c[0]); let d = a - geste.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; const n = e.timeStamp, dt = Math.max(8, n - geste.t) / 1000; vr = borne(mix(vr, -d / dt, .5), -6, 6); if (tps > 1.7) { roue += borne(-d, -.6, .6); } geste.a = a; geste.t = n; }      // la roue colle au doigt
      else if (geste.type === 'leve') pousse = borne(geste.b + (geste.y - p[1]) / (H * .50), 0, 1);
      else if (geste.type === 'page') cb = borne(geste.b - (p[0] - geste.x) / (L * .55), 0, 1);
      else if (geste.type === 'orbite') { orb.az = borne(geste.o.az - (p[0] - geste.p[0]) * .16, -46, 46); orb.el = borne(geste.o.el + (p[1] - geste.p[1]) * .10, -34, 26); }
    }
    function haut(e) { if (!doigts.delete(e.pointerId)) return; dPos = null; if (geste && geste.type === 'leve' && pousse > .72) pousse = 1; if (geste && geste.type === 'page') cb = cb > .5 ? 1 : 0; geste = null; if (etape === 'essuyer') outil = null; }
    cv.addEventListener('wheel', (e) => { e.preventDefault(); if (!kam) return; zoom = borne(zoom * Math.exp(-e.deltaY * 0.0012), 1, 9); if (zoom < 1.02) pan = [0, 0]; dire('etat'); }, { passive: false }); // souris
    cv.addEventListener('pointerdown', bas); cv.addEventListener('pointermove', bouge); cv.addEventListener('pointerup', haut); cv.addEventListener('pointercancel', haut);

    /* ───────── image ───────── */
    function scene() {
      const o = []; const X = avance;
      if (outil && outil.nom === 'burin') { const m = M.chaine(M.trans(X + outil.x, outil.y, 2.2 + (outil.bas ? 0 : 6)), M.tourne('z', outil.a), M.tourne('y', -.98), M.echelle(.86)); o.push({ nom: 'burin', M: m }, { nom: 'burinL', M: m }, { nom: 'burinB', M: m }); }
      if (outil && outil.nom === 'tampon') { const r = outil.t < .06 ? 0 : Math.min(26, (outil.t - .06) * 190), m = M.chaine(M.trans(X + outil.x, outil.y, 2.4 + r), M.tourne('y', .10), M.tourne('x', .12)); o.push({ nom: 'tampon', M: m }, { nom: 'tamponL', M: m }, { nom: 'tamponB', M: m }); }
      if (outil && outil.nom === 'chiffon') o.push({ nom: 'chiffon', M: M.chaine(M.trans(X + outil.x, outil.y, 2.2), M.tourne('z', .30 * Math.sin(outil.a))), sale });
      // au repos, les outils attendent sur l'établi
      const T = M.trans; if (!outil || outil.nom !== 'tampon') { const m = M.chaine(T(-392, -292, GV.presse.SOL), M.tourne('z', .6)); o.push({ nom: 'tampon', M: m }, { nom: 'tamponL', M: m }, { nom: 'tamponB', M: m }); }
      if (!outil || outil.nom !== 'chiffon') o.push({ nom: 'chiffon', M: M.chaine(T(-318, -392, GV.presse.SOL), M.tourne('z', .35)), sale });
      return { avance, roue: -(avance - GAUCHE) / M_RH, feuille, lange, calque, epreuve: ep, epreuveV: 'e' + epV, teinte: GV.trait.lumiere(GV.cuivre.ENCRES[reg.encre].l), outils: o, encre: GV.trait.absorbance(GV.cuivre.ENCRES[reg.encre].c), soleil: lum, expo: .92,
        copeaux: etape === 'graver' ? copeaux.map((c) => M.chaine(M.trans(X + c.x, c.y, c.z), M.tourne('z', c.a), M.tourne('x', c.b), M.echelle(c.s))) : [] };
    }
    function rendre(fbo, l, h) { kam = camera(l, h); sc.dessiner(scene(), kam, fbo, l, h, { niveau: niv() }); }
    function image(t, dt) { if (mort || C.perdu) return; dt = Math.min(.1, dt || 0); avancer(dt); suivre(dt, !prets++); const s = C.taille({ budget: BUD[niv()], dprMax: Math.min(2, dpr) }); rendre(null, s.w, s.h); }

    /* ───────── contrat ───────── */
    const O = (id, nom) => ({ id, nom });
    function reglages() {
      return [
        { cle: 'matiere', nom: 'Manière', type: 'choix', valeur: reg.matiere, options: Object.keys(GV.cuivre.MATIERES).map((k) => O(k, GV.cuivre.MATIERES[k].nom)), groupe: 'Tirage' },
        { cle: 'encre', nom: 'Encre', type: 'choix', valeur: reg.encre, options: Object.keys(GV.cuivre.ENCRES).map((k) => O(k, GV.cuivre.ENCRES[k].nom)), groupe: 'Tirage' },
        { cle: 'pression', nom: 'Pression de la presse', type: 'curseur', min: .2, max: 1, pas: .05, valeur: reg.pression, groupe: 'Tirage' },
        { cle: 'grain', nom: 'Grain du papier', type: 'curseur', min: 0, max: 1, pas: .05, valeur: reg.grain, groupe: 'Tirage' },
        { cle: 'dessin', nom: 'Dessin à graver', type: 'choix', valeur: reg.dessin, options: [O('oeuvre', 'L’œuvre apportée'), O('nautile', 'Le nautile et ses deux mots')], groupe: 'Gravure', aide: 'Le nautile montre l’inversion au premier coup d’œil.' },
        { cle: 'burin', nom: 'Largeur du burin', type: 'curseur', min: .2, max: .9, pas: .02, valeur: reg.burin, unite: 'mm', groupe: 'Gravure', aide: 'S’applique à la prochaine gravure.' },
        { cle: 'duree', nom: 'Durée de la gravure', type: 'curseur', min: 10, max: 180, pas: 5, valeur: reg.duree, unite: 's', groupe: 'Gravure' },
      ];
    }
    let apportee = null;
    function regler(c, v) {
      if (!(c in reg)) return;
      if (c === 'encre') { if (GV.cuivre.ENCRES[v]) reg.encre = v; } else if (c === 'matiere') { if (GV.cuivre.MATIERES[v]) { reg.matiere = v; pl.habiller(v); } }
      else if (c === 'dessin') { if (v === reg.dessin) return; if (v === 'nautile') { apportee = oe; charger({ nom: 'Le nautile', machine: 'nautile', parametres: {}, points: GV.cuivre.nautile(), outil: {}, support: {} }, { garde: true }); } else charger(apportee || oeuvreDefaut(), { garde: true }); reg.dessin = v; }
      else reg[c] = +v; if (c === 'burin') pl.outil({ largeur: reg.burin });
    }
    const PRE = [
      { id: 'fin', nom: 'Tirage fin', phrase: 'Papier blanc, trait net.', r: { matiere: 'fin', encre: 'noir', pression: .85, grain: .35 } },
      { id: 'ancien', nom: 'Impression ancienne', phrase: 'Bistre sur chiffon jauni, piqûres et bords brunis.', r: { matiere: 'ancien', encre: 'bistre', pression: .6, grain: 1 } },
      { id: 'lumineux', nom: 'Encre de lumière', phrase: 'Papier de nuit : le trait éclaire.', r: { matiere: 'lumineux', encre: 'noir', pression: 1, grain: .2 } },
    ];
    function etat() { return { oeuvre: (reg.dessin === 'nautile' ? apportee : oe) && GV.noyau && GV.noyau.emballer ? GV.noyau.emballer(reg.dessin === 'nautile' ? apportee : oe) : null, etape, i, leve, cq: cb, encrage: jo.length && !jTrop ? b64.coder(jo) : null, reg: Object.assign({}, reg) }; }
    function restaurer(e) {
      if (!e) return; const des = e.reg && e.reg.dessin; Object.assign(reg, e.reg); reg.dessin = 'oeuvre'; if (!GV.cuivre.MATIERES[reg.matiere]) reg.matiere = 'fin'; if (!GV.cuivre.ENCRES[reg.encre]) reg.encre = 'noir'; pl.habiller(reg.matiere); const o = e.oeuvre && GV.noyau ? GV.noyau.deballer(e.oeuvre) : oe || oeuvreDefaut(); charger(o); if (des === 'nautile') regler('dessin', 'nautile');
      const n = ETAPES.indexOf(e.etape); if (n <= 0) { if (e.i) { pl.graver(pts.subarray(0, Math.min(N, e.i) * 4)); i = Math.min(N, e.i); tg = i ? pts[i * 4 - 1] / (pts[N * 4 - 1] || 1) : 0; } return; }
      finirGravure(); if (e.encrage) { rejouerEncre(b64.lire(e.encrage)); sale = n >= 3 ? .8 : Math.min(1, jo.length / 900); } else { if (n >= 2) { pl.encrerTout(1); noter(4, 0, 0); } if (n >= 3) essuyerTout(); } if (n >= 5) tirer();
      if (n === 6) feuilleA(1, 0, { imp: 1, hum: .5, cuv: 1 }); aller(e.etape, true); if (n === 7) { tps = 9; cq = cb = e.cq ? 1 : 0; } if (e.etape === 'soulever') { leve = pousse = e.leve || 0; } prets = 0;
    }
    const inst = {
      taille(l, h, d) { L = Math.max(1, l); H = Math.max(1, h); dpr = d || 1; prets = 0; }, image, regler, reglages,
      prereglages: () => PRE.map(({ id, nom, phrase }) => ({ id, nom, phrase })), appliquer(id) { const p = PRE.find((x) => x.id === id); if (p) { Object.assign(reg, p.r); pl.habiller(reg.matiere); dire('etat'); } },
      etat, restaurer, charger, oeuvre: () => oe, actif() { doigts.clear(); geste = null; sc.oublier(); },
      vues: () => [], vue: () => 'plaque',
      actions() {
        const a = [{ id: 'suite', nom: auto ? 'Laisse-moi faire' : etape === 'graver' ? (i < N ? 'Finir la gravure' : 'Encrer') : etape === 'montrer' || etape === 'comparer' ? 'Tirer une autre épreuve' : etape === 'essuyer' || etape === 'encrer' ? 'Continuer' : 'Faire pour moi', principal: true, actif: auto, icone: IC(auto ? '<path d="M8 5v14M16 5v14"/>' : '<path d="M6 4l13 8-13 8z"/>') }];
        if (etape === 'encrer' || etape === 'essuyer') a.push({ id: 'fait', nom: etape === 'encrer' ? 'Essuyer' : 'Poser la feuille', icone: IC('<path d="M5 12h14M13 6l6 6-6 6"/>') });
        if (etape === 'graver' && i < N) a.push({ id: 'pause', nom: pause ? 'Reprendre' : 'Pause', actif: pause, icone: IC('<path d="M8 5v14M16 5v14"/>') });
        if (etape === 'montrer') a.push({ id: 'calque', nom: 'Voir l’inversion', icone: IC('<path d="M12 4v16M10 7L4 9v8l6-2zM14 7l6 2v8l-6-2z"/>') });
        if (etape === 'comparer') a.push({ id: 'page', nom: cb > .5 ? 'Rabattre le calque' : 'Rouvrir le calque', icone: IC('<path d="M12 4v16M10 7L4 9v8l6-2zM14 7l6 2v8l-6-2z"/>') });
        if (etape !== 'graver') a.push({ id: 'plaque', nom: 'Revoir la plaque', icone: IC('<rect x="5" y="5" width="14" height="14" rx="1"/><path d="M8 15c2-6 6-6 8-6"/>') });
        return a;
      },
      agir(id) { if (id === 'suite') suite(); if (id === 'fait') suivante(); if (id === 'pause') { pause = !pause; dire('etat'); } if (id === 'plaque') { remettre(); aller('graver'); } if (id === 'calque') aller('comparer'); if (id === 'page') { cb = cb > .5 ? 0 : 1; dire('etat'); } },
      photo: (l) => pl.photo(l || 3000, { encre: reg.encre }),
      detruire() { mort = true; sc.liberer(); pl.detruire(); const e = C.gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); cv.remove(); },
      // pour les contrôles et le spectacle : aller droit à un instant
      montrer(e, k) { if (e === 'graver') { remettre(); aller('graver', true); if (k != null) { if (k >= 1) finirGravure(); else { tg = k; graverJusqu(k); } } } else { const n = ETAPES.indexOf(e); finirGravure(); if (n < 5) remettre(); if (!imprime) { nettoyer(); if (n >= 2) { pl.encrerTout(1); noter(4, 0, 0); } if (n >= 3) essuyerTout(); } if (e === 'montrer' && !feuille) feuilleA(1, 0, { imp: 1, hum: .5, cuv: 1 }); if (n >= 5) tirer(); aller(e, true); if (e === 'soulever') { leve = pousse = k || 0; } if (e === 'presse' && k != null) { tps = 5; langeA(0, -1); roue = k * (DROITE - GAUCHE) / M_RH; } if (e === 'essuyer' && k) { for (let j = 0; j <= 520 * k; j++) { const c = chemin(j / 520); essuyer(c[0], c[1], 29, .54); } } if (e === 'encrer' && k) for (let j = 0; j < TAMPS.length * k; j++) tamponner(TAMPS[j][0], TAMPS[j][1]); if (e === 'papier' && k) tps = k * 3.6; if (e === 'montrer') tps = (k == null ? 1 : k) * 5; if (e === 'comparer') { feuille = null; avance = GAUCHE; tps = 9; cq = cb = k == null ? 1 : k; } else calque = null; } prets = 0; },
      get plaque() { return pl; }, get etape() { return etape; }, get avance() { return avance; }, get leve() { return leve; }, ecran: (p) => aEcran(p), get cq() { return cq; }, get scene() { return sc; }, C, orbite(a, e, z, p) { orb = { az: a, el: e }; if (z) zoom = z; if (p) pan = p; },
    };
    charger(oeuvreDefaut()); ne = true;
    return inst;
  }

  GV.bancs.cuivre = { id: 'cuivre', nom: 'Le cuivre et la presse', phrase: 'Grave, encre, essuie, presse, et soulève la feuille.', creer };
})();
