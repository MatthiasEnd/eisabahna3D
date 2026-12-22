# Auf de schwäbsche Eisebahne 3D 🐐🚂

Die 3D-Fassung von [Eisabahna](https://github.com/MatthiasEnd/Eisabahna): ’s Böckle rennt am Seil hinter der schwäbischen Eisenbahn her. Alles ist echtes 3D (Three.js/WebGL 2), sieht aber weiterhin aus wie ein handkolorierter Kupferstich.

## Starten

`index.html` im Browser öffnen, das genügt. `dist/game.js` ist fertig gebaut und liegt im Repository, deshalb läuft das Spiel auch ohne Umwege über GitHub Pages.

## Steuerung

| | Spur wechseln | Springen | Ducken |
| :--- | :--- | :--- | :--- |
| **Handy / Tablet** | links/rechts wischen oder tippen | nach oben wischen oder eigene Spur tippen | nach unten wischen |
| **Tastatur** | `←` `→` oder `A` `D` | `↑`, `W` oder `Leertaste` | `↓` oder `S` |

`M` Ton, `P`/`Esc` Pause. Die Grafikstufe lässt sich in den Einstellungen wählen; bei zu niedriger Bildrate senkt das Spiel die Auflösung von selbst.

## Entwickeln

```bash
npm install
npm run dev     # http://localhost:8000, baut bei jedem Laden neu
npm test        # Spiellogik: Stationen, Spurwechsel, Kollision, Fairness
npm run build   # erzeugt dist/game.js, bitte mit einchecken
```

```text
src/config.js         Stationen, Tunnel, Tempo, Sprüche
src/sim.js            Spiellogik ohne Darstellung (Meter und Sekunden)
src/main.js           Ablauf, Menüs, Eingabe, Ton
src/audio.js          Musik und Geräusche (Web Audio, aus dem Original)
src/share.js          Ergebniskarte zum Teilen
src/gfx/view.js       Szene, Kamera, Effekte, Finale
src/gfx/bend.js       Shader: gebogene Welt, Schraffur, Wind
src/gfx/ink.js        Tuschekonturen, Papierkorn, Kolorierung
src/gfx/sdf.js        weiche Formen für Figuren
src/gfx/builder.js    Modelle aus Grundkörpern
src/gfx/*.js          Böckle, Leute, Zug, Bahnhöfe, Landschaft, Himmel …
assets/paint/         gemalte Vorlagen aus dem Original (Himmel, Alb, Dampf)
```

Alle Modelle und Oberflächen entstehen beim Start im Code. Es gibt keine 3D-Dateien zu laden.

## Unterschiede zum Original

- Durlesbach wird erreicht. Danach führt ein Tunnel zurück nach Schtuegert, und Runde 2 beginnt.
- Spurwechsel funktioniert auch im Sprung und beim Ducken.
- Das Teilen-Bild klappt auch, wenn `index.html` direkt geöffnet wird. Der QR-Code zeigt auf die Adresse, unter der das Spiel gerade läuft.
- Neu: fünf Bahnhöfe mit Wahrzeichen, Tunnel, Kurven und eine Tageszeit vom Morgen bis zum Abendrot.

## Lizenz

- **Programmcode:** [MIT](LICENSE)
- **Bilder:** [CC BY-NC 4.0](assets/LICENSE.md), also Weitergabe und Bearbeitung mit Namensnennung, aber nicht kommerziell
- **Fremdbestandteile:** three.js und qrcode-generator (MIT), Schriften Cinzel und EB Garamond (SIL Open Font License), siehe [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md)

Die Melodie ist ein gemeinfreies Volkslied.
