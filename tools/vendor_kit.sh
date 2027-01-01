#!/bin/sh
# Recupere le kit MGU App Kit (MIT) epingle, indispensable a la construction par le Store.
# Ne copie QUE kit/ (licence MIT, voir NOTICE.md) depuis
# eroobeeroo/idrive7-cluster-info, jamais le code des apps de ce depot
# (PolyForm Noncommercial).
#
# ARCANA modifie ce kit (liste dans NOTICE.md). Ce script remet TOUJOURS ces
# modifications, sinon les lettres accentuees et la protection contre un signal
# absent disparaitraient sans prevenir :
#   - le texte : tools/kit-arcana.patch ;
#   - les trois polices accentuees : reprises du kit en place, sinon de Git.
# Le nouveau kit est prepare a cote : si une etape echoue, l'ancien reste intact.
#
#   sh tools/vendor_kit.sh --verifie   compare le kit en place, sans rien changer
#   sh tools/vendor_kit.sh --force     remplace le kit en place
set -eu
cd "$(dirname "$0")/.."
COMMIT="9c4553532b1f5a1cf1e19d42ad2a614ff0c7f691"
POLICES="bold label light"
MODE="${1:-}"
if [ -d kit ] && [ "$MODE" != "--force" ] && [ "$MODE" != "--verifie" ]; then
  echo "kit/ existe deja (--verifie pour le comparer, --force pour le remplacer)"; exit 0
fi
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
echo "Telechargement du kit epingle $COMMIT ..."
curl -fsSL "https://codeload.github.com/eroobeeroo/idrive7-cluster-info/tar.gz/$COMMIT" -o "$TMP/repo.tgz"
tar -xzf "$TMP/repo.tgz" -C "$TMP"
SRC="$TMP/idrive7-cluster-info-$COMMIT"
NEUF="$TMP/kit"
test -f "$SRC/kit/tools/build.py"
test -f "$SRC/kit/runtime/mgu.js"
test -f "$SRC/LICENSE-MIT"
cp -R "$SRC/kit" "$NEUF"
# La licence MIT du kit voyage avec lui
cp "$SRC/LICENSE-MIT" "$NEUF/LICENSE-MIT.txt"
patch -s -p1 -d "$NEUF" < tools/kit-arcana.patch
for p in $POLICES; do
  f="runtime/fonts/$p.json"
  if [ -f "kit/$f" ]; then cp "kit/$f" "$NEUF/$f"; else git show "HEAD:kit/$f" > "$NEUF/$f"; fi
  # Une police sans « é » est celle du kit d'origine : on s'arrete au lieu de la publier.
  grep -q '"233"' "$NEUF/$f" || { echo "police sans accents : $f (voir tools/ajoute_accents.py)"; exit 1; }
done
if [ "$MODE" = "--verifie" ]; then
  diff -r -x __pycache__ "$NEUF" kit && echo "kit/ identique a l'origine epinglee plus les modifications d'ARCANA"
  exit
fi
rm -rf kit
cp -R "$NEUF" kit
echo "kit/ installe : $(du -sh kit | cut -f1). Verifie ensuite : node tests/test.js"
