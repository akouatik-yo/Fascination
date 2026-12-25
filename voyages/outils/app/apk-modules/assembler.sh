#!/bin/bash
# SCRATCH : dossier de travail hors du dépôt (à exporter avant de lancer).
# Assemble la version 10 depuis une copie propre du dernier commit : apk10/www (avec journal, pour l'APK) et apk10/web (sans journal, pour la mise en ligne).
set -e; S=${SCRATCH}; R=/home/user/Fascination; W=$S/apk7/wt
git -C $W checkout -q --detach $(git -C $R rev-parse refs/heads/voyages)
cd $R; git ls-files -o -i --exclude-standard voyages/briques | grep '\.js$' | while read -r f; do mkdir -p $W/$(dirname "$f"); cp "$f" "$W/$f"; done
cd $W/voyages; git status --porcelain | head -5
VOYAGES_MOTS_REFUSES=$S/mots-refuses.txt node briques/cristal/construire.mjs | tail -1
VOYAGES_JOURNAL=1 VOYAGES_ASSEMBLER_OUT=$S/apk10/www node outils/app/assembler-app.mjs | tail -3
env -u VOYAGES_JOURNAL VOYAGES_ASSEMBLER_OUT=$S/apk10/web node outils/app/assembler-app.mjs | tail -3
git -C $W rev-parse --short HEAD
