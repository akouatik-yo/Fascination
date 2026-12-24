/* La Lutherie impossible · essais des capteurs sur des flux fabriqués (audio et images de synthèse), sans appareil.
   node essais-capteurs.mjs */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = { console, setInterval: () => 0, clearInterval() {}, performance };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('./lu-capteurs.js', import.meta.url), 'utf8'), ctx);
const O = ctx.LU.capteurs.outils;

let graine = 7;
const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
const blanc = () => alea() * 2 - 1;
let rates = 0;
const juge = (nom, ok, detail) => { if (!ok) rates++; console.log((ok ? 'ok   ' : 'RATÉ ') + nom + ' : ' + detail); };
const mediane = (t) => t.slice().sort((a, b) => a - b)[t.length >> 1];
const moy = (t) => t.reduce((a, b) => a + b, 0) / Math.max(1, t.length);

/* ── voix et souffle ── */
function passer(signal, fe, fuite = 0) {
  const traiter = O.analyseurVoix(fe), bloc = new Float32Array(4096), pas = Math.round(fe * 0.016), sorties = [];
  for (let p = 0; p + pas <= signal.length; p += pas) {
    bloc.copyWithin(0, pas); bloc.set(signal.subarray(p, p + pas), 4096 - pas);
    sorties.push(traiter(bloc, pas / fe, fuite));
  }
  return sorties;
}
const fabriquer = (fe, duree, f) => { const n = Math.round(fe * duree), s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = f(i / fe, i); return s; };
const piece = () => blanc() * 0.0025;
/* 0,8 s de pièce calme puis le son */
const apres = (f) => (t, i) => (t < 0.8 ? piece() : f(t - 0.8, i) + piece());
const deb = Math.round(0.8 / 0.016);

for (const fe of [48000, 44100]) {
  console.log('— voix chantée à ' + fe + ' Hz —');
  for (const f0 of [82.4, 110, 146.8, 220, 329.6, 440, 659.3, 880]) {
    let ph = 0;
    const s = fabriquer(fe, 2.3, apres((t) => {
      const f = f0 * Math.pow(2, 0.25 * Math.sin(2 * Math.PI * 5.2 * t) / 12); ph += 2 * Math.PI * f / fe;
      let v = 0; for (let h = 1; h <= 12 && h * f < 4000; h++) { const hz = h * f; v += Math.sin(h * ph) * (1 / h) * (1 + 2.5 * Math.exp(-(((hz - 700) / 250) ** 2))); }
      return v * 0.06 * Math.min(1, t * 20);
    }));
    const r = passer(s, fe), utile = r.slice(deb + 8), surs = utile.filter((x) => x.sur);
    const err = surs.map((x) => Math.abs(1200 * Math.log2(x.f / f0)));
    const premier = r.slice(deb).findIndex((x) => x.sur);
    const souffle = Math.max(...utile.map((x) => x.souffle));
    juge('voix ' + f0 + ' Hz', surs.length > utile.length * 0.95 && mediane(err) < 25 && Math.max(...err) < 70 && souffle < 0.08,
      `entendue ${(100 * surs.length / utile.length).toFixed(0)} %, écart médian ${mediane(err).toFixed(1)} cents (pire ${Math.max(...err).toFixed(0)}, vibrato de ±25 compris), réponse en ${premier * 16} ms, faux souffle ${souffle.toFixed(2)}`);
  }
}
console.log('— souffle, bruits, pièce —');
const fe = 48000;
function filtreBruit(coupe, haut) { let a = 0, b = 0, c = 0; const k = 1 - Math.exp(-2 * Math.PI * coupe / fe), kh = haut ? 1 - Math.exp(-2 * Math.PI * haut / fe) : 0;
  return () => { a += (blanc() - a) * k; b += (a - b) * k; if (!haut) return b; c += (b - c) * kh; return b - c; }; }
