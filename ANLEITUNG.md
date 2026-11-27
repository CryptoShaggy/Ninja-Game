# Shuriken Ninja 🥷

Ein Wurfspiel im Stil von Angry Birds: Du bist der blaue Ninja und wirfst Shurikans auf die bösen Ninjas, die sich in Hütten, Türmen und Burgen verstecken.

## Starten

Doppelklick auf **`index.html`**. Das Spiel öffnet sich im Browser (Safari, Chrome, Firefox oder Edge).
Es braucht kein Internet und muss nicht installiert werden.

Tipp: Mit der Taste **F** wird das Spiel im Vollbild angezeigt.

## Steuerung

| Taste | Was passiert |
|---|---|
| ↑ / ↓ | Zielen (zusammen mit **Shift** ganz genau) |
| ← / → | Wurfkraft einstellen |
| **Leertaste** | Werfen – und während der Shurikan fliegt: Spezialkraft auslösen |
| 1, 2, 3, 4 | Shurikan auswählen |
| R | Level neu starten (Zielwinkel und Kraft bleiben gleich) |
| P oder Esc | Pause |
| M | Ton an / aus |
| F | Vollbild an / aus |
| Enter | In den Menüs bestätigen |

Die gepunktete Linie zeigt, wohin der Shurikan am Anfang fliegt.

## Die Shurikans

1. **Shurikan** – der Klassiker. Zerbricht Bambus und Eis.
2. **Feuer** – explodiert beim Aufprall und zerstört sogar Stein. Mit der Leertaste kannst du ihn schon in der Luft zünden.
3. **Dreifach** – drücke im Flug die Leertaste, dann teilt er sich in drei.
4. **Blitz** – drücke im Flug die Leertaste, dann schießt er geradeaus durch alles hindurch.

## Tipps

- Triff die Stützen unten – dann bricht alles darüber zusammen.
- Rote Fässer explodieren, wenn sie getroffen werden.
- Ninjas mit Helm brauchen zwei Treffer.
- Übrig gebliebene Shurikans geben 1000 Bonuspunkte.

## Die Level

- **Bambuswald** (Level 1–3): zielen lernen
- **Eisberge** (Level 4–6): Feuer- und Dreifach-Shurikan, Knallfässer
- **Vulkanburg** (Level 7–9): Blitz-Shurikan, Helm-Ninjas und Ninjas, die hin und her laufen
- **Schattenturm** (Level 10): Kampf gegen den Schattenmeister! Er springt herum und ruft Helfer. Hier gibt es immer Nachschub.

Das nächste Level wird freigeschaltet, sobald du eins geschafft hast. Der Fortschritt wird nicht gespeichert:
Nach dem Neuladen geht es wieder bei Level 1 los.

## Für Eltern: eigene Level bauen

Die Level stehen in `js/levels.js` und lassen sich leicht ändern oder ergänzen. Oben in der Datei steht erklärt,
wie Blöcke (`B`), Hütten (`hut`) und Gegner (`E`) gesetzt werden.
