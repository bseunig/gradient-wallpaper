// Farbumrechnungen (sRGB ⇄ linear ⇄ OKLab/OKLCh) und Zufallspaletten.
// OKLab nach Björn Ottosson: https://bottosson.github.io/posts/oklab/

export function hexToRgb(hex) {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function rgbToHex([r, g, b]) {
  const to = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

export const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const linearToSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function linearToOklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklabToLinear([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export const hexToLinear = (hex) => hexToRgb(hex).map(srgbToLinear);
export const hexToOklab = (hex) => linearToOklab(hexToLinear(hex));
export const oklabToHex = (lab) => rgbToHex(oklabToLinear(lab).map((c) => linearToSrgb(Math.max(0, c))));

const inGamut = (rgb) => rgb.every((c) => c >= -0.0001 && c <= 1.0001);

// OKLCh → Hex; reduziert die Chroma, bis die Farbe im sRGB-Farbraum liegt.
export function oklchToHex(L, C, hDeg) {
  const h = (hDeg * Math.PI) / 180;
  let c = C;
  for (let i = 0; i < 40; i++) {
    const rgb = oklabToLinear([L, c * Math.cos(h), c * Math.sin(h)]);
    if (inGamut(rgb)) return rgbToHex(rgb.map((v) => linearToSrgb(Math.max(0, v))));
    c *= 0.92;
  }
  return rgbToHex(oklabToLinear([L, 0, 0]).map((v) => linearToSrgb(Math.max(0, v))));
}

// Interpoliert sortierte Farbstopps in OKLab – identisch zur Logik im Shader.
export function sampleStops(stops, t) {
  const labs = stops.map((s) => hexToOklab(s.c));
  let c = labs[0];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1].p;
    const b = stops[i].p;
    const k = Math.min(1, Math.max(0, (t - a) / Math.max(b - a, 1e-4)));
    c = c.map((v, j) => v + (labs[i][j] - v) * k);
  }
  return c;
}

// Deterministischer Zufallsgenerator (mulberry32), damit ein Seed reproduzierbar ist.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Erzeugt eine harmonische Palette in OKLCh: Farbton wandert gleichmäßig,
// Helligkeit steigt von dunkel nach hell – das wirkt wie Licht, nicht wie Konfetti.
export function randomPalette(rand, { darkStart = true } = {}) {
  const count = 4 + Math.floor(rand() * 3);
  const hue0 = rand() * 360;
  const span = (60 + rand() * 160) * (rand() < 0.5 ? -1 : 1);
  const chroma = 0.12 + rand() * 0.1;
  const stops = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const L = darkStart ? 0.28 + t * 0.52 + (rand() - 0.5) * 0.08 : 0.55 + rand() * 0.3;
    const h = hue0 + span * t + (rand() - 0.5) * 20;
    stops.push({ c: oklchToHex(Math.min(0.92, L), chroma * (0.8 + rand() * 0.4), h), p: +t.toFixed(3) });
  }
  return stops;
}