for (const [nom, gen, gain] of [['souffle sifflant (300 à 5000 Hz)', filtreBruit(5000, 300), 0.35], ['souffle doux', filtreBruit(3000, 200), 0.09], ['vent dans le micro (grondement)', filtreBruit(140, 0), 1.2], ['bruit large', blanc, 0.12]]) {
  const r = passer(fabriquer(fe, 2.3, apres((t) => gen() * gain * Math.min(1, t * 8))), fe), u = r.slice(deb + 15);
  const v = moy(u.map((x) => x.souffle)), faux = u.filter((x) => x.sur).length;
  juge(nom, v > 0.2 && faux <= u.length * 0.03, `souffle moyen ${v.toFixed(2)} (niveau efficace ${moy(u.map((x) => x.rms)).toFixed(3)}), trames prises pour de la voix ${faux}/${u.length}`);
}
{
  const fort = passer(fabriquer(fe, 2, apres((t) => filtreBruit(4000, 300)() * 0.5)), fe), a = filtreBruit(4000, 300), b = filtreBruit(4000, 300);
  const faible = passer(fabriquer(fe, 2, apres(() => a() * 0.07)), fe), plus = passer(fabriquer(fe, 2, apres(() => b() * 0.18)), fe);
  const va = moy(faible.slice(deb + 15).map((x) => x.souffle)), vb = moy(plus.slice(deb + 15).map((x) => x.souffle));
  juge('le souffle plus fort donne plus', vb > va + 0.08, `${va.toFixed(2)} puis ${vb.toFixed(2)}`);
  void fort;
}
{
  const r = passer(fabriquer(fe, 4, () => blanc() * 0.004), fe).slice(20);
  juge('pièce calme', Math.max(...r.map((x) => x.souffle)) === 0 && !r.some((x) => x.sur), `souffle max ${Math.max(...r.map((x) => x.souffle))}`);
}
{
  const s = fabriquer(fe, 3, apres((t) => 0.05 * (Math.sin(2 * Math.PI * 293.7 * t) + Math.sin(2 * Math.PI * 440 * t) + Math.sin(2 * Math.PI * 370 * t))));
  const r = passer(s, fe, 0.5).slice(deb + 10);
  juge('accord joué par l’appareil', moy(r.map((x) => x.souffle)) < 0.05, `faux souffle moyen ${moy(r.map((x) => x.souffle)).toFixed(3)}, pris pour de la voix ${r.filter((x) => x.sur).length}/${r.length} (l’instrument suspend son écoute quand il répond)`);
}

/* ── ombres ── */
console.log('— ombres —');
const L = 80, H = 60;
function feuille(expo, mains = []) {
  const img = new Uint8Array(L * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
    let v = 190 - 0.6 * x - 0.3 * y;
    for (const m of mains) { const d = Math.hypot((x - m.x) / m.rx, (y - m.y) / m.ry); if (d < 1) v *= 1 - m.p * Math.min(1, (1 - d) * 3); }
    img[y * L + x] = Math.max(0, Math.min(255, v * expo + blanc() * 3));
  }
  return img;
}
const regions = [0, 1, 2, 3].map((i) => ({ x: 0.06 + i * 0.23, y: 0.3, l: 0.18, h: 0.4 }));
{
  const l = O.lecteurOmbres();
  for (let i = 0; i < 15; i++) l.image(feuille(1), L, H, regions);
  let pire = 0;
  for (let i = 0; i < 300; i++) { const e = 1 + 0.25 * Math.sin(i / 40) + (i > 150 ? -0.12 : 0) + 0.015 * blanc(); pire = Math.max(pire, ...l.image(feuille(e), L, H, regions)); }
  juge('dérive d’exposition et lumière instable sans main', pire < 0.06, `pire ombre fantôme ${pire.toFixed(3)} (exposition de 0,63 à 1,27)`);
  const main = { x: 0.38 * L, y: 0.5 * H, rx: 9, ry: 17, p: 0.55 };
  let v; for (let i = 0; i < 20; i++) v = l.image(feuille(1.1, [main]), L, H, regions);
  juge('main sur l’ouverture 2', v[1] > 0.55 && v[0] < 0.15 && v[2] < 0.15 && v[3] < 0.05, v.map((q) => q.toFixed(2)).join(' '));
  for (let i = 0; i < 300; i++) v = l.image(feuille(1.1, [main]), L, H, regions);
  juge('main tenue dix secondes : la note tient', v[1] > 0.5, v[1].toFixed(2));
  const legere = { ...main, p: 0.25 }; for (let i = 0; i < 10; i++) v = l.image(feuille(1, [legere]), L, H, regions);
  juge('ombre légère : plus douce', v[1] > 0.1 && v[1] < 0.55, v[1].toFixed(2));
  for (let i = 0; i < 10; i++) v = l.image(feuille(1), L, H, regions);
  juge('main retirée : silence', Math.max(...v) < 0.06, v.map((q) => q.toFixed(2)).join(' '));
  const grosse = { x: 0.5 * L, y: 0.5 * H, rx: 28, ry: 24, p: 0.5 };
  for (let i = 0; i < 20; i++) v = l.image(feuille(1.25, [grosse]), L, H, regions);
  juge('grande main, la caméra remonte l’exposition', v[1] > 0.5 && v[2] > 0.5, v.map((q) => q.toFixed(2)).join(' '));
  for (let i = 0; i < 10; i++) v = l.image(feuille(0.12), L, H, regions);
  juge('pièce éteinte : aucune note coincée', Math.max(...v) === 0, v.join(' '));
}

