/* Fracas · le livre des chapitres : un décor en grand, dix cases, les étoiles ; et le bandeau des modes sur rail.
   FC.chapitres vient de chapitres.js. Tout est ouvert tant qu'on ne ferme pas les portes (réglage « tout ouvert »). */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {});
  if (typeof document === 'undefined' || !FC.jeu || !FC.ui || !FC.chapitres) return;
  const J = FC.jeu, { el, bouton, lire, garder } = FC.ui;
  const GENRES = { casse: 'Casse-tête', agilite: 'Agilité', salle: 'Grande salle', armageddon: 'ARMAGEDDON' };
  const trouver = (id) => { const i = (FC.niveaux || []).findIndex((n) => n.id === id); if (i >= 0) return { n: FC.niveaux[i], i }; const s = (FC.armageddon || []).find((n) => n.id === id); return s ? { n: s, i: -1, salle: true } : null; };
  const etoiles = (t) => { if (!t) return 0; if (t.salle) return ((lire('armageddon', {}) || {})[t.n.id] || {}).etoiles || 0; return ((lire('progression', {}) || {}).etoiles || {})[t.n.id] || 0; };
  const ouverts = () => lire('tout-ouvert', true);
  const reussis = (c) => c.niveaux.filter((x) => etoiles(trouver(x.id)) > 0).length;
  const ouvert = (k) => ouverts() || k === 0 || reussis(FC.chapitres[k - 1]) >= (FC.chapitresOuverture || 6);
  const chapitreDe = (id) => FC.chapitres.findIndex((c) => c.niveaux.some((x) => x.id === id));
  FC.decorDuChapitre = (id) => { const k = chapitreDe(id); return k < 0 ? null : FC.chapitres[k].decor; };
  /* l'identifiant du chapitre dans le plan de l'application (menu/plan/fracas.js) : « bains » pour la salle de bains, « bain » ici */
  const AU_PLAN = { bain: 'bains' };
  FC.chapitreId = (id) => { const k = chapitreDe(id); return k < 0 ? null : AU_PLAN[FC.chapitres[k].id] || FC.chapitres[k].id; };
  FC.numeroDansChapitre = (id) => { const k = chapitreDe(id); return k < 0 ? null : (k + 1) + '-' + (FC.chapitres[k].niveaux.findIndex((x) => x.id === id) + 1); };
  FC.suivantDuChapitre = (id) => { let vu = false; for (const c of FC.chapitres) for (const x of c.niveaux) { if (vu && trouver(x.id)) return x.id; if (x.id === id) vu = true; } return null; };
  FC.ouvrirNiveau = (id) => { const t = trouver(id); if (!t) return false; fermer(); return J.charger(t.i >= 0 ? t.i : t.n); };

  let voile = null, courant = null;
  function fermer() { if (voile) { voile.remove(); voile = null; } }
  const vignettes = {};
  function decor(cv, nom) {
    const src = FC.images && FC.images['decor-' + nom]; if (!src) return;
    let im = vignettes[nom]; if (!im) { im = vignettes[nom] = new Image(); im.src = src; }
    const peindre = () => { const x = cv.getContext('2d'), k = Math.max(cv.width / im.width, cv.height / im.height); x.drawImage(im, (cv.width - im.width * k) / 2, (cv.height - im.height * k) * 0.6, im.width * k, im.height * k); };
    if (im.complete && im.naturalWidth) peindre(); else im.addEventListener('load', peindre, { once: true });
  }
  function ouvrir() {
    fermer();
    if (courant == null) { const k = chapitreDe(J.niveau && J.niveau.id); courant = k < 0 ? 0 : k; }
    voile = el('div', 'fc-voile fc-chap-voile', null, document.body);
    const c = FC.chapitres[courant], livre = el('div', 'fc-chap', null, voile);
    const fond = el('canvas', 'fc-chap-decor', null, livre); fond.width = 1280; fond.height = 600; decor(fond, c.decor);
    const tete = el('header', null, null, livre);
    const titre = el('div', 'fc-chap-titre', null, tete);
    el('small', null, 'Chapitre ' + (courant + 1) + ' sur ' + FC.chapitres.length, titre);
    el('h2', null, c.nom, titre); el('p', null, c.phrase || '', titre);
    if (FC.accueil) bouton(tete, 'fc-chap-accueil', 'Accueil', () => { fermer(); FC.accueil.titre(); });
    bouton(tete, 'fc-chap-x', '✕', fermer).setAttribute('aria-label', 'Fermer');
    const grille = el('div', 'fc-chap-cases', null, livre), libre = ouvert(courant);
    c.niveaux.forEach((x, i) => {
      const t = trouver(x.id), n = etoiles(t);
      const b = bouton(grille, 'fc-case fc-g-' + x.genre + (!t || !libre ? ' fc-absent' : '') + (J.niveau && J.niveau.id === x.id ? ' fc-ici' : ''), '', () => { if (t && libre) FC.ouvrirNiveau(x.id); });
      el('b', null, String(i + 1), b); el('em', null, GENRES[x.genre] || x.genre, b); el('span', null, (t && t.n.nom) || x.nom || x.id, b);
      el('i', null, !t ? 'à venir' : !libre ? 'fermé' : '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n), b);
    });
    const bas = el('nav', null, null, livre);
    bouton(bas, 'fc-chap-fleche', '◀', () => { courant = (courant + FC.chapitres.length - 1) % FC.chapitres.length; ouvrir(); }).setAttribute('aria-label', 'Chapitre précédent');
    FC.chapitres.forEach((d, k) => { const b = bouton(bas, 'fc-chap-puce' + (k === courant ? ' fc-ici' : ''), '', () => { courant = k; ouvrir(); }); const v = el('canvas', null, null, b); v.width = 160; v.height = 90; decor(v, d.decor); el('b', null, String(k + 1), b); b.setAttribute('aria-label', d.nom); });
    bouton(bas, 'fc-chap-fleche', '▶', () => { courant = (courant + 1) % FC.chapitres.length; ouvrir(); }).setAttribute('aria-label', 'Chapitre suivant');
  }
  if (FC.accueil) FC.accueil.maison = ouvrir;
  (FC.surCharge = FC.surCharge || []).push((n) => { const k = chapitreDe(n && n.id); if (k >= 0) courant = k; fermer(); });
  /* pour les menus : la première case non réussie d'un chapitre ; la case voisine dans le livre ; le réglage « tout ouvrir » */
  const cases = () => FC.chapitres.reduce((l, c) => l.concat(c.niveaux), []).filter((x) => trouver(x.id)).map((x) => x.id);
  FC.chapitresEcran = { ouvrir, fermer, ouverts, toutOuvrir: (b) => { garder('tout-ouvert', !!b); if (voile) ouvrir(); },
    voisin: (id, d) => { const l = cases(), i = l.indexOf(id); return i < 0 ? null : l[i + d] || null; },
    premiere: (chap) => { const c = FC.chapitres.find((x) => (AU_PLAN[x.id] || x.id) === chap); if (!c) return null; const l = c.niveaux.filter((x) => trouver(x.id)); const x = l.find((v) => !etoiles(trouver(v.id))) || l[0]; return x ? x.id : null; } };
})(typeof window !== 'undefined' ? window : globalThis);
