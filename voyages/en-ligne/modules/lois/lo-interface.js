/* L'Aquarium des lois minuscules · la coquille : le monde occupe tout.
   Au repos, le monde seul et la poignée du couvercle. Au toucher, les onglets et trois actions (Couvercle, Copier, Pause).
   Les outils de dessin ne sortent qu'avec « Dessiner », la ligne du temps qu'en pause ou quand on tire la pause en arrière.
   Elle ne connaît que le contrat des bancs (CONTRAT.md) : boucle unique, historique, copie, couvercle, veilleur d'image. */
(function (LO) {
  'use strict';
  const N = LO.noyau, el = N.el, esc = N.esc;
  const P = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const IC = {
    pause: P('<path d="M9 5v14M15 5v14"/>'), lecture: P('<path d="M8 5l11 7-11 7z"/>'), pas: P('<path d="M6 5l9 7-9 7zM19 5v14"/>'),
    departs: P('<path d="M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4z"/>'),
    reglages: P('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>'),
    copier: P('<rect x="3" y="7" width="11" height="14" rx="3"/><path d="M8 7V6a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-4"/>'),
    rejumeler: P('<path d="M5 9h14M5 15h14"/>'),
    couvercle: P('<path d="M3 17c3 3 15 3 18 0M4 12c0-4 16-4 16 0M12 9V5"/><circle cx="12" cy="4" r="1.4"/>'),
    plus: P('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'),
    dessiner: P('<path d="M4 20l1.2-4.6L15.6 5a2.3 2.3 0 0 1 3.3 3.3L8.6 18.8zM13.6 7l3.4 3.4"/>'),
    fini: P('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    superposer: P('<circle cx="9.5" cy="12" r="6"/><circle cx="14.5" cy="12" r="6"/>'),
    son: P('<path d="M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M18.8 6.8a7 7 0 0 1 0 10.4"/>'),
    muet: P('<path d="M4 10v4h4l5 4V6L8 10zM17 9.5l5 5M22 9.5l-5 5"/>'),
    nuit: P('<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>'),
    aide: P('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 1 1 3.6 2.4c-.7.4-1.1.9-1.1 1.7M12 17h.01"/>'),
    plein: P('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    outils: P('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>'),
    menagerie: P('<path d="M3 13c3-6 6-7 9-7s6 1 9 7c-3-2-6-1-9 3-3-4-6-5-9-3zM12 16v5"/>'),
    jardin: P('<rect x="9" y="3" width="6" height="6" rx="1.5"/><rect x="15" y="9" width="6" height="6" rx="1.5"/><rect x="3" y="15" width="6" height="6" rx="1.5"/><rect x="9" y="15" width="6" height="6" rx="1.5"/><rect x="15" y="15" width="6" height="6" rx="1.5"/>'),
    damier: P('<path d="M3 8h6l4 8h8M3 16h5"/><circle cx="9" cy="8" r="1.8"/><circle cx="17" cy="16" r="1.8"/>'),
    destins: P('<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>'),
    carnet: P('<path d="M5 5a2 2 0 0 1 2-2h12v16H7a2 2 0 0 0-2 2zM5 19V5M9 8h6M9 12h4"/>')
  };
  LO.icones = IC;
  const ORDRE = ['menagerie', 'jardin', 'damier', 'destins'];
  const COURTS = { menagerie: 'Ménagerie', jardin: 'Jardin', damier: 'Damier', destins: 'Destins', carnet: 'Carnet' };
  const AIDE = '<p>Une poche d’eau noire. Tout ce qui y bouge obéit à <b>une seule petite règle</b>, la même partout.</p><p><b>Le couvercle</b> montre cette règle à l’endroit même où elle agit. Touche le monde pour l’interroger ailleurs.</p><p><b>Copier</b> fait deux aquariums identiques : change une seule chose dans la copie et regarde l’écart s’éclairer.</p><p><b>Pause</b> ouvre la ligne du temps. Tu peux aussi tirer le bouton vers la gauche pour revenir en arrière.</p><p><b>Carnet</b> garde tes découvertes et les départs préparés.</p><h3>Sources</h3><p><b>Jeu de la vie</b> : John Conway, 1970. <b>HighLife</b> : Nathan Thompson, 1994. <b>WireWorld</b> et <b>Brian’s Brain</b> : Brian Silverman. <b>Lenia</b> : Bert Wang-Chak Chan, 2018.</p><p class="e-note">Polices : Gelasio et Atkinson Hyperlegible (SIL OFL 1.1). Le détail est dans le fichier LICENCES.txt.</p>';

  /* un banc absent ou qui refuse de s'ouvrir le dit à l'écran */
  function bouchon(id, nom, texte) {
    return {
      id, nom, phrase: texte, bouchon: true,
      creer(hote) {
        const d = el('div', 'lo-bouchon', '<i></i><b>' + esc(nom) + '</b><p>' + esc(texte) + '</p>'); hote.appendChild(d);
        return { moteur: null, taille() {}, image() {}, pause() {}, enPause: () => true, avancer() {}, regler() {}, reglages: () => [], prereglages: () => [], appliquer() {}, etat: () => ({ v: 1, banc: id }), restaurer() {}, actif() {}, photo: () => Promise.resolve(document.createElement('canvas')), sonder: () => null, ecran: () => null, detruire() { d.remove(); } };
      }
    };
  }

  /* ───────────── la vue de secours : le monde lu dans le moteur et peint sans la carte graphique ───────────── */
  function vueDeSecours(v, avis) {
    const toile = el('canvas', 'lo-secours');
    const derniere = [...v.hote.querySelectorAll('canvas')].pop();
    if (derniere) derniere.after(toile); else v.hote.appendChild(toile);
    const bandeau = el('div', 'lo-avis', '<span>' + esc(avis) + '</span>', { role: 'alert' });
    const b = el('button', 'lo-puce', 'Réessayer', { type: 'button' }); b.onclick = () => location.reload(); bandeau.appendChild(b);
    v.hote.appendChild(bandeau);
    let quand = 0;
    function valeurs(m) {
      const x = m.lire();
      for (let c = 1; c < (m.canaux || 1); c++) { const y = m.lire(0, 0, m.l, m.h, c); for (let i = 0; i < x.length; i++) if (y[i] > x[i]) x[i] = y[i]; }
      return x;
    }
    return {
      /* la vue de secours a son propre cadrage (celui du banc peut s'être arrêté avec son dessin) : elle suit la matière */
      peindre(now) {
        if (now < quand) return;
        quand = now + 250;
        const m = v.inst.moteur;
        if (!m || !m.lire) return;
        const w = Math.max(2, Math.round(v.hote.clientWidth / 4)), h = Math.max(2, Math.round(v.hote.clientHeight / 4));
        if (toile.width !== w || toile.height !== h) { toile.width = w; toile.height = h; }
        const c = toile.getContext('2d'), im = c.createImageData(w, h), continu = m.type === 'lenia', fil = m.type === 'wireworld';
        try {
          const vals = valeurs(m), l = m.l, ht = m.h, mod = (x, n) => ((x % n) + n) % n;
          let cx = 0, sx = 0, cy = 0, sy = 0, poids = 0;
          for (let i = 0; i < vals.length; i++) {
            if (!vals[i]) continue;
            const x = 2 * Math.PI * (i % l) / l, y = 2 * Math.PI * ((i / l) | 0) / ht, p = continu ? vals[i] : 1;
            cx += p * Math.cos(x); sx += p * Math.sin(x); cy += p * Math.cos(y); sy += p * Math.sin(y); poids += p;
          }
          const mx = poids ? Math.atan2(sx, cx) * l / (2 * Math.PI) : l / 2, my = poids ? Math.atan2(sy, cy) * ht / (2 * Math.PI) : ht / 2;
          /* cases par point : un être de Lenia tient dans la largeur, une grille discrète montre environ 90 cases */
          const pas = Math.min(l / w, ht / h, continu ? l * 0.7 / w : 90 / w);
          for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
            const x = mod(Math.floor(mx + (px - w / 2) * pas), l), y = mod(Math.floor(my + (py - h * 0.42) * pas), ht), s = vals[y * l + x], i = (py * w + px) * 4;
            if (!s) continue;
            const t = continu ? Math.min(1, s) : 1;
            const rgb = continu ? [30 + 170 * t * t, 90 + 160 * t, 120 + 120 * t] : fil ? [[0, 0, 0], [220, 250, 255], [255, 170, 80], [150, 84, 44]][s] || [150, 84, 44] : s === 1 ? [130, 245, 225] : [220, 140, 80];
            im.data.set([rgb[0], rgb[1], rgb[2], continu ? Math.round(255 * Math.min(1, t * 1.6)) : 255], i);
          }
        } catch (e) { console.warn(e); }
        c.putImageData(im, 0, 0);
      },
      oter() { toile.remove(); bandeau.remove(); }
    };
  }

  /* ───────────── le couvercle : la loi, au même endroit ───────────── */
  function creerCouvercle(racine, app) {
    const boite = el('div', 'lo-couvercle');
    boite.innerHTML = '<div class="lo-couvercle-voile"></div><svg class="lo-faisceau" aria-hidden="true"><path/></svg><div class="lo-repere" hidden></div><section class="lo-loi" role="dialog" aria-label="La loi"><div class="lo-loi-poignee"><h2>La loi</h2><button type="button" class="lo-puce">Refermer</button></div><div class="lo-loi-corps"></div></section>';
    racine.appendChild(boite);
    const voile = boite.querySelector('.lo-couvercle-voile'), repere = boite.querySelector('.lo-repere'), feuille = boite.querySelector('.lo-loi'), faisceau = boite.querySelector('.lo-faisceau path');
    const titre = boite.querySelector('h2'), corps = boite.querySelector('.lo-loi-corps');
    let ouvert = false, cellule = null, type = '', refs = {}, avantPause = false, compteT = 0, genVue = -1, regleVue = '', attente = null;
    boite.querySelector('.lo-loi-poignee button').addEventListener('click', () => fermer());
    /* toucher le monde : choisir la cellule à interroger */
    voile.style.pointerEvents = 'none';
    voile.addEventListener('pointerdown', (e) => {
      const inst = app.instance(); const r = racine.getBoundingClientRect();
      const c = inst.sonder && inst.sonder(e.clientX - r.left - app.decalage(), e.clientY - r.top);
      if (c) { attente = null; cellule = c; montrer(true); } else fermer();
    });

    const aCote = () => window.matchMedia('(orientation: landscape) and (min-aspect-ratio: 5/4)').matches;
    /* une cellule qui raconte quelque chose : morte avec trois voisines allumées, la plus proche du milieu visible */
    function choisir() {
      const inst = app.instance(), m = inst.moteur;
      if (!m || !inst.sonder || !m.lire) return null;
      const cote = aCote(), libre = feuille.offsetTop || racine.clientHeight * 0.5;
      const milieu = inst.sonder(cote ? (racine.clientWidth - feuille.offsetWidth) / 2 - app.decalage() : racine.clientWidth / 2,
        cote ? racine.clientHeight * 0.45 : Math.max(70, libre * (racine.clientHeight > 500 ? 0.62 : 0.5)));
      if (!milieu) return null;
      if (m.type === 'lenia') {
        /* un point qui raconte quelque chose : sur le bord d'un être, le plus proche du milieu */
        const v = m.lire(), l = m.l, h = m.h, pres = (d, n) => ((d % n) + n + n / 2) % n - n / 2;
        let mieux = null, dm = Infinity;
        for (let i = 0; i < l * h; i += 1) {
          if (v[i] < 0.2 || v[i] > 0.7) continue;
          const d = pres((i % l) - milieu.x, l) ** 2 + pres(((i / l) | 0) - milieu.y, h) ** 2;
          if (d < dm) { dm = d; mieux = { x: i % l, y: (i / l) | 0, cuve: milieu.cuve }; }
        }
        return mieux || milieu;
      }
      const v = m.lire(), l = m.l, h = m.h, fil = m.type === 'wireworld';
      for (let r = 0; r < 24; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = (milieu.x + dx + l) % l, y = (milieu.y + dy + h) % h;
        if (v[y * l + x] !== (fil ? 3 : 0)) continue;          // damier : un fil qui va s'allumer
        let n = 0;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && v[((y + b + h) % h) * l + ((x + a + l) % l)] === 1) n++;
        if (fil ? n === 1 || n === 2 : n === 3) return { x, y, cuve: milieu.cuve };
      }
      return milieu;
    }

    function construire(loi) {
      type = loi.type; corps.innerHTML = ''; refs = {};
      const inst = app.instance();
      if (type === 'lenia') {
        corps.innerHTML = '<p>Chaque point écoute son voisinage, en anneau, puis grandit ou fond un peu.</p><div class="lo-carte"><figure><canvas class="lo-noyau" width="240" height="240" style="width:120px;height:120px"></canvas><figcaption>qui compte, et combien</figcaption></figure><figure><canvas class="lo-courbe" width="440" height="260" style="width:220px;height:130px"></canvas><figcaption>croître ↑ ou fondre ↓</figcaption></figure></div><p class="lo-dit"></p>';
        refs.noyau = corps.querySelector('.lo-noyau'); refs.courbe = corps.querySelector('.lo-courbe'); refs.dit = corps.querySelector('.lo-dit');
        const c = refs.noyau.getContext('2d'), n = loi.noyau.n, im = c.createImageData(n, n);
        let max = 0; for (const v of loi.noyau.valeurs) max = Math.max(max, v);
        loi.noyau.valeurs.forEach((v, i) => { const t = v / max; im.data.set([20 + 90 * t * t, 60 + 190 * t, 80 + 170 * t, t > 0 ? 40 + 215 * Math.sqrt(t) : 0], i * 4); });
        const petit = el('canvas'); petit.width = petit.height = n; petit.getContext('2d').putImageData(im, 0, 0);
        c.imageSmoothingEnabled = true; c.drawImage(petit, 0, 0, 240, 240);
      } else {
        const fil = type === 'wireworld';
        corps.innerHTML = '<p>' + (fil ? 'Un fil ne s’allume que si <b>une ou deux</b> de ses 8 voisines sont des têtes d’électron.' : 'Chaque cellule regarde ses <b>8 voisines</b>. Rien d’autre.') + '</p>' +
          '<div class="lo-carte"><figure><div class="lo-vois">' + '<span></span>'.repeat(9) + '</div><figcaption class="lo-compte">maintenant</figcaption></figure><span class="lo-fleche">→</span><figure><div class="lo-vois lo-issue" style="grid-template-columns:40px"><span></span></div><figcaption>au pas suivant</figcaption></figure></div><p class="lo-dit" aria-live="polite"></p>';
        refs.vois = [...corps.querySelectorAll('.lo-vois:not(.lo-issue) span')]; refs.issue = corps.querySelector('.lo-issue span');
        refs.compte = corps.querySelector('.lo-compte'); refs.dit = corps.querySelector('.lo-dit');
        if (!fil) {
          refs.lignes = {};
          [['naissance', 'Naît si'], ['survie', 'Reste si']].forEach(([cle, nom]) => {
            const l = el('div', 'lo-regle-ligne', '<span>' + nom + '</span>', { role: 'group', 'aria-label': nom + ' : nombre de voisines' });
            refs.lignes[cle] = [];
            for (let i = 0; i <= 8; i++) {
              const b = el('button', '', String(i), { type: 'button' });
              b.addEventListener('click', () => basculer(cle, i));
              l.appendChild(b); refs.lignes[cle].push(b);
            }
            corps.appendChild(l);
          });
        }
      }
      const actions = el('div', 'lo-choix');
      const pas = el('button', 'lo-puce', IC.pas + '<span>Un pas</span>', { type: 'button' });
      pas.addEventListener('click', () => { const i = app.instance(); if (i.moteur && i.moteur.pas) { i.avancer(1); app.historique().suivre(); montrer(true); } });
      actions.appendChild(pas);
      corps.appendChild(actions);
      if (type === 'lenia' && inst.reglages().some((r) => r.groupe === 'loi')) {
        const plus = el('button', 'lo-puce', 'Changer la loi', { type: 'button', 'aria-expanded': 'false' });
        let panneau = null;
        plus.addEventListener('click', () => {
          if (panneau) { panneau.remove(); panneau = null; } else { panneau = N.panneau(app.reglant(), ['loi'], () => { montrer(false); }); actions.after(panneau); }
          plus.setAttribute('aria-expanded', String(!!panneau));
        });
        actions.appendChild(plus);
      }
      corps.appendChild(el('p', 'lo-note', type === 'lenia' ? 'Aucun plan de créature nulle part : seulement cette carte et cette courbe. Touche le monde pour écouter un autre point.' : 'Touche le monde pour interroger une autre cellule. Les chiffres se changent : essaie.'));
      /* ce que le calcul fait, et ce que le dessin ajoute */
      const matiere = LO.matieres && LO.matieres[type];
      if (matiere && matiere.note) corps.appendChild(el('p', 'lo-note', matiere.note));
    }

    function basculer(cle, i) {
      const inst = app.instance(), loi = inst.moteur.loi();
      const ens = { naissance: new Set(loi.naissance), survie: new Set(loi.survie) };
      ens[cle].has(i) ? ens[cle].delete(i) : ens[cle].add(i);
      const txt = (s) => [...s].sort().join('');
      const regle = 'B' + txt(ens.naissance) + '/S' + txt(ens.survie) + (loi.etats > 2 ? '/C' + loi.etats : '');
      app.reglant().regler('regle', regle);
      montrer(false);
    }

    let minuteurs = [];
    function montrer(animer) {
      const inst = app.instance(), m = inst.moteur;
      if (!m || !m.loi) return;
      const loi = m.loi();
      titre.textContent = loi.cuve ? 'La loi ' + loi.cuve : 'La loi';
      if (loi.type !== type || !corps.firstChild) construire(loi);
      minuteurs.forEach(clearTimeout); minuteurs = [];
      const v = cellule && m.verite ? m.verite(cellule.x, cellule.y) : null;
      genVue = m.generation; regleVue = loi.regle || loi.mu + '/' + loi.sigma;
      if (type === 'lenia') dessinerCourbe(loi, v);
      else {
        if (refs.lignes) for (const cle of ['naissance', 'survie']) refs.lignes[cle].forEach((b, i) => { b.setAttribute('aria-pressed', String(loi[cle].includes(i))); b.classList.remove('ici'); });
        if (v) raconter(loi, v, animer && !app.reduit);
      }
    }
    function classe(etat, fil) { return etat === 0 ? '' : fil ? ['', 'vive', 'queue', 'fil'][etat] : etat === 1 ? 'vive' : 'queue'; }
    function raconter(loi, v, animer) {
      const fil = loi.type === 'wireworld';
      const ordre = [0, 1, 2, 3, 5, 6, 7, 8];
      refs.vois.forEach((s) => { s.className = ''; s.textContent = ''; });
      refs.vois[4].className = 'centre ' + classe(v.valeur, fil);
      refs.issue.className = ''; refs.dit.textContent = ''; refs.compte.textContent = 'on compte…';
      let n = 0;
      const delai = animer ? 140 : 0;
      ordre.forEach((place, i) => {
        const poser = () => {
          const e = v.voisins[i], s = refs.vois[place];
          s.className = classe(e, fil);
          if (e === 1) s.textContent = ++n;
        };
        if (delai) minuteurs.push(setTimeout(poser, 260 + i * delai)); else poser();
      });
      const conclure = () => {
        refs.compte.textContent = fil ? v.compte + ' tête' + (v.compte > 1 ? 's' : '') + ' autour' : v.compte + ' voisine' + (v.compte > 1 ? 's' : '') + ' allumée' + (v.compte > 1 ? 's' : '');
        refs.issue.className = classe(v.prochain, fil);
        let t;
        if (fil) t = ['Le vide reste vide.', 'La tête devient une queue.', 'La queue redevient du fil.', v.prochain === 1 ? 'Le fil s’allume.' : 'Le fil attend.'][v.valeur] || '';
        else if (v.valeur === 0) t = v.prochain ? 'Vide, avec ' + v.compte + ' : une cellule naît.' : 'Vide, avec ' + v.compte + ' : rien ne naît.';
        else if (v.valeur === 1) t = v.prochain === 1 ? 'Allumée, avec ' + v.compte + ' : elle reste.' : 'Allumée, avec ' + v.compte + ' : elle s’éteint.';
        else t = 'Elle récupère : encore au repos forcé.';
        refs.dit.textContent = t;
        if (refs.lignes && v.valeur < 2) refs.lignes[v.valeur ? 'survie' : 'naissance'][v.compte].classList.add('ici');
      };
      if (delai) minuteurs.push(setTimeout(conclure, 260 + 8 * delai + 150)); else conclure();
    }
    function dessinerCourbe(loi, v) {
      const g = refs.courbe.getContext('2d'), L = 440, H = 260, umax = Math.max(0.3, loi.mu + 6 * loi.sigma);
      const X = (u) => 12 + (u / umax) * (L - 24), Y = (val) => H / 2 - val * (H / 2 - 18);
      g.clearRect(0, 0, L, H);
      g.strokeStyle = 'rgba(150,200,205,.35)'; g.lineWidth = 2; g.setLineDash([6, 8]); g.beginPath(); g.moveTo(12, Y(0)); g.lineTo(L - 12, Y(0)); g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#6fe8dd'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath();
      for (let i = 0; i <= 300; i++) { const u = (i / 300) * umax; i ? g.lineTo(X(u), Y(loi.g(u))) : g.moveTo(X(u), Y(loi.g(u))); }
      g.stroke();
      g.fillStyle = '#93aeb4'; g.font = '22px sans-serif'; g.fillText('peu de monde', 14, 24); g.textAlign = 'right'; g.fillText('trop', L - 14, 24); g.textAlign = 'left';
      if (v && v.u != null) {
        g.fillStyle = '#ffc46b'; g.beginPath(); g.arc(X(Math.min(umax, v.u)), Y(v.g), 11, 0, 7); g.fill();
        refs.dit.textContent = 'Ici le voisinage vaut ' + N.nombre(v.u, 0.001) + ' : la matière ' + (v.g > 0 ? 'grandit.' : 'fond.');
      } else refs.dit.textContent = 'Juste ce qu’il faut de voisinage, et la matière grandit. Trop peu ou trop : elle fond.';
    }

    function ouvrir() {
      const inst = app.instance();
      if (ouvert) return;
      if (!inst.moteur || !inst.moteur.loi) { app.toast('Ce monde n’a pas encore de loi à montrer.'); return; }
      ouvert = true; type = ''; corps.innerHTML = ''; cellule = null;
      avantPause = inst.enPause(); inst.pause(true);
      inst.couvercle && inst.couvercle(true);
      boite.classList.add('ouvert'); voile.style.pointerEvents = 'auto';
      montrer(false);
      app.surCouvercle(true);              // d'abord faire place au couvercle, puis choisir dans ce qui reste visible
      attente = { images: 0, py: null };   // le monde remonte en douceur : on choisit la cellule quand il s'est posé
    }
    function fermer() {
      if (!ouvert) return false;
      ouvert = false; attente = null; boite.classList.remove('ouvert'); voile.style.pointerEvents = 'none'; repere.hidden = true;
      minuteurs.forEach(clearTimeout);
      faisceau.setAttribute('d', '');
      const inst = app.instance(); inst.couvercle && inst.couvercle(false); if (!avantPause) inst.pause(false);
      app.surCouvercle(false);
      return true;
    }
    /* le cadre posé sur le monde : la carte de voisinage, à sa place */
    function suivre() {
      if (!ouvert) return;
      const inst = app.instance(), m = inst.moteur;
      if (attente) {
        const p = inst.ecran ? inst.ecran(0, 0) : null;
        if (!p || (attente.py != null && Math.abs(p.py - attente.py) < 1.5) || attente.images > 60) { attente = null; cellule = choisir(); montrer(true); }
        else { attente.py = p.py; attente.images++; }
      }
      const e = cellule && inst.ecran ? inst.ecran(cellule.x, cellule.y, cellule.cuve) : null;
      repere.hidden = !e;
      if (e) {
        const lenia = type === 'lenia', loi = lenia ? m.loi() : null;
        const cote = lenia ? (2 * loi.R + 1) * e.cote : 3 * e.cote;
        repere.classList.toggle('rond', lenia);
        repere.style.width = repere.style.height = cote + 'px';
        e.px += app.decalage();
        repere.style.left = e.px + e.cote / 2 - cote / 2 + 'px'; repere.style.top = e.py + e.cote / 2 - cote / 2 + 'px';
        /* le faisceau : ce qui est dans le cadre est ouvert dans le couvercle */
        const x = e.px + e.cote / 2, y = e.py + e.cote / 2, m2 = cote / 2 + 2, gauche = feuille.offsetLeft, haut = feuille.offsetTop;
        let d = '';
        if (!lenia) {
          if (aCote()) { if (x + m2 < gauche - 12) d = 'M' + (x + m2) + ' ' + (y - m2) + 'L' + (gauche + 2) + ' ' + (haut + 30) + 'L' + (gauche + 2) + ' ' + (haut + feuille.offsetHeight - 30) + 'L' + (x + m2) + ' ' + (y + m2) + 'Z'; }
          else {
            const g = gauche - feuille.offsetWidth / 2;
            if (y + m2 < haut - 12) d = 'M' + (x - m2) + ' ' + (y + m2) + 'L' + (g + 30) + ' ' + (haut + 2) + 'L' + (g + feuille.offsetWidth - 30) + ' ' + (haut + 2) + 'L' + (x + m2) + ' ' + (y + m2) + 'Z';
          }
        }
        faisceau.setAttribute('d', d);
      } else faisceau.setAttribute('d', '');
      const t = performance.now();
      if (m && m.generation !== genVue && t - compteT > 200) { compteT = t; montrer(false); }
    }
    return { ouvrir, fermer, suivre, get ouvert() { return ouvert; }, basculer: () => (ouvert ? fermer() : ouvrir()) };
  }

  /* ───────────── l'application ───────────── */
  LO.demarrer = function () {
    /* certains navigateurs émettent un faux mouvement en (0, 0) quand la page change sous un pointeur absent : il ne réveille rien */
    window.addEventListener('pointermove', (e) => { if (e.clientX === 0 && e.clientY === 0) e.stopImmediatePropagation(); }, true);
    document.body.classList.add('lo-page');
    const scene = el('div', 'lo-scene'); document.body.appendChild(scene);
    const bancs = Object.assign({}, LO.bancs);
    for (const id of ORDRE) if (!bancs[id]) bancs[id] = bouchon(id, COURTS[id], 'Ce monde n’est pas dans cette version.');

    let voileSourd = false;
    /* le clic du même toucher arrive parfois bien après (appareil occupé) : on le retient tant qu'aucun nouveau doigt ne s'est posé */
    window.addEventListener('pointerdown', () => { voileSourd = false; }, true);
    window.addEventListener('click', (e) => { if (voileSourd && e.detail > 0) { voileSourd = false; e.stopPropagation(); e.preventDefault(); } }, true);
    /* interface endormie : le toucher qui la réveille ne doit rien actionner de ce qui était effacé sous le doigt (le
       navigateur donne le « clic » au bouton réapparu, alors que le doigt s'est posé sur l'eau) */
    let pose = null, dormait = false;
    window.addEventListener('pointerdown', (e) => { pose = e.target; dormait = !!(E && E.racine.classList.contains('repos')); }, true);
    window.addEventListener('click', (e) => { if (dormait && e.detail > 0 && pose && !e.target.contains(pose) && !pose.contains(e.target)) { e.stopPropagation(); e.preventDefault(); } }, true);
    const vivants = {};   // id → { hote, inst, histo, dessin, veille }
    let courant = null, E = null, C = null, juge = null, boucle = null, son = null, endormi = false;
    const reduit = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    /* sous le couvercle, le bas couvert est le sien : les bancs qui cadrent d'après les marges remontent leur monde au-dessus */
    const aCote = () => window.matchMedia('(orientation: landscape) and (min-aspect-ratio: 5/4)').matches;
    let couvert = 0;
    const marges = () => (couvert ? { haut: 12, bas: couvert } : window.innerHeight < 500 ? { haut: 10, bas: 100 } : { haut: 16, bas: 130 });
    /* le couvercle ouvert : en paysage il tient la droite, le monde glisse à gauche ; en portrait, les marges suffisent */
    function degager(o) {
      const a = actuel(), f = E.racine.querySelector('.lo-loi');
      couvert = o && !aCote() ? Math.min(window.innerHeight * 0.7, f.offsetHeight + 76) : 0;
      const marge = o && aCote() ? -Math.round(f.offsetWidth) + 'px' : '';
      if (a.hote.style.left !== marge) { a.hote.style.left = marge; patienter(a); tailler(); }
    }
    const qualites = [];
    const actuel = () => vivants[courant];

    /* ── le bas : la ligne du temps et les trois actions ; à droite, les outils quand on dessine ── */
    const bas = el('div', 'lo-bas');
    const temps = el('div', 'lo-temps', '<input type="range" min="0" max="1" step="1" value="0" aria-label="Remonter le temps"><span></span>');
    const barre = el('div', 'lo-barre', '', { role: 'toolbar', 'aria-label': 'Commandes' });
    const outils = el('div', 'lo-outils', '', { role: 'toolbar', 'aria-label': 'Outils de dessin' });
    bas.append(outils, temps, barre);
    const tIci = temps.querySelector('span'), curseur = temps.querySelector('input');
    const poignee = el('button', 'lo-puce lo-couvercle-bouton lo-poignee', IC.couvercle + '<span>Soulever le couvercle</span>', { type: 'button' });
    let glisse = false, pauseAvant = false, btnPause = null, btnCouvercle = null;
    curseur.addEventListener('pointerdown', () => { const a = actuel(); glisse = true; pauseAvant = a.inst.enPause(); a.inst.pause(true); majPause(); });
    curseur.addEventListener('input', () => { const a = actuel(); if (!a.histo) return; a.histo.aller(+curseur.value, a.inst.moteur.type !== 'lenia'); tIci.textContent = 'gén. ' + a.inst.moteur.generation; });
    const lacher = () => { if (!glisse) return; glisse = false; const a = actuel(); if (a.histo) a.histo.aller(+curseur.value, true); if (!pauseAvant && a.histo.bornes().ici >= a.histo.bornes().max) a.inst.pause(false); majPause(); };
    curseur.addEventListener('change', lacher); curseur.addEventListener('pointerup', lacher); curseur.addEventListener('pointercancel', lacher);

    function bouton(ou, icone, nom, fn, o) {
      const b = el('button', 'lo-puce' + (o && o.cls ? ' ' + o.cls : ''), icone + (o && o.texte ? '<span>' + esc(o.texte) + '</span>' : ''), { type: 'button', 'aria-label': nom, title: nom });
      if (fn) b.addEventListener('click', () => fn(b));
      ou.appendChild(b); return b;
    }
    let pausePeinte = null;
    function majPause(force) {
      if (!btnPause) return;
      const p = actuel().inst.enPause();
      bas.classList.toggle('en-pause', p);
      if (p === pausePeinte && !force) return;
      pausePeinte = p;
      btnPause.innerHTML = (p ? IC.lecture : IC.pause) + '<span>' + (p ? 'Lecture' : 'Pause') + '</span>';
      btnPause.setAttribute('aria-label', p ? 'Lecture' : 'Pause');
    }
    /* la pause se tire vers la gauche pour remonter le temps */
    function brancherPause(b) {
      let x0 = 0, g0 = 0, tire = false, appui = false, avant = false;
      b.addEventListener('pointerdown', (e) => {
        const a = actuel(); appui = true; tire = false; x0 = e.clientX; avant = a.inst.enPause();
        g0 = a.histo ? a.histo.bornes().ici : 0;
        try { b.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      });
      b.addEventListener('pointermove', (e) => {
        const a = actuel();
        if (!appui || !a.histo) return;
        const dx = e.clientX - x0;
        if (!tire && dx > -14) return;
        if (!tire) { tire = true; glisse = true; a.inst.pause(true); bas.classList.add('tire'); }
        const bornes = a.histo.bornes();
        a.histo.aller(g0 + (dx / 220) * Math.max(60, bornes.max - bornes.min), a.inst.moteur.type !== 'lenia');
        curseur.min = bornes.min; curseur.max = Math.max(bornes.min + 1, bornes.max); curseur.value = a.inst.moteur.generation;
        tIci.textContent = 'gén. ' + a.inst.moteur.generation;
      });
      const fin = (e) => {
        if (!appui) return;
        appui = false;
        const a = actuel();
        if (tire) { glisse = false; bas.classList.remove('tire'); a.histo.aller(a.inst.moteur.generation, true); }
        else if (e.type === 'pointerup') a.inst.pause(!avant);
        tire = false; majPause(true);
      };
      b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', fin);
      b.addEventListener('click', (e) => { if (e.detail === 0) { const a = actuel(); a.inst.pause(!a.inst.enPause()); majPause(true); } });   // clavier
    }

    const outilDeDessin = (liste) => liste.find((o) => ['pinceau', 'fil', 'matiere'].includes(o.id)) || liste[1] || liste[0];
    function dessiner(oui) {
      const a = actuel(), liste = a.inst.outils ? a.inst.outils() : [];
      if (!liste.length || courant === 'destins') return;    // les destins n'ont pas d'outil de dessin : le premier bascule la vue
      a.dessin = oui;
      a.inst.outil((oui ? outilDeDessin(liste) : liste[0]).id);
      E.fermerFeuille(); E.reveiller(); majBarre();
      if (oui) E.toast('Dessine avec le doigt. « Fini » pour regarder.');
    }
    function majBarre() {
      const a = actuel(); if (!a) return;
      const i = a.inst;
      barre.innerHTML = ''; outils.innerHTML = '';
      btnCouvercle = bouton(barre, IC.couvercle, 'Le couvercle : voir la loi', () => C.basculer(), { cls: 'lo-couvercle-bouton', texte: 'Couvercle' });
      btnCouvercle.setAttribute('aria-pressed', String(!!(C && C.ouvert)));
      btnCouvercle.disabled = !(i.moteur && i.moteur.loi);
      const sansMoteur = !(i.moteur && i.moteur.pas);
      if (courant === 'destins') bouton(barre, IC.rejumeler, 'Rendre les deux mondes identiques', () => { i.outil('jumeler'); majBarre(); }, { texte: 'Rejumeler' }).disabled = sansMoteur;
      else bouton(barre, IC.copier, 'Copier l’aquarium', () => copier(), { texte: 'Copier' }).disabled = sansMoteur;
      btnPause = bouton(barre, '', 'Pause', null, { cls: 'lo-pause' }); btnPause.disabled = sansMoteur; brancherPause(btnPause); majPause(true);
      bouton(barre, IC.plus, 'Plus de commandes', menu);
      if (a.dessin && courant !== 'destins' && i.outils) {
        bouton(outils, IC.fini, 'Fini de dessiner', () => dessiner(false), { cls: 'lo-fini', texte: 'Fini' });
        i.outils().slice(1).forEach((o) => bouton(outils, o.icone || esc(o.nom), o.nom, () => { i.outil(o.id); majBarre(); }).setAttribute('aria-pressed', String(!!o.actif)));
      }
    }
    /* tout le reste tient dans une feuille */
    function menu() {
      const a = actuel(), i = a.inst, boite = el('div', 'lo-menu');
      const item = (icone, nom, fn, o) => { const b = bouton(boite, icone, nom, fn, Object.assign({ cls: 'lo-item', texte: nom }, o)); return b; };
      if (courant !== 'destins' && i.outils && i.outils().length > 1) item(IC.dessiner, a.dessin ? 'Fini de dessiner' : 'Dessiner', () => dessiner(!a.dessin));
      if (i.prelever && i.outils().some((o) => o.id === 'greffon')) item(IC.destins, 'Le greffon', () => { a.dessin = true; E.fermerFeuille(); i.outil('greffon'); majBarre(); });
      if (i.moteur && i.moteur.pas) item(IC.pas, 'Un pas', () => { E.fermerFeuille(); i.pause(true); i.avancer(1); a.histo && a.histo.suivre(); majPause(true); });
      if (i.prereglages().length) item(IC.departs, 'Départs', () => E.feuille('Départs', N.departs(i, () => { a.histo && a.histo.vider(); patienter(a); E.fermerFeuille(); a.dessin = false; majBarre(); })));
      if (i.reglages().length) item(IC.reglages, 'Réglages de ce monde', () => E.feuille('Réglages de ce monde', N.panneau(reglant(a, courant), ['temps', 'outil', 'matiere', 'avance'])));
      if (courant === 'destins' && i.outils) item(IC.superposer, 'Superposer les deux mondes', () => { i.outil('superpose'); E.fermerFeuille(); });
      if (son) { const s = item(son.actif() ? IC.son : IC.muet, son.actif() ? 'Son : oui' : 'Son : non', () => { son.basculer(); E.fermerFeuille(); E.toast(son.actif() ? 'Le son suit ce qui naît sur la ligne de lecture.' : 'Silence.'); }); s.setAttribute('aria-pressed', String(son.actif())); }
      if (LO.spectacle) item(IC.nuit, 'Le grand aquarium de nuit', () => { E.fermerFeuille(); LO.spectacle.lancer(app); });
      item(IC.aide, 'Comment ça marche', () => E.feuille('L’Aquarium', AIDE));
      if (window.SOCLE && window.SOCLE.plein && window.SOCLE.plein.disponible()) item(IC.plein, 'Plein écran', () => { window.SOCLE.plein.basculer(); E.fermerFeuille(); });
      item(IC.outils, 'Réglages généraux', () => E.ouvrirReglages());
      E.feuille('Plus', boite);
    }

    let toilePrete = null;
    function creerBanc(id) {
      const hote = el('div', 'lo-hote'); hote.hidden = true; scene.appendChild(hote);
      if (id === 'menagerie' && toilePrete) { hote.toilePrete = toilePrete; toilePrete = null; }
      if (pretes[id]) { hote.toilePrete = pretes[id].toile; delete pretes[id]; }
      const v = { hote, inst: null, histo: null, dessin: false, veille: { quand: 0, noirs: 0, erreurs: 0, secours: null, averti: false } };
      vivants[id] = v;
      const ctx = N.creerCtx({
        son: { jouer: (genre, o) => son && son.jouer(genre, o) }, marges,
        emettre(type) {
          if (type === 'action' && v.histo) v.histo.noter(true);
          else if (type === 'geste') { if (v.histo) v.histo.geste(); }
          else if (type === 'neuf') { if (v.histo) v.histo.vider(); patienter(v); }
          else if (type === 'reglages' && courant === id && v.inst) majBarre();
        },
        toast: (t) => E.toast(t, 3600),
        feuille: (t, n) => { voileSourd = true; return E.feuille(t, n); }, fermerFeuille: () => E.fermerFeuille()
      });
      ctx.qualite.regler(niveau(), E.echelle());
      qualites.push(ctx.qualite);
      hote.hidden = false;
      try { v.inst = bancs[id].creer(hote, ctx); }
      catch (x) { console.warn(x); hote.innerHTML = ''; v.inst = bouchon(id, COURTS[id], 'Ce monde n’a pas pu s’ouvrir sur cet appareil.').creer(hote); }
      if (v.inst.moteur && v.inst.moteur.instantane) v.histo = N.historique({ moteur: () => v.inst.moteur, tous: v.inst.moteur.type === 'lenia' ? 64 : 160 });
      v.veille.quand = performance.now() + 1500;
      return v;
    }
    /* le veilleur : une image restée noire ou uniforme alors que le monde vit, ou un dessin qui échoue, ne reste pas muet */
    function veiller(v, now) {
      const q = v.veille;
      if (q.secours) { q.secours.peindre(now); return; }
      const secourir = () => { console.warn('dessin indisponible : vue de secours'); q.secours = vueDeSecours(v, 'L’image détaillée ne s’affiche pas sur cet appareil : voici une vue simple.'); q.secours.peindre(now); };
      if (q.erreurs > 8) return secourir();
      if (now < q.quand || v.inst.enPause()) return;
      /* une feuille couvre le monde (le banc peut se reposer), ou rien n'a été redessiné cette fois : on jugera plus tard */
      const toiles = [...v.hote.querySelectorAll('canvas')];
      if (C.ouvert || E.racine.querySelector('.e-feuille.ouvert') || !toiles.some((c) => N.dessins.has(c) || N.rates.has(c))) return;
      q.quand = now + (q.noirs ? 1600 : 5000);
      const lumiere = N.lumiere(v.hote);
      if (!lumiere) return;
      if (!q.averti && [...v.hote.querySelectorAll('canvas')].some((c) => N.rates.has(c))) { q.averti = true; E.toast('Une partie de l’image ne peut pas s’afficher sur cet appareil.', 6000); }
      if (lumiere.ecart >= 1.5) { q.noirs = 0; return; }
      const m = v.inst.moteur;
      let vide = false;
      try { vide = !!(m && m.masse && !(m.masse() > 0)); } catch (e) { /* un moteur muet n'est pas un monde vide */ }
      if (vide) q.noirs = 0; else if (++q.noirs >= 3) secourir();
    }
    function patienter(v) { v.veille.quand = performance.now() + 4000; v.veille.noirs = 0; }
    function tailler() { const a = actuel(); if (a) a.inst.taille(a.hote.clientWidth || window.innerWidth, a.hote.clientHeight || window.innerHeight, window.devicePixelRatio || 1); }
    /* un monde jamais ouvert : ses programmes se compilent d'abord, sur sa future toile, pendant que l'ancien reste vivant */
    const pretes = {};
    const AUTOMATE = (genre) => () => [...LO.programmesAutomate(), ...LO.matieres[genre].programmes()];
    const A_PREPARER = {
      jardin: [AUTOMATE('automate'), { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }],
      damier: [AUTOMATE('wireworld'), { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }],
      destins: [() => [...LO.programmesDestins(), ...LO.programmesAutomate(), ...LO.matieres.automate.programmes()], { alpha: false, antialias: false, preserveDrawingBuffer: false }]
    };
    function preparerBanc(id, urgent) {
      let p = pretes[id];
      if (p || vivants[id] || !A_PREPARER[id] || !bancs[id] || !(window.VGL && window.VGL.preparer)) return p;
      try {
        const c = document.createElement('canvas'), g = c.getContext('webgl2', A_PREPARER[id][1]);
        if (g) p = pretes[id] = { toile: c, gl: g, w: window.VGL.preparer(g, A_PREPARER[id][0](), { urgent }) };
      } catch (e) { console.warn(e); }
      return p;
    }
    let attendu = null;
    function aller(id, suite) {
      attendu = id;
      const p = !vivants[id] && preparerBanc(id, true);
      if (!p) { const v = ouvrir(id); if (suite) suite(v); return; }
      if (p.w.fini) { const v = ouvrir(id); if (suite) suite(v); return; }
      p.w.presser();
      majOnglets(id);
      p.w.promesse.then(() => window.VGL.apres(p.gl, 1500)).then(() => {
        if (attendu !== id) return;
        const v = ouvrir(id); if (suite) suite(v);
      });
    }
    function ouvrir(id) {
      attendu = id;
      if (C) C.fermer();
      if (id === courant) return actuel();
      const avant = actuel();
      if (avant) { avant.inst.actif(false); avant.hote.hidden = true; }
      courant = id;
      const v = vivants[id] || creerBanc(id);
      v.hote.hidden = false; v.inst.actif(true); patienter(v); tailler(); majBarre(); majOnglets();
      return v;
    }
    /* copier : les destins reçoivent le monde tel qu'il est, avec sa matière et son cadrage, et se dédoublent */
    function copier(depuis) {
      const a = actuel();
      const etat = depuis || (a.inst.moteur && a.inst.moteur.etat && a.inst.etat());
      if (!etat) return;
      aller('destins', (d) => {
        d.inst.restaurer({ moteur: etat.moteur, style: etat.style, vue: etat.vue, naissance: true });
        if (d.histo) d.histo.vider();
        majBarre(); E.reveiller();
      });
    }
    const majOnglets = (id) => E.racine.querySelectorAll('.e-onglet').forEach((b, i) => b.setAttribute('aria-selected', String(ORDRE[i] === (id || courant))));

    /* un réglage de loi modifie l'histoire : on l'encadre pour que le temps reste exact (les destins le font eux-mêmes) */
    let loiT = 0;
    function reglant(v, id) {
      return {
        reglages: () => v.inst.reglages(),
        regler(cle, val) {
          const r = v.inst.reglages().find((x) => x.cle === cle);
          const loi = id !== 'destins' && v.histo && ((r && r.groupe === 'loi') || cle === 'bord');
          if (loi) { if (!loiT) v.histo.geste(); else clearTimeout(loiT); }
          v.inst.regler(cle, val);
          if (loi) loiT = setTimeout(() => { loiT = 0; v.histo.noter(true); }, 300);
        }
      };
    }

    /* le juge de qualité : seul l'écran change de définition, jamais les grilles */
    let autoNiveau = 'normal', autoEchelle = 1;
    const niveau = () => { const q = E ? E.qualite() : 'auto'; return q === 'haute' ? 'beau' : q === 'eco' ? 'eco' : q === 'moyenne' ? 'normal' : autoNiveau; };
    function appliquerQualite() {
      if (!E) return;
      /* en automatique, jamais sous 0,7 : en dessous, les cellules deviennent une bouillie */
      const echelle = E.qualite() === 'auto' ? Math.max(0.7, autoEchelle * (autoNiveau === 'eco' ? 0.8 : 1)) : E.echelle();
      qualites.forEach((q) => q.regler(niveau(), echelle));
      tailler();
    }

    const onglets = ORDRE.map((id) => ({ id, nom: COURTS[id], icone: IC[id], action: () => aller(id) }));
    if (LO.carnet) onglets.push({ id: 'carnet', nom: COURTS.carnet, icone: IC.carnet, action: () => { if (C) C.fermer(); LO.carnet.ouvrir(app); } });
    E = window.ECRIN.creer({
      hote: document.body, cle: 'lois', titre: 'L’Aquarium des lois minuscules', peau: 'discrete', delai: 12,
      medaillon: false, plein: false, reglages: false, onglets,
      qualite: { change: () => appliquerQualite() }
    });
    E.racine.classList.add('lo-ecrin');
    {
      const panneau = E.racine.querySelector('.e-feuille');
      let vidage = 0;
      new MutationObserver(() => {
        clearTimeout(vidage);
        if (!panneau.classList.contains('ouvert')) vidage = setTimeout(() => { if (!panneau.classList.contains('ouvert')) panneau.querySelector('.e-corps').textContent = ''; }, 380);
      }).observe(panneau, { attributes: true, attributeFilter: ['class'] });
    }
    E.ui.appendChild(bas);
    E.racine.insertBefore(poignee, E.racine.querySelector('.e-voile'));
    const app = {
      E, instance: () => actuel().inst, reglant: () => reglant(actuel(), courant), historique: () => actuel().histo || { geste() {}, noter() {}, suivre() {} }, banc: () => courant, def: (id) => bancs[id],
      ouvrir: (id) => ouvrir(id), aller, copier, toast: (t, ms) => E.toast(t, ms), reduit, majBarre: () => majBarre(),
      /* le spectacle prend tout l'écran : les bancs dorment pendant ce temps */
      endormir(oui) { endormi = !!oui; const a = actuel(); if (a) { a.inst.actif(!oui); a.hote.hidden = !!oui; if (!oui) tailler(); } if (C) C.fermer(); },
      decalage: () => parseInt(actuel().hote.style.left, 10) || 0,
      surCouvercle(o) {
        degager(o);
        E.racine.classList.toggle('lo-sous-couvercle', o);
        if (btnCouvercle) btnCouvercle.setAttribute('aria-pressed', String(o));
        E.reveiller(); majPause();
      }
    };
    /* le couvercle vit entre le monde et les commandes */
    const couche = el('div', 'lo-couche'); E.racine.insertBefore(couche, E.ui);
    C = creerCouvercle(couche, app);
    if (LO.son) son = LO.son.creer(app, couche);
    /* la poignée répond quand le doigt se lève : au toucher l'interface se réveille, la poignée s'efface, et le « clic »
       qui suit tomberait sur ce qu'il y a dessous (il est retenu). Le clavier, lui, passe par le clic. */
    poignee.addEventListener('pointerup', (e) => { if (e.button > 0) return; voileSourd = true; E.reveiller(); C.ouvrir(); });
    poignee.addEventListener('click', (e) => { if (e.detail === 0) { E.reveiller(); C.ouvrir(); } });
    if (window.SOCLE && window.SOCLE.retour) window.SOCLE.retour.ajouter(() => C.fermer());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') C.fermer(); });

    window.addEventListener('resize', tailler);
    if (window.QUALITE) juge = window.QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-lois', surChange(n, i) { autoNiveau = n; autoEchelle = i.echelle; appliquerQualite(); } });
    if (juge) { autoNiveau = juge.niveau; autoEchelle = juge.echelle; }

    /* le premier monde s'ouvre quand ses programmes sont compilés (VGL.preparer) : la page reste vivante pendant ce temps */
    const lancer = () => {
    if (!courant) ouvrir('menagerie');
    appliquerQualite();
    /* à l'ouverture : le monde seul, et une poignée discrète. Le premier toucher réveille l'interface. */
    E.racine.classList.add('repos');

    let majT = 0;
    boucle = (window.SOCLE && window.SOCLE.boucle ? window.SOCLE.boucle : (f) => { let p = 0; const pas = (t) => { f(p ? Math.min(0.5, (t - p) / 1000) : 0.016, t); p = t; requestAnimationFrame(pas); }; return { demarrer: () => requestAnimationFrame(pas) }; })((dt, t) => {
      if (endormi) return;
      const a = actuel();
      if (t >= a.veille.quand && !a.veille.secours) for (const c of a.hote.querySelectorAll('canvas')) N.dessins.delete(c);
      try { a.inst.image(t / 1000, dt); a.veille.erreurs = 0; }
      catch (e) { if (!a.veille.erreurs) console.error(e); a.veille.erreurs++; }
      veiller(a, t);
      if (juge) juge.image();
      if (a.histo) a.histo.suivre();
      C.suivre();
      if (son) son.suivre(a.inst, t);
      if (t - majT > 180) {
        majT = t;
        const b = a.histo && !glisse ? a.histo.bornes() : null;
        temps.style.visibility = a.histo ? '' : 'hidden';
        if (b) { curseur.min = b.min; curseur.max = Math.max(b.min + 1, b.max); curseur.value = b.ici; tIci.textContent = 'gén. ' + b.ici; }
        majPause();
      }
    }, { max: 0.5 });
    boucle.demarrer();
    /* au repos, les autres mondes se préparent l'un après l'autre */
    ['jardin', 'damier', 'destins'].forEach((id, i) => setTimeout(() => preparerBanc(id, false), 4000 + 2500 * i));
    window.__lo = {
      ouvrir, aller, copier, couvercle: C, ecrin: E, app, son, dessiner,
      get banc() { return courant; }, get instance() { return actuel().inst; }, get historique() { return actuel().histo; }
    };
    };
    let w = null, gl = null;
    try {
      const c = document.createElement('canvas');
      gl = window.VGL && window.VGL.preparer && c.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
      if (gl) { toilePrete = c; w = window.VGL.preparer(gl, [...LO.programmesLenia(), ...LO.matieres.lenia.programmes()], { urgent: true }); }
    } catch (e) { console.warn(e); }
    if (w) w.promesse.then(() => window.VGL.apres(gl, 1500)).then(lancer); else lancer();
    return app;
  };
})(window.LO);
