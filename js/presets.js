// Standardwerte, Looks, Paletten, Formate und das Schema der Regler.

export const DEFAULTS = {
  mode: 'glow',
  seed: 4127,
  stops: [
    { c: '#2b2fd8', p: 0 },
    { c: '#2f62e3', p: 0.3 },
    { c: '#7fa9e8', p: 0.5 },
    { c: '#c4a0c9', p: 0.62 },
    { c: '#f3a046', p: 0.76 },
    { c: '#ff82d8', p: 0.9 },
    { c: '#ff5c86', p: 1 },
  ],
  bg: '#000000',

  shape: 'rect',
  sizeX: 0.72,
  sizeY: 0.8,
  keepRatio: false,
  posX: 0,
  posY: 0,
  radius: 0.22,
  rotation: 0,
  soft: 0.07,
  gradAngle: 0,
  glowRadius: 0.06,
  glowStrength: 0.5,
  rimWidth: 0.12,
  rimColor: '#ff2e6e',
  rimMix: 0.35,
  rimSat: 0.3,
  rimGlow: 0.35,
  depth: 0.95,
  depthSize: 0.75,
  depthBias: 0.75,

  points: 5,
  meshSharp: 1.6,
  warp: 0.35,
  warpScale: 1.1,

  waveAmp: 0.45,
  waveFreq: 1.1,
  waveAngle: -14,
  waveSpread: 0.75,
  waveSheen: 0.55,
  waveFade: 0.25,

  grain: 0.045,
  grainSize: 1,
  grainColor: false,
  vignette: 0,
  flutes: 0,
  fluteStrength: 0.5,
  brightness: 1,
  contrast: 1,
  saturation: 1,
  hue: 0,
};

const P = (...cs) => cs.map((c, i) => ({ c, p: +(i / (cs.length - 1)).toFixed(3) }));

export const PALETTES = [
  { name: 'Nachglühen', stops: DEFAULTS.stops },
  { name: 'Abendrot', stops: P('#2a0b3d', '#7a1f5c', '#e0405a', '#ff8a3d', '#ffd58a') },
  { name: 'Polarlicht', stops: P('#04152b', '#0f6b6b', '#2ee6a6', '#7cf3ff', '#a46bff') },
  { name: 'Lagune', stops: P('#062a4a', '#0b6fb8', '#36c3e6', '#9ff0e0', '#fff4d6') },
  { name: 'Pfirsich', stops: P('#ffb38a', '#ff8fa3', '#f6c6ea', '#c9b6ff', '#ffe3c2') },
  { name: 'Neon', stops: P('#1b00ff', '#a100ff', '#ff00c8', '#ff4d4d', '#ffe600') },
  { name: 'Waldnebel', stops: P('#0c1f17', '#1e4d3a', '#5f8f6e', '#b8cfa8', '#efe9d6') },
  { name: 'Kirschblüte', stops: P('#3b1030', '#a33a6b', '#f28fb0', '#ffd1dc', '#fff5f7') },
  { name: 'Mitternacht', stops: P('#05060f', '#141a4a', '#3a2f8f', '#6c4bd1', '#b59cff') },
  { name: 'Monochrom', stops: P('#0d0d0f', '#3a3a40', '#8a8a92', '#d9d9de', '#ffffff') },
];

