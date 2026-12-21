# Houle — notes (brique `houle`, module « L'Eau »)

Le noyau de houle : un bassin 1D (canal de laboratoire) en Green-Naghdi, et la côte et la plage 2D en Saint-Venant, tous deux en C compilé en WebAssembly, avec un repli JS produit du même module (wasm2js), identique au bit. Contrats : `../eau/CONTRAT.md` (§ 1 FOND, § 2 HOULE, § 3 LAMES).

| Fichier | Rôle |
|---|---|
| `houle.c` | le noyau : bassin 1D (`h1_*`), côte du reçu portée (`r2_flux`, `r2_bords`), ordre 2 du module (`r2_pas2`) |
| `construire-wasm.sh` | `houle.c` → `houle-wasm.js` (base64) ; avec `WASM2JS=…/binaryen/bin/wasm2js`, aussi `houle-repli.js` |
| `houle-wasm.js`, `houle-repli.js` | fichiers produits : ne pas modifier à la main |
| `houle-noyau.js` | `HOULE_NOYAU(wasm, repli)` : fabrique synchrone sans DOM (worker, page, Node) ; batteurs, crêtes (LAMES), A / B |
| `houle.js` | `HOULE.creer(cfg)` : le pilote dans la page (worker par `TRAVAILLEUR`, tampons rendus, mélange) ; `HOULE.orbites` |
| `houle-fond.js` | `FOND` : carte du fond, formes prêtes (primitives), pinceaux, éboulement, coupe vers le bassin, export compact |
| `houle-recu.js` | `HOULE_RECU.accelerer(solveur)` : le solveur de la côte du module reçu, inchangé, avec ses boucles en wasm |
| `houle-demo.html` | démonstration : bassin de profil, plage vue de dessus ; `?page` force le repli dans la page |
| `banc/*.mjs` | bancs d'essai sous Node : `banc-1d.mjs` (P1), `banc-recu.mjs` (P2), `banc-2d.mjs` (plage) |

Dépendances dans la page : `../travailleur/travailleur.js`, puis `houle-wasm.js`, `houle-repli.js`, `houle-noyau.js`, `houle-fond.js`, `houle.js`.

## La physique
**Bassin 1D** — Green-Naghdi (Serre) à dispersion améliorée (α = 1,159 ; Bonneton, Chazel, Lannes, Marche, Tissier, J. Comput. Phys. 2011), termes de fond de Lannes et Bonneton (2009), pentes du fond bornées à 0,3 dans la dispersion (sinon l'opérateur perd sa dominance diagonale sur une marche de récif). Partie hyperbolique : HLL, reconstruction hydrostatique d'Audusse et al. (2004) d'ordre 2, reconstruction d'ordre 3 sans limiteur là où la dispersion est pleine, van Albada ailleurs, front sec à u + 2c, vitesses de Kurganov-Petrova. Runge-Kutta SSP 3. Déferlement : la dispersion s'éteint où ∂ζ/∂t > 0,6 √(gh) et le reste tant que > 0,3 √(gh) (Tissier et al. 2012, Kennedy et al. 2000) ; le ressaut dissipe seul. Batteurs : zone de relaxation (5 profondeurs par défaut ; houle régulière, spectre JONSWAP, groupe focalisé, onde solitaire exacte, onde en N, impulsion), soulèvement du fond (Hammack), zone absorbante. Écume née du seul déferlement, transportée, éteinte.
**Côte 2D** — le pas du solveur reçu (`solver.js`), porté ligne à ligne en C, mêmes types de tableaux (Float64, Float32), `Math.hypot` et `Math.cbrt` réécrits comme V8 : résultats **identiques au bit** au reçu en JS. Option du module : écume née du seul déferlement (∂η/∂t ou crête haute sur le fond, η/h > 0,42 en front montant), qui supprime l'écume collée au rivage.
**Plage 2D** — même mise à jour, mais flux d'ordre 2 (MUSCL de h, η, u, v ; minmod sur h ; Audusse d'ordre 2) et Heun ; houle à composantes (JONSWAP, étalement) imposée au large et sur deux bandes latérales où surface et vitesses sont ramenées vers la houle incidente. **Pas de dispersion en 2D** (toutes les vagues vont à √(gh)).
**LAMES** — crêtes = sommets locaux de η dans le sens de la vitesse, reliés en tronçons ; par point H (crête − creux devant), h, β, c, âge du déferlement (suivi d'un envoi à l'autre), « peel » (vitesse de la frontière cassé / sage le long de la crête), énergie ; famille décidée au début du déferlement par ξ_b (Battjes 1974 : déversant < 0,4 < plongeant < 2 < frontal), `ressaut` après 4 s, `sage` avant.

