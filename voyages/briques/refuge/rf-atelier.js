/* Le refuge vivant — rf-atelier.js (agent I) : l'atelier de pelage.

   Ouvert par l'entrée « Pelage » du menu radial d'une créature : point de départ (les profils de la maison), motif, type de
   fourrure, répartition de la robe, trois nuanciers (racines, pelage, pointes), seconde couleur ou seconde texture, huit
   curseurs d'allure et huit de tempérament et de voix. Tout se voit tout de suite sur la créature (le rendu relit
   `c.profil` à chaque image ; l'évènement `profil:change` est aussi émis).

   RF.atelier.ouvrir(c) · fermer() · estOuvert() */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const A = (RF.atelier = {});

  const NOMS_POIL = ['Rase', 'Normale', 'Angora', 'Frisée', 'Cachemire', 'Ébouriffée', 'Soie', 'Laine bouclée'];
  const NOMS_MOTIF = ['Dégradé', 'Dos ombré', 'Marbré', 'Flancs nuagés', 'Brins mouchetés', 'Uni'];
  const NOMS_ROBE = ['Unie', 'Écharpe', 'Dos et ventre', 'Taches', 'Moitiés'];
  const ALLURE = [['size', 'Taille', .72, 1.31], ['shape', 'Boule ↔ haricot', 0, 1], ['length', 'Longueur du poil', .24, 1.45], ['density', 'Densité', .36, 1],
    ['softness', 'Souplesse', 0, 1], ['wave', 'Ondulation', 0, 1], ['tuft', 'Touffes', 0, 1], ['gradient', 'Contraste du motif', 0, 1]];
  const TEMPERAMENT = [['curiosity', 'Curiosité'], ['caution', 'Prudence'], ['play', 'Goût du jeu'], ['social', 'Sociabilité'], ['energy', 'Énergie'],
    ['sensitive', 'Sensibilité tactile'], ['vocal', 'Loquacité'], ['voice', 'Hauteur de voix']];
  const TRAIT_DE = { curiosity: 'curiosite', caution: 'prudence', play: 'jeu', social: 'sociabilite', energy: 'energie', sensitive: 'sensibilite', vocal: 'loquacite', voice: 'voix' };

  let cible = null, ouvert = false;
  const $ = (s) => document.querySelector(s);
  const ui = () => RF.ui;

  A.estOuvert = () => ouvert;
  A.fermer = function () {
    const b = $('#rf-atelier'); if (b) b.hidden = true;
    ouvert = false; cible = null;
    document.body.classList.remove('atelier-ouvert');
    if (RF.etat) RF.etat.sauver();
  };
  A.ouvrir = function (c) {
    if (!c) return;
    cible = c.id; ouvert = true;
    document.body.classList.add('atelier-ouvert');
    construire();
    $('#rf-atelier').hidden = false;
  };

  function creature() { return cible && RF.etat.creature(cible); }
  function change(c, cle) {
    c.taille = RF.etat.tailleDe(c);
    if (TRAIT_DE[cle] && c.traits) c.traits[TRAIT_DE[cle]] = c.profil[cle];
    c._profilV = (c._profilV || 0) + 1;
    RF.emit('profil:change', { acteurs: [c.id] });
  }
  function liste(items, courant) { return items.map((n, i) => `<option value="${i}"${i === courant ? ' selected' : ''}>${n}</option>`).join(''); }
  function champ(titre, html) { return `<label class="champ"><span>${titre}</span>${html}</label>`; }
  function curseur(k, titre, lo, hi, v, pct) { return `<label class="champ curseur"><span>${titre}</span><input type="range" data-k="${k}" min="${lo}" max="${hi}" step=".01" value="${v}" aria-label="${titre}"><output>${Math.round(100 * v)}${pct ? ' %' : ''}</output></label>`; }

  function construire() {
    const c = creature(); const boite = $('#rf-atelier'); if (!c || !boite) return;
    const p = c.profil, u = ui();
    const depart = RF.PROFILS.map((x, i) => `<option value="${i}">${u.echapper(x.nom)}</option>`).join('');
    boite.innerHTML = `<div class="atelier-tete">${u.pastille(c)}<div><small>Pelage</small><h2>${u.echapper(c.nom)}</h2></div>
  <button class="rond" id="rf-atelier-fermer" aria-label="Fermer l'atelier">${u.picto('fermer')}</button></div>
<div class="atelier-corps">
<fieldset><legend>Point de départ</legend>${champ('Profil', `<select id="rf-at-depart"><option value="">Choisir un profil…</option>${depart}</select>`)}</fieldset>
<fieldset><legend>Allure et pelage</legend>
  ${champ('Motif des nuances', `<select data-s="pattern">${liste(NOMS_MOTIF, p.pattern)}</select>`)}
  ${champ('Type de fourrure', `<select data-s="furType">${liste(NOMS_POIL, p.furType)}</select>`)}
  ${champ('Répartition de la robe', `<select data-s="marking">${liste(NOMS_ROBE, p.marking)}</select>`)}
  ${p.marking ? champ('Robe bicolore', `<input type="checkbox" data-b="twoTone"${p.twoTone ? ' checked' : ''}>`) + champ('Robe bitexture', `<input type="checkbox" data-b="twoTexture"${p.twoTexture ? ' checked' : ''}>`) : ''}
  ${p.marking && p.twoTone ? champ('Deuxième couleur', `<input type="color" data-c="otherColor" value="${p.otherColor || '#e9d8bd'}">`) : ''}
  ${p.marking && p.twoTexture ? champ('Deuxième texture', `<select data-s="furOther">${liste(NOMS_POIL, p.furOther)}</select>`) : ''}
  ${champ('Racines', `<input type="color" data-c="root" value="${p.root}">`)}
  ${champ('Pelage', `<input type="color" data-c="mid" value="${p.mid}">`)}
  ${champ('Pointes', `<input type="color" data-c="tip" value="${p.tip}">`)}
  ${ALLURE.map(([k, t, lo, hi]) => curseur(k, t, lo, hi, p[k], k === 'size')).join('')}
</fieldset>
<fieldset><legend>Tempérament et voix</legend>${TEMPERAMENT.map(([k, t]) => curseur(k, t, 0, 1, p[k])).join('')}</fieldset>
</div>`;
    $('#rf-atelier-fermer').addEventListener('click', () => { u.clic('fermer'); A.fermer(); });
    $('#rf-at-depart').addEventListener('change', (e) => {
      const n = e.target.value; if (n === '') return;
      const src = RF.PROFILS[+n].profil, cc = creature(); if (!cc) return;
      Object.assign(cc.profil, src);
      for (const [k, t] of Object.entries(TRAIT_DE)) if (cc.traits) cc.traits[t] = cc.profil[k];
      change(cc, 'size'); construire();
    });
    boite.querySelectorAll('select[data-s]').forEach((s) => s.addEventListener('change', () => {
      const cc = creature(); if (!cc) return;
      cc.profil[s.dataset.s] = +s.value;
      if (s.dataset.s === 'marking') { const q = cc.profil; if (q.marking === 0) { q.twoTone = false; q.twoTexture = false; } else if (!q.twoTone && !q.twoTexture) q.twoTone = true; change(cc, 'marking'); construire(); return; }
      change(cc, s.dataset.s);
    }));
    boite.querySelectorAll('input[data-b]').forEach((i) => i.addEventListener('change', () => { const cc = creature(); if (!cc) return; cc.profil[i.dataset.b] = i.checked; change(cc, i.dataset.b); construire(); }));
    boite.querySelectorAll('input[data-c]').forEach((i) => i.addEventListener('input', () => { const cc = creature(); if (!cc) return; cc.profil[i.dataset.c] = i.value; change(cc, i.dataset.c); }));
    boite.querySelectorAll('input[data-k]').forEach((i) => i.addEventListener('input', () => {
      const cc = creature(); if (!cc) return;
      cc.profil[i.dataset.k] = +i.value; i.nextElementSibling.textContent = Math.round(100 * i.value) + (i.dataset.k === 'size' ? ' %' : '');
      change(cc, i.dataset.k);
    }));
    boite.querySelectorAll('input,select').forEach((i) => i.addEventListener('change', () => RF.etat.sauver()));
  }

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ouvert) A.fermer(); });
})();
