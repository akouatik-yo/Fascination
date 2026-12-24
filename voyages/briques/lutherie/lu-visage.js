/* L'Orchestre impossible · la lecture du visage (LU.visage).
   Jusqu'à quatre visages, chaque partie lue à part avec son niveau : bouche, œil gauche, œil droit, moue, sourire, joues gonflées,
   sourcils levés, froncés, inquiets (le dedans seul), tête penchée, tournée, levée.
   Tout se calcule sur l'appareil, dans un travailleur, sans aucune requête : ni image, ni mesure, ni statistique ne sort.
   Trois étages : le noyau (moteur + « brut » : des nombres par visage) ; le suivi, la calibration et les filtres (purs, essayés sous
   Node : essais-visage.mjs) ; l'appareil (caméra, cadence, chargement).
   Gauche et droite sont celles de l'ÉCRAN vu comme un miroir : ton œil gauche est à gauche. */
// @differe vendor/visage/visage-moteur.js
// @differe vendor/visage/visage-modele.js
'use strict';
(function () {
  const W = typeof window !== 'undefined' ? window : globalThis;
  const LU = W.LU = W.LU || {}; LU.instruments = LU.instruments || [];
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), maintenant = () => performance.now();

  /* ════ le noyau : recopié tel quel dans le travailleur (aucune variable du dehors) ════ */
  function NOYAU(envoyer) {
    const S = { fl: null, module: null, mode: '', max: 4, temps: [], essai: false, tDernier: 0, toile: null, g: null, fautes: 0, n: 0 };
    const octets = async (b64) => {
      const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    };
    const texte = async (b64) => new TextDecoder().decode(await octets(b64));
    async function monter(m) {
      S.max = m.max || 4;
      const [paquet, chargeur, wasm, modele] = await Promise.all([texte(m.moteur.paquet), texte(m.moteur.chargeur), octets(m.moteur.wasm), octets(m.modele.modele)]);
      S.modele = modele; S.chargeur = chargeur;
      S.Vision = (0, eval)('(function(){' + paquet + ';return Vision})()');
      S.module = await WebAssembly.compile(wasm);
      S.ordre = m.ordre || ['CPU', 'GPU'];
      let faute = null;
      for (const d of S.ordre) { try { S.fl = await creer(d); S.mode = d; break; } catch (e) { faute = e; envoyer({ type: 'note', texte: d + ' : ' + (e && e.message || e) }); } }
      if (!S.fl) throw faute || new Error('aucun moteur');
      envoyer({ type: 'pret', mode: S.mode });
    }
    async function creer(delegue) {
      /* le chargeur d'origine irait chercher le moteur à une adresse : on lui donne le module déjà compilé */
      (0, eval)(S.chargeur + ';self.ModuleFactory=ModuleFactory;');
      self.Module = { instantiateWasm(imports, ok) { WebAssembly.instantiate(S.module, imports).then((i) => ok(i, S.module)); return {}; }, print() {}, printErr() {} };
      return S.Vision.FaceLandmarker.createFromOptions({ wasmLoaderPath: '', wasmBinaryPath: '' }, { baseOptions: { modelAssetBuffer: S.modele.slice(), delegate: delegue }, runningMode: 'VIDEO', numFaces: S.max, minFaceDetectionConfidence: 0.5, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
    }
    /* un visage → des nombres : { x, y, t (écart des yeux), c: canaux bruts, s: silhouette (pour reconnaître), h: couleurs } */
    function brut(P, B, M, l, h, pix) {
      const b = {}; for (const c of B) b[c.categoryName] = c.score;
      const d = (i, j) => Math.hypot((P[i].x - P[j].x) * l, (P[i].y - P[j].y) * h, (P[i].z - P[j].z) * l), d2 = (i, j) => Math.hypot((P[i].x - P[j].x) * l, (P[i].y - P[j].y) * h);
      const e = d(33, 263) || 1, e2 = d2(33, 263) || 1, m = (a, c) => (b[a] + b[c]) / 2 || 0;
      /* matrice en colonnes ; lacet, tangage, roulis en degrés */
      const lacet = Math.atan2(M[8], M[10]) * 57.2958, tangage = Math.atan2(-M[9], Math.hypot(M[8], M[10])) * 57.2958, roulis = Math.atan2(M[1], M[0]) * 57.2958;
      const c = {
        bouche: Math.max(b.jawOpen || 0, 0), levres: d2(13, 14) / e2,
        moue: b.mouthPucker || 0, entonnoir: b.mouthFunnel || 0, sourire: m('mouthSmileLeft', 'mouthSmileRight'), largeur: d2(61, 291) / e2,
        bas: d2(172, 397) / e2, joue: d2(50, 280) / e2, joue2: d2(205, 425) / e2, gonfle: b.cheekPuff || 0,
        dedans: b.browInnerUp || 0, dehors: m('browOuterUpLeft', 'browOuterUpRight'), fronces: m('browDownLeft', 'browDownRight'), sourcil: (d2(105, 159) + d2(334, 386)) / 2 / e2,
        oeilG: b.eyeBlinkLeft || 0, oeilD: b.eyeBlinkRight || 0, nez: m('noseSneerLeft', 'noseSneerRight'), grand: m('eyeWideLeft', 'eyeWideRight'),
        roulis, lacet, tangage
      };
      const x = (P[33].x + P[263].x + P[1].x) / 3, y = (P[33].y + P[263].y + P[1].y) / 3, t = d2(33, 263) / l || 0.01;
      const s = [d(33, 133) / e, d(168, 2) / e, d(98, 327) / e, d(234, 454) / e, d(10, 168) / e];
      let coul = null;
      if (pix) {
        const vu = (px, py) => { const i = Math.round(px * pix.l), j = Math.round(py * pix.h); if (i < 0 || j < 0 || i >= pix.l || j >= pix.h) return null; const k = 4 * (j * pix.l + i); return [pix.d[k], pix.d[k + 1], pix.d[k + 2]]; };
        const bx = P[152].x - P[10].x, by = P[152].y - P[10].y;   // du front au menton
        coul = [vu(P[152].x + bx * 0.45, P[152].y + by * 0.45), vu(P[10].x - bx * 0.16, P[10].y - by * 0.16), vu((P[50].x + P[280].x) / 2, P[50].y)];
      }
      return { x, y, t, c, s, h: coul, cadre: [P[234].x, P[10].y, P[454].x, P[152].y] };
    }
    async function image(m) {
      const im = m.image;
      if (!S.fl) { if (im.close) im.close(); return envoyer({ type: 'visages', liste: [], t: m.t, ms: 0 }); }
      const l = im.width, h = im.height, a = performance.now(), t = Math.max(S.tDernier + 1, Math.round(m.t)); S.tDernier = t;
      let r = null;
      try { r = S.fl.detectForVideo(im, t); } catch (e) { envoyer({ type: 'note', texte: 'lecture : ' + (e && e.message || e) }); S.fautes++; }
      const ms = performance.now() - a, liste = [];
      if (r && r.faceLandmarks.length) {
        let pix = null;
        if (r.faceLandmarks.length > 1 || S.n++ % 6 === 0) {   // les couleurs du col et des cheveux : pour ne pas confondre deux personnes qui se croisent
          try {
            if (!S.toile) { S.toile = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(48, 36) : Object.assign(document.createElement('canvas'), { width: 48, height: 36 }); S.g = S.toile.getContext('2d', { willReadFrequently: true }); }
            S.g.drawImage(im, 0, 0, 48, 36); pix = { d: S.g.getImageData(0, 0, 48, 36).data, l: 48, h: 36 };
          } catch (e) { pix = null; }
        }
        for (let i = 0; i < r.faceLandmarks.length; i++) liste.push(brut(r.faceLandmarks[i], r.faceBlendshapes[i].categories, r.facialTransformationMatrixes[i].data, l, h, pix));
      }
      envoyer({ type: 'visages', liste, t: m.t, ms, mode: S.mode });
      if (S.temps.length < 14) { S.temps.push(ms); if (S.temps.length === 14) await comparer(im); }
      if (im.close) im.close();
    }
    /* on part sur le processeur (prêt tout de suite, il laisse la carte graphique au dessin) ; s'il peine, on essaie la carte
       une fois, échauffement compris, et on garde la plus rapide, avec un avantage au processeur */
    async function comparer(im) {
      const med = (l) => { const q = l.slice().sort((u, v) => u - v); return q[q.length >> 1]; }, ar = (x) => Math.round(x * 10) / 10, a = med(S.temps.slice(3)), autre = S.mode === 'CPU' ? 'GPU' : 'CPU';
      const dit = { type: 'choix', [S.mode.toLowerCase()]: ar(a) };
      if (S.ordre.includes(autre) && !S.essai && (a > 42 || S.fautes > 2)) {
        S.essai = true; let fl = null;
        try {
          fl = await creer(autre); const l = []; for (let i = 0, t0 = performance.now(); i < 9 && performance.now() - t0 < 2500; i++) { const d = performance.now(); fl.detectForVideo(im, ++S.tDernier); l.push(performance.now() - d); if (i > 1 && l[i] > a * 2) break; await new Promise((r) => setTimeout(r, 4)); }
          const b = l.length > 5 ? med(l.slice(3)) : 1e4; if (b < 1e4) dit[autre.toLowerCase()] = ar(b); else envoyer({ type: 'note', texte: autre + ' : trop lente, abandonnée (' + Math.round(Math.max(...l)) + ' ms)' });
          if (S.fautes > 2 || (autre === 'GPU' ? b < a * 0.75 : b * 0.75 < a)) { const v = S.fl; S.fl = fl; S.mode = autre; fl = v; }
        } catch (e) { envoyer({ type: 'note', texte: autre + ' : ' + (e && e.message || e) }); }
        if (fl) try { fl.close(); } catch (e) { /* déjà */ }
      }
      envoyer(dit);
    }
    return {
      brut,
      async recevoir(m) {
        try { if (m.type === 'monter') await monter(m); else if (m.type === 'image') await image(m); else if (m.type === 'fermer') { if (S.fl) S.fl.close(); S.fl = null; } }
        catch (e) { envoyer({ type: 'panne', texte: String(e && e.message || e) }); }
      }
    };
  }

  /* ════ outils purs ════ */
  /* filtre « 1 euro » (Casiez, Roussel, Vogel, 2012), qui garde aussi la pente pour prolonger un peu entre deux lectures */
  function unEuro(coupe, beta) {
    let x = null, dx = 0, t0 = 0; const al = (c, dt) => 1 / (1 + 1 / (2 * Math.PI * c * dt));
    return {
      f(v, t) { if (x === null || t - t0 > 1000) { x = v; dx = 0; t0 = t; return x; } const dt = borne((t - t0) / 1000, 0.001, 0.5); t0 = t; dx += ((v - x) / dt - dx) * al(1.6, dt); x += (v - x) * al(coupe + beta * Math.abs(dx), dt); return x; },
      get x() { return x || 0; }, get dx() { return dx; }, get t() { return t0; }, zero() { x = null; dx = 0; }
    };
  }
  const CANAUX = ['bouche', 'moue', 'sourire', 'joues', 'leves', 'fronces', 'inquiet', 'oeilG', 'oeilD', 'penche', 'tourne', 'leve'];
  /* ce qui compte comme « à fond » au départ ; les plages s'apprennent ensuite, visage par visage */
  const PLAGE = { bouche: 0.55, moue: 0.75, sourire: 0.65, joues: 0.085, leves: 0.62, fronces: 0.3, inquiet: 0.6, oeilG: 0.42, oeilD: 0.42, penche: 24, tourne: 30, leve: 18 };
  const MORT = { bouche: 0.05, moue: 0.12, sourire: 0.1, joues: 0.2, leves: 0.1, fronces: 0.16, inquiet: 0.2, oeilG: 0.2, oeilD: 0.2, penche: 0.12, tourne: 0.14, leve: 0.16 };
  const SIGNES = { penche: 1, tourne: 1, leve: 1 };
  /* les canaux bruts → douze grandeurs, encore dans leurs unités à elles */
  function grandeurs(c) {
    return {
      bouche: Math.max(c.bouche, (c.levres - 0.03) * 0.95), moue: Math.max(c.moue, c.entonnoir * 0.8), sourire: c.sourire,
      joues: c.bas + 0.35 * c.joue2, leves: Math.max((c.dedans + c.dehors) * 0.5, c.dedans * 0.7) + c.sourcil * 0.5, fronces: c.fronces, inquiet: Math.max(0, c.dedans - c.dehors),
      oeilG: c.oeilG, oeilD: c.oeilD, penche: c.roulis, tourne: -c.lacet, leve: -c.tangage
    };
  }
  const mediane = (l) => { const t = l.slice().sort((a, b) => a - b), n = t.length; return n ? (t[(n - 1) >> 1] + t[n >> 1]) / 2 : 0; };

  /* un visage suivi : repos appris (deux secondes de « tête normale »), plages apprises, filtres */
  function visage(id) {
    const F = {}; for (const k of CANAUX) F[k] = SIGNES[k] ? unEuro(1.3, 0.35) : k === 'oeilG' || k === 'oeilD' ? unEuro(5, 1.2) : unEuro(2.2, 0.9);
    const V = {
      id, etat: 'libre', calibre: 0, x: 0.5, y: 0.5, t: 0.1, vx: 0, vy: 0, vu: 0, ne: 0, s: null, h: null, cadre: null, repos: null, plage: Object.assign({}, PLAGE), haut: {}, v: {}, brut: {}, notes: null, debut: 0, clins: [], oeil: null,
      get present() { return V.etat === 'calme' || V.etat === 'joue'; },
      recalibrer() { V.notes = []; V.debut = 0; V.calibre = 0; if (V.etat === 'joue') V.etat = 'calme'; V.repos = null; V.oeil = null; },
      lire(b, tMs) {
        const dt = V.vu ? borne((tMs - V.vu) / 1000, 0.001, 1) : 0.05, k = Math.min(1, dt * 9);
        V.vx += ((b.x - V.x) / dt - V.vx) * k * 0.6; V.vy += ((b.y - V.y) / dt - V.vy) * k * 0.6; V.x = b.x; V.y = b.y; V.t += (b.t - V.t) * k; V.vu = tMs; V.cadre = b.cadre;
        V.s = V.s ? V.s.map((q, i) => q + (b.s[i] - q) * 0.04) : b.s.slice(); if (b.h) V.h = V.h ? V.h.map((q, i) => (q && b.h[i] ? q.map((z, j) => z + (b.h[i][j] - z) * 0.08) : q || b.h[i])) : b.h.slice();
        const g = grandeurs(b.c); V.brut = g;
        if (!V.repos) {
          if (!V.notes) V.recalibrer(); if (!V.debut) V.debut = tMs; V.etat = 'calme';
          V.notes.push(g); V.calibre = borne((tMs - V.debut) / 2000, 0, 1);
          for (const c of CANAUX) V.v[c] = 0;
          if (V.calibre >= 1 && V.notes.length >= 6) {
            /* la médiane se moque d'un clignement ou d'un fou rire court ; le premier quart (il s'installe) ne compte pas */
            const l = V.notes.slice(V.notes.length >> 2); V.repos = {}; for (const c of CANAUX) V.repos[c] = mediane(l.map((q) => q[c]));
            V.notes = null; V.etat = 'joue'; for (const c of CANAUX) F[c].zero();
          }
          return;
        }
        V.etat = 'joue';
        const n = {};
        for (const c of CANAUX) {
          const e = g[c] - V.repos[c], a = SIGNES[c] ? Math.abs(e) : Math.max(0, e), p = V.plage[c];
          /* la plage grandit si on la dépasse, et rétrécit doucement si on n'en approche jamais : petits et grands comédiens ont tout le clavier */
          if (a > p) V.plage[c] += (a - p) * Math.min(1, dt * 3);
          V.haut[c] = Math.max((V.haut[c] || 0) * Math.exp(-dt / 25), a);
          if (V.haut[c] > p * 0.35 && V.haut[c] < p * 0.8 && p > PLAGE[c] * 0.6) V.plage[c] -= p * dt * 0.03;
          let q = borne((a / p - MORT[c]) / (1 - MORT[c]), 0, 1.25); if (SIGNES[c] && e < 0) q = -q; n[c] = q;
          /* le repos suit très lentement une posture qui glisse, jamais une grimace tenue */
          if (a < p * MORT[c] * 1.6) V.repos[c] += e * Math.min(1, dt * 0.08);
        }
        /* les gestes voisins ne se volent pas leur place */
        n.joues = borne(n.joues * borne(0.35 + 1.3 * n.moue - 1.4 * n.bouche - 0.9 * n.sourire, 0, 1.1), 0, 1.2);
        n.moue *= 1 - borne(n.joues * 1.5, 0, 1); n.moue *= 1 - borne((n.bouche - 0.45) * 2, 0, 0.8);
        const l0 = n.leves, f0 = n.fronces; n.leves *= 1 - borne(f0 - l0, 0, 1) * 0.6; n.fronces *= 1 - borne(l0 * 1.3 - f0, 0, 1);
        /* sourire plisse les deux yeux : seul ce qui dépasse compte */
        const plis = 0.45 * n.sourire; n.oeilG = borne((n.oeilG - plis) / (1 - plis * 0.7), 0, 1.2); n.oeilD = borne((n.oeilD - plis) / (1 - plis * 0.7), 0, 1.2);
        for (const c of CANAUX) V.v[c] = borne(F[c].f(n[c], tMs), SIGNES[c] ? -1.25 : 0, 1.25);
        V.cligner(n, tMs);
      },
      /* clins d'œil et yeux fermés ensemble. Un clignement naturel (les deux, moins de 0,3 s) n'est qu'un petit « tic » */
      cligner(n, t) {
        const G = n.oeilG, D = n.oeilD, E = V.oeil || (V.oeil = { g: 0, d: 0, deux: 0, max: 0, muet: 0 });
        if (G > 0.6 && D > 0.6) { if (!E.deux) { E.deux = t; E.max = 0; } E.max = Math.max(E.max, (G + D) / 2); }
        else if (E.deux && G < 0.4 && D < 0.4) { const duree = t - E.deux; V.clins.push(duree > 320 ? { o: 'deux', force: borne(0.45 + (duree - 320) / 1600, 0, 1), t } : { o: 'tic', force: 0.2, t }); E.deux = 0; E.muet = t + 180; }
        for (const [k, a, b] of [['g', G, D], ['d', D, G]]) {
          if (!E[k] && a > 0.5 && a - b > 0.28 && t > E.muet && !E.deux) { E[k] = t; V.clins.push({ o: k, force: borne(0.35 + 0.65 * (a - b), 0, 1), t }); }
          else if (E[k] && (a < 0.32 || a - b < 0.1)) E[k] = 0;
        }
        if (V.clins.length > 8) V.clins.shift();
      },
      /* valeur à l'instant t (ms) : un peu prolongée depuis la dernière lecture, jamais au-delà de 90 ms */
      a(c, t) { const f = F[c]; if (!V.repos || V.etat !== 'joue') return 0; const retard = t - f.t, age = borne(retard, 0, 90) / 1000, reste = retard > 500 ? Math.max(0, 1 - (retard - 500) / 250) : 1; return reste * borne(f.x + borne(f.dx * age * 0.6, -0.25, 0.25), SIGNES[c] ? -1.25 : 0, 1.25); }
    };
    return V;
  }

  /* qui est qui : place prévue, taille, silhouette et couleurs ; toutes les affectations sont comparées (quatre visages : 24 au plus) */
  function suivi(max) {
    const T = { visages: [], max: max || 4 };
    const cout = (V, b, t) => {
      const dt = borne((t - V.vu) / 1000, 0, 6), px = V.x + V.vx * Math.min(dt, 0.35), py = V.y + V.vy * Math.min(dt, 0.35), taille = Math.max(0.03, (V.t + b.t) / 2);
      const dist = Math.hypot(b.x - px, (b.y - py) * 0.75) / taille / (1 + dt * 3.5);
      let forme = 0; if (V.s) for (let i = 0; i < b.s.length; i++) forme += Math.abs(b.s[i] - V.s[i]) / (0.05 + V.s[i]); forme = Math.min(1.2, forme * 0.8);
      let coul = 0, nb = 0; if (V.h && b.h) for (let i = 0; i < 3; i++) if (V.h[i] && b.h[i]) { const p = i === 0 ? 1.6 : 1; coul += p * Math.min(1, Math.hypot(V.h[i][0] - b.h[i][0], V.h[i][1] - b.h[i][1], V.h[i][2] - b.h[i][2]) / 110); nb += p; }
      coul = nb ? coul / nb : 0.2;
      return Math.min(dist, 6) * 0.5 + Math.abs(Math.log(b.t / Math.max(V.t, 0.01))) * 0.5 / (1 + dt) + forme * 0.5 + coul * 2.2;
    };
    T.lire = function (liste, t) {
      /* même visage lu deux fois (le détecteur bégaie) : on garde le plus grand */
      liste = liste.filter((b) => b && b.t > 0.02).sort((a, b) => b.t - a.t);
      liste = liste.filter((b, i) => !liste.some((q, j) => j < i && Math.hypot(q.x - b.x, q.y - b.y) < 0.6 * Math.max(q.t, b.t))).slice(0, T.max).sort((a, b) => b.x - a.x);
      T.visages = T.visages.filter((V) => t - V.vu < 20000 && V.etat !== 'libre');
      const VS = T.visages, n = liste.length; let mieux = Infinity, sol = [];
      const C = VS.map((V) => liste.map((b) => cout(V, b, t))), NEUF = 2.6;
      (function essaye(i, pris, c, a) {
        if (c >= mieux) return; if (i === n) { mieux = c; sol = a.slice(); return; }
        for (let v = 0; v < VS.length; v++) if (!(pris & (1 << v)) && C[v][i] < 3.6) { a[i] = v; essaye(i + 1, pris | (1 << v), c + C[v][i], a); }
        a[i] = -1; essaye(i + 1, pris, c + NEUF, a);
      })(0, 0, 0, []);
      const vus = new Set(), but = liste.map((b, i) => (sol[i] >= 0 ? VS[sol[i]] : null));
      liste.forEach((b, i) => {
        let V = but[i];
        if (!V) {
          let id = 0; while (T.visages.some((q) => q.id === id)) id++;
          if (id >= T.max) { const absent = T.visages.filter((q) => q.etat === 'absent' && !but.includes(q)).sort((p, q) => p.vu - q.vu)[0]; if (!absent) return; T.visages.splice(T.visages.indexOf(absent), 1); id = absent.id; }
          V = visage(id); V.ne = t; V.x = b.x; V.y = b.y; V.t = b.t; T.visages.push(V);
        }
        vus.add(V); V.lire(b, t);
      });
      /* perdu de vue : 0,35 s de grâce (la main qui passe), puis la voix s'éteint */
      for (const V of T.visages) if (!vus.has(V) && V.etat !== 'absent' && t - V.vu > 350) { V.etat = V.repos ? 'absent' : 'libre'; for (const c of CANAUX) V.v[c] = 0; V.oeil = null; }
      T.visages = T.visages.filter((V) => V.etat !== 'libre').sort((a, b) => a.id - b.id);
      return T.visages;
    };
    return T;
  }

  /* ════ l'appareil ════ */
  const abonnes = new Set();
  const X = LU.visage = {
    CANAUX, outils: { NOYAU, unEuro, visage, suivi, grandeurs, PLAGE }, etat: 'repos', erreur: '', visages: [], video: null, taille: { l: 4, h: 3 }, mode: '', lectureMs: 0,
    sur(f) { abonnes.add(f); return () => abonnes.delete(f); }, demarrer, arreter, lire: (V, c) => V.a(c, maintenant()), recalibrer() { for (const V of X.visages) V.recalibrer(); }, mesures
  };
  let T = suivi(4), flux = null, ouvrier = null, noyau = null, libre = true, minuterie = 0, tour = 0, dernierEnvoi = 0, derniereImage = -1, reponses = null, chargement = null, menage = 0;
  const M = { mode: '', gpuMs: null, cpuMs: null, chargeMs: 0, lectures: [], ages: [], visagesMax: 0, dansPage: false, notes: [], debut: 0, n: 0, regarde: 0 };
  const etat = (e, err) => { if (X.etat === e) return; X.etat = e; X.erreur = err || ''; publier(); for (const f of abonnes) try { f(e, X.erreur); } catch (x) { console.error(x); } };

  /* la caméra : le SEUL endroit qui la demande, par la brique commune « autorisations » (elle explique d'abord pourquoi) */
  const DEMANDE = {
    quoi: 'camera', module: 'orchestre', titre: 'La Grimace te regarde',
    raison: 'Elle lit ta bouche, tes yeux, tes sourcils et tes joues pour en faire de la musique.', sans: 'Sans caméra, tu tires les têtes avec les doigts.',
    contraintes: { audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }
  };
  async function ouvrirCamera(encore) {
    const faute = (nom, t) => Object.assign(new Error(t), { name: nom });
    if (W.AUTORISATIONS && AUTORISATIONS.ouvrir) {
      const r = await AUTORISATIONS.ouvrir(Object.assign({ encore: !!encore, surCoupure: () => { arreter(); etat('absente', 'coupée'); } }, DEMANDE));
      if (r.etat === 'accordee' && r.flux) return r.flux; throw faute(r.etat === 'absente' ? 'NotFoundError' : 'NotAllowedError', r.etat);
    }
    const md = W.navigator && navigator.mediaDevices; if (!md || !md.getUserMedia) throw faute('NotFoundError', 'pas de caméra');
    return md.getUserMedia(DEMANDE.contraintes);
  }

  /* les deux gros fichiers, chargés seulement ici : <script type="text/plain" data-differe> (contenu ou adresse), sinon chemin direct */
  function differe(nom) {
    if (LU.differe && LU.differe[nom]) return Promise.resolve(LU.differe[nom]);
    return new Promise((ok, non) => {
      const b = document.querySelector('script[data-differe="' + nom + '"]'), s = document.createElement('script'), fin = () => { s.remove(); LU.differe && LU.differe[nom] ? ok(LU.differe[nom]) : non(new Error('absent : ' + nom)); };
      if (b && !b.src && b.textContent.length > 100) { s.textContent = b.textContent; document.head.appendChild(s); fin(); return; }
      s.onload = fin; s.onerror = () => { s.remove(); non(new Error('absent : ' + nom)); }; s.src = b && b.src ? b.src : 'vendor/visage/' + nom + '.js'; document.head.appendChild(s);
    });
  }

  function recevoir(m) {
    if (m.type === 'pret') { M.mode = X.mode = m.mode; M.chargeMs = Math.round(maintenant() - M.debut); libre = true; if (reponses) reponses.ok(); }
    else if (m.type === 'panne') { M.notes.push('panne : ' + m.texte); libre = true; if (reponses) reponses.non(new Error(m.texte)); else console.warn('[visage]', m.texte); }
    else if (m.type === 'note') M.notes.push(m.texte);
    else if (m.type === 'choix') { if (m.gpu != null) M.gpuMs = m.gpu; if (m.cpu != null) M.cpuMs = m.cpu; publier(); }
    else if (m.type === 'visages') {
      libre = true; if (X.etat !== 'regarde') return;
      M.mode = X.mode = m.mode || M.mode; const t = maintenant(); M.n++;
      if (m.ms) { M.lectures.push(m.ms); M.ages.push(t - m.t); if (M.lectures.length > 120) { M.lectures.shift(); M.ages.shift(); } X.lectureMs = X.lectureMs ? X.lectureMs + (m.ms - X.lectureMs) * 0.1 : m.ms; }
      M.visagesMax = Math.max(M.visagesMax, m.liste.length); X.visages = T.lire(m.liste, m.t);
      if (M.n % 10 === 0) publier();
    }
    if (M.notes.length > 8) M.notes.shift();
  }
  /* le relevé pour le journal d'essai : c'est lui qui dira la vitesse sur l'appareil */
  function mesures() {
    const q = (l, p) => { if (!l.length) return null; const t = l.slice().sort((a, b) => a - b); return Math.round(t[Math.min(t.length - 1, (t.length * p) | 0)] * 10) / 10; }, duree = M.regarde ? ((M.fin || maintenant()) - M.regarde) / 1000 : 0;
    return { etat: X.etat, moteur: M.mode, dansLaPage: M.dansPage, lectureMs: q(M.lectures, 0.5), lecture95Ms: q(M.lectures, 0.95), retardMs: q(M.ages, 0.5), lecturesParSeconde: duree > 1 ? Math.round(M.n / duree * 10) / 10 : null, carteMs: M.gpuMs, processeurMs: M.cpuMs, chargementMs: M.chargeMs, visagesMax: M.visagesMax, image: X.taille.l + '×' + X.taille.h, notes: M.notes.slice(-4) };
  }
  function publier() { W.VOYAGES_VISAGE_MESURES = mesures(); }

  async function monterMoteur(o) {
    if (ouvrier || noyau) return;
    const [moteur, modele] = await Promise.all([differe('visage-moteur'), differe('visage-modele')]);
    const attendre = (envoi) => new Promise((ok, non) => { const g = setTimeout(() => non(new Error('délai')), 45000); reponses = { ok() { clearTimeout(g); ok(); }, non(e) { clearTimeout(g); non(e); } }; envoi(); }).finally(() => { reponses = null; });
    const depart = { type: 'monter', moteur, modele, max: 4, ordre: o.ordre };
    if (!o.dansLaPage && W.Worker) {
      const src = '"use strict";const N=(' + NOYAU.toString() + ')((m)=>postMessage(m));let file=Promise.resolve();onmessage=(e)=>{file=file.then(()=>N.recevoir(e.data));};';
      for (const f of [() => URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), () => 'data:text/javascript;charset=utf-8,' + encodeURIComponent(src)]) {
        try {
          const w = new Worker(f()); ouvrier = w; w.onmessage = (e) => { if (ouvrier === w) recevoir(e.data); };
          await attendre(() => { w.onerror = (e) => { if (reponses) reponses.non(new Error(e.message || 'travailleur')); }; w.postMessage(depart); });
          M.dansPage = false; LU.differe = {}; return;
        } catch (e) { M.notes.push('travailleur : ' + e.message); if (ouvrier) ouvrier.terminate(); ouvrier = null; }
      }
    }
    noyau = NOYAU(recevoir); M.dansPage = true;
    try { await attendre(() => noyau.recevoir(depart)); } catch (e) { noyau = null; throw e; }
    LU.differe = {};
  }

  /* o : { encore (toucher franc sur le bouton), flux (essais : MediaStream), ordre: ['CPU'], dansLaPage } */
  async function demarrer(o) {
    o = o || {}; if (X.etat === 'regarde') return X.etat; if (chargement) return chargement; const moi = ++tour;
    chargement = (async () => {
      try {
        etat('demande'); let f;
        try { f = o.flux || await ouvrirCamera(o.encore); } catch (e) { const non = /NotAllowed|Security|Permission/.test(e && e.name); if (moi === tour) etat(non ? 'refusé' : 'absente', String(e && e.message || e)); return X.etat; }
        const perdu = () => { if (moi === tour) return false; f.getTracks().forEach((q) => q.stop()); return true; };
        if (perdu()) return X.etat;
        flux = f; const v = X.video = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.srcObject = f; try { await v.play(); } catch (e) { /* au prochain toucher */ }
        for (const q of f.getTracks()) q.addEventListener('ended', () => { if (flux === f) { arreter(); etat('absente', 'coupée'); } });
        if (perdu()) return X.etat;
        etat('prepare'); M.debut = maintenant(); clearTimeout(menage);
        await monterMoteur(o); if (perdu()) return X.etat;
        T = suivi(4); X.visages = []; M.n = 0; M.regarde = maintenant(); M.fin = 0; M.lectures = []; M.ages = []; libre = true; derniereImage = -1; etat('regarde');
        clearInterval(minuterie); minuterie = setInterval(pomper, 12);
      } catch (e) { console.warn('[visage]', e); if (moi === tour) { arreter(); etat('panne', String(e && e.message || e)); } }
      return X.etat;
    })();
    try { return await chargement; } finally { chargement = null; }
  }
  /* une image à la fois, jamais deux en attente ; après une lecture longue, on laisse souffler le reste */
  async function pomper() {
    const v = X.video, t = maintenant(); if (!libre || !v || v.readyState < 2 || document.hidden) { if (!libre && t - dernierEnvoi > 8000) libre = true; return; }
    if (v.currentTime === derniereImage || t - dernierEnvoi < Math.max(30, X.lectureMs * (M.dansPage ? 3 : 1.12))) return;
    derniereImage = v.currentTime; dernierEnvoi = t; libre = false;
    const l0 = v.videoWidth, h0 = v.videoHeight, e = Math.min(1, 640 / l0), l = Math.round(l0 * e), h = Math.round(h0 * e); X.taille = { l, h };
    try { const image = await createImageBitmap(v, e < 1 ? { resizeWidth: l, resizeHeight: h, resizeQuality: 'low' } : undefined); if (ouvrier) ouvrier.postMessage({ type: 'image', image, t }, [image]); else if (noyau) noyau.recevoir({ type: 'image', image, t }); else { image.close(); libre = true; } }
    catch (x) { libre = true; }
  }
  /* la caméra s'éteint tout de suite ; le moteur, lourd à monter, reste une minute au cas où */
  function arreter() {
    if (flux && M.regarde && !M.fin) M.fin = maintenant(); tour++; clearInterval(minuterie); minuterie = 0; if (flux) flux.getTracks().forEach((q) => q.stop()); flux = null; if (X.video) X.video.srcObject = null; X.video = null; X.visages = []; T = suivi(4); etat('repos');
    clearTimeout(menage); menage = setTimeout(() => { if (flux || chargement) return; if (ouvrier) ouvrier.terminate(); if (noyau) noyau.recevoir({ type: 'fermer' }); ouvrier = noyau = null; }, 60000);
  }
  if (W.document) { document.addEventListener('visibilitychange', () => { if (document.hidden && flux) arreter(); }); addEventListener('pagehide', () => { if (flux) arreter(); }); }
})();
