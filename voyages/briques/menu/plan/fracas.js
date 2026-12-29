/* Plan · Fracas ! : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
/* un chapitre s'ouvre quand six cases du précédent sont réussies (fc-chapitres.js) */
(function () {
'use strict';
const CASES = ['anniversaire ag-rangee accident pinata ag-pont chat ag-cachette artifice arm-banquet ar-piece-montee','tartine ag-tabouret aquarium balance ag-carillon soupe ag-maneges glacons arm-conserves ar-reserve','canard ag-cage chut bonde ag-cascade rasoir ag-lustre flottille arm-docks ar-lavoir','chevalier ag-pyramide lune manege ag-mobile force ag-butoirs ballons arm-cyclone ar-foraine','curling ag-gel pingouin banquise-pont ag-patinoire igloo ag-pont-glace avalanche arm-glaces ar-glacier','piano ag-pendule corneille circuit ag-contacts robot ag-aimant paratonnerre arm-radio ar-centrale','train ag-banquet pharaon meche ag-etages souris ag-poudriere malle arm-tours ar-demenagement','souffleur ag-liege machiniste orage ag-degel dragon ag-tour odette arm-inventaire ar-final'];
const lire = (k) => { try { return JSON.parse(localStorage.getItem('voyages.fracas.' + k) || 'null'); } catch (e) { return null; } };
const ouvert = (k) => { if (lire('tout-ouvert') !== false) return true; const e = (lire('progression') || {}).etoiles || {}, a = lire('armageddon') || {};
  return CASES[k - 1].split(' ').filter((id) => e[id] > 0 || (a[id] && a[id].etoiles > 0)).length >= 6; };
MENU.plan('fracas', { nom: 'Fracas !', famille: 'Jeux et histoires', teinte: '#ffd24a', scenes: [
  { id: 'fete', nom: 'La fête d’Anatole', genre: 'jeu', groupe: 'La maison de la tante', indice: 'Chapitre 1', decouverte: ['anniversaire','ag-rangee','accident','pinata','ag-pont','chat','ag-cachette','artifice','arm-banquet','ar-piece-montee'], succes: true },
  { id: 'cuisine', nom: 'La cuisine de l’oncle', genre: 'jeu', groupe: 'La maison de la tante', indice: 'Chapitre 2', decouverte: ['tartine','ag-tabouret','aquarium','balance','ag-carillon','soupe','ag-maneges','glacons','arm-conserves','ar-reserve'], succes: true, ferme: () => !ouvert(1) },
  { id: 'bains', nom: 'La salle de bains', genre: 'jeu', groupe: 'La maison de la tante', indice: 'Chapitre 3', decouverte: ['canard','ag-cage','chut','bonde','ag-cascade','rasoir','ag-lustre','flottille','arm-docks','ar-lavoir'], succes: true, ferme: () => !ouvert(2) },
  { id: 'foire', nom: 'La foire', genre: 'jeu', groupe: 'La maison de la tante', indice: 'Chapitre 4', decouverte: ['chevalier','ag-pyramide','lune','manege','ag-mobile','force','ag-butoirs','ballons','arm-cyclone','ar-foraine'], succes: true, ferme: () => !ouvert(3) },
  { id: 'banquise', nom: 'La banquise', genre: 'jeu', groupe: 'La maison de la tante', indice: 'Chapitre 5', decouverte: ['curling','ag-gel','pingouin','banquise-pont','ag-patinoire','igloo','ag-pont-glace','avalanche','arm-glaces','ar-glacier'], succes: true, ferme: () => !ouvert(4) },
  { id: 'labo', nom: 'Le laboratoire', genre: 'jeu', groupe: 'La maison de la tante', indice: 'Chapitre 6', decouverte: ['piano','ag-pendule','corneille','circuit','ag-contacts','robot','ag-aimant','paratonnerre','arm-radio','ar-centrale'], succes: true, ferme: () => !ouvert(5) },
  { id: 'grenier', nom: 'Le grenier', genre: 'jeu', groupe: 'La maison de la tante', indice: 'Chapitre 7', decouverte: ['train','ag-banquet','pharaon','meche','ag-etages','souris','ag-poudriere','malle','arm-tours','ar-demenagement'], succes: true, ferme: () => !ouvert(6) },
  { id: 'theatre', nom: 'Le théâtre d’Odette', genre: 'jeu', groupe: 'La maison de la tante', indice: 'Chapitre 8', decouverte: ['souffleur','ag-liege','machiniste','orage','ag-degel','dragon','ag-tour','odette','arm-inventaire','ar-final'], succes: true, ferme: () => !ouvert(7) },
  { id: 'atelier', nom: 'L’atelier', genre: 'atelier', groupe: 'Hors des chapitres', indice: 'Construis ton montage', decouverte: 'atelier-garde' },
  { id: 'cinema', nom: 'Le cinéma', genre: 'spectacle', groupe: 'Hors des chapitres', indice: 'Les mains dans les poches', decouverte: 'cinema' }
] });
})();
