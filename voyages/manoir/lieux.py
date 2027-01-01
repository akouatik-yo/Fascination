# Source unique des lieux du manoir : produit lieux.json et le tableau de PLAN.md.  python3 -I manoir/lieux.py
# Une scène, un lieu : « module » (entrée normale) ou « module:scene ». Un module peut être à plusieurs endroits, jamais deux fois sur la même scène.
# PROPOSITIONS : à trancher dans la maquette (Garder / Retirer). A_CREER : ce qui n'existe pas encore.
import json,os
D=os.path.dirname(os.path.abspath(__file__))
L=[
# id, nom, niveau, modules, vues, réalité, rêve, secret
('jetee','La jetée et le phare','ile',['phare','eau:cote-baie'],5,"On arrive ici, en barque. Un phare, un hangar à bateaux avec son long bassin d'essai, une cale où dort un petit sous-marin rond.","La jetée ne finit plus : elle continue dans le ciel et les étoiles clapotent contre ses pierres.","Quand le faisceau balaie le manoir, une fenêtre s'allume là où il n'y a pas de pièce."),
('lagon','Le lagon','ile',['artifice','eau:cote'],3,"Une eau claire et sans vague, et au milieu le ponton rond d'un artificier.","Le lagon est un trou : on voit le ciel en dessous.","Une trappe de verre, au fond, donne sur le tunnel qui mène aux caves."),
('dunes','Les dunes','ile',['sable','refuge:desert','murmuration:plage'],3,"Du sable doré, trop doré. Quelques fauteuils à demi enfouis, tournés vers la mer, et le village des grès des nouks.","Le sable remonte les pentes.","C'est le même sable que dans le grand sablier. Personne ne le dit."),
('marais','Le marais','ile',['murmuration:marais','lucioles:arbre','arachnofolies:argyronete'],2,"Un affût de bois, des roseaux, des milliers d'étourneaux le soir.","Les roseaux battent lentement, comme des cils.","Certains soirs, la nuée dessine le plan du manoir."),
('bois','Le bois tordu','ile',['refuge:foret','fourmiliere','lucioles:chemin','mycelium:prairie'],10,"L'Arbre-Monde, géant au bord de la falaise, ses cinquante fenêtres allumées et la fourmilière dans ses racines ; les terriers des nouks, une clairière où la nuit clignote.","Les arbres ont changé de place dès qu'on les quitte des yeux.","Une souche sonne creux : escalier vers la champignonnière. Une branche de l'Arbre-Monde touche la terrasse de l'orage."),
('jardins','Les jardins et le labyrinthe','ile',['ruche','arachnofolies','lucioles:vallee','bulles:geantes','murmuration:verger'],5,"Terrasses, rucher, grille rouillée tenue fermée par une seule toile d'araignée, statues, labyrinthe de haies.","Les haies se déplacent, les statues ont changé de pose et font semblant de rien.","Le puits descend dans les caves."),
('hall','Le hall du sablier','rdc',[],6,"Huit côtés, cinq étages, des escaliers qui se croisent dans le vide et un sablier géant suspendu au milieu de tout.","On retourne le sablier : le plafond devient le sol, les escaliers ne mènent plus qu'à eux-mêmes.","Trois volées d'escalier changent de palier quand personne n'est dessus."),
('salon','Le salon du feu','rdc',['feu','lave'],4,"Une cheminée où l'on tiendrait debout, des fauteuils qui ont gardé la forme de quelqu'un, une lampe où danse la cire.","Les flammes sont froides et jouent des scènes ; les fauteuils se rapprochent.","Le fond de la cheminée pivote."),
('salle-a-manger','La salle à manger','rdc',['cymatique'],3,"Trente couverts pour personne. L'eau des verres se ride toute seule.","La table s'allonge jusqu'à l'horizon et tout le monde vient de se lever.","Le monte-plat accepte les visiteurs, s'ils sont polis."),
('cuisine','La cuisine','rdc',['iles','sirop','paillasse:cuisine'],4,"Un fourneau énorme, et une casserole de verre où une île est en train de naître.","Les ustensiles cuisinent entre eux, et l'on est peut-être au menu.","La théière connaît le chemin du grenier."),
('bibliotheque','La grande bibliothèque','rdc',['cherche','herbier','graveur'],5,"Une tour de livres sur trois étages, des volumes qui nichent sous le plafond, une machine qui dessine des rosaces.","Les livres s'ouvrent sur des pièces : on tourne la page et l'on change d'endroit.","Le livre rouge, évidemment."),
('cathedrale','La cathédrale','rdc',['kaleidoscope','resonance','lumiere','sillage','lutherie'],6,"Une nef, une rosace grande comme une maison, et une scène à la place du chœur : concerts, expositions, célébrations.","La nef est à l'intérieur du kaléidoscope, et tourne avec lui.","Un tuyau d'orgue est une porte."),
('verriere','La grande verrière','rdc',['aquareve','lois','paillasse','blob','ferrofluide','maladroits'],6,"Une serre et un laboratoire sous le même toit de verre : palmiers d'un côté, ballons fumants de l'autre.","Les plantes ont fini de pousser dehors et poussent dans les heures ; il pleut vers le haut.","Derrière l'étagère : le repaire du savant fou."),
('couloir','Le couloir des chambres','etage',[],3,"Des portes toutes différentes, et sous chacune une lumière d'une autre couleur.","Le couloir s'allonge à mesure qu'on avance. Il faut reculer pour arriver.","Le papier peint a des yeux fermés."),
('galerie','La galerie des portraits','etage',[],3,"Les portraits des habitants du manoir, et un cadre tout neuf : le tien.","Les sujets sont sortis. Il reste les fauteuils, encore tièdes.","Un paysage, au bout, a une porte peinte qui s'ouvre."),
('chambre-joueur','Ta chambre','etage',['refuge:refuge'],4,"Un lit sous un vrai petit ciel, des étagères et des cadres vides qui attendent tes créations, et la cage à tubes d'un ou deux nouks.","Le lit navigue.","Ce qui dort sous le lit est gentil."),
('chambre-hiver',"La chambre d'hiver",'etage',['cristal','bulles:gel'],3,"Il y neige, doucement, depuis le plafond. Le poêle a fondu un rond parfait, avec un fauteuil dedans.","La chambre est dans le flocon.","L'armoire donne sur les dunes."),
('tisserand','La chambre du tisserand','etage',['chaos'],2,"Un métier à tisser dont les fils sont de la lumière.","On marche sur le fil.","Le fil qui dépasse descend jusqu'au cube."),
('chambre-qui-ment','La chambre qui ment','etage',['auberge'],3,"La porte est plus petite de près que de loin. Le reste est à l'avenant.","La chambre dit la vérité, et c'est pire.","La chambre a une fenêtre qui n'existe pas dehors."),
('salle-de-bains','La salle de bains','etage',['bulles:etabli'],3,"Une baignoire à pattes de lion qui déborde de bulles immenses.","La baignoire est une mer et l'on entre dans les bulles.","Le siphon mène au lagon."),
('salle-de-jeu','La salle de jeu','etage',['fracas','badaboum','patatras','grenier'],5,"Une maison de poupée grande comme une armoire, un canon qui a déjà servi, un coffre d'où l'on s'échappe. Trois bornes d'arcade pour Fracas, Badaboum et Patatras, et le petit train sur sa table.","On est à l'échelle des jouets.","La maison de poupée est le manoir. Avec toi dedans."),
('combles','Les combles','combles',['grenier:d18'],4,"Une charpente comme une coque renversée et un chemin de fer qui passe partout.","Le train roule dans la charpente devenue navire.","Le train dessert toutes les pièces du manoir, à son échelle."),
('horloge',"La tour de l'horloge",'combles',['rouages'],4,"On est derrière le cadran. Tout ce laiton pour donner l'heure, et une marguerite.","Les roues tournent dans des sens qui ne vont pas ensemble, et l'heure passe quand même.","À une certaine heure, l'horloge en compte treize et un palier de plus s'ouvre."),
('observatoire',"L'observatoire",'combles',['asteria','nimbus'],5,"Une coupole de cuivre, un télescope, et une terrasse où un petit orage est attaché par une ficelle.","Le télescope montre l'intérieur du manoir, et quelqu'un qui regarde dans un télescope.","Il y a de tout dans ce ciel, sauf la lune."),
('foudre','La tour de la foudre','combles',['egide'],3,"Des bobines, des sphères, des éclairs rangés en bouteille par année.","Les éclairs sont figés : on passe entre eux.","Un éclair réveille le manoir entier pendant une seconde."),
('caves','Les caves et la champignonnière','sous-sol',['mycelium:foret','abysses:l10'],4,"Des voûtes, des tonneaux, un puits de plongée à l'eau noire, et dans le noir un réseau qui luit et relie tout.","Les racines battent, lentement.","Par les soupiraux, on voit déjà la lumière du cube."),
('porte','La porte aux sept clés','sous-sol',[],2,"Étoile, lune, goutte, flamme, feuille, spirale, œil. Et à côté, un grand hublot.","La porte est entrouverte, mais c'est une peinture.","La clé de la lune est introuvable, et pour cause."),
('cube','La salle du cube','sous-sol',[],5,"Le synthétiseur de rêves : un cube de verre haut comme un immeuble, où le sable devient des mondes faits de tous nos modules.","C'est le cube qui regarde.","On le voit de loin dès la première visite ; on n'y entre qu'avec les sept clés."),
]
N={'ile':"L'île",'rdc':'Rez-de-chaussée','etage':'Premier étage','combles':'Combles et tours','sous-sol':'Sous-sol'}
PROPOSITIONS={'lucioles:arbre','lucioles:vallee','bulles:geantes','bulles:gel','murmuration:verger','murmuration:plage','paillasse:cuisine','eau:cote-baie','arachnofolies:argyronete','grenier:d18'}
A_CREER={'refuge:refuge':'La cage à tubes','arbre-monde':"L'Arbre-Monde"}
NORMALE={'paillasse':'piece','arachnofolies':'epeire','grenier':'grenier'}   # la scène qu'ouvre l'entrée normale, quand le module est aussi ailleurs
K=['id','nom','niveau','modules','vues','realite','reve','secret']
J=[dict(zip(K,l)) for l in L]
m=[x for l in J for x in l['modules']]
tous=set('abysses aquareve arachnofolies artifice asteria auberge badaboum blob bulles chaos cherche cristal cymatique eau egide ferrofluide feu fourmiliere fracas graveur grenier herbier iles kaleidoscope lave lois lucioles lumiere lutherie maladroits murmuration mycelium nimbus paillasse patatras phare refuge resonance rouages ruche sable sillage sirop'.split())
ids=[x.split(':')[0] for x in m]
assert len(tous)==43 and set(ids)==tous,tous^set(ids)
couples=[x if ':' in x else x+':'+NORMALE.get(x,'') for x in m]
assert len(couples)==len(set(couples)),'deux fois la même scène'
for x in m:
    i,_,sc=x.partition(':'); assert not sc or os.path.exists(D+f'/../briques/menu/vignettes/{i}/{sc}.webp'),x
assert PROPOSITIONS<=set(m)
json.dump({'niveaux':N,'propositions':sorted(PROPOSITIONS),'a_creer':A_CREER,'lieux':J},open(D+'/lieux.json','w'),ensure_ascii=False,indent=1)
t=[]
for k,n in N.items():
    t+= [f'### {n}','','| Lieu | Modules | Vues | En vrai | En rêve | Secret |','|---|---|---|---|---|---|']
    t+= [f"| **{l['nom']}** | {', '.join(x+(' (proposition)' if x in PROPOSITIONS else '')+(' (à créer)' if x in A_CREER else '') for x in l['modules']) or '(aucun)'} | {l['vues']} | {l['realite']} | {l['reve']} | {l['secret']} |" for l in J if l['niveau']==k]+['']
p=D+'/PLAN.md'
if os.path.exists(p):
    s=open(p).read(); a,b='<!-- lieux -->','<!-- /lieux -->'
    if a in s: s=s[:s.index(a)+len(a)]+'\n'+'\n'.join(t)+'\n'+s[s.index(b):]; open(p,'w').write(s)
print(len(J),'lieux',sum(l['vues'] for l in J),'vues',len(set(ids)),'modules',len(m),'places')
