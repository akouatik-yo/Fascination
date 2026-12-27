/* Le Temps des rouages — la coquille : quelques boutons discrets, les curseurs, ce que dit la pièce touchée, et la galerie des machines.
   Une machine se branche ainsi : RO.objets.push({ id, nom, creer?, entrer?, sortir?, pas(dt), rendre(), doigt(type, x, y, id) }).
   Tant qu'un objet n'existe pas, rien ne s'affiche : ni flèche, ni nom, ni socle vide. */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
RO.objets = RO.objets || [];
if (typeof document !== 'undefined') {
(function () {
  const Y = RO.voyage;
  const el = (tag, parent, o) => { const e = document.createElement(tag); if (o) Object.assign(e, o); if (parent) parent.appendChild(e); return e; };
  const SVG = {
    son: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path class="on" d="M16 8.5q2.6 3.5 0 7M18.6 6q4.4 6 0 12"/><path class="off" d="M16.5 9l5 6M21.5 9l-5 6"/></svg>',
    plein: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>',
    revoir: '<svg viewBox="0 0 24 24"><path d="M5.5 8.5A7.5 7.5 0 1 1 4.5 13M5 3.5v5.3h5.3"/></svg>',
    g: '<svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg>', d: '<svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg>'
  };
  const ui = el('div', document.body, { id: 'ro-ui' }), noir = el('div', document.body, { id: 'ro-noir' });
  const appui = (b, f) => (RO.appui ? RO.appui(b, f) : b.addEventListener('click', () => f(b)));
  const bouton = (parent, texte, f, o) => { const b = el('button', parent, { type: 'button' }); if (texte[0] === '<') { b.innerHTML = texte; b.className = 'icone'; } else b.textContent = texte; if (o) b.setAttribute('aria-label', o); appui(b, f); return b; };

  const coin = el('div', ui, { id: 'ro-coin' }), nav = el('nav', ui), panneau = el('div', ui, { id: 'ro-panneau' }), fiche = el('div', ui, { id: 'ro-fiche' }), mot = el('p', ui, { id: 'ro-mot' }), date = el('p', ui, { id: 'ro-date' }), nom = el('p', ui, { id: 'ro-nom' });
  let tMot = 0;
  const dire = RO.mot = (texte, secs) => { mot.textContent = texte || ''; mot.classList.toggle('vu', !!texte); clearTimeout(tMot); if (texte) tMot = setTimeout(() => mot.classList.remove('vu'), (secs || 3.5) * 1000); };

  /* ---- la grande horloge : trois boutons et leurs curseurs ---- */
  let ouvert = null;
  const bForce = bouton(nav, 'Suivre la force', () => fondre(() => { ouvrirPanneau(null); Y.suivre(); }));
  const bEcl = bouton(nav, 'Éclater', () => ouvrirPanneau(ouvert === 'eclate' ? null : 'eclate'));
  const bTemps = bouton(nav, 'Le temps', () => ouvrirPanneau(ouvert === 'temps' ? null : 'temps'));
  const bRemettre = bouton(nav, 'Tout remettre', () => { fondre(() => Y.remettre()); }); bRemettre.hidden = true;
  const curseur = (parent, min, max, f, label) => { const i = el('input', parent, { type: 'range', min: String(min), max: String(max), value: '0', step: '1' }); i.setAttribute('aria-label', label); i.addEventListener('input', () => f(Number(i.value) / 1000)); return i; };
  const pE = el('div', panneau), cE = curseur(pE, 0, 1000, (v) => Y.eclater(v), 'Vue éclatée');
  const pT = el('div', panneau), cT = curseur(pT, -1000, 1000, (s) => Y.vitesse(Math.abs(s) < 0.05 ? 0 : s), 'Vitesse du temps');
  bouton(pT, 'Maintenant', () => { cT.value = '0'; Y.maintenant(); dire('L’heure qu’il est.', 2); });
  function ouvrirPanneau(quoi) {
    ouvert = quoi; pE.hidden = quoi !== 'eclate'; pT.hidden = quoi !== 'temps'; bEcl.classList.toggle('ici', quoi === 'eclate'); bTemps.classList.toggle('ici', quoi === 'temps');
    if (quoi === 'eclate' && Y.eclateVers < 0.05) { Y.eclater(1); cE.value = '1000'; }
    if (quoi !== 'eclate' && Y.eclateVers > 0.001) { Y.eclater(0); cE.value = '0'; }
    if (quoi) { fiche.hidden = true; Y.choisi = null; }
  }
  RO.ecouter('curseurs', () => { cE.value = String(Math.round(Y.eclateVers * 1000)); if (Y.eclateVers > 0.01 && ouvert !== 'eclate') { ouvert = 'eclate'; pE.hidden = false; pT.hidden = true; bEcl.classList.add('ici'); bTemps.classList.remove('ici'); } else if (!Y.eclateVers && ouvert === 'eclate') ouvrirPanneau(null); });

  /* ---- la pièce touchée ---- */
  const fMot = el('b', fiche), fPlus = el('i', fiche), fActes = el('span', fiche);
  const acte = (texte, a) => bouton(fActes, texte, () => fondre(() => Y.deranger(a), 0.12));
  const bRet = acte('Retirer', 'retirer'), bMoins = acte('− dents', 'moins'), bPlus = acte('+ dents', 'plus'), bCourt = acte('Plus court', 'raccourcir'), bLong = acte('Plus long', 'allonger');
  let tFiche = 0;
  RO.ecouter('choix', (c) => { clearTimeout(tFiche); fiche.hidden = !c; if (!c) return; fMot.textContent = c.mot; fPlus.textContent = c.plus || ''; bRet.hidden = bMoins.hidden = bPlus.hidden = !c.roue; bCourt.hidden = bLong.hidden = !c.balancier; if (!c.roue && !c.balancier) tFiche = setTimeout(() => { fiche.hidden = true; }, 4500); });
  RO.ecouter('derange', (etat) => { bRemettre.hidden = !Y.modifie; if (!Y.modifie) return; dire(etat.bloque.length ? 'Ça coince.' : etat.libre.length ? 'Plus rien ne retient le poids.' : etat.arretes.length || etat.nonEngrenes.length ? 'Une partie s’arrête.' : 'Ça tourne autrement.', 4); });

  /* ---- la galerie (format : CONTRAT.md, « Ajouts (E) : la galerie ») ---- */
  const NOMS = { horloge: 'La grande horloge', tourbillon: 'La montre à tourbillon', automate: 'L’automate qui dessine', serrures: 'Les serrures et le coffre', calcul: 'Les machines à calculer', effeuilleuse: 'L’Effeuilleuse', rosee: 'La goutte de rosée', attend: 'La roue qui attend', futiles: 'Les machines futiles', etabli: 'L’établi', reparer: 'Réparer' };
  const ORDRE = ['horloge', 'tourbillon', 'automate', 'serrures', 'calcul', 'anticythere', 'effeuilleuse', 'rosee', 'attend', 'etabli', 'reparer'];
  const rang = (id) => { const i = ORDRE.indexOf(id); return i < 0 ? ORDRE.length : i; };
  let liste = [], ici = 0, tour = 0;
  const bG = bouton(ui, SVG.g, () => aller(ici - 1), 'Machine précédente'), bD = bouton(ui, SVG.d, () => aller(ici + 1), 'Machine suivante'); bG.id = 'ro-g'; bD.id = 'ro-d';
  const sous = el('div', ui, { id: 'ro-sous' });
  const ajouter = (texte, f) => bouton(sous, texte, f);
  const inscrire = (o) => { if (!o || !o.id || liste.some((q) => q.id === o.id)) return; if (!RO.vues[o.id]) RO.vues[o.id] = o; liste.push({ id: o.id, nom: o.nom || NOMS[o.id] || o.id }); };
  const recenser = () => {
    liste = [{ id: 'horloge', nom: NOMS.horloge }];
    for (const o of RO.objets) inscrire(o);
    for (const k in RO.vues) if (k !== 'horloge' && k !== 'machine' && k !== 'attente' && !liste.some((q) => q.id === k)) liste.push({ id: k, nom: NOMS[k] || k });
    liste.sort((a, b) => rang(a.id) - rang(b.id));
    RO.vues.attente = { rendre: () => {} };
    habillerAutomate();
  };
  /* partout la même règle : cinq commandes visibles au plus, le reste derrière « Déranger » (rien n'est déplacé : les machines gardent leurs boutons) */
  const GARDER = { tourbillon: ['Ralenti', 'L’échappement', 'Remonter', 'Éclater', 'Debout'] };
  const ranger = (id) => {
    const barre = document.querySelector('#ro-petits-' + id + ' > div') || (sous.children.length ? sous : null);
    if (!barre || barre.querySelector('.ro-tiroir') || barre.querySelector('.ro-rang')) return;
    const l = [...barre.children].filter((e) => /^(BUTTON|LABEL|INPUT)$/.test(e.tagName)); if (l.length <= 5) return;
    const g = GARDER[id]; let n = 0; for (const e of l) { if (n < 5 && (!g || g.includes(e.textContent.trim()))) n++; else e.classList.add('ro-cache'); }
    const b = bouton(barre, 'Déranger', () => { b.classList.toggle('ici', barre.classList.toggle('ro-ouvert')); }); b.classList.add('ro-tiroir');
  };
  /* l'automate : sa barre est tenue ici ; la taille des cames part seule quand on a fini de tracer */
  const habillerAutomate = () => {
    const A = RO.automate, v = RO.vues.automate; if (!A || !A.faire || !v || v.habille) return; v.habille = true; if (A.scene) A.scene.barre = () => {};
    const entrer = v.entrer, pas = v.pas, doigt = v.doigt; let attente = 0, bDessin = null, outils = [];
    const marquer = () => { if (bDessin) bDessin.classList.toggle('ici', A.etat.mode === 'trace'); for (const [b, id] of outils) b.classList.toggle('ici', A.etat.outil === id); };
    const barre = () => {
      sous.textContent = ''; const rang = el('div', sous, { className: 'ro-rang' }), plus = el('div', sous, { className: 'ro-rang' }); plus.hidden = true;
      bDessin = bouton(rang, 'Dessiner', () => { attente = 0; A.faire('tracer'); marquer(); dire('Dessinez, puis levez le doigt.', 4); });
      for (const [id, n] of [['voilier', 'Voilier'], ['chat', 'Chat'], ['marguerite', 'Marguerite']]) bouton(rang, n, () => fondre(() => { attente = 0; A.faire(id); marquer(); }));
      bouton(rang, 'Éclater', () => A.faire('eclater'));
      const bD = bouton(rang, 'Déranger', () => { plus.hidden = !plus.hidden; bD.classList.toggle('ici', !plus.hidden); if (plus.hidden && A.etat.outil !== 'voir') A.faire('voir'); marquer(); });
      outils = [['lime', 'Limer'], ['decale', 'Décaler'], ['echange', 'Échanger']].map(([id, n]) => [bouton(plus, n, () => { attente = 0; A.faire(A.etat.outil === id ? 'voir' : id); marquer(); }), id]);
      bouton(plus, 'Réparer', () => A.faire('reparer'));
      const r = el('input', plus, { type: 'range', min: '-2', max: '2.5', step: '0.1' }); r.value = String(Math.log2(A.etat.vitesse || 1)); r.setAttribute('aria-label', 'Vitesse'); r.addEventListener('input', () => A.regulateur(Math.pow(2, Number(r.value))));
      marquer();
    };
    v.entrer = (o) => { attente = 0; entrer(o); barre(); };
    v.doigt = (t, x, y, id) => { if (t === 'pose') attente = 0; doigt(t, x, y, id); if (t === 'leve' && A.etat.mode === 'trace') attente = 1.8; };
    v.pas = (dt) => { pas(dt); if (attente > 0 && A.etat.mode === 'trace' && !(RO.doigts && RO.doigts.size) && (attente -= dt) <= 0) { A.faire('tailler'); marquer(); if (A.etat.mode !== 'trace') dire('Les cames se taillent.', 3); } };
  };
  /* les serrures : leurs quatre modèles, tant qu'elles ne posent pas elles-mêmes leurs boutons */
  const sousMenu = (id) => {
    if (id !== 'serrures' || !RO.serrures || sous.children.length) return;
    const S = RO.serrures, T = { goupilles: 'Goupilles', cadenas: 'Cadenas', gorges: 'Gorges', coffre: 'Coffre' }; S.liste.forEach((n, i) => { const b = ajouter(T[n] || n, () => { fondre(() => S.ouvrir(i)); for (const q of sous.children) q.classList.remove('ici'); b.classList.add('ici'); }); if (S.vue && S.vue.n === n) b.classList.add('ici'); }); if (S.eclater) ajouter('Éclater', () => S.eclater());
  };
  let tFondu = 0, tNom = 0;
  /* un passage par le noir : ce qui est long à préparer se fait quand on ne voit rien */
  function fondre(f, secs) { clearTimeout(tFondu); noir.style.transitionDuration = (secs || 0.25) + 's'; noir.classList.add('vu'); tFondu = setTimeout(() => { try { f(); } catch (e) { console.error(e); } requestAnimationFrame(() => noir.classList.remove('vu')); }, (secs || 0.25) * 1000 + 30); }
  /* quitter (sortir libère), préparer (creer, à chaque entrée, au besoin sur plusieurs images), entrer */
  const changer = (i, fini) => {
    const moi = ++tour, vieux = RO.vues[RO.vue]; ici = (i + liste.length) % liste.length; const q = liste[ici], o = RO.vues[q.id];
    try { if (vieux && vieux.sortir) vieux.sortir(); } catch (e) { console.error(e); }
    RO.eclate && RO.eclate.effacer && RO.eclate.effacer(); ouvrirPanneau(null); fiche.hidden = true; sous.textContent = '';
    RO.vue = 'attente'; document.body.classList.toggle('ro-ailleurs', q.id !== 'horloge'); dire('');
    clearTimeout(tNom); nom.textContent = q.nom; nom.classList.add('vu');
    const entrer = () => { if (moi !== tour) return; RO.vue = q.id; try { if (o.entrer) o.entrer(null); } catch (e) { console.error(e); } sousMenu(q.id); ranger(q.id); setTimeout(() => { if (moi === tour) ranger(q.id); }, 400); tNom = setTimeout(() => nom.classList.remove('vu'), 2600); if (fini) fini(); };
    /* une barre rebâtie à chaque entrée ne s'empile pas */ for (const b of document.querySelectorAll('#ro-petits-' + q.id)) b.remove();
    let r; try { r = o.creer && o.creer(); } catch (e) { console.error(e); }
    if (r && typeof r.next === 'function') { const pas = () => { if (moi !== tour) return; let f = true; try { f = r.next().done; } catch (e) { console.error(e); } if (f) entrer(); else requestAnimationFrame(pas); }; requestAnimationFrame(pas); }
    else if (r && typeof r.then === 'function') r.then(entrer, (e) => { console.error(e); entrer(); });
    else entrer();
  };
  function aller(i) { clearTimeout(tFondu); noir.style.transitionDuration = '.35s'; noir.classList.add('vu'); tFondu = setTimeout(() => changer(i, () => requestAnimationFrame(() => noir.classList.remove('vu'))), 380); }
  RO.aller = (id) => { const i = liste.findIndex((q) => q.id === id); if (i >= 0) changer(i); };
  RO.galerie = () => liste.map((q) => q.id);
  const fleches = () => { bG.hidden = bD.hidden = liste.length < 2; };
  RO.ecouter('pret', () => { recenser(); fleches(); RO.vue = 'horloge'; });
  /* sur un ordinateur : la molette approche */
  window.addEventListener('wheel', (e) => { if (RO.vue !== 'horloge' || Y.mode !== 'libre' || e.target !== RO.toile) return; e.preventDefault(); Y.but.d = Math.max(450, Math.min(Y.d0() * 1.5, Y.but.d * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
  /* glisser depuis le bord change aussi de machine */
  let bord = null;
  window.addEventListener('pointerdown', (e) => { bord = e.target === RO.toile && (e.clientX < 22 || e.clientX > innerWidth - 22) ? { x: e.clientX, id: e.pointerId } : null; }, true);
  window.addEventListener('pointerup', (e) => { if (bord && e.pointerId === bord.id && liste.length > 1 && Math.abs(e.clientX - bord.x) > 90) aller(ici + (e.clientX < bord.x ? 1 : -1)); bord = null; }, true);

  /* ---- le son, le plein écran, revoir l'ouverture ---- */
  bouton(coin, SVG.revoir, () => { if (RO.vue !== 'horloge') return; fondre(() => { ouvrirPanneau(null); fiche.hidden = true; Y.vitesse(0); cT.value = '0'; Y.ouvrir(); }, 0.35); }, 'Revoir l’ouverture').id = 'ro-revoir';
  const bSon = bouton(coin, SVG.son, (b) => { if (!RO.sons) return; const on = RO.sons.basculer(); b.classList.toggle('actif', on); b.setAttribute('aria-pressed', String(on)); }, 'Son'); bSon.setAttribute('aria-pressed', 'false');
  if (document.documentElement.requestFullscreen) bouton(coin, SVG.plein, () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }, 'Plein écran');

  /* ---- ce qui se voit suit ce qui se passe ---- */
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  let vu = '', tDate = 0;
  const suivre = () => {
    const h = RO.vue === 'horloge', k = [h, Y.mode, Y.m ? (Y.m.vitesse === 1 ? 1 : 0) : 1].join();
    if (k !== vu) { vu = k; document.body.classList.toggle('ro-film', h && Y.mode === 'ouverture'); nav.hidden = panneau.hidden = !h; bForce.classList.toggle('ici', Y.mode === 'force'); bForce.textContent = Y.mode === 'force' ? 'Revenir' : 'Suivre la force'; bEcl.hidden = bTemps.hidden = Y.mode === 'force'; date.hidden = !h || !Y.m || Y.m.vitesse === 1; if (!h || Y.mode !== 'libre') fiche.hidden = true; }
    if (h && Y.m && Y.m.vitesse !== 1 && ++tDate % 6 === 0) { const d = new Date(Y.m.temps() * 1000), v = Math.abs(Y.m.vitesse);
      date.textContent = d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + (v < 20000 ? ' · ' + d.getUTCHours() + ' h ' + String(d.getUTCMinutes()).padStart(2, '0') : '') + '  —  ' + (Y.m.vitesse < 0 ? 'à rebours, ' : '') + (v < 1.5 ? 'temps réel' : Y.periode(v) + ' par seconde'); }
    if (h && Y.mode === 'force' && Y.force) { let t = ''; for (const q of Y.force.etapes) if (q.mot && Y.tForce >= q.t - 1.2) t = q.mot; if (t !== suivre.t) { suivre.t = t; dire(t, 4); } } else suivre.t = '';
  };
  RO.ecouter('pas', suivre); RO.ecouter('mode', () => { vu = ''; suivre(); });
  pE.hidden = pT.hidden = true; fiche.hidden = true; date.hidden = true;
  RO.coquille = { fondre, ouvrirPanneau, dire, suivre, bouton: ajouter };
})();
}
