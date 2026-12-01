#!/bin/bash
# Neue Version veröffentlichen.
# Aufruf:  ./release.sh 1.3.0 "Was ist neu"
# Baut die Installer (Mac Intel, Mac Apple-Chip, Windows), lädt den Code hoch und erstellt ein GitHub-Release.
# Alle installierten Apps zeigen danach beim Start „Update verfügbar“.
set -e
cd "$(dirname "$0")"
V="$1"; NOTES="${2:-Verbesserungen und Fehlerbehebungen}"
if [ -z "$V" ]; then echo "Bitte Versionsnummer angeben, z. B.: ./release.sh 1.3.0 \"Was ist neu\""; exit 1; fi
npm version "$V" --no-git-tag-version >/dev/null
rm -rf dist
CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --mac --win
git add -A
git commit -m "Version $V"
git push
gh release create "v$V" \
  "dist/Finanzzentrale-$V-Mac-x64.dmg" "dist/Finanzzentrale-$V-Mac-arm64.dmg" "dist/Finanzzentrale-Setup-$V.exe" \
  --title "Finanzzentrale $V" --notes "$NOTES"
echo "Version $V veröffentlicht."
