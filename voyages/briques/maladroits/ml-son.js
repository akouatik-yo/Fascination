/* Les maladroits — ml-son.js : les bruits de la table (moteur commun ../son/moteur-son.js, tout est fabriqué d'avance).
 *  ML.son() → { allumer(on) → promesse, actif(), contacts(monde.contacts, pan?(c) → -1..1), choc(matiere, sol, force 0..1, pan),
 *               glisser(force 0..1), image() (appelé par la coquille), souffle('effort'|'depit'|'joie', pan, taille), poc(pan), ui(), taire() }
 *  Muet tant que rien n'appelle allumer(true). Chocs d'après la matière de ce qui touche ET de ce qui est touché ;
 *  les « hmf » sont rares, et jamais deux à la fois. Aucune voix, aucun mot. */
(function (g) {
  'use strict';
  const ML = (g.ML = g.ML || {});
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), TAU = Math.PI * 2;

  // un coup : quelques modes qui s'éteignent + un grain de bruit filtré (passe-bas à un pôle, plus ou moins sourd)
  const coup = (duree, modes, grain) => ({
    duree, variantes: 3,
    calcul(T, taux, i, o) {
      const d = T[0], k = 1 + (i - 1) * 0.07 + o.ra(-0.02, 0.02);
      for (const [f, chute, a] of modes) { const w = TAU * f * k / taux, ph = o.ra(0, 1); for (let n = 0; n < d.length; n++) { const t = n / taux; d[n] += a * Math.sin(w * n + ph) * Math.exp(-t / chute) * Math.min(1, t / 0.0008); } }
      if (grain) { const [a, chute, fc, haut] = grain, c = 1 - Math.exp(-TAU * fc / taux), c2 = haut ? 1 - Math.exp(-TAU * haut / taux) : 0; let y = 0, z = 0; for (let n = 0; n < d.length; n++) { const t = n / taux; y += c * (o.alea() * 2 - 1 - y); let v = y; if (c2) { z += c2 * (y - z); v = y - z; } d[n] += a * v * Math.exp(-t / chute) * Math.min(1, t / 0.0006); } }
    },
  });
  // un petit « hmf » : une note nasale très douce, bouche fermée, puis un souffle par le nez
  const hmf = (duree, f0, f1, monte, souffle) => ({
    duree, variantes: 3,
    calcul(T, taux, i, o) {
      const d = T[0], k = 1 + (i - 1) * 0.06; let ph = 0, lp = 0, lp2 = 0, b = 0, b2 = 0;
      for (let n = 0; n < d.length; n++) {
        const t = n / taux, u = t / duree, f = (f0 + (f1 - f0) * Math.pow(u, monte)) * k * (1 + 0.012 * Math.sin(TAU * 6 * t));
        ph += TAU * f / taux;
        const voix = Math.sin(ph) + 0.32 * Math.sin(2 * ph + 0.4) + 0.12 * Math.sin(3 * ph + 1.1) + 0.04 * Math.sin(5 * ph);
        const env = Math.min(1, t / 0.035) * Math.pow(Math.max(0, 1 - u / 0.78), 1.4);
        lp += 0.16 * (voix - lp); lp2 += 0.3 * (lp - lp2);
        const w = o.alea() * 2 - 1; b += 0.22 * (w - b); b2 += 0.04 * (b - b2);
        const air = Math.exp(-Math.pow((u - 0.72) / 0.13, 2)) + 0.25 * Math.exp(-Math.pow(t / 0.03, 2));
        d[n] = 0.5 * lp2 * env + souffle * (b - b2) * air;
      }
    },
  });

  const RECETTES = {
    'ml-pierre': coup(0.16, [[1850, 0.012, 0.35], [2900, 0.007, 0.22], [640, 0.02, 0.18]], [0.8, 0.006, 5200, 900]),
    'ml-bois': coup(0.2, [[420, 0.035, 0.45], [1130, 0.018, 0.22], [2050, 0.008, 0.1]], [0.45, 0.008, 3000, 300]),
    'ml-gomme': coup(0.14, [[170, 0.028, 0.55], [330, 0.014, 0.16]], [0.3, 0.01, 900]),
    'ml-tissu': coup(0.18, [[95, 0.03, 0.25]], [0.9, 0.028, 800, 120]),
    'ml-metal': coup(0.3, [[2350, 0.07, 0.2], [3720, 0.05, 0.14], [5400, 0.03, 0.08]], [0.3, 0.004, 7000, 1500]),
    'ml-nacre': coup(0.18, [[3100, 0.02, 0.3], [4600, 0.012, 0.16]], [0.3, 0.004, 7000, 2000]),
    'ml-papier': coup(0.2, [], [0.75, 0.04, 5200, 1400]),
    'ml-ecaille': coup(0.18, [[760, 0.012, 0.2], [1500, 0.008, 0.14]], [0.6, 0.016, 3600, 700]),
    'ml-sol-bois': coup(0.26, [[148, 0.045, 0.6], [236, 0.03, 0.3], [590, 0.012, 0.1]], [0.25, 0.008, 1400]),
    'ml-sol-tapis': coup(0.2, [[82, 0.035, 0.35]], [0.5, 0.03, 380]),
    'ml-sol-papier': coup(0.22, [[180, 0.02, 0.15]], [0.55, 0.05, 4200, 900]),
    'ml-effort': hmf(0.34, 250, 330, 1.4, 0.55),
    'ml-depit': hmf(0.52, 290, 190, 0.7, 0.9),
    'ml-joie': hmf(0.3, 330, 520, 2, 0.35),
    'ml-pouet': { duree: 0.28, variantes: 3, calcul(T, taux, i, o) { const d = T[0]; let ph = 0; for (let n = 0; n < d.length; n++) { const t = n / taux, u = t / 0.28; ph += TAU * (520 + 260 * Math.sin(Math.PI * Math.min(1, u * 1.6)) + (i - 1) * 30) / taux; d[n] = 0.34 * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.35 * Math.sin(3 * ph)) * Math.min(1, t / 0.012) * Math.max(0, 1 - u * u); } } },
    'ml-cloche': coup(0.7, [[2100, 0.22, 0.22], [2790, 0.18, 0.16], [4480, 0.09, 0.08]], null),
    'ml-clac': coup(0.12, [[3900, 0.014, 0.25], [5600, 0.008, 0.18]], [0.5, 0.004, 8000, 2500]),
    'ml-couvercle': coup(0.3, [[1320, 0.06, 0.26], [1970, 0.04, 0.18]], [0.3, 0.004, 5000, 900]),
    'ml-plop': { duree: 0.16, variantes: 3, calcul(T, taux, i, o) { const d = T[0]; let ph = 0; for (let n = 0; n < d.length; n++) { const t = n / taux; ph += TAU * (140 + 620 * Math.min(1, t / 0.06) + (i - 1) * 20) / taux; d[n] = 0.6 * Math.sin(ph) * Math.min(1, t / 0.004) * Math.exp(-t / 0.04); } } },
    // le soufflet : deux accords un peu faux
    'ml-accord': { duree: 0.6, variantes: 2, calcul(T, taux, i, o) { const d = T[0], notes = i % 2 ? [220, 277, 334] : [196, 247, 301]; let b = 0; for (let n = 0; n < d.length; n++) { const t = n / taux, u = t / 0.6; let v = 0; for (const f of notes) { const w = TAU * f * t; v += Math.sin(w) + 0.45 * Math.sin(2.003 * w) + 0.3 * Math.sin(3.01 * w); } b += 0.2 * (o.alea() * 2 - 1 - b); d[n] = (0.07 * v + 0.12 * b) * Math.min(1, t / 0.08) * Math.pow(1 - u, 0.8); } } },
    'ml-poc': coup(0.16, [[520, 0.022, 0.55], [260, 0.03, 0.35]], [0.7, 0.004, 3200, 400]),
    'ml-tic': coup(0.07, [[1400, 0.008, 0.35]], [0.25, 0.004, 2500]),
    'ml-glisse': { duree: 1.4, variantes: 1, boucle: 0.25, calcul(T, taux, i, o) { const d = T[0]; let a = 0, b = 0, m = 1; for (let n = 0; n < d.length; n++) { const w = o.alea() * 2 - 1; a += 0.3 * (w - a); b += 0.05 * (a - b); if (n % 240 === 0) m = 0.6 + 0.4 * o.alea(); d[n] = (a - b) * m * 0.5; } } },
  };
  const DE = { pierre: 'ml-pierre', bois: 'ml-bois', gomme: 'ml-gomme', tissu: 'ml-tissu', metal: 'ml-metal', nacre: 'ml-nacre', papier: 'ml-papier', brosse: 'ml-tissu', liege: 'ml-gomme', 'pomme-de-pin': 'ml-ecaille' };
  const SOL = { bois: 'ml-sol-bois', tapis: 'ml-sol-tapis', laine: 'ml-sol-tapis', feutre: 'ml-sol-tapis', carton: 'ml-sol-papier' };

  // la voix de certaines trouvailles quand elles touchent quelque chose
  const VOIX = { canard: 'ml-pouet', poire: 'ml-pouet', reveil: 'ml-cloche', theiere: 'ml-couvercle', ciseaux: 'ml-clac', ventouse: 'ml-plop' };
  ML.son = function () {
    let M = null, on = false, nappe = null, fait = null;
    const recent = []; let dernierSouffle = -10, glisseCible = 0, dernierGlisse = 0;
    const t = () => performance.now() / 1000, dites = {}, souffles = new WeakMap();
    const dire = (nom, delai, p) => { const n = t(); if (n - (dites[nom] || 0) < delai) return; dites[nom] = n; jouer(nom, p); };
    const jouer = (nom, p) => { if (!on || !M) return false; return M.jouer(nom, Object.assign({ bus: 'pres', groupe: 0 }, p)); };
    const S = {
      actif: () => on,
      allumer(v) {
        on = !!v;
        if (!g.MOTEUR_SON) return Promise.resolve(false);
        if (on && !M) { M = g.MOTEUR_SON.page({ voix: 18 }); }
        if (!M) return Promise.resolve(false);
        M.allumer(on);
        if (on && !fait) { fait = M.fabriquer(RECETTES).then(() => { nappe = M.boucle('ml-glisse', { gain: 0 }); return true; }); }
        return (fait || Promise.resolve(true)).then(() => on);
      },
      choc(matiere, sol, force, pan) {
        if (!on || !M) return false; const f = borne(force, 0, 1); if (f < 0.02) return false;
        const n = t(); while (recent.length && n - recent[0] > 0.12) recent.shift(); if (recent.length >= 4) return false; recent.push(n);
        const m = (ML.matieres && ML.matieres[matiere] && ML.matieres[matiere].son) || matiere || 'bois', p = borne(pan || 0, -0.85, 0.85);
        jouer(DE[m] || 'ml-bois', { gain: 0.16 + 0.95 * f * f, pan: p, vitesse: 0.94 + Math.random() * 0.12 });
        if (sol) jouer(SOL[sol] || 'ml-sol-bois', { gain: 0.1 + 1.0 * f * f, pan: p, vitesse: 0.92 + Math.random() * 0.14 });
        return true;
      },
      // tous les contacts d'un pas (ou de plusieurs) : seuls les nouveaux appuis sonnent, les plus forts d'abord
      contacts(liste, pan) {
        if (!on || !liste || !liste.length) return;
        let glisse = 0; const neufs = [], vus = new Set();
        // un soufflet en plusieurs pièces : son souffle suit la vitesse à laquelle les flasques s'écartent ou se rapprochent
        for (const c of liste) {
          const A = c.acteur; if (!A || !A.plan || vus.has(A)) continue; vus.add(A);
          const i = A.plan.pieces.findIndex((p) => p.id === 'fAR'), j = A.plan.pieces.findIndex((p) => p.id === 'fAV'); if (i < 0 || j < 0) continue;
          const d = Math.hypot(A.poses[j * 3] - A.poses[i * 3], A.poses[j * 3 + 1] - A.poses[i * 3 + 1]), n = t(), a = souffles.get(A);
          if (!a) { souffles.set(A, { d, n }); continue; }
          if (n - a.n < 0.08) continue;
          const v = (d - a.d) / (n - a.n); a.d = d; a.n = n;
          if (Math.abs(v) > 1.2) dire('ml-accord', 0.55, { gain: borne(Math.abs(v) * 0.022, 0.04, 0.16), vitesse: (v > 0 ? 1.05 : 0.95) + borne(Math.abs(v) * 0.008, 0, 0.1) });
        }
        vus.clear();
        for (const c of liste) {
          const A = c.acteur;
          if (A && A.plan) {
            if (c.neuf) { const pc = typeof c.piece === 'number' ? A.plan.pieces[c.piece] : A.plan.pieces.find((q) => q.id === c.piece), v = pc && VOIX[pc.objet]; if (v) dire(v, v === 'ml-plop' ? 0.25 : 0.7, { gain: 0.4, pan: pan ? pan(c) : 0 }); }
            if (A.souffle && !vus.has(A)) { vus.add(A); for (const id in A.souffle) { const v = Math.abs(A.souffle[id]); if (v > 0.12) dire('ml-accord', 0.55, { gain: borne(0.12 + v * 0.5, 0, 0.6), vitesse: A.souffle[id] > 0 ? 1.06 : 0.97 }); } }
          }
          const masse = (c.acteur && c.acteur.masse) || 0.2, r = c.impulsion / (masse * (ML.gravite || 120) * (ML.pasFixe || 1 / 120));
          if (c.sol && c.glisse > 2) glisse += Math.min(1, (c.glisse - 2) / 22) * Math.min(1, r);
          if (c.neuf && r > 1.6) neufs.push([Math.min(1, Math.log(r / 1.6) / 3.2), c]);
        }
        glisseCible = Math.max(glisseCible, Math.min(1, glisse));
        neufs.sort((a, b) => b[0] - a[0]);
        for (let i = 0; i < Math.min(3, neufs.length); i++) { const [f, c] = neufs[i]; S.choc(c.propre, c.sol ? c.matiere : null, f, pan ? pan(c) : 0); }
      },
      // à appeler à chaque image : le frottement monte et s'éteint sans à-coup
      image() { const n = t(); if (nappe && n - dernierGlisse > 0.05) { dernierGlisse = n; nappe.regler({ gain: on ? 0.3 * glisseCible : 0, vitesse: 0.8 + 0.5 * glisseCible }, 0.08); glisseCible *= 0.55; if (glisseCible < 0.02) glisseCible = 0; } },
      glisser(f) { glisseCible = Math.max(glisseCible, borne(f, 0, 1)); },
      souffle(genre, pan, taille) {
        const n = t(); if (!on || n - dernierSouffle < (genre === 'joie' ? 0.8 : 1.5)) return false; dernierSouffle = n;
        return jouer('ml-' + (genre === 'depit' || genre === 'joie' ? genre : 'effort'), { gain: genre === 'joie' ? 0.55 : 0.46, pan: borne(pan || 0, -0.8, 0.8), vitesse: borne(1.15 - ((taille || 7) - 7) * 0.035, 0.75, 1.45) * (0.96 + Math.random() * 0.08) });
      },
      poc: (pan) => jouer('ml-poc', { gain: 0.75, pan: pan || 0 }),
      ui: () => jouer('ml-tic', { gain: 0.14 }),
      taire() { glisseCible = 0; if (nappe) nappe.regler({ gain: 0 }, 0.05); if (M && M.taire) M.taire(0.05); },
      moteur: () => M,
    };
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
