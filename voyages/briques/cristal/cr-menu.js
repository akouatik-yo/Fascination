/* Le Cristal · les menus communs, par l'adaptateur ../menu/depuis-ecrin.js. Tableau « ancien → nouveau » : NOTES.md. */
(function (CR) {
  'use strict';
  const M = window.MENU;
  const trace = (svg) => String(svg).replace(/^<svg[^>]*>|<\/svg>$/g, '');

  CR.menu = function (app, x) {
    M.icone('cr-flocon', '<path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"/>');
    M.icone('cr-plaque', '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M12 8.5v8M8.5 10.5l7 4M15.5 10.5l-7 4"/>');
    const id = () => { const a = app(); return a && a.id; };
    const inst = () => { const a = app(); const i = a && a.instance; return i && !i.bouchon && a.id !== 'rebord' ? i : null; };
    const icone = (t) => { if (!t.icone) return 'outils'; const n = 'cr-o-' + t.id; M.icone(n, trace(t.icone)); return n; };
    const outils = () => { const i = inst(); return (i && i.outils && i.outils()) || []; };
    const actif = () => (outils().find((u) => u.actif) || outils()[0] || {}).id;
    const prendre = (o) => { inst().outil(o); x.relire(); };

    function bas() {
      const i = inst(), l = [];
      if (!i) return l;
      const t = outils(), actions = (i.actions && i.actions()) || [];
      /* les outils côte à côte quand la rangée le permet, sinon dans une bulle « Outil » */
      const fixes = actions.length + (i.plaque ? 1 : 0) + (i.prereglages && i.prereglages().length ? 1 : 0) + (i.reglages && i.reglages().length ? 1 : 0) + (i.recommencer ? 1 : 0);
      if (t.length > 1 && t.length + fixes > 9) { const u = t.find((o) => o.id === actif()); l.push({ id: 'outil', nom: u.nom, icone: icone(u), type: 'choix', choix: t.map((o) => ({ id: o.id, nom: o.nom, icone: icone(o) })), lire: actif, ecrire: prendre }); }
      else if (t.length > 1) for (const o of t) l.push({ id: 'outil-' + o.id, nom: o.nom, icone: icone(o), type: 'outil', lire: () => actif() === o.id, ecrire: () => prendre(o.id) });
      for (const a of actions) l.push({ id: 'geste-' + a.id, nom: a.nom, icone: { lumiere: 'soleil', uv: 'soleil', ciel: 'horizon', jumelles: 'deux' }[a.id] || 'spectacle', type: 'action', actif: () => !!a.actif, faire: () => { i.action(a.id); x.relire(); } });
      if (i.plaque && CR.plaques) l.push({ id: 'en-plaque', nom: 'En plaque', icone: 'cr-plaque', type: 'action', faire: () => x.enPlaque() });
      if (i.prereglages && i.prereglages().length) l.push({ id: 'departs', nom: 'Départs', icone: 'hasard', type: 'action', faire: () => x.departs(i) });
      if (i.reglages && i.reglages().length) l.push({ id: 'regler', nom: 'Régler', icone: 'reglages', type: 'action', faire: () => x.regler(i) });
      if (i.recommencer) l.push({ id: 'recommencer', nom: 'Recommencer', icone: 'recommencer', type: 'action', faire: () => { i.recommencer(); x.relire(); } });
      return l;
    }

    /* la feuille « Garder » montre les plaques du cabinet */
    const plaques = () => (CR.plaques ? CR.plaques.liste() : []);
    const gardable = () => { const i = inst(); return !!(i && i.plaque && CR.plaques); };
    const vignette = (p) => { try { return CR.plaques.vignette(p, 96).toDataURL(); } catch (e) { return null; } };
    const sauver = {
      get liste() {
        if (!gardable() && !plaques().length) return undefined;
        return () => CR.plaques.charger().then(() => plaques().map((p) => ({ id: p.id, nom: p.nom, date: p.date, vignette: vignette(p) })));
      },
      enregistrer: () => (gardable() ? x.enPlaque() : x.toast('Les plaques se font dans les expériences.')),
      ouvrir: (n) => { const p = CR.plaques.lire(n); if (p) app().aller('lanterne', 'plaque', p); },
      supprimer: (n) => CR.plaques.retirer(n)
    };

    return {
      module: 'cristal', icone: 'cr-flocon', classe: 'cr-ecrin',
      peau: { matiere: 'verre', accent: '#cfe8ff', fond: '#152234', trait: '#eef7ff' },
      scene: () => id() || 'flocon',
      aller: (s) => { if (app()) x.aller(s); },
      sauver,
      photo: () => { const i = app() && app().instance; return i && i.photo(Math.min(2400, Math.round(innerWidth * Math.max(2, devicePixelRatio || 1)))); },
      temps: { pause: { visible: () => !!(inst() && inst().pause), lire: () => !!(inst() && inst().enPause && inst().enPause()), ecrire: (v) => { const i = inst(); if (i) { i.pause(v); x.relire(); } } } },
      gauche: () => [
        { id: 'fiches', nom: 'Atlas', icone: 'carnet', type: 'action', visible: () => !!CR.fiches, faire: () => x.atlas() },
        { id: 'plaques', nom: 'Cabinet', icone: 'cr-plaque', type: 'action', visible: () => !!CR.plaques, faire: () => x.cabinet() },
        { id: 'hiver', nom: 'Un hiver', icone: 'spectacle', type: 'action', visible: () => x.spectacle(), faire: () => x.hiver() },
        { id: 'entree', nom: 'Cabane', icone: 'lieux', type: 'action', visible: () => !!id() && id() !== 'rebord', faire: () => x.cabane() }],
      bas,
      cache: () => document.body.classList.contains('cr-spectacle')
    };
  };
})(window.CR);
