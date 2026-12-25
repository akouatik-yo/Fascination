#!/bin/bash
# SCRATCH : dossier de travail hors du dépôt (à exporter avant de lancer).
IFS='|' read -r m f id nom <<< "$1"; S=${SCRATCH}; H=$S/apk40; V=/home/user/Fascination/voyages; W=$H/www/$m; rm -rf $W; mkdir -p $W
case $m in
 lave) cp $V/briques/lave/lampe-a-lave-autonome.html $W/index.html;;
 lutherie) cp $V/briques/lutherie/orchestre-impossible.html $W/index.html;;
 egide|lumiere|sillage) mkdir -p $W/modules; cp -r $V/en-ligne/modules/$m $V/en-ligne/modules/attente $V/en-ligne/modules/autorisations $W/modules/; find $W/modules/attente/images -name '*.webp' ! -path '*/co/*' ! -name "at-$m*" ! -name 'at-resonance*' ! -name 'at-nimbus*' -delete; printf '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>%s</title><style>html{background:#0b0a10}</style><script>location.replace("modules/%s/index.html")</script></head><body></body></html>' "$nom" $m > $W/index.html;;
 *) cp $V/briques/$m/$m-autonome.html $W/index.html;;
esac
R=$S/apk-huit/res-$m; if [ -f $H/ico/$m.png ]; then R=$H/res/$m; python3 -I $V/outils/app/icone-module.py $H/ico/$m.png $R; fi
export TMPDIR=$H/tmp-$m; mkdir -p $TMPDIR
if VOYAGES_WWW=$W VOYAGES_RES=$R VOYAGES_APK_OUT=$H/livr/$f.apk VOYAGES_APP_ID=$id VOYAGES_APP_NOM="$nom" VOYAGES_KEYSTORE=/root/.voyages-cle/voyages-essai.p12 VOYAGES_KEYSTORE_PASS_FILE=/root/.voyages-cle/mdp timeout 280 node $V/outils/app/construire-apk.mjs > $H/log/$m.txt 2>&1; then echo "OK $m $(du -k $H/livr/$f.apk | cut -f1) Ko"; else echo "ÉCHEC $m : $(tail -3 $H/log/$m.txt | tr '\n' ' ')"; fi
rm -rf $H/tmp-$m $H/www/$m
