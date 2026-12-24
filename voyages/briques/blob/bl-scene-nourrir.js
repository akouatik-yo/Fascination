/* Le Blob · scène « Le blob à nourrir » : il s'ouvre en pleine vie, cherche, trouve, enveloppe, oublie.
 * BL.MONDE_NOURRIR sert aussi à construire.mjs, qui calcule la photo du corps (bl-photos.js) : rien à attendre à l'ouverture. */
(function (g) {
  'use strict';
  const BL = g.BL = g.BL || {}, DEP = [[7, 1.5, .75], [4.5, -6, .6], [-2, -7, .7], [-8.5, -5, .55], [-11, 1.5, .8], [-6, 6.5, .6], [1.5, 7, .65], [11.5, -4, .6], [12, 6, .7]].map((f) => ({ x: f[0], z: f[1], r: f[2] }));
  BL.MONDE_NOURRIR = { graine: 3, monde: { l: 32, p: 20, flocons: DEP }, fragments: [{ x: -1, z: 0, r: 2.9 }], avance: 132 };
  /* une photo du corps (construire.mjs) : base64 d'un gzip : [longueur de l'en-tête, en-tête JSON, tableaux à la suite] */
  BL.lirePhoto = async function (b64) {
    const s = atob(b64), t = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) t[i] = s.charCodeAt(i);
    const b = await new Response(new Blob([t]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new Uint32Array(b, 0, 1)[0], e = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let p = 4 + n; p += (4 - p % 4) % 4;
    const lire = ([type, nb]) => { const T = { f: Float32Array, i: Int32Array, u: Uint8Array }[type], a = new T(b.slice(p, p + nb * T.BYTES_PER_ELEMENT)); p += nb * T.BYTES_PER_ELEMENT; p += (4 - p % 4) % 4; return a; };
    const f = e.photo; f.etat = {}; for (const [k, ...d] of e.etat) f.etat[k] = lire(d); f.sel = lire(e.sel); f.lumiere = lire(e.lumiere); return f;
  };
  const el = (b, c, t) => { const e = document.createElement(b); if (c) e.className = c; if (t != null) e.innerHTML = t; return e; };
  const DIT = { contact: ['Un flocon ! Il l’a senti.', 'Trouvé. Sans yeux, sans nez, sans carte.', 'Contact. Il ne dit pas bonjour, il s’étale.'], enveloppe: ['Enveloppé. Bon appétit.', 'Il mange par toute la peau : pas besoin de couverts.'], vide: ['Flocon terminé. Il n’en reste que la politesse.', 'Assiette vide : il retire ses tuyaux.'], relie: ['Deux repas reliés : il garde la meilleure route.', 'Un raccourci ! Et zéro neurone.'], coupure: ['Aïe ? Même pas. Il cicatrise.', 'Coupé. Il va se recoller, sans rancune.'], fusion: ['Ils se sont reconnus : un seul blob, de nouveau.'], hesite: [] };

  const S = { id: 'nourrir', nom: 'Le blob à nourrir', court: 'Nourrir', phrase: 'Une seule cellule, aucun cerveau, très bon appétit.', outils: ['main', 'avoine', 'sel', 'lampe', 'ciseaux', 'gomme'],
    ouvrir(H) {
      const s = { v: null, boutons: [] }, M = BL.MONDE_NOURRIR; let ferme = false, suivre = false, repos = 0, tMot = 6, tBras = 4, tRepas = 14, loupeSeule = false, t = 0, dernierSon = 0;
      const lancer = (photo) => { if (ferme) return; const v = s.v = H.vivarium({ nom: 'nourrir', graine: M.graine, monde: { l: M.monde.l, p: M.monde.p, flocons: photo ? [] : M.monde.flocons }, fragments: photo ? [] : M.fragments, photo, avance: photo ? 0 : M.avance, objets: [{ forme: 'horloge', x: -6.2, z: 1.6, y: 1.8 }, { forme: 'voiture', x: 12.6, z: -7.4, angle: 0.5 }, { forme: 'cuillere', x: 8.2, z: 7, angle: -0.35 }, { forme: 'boite', x: -11, z: 7.8, angle: 0.4 }], manuel: S.manuel });
        v.surEvenement(evt); v.surPose = () => { H.son('avoine', { gain: 0.5 }); }; v.surGeste = (o, p) => { const pan = p.x / 18; if (o === 'main') H.son('bloup', { pan, gain: 0.6 }); else if (o === 'sel') H.son('sel', { pan, gain: 0.35 }); else if (o === 'ciseaux') H.son('clac', { pan }); else if (o === 'gomme') H.son('plop', { pan, gain: 0.25 }); };
        v.surBascule = () => { suivre = loupeSeule = false; setTimeout(H.actualiser, 0); }; v.vitesse = 1.5; H.actualiser(); H.outil(H.outil()); };
      const P = g.BL_PHOTOS && g.BL_PHOTOS.nourrir; if (P && typeof DecompressionStream !== 'undefined') BL.lirePhoto(P).then(lancer, (e) => { console.warn('photo illisible', e); lancer(null); }); else lancer(null);

      let vuInv = false; const dire = (t, sec) => { if (tMot > 0) return false; tMot = 11; H.message(t, sec); return true; };
      const evt = (e) => { const pan = (e.x || 0) / 18; if (e.type === 'enveloppe' || e.type === 'vide') H.son('gloup', { pan, gain: 0.45 }); if (e.type === 'inversion') { if (suivre && !vuInv) vuInv = dire('Regarde : le courant repart dans l’autre sens.'); return; } const l = DIT[e.type]; if (l && l.length && t > 3) dire(l[Math.floor(Math.random() * l.length)]); };
      const loupe = (b) => { const v = s.v; suivre = b; vuInv = false; if (b) { const p = v.veine() || { x: 0, z: 0 }; v.viser({ x: p.x, z: p.z, largeur: 3.4, el: 1.25 }, 2.2); H.message('Dans une veine : les grains filent, ralentissent… et repartent à l’envers.'); } else v.retour(1.4); H.actualiser(); };
      const vrai = () => s.v && s.v.aspect() === 'vrai';
      const choses = () => { const d = el('div', 'bl-choses'); d.append(el('h2', '', 'Quelque chose à avaler ?')); const l = el('div'); for (const [k, o] of Object.entries(BL.OBJETS)) { const b = el('button', '', dessins[k] + '<span>' + o.nom + '</span>'); b.type = 'button'; b.onclick = () => { const c = s.v.centreGelee(), i = s.v.objet({ forme: k, x: c[0] + Math.random() * 3 - 1.5, z: c[1] + Math.random() * 2 - 1, y: 9 }); H.message(i < 0 ? 'Il est plein. Fais-lui recracher quelque chose.' : { horloge: 'Le réveil est dedans. Il ne sera plus jamais à l’heure.', cuillere: 'Une cuillère. Enfin des couverts.', boite: 'Six ! Il n’a pas compris la règle.', bille: 'Une bille. Il la garde au chaud.', cle: 'La clé est dans le blob. C’est noté.', voiture: 'Garée. Le stationnement est gluant.' }[k]); H.panneau(null); setTimeout(() => H.son('gloup', { gain: 0.6 }), 450); }; l.append(b); } d.append(l); H.panneau(d); };
      const cracher = () => { const l = s.v.objets().filter((o) => o.actif && o.avale > 0.3); if (!l.length) { H.message('Il n’a rien avalé. Pour l’instant.'); return; } l.forEach((o, k) => setTimeout(() => { if (s.v) { s.v.cracher(o.i); H.son('plop', { gain: 0.6 }); } }, k * 260)); H.message(l.length > 1 ? 'Ptoui, ptoui !' : 'Ptoui !'); };
      s.boutons = [{ nom: 'Lui donner un objet', icone: 'objets', f: choses, si: () => s.v && !vrai() }, { nom: 'Qu’il recrache !', icone: 'cracher', f: cracher, si: () => s.v && !vrai() }, { nom: 'Suivre une veine à la loupe', icone: 'loupe', f: () => { loupeSeule = false; loupe(!suivre); }, si: vrai, oui: () => suivre }, { nom: 'Toute la vue', icone: 'vue', f: () => { suivre = false; s.v.retour(); H.actualiser(); }, si: () => !!s.v }, { nom: 'Le carnet', icone: 'carnet', f: () => H.panneau(carnet()) }];

      s.pas = (dt) => { const v = s.v; if (!v) return; t += dt; tMot -= dt; v.pas(dt); repos = v.temps - v.dernierGeste; const seul = repos > 14 && !v.enBascule();
        if (suivre && !v.camera.but) { const p = v.veine(); if (p) { const k = Math.min(1, dt * 0.9), K = v.camera; K.x += (p.x - K.x) * k; K.z += (p.z - K.z) * k; } if (v.camera.largeur > 8) { suivre = false; H.actualiser(); } }
        const im = v.corps.image; if (!im) return;
        /* personne ne touche : il se nourrit quand même, la vue bouge, la gelée tend des bras */
        if (seul && !v.pause) {
          tRepas -= dt * Math.min(2, v.vitesse); if (tRepas < 0) { tRepas = 16; const pleins = im.flocons.filter((f) => f.reste > 0.3 && f.couvert < 0.5); if (pleins.length < 3 && im.flocons.length < 20) { let b = null, m = -1; for (let k = 0; k < 24; k++) { const x = (Math.random() - 0.5) * 27, z = (Math.random() - 0.5) * 15; let d = 9; for (const f of im.flocons) d = Math.min(d, Math.hypot(f.x - x, f.z - z)); if (d > m) { m = d; b = [x, z]; } } v.geste('avoine', [b]); } else { const vieux = im.flocons.find((f) => f.reste < 0.02); if (vieux && im.flocons.length > 14) v.corps.geste('retirer', vieux.id); } }
          if (vrai()) { const c = (repos - 14) % 52; if (c > 8 && c < 34) { if (!suivre) { loupeSeule = true; loupe(true); } } else if (suivre && loupeSeule) loupe(false); }
          else { const K = v.camera; if (!K.but && !K.libre) K.az = 0.10 * Math.sin((repos - 14) * 0.10) * Math.min(1, (repos - 14) / 12); }
        } else if (loupeSeule && suivre && repos < 1) { loupeSeule = suivre = false; H.actualiser(); }
        const G = v.gelee(); if (!vrai() && G && !v.pause && repos > 5) { tBras -= dt; if (tBras < 0) { tBras = 5 + Math.random() * 5; tendre(v, im, G); } } };
      /* un bras vers le flocon le plus proche qu'elle ne tient pas encore */
      const tendre = (v, im, G) => { const q = v.etatGelee(); if (!q) return; let best = null; for (const f of im.flocons) { if (f.couvert > 0.4 || f.reste < 0.1) continue; let m = 1e9, p = null; for (let i = 0; i < q.points.length; i += 20) { if (q.points[i + 1] > 1.6 || q.points[i + 1] < 0.4) continue; const d = (q.points[i] - f.x) ** 2 + (q.points[i + 2] - f.z) ** 2; if (d < m) { m = d; p = [q.points[i], q.points[i + 1], q.points[i + 2]]; } } m = Math.sqrt(m); if (p && m > 1 && m < 6 && (!best || m < best.m)) best = { m, p, f }; } if (!best) return; const { p, f, m } = best, k = Math.min(0.85, 3.4 / m); G.bras(p, [p[0] + (f.x - p[0]) * k, 1.3, p[2] + (f.z - p[2]) * k], { duree: 2.2, tenue: 1.2, r: 1.25 }); H.son('etire', { gain: 0.16, pan: p[0] / 18 }); };
      s.dessiner = () => (s.v ? s.v.dessiner() : false); s.fermer = () => { ferme = true; if (s.v) s.v.liberer(); s.v = null; };
      return s;
    } };
  const sv = (d) => `<svg viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`, dessins = {
    horloge: sv('<circle cx="14" cy="12" r="6" fill="#d8a24a"/><circle cx="34" cy="12" r="6" fill="#d8a24a"/><circle cx="24" cy="27" r="16" fill="#b97f2c"/><circle cx="24" cy="27" r="12.500" fill="#fbf3df"/><path d="M24 27V18M24 27l6 4" stroke="#2a1a12" stroke-width="2.400" stroke-linecap="round"/>'),
    cuillere: sv('<path d="M20 28 40 8" stroke="#dfe5ea" stroke-width="3.500" stroke-linecap="round"/><ellipse cx="14" cy="34" rx="10" ry="7" transform="rotate(-45 14 34)" fill="#eef2f5"/><ellipse cx="14.500" cy="33.500" rx="6.500" ry="4" transform="rotate(-45 14 34)" fill="#aab4bd"/>'),
    boite: sv('<path d="M9 16 24 9l15 7-15 7z" fill="#fff9ec"/><path d="M9 16v17l15 7V23z" fill="#e4d8c0"/><path d="M39 16v17l-15 7V23z" fill="#cdbf9f"/><circle cx="24" cy="16" r="2.600" fill="#c8202c"/><g fill="#1d2436"><circle cx="13.500" cy="23" r="1.700"/><circle cx="19.500" cy="33" r="1.700"/><circle cx="35" cy="22" r="1.700"/><circle cx="31.500" cy="28" r="1.700"/><circle cx="28" cy="34" r="1.700"/></g>'),
    bille: sv('<circle cx="24" cy="25" r="15" fill="#dff2f4"/><path d="M10 21c9 9 19-9 28 0" stroke="#0e6fae" stroke-width="4" fill="none"/><path d="M11 31c8-7 17 6 26-1" stroke="#f2a01c" stroke-width="4" fill="none"/><circle cx="18" cy="17" r="3" fill="#fff"/>'),
    cle: sv('<g fill="none" stroke="#d8a24a" stroke-width="4"><circle cx="14" cy="24" r="7"/><path d="M21 24h20M34 24v8M40 24v6"/></g>'),
    voiture: sv('<path d="M5 31c0-6 3-8 8-8l5-7h12l6 7c5 0 8 2 8 8z" fill="#c62a2f"/><path d="M19 18h5v5h-8.500zM26 18h3.500l4 5H26z" fill="#cfe9ee"/><circle cx="14" cy="32" r="4.500" fill="#20140e"/><circle cx="35" cy="32" r="4.500" fill="#20140e"/>') };
  for (const k in dessins) dessins[k] = dessins[k].replace(/(\d\.\d)00/g, '$1');
  const carnet = () => el('div', 'bl-carnet', `<h2>Le carnet</h2>
<p><b>Ce qui est vrai.</b> Le blob s’appelle <i>Physarum polycephalum</i>. C’est une seule cellule, avec des milliers de noyaux, et parfois grande comme une assiette. Ni plante, ni animal, ni champignon.</p>
<p>Il n’a pas de cerveau, mais il explore, relie ses repas par de bons chemins et abandonne les autres. La trace qu’il laisse lui sert de mémoire : « ici, je suis déjà passé ».</p>
<p>Dans ses veines, le courant change de sens toutes les une à deux minutes. Coupe-le : il cicatrise. Deux morceaux qui se retrouvent n’en font plus qu’un. Le sel et la lumière lui déplaisent.</p>
<p>Il avance d’environ un centimètre à l’heure. Ici, tout va à peu près trois cents fois plus vite, sinon tu serais encore là demain.</p>
<p><b>Ce qui est inventé.</b> La gélatine. Le vrai fait un millimètre d’épaisseur, il est jaune, et il ne mange pas les réveils. Mais c’est bien la même bête sous la gelée : ses flocons, ses routes et ses oublis.</p>`);
  S.carnet = carnet; BL.scenes = BL.scenes || []; BL.scenes.push(S); BL.sceneNourrir = S;
})(typeof globalThis !== 'undefined' ? globalThis : this);
