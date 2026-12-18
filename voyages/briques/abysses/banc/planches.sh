#!/bin/sh
# Planches-contact d'un parcours (banc/parcours.mjs) : une image par groupe d'étapes.
# Usage : banc/planches.sh <dossier du parcours : .../m ou .../t> [dossier de sortie]
D="$1"; O="${2:-$1/../planches-$(basename "$1")}"; mkdir -p "$O"
case "$(basename "$D")" in m) G=195x422; C=8 ;; *) G=320x200; C=5 ;; esac
for groupe in accueil escale site fiche panneau son; do
  F=$(ls "$D"/*-"$groupe"*.jpg 2>/dev/null)
  [ -z "$F" ] && continue
  N=$(echo "$F" | wc -l)
  # au plus 40 vignettes par planche
  echo "$F" | split -l 40 - "$O/.liste-$groupe-"
  for L in "$O"/.liste-"$groupe"-*; do
    montage -label '%t' -pointsize 11 -fill '#cfd8e0' -background '#05070b' $(cat "$L") -tile ${C}x -geometry ${G}+3+3 "$O/$groupe-$(basename "$L" | sed 's/.*-//').jpg" 2>/dev/null
    rm -f "$L"
  done
done
ls "$O"
