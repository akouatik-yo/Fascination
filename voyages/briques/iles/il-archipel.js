/* Les Îles de la casserole · banc « archipel » : la plaque passe sur le point chaud, tu en écris l'histoire. */
(function (IL) {
  'use strict';
  const N = IL.noyau;
  const svg = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const CAPS = ['nord', 'nord-nord-est', 'nord-est', 'est-nord-est', 'est', 'est-sud-est', 'sud-est', 'sud-sud-est', 'sud', 'sud-sud-ouest', 'sud-ouest', 'ouest-sud-ouest', 'ouest', 'ouest-nord-ouest', 'nord-ouest', 'nord-nord-ouest'];
  const capDe = (vx, vz) => (Math.atan2(vx, -vz) * 180 / Math.PI + 360) % 360;
  const vers = (i) => (/^[eo]/.test(CAPS[i]) ? 'vers l’' : 'vers le ') + CAPS[i];
  const vit = (cap, v) => [v * Math.sin(cap * Math.PI / 180), -v * Math.cos(cap * Math.PI / 180)];
  /* histoires de départ : [pas (20 000 ans), cap (°), vitesse (km/Ma), débit, irrégularité] ; toutes synthétiques */
  const DEPARTS = [
    { id: 'chaine', vignette: 'images/arch-chaine.webp', nom: 'La chaîne', phrase: 'La plaque file tout droit : les plus vieilles îles sont les plus loin.', script: [[310, 338, 75, 1, 0]] },
    { id: 'immobile', vignette: 'images/arch-immobile.webp', nom: 'La plaque arrêtée', phrase: 'Tout s’empile au même endroit : une seule île, énorme.', script: [[200, 332, 0, 1, 0]] },
    { id: 'coude', vignette: 'images/arch-coude.webp', nom: 'Le coude', phrase: 'La plaque change de cap en route : la chaîne se plie. Histoire inventée.', script: [[190, 2, 80, 1, 0], [160, 286, 75, 1, 0]] },
    { id: 'retour', vignette: 'images/arch-retour.webp', nom: 'Le demi-tour', phrase: 'La plaque repart en arrière et repasse sur ses propres îles.', script: [[230, 332, 75, 1, 0], [170, 152, 75, 1, 0]] },
    { id: 'caprices', vignette: 'images/arch-caprices.webp', nom: 'La source capricieuse', phrase: 'La source faiblit et s’emballe : des îles de toutes les tailles.', script: [[320, 325, 70, 1.1, 0.9]] },
    { id: 'engloutis', vignette: 'images/arch-engloutis.webp', nom: 'Les monts noyés', phrase: 'Douze millions d’années et une source faible : les plus vieux ne sont plus que des récifs, sans sommet.', script: [[600, 332, 45, 0.4, 0.3]] }
  ];

  /* écran couché : la même histoire, tournée pour occuper la largeur */
  const couche = () => window.innerWidth > window.innerHeight, cleDe = (d) => d.id + (couche() ? ' couché' : ''), prets = {};
  const scriptDe = (d) => d.script.map(([n, cap, v, q, va]) => [n, ...vit(cap + (couche() ? -36 : 0), v), q, va, v]);
  /* une histoire de plusieurs millions d'années se calcule dans le travailleur ; le banc ne fait que la rouvrir */
  async function conter(id) {
    const d = DEPARTS.find((x) => x.id === id) || DEPARTS[0], cle = cleDe(d); if (prets[cle]) return;
    const r = await N.travail('plaque', { script: scriptDe(d), graine: 7 });
    if (r) { if (!IL.plaque.TABLES[7]) IL.plaque.TABLES[7] = r.tables; prets[cle] = r; }
  }

  IL.bancs.archipel = {
    programmes: () => IL.carte.programmes(), contexte: { antialias: false, alpha: false, preserveDrawingBuffer: false }, donnees: () => conter('chaine'),
    id: 'archipel', nom: 'L’archipel', phrase: 'Dessine le voyage d’une plaque, lis-le dans ses îles.',
    creer(hote, ctx) {
      let toile = N.toile(hote, { budget: 1.5e6, dprMax: 1.6 });
      let carte = IL.carte.creer(toile.canvas);
      const surface = document.createElement('canvas'); surface.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      hote.appendChild(surface);
      const g2 = surface.getContext('2d');
      let H, m, champ = null, L = 390, Ht = 800, dpr = 1, taille = { w: 390, h: 800, k: 1 };
      let troisD = null, relief = false, heure = 17.4, friseOuverte = true, voile = 1, survol = null;
      let iles = [], choisi = null, quandIles = -1e9, frise = null;
      let pause = false, rythme = 0.07, reste = 0, outil = 'voir', depart = 'chaine', arret = null, sale = true, vivant = true, T = 0, sommets = [], trace = null, rejeu = null;
      const vue = { x: -60, z: -120, e: 0.8, libre: false };
      /* où en est la plaque à cette image : entre deux pas du calcul, elle continue de glisser */
      const A = { dx: 0, dz: 0 }; const glisser = () => { A.dx = m.dx + m.vx * IL.plaque.DT * reste; A.dz = m.dz + m.vz * IL.plaque.DT * reste; };
      const garde = window.SOCLE && window.SOCLE.gardeGL ? window.SOCLE.gardeGL(toile.canvas, { perdu() {}, restaure() { carte.monter(); champ = null; chantier = null; sale = true; } }) : null;

      /* le cadre : tous les édifices et la source, entre la légende et la frise */
      function cadrer() {
        const mg = ctx.marges();
        const utile = Math.max(200, Ht - mg.haut - mg.bas - 140);
        let x0 = -30, x1 = 30, z0 = -30, z1 = 42;
        for (const v of m.sommets()) {
          if (v.V < 6000 || v.sx == null) continue;
          const x = v.sx + m.dx, z = v.sz + m.dz; if (Math.hypot(x, z) > 560) continue;
          const r = Math.min(100, Math.cbrt(v.V / 0.22)) * 0.95;
          x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r);
        }
        vue.e = N.borne(Math.max((x1 - x0) / (L - 8), (z1 - z0) / (utile - 18)), 0.55, 1.6);
        vue.x = (x0 + x1) / 2; vue.z = (z0 + z1) / 2 - (mg.haut + 30 + (utile - 18) / 2 - Ht / 2) * vue.e;
        sale = true;
      }
      function monter(id) {
        const d = DEPARTS.find((x) => x.id === id) || DEPARTS[0];
        depart = d.id; arret = null; const cle = cleDe(d), pret = prets[cle];
        H = pret ? IL.plaque.rejouer(pret.etat) : IL.plaque.raconter(scriptDe(d)); m = H.modele;
        champ = null; autre = null; chantier = null; champEnCours = null; reste = 0; carte.oublier(); sale = true; iles = []; quandIles = -1e9; choisi = null; if (troisD) troisD.cadrer();
      }
      /* le champ couvre plus que la partie visible : rien ne s'étire au bord, et un glissement du doigt trouve déjà la suite */
      function cadreChamp() {
        const lk = L * vue.e * 1.35 + 60, hk = Ht * vue.e * 1.35 + 60, cote = Math.max(IL.plaque.COTE, vue.e * 1.7, Math.sqrt(lk * hk / 420000)), l = Math.ceil(lk / cote), h = Math.ceil(hk / cote);
        return { l, h, cote: cote * 1000, x0: (vue.x - (l - 1) * cote / 2) * 1000, z0: (vue.z - (h - 1) * cote / 2) * 1000 };
      }
      const champPour = (c, q) => { if (!c || c.l !== q.l || c.h !== q.h) c = N.champ({ l: q.l, h: q.h, cote: q.cote }); c.cote = q.cote; c.x0 = q.x0; c.z0 = q.z0; return c; };
      function relever() { quandIles = T; sommets = m.sommets(); reperer(); }
      /* tout d'un coup : à l'ouverture, pour une photo, ou sans cible flottante */
      function extraire() {
        champ = champPour(champ, cadreChamp()); m.champ(champ); champ.plus.k = m.k; carte.charger(champ); sale = false; chantier = null; A.dx = m.dx; A.dz = m.dz;
        if (carte.deux) { carte.peindre(couche_(true)); carte.etape(T, true); carte.peindre(couche_(false)); carte.etape(T, true); }
        if (T - quandIles > 0.45 || T < quandIles || !iles.length) relever();
      }
      const couche_ = (large) => { const f = L / taille.w, g = large ? 0.5 : 1, d = champEnCours || champ, D0 = d.plus.decalage; return { large, x: vue.x, z: vue.z, e: vue.e * f / g, dx: D0[0] / 1000, dz: D0[1] / 1000, w: Math.round(taille.w * (large ? 1.35 * g : 1)) + (large ? 0 : 80), h: Math.round(taille.h * (large ? 1.35 * g : 1)) + (large ? 0 : 80) }; };
      /* au fil des images : quelques rangées du champ, puis quelques bandes de peinture, puis le fondu ; jamais tout dans la même image */
      let quandCarte = -9, chantier = null, champEnCours = null, autre = null, finT = -9, bougeT = -9, vueAv = '', fait = { k: -1, vue: '' };
      const cleVue = () => vue.x.toFixed(2) + ',' + vue.z.toFixed(2) + ',' + vue.e.toFixed(4) + ',' + taille.w;
      function couvre(c) { if (!c) return false; const f = L / taille.w, cx = c.px + A.dx, cz = c.pz + A.dz; return Math.abs(vue.x - cx) < 0.10 * L * vue.e && Math.abs(vue.z - cz) < 0.10 * Ht * vue.e && c.e / (vue.e * f / 0.5) < 1.25 && c.e / (vue.e * f / 0.5) > 0.85 && T - c.t < 30; }
      function travailler() {
        const cv = cleVue(); if (cv !== vueAv) { vueAv = cv; bougeT = T; }
        const vite = !survol && T - bougeT < 0.2;
        if (!chantier) {
          if (fait.k === m.k && fait.vue === cv && !sale || T >= finT && T - finT < (fait.vue === cv ? 0.9 : 0.72)) return;
          const q = cadreChamp(); autre = champPour(autre, q); chantier = { quoi: 'champ', j: 0, n: Math.max(1, Math.ceil(q.h / Math.ceil(q.l * q.h / 30000))), dx: m.dx, dz: m.dz, t: m.t, k: m.k }; sale = false;
        }
        const h = chantier;
        if (h.quoi === 'champ') {
          const c = autre, j1 = Math.min(c.h, h.j + h.n); m.champ(c, { j0: h.j, j1, dx: h.dx, dz: h.dz, t: h.t }); carte.charger(c, h.j, j1); h.j = j1; if (j1 < c.h) return;
          champEnCours = c; c.plus.k = h.k; if (relief) { h.quoi = 'fin'; return; }
          if (couvre(carte.large)) { h.quoi = vite ? 'fin' : 'fine'; if (!vite) carte.peindre(couche_(false)); } else { h.quoi = 'large'; carte.peindre(couche_(true)); }
          return;
        }
        if (h.quoi === 'large' || h.quoi === 'fine') { h.vue = h.quoi === 'fine' && h.vue == null ? cv : h.vue; if (!carte.etape(T)) return; if (h.quoi === 'large' && !vite) { h.quoi = 'fine'; h.vue = cv; carte.peindre(couche_(false)); return; } h.quoi = 'fin'; return; }
        const c = champ; champ = champEnCours; autre = c; champEnCours = null; if (h.vue) finT = T; const nouvelle = fait.vue !== (h.vue || ''); fait = { k: h.k, vue: h.vue || '' }; chantier = null; if (nouvelle || !iles.length || T - quandIles > 1.5 || T < quandIles) relever();
      }
      const altA = (wx, wz) => {
        const D0 = champ.plus.decalage, i = Math.round(((wx - A.dx) * 1000 + D0[0] - champ.x0) / champ.cote), j = Math.round(((wz - A.dz) * 1000 + D0[1] - champ.z0) / champ.cote);
        return i < 0 || j < 0 || i >= champ.l || j >= champ.h ? -5000 : N.altitude(champ, j * champ.l + i);
      };
      /* les îles : chaque étendue de terre d'un seul tenant, son point le plus haut (repère de la plaque) */
      let vus = null, pile = null;
      function reperer() {
        const D0 = champ.plus.decalage, l = champ.l, h = champ.h, n = l * h, cote = champ.cote / 1000;
        if (!vus || vus.length !== n) { vus = new Uint8Array(n); pile = new Int32Array(n); } else vus.fill(0);
        iles = [];
        const terre = (k) => champ.fond[k] + champ.roche[k] + champ.sable[k] + champ.recif[k] > 12;
        for (let k0 = 0; k0 < n; k0++) {
          if (vus[k0] || !terre(k0)) continue;
          let s = 0, nb = 0, best = k0, hb = -1e9; pile[s++] = k0; vus[k0] = 1;
          while (s) {
            const k = pile[--s], a = N.altitude(champ, k); nb++;
            if (a > hb) { hb = a; best = k; }
            const i = k % l;
            for (const v of [i > 0 ? k - 1 : -1, i < l - 1 ? k + 1 : -1, k - l, k + l]) if (v >= 0 && v < n && !vus[v] && terre(v)) { vus[v] = 1; pile[s++] = v; }
          }
          if (nb * cote * cote < 40) continue;
          const wx = champ.x0 / 1000 + (best % l) * cote, wz = champ.z0 / 1000 + ((best / l) | 0) * cote;
          iles.push({ px: wx - D0[0] / 1000, pz: wz - D0[1] / 1000, h: hb, aire: nb * cote * cote, age: champ.roche[best] > 1 ? (champ.an - champ.ne[best]) / 1e6 : 0, volcan: volcanDe(wx - D0[0] / 1000, wz - D0[1] / 1000) });
        }
        iles.sort((a, b) => b.h - a.h);
        /* un édifice en miettes reste un seul édifice : on garde son plus haut morceau */
        const pris = new Set();
        iles = iles.filter((i) => { if (!i.volcan) return true; if (pris.has(i.volcan.id)) return false; pris.add(i.volcan.id); return true; });
        for (const i of iles) { i.actif = !!(m.actif && i.volcan === m.actif && m.q > 0); i.age = i.volcan ? m.t - i.volcan.t0 : i.age; }
      }
      function volcanDe(px, pz) { let v = null, d = 1e9; for (const s of m.volcans) { const e = Math.hypot(px - (s.sx != null ? s.sx : s.px), pz - (s.sz != null ? s.sz : s.pz)); if (e < d) { d = e; v = s; } } return v; }
      /* un toucher : l'île ou le mont sous le doigt */
      function toucher(px, py) {
        const [wx, wz] = monde(px, py), qx = wx - A.dx, qz = wz - A.dz;
        let v = null, d = Math.max(30, 34 * vue.e);
        for (const s of sommets) { if (s.sx == null || s.V < 600) continue; const e = Math.hypot(qx - s.sx, qz - s.sz); if (e < d) { d = e; v = s; } }
        let ile = null; for (const i of iles) { const e = Math.hypot(qx - i.px, qz - i.pz); if (e < d) { d = e; ile = i; v = null; } }
        choisi = ile ? { px: ile.px, pz: ile.pz, h: ile.h, age: ile.age, actif: ile.actif, fin: T + 9 } : v ? { px: v.sx, pz: v.sz, h: v.sommet, age: m.t - v.t0, fin: T + 9 } : null;
      }
      const memo = new Map(); let cleSurf = '', tSurf = -9;
      const ecran = (wx, wz) => [L / 2 + (wx - vue.x) / vue.e, Ht / 2 + (wz - vue.z) / vue.e];
      const monde = (px, py) => [vue.x + (px - L / 2) * vue.e, vue.z + (py - Ht / 2) * vue.e];
      const boucheActive = () => {
        const v = m.actif; if (!v || m.q <= 0) return null;
        return [v.sx != null ? v.sx + A.dx : v.px + A.dx, v.sz != null ? v.sz + A.dz : v.pz + A.dz, Math.min(1, m.q), v.sommet];
      };

      function etiquettes(g) {
        g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
        /* le chemin : ce que la source a parcouru, vu par la plaque */
        g.setLineDash([2, 7]); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,214,160,.55)'; g.beginPath();
        m.trace.forEach((p, i) => { const [x, y] = ecran(p[0] + A.dx, p[1] + A.dz); i ? g.lineTo(x, y) : g.moveTo(x, y); });
        g.stroke(); g.setLineDash([]);
        /* le point chaud */
        const [hx, hy] = ecran(0, 0), r = 13 + 2 * Math.sin(T * 1.6);
        g.strokeStyle = 'rgba(255,190,120,.9)'; g.lineWidth = 1.5; g.beginPath(); g.arc(hx, hy, r + 7, 0, 7); g.stroke();
        g.font = '12.5px ' + 'system-ui, sans-serif'; g.textAlign = 'center';
        const ecrire = (txt, x, y, c) => { g.lineWidth = 3.5; g.strokeStyle = 'rgba(4,10,20,.78)'; g.strokeText(txt, x, y); g.fillStyle = c; g.fillText(txt, x, y); };
        ecrire('point chaud (fixe)', hx, hy + r + 23, '#ffd7a8');
        /* la flèche du mouvement de la plaque */
        const v = Math.hypot(m.vx, m.vz), mg = ctx.marges();
        const fx = L - 46, fy = mg.haut + 70;
        if (v > 1) {
          const ux = m.vx / v, uz = m.vz / v, l = 16 + Math.min(26, v / 5);
          g.strokeStyle = 'rgba(250,240,226,.92)'; g.lineWidth = 2.2; g.beginPath();
          g.moveTo(fx - ux * l, fy - uz * l); g.lineTo(fx + ux * l, fy + uz * l);
          g.moveTo(fx + ux * l - ux * 9 - uz * 6, fy + uz * l - uz * 9 + ux * 6); g.lineTo(fx + ux * l, fy + uz * l); g.lineTo(fx + ux * l - ux * 9 + uz * 6, fy + uz * l - uz * 9 - ux * 6); g.stroke();
          ecrire('plaque', fx, fy + 56, '#f6ede1'); ecrire((v / 10).toFixed(1).replace('.', ',') + ' cm/an', fx, fy + 72, '#f6ede1');
        } else ecrire('plaque arrêtée', fx - 12, fy + 56, '#f6ede1');
        /* les âges : le plus haut point de chaque île, l'étiquette posée sur l'eau ; le reste au toucher */
        const poses = [[hx - 62, hy - 18, 124, 50], [L - 92, mg.haut + 30, 92, 118], [8, mg.haut + 8, 130 / Math.min(1, vue.e) , 30], [hx - 18, hy - 18, 36, 36]];
        const croise = (a) => poses.some((b) => a[0] < b[0] + b[2] + 6 && b[0] < a[0] + a[2] + 6 && a[1] < b[1] + b[3] + 4 && b[1] < a[1] + a[3] + 4);
        const surLEau = (r) => { for (let i = 0; i <= 6; i++) for (let j = 0; j <= 3; j++) { const [wx, wz] = monde(r[0] - 4 + (r[2] + 8) * i / 6, r[1] - 3 + (r[3] + 6) * j / 3); if (altA(wx, wz) > -8) return false; } return true; };
        const basUtile = frise ? frise.y - 4 : Ht - mg.bas;
        const poser = (ile, fort) => {
          const [x, y] = ecran(ile.px + A.dx, ile.pz + A.dz);
          if (x < 4 || x > L - 4 || y < mg.haut || y > basUtile) return false;
          const t1 = ile.actif ? 'volcan actif' : (ile.age < 0.1 ? 'naissante' : ile.age.toFixed(1).replace('.', ',') + ' Ma'), t2 = ile.h > 45 ? Math.round(ile.h / 10) * 10 + ' m' : ile.h > -40 ? 'récif' : 'à ' + Math.round(-ile.h / 10) * 10 + ' m sous l’eau';
          const lw = Math.max(g.measureText(t1).width, g.measureText(t2).width) + 4, lh = 29;
          const cle = Math.round(ile.px / 25) + ':' + Math.round(ile.pz / 25);
          const angles = [0.35, 0, -0.4, 0.75, 2.8, 3.14, 3.55, 2.35, 1.57, -1.57, -0.95, -2.2];
          if (memo.has(cle)) angles.unshift(memo.get(cle)[0]);
          for (let r = 30; r <= (fort ? 190 : 120); r += 14) for (const a of angles) {
            const ax = x + Math.cos(a) * r, ay = y + Math.sin(a) * r, c = Math.cos(a);
            const rect = [ax - lw * (c > 0.3 ? 0 : c < -0.3 ? 1 : 0.5), ay - lh / 2, lw, lh];
            if (rect[0] < 6 || rect[0] + lw > L - 6 || rect[1] < mg.haut || rect[1] + lh > basUtile || croise(rect) || !surLEau(rect)) continue;
            poses.push(rect); memo.set(cle, [a, r]);
            const bx = N.borne(x, rect[0], rect[0] + lw), by = N.borne(y, rect[1] + 3, rect[1] + lh - 3);
            g.strokeStyle = fort ? '#ffd7a8' : 'rgba(250,240,226,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(bx, by); g.stroke();
            g.fillStyle = fort ? '#ffd7a8' : 'rgba(250,240,226,.9)'; g.beginPath(); g.arc(x, y, fort ? 3.5 : 2, 0, 7); g.fill();
            ecrire(t1, rect[0] + lw / 2, rect[1] + 11, '#fff3e0');
            ecrire(t2, rect[0] + lw / 2, rect[1] + 26, ile.h > 45 ? '#e8d9c4' : '#9fd8ff');
            return true;
          }
          return false;
        };
        if (choisi && T < choisi.fin) poser(choisi, true); else choisi = null;
        let nb = 0;
        for (const ile of iles) {
          if (nb >= (L > 700 ? 8 : 5)) break;
          if (ile.aire < 70) continue;
          if (choisi && Math.hypot(choisi.px - ile.px, choisi.pz - ile.pz) < 40) continue;
          if (poses.length > 4 && iles.length > 1 && poses.slice(4).some((p) => { const [x, y] = ecran(ile.px + A.dx, ile.pz + A.dz); return Math.hypot(p[0] + p[2] / 2 - x, p[1] + p[3] / 2 - y) < 34; })) continue;
          if (poser(ile, false)) nb++;
        }
        /* peu de terres à nommer : les monts noyés disent aussi l'histoire */
        if (nb < 2) for (const v of sommets) {
          if (nb >= 4) break;
          if (v.sx == null || v.V < 2000 || v.sommet > 12 || (m.t - v.t0) < 0.4) continue;
          if (poser({ px: v.sx, pz: v.sz, h: v.sommet, age: m.t - v.t0 }, false)) nb++;
        }
        /* échelle */
        const km = 100, lp = km / vue.e, ex = 16, ey = mg.haut + 30;
        g.strokeStyle = 'rgba(250,240,226,.85)'; g.lineWidth = 2; g.beginPath(); g.moveTo(ex, ey - 5); g.lineTo(ex, ey); g.lineTo(ex + lp, ey); g.lineTo(ex + lp, ey - 5); g.stroke();
        ecrire(km + ' km', ex + lp / 2, ey - 8, '#f6ede1');
        /* le trajet en cours de dessin, ou celui que la plaque suit encore */
        const chemin = trace ? trace.map((p) => [p[0] - trace[0][0], p[1] - trace[0][1]]) : H.file.length ? [[0, 0]].concat(H.file.map((p) => [p[0] - A.dx, p[1] - A.dz])) : null;
        if (chemin && chemin.length > 1) {
          g.strokeStyle = '#ffb062'; g.lineWidth = 3.5; g.shadowColor = '#ff7a20'; g.shadowBlur = 9; g.beginPath();
          chemin.forEach((p, i) => { const [x, y] = ecran(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
          const [x, y] = ecran(...chemin[chemin.length - 1]); g.fillStyle = '#ffd7a8'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.shadowBlur = 0;
        }
        g.restore();
      }

      /* ── la frise des âges : un mont par volcan (hauteur d'aujourd'hui), en dessous le cap de la plaque au fil du temps ── */
      function dessinerFrise(g) {
        const mg = ctx.marges(), large = Math.min(L - 16, 620), x0 = (L - large) / 2, h = 74, bas = Ht - mg.bas - 44;
        if (!friseOuverte) {
          /* repliée : une seule languette, en bas à droite */
          const w = 148, x = L - w - 8, yy = bas - 40;
          frise = { x0: x, y: yy, h: 40, large: w, repli: true };
          g.fillStyle = 'rgba(12,10,14,.72)'; g.strokeStyle = 'rgba(255,214,170,.28)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x, yy, w, 40, 20); g.fill(); g.stroke();
          g.font = '13px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#f6ede1'; g.fillText('Frise des âges  ▴', x + w / 2, yy + 25);
          return;
        }
        const y = bas - h;
        const vs = sommets.filter((v) => v.sx != null && v.V > 600);
        const tMax = Math.max(4, ...vs.map((v) => m.t - v.t0)) * 1.04, X = (age) => x0 + 14 + (large - 28) * (1 - age / tMax);
        frise = { x0, y, h, large, tMax };
        g.fillStyle = 'rgba(12,10,14,.66)'; g.strokeStyle = 'rgba(255,214,170,.2)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x0, y, large, h, 12); g.fill(); g.stroke();
        const mer = y + 41;
        g.strokeStyle = 'rgba(127,217,207,.55)'; g.beginPath(); g.moveTo(x0 + 8, mer); g.lineTo(x0 + large - 8, mer); g.stroke();
        for (const v of vs) {
          const age = m.t - v.t0, x = X(age), haut = v.sommet > 0 ? 5 + 20 * Math.min(1, v.sommet / 4100) : -Math.min(9, 2 - v.sommet / 250), w = 5 + Math.min(9, Math.sqrt(v.V) / 22);
          g.fillStyle = v === m.actif && m.q > 0 ? '#ffb062' : v.sommet > 45 ? (age < 0.8 ? '#8a5a48' : '#6f9b55') : v.sommet > -40 ? '#e6d9a8' : '#3f7894';
          g.beginPath();
          if (haut > 0) { g.moveTo(x - w, mer); g.lineTo(x, mer - haut); g.lineTo(x + w, mer); }
          else { g.moveTo(x - w, mer + 9); g.lineTo(x, mer - haut); g.lineTo(x + w, mer + 9); }
          g.fill();
        }
        /* le cap : les consignes successives */
        const jr = H.journal, caps = [];
        for (let i = 0; i < jr.length; i++) {
          const t0 = jr[i][0] * IL.plaque.DT, t1 = i + 1 < jr.length ? jr[i + 1][0] * IL.plaque.DT : m.t, v = Math.hypot(jr[i][1], jr[i][2]);
          const a = v > 1 ? Math.round(capDe(jr[i][1], jr[i][2]) / 22.5) % 16 : -1;
          const d = caps[caps.length - 1];
          if (d && d.a === a) d.t1 = t1; else caps.push({ a, t0, t1, vx: jr[i][1], vz: jr[i][2] });
        }
        g.font = '12.5px system-ui, sans-serif'; g.textAlign = 'left';
        for (const c of caps) {
          const a = X(Math.min(tMax, m.t - c.t0)), b = X(Math.max(0, m.t - c.t1)); if (b - a < 1) continue;
          g.fillStyle = c.a < 0 ? 'rgba(180,170,170,.35)' : 'hsl(' + (c.a * 22.5 + 40) % 360 + ' 45% 38%)';
          g.fillRect(a, y + 53, Math.max(1, b - a - 1), 14);
          if (b - a > 26) { g.fillStyle = '#fff3e0'; if (c.a < 0) g.fillText('arrêt', a + 4, y + 64); else { const u = Math.hypot(c.vx, c.vz), ux = c.vx / u * 5, uz = c.vz / u * 5, cx = a + 10, cy = y + 60; g.strokeStyle = '#fff3e0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - ux, cy - uz); g.lineTo(cx + ux, cy + uz); g.lineTo(cx + ux * 0.1 - uz * 0.6, cy + uz * 0.1 + ux * 0.6); g.moveTo(cx + ux, cy + uz); g.lineTo(cx + ux * 0.1 + uz * 0.6, cy + uz * 0.1 - ux * 0.6); g.stroke(); if (g.measureText(vers(c.a)).width < b - a - 26) g.fillText(vers(c.a), a + 20, y + 64); } }
        }
        g.fillStyle = '#c2b3a3'; g.textAlign = 'left'; g.fillText(tMax.toFixed(0) + ' Ma', x0 + 8, y + 13); g.textAlign = 'right'; g.fillText('aujourd’hui', x0 + large - 44, y + 13); g.textAlign = 'center'; g.fillText('▾', x0 + large - 18, y + 14);
        if (choisi) { const x = X(Math.min(tMax, choisi.age)); g.strokeStyle = '#ffd7a8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + 18); g.lineTo(x, y + 51); g.stroke(); }
      }
      /* un toucher sur la frise : sa flèche la replie ou la déplie, ailleurs elle mène au volcan */
      function toucherFrise(px, py) {
        if (!frise || voile < 0.5 || px < frise.x0 || px > frise.x0 + frise.large || py < frise.y || py > frise.y + frise.h) return false;
        if (frise.repli || (px > frise.x0 + frise.large - 46 && py < frise.y + 30)) { friseOuverte = !friseOuverte; sale = true; }
        else if (!relief) viserFrise(px);
        return true;
      }
      function viserFrise(px) {
        const f = frise, age = (1 - (px - f.x0 - 14) / (f.large - 28)) * f.tMax;
        let v = null, d = 1e9;   // le volcan le plus proche en âge
        for (const s of sommets) { if (s.sx == null || s.V < 600) continue; const e = Math.abs(m.t - s.t0 - age); if (e < d) { d = e; v = s; } }
        if (!v) return;
        choisi = { px: v.sx, pz: v.sz, h: v.sommet, age: m.t - v.t0, fin: T + 9 };
        const mg = ctx.marges();
        vue.x = v.sx + A.dx; vue.z = v.sz + A.dz + (Ht / 2 - (mg.haut + (frise.y - mg.haut) * 0.5)) * vue.e; vue.libre = true; sale = true; quandIles = -1e9;
      }

      /* ── gestes ── */
      const doigts = new Map(); let ecart = 0, appui = null;
      const pos = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      const bas = (e) => {
        if (relief) return;
        doigts.set(e.pointerId, pos(e));
        try { hote.setPointerCapture(e.pointerId); } catch (_) {}
        if (doigts.size === 2) { const q = [...doigts.values()]; ecart = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); trace = null; }
        else {
          const [x, y] = pos(e); appui = { x, y, t: e.timeStamp, bouge: false };
          if (outil === 'tracer' && !(frise && y >= frise.y && x >= frise.x0 && x <= frise.x0 + frise.large)) { ctx.emettre('geste'); trace = [monde(x, y)]; }
        }
        if (doigts.size === 2) appui = null;
      };
      const bouge = (e) => {
        const p = doigts.get(e.pointerId); if (!p) return;
        const q = pos(e), dx = q[0] - p[0], dy = q[1] - p[1];
        if (appui && Math.hypot(q[0] - appui.x, q[1] - appui.y) > 8) appui.bouge = true;
        if (doigts.size === 1) {
          if (trace) { const w = monde(...q), d = trace[trace.length - 1]; if (Math.hypot(w[0] - d[0], w[1] - d[1]) > 8) trace.push(w); }
          else if (outil !== 'tracer') { vue.x -= dx * vue.e; vue.z -= dy * vue.e; vue.libre = true; sale = true; }
        } else if (doigts.size === 2) {
          doigts.set(e.pointerId, q);
          const a = [...doigts.values()], n = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
          if (ecart > 10 && n > 10) { vue.e = N.borne(vue.e * ecart / n, 0.12, 2.4); vue.libre = true; sale = true; }
          ecart = n;
        }
        doigts.set(e.pointerId, q);
      };
      const fin = (e) => {
        if (!doigts.delete(e.pointerId)) return;
        if (appui && e.type === 'pointerup' && !appui.bouge && e.timeStamp - appui.t < 650) { if (!toucherFrise(appui.x, appui.y)) toucher(appui.x, appui.y); }
        appui = null;
        if (!trace) return;
        if (e.type === 'pointerup' && trace.length > 2) {
          const o = trace[0];
          H.file = trace.slice(1).map((p) => [m.dx + p[0] - o[0], m.dz + p[1] - o[1]]);
          if (!H.vitesse) H.vitesse = 75;
          arret = null; pause = false; depart = null; ctx.emettre('action'); ctx.emettre('reglages');
          ctx.toast('La plaque suit ton trajet. Regarde les îles l’écrire.');
        }
        trace = null;
      };
      const roue = (e) => { if (relief) return; e.preventDefault(); vue.e = N.borne(vue.e * Math.exp(e.deltaY * 0.001), 0.12, 2.4); vue.libre = true; sale = true; };
      hote.style.touchAction = 'none';
      for (const [n, f] of [['pointerdown', bas], ['pointermove', bouge], ['pointerup', fin], ['pointercancel', fin]]) hote.addEventListener(n, f);
      hote.addEventListener('wheel', roue, { passive: false });

      function montrerRelief(oui) {
        if (oui && !IL.archipel3d.possible()) { ctx.toast('Le relief n’est pas disponible ici.'); return; }
        if (oui && !troisD) {
          try {
            troisD = IL.archipel3d.creer(hote, ctx); hote.appendChild(surface);
            troisD.tap = toucher3d; troisD.taille(L, Ht, dpr);
          } catch (e) { console.warn(e); troisD = null; ctx.toast('Le relief ne s’ouvre pas sur cet appareil.'); return; }
        }
        relief = !!oui; friseOuverte = !relief; if (troisD) { troisD.montrer(relief); if (relief) troisD.cadrer(); }
        toile.canvas.style.display = relief ? 'none' : ''; sale = true; choisi = null; trace = null; doigts.clear();
      }
      function toucher3d(px, py) {
        if (toucherFrise(px, py)) return;
        let v = null, d = 44;
        for (const s of sommets) { if (s.sx == null || s.V < 600) continue; const p = troisD.ecran(s.sx + m.dx, s.sz + m.dz, s.sommet); if (p) { const e = Math.hypot(p[0] - px, p[1] - py); if (e < d) { d = e; v = s; } } }
        choisi = v ? { px: v.sx, pz: v.sz, h: v.sommet, age: m.t - v.t0, fin: T + 9 } : null;
      }
      /* les étiquettes du relief : au-dessus des sommets, sans se toucher */
      function etiquettes3d(g) {
        const mg = ctx.marges(), poses = [], basUtile = frise ? frise.y - 4 : Ht - mg.bas;
        const liste = (choisi && T < choisi.fin ? [choisi] : []).concat(iles.filter((i) => i.aire > 120).map((i) => ({ px: i.px, pz: i.pz, h: i.h, age: i.age, actif: i.actif })));
        g.font = '12.5px system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
        let nb = 0;
        for (const e of liste) {
          if (nb >= 6) break;
          const p = troisD.ecran(e.px + m.dx, e.pz + m.dz, e.h); if (!p) continue;
          const t1 = e.actif ? 'volcan actif' : e.age < 0.1 ? 'naissante' : e.age.toFixed(1).replace('.', ',') + ' Ma', t2 = e.h > 45 ? Math.round(e.h / 10) * 10 + ' m' : e.h > -40 ? 'récif' : 'sous l’eau';
          const w = Math.max(g.measureText(t1).width, g.measureText(t2).width) + 6;
          for (const lever of [34, 66, 100]) {
            const r = [p[0] - w / 2, p[1] - lever - 29, w, 30];
            if (r[0] < 4 || r[0] + w > L - 4 || r[1] < mg.haut || r[1] + 30 > basUtile || poses.some((q) => r[0] < q[0] + q[2] + 4 && q[0] < r[0] + w + 4 && r[1] < q[1] + q[3] + 2 && q[1] < r[1] + 32)) continue;
            poses.push(r); nb++;
            g.strokeStyle = 'rgba(250,240,226,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0], r[1] + 31); g.stroke();
            g.lineWidth = 3.5; g.strokeStyle = 'rgba(4,10,20,.75)';
            g.strokeText(t1, p[0], r[1] + 12); g.fillStyle = '#fff3e0'; g.fillText(t1, p[0], r[1] + 12);
            g.strokeText(t2, p[0], r[1] + 27); g.fillStyle = '#e8d9c4'; g.fillText(t2, p[0], r[1] + 27);
            break;
          }
        }
        g.textAlign = 'left'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(4,10,20,.75)';
        const txt = 'relief exagéré ' + IL.archipel3d.EXAG + ' fois';
        g.strokeText(txt, 14, mg.haut + 18); g.fillStyle = '#f6ede1'; g.fillText(txt, 14, mg.haut + 18);
      }

      function consigne(cap, v) { const [vx, vz] = vit(cap, v); H.file = []; H.consigne(vx, vz); if (v) H.vitesse = v; }
      function stopper() {
        if (arret == null) { arret = [m.vx, m.vz, H.file]; H.file = []; H.consigne(0, 0); }
        else { H.consigne(arret[0], arret[1]); H.file = arret[2]; if (!arret[0] && !arret[1]) consigne(332, H.vitesse || 75); arret = null; }
        sale = true; ctx.emettre('action'); ctx.emettre('reglages');
      }
      function inverser() { H.file = []; H.consigne(-m.vx, -m.vz); arret = null; sale = true; ctx.emettre('action'); ctx.toast('La plaque repart en arrière.'); }

      monter('chaine');
      let attendu = null;
      function poserDepart(id) { attendu = null; monter(id); vue.libre = false; cadrer(); pause = false; ctx.emettre('neuf'); ctx.emettre('reglages'); }

      const api = {
        get modele() { return m; }, get histoire() { return H; }, get champ() { return champ; }, get relief() { return troisD; }, vue,
        taille(l, h, r) {
          L = l; Ht = h; dpr = Math.min(2, r || 1);
          taille = toile.tailler(l, h, r, ctx.qualite.echelle);
          surface.width = Math.round(l * dpr); surface.height = Math.round(h * dpr);
          if (!vue.libre) cadrer(); sale = true;
          if (troisD) { troisD.taille(l, h, r); troisD.cadrer(); }
        },
        image(t, dt) {
          if (!vivant) return;
          T = t; let calcule = false;
          if (!pause) {
            reste = Math.min(reste + dt * rythme / IL.plaque.DT, 2.99);   // à pas fixe : on rattrape, deux pas au plus par image
            if (reste >= 1) { const n = Math.floor(reste); reste -= n; H.pas(n); calcule = true; }
          }
          glisser();
          g2.setTransform(dpr, 0, 0, dpr, 0, 0);
          /* au repos, l'image seule : étiquettes et frise s'effacent avec l'interface */
          const veut = survol ? survol.noms : ctx.repos && ctx.repos() ? 0 : 1;
          voile += (veut - voile) * Math.min(1, dt * 4); if (Math.abs(voile - veut) < 0.03) voile = veut;
          if (survol) {
            /* le spectacle : de la jeune île à l'archipel entier */
            const k = N.doux(0, 1, survol.k);
            vue.e = survol.e0 * Math.pow(survol.e1 / survol.e0, k); vue.x = survol.x0 + (survol.x1 - survol.x0) * k; vue.z = survol.z0 + (survol.z1 - survol.z0) * k; sale = true;
          }
          if (!champ || (!carte.deux && !relief && (sale || calcule) && T - quandCarte > 0.25)) { quandCarte = T; extraire(); glisser(); } else if (carte.deux || relief) { if (!calcule) travailler(); }   // le calcul et la peinture : jamais dans la même image
          if (relief) {
            troisD.dessiner({ m, t, dt, heure });
            g2.clearRect(0, 0, L, Ht); troisD.brumer(g2, heure); if (voile > 0.02) { g2.globalAlpha = voile; dessinerFrise(g2); etiquettes3d(g2); g2.globalAlpha = 1; }
          } else {
            carte.dessiner({ x: vue.x, z: vue.z, e: vue.e * L / taille.w, t, dx: A.dx, dz: A.dz, actif: boucheActive() });
            /* les étiquettes : redessinées douze fois par seconde, à chaque image seulement quand quelque chose les presse */
            const cs = cleVue() + voile.toFixed(2) + (choisi ? 1 : 0) + friseOuverte; if (cs === cleSurf && !trace && !survol && !doigts.size && t >= tSurf && t - tSurf < 0.08) { /* rien */ }
            else { cleSurf = cs; tSurf = t; g2.clearRect(0, 0, L, Ht); }
            if (tSurf === t && voile > 0.02) { g2.globalAlpha = voile; if (!survol) dessinerFrise(g2); else frise = null; etiquettes(g2); g2.globalAlpha = 1; }
          }
          ctx.son.ambiance && (ctx.son.ambiance('mer', 0.42), ctx.son.ambiance('lave', 0.15), ctx.son.ambiance('vent', 0.2));
        },
        /* mise en scène du spectacle (survol) : k de 0 (la jeune île) à 1 (tout l'archipel), noms = présence des étiquettes ; null pour rendre la main */
        survol(k, noms) {
          if (k == null) { survol = null; vue.libre = false; cadrer(); return; }
          if (!survol) {
            if (relief) montrerRelief(false);
            vue.libre = true; cadrer();
            const v = m.actif, x = v ? (v.sx != null ? v.sx : v.px) + m.dx : 0, z = v ? (v.sz != null ? v.sz : v.pz) + m.dz : 0;
            survol = { e1: vue.e, x1: vue.x, z1: vue.z, e0: Math.max(0.14, 90 / Math.min(L, Ht)), x0: x, z0: z, k: 0, noms: 0 };
            voile = 0;
          }
          survol.k = N.borne(k, 0, 1); survol.noms = noms || 0;
        },
        legende() {
          const v = Math.hypot(m.vx, m.vz);
          return m.t.toFixed(1).replace('.', ',') + ' Ma · ' + (v > 1 ? 'plaque ' + vers(Math.round(capDe(m.vx, m.vz) / 22.5) % 16) : 'plaque arrêtée') + (pause ? ' · temps arrêté' : ' · 1 s = ' + Math.round(rythme * 1000) + ' 000 ans');
        },
        pause(oui) { pause = !!oui; }, enPause: () => pause, avancer(n = 1) { H.pas(n); sale = true; },
        reglages: () => [
          { cle: 'vitesse', nom: 'Vitesse de la plaque', type: 'curseur', min: 0, max: 14, pas: 0.5, valeur: +(Math.hypot(m.vx, m.vz) / 10).toFixed(1), unite: 'cm/an', groupe: 'principal' },
          { cle: 'cap', nom: 'Cap de la plaque (0 = nord, 90 = est)', type: 'curseur', min: 0, max: 355, pas: 5, valeur: Math.round(capDe(m.vx, m.vz) / 5) * 5 % 360, unite: '°', groupe: 'principal' },
          { cle: 'debit', nom: 'Alimentation de la source', type: 'curseur', min: 0, max: 2, pas: 0.05, valeur: m.q, unite: '×', groupe: 'principal' },
          { cle: 'rythme', nom: 'Vitesse du temps', type: 'curseur', min: 0.01, max: 0.4, pas: 0.01, valeur: rythme, unite: 'Ma/s', groupe: 'temps' },
          { cle: 'heure', nom: 'Heure (vue en relief)', type: 'curseur', min: 0, max: 24, pas: 0.1, valeur: heure, unite: 'h', groupe: 'vue' },
          { cle: 'irregulier', nom: 'Caprices de la source', type: 'curseur', min: 0, max: 1, pas: 0.05, valeur: m.variable, groupe: 'avance' },
          { cle: 'chaud', nom: 'Mer chaude (le corail pousse)', type: 'bascule', valeur: m.chaud, groupe: 'avance' }
        ],
        regler(cle, v) {
          const vv = Math.hypot(m.vx, m.vz), cap = vv > 1 ? capDe(m.vx, m.vz) : arret ? capDe(arret[0], arret[1]) : 332;
          if (cle === 'vitesse') { consigne(cap, v * 10); arret = null; }
          else if (cle === 'cap') { consigne(v, vv || H.vitesse || 75); arret = null; }
          else if (cle === 'debit') H.consigne(m.vx, m.vz, v);
          else if (cle === 'heure') heure = v;
          else if (cle === 'irregulier') H.consigne(m.vx, m.vz, m.q, v);
          else if (cle === 'rythme') rythme = v;
          else if (cle === 'chaud') { m.chaud = H.chaud = !!v; }
          sale = true;
        },
        prereglages: () => DEPARTS.map((d) => ({ id: d.id, nom: d.nom, phrase: d.phrase, vignette: d.vignette })),
        appliquer(id) {
          const d = DEPARTS.find((x) => x.id === id) || DEPARTS[0];
          if (prets[cleDe(d)] || IL.synchrone) { poserDepart(id); return; }
          ctx.toast('La plaque refait tout son voyage…'); attendu = id; conter(id).then(() => { if (attendu === id) poserDepart(id); });
        },
        outils: () => (relief ? [
          { id: 'relief', nom: 'Retour à la carte', icone: svg('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/>'), actif: true }
        ] : [
          ...(IL.archipel3d && IL.archipel3d.possible() ? [{ id: 'relief', nom: 'Voir en relief', icone: svg('<path d="M2 19l7-12 4 7 3-4 6 9z"/>'), actif: false }] : []),
          { id: 'voir', nom: 'Regarder', icone: svg('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'), actif: outil === 'voir' },
          { id: 'tracer', nom: 'Tracer le trajet', icone: svg('<path d="M4 19c2-6 6-3 8-8s5-4 8-6"/><circle cx="4" cy="19" r="1.6"/><path d="M15 4h5v5"/>'), actif: outil === 'tracer' },
          { id: 'inverser', nom: 'Demi-tour', icone: svg('<path d="M9 7L4 11l5 4M4 11h10a5 5 0 0 1 0 10h-3"/>'), actif: false },
          { id: 'arret', nom: arret == null ? 'Arrêter la plaque' : 'Repartir', icone: svg(arret == null ? '<rect x="6" y="6" width="12" height="12" rx="2"/>' : '<path d="M8 5l11 7-11 7z"/>'), actif: arret != null }
        ]),
        outil(id) {
          if (id === 'inverser') inverser();
          else if (id === 'arret') stopper();
          else if (id === 'relief') montrerRelief(!relief);
          else { outil = id; if (id === 'tracer') ctx.toast('Trace avec le doigt le voyage de la plaque.'); }
          ctx.emettre('reglages');
        },
        etat: () => ({ v: 1, banc: 'archipel', h: H.etat(), depart, rythme, vue: { x: vue.x, z: vue.z, e: vue.e, libre: vue.libre } }),
        restaurer(e) {
          if (!e) return;
          if (e.h) { H = IL.plaque.rejouer(e.h); m = H.modele; arret = null; }
          if (e.rythme) rythme = e.rythme; if (e.vue) Object.assign(vue, e.vue); depart = e.depart || null;
          champ = null; autre = null; chantier = null; reste = 0; carte.oublier(); sale = true; ctx.emettre('reglages');
        },
        actif(oui) { vivant = !!oui; },
        photo(largeur) {
          if (relief) {
            troisD.dessiner({ m, t: T, dt: 0, heure });
            const k = document.createElement('canvas'); k.width = troisD.canvas.width; k.height = troisD.canvas.height; k.getContext('2d').drawImage(troisD.canvas, 0, 0);
            return Promise.resolve(k);
          }
          const w = largeur || 1600, hh = Math.round(w * Ht / L), c = document.createElement('canvas'); c.width = w; c.height = hh;
          const av = [toile.canvas.width, toile.canvas.height];
          const petit = w <= 640;
          toile.canvas.width = w; toile.canvas.height = hh;
          const t0 = taille; taille = { w, h: hh, k: w / L }; extraire(); glisser();
          carte.dessiner({ x: vue.x, z: vue.z, e: vue.e * L / w, t: T, dx: A.dx, dz: A.dz, actif: boucheActive() });
          const g = c.getContext('2d'); g.drawImage(toile.canvas, 0, 0);
          if (!petit) { g.setTransform(w / L, 0, 0, w / L, 0, 0); etiquettes(g); dessinerFrise(g); }
          toile.canvas.width = av[0]; toile.canvas.height = av[1]; taille = t0; sale = true; fait.vue = '';
          return Promise.resolve(c);
        },
        detruire() {
          vivant = false;
          for (const [n, f] of [['pointerdown', bas], ['pointermove', bouge], ['pointerup', fin], ['pointercancel', fin]]) hote.removeEventListener(n, f);
          hote.removeEventListener('wheel', roue); if (garde && garde.detruire) garde.detruire(); carte.detruire(); toile.canvas.remove(); surface.remove(); if (troisD) troisD.detruire();
        }
      };
      return api;
    }
  };
})(window.IL);
