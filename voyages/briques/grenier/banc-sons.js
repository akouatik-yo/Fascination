/* Banc des sons : un vrai réseau (celui d'ouverture, plus trois boucles sur le tapis et le plancher), sans image.
   En direct par les boutons ; hors ligne par BANC.rendre({ trains, duree }) → { gauche, droite, mesures }. */
(function () {
  'use strict';
  const LOCOS = ['pipelette', 'tortillard', 'grosse-berthe', 'eclair', 'bulldog', 'ficelle', 'souriciere', 'mamie', 'baignoire', 'rafale'];
  function monde(n) {
    const GR = window.GR, M = GR.monde(), O = GR.catalogue.ouverture, T = M.supports.table, ids = [];
    for (const c of O.relief) M.faire(Object.assign({ op: 'relief', support: 'table' }, c));
    const boucle = (pts, support) => { const S = M.supports[support]; const r = GR.voies.tracer(M, pts.map((p) => ({ x: S.x + p[0], y: S.y, z: S.z + p[1], support })), { ferme: true }); if (r.ok) ids.push(M.faire({ op: 'voie+', trace: r }).id); else console.warn('refus', support, r.raison); };
    for (const v of O.voies) boucle(v.pts, 'table');
    const ovale = (a, b) => Array.from({ length: 17 }, (_, i) => [a * Math.cos(i / 16 * 2 * Math.PI), b * Math.sin(i / 16 * 2 * Math.PI)]);
    if (n > 4) { boucle(ovale(110, 68), 'tapis'); boucle(ovale(78, 44), 'tapis'); boucle(ovale(46, 22), 'tapis'); }
    for (const o of O.objets) M.faire({ op: 'objet+', objet: { modele: o[0], support: 'table', x: T.x + o[1], y: T.y, z: T.z + o[2], ry: o[3] || 0 } });
    const R = GR.marche(M, { graine: 3 });
    const ordre = n > 4 ? [0, 1, 2, 3, 4, 0, 2, 3, 4, 2] : [0, 1, 0, 1];
    for (let i = 0; i < n; i++) M.faire({ op: 'train+', train: { nom: LOCOS[i], vehicules: [{ modele: LOCOS[i] }].concat(i < 2 ? [{ modele: 'voyageurs' }, { modele: 'voyageurs' }, { modele: 'queue' }] : [{ modele: 'voyageurs' }]), voie: ids[ordre[i] % ids.length], s: 20 + 130 * (i >> 1), sens: 1, consigne: 0.4 + 0.05 * (i % 5), conduite: 'auto' } });
    const V = { camera: { oeil: { x: 45, y: 165, z: 200 }, regard: { x: 4, y: 80, z: 4 }, suivi: null, mode: null } };
    return { M, R, V };
  }

  async function rendre(o) {
    const sr = 44100, pasT = 1 / 30, c = new OfflineAudioContext(2, Math.ceil(o.duree * sr), sr);
    const { M, R, V } = monde(o.trains); await window.GR.crashPret;
    for (let i = 0; i < 90; i++) R.pas(pasT);      // les trains sont déjà lancés
    const S = window.GR.sons(R, M, V, { contexte: c });
    await S.preparer(); S.muet(false);
    const m = S.moteur, compte = {}; const j = m.jouer; m.jouer = (n, p) => { const ok = j(n, p); if (ok) compte[n] = (compte[n] || 0) + 1; return ok; }; let voixMax = 0, coutMs = 0, images = 0, ev = {};
    R.ecouter((e) => { ev[e.genre] = (ev[e.genre] || 0) + 1; });
    for (let k = 1; k * pasT < o.duree - 0.05; k++) c.suspend(k * pasT).then(() => {
      try {
        if (o.scenario) o.scenario(k * pasT, k, { M, R, V, S });
        R.pas(pasT); const a = performance.now(); S.pas(pasT); m._essai.servir(); coutMs += performance.now() - a; images++;
        const q = m.mesures(); voixMax = Math.max(voixMax, q.voix + q.nappes);
      } catch (e) { console.error(e && e.stack || e); }
      c.resume();
    });
    const b = await c.startRendering(), q = m.mesures();
    const trains = Object.values(R.trains).filter((t) => !t.pleine).length;
    return { gauche: b.getChannelData(0), droite: b.getChannelData(1), mesures: { trains, voixEtNappesMax: voixMax, jouees: q.jouees, volees: q.volees, refusees: q.refusees, memoireMo: q.memoireMo, coutParImageMs: +(coutMs / images).toFixed(3), evenements: ev, sons: compte } };
  }
  async function annonce() {
    const c = new OfflineAudioContext(2, 44100 * 9, 44100), { M, R, V } = monde(1), S = window.GR.sons(R, M, V, { contexte: c });
    await S.preparer(); S.muet(false); await S.preparerAnnonce(); const texte = S.annonce();
    for (let k = 1; k < 80; k++) c.suspend(k * 0.1).then(() => { S.moteur._essai.servir(); c.resume(); });
    const b = await c.startRendering(); return { gauche: b.getChannelData(0), droite: b.getChannelData(1), mesures: { texte, jouees: S.moteur.mesures().jouees } };
  }
  window.BANC = { monde, rendre, annonce };

  let direct = null;
  for (const b of document.querySelectorAll('button[data-n]')) b.onclick = async () => {
    if (direct) { direct.stop(); direct = null; }
    await window.GR.crashPret; const { M, R, V } = monde(+b.dataset.n), S = window.GR.sons(R, M, V); S.muet(false);
    let dernier = 0, anim = 0; const image = (t) => { anim = requestAnimationFrame(image); const dt = dernier ? Math.min(0.1, (t - dernier) / 1000) : 1 / 60; dernier = t; R.pas(dt); S.pas(dt); document.getElementById('etat').textContent = b.dataset.n + ' train(s) · ' + S.moteur.voix() + ' voix'; };
    anim = requestAnimationFrame(image); direct = { stop() { cancelAnimationFrame(anim); S.detruire(); } };
    const A = document.getElementById('actions'); A.textContent = '';
    const bouton = (nom, f) => { const x = document.createElement('button'); x.textContent = nom; x.onclick = f; A.appendChild(x); };
    bouton('Sifflet', () => S.sifflet(Object.keys(R.trains)[0]));
    bouton('Monter à bord', () => { V.camera.suivi = V.camera.suivi ? null : Object.keys(R.trains)[0]; V.camera.mode = 'cabine'; });
    bouton('N\'importe quoi', () => { M.faire({ op: 'reglage', champs: { protege: false } }); for (const id in R.trains) R.conduire(id, { manette: 1 }); });
    bouton('L\'annonce', () => S.preparerAnnonce().then(() => S.annonce()));
    S.surAnnonce((a) => { document.getElementById('sous-titre').textContent = a.texte; });
    const f = document.createElement('input'); f.type = 'file'; f.accept = 'audio/*'; f.title = 'Ton indicatif'; f.onchange = () => S.indicatif(f.files[0]).then((ok) => { document.getElementById('sous-titre').textContent = ok ? 'Indicatif gardé sur cet appareil.' : 'Fichier illisible.'; }); A.appendChild(f);
    bouton('Notre indicatif', () => S.indicatif(null));
    bouton('La grue', () => { M.faire({ op: 'reglage', champs: { protege: true } }); R.remettre(); for (const id in R.trains) R.conduire(id, { auto: true }); });
  };
})();
