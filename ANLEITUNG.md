# Finanzzentrale – Anleitung

Kostenlose, lokale Finanzverwaltung für Privatleute und Selbstständige. **Keine Cloud**: Alle Daten liegen auf deinem Rechner im Ordner `Finanzzentrale` in deinem Benutzerordner.

## Installieren

Die fertigen Installer liegen im Ordner `dist/`:

| Rechner | Datei |
|---|---|
| Windows | `Finanzzentrale-Setup-1.0.0.exe` |
| Mac mit Apple-Chip (M1–M4) | `Finanzzentrale-1.0.0-arm64.dmg` |
| Mac mit Intel-Chip | `Finanzzentrale-1.0.0-x64.dmg` |

**Windows:** Setup starten. Weil die App nicht kostenpflichtig signiert ist, zeigt Windows evtl. „Der Computer wurde durch Windows geschützt“ → **Weitere Informationen → Trotzdem ausführen**. Beim ersten Start fragt die Firewall → **Private Netzwerke zulassen** (nötig für den Handy-Scanner).

**Mac:** DMG öffnen, Finanzzentrale in „Programme“ ziehen. Beim ersten Öffnen: **Rechtsklick auf die App → Öffnen → Öffnen**. Falls macOS meldet, die App sei „beschädigt“ (passiert bei Dateien aus dem Internet/AirDrop), einmal im Terminal ausführen:

    xattr -cr /Applications/Finanzzentrale.app

Danach fragt macOS, ob eingehende Verbindungen erlaubt sind → **Erlauben** (für den Handy-Scanner).

## Erster Start

Beim ersten Öffnen legst du dein Profil an: Name, E-Mail, Passwort. Danach siehst du einmalig einen **Wiederherstellungscode** – notieren! Damit kannst du ein neues Passwort setzen, falls du es vergisst. Ab dann genügt beim Start dein Passwort.

Jeder Rechner hat sein eigenes Profil und seine eigenen Daten (z. B. du auf deinem PC, dein Vater auf seinem).

Schließt du das Fenster, läuft die App im Hintergrund weiter (Symbol in der Menüleiste bzw. Taskleiste), damit das Handy scannen kann. Beenden über dieses Symbol.

## Handy als Scanner

1. Handy ins **selbe WLAN** wie den Rechner.
2. In der App links auf **Handyscanner** → QR-Code mit dem Handy scannen (oder die angezeigte Adresse eintippen).
3. Mit deinem Passwort anmelden. Tipp: „Zum Home-Bildschirm hinzufügen“ – dann ist der Scanner wie eine App.

Im Scanner: Rechnung fotografieren → die Ecken werden automatisch erkannt und das Bild gerade gerückt (Modus Dokument / Graustufen / Farbe) → weitere Seiten möglich → **Als PDF speichern**. Das PDF wird erkannt (Händler, Datum, Betrag, USt) und im passenden Steuerjahr abgelegt. Von dort aus geht auch der **Zählerstand** fürs E-Auto.

### E-Auto laden
Tippe auf **Laden starten**: Im selben Fenster wählst du das Auto und ob du den Akkustand in % oder einen kWh-Zähler abliest – das wird pro Auto gespeichert und beim nächsten Mal vorausgewählt. Dann Foto machen oder aus der Galerie hochladen. Hast du mehrere Autos, kannst du oben eins auswählen, um nur dessen Ladevorgänge und Summen zu sehen („Alle Autos“ zeigt alles zusammen). Mehrere Autos können gleichzeitig laden. Die Messarten:
- **Akkustand in %** (für Autos ohne kWh-Zähler): Akkugröße in kWh eintragen (nutzbare Kapazität, z. B. 75). Vor dem Laden den Akkustand im Auto-Display oder in der Auto-App fotografieren, danach noch einmal. Die App rechnet: (Prozent nachher − vorher) × Akkugröße. Optional kannst du Ladeverluste in % eintragen (typisch 10–15 %), weil aus der Steckdose mehr Strom kommt, als im Akku ankommt.
- **kWh-Zähler** (Wallbox oder Stromzähler): Zählerstand vorher und nachher fotografieren.

