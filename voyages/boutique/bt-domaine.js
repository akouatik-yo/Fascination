/* Voyages · boutique — le domaine (briques/domaine) : à l'ouverture de l'application, son accueil couvre l'écran ; la page hôte attend dessous,
   en pause, sur un lieu vide (l'ancienne boutique n'existe plus) : profils, modules dans leur cadre, menus, retour d'Android. « ?ancienne » saute l'accueil (bancs d'essai). */
(function () {
  'use strict';
  const BT = window.BT, DM = window.DM;
  if (!BT || !DM || !BT.modules || !window.THREE) return;
  const M = BT.modules, D = (BT.domaine = { actif: false });
  const robot = () => { try { return localStorage.getItem('voyages-journal:essais') !== null; } catch (e) { return false; } };   // une série d'essais du journal attend la boutique
  let hote = null;
  const pret = () => new Promise((ok) => { const voir = () => (document.body.classList.contains('pret') ? ok() : setTimeout(voir, 60)); voir(); });

  /* le bouton orange (briques/remarques) : seulement tant que le domaine est à l'écran (ni dans les modules, ni dans la boutique) */
  const remarques = (oui) => { const R = window.REMARQUES; if (!R || !DM.remarques) return; if (oui) DM.remarques.installer('application'); else R.montrer(false); };

  /* ---------- la boutique dort dessous ---------- */
  /* tant que le domaine couvre la boutique, le menu de celle-ci n'est pas « courant » : la manette va de bouton en bouton dans le domaine */
  const menuBoutique = (oui) => { if (window.MENU && BT.interface && BT.interface.menu) window.MENU.courant = oui ? BT.interface.menu : null; };
  const endormir = () => { if (!D.actif || !BT.vue.lieu) return; menuBoutique(false); BT.pause('domaine'); BT.son.suspendre(true); BT.vue.suspendre(); };
  const reveiller = async () => { BT.vue.mesurer(); await BT.vue.reprendre(); BT.reprise('domaine'); BT.son.suspendre(false); };

  const plus = () => {
    const u = window.PF && window.PF.ui, l = [], j = (nom, repere, f) => l.push([nom, repere, () => { BT.son.eveiller(); f(); }]);
    if (u && u.profil) j('Mon profil', 'profil', () => u.profil());
    if (u && u.registre) j('Changer de visiteur', 'registre', () => u.registre());
    if (window.__VJ) j('Essais', 'essais', () => window.postMessage({ vj: 'ouvrir-essais' }, '*'));
    return l;
  };
  const accueil = () => DM.accueil.montrer({ surListe: liste, plus: plus() });
  D.ouvrir = () => {
    if (D.actif || M.courant) return;
    D.actif = true;
    if (!hote) { hote = document.createElement('div'); hote.id = 'domaine'; document.body.appendChild(hote); }
    hote.hidden = false; document.body.classList.add('dm-actif');
    if (BT.vue.lieu) { if (M.present) M.fermerNote(); endormir(); }
    DM.sansMemoire = true;
    remarques(true);
    return DM.ouvrir(hote, { lieu: 'jetee', surModule: ouvrirModule, surPage: ouvrirPage, surMenu: accueil }).then(accueil);
  };
  D.quitter = async () => {
    D.actif = false; remarques(false); menuBoutique(true); DM.fermer(); DM.accueil.cacher(); hote.hidden = true; document.body.classList.remove('dm-actif', 'dm-liste');
    await pret(); await reveiller(); BT.surNav && BT.surNav();
  };

  /* ---------- la liste de tous les modules : le plan des menus communs, par-dessus l'accueil ---------- */
  function liste() {
    const N = BT.interface && BT.interface.menu;
    if (!N || !window.MENU || !window.MENU.ouvrirPlan) return;
    document.body.classList.add('dm-liste'); menuBoutique(true); window.MENU.ouvrirPlan(N);
    const veille = setInterval(() => { if (N.racine.querySelector('.mn-feuille')) return; clearInterval(veille); document.body.classList.remove('dm-liste'); if (D.actif && !M.courant) menuBoutique(false); }, 200);
  }

  /* ---------- les modules : la boutique les ouvre ; le domaine rend son moteur et reprend à la même vue ---------- */
  const CROCHET = {
    async entrer(ctx) { await ctx.voile(1, 180, '#fff7e6'); await ctx.pret; ctx.montrer(); remarques(false); DM.liberer(); await ctx.voile(0, 600); },
    async sortir(ctx) { await ctx.voile(1, 160, '#fff7e6'); ctx.conteneur.classList.remove('ouvert'); if (D.actif) { remarques(true); await DM.reprendre(); } await ctx.voile(0, 500); },
  };
  const ouvrir = M.ouvrir;
  M.ouvrir = (id, pt, opts) => {
    if (!D.actif) return ouvrir(id, pt, opts);
    DM.pause();
    return ouvrir(id, pt, Object.assign({}, opts, { crochet: CROCHET })).then((r) => { if (!M.courant) { remarques(true); DM.reprendre(); } return r; });
  };
  /* un module du domaine est un dossier de briques/ : on cherche sa fiche (plusieurs entrées pour la paillasse : on prend la sienne) */
  D.fiche = (chemin) => { const l = Array.from(M.catalogue.values()).filter((m) => m.chemin === chemin && !m.futur); return l.find((m) => !m.hash) || l.find((m) => m.hash === chemin) || l[0] || null; };
  /* une page à part de briques/ (l'Arbre-Monde), par-dessus le domaine endormi ; absente de cette version : on le dit */
  let page = null;
  const fermerPage = () => { if (!page) return false; page.remove(); page = null; DM.reprendre(); remarques(true); return true; };
  function ouvrirPage(nom) {
    const url = M.racine + nom + '/index.html', x = new XMLHttpRequest();
    const absent = () => DM.annoncer('Cette visite arrive bientôt.');
    x.open('GET', url); x.onerror = absent;
    x.onload = () => {
      if (!((x.status === 200 || x.status === 0) && x.responseText) || page || !D.actif) return x.responseText ? undefined : absent();
      DM.liberer(); remarques(false);
      page = document.createElement('div'); page.className = 'dm-page';
      const f = document.createElement('iframe'); f.setAttribute('allow', 'autoplay *; fullscreen *; microphone *'); f.src = url;
      const b = document.createElement('button'); b.type = 'button'; b.textContent = '✕'; b.setAttribute('aria-label', 'Revenir sur l’île'); b.onclick = fermerPage;
      page.append(f, b); document.body.appendChild(page);
    };
    x.send();
  }
  D.ouvrirPage = ouvrirPage;
  function ouvrirModule(chemin, scene) {
    const m = D.fiche(chemin), V = BT.vue;
    if (!m || !V.cam) { DM.annoncer('« ' + DM.nomModule(chemin) + ' » n’est pas dans cette version.'); return; }
    BT.son.eveiller();
    /* une scène, un lieu : l'ancre ouvre la scène de cet endroit (sans elle, l'entrée normale) */
    M.ouvrir(m.id, { id: 'domaine', cx: V.cam.x, cy: V.cam.y, rect: [V.cam.x - 20, V.cam.y - 20, 40, 40], def: {} }, scene ? { ancre: 'scene=' + encodeURIComponent(scene) } : undefined);
  }
  D.ouvrirModule = ouvrirModule;
  /* la boutique se croit de retour quand un module se ferme : elle se rendort */
  const suivant = BT.surModule;
  BT.surModule = (m, oui) => { if (suivant) suivant(m, oui); if (!oui && D.actif) endormir(); };

  /* ---------- le retour d'Android : le module, puis le panneau, puis l'accueil ---------- */
  const retour = window.voyagesRetour;
  window.voyagesRetour = () => {
    if (M.courant) return retour();
    if (window.VT && window.VT.ouverte && window.VT.ouverte()) { window.VT.retour(); return true; }   // la vitrine d'abord
    if (page) { try { const w = page.querySelector('iframe').contentWindow; if (w.voyagesBack && w.voyagesBack() === true) return true; } catch (e) { /* */ } return fermerPage(); }
    const u = window.PF && window.PF.ui; if (u && u.pile && u.pile.length) return retour();
    if (D.actif && window.REMARQUES && window.REMARQUES.retour()) return true;
    if (!D.actif) { if (retour()) return true; if (/[?&]ancienne\b/.test(location.search)) return false; D.ouvrir(); return true; }
    if (typeof window.voyagesBack === 'function' && window.voyagesBack() === true) return true;   // la liste des modules
    if (DM.retour()) return true;
    if (!DM.accueil.visible()) { accueil(); return true; }
    return false;
  };

  /* ---------- la manette : dans le domaine, le stick droit regarde, ☰ l'accueil, ⧉ le plan, X les remarques ---------- */
  const MT = window.MANETTE;
  if (MT) {
    const ecran = MT.ecran, points = MT.points;
    MT.ecran = () => (D.actif && !M.courant ? {
      stickD: { nom: 'Regarder', bouger: (x, y, dt) => { if (x || y) DM.tourner(x * 40 * dt, -y * 30 * dt); } },
      menu: { nom: 'Accueil', faire: accueil }, vue: { nom: 'Plan', faire: () => DM.plan() }, X: { nom: 'Noter', faire: () => (window.REMARQUES ? window.REMARQUES.ouvrirMenu() : DM.carnet()) }, Y: { nom: 'Portes', faire: () => DM.portes && DM.portes.ouvrir() }, LB: { nom: 'Vue précédente', faire: () => DM.vueSuivante(-1) }, RB: { nom: 'Vue suivante', faire: () => DM.vueSuivante(1) },
    } : ecran ? ecran() : {});
    MT.points = () => (D.actif ? [] : points ? points() : []);
  }

  const lancer = async () => {
    const saute = /[?&](ancienne|calage)\b/.test(location.search) || robot();
    if (saute) { if (robot()) { const v = setInterval(() => { if (robot() || M.courant) return; clearInterval(v); D.ouvrir(); }, 1000); } return; }   // la série finie, on retrouve l'île
    const fait = D.ouvrir();
    await pret(); endormir();     // la boutique a fini de s'installer : elle peut dormir
    await fait;
  };
  window.addEventListener('DOMContentLoaded', lancer);
})();
