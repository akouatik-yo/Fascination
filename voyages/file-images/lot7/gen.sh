#!/bin/bash
# usage: gen.sh dir file "prompt"
cd "$1" && timeout 900 codex exec --skip-git-repo-check --sandbox workspace-write -C "$1" "$3 Enregistre-la dans le dossier courant sous le nom $2. Ne lis aucun autre fichier." > "$1/log-$2.txt" 2>&1
ls -la "$1"
