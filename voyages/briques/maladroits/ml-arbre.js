/* Les maladroits — ml-arbre.js : les petites silhouettes et l'arbre de famille.
 *
 *  ML.mini.enregistrer(plan, commande, { duree, terrain }) → film { frames (x,y,a par pièce, 30 par seconde), dist, contacts… } : la VRAIE physique, rejouée
 *  ML.mini.petit(plan, { teinte, graine }) → { dessiner(ctx2d, film, t, X, Ysol, echelle, { x0 }) } : images de chaque objet (ML.vignette) et vraie pastille
 *  ML.mini.toile(plan, l, h, { teinte, film, marge }) → canvas animé (à inscrire avec ML.mini.animer)
 *  ML.mini.animer(liste) → { arreter() } : un seul minuteur pour toutes les miniatures visibles
 *  ML.arbre.branche(L, ind) → [ancêtre … ind] · ML.arbre.bascules(chaine) · ML.arbre.nomLien(plan, id) · ML.arbre.changements(plan, mere, fille)
 *  ML.arbre.dessiner(hote, familles, surChoix) : une rangée par famille, la branche vive en couleur */
(function (g) {
  'use strict';
  const ML = (g.ML = g.ML || {});
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x), TAU = Math.PI * 2;
  const el = (balise, classe, texte) => { const e = document.createElement(balise); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e; };
  const COULEURS = { brique: '#c65b3c', moutarde: '#d9a43a', canard: '#3b8f93', prune: '#9a5a86', mousse: '#7d9a4e', rose: '#d98a8a', nuit: '#5a70a8', creme: '#e6d5ae' };

  // ——————————————————————————————— une course enregistrée
  function enregistrer(plan, commande, o) {
    o = o || {};
    const M = ML.monde(o.terrain || null, 1, { leger: true }), A = M.poser(plan, commande), N = Math.round((o.duree || 10) / ML.pasFixe), frames = [];
    let k = 0;
    const film = { plan, frames, hz: 30, dist: 0, duree: o.duree || 10, fini: false };
    film.avancer = (max) => { while (max-- > 0 && k <= N) { if (k % 4 === 0) frames.push(Float32Array.from(A.poses)); M.pas(); k++; } if (k > N && !film.fini) { film.fini = true; film.dist = A.mesures.distance; film.mesures = A.mesures; } return film.fini; };
    if (!o.parTranches) film.avancer(Infinity);
    return film;
  }

  // ——————————————————————————————— les images des objets (une par objet et par taille)
  const images = new Map();
  function sprite(piece, teinte) {
    const cle = [piece.objet, piece.matiere, piece.l.toFixed(2), piece.h.toFixed(2), piece.forme ? JSON.stringify(piece.forme) : '', teinte || ''].join('|');
    if (images.has(cle)) return images.get(cle);
    const q = Object.assign({}, piece, { id: 'x', x: 0, y: 0, a: 0, cote: 0 });
    const c = ML.plan.contour(q); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [u, v] of c) { x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    const asp = borne(((x1 - x0) * 1.16 + 0.8) / ((y1 - y0) * 1.16 + 0.8), 0.35, 4), px = piece.role === 'corps' ? 170 : 90;
    const s = { pret: false, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, hh: Math.max(y1 - y0, (x1 - x0) / asp) * 1.16 + 0.8, asp, toile: null, contour: c };
    images.set(cle, s);
    if (ML.vignette && g.THREE) {
      const t = ML.vignette({ v: 1, id: 's' + cle.length, nom: '', graine: 7, pieces: [q], liens: [], yeux: [] }, px, { large: Math.round(px * asp), teinte: teinte || undefined });
      s.toile = t; t.pret.then(() => { s.pret = true; }, () => {});
    }
    return s;
  }

  function petit(plan, o) {
    o = o || {};
    const ordre = plan.pieces.map((p, i) => i).sort((a, b) => (plan.pieces[a].cote || 0) - (plan.pieces[b].cote || 0));
    const imgs = plan.pieces.map((p) => sprite(p, o.teinte));
    const ix = new Map(plan.pieces.map((p, i) => [p.id, i]));
    const yeux = (plan.yeux || []).map((y, k) => ({ y, i: ix.get(y.piece), pa: ML.yeux.pastille({ r: y.r, graine: (o.graine || plan.graine || 1) + k * 31 }) }));
    const lid = COULEURS[o.teinte] || COULEURS.brique;
    let avant = null, tic = 0;
    return {
      dessiner(x, film, t, X, Ys, ech, d) {
        const n = film.frames.length; if (!n) return;
        const u = borne(t * film.hz, 0, n - 1), i0 = u | 0, i1 = Math.min(n - 1, i0 + 1), al = u - i0, A = film.frames[i0], B = film.frames[i1];
        const lire = (i, k) => { let v = A[3 * i + k], w = B[3 * i + k] - v; if (k === 2) w -= Math.round(w / TAU) * TAU; return v + w * al; };
        const ref = plan.pieces.findIndex((p) => p.role === 'corps'), x0 = d && d.x0 != null ? d.x0 : lire(Math.max(0, ref), 0);
        const dt = avant == null || t < avant ? 0 : Math.min(0.1, t - avant); avant = t;
        for (const i of ordre) {
          const s = imgs[i], px = X + (lire(i, 0) - x0) * ech, py = Ys - lire(i, 1) * ech, a = lire(i, 2);
          x.save(); x.translate(px, py); x.rotate(-a);
          if (s.pret && s.toile.width > 0) { const H = s.hh, W = H * s.asp; x.drawImage(s.toile, (s.cx - W / 2) * ech, (-s.cy - H / 2) * ech, W * ech, H * ech); } else { x.fillStyle = '#8d7a66'; x.beginPath(); for (const [u2, v2] of s.contour) x.lineTo(u2 * ech, -v2 * ech); x.fill(); }
          x.restore();
        }
        for (const e of yeux) {
          const i = e.i; if (i == null) continue;
          const a = lire(i, 2), c = Math.cos(a), si = Math.sin(a), wx = lire(i, 0) + c * e.y.x - si * e.y.y, wy = lire(i, 1) + si * e.y.x + c * e.y.y;
          e.pa.bouge(wx, wy, a, dt);
          const px = X + (wx - x0) * ech, py = Ys - wy * ech, r = e.y.r * ech;
          x.fillStyle = 'rgba(30,14,5,.35)'; x.beginPath(); x.arc(px + r * 0.08, py + r * 0.12, r * 1.04, 0, TAU); x.fill();
          x.fillStyle = '#f7f1e4'; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
          const co = Math.cos(-a), sn = Math.sin(-a), qx = e.pa.px * r, qy = -e.pa.py * r;   // la pastille est simulée dans le repère de l'œil
          x.fillStyle = '#14100d'; x.beginPath(); x.arc(px + co * qx - sn * qy, py + sn * qx + co * qy, r * 0.56, 0, TAU); x.fill();
          x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(px - r * 0.32, py - r * 0.34, r * 0.13, 0, TAU); x.fill();
          x.fillStyle = lid; x.beginPath(); x.arc(px, py, r * 1.03, Math.PI + 0.28, TAU - 0.28); x.closePath(); x.fill();
        }
        tic++;
      },
    };
  }

  // ——————————————————————————————— une miniature dans son cadre
  function toile(plan, l, h, o) {
    o = o || {};
    const k = Math.min(2, g.devicePixelRatio || 1), c = el('canvas', 'ml-mini'); c.width = Math.round(l * k); c.height = Math.round(h * k); c.style.width = l + 'px'; c.style.height = h + 'px';
    const P = petit(plan, o), x = c.getContext('2d'), bo = ML.plan.boite(plan), ech = Math.min(c.width / ((bo.x1 - bo.x0) * 1.55 + 1), c.height / ((bo.y1 - bo.y0) * 1.35 + 1));
    c.film = o.film || null; c.t = o.t0 || 0;
    c.dessiner = (dt) => {
      const F = c.film; if (!F || !F.fini) { x.clearRect(0, 0, c.width, c.height); x.fillStyle = 'rgba(240,215,170,.4)'; x.font = 20 * k + 'px Georgia'; x.textAlign = 'center'; x.fillText('…', c.width / 2, c.height / 2); return; }
      c.t = (c.t + dt) % (F.duree + 0.6);
      x.clearRect(0, 0, c.width, c.height);
      const sol = c.height - 4 * k;
      x.strokeStyle = 'rgba(240,215,170,.35)'; x.lineWidth = k; x.beginPath(); x.moveTo(0, sol + k); x.lineTo(c.width, sol + k); x.stroke();
      // des repères tous les cinq centimètres, qui défilent : on voit qu'elle avance, même cadrée au milieu
      const u = borne(c.t * F.hz, 0, F.frames.length - 1) | 0, x0 = F.frames[u][0];
      x.beginPath(); for (let m = Math.floor((x0 - c.width / ech) / 5) * 5; m < x0 + c.width / ech; m += 5) { const X = c.width / 2 + (m - x0) * ech; x.moveTo(X, sol + k); x.lineTo(X, sol + 4 * k); } x.stroke();
      P.dessiner(x, F, c.t, c.width / 2, sol, ech, { x0 });
    };
    return c;
  }

  function animer(liste) {
    let avant = performance.now(), arret = false, aFaire = liste.filter((c) => c.film && !c.film.fini);
    const tour = () => {
      if (arret) return;
      const n = performance.now(), dt = Math.min(0.1, (n - avant) / 1000); avant = n;
      // les films se calculent par petites tranches : jamais d'image figée
      const t0 = performance.now(); while (aFaire.length && performance.now() - t0 < 11) { if (aFaire[0].film.avancer(60)) aFaire.shift(); }
      for (const c of liste) if (c.isConnected) c.dessiner(dt);
      setTimeout(tour, 45);
    };
    setTimeout(tour, 0);
    return { arreter() { arret = true; } };
  }
  ML.mini = { enregistrer, petit, toile, animer, COULEURS };

  // ——————————————————————————————— le cadreur (cousines et cinéma) : ce qu'on veut montrer reste TOUJOURS entier dans la zone libre de l'écran
  //  ML.cadreur(scene) → { points(figurine, yeuxSeuls, z) · besoin(but, points, asp, zone) → largeur qu'il faudrait · viser(but, points, { asp, dt, vite, coupe, zone }) }
  //  but = { x, y, z, large, haut, cote } (caméra 'libre') ; zone = marges { g, d, h, b } en parts de l'écran
  ML.cadreur = (S) => {
    const cam = new S.THREE.PerspectiveCamera(), v = new S.THREE.Vector3(), R = Math.PI / 180, CLES = ['x', 'y', 'z', 'large', 'haut', 'cote'];
    let e = null;
    const poser = (c, asp) => { const fov = asp < 0.9 ? 30 : 23, d = c.large / 2 / Math.tan(fov * R / 2) / asp, ch = Math.cos(c.haut * R); cam.fov = fov; cam.aspect = asp; cam.near = 1; cam.far = 2000; cam.position.set(c.x + Math.sin(c.cote * R) * ch * d, Math.max(0.8, c.y + Math.sin(c.haut * R) * d), c.z + Math.cos(c.cote * R) * ch * d); cam.lookAt(c.x, c.y, c.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
    const tenir = (c, pts, asp, Z) => {
      if (!pts.length) return c;
      for (let n = 0; n < 8; n++) {
        poser(c, asp);
        let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const q of pts) { v.set(q[0], q[1], q[2]).project(cam); const X = (v.x + 1) / 2, Y = (1 - v.y) / 2; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
        const k = Math.max((x1 - x0) / (1 - Z.g - Z.d), (y1 - y0) / (1 - Z.h - Z.b));
        if (k > 1.001) { c.large *= k * 1.004; continue; }
        const dx = x0 < Z.g ? x0 - Z.g : x1 > 1 - Z.d ? x1 - (1 - Z.d) : 0, dy = y0 < Z.h ? y0 - Z.h : y1 > 1 - Z.b ? y1 - (1 - Z.b) : 0;
        if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) break;
        c.x += dx * c.large; c.y -= dy * c.large / asp / Math.max(0.5, Math.cos(c.haut * R));
      }
      return c;
    };
    return {
      // les points du monde d'une figurine, lus dans sa pose du moment : toutes ses pièces (pieds compris) ou seulement ses yeux
      points(f, yeuxSeuls, z, seule) {                  // seule : un rôle de pièce (« corps »), sans les autres ni les yeux
        const r = [], X = f.xLibre || 0, Z = z == null ? f.zLibre || 0 : z, et = f.etat;
        if (!yeuxSeuls) f.plan.pieces.forEach((pc, i) => { if (seule && pc.role !== seule) return; const a = et[3 * i + 2], c = Math.cos(a), s = Math.sin(a), d = (pc.prof || 1) * 0.3; for (const [u, w] of ML.plan.contour(pc)) { const px = et[3 * i] + c * u - s * w + X, py = et[3 * i + 1] + s * u + c * w; r.push([px, py, Z + d]); } });
        for (const y of seule ? [] : f.yeux) { if (!y.pos) continue; const i = y.i, a = et[3 * i + 2], c = Math.cos(a), s = Math.sin(a), wx = et[3 * i] + c * y.pos.x - s * y.pos.y + X, wy = et[3 * i + 1] + s * y.pos.x + c * y.pos.y, k = y.y.r * 1.12, pz = Z + y.pos.z; r.push([wx - k, wy, pz], [wx + k, wy, pz], [wx, wy - k, pz], [wx, wy + k, pz]); }
        return r;
      },
      besoin: (but, pts, asp, zone) => tenir(Object.assign({}, but), pts, asp, zone).large,
      viser(but, pts, o) {
        if (!e || o.coupe) e = Object.assign({}, but); else { const k = 1 - Math.exp(-(o.dt || 0.016) * (o.vite || 2.5)); for (const q of CLES) e[q] += (but[q] - e[q]) * k; }
        tenir(e, pts, o.asp, o.zone);
        S.camera(Object.assign({ mode: 'libre', coupe: 1 }, e));
        return e;
      },
    };
  };

  // ——————————————————————————————— l'arbre
  const chaine = (L, ind) => { const r = []; let i = ind, n = 0; while (i && n++ < 600) { r.unshift(i); i = i.parents && i.parents[0] ? L.individu(i.parents[0]) : null; } return r; };
  // les fois où tout a basculé : les plus grands bonds de note d'une mère à sa fille
  const bascules = (ch, n) => ch.map((i, k) => ({ i, k, saut: k ? i.note - ch[k - 1].note : 0 })).filter((q) => q.k && q.saut > 2).sort((a, b) => b.saut - a.saut).slice(0, n || 3);
  const nomLien = (plan, id) => {
    const ar = ML.plan.arbre(plan); let fils = null; for (const k in ar.parent) if (ar.parent[k].lien === id) fils = k;
    if (!fils) return 'une articulation';
    let p = fils, prof = 0, premier = fils; while (ar.parent[p]) { premier = p; p = ar.parent[p].parent; prof++; }
    const lien = plan.liens.find((l) => l.id === ar.parent[premier].lien), corps = plan.pieces.find((q) => q.id === p), cote = lien && corps ? (lien.x > corps.x + 0.3 ? ' avant' : lien.x < corps.x - 0.3 ? ' arrière' : '') : '';
    const base = prof === 1 ? (plan.pieces.length > 3 ? 'la hanche' : 'l’attache') : prof === 2 ? 'le genou' : prof === 3 ? 'la cheville' : 'le bout';
    return base + cote;
  };
  // ce qui a changé de la mère à la fille, articulation par articulation (la plus changée d'abord)
  const changements = (plan, mere, fille) => {
    const r = [];
    for (const l of plan.liens) {
      if (l.type !== 'muscle') continue;
      const a = mere.liens[l.id], b = fille.liens[l.id]; if (!a || !b) continue;
      const d = Math.max(0.2, ((l.max == null ? 1.2 : l.max) - (l.min == null ? -1.2 : l.min)) / 2);
      let dp = b.phase - a.phase; dp -= Math.round(dp / TAU) * TAU;
      const parts = [[Math.abs(b.ampl - a.ampl) / d * 1.4, b.ampl > a.ampl ? 'bat plus fort' : 'bat moins fort'], [Math.abs(dp) / Math.PI, dp > 0 ? 'part plus tôt' : 'part plus tard'], [Math.abs(b.repos - a.repos) / d, b.repos > a.repos ? 'se tient plus ouvert' : 'se tient plus fermé'], [Math.abs((b.contact || 0) - (a.contact || 0)) / d, 'sent autrement le sol'], [Math.abs((b.pli || 0) - (a.pli || 0)) / d * 0.6, 'se replie autrement pour se relever']];
      const s = parts.reduce((t, p) => t + p[0], 0); parts.sort((p, q) => q[0] - p[0]);
      r.push({ lien: l.id, nom: nomLien(plan, l.id), force: s, mot: s < 0.03 ? 'comme sa mère' : parts[0][1] });
    }
    r.sort((a, b) => b.force - a.force);
    return r;
  };
  const cadence = (mere, fille) => { const k = fille.h / (mere.h || 1); return k > 1.04 ? 'un rythme plus vif' : k < 0.96 ? 'un rythme plus lent' : null; };

  /* hote : un élément vide · familles : [{ L, nom, teinte, champion }] · surChoix(famille, fille, mere) → la rejouer */
  function dessiner(hote, familles, surChoix) {
    hote.replaceChildren();
    const petits = [], etroit = (hote.clientWidth || g.innerWidth) < 700, max = etroit ? 4 : Math.max(5, Math.min(8, Math.floor(((hote.clientWidth || g.innerWidth) - 40) / 150)));
    for (const f of familles) {
      const rang = el('section', 'ml-rang'), titre = el('h3', '', f.nom); titre.style.color = COULEURS[f.teinte]; rang.append(titre);
      const ch = f.champion ? chaine(f.L, f.champion) : [];
      if (ch.length < 2) { rang.append(el('p', 'ml-doux', 'Une seule créature pour l’instant : lance des générations et la branche poussera.')); hote.append(rang); continue; }
      const bonds = bascules(ch, 3), cles = new Set([0, ch.length - 1]);
      for (const b of bonds) if (cles.size < max) cles.add(b.k);
      for (let k = 1; cles.size < Math.min(max, ch.length) && k < 400; k++) cles.add(Math.round((ch.length - 1) * ((k * 0.618) % 1)));
      const choisis = [...cles].sort((a, b) => a - b), ligne = el('div', 'ml-branche'); ligne.style.setProperty('--c', COULEURS[f.teinte]);
      for (const k of choisis) {
        const i = ch[k], bond = bonds.length && bonds[0].k === k, fort = bonds.some((b) => b.k === k);
        const b = el('button', 'ml-noeud' + (bond ? ' bascule' : fort ? ' fort' : '')); b.type = 'button'; b.dataset.ind = i.id;
        const c = toile(f.L.plan, etroit ? 76 : 118, etroit ? 68 : 88, { teinte: f.teinte, t0: (k * 1.7) % 6, film: enregistrer(f.L.plan, i.commande, { duree: 8, terrain: f.L.terrain, parTranches: true }) });
        petits.push(c);
        b.append(c, el('span', 'ml-gen', k === 0 ? 'l’aïeule' : 'gén. ' + i.gen), el('span', 'ml-cm', i.mesures ? Math.round(i.mesures.distance) + ' cm' : ''));
        if (bond) b.append(el('span', 'ml-etoile', 'tout bascule ici'));
        // la fratrie de ce jour-là : un point par petit, plus haut = mieux ; la branche vive en couleur
        const freres = f.L.arbre.filter((a) => a.gen === i.gen), lo = Math.min(...freres.map((a) => a.note)), hi = Math.max(...freres.map((a) => a.note)), pts = el('span', 'ml-points');
        for (const a of freres) { const p = el('i', a.id === i.id ? 'vif' : ''); p.style.bottom = Math.round(2 + 10 * (a.note - lo) / (hi - lo || 1)) + 'px'; pts.append(p); }
        b.append(pts);
        b.onclick = () => { const mere = i.parents[0] ? f.L.individu(i.parents[0]) : null; surChoix(f, i, mere); };
        ligne.append(b);
      }
      rang.append(ligne); hote.append(rang);
    }
    return animer(petits);
  }
  ML.arbre = { branche: chaine, bascules, nomLien, changements, cadence, dessiner, couleurs: COULEURS };
})(typeof window !== 'undefined' ? window : globalThis);
