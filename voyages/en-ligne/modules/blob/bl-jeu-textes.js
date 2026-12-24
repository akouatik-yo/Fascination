/* Le Blob · Saint-Flocon : tous les textes du jeu. Objectif : 28 signes au plus. Bulles : 5 mots au plus. (essais-jeu.mjs le vérifie) */
(function (R) {
'use strict';
const BL = R.BL = R.BL || {};
BL.jeuTextes = {
  objectifs: {
    ouverture: 'Il descend du train.', flocons: 'Mange quelques flocons.', porte: 'Passe sous la porte.', egouts: 'Va voir les égouts.',
    cageots: 'Goûte six cageots.', horloge: 'Il est quelle heure ?', fontaine: 'Sépare-toi de la fontaine.', lait: 'Traverse la Lait.',
    portes: 'Deux portes à la fois.', silos: 'Les silos sont à toi.', enseigne: 'Prends l’enseigne. Entière.', cinema: 'C’est l’heure du cinéma.', fin: 'Il regarde le film.', secours: 'Sauve le bourg. Vite.' },
  cartons: { faim: 'IL A FAIM.', grandi: 'IL A GRANDI.', mairie: 'LA MAIRIE S’INQUIÈTE.', sel: 'ÉTAT DE SEL', fin: 'FIN ?', secours: 'AU SECOURS !', monstre: 'LE MONSTRE REVIENT.' },
  /* [qui, texte] ; qui : un habitant, ou null (le narrateur, au bas de l'image) */
  gags: {
    caisse: [null, 'La caisse suinte.'], panneau: [null, 'Il lit « avoine ».'],
    balai: ['pichon', 'Ouste ! Ouste !'], balai2: ['pichon', 'Il a mangé l’ouste.'],
    sifflet: ['falot', 'Tuuut !'], sifflet_bulles: ['falot', 'Tuu-blblblb.'], terminus: ['falot', 'Terminus !'],
    porridge: [null, 'Slurp.'], bol: ['falot', 'C’était mon dîner.'], coince: [null, 'Il essaie. Non.'],
    egout: [null, 'Glouglou dans le tuyau.'], cuillere1: [null, 'C’est une cuillère.'], cuillere2: ['pichon', 'Framboise.'], cuillere_garde: [null, 'Il garde la cuillère.'],
    pv: ['anatole', 'Procès-verbal.'], pv_velo: ['anatole', 'Procès-verbal. À vélo.'], pv_pied: ['anatole', 'Procès-verbal. À pied.'], pv_trott: ['anatole', 'Procès-verbal. En trottinette.'],
    lachaume1: ['lachaume', 'Il déteste l’escalade.'], lachaume2: ['lachaume', 'Il ne sait pas compter.'], lachaume3: ['lachaume', 'Il est parti.'],
    volet1: ['pichon', 'Non.'], volet2: ['pichon', 'Toujours là.'], volet3: ['pichon', 'Je repeins le volet.'],
    salon1: ['dame', 'Vous avez dit ?'], salon4: ['dame', 'Juste les pointes.'],
    file: ['mitron', 'Deux par personne.'], pompiers: ['lait', 'Arrosez-le !'], merci: [null, 'Il brille. « Merci. »'], lance: ['lait', 'Il manque un centimètre.'],
    silo1: [null, '« COMPLET »'], silo2: [null, '« BIENTÔT VIDE »'], silo3: [null, 'Le panneau tombe.'],
    midi: [null, 'Midi. En pleine nuit.'], a_table: ['maire', 'À table !'],
    chapeau: [null, 'Très seyant.'], chapeau_pire: [null, 'Il garde le pire.'],
    pluie: [null, 'Il pleut du lait.'], attend: [null, 'Il attend les flocons.'],
    recule: ['mitron', 'Je recule. Doucement.'], affiche: [null, 'Il se trouve petit.'],
    bonjour1: [null, '— Bonjour.'], bonjour2: [null, '— Bonjour à vous.'],
    maire: [null, '« Mes chers concitoyens. »'], maire_demis: ['maire', 'Il m’a remplacé ?'],
    pont: ['anatole', 'Qui a fait ça ?'], garde_leve: ['anatole', 'Je lève le pont.'],
    lavoir: [null, 'Propre. Il se trouve bien.'], miroir: [null, '« Qui est-ce ? »'],
    froid: [null, 'Il a pris froid.'], flotte: [null, 'Il ne sait pas nager.'], flotte2: [null, 'Il flotte.'],
    sel: [null, 'Pouah ! Du sel.'], rince: [null, 'Retrouvé. Bien rincé.'], ombre: [null, 'Il se planque. Malin.'],
    train_colle: [null, 'Il prend le train.'], train_frein: ['falot', 'Pas sur la voie !'], train_avale: [null, 'Le train est digéré ?'], train_rose: [null, 'Le train ressort rose.'],
    avale_hab: ['maire', 'Lâchez-moi, je vote !'], recrache: [null, 'Vexé. Collant.'],
    enseigne_penche: [null, 'Elle penche…'], enseigne_entiere: [null, 'Entière. Du travail propre.'], enseigne_cassee: [null, 'Presque entière.'],
    cageot: [null, 'Les pommes flottent.'], biscuit: [null, 'CRAC.'], flocon_premier: [null, 'Miam. (Minuscule.)'], velo: [null, 'Dring.'], voiture: [null, 'Pouet… blub.'], sac: [null, 'Il gonfle d’un coup.'],
    escalade: [null, 'Il grimpe. Si, si.'], toit: [null, 'Il coiffe le projecteur.'], salle: [null, '212 fauteuils occupés.'],
    cuilleres: [null, 'Le public est revenu.'], presque: [null, 'Bon. Presque.'], aide: [null, 'Il se débrouille seul.'],
    volets: [null, 'Clac. Portes closes.'], leurre: [null, 'Le biscuit l’intéresse.'], gobe: [null, 'La remorque aussi.'], chauffe: [null, 'Le projecteur fume.'] },
  noms: { falot: 'M. Falot', anatole: 'Anatole', pichon: 'Mme Pichon', lachaume: 'Pr Lachaume', maire: 'M. le maire', dame: 'La dame', lait: 'Le laitier', mitron: 'Le mitron' },
  /* la jauge : volume → ce à quoi il ressemble */
  jauge: [[0, 'une noisette polie'], [70, 'un flan décidé'], [150, 'un chien mouillé'], [300, 'un édredon'], [450, 'un notaire'], [600, 'une 2 CV molle'], [900, 'un conseil municipal'], [1300, 'la salle des fêtes'], [1800, 'un préfet']],
  crans: { mignon: 'Mignon', inquietant: 'Inquiétant', municipal: 'Municipal', prefectoral: 'Préfectoral' }
};
})(typeof window !== 'undefined' ? window : globalThis);
