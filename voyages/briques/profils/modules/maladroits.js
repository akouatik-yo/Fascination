/* Profils · la liste des Maladroits */
(function () {
  'use strict';
  const CLE = 'maladroits.v1';
  const lireIci = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#e9dcc3"/><path d="M32 66l-8 22M60 66l12 20" stroke="#5a4636" stroke-width="6" stroke-linecap="round"/><ellipse cx="46" cy="48" rx="30" ry="24" fill="#9aa0a6"/><circle cx="38" cy="40" r="10" fill="#fff"/><circle cx="62" cy="38" r="8" fill="#fff"/><circle cx="40" cy="43" r="4"/><circle cx="61" cy="35" r="3.5"/></svg>');
  const PENSIONNAIRES = [['galet', 'Le galet'], ['accordeon', 'L’accordéon ventru'], ['echassier', 'L’échassier asymétrique'], ['trois-genoux', 'Trois Genoux'], ['quinze', 'Quinze centimètres'], ['chaussette', 'La chaussette'], ['pomme-de-pin', 'La pomme de pin'], ['mannequin', 'Le petit mannequin']];

  function releve(S, lire) {
    const m = lire(CLE); if (!m) return;
    let gen = 0, cm = 0;
    for (const f of m.familles || []) {
      if (!f) continue;
      gen = Math.max(gen, f.gen || 0); cm = Math.max(cm, f.recordCm || 0);
      if (f.gen > 0 && PENSIONNAIRES.some((p) => p[0] === f.cle)) S.vu('p-' + f.cle);
      if (f.gen > 0 && String(f.cle || '').indexOf('atelier-') === 0) S.vu('mienne-apprend');
      if (f.cousines) S.vu('cousines');
    }
    if (gen >= 1) S.vu('fratrie');
    if (gen >= 10) S.vu('gen-10');
    if (gen >= 30) { S.vu('gen-30'); S.medaille('arriere'); }
    if (gen) S.record('generation', gen);
    if (cm > 0) S.record('distance', Math.round(cm));
    const c = (m.creatures || []).map((x) => (x && (x.plan || x)) || {});
    if (c.length) S.vu('creature');
    if (c.some((p) => (p.yeux || []).length >= 6)) S.medaille('regards');
    if ((m.parcours || []).length || (m.reglages && m.reglages.salon && m.reglages.salon.parcours)) S.vu('parcours');
  }

  PF.module('maladroits', {
    nom: 'Les maladroits',
    decouvertes: [
      { id: 'fratrie', nom: 'Sa fratrie', groupe: 'La table', indice: 'Huit petits sur huit pistes', poids: 1 },
      ...PENSIONNAIRES.map(([id, nom]) => ({ id: 'p-' + id, nom, groupe: 'Les pensionnaires', indice: 'À élever sur la table, au moins une génération', poids: 1 })),
      { id: 'gen-10', nom: 'Dixième génération', groupe: 'La table', indice: 'On peut en passer dix d’un coup', poids: 1 },
      { id: 'gen-30', nom: 'Trentième génération', groupe: 'La table', indice: 'La patience de toute une famille', poids: 1 },
      { id: 'atelier', nom: 'L’atelier', groupe: 'La maison', indice: 'Là où l’on colle des pattes et des yeux', poids: 1 },
      { id: 'creature', nom: 'Ma créature', groupe: 'La maison', indice: 'À l’atelier : des pattes, « Le lâcher ! », puis « Le laisser apprendre »', poids: 1 },
      { id: 'mienne-apprend', nom: 'Elle apprend à marcher', groupe: 'La maison', indice: 'Ce que tu as fabriqué peut s’entraîner', poids: 1 },
      { id: 'salon', nom: 'Le salon', groupe: 'La maison', indice: 'Un voyage semé d’embûches ménagères', poids: 1 },
      { id: 'parcours', nom: 'Mon parcours', groupe: 'La maison', indice: 'Range le salon à ta façon', poids: 1 },
      { id: 'cousines', nom: 'Les cousines', groupe: 'La maison', indice: 'Deux familles, le même départ', poids: 1 },
      { id: 'cinema', nom: 'La séance', groupe: 'La maison', indice: 'Il suffit de regarder', poids: 1 }
    ],
    medailles: [
      { id: 'arriere', nom: 'Arrière-arrière-mamie', texte: 'Trente générations. Personne ne tombe plus tout à fait pareil.' },
      { id: 'sauvetage', nom: 'Sauvetage en plein vol', texte: 'A attrapé un petit avant la catastrophe. Ou juste après.' },
      { id: 'regards', nom: 'Il vous voit', texte: 'Six yeux autocollants ou plus. Aucun ne regarde au même endroit.', secret: true },
      { id: 'public', nom: 'Public fidèle', texte: 'Est resté jusqu’au troisième numéro.', secret: true }
    ],
    records: [
      { id: 'distance', nom: 'Le plus long voyage d’un maladroit', unite: 'cm', sens: 'plus' },
      { id: 'generation', nom: 'La plus vieille lignée', unite: 'générations', sens: 'plus' }
    ],
    deja(S, lire) { releve(S, lire); },
    async creations(lire) {
      const m = lire(CLE) || {};
      const creatures = (m.creatures || []).map((c, i) => { const p = c.plan || c; return { cle: 'creature:' + (p.id || i), nom: p.nom || 'Ta créature', genre: 'objet', vignette, date: 0 }; });
      const familles = (m.familles || []).filter((f) => f && f.gen > 0).map((f) => ({ cle: 'famille:' + f.nom, nom: f.nom + ' (génération ' + f.gen + ')', genre: 'objet', vignette, date: 0 }));
      return creatures.concat(familles);
    },
    suivre(S) {
      const ML = window.ML; if (!ML) return;
      releve(S, lireIci);
      S.stock(CLE, () => releve(S, lireIci));
      let numero = null, numeros = 0;
      S.chaque(900, () => {
        const vue = document.body.dataset.mlVue;
        if (vue && vue !== 'table') S.vu(vue);
        const C = ML.coquille, i = C && vue && C.instance && C.instance(vue);
        const v = i && (i.vue || i);
        if (vue === 'table' && [...document.querySelectorAll('.ml-etiq')].some((t) => !t.hidden && /aidée/.test(t.textContent))) S.medaille('sauvetage');
        if (vue === 'cinema' && v && typeof v.etat === 'function') { const n = v.etat().n; if (n != null && n !== numero) { numero = n; if (++numeros >= 3) S.medaille('public'); } }
      });
      const d = String(S.demande || '');
      if (d) {
        const m = lireIci(CLE) || {};
        const aller = () => {
          const C = ML.coquille; if (!C || !C.vue || !C.vue()) return setTimeout(aller, 700);
          try {
            const c = (m.creatures || []).map((q) => q.plan || q).find((p, i) => 'creature:' + (p.id || i) === d);
            const f = (m.familles || []).find((q) => 'famille:' + q.nom === d);
            if (c) C.aller('atelier', { plan: c });
            /* un pensionnaire se rouvre par son nom de pensionnaire : par son plan, la table le prendrait pour une créature neuve et sa lignée serait perdue */
            else if (f && PENSIONNAIRES.some((q) => q[0] === f.cle)) C.aller('table', { id: f.cle });
            else if (f && f.plan) C.aller('table', { plan: f.plan });
          } catch (x) { /* on reste sur la table */ }
          S.fini();
        };
        aller();
      }
    }
  });
})();
