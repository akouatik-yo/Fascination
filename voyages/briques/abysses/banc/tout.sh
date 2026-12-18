#!/bin/bash
# Joue tous les cas dans les deux tailles, deux tranches en parallèle.
# Usage : banc/tout.sh <ref|new|auto> <dossier-de-sortie> [m|t|m t]
V=$1; D=$2; shift 2; VPS=${@:-m t}
ICI=$(cd "$(dirname "$0")" && pwd)
for vp in $VPS; do
  node "$ICI/run.mjs" $V $vp "$D/$vp" all 0/2 > "$D-$vp-0.log" 2>&1 &
  node "$ICI/run.mjs" $V $vp "$D/$vp" all 1/2 > "$D-$vp-1.log" 2>&1 &
  wait
done
touch "$D.fini"