## Vérifié (sous Node, processeur de bureau ; aucune mesure sur tablette)
- **Bassin, 27/27** (`banc-1d.mjs`) : lac au repos sur fond accidenté avec îlots secs 5·10⁻¹⁴ m ; onde solitaire A/d = 0,2 et 0,4 gardée sur 50 m à 0,01 % (α = 1, sans frottement), 1,7 % avec α = 1,159 ; onde solitaire lancée par le batteur sans réglage : 0,100 et 0,252 m pour 0,1 et 0,25 ; célérité d'une houle de 1,6 s (kh = 1,68) à −1 % d'Airy (Saint-Venant : +34 %) ; loi de Green −4,7 % ; run-up de Synolakis (pente 1/19,85) à −1,7 % pour H/d = 0,0185, +3,5 % pour 0,01, −5 % pour 0,025 ; ressaut de Favre ondulé (8 ondulations, première crête ×1,53) ; houle sur 1/20, 1/10, 1/30 : casse à H_b/h_b = 0,80 à 0,94, familles déversant, plongeant, déversant comme attendu ; masse conservée à 4·10⁻¹³ ; même partie et A / B restauré identiques au bit ; repli JS identique au bit.
- **Côte du reçu, P2** (`banc-recu.mjs`) : les 8 essais du reçu donnent **exactement** les mêmes valeurs en wasm et en repli qu'en JS (écart 0 sur toutes les mesures, 360 relevés de bouées et le run-up) ; pas de 25 ms : 2,7 ms en wasm contre 16 ms pour le reçu en JS dans le même contexte (×6). Mode module : les 9 critères du reçu tiennent ; écume des cases de moins de 30 cm 297 → 177 sur ce fond, 0,2 sur 1 454 sur la plage à barre.
- **Plage, 7/7** (`banc-2d.mjs`) : repos 4·10⁻¹⁵ m sur un fond de formes prêtes ; la houle casse sur la barre puis au bord ; barre oblique de 18° : le point de déferlement court (6,6 m/s médian ; l'ordre de grandeur c / tan 18° vaut 15 m/s : sous-estimé d'un facteur 2) ; 110 × 150 cases de 2 m : 88 ms de calcul par seconde simulée (crêtes comprises dans le banc, ~5 ms chacune, 10 fois par seconde dans le worker) ; déterminisme et repli identiques au bit.
- Démonstration (Chromium sans tête, 390 et 1280) : worker et repli dans la page, 0 erreur, 0 requête.

## Ce qui reste fragile ou à faire
- Pas de dispersion en 2D : les vagues courtes de la plage vont trop vite et se raidissent trop tôt ; la suite naturelle est le modèle de Lannes et Marche (2015, opérateur figé sur le fond au repos) avec quelques itérations de gradient conjugué.
- Côtés de la plage : les crêtes se courbent encore un peu près des bords ; prévoir une plage un peu plus large que ce qu'on montre.
- Le « peel » est sous-estimé (frontière cassé / sage lue sur une grille de 2 m).
- Coût : bassin de 1 000 cases ≈ 40 ms par seconde simulée, 4 000 cases ≈ 650 ms (bureau) : rester sous 1 500 cases au bassin ; plage ≤ 60 000 cases. Tablette : ×3 à ×4 [estimé].
- Fenêtre de particules (FLIP) du déferlement au bassin : **pas faite**.
- Glissement de terrain (Lituya) : batteur prévu au contrat, pas écrit.

## Licences
Tout le code est écrit pour Voyages (GPL-3.0), sauf le pas de la côte, porté du solveur du module reçu (repris avec son module). Outils de construction : clang et wasm-ld (LLVM, Apache-2.0 avec exception LLVM) ; `houle-repli.js` est produit par wasm2js (binaryen, Apache-2.0), qui y ajoute quelques fonctions d'exécution (base64, mémoire). Méthodes publiées citées ci-dessus (aucun code repris).
