# File d'attente de génération d'images (atelier Voyages)

Relance programmée : 17/12/2026 22 h 40 (Paris), après réinitialisation du quota.

Ordre :
1. Astéria : /tmp/claude-0/s/515063359715/scratchpad/codex/images/asteria/_scripts/lancer-tout.sh puis finir.py (9 prioritaires, puis cadre paysage facultatif)
2. sable-artifice.md (si l'agent y a déposé des entrées)
3. tout autre fichier *.md de ce dossier, dans l'ordre alphabétique

Règles : lots de 3 au plus, arrêt immédiat au premier message de limite de quota ; compter les images produites ; ne jamais lancer codex login/logout.

## Copie de sauvegarde
Ce dossier du dépôt est une copie de la file (scripts et consignes d'Astéria dans `asteria/`). Si le scratchpad a été vidé : recréer `.../codex/images/asteria/_scripts/` à partir de `asteria/` avant de lancer `lancer-tout.sh`.
