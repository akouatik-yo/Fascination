# Écrin — la coquille d'interface commune

Habille un canvas fourni par le module : médaillon, boutons ronds (plein écran, aide, crédits, réglages), dock d'onglets en bas, tiroirs, feuilles (fiches, aide, réglages), toasts, interface qui s'efface, retour géré. **Ne touche à aucun rendu.** Trois peaux par variables CSS (`data-peau`) : `discrete` (lave, feu, sable, artifice), `cadre` (cadre peint : Astéria, Abysses), `vitree` (Mycélium, Hérisson, Nimbus). Textes ≥ 12,5 px, cibles ≥ 42 px.

```html
<link rel="stylesheet" href="../socle/polices.css"><link rel="stylesheet" href="../ecrin/ecrin.css">
<script src="../socle/veille.js"></script><script src="../socle/retour.js"></script><script src="../ecrin/ecrin.js"></script>
```
```js
const E = ECRIN.creer({
  hote: document.body, cle: 'sable', titre: 'Sable', sous: 'Dunes et vagues', peau: 'discrete',
  qualite: { defaut: 'auto', change: (v, echelle) => moteur.definition(echelle) },   // un seul vocabulaire : Auto / Haute / Moyenne / Économie
  son: { change: (actif) => son.muet(!actif) },
  onglets: [{ id: 'voir', nom: 'Regarder', icone: 'voir', remplir: (tiroir, E) => { tiroir.innerHTML = '…'; } },
            { id: 'atlas', nom: 'Atlas', icone: 'livre', action: (E) => atlas.ouvrir() }],
  aide: { html: '<p>…</p>' }, credits: { html: '<p>…</p>' },
  reglages: [{ id: 'etoiles', nom: 'Étoiles', type: 'bascule', valeur: true, change: (v) => … }],   // réglages propres au module, rangés sous les réglages communs
  delai: 20                                         // secondes d'immobilité avant que l'interface s'efface (classe « repos »)
});
E.feuille('Titre', htmlOuNoeud, { fermer(){…} });  E.fermerFeuille();  E.tiroir('voir' | null);  E.toast('Message');  E.qualite() / E.qualite('eco');  E.echelle();  E.ouvrirReglages();
E.reglage('etoiles');  E.son();  E.doux();  E.rond(id, icone, titre, action);  E.reveiller();  E.detruire();
```
- **Qualité** : `ECRIN.QUALITES` = Auto · Haute · Moyenne · Économie ; `ECRIN.echelle(q)` donne l'échelle de définition conseillée (1 · 1 · 0,75 · 0,5). Le régulateur d'`Auto` reste celui de la brique `qualite` : l'écrin mémorise le choix et prévient le module.
- **Réglages communs** : qualité, son (si `son` fourni), mouvement doux (suit `prefers-reduced-motion`), taille du texte (normale · grande · très grande), mode gaucher ; mémorisés dans `localStorage` (`ecrin:<cle>`, sous `try`) — l'écrin marche sans.
- **Retour** : la feuille puis le tiroir ouvert se ferment avant le module (`SOCLE.retour`, sinon `window.voyagesBack` posé par l'écrin) ; Échap aussi.
- **Veille** : `SOCLE.veille.tout` (Wake Lock, pause onglet caché) et `SOCLE.effacer` quand le socle est chargé ; repli intégré pour l'effacement.
- Icônes : `ECRIN.ICONES` (reglages, plein, aide, credits, fermer, voir, carte, livre, outils, voyage, photo, son, coffre) ; une icône peut aussi être un SVG en texte.
- Variables : `--e-encre --e-doux --e-accent --e-verre --e-verre2 --e-bord --e-rayon --e-flou --e-texte --e-petit --e-cible`. Un module les surcharge sur `.ecrin` pour garder son identité (le cadre d'Astéria, les couleurs d'Abysses).
- **Cadre peint** : la peau `cadre` accepte une IMAGE de cadre (webp/png à centre transparent, comme `abysses-images-cadre.js` ou `asteria-images-cadre.js`) en plus du cadre dessiné en CSS : `ECRIN.creer({ peau: 'cadre', cadreImage: 'images/cadre-portrait.webp', cadreAjuste: 'etirer' | 'couvrir', cadreMarge: 18 })`. L'image est étirée sur tout l'écran, par-dessus le canvas et sous l'interface ; `cadreMarge` (px) décale médaillon, dock et tiroirs vers l'intérieur pour qu'ils ne mordent pas sur la bordure. Un module qui a un cadre en paysage et un en portrait recrée l'écrin (ou change `--e-marge` et le fond de `.e-cadre`) à la rotation. Exemple fourni : `images/cadre-portrait.webp` (le cadre portrait d'Abysses, copie) ; `ecrin-demo.html?peau=cadre&cadre=1`.
- Page de démonstration : `ecrin-demo.html` (`?peau=discrete|cadre|vitree`).

**Adopteront** : tous les modules ; en premier Microcosmes, Cultures, Laboratoire, Refuge (sans plein écran ni réglages aujourd'hui), puis lave, feu, sable, artifice (peau discrète), Mycélium, Hérisson, Nimbus (vitrée), Astéria, Abysses (cadre). Les onze modules à venir partent de l'écrin.