// Komplette Looks – überschreiben nur die angegebenen Werte.
export const LOOKS = [
  { name: 'Nachglühen', state: {} },
  {
    name: 'Portal',
    state: {
      shape: 'arch', sizeX: 0.56, sizeY: 0.82, posY: 0.04, radius: 0.04, soft: 0.05, glowRadius: 0.1, glowStrength: 0.55,
      stops: P('#1a0633', '#5b1fa8', '#d1458f', '#ff7a45', '#ffd27a'), rimColor: '#ff3b2f', rimMix: 0.5, rimSat: 0.4, depth: 0.7, depthBias: 0.9, grain: 0.12,
    },
  },
  {
    name: 'Halo',
    state: {
      shape: 'ring', keepRatio: true, sizeX: 0.62, sizeY: 0.62, radius: 0.1, soft: 0.06, glowRadius: 0.22, glowStrength: 0.7,
      gradAngle: 135, stops: P('#00e0ff', '#4f6bff', '#c03dff', '#ff3d8b'), rimColor: '#7a5cff', rimMix: 0.3, rimSat: 0.3, rimGlow: 0.6, depth: 0, grain: 0.08,
    },
  },
  {
    name: 'Polarlicht',
    state: {
      mode: 'waves', stops: PALETTES[2].stops, bg: '#01030a', waveAmp: 0.6, waveFreq: 1.0, waveAngle: -18, waveSpread: 0.6, waveSheen: 0.65,
      waveFade: 0.3, grain: 0.09, vignette: 0.3, seed: 913,
    },
  },
  {
    name: 'Seide',
    state: {
      mode: 'waves', stops: P('#1a0207', '#5e0b1e', '#b3243a', '#f0703f', '#ffc49b'), waveAmp: 0.9, waveFreq: 0.8, waveAngle: 28,
      waveSpread: 1.1, waveSheen: 0.9, waveFade: 0, grain: 0.06, vignette: 0.25, seed: 77,
    },
  },
  {
    name: 'Pfirsich',
    state: { mode: 'mesh', stops: PALETTES[4].stops, points: 6, meshSharp: 1.4, warp: 0.45, warpScale: 0.9, grain: 0.07, seed: 2210 },
  },
  {
    name: 'Riffelglas',
    state: {
      mode: 'mesh', stops: P('#0a0a2e', '#2337ff', '#ff4fd8', '#ff9a3c', '#ffe9b0'), points: 5, meshSharp: 2.2, warp: 0.3,
      flutes: 22, fluteStrength: 0.6, grain: 0.08, seed: 5501,
    },
  },
  {
    name: 'Tiefsee',
    state: {
      mode: 'mesh', stops: P('#000814', '#001d3d', '#003566', '#0a84c6', '#5ee7ff'), points: 7, meshSharp: 2.6, warp: 0.6,
      warpScale: 1.6, vignette: 0.45, grain: 0.12, grainSize: 1.6, seed: 31,
    },
  },
];

// Auflösungen. Apple-Angaben: physische Pixel laut technischen Daten (Stand 2025).
export const FORMATS = {
  desktop: [
    { name: 'Full HD', w: 1920, h: 1080 },
    { name: 'WQHD', w: 2560, h: 1440 },
    { name: '4K UHD', w: 3840, h: 2160 },
    { name: '5K (iMac, Studio Display)', w: 5120, h: 2880 },
    { name: '6K (Pro Display XDR)', w: 6016, h: 3384 },
    { name: '8K UHD', w: 7680, h: 4320 },
    { name: 'WQXGA 16:10', w: 2560, h: 1600 },
    { name: 'UWQHD 21:9', w: 3440, h: 1440 },
    { name: 'DQHD 32:9', w: 5120, h: 1440 },
    { name: 'MacBook Air 13″', w: 2560, h: 1664 },
    { name: 'MacBook Air 15″', w: 2880, h: 1864 },
    { name: 'MacBook Pro 14″', w: 3024, h: 1964 },
    { name: 'MacBook Pro 16″', w: 3456, h: 2234 },
  ],
  mobile: [
    { name: 'iPhone 17 Pro Max / 16 Pro Max', w: 1320, h: 2868 },
    { name: 'iPhone 17 / 17 Pro / 16 Pro', w: 1206, h: 2622 },
    { name: 'iPhone Air', w: 1260, h: 2736 },
    { name: 'iPhone 16 Plus / 15 Pro Max', w: 1290, h: 2796 },
    { name: 'iPhone 16 / 15 / 15 Pro', w: 1179, h: 2556 },
    { name: 'Galaxy S24 Ultra / S25 Ultra', w: 1440, h: 3120 },
    { name: 'Pixel 9 Pro', w: 1280, h: 2856 },
    { name: 'Android FHD+ (20:9)', w: 1080, h: 2400 },
    { name: 'Android QHD+ (20:9)', w: 1440, h: 3200 },
  ],
  tablet: [
    { name: 'iPad Pro 13″ (M4/M5)', w: 2064, h: 2752 },
    { name: 'iPad Pro 11″ (M4/M5)', w: 1668, h: 2420 },
    { name: 'iPad Air 13″', w: 2048, h: 2732 },
    { name: 'iPad Air 11″ / iPad', w: 1640, h: 2360 },
    { name: 'iPad mini', w: 1488, h: 2266 },
  ],
  other: [
    { name: 'Hochformat 3:4', w: 2160, h: 2880 },
    { name: 'Quadrat', w: 2048, h: 2048 },
    { name: 'Quadrat groß', w: 4096, h: 4096 },
    { name: 'Instagram 4:5', w: 1080, h: 1350 },
    { name: 'Story 9:16', w: 1080, h: 1920 },
    { name: 'Poster A4 (300 dpi)', w: 2480, h: 3508 },
    { name: 'Poster A3 (300 dpi)', w: 3508, h: 4961 },
  ],
};

