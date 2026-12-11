# Frotz Jump 🏝️

Ein kleines Pixel-Jump'n'Run im Stil der klassischen 8-Bit-Plattformer, gemacht fürs Handy im Hochformat.
Frotz (rote Haare mit Pferdeschwanz, Bart, Sonnenbrille, gelbes Shirt, Jeansshorts, barfuß) springt durch Cala Ratjada auf Mallorca.

## Spielen

Einfach `index.html` im Browser öffnen. Es braucht keinen Build-Schritt und keine Abhängigkeiten.

Für das Handy am besten über **GitHub Pages** bereitstellen:
*Settings → Pages → Source: „Deploy from a branch“ → Branch `main` / `(root)`*.
Danach läuft das Spiel unter `https://lichtbaendiger.github.io/frotzjump/`. Über „Zum Home-Bildschirm hinzufügen“ startet es wie eine App im Vollbild und funktioniert dann auch offline.

## Steuerung

| Handy | Tastatur | Aktion |
|---|---|---|
| ◀ ▶ | Pfeiltasten / A D | Laufen |
| A | Leertaste / ↑ / W | Springen (länger halten = höher) |
| II | P / Esc | Pause |
| ♫ | M | Ton an/aus |

## Welten

1. **1-1 Cala Agulla** – Strand mit Pinien, Krabben, Möwen und einer schwimmenden Plattform
2. **1-2 Coves de Artá** – Tropfsteinhöhle mit Lift und engen Gängen
3. **1-3 Faro de Capdepera** – Klippen im Sonnenuntergang am Leuchtturm

Gegner: Krabben und Möwen kann man plattspringen. Seeigeln und Quallen weicht man besser aus.
Fragezeichen-Blöcke enthalten Münzen oder eine **Ensaimada** (gibt ein Herz zurück, max. 3).
100 Münzen = Extraleben. Am Ende jedes Levels wartet die Fahne und die Strandbar.

## Aufbau

```
index.html            Seite, Layout und Touch-Steuerung
js/font.js            3x5-Pixelschrift
js/sprites.js         Pixel-Grafiken, Kacheln, Hintergründe
js/audio.js           Chiptune-Soundeffekte und Musik (WebAudio)
js/levels.js          Leveldaten (Baukasten)
js/game.js            Spiellogik, Physik und Darstellung
sw.js                 Offline-Cache
manifest.webmanifest  App-Manifest für „Zum Home-Bildschirm“
```

Alle Grafiken und Melodien sind selbst gemacht und im Code erzeugt.
