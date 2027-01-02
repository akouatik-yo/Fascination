// insomnie : des parties entières sans écran. node essais.mjs [lancers]
import './in-physique.js';
const IN = globalThis.IN;
// les billes qui passeraient au travers d'un mur : on surveille chaque sous-pas
function traversees(n) {
  let g = 99, pb = 0; const a = () => { g = (g * 48271) % 2147483647; return g / 2147483647; }, T = IN.TABLE;
  const coupe = (p, q, m) => { const o = (ax, ay, bx, by, cx, cy) => Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)); return o(p.x, p.y, q.x, q.y, m.ax, m.ay) * o(p.x, p.y, q.x, q.y, m.bx, m.by) < 0 && o(m.ax, m.ay, m.bx, m.by, p.x, p.y) * o(m.ax, m.ay, m.bx, m.by, q.x, q.y) < 0; };
  for (let i = 0; i < n; i++) {
    const P = IN.Partie({ graine: i + 1 }); P.commencer(); P.sauve = 99; const b = P.billes[0]; b.mode = 'libre';
    const f = P.batteurs[i % 2], u = a(); let x, y;
    if (i % 3) { x = f.px - f.k * (0.01 + u * 0.07); y = f.py + 0.03 + a() * 0.09 - u * 0.03; b.vx = (a() - 0.5) * 1.5; b.vy = -a() * 3.4; }     // droit sur un batteur
    else { x = -0.23 + a() * 0.43; y = -0.2 + a() * 0.65; const an = a() * 7; b.vx = Math.cos(an) * 3.4; b.vy = Math.sin(an) * 3.4; }                 // à pleine vitesse, n'importe où
    b.x = x; b.y = y; let cote = null; const dessus = () => { const c = Math.cos(f.a), s = Math.sin(f.a), ux = -f.k * c, uy = s, dx = b.x - f.px, dy = b.y - f.py, k = dx * ux + dy * uy; return k > 0.015 && k < f.L - 0.008 ? Math.sign((ux * dy - uy * dx) * -f.k) : 0; };
    const tape = a() * 0.12; let t = 0, avant = { x: b.x, y: b.y };
    while (t < 1.2 && P.billes[0] === b) {
      if (i % 3) P.batteur(i % 2, t > tape && t < tape + 0.25);
      P.avancer(1 / 960); t += 1 / 960; if (b.mode !== 'libre') break;
      for (const m of T.murs) if (!m.sens && coupe(avant, b, m)) { pb++; t = 9; break; }
      const d = dessus(); if (d) { if (cote && d !== cote && Math.hypot(b.x - avant.x, b.y - avant.y) < 0.01) { pb++; t = 9; } cote = d; } else cote = null;
      avant = { x: b.x, y: b.y };
    }
    pb += P.dehors;
  }
  return pb;
}
console.log(`tirs à pleine vitesse sur les murs et les batteurs : 6000, passages au travers ${traversees(6000)}`);
const N = +process.argv[2] || 1000;
function jouer(graine, adresse) {
  let g = graine * 7919 + 13; const alea = () => { g = (g * 48271) % 2147483647; return g / 2147483647; };
  const P = IN.Partie({ graine, bille: IN.ORDRE_BILLES[graine % 4] }); P.commencer();
  const ev = {}; let lancers = 0, attente = 0.5, tenu = [0, 0], dt = 1 / 60, longueBille = 0, maxBille = 0;
  while (P.etat === 'jeu' && P.t < 600) {
    if (P.billes.some((b) => b.mode === 'lanceur' && b.auto === undefined)) { attente -= dt; if (attente <= 0) { P.lancer(alea()); lancers++; attente = 0.5; } }
    for (let c = 0; c < 2; c++) {
      const f = P.batteurs[c];
      if (tenu[c] > 0) { tenu[c] -= dt; if (tenu[c] <= 0) P.batteur(c, false); continue; }
      for (const b of P.billes) {
        const dx = (b.x - f.px) * -f.k;
        if (b.mode === 'libre' && b.vy < 0.25 && b.y - f.py < 0.075 && b.y - f.py > -0.01 && dx > 0.0 && dx < 0.095 && alea() < adresse) { P.batteur(c, true); tenu[c] = 0.12 + alea() * 0.25; break; }
      }
    }
    P.avancer(dt);
    for (const e of P.ev) { ev[e.t] = (ev[e.t] || 0) + 1; if (e.t === 'dodo') { maxBille = Math.max(maxBille, P.t - longueBille); longueBille = P.t; } }
    P.ev.length = 0;
  }
  return { P, ev, lancers, maxBille };
}
for (const [nom, adresse] of [['maladroit (aucun batteur)', 0], ['enfant', 0.06], ['habile', 0.5]]) {
  let lancers = 0, coinces = 0, dehors = 0, i = 0, inf = 0; const durees = [], scores = [], somme = {}, ou = {};
  const tout = adresse === 0.06;
  while (tout ? lancers < N : i < 150) {
    const r = jouer(++i, adresse); lancers += r.lancers; coinces += r.P.coinces; dehors += r.P.dehors; durees.push(r.P.t); scores.push(r.P.score);
    if (r.P.etat !== 'fini') inf++;
    for (const k in r.ev) somme[k] = (somme[k] || 0) + r.ev[k];
    for (const p of r.P.ou || []) { const k = p.map((v) => v.toFixed(2)).join(','); ou[k] = (ou[k] || 0) + 1; }
  }
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  console.log(`${nom} : ${i} parties, ${lancers} lancers, durée médiane ${med(durees).toFixed(0)} s (max ${Math.max(...durees).toFixed(0)}), score médian ${med(scores)}, coincées ${coinces}, hors table ${dehors}, sans fin ${inf}`);
  console.log('  par partie : ' + Object.entries(somme).filter(([k]) => !['points', 'toc', 'batteur', 'paf', 'tic'].includes(k)).map(([k, v]) => `${k} ${(v / i).toFixed(2)}`).join(', '));
  const pires = Object.entries(ou).sort((a, b) => b[1] - a[1]).slice(0, 6); if (pires.length) console.log('  chatouillées en : ' + pires.map(([k, v]) => `(${k})×${v}`).join(' '));
}
