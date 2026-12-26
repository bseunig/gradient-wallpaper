# Nachglühen – Gradient-Wallpaper-Generator

Nachglühen erzeugt leuchtende Gradient-Wallpaper direkt im Browser und exportiert sie in
passender Auflösung für Desktop, Smartphone und Tablet. Das Bild berechnet ein
WebGL2-Shader auf deinem Gerät: kein Login, keine Uploads, kein Tracking im Code.

**Ausprobieren:** <https://wallpaper.seunig.dev/>

> **Vollständig mit Claude entwickelt.** Code und Dokumentation dieses Projekts hat Claude,
> das KI-Modell von Anthropic, geschrieben. Ein Mensch hat die Seite ausprobiert, den Code
> aber nicht geprüft. Mehr dazu unter [Entwicklung mit Claude](#entwicklung-mit-claude).

![Oberfläche von Nachglühen: Vorschau eines leuchtenden Farbverlaufs, daneben Looks, Stile und Farben, darunter der Export](docs/screenshots/oberflaeche.jpg)

## Funktionen

- **Drei Stile:** Leuchtform (Rechteck, Bogen, Ellipse, Ring), Mesh-Gradient und Wellen
- **Acht fertige Looks** als Ausgangspunkt
- **Farben:** Verlaufseditor mit 2 bis 8 Farbstopps (Interpolation in OKLab), zehn Paletten, Zufallspaletten, Hintergrundfarbe
- **Effekte:** Filmkorn (einfarbig oder farbig), Vignette, Riffelglas, Helligkeit, Kontrast, Sättigung, Farbton
- **Export:** PNG, JPG und WebP, mit Größen für Desktop, Mac, iPhone, Android, iPad und Poster oder in eigener Größe, jeweils in ½×, 1× oder 2×
- **Große Auflösungen:** Der Export rendert in Kacheln von höchstens 2048 × 2048 Pixeln, auch 8K
- **Teilbarer Link:** Alle Bildeinstellungen stehen im Teil der Adresse hinter `#`

## Voraussetzungen

- Ein aktueller Browser mit WebGL2. Ohne WebGL2 zeigt die Seite nur einen Hinweis.
- Für den lokalen Betrieb ein beliebiger statischer Webserver, zum Beispiel der von Python 3.

Das Projekt nutzt keine Bibliotheken und braucht keinen Build-Schritt.

## Installation

1. Repository herunterladen und in den Ordner wechseln:

   ```bash
   git clone https://github.com/bseunig/gradient-wallpaper.git
   cd gradient-wallpaper
   ```

2. Webserver starten. Er liefert den aktuellen Ordner auf Port 8000 aus, erreichbar nur vom eigenen Rechner:

   ```bash
   python3 -m http.server 8000 --bind 127.0.0.1
   ```

   Unter Windows heißt der Befehl meist `py` statt `python3`.

3. <http://localhost:8000> im Browser öffnen. `Strg` + `C` im Terminal beendet den Server.

Ein Doppelklick auf `index.html` genügt nicht, weil Browser ES-Module nicht über `file://` laden.

### Auf einem eigenen Server

Es genügt, `index.html`, `css/`, `js/` und `assets/` auszuliefern. Lege `LICENSE` und
`THIRD-PARTY-NOTICES.md` dazu, damit die Lizenzhinweise erhalten bleiben. Passe in `index.html`
die Adressen in `og:url` und `og:image` an, sonst zeigen geteilte Links auf die Originalseite.

### Mit GitHub Pages

Der Workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) veröffentlicht die Seite
bei jedem Push auf `master` oder `main`. Dafür muss in den Repository-Einstellungen einmalig
**Settings → Pages → Build and deployment → Source: GitHub Actions** gewählt sein.

## Nutzung

1. Einen Look anklicken oder mit **Zufall** (Taste `R`) einen neuen erzeugen.
2. Stil, Farben, Form und Effekte im Bedienfeld anpassen. Ein Klick in den Verlaufsbalken fügt einen Farbstopp hinzu, ein Doppelklick auf einen Regler setzt ihn auf den Standardwert zurück.
3. Unter der Vorschau Zielformat, Skalierung und Dateityp wählen und **Herunterladen** anklicken. Auf Touch-Geräten öffnet sich stattdessen das Teilen-Menü, wenn der Browser das unterstützt.
4. **Link kopieren** legt die Adresse mit allen Bildeinstellungen in die Zwischenablage.

### Welche Daten gespeichert werden

- Die Bildeinstellungen stehen nur in der Adresse hinter `#`. Diesen Teil überträgt der Browser beim Aufruf nicht an den Server.
- Zielformat, Skalierung, Dateityp und Qualität merkt sich der Browser lokal im `localStorage` (Schlüssel `nachgluehen-format`).
- Cookies setzt der Code nicht, und er lädt nichts von fremden Servern nach. Welche Zugriffe der Hoster der Seite protokolliert, hängt vom Hoster ab.

## Bekannte Einschränkungen

- Der Export ist auf 140 Megapixel begrenzt, eigene Größen auf 64 bis 16384 Pixel je Seite. Browser können schon bei kleineren Bildern scheitern. Ab etwa 17 Megapixeln weist die Seite auf mögliche Probleme mit Safari auf iPhone und iPad hin.
- WebP gibt es nur, wenn der Browser es erzeugen kann. Andernfalls ist die Schaltfläche deaktiviert, das betrifft vor allem Safari.
- PNG-Dateien werden mit Filmkorn sehr groß. JPG ist dann deutlich kleiner.
- Die Geräteauflösungen sind fest hinterlegt (Stand 2025). Neuere Geräte lassen sich über „Dieses Gerät“ oder „Eigene“ abdecken.
- Die Oberfläche gibt es nur auf Deutsch.
- Automatisierte Tests liegen dem Repository nicht bei.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `js/shader.js` | Fragment-Shader: Formen, Mesh, Wellen, Effekte, Korn, Dithering |
| `js/renderer.js` | WebGL2-Setup, Uniforms, kachelweiser Export |
| `js/presets.js` | Standardwerte, Looks, Paletten, Auflösungen, Regler |
| `js/color.js` | sRGB/OKLab-Umrechnung, Zufallspaletten |
| `js/main.js` | Oberfläche, Verlaufseditor, Export |

## Entwicklung mit Claude

Claude hat den Code und diese Dokumentation vollständig geschrieben. Ein Mensch hat die fertige
Seite im Browser ausprobiert. Eine Prüfung des Codes durch Menschen hat nicht stattgefunden.
Nicht von Claude stammen die Schriften und die in
[`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md) genannten Funktionen.

## Lizenz

Der Code steht unter der [MIT-Lizenz](LICENSE). Davon ausgenommen sind die Bestandteile in
[`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md), darunter die Schriften Instrument Serif,
Geist und Geist Mono unter der SIL Open Font License 1.1.

Genannte Produkt- und Markennamen gehören ihren Inhabern und dienen nur zur Beschreibung der
Bildformate. Das Projekt steht in keiner Verbindung zu ihnen.
