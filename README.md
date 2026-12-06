# Hot Mess Arcade

Extremwetter-Minispiele fürs iPhone im Manga-Look. Albern, ehrlich, mit Botschaft.
Alle Orte und Figuren sind erfunden. Niemand stirbt (Comic-Physik), nur Frisuren werden ruiniert.

## Spiele

| # | Spiel | Status |
|---|-------|--------|
| 01 | Tornado Creator | spielbar |
| 02 | Hitzeturm-Escape | geplant |
| 03 | Tsunami Wave Rider | geplant |
| 04 | Flut im Tal | geplant |
| 05 | Hangrutsch-Escape | geplant |
| 06 | Lawinen-Escape | geplant |
| 07 | Super Extreme Space Jump | geplant |

## Tornado Creator – das Modell

Vereinfacht, aber nach dem echten Rezept:

- **Feuchte** vom Golf (Taupunkt)
- **Labilität** (CAPE = Aufstiegsenergie): warm und feucht unten, kalt oben
- **Windscherung** (Jetstream): bringt die Drehung
- **Auslöser**: die Trockenlinie, an der trockene Westluft auf feuchte Golfluft trifft
- **Tiefe Wolkenbasis** (LCL): nur so erreicht der Wirbel den Boden

Daraus wird der STP berechnet (Significant Tornado Parameter), der auch in echten Vorhersagen verwendet wird.
Je nach STP gibt es Schäfchenwolken, ein Gewitter, eine Superzelle mit Hagel oder einen Tornado der Stärke EF0 bis EF5.

## Zwei Zeichenstile

Umschaltbar auf der Startseite und im Spiel, die Wahl wird gespeichert:

- **Pop-Drama** – Hommage an Hirohiko Araki: knallige Fantasiefarben, dicke Konturen, Kreuzschraffur, schräge Panels, schräge Kamera, schwebende ゴゴゴ-Lautschrift
- **Holzschnitt** – Hommage an Toshio Saeki: flache Pastellflächen, dünne Linien, Washi-Papier, Nebelbänder, Wolkenspiralen, Seigaiha-Wellen, Namensstempel

Alle Figuren (Chuck Barometer, Bewohner, Kühe) sind eigene Entwürfe und werden in `js/manga.js` im Code gezeichnet.
Bei Ereignissen (Superzelle, Bodenkontakt, erste fliegende Kuh, Combo ×5 …) poppt ein Manga-Panel auf, die Welt läuft dann in Zeitlupe.

## Technik

- Reines HTML, CSS und JavaScript, ohne Build-Schritt
- PWA (Progressive Web App): auf dem iPhone in Safari über „Teilen → Zum Home-Bildschirm“ wie eine App nutzbar
- Hosting über GitHub Pages: Settings → Pages → Branch `main`, Ordner `/ (root)`

Testhilfen: `games/tornado/?speed=4` (schneller) und `?autostart=1`.
