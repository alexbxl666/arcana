#!/bin/sh
# Recupere le kit MGU App Kit (MIT) epingle, indispensable au build Store.
# Ne copie QUE kit/ (licence MIT, voir NOTICE.md) depuis
# eroobeeroo/idrive7-cluster-info, jamais le code des apps de ce depot
# (PolyForm Noncommercial). A lancer une fois, apres accord d'Alex, avant
# de publier le depot. Sans ce dossier, le Store ne peut pas builder l'app.
set -eu
cd "$(dirname "$0")/.."
COMMIT="9c4553532b1f5a1cf1e19d42ad2a614ff0c7f691"
if [ -d kit ] && [ "${1:-}" != "--force" ]; then
  echo "kit/ existe deja (relancer avec --force pour remplacer)"; exit 0
fi
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
echo "Telechargement du kit epingle $COMMIT ..."
curl -fsSL "https://codeload.github.com/eroobeeroo/idrive7-cluster-info/tar.gz/$COMMIT" -o "$TMP/repo.tgz"
tar -xzf "$TMP/repo.tgz" -C "$TMP"
SRC="$TMP/idrive7-cluster-info-$COMMIT"
test -f "$SRC/kit/tools/build.py"
test -f "$SRC/kit/runtime/mgu.js"
test -f "$SRC/LICENSE-MIT"
rm -rf kit
cp -R "$SRC/kit" kit
# La licence MIT du kit voyage avec lui
cp "$SRC/LICENSE-MIT" kit/LICENSE-MIT.txt
echo "kit/ installe : $(du -sh kit | cut -f1)"
echo "Puis remets les accents : python3 tools/ajoute_accents.py UbuntuSans[wdth,wght].ttf"
echo "Verifie ensuite : node tools/test_all.js"
