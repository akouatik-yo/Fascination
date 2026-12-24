/* Le Blob · scène « Les chemins de fer » : parti de Paris, il relie les villes ; l'autorail rouge et crème roule sur ses veines.
 * D'après l'expérience de Tero et ses collègues autour de Tokyo (2010), ici en simulation. */
(function (g) {
  'use strict';
  const BL = g.BL = g.BL || {}, C = BL.carte, P = C.villes[0];
  if (!g.document) return;
  const sv = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
  const ICO = { train: sv('<path d="M4 17V9c0-2 1.500-3 3.500-3h9C18.500 6 20 7 20 9v8H4zM4 12h16M8 8.500v1M16 8.500v1M7 20l1.500-3M17 20l-1.500-3"/>'), descendre: sv('<path d="M5 5l14 14M19 5 5 19"/>'), gare: sv('<path d="M5 20V9l7-5 7 5v11H5zM10 20v-6h4v6"/>'), comparer: sv('<path d="M4 7h16M4 7l3-3M4 7l3 3M20 17H4M20 17l-3-3M20 17l-3 3"/>'), pret: sv('<path d="M5 12l5 5 9-11"/>'), paris: sv('<path d="M12 3v18M8 21h8M9.500 14h5M10.500 8h3M7 21c3-4 4-10 5-18 1 8 2 14 5 18"/>'), vue: sv('<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.500"/>'), vite: sv('<path d="M4 6l7 6-7 6zM13 6l7 6-7 6z"/>') };
  Object.assign(BL.sons || (BL.sons = {}), {
    'bl-sifflet': { duree: 0.9, variantes: 1, calcul(T, taux) { const d = T[0]; for (let n = 0; n < d.length; n++) { const t = n / taux, f = t < 0.4 ? 587 : 440, q = t < 0.4 ? t : t - 0.4; d[n] = 0.22 * (Math.sin(6.2832 * f * t) + 0.35 * Math.sin(6.2832 * f * 2 * t) + 0.15 * Math.sin(6.2832 * f * 1.5 * t)) * Math.min(1, q / 0.03) * Math.exp(-q / 0.5) * Math.min(1, (0.9 - t) / 0.05); } } },
    'bl-roule': { duree: 0.42, variantes: 3, calcul(T, taux, i, o) { const d = T[0]; let a = 0; for (let n = 0; n < d.length; n++) { const t = n / taux; a += 0.12 * (o.alea() * 2 - 1 - a); let s = a * 0.25; for (const t0 of [0.02, 0.11]) if (t > t0) s += (a * 1.6 + 0.2 * Math.sin(6.2832 * 180 * t)) * Math.exp(-(t - t0) / 0.018); d[n] = s * Math.min(1, (0.42 - t) / 0.03); } } },
    'bl-frein': { duree: 1.1, variantes: 2, calcul(T, taux, i, o) { const d = T[0]; let a = 0; for (let n = 0; n < d.length; n++) { const t = n / taux, f = 2400 - 700 * t + i * 130; a += 0.3 * (o.alea() * 2 - 1 - a); d[n] = (0.12 * Math.sin(6.2832 * f * t) * (0.6 + 0.4 * Math.sin(t * 190)) + 0.18 * a) * Math.min(1, t / 0.05) * Math.min(1, (1.1 - t) / 0.4); } } },
    'bl-fanfare': { duree: 2.4, variantes: 1, calcul(T, taux) { const d = T[0], notes = [[0, 392, 0.2], [0.22, 392, 0.2], [0.44, 523, 0.35], [0.82, 494, 0.2], [1.04, 523, 0.2], [1.26, 659, 1.1]]; for (const [t0, f, l] of notes) for (let n = Math.floor(t0 * taux); n < d.length && n < (t0 + l + 0.25) * taux; n++) { const q = n / taux - t0, e = Math.min(1, q / 0.02) * (q > l ? Math.exp(-(q - l) / 0.08) : 1); d[n] += 0.16 * e * (Math.sin(6.2832 * f * q) + 0.45 * Math.sin(6.2832 * 2 * f * q) + 0.22 * Math.sin(6.2832 * 3 * f * q) + 0.1 * Math.sin(6.2832 * 4 * f * q)); } } }
  });
  const ARRIVEE = ['Tout le monde descend. Attention, le quai colle un peu.', 'Terminus. La SNCF n’y est pour rien.', 'À l’heure. Il n’a pourtant pas de montre.', 'Arrivée en gare. Merci d’avoir voyagé sur une seule cellule.'];
  let peinte = null, hauteurs = null;
  const reliefs = () => { const t = Object.assign(document.createElement('canvas'), { width: 384, height: 240 }), x = t.getContext('2d'), im = x.createImageData(384, 240); for (let j = 0; j < 240; j++) for (let i = 0; i < 384; i++) { const X = (i + 0.5) / 12 - 16, Z = (j + 0.5) / 12 - 10, v = C.terre(X, Z) === 1 ? 40 + 215 * Math.sqrt(C.altitude(X, Z) / 4200) : 0, o = (j * 384 + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255; } x.putImageData(im, 0, 0); return t; };

  const S = { id: 'rails', nom: 'Les chemins de fer', court: 'Trains', phrase: 'Vingt-trois villes, un peu d’avoine, aucun ingénieur.', outils: ['main', 'avoine', 'ciseaux', 'sel', 'gomme', 'lampe'],
    ouvrir(H) {
      const T3 = g.THREE, s = { v: null, boutons: [] };
      let ferme = false, gen = 0, w = null, tG = 0, ray = 1.2, pret = false, vite = false, reve = false, compare = false, mode = null, depart = null, voyage = false, suivre = false, train = null, tRoule = 0, tMot = 8, repos = 0, auto = false, maison = false, tArr = -1, servies = 1, primeur = true, tRails = 0, tHaut = 0;
      const dirCam = [1, 0], camP = [0, 0, 0], camV = [0, 0, 0]; let camNeuve = true;
      const hud = document.createElement('div'); hud.className = 'bl-mot la'; hud.style.cssText = 'top:24px;bottom:auto;padding:5px 14px;font-size:13px;max-width:calc(100vw - 440px)'; (H.toile.parentNode || document.body).append(hud); if (H.toile.clientHeight < 480) hud.style.left = '33%'; /* petit écran : Lille reste lisible */
      const gares = () => C.villes.concat(reve ? [C.reve] : []);

      /* ── le volume : train, rails, vrai réseau, collines d'avoine, anneaux ── */
      const groupe = new T3.Group(), modele = BL.autorailModele(T3); modele.visible = false; groupe.add(modele);
      const mats = { rail: new T3.MeshStandardMaterial({ color: 0xb9bec8, metalness: 0.9, roughness: 0.3, side: T3.DoubleSide }), bois: new T3.MeshStandardMaterial({ color: 0x4a2c1a, roughness: 0.8, side: T3.DoubleSide }), reel: new T3.MeshBasicMaterial({ color: 0x35d6e8, transparent: true, opacity: 0.85, side: T3.DoubleSide, depthWrite: false }), anneau: new T3.MeshBasicMaterial({ color: 0xfff0c0, side: T3.DoubleSide }), avoine: new T3.MeshStandardMaterial({ color: 0xd9bb88, roughness: 0.9 }) };
      const rails = new T3.Mesh(new T3.BufferGeometry(), mats.rail), traverses = new T3.Mesh(new T3.BufferGeometry(), mats.bois), reel = new T3.Mesh(new T3.BufferGeometry(), mats.reel); rails.frustumCulled = traverses.frustumCulled = reel.frustumCulled = false; reel.visible = false; groupe.add(rails, traverses, reel);
      const collines = new T3.Group(); collines.visible = false; groupe.add(collines); const bosse = new T3.SphereGeometry(0.3, 24, 12, 0, 6.3, 0, Math.PI / 2);
      for (const c of C.villes.concat([C.reve])) { const m = new T3.Mesh(bosse, mats.avoine); m.position.set(c.x, 0, c.z); m.scale.set(1, 0.38, 0.72); m.rotation.y = c.x * 7; m.userData.id = c.id; collines.add(m); }
      const anneaux = [0, 1].map(() => { const m = new T3.Mesh(new T3.TorusGeometry(0.4, 0.035, 8, 40), mats.anneau); m.rotation.x = Math.PI / 2; m.visible = false; groupe.add(m); return m; });
      /* hauteur du dos de la gelée, sur une petite grille */
      const HX = 96, HZ = 60, dos = new Float32Array(HX * HZ);
      const mesurer = () => { dos.fill(0); const v = s.v, e = v && v.etatGelee && v.etatGelee(); if (!e || v.aspect() === 'vrai' || v.enBascule()) return; const q = e.points; for (let i = 0; i < q.length; i += 4) { const a = (q[i] + 16) / 32 * HX | 0, b = (q[i + 2] + 10) / 20 * HZ | 0, y = q[i + 1] + e.e * 0.8; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const x = a + di, z = b + dj; if (x < 0 || z < 0 || x >= HX || z >= HZ) continue; const k = z * HX + x, u = y * (di || dj ? 0.8 : 1); if (u > dos[k]) dos[k] = u; } } };
      const haut = (x, z) => { const u = Math.max(0, Math.min(HX - 1.001, (x + 16) / 32 * HX - 0.5)), v = Math.max(0, Math.min(HZ - 1.001, (z + 10) / 20 * HZ - 0.5)), i = u | 0, j = v | 0, f = u - i, k = v - j, o = j * HX + i; return Math.max(0.04, (dos[o] * (1 - f) + dos[o + 1] * f) * (1 - k) + (dos[o + HX] * (1 - f) + dos[o + HX + 1] * f) * k); };
      const bandes = (maille, listes) => { const P3 = []; for (const [pts, larg, dy, ecart] of listes) for (const cote of ecart ? [-ecart, ecart] : [0]) for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-4) continue; const px = -(b[1] - a[1]) / L, pz = (b[0] - a[0]) / L, ha = haut(a[0], a[1]) + dy, hb = haut(b[0], b[1]) + dy, q = (p, h, k) => [p[0] + px * (cote + k), h, p[1] + pz * (cote + k)]; const A = q(a, ha, -larg / 2), B = q(a, ha, larg / 2), c = q(b, hb, -larg / 2), D = q(b, hb, larg / 2); P3.push(...A, ...B, ...D, ...A, ...D, ...c); }
        maille.geometry.dispose(); const geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.Float32BufferAttribute(P3, 3)); geo.computeVertexNormals(); maille.geometry = geo; };
      const poserRails = () => { const r = train && voyage ? train.route() : []; if (r.length < 2) { rails.visible = traverses.visible = false; return; } rails.visible = traverses.visible = true; const pts = [[train.x, train.z]].concat(r.slice(1)), tr = [], g1 = suivre ? 0.55 : 0.9; let reste = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-4) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; for (let t = reste; t < L; t += 0.14) { const x = a[0] + ux * t, z = a[1] + uz * t; tr.push([[[x - uz * 0.15 * g1, z + ux * 0.15 * g1], [x + uz * 0.15 * g1, z - ux * 0.15 * g1]], 0.045 * g1, 0.012, 0]); reste = t + 0.14 - L; } if (reste < 0) reste = 0; }
        bandes(rails, [[pts, 0.022 * g1, 0.02 + 0.02 * g1, 0.105 * g1]]); bandes(traverses, tr); };
      const poserReel = () => { const V = new Map(gares().map((c) => [c.id, c])), l = []; for (const [a, b] of C.reseau) { const p = V.get(a), q = V.get(b); if (!p || !q) continue; const n = Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) / 0.4), pts = []; for (let i = 0; i <= n; i++) pts.push([p.x + (q.x - p.x) * i / n, p.z + (q.z - p.z) * i / n]); l.push([pts, 0.07, 0.09, 0]); } bandes(reel, l); };

      /* ── l'autorail ── */
      const nouveauTrain = () => { train = BL.autorail({ vmax: 1.0 }); train.surEvenement = evt; };
      const dire = (t, sec) => { H.message(t, sec); tMot = 6; };
      const nomDe = (c) => (c.id === 'Périgord' ? 'gare Périgord' : c.nom);
      const evt = (e) => {
        if (e.type === 'coupee') { H.son('frein', { gain: 0.6 }); dire('Le train ne peut continuer : la voie a mangé.'); }
        else if (e.type === 'attente') dire('Arrêt en pleine voie. On attend que le blob répare. Il prend son temps.');
        else if (e.type === 'detour') dire('Détour par une autre veine. Le contrôleur fait comme si c’était prévu.');
        else if (e.type === 'rebrousse') dire('Marche arrière : le blob a déplacé la voie pendant qu’on roulait dessus.');
        else if (e.type === 'repart' && e.avant === 'attente') { H.son('sifflet', { gain: 0.4 }); dire('La veine est revenue. En voiture !'); }
        else if (e.type === 'arrive') { tArr = 0; const c = train.but; if (c.id === 'Périgord') { H.son('fanfare', { gain: 0.8 }); dire(primeur ? 'Périgord. Te voilà rentré. Prends ton temps, la soupe est chaude.' : 'Gare Périgord. On est bien, ici.', 11); primeur = false; } else { H.son('sifflet', { gain: 0.45 }); dire(nomDe(c) + '. ' + ARRIVEE[Math.random() * ARRIVEE.length | 0]); } }
      };
      const partir = (a, b) => {
        if (!w) return false; if (!train) nouveauTrain(); train.voies(w);
        if (w.proche(a.x, a.z, 0.75) < 0) { dire(nomDe(a) + ' n’est pas desservie. Le blob n’est pas encore passé.'); return false; }
        train.poser(a.x, a.z); const ok = train.aller({ x: b.x, z: b.z, id: b.id, nom: b.nom }); voyage = true; modele.visible = true; tArr = -1; camNeuve = true;
        anneaux[0].position.set(a.x, 0.3, a.z); anneaux[1].position.set(b.x, 0.3, b.z); anneaux[0].visible = anneaux[1].visible = true;
        if (ok) { H.son('sifflet', { gain: 0.5 }); dire(nomDe(a) + ' → ' + nomDe(b) + '. En voiture !'); } else dire('Pas encore de voie entre ' + nomDe(a) + ' et ' + nomDe(b) + '. Le train patiente.'); H.actualiser(); return true; };
      const descendre = () => { voyage = false; suivre = false; mode = null; modele.visible = false; rails.visible = traverses.visible = false; anneaux[0].visible = anneaux[1].visible = false; collines.visible = false; train = null; if (s.v) { s.v.camera.libre = null; s.v.retour(1.2); } H.actualiser(); };

      /* ── le relevé des veines (deux fois par seconde) ── */
      /* le réseau utile : les chemins que prendraient les trains entre quelques grandes gares et toutes les autres */
      const CENTRES = ['Paris', 'Bordeaux', 'Lyon', 'Brest', 'Marseille', 'Strasbourg', 'Toulouse', 'Lille', 'Nantes', 'Nice'];
      const utiles = () => { const vus = new Set(), l = [], som = gares().map((c) => w.proche(c.x, c.z, 0.75));
        gares().forEach((c, i) => { if (som[i] < 0 || !CENTRES.includes(c.id)) return; const r = w.depuis(som[i]); for (const j of som) { if (j < 0 || !isFinite(r.cout[j])) continue; for (let s = j; r.avant[s] >= 0; s = r.avant[s]) { const q = r.avant[s], k = s < q ? s * 65536 + q : q * 65536 + s; if (vus.has(k)) break; vus.add(k); l.push([w.s[s][0], w.s[s][1], w.s[q][0], w.s[q][1]]); } } }); return l; };
      let tU = 0, semee = false;
      const releve = () => { const v = s.v, mien = gen; v.corps.graphe().then((gr) => { if (ferme || mien !== gen) return; w = BL.voies(gr); if (train) train.voies(w);
        if ((pret || servies >= gares().length - 3) && ++tU % 3 === 1) v.lignesGelee = utiles();
        const i = w.proche(P.x, P.z, 0.75), r = i >= 0 ? w.depuis(i) : null; servies = gares().filter((c) => { const j = w.proche(c.x, c.z, 0.75); return r && j >= 0 && isFinite(r.cout[j]); }).length;
        if (reve && !maison) { const j = w.proche(C.reve.x, C.reve.z, 0.75); if (r && j >= 0 && isFinite(r.cout[j])) { maison = true; H.son('sifflet', { gain: 0.4 }); dire('La voie est arrivée en gare Périgord. Quand tu veux.', 7); } }
        if (!pret && servies >= gares().length - 1 && (v.corps.image.t > 90)) { pret = true; H.son('fanfare', { gain: 0.3 }); dire('Le réseau est là. Prends l’autorail, ou coupe une ligne pour voir.', 7); H.actualiser(); } }); };

      /* ── comparer ── */
      const comparer = () => { compare = !compare; reel.visible = compare; H.actualiser(); if (!compare) { H.panneau(null); return; } poserReel(); if (!w) return;
        const vl = gares().filter((c) => w.proche(c.x, c.z, 0.75) >= 0), b = BL.mesures(w, vl, C.km), r = BL.mesures(BL.reseauReel(C, vl), vl, C.km), absentes = gares().filter((c) => !vl.includes(c)).map((c) => c.nom);
        const km = (x) => (Math.round(x / 50) * 50).toLocaleString('fr-FR') + ' km', pc = (x) => Math.round(x * 100) + ' %', dt = (x) => '+ ' + Math.max(0, Math.round((x - 1) * 100)) + ' %';
        const d = document.createElement('div'); d.innerHTML = `<h2>Le blob contre les ingénieurs</h2>
<table style="border-collapse:collapse;width:100%;margin:0 0 10px;text-align:left"><tr><th></th><th style="color:#ffd54a;padding:2px 10px">Le blob</th><th style="color:#35d6e8;padding:2px 10px">Le vrai réseau</th></tr>
<tr><td>Longueur des lignes</td><td style="padding:2px 10px">${km(b.longueur)}</td><td style="padding:2px 10px">${km(r.longueur)}</td></tr>
<tr><td>Détour moyen sur le vol d’oiseau</td><td style="padding:2px 10px">${dt(b.detour)}</td><td style="padding:2px 10px">${dt(r.detour)}</td></tr>
<tr><td>Trajets qui survivent à une ligne coupée</td><td style="padding:2px 10px">${pc(b.tenue)}</td><td style="padding:2px 10px">${pc(r.tenue)}</td></tr></table>
<p>${absentes.length ? 'Pas encore desservies : ' + absentes.join(', ') + '.' : 'Toutes les villes sont desservies.'}</p>
<p>Au départ, on l’a étalé depuis Paris sur toute la carte (dans l’expérience de Tokyo, il s’était étalé tout seul) ; ensuite, il se débrouille.</p>
<p style="opacity:.75;font-size:13px">Limites : le vrai réseau est tracé à la main, en traits droits (grandes lignes, état 2026), et le blob ne paie ni tunnel ni expropriation. Compare les formes plus que les kilomètres. Côtes et fleuves : Natural Earth ; relief : Terrain Tiles.</p>`; H.panneau(d); };

      /* ── doigts : choisir deux gares ── */
      const proche = (x, z, r) => { let b = null, m = r; for (const c of gares()) { const d = Math.hypot(c.x - x, c.z - z); if (d < m) { m = d; b = c; } } return b; };
      const doigt = (e) => { if (e.type !== 'debut' || !mode) return false; const c = proche(e.x, e.z, 0.9); if (!c) return false; if (mode === 'depart') { depart = c; mode = 'arrivee'; anneaux[0].position.set(c.x, 0.3, c.z); anneaux[0].visible = true; H.son('clic', { gain: 0.5 }); dire('Départ : ' + nomDe(c) + '. Et tu vas où ?'); } else if (c !== depart) { mode = null; auto = false; if (partir(depart, c)) suivre = true; else anneaux[0].visible = false; H.actualiser(); } return true; };

      /* ── naissance ── */
      const lancer = (photo) => {
        if (ferme) return; if (s.v) { s.v.liberer(); s.v = null; } gen++; w = null; semee = false; tU = 0; train = null; voyage = suivre = false; pret = !!photo; ray = photo ? 30 : 1.2; reve = !!(photo && photo.flocons.some((f) => f.id === 'Périgord')); modele.visible = rails.visible = traverses.visible = collines.visible = false; anneaux[0].visible = anneaux[1].visible = false; repos = 0; maison = false;
        const M = C.monde(); if (photo) M.flocons = [];
        const v = s.v = H.vivarium({ nom: 'rails', graine: 4, reglages: C.reglages, monde: M, fragments: photo ? [] : [{ x: P.x, z: P.z, r: 1.2, e: 1.1 }], photo: photo || undefined, volume: 34, planche: { image: peinte, hauteurs, relief: 3 }, elevation: 1.18, marge: [1.0, 0.98] });
        v.vrai.sansMurs = true; v.surcouche(groupe); v.surDoigt(doigt);   // la mer n'est pas un mur d'ardoise
        const geste = v.geste; v.geste = (nom, pts, q) => {
          if (nom === 'ciseaux') { const a = pts[0], b = pts[pts.length - 1]; gen++; if (w) w.couper(a[0], a[1], b[0], b[1]); if (train) train.couper(a[0], a[1], b[0], b[1]); H.son('clac'); tG = 0.2; }
          if (nom === 'gomme') { const c = proche(pts[0][0], pts[0][1], 0.45); if (c && c !== P) { v.corps.geste('retirer', c.id); dire(nomDe(c) + ' : plus d’avoine. La ligne va fermer. Ça ne te rappelle rien ?'); } }
          if (nom === 'avoine') { const c = proche(pts[0][0], pts[0][1], 0.6); if (c) { if (c === C.reve) { reve = true; maison = false; } return geste(nom, [[c.x, c.z]], { r: 0.32, options: { id: c.id, eternel: true } }); } }
          return geste(nom, pts, q); };
        v.surGeste = (o, p) => { if (o === 'main') H.son('bloup', { pan: p.x / 18, gain: 0.5 }); else if (o === 'sel') H.son('sel', { gain: 0.3 }); };
        H.actualiser(); H.outil(H.outil()); };

      const bouton = (nom, icone, f, plus) => Object.assign({ nom, icone, f }, plus);
      s.boutons = [
        bouton('Prendre l’autorail', ICO.train, () => { if (voyage) descendre(); mode = 'depart'; auto = false; s.v.camera.libre = null; s.v.retour(0.8); dire('Touche la gare de départ.', 6); H.actualiser(); }, { si: () => !!s.v, oui: () => !!mode }),
        bouton('Suivre le train, ou le voir de haut', ICO.vue, () => { suivre = !suivre; camNeuve = true; if (!suivre) { s.v.camera.libre = null; s.v.retour(1); } H.actualiser(); }, { si: () => voyage, oui: () => suivre }),
        bouton('Descendre du train', ICO.descendre, descendre, { si: () => voyage }),
        bouton('Poser la gare Périgord', ICO.gare, () => { reve = true; s.v.geste('avoine', [[C.reve.x, C.reve.z]]); H.son('avoine'); dire('Un flocon pour la maison. Il n’y a plus qu’à attendre qu’il le trouve.', 6); H.actualiser(); }, { si: () => !!s.v && !reve }),
        bouton('Comparer au vrai réseau', ICO.comparer, comparer, { si: () => !!s.v, oui: () => compare }),
        bouton('Réseau déjà prêt', ICO.pret, () => { const b = g.BL_PHOTOS && g.BL_PHOTOS.rails; if (b && typeof DecompressionStream !== 'undefined') { dire('On saute les épisodes.'); BL.lirePhoto(b).then(lancer, () => { vite = true; dire('La photo est illisible : on accélère à la place.'); }); } else { vite = true; dire('On accélère.'); } }, { si: () => !!s.v && !pret }),
        bouton('Avance rapide', ICO.vite, () => { vite = !vite; H.actualiser(); }, { si: () => !!s.v && !pret, oui: () => vite }),
        bouton('Repartir de Paris', ICO.paris, () => { compare = false; reel.visible = false; lancer(null); dire('On efface tout. Retour à Paris, un flocon à la main.'); }, { si: () => !!s.v && pret })
      ];

      /* les noms des villes, par-dessus la gelée et à taille fixe à l'écran : toujours lisibles (en suivant le train, ce sont des panneaux de gare) */
      const noms = document.createElement('div'); noms.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden'; H.toile.after(noms);
      const halo = [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5], [-1, -1], [1, 1], [-1, 1], [1, -1]].map(([a, b]) => a + 'px ' + b + 'px 0 #111512').join(',') + ',0 2px 5px #000';
      const etiquettes = C.villes.concat([C.reve]).map((c) => { const e = document.createElement('span'); e.textContent = c.nom; e.style.cssText = 'position:absolute;left:0;top:0;white-space:nowrap;font:700 16px/1 "Trebuchet MS",system-ui,sans-serif;color:' + (c === C.reve ? '#ffd29a' : '#fff') + ';text-shadow:' + halo; noms.append(e); return { c, e, gauche: ['Brest', 'Rennes', 'Nantes', 'La Rochelle', 'Bordeaux', 'Bayonne', 'Caen', 'Limoges', 'Périgord', 'Toulouse'].includes(c.id) }; });
      let taille = 0;
      const nommer = () => { const v = s.v, W = H.toile.clientWidth, Ht = H.toile.clientHeight, t = Math.max(13, Math.min(19, Math.round(Ht * 0.022))); noms.style.visibility = voyage && suivre ? 'hidden' : 'visible'; if (voyage && suivre) return;
        for (const q of etiquettes) { const c = q.c, a = v.ecran(c.x + (q.gauche ? -0.4 : 0.4), c.z + (c.id === 'Brest' ? -0.4 : 0), 0.3), vu = a[0] > 0 && a[0] < W && a[1] > 0 && a[1] < Ht;
          if (t !== taille) q.e.style.fontSize = t + 'px'; q.e.style.visibility = vu ? 'inherit' : 'hidden'; if (vu) q.e.style.transform = `translate(${a[0].toFixed(1)}px,${a[1].toFixed(1)}px) translate(${q.gauche ? '-100%' : '0'},-50%)`; } taille = t; };

      /* ── le décor du ras du sol : un ciel, des montagnes entre les veines, les panneaux des gares ── */
      const ras = new T3.Group(); ras.visible = false; groupe.add(ras);
      { const geo = new T3.SphereGeometry(110, 32, 20, 0, 6.2832, 0, Math.PI / 2), q = geo.attributes.position, col = [], bas = new T3.Color(0.95, 0.52, 0.24), mi = new T3.Color(0.28, 0.33, 0.52), ht = new T3.Color(0.025, 0.05, 0.14), c = new T3.Color();
        for (let i = 0; i < q.count; i++) { const u = q.getY(i) / 110; if (u < 0.12) c.copy(bas).lerp(mi, u / 0.12); else c.copy(mi).lerp(ht, Math.min(1, (u - 0.12) / 0.35)); col.push(c.r, c.g, c.b); }
        geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); ras.add(new T3.Mesh(geo, new T3.MeshBasicMaterial({ vertexColors: true, side: T3.BackSide, fog: false }))); }
      const MX = 240, MZ = 150, mont = { alt: null, mesh: null, t: 0, tex: null };
      const montagnes = () => {
        if (!w) return; if (!mont.mesh) { const geo = new T3.PlaneGeometry(32, 20, MX - 1, MZ - 1); geo.rotateX(-Math.PI / 2); const q = geo.attributes.position; mont.alt = new Float32Array(MX * MZ);
            for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); mont.alt[i] = C.terre(x, z) ? Math.max(0, Math.min(1.35, (C.altitude(x, z) - 250) / 1700)) * (C.terre(x, z) === 1 ? 1 : 0.8) : 0; }
            mont.tex = new T3.CanvasTexture(peinte); mont.tex.colorSpace = T3.SRGBColorSpace; mont.tex.anisotropy = 8; mont.mesh = new T3.Mesh(geo, new T3.MeshStandardMaterial({ map: mont.tex, color: 0xb0b0b0, roughness: 1, envMapIntensity: 0.3 })); mont.mesh.frustumCulled = false; mont.mesh.receiveShadow = true; ras.add(mont.mesh); }
        const loin = new Float32Array(MX * MZ).fill(1.3), R = 10;
        for (let n = 0; n < w.s.length; n++) { if (!w.a[n].size) continue; const x = w.s[n][0], z = w.s[n][1], ci = Math.round((x + 16) / 32 * (MX - 1)), cj = Math.round((z + 10) / 20 * (MZ - 1)); for (let j = Math.max(0, cj - R); j <= Math.min(MZ - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(MX - 1, ci + R); i++) { const d = Math.hypot(i / (MX - 1) * 32 - 16 - x, j / (MZ - 1) * 20 - 10 - z), k = j * MX + i; if (d < loin[k]) loin[k] = d; } }
        const q = mont.mesh.geometry.attributes.position, Y = new Float32Array(MX * MZ), idx = [];
        for (let k = 0; k < MX * MZ; k++) { const u = Math.max(0, Math.min(1, (loin[k] - 0.3) / 0.9)), bosse = 1 + 0.25 * Math.sin(q.getX(k) * 9.1 + q.getZ(k) * 4.3) * Math.sin(q.getZ(k) * 11.7 - q.getX(k) * 3.1); Y[k] = mont.alt[k] * u * u * (3 - 2 * u) * bosse; q.setY(k, Y[k] - 0.09); }   // le pied passe sous le plateau : la montagne en sort sans marche
        for (let j = 0; j < MZ - 1; j++) for (let i = 0; i < MX - 1; i++) { const a = j * MX + i, b = a + 1, c = a + MX, d = c + 1; if (Math.max(Y[a], Y[b], Y[c], Y[d]) > 0.09) idx.push(a, c, b, b, c, d); }
        mont.mesh.geometry.setIndex(idx); q.needsUpdate = true; mont.mesh.geometry.computeVertexNormals(); };
      const panneau = (nom, coul) => { const t = Object.assign(document.createElement('canvas'), { width: 512, height: 128 }), x = t.getContext('2d'); x.fillStyle = coul; x.beginPath(); x.roundRect(4, 4, 504, 120, 22); x.fill(); x.lineWidth = 8; x.strokeStyle = '#fbeab4'; x.stroke(); x.fillStyle = '#fff8e4'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 66px Georgia, serif'; x.fillText(nom.toUpperCase(), 256, 68, 470); const tx = new T3.CanvasTexture(t); tx.colorSpace = T3.SRGBColorSpace; tx.anisotropy = 4; return tx; };
      const poteau = new T3.CylinderGeometry(0.012, 0.012, 0.4, 8), panneaux = C.villes.concat([C.reve]).map((c) => { const g2 = new T3.Group(), sp = new T3.Sprite(new T3.SpriteMaterial({ map: panneau(c.nom, c === C.reve ? '#a8361c' : '#1d3f78'), toneMapped: false })); sp.scale.set(0.64, 0.16, 1); sp.position.y = 0.46; const pt = new T3.Mesh(poteau, mats.bois); pt.position.y = 0.2; g2.add(sp, pt); g2.position.set(c.x, 0, c.z); g2.userData.id = c.id; ras.add(g2); return g2; });
      const decor = (dt) => { const la = voyage && suivre; if (la && !ras.visible) mont.t = 0; ras.visible = la; if (!la) return; mont.t -= dt; if (mont.t <= 0) { mont.t = 4; montagnes(); } for (const g2 of panneaux) g2.visible = (g2.userData.id !== 'Périgord' || reve) && Math.hypot(g2.position.x - camP[0], g2.position.z - camP[2]) > 1.3; };

      const prendre = () => { const t = Object.assign(document.createElement('canvas'), { width: 2048, height: 1280 }); t.sansNoms = true; return C.peindreParTranches(t).then(() => { peinte = t; hauteurs = reliefs(); }); };
      (peinte ? Promise.resolve() : prendre()).then(() => { if (!ferme) { lancer(null); dire('Paris reçoit la bête. Les autres villes, un flocon chacune.', 6); } });

      /* la caméra suit de près : derrière et au-dessus, sans suivre chaque zigzag */
      const cadrer = (dt, x, y, z, dx, dz) => { const n = Math.hypot(dx, dz); if (n > 1e-5) { const k = camNeuve ? 1 : 1 - Math.exp(-dt / 1.6); dirCam[0] += (dx / n - dirCam[0]) * k; dirCam[1] += (dz / n - dirCam[1]) * k; } const m = Math.hypot(dirCam[0], dirCam[1]) || 1, ux = dirCam[0] / m, uz = dirCam[1] / m, gel = s.v.aspect() !== 'vrai', arr = gel ? 3.2 : 1.55, haut_ = gel ? 3.3 : 0.78, av = gel ? 0.7 : 1.5, p = [x - ux * arr + uz * 0.3, y + haut_, z - uz * arr - ux * 0.3], v = [x + ux * av, y + 0.05, z + uz * av], k = 1 - Math.exp(-dt / (camNeuve ? 0.6 : 0.35));
        if (camNeuve) { const K = s.v.camera, c = Math.cos(K.el), d = K.largeur / (2 * Math.tan(Math.PI / 12) * (H.toile.clientWidth / H.toile.clientHeight)); camP[0] = K.x + Math.sin(K.az) * c * d; camP[1] = Math.sin(K.el) * d; camP[2] = K.z + Math.cos(K.az) * c * d; camV[0] = K.x; camV[1] = 0; camV[2] = K.z; camNeuve = false; }
        for (let i = 0; i < 3; i++) { camP[i] += (p[i] - camP[i]) * k; camV[i] += (v[i] - camV[i]) * k; } s.v.camera.libre = { position: camP.slice(), visee: camV.slice(), champ: gel ? 42 : 50, largeur: gel ? undefined : 16 }; };
      let ax = 0, az = 0;
      s.pas = (dt) => {
        const v = s.v; if (!v) { hud.textContent = 'La carte se peint…'; return; } v.pas(dt); const im = v.corps.image; if (!im) return; tMot -= dt; BL.geleeEnVeines(v, C.l, C.p, 0.16);
        { const G = v.gelee(); if (G && G.enVeines && v.lignesGelee && !semee && pret && G.semer && v.aspect() !== 'vrai' && im.t > 400) { semee = true; G.semer(BL.champVeines(im, C.l, C.p, 0, v.lignesGelee), 64, 40); } }
        nommer(); decor(dt); repos = v.temps - v.dernierGeste;
        if (!v.pause) {
          for (let k = 0; k < (vite ? 5 : pret && !(reve && !maison) ? 0 : 1); k++) v.corps.pas(Math.min(0.1, dt) * v.vitesse);   // tant que la gare Périgord attend, on presse un peu le pas
          /* il s'étale depuis Paris, sans enjamber la mer */
          if (ray < 22) { const veut = Math.min(22, 1.2 + 0.4 * im.t); if (veut - ray >= 0.3) { ray = veut; v.corps.geste('fragment', P.x, P.z, ray, 0.3); } }
        }
        tG -= dt; if (tG <= 0) { tG = 0.5; releve(); }
        tHaut -= dt; if (tHaut <= 0 && (voyage || compare)) { tHaut = 0.2; mesurer(); if (compare) poserReel(); }
        if (voyage && train) {
          train.pas(v.pause ? 0 : Math.min(0.1, dt)); const x = train.x, z = train.z, h = haut(x, z) + 0.05, c = Math.cos(train.cap), sn = Math.sin(train.cap), grand = suivre ? 0.5 : 1.05;
          const av = haut(x + c * 0.3, z + sn * 0.3), ar = haut(x - c * 0.3, z - sn * 0.3); modele.position.set(x, h, z); modele.scale.setScalar(grand); modele.rotation.set(0, -train.cap, Math.atan2(av - ar, 0.6) * 0.6, 'YZX');
          tRails -= dt; if (tRails <= 0) { tRails = 0.12; poserRails(); }
          if (train.v > 0.2) { tRoule -= dt * (0.4 + train.v); if (tRoule <= 0) { tRoule = 0.62; H.son('roule', { gain: suivre ? 0.45 : 0.2, pan: x / 18 }); } }
          anneaux[0].visible = anneaux[1].visible = !suivre; collines.visible = suivre; if (suivre) for (const m of collines.children) m.position.y = Math.max(0, haut(m.position.x, m.position.z) - 0.12);
          if (suivre) cadrer(dt, x, h, z, x - ax, z - az); ax = x; az = z;
          if (train.etat === 'arrive') { tArr += dt; if (tArr > (auto ? 3 : 7)) descendre(); }
          else if (auto && train.etat === 'attente') { tArr += dt; if (tArr > 6) descendre(); }
        } else if (pret && !mode && !compare && repos > 18 && tMot < 0 && w && !v.pause) {
          /* personne ne touche : le train part tout seul */
          const l = gares().filter((c) => w.proche(c.x, c.z, 0.75) >= 0); if (l.length > 3) { const a = l[Math.random() * l.length | 0], loin = l.filter((c) => Math.hypot(c.x - a.x, c.z - a.z) > 6), b = reve && l.includes(C.reve) && a !== C.reve && Math.random() < 0.4 ? C.reve : loin[Math.random() * loin.length | 0]; if (b) { auto = true; suivre = false; if (partir(a, b)) { setTimeout(() => { if (auto && voyage && !ferme) { suivre = true; camNeuve = true; H.actualiser(); } }, 3500); } } } tMot = 4;
        }
        if (auto && repos < 1 && voyage) { auto = false; }
        const tot = gares().length; hud.textContent = servies + (servies > 1 ? ' villes' : ' ville') + ' sur ' + tot + (servies > 1 ? ' reliées' : ' reliée') + ' à Paris' + (voyage && train ? ' · ' + Math.round(train.km * C.km / 10) * 10 + ' km au compteur' : ''); };
      s.dessiner = () => (s.v ? s.v.dessiner() : false);
      s.fermer = () => { ferme = true; gen++; hud.remove(); noms.remove(); ras.traverse((m) => { if (m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); if (s.v) { s.v.vrai.sansMurs = false; s.v.liberer(); } s.v = null; groupe.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); for (const k in mats) mats[k].dispose(); };
      s.train = () => train;   // pour les essais
      return s;
    } };
  BL.scenes = BL.scenes || []; BL.scenes.push(S);
})(typeof globalThis !== 'undefined' ? globalThis : this);
