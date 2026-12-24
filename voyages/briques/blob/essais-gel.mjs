/* Voyages — briques/blob · essais de la gélatine dans Node : node essais-gel.mjs [n] */
import fs from "node:fs"; import vm from "node:vm"; import { fileURLToPath } from "node:url"; import path from "node:path";
const ici = path.dirname(fileURLToPath(import.meta.url)); for (const f of ["bl-gel-wasm.js", "bl-gel.js"]) vm.runInThisContext(fs.readFileSync(path.join(ici, f), "utf8"), f);
const SEULS = process.argv[3] ? process.argv[3].split(",") : null, vas = (k) => !SEULS || SEULS.includes(k); /* 2e argument : numéros des essais */
const N = +(process.argv[2] || 4000), BL = globalThis.BL, dit = (...a) => console.log(...a);
const fini = (g) => { for (let i = 0; i < g.n; i++) if (!Number.isFinite(g.x[i] + g.y[i] + g.z[i])) return false; return true; };
const haut = (g) => { const s = Float32Array.from(g.y.subarray(0, g.n)).sort(); return s[(g.n * 0.98) | 0]; };
const moy = (g, t) => { let s = 0; for (let i = 0; i < g.n; i++) s += t[i]; return s / g.n; };
if (vas("1")) { /* 1. repos, coût, tremblement */
  const g = BL.gel({ n: N, volume: 250, graine: 3 }); g.poser(2); const h0 = haut(g); dit("posé", JSON.stringify(g.info()), "e", g.e.toFixed(3), "haut", h0.toFixed(2));
  let t = performance.now(); for (let i = 0; i < 300; i++) g.trame(); t = (performance.now() - t) / 300; dit("coût par trame de 1/60 s :", t.toFixed(2), "ms ; haut après 5 s", haut(g).toFixed(2), fini(g));
  g.secouer(28, 0, 0); const c0 = g.info().centre[0], s = []; for (let i = 0; i < 240; i++) { g.trame(); s.push(moy(g, g.x)); }
  const m = s.slice(180).reduce((a, b) => a + b) / 60, pics = []; for (let i = 1; i < 239; i++) if ((s[i] - s[i - 1]) * (s[i + 1] - s[i]) < 0) pics.push([(i / 60).toFixed(2), ((s[i] - m) * 10).toFixed(2)]);
  dit("tremblement latéral (s, mm) :", pics.slice(0, 16).map((p) => p.join(":")).join(" "));
}
if (vas("2")) { /* 2. enfoncer, relâcher */
  const g = BL.gel({ n: N, volume: 250, graine: 3 }); g.poser(2); const o = [0, 30, 0], d = [0, -1, 0], h0 = haut(g); g.doigt(1, { origine: o, direction: d }); for (let i = 0; i < 40; i++) g.trame(); const pr = Math.max(...[...g.y.subarray(0, g.n)].filter((v, i) => Math.hypot(g.x[i], g.z[i]) < 0.5)); g.doigt(1, null);
  const s = []; for (let i = 0; i < 200; i++) { g.trame(); s.push(Math.max(...[...g.y.subarray(0, g.n)].filter((v, i) => Math.hypot(g.x[i], g.z[i]) < 0.6))); } dit("creux sous le doigt : de", h0.toFixed(2), "à", pr.toFixed(2), "cm ; puis tous les 1/15 s", s.filter((_, i) => i % 4 === 0).slice(0, 30).map((v) => v.toFixed(2)).join(" "));
}
if (vas("3")) { /* 3. étirer jusqu'au fil, casser */
  const g = BL.gel({ n: N, volume: 250, graine: 3 }); g.poser(2); const dir = [0, -0.5, -0.866], R = (X, Y) => ({ origine: [X, Y + 15, 26], direction: dir }); g.doigt(1, R(0, 4)); let vu = [];
  for (let i = 0; i < 200; i++) { const a = Math.min(1, i / 90); g.doigt(1, R(a * 9, 4 + a * 7)); g.trame(); if (i % 12 === 0) { g.etat(); let xm = 0; for (let k = 0; k < g.n; k++) xm = Math.max(xm, g.y[k]); vu.push(i + ":" + g.info().fils + "/" + g.info().morceaux + "/" + xm.toFixed(1)); } } dit("étirement (trame:fils/morceaux)", vu.join(" "), fini(g)); g.doigt(1, null); for (let i = 0; i < 400; i++) g.trame(); dit("après 6,7 s :", JSON.stringify(g.info()));
}
if (vas("4")) { /* 4. couper, refusionner */
  const g = BL.gel({ n: N, volume: 250, graine: 3 }); g.poser(2); g.couper({ point: [0, 0, 0], normale: [1, 0, 0] }); const l = []; for (let i = 0; i < 480; i++) { g.trame(); if (i % 40 === 0) l.push(g.info().gros); } dit("coupe : gros morceaux au fil du temps", l.join(" "));
}
if (vas("5")) { /* 5. avaler, ramper, grimper */
  const g = BL.gel({ n: N, volume: 250, graine: 3, centre: [-8, 0] }); g.objet({ id: "horloge", forme: "horloge", taille: 1.5, x: 0, y: 1, z: 0 }); g.solides([{ type: "boite", x: 4, y: 0.75, z: 0, l: 1.5, h: 1.5, p: 20 }]); g.poser(1.5);
  const nx = 64, nz = 40, ch = new Float32Array(nx * nz), ou = []; for (let i = 0; i < 1500; i++) { if (i % 6 === 0) { const X = Math.min(10, -8 + i / 60 * 1.1); for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const dx = (a + 0.5) / 2 - 16 - X, dz = (b + 0.5) / 2 - 10; ch[a + nx * b] = Math.max(0, 1 - (dx * dx + dz * dz) / 30); } g.cible(ch, nx, nz); } g.trame(); if (i % 100 === 0) { g.etat(); ou.push(g.info().centre[0].toFixed(1) + "/" + g.objets[0].avale.toFixed(2) + "/" + g.objets[0].x.toFixed(1)); } } dit("rampe (centre/avalé/x objet)", ou.join(" "), fini(g), JSON.stringify(g.info()));
}
if (vas("6")) { /* 6. torture : doigts violents, objets, secousses, murs ; la masse doit rester une gelée (liens par grain, vitesse) */
  let rate = 0; const pires = [];
  for (let graine = 1; graine <= 6; graine++) { const g = BL.gel({ n: graine % 2 ? 4000 : 2600, volume: 250, graine }); let q = graine * 7919; const al = () => (q = q * 48271 % 2147483647) / 2147483647;
    g.objet({ forme: "horloge", taille: 1.5, x: 1, y: 1, z: 0 }); g.objet({ forme: "cuillere", taille: 2.4, x: -2, y: 1, z: 2 }); g.solides([{ type: "boite", x: 6, y: 1.2, z: 0, l: 2, h: 2.4, p: 6 }, { type: "cylindre", x: -6, y: 1, z: 1, r: 1.3, h: 2 }]); g.poser(1);
    const nx = 64, nz = 40, ch = new Float32Array(nx * nz); let X = 0, Z = 0, vmax = 0, dx = 0, dy = 0;
    for (let i = 0; i < 1500; i++) { if (i % 50 === 0) { X = al() * 24 - 12; Z = al() * 12 - 6; g.doigt(1, null); dx = al() * 12 - 6; dy = al() * 8 - 2; const c = g.info().centre; g.k = [c[0] + al() * 4 - 2, c[2] + al() * 4 - 2]; if (al() < 0.4) g.secouer(al() * 80 - 40, al() * 60, al() * 80 - 40); for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) ch[a + nx * b] = Math.max(0, 1 - (((a + 0.5) / 2 - 16 - X) ** 2 + ((b + 0.5) / 2 - 10 - Z) ** 2) / 28); g.cible(i % 300 < 200 ? ch : null, nx, nz); }
      const t = Math.min(1, (i % 50) / 12); g.doigt(1, { origine: [g.k[0] + dx * t, 20, g.k[1] + 20 - dy * t], direction: [0, -0.707, -0.707] }); g.trame(); if (i % 10 === 0) { let v = 0; for (let k = 0; k < g.n; k++) v += Math.hypot(g.vx[k], g.vy[k], g.vz[k]); vmax = Math.max(vmax, v / g.n); } }
    g.doigt(1, null); for (let i = 0; i < 200; i++) g.trame(); const f = g.info(); let v = 0; for (let k = 0; k < g.n; k++) v += Math.hypot(g.vx[k], g.vy[k], g.vz[k]) / g.n; const ok = fini(g) && f.liens / g.n > 4.6 && v < 12; if (!ok) rate++; pires.push(`${(f.liens / g.n).toFixed(2)}/${vmax.toFixed(0)}/${v.toFixed(1)}/${f.morceaux}`); }
  dit("torture (liens par grain / vitesse max / vitesse finale / morceaux) :", pires.join("  "), rate ? "ÉCHECS " + rate : "tenu");
}
if (vas("7")) { /* 7. la cadence de l'image ne change pas la matière : 16, 33 et 120 ms donnent la même histoire */
  const fin = [1 / 60, 1 / 30, 0.12].map((d) => { const g = BL.gel({ n: 2000, volume: 250, graine: 3 }); g.poser(0.5); g.secouer(25, 5, 0); for (let t = 0; t < 2.4 - 1e-6; t += d) g.pas(d, 8); while (g.trames < 30 + 144) g.trame(); return [g.trames, g.x[17], g.y[901]]; });
  dit("cadences 16/33/120 ms :", fin.map((f) => f.map((v) => +v.toFixed(4)).join("/")).join("  "), fin.every((f) => f[1] === fin[0][1] && f[2] === fin[0][2]) ? "identiques" : "DIFFÉRENTES");
}