Statt direkt zu fotografieren, kannst du auch **„Foto aus Galerie“** wählen: Fotos mit der normalen Handy-Kamera machen und später hochladen, wenn der PC an ist. Der Zeitpunkt wird aus dem Foto übernommen und lässt sich vor dem Speichern ändern.

## Umsätze & Rechnungen selbst eintragen

Über **＋ Neu** (Übersicht) oder im Scanner:
- **Umsatz eintragen:** Einnahme oder Ausgabe, z. B. Bargeld, oder solange noch keine Bank verbunden ist.
- **Rechnung eintragen:** eigene Rechnungen an Kunden (Einnahmen) oder erhaltene Rechnungen – mit Rechnungsnummer, USt, Fälligkeit und Status *offen/bezahlt*. Offene Rechnungen zeigt die Übersicht an.

## Bank live verbinden (später)

Die App spricht per FinTS/HBCI direkt mit deiner Bank – nur Lesezugriff. Dafür einmalig kostenlos registrieren: https://www.fints.org/de/hersteller/produktregistrierung – die Produkt-ID dann unter *Einstellungen* eintragen und unter *Konten & Bank → Bank verbinden* einrichten. Alternativ: Kontoauszug als CSV/CAMT/MT940 importieren.

## Belege & Steuer

Belege landen automatisch im Ordner des **Steuerjahres**; eigene Ordner kannst du anlegen. **„Export fürs Finanzamt“** erzeugt eine ZIP mit allen Belegen, Belegliste (CSV), E-Auto-Ladeprotokoll mit Fotos und Zusammenfassung.

## Datensicherung

*Einstellungen → Backup herunterladen* – oder den Ordner `Finanzzentrale` in deinem Benutzerordner kopieren.

**Automatisch aufs NAS / eigenen Server (WebDAV):** *Einstellungen → NAS / eigener Server → NAS verbinden*. Auf dem NAS muss WebDAV eingeschaltet sein (Synology: Paket „WebDAV Server“, Adresse z. B. `https://192.168.178.20:5006/home`). Belege und eine tägliche Datensicherung (30 Tage) landen dort im Ordner `Finanzzentrale`. Bei selbst ausgestelltem Zertifikat den Haken „Zertifikat nicht prüfen“ setzen.

**Mehrere eigene Geräte abgleichen:** Im selben Kasten „Geräte über das NAS abgleichen“ einschalten – auf jedem Gerät. Das erste Gerät lädt seinen Stand hoch, weitere Geräte übernehmen ihn (ihr bisheriger Stand wird als Kopie in `Finanzzentrale/Konflikte` aufgehoben). Danach landen Änderungen nach wenigen Sekunden auf den anderen Geräten, sobald sie das NAS erreichen. Ändern zwei Geräte fast gleichzeitig etwas, gilt der neuere Stand; der andere wird als Kopie aufgehoben und die App weist darauf hin. Gedacht für **eine Person mit mehreren Geräten** – jede Person nutzt ihren eigenen Ordner/NAS-Zugang.

**Schutz vor Datenverlust:** Bevor die App ihre Datenbank ersetzt (Wiederherstellen, Abgleich mit dem NAS), legt sie automatisch eine Kopie des bisherigen Stands in `Finanzzentrale/Sicherheitskopien` ab (die letzten 10). Beschädigte Sicherungen werden erkannt und nicht übernommen. In der Cloud löscht die App nur in ihrem eigenen Spiegelordner, nie fremde Dateien.

## Für Entwickler

- Ohne Installer starten: `npm install`, dann `npm start` (Browser) oder `npm run app` (Fenster).
- Installer neu bauen: `npm run dist:mac` bzw. `npm run dist:win`.

*Die App ersetzt keine Steuerberatung. Bitte erkannte Werte vor der Abgabe prüfen.*
