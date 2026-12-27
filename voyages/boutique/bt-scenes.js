/* Voyages · boutique — l'adaptateur de SCENES.json (format « boutique-scenes/1 », voir conception/BIBLE.md §8) vers le format interne du moteur.
   Il tourne au démarrage, dans la page : le moteur lit donc SCENES.json tel quel. Chaque objet interne garde un lien (_src) vers l'objet
   d'origine : le mode de calage (bt-calage.js) corrige les zones sur place et exporte le JSON d'origine, corrigé.
   Les coordonnées de SCENES.json sont normalisées 0–1 sur la largeur et la hauteur totales du lieu ; le monde interne mesure
   1600 × 900 unités par plaque 16:9 jointe. Écarts et choix : voyages/boutique/NOTES.md. */
(function () {
  'use strict';
  const BT = window.BT;
  const LW = 1600, LH = 900;
  const Z = (z, W, H) => [z[0] * W, z[1] * H, z[2] * W, z[3] * H];

  /* ---- les sons de la conception (116 noms) rapportés aux bruits synthétisés ---- */
  const CLASSES = [
    [/tintement|verre|carillon|cloche|pampille|grelot|coquillage|boite-musique|diapason|harpe|theremine|magie|cymbale|anneau|bips|radio/, 'tintement'],
    [/grincement|porte|bois|serrure|coffre|monte-charge|corde|ressort|cintre|aiguille|engrenage|mecanisme|manette|molette|interrupteur/, 'grincement'],
    [/sonnette|heurtoir|toc|tambour|claquement|capuchon|bouchon|tic|cle\b|metronome|cliquetis|billes|roulette|crecelle|toupie|gobelets|girouette|helice|boite/, 'tic'],
    [/papier|froissement|tissu|velours|plume|paille|craie|battement|caisse|pousse|sable|pas\b|grattement/, 'froisse'],
    [/goutte|glouglou|bulle|eau|plouf|bloup|mer\b|vagues|pompe|gargouillis|creux/, 'glou'],
    [/vent|souffle|respiration|soupir|sifflet|sifflotement|klaxon|rires|pouf|coucou|oiseau|hulotte/, 'souffle'],
    [/ronflement|grognement|grondement|rugissement|tonnerre|hennissement|baleine|claquement-dents/, 'ronfle'],
    [/crepitement|allumette|torche|gresillement|arc\b|etincelle/, 'crepitement'],
  ];
  BT.nomSon = (n) => { if (!n) return null; for (const [re, s] of CLASSES) if (re.test(n)) return s; return 'pop'; };
  // la hauteur varie selon le nom, pour que deux objets voisins ne sonnent pas pareil
  BT.hauteurSon = (n) => { let h = 0; for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 97; return 0.8 + (h / 97) * 0.55; };

  /* ---- ambiance sonore d'un lieu, déduite de la description de la conception ---- */
  function ambianceSon(note) {
    note = (note || '').toLowerCase(); const c = [{ type: 'bourdon', freq: 52, niveau: 0.04, lent: 0.05 }];
    const a = (re, def) => { if (re.test(note)) c.push(def); };
    // aucun souffle continu (pluie, vent, mer, air) : jugé désagréable à la longue ; seulement des bruits espacés
    a(/pluie|averse/, { type: 'hasard', son: 'goutte', cadence: 0.12, niveauSon: 0.16, niveau: 0.4 });
    a(/tic-tac|horloge|pendule|balancier|métronome/, { type: 'hasard', son: 'tictac', cadence: 0.1, niveauSon: 0.22, niveau: 0.5 });
    a(/crépitement|braise|feu|cheminée/, { type: 'hasard', son: 'crepitement', cadence: 0.22, niveauSon: 0.3, niveau: 0.5 });
    a(/goutte|goutter|goutte|eau qui|bulles|ruisselle/, { type: 'hasard', son: 'goutte', cadence: 0.3, niveauSon: 0.35, niveau: 0.5 });
    a(/grincement|grince|chaînes|poutre|bois/, { type: 'hasard', son: 'grincement', cadence: 0.04, niveauSon: 0.18, niveau: 0.5 });
    a(/carillon|cloche|clochette|pampille|boîte à musique|coucou/, { type: 'hasard', son: 'tintement', cadence: 0.06, niveauSon: 0.2, niveau: 0.5 });
    a(/gaz|chuchot|souffle de|ronfl|respir/, { type: 'hasard', son: 'ronfle', cadence: 0.04, niveauSon: 0.15, niveau: 0.5 });
    if (c.length === 1) c.push({ type: 'hasard', son: 'grincement', cadence: 0.03, niveauSon: 0.14, niveau: 0.5 });
    return { couches: c };
  }

  /* ---- animations d'ambiance (type, zone, paramètres) → effets du moteur ---- */
  function effets(a, W, H, calques) {
    const z = Z(a.zone || [0, 0, 1, 1], W, H), cx = z[0] + z[2] / 2, cy = z[1] + z[3] / 2, R = W;
    switch (a.type) {
      case 'poussiere': return [{ type: 'poussiere', zone: z, n: Math.min(90, Math.round((a.densite || 40) * 0.8)), couleur: a.couleur || '#ffe6b0', taille: 2 }];
      case 'rai': { const ang = (a.angle || 0) * Math.PI / 180; return [{ type: 'poussiere', zone: z, n: 40, couleur: a.couleur || '#fff1d2', rai: { de: [cx - Math.sin(ang) * z[3] * 0.3, z[1]], vers: [cx + Math.sin(ang) * z[3] * 0.7, z[1] + z[3] * Math.cos(ang)], largeur: z[2], couleur: a.couleur || '#ffe2a8', force: Math.min(0.3, (a.force || 0.2) * 0.6) } }]; }
      case 'lueur': if (a.seulementReveler) return []; return [{ type: 'lueur', points: (a.points || [[a.zone[0], a.zone[1]]]).map((q) => [q[0] * W, q[1] * H]), r: (a.rayon || 0.05) * R, couleur: a.couleur, vacillement: a.vacillement, respiration: a.respiration }];
      case 'flamme': { const n = a.nombre || 1, pts = a.points ? a.points.map((q) => [q[0] * W, q[1] * H]) : Array.from({ length: n }, (_, i) => [z[0] + z[2] * (n === 1 ? 0.5 : i / (n - 1)), z[1] + z[3] * 0.7]); return pts.map((q) => ({ type: 'flamme', x: q[0], y: q[1], r: Math.max(24, (a.taille || 0.006) * R * 5), hauteur: Math.max(18, (a.taille || 0.006) * R * 6), couleur: '#ffb050', braises: 0 })); }
      case 'ondulation': return [{ type: 'ondulation', zone: z, couleur: a.couleur, caustiques: !!a.caustiques, nombre: a.gouttes ? 6 : 4 }];
      case 'gouttes': return [{ type: 'gouttes', zone: z, periode: a.periode || 3 }];
      case 'pluie': if (a.surVitre) return [{ type: 'vitre', zone: z, n: Math.round(26 * (a.intensite || 1) * 1.4) }]; return [{ type: 'pluie', zone: [0, 0, W, H], n: 140, angle: a.angle, intensite: a.intensite || 1 }];
      case 'reflet': return [{ type: 'reflet', zone: z, periode: a.periode }];
      case 'ciel': return [{ type: 'ciel', zone: z, etoiles: a.etoiles === false ? false : (typeof a.etoiles === 'number' ? a.etoiles : 30), filantes: !!a.filantes, nuages: !!a.nuages, eclairs: !!a.eclairs }];
      case 'brume': return [{ type: 'brume', zone: z, couleur: a.couleur, vitesse: a.vitesse }];
      case 'vapeur': return [{ type: 'vapeur', x: cx, y: z[1] + z[3], l: z[2], n: 8, couleur: a.couleur || '#e8e4f0', hauteur: Math.max(120, z[3] * 2), opacite: a.lente ? 0.1 : 0.16 }];
      case 'scintillement': return [{ type: 'scintillement', zone: z, n: Math.min(24, a.nombre || 10), couleur: a.couleur || '#fff6d6', taille: 10 }];
      case 'bulles': return [{ type: 'bulles', zone: z, n: Math.min(30, (a.debit || 10) * 2), couleur: a.couleur || '#bfe9ff', taille: 6 }];
      case 'yeux': { const n = Math.max(1, a.paires || 1), postes = Array.from({ length: n }, (_, i) => [z[0] + z[2] * (n === 1 ? 0.5 : 0.15 + 0.7 * i / (n - 1)), z[1] + z[3] * 0.5]); return [{ type: 'yeux', postes, ecart: Math.max(14, W * 0.008), taille: Math.max(6, W * 0.004), rythme: a.periode || 9 }]; }
      case 'etincelles': if (a.calque) return []; return [{ type: 'braises', x: cx, y: z[1] + z[3], l: z[2], n: 8, couleur: '#ffcf70', hauteur: z[3] * 1.6 }];
      default: return []; // mouvements de calques : traités avec les calques ; tic, etc. : ignorés
    }
  }

  /* ---- animations de calques (balancier, oscillation, rotation, trajet, rideau, respiration) ---- */
  function animCalque(a, k, W, H) {
    const z = k.zone, pv = a.pivot ? [(a.pivot[0] - z[0]) / (z[2] || 1) * 100, (a.pivot[1] - z[1]) / (z[3] || 1) * 100] : [50, 50];
    const origine = `${pv[0].toFixed(1)}% ${pv[1].toFixed(1)}%`, per = a.periode || 6, dep = a.dephasage || 0;
    switch (a.type) {
      case 'balancier': return { type: 'rot', amp: a.amplitude || 3, periode: per, origine, phase: dep * per };
      case 'rideau': return { type: 'rot', amp: a.amplitude > 1 ? a.amplitude : (a.amplitude || 0.03) * 60, periode: per, origine: '50% 0%' };
      case 'oscillation': return { type: a.axe === 'x' || a.axe === 'y' ? a.axe : 'rot', amp: a.axe === 'x' || a.axe === 'y' ? Math.min(14, a.amplitude > 1 ? a.amplitude : (a.amplitude || 0.01) * 400) : (a.amplitude || 3), periode: per, origine, salves: a.salves };
      case 'rotation': return { type: 'tour', vitesse: a.vitesse || 20, origine };
      case 'respiration': return { type: 'resp', amp: (a.amplitude || 0.02) * 100, periode: per };
      case 'trajet': { const cx = z[0] + z[2] / 2, cy = z[1] + z[3] / 2; return { type: 'trajet', chemin: (a.chemin || []).map((q) => [(q[0] - cx) * W, (q[1] - cy) * H]), periode: per, attente: a.attente || 0, rare: !!a.rare }; }
      case 'tour-vertical': return { type: 'tourv', periode: Math.max(1, 360 / (a.vitesse || 40)), origine: '50% 50%' };
      case 'eclair': return { type: 'eclair', periode: per };
      default: return null;
    }
  }

  BT.adapter = function (S) {
    const IMG = S.racineImages || 'images/', img = (f) => (f ? IMG + f : null), INV = window.BT_INVENTAIRE || {};
    BT.inv = (src) => { const v = src && INV[src.replace(IMG, '')]; return v ? { l: v[0], h: v[1], alpha: !!v[2], cadrage: v[3] } : null; };
    // un élément lumineux (peint sur fond noir, sans transparence) se pose en fusion additive
    const lumineux = (f) => { const v = INV[f]; return !!v && v[3] === 'lumineux'; };
    const out = { depart: S.depart, lieux: [], modules: [], source: S, drapeaux: S.drapeaux || [], interface: S.interface || {}, plan: S.planBoutique || {}, porte: S.porteMysterieuse || null, images: IMG };

    // catalogue des modules : la clé du module (lave, egide, futur:blob…) → page de la brique
    for (const [id, m] of Object.entries(S.modules || {})) {
      if (id.startsWith('futur:')) { out.modules.push({ id, nom: m.nom || id, futur: true, veille: '', diorama: !!m.diorama }); continue; }
      const [chemin, hash] = String(m.ouvre || id).split('#');
      out.modules.push({ id, nom: m.nom || id, chemin, hash: hash || '', diorama: !!m.diorama, ouvre: m.ouvre || id });
    }
    // les notes manuscrites ; une entrée `ouvre` réveille un module endormi par les seules données (futur:microscopes → microcosmes)
    out.notes = window.BT_NOTES || {};
    for (const m of out.modules) { const n = out.notes[m.id]; if (n && n.ouvre && m.futur) { const [chemin, hash] = String(n.ouvre).split('#'); Object.assign(m, { futur: false, chemin, hash: hash || '', ouvre: n.ouvre }, n.retour ? { retour: n.retour } : {}); } }
    const modDe = (id) => out.modules.find((m) => m.id === id);

    function points(src, W, H, lieuId, calques, extraLieux, ctx) {
      const res = [];
      for (const p of src || []) {
        const d = { id: p.id, nom: p.note || p.id, zone: Z(p.zone, W, H), _src: p, _W: W, _H: H, z: p.type === 'detail' ? 0 : 1 };
        if (p.condition) d.condition = p.condition;
        if (p.bulle) d.reaction = { texte: p.bulle };
        const rea = p.reaction || {};
        d.reaction = Object.assign(d.reaction || {}, { anim: rea.anim, son: rea.son ? BT.nomSon(rea.son) : undefined, hauteur: rea.son ? BT.hauteurSon(rea.son) : undefined, retour: rea.retour });
        if (rea.son) d.reaction.niveau = 0.4;
        switch (p.type) {
          case 'lien': case 'secret': d.action = { type: 'lieu', vers: p.cible, transition: p.transition || 'fondu' }; d.fleche = p.fleche; break;
          case 'recoin': { const r = (ctx.recoins || []).find((q) => q.id === p.cible); d.action = { type: 'lieu', vers: lieuId + '/' + p.cible, transition: 'travelling', depuis: r ? Z(r.depuis, W, H) : null }; d.recoin = true; if (p.appel) ctx.appels.push({ type: 'appel', zone: d.zone, periode: p.appel.periode, anim: p.appel.anim }); break; }
          case 'secret-declencheur': d.drapeau = p.drapeau; break;
          // un détail posé sur un module (le grand ballon de la paillasse) : il réagit, puis il ouvre ce module (`ouvre`)
          case 'detail': { const m = p.ouvre && out.modules.find((q) => q.ouvre === p.ouvre && !q.futur); if (m) d.action = { type: 'module', module: m.id }; break; }
          case 'module': case 'porte': case 'futur': {
            // la porte d'un module (Égide, Lumière, Sillage) a son propre élément du catalogue : on le retrouve par `ouvre` (nimbus#egide…)
            const modId = (out.modules.find((m) => m.ouvre === p.ouvre && !m.futur) || { id: p.module }).id;
            { const cat = modDe(modId), vg = p.vignette || (p.objet && p.objet.endormi); if (cat && vg) { cat.vignette = img(vg); cat.lieu = lieuId.split('/')[0]; } }
            d.action = { type: 'module', module: modId }; d.objet = p.objet; d.images = p.images ? Object.fromEntries(Object.entries(p.images).map(([k, v]) => [k, img(v)])) : null; d.diorama = !!p.diorama; d.entree = p.entree; d.retourDef = p.retour; d.resteEveille = !!p.resteEveille; d.appel = p.appel; d.sceau = p.sceau; d.futur = !!(modDe(p.module) && modDe(p.module).futur) && p.type === 'futur'; d.z = 2;
            const place = Z((p.placement && (p.placement.tous || p.placement.endormi)) || p.zone, W, H);
            d.zone = place; d.zoneObjet = place;
            if (p.objet && p.objet.endormi) {
              const etats = { endormi: img(p.objet.endormi) }; if (p.objet.eveille) etats.eveille = img(p.objet.eveille); if (p.objet.reaction) etats.reaction = img(p.objet.reaction);
              const add = {}; for (const [n, f] of Object.entries(p.objet)) if (typeof f === 'string' && lumineux(f)) add[n] = true;
              // l'image éveillée peut avoir sa propre zone (le grand feu n'a pas les proportions des braises) : rectangle relatif à la boîte de l'endormi
              const etatsRect = {}; if (p.placement && p.placement.eveille && (p.placement.endormi || p.placement.tous)) { const e = Z(p.placement.eveille, W, H); etatsRect.eveille = [(e[0] - place[0]) / place[2], (e[1] - place[1]) / place[3], e[2] / place[2], e[3] / place[3]]; }
              // un jouet : des pièces qui bougent quand on le touche (objet.jouet, voir FORMAT.md)
              const J = p.objet.jouet, jouet = J ? Object.assign({}, J, { pieces: J.pieces.map((q) => Object.assign({}, q, { src: img(q.src) })) }) : null;
              calques.push({ id: 'obj-' + p.id, x: place[0], y: place[1], l: place[2], h: place[3], etats, etatsAdd: add, etatsRect, jouet, bord: jouet ? 0 : 3, objet: p.id, role: 'objet', _src: null, imgRatio: (BT.inv(etats.endormi) || {}).l / ((BT.inv(etats.endormi) || {}).h || 1) || null });
              if (p.objet.chiffon) calques.push({ id: 'chiffon-' + p.id, src: img(p.objet.chiffon), x: place[0], y: place[1], l: place[2], h: place[3], role: 'chiffon' });
            }
            if (p.appel) ctx.appels.push({ type: 'appel', zone: place, periode: p.appel.periode, anim: p.appel.anim, calque: 'obj-' + p.id });
          }
        }
        res.push(d);
      }
      return res;
    }

    for (const l of S.lieux) {
      const W = (l.largeur || 1) * LW, H = LH, ctx = { recoins: l.recoins, appels: [] };
      const calques = [];
      const anims = (l.animations || []).filter((a) => a.calque);
      for (const k of l.calques || []) {
        const z = Z(k.zone, W, H);
        const c = { id: k.id, src: img(k.fichier), x: z[0], y: z[1], l: z[2], h: z[3], profondeur: 1 - (k.parallaxe || 1), role: k.role, _src: k, imgRatio: (BT.inv(img(k.fichier)) || {}).l / ((BT.inv(img(k.fichier)) || {}).h || 1) || null };
        if (k.detourage === 'additif' || k.role === 'lueur' || lumineux(k.fichier)) c.mode = 'add';
        if (k.role === 'sprite' && c.mode === 'add') c.scintille = true; // un arc électrique : il crépite
        if (k.role === 'etat' || k.role === 'derriere') { if (k.role === 'etat') { c.cache = true; } }
        const a = anims.find((q) => q.calque === k.id && q.type !== 'sprite' && q.type !== 'etincelles'); if (a) c.animSrc = animCalque(a, { zone: k.zone }, W, H);
        const sp = anims.find((q) => q.calque === k.id && q.type === 'sprite' && (q.images || q.cols)); if (sp) c.sprite = { src: img(k.fichier), cols: sp.cols || sp.images, images: sp.images || sp.cols, cadence: sp.cadence || 6 };
        if (k.opacite != null) c.opacite = k.opacite;
        if (k.decoupe) { c.decoupe = k.decoupe; c.bord = k.bord; } // une partie de l'image source, posée à l'endroit exact où la plaque peint déjà l'objet
        if (k.bord != null) c.bord = k.bord;
        if (k.role === 'fond') c.fond = true;
        calques.push(c);
      }
      const pts = points(l.points, W, H, l.id, calques, null, ctx);
      const ambiance = (l.animations || []).flatMap((a) => effets(a, W, H, calques)).concat(ctx.appels);
      // il pleut dehors et il y a une vitrine (le reflet qui glisse dessus) : la pluie perle aussi sur la vitre
      if ((l.animations || []).some((a) => a.type === 'pluie' && !a.surVitre)) for (const a of l.animations) if (a.type === 'reflet' && /vitr/i.test(a.note || '')) ambiance.push({ type: 'vitre', zone: Z(a.zone, W, H), n: 34 });
      const lieu = { id: l.id, nom: l.nom, court: (l.nom || '').replace(/^(La|Le|Les|L’|L')\s*/i, ''), largeur: W, hauteur: H, fond: '#0b0710', calques, points: pts, ambiance, son: ambianceSon(l.son && l.son.note), _src: l, recoins: [] };
      out.lieux.push(lieu);
      // un recoin = une vue à part (une image 16:9 + ses points), atteinte par un zoom depuis la zone « depuis » du lieu
      for (const r of l.recoins || []) {
        const rc = [{ id: 'fond-' + r.id, src: img(r.fichier), x: 0, y: 0, l: LW, h: LH, role: 'fond', fond: true }];
        const rctx = { recoins: [], appels: [] };
        const rp = points(r.points, LW, LH, l.id + '/' + r.id, rc, null, rctx);
        // les animations écrites pour le recoin (coordonnées normalisées sur son image), sinon un peu de poussière
        const ra = (r.animations || []).flatMap((a) => effets(a, LW, LH, rc));
        out.lieux.push({ id: l.id + '/' + r.id, nom: r.nom, vue: true, parent: l.id, largeur: LW, hauteur: LH, fond: '#0b0710', calques: rc, points: rp, ambiance: (ra.length ? ra : [{ type: 'poussiere', zone: [0, 0, LW, LH], n: 24, couleur: '#ffe6b0', taille: 1.6 }]).concat(rctx.appels), son: null, _src: r });
      }
    }
    return out;
  };
})();
