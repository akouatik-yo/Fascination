/* Profils · la liste du Temps des rouages */
(function () {
  'use strict';
  const lireIci = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#111014"/><g fill="none" stroke="#d3a243" stroke-width="7"><circle cx="40" cy="54" r="22" stroke-dasharray="9 8"/><circle cx="40" cy="54" r="17"/><circle cx="68" cy="30" r="11" stroke-dasharray="6 5"/></g><circle cx="40" cy="54" r="5" fill="#d3a243"/></svg>');
  const MACHINES = [['horloge', 'La grande horloge', 'La première de la galerie'], ['tourbillon', 'La montre à tourbillon', 'Une cage qui tourne'], ['calcul', 'La machine à calculer', 'Des roues qui comptent'], ['anticythere', 'Le calculateur grec', 'Très vieux, très malin'], ['automate', 'L’automate qui dessine', 'Il a de la main'], ['serrures', 'Les quatre serrures', 'Quelque chose à crocheter'], ['effeuilleuse', 'L’Effeuilleuse', 'Beaucoup de rouages pour une fleur'], ['rosee', 'La goutte de rosée', 'Une machine qui prend son temps'], ['attend', 'La roue qui attend', 'Elle n’est pas pressée'], ['etabli', 'L’établi', 'Monte ton mécanisme'], ['reparer', 'L’atelier de réparation', 'Des pannes à comprendre']];
  const SERRURES = [['goupilles', 'La serrure à goupilles'], ['cadenas', 'Le cadenas'], ['gorges', 'La serrure à gorges'], ['coffre', 'Le coffre']];
  const PANNES = ['Le coucou muet', 'Le moulin arrêté', 'Le papillon retenu', 'La boîte qui hoquette', 'L’aile bloquée', 'La musique pressée', 'Les roues interverties', 'L’heure à rebours', 'Les deux lumières', 'Le marteau à contretemps', 'La pendule qui retarde', 'Le manège emballé'];

  function releve(S, lire) {
    const faits = (lire('ro-reparer') || {}).faits || {};
    let n = 0;
    PANNES.forEach((x, i) => { if (faits[i]) { S.vu('panne-' + (i + 1)); n++; } });
    if (n >= 1) S.medaille('apprenti');
    if ([1, 2, 3].some((k) => lire('ro-etabli-' + k))) S.vu('montage');
    if (n) S.record('pannes', n);
  }

  PF.module('rouages', {
    nom: 'Le Temps des rouages',
    decouvertes: [
      ...MACHINES.map(([id, nom, indice]) => ({ id, nom, groupe: 'La galerie', indice, poids: 1 })),
      { id: 'force', nom: 'Suivre la force', groupe: 'La grande horloge', indice: 'Du poids jusqu’à l’aiguille', poids: 1 },
      { id: 'eclate', nom: 'La vue éclatée', groupe: 'La grande horloge', indice: 'Tout écarter sans rien casser', poids: 1 },
      { id: 'temps', nom: 'Le temps qui file', groupe: 'La grande horloge', indice: 'Pousse le temps, vers l’avant ou l’arrière', poids: 1 },
      { id: 'dessin', nom: 'Mon dessin, en cames', groupe: 'L’automate', indice: 'Dessine, puis lève le doigt', poids: 1 },
      ...SERRURES.map(([id, nom]) => ({ id: 'ouvre-' + id, nom: nom + (/^Le /.test(nom) ? ' ouvert' : ' ouverte'), groupe: 'Les serrures', indice: 'Sans forcer', poids: 1 })),
      { id: 'montage', nom: 'Un montage gardé', groupe: 'L’établi', indice: 'À l’établi : « Ranger »', poids: 1 },
      ...PANNES.map((nom, i) => ({ id: 'panne-' + (i + 1), nom, groupe: 'Réparer', indice: 'Panne numéro ' + (i + 1), poids: 1 }))
    ],
    medailles: [
      { id: 'apprenti', nom: 'Ça retourne !', texte: 'Première panne réparée. L’oiseau n’en revient pas.' },
      { id: 'monte-en-l-air', nom: 'Gentleman cambrioleur', texte: 'Quatre serrures ouvertes, aucune rayée.' },
      { id: 'attente', nom: 'Toute la patience du monde', texte: 'A regardé la roue qui attend pendant une minute entière. Elle a à peine remarqué.', secret: true },
      { id: 'voyageur', nom: 'Déjà demain', texte: 'A fait filer les jours plus vite que le petit déjeuner.', secret: true }
    ],
    records: [{ id: 'pannes', nom: 'Pannes réparées', unite: 'pannes', sens: 'plus' }],
    deja(S, lire) { releve(S, lire); },
    async creations(lire) {
      return [1, 2, 3].filter((k) => lire('ro-etabli-' + k)).map((k) => ({ cle: 'etabli:' + k, nom: 'Montage ' + k, genre: 'objet', vignette, date: 0 }));
    },
    suivre(S) {
      const RO = window.RO; if (!RO) return;
      releve(S, lireIci);
      S.stock('ro-', () => releve(S, lireIci));
      const ouvertes = new Set(); let depuis = 0, vue = '';
      let demande = String(S.demande || '');
      S.chaque(800, () => {
        const v = RO.vue;
        if (v !== vue) { vue = v; depuis = performance.now(); }
        if (!v || v === 'attente') return;
        if (MACHINES.some((m) => m[0] === v)) S.vu(v);
        if (demande && RO.aller) {
          const k = +demande.split(':')[1]; demande = ''; S.fini();
          if (k) {   /* l'établi, puis le montage rangé, une fois l'établi en place (« Annuler » y rend celui d'avant) */
            RO.aller('etabli');
            const poser = (n) => { try { if (RO.vue === 'etabli' && RO.etabli && RO.etabli.bac) RO.etabli.bac.charger(lireIci('ro-etabli-' + k)); else if (n < 30) setTimeout(() => poser(n + 1), 700); } catch (e) { /* l'établi tel quel */ } };
            setTimeout(() => poser(0), 1200);
          }
          return;
        }
        if (v === 'attend' && performance.now() - depuis > 60000) S.medaille('attente');
        const Y = RO.voyage;
        if (v === 'horloge' && Y) {
          if (Y.mode === 'force') S.vu('force');
          if (Y.mode === 'libre' && Y.eclate > 0.5) S.vu('eclate');
          if (Y.mode === 'libre' && Y.m && Math.abs(Y.m.vitesse) > 1.5) { S.vu('temps'); if (Math.abs(Y.m.vitesse) > 86400) S.medaille('voyageur'); }
        }
        const A = RO.automate;
        if (v === 'automate' && A && A.etat && A.etat.nom && !['voilier', 'chat', 'marguerite'].includes(A.etat.nom)) S.vu('dessin');
        const R = RO.serrures;
        if (v === 'serrures' && R && R.etat && R.etat.ouverte) {
          /* chaque serrure se reconnaît à ses pièces */
          const L = R.etat, id = L.porte !== undefined ? 'coffre' : L.anse !== undefined ? 'cadenas' : L.lev !== undefined ? 'gorges' : 'goupilles';
          S.vu('ouvre-' + id); if (!ouvertes.has(id)) { ouvertes.add(id); S.compter('serrure-' + id); }
          if (SERRURES.every((q) => ouvertes.has(q[0]) || S.compter('serrure-' + q[0], 0) > 0)) S.medaille('monte-en-l-air');
        }
      });
    }
  });
})();
