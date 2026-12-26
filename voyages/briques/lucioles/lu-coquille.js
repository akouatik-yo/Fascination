/* Les lucioles — la page : chargement, boucle à pas fixe, doigts, boutons, ouverture. */
'use strict';
(async function () {
  const canvas = document.getElementById('scene'), $ = (i) => document.getElementById(i);
  let N;
  try { N = LU.nuit.creer(canvas); } catch (e) { console.error(e.message); $('panne').hidden = false; return; }
  const noms = { vallee: 'vallee.webp', prof: 'vallee-prof.png', haie: 'haie.webp', herbes: 'herbes.webp', ciel: 'ciel.webp', feuille: 'feuille.webp', proche: 'proche.webp', luciole: 'luciole.webp' };
  const images = {}; await Promise.all(Object.entries(noms).map(async ([k, f]) => { images[k] = await LU.image(f); }));
  const V = LU.lieux.vallee.creer(N, images), ouverture = LU.ouverture.creer(N, images);
  const PAS = 1 / 60; let t = 0, ouv = 0, avant = 0, reste = 0;
  const vue = V.scene.vue, m = { js: 0, images: 0 };
  let W = 1, H = 1, ech = 1, dpr = 1;
  const taille = () => { dpr = Math.min(window.devicePixelRatio || 1, 1.5); W = Math.round(innerWidth * dpr); H = Math.round(innerHeight * dpr); N.taille(W, H); };
  addEventListener('resize', taille); taille();
  /* la vue : l'image couvre l'écran ; pendant l'ouverture on part de plus près, en bas à gauche, et on recule */
  const cadrer = () => {
    const k = Math.max(W / 1536, H / 1024); let vw = W / k, vh = H / k, ox = (1536 - vw) / 2, oy = (1024 - vh) * 0.58;
    const z = 1 + 0.45 * (1 - LU.lisse(6.0, 13.2, ouv));
    ox += (vw - vw / z) * 0.3; oy += (vh - vh / z) * 0.8; vw /= z; vh /= z;
    vue[0] = ox; vue[1] = oy; vue[2] = vw; vue[3] = vh; ech = vw / innerWidth;
  };
  const pas = () => { t += PAS; if (ouv < LU.ouverture.DUREE) ouv += PAS; LU.village.pas(PAS); V.pas(PAS, t); };
  const rendre = () => {
    cadrer(); N.ville = N.P = LU.village.ville; N.fondu = LU.lisse(6.3, 10.5, ouv);
    V.preparer(); N.rendre(V.scene, t);
    if (ouv < 9.6) ouverture(ouv, W, H);
    $('fermer').hidden = !V.ouverte;
    document.body.classList.toggle('debut', ouv < 10);
  };
  const passer = () => { if (ouv >= 9.5) return false; ouv = 9.6; while (t < 8.2) { t += PAS; V.pas(PAS, t); } return true; };
  const vers = (e) => [vue[0] + e.clientX * ech, vue[1] + e.clientY * ech];
  const tenus = new Set();
  canvas.addEventListener('pointerdown', (e) => { if (passer()) return; canvas.setPointerCapture(e.pointerId); tenus.add(e.pointerId); const [x, y] = vers(e); V.doigt('bas', x, y, e.pointerId, t); });
  canvas.addEventListener('pointermove', (e) => { if (!tenus.has(e.pointerId)) return; const [x, y] = vers(e); V.doigt('bouge', x, y, e.pointerId, performance.now() / 1000); });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { if (!tenus.delete(e.pointerId)) return; const [x, y] = vers(e); V.doigt('haut', x, y, e.pointerId, t); });
  $('fermer').onclick = () => V.fermer();
  const boucle = (ms) => {
    requestAnimationFrame(boucle);
    if (LU.manuel) return;
    const d0 = performance.now(); reste = Math.min(reste + (ms - (avant || ms)) / 1000, 4 * PAS); avant = ms;
    let n = 0; while (reste >= PAS) { pas(); reste -= PAS; n++; }
    rendre(); m.js += (performance.now() - d0 - m.js) * 0.05; m.images++;
  };
  /* pour les vérifications : calculer des images une à une */
  LU.banc = { V, N, mesures: m, avance(s) { for (let i = 0; i < s / PAS; i++) pas(); }, rendre, passer, get t() { return t; }, get ouv() { return ouv; }, ech: () => [vue[0], vue[1], ech], fin: () => N.gl.finish() };
  window.LU_PRET = true;
  requestAnimationFrame(boucle);
})();