export const CATEGORIES = [
  { id: 'screen', label: 'Dieses Gerät' },
  { id: 'desktop', label: 'Desktop' },
  { id: 'mobile', label: 'Mobil' },
  { id: 'tablet', label: 'Tablet' },
  { id: 'other', label: 'Sonstige' },
  { id: 'custom', label: 'Eigene' },
];

const pct = (v) => `${Math.round(v * 100)} %`;
const deg = (v) => `${Math.round(v)}°`;
const num = (d = 2) => (v) => (+v).toFixed(d);

// Schema der Regler. group = Panel-Abschnitt, modes = nur in diesen Stilen sichtbar.
export const CONTROLS = [
  // Form
  { key: 'sizeX', group: 'shape', modes: ['glow'], label: 'Breite', min: 0.05, max: 1.4, step: 0.005, fmt: pct },
  { key: 'sizeY', group: 'shape', modes: ['glow'], label: 'Höhe', min: 0.05, max: 1.4, step: 0.005, fmt: pct },
  { key: 'radius', group: 'shape', modes: ['glow'], label: 'Eckenradius', labelRing: 'Ringstärke', min: 0, max: 1, step: 0.005, fmt: num(2) },
  { key: 'soft', group: 'shape', modes: ['glow'], label: 'Weichheit', min: 0.002, max: 0.5, step: 0.002, fmt: num(3) },
  { key: 'posX', group: 'shape', modes: ['glow'], label: 'Position horizontal', min: -0.5, max: 0.5, step: 0.005, fmt: pct },
  { key: 'posY', group: 'shape', modes: ['glow'], label: 'Position vertikal', min: -0.5, max: 0.5, step: 0.005, fmt: pct },
  { key: 'rotation', group: 'shape', modes: ['glow'], label: 'Drehung', min: -180, max: 180, step: 1, fmt: deg },
  { key: 'gradAngle', group: 'shape', modes: ['glow'], label: 'Verlaufsrichtung', min: -180, max: 180, step: 1, fmt: deg },

  // Licht (nur Leuchtform)
  { key: 'glowRadius', group: 'light', modes: ['glow'], label: 'Glow-Radius', min: 0.005, max: 0.6, step: 0.005, fmt: num(3) },
  { key: 'glowStrength', group: 'light', modes: ['glow'], label: 'Glow-Stärke', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'rimWidth', group: 'light', modes: ['glow'], label: 'Randbreite', min: 0.01, max: 0.6, step: 0.005, fmt: num(3) },
  { key: 'rimMix', group: 'light', modes: ['glow'], label: 'Randfärbung', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'rimSat', group: 'light', modes: ['glow'], label: 'Rand-Sättigung', min: -1, max: 2, step: 0.01, fmt: num(2) },
  { key: 'rimGlow', group: 'light', modes: ['glow'], label: 'Randleuchten', min: 0, max: 2, step: 0.01, fmt: num(2) },
  { key: 'depth', group: 'light', modes: ['glow'], label: 'Tiefe', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'depthSize', group: 'light', modes: ['glow'], label: 'Tiefe – Ausdehnung', min: 0.05, max: 1.5, step: 0.01, fmt: num(2) },
  { key: 'depthBias', group: 'light', modes: ['glow'], label: 'Tiefe – Richtung', min: -1, max: 1, step: 0.01, fmt: num(2) },

  // Mesh
  { key: 'points', group: 'shape', modes: ['mesh'], label: 'Farbpunkte', min: 2, max: 8, step: 1, fmt: num(0) },
  { key: 'meshSharp', group: 'shape', modes: ['mesh'], label: 'Schärfe', min: 0.5, max: 4, step: 0.05, fmt: num(2) },
  { key: 'warp', group: 'shape', modes: ['mesh'], label: 'Verzerrung', min: 0, max: 1.5, step: 0.01, fmt: num(2) },
  { key: 'warpScale', group: 'shape', modes: ['mesh'], label: 'Verzerrung – Maßstab', min: 0.2, max: 4, step: 0.05, fmt: num(2) },

  // Wellen
  { key: 'waveAmp', group: 'shape', modes: ['waves'], label: 'Amplitude', min: 0, max: 1.5, step: 0.01, fmt: num(2) },
  { key: 'waveFreq', group: 'shape', modes: ['waves'], label: 'Frequenz', min: 0.2, max: 4, step: 0.05, fmt: num(2) },
  { key: 'waveAngle', group: 'shape', modes: ['waves'], label: 'Winkel', min: -90, max: 90, step: 1, fmt: deg },
  { key: 'waveSpread', group: 'shape', modes: ['waves'], label: 'Ausdehnung', min: 0.2, max: 2.5, step: 0.01, fmt: num(2) },
  { key: 'waveSheen', group: 'shape', modes: ['waves'], label: 'Glanz / Faltenwurf', min: 0, max: 1.5, step: 0.01, fmt: num(2) },
  { key: 'waveFade', group: 'shape', modes: ['waves'], label: 'Ausblenden zum Hintergrund', min: 0, max: 0.5, step: 0.01, fmt: num(2) },

  // Effekte
  { key: 'grain', group: 'fx', label: 'Körnung', min: 0, max: 0.4, step: 0.005, fmt: num(3) },
  { key: 'grainSize', group: 'fx', label: 'Korngröße', min: 0.5, max: 4, step: 0.05, fmt: num(2) },
  { key: 'vignette', group: 'fx', label: 'Vignette', min: 0, max: 1, step: 0.01, fmt: pct },
  { key: 'flutes', group: 'fx', label: 'Riffelglas – Rillen', min: 0, max: 80, step: 1, fmt: (v) => (v < 1 ? 'aus' : num(0)(v)) },
  { key: 'fluteStrength', group: 'fx', label: 'Riffelglas – Stärke', min: -1, max: 1, step: 0.01, fmt: num(2) },
  { key: 'brightness', group: 'fx', label: 'Helligkeit', min: 0.2, max: 2, step: 0.01, fmt: num(2) },
  { key: 'contrast', group: 'fx', label: 'Kontrast', min: 0.5, max: 1.6, step: 0.01, fmt: num(2) },
  { key: 'saturation', group: 'fx', label: 'Sättigung', min: 0, max: 2, step: 0.01, fmt: num(2) },
  { key: 'hue', group: 'fx', label: 'Farbton drehen', min: -180, max: 180, step: 1, fmt: deg },
];
