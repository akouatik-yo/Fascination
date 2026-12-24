/* La Lettre dans le sirop · « Le grand spectacle des encres », dix minutes.
   La lettre se défait et revient ; le galet et son sillage ; les deux rivières ; les champignons ; le bouquet de
   l'aquarium ; une feuille à la presse ; la lettre retrouvée. Aucune succession d'images : ce sont les vraies cuves.
   Le spectacle a ses propres cuves : les dessins faits ailleurs ne sont pas touchés. Il suit l'horloge, pas le nombre
   d'images ; toucher l'eau ne l'arrête pas. Entre deux actes, l'ancienne image reste et s'efface sur la nouvelle.
   SI.spectacle : lancer(app) · actif() · image() (appelée par la boucle de la coquille) · quitter() · aller(s) (essais). */
(function (SI) {
  'use strict';
  const N = SI.noyau, el = N.el, esc = N.esc, TAU = Math.PI * 2;
  const doux = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (t * 6 - 15) + 10); };
  const FONDU = 1.8;

  /* la lettre : part du dessin d'angle que la manivelle a fait, de 0 (le mot) à 1 (quatre tours) */
  const lettreAller = (t) => (t < 45.5 ? doux((t - 2.5) / 43) : t < 55 ? 1 : 1 - doux((t - 55) / 45));
  const lettreRetour = (t) => 0.75 * (1 - doux((t - 6) / 34));
  /* aucun plan ne reste fixe : quand la manivelle s'arrête, elle respire et la caméra s'approche */
  const bosse = (t, a, b) => (t > a && t < b ? Math.sin(Math.PI * (t - a) / (b - a)) ** 2 : 0);
  const respire = (t, a, b) => bosse(t, a, b) > 0 ? Math.min(1, (t - a) / 1.5, (b - t) / 1.5) * Math.sin((t - a) * 1.1) : 0;

  const ACTES = [
    {
      nom: 'La lettre', banc: 'lettre', duree: 118,
      legendes: [[0, 'Un mot d’encre, posé dans un sirop très épais.'], [13, 'La manivelle tourne : le mot s’étire jusqu’à disparaître.'], [46, 'Plus rien à lire. Pourtant rien n’est perdu.'],
        [57, 'On tourne à l’envers : le sirop revient sur ses pas.'], [101, 'Le voici, tel qu’il était.']],
      suivre(i, t) {
        i.piloter(-TAU * 4 * lettreAller(t) + 0.22 * respire(t, 44, 58) + 0.09 * respire(t, 97, 119), 1 + 0.24 * bosse(t, 37, 66) + 0.2 * doux((t - 96) / 20));
      }
    },
    {
      nom: 'Le galet', banc: 'sillage', duree: 98,
      legendes: [[0, 'Un courant, des filets d’encre, et un galet.'], [16, 'Derrière lui, les tourbillons se détachent l’un après l’autre.'], [42, 'C’est l’allée de tourbillons de von Kármán.'],
        [66, 'Des paillettes dans l’eau montrent comment elle s’étire.'], [82, 'Rien n’est dessiné d’avance : chaque volute est calculée.']],
      une: [[64, (i, s) => s.respirer(() => i.regler('regard', 'nacre'))], [76, (i, s) => s.respirer(() => i.regler('regard', 'encre'))]]
    },
    {
      nom: 'Deux rivières', banc: 'rivieres', duree: 90,
      legendes: [[0, 'Deux couches d’eau glissent l’une sur l’autre.'], [20, 'Leur frontière ondule, puis s’enroule.'], [48, 'Les petites volutes s’avalent et en font de grandes.'], [70, 'Kelvin et Helmholtz l’ont expliqué il y a plus d’un siècle.']]
    },
    {
      nom: 'Les champignons', banc: 'champignons', duree: 92,
      legendes: [[0, 'Deux cuves jumelles : mêmes encres, même petit frisson.'], [18, 'Là où le lourd est en haut, il descend en champignons.'], [40, 'Dans l’autre cuve, le lourd est en bas : rien ne bouge.'], [58, 'On les retourne : les rôles s’échangent.']],
      entrer(i) { i.regler('seul', false); },
      une: [[55, (i) => i.outil('retourner')]]
    },
    {
      nom: 'Le bouquet', banc: 'aquarium', duree: 104,
      legendes: [[0, 'Des encres lourdes tombent, une légère monte à leur rencontre.'], [26, 'La couleur et le poids sont deux choses différentes.'], [52, 'Chaque goutte s’ouvre à sa manière.'], [78, 'Aucune ne fleurit deux fois pareil.']],
      entrer(i) { i.regler('spontanees', false); },
      une: [[24, goutte(0.28, 0.1, 1, 0.55, 1)], [37, goutte(0.72, 0.1, 3, 0.6, 1.2)], [50, goutte(0.5, 0.88, 0, 0.55, -0.8)], [63, goutte(0.42, 0.09, 4, 0.7, 1)], [76, goutte(0.64, 0.12, 2, 0.45, 0.9)], [86, goutte(0.3, 0.86, 1, 0.5, -0.7)]]
    },
    {
      nom: 'La feuille', banc: 'presse', duree: 44,
      legendes: [[0, 'Avant que tout se mêle, on pose une feuille.'], [7, 'Le papier boit l’encre qui se trouve là.'], [15, 'Voilà l’instant gardé.'], [28, 'De près, on retrouve chaque filet.']],
      une: [[3, (i) => i.poserFeuille()], [9, (i) => i.lever()]],
      /* la loupe se promène sur la feuille */
      suivre(i, t) {
        if (t < 13 || i.phase() !== 'feuille') return;
        const u = t - 13, L = window.innerWidth, H = window.innerHeight, rx = Math.min(L * 0.24, H * 0.3);
        i.loupe(L / 2 + rx * Math.sin(u * 0.33), H * (0.42 + 0.2 * Math.sin(u * 0.23 + 4)));
      }
    },
    {
      nom: 'La lettre retrouvée', banc: 'lettre', duree: 54,
      legendes: [[0, 'Retour au sirop : le mot est là, défait.'], [12, 'Quelques tours en arrière…'], [42, 'Retrouvé. La manivelle est à toi.']],
      suivre(i, t) { i.piloter(-TAU * 4 * lettreRetour(t) + 0.2 * respire(t, 0, 9) + 0.09 * respire(t, 37, 55), 1 + 0.2 * doux((t - 34) / 20)); }
    }
  ];
  function goutte(x, y, encre, taille, densite) { return (i) => i.jouer({ type: 'goutte', x, y, encre, taille, densite }); }
  const DEBUTS = ACTES.reduce((a, x, k) => { a.push(k ? a[k - 1] + ACTES[k - 1].duree : 0); return a; }, []);
  const TOTAL = DEBUTS[DEBUTS.length - 1] + ACTES[ACTES.length - 1].duree;      // 600 s

  let S = null;
  const maintenant = () => performance.now() / 1000;
  let avecLegendes = true;
  try { avecLegendes = localStorage.getItem('sirop:legendes') !== '0'; } catch (e) { /* sans stockage */ }

  function lancer(app) {
    if (S) return;
    app.endormir(true); app.E.fermerFeuille();
    const racine = el('div', 'si-spectacle', '', { role: 'region', 'aria-label': 'Le grand spectacle des encres' });
    const scene = el('div', 'si-spec-scene'), voile = el('div', 'si-spec-voile'), legende = el('div', 'si-legende', '', { 'aria-live': 'polite' }), cmd = el('div', 'si-spec-commandes');
    racine.append(scene, voile, legende, cmd);
    racine.style.opacity = '0';
    document.body.appendChild(racine);
    requestAnimationFrame(() => requestAnimationFrame(() => { racine.style.opacity = '1'; }));
    app.E.racine.classList.add('si-en-spectacle');
    const bouton = (nom, fn) => { const b = el('button', 'si-puce', esc(nom), { type: 'button' }); b.addEventListener('click', (e) => { e.stopPropagation(); fn(b); }); cmd.appendChild(b); return b; };
    bouton(avecLegendes ? 'Légendes : oui' : 'Légendes : non', (b) => {
      avecLegendes = !avecLegendes; b.textContent = avecLegendes ? 'Légendes : oui' : 'Légendes : non';
      try { localStorage.setItem('sirop:legendes', avecLegendes ? '1' : '0'); } catch (e) { /* */ }
      S.texte = null;
    });
    bouton('Quitter', () => quitter());
    cmd.hidden = true;
    S = { app, racine, scene, voile, legende, cmd, t0: maintenant(), acte: -1, courant: null, ancien: null, prochain: -1, texte: null, faits: 0, cmdT: 0, voileDe: 0, voileFaire: null, cache: 0, avant: maintenant(), retour: null };
    S.montrer = () => { cmd.hidden = false; clearTimeout(S.cmdT); S.cmdT = setTimeout(() => { if (S) S.cmd.hidden = true; }, 5000); };
    S.doigt = () => S.montrer();
    /* un toucher montre les commandes ; l'eau le reçoit aussi, et le spectacle continue */
    racine.addEventListener('pointerdown', S.doigt, true);
    S.vis = () => { if (document.hidden) S.cache = maintenant(); else if (S.cache) { S.t0 += maintenant() - S.cache; S.cache = 0; } };
    document.addEventListener('visibilitychange', S.vis);
    S.taille = () => { for (const a of [S.courant, S.ancien]) if (a) tailler(a); };
    window.addEventListener('resize', S.taille);
    if (window.SOCLE && window.SOCLE.retour) S.retour = window.SOCLE.retour.ajouter(() => { quitter(); return true; });
    if (window.SOCLE && window.SOCLE.veille && window.SOCLE.veille.garder) window.SOCLE.veille.garder();
    S.montrer();
  }

  function tailler(a) { a.inst.taille(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1); }
  function creerCuve(id) {
    const hote = el('div', 'si-hote si-spec-hote si-spec-' + id);
    S.scene.appendChild(hote);
    const app = S.app;
    const ctx = N.creerCtx({
      son: { jouer: (g, o) => app.son.jouer(g, o), continu: (g, o) => app.son.continu(g, o) },
      marges: () => ({ haut: 16, bas: 76 }), toast: () => {},
      emettre: (type, d) => { if (type === 'retour') app.son.jouer('retour', { force: d && d.qualite }); }
    });
    const a = { id, hote, inst: null };
    try { a.inst = SI.bancs[id].creer(hote, ctx); a.inst.regler('lumiere', 'blanc'); tailler(a); a.inst.actif(true); }
    catch (e) { console.warn(e); if (a.inst && a.inst.detruire) a.inst.detruire(); hote.remove(); return null; }
    return a;
  }
  function jeter(a) { if (!a) return; try { a.inst.detruire(); } catch (e) { console.warn(e); } a.hote.remove(); }

  /* changer d'acte : l'ancienne image reste posée dessus, figée, et s'efface */
  function entrer(k) {
    const A = ACTES[k];
    jeter(S.ancien); S.ancien = null;
    const ancien = S.courant;
    if (ancien) ancien.inst.actif(A.banc === 'presse');
    const neuf = creerCuve(A.banc);
    S.acte = k; S.faits = 0; S.debut = maintenant();
    if (!neuf) return;                       // cette cuve ne s'ouvre pas ici : l'image précédente reste jusqu'à l'acte suivant
    if (A.banc === 'presse' && ancien) {
      /* la feuille se pose sur le bouquet : la presse lit la cuve qu'on vient de regarder */
      let t = 0;
      neuf.inst.poser({ banc: null, titre: () => 'Le grand spectacle des encres', champ: (o) => ancien.inst.champ(o), etat: () => null, vivre(dt) { t += dt; if (ancien.inst.vivre) ancien.inst.vivre(dt); } });
      neuf.source = ancien;
    }
    if (A.entrer) A.entrer(neuf.inst);
    neuf.hote.style.zIndex = 1;
    if (ancien) { ancien.hote.style.zIndex = 2; S.ancien = ancien; S.fondu = maintenant(); }
    S.courant = neuf;
    S.pret = S.fondu;
    /* le temps passé à ouvrir la cuve n'est pas pris sur l'acte suivant, mais sur celui-ci */
  }

  /* une courte respiration pour changer de regard sans coupure */
  function respirer(fn) { S.voileDe = maintenant(); S.voileFaire = fn; }

  function image() {
    if (!S || document.hidden) return;
    const now = maintenant(), dt = Math.min(0.5, now - S.avant); S.avant = now;
    const t = now - S.t0;
    if (t >= TOTAL) { quitter(true); return; }
    let k = ACTES.length - 1; while (k > 0 && DEBUTS[k] > t) k--;
    if (k !== S.acte) {
      /* la légende d'abord, puis (une image plus tard) l'ouverture de la cuve, qui peut prendre un moment */
      if (S.prochain !== k) { S.prochain = k; dire(ACTES[k].legendes[0][1]); S.attente = 2; return; }
      if (S.attente-- > 0) { jouerCuves(now, dt); return; }
      entrer(k);
      return;
    }
    const A = ACTES[k], a = S.courant, ta = t - DEBUTS[k];
    if (a && a.id === A.banc) {
      if (A.suivre) A.suivre(a.inst, ta);
      const une = A.une || [];
      /* les moments passés pendant une image très lente sont joués, l'un après l'autre */
      while (S.faits < une.length && ta >= une[S.faits][0]) { const i = S.faits++; try { une[i][1](a.inst, { respirer }); } catch (e) { console.warn(e); } }
      /* la feuille : si la presse n'était pas prête à l'heure dite, on la lève dès qu'elle repose */
      if (A.banc === 'presse' && ta > 11 && a.inst.phase() === 'posee') a.inst.lever();
    }
    let texte = ''; for (const [quand, x] of A.legendes) if (ta >= quand && ta < quand + 11) texte = x;
    dire(texte);
    jouerCuves(now, dt);
  }
  function jouerCuves(now, dt) {
    const a = S.courant;
    if (a) try { a.inst.image(now, dt); } catch (e) { console.warn(e); }
    if (S.ancien) {
      const u = (now - S.fondu) / FONDU;
      S.ancien.hote.style.opacity = String(Math.max(0, 1 - doux(u)));
      if (u >= 1) {
        S.ancien.hote.style.visibility = 'hidden';
        /* la presse continue de lire la cuve du bouquet : on la garde jusqu'à l'acte suivant */
        if (!(a && a.source === S.ancien)) { jeter(S.ancien); S.ancien = null; }
      }
    }
    if (S.voileDe) {
      const u = (now - S.voileDe) / 1.6;
      if (u >= 0.5 && S.voileFaire) { S.voileFaire(); S.voileFaire = null; }
      S.voile.style.opacity = String(u >= 1 ? 0 : 0.8 * Math.sin(Math.PI * Math.max(0, u)));
      if (u >= 1) S.voileDe = 0;
    }
  }
  function dire(texte) {
    const t = avecLegendes ? texte : '';
    if (t === S.texte) return;
    S.texte = t;
    S.legende.classList.toggle('vue', !!t);
    if (t) S.legende.textContent = t;
  }

  function quitter(fini) {
    if (!S) return false;
    const s = S;
    /* la dernière image s'efface sur la cuve de la personne */
    s.racine.style.pointerEvents = 'none'; s.cmd.hidden = true; s.legende.classList.remove('vue'); s.racine.style.opacity = '0';
    setTimeout(() => { jeter(s.courant); jeter(s.ancien); s.racine.remove(); }, 1500);
    clearTimeout(s.cmdT);
    document.removeEventListener('visibilitychange', s.vis); window.removeEventListener('resize', s.taille);
    if (typeof s.retour === 'function') s.retour();
    S = null;
    s.app.E.racine.classList.remove('si-en-spectacle');
    s.app.endormir(false); s.app.E.reveiller();
    if (fini) s.app.toast('Fin du spectacle. La cuve est à toi.', 4200);
    return true;
  }

  SI.spectacle = {
    lancer, image, quitter, actif: () => !!S, duree: TOTAL, debuts: DEBUTS,
    aller(s) { if (S) S.t0 = maintenant() - s; },
    ou: () => (S ? { t: maintenant() - S.t0, acte: S.acte, banc: S.courant && S.courant.id, phase: S.courant && S.courant.inst.phase ? S.courant.inst.phase() : null } : null)
  };
})(window.SI);
