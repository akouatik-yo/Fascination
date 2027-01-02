/* echecs · les dames des nouks : règles « internationales » sur 8 × 8 (dites brésiliennes) et leur adversaire. Sans écran.
   Pourquoi : le même plateau que les échecs, et les habitudes d'ici (prise en arrière, dame volante, prise majoritaire).
   Case i = f + 8 r ; on joue sur les cases où f + r est pair. +1/+2 : Réveil (monte) ; -1/-2 : Sommeil (descend). */
(function (r) {
  'use strict';
  const EC = r.EC = r.EC || {};
  const DIRS = [[1, 1], [-1, 1], [1, -1], [-1, -1]], dans = (f, g) => f >= 0 && f < 8 && g >= 0 && g < 8;
  const D = EC.dames = {};
  D.depart = () => { const p = new Array(64).fill(0); for (let i = 0; i < 64; i++) { const f = i % 8, g = i >> 3; if ((f + g) % 2) continue; if (g < 3) p[i] = 1; else if (g > 4) p[i] = -1; } return { p, trait: 1, calme: 0 }; };
  function prises(p, dep, i, camp, dame, pris, chemin, sortie) {
    const f = i % 8, g = i >> 3; let suite = false;
    for (const [dx, dy] of DIRS) {
      let x = f + dx, y = g + dy;
      if (dame) while (dans(x, y) && (!p[x + 8 * y] || x + 8 * y === dep)) { x += dx; y += dy; }
      if (!dans(x, y)) continue;
      const v = x + 8 * y; if (!p[v] || v === dep || Math.sign(p[v]) === camp || pris.includes(v)) continue;
      let a = x + dx, b = y + dy;
      while (dans(a, b) && (!p[a + 8 * b] || a + 8 * b === dep)) {
        suite = true; const j = a + 8 * b; pris.push(v); chemin.push(j); prises(p, dep, j, camp, dame, pris, chemin, sortie); chemin.pop(); pris.pop();
        if (!dame) break; a += dx; b += dy;
      }
    }
    if (!suite && pris.length) sortie.push({ de: dep, a: i, chemin: chemin.slice(), pris: pris.slice() });
  }
  /* tous les coups : { de, a, chemin (cases d'arrivée successives), pris } — la prise est obligatoire, la plus grosse l'emporte */
  D.coups = (e) => {
    const p = e.p, camp = e.trait, pr = [];
    for (let i = 0; i < 64; i++) if (p[i] * camp > 0) prises(p, i, i, camp, p[i] * camp === 2, [], [], pr);
    if (pr.length) {
      let max = 0; for (const c of pr) if (c.pris.length > max) max = c.pris.length;
      const vus = new Set();
      return pr.filter((c) => { if (c.pris.length < max) return false; const k = c.de + ':' + c.chemin.join() + ':' + c.pris.join(); if (vus.has(k)) return false; vus.add(k); return true; });
    }
    const L = [];
    for (let i = 0; i < 64; i++) {
      if (p[i] * camp <= 0) continue; const dame = p[i] * camp === 2, f = i % 8, g = i >> 3;
      for (const [dx, dy] of DIRS) {
        if (!dame && dy !== camp) continue; let x = f + dx, y = g + dy;
        while (dans(x, y) && !p[x + 8 * y]) { const j = x + 8 * y; L.push({ de: i, a: j, chemin: [j], pris: [] }); if (!dame) break; x += dx; y += dy; }
      }
    }
    return L;
  };
  D.jouer = (e, c) => {
    const p = e.p.slice(); let v = p[c.de]; const calme = (c.pris.length || Math.abs(v) === 1) ? 0 : e.calme + 1;
    p[c.de] = 0; for (const i of c.pris) p[i] = 0;
    if (Math.abs(v) === 1 && (c.a >> 3) === (e.trait > 0 ? 7 : 0)) v *= 2;
    p[c.a] = v; return { p, trait: -e.trait, calme };
  };
  D.cle = (e) => e.p.join('') + e.trait;
  /* fin : null, 1 ou -1 (vainqueur), 0 (nulle : vingt coups de dames seules, ou trois fois la même position) */
  D.fin = (e, histo) => {
    if (!D.coups(e).length) return -e.trait;
    if (e.calme >= 40) return 0;
    if (histo) { const k = D.cle(e); if (histo.filter((h) => h === k).length >= 3) return 0; }
    return null;
  };
  /* l'adversaire : alpha-bêta, approfondissement tant qu'il reste du temps ; les prises sont suivies jusqu'au calme */
  function note(e) {
    let s = 0;
    for (let i = 0; i < 64; i++) { const v = e.p[i]; if (!v) continue; const c = Math.sign(v), g = i >> 3, f = i % 8, av = c > 0 ? g : 7 - g;
      s += c * (Math.abs(v) === 2 ? 320 : 100 + av * av * .8 + (av === 0 ? 8 : 0) + (f > 1 && f < 6 ? 4 : 0)); }
    return s * e.trait;
  }
  D.choisir = (e, niveau, alea = Math.random) => {
    const L = D.coups(e); if (!L.length) return null; if (L.length === 1) return L[0];
    if (niveau <= 1 && alea() < .4) return L[alea() * L.length | 0];
    const fond = [1, 1, 4, 20][niveau] || 1, limite = Date.now() + [0, 60, 300, 1200][niveau]; let stop = false, n = 0;
    const ab = (s, d, a, b, ply) => {
      if ((++n & 511) === 0 && Date.now() > limite) stop = true;
      const l = D.coups(s); if (!l.length) return -10000 + ply; if (s.calme >= 40) return 0;
      if (d <= 0 && (!l[0].pris.length || d < -8)) return note(s);
      for (const c of l) { const v = -ab(D.jouer(s, c), d - 1, -b, -a, ply + 1); if (stop) return a; if (v > a) { a = v; if (a >= b) break; } }
      return a;
    };
    let meilleur = L[alea() * L.length | 0], ordre = L.slice().sort(() => alea() - .5);
    for (let d = 1; d <= fond; d++) {
      let a = -1e9, m = null;
      for (const c of ordre) { const v = -ab(D.jouer(e, c), d - 1, -1e9, -a + (niveau <= 1 ? 1e-3 : 0), 1) + (niveau <= 1 ? alea() * 40 : 0); if (stop) break; if (v > a) { a = v; m = c; } }
      if (stop) break; meilleur = m; ordre = [m, ...ordre.filter((c) => c !== m)]; if (a > 9000) break;
    }
    return meilleur;
  };
})(typeof self !== 'undefined' ? self : globalThis);
