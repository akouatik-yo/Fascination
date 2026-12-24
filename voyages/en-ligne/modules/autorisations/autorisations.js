/* Voyages · les autorisations (global AUTORISATIONS). Brique commune, script classique, hors ligne.
   Chaque autorisation se demande au moment où elle sert pour la première fois, seule, après une carte qui dit pourquoi :
   « Autoriser le micro » ou « Jouer sans ». Ensuite seulement la fenêtre de l'appareil.
     AUTORISATIONS.demander({ quoi: 'micro'|'camera', module, titre, raison, sans, encore }) → 'accordee'|'refusee'|'sans'|'absente'
     AUTORISATIONS.ouvrir({ …, contraintes, face, surCoupure }) → { etat, flux }   (le même chemin, mais rend le flux ouvert)
     AUTORISATIONS.etat(quoi)  .suivre(flux, quoi, surCoupure)  .couper(quoi?)  .fermer()  .bouton(parent, options, surResultat)
   Ce que l'appareil accorde sans rien demander (inclinaison, vibration) répond 'accordee' sans carte. Voir NOTES.md. */
(function () {
  'use strict';
  const W = window;
  if (W.AUTORISATIONS) return;
  const CLE = 'voyages.autorisations.';
  const SVG = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const QUOI = {
    micro: {
      nom: 'micro', oui: 'Autoriser le micro', titre: 'Le micro', temoin: 'Micro ouvert',
      icone: SVG('<rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7"/>'),
      contraintes: () => ({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false })
    },
    camera: {
      nom: 'camera', oui: 'Autoriser la caméra', titre: 'La caméra', temoin: 'Caméra ouverte',
      icone: SVG('<path d="M4 8h3.2L9 5.5h6L16.8 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.2" r="3.6"/>'),
      contraintes: (o) => ({ video: { facingMode: o.face || 'user', width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 30 } }, audio: false })
    }
  };
  const PROMESSE = 'Tout se passe sur l’appareil : rien n’est enregistré, rien n’est envoyé.';
  const lire = (q) => { try { return localStorage.getItem(CLE + q); } catch (e) { return null; } };
  const noter = (q, v) => { try { if (v) localStorage.setItem(CLE + q, v); else localStorage.removeItem(CLE + q); } catch (e) { /* mémoire indisponible */ } };
  const pont = () => W.VoyagesAutorisations || null;
  const presente = () => !!(W.navigator && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  /* ── ce que l'on sait sans rien demander ── */
  function etat(quoi) {
    if (!QUOI[quoi]) return 'accordee';
    if (!presente()) return 'absente';
    const p = pont();
    if (p) {
      try {
        const s = String(p.etat(quoi));
        if (s === 'accordee' || s === 'bloquee') return s;
        if (s === 'refusee') return 'refusee';
        return lire(quoi) === 'sans' ? 'sans' : 'a-demander';
      } catch (e) { /* pont muet : on fait comme dans un navigateur */ }
    }
    return lire(quoi) || 'a-demander';
  }
  async function etatVrai(quoi) {
    const s = etat(quoi);
    if (s === 'absente' || pont() || !navigator.permissions || !navigator.permissions.query) return s;
    try {
      const r = await Promise.race([navigator.permissions.query({ name: quoi === 'micro' ? 'microphone' : 'camera' }), new Promise((ok) => setTimeout(() => ok(null), 800))]);
      if (r && r.state === 'granted') return 'accordee';
      if (r && r.state === 'denied') return 'bloquee';
      if (r && s === 'accordee') return 'a-demander'; /* retirée depuis */
    } catch (e) { /* non géré par ce moteur */ }
    return s;
  }

  /* ── la demande à l'appareil, avec un délai : une réponse qui ne vient jamais ne doit rien figer ── */
  function prendre(contraintes) {
    return new Promise((ok) => {
      let fini = false;
      const t = setTimeout(() => { fini = true; ok({ erreur: 'delai' }); }, 60000);
      navigator.mediaDevices.getUserMedia(contraintes).then((flux) => {
        if (fini) { flux.getTracks().forEach((p) => p.stop()); return; }
        clearTimeout(t); ok({ flux });
      }, (e) => { clearTimeout(t); ok({ erreur: (e && e.name) || 'erreur' }); });
    });
  }

  /* ── la carte ── */
  let ouverte = null;
  const el = (tag, cls, parent, texte) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  function carte(o, d, choix, note) {
    return new Promise((ok) => {
      const voile = el('div', 'au-voile', document.body), c = el('div', 'au-carte', voile);
      voile.dataset.module = o.module || ''; c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'true'); c.setAttribute('aria-label', o.titre || d.titre);
      const ic = el('div', 'au-icone', c); ic.innerHTML = d.icone;
      const txt = el('div', 'au-texte', c);
      el('h2', 'au-titre', txt, o.titre || d.titre);
      el('p', 'au-raison', txt, o.raison || '');
      el('p', 'au-promesse', txt, o.promesse || PROMESSE);
      if (note || o.sans) el('p', 'au-sans', txt, note || o.sans);
      const rang = el('div', 'au-choix', c);
      let oter = null;
      const finir = (v) => { if (!ouverte) return; ouverte = null; if (oter) oter(); voile.remove(); ok(v); };
      for (const [valeur, libelle, cls] of choix) { const b = el('button', 'au-b ' + cls, rang, libelle); b.type = 'button'; b.addEventListener('click', () => finir(valeur)); }
      /* rien ne joue derrière la carte */
      for (const n of ['pointerdown', 'pointerup', 'pointermove', 'touchstart']) voile.addEventListener(n, (e) => e.stopPropagation());
      ouverte = { finir };
      /* le retour d'Android referme la carte, chez les modules qui passent par le socle (les autres appellent fermer()) */
      if (W.SOCLE && W.SOCLE.retour) oter = W.SOCLE.retour.ajouter(() => fermer());
    });
  }
  function fermer() { if (!ouverte) return false; ouverte.finir('ferme'); return true; }

  /* ── les flux ouverts et leur témoin ── */
  let suivis = [], temoin = null, veille = 0;
  const vivant = (f) => f.getTracks().some((p) => p.readyState !== 'ended');
  function peindre() {
    suivis = suivis.filter((s) => vivant(s.flux));
    const quoi = [...new Set(suivis.map((s) => s.quoi))];
    if (!quoi.length) { if (temoin) { temoin.remove(); temoin = null; } clearInterval(veille); veille = 0; return; }
    if (!temoin) temoin = el('div', 'au-temoins', document.body);
    const cle = quoi.join(',');
    if (temoin.dataset.cle === cle) return;
    temoin.dataset.cle = cle; temoin.textContent = '';
    for (const q of quoi) {
      const b = el('button', 'au-temoin', temoin); b.type = 'button'; b.dataset.quoi = q;
      b.innerHTML = '<i></i>' + QUOI[q].icone; el('span', null, b, QUOI[q].temoin); el('small', null, b, 'toucher pour couper');
      b.setAttribute('aria-label', QUOI[q].temoin + ' : toucher pour couper');
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => couper(q, 'doigt'));
    }
  }
  function suivre(flux, quoi, surCoupure) {
    if (!flux || !QUOI[quoi]) return;
    suivis.push({ flux, quoi, surCoupure });
    if (!veille) veille = setInterval(peindre, 400);
    peindre();
  }
  function couper(quoi, raison) {
    const partent = suivis.filter((s) => !quoi || s.quoi === quoi);
    suivis = suivis.filter((s) => !partent.includes(s));
    for (const s of partent) {
      s.flux.getTracks().forEach((p) => p.stop());
      if (s.surCoupure) { try { s.surCoupure(raison || 'module'); } catch (e) { console.error(e); } }
    }
    peindre();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) couper(null, 'arriere-plan'); });
  W.addEventListener('pagehide', () => couper(null, 'depart'));

  /* ── le chemin complet, une demande à la fois (jamais micro et caméra ensemble) ── */
  let file = Promise.resolve();
  async function parcours(o) {
    const d = QUOI[o.quoi];
    if (!d) return { etat: 'accordee', flux: null };
    if (!presente()) return { etat: 'absente', flux: null };
    const contraintes = o.contraintes || d.contraintes(o);
    const rendre = (flux) => { noter(o.quoi, 'accordee'); suivre(flux, o.quoi, o.surCoupure); return { etat: 'accordee', flux }; };
    let s = await etatVrai(o.quoi);
    if (s === 'accordee') { /* déjà accordée : aucune carte */
      const r = await prendre(contraintes);
      if (r.flux) return rendre(r.flux);
      if (!/NotAllowed|Security|Permission/.test(r.erreur)) return { etat: 'absente', flux: null };
      noter(o.quoi, null); s = etat(o.quoi) === 'accordee' ? 'refusee' : etat(o.quoi);
    }
    const memo = lire(o.quoi);
    /* refusée ou écartée : on n'insiste pas, sauf si la personne redemande elle-même */
    if (!o.encore && (memo === 'sans' || memo === 'refusee' || s === 'refusee' || s === 'bloquee')) return { etat: memo === 'sans' ? 'sans' : 'refusee', flux: null };
    const bloquee = s === 'bloquee';
    let choix;
    if (bloquee) {
      const p = pont();
      choix = await carte(o, d, p ? [['reglages', 'Ouvrir les réglages de l’appareil', 'au-oui'], ['oui', 'Réessayer', ''], ['sans', 'Jouer sans', '']] : [['oui', 'Réessayer', 'au-oui'], ['sans', 'Jouer sans', '']],
        p ? 'L’appareil ne pose plus la question : dans les réglages de l’application, ouvre « Autorisations ».' : 'La question a été refusée : elle se règle dans les réglages du navigateur.');
    } else choix = await carte(o, d, [['oui', d.oui, 'au-oui'], ['sans', 'Jouer sans', '']]);
    if (choix === 'ferme') return { etat: 'sans', flux: null };
    if (choix === 'sans') { noter(o.quoi, bloquee ? 'refusee' : 'sans'); return { etat: 'sans', flux: null }; }
    if (choix === 'reglages') { try { pont().reglages(); } catch (e) { console.warn(e); } noter(o.quoi, null); return { etat: 'refusee', flux: null }; }
    const r = await prendre(contraintes);
    if (r.flux) return rendre(r.flux);
    if (/NotFound|Overconstrained|NotReadable|delai|erreur|Abort/.test(r.erreur)) return { etat: 'absente', flux: null };
    noter(o.quoi, 'refusee');
    return { etat: 'refusee', flux: null };
  }
  function ouvrir(o) {
    /* ce que l'appareil accorde sans question ne fait pas la queue derrière une carte ouverte */
    if (!o || !QUOI[o.quoi]) return Promise.resolve({ etat: 'accordee', flux: null });
    const p = file.then(() => parcours(o)); file = p.catch(() => {}); return p;
  }
  async function demander(o) {
    const r = await ouvrir(Object.assign({}, o, { surCoupure: null }));
    if (r.flux) { r.flux.getTracks().forEach((p) => p.stop()); peindre(); }
    return r.etat;
  }
  /* le petit bouton pour redemander, à poser où le module veut */
  function bouton(parent, o, surResultat) {
    const d = QUOI[o.quoi]; if (!d) return null;
    const b = el('button', 'au-b au-encore', parent, d.oui); b.type = 'button';
    b.hidden = !presente();
    b.addEventListener('click', async () => { const r = await ouvrir(Object.assign({}, o, { encore: true })); if (r.etat === 'accordee') b.hidden = true; if (surResultat) surResultat(r.etat, r.flux); else if (r.flux) couper(o.quoi); });
    return b;
  }

  W.AUTORISATIONS = { demander, ouvrir, etat, suivre, couper, fermer, bouton, get ouverte() { return !!ouverte; } };
})();