{
  /* main éclairée devant un plafond sombre : plus claire que le fond, puis retirée */
  const sombre = (m) => { const img = new Uint8Array(L * H); for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { let v = 60 + 0.2 * x; if (m && Math.hypot((x - m.x) / 10, (y - m.y) / 16) < 1) v = 150; img[y * L + x] = Math.max(0, Math.min(255, v + blanc() * 3)); } return img; };
  const l = O.lecteurOmbres(); let v; for (let i = 0; i < 15; i++) l.image(sombre(), L, H, regions);
  for (let i = 0; i < 150; i++) v = l.image(sombre({ x: 0.38 * L, y: 0.5 * H }), L, H, regions);
  juge('main claire sur fond sombre, tenue cinq secondes', v[1] > 0.6 && v[0] < 0.15 && v[3] < 0.1, v.map((q) => q.toFixed(2)).join(' '));
  for (let i = 0; i < 10; i++) v = l.image(sombre(), L, H, regions);
  juge('puis retirée : aucune note coincée', Math.max(...v) < 0.06, v.map((q) => q.toFixed(2)).join(' '));
  for (let i = 0; i < 1500; i++) v = l.image(sombre({ x: 0.38 * L, y: 0.5 * H }), L, H, regions);
  juge('objet oublié cinquante secondes : il devient le décor', v[1] < 0.15, v[1].toFixed(2));
  const cases = []; for (let j = 0; j < 12; j++) for (let i = 0; i < 16; i++) cases.push({ x: i / 16, y: j / 12, l: 1 / 16, h: 1 / 12 });
  const g = O.lecteurOmbres(); for (let i = 0; i < 15; i++) g.image(feuille(1), L, H, cases);
  const t0 = performance.now(); for (let i = 0; i < 100; i++) v = g.image(feuille(1, [{ x: 0.5 * L, y: 0.5 * H, rx: 12, ry: 14, p: 0.55 }]), L, H, cases);
  const cout = (performance.now() - t0) / 100;
  const allumees = v.map((q, k) => [q, k % 16, (k / 16) | 0]).filter((a) => a[0] > 0.4);
  juge('192 cases : la silhouette, rien qu’elle', allumees.length > 6 && allumees.every(([, i, j]) => i >= 5 && i <= 10 && j >= 3 && j <= 8), `${allumees.length} cases, ${cout.toFixed(2)} ms par image (fabrication de l’image comprise)`);
}

