/* Voyages · essais · les parcours, FABRIQUÉS à partir des fiches (window.VOYAGES_FICHES, lecteur essai-fiches.mjs). Aucune liste d'étapes
   à la main : ici on dit seulement les règles de choix. Chaque mesure a un seul propriétaire (champ `mesures`), contrôle : essai-controle.mjs.
   Groupes : 'theme' (les douze, sur la tablette), 'sens' (ce que seuls tes yeux et tes mains jugent), 'plus' (gestes en plus, si tu veux),
   'atelier' (les preuves de fonctionnement, jouées d'abord à l'atelier ; repliées dans l'application). Dix minutes au plus chacun. */
(function (g) {
  'use strict';
  const F = g.VOYAGES_FICHES || {};
  const ids = Object.keys(F), mods = ids.filter((m) => m !== 'application');
  const toutes = []; for (const m of ids) for (const f of F[m]) toutes.push({ m, f, id: m + '/' + f[0] });
  const par = new Map(toutes.map((x) => [x.id, x]));
  const titre = (m) => { const p = g.MENU && g.MENU.plans && g.MENU.plans[m]; return p ? p.nom : m === 'application' ? 'La boutique' : m.charAt(0).toUpperCase() + m.slice(1); };
  const dit = (t) => t.replace(/\bmodule(s?)\b/g, 'expérience$1').replace(/\bun expérience\b/g, 'une expérience'); // à la personne : des lieux et des expériences
  const consigne = (x) => dit(texteDe(x));
  const texteDe = (x) => { if (!x.f[5]) return x.f[1]; const [ou, geste, preuve] = x.f[5].split('|'); return x.f[1] + '. Où : ' + ou + '. Fais : ' + geste + (preuve ? '. Tu dois voir : ' + preuve : '') + '.'; };
  const bloc = (m, scenes, plus) => Object.assign({ m: m === 'application' ? 'boutique' : m, hash: m === 'paillasse' ? 'paillasse' : '', titre: titre(m), sansBilan: true, sansQuestions: true, repos: 4, scenes }, plus);
  const AVIS = ['Ça marche', 'Ça ne marche pas', 'Je ne sais pas'];
  /* une fiche jouée par le pilote ; humain : la personne fait le geste et juge */
  const fiche = (x, humain, mesure, est) => ({ op: 'fiche', nom: x.f[1], cle: x.f[0], fiche: x.f, humain, consigne: humain ? consigne(x) : '', choix: AVIS, est: est || (humain ? 35 : 12), mesures: [mesure || 'preuve:' + x.id] });
  const dire = (cle, texte, mesure, choix, est) => ({ op: 'fiche', nom: cle, cle, humain: true, consigne: texte, choix: choix || AVIS, est: est || 35, mesures: [mesure] });

  /* des paquets d'au plus neuf minutes, un bloc par module */
  function paquets(liste, cout) {
    const out = []; let p = null, t = 0, b = null;
    for (const x of liste) {
      const c = cout(x);
      if (!p || t + c > 450 || (b.m !== x.m && t + c + 16 > 450)) { p = []; out.push(p); t = 0; b = null; }
      if (!b || b.m !== x.m) { b = { m: x.m, l: [] }; p.push(b); t += 16; }
      b.l.push(x); t += c;
    }
    return out;
  }

  const P = [];
  const theme = (titreP, qui, modules, minutes) => P.push({ n: P.length + 1, groupe: 'theme', titre: titreP, qui, modules, minutes });

  /* 1 et 2 · le tour des modules : seuls propriétaires de l'ouverture, du son à l'oreille et de la sortie */
  const moitie = Math.ceil(mods.length / 2);
  for (const [nom, l] of [['Tour des expériences A', mods.slice(0, moitie)], ['Tour des expériences B', mods.slice(moitie)]]) theme(nom, 'robot et toi (oreille)', l.map((m) => bloc(m, [
  ], { son: true, repos: 2, mesures: { ouvrir: ['ouverture:' + m], son: ['son:' + m], fermer: ['sortie:' + m] } })).concat(bloc('application', [
    dire('avis-son:' + nom, 'Pendant ce tour, un endroit t’a-t-il paru muet ou gênant à l’oreille ? Si oui, dis lequel avec le bouton orange.', 'son-avis:' + nom, ['Tous bons', 'Au moins un à revoir', 'Je n’ai pas écouté'], 8),
  ])));

  /* 3 et 4 · la fluidité des scènes lourdes, et nulle part ailleurs */
  const PREFEREES = { feu: ['geant'], kaleidoscope: ['nef'], asteria: ['solar'], eau: [], sirop: ['rivieres'], badaboum: ['viaduc'], auberge: ['bal'] };
  const lourdes = (m) => { const l = (F[m] || []).filter((f) => f[0].startsWith('sc/')); const pref = (PREFEREES[m] || []).map((s) => l.find((f) => f[0] === 'sc/' + s)).filter(Boolean); const autres = l.filter((f) => f[4] && !pref.includes(f)); const c = pref.concat(autres, l.filter((f) => !f[4] && !pref.includes(f))); return c.slice(0, m === 'fracas' || m === 'iles' || m === 'rouages' ? 2 : 1); };
  for (const [nom, l] of [['Fluidité : les matières', ['eau', 'lave', 'sable', 'iles', 'sirop', 'graveur', 'abysses', 'mycelium', 'feu']], ['Fluidité : les décors et les jeux', ['fracas', 'asteria', 'paillasse', 'phare', 'lucioles', 'rouages', 'refuge', 'badaboum', 'auberge', 'lutherie', 'kaleidoscope']]]) theme(nom, 'robot (laisse tourner)', l.filter((m) => F[m]).map((m) => bloc(m, lourdes(m).map((f) => ({ sc: f[0].slice(3), nom: f[1], repos: 12, g: 'leger', mesures: ['fluide:' + m + '/' + f[0].slice(3)] })))));

  /* 5 à 7 et 10 · ce que seuls les doigts, la voix et la manette savent dire */
  const absentes = []; const choisies = (liste) => { for (const i of liste) if (!par.has(i)) absentes.push(i); const l = liste.map((i) => par.get(i)).filter(Boolean), m = []; for (const x of l) { let b = m.find((y) => y.m === x.m); if (!b) m.push(b = { m: x.m, l: [] }); b.l.push(x); } return m; };
  const mains = (liste, famille, est) => choisies(liste).map((b) => bloc(b.m, b.l.map((x) => fiche(x, true, famille + ':' + x.id, est))));
  theme('Les gestes au doigt', 'toi', mains(['aquareve/x/peindre-doigt', 'feu/x/tiroir-objets', 'blob/x/malaxer', 'bulles/x/bulle-doigt', 'cymatique/x/balayer-verser-frapper', 'kaleidoscope/x/tourner-tube', 'cristal/x/flocon', 'abysses/x/pincer', 'asteria/x/pincer-zoom', 'eau/x/doigt-vagues'], 'doigt', 38));
  theme('Les ateliers : construire puis essayer', 'toi', mains(['feu/x/structures', 'maladroits/x/greffer', 'fracas/x/atelier-essayer', 'grenier/x/poser-piece', 'patatras/x/atelier-machine', 'artifice/x/compositeur-frise', 'rouages/x/etabli-poser'], 'atelier', 60));
  const capteur = toutes.filter((x) => /^(voix|capteur|caméra|voix\/caméra)$/.test(x.f[2])).map((x) => x.id);
  theme('Micro, caméra et capteurs', 'toi', [bloc('application', [dire('refus', 'Au premier micro demandé, REFUSE. Est-ce dit clairement ? Ensuite autorise.', 'capteur:refus', null, 30)])].concat(mains(capteur, 'capteur', 28)));

  /* 8 · sauvegardes et profils (dans le profil d'essai) */
  theme('Sauvegardes et profils', 'robot, puis toi', ['fracas', 'grenier', 'rouages', 'maladroits'].map((m) => [m, par.get(m + '/commun/sauver')]).filter((x) => x[1]).map(([m, x]) => bloc(m, [fiche(x, false, 'sauvegarde:' + x.id, 25)]))
    .concat(mains(['application/x/profils', 'application/x/profil-fichier', 'application/x/coffre-creations'], 'sauvegarde', 60)));
  /* 9 · la brique des menus, une fois pour toutes */
  theme('Menus, plan et réglages', 'robot et toi', mains(['application/x/general', 'application/x/plan-general', 'application/x/boutique-lieux', 'application/x/entrees-objets', 'application/x/carnet-boutique', 'application/x/modules-endormis', 'application/x/attente-portes', 'application/x/remarques', 'application/x/journal'], 'menus', 50));
  theme('La manette', 'toi, manette branchée', mains(toutes.filter((x) => x.f[2] === 'manette').map((x) => x.id), 'manette', 45));
  /* 11 · retour et coupures */
  theme('Retour d’Android et coupures', 'toi', [bloc('application', [
    ['bulle', 'Entre dans une expérience, puis ouvre une petite bulle de réglage. Retour Android : seule la bulle se ferme ?'], ['feuille', 'Ouvre une grande feuille (le carnet, le plan). Retour : on revient à la scène ?'], ['module', 'Depuis la scène, retour Android : on revient dans la boutique, au même endroit ?'],
    ['accueil', 'Son en marche, va à l’accueil d’Android puis reviens : tout reprend, sans noir ni son fantôme ?'], ['ecran', 'Éteins l’écran vingt secondes puis rallume : tout reprend ?'], ['appel', 'Si tu peux, reçois un appel pendant une expérience : le son se tait puis revient ?'],
  ].map(([k, t]) => dire('retour:' + k, t, 'retour:' + k, null, 45)))]);
  /* 12 · une seule série de durée et de chaleur */
  const chaud = ['fracas', 'eau', 'lave', 'iles', 'sirop', 'feu', 'abysses', 'rouages', 'refuge'].filter((m) => F[m]);
  theme('Durée et chaleur', 'robot (laisse tourner)', Array.from({ length: 10 }, (_, k) => bloc('fracas', [], { mesures: k ? {} : { ouvrir: ['duree:fracas-dix-fois'] }, repos: 3 }))
    .concat(chaud.slice(1).map((m, i) => bloc(m, [], { repos: 10, mesures: i ? {} : { ouvrir: ['duree:huit-lourds'] } })), F.mycelium ? [bloc('mycelium', [], { repos: 180, mesures: { ouvrir: ['duree:reverie'] } })] : []));

  /* le manoir : un emplacement. Les lieux seront lus dans manoir/lieux.json et DM à la construction (NOTES.md, « À brancher à la construction ») */
  const manoir = g.VOYAGES_LIEUX;
  if (manoir && g.DM && g.DM.aller) theme('Le manoir et l’île', 'toi', [bloc('application', manoir.lieux.map((l) => dire('lieu:' + l.id, 'Va voir « ' + l.nom + ' ».', 'manoir:' + l.id)))]);

  /* ce que les parcours n'ont pas pris : d'abord ce que seul l'œil ou l'oreille juge, puis les gestes propres, en plus */
  const pris = new Set(); for (const p of P) for (const b of p.modules) for (const s of b.scenes) if (s.fiche) pris.add((b.m === 'boutique' ? 'application' : b.m) + '/' + s.cle);
  const blocs = (pq, humain, mesure) => pq.map((b) => bloc(b.m, b.l.map((x) => fiche(x, humain, mesure + ':' + x.id))));
  const manoirX = (x) => /manoir/.test(x.id);
  const sens = toutes.filter((x) => x.f[3] === 'o' && !pris.has(x.id) && !manoirX(x));
  const plus = toutes.filter((x) => x.f[0].startsWith('x/') && x.f[3] !== 'o' && !pris.has(x.id) && !manoirX(x) && !/export/.test(x.f[2]));
  const suite = (groupe, nom, pq, humain, mesure) => pq.forEach((p, i) => P.push({ n: P.length + 1, groupe, titre: nom + ' ' + (i + 1) + ' sur ' + pq.length, qui: humain ? 'toi' : 'atelier', modules: blocs(p, humain, mesure) }));
  suite('sens', 'Yeux et oreilles', paquets(sens, () => 35), true, 'sens');
  suite('plus', 'Gestes en plus', paquets(plus, () => 35), true, 'geste');
  /* l'exhaustif : chaque expérience exactement une fois */
  suite('atelier', 'Preuves', paquets(toutes.filter((x) => !manoirX(x)), () => 12), false, 'preuve');

  g.VOYAGES_PARCOURS = P;
  g.VOYAGES_ABSENTES = absentes;
  g.VOYAGES_MANOIR_FICHES = toutes.filter(manoirX).map((x) => x.id);
})(typeof window !== 'undefined' ? window : globalThis);
