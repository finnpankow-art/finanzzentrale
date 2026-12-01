#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js fehlt. Bitte von https://nodejs.org (LTS) installieren und erneut starten."
  open "https://nodejs.org/de/download"; read -p "Enter zum Schließen"; exit 1
fi
[ -d node_modules ] || npm install --omit=dev
node server/index.js --open
