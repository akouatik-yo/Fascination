/* Les lucioles — la page : chargement, boucle à pas fixe, les trois lieux passés l'un à l'autre en fondu, les doigts,
   la longue pose et le son. */
'use strict';
(async function () {
  const canvas = document.getElementById('scene'), $ = (i) => document.getElementById(i);
  let N;
  try { N = LU.nuit.creer(canvas); } catch (e) { console.error(e.message); $('panne').hidden = false; return; }
  const noms = { vallee: 'vallee.webp', prof: 'vallee-prof.png', haie: 'haie.webp', herbes: 'herbes.webp', ciel: 'ciel.webp', feuille: 'feuille.webp', proche: 'proche.webp', insectes: 'insectes.webp',
    arbre: 'arbre.webp', arbreFond: 'arbre-fond.webp', arbreFondD: 'arbre-fond-d.png', chemin: 'chemin.webp' };
  /* tout se prépare par petites tranches, sans jamais retenir la page ; l'avancement est annoncé à l'écran d'attente */
  if (!window.VOYAGES_PREPARE) window.VOYAGES_PREPARE = { scene: 'lucioles', total: 24, fait: 0 };
  const avance = () => { const p = window.VOYAGES_PREPARE; if (p && p.scene === 'lucioles') p.fait = Math.min(p.total - 1, p.fait + 1); };
  const gl = N.gl, T = {}; let essaim = null, V, ouverture, A, C, pose;
  try {
    N.betes = LU.betes(gl); pose = LU.pose.creer(N);
    const g = { V: null, O: LU.ouverture.creer(N, T), A: LU.lieux.arbre.creer(N, T), C: LU.lieux.chemin.creer(N, T) };
    for (const x of [g.O, g.A, g.C]) { x.next(); await LU.souffle(); }          /* les programmes partent tous à la compilation */
    const decodees = Object.entries(noms).map(([k, f]) => LU.image(f).then((i) => [k, i]));
    await Promise.all([LU.tranches(LU.essaim.creerParTranches(11, LU.lieux.vallee.NB)).then((e) => { essaim = e; avance(); }),
      (async () => { for (const d of decodees) { const [k, i] = await d; T[k] = LU.texture(gl, i); if (i.close) i.close(); avance(); await LU.souffle(); } })()]);
    N.betes.tex = T.insectes; await LU.compiles(gl); avance();
    g.V = LU.lieux.vallee.creer(N, T, essaim);
    V = await LU.tranches(g.V); avance(); ouverture = await LU.tranches(g.O); avance(); A = await LU.tranches(g.A); avance(); C = await LU.tranches(g.C); avance();
  } catch (e) { console.error(e.message); $('panne').hidden = false; window.VOYAGES_PREPARE = null; return; }
  const TITRES = { vallee: 'La vallée et sa haie', arbre: 'L’arbre-phare', chemin: 'Le chemin' };
  const PAS = 1 / 60; let t = 0, ouv = 0, avant = 0, reste = 0;
  const vue = V.scene.vue, m = { js: 0, image: 16.7 };
  let W = 1, H = 1, ech = 1, lieu = 'vallee', enCours = null, photo = null;
  const tenus = new Set();
  const taille = (ratio) => { const r = ratio || Math.min(window.devicePixelRatio || 1, 1.5); W = Math.round(innerWidth * r); H = Math.round(innerHeight * r); N.taille(W, H); };
  addEventListener('resize', () => { if (enCours) arreterPose(); else taille(); }); taille();
  /* la définition du décor : quatre paliers, jugés au temps réel, un juge par lieu lourd ; les points de lumière et les insectes restent toujours en pleine définition */
  const PALIERS = { p62: 0.62, p74: 0.74, p87: 0.87, plein: 1 }, juges = {};
  const juge = (nom) => {
    if (juges[nom] || !window.QUALITE) return juges[nom];
    const cle = 'voyages-lucioles-' + nom; let su = null; try { su = localStorage.getItem(cle + ':qualite:' + QUALITE.signatureAppareil()); } catch (e) { /* stockage fermé */ }
    return (juges[nom] = QUALITE.creer({ niveaux: Object.keys(PALIERS), cle, depart: su ? 'auto' : (navigator.maxTouchPoints || 0) > 0 ? 'p87' : 'plein', cible: 30, prudence: true, echelleMin: 1, intervalle: 1.1, attenteMontee: 12,
      /* on descend au-delà de 39 ms par image, on ne remonte que sous 20 */
      seuils: { med: 0.0205, lent: 0.036, medHaut: 0.0105, lentHaut: 0.0145 } }));
  };
  let force = 0;                                   /* « Mesurer » impose sa définition */
  const definir = () => { const j = lieu === 'chemin' ? null : juge(lieu); N.echelle = force || (enCours && enCours.fin) || !j ? force || 1 : PALIERS[j.niveau]; };
  /* la vue de la vallée : l'image couvre l'écran ; pendant l'ouverture on part de plus près, en bas à gauche, et on recule */
  const cadrer = () => {
    const k = Math.max(W / 1536, H / 1024); let vw = W / k, vh = H / k, ox = (1536 - vw) / 2, oy = (1024 - vh) * 0.58;
    const z = 1 + 0.45 * (1 - LU.lisse(6.0, 13.2, ouv));
    ox += (vw - vw / z) * 0.3; oy += (vh - vh / z) * 0.8; vw /= z; vh /= z;
    vue[0] = ox; vue[1] = oy; vue[2] = vw; vue[3] = vh; ech = vw / innerWidth;
  };
  const pas = () => {
    t += PAS;
    if (lieu === 'vallee') { if (ouv < LU.ouverture.DUREE) ouv += PAS; LU.village.pas(PAS); V.pas(PAS, t); }
    else (lieu === 'arbre' ? A : C).pas(PAS, t);
    LU.sons.pas(PAS);
  };
  const dessiner = () => {
    definir();
    if (lieu === 'vallee') {
      /* tant que la feuille couvre tout, la vallée n'est pas calculée */
      if (ouv < 6.32) { N.noir(); ouverture(ouv, W, H); return; }
      cadrer(); N.ville = N.P = LU.village.ville; N.fondu = LU.lisse(6.3, 10.5, ouv);
      V.preparer(); N.rendre(V.scene, t);
      if (ouv < 9.6) ouverture(ouv, W, H);
    } else (lieu === 'arbre' ? A : C).rendre(t);
  };
  /* une image de la longue pose */
  const imagePose = () => {
    if (lieu === 'vallee' && pose.parBandes) { N.echelle = 1; cadrer(); N.ville = N.P = LU.village.ville; N.fondu = LU.lisse(6.3, 10.5, ouv); V.preparer(); pose.prendreBande(V.scene, t); }
    else { dessiner(); pose.prendre(); }
  };
  const classe = document.body.classList;
  const boutons = () => {
    const debut = lieu === 'vallee' && ouv < 10;
    if (classe.contains('debut') !== debut) classe.toggle('debut', debut);
    const f = !(lieu === 'vallee' && V.ouverte) || !!enCours || !!photo; if ($('fermer').hidden !== f) $('fermer').hidden = f;
  };
  const rendre = () => {
    if (LU.sonde) LU.sonde(1);
    if (enCours) { imagePose(); pose.montrer(); } else dessiner();
    if (LU.sonde) LU.sonde(0);
    boutons();
  };

  /* ────────── passer d'un lieu à l'autre : l'ancienne image reste par-dessus et s'efface ────────── */
  const voile = $('voile'), vx = voile.getContext('2d');
  const passer = () => { if (lieu !== 'vallee' || ouv >= 10) return false; ouv = 10; while (t < 8.2) { t += PAS; V.pas(PAS, t); } classe.remove('debut'); return true; };
  function aller(nom) {
    if (enCours) arreterPose();
    fermerPhoto(); choix.hidden = true;
    if (nom === lieu) return;
    passer();
    dessiner();                               /* la toile n'est lisible que dans la tâche qui l'a peinte */
    voile.width = W; voile.height = H; vx.drawImage(canvas, 0, 0); voile.style.transition = 'none'; voile.style.opacity = '1';
    if (lieu !== 'vallee') (lieu === 'arbre' ? A : C).sortir();
    else { V.fermer(); for (const id of tenus) V.doigt('haut', 0, 0, id, t); }
    tenus.clear();
    lieu = nom; reste = 0;
    if (lieu !== 'vallee') { const L = lieu === 'arbre' ? A : C; L.entrer(); L.pas(PAS, t); } else N.fondu = 1;
    dessiner(); LU.sons.lieu(lieu);
    void voile.offsetWidth; voile.style.transition = 'opacity 1.6s ease-in-out'; voile.style.opacity = '0';
    $('lieu').textContent = TITRES[lieu];
    for (const b of document.querySelectorAll('#lieux button')) b.setAttribute('aria-pressed', b.dataset.lieu === lieu ? 'true' : 'false');
  }

  /* ────────── les doigts ────────── */
  const vers = (e) => [vue[0] + e.clientX * ech, vue[1] + e.clientY * ech];
  const toucher = (type, e) => {
    if (lieu === 'vallee') { const [x, y] = vers(e); V.doigt(type, x, y, e.pointerId, type === 'bouge' ? performance.now() / 1000 : t); }
    else (lieu === 'arbre' ? A : C).doigt(type, e.clientX, e.clientY, e.pointerId);
  };
  canvas.addEventListener('pointerdown', (e) => { choix.hidden = true; if (passer()) return; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* */ } tenus.add(e.pointerId); toucher('bas', e); });
  canvas.addEventListener('pointermove', (e) => { if (tenus.has(e.pointerId)) toucher('bouge', e); });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { if (tenus.delete(e.pointerId)) toucher('haut', e); });

  /* ────────── la longue pose ────────── */
  const choix = $('choix');
  function commencerPose(secondes) {
    choix.hidden = true; passer();
    /* deux fois l'écran si la tablette suit, sinon sa définition courante */
    const max = N.gl.getParameter(N.gl.MAX_TEXTURE_SIZE), dpr = window.devicePixelRatio || 1;
    const fin = m.image < 21 && dpr >= 1.3 && Math.max(innerWidth, innerHeight) * 2 <= Math.min(max, 4096);
    if (fin) taille(2);
    pose.ouvrir(lieu === 'vallee'); enCours = { duree: secondes, fait: 0, fin }; LU.enPose = true; classe.add('pose');
    $('compte').hidden = false; $('compte').textContent = secondes + ' s';
  }
  function arreterPose() { enCours = null; LU.enPose = false; pose.fermer(); classe.remove('pose'); $('compte').hidden = true; taille(); }
  function finirPose() {
    const nom = 'lucioles-' + lieu + '.png', secondes = enCours.duree;
    pose.montrer();
    const moi = photo = { nom, secondes, blob: null, l: W, h: H };
    canvas.toBlob((b) => {
      if (photo !== moi || !b) return;
      moi.blob = b; moi.url = URL.createObjectURL(b); $('tirage').src = moi.url; $('photo').hidden = false;
    }, 'image/png');
    arreterPose();
  }
  function fermerPhoto() { if (photo && photo.url) URL.revokeObjectURL(photo.url); photo = null; $('photo').hidden = true; avant = 0; }
  $('pose').onclick = () => { if (enCours) { arreterPose(); return; } choix.hidden = !choix.hidden; };
  for (const b of choix.querySelectorAll('button[data-s]')) b.onclick = () => commencerPose(+b.dataset.s);
  $('garder').onclick = () => { if (photo && photo.blob && window.SOCLE) window.SOCLE.exporter(photo.blob, photo.nom, 'image/png'); };
  $('refaire').onclick = () => { const s = photo ? photo.secondes : 15; fermerPhoto(); commencerPose(s); };
  $('retour').onclick = fermerPhoto;

  /* ────────── boutons ────────── */
  for (const b of document.querySelectorAll('#lieux button')) b.onclick = () => aller(b.dataset.lieu);
  $('fermer').onclick = () => V.fermer();
  $('son').onclick = () => { const oui = LU.sons.activer(!LU.sons.actif); $('son').setAttribute('aria-pressed', oui ? 'true' : 'false'); $('son').textContent = oui ? 'Son : oui' : 'Son : non'; };
  const plein = $('plein'), racine = document.documentElement;
  if (!racine.requestFullscreen) plein.hidden = true;
  plein.onclick = () => { const p = document.fullscreenElement ? document.exitFullscreen() : racine.requestFullscreen(); if (p && p.catch) p.catch(() => {}); };

  const boucle = (ms) => {
    requestAnimationFrame(boucle);
    if (LU.manuel) return;
    if (photo) { avant = ms; return; }          /* la photo est devant : la nuit attend */
    const d0 = performance.now(), ecart = avant ? ms - avant : 16.7; reste = Math.min(reste + ecart / 1000, 4 * PAS); avant = ms;
    if (!enCours && ecart < 200) m.image += (ecart - m.image) * 0.03;
    if (!enCours && !force && (lieu === 'arbre' || (lieu === 'vallee' && ouv > 9.6)) && juges[lieu]) juges[lieu].mesurer(ecart / 1000);
    let n = 0; while (reste >= PAS) { pas(); reste -= PAS; n++; }
    if (enCours) enCours.fait += n * PAS;
    if (n) rendre();
    m.js += (performance.now() - d0 - m.js) * 0.05;
    if (enCours) { const r = Math.max(0, Math.ceil(enCours.duree - enCours.fait)); if ($('compte').textContent !== r + ' s') $('compte').textContent = r + ' s'; if (enCours.fait >= enCours.duree && pose.images > 0) finirPose(); }
  };
  /* pour les vérifications et « Mesurer » : calculer des images une à une */
  LU.banc = { V, A, C, N, pose, mesures: m, aller, commencerPose, passer, rendre, forcer(q) { force = q || 0; }, get palier() { return N.echelle; }, juges, placer(x) { ouv = x; },
    avance(s) { for (let i = 0; i < Math.round(s / PAS); i++) pas(); },
    /* une pose calculée image par image (ordinateur sans carte graphique) */
    poser(secondes, parImage) { let n = 0; while (enCours && enCours.fait < secondes) { for (let k = 0; k < parImage; k++) { pas(); enCours.fait += PAS; } imagePose(); n++; } pose.montrer(); return n; },
    finirPose, get enPose() { return !!enCours; }, get photo() { return photo; }, get lieu() { return lieu; }, get t() { return t; }, get ouv() { return ouv; }, ech: () => [vue[0], vue[1], ech], fin: () => N.gl.finish() };
  /* chaque lieu est dessiné une fois derrière l'écran d'attente : la carte a tout préparé avant qu'on y entre */
  N.fondu = 1; cadrer(); V.pas(PAS, 0); V.preparer(); N.rendre(V.scene, 0); gl.flush(); await LU.souffle(); A.rendre(0); gl.flush(); await LU.souffle(); C.rendre(0); gl.flush(); await LU.souffle(); N.noir(); ouverture(0, W, H); gl.flush(); await LU.souffle();
  if (window.VOYAGES_PREPARE && window.VOYAGES_PREPARE.scene === 'lucioles') window.VOYAGES_PREPARE.fait = window.VOYAGES_PREPARE.total;
  window.LU_PRET = true;
  requestAnimationFrame(boucle);
})();
