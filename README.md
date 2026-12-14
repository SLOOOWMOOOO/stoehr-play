# Stoehr Play

Statische Entertainment-Seite für Tesla-Browser, Handy und Laptop. Lokal mit `python3 -m http.server 8000 --bind 127.0.0.1` starten und http://127.0.0.1:8000 öffnen. GitHub Pages liefert die Dateien aus dem Hauptverzeichnis von `main` aus.

Die PIN-Sperre dient als einfache Bedienhürde. Der Browser prüft den Hash und merkt sich die Freigabe in der Sitzung. Keine Geheimnisse, personenbezogenen Daten oder Klartext-PINs einchecken. Die YouTube-Suche setzt einen für die jeweilige Domain freigegebenen API-Schlüssel voraus.

## Laden

Die Karte nutzt Leaflet 1.9.4 (Lizenz in `lib/leaflet-LICENSE`) und Kartenkacheln von [OpenStreetMap](https://www.openstreetmap.org/copyright). Ort und PLZ werden lokal gesucht. Beim Öffnen der Karte fragt der Browser nach der Standortfreigabe. Der blaue Punkt folgt bei erteilter Freigabe den Positionsmeldungen. Beim Verschieben der Karte endet das automatische Zentrieren, der Pfeil aktiviert es erneut. Beim Sperren, beim Tabwechsel und im Hintergrund endet die Standortabfrage. Die App speichert den Live-Standort nicht. Der Kartendienst erhält Anfragen für den sichtbaren Ausschnitt.

Orange steht für weniger als 50 kW, Blau für 50 bis einschließlich 150 kW und Lila für mehr als 150 kW. Die Zahl und die Farbanteile beziehen sich auf die gefilterten Ladepunkte im jeweiligen Kartensymbol. Goldene Sterne markieren gespeicherte Ziele. Favoriten werden anhand der Zielkoordinaten im lokalen Browserspeicher abgelegt. Die Favoritenansicht listet alle gespeicherten Treffer unabhängig vom Kartenausschnitt auf.

Die normale Liste zeigt bis zu 30 Standorte nach Entfernung zur Kartenmitte. Die Leistungsgrenze gilt pro Ladepunkt und berücksichtigt dessen stärksten Stecker. Der Wert sagt nichts über die aktuelle Verfügbarkeit oder die gleichzeitig erreichbare Leistung aus. „Route in Google Maps“ öffnet eine Route zu den Zielkoordinaten. „Ziel teilen“ öffnet auf unterstützten Geräten die Systemauswahl für einen Kartenlink. Eine direkte Verbindung zur Tesla-Navigation besteht nicht.

### Register aktualisieren

Quelle ist [Bundesnetzagentur.de](https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/E-Mobilitaet/Ladesaeulenkarte/start.html), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Stand 08.12.2026 mit 216.599 Ladepunkten. Das Register kann unvollständig sein.

1. CSV außerhalb des Repos speichern.
2. Im Projektordner `python3 scripts/register.py /pfad/zur/datei.csv` ausführen.
3. Ausgabe, Datum, Anzahl und Stichproben auf der Karte prüfen. Nur die erzeugte `stations.json` übernehmen.

Der Import berücksichtigt den Status „In Betrieb“, verwirft Koordinaten außerhalb eines groben Deutschland-Rechtecks und gruppiert nach Position, PLZ, Ort und ausgewählten Betreibern. Alle anderen Betreiber erscheinen als „Weitere“. Im aktuellen Export entfällt eine Zeile wegen unplausibler Koordinaten. Die Aktualisierung erfolgt manuell.

## Spiele

**Sunset Sprint** hat sechs Zeitrennen. Auf dem Spielfeld den Finger nach links oder rechts bewegen oder die Pfeiltasten verwenden. Die Fahrzeuge beschleunigen automatisch. Türkise Felder und knappes Überholen aktivieren den Turbo. Nach einer neuen Bestzeit fährt im Solomodus ein durchscheinendes Fahrzeug die gespeicherte Linie nach. Die Anzeige vergleicht die Zeit alle zehn Meter. Kontakt mit dem Verkehr kostet Tempo und eine Sekunde. Coral und Glacier sind sofort wählbar. Fünf Rennsterne schalten Volt frei.

**Lagoon Golf** bietet 112 Bahnen in fünf Kapiteln. Über „Alle Kapitel“ gelangst du zur Übersicht. Jede abgeschlossene Bahn öffnet die nächste. Nach der letzten Bahn eines Kapitels wird das nächste freigeschaltet. Die ersten zwölf Bahnen behalten ihre bisherigen Spielstände.

| Kapitel | Schwierigkeit | Bahnen | Besonderheiten |
| --- | --- | ---: | --- |
| Lagoon | Easy | 12 | Banden, Wasser und Portale |
| Desert | Medium-Easy | 25 | Sand, Dreharme und bewegliche Plattformen |
| Winter | Medium | 25 | Weniger Rollwiderstand und glatte Eisflächen |
| Jungle | Medium-Hard | 25 | Kristalle, Puffer und enge Durchgänge |
| Space | Hard | 25 | Gravitationsfelder, bewegte Ziele und kombinierte Hindernisse |

An einer beliebigen Stelle in Schlagrichtung ziehen und loslassen. Die Länge bestimmt die Stärke. Die Punkte zeigen die berechnete Bahn, der Ring den erwarteten Endpunkt. Gelb bedeutet Treffer und Rot Wasser. Zum Abbrechen vor dem Loslassen zum Ausgangspunkt zurückziehen. Sand bremst, Wasser setzt den Ball zurück und lila Portale verbinden getrennte Abschnitte. Wer Par erreicht oder unterbietet, erhält drei Sterne. Plattformen tragen den Ball über Wasser oder durch den Weltraum. Wenn ein Schloss am Loch erscheint, müssen zuerst alle goldenen Kristalle der Bahn eingesammelt werden.

Mit `node tests/games.cjs` lassen sich die Referenzschläge für alle 112 Bahnen und die sechs Rennen ohne Browser überprüfen. Für die neuen Bahnen enthält `tests/golf-paths.json` je Schlag die Wartezeit in Simulationsschritten (1/120 Sekunde) und die beiden Komponenten der Ziehbewegung.

Im Modus **Duell zu zweit** spielt ihr nacheinander dieselbe Bahn oder Strecke am selben Gerät. Die niedrigere Schlagzahl oder die schnellere Zeit gewinnt.

Beide Spiele laufen mit Canvas und Vanilla JavaScript. Der nächste Abschnitt wird nach einem erfolgreichen Abschluss freigeschaltet. Bestwerte, virtuelle Fahrlinie der besten Runde, Sterne und Fahrzeugwahl werden im jeweiligen Browser gespeichert. Beim Wechsel in den Hintergrund pausiert das Spiel. „‹ Spiele“ verlässt die laufende Runde. Escape pausiert und schließt bei erneutem Drücken die Spielansicht.

**Memory** bietet 100 Level mit bis zu 32 Karten in fünf Welten. Korallenriff, Dünenreich, Frostwald, Blätterdach und Sternenmeer enthalten je 20 Level. Der Abschluss einer Welt schaltet die nächste frei. Die Sterne bewerten die Zahl der Züge.

- Beim Start sind die Motive kurz sichtbar. Decke anschließend gleiche Paare oder Dreiergruppen auf. Bei einem Suchauftrag zählt nur das unten angezeigte Motiv.
- Manche Level begrenzen die Zeit oder die Züge. Bei Wanderkarten und im Finale tauschen die beiden zuletzt falsch aufgedeckten Karten nach jedem zweiten Fehler ihre Plätze.
- Jede Welt beginnt mit acht Motiven. Weitere Bilder werden nach Level 1, 3, 5, 7, 9, 12, 15 und 18 freigeschaltet. Im Album kannst du alle 80 Motive sammeln und deine freigeschalteten Bilder einzeln ansehen.
- Beim Duell erhalten beide dieselben Motive in unterschiedlicher Anordnung. Wer die Aufgabe mit weniger Zügen löst, gewinnt. Fortschritt und Bestwerte bleiben im lokalen Browserspeicher.

Die Tests für Memory laufen mit `node tests/memory.cjs`.

## Fahrzeugtest für Live-TV

Video und Spiele nur im Stand nutzen. Die Seite erhält kein verlässliches Fahrsignal. Bei einer unerwarteten Videopause in der sichtbaren Ansicht versucht sie nach 400 ms auf ein Audioelement zu wechseln. Die Medienfreigabe bleibt beim Browser. YouTube-Sender unterstützen diesen Wechsel nicht.

1. Im Stand einen HLS-Sender wie Das Erste auswählen. Ton und Bild prüfen. Manuell pausieren und prüfen, dass der Sender pausiert bleibt.
2. Im Stand weiter abspielen und „Nur Ton“ aktivieren. Bei der nächsten Fahrt nur den Ton beobachten lassen. Erst nach dem Parken wieder bedienen.
3. Für einen getrennten Versuch im Stand mit Bild starten. Ein Beifahrer kann beobachten, ob beim Losfahren das Bild stoppt und Ton hörbar bleibt. Während der Fahrt kein Video starten oder wieder einschalten.
4. Im Stand Fahrzeugsoftware, Sender, Modus, Tonunterbrechung und Hinweise des Browsers festhalten. Keine Fahrzeug- oder Kontokennungen erfassen.
