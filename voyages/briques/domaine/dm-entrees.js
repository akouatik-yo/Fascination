/* Le domaine — comment on entre dans chaque expérience (manoir/SANS-COUTURE.md). Proposition pour les 43 modules, à reporter dans manoir/lieux.json.
   module → [entree, geste] ; entree : 'sur-place' | 'approche' | 'traverse'. « module:scene » : quand le geste (ou la façon) change avec la scène. */
(window.DM = window.DM || {}).ENTREES = {
  'arbre-monde': ['approche', 'Observer les logis'],
  phare: ['approche', 'Monter à la lanterne'], eau: ['approche', 'Descendre sur la plage'], 'eau:cote-baie': ['approche', 'Descendre au port'], abysses: ['traverse', 'Plonger dans le puits'],
  artifice: ['approche', 'Allumer la mèche'], sable: ['sur-place', 'Toucher le sable'],
  murmuration: ['approche', 'Guetter les étourneaux'], 'murmuration:plage': ['approche', 'Guetter sur l’estran'], 'murmuration:verger': ['approche', 'Guetter sous les cerisiers'],
  refuge: ['approche', 'Aller voir les nouks'], 'refuge:desert': ['approche', 'Se pencher sur les grès'], 'refuge:foret': ['approche', 'Se pencher sur les terriers'], 'refuge:refuge': ['approche', 'Apprivoiser un nouk'],
  fourmiliere: ['traverse', 'Regarder sous la terre'],
  lucioles: ['approche', 'Suivre la lueur'], 'lucioles:arbre': ['approche', 'Rejoindre l’arbre-phare'], 'lucioles:vallee': ['approche', 'Descendre dans la nuit'],
  ruche: ['approche', 'Ouvrir la ruche'], arachnofolies: ['approche', 'Effleurer la toile'], 'arachnofolies:argyronete': ['traverse', 'Regarder sous l’eau'],
  feu: ['sur-place', 'Nourrir le feu'], lave: ['sur-place', 'Réveiller la cire'], cymatique: ['approche', 'Faire chanter la plaque'],
  iles: ['approche', 'Soulever le couvercle'], sirop: ['sur-place', 'Écrire dans le sirop'],
  cherche: ['traverse', 'Ouvrir le grand livre'], herbier: ['traverse', 'Feuilleter l’herbier'], graveur: ['approche', 'Lancer les pendules'],
  kaleidoscope: ['traverse', 'Mettre l’œil à la rosace'], resonance: ['approche', 'Monter sur scène'], lumiere: ['approche', 'Prendre la console'], sillage: ['approche', 'Toucher la nacre'], lutherie: ['approche', 'Jouer de l’orgue'],
  aquareve: ['sur-place', 'Peindre sur l’eau'], lois: ['traverse', 'Coller le nez à la vitre'], paillasse: ['approche', 'S’asseoir à la paillasse'], 'paillasse:cuisine': ['approche', 'Passer aux fourneaux'],
  blob: ['sur-place', 'Nourrir le blob'], ferrofluide: ['sur-place', 'Approcher l’aimant'], maladroits: ['approche', 'S’inviter à table'],
  cristal: ['traverse', 'Regarder le flocon'], chaos: ['approche', 'S’asseoir au métier'], auberge: ['traverse', 'Pousser la petite porte'],
  bulles: ['approche', 'S’asseoir à l’établi'], 'bulles:geantes': ['approche', 'Prendre les baguettes'], 'bulles:gel': ['sur-place', 'Souffler une bulle'],
  fracas: ['traverse', 'Jouer à la borne'], badaboum: ['traverse', 'Jouer à la borne'], patatras: ['traverse', 'Jouer à la borne'],
  grenier: ['approche', 'Conduire le petit train'], 'grenier:d18': ['approche', 'Lancer le grand train'],
  rouages: ['approche', 'Toucher les rouages'], asteria: ['traverse', 'Regarder dans le télescope'], nimbus: ['approche', 'Tirer la ficelle'], egide: ['approche', 'Réveiller les bobines'],
  mycelium: ['approche', 'Suivre les filaments'], 'mycelium:prairie': ['approche', 'S’accroupir dans l’herbe'],
};
