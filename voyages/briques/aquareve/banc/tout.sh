#!/bin/bash
# Usage : banc/tout.sh <ref|new|auto> <dossier-de-sortie>   (4 processus en parallèle, deux formats d'écran)
V=$1; OUT=$2; D=$(dirname "$0")
for vp in m t; do
  for k in 0 1 2 3; do node "$D/run.mjs" $V $vp "$OUT" tout $k/4 > "$OUT.$vp.$k.log" 2>&1 & done
  wait
done
