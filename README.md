# Auf de schwäbsche Eisebahne 3D 🐐🚂

Die 3D-Fassung von [Eisabahna](https://github.com/MatthiasEnd/Eisabahna): ’s Böckle rennt am Seil hinter der schwäbischen Eisenbahn her. Alles ist echtes 3D (Three.js/WebGL 2), sieht aber weiterhin aus wie ein handkolorierter Kupferstich.

## Starten

`index.html` im Browser öffnen, das genügt. `dist/game.js` ist fertig gebaut und liegt im Repository, deshalb läuft das Spiel auch ohne Umwege über GitHub Pages.

## Steuerung

| | Spur wechseln | Springen | Ducken |
| :--- | :--- | :--- | :--- |
| **Handy / Tablet** | links/rechts wischen oder tippen | nach oben wischen oder eigene Spur tippen | nach unten wischen |
| **Tastatur** | `←` `→` oder `A` `D` | `↑`, `W` oder `Leertaste` | `↓` oder `S` |

`M` Ton, `P`/`Esc` Pause. Die Grafikstufe lässt sich in den Einstellungen wählen; bei zu niedriger Bildrate spart das Spiel stufenweise an Auflösung, Fell, Gräsern und Schatten und merkt sich die Stufe eine Woche.

In der Mitte wirft das Bäurle ab und zu ein großes Fass vom Wagen. Es bleibt hochkant stehen und ist zu hoch zum Springen, da hilft nur Ausweichen. Die meisten Brezeln liegen außen, und mit jeder Runde wird es schneller und enger.

Wem schnell schwindlig wird: In den Einstellungen gibt es „Ruhige Kamera“. Dann fallen die Kurven sanfter aus, die Kamera zieht beim Spurwechsel kaum mit, und die große Kurve am Bodensee entfällt. Verlangt das Betriebssystem weniger Bewegung, ist sie von Anfang an eingeschaltet.

## Die Strecke

Eine Runde ist 4,8 km lang, vom Morgen in Schtuegert bis zum Abend am Bodensee:

1. **Schtuegert:** Hauptbahnhof mit drehendem Stern, Großbaustelle Stuttgart 21
2. **Schwäbische Alb:** Tunnel, Felskante, Windräder, Schafe, vor Ulm zieht Nebel auf
3. **Ulm:** Stellwerk, Bahnhof mit Glashalle, Münster und Altstadt
4. **Biberach** mit Kirche, danach das **Jordanbad** mit Saunagästen
5. **Durlesbach** und das Kloster Reute
6. **Meckebeure**, dahinter Alpen, Friedrichshafen und Schiffe; die große Kurve am See führt zurück nach Schtuegert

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
src/gfx/land.js       Landschaft der Runde: Höhen, Bauplätze, Gleise, Bewuchs
src/gfx/places.js     baut die Orte nach und nach auf und blendet sie ein
src/gfx/places/       Schtuegert, Ulm, Biberach, Jordanbad, Durlesbach …
src/gfx/painted.js    gemalte Fassaden auf echten 3D-Körpern
src/gfx/mist.js       Nebel vor Ulm
src/gfx/*.js          Böckle, Leute, Zug, Himmel, Bäume …
assets/paint/         gemalte Vorlagen aus dem Original (Himmel, Dampf)
assets/places/        gemalte Fassaden, Alb und Bodensee aus dem Original
```

Alle Modelle entstehen im Code, es gibt keine 3D-Dateien zu laden. Die Bahnhöfe tragen die gemalten Fassaden des 2D-Spiels.

## Unterschiede zum Original

- Spurwechsel funktioniert auch im Sprung und beim Ducken.
- Das Teilen-Bild klappt auch, wenn `index.html` direkt geöffnet wird. Der QR-Code zeigt auf die Adresse, unter der das Spiel gerade läuft.
- Zwei Tunnel, kreisende Raben am Himmel und ein Finale, bei dem die Kamera zum Wagen fährt.

## Lizenz

- **Programmcode:** [MIT](LICENSE)
- **Bilder:** [CC BY-NC 4.0](assets/LICENSE.md), also Weitergabe und Bearbeitung mit Namensnennung, aber nicht kommerziell
- **Fremdbestandteile:** three.js und qrcode-generator (MIT), Schriften Cinzel und EB Garamond (SIL Open Font License), siehe [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md)

Die Melodie ist ein gemeinfreies Volkslied.
