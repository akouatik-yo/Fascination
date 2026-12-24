/* Badaboum & Fils · les fiches du bureau : de vraies vues du rendu, une par mission jouable → images/vue-<id>.webp.
   Il faut un navigateur : NODE_PATH vers playwright, puis `node vignettes.cjs [id…]` et `node construire.mjs`. */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); p.on('pageerror', (e) => console.log(e.message));
  await p.goto('file://' + path.join(__dirname, 'index.html'));
  const ids = process.argv.slice(2), liste = await p.evaluate(() => BF.missions.filter((m) => !m.bientot && !m.essai).map((m) => m.id));
  for (const id of liste.filter((i) => !ids.length || ids.includes(i))) {
    const u = await p.evaluate(async (id) => {
      const J = BF.jeu, m = BF.missions.find((q) => q.id === id), S = J.structure(m), L = 360, H = 420;
      if (!window.sv) { const c = document.createElement('canvas'); c.width = L; c.height = H; window.cv = c; window.sv = BF.scene(c, { qualite: 1, garder: true }); sv.taille(L, H, 1.5); }
      const s = window.sv; s.coupe(S, [], null, J.decor(m, S)); J.accessoires(s, m, S); s.premierPlan = 0; if (s.ouverture) s.ouverture(0); else s.fermer();
      const bo = S.boite, rond = S.trame && S.trame.rond, haut0 = bo.y1 + 1.5, fov = 30, t = Math.tan(fov * Math.PI / 360);
      /* la bâtisse remplit la fiche ; la cheminée garde sa noix dans le cadre */
      /* les grands ouvrages : on photographie le morceau qui fait envie ([x0, x1, hauteur] ; « ancre » = x d'une accroche) */
      const ou = (q) => { const c = S.accroches.find((z) => z.id === q); return c ? c.x : 0; }, C = { concerto: [ou('grue') - 46, ou('grue') + 14, 62], roue: [ou('moyeu') - 29, ou('moyeu') + 29, 56], rue: [-48, 22, 46], ponton: [ou('pylone-g') - 14, ou('pylone-g') + 48, 50], viaduc: [ou('c3'), bo.x1, 24] }[m.id];
      const haut = C ? C[2] : haut0;
      const x0 = C ? C[0] : bo.x0 - (rond ? 5 : 2), x1 = C ? C[1] : bo.x1 + (m.ouvrir ? 19 : rond ? 5 : 2), l = x1 - x0, az = l > haut * 2 ? .85 : .34, d = Math.max(haut * 1.06, l * Math.cos(az) * 1.04 * H / L) / 2 / t, cx = (x0 + x1) / 2;
      s.libre = { pos: [cx + Math.sin(az) * d, haut * .42, bo.z1 + Math.cos(az) * d], but: [cx, haut * (l > haut * 2 ? .66 : .49), 0], fov }; s.plan('large');
      s.avantRendu = () => { for (const q of s.ville.equipe || []) q.visible = false; };
      await s.imagesPretes(); await s.preparer(); for (let i = 0; i < 14; i++) s.dessiner(.1);
      return window.cv.toDataURL('image/webp', .8);
    }, id);
    fs.writeFileSync(path.join(__dirname, 'images', 'vue-' + id + '.webp'), Buffer.from(u.split(',')[1], 'base64')); console.log('vue-' + id);
  }
  await b.close();
})();
