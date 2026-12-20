# Capteurs — notes (brique `capteurs`, vague 1 du plan croisé)

Tout ce que l'appareil sait sentir, réuni : micro, inclinaison, mouvement, pression du doigt, MIDI, clavier. Global `CAPTEURS`, script classique, aucune dépendance obligatoire, aucune requête réseau. Rien ne s'ouvre sans un geste de la personne ; aucun son du micro ne ressort.

| Fichier | Rôle |
|---|---|
| `capteurs.js` | la brique (≈ 15 Ko) |
| `capteurs-banc.html` | banc : niveau, souffle et note chantée au micro ; disque d'inclinaison ; courbe du mouvement (secouer, frapper) ; tablette de dessin à la pression ; petit clavier joué au clavier de l'ordinateur ou en MIDI ; `window.__capteurs` |

## API

```js
// micro (souffle : le détecteur du Feu ; hauteur : méthode de McLeod de son/analyse-son.js si chargée)
const M = CAPTEURS.micro({ contexte, taille: 2048 });
await M.demarrer() → { ok, erreur }        // dans un geste
M.niveau() → { rms, db }   M.souffle(dt) → 0..1   M.hauteur() → { hz, clarte, note, nom, cents } | null   M.bandes() → { graves, mediums, aigus }
M.arreter()  M.actif  M.etat  M.analyseur  M.contexte        // l'onglet caché coupe la piste, le retour la rouvre

// inclinaison : la brique ../inclinaison/inclinaison.js, telle quelle
const I = CAPTEURS.inclinaison({ disque, bille, surChange(x, y, source), surCapteur(etat) });

// mouvement : secousse (≥ 3 à-coups forts en 0,8 s dont deux opposés), frappe (pic bref après du calme)
const MV = CAPTEURS.mouvement({ surSecousse(force), surFrappe(force, direction), surMesure({ x, y, z, force, energie }), seuilSecousse: 11, seuilFrappe: 7 });
await MV.demarrer()   MV.secouer()   MV.frapper()   MV.energie   // sur ordinateur : S secoue, F frappe

// pression : stylet ou doigt (pression de l'écran), sinon taille du contact, sinon lenteur du geste (souris) ; inclinaison du stylet
CAPTEURS.pression(element, { surPointe(p, 'debut' | 'suite' | 'fin') });   // p : { x, y, pression, source, type, inclinaisonX, inclinaisonY, rayon }

// MIDI : notes, vélocité, contrôleurs, pitch bend, pression ; branchement à chaud
const MI = CAPTEURS.midi({ surNote({ note, nom, velocite, canal, on }), surControle({ numero, valeur, canal }), surBend, surPression, surEntrees(liste) });
await MI.demarrer()   MI.injecter([0x90, 64, 100])   // essais

// clavier : Q S D F G H J K L M (blanches), Z E T Y U O P (noires), W et X changent d'octave
CAPTEURS.clavier({ surNote, base: 60 });
CAPTEURS.nomNote(60) → 'do4'   CAPTEURS.noteDeHz(440) → { note: 69, nom: 'la4', cents: 0 }
```

**Caméra : absente.** Aucun module n'emploie `getUserMedia({ video })` ; la décision (ombres chinoises, suivi de la main) reste au commanditaire : elle demande une permission de plus et un texte clair sur ce qui n'est pas enregistré.

## Vérifié (Chromium sans tête)
- MIDI injecté (note 64 → « mi4 », vélocité 100), clavier (D → mi4), secousse et frappe simulées : reconnues ; tablette de pression (souris : pression à la lenteur) ; 0 erreur, 0 requête, lisible à 390.
- **Pas vérifié** : un vrai micro, un vrai accéléromètre, un stylet, un clavier MIDI ; la permission iOS du mouvement.

## Qui l'adoptera
Instruments de musique à tous les capteurs (tout), lucioles (les éteindre d'un souffle), bulles (souffle, inclinaison), bassin à vagues (secouer le bassin : une vague ; inclinaison : la marée), arcade (pression). Puis, sans urgence, les 5 ouvertures du micro existantes (feu, sable, aquarêve, résonance, sillage) et les 3 lectures d'inclinaison hors brique (ferrofluide, Microcosmes, boutique).
