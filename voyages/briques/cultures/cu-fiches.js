/* Cultures — cu-fiches.js : les fiches (format de la brique atlas : planche illustrée, étiquette de preuve, références, « voir dans la scène »).
   Trois notions (une par station) et un sujet par espèce : 8 bactéries, 5 cultures de cellules, 12 moisissures et levures.
   Le contenu est celui des anciennes fenêtres de texte, repris tel quel, mis en page et illustré ; la planche est dessinée ici avec les images du module
   (géloses, colonies, supports, textures des moisissures, lames de cellules). CU.atlas = { ouvrir(groupe?), fiche(id), ouverte(), fermer() }. Global CU. */
(function () {
  'use strict';
  const CU = (window.CU = window.CU || {});
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plain = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const G = { notion: 'Notions', bact: 'Bactéries', cell: 'Cellules', moi: 'Moisissures' };

  const REFS = {
    microbio: 'Bergey’s Manual of Systematic Bacteriology, Springer (les bactéries : forme, Gram, croissance, colonies).',
    microbio2: 'Microbiology: An Introduction, Pearson (les milieux de culture, l’isolement, l’antibiogramme).',
    antibio: 'Comité de l’antibiogramme de la Société française de microbiologie, recommandations annuelles (casfm.fr).',
    mycologie: 'Introduction to Food- and Airborne Fungi, Centraalbureau voor Schimmelcultures (les moisissures des aliments).',
    spoil: 'Food Spoilage Microorganisms, Woodhead Publishing (températures, eau disponible, vitesse de croissance).',
    culture: 'Culture of Animal Cells: A Manual of Basic Technique and Specialized Applications, Wiley-Blackwell (milieux, incubateur, passages).',
    cellule: 'Molecular Biology of the Cell, W. W. Norton (la division, le cytosquelette, la migration des cellules).',
    neuro: 'Principles of Neural Science, McGraw-Hill (le neurone, l’axone, les synapses).',
    histo: 'Histology: A Text and Atlas, Wolters Kluwer (peau, cœur, épithélium).',
    inrs: 'Fiches de sécurité biologique, INRS (inrs.fr).'
  };

  // ---------- les notions : le texte des anciennes fiches « générales » de chaque station ----------
  const NOTIONS = {
    bacteries: { nom: 'Des bactéries à l’œil nu', groupe: G.notion, station: 'bacteries', image: 'images/cellules/gel-sang.webp', refs: ['microbio2', 'microbio', 'antibio', 'inrs'],
      html: '<p>Une bactérie mesure environ 2 µm : invisible. Mais après quelques heures, elle a donné naissance à des millions de descendantes serrées au même endroit : une <b>colonie</b>, visible à l’œil nu. Chaque espèce fait sa colonie à elle : couleur, relief, bords.</p>' +
        '<p>Elles poussent sur une <b>gélose</b> : un gel nutritif, dans une boîte de Petri. Pour <b>strier</b> la gélose, on la balaie avec une anse (un petit fil de métal) chargée de bactéries : la charge diminue le long du trait, jusqu’à n’avoir que des colonies bien séparées.</p><p>L’<b>antibiogramme</b> teste les antibiotiques : un disque imbibé d’antibiotique diffuse dans la gélose ; là où la bactérie ne supporte pas la dose, elle ne pousse pas (zone claire).</p>' +
        '<p>Les bactéries se rangent en deux grandes familles, <b>Gram +</b> et <b>Gram −</b> (du nom de la coloration de Gram), selon la structure de leur paroi. Leur forme aide aussi à les reconnaître : en <b>bâtonnet</b> ou en <b>coque</b> (une petite boule).</p>' +
        '<p class="petit">Ne reproduis pas ça avec des boîtes ouvertes à la maison : on ne sait pas ce qui pousse, et certaines bactéries rendent malade.</p>' },
    cellules: { nom: 'Cultiver des cellules', groupe: G.notion, station: 'cellules', image: 'images/cellules/incubateur.webp', refs: ['culture', 'cellule'],
      html: '<p>Des cellules de peau, de rein, de cerveau ou de cœur peuvent vivre hors du corps, dans une boîte : un <b>milieu de culture</b> (sucres, acides aminés, vitamines), <b>37 °C</b> et <b>5 % de CO₂</b>. L’incubateur règle tout cela.</p>' +
        '<p>Le milieu contient un indicateur coloré, le <b>rouge de phénol</b> : rose quand tout va bien, orange puis jaune quand les cellules l’ont acidifié. C’est le signal pour changer le milieu.</p><p>En vrai, on regarde ces cellules avec un <b>microscope inversé</b> (l’objectif est sous la boîte) en contraste de phase : les cellules sont presque transparentes, la phase fait apparaître leur contour.</p>' },
    moisissures: { nom: 'Les moisissures', groupe: G.notion, station: 'moisissures', image: 'images/moisi/accueil.webp', refs: ['mycologie', 'spoil', 'inrs'],
      html: '<p>Une moisissure est un champignon. Ce qu’on voit à l’œil nu, c’est du <b>mycélium</b> (un réseau de filaments qui s’enfonce dans l’aliment) puis, plus tard, des <b>spores</b> : de minuscules grains, qui sont comme des graines de champignon, donnent leur couleur à la colonie et voyagent par l’air.</p>' +
        '<p>Les spores restent en attente tant qu’il fait trop sec ou trop froid. Elles germent quand il y a de l’eau, de la tiédeur et de quoi manger. Chaque espèce a sa vitesse, sa couleur, son goût du chaud ou du froid.</p>' +
        '<p>Quand deux colonies se rencontrent, elles se touchent et s’arrêtent : on voit une frontière. Certaines, comme Penicillium, fabriquent une substance qui gêne les voisines et laissent un anneau vide autour d’elles.</p>' +
        '<p><b>Prudence, en vrai :</b> ne goûte pas et ne respire pas de près une moisissure, même belle. Les filaments vont bien plus profond que ce qu’on voit : un aliment moisi se jette (sauf quelques fromages faits pour ça). Ici, tu regardes sur l’écran, c’est le bon endroit.</p><p>Les vitesses, températures et couleurs sont réalistes ; le temps est accéléré.</p>' }
  };

  // ---------- les cultures de cellules : le texte de l'ancienne fiche (nom, souche, explication, division) ----------
  const CELLULES = {
    fibroblastes: { nom: 'Fibroblastes', court: 'Cellules de peau en fuseau', latin: 'Cellules de peau en culture (fibroblastes)', doubl: 'environ 24 h', T: 37, image: '../microcosmes/images/lames/la-fibroblastes.webp', refs: ['culture', 'histo', 'cellule'],
      html: 'Les fibroblastes sont les cellules qui fabriquent la « colle » de la peau, faite de collagène. En boîte, ils rampent à environ 0,4 µm par minute (une dizaine de micromètres par heure), s’alignent entre voisins et se divisent. Quand ils se touchent, ils s’arrêtent : c’est l’<b>inhibition de contact</b>. Une division dure environ 45 minutes : la cellule s’arrondit, puis les deux moitiés se séparent.' },
    cicatrisation: { nom: 'Cicatrisation', court: 'Une blessure qui se referme', latin: 'Cellules de rein de chien (lignée MDCK)', doubl: 'environ 18 h', T: 37, image: '../microcosmes/images/lames/la-cicatrisation.webp', refs: ['culture', 'histo', 'cellule'],
      html: 'On gratte un tapis de cellules « de revêtement » (celles qui tapissent la peau, l’intestin ou le rein, dites épithéliales) : c’est une « blessure » miniature. Les cellules du bord avancent (environ 8 µm par heure), poussées et tirées par leurs voisines, jusqu’à refermer la plaie en un jour ou deux. C’est le même principe que la cicatrisation de ta peau.' },
    neurones: { nom: 'Neurones', court: 'Ils tendent leurs prolongements', latin: 'Neurones d’hippocampe de rat embryonnaire', doubl: 'ne se divisent plus', T: 37, image: '../microcosmes/images/lames/la-neurones.webp', refs: ['culture', 'neuro'],
      html: 'Les neurones d’un embryon de rat poussent en quelques jours : le prolongement le plus long devient l’<b>axone</b> (le « câble » qui envoie le message, environ 30 µm par heure), les autres des <b>dendrites</b> (les branches qui le reçoivent). Quand ils se touchent, ils forment des <b>synapses</b> (les points de contact où passe le message) et, après une semaine, le réseau s’active spontanément.' },
    cardiomyocytes: { nom: 'Cellules cardiaques', court: 'Un tapis qui se met à battre', latin: 'Cellules de cœur issues de cellules souches (cardiomyocytes)', doubl: 'ne se divisent plus', T: 37, image: '../microcosmes/images/lames/la-cardiaque.webp', refs: ['culture', 'histo'],
      html: 'Des cellules de cœur obtenues à partir de cellules souches (des cellules capables de devenir presque n’importe quel tissu) se mettent à battre toutes seules, d’abord par petits îlots, puis ensemble (une cinquantaine de battements par minute à une centaine). L’onde de contraction traverse le tapis à quelques centimètres par seconde : en vrai, c’est trop rapide à voir, d’où le ralenti.' },
    levures: { nom: 'Levures', court: 'Elles bourgeonnent', latin: 'Saccharomyces cerevisiae', doubl: '90 min à 30 °C', T: 30, image: '../microcosmes/images/vivants/vi-levures.webp', fond: 'images/cellules/flasque-t75.webp', refs: ['microbio', 'cellule'],
      html: 'La levure de boulanger se multiplie par <b>bourgeonnement</b> : un bourgeon pousse sur la cellule mère, reçoit un noyau (le centre de la cellule, qui porte l’ADN), puis se détache en laissant une cicatrice. À 30 °C avec du sucre, une génération dure environ 90 minutes. Trop froid, elle ralentit ; au-delà de 45 °C, elle meurt.' }
  };
  const SUP_DE_AFF = { pain: 'pain-mie', complet: 'pain-complet', orange: 'orange', citron: 'citron', fraise: 'fraise', tomate: 'tomate', fromage: 'fromage', gelose: 'gelose' };

  // ---------- la planche ----------
  // « coque » et « bâtonnet » : les deux formes de bactéries, dites avec des mots de tous les jours
  const formeClaire = (f) => String(f || '').replace(/^bâtonnet$/, 'bâtonnet (allongé)').replace(/^coque en grappes$/, 'petites boules (coques) en grappes').replace(/^coque en chaînettes$/, 'petites boules (coques) en chaînettes').replace(/^coque$/, 'petite boule (coque)');
  function alea(n) { let f = n >>> 0; return () => { f += 1831565813; let l = f; l = Math.imul(l ^ (l >>> 15), l | 1); l ^= l + Math.imul(l ^ (l >>> 7), l | 61); return ((l ^ (l >>> 14)) >>> 0) / 4294967296; }; }
  function couvrir(g, im, x, y, w, h) { const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height; if (!iw || !ih) return; const k = Math.max(w / iw, h / ih), sw = w / k, sh = h / k; g.drawImage(im, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h); }
  const vignetter = (g, W, H, a) => { const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,' + (a || 0.5) + ')'); g.fillStyle = v; g.fillRect(0, 0, W, H); };
  const simple = (chemin, fond) => (c, W, H) => { const g = c.getContext('2d'); g.fillStyle = fond || '#14110d'; g.fillRect(0, 0, W, H); CU.img(chemin).then((im) => { if (!im) return; g.fillStyle = fond || '#14110d'; g.fillRect(0, 0, W, H); couvrir(g, im, 0, 0, W, H); vignetter(g, W, H, 0.45); }); };

  function plancheBact(k, E) {
    return (c, W, H) => {
      const g = c.getContext('2d'), S = Math.min(W, H), R = alea(k.length * 97 + 5), milieu = E.gram === '-' && k !== 'proteus' ? 'gel-macconkey' : E.hemo ? 'gel-sang' : 'gel-nutritive';
      g.fillStyle = '#1b1713'; g.fillRect(0, 0, W, H);
      CU.img('images/cellules/' + milieu + '.webp').then((im) => {
        if (!im) return; g.fillStyle = '#1b1713'; g.fillRect(0, 0, W, H); couvrir(g, im, 0, 0, W, H);
        const cx = W / 2, cy = H / 2, col = E.couleur || [220, 210, 190], n = 11;
        for (let i = 0; i < n; i++) {
          const a = R() * 6.2832, d = Math.sqrt(R()) * S * 0.31, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, r = S * (E.rmax > 5 ? 0.05 : 0.03) * (0.55 + R() * 0.7);
          if (E.hemo) { g.fillStyle = 'rgba(255,230,200,.16)'; g.beginPath(); g.arc(x, y, r * 2.1, 0, 6.2832); g.fill(); }
          const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r); gr.addColorStop(0, 'rgb(' + Math.min(255, col[0] + 28) + ',' + Math.min(255, col[1] + 28) + ',' + Math.min(255, col[2] + 28) + ')'); gr.addColorStop(1, 'rgb(' + col[0] + ',' + col[1] + ',' + col[2] + ')');
          g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = Math.max(1, S / 300); g.stroke();
        }
        vignetter(g, W, H, 0.4);
      });
    };
  }
  function plancheCell(id, C) {
    return (c, W, H) => {
      const g = c.getContext('2d'); g.fillStyle = '#0d1018'; g.fillRect(0, 0, W, H);
      CU.img(C.image).then((im) => {
        if (!im) return; g.fillStyle = '#0d1018'; g.fillRect(0, 0, W, H);
        if (id === 'levures') { // un vivant détouré : posé sur une photo de flasque, comme dans la station
          const f = C.fond ? CU.img(C.fond) : Promise.resolve(null);
          f.then((fi) => { if (fi) couvrir(g, fi, 0, 0, W, H); g.fillStyle = 'rgba(245,235,200,.82)'; g.fillRect(0, 0, W, H); const w = Math.min(W, H) * 0.7, h = w * (im.naturalHeight || im.height) / (im.naturalWidth || im.width); g.drawImage(im, W / 2 - w / 2, H / 2 - h / 2, w, h); vignetter(g, W, H, 0.4); });
          return;
        }
        couvrir(g, im, 0, 0, W, H); vignetter(g, W, H, 0.5);
      });
    };
  }
  function plancheMoisi(E, supports) {
    return (c, W, H) => {
      const g = c.getContext('2d'), S = Math.min(W, H), R = alea(E.id.length * 131 + 9);
      const aff = Object.keys(E.aff || {}).sort((a, b) => E.aff[b] - E.aff[a])[0], sup = supports.par[SUP_DE_AFF[aff] || 'pain-mie'];
      g.fillStyle = '#17120c'; g.fillRect(0, 0, W, H);
      Promise.all([CU.img(sup.photo), CU.img('images/moisi/' + E.tex[0] + '.webp'), CU.img('images/moisi/' + E.tex[1] + '.webp')]).then((r) => {
        if (!r[0]) return; g.fillStyle = '#17120c'; g.fillRect(0, 0, W, H); couvrir(g, r[0], 0, 0, W, H);
        const taches = [[0.5, 0.5, 0.3], [0.27, 0.34, 0.14], [0.74, 0.66, 0.17], [0.7, 0.28, 0.1]];
        taches.forEach((t, i) => {
          const x = W * t[0], y = H * t[1], rr = S * t[2] * (0.9 + R() * 0.25), pts = 40, ph = R() * 6.28, f = 2 + (R() * 3 | 0);
          const trace = (k) => { g.beginPath(); for (let j = 0; j <= pts; j++) { const a = j / pts * 6.2832, rad = rr * k * (1 + 0.14 * Math.sin(a * f + ph) + 0.07 * Math.sin(a * (f + 3) + ph * 2)); const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad * 0.92; if (j) g.lineTo(px, py); else g.moveTo(px, py); } g.closePath(); };
          g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = S * 0.02; trace(1); g.clip(); if (r[1]) couvrir(g, r[1], x - rr * 1.3, y - rr * 1.3, rr * 2.6, rr * 2.6); g.restore();
          g.save(); trace(0.62); g.clip(); if (r[2]) couvrir(g, r[2], x - rr, y - rr, rr * 2, rr * 2); g.restore();
        });
        vignetter(g, W, H, 0.35);
      });
    };
  }

  // ---------- les fiches ----------
  function fichesDe() {
    const out = [], B = window.CUB_SIM, M = window.CUM_ESPECES, SUP = window.CUM_SUPPORTS;
    Object.keys(NOTIONS).forEach((k) => {
      const N = NOTIONS[k];
      out.push({ id: k, nom: N.nom, groupe: N.groupe, preuve: 'doc', preuveTexte: 'Ce que dit cette fiche s’appuie sur des ouvrages de microbiologie et de biologie cellulaire. Dans l’écran, le temps est accéléré.', texte: plain(N.html), html: N.html, station: N.station, refs: N.refs, planche: simple(N.image) });
    });
    if (B) B.ORDRE.forEach((k) => {
      const E = B.ESP[k];
      out.push({
        id: 'bact-' + k, nom: E.court, latin: E.nom, famille: 'Gram ' + E.gram.replace('-', '−'), groupe: G.bact, preuve: 'doc', station: 'bacteries', suj: k,
        preuveTexte: 'Les caractères décrits (forme, Gram, température, rythme de division) viennent d’ouvrages de microbiologie. La boîte est simulée : le temps est accéléré et l’aspect des colonies est interprété.',
        faits: [['Forme', formeClaire(E.forme)], ['Température idéale', E.T[1] + ' °C (de ' + E.T[0] + ' à ' + E.T[2] + ' °C)'], ['Elle se divise toutes les', E.dbl + ' minutes'], ['Sa colonie', E.relief], ['Taille de la colonie', E.taille]],
        texte: E.fait, refs: ['microbio', 'microbio2', 'inrs'], planche: plancheBact(k, E)
      });
    });
    Object.keys(CELLULES).forEach((k) => {
      const C = CELLULES[k];
      out.push({
        id: k, nom: C.nom, latin: C.latin, groupe: G.cell, preuve: 'doc', station: 'cellules', suj: k, preuveTexte: 'Les vitesses et les durées décrites s’appuient sur des ouvrages de culture cellulaire. Dans l’écran, le temps est accéléré et l’image est interprétée.',
        faits: [['Se divise', C.doubl], ['Température', C.T + ' °C']], texte: plain(C.html), html: '<p>' + C.html + '</p><p class="petit">Division : ' + esc(C.doubl) + '.</p>', refs: C.refs, planche: plancheCell(k, C)
      });
    });
    if (M && SUP) M.liste.forEach((E) => {
      const aime = Object.keys(E.aff || {}).filter((a) => E.aff[a] >= 0.8).map((a) => (SUP.par[SUP_DE_AFF[a]] || {}).nom).filter(Boolean).slice(0, 4).join(', ');
      out.push({
        id: 'moi-' + E.id, nom: E.nom, latin: E.latin, famille: E.genre === 'levures' ? 'Levure' : E.genre === 'bacteries' ? 'Bactérie' : 'Moisissure', groupe: G.moi, preuve: 'doc', station: 'moisissures', suj: E.id,
        preuveTexte: 'Les vitesses, les températures et l’eau nécessaire s’appuient sur des ouvrages de mycologie alimentaire (ordres de grandeur). Dans l’écran, le temps est accéléré.',
        faits: [['Pousse de', E.vmm + ' mm par jour au mieux'], ['Températures', 'de ' + E.T[0] + ' à ' + E.T[2] + ' °C, idéal ' + E.T[1] + ' °C'], ['Eau nécessaire', 'assez d’eau libre dans l’aliment (« activité de l’eau » d’au moins ' + String(E.awMin).replace('.', ',') + ', sur une échelle de 0 à 1)']].concat(aime ? [['Se plaît sur', aime]] : []),
        texte: E.texte, refs: ['mycologie', 'spoil'], planche: plancheMoisi(E, SUP)
      });
    });
    out.forEach((f) => { f.vignette = f.planche; });
    return out;
  }

  // le corps de la fiche : le texte avec sa mise en forme remplace le texte brut posé par l'atlas ; pour une notion, les sujets qui s'y rattachent (un bouton chacun)
  function complement(f, racine) {
    if (f.html) {
      const faits = racine.querySelector('.atl-faits'); let n = faits ? faits.nextElementSibling : null;
      while (n && n.tagName === 'P') { const suiv = n.nextElementSibling; n.remove(); n = suiv; }
      const bloc = document.createElement('div'); bloc.innerHTML = f.html; while (bloc.firstChild) racine.appendChild(bloc.firstChild);
    }
    if (f.id === 'bacteries' && window.CUB_SIM) {
      const h = document.createElement('h4'); h.textContent = 'Les géloses'; racine.appendChild(h);
      Object.keys(CUB_SIM.MILIEUX).forEach((k) => { const M = CUB_SIM.MILIEUX[k], p = document.createElement('p'); p.innerHTML = '<b>' + esc(M.nom) + '.</b> ' + esc(M.note); racine.appendChild(p); });
    }
    if (NOTIONS[f.id]) {
      const L = lesSujets().filter((x) => x.station === NOTIONS[f.id].station && !NOTIONS[x.id]);
      if (L.length) {
        const h = document.createElement('h4'); h.textContent = 'À découvrir'; racine.appendChild(h);
        const d = document.createElement('div'); d.className = 'atl-filtres'; d.style.margin = '4px 0 12px';
        L.forEach((x) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x.nom; b.onclick = () => CU.atlas.fiche(x.id); d.appendChild(b); }); racine.appendChild(d);
      }
    }
  }
  let inst = null, tous = null;
  const lesSujets = () => (tous = tous || fichesDe());
  function creer() {
    const E = ATLAS.hoteDialog(document.getElementById('fiche'), { toast: (t) => { try { CU.toast && CU.toast(t); } catch (e) { /* rien */ } } });
    const A = ATLAS.creer({
      ecrin: E, titre: 'Atlas de Cultures', recherche: 'Chercher un sujet…', fiches: lesSujets().map((f) => Object.assign({}, f, { scene: f.station })), refs: REFS,
      groupes: [G.bact, G.cell, G.moi, G.notion], complement, voirTexte: 'Voir dans la scène', voir: (f) => CU.voir(f.station, f.suj)
    });
    return { A, E };
  }
  const atlas = () => (inst = inst || creer());
  CU.atlas = {
    ouvrir(groupe) { const a = atlas(); a.A.ouvrir(groupe === undefined ? '' : groupe); },
    fiche(id) { const a = atlas(); if (a.A.fiches.some((f) => f.id === id)) a.A.fiche(id); else a.A.ouvrir(''); },
    ouverte() { return !!(inst && inst.E.ouverte()); },
    fermer() { if (inst) inst.E.fermerFeuille(); }
  };
})();
