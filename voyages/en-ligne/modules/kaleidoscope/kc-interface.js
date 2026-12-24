/* La Cathédrale de poche · interface : gestes, lunette de laiton, menu des espaces, tiroirs, poignée du recul.
   Tout s'efface après quelques secondes ; un toucher la rappelle. */
(function () {
  'use strict';
  const KC = window.KC;
  const d = document;
  const NS = 'http://www.w3.org/2000/svg';

  const NOMS_CHARGE = { eclats: ['Éclats', 'verre coulé'], perles: ['Perles', 'billes et cabochons'], huile: ['Huile', 'gouttes lentes'], doreur: ['Doreur', 'feuille et métal'], phosphore: ['Phosphore', 'lumière froide'] };
  const ICONES = {
    verre: '<path d="M7 4h10l4 5-9 11L3 9z"/><path d="M3 9h18M7 4l5 16 5-16"/>',
    miroirs: '<path d="M12 21 4 4M12 21l8-17M8 12l4-4 4 4"/>',
    ouvrir: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',
    promenade: '<path d="M8.5 15.5c-2.2 0-4-1.6-4-3.5s1.8-3.5 4-3.5c3.5 0 3.5 7 7 7 2.2 0 4-1.6 4-3.5s-1.8-3.5-4-3.5c-3.5 0-3.5 7-7 7z"/>',
    orgue: '<path d="M5 20V8M9.5 20V4M14.5 20V6M19 20V10M3 20h18"/>',
    plus: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    son: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5c1.4 2 1.4 5 0 7M19 6c2.8 3.4 2.8 8.6 0 12"/>',
    muet: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
    jour: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
    nuit: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    photo: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    aide: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.8 2.1c-.8.5-1.3 1-1.3 2M12 17h.01"/>',
    fermer: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  const icone = (n) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONES[n] + '</svg>';

  let halo, couche, lunette, haut, dock, feuille, poignee, barreNef, ouvertBas, contour, toastEl;
  const boutonEspace = {};
  let feuilleOuverte = null, minuteurRepos = 0, minuteurToast = 0, souhait = null;

  function el(tag, classe, html) { const e = d.createElement(tag); if (classe) e.className = classe; if (html != null) e.innerHTML = html; return e; }
  function bouton(classe, html, action, nom) {
    const b = el('button', classe, html); b.type = 'button';
    if (nom) { b.setAttribute('aria-label', nom); b.title = nom; }
    b.addEventListener('click', (ev) => { reveiller(); action(ev, b); });
    return b;
  }

  // ---------- repos ----------
  function reveiller() {
    d.body.classList.remove('repos');
    clearTimeout(minuteurRepos);
    minuteurRepos = setTimeout(() => { if (feuilleOuverte || KC.etat.ouvert) reveiller(); else d.body.classList.add('repos'); }, 7000);
  }
  function toast(texte) {
    toastEl.textContent = texte; toastEl.classList.add('on');
    clearTimeout(minuteurToast); minuteurToast = setTimeout(() => toastEl.classList.remove('on'), 2600);
  }

  // ---------- espaces ----------
  function aller(espace) {
    fermerFeuille();
    KC.regler({ ouvert: false });
    if (espace === 'tube') { souhait = null; if (KC.etat.espace === 'neon' || KC.etat.espace === 'bain') KC.regler({ espace: 'tube' }); else if (KC.etat.recul > 0) KC.regler({ espace: 'nef' }); KC.recul.viser(0); }
    else if (espace === 'neon' || espace === 'bain') { souhait = null; KC.recul.viser(0); KC.regler({ recul: 0, espace }); }
    else { souhait = espace; KC.regler({ espace: 'nef' }); KC.recul.viser(1); }
  }
  function suivreEspace() {
    const e = KC.etat;
    if (e.espace === 'neon' || e.espace === 'bain') return;
    if (souhait === 'lanterne' && e.recul >= 1) { souhait = null; KC.regler({ espace: 'lanterne' }); }
    if (e.recul > 0 && e.espace === 'tube') KC.regler({ espace: 'nef' });
    else if (e.recul === 0 && e.espace === 'nef' && KC.recul.cible === 0) KC.regler({ espace: 'tube' });
  }

  // ---------- feuilles ----------
  function fermerFeuille() { if (!feuilleOuverte) return false; feuilleOuverte = null; feuille.classList.remove('on'); reveiller(); return true; }
  function ouvrirFeuille(nom, titre, remplir) {
    if (feuilleOuverte === nom) return fermerFeuille();
    feuilleOuverte = nom;
    feuille.textContent = '';
    const tete = el('div', 'kc-tete', '<h2>' + titre + '</h2>');
    tete.appendChild(bouton('kc-rond', icone('fermer'), fermerFeuille, 'Fermer'));
    const corps = el('div', 'kc-corps');
    feuille.append(tete, corps);
    remplir(corps);
    feuille.classList.add('on');
    reveiller();
  }
  function rangee(parent, titre) {
    if (titre) parent.appendChild(el('h3', null, titre));
    const r = el('div', 'kc-rangee'); parent.appendChild(r); return r;
  }
  function choisir(rang, b) { for (const x of rang.children) x.classList.toggle('actif', x === b); }
  function curseur(parent, titre, min, max, pas, valeur, lire, ecrire) {
    const l = el('label', 'kc-curseur', '<span>' + titre + '</span><output></output>');
    const i = el('input'); i.type = 'range'; i.min = min; i.max = max; i.step = pas; i.value = valeur;
    const o = l.querySelector('output'), maj = () => { o.textContent = lire(+i.value); };
    i.addEventListener('input', maj); i.addEventListener('change', () => ecrire(+i.value)); maj();
    l.appendChild(i); parent.appendChild(l);
  }

  function verrerie(c) {
    const ch = rangee(c, 'Dans la chambre');
    for (const id of KC.CHARGES) {
      const b = bouton('kc-choix' + (KC.etat.charge === id ? ' actif' : ''), '<b>' + NOMS_CHARGE[id][0] + '</b><small>' + NOMS_CHARGE[id][1] + '</small>', () => { KC.regler({ charge: id }); choisir(ch, b); });
      ch.appendChild(b);
    }
    const pa = rangee(c, 'Couleurs');
    for (const id in KC.PALETTES) {
      const p = KC.PALETTES[id];
      const b = bouton('kc-choix kc-teintes' + (KC.etat.palette === id ? ' actif' : ''), '<span>' + p.hex.slice(0, 5).map((h) => '<i style="background:' + h + '"></i>').join('') + '</span><small>' + p.nom + '</small>', () => { KC.regler({ palette: id }); choisir(pa, b); });
      pa.appendChild(b);
    }
    curseur(c, 'Nombre de pièces', 8, 70, 1, KC.etat.nombre, (v) => String(v), (v) => KC.regler({ nombre: v }));
  }

  /* vignette dessinée d'après le montage lui-même */
  function vignette(m) {
    const s = d.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '-24 -24 48 48'); s.setAttribute('aria-hidden', 'true');
    const lignes = [];
    const droite = (x1, y1, x2, y2) => lignes.push('M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'L' + x2.toFixed(1) + ' ' + y2.toFixed(1));
    let plein = '';
    if (m.type === 'rosace') {
      const n = 2 * m.n;
      for (let i = 0; i < n; i++) {
        const a = (i + 0.5) * 2 * Math.PI / n + Math.PI / 2, b = a + 2 * Math.PI / n;
        droite(0, 0, 22 * Math.cos(a), 22 * Math.sin(a));
        if (i % 2 === 0) plein += 'M0 0L' + (22 * Math.cos(a)).toFixed(1) + ' ' + (22 * Math.sin(a)).toFixed(1) + 'A22 22 0 0 1 ' + (22 * Math.cos(b)).toFixed(1) + ' ' + (22 * Math.sin(b)).toFixed(1) + 'Z';
      }
    } else if (m.type === 'triangle') {
      const familles = m.angles.join() === '60,60,60' ? [[0, 11], [60, 11], [120, 11]] : m.angles.join() === '90,45,45' ? [[0, 12], [90, 12], [45, 17], [135, 17]] : [[0, 14], [60, 14], [120, 14], [30, 8], [90, 8], [150, 8]];
      for (const [ang, pas] of familles) {
        const t = ang * Math.PI / 180, u = Math.cos(t), v = Math.sin(t);
        for (let k = -3; k <= 3; k++) { const o = k * pas; if (Math.abs(o) >= 22) continue; const l = Math.sqrt(484 - o * o); droite(-v * o - u * l, u * o - v * l, -v * o + u * l, u * o + v * l); }
      }
    } else if (m.type === 'carre') {
      for (let k = -1.5; k <= 1.5; k++) { const o = k * 11, l = Math.sqrt(484 - o * o); droite(o, -l, o, l); droite(-l, o, l, o); }
    } else {
      for (const k of [0.35, 0.72]) lignes.push('M0 -22A' + (22 * k) + ' 22 0 0 1 0 22A' + (22 * k) + ' 22 0 0 1 0 -22', 'M-22 0A22 ' + (22 * k) + ' 0 0 1 22 0A22 ' + (22 * k) + ' 0 0 1 -22 0');
    }
    s.innerHTML = (plein ? '<path class="p" d="' + plein + '"/>' : '') + '<path d="' + lignes.join('') + '"/><circle r="22"/>';
    return s;
  }
  function miroirs(c) {
    const tous = [];
    for (const f of KC.FAMILLES) {
      const r = rangee(c, f.nom + ' <small>' + f.aide + '</small>');
      for (const m of KC.MONTAGES.filter((x) => x.famille === f.id)) {
        const b = bouton('kc-choix kc-montage' + (KC.etat.montage === m.id ? ' actif' : ''), '<b>' + m.court + '</b>', () => { KC.regler({ montage: m.id }); for (const x of tous) x.classList.toggle('actif', x === b); }, m.nom);
        b.prepend(vignette(m)); r.appendChild(b); tous.push(b);
      }
    }
    curseur(c, 'Lumière perdue à chaque reflet', 0, 0.2, 0.01, KC.etat.perte, (v) => Math.round(v * 100) + ' %', (v) => KC.regler({ perte: v }));
  }

  const duree = (s) => Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + String(Math.round(s % 60)).padStart(2, '0') : '');
  function nuit(c) {
    if (!KC.nuit || !KC.nuit.MOUVEMENTS) { c.appendChild(el('p', null, 'La Nuit des verriers arrive bientôt.')); return; }
    const r = rangee(c, 'La Nuit des verriers');
    KC.nuit.MOUVEMENTS.forEach((m, i) => r.appendChild(bouton('kc-choix', '<b>' + m.nom + '</b><small>' + duree(m.duree) + '</small>', () => { fermerFeuille(); KC.nuit.demarrer(i); })));
    if (KC.nuit.actif) r.appendChild(bouton('kc-choix', '<b>Arrêter</b>', () => { KC.nuit.arreter(); fermerFeuille(); }));
  }

  function photographier() {
    KC.capturer((toile) => {
      const url = toile.toDataURL('image/png');
      if (window.SOCLE && SOCLE.exporter) SOCLE.exporter(url, 'cathedrale-de-poche.png').then((r) => { if (r === false) toast('La photo n’a pas pu être enregistrée.'); });
    });
  }
  function garder() {
    KC.capturer((toile) => {
      const v = d.createElement('canvas'); v.width = v.height = 128;
      const c = Math.min(toile.width, toile.height);
      v.getContext('2d').drawImage(toile, (toile.width - c) / 2, (toile.height - c) / 2, c, c, 0, 0, 128, 128);
      KC.sauvegarde.garder(v.toDataURL('image/jpeg', 0.75)).then((id) => { toast(id ? 'Composition gardée.' : 'Sauvegarde indisponible ici.'); if (feuilleOuverte === 'plus') { fermerFeuille(); ouvrirPlus(); } });
    });
  }
  const ouvrirPlus = () => ouvrirFeuille('plus', 'Mes compositions', (c) => {
    const r = rangee(c);
    r.appendChild(bouton('kc-choix', '<b>Garder celle-ci</b>', garder));
    r.appendChild(bouton('kc-choix', '<b>Exporter</b>', () => KC.sauvegarde.exporter()));
    const fichier = el('input'); fichier.type = 'file'; fichier.accept = '.json,application/json'; fichier.hidden = true;
    fichier.addEventListener('change', () => { const f = fichier.files[0]; if (f) KC.sauvegarde.importer(f).then(() => { toast('Importé.'); fermerFeuille(); ouvrirPlus(); }, (e) => toast(e.message)); });
    r.appendChild(bouton('kc-choix', '<b>Importer</b>', () => fichier.click()));
    c.appendChild(fichier);
    const liste = el('div', 'kc-liste'); c.appendChild(liste);
    KC.sauvegarde.liste().then((l) => {
      if (!l.length) { liste.appendChild(el('p', null, 'Rien pour l’instant. Garde une image qui te plaît : tu la retrouveras ici.')); return; }
      for (const x of l) {
        const ligne = el('div', 'kc-ligne');
        const b = bouton('kc-compo', '<span></span>', () => KC.sauvegarde.charger(x.id).then((ok) => { if (ok) { fermerFeuille(); aller('tube'); } else toast('Composition illisible.'); }));
        if (x.vignette && /^data:image\//.test(x.vignette)) { const i = el('img'); i.alt = ''; i.src = x.vignette; b.prepend(i); }
        b.querySelector('span').textContent = x.nom;
        ligne.append(b, bouton('kc-rond', icone('fermer'), () => KC.sauvegarde.supprimer(x.id).then(() => ligne.remove()), 'Supprimer'));
        liste.appendChild(ligne);
      }
    });
  });

  const aide = (c) => {
    c.appendChild(el('div', 'kc-texte',
      '<p><b>Tourne le tube</b> en glissant autour du centre. <b>Touche</b> le verre pour le secouer. Deux doigts qui s’écartent grossissent l’image ; deux doigts qui se rapprochent, ou la poignée de cuivre, te font reculer jusqu’à la cathédrale.</p>' +
      '<p><b>Deux touches rapides</b> : plein écran, et retour à la lunette. Le son s’éveille à ton premier toucher.</p>' +
      '<p>« La Cathédrale de poche », module de Voyages. Tout est calculé sur ton appareil, sans connexion. Polices Gelasio et Atkinson Hyperlegible (licence SIL OFL). Six images (objets, verre, pierre, dallage, laiton et cuir, chœur) générées pour l’atelier.</p>'));
  };

  // ---------- la pièce retrouvée : la nef la désigne, on la montre dans le tube avec tous ses reflets ----------
  let trouve = null;
  function retrouver(ev) {
    const p = ev && ev.piece, q = ev && ev.cellule;
    if (!p || !q) return;
    // point touché, noté dans le repère de la pièce : il la suit si elle bouge
    const x = q.x !== undefined ? q.x : q[0], y = q.y !== undefined ? q.y : q[1];
    const c = Math.cos(p.a || 0), s = Math.sin(p.a || 0);
    trouve = { p, u: c * (x - p.x) + s * (y - p.y), v: -s * (x - p.x) + c * (y - p.y), image: ev.image, montage: KC.etat.montage, t: 0 };
  }
  function oublier() {
    if (!trouve) return;
    const montree = trouve.t > 0;
    trouve = null; halo.textContent = ''; halo.style.display = 'none';
    if (montree && !doigts.size) KC.regler({ main: false });
  }
  function majHalo(dt) {
    if (!trouve) return;
    const e = KC.etat;
    if (e.recul > 0 || e.espace !== 'tube' || e.ouvert) { if (trouve.t > 0 || KC.recul.cible > 0) oublier(); return; }
    if (e.montage !== trouve.montage || !KC.pieces.liste.includes(trouve.p)) { oublier(); return; }
    if (trouve.t === 0) toast('La voici, avec tous ses reflets.');
    trouve.t += dt;
    if (trouve.t > 6) { oublier(); return; }
    if (!e.main) KC.regler({ main: true }); // la promenade attend le temps qu'on la voie
    const p = trouve.p, c = Math.cos(p.a || 0), s = Math.sin(p.a || 0);
    let pts = KC.miroirs.copies ? KC.miroirs.copies(p.x + c * trouve.u - s * trouve.v, p.y + s * trouve.u + c * trouve.v, e.plein ? 2.4 : 1.05) : [];
    if (!pts.length && trouve.image) pts = [[trouve.image.x !== undefined ? trouve.image.x : trouve.image[0], trouve.image.y !== undefined ? trouve.image.y : trouve.image[1]]];
    const K = KC.miroirs.echelle ? KC.miroirs.echelle() : 1;
    const v = KC.vueTube(), k = 1 / KC.vue.dpr, R = v.R * k, cx = v.cx * k, cy = (KC.vue.h - v.cy) * k;
    const cr = Math.cos(e.angle), sr = Math.sin(e.angle);
    const rayon = Math.max(9, (Math.min(0.13, p.r || 0.08) / K) * R) * (1 + 0.16 * Math.sin(trouve.t * 5));
    while (halo.childElementCount < pts.length) halo.appendChild(d.createElementNS(NS, 'circle'));
    while (halo.childElementCount > pts.length) halo.lastChild.remove();
    pts.forEach(([x, y], i) => {
      const o = halo.children[i], dedans = !v.rd || Math.hypot(x, y) * v.R <= v.rd;
      o.setAttribute('cx', (cx + R * (cr * x - sr * y)).toFixed(1)); o.setAttribute('cy', (cy - R * (sr * x + cr * y)).toFixed(1));
      o.setAttribute('r', dedans ? rayon.toFixed(1) : 0);
    });
    halo.style.display = 'block';
    halo.style.opacity = Math.min(1, trouve.t * 3, (6 - trouve.t) * 1.2).toFixed(2);
  }

  // ---------- chambre ouverte ----------
  function basculerOuvert() {
    fermerFeuille();
    if (KC.etat.ouvert) { KC.regler({ ouvert: false }); return; }
    if (KC.etat.recul > 0 || KC.etat.espace !== 'tube') { toast('Reviens d’abord au tube.'); return; }
    KC.regler({ ouvert: 'chambre' });
  }
  function majContour() {
    const e = KC.etat;
    if (e.ouvert !== 'chambre' || !KC.miroirs.domaine) { contour.style.display = 'none'; return; }
    const v = KC.vueOuverte(), k = 1 / KC.vue.dpr, cx = v.cx * k, cy = (KC.vue.h - v.cy) * k, R = v.R * k;
    const c = Math.cos(e.angle), s = Math.sin(e.angle);
    const pts = KC.miroirs.domaine().map(([x, y]) => (cx + R * (c * x - s * y)).toFixed(1) + ',' + (cy - R * (s * x + c * y)).toFixed(1)).join(' ');
    contour.style.display = 'block';
    contour.firstChild.setAttribute('points', pts);
    const rond = contour.lastChild; rond.setAttribute('cx', cx); rond.setAttribute('cy', cy); rond.setAttribute('r', R + 3);
  }

  // ---------- gestes sur la toile ----------
  const doigts = new Map();
  let vitesse = 0, tourne = false, pince = null, dernierTap = null, attenteTap = 0, molette = 0;
  const enPx = (ev) => ({ x: ev.clientX * KC.vue.dpr, y: KC.vue.h - ev.clientY * KC.vue.dpr });
  const moduleEspace = () => {
    const e = KC.etat;
    if (e.espace === 'neon') return KC.neon;
    if (e.espace === 'bain') return KC.bain;
    if (e.ouvert === 'ecorche') return KC.ecorche;
    if (e.recul > 0 || e.espace !== 'tube') return KC.nef;
    return null;
  };
  const transmettre = (g) => { const m = moduleEspace(); return !!(m && m.geste && m.geste(g)); };
  const geste = (type, p, extra) => Object.assign({ type, x: p.x, y: p.y, dx: 0, dy: 0, echelle: 1, doigts: doigts.size, id: p.id }, extra);

  function secouerEn(x, y) {
    const e = KC.etat, v = e.ouvert ? KC.vueOuverte() : KC.vueTube();
    const u = (x - v.cx) / v.R, w = (y - v.cy) / v.R;
    if (v.rd && Math.hypot(x - v.cx, y - v.cy) > v.rd * 1.08) return;
    const c = Math.cos(e.angle), s = Math.sin(e.angle), ix = c * u + s * w, iy = -s * u + c * w;
    const q = e.ouvert ? [ix, iy] : KC.miroirs.replier(ix, iy);
    if (KC.physique && KC.physique.secouer) KC.physique.secouer(q[0], q[1], 0.6);
  }
  function tap(p) {
    const t = performance.now();
    if (dernierTap && t - dernierTap.t < 320 && Math.hypot(p.x - dernierTap.x, p.y - dernierTap.y) < 48 * KC.vue.dpr) {
      clearTimeout(attenteTap); dernierTap = null;
      const plein = !KC.etat.plein;
      KC.regler({ plein });
      if (window.SOCLE && SOCLE.plein && SOCLE.plein.disponible() && SOCLE.plein.actif() !== plein) SOCLE.plein.basculer();
      return;
    }
    dernierTap = { t, x: p.x, y: p.y };
    attenteTap = setTimeout(() => {
      if (feuilleOuverte) { fermerFeuille(); return; }
      reveiller();
      if (!transmettre(geste('tap', p)) && !moduleEspace()) secouerEn(p.x, p.y);
    }, 260);
  }

  function brancher(toile) {
    toile.addEventListener('contextmenu', (ev) => ev.preventDefault());
    toile.addEventListener('pointerdown', (ev) => {
      try { toile.setPointerCapture(ev.pointerId); } catch (e) { /* */ }
      if (KC.etat.recul === 0) oublier();
      const p = enPx(ev); p.id = ev.pointerId; p.x0 = p.x; p.y0 = p.y; p.t0 = ev.timeStamp; p.bouge = false; p.t = p.t0;
      doigts.set(ev.pointerId, p);
      vitesse = 0;
      if (doigts.size === 2) {
        const [a, b] = [...doigts.values()]; a.bouge = b.bouge = true;
        pince = { d0: Math.max(30, Math.hypot(a.x - b.x, a.y - b.y)), zoom0: KC.etat.zoom, recul0: KC.etat.recul };
        // le bain : le second doigt clôt le trait en cours, puis le pincement est à lui
        if (KC.etat.espace === 'bain') { transmettre(geste('fin', p)); transmettre(geste('pincer', p)); }
      } else if (!transmettre(geste('debut', p)) && !moduleEspace() && !KC.etat.ouvert) KC.regler({ main: true });
    });
    toile.addEventListener('pointermove', (ev) => {
      const p = doigts.get(ev.pointerId);
      if (!p) { if (ev.pointerType === 'mouse') reveiller(); return; }
      const n = enPx(ev), dx = n.x - p.x, dy = n.y - p.y, avant = { x: p.x, y: p.y };
      p.x = n.x; p.y = n.y;
      if (Math.hypot(p.x - p.x0, p.y - p.y0) > 10 * KC.vue.dpr) p.bouge = true;
      if (pince && doigts.size >= 2) {
        const [a, b] = [...doigts.values()], k = Math.hypot(a.x - b.x, a.y - b.y) / pince.d0;
        if (KC.etat.espace === 'bain') { transmettre(geste('pincer', p, { echelle: k })); return; }
        if (moduleEspace() && pince.recul0 >= 1) {
          if (transmettre(geste('pincer', p, { echelle: k }))) return;
        }
        if (KC.etat.espace === 'neon' || KC.etat.espace === 'bain' || KC.etat.ouvert) return;
        if (pince.recul0 > 0) KC.recul.tenir(pince.recul0 - (k - 1) * 0.9);
        else {
          const z = pince.zoom0 * k;
          KC.regler({ zoom: Math.min(2.5, Math.max(1, z)) });
          if (z < 1 || KC.etat.recul > 0) KC.recul.tenir((1 - z) * 1.8);
        }
        return;
      }
      if (!p.bouge || pince) return;
      if (transmettre(geste('bouge', p, { dx, dy })) || moduleEspace() || KC.etat.ouvert) return;
      // tourner le tube : angle balayé autour du centre (glissé horizontal quand le doigt est au centre)
      const cx = KC.vue.w / 2, cy = KC.vue.h / 2, r = Math.hypot(p.x - cx, p.y - cy);
      let da = Math.atan2(p.y - cy, p.x - cx) - Math.atan2(avant.y - cy, avant.x - cx);
      da = Math.atan2(Math.sin(da), Math.cos(da));
      if (r < 40 * KC.vue.dpr) da = dx / (120 * KC.vue.dpr);
      const t = ev.timeStamp, dt = Math.max(0.008, (t - p.t) / 1000); p.t = t;
      vitesse = vitesse * 0.5 + (da / dt) * 0.5;
      tourne = true;
      KC.regler({ angle: KC.etat.angle + da, main: true });
    });
    const fin = (ev) => {
      const p = doigts.get(ev.pointerId); if (!p) return;
      doigts.delete(ev.pointerId);
      if (pince) { if (doigts.size === 0) { pince = null; KC.recul.lacher(); KC.regler({ main: false }); } return; }
      transmettre(geste('fin', p));
      if (ev.timeStamp - p.t > 90) vitesse = 0;
      if (ev.type === 'pointerup' && !p.bouge && ev.timeStamp - p.t0 < 400) tap(p);
      if (!tourne) KC.regler({ main: false });
      tourne = false;
      vitesse = Math.max(-6, Math.min(6, vitesse));
    };
    toile.addEventListener('pointerup', fin);
    toile.addEventListener('pointercancel', fin);
    toile.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      if (moduleEspace() && (KC.etat.recul >= 1 || KC.etat.espace === 'bain') && transmettre(geste('pincer', enPx(ev), { echelle: Math.exp(-ev.deltaY * 0.002) }))) return;
      if (KC.etat.espace === 'neon' || KC.etat.espace === 'bain' || KC.etat.ouvert) return;
      const pas = ev.deltaY * 0.0015;
      if (KC.etat.recul === 0 && !(pas > 0 && KC.etat.zoom <= 1)) { KC.regler({ zoom: Math.min(2.5, Math.max(1, KC.etat.zoom * Math.exp(-pas))) }); return; }
      KC.recul.tenir(KC.etat.recul + pas * 0.6);
      clearTimeout(molette); molette = setTimeout(() => KC.recul.lacher(), 260);
    }, { passive: false });
  }

  function brancherPoignee() {
    let dep = null;
    poignee.addEventListener('pointerdown', (ev) => { ev.preventDefault(); try { poignee.setPointerCapture(ev.pointerId); } catch (e) { /* */ } dep = { y: ev.clientY, r: KC.etat.recul, bouge: false }; KC.regler({ ouvert: false }); fermerFeuille(); reveiller(); });
    poignee.addEventListener('pointermove', (ev) => {
      if (!dep) return;
      const dy = ev.clientY - dep.y;
      if (Math.abs(dy) > 8) dep.bouge = true;
      if (dep.bouge) { KC.recul.tenir(dep.r + dy / (KC.vue.css.h * 0.35)); reveiller(); }
    });
    const fin = () => {
      if (!dep) return;
      if (dep.bouge) KC.recul.lacher(); else aller(KC.recul.cible > 0.5 ? 'tube' : 'nef');
      dep = null;
    };
    poignee.addEventListener('pointerup', fin);
    poignee.addEventListener('pointercancel', fin);
  }

  // ---------- construction ----------
  function construire() {
    couche = d.getElementById('kc-couche');
    const racine = d.documentElement.style;
    if (KC.images) {
      if (KC.images['kc-laiton']) racine.setProperty('--kc-laiton', 'url(' + KC.images['kc-laiton'] + ')');
      if (KC.images['kc-cuir']) racine.setProperty('--kc-cuir', 'url(' + KC.images['kc-cuir'] + ')');
    }
    lunette = el('div', 'kc-lunette'); lunette.appendChild(el('i'));

    haut = el('header', 'kc-haut kc-chrome');
    const nav = el('nav', 'kc-espaces');
    for (const [id, nom] of [['tube', 'Tube'], ['nef', 'Nef'], ['lanterne', 'Lanterne'], ['nuit', 'Nuit'], ['bain', 'Bain'], ['neon', 'Néon']]) {
      const b = bouton('', nom, () => {
        if (id === 'nuit') ouvrirFeuille('nuit', 'La Nuit', nuit);
        else if (id === 'lanterne' && !KC.lumiere) toast('La lanterne arrive bientôt.');
        else aller(id);
      });
      if ((id === 'neon' && !KC.neon) || (id === 'bain' && !KC.bain)) continue;
      boutonEspace[id] = b; nav.appendChild(b);
    }
    const outils = el('div', 'kc-outils');
    const son = bouton('kc-rond', icone(KC.son.muet ? 'muet' : 'son'), () => { const m = KC.son.basculer(); son.innerHTML = icone(m ? 'muet' : 'son'); son.setAttribute('aria-pressed', !m); }, 'Son ou silence');
    son.setAttribute('aria-pressed', !KC.son.muet);   // dit si le son est allumé
    const fond = bouton('kc-rond', icone('jour'), () => { KC.regler({ fond: KC.etat.fond === 'noir' ? 'jour' : 'noir' }); fond.innerHTML = icone(KC.etat.fond === 'noir' ? 'jour' : 'nuit'); }, 'Fond noir ou lumière du jour');
    outils.append(son, fond, bouton('kc-rond', icone('photo'), photographier, 'Photographier'), bouton('kc-rond', icone('aide'), () => ouvrirFeuille('aide', 'Gestes et crédits', aide), 'Aide et crédits'));
    haut.append(nav, outils);

    dock = el('footer', 'kc-dock kc-chrome');
    const outil = (ic, nom, action) => { const b = bouton('', icone(ic) + '<span>' + nom + '</span>', action); dock.appendChild(b); return b; };
    outil('verre', 'Verrerie', () => ouvrirFeuille('verre', 'La verrerie', verrerie));
    outil('miroirs', 'Miroirs', () => ouvrirFeuille('miroirs', 'Les miroirs', miroirs));
    outil('ouvrir', 'Ouvrir', basculerOuvert);
    const prom = outil('promenade', 'Promenade', () => { KC.regler({ promenade: !KC.etat.promenade }); prom.classList.toggle('actif', KC.etat.promenade); });
    prom.classList.toggle('actif', KC.etat.promenade);
    if (KC.orgue) outil('orgue', 'Orgue', () => { fermerFeuille(); if (KC.orgue.ouvert) KC.orgue.fermer(); else KC.orgue.ouvrir(); });
    outil('plus', 'Garder', ouvrirPlus);

    poignee = bouton('kc-poignee kc-chrome', '<i></i><span>Reculer</span>', () => {}, 'Poignée de cuivre : tirer pour reculer vers la cathédrale');
    feuille = el('section', 'kc-feuille');
    barreNef = el('div', 'kc-barre kc-chrome');
    ouvertBas = el('div', 'kc-barre kc-chrome');
    contour = d.createElementNS(NS, 'svg'); contour.setAttribute('class', 'kc-contour');
    contour.append(d.createElementNS(NS, 'polygon'), d.createElementNS(NS, 'circle'));
    halo = d.createElementNS(NS, 'svg'); halo.setAttribute('class', 'kc-halo');
    toastEl = el('div', 'kc-toast'); toastEl.setAttribute('role', 'status');
    couche.append(lunette, halo, contour, haut, poignee, barreNef, ouvertBas, dock, feuille, toastEl);
    brancherPoignee();
  }

  // ---------- suivi de l'état, image après image ----------
  const memo = {};
  const si = (cle, valeur, faire) => { if (memo[cle] !== valeur) { memo[cle] = valeur; faire(valeur); } };
  function majBarres() {
    const e = KC.etat;
    const nefPrete = e.recul > 0.95 && e.espace !== 'neon' && e.espace !== 'bain';
    const liste = nefPrete && KC.nef && KC.nef.boutons ? KC.nef.boutons() || [] : [];
    si('nef', nefPrete ? 'oui|' + liste.map((b) => b.id + (b.actif ? '*' : '') + b.nom).join(',') : '', (v) => {
      barreNef.textContent = '';
      barreNef.classList.toggle('on', !!v);
      if (!v) return;
      barreNef.appendChild(bouton('', 'Revenir au tube', () => aller('tube')));
      for (const b of liste) barreNef.appendChild(bouton(b.actif ? 'actif' : '', b.nom, () => { b.faire(); }));
    });
    si('ouvert', e.ouvert || '', (v) => {
      ouvertBas.textContent = '';
      ouvertBas.classList.toggle('on', !!v);
      d.body.classList.toggle('kc-ouvert', !!v);
      if (!v) return;
      ouvertBas.appendChild(bouton('', 'Refermer', () => KC.regler({ ouvert: false })));
      if (KC.ecorche) for (const [id, nom] of [['chambre', 'Chambre'], ['ecorche', 'Écorché']]) ouvertBas.appendChild(bouton(v === id ? 'actif' : '', nom, () => KC.regler({ ouvert: id })));
    });
  }

  KC.interface = {
    toast, aller, fermerFeuille,
    pas(dt) {
      if (!couche) return;
      const e = KC.etat;
      // élan du tube après le geste
      if (!doigts.size && vitesse) {
        vitesse *= Math.exp(-2.4 * dt);
        if (Math.abs(vitesse) < 0.08) { vitesse = 0; KC.regler({ main: false }); } else KC.regler({ angle: e.angle + vitesse * dt, main: true });
      }
      suivreEspace();
      const v = KC.vueTube(), r = v.rd / KC.vue.dpr / e.zoom;
      // la lunette fond sur la plage où la découpe ronde de la nef s'ouvre (recul 0,16 à 0,44)
      const f = Math.min(1, Math.max(0, (e.recul - 0.16) / 0.28));
      const vis = e.plein || e.ouvert || e.espace === 'neon' || e.espace === 'bain' ? 0 : 1 - f * f * (3 - 2 * f);
      si('lunette', vis.toFixed(2), (o) => { lunette.style.opacity = o; });
      si('diametre', Math.round(r), (rr) => { if (rr > 0) lunette.style.setProperty('--r', rr + 'px'); });
      lunette.firstChild.style.transform = 'rotate(' + (-e.angle).toFixed(3) + 'rad)';
      const courant = e.espace === 'neon' || e.espace === 'bain' ? e.espace : souhait || (KC.recul.cible < 0.5 && e.espace !== 'lanterne' ? 'tube' : e.espace === 'tube' ? 'nef' : e.espace);
      si('espace', courant, (c) => { for (const id in boutonEspace) boutonEspace[id].classList.toggle('actif', id === c); });
      si('poignee', e.espace === 'neon' || e.espace === 'bain' || !!e.ouvert || e.recul > 0.95, (cache) => poignee.classList.toggle('kc-absent', cache));
      si('dock', e.recul > 0.05 || e.espace === 'neon' || e.espace === 'bain', (cache) => dock.classList.toggle('kc-absent', cache));
      majBarres();
      majContour();
      majHalo(dt);
    },
    init() {
      if (couche) return;
      construire();
      brancher(KC.canvas);
      KC.bus.on('retrouver', retrouver);
      KC.bus.on('etat', (ev) => { if (ev.cles.includes('montage') || ev.cles.includes('charge')) reveiller(); });
      window.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') window.voyagesBack && window.voyagesBack(); });
      if (window.SOCLE) {
        if (SOCLE.veille) SOCLE.veille.garder();
        if (SOCLE.retour) SOCLE.retour.ajouter(() => {
          const e = KC.etat;
          if (fermerFeuille()) return true;
          if (KC.orgue && KC.orgue.ouvert) { KC.orgue.fermer(); return true; }
          if (e.ouvert) { KC.regler({ ouvert: false }); return true; }
          if (e.espace !== 'tube' || e.recul > 0) { aller('tube'); return true; }
          if (e.plein) { KC.regler({ plein: false }); return true; }
          return false;
        });
      }
      d.addEventListener('fullscreenchange', () => { if (!d.fullscreenElement) KC.regler({ plein: false }); });
      reveiller();
    }
  };
})();
