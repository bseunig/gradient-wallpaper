# Nachglühen – Gradient-Wallpaper-Generator

Leuchtende Gradient-Wallpaper direkt im Browser erzeugen. Kein Login, kein Verlauf,
keine Uploads, keine externen Dienste – das Bild wird per WebGL2-Shader lokal berechnet.

## Funktionen

- **Drei Stile:** Leuchtform (Rechteck, Bogen, Ellipse, Ring mit Glow), Mesh-Gradient, Wellen/Seide
- **Farben:** Verlaufseditor mit bis zu 8 Stopps (Interpolation in OKLab), Paletten, Zufallspaletten, Hintergrundfarbe
- **Effekte:** Filmkorn (mono/farbig, Größe), Vignette, Riffelglas, Helligkeit, Kontrast, Sättigung, Farbton
- **Export:** PNG, JPG, WebP (nicht in Safari) in Presets für Desktop, Mac, iPhone, Android, iPad, Poster – oder eigene Größe; ½×/1×/2×
- **Große Auflösungen** werden in Kacheln à 2048 px gerendert (8K und mehr möglich, nahtlos)
- **Teilbarer Link:** Alle Einstellungen stehen im URL-Hash (`#…`), nichts wird gespeichert
- Taste **R** = Zufall, Doppelklick auf einen Regler = Standardwert

## Lokal starten

ES-Module funktionieren nicht über `file://`, daher einen beliebigen statischen Webserver nutzen:

```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

## Veröffentlichen (GitHub Pages)

Der Workflow `.github/workflows/pages.yml` deployt bei jedem Push auf `master`/`main`.
Einmalig in den Repository-Einstellungen aktivieren: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Alternativ läuft die Seite auf jedem Webserver (z. B. nginx), es genügt, die Dateien
`index.html`, `css/`, `js/` und `assets/` auszuliefern.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `js/shader.js` | Fragment-Shader: Formen (SDF), Mesh, Wellen, Effekte, Korn, Dithering |
| `js/renderer.js` | WebGL2-Setup, Uniforms, kachelweiser Export |
| `js/presets.js` | Standardwerte, Looks, Paletten, Auflösungen, Regler-Schema |
| `js/color.js` | sRGB/OKLab-Umrechnung, Zufallspaletten |
| `js/main.js` | Oberfläche, Verlaufseditor, Export |

## Lizenzen

Schriften (lokal eingebunden, SIL Open Font License 1.1): Instrument Serif, Geist, Geist Mono –
siehe `assets/fonts/LICENSE-*.txt`.
