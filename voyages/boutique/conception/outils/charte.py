# Blocs de consigne communs. Deux blocs de style interchangeables (en tête de FILE-boutique.md,
# repris tels quels dans chaque consigne) : STYLE_BOUTIQUE (B) pour toute la boutique,
# STYLE_DIORAMA (D) pour l'intérieur des maquettes de certains modules.
STYLE_BOUTIQUE = ("Style : peinture numérique de concept art pour film d'animation, illustration riche de livre, touches de pinceau visibles, "
 "lumière dorée et ombres bleutées, formes légèrement stylisées.")
STYLE_DIORAMA = ("Style : diorama miniature fait à la main, maquette artisanale photographiée de près, matériaux réels en petit "
 "(bois, carton, laiton, tissu), légère profondeur de champ.")
UNIVERS = ("Univers : une boutique ancienne et mystérieuse, mi-cabinet de curiosités, mi-magasin de jouets extraordinaires, avec un coin de magie "
 "et de bestioles et un laboratoire caché ; matières tangibles (noyer ciré, laiton patiné, verre ancien bullé, velours bordeaux, papier jauni, "
 "fonte, cuir craquelé, pierre) ; lumière diégétique de lampes à huile, bougies et braises contre des ombres profondes bleu-vert ; palette ambre "
 "et miel, vert bouteille, bordeaux, bleu nuit, touches de turquoise phosphorescent ; mystérieux mais bienveillant, émerveillement d'enfance.")
UNIVERS_DIORAMA = ("Univers : une maquette artisanale d'artisan miniaturiste, posée dans une boutique ancienne, éclairée comme un petit plateau de cinéma, "
 "détails minuscules à découvrir, émerveillement d'enfance.")
REGLES = ("Aucun texte lisible, aucune lettre, aucun chiffre, aucun logo, aucune marque, aucune personne, aucun personnage, aucun animal vivant visible ; "
 "les étiquettes restent vierges.")
CADRAGES = {
 'plaque': "Format paysage 16:9 : vue large frontale à hauteur d'enfant (1,10 m), très légère contre-plongée, perspective douce, sol visible dans le tiers inférieur, profondeur lisible en trois plans, aucun objet coupé au tout premier plan, espaces calmes là où des objets seront posés.",
 'recoin': "Format paysage 16:9 : vue rapprochée, comme si l'on s'était penché tout près, même lumière que la pièce, faible profondeur de champ, objets nets au centre, bords plus sombres.",
 'interieur': "Format paysage 16:9 : vue immersive plein cadre, sans bord ni cadre, composition centrée qui se prête à un zoom lent vers le centre.",
 'maquette': "Format paysage 16:9 : la maquette entière vue à travers son contenant (verre, vitrine ou boîte ouverte), cadrée de près, bords du contenant visibles et flous, centre net.",
 'portrait': "Format portrait 9:16 : élément vertical entier, sur fond blanc pur uni, sans sol ni ombre portée.",
 'objet': "Format carré : un seul objet, entier et centré avec une large marge, vu de trois quarts face légèrement en plongée, lumière chaude principale venant d'en haut à gauche et contre-jour bleuté discret à droite, sur fond blanc pur uni, sans sol, sans ombre portée, sans décor.",
 'lumineux': "Format carré : un seul élément lumineux, entier et centré avec une large marge, sur fond noir pur uni, sans sol ni décor (servira en fusion additive).",
 'texture': "Format carré : texture vue de face, éclairage plat et uniforme, raccordable sur les quatre bords.",
 'icone': "Format carré : composition simple et très lisible même en tout petit, sujet centré occupant 70 % du cadre, fond sombre uni.",
}
def consigne(cadrage, sujet, style='B'):
    if style == 'D':
        return f"Génère cette image. {CADRAGES[cadrage]} {sujet} {UNIVERS_DIORAMA} {STYLE_DIORAMA} {REGLES}"
    return f"Génère cette image. {CADRAGES[cadrage]} {sujet} {UNIVERS} {STYLE_BOUTIQUE} {REGLES}"
