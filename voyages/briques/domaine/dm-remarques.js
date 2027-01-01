/* Le domaine · le bouton orange (briques/remarques) : où l'on est, ce que l'on vise, l'image, les modules déplacés.
   DM.remarques.installer(version) */
(function () {
  'use strict';
  const DM = window.DM, T = window.THREE;
  const MATIERES = { carton: 'volume en carton', mur: 'mur', sol: 'sol', bois: 'bois (meuble, marches ou tronc)', sombre: 'volume sombre', toit: 'toit', pierre: 'pierre', herbe: 'herbe', feuille: 'arbre', ombre: 'sol du sous-bois', sable: 'sable', eau: 'eau', verre: 'vitre', or: 'objet doré', feu: 'feu', rouge: 'volume rouge', bleu: 'volume bleu', vert: 'volume vert', rose: 'volume rose', violet: 'volume violet', nuit: 'volume bleu nuit' };
  /* « du salon », « de la cuisine », « des dunes »… */
  function du(id) {
    if (id === 'ile') return 'de l’île';
    if (id === 'dehors') return 'du manoir, dehors';
    const n = DM.nomLieu(id), m = /^(Les |Le |La |L’)?(.*)$/.exec(n), a = (m[1] || '').trim();
    return a === 'Le' ? 'du ' + m[2] : a === 'La' ? 'de la ' + m[2] : a === 'Les' ? 'des ' + m[2] : a === 'L’' ? 'de l’' + m[2] : 'de ' + n.charAt(0).toLowerCase() + n.slice(1);
  }
  const nomVue = (lieu, vue) => { const d = DM.lieux[lieu], v = d && d.vues.find((x) => x.id === vue); return (v && v.nom) || vue; };
  const rond = (x) => Math.round(x * 100) / 100;

  function ou() {
    const e = DM.etat(); if (!e || !e.lieu) return { lieu: 'ailleurs', nom: 'Hors du domaine' };
    const s = DM.scene3d(), p = s && s.camera.position, h = DM.hote(), pan = h && h.querySelector('.dm-panneau');
    return { lieu: e.lieu, nom: DM.nomLieu(e.lieu), vue: e.vue, vueNom: nomVue(e.lieu, e.vue), mode: e.mode, regard: { az: rond(e.az), el: rond(e.el) }, module: e.choisi || undefined,
      oeil: p ? { x: rond(p.x), y: rond(p.z), h: rond(p.y) } : undefined, accueil: DM.accueil && DM.accueil.visible() ? true : undefined, panneau: pan ? pan.dataset.panneau : undefined };
  }

  /* le lancer de rayon : la première surface visible sous le doigt */
  function rayon(x, y) {
    const s = DM.scene3d(), ici = DM.etat(); if (!s || !ici) return null;
    const r = s.toile.getBoundingClientRect(), rc = new T.Raycaster();
    rc.setFromCamera(new T.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), s.camera);
    let touche = null, module = null, groupe = null;
    for (const t of rc.intersectObjects(s.scene.children, true)) {
      if (!t.object.isMesh) continue;
      let vu = true, m = null, g = null;
      for (let o = t.object; o && o !== s.scene; o = o.parent) { if (!o.visible) vu = false; if (o.userData.module) m = o.userData.module; if (o.userData.lieu) g = o; }
      if (vu) { touche = t; module = m; groupe = g; break; }
    }
    const lieu = (groupe && groupe.userData.lieu) || ici.lieu, point = touche ? { x: rond(touche.point.x), y: rond(touche.point.z), h: rond(touche.point.y) } : null;
    const rend = (nom, sorte, plus) => Object.assign({ nom, sorte, lieu, lieuNom: DM.nomLieu(lieu), point }, plus);
    const chezMoi = { lieu: ici.lieu, lieuNom: DM.nomLieu(ici.lieu) };
    if (module) return rend('le module « ' + DM.nomModule(module) + ' »', 'module', Object.assign({ module }, chezMoi));
    /* une porte est un trou dans un mur : le rayon passe au travers, on regarde s'il frôle le seuil d'un passage */
    for (const p of DM.lieux[ici.lieu].passages) {
      if (p.de && ![].concat(p.de).includes(ici.vue)) continue;
      const c = new T.Vector3(p.pos[0], p.pos[2] + 1.1, p.pos[1]);
      if (rc.ray.distanceToPoint(c) < .8 && (!touche || rc.ray.origin.distanceTo(c) < touche.distance + .8)) return rend('le passage vers « ' + p.nom + ' »', 'passage', Object.assign({ vers: p.vers }, chezMoi));
    }
    if (!touche) return rend('le ciel', 'ciel', chezMoi);
    const q = touche.point;
    if (((groupe && groupe.userData.gens) || []).some(([a, b, h]) => Math.hypot(q.x - a, q.z - b) < .3 && q.y >= h - .05 && q.y <= h + 1.75)) return rend('la silhouette ' + du(lieu), 'silhouette');
    const mat = touche.object.name;
    if (mat === 'eau' && (lieu === 'ile' || lieu === 'dehors')) return rend('la mer', 'matiere', { matiere: mat });
    return rend((MATIERES[mat] || 'volume') + ' ' + du(lieu), 'matiere', { matiere: mat });
  }

  /* ce qui est sous le doigt : une étiquette ou un bouton de la page, sinon la maquette */
  function viser(x, y) {
    const h = DM.hote(), e = document.elementsFromPoint(x, y).find((q) => !q.closest('[data-rm]'));
    if (!h || !e || !h.contains(e)) return null;
    if (e.classList.contains('dm-toile') || e === h) return rayon(x, y);
    const ici = DM.etat() || {}, dit = (t) => (t || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    const rend = (nom, sorte, plus) => Object.assign({ nom, sorte, lieu: ici.lieu, lieuNom: ici.lieu && DM.nomLieu(ici.lieu), point: null }, plus);
    const c = e.closest('.dm-carte,.dm-cercle,.mr-cercle,.mr-sortie');
    if (c) {
      const t = dit(c.getAttribute('aria-label') || c.textContent);
      if (c.classList.contains('dm-carte')) return Object.assign(rayon(x, y) || rend('', 'module'), { nom: 'le module « ' + t + ' »', sorte: 'module', module: c.dataset.module });
      const sorte = c.classList.contains('dm-module') ? 'l’étiquette du module' : c.classList.contains('dm-vue') ? 'le repère de vue' : c.classList.contains('dm-secret') ? 'l’étiquette du passage secret' : 'l’étiquette du passage';
      return rend(sorte + ' « ' + t + ' »', 'etiquette', { point: (rayon(x, y) || {}).point || null });
    }
    const plan = e.closest('.dm-panneau [data-lieu]');
    if (plan) return rend('le plan : ' + DM.nomLieu(plan.dataset.lieu), 'plan', { vers: plan.dataset.lieu });
    const b = e.closest('button');
    if (b) return rend('le bouton « ' + dit(b.getAttribute('aria-label') || b.textContent) + ' »', 'bouton');
    const z = e.closest('.dm-panneau,.dm-accueil,.dm-fiche,.dm-vues,.dm-titre,.dm-message');
    if (z) return rend(z.matches('.dm-panneau') ? 'le panneau « ' + dit(z.getAttribute('aria-label')) + ' »' : z.matches('.dm-accueil') ? 'le menu d’accueil' : z.matches('.dm-fiche') ? 'la fiche du module' : z.matches('.dm-vues') ? 'le sélecteur de vues' : 'le texte « ' + dit(z.textContent) + ' »', 'panneau');
    return rayon(x, y);
  }

  const deplaces = () => Object.entries(DM.deplacements);
  DM.remarques = {
    ou, viser,
    installer(version) {
      const R = window.REMARQUES; if (!R) return null;
      return R.installer({
        version, ou, viser,
        capturer: () => { DM.redessiner(); const e = DM.etat(); return R.composer({ attendre: !!e && e.mode === 'scene' }); },
        menu: () => [{ id: 'deplaces', nom: 'Modules déplacés' + (deplaces().length ? ' (' + deplaces().length + ')' : ''), faire: () => DM.carnet() }],
        joindre: () => (deplaces().length && DM.carnetTexte ? { titre: 'Modules à déplacer', texte: DM.carnetTexte(), deplacements: Object.assign({}, DM.deplacements) } : null),
        /* les notes écrites de l'ancien carnet passent dans le journal */
        anciennes: {
          lire: () => DM.garde.lire('carnet', []).map((n) => ({ genre: 'ecrit', texte: n.texte, t: new Date(n.t || 0).toISOString(), ou: { lieu: n.lieu, nom: DM.nomLieu(n.lieu), vue: n.vue, vueNom: nomVue(n.lieu, n.vue) } })),
          oublier: () => { try { localStorage.removeItem('vy-dm-carnet'); } catch (e) { /* */ } },
        },
      });
    },
  };
})();