/* ── main ── */
console.log('— main devant la caméra —');
{
  const decor = (expo, m) => { const img = new Uint8Array(L * H); for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { let v = 120 + 40 * Math.sin(x / 7) + 25 * Math.cos(y / 5); if (m && Math.hypot((x - m.x) / 11, (y - m.y) / 13) < 1) v = 45; img[y * L + x] = Math.max(0, Math.min(255, v * expo + blanc() * 4)); } return img; };
  const l = O.lecteurMain();
  let r, pire = 0;
  for (let i = 0; i < 120; i++) { r = l.image(decor(1 + 0.15 * Math.sin(i / 20)), L, H, true); if (i > 20) pire = Math.max(pire, r.presence); }
  juge('personne : pas de main', pire < 0.05, `présence fantôme max ${pire.toFixed(3)}`);
  const xs = [];
  for (let i = 0; i <= 60; i++) { r = l.image(decor(1, { x: 14 + i * 0.87, y: 30 }), L, H, true); xs.push([r.x, r.presence]); }
  juge('la main traverse : x suit, en miroir', xs[5][0] > 0.7 && xs[60][0] < 0.3 && xs[60][1] > 0.5, `x ${xs[5][0].toFixed(2)} → ${xs[30][0].toFixed(2)} → ${xs[60][0].toFixed(2)}, présence ${xs[30][1].toFixed(2)}`);
  for (let i = 0; i < 150; i++) r = l.image(decor(1, { x: 40, y: 30 }), L, H, true);
  juge('main immobile cinq secondes : toujours là', r.presence > 0.5, r.presence.toFixed(2));
  for (let i = 0; i < 40; i++) r = l.image(decor(1), L, H, true);
  juge('main partie', r.presence < 0.08, r.presence.toFixed(3));
}

/* ── boussole ── */
console.log('— boussole —');
{
  const d = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  let pire = 0;
  for (const cap of [0, 1, 45, 90, 179, 270, 359]) for (const beta of [0, 20, 45, 70, 89]) {
    const c = O.capDepuis((360 - cap) % 360, beta, 0, 0);
    pire = Math.max(pire, d(c, cap));
  }
  juge('cap juste à plat comme debout', pire < 0.5, `pire écart ${pire.toFixed(2)}°`);
  juge('paysage (écran à 90°)', d(O.capDepuis(0, 0, 0, 90), 90) < 0.5, O.capDepuis(0, 0, 0, 90).toFixed(1) + '°');
  const f = O.filtreCap(); let prec = null, saut = 0, c = 0;
  for (let i = 0; i < 400; i++) { const vrai = 350 + 20 * Math.sin(i / 30) + blanc() * 2.5; c = f((vrai + 360) % 360, 0.02); if (prec != null) saut = Math.max(saut, d(c, prec)); prec = c; }
  juge('passage 359 → 0 sans saut', saut < 3, `plus grand pas entre deux mesures ${saut.toFixed(2)}° (bruit d’entrée ±2,5°)`);
  const g = O.filtreCap(); g(0, 0.02); let n = 0; while (d(g(90, 0.02), 90) > 5 && n < 200) n++;
  juge('quart de tour suivi vite', n * 20 < 300, `${n * 20} ms pour arriver à 5° près`);
}

/* ── coût ── */
{
  const s = fabriquer(48000, 6, (t) => 0.1 * Math.sin(2 * Math.PI * 220 * t) + blanc() * 0.01), t0 = performance.now(), r = passer(s, 48000), t1 = performance.now() - t0;
  const l = O.lecteurOmbres(), m = O.lecteurMain(), img = feuille(1); const t2 = performance.now(); for (let i = 0; i < 300; i++) { l.image(img, L, H, regions); m.image(img, L, H, true); } const t3 = performance.now() - t2;
  console.log(`coût : ${(t1 / r.length).toFixed(2)} ms par analyse de voix (une toutes les 16 ms) ; ${(t3 / 300).toFixed(2)} ms par image (ombres + main)`);
}
console.log(rates ? rates + ' essai(s) raté(s)' : 'tout passe');
process.exit(rates ? 1 : 0);
