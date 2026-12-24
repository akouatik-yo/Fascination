/* Voyages — briques/artifice · la régie des feux (liaison entre regie/regie.js et le moteur)
   ARTIFICE_REGIE.creer({ M, AC, scene, panneau, page }) → { regie, activer(on), pads(), tirer(id), prise() }
   - chaque pad tire une pièce du magasin ou une salve (plusieurs pièces espacées, rangées sur la largeur) ;
     toucher un pad, sa touche (1–9, A–Z sans B) ou une note MIDI le déclenche (la brique régie s'en charge) ;
   - la place : alterner (gauche, droite, centre… à chaque coup), ou toujours à gauche, au centre, à droite ;
   - « Prise » : tout ce que tu joues est noté (la régie donne l'heure de chaque appel, ce fichier sait ce qui
     est parti et où) ; à la fin, la prise devient un programme du compositeur : joue ton feu au doigt, puis
     retouche-le. Si le compositeur a une musique, la prise peut se jouer dessus ;
   - « Changer un pad » : le prochain pad touché s'ouvre dans le magasin, la pièce choisie le remplace. */
(function () {
  'use strict';
  const AERIENS = { bombe: 1, salve: 1, fusee: 1 };
  const GRANDES = { mine: 1, comete: 1, chandelle: 1, batterie: 1, rampe: 1, cascade: 1, lance: 1, roue: 1, tourbillon: 1, girandole: 1 };
  const CLE = 'voyages-artifice-regie';
  // les pads d'origine : { id, nom, piece, couleurs?, salve?: { n, pas, ordre: 'gd'|'dg'|'centre'|'ensemble', etendue }, poste? }
  const PADS = [
    { id: 'pivoine', nom: 'Pivoine', piece: 'pivoine-bicolore', couleurs: ['rouge', 'or'] },
    { id: 'chrys', nom: 'Chrysanthème', piece: 'chrysantheme' },
    { id: 'saule', nom: 'Saule d’or', piece: 'saule' },
    { id: 'kamuro', nom: 'Kamuro', piece: 'kamuro' },
    { id: 'anneau', nom: 'Anneau', piece: 'anneau', couleurs: ['bleu'] },
    { id: 'coeur', nom: 'Cœur', piece: 'coeur', couleurs: ['rose'] },
    { id: 'palmier', nom: 'Palmier', piece: 'palmier' },
    { id: 'strobes', nom: 'Strobes', piece: 'strobe-couleur', couleurs: ['vert'] },
    { id: 'crossettes', nom: 'Crossettes', piece: 'crossette' },
    { id: 'salve-gd', nom: 'Salve →', piece: 'pivoine', couleurs: ['violet'], salve: { n: 5, pas: 0.22, ordre: 'gd', etendue: 0.8 } },
    { id: 'salve-dg', nom: 'Salve ←', piece: 'chrysantheme-couleur', couleurs: ['turquoise'], salve: { n: 5, pas: 0.22, ordre: 'dg', etendue: 0.8 } },
    { id: 'salve-c', nom: 'Du centre', piece: 'dahlia', couleurs: ['orange'], salve: { n: 6, pas: 0.3, ordre: 'centre', etendue: 0.85 } },
    { id: 'bouquet', nom: 'Bouquet', piece: 'multi-petales', salve: { n: 7, pas: 0.05, ordre: 'ensemble', etendue: 0.9 } },
    { id: 'marron', nom: 'Marron', piece: 'marron' },
    { id: 'batterie', nom: 'Batterie Z', piece: 'batterie-z' },
    { id: 'cometes', nom: 'Comètes', piece: 'eventail-cometes' },
    { id: 'fontaines', nom: 'Fontaines', piece: 'fontaine', salve: { n: 3, pas: 0.15, ordre: 'barques', etendue: 1 } },
    { id: 'geant', nom: 'Grand saule', piece: 'saule-geant' },
    { id: 'final', nom: 'Final', piece: 'compact-final' },
  ];
  const PLACES = [-0.55, 0.55, -0.15, 0.25, -0.75, 0.75, 0.05, -0.35, 0.4];

  function creer(cx) {
    const { M, AC, scene, panneau, page } = cx;
    const PZ = window.ARTIFICE_PIECES, MAG = window.ARTIFICE_MAGASIN, C = window.ARTIFICE_COULEURS;
    const typeDe = (id) => PZ.normaliser(MAG.PAR_ID[id] || MAG.PAR_ID.pivoine).type;
    const posteDe = (id) => { const t = typeDe(id); return AERIENS[t] ? 'ciel' : GRANDES[t] ? 'barge' : 'barque'; };
    let memo = { pads: {}, place: 'alterner', musique: true };
    try { memo = Object.assign(memo, JSON.parse(localStorage.getItem(CLE) || '{}') || {}); } catch (e) { /* stockage refusé */ }
    const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(memo)); } catch (e) { /* plein */ } };
    const padsDef = () => PADS.map((p) => Object.assign({}, p, memo.pads[p.id] || {}));
    const coul = (p) => { const c = (p.couleurs || (MAG.PAR_ID[p.piece] || {}).couleurs || ['or'])[0]; return C.SELS[c] ? C.SELS[c].css : '#ffd27a'; };

    // ───── tirer un pad : la liste des coups { piece, piste, placement, retard }, puis la mise à feu ─────
    let iPlace = 0, changer = false;
    function placeSuivante() {
      if (memo.place === 'gauche') return -0.55; if (memo.place === 'droite') return 0.55; if (memo.place === 'centre') return 0;
      return PLACES[iPlace++ % PLACES.length];
    }
    function coupsDe(p) {
      const piste = p.poste || posteDe(p.piece), cfg = page.cfg(p.piece);
      const base = { couleurs: (p.couleurs || cfg.couleurs).slice(), calibre: cfg.calibre };
      const s = p.salve, l = [];
      if (piste === 'barque' && s && s.ordre === 'barques') {
        const v = M.vue(), bs = M.barques();
        bs.forEach((b, i) => l.push({ piece: p.piece, piste, retard: i * s.pas, placement: Object.assign({}, base, { u: +Math.max(-1, Math.min(1, (b.sx - v.W / 2) / (v.W * 0.4))).toFixed(3) }) }));
        if (l.length) return l;
      }
      if (!s) {
        const u = piste === 'barque' ? (() => { const v = M.vue(), bs = M.barques(); if (!bs.length) return 0; const b = bs[iPlace++ % bs.length]; return (b.sx - v.W / 2) / (v.W * 0.4); })() : placeSuivante();
        const pl = Object.assign({}, base, { u: +u.toFixed(3) }); if (piste === 'ciel') pl.z = Math.round(540 + Math.random() * 80);
        return [{ piece: p.piece, piste, retard: 0, placement: pl }];
      }
      const n = s.n, E = s.etendue;
      for (let i = 0; i < n; i++) {
        let u, k = i;
        if (s.ordre === 'gd') u = -E + 2 * E * i / Math.max(1, n - 1);
        else if (s.ordre === 'dg') u = E - 2 * E * i / Math.max(1, n - 1);
        else if (s.ordre === 'centre') { k = Math.floor(i / 2); u = (i % 2 ? 1 : -1) * E * (k + 0.5) / Math.ceil(n / 2); }
        else u = -E + 2 * E * i / Math.max(1, n - 1);
        const pl = Object.assign({}, base, { u: +u.toFixed(3) }); if (piste === 'ciel') pl.z = Math.round(540 + Math.random() * 80);
        l.push({ piece: p.piece, piste, retard: +(k * s.pas).toFixed(3), placement: pl });
      }
      return l;
    }
    // ce qui part pendant une prise, dans l'ordre des appels (la régie donne leur heure)
    let journal = [];
    function tirer(id) {
      const p = padsDef().find((x) => x.id === id); if (!p) return null;
      if (changer) { changer = false; majBarre(); page.ouvrirMagasin((pid) => { memo.pads[id] = { piece: pid, nom: (MAG.PAR_ID[pid] || {}).nom || pid, couleurs: undefined, salve: p.salve ? Object.assign({}, p.salve, { ordre: p.salve.ordre === 'barques' && posteDe(pid) !== 'barque' ? 'gd' : p.salve.ordre }) : undefined }; garder(); regie.actualiser(); page.bulle('Le pad « ' + memo.pads[id].nom + ' » est prêt'); }); return null; }
      const coups = coupsDe(p);
      for (const c of coups) M.tirerPiece(MAG.PAR_ID[c.piece] || c.piece, Object.assign({ poste: c.piste }, c.placement, c.retard > 1e-3 ? { retard: c.retard } : {}));
      if (regie && regie.etat().prise) journal.push(coups);
      return coups;
    }

    // ───── la régie générique ─────
    const corps = document.createElement('div'); corps.className = 'regie-corps';
    const barre = document.createElement('div'); barre.className = 'regie-barre';
    panneau.append(barre, corps);
    const regie = window.REGIE.creer({
      hote: corps, cle: CLE, clavier: true, midi: true, horloge: 'propre', general: false, compacte: true,
      etats: () => padsDef().map((p) => ({ id: p.id, nom: p.nom, couleur: coul(p), sous: p.salve ? (p.salve.ordre === 'barques' ? 'barques' : 'salve × ' + p.salve.n) : posteDe(p.piece) === 'ciel' ? 'bombe' : 'au sol', declencher: () => tirer(p.id) })),
      capturer: () => ({}), appliquer() {},
      surPrise: (programme) => versCompositeur(programme),
    });
    regie.activer(false);

    // ───── la barre : la place, la musique, changer un pad, retoucher la dernière prise ─────
    let derniere = null;
    function majBarre() {
      barre.innerHTML = '';
      const seg = document.createElement('div'); seg.className = 'seg'; seg.setAttribute('aria-label', 'Où tirer');
      for (const [k, nom] of [['alterner', 'Alterner'], ['gauche', 'Gauche'], ['centre', 'Centre'], ['droite', 'Droite']]) {
        const b = document.createElement('button'); b.textContent = nom; b.setAttribute('aria-pressed', memo.place === k); b.onclick = () => { memo.place = k; garder(); majBarre(); }; seg.appendChild(b);
      }
      barre.appendChild(seg);
      const comp = AC.comp, aMusique = !!(comp.programme.musique);
      if (aMusique) {
        const b = document.createElement('button'); b.className = 'btn'; b.setAttribute('aria-pressed', !!memo.musique);
        b.textContent = '♪ Sur la musique'; b.title = 'La prise se joue sur la musique du compositeur : « ' + comp.programme.musique.nom + ' »';
        b.onclick = () => { memo.musique = !memo.musique; garder(); majBarre(); }; barre.appendChild(b);
      }
      const bc = document.createElement('button'); bc.className = 'btn'; bc.setAttribute('aria-pressed', changer); bc.textContent = changer ? 'Touche le pad à changer' : 'Changer un pad';
      bc.onclick = () => { changer = !changer; majBarre(); if (changer) page.bulle('Touche le pad à changer : le magasin s’ouvrira'); }; barre.appendChild(bc);
      if (Object.keys(memo.pads).length) { const br = document.createElement('button'); br.className = 'btn'; br.textContent = 'Pads d’origine'; br.onclick = () => { memo.pads = {}; garder(); regie.actualiser(); majBarre(); }; barre.appendChild(br); }
      if (derniere) { const bd = document.createElement('button'); bd.className = 'btn plein'; bd.textContent = 'Retoucher la prise'; bd.title = '« ' + derniere.titre + ' » dans le compositeur'; bd.onclick = retoucher; barre.appendChild(bd); }
    }

    // ───── la prise : au début, la musique (si voulue) ; à la fin, un programme du compositeur ─────
    let enPrise = false;
    function surveiller() {
      requestAnimationFrame(surveiller);
      const p = !!regie.etat().prise;
      if (p === enPrise) return;
      enPrise = p;
      if (p) { journal = []; if (memo.musique && AC.comp.programme.musique) { AC.comp.restaurerMusique().then(() => { if (enPrise) AC.comp.ecouter(0); }); } }
      else AC.comp.ecouter(null);
    }
    requestAnimationFrame(surveiller);
    function versCompositeur(programme) {
      const actions = programme.elements.filter((e) => e.d && e.d.type === 'action');
      const els = [];
      actions.forEach((a, i) => {
        const coups = journal[i]; if (!coups) return;
        for (const c of coups) els.push({ t: +(a.t + c.retard).toFixed(3), piste: c.piste, ancre: 'debut', d: { piece: c.piece, placement: c.placement } });
      });
      journal = [];
      if (!els.length) { page.bulle('Prise vide : touche des pads pendant la prise'); return; }
      const P0 = AC.comp.programme, n = (memo.n = (memo.n || 0) + 1); garder();
      derniere = {
        titre: 'Ma régie ' + n, elements: els, sections: [{ debut: 0, fin: Math.max(...els.map((e) => e.t)) + 4, nom: 'Joué au doigt', genre: 'tableau' }],
        tempo: memo.musique && P0.musique ? P0.tempo : null, musique: memo.musique && P0.musique ? P0.musique : null,
      };
      majBarre();
      page.bulle('Prise : ' + els.length + ' pièces. « Retoucher la prise » l’ouvre dans le compositeur');
    }
    function retoucher() {
      if (!derniere) return;
      const comp = AC.comp;
      page.allerA('compositeur');
      comp.importer(derniere);
      // les pièces aériennes sont calées sur leur éclat : on les retouche sur le temps qu'on voit
      const aer = comp.programme.elements.filter((e) => e.piste === 'ciel').map((e) => e.id);
      if (aer.length) comp.ancre(aer, 'repere');
      comp.selection([]); comp.ajusterVue();
      page.bulle('« ' + derniere.titre + ' » : retouche-le, puis « Lire »');
    }

    // ───── la place dans la page : la scène au-dessus du panneau ─────
    let actif = false;
    function cadrer() {
      if (actif) {
        const r = panneau.getBoundingClientRect();
        if (r.top < innerHeight * 0.25) { scene.style.right = Math.max(0, innerWidth - r.left) + 'px'; scene.style.bottom = ''; }
        else { scene.style.bottom = Math.max(0, innerHeight - r.top) + 'px'; scene.style.right = ''; }
        M.regler({ reference: { w: innerWidth, h: innerHeight } });
      } else { scene.style.bottom = ''; scene.style.right = ''; M.regler({ reference: null }); }
      M.redimensionner();
    }
    window.addEventListener('resize', () => { if (actif) requestAnimationFrame(cadrer); });
    function activer(on) {
      actif = !!on; panneau.hidden = !on; document.body.classList.toggle('regie-ouverte', actif);
      regie.activer(on);
      if (on) { majBarre(); requestAnimationFrame(cadrer); } else { if (regie.etat().prise) regie.prise(false); changer = false; cadrer(); }
    }
    majBarre();
    return { regie, activer, actif: () => actif, pads: padsDef, tirer, coupsDe, derniere: () => derniere, retoucher, PADS };
  }
  window.ARTIFICE_REGIE = { creer, PADS };
})();
