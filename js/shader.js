// WebGL2-Shader. Das Bild wird pro Pixel berechnet und ist damit unabhängig
// von der Auflösung: Vorschau und Export nutzen exakt denselben Code.
// Große Exporte werden in Kacheln gerendert (uTile), daher arbeitet alles
// mit absoluten Bildkoordinaten statt mit gl_FragCoord.
// Quellen und Lizenzen übernommener Funktionen: THIRD-PARTY-NOTICES.md

export const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
out vec4 fragColor;

uniform vec2 uRes;        // Gesamtgröße des Bildes in Pixeln
uniform vec4 uTile;       // x, y (oben links), Breite, Höhe der aktuellen Kachel
uniform int uMode;        // 0 = Leuchtform, 1 = Mesh, 2 = Wellen
uniform vec3 uStops[8];   // Farbstopps in OKLab
uniform float uStopPos[8];
uniform int uStopCount;
uniform vec3 uBg;         // Hintergrund, linear sRGB
uniform vec2 uSeedOff;

// Leuchtform
uniform int uShape;       // 0 Rechteck, 1 Bogen, 2 Ellipse, 3 Ring
uniform vec2 uSize;
uniform vec2 uPos;
uniform int uKeepRatio;
uniform float uRadius, uRotation, uSoft, uGlowRadius, uGlowStrength, uGradAngle;
uniform vec3 uRimColor;  // OKLab
uniform float uRimWidth, uRimMix, uRimSat, uRimGlow, uDepth, uDepthSize, uDepthBias;

// Mesh
uniform vec2 uPoints[8];
uniform vec3 uPointCols[8];
uniform int uPointCount;
uniform float uMeshSharp, uWarp, uWarpScale;

// Wellen
uniform float uWaveAmp, uWaveFreq, uWaveAngle, uWaveSpread, uWaveSheen, uWaveFade;

// Effekte
uniform float uGrain, uGrainSize, uGrainColor, uVignette, uFlutes, uFluteStrength;
uniform float uBrightness, uContrast, uSaturation, uHue;

const float TAU = 6.28318530718;

// ---------- Farbe ----------
vec3 oklabToLinear(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  return vec3(
     4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
}
float cbrt(float x) { return sign(x) * pow(abs(x), 1.0 / 3.0); }
vec3 linearToOklab(vec3 c) {
  float l = cbrt(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b);
  float m = cbrt(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b);
  float s = cbrt(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b);
  return vec3(
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s);
}
vec3 linearToSrgb(vec3 c) {
  c = max(c, 0.0);
  return mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// Verlauf in OKLab – wahrnehmungsgleichmäßig, keine grauen "Täler" zwischen Farben.
vec3 gradLab(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = uStops[0];
  for (int i = 1; i < 8; i++) {
    if (i >= uStopCount) break;
    float a = uStopPos[i - 1], b = uStopPos[i];
    c = mix(c, uStops[i], clamp((t - a) / max(b - a, 1e-4), 0.0, 1.0));
  }
  return c;
}

// ---------- Rauschen ----------
// pcg2d: Copyright 2020 Mark Jarzynski & Marc Olano (MIT)
uvec2 pcg2d(uvec2 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u;
  v ^= v >> 16u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u;
  v ^= v >> 16u;
  return v;
}
float rnd(ivec2 c, uint salt) {
  uvec2 h = pcg2d(uvec2(c + 65536) ^ uvec2(salt, salt * 747796405u));
  return float(h.x) / 4294967295.0;
}
vec2 grad2(ivec2 c) {
  float a = rnd(c, 7u) * TAU;
  return vec2(cos(a), sin(a));
}
float gnoise(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(grad2(i), f);
  float b = dot(grad2(i + ivec2(1, 0)), f - vec2(1, 0));
  float c = dot(grad2(i + ivec2(0, 1)), f - vec2(0, 1));
  float d = dot(grad2(i + ivec2(1, 1)), f - vec2(1, 1));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { s += a * gnoise(p); p = m * p; a *= 0.5; }
  return s;
}
// Glattes Wertrauschen für gröberes Filmkorn
float vnoise(vec2 p, uint salt) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rnd(i, salt), rnd(i + ivec2(1, 0), salt), f.x),
             mix(rnd(i + ivec2(0, 1), salt), rnd(i + ivec2(1, 1), salt), f.x), f.y);
}

// ---------- Formen (Signed Distance Functions, negativ = innen) ----------
// sdRoundBox: Copyright Inigo Quilez (MIT)
float sdRoundBox(vec2 p, vec2 b, vec4 r) { // r: oben rechts, unten rechts, oben links, unten links
  r.xy = (p.x > 0.0) ? r.xy : r.zw;
  r.x = (p.y > 0.0) ? r.x : r.y;
  vec2 q = abs(p) - b + r.x;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r.x;
}
// Iterative Ellipsen-Distanz (robust, auch für Kreise)
// Verfahren nach ellipse_demo, Copyright (c) 2017 Carl Chatfield (MIT)
float sdEllipse(vec2 p, vec2 ab) {
  vec2 pa = abs(p);
  float tx = 0.70710678, ty = 0.70710678;
  for (int i = 0; i < 3; i++) {
    vec2 xy = ab * vec2(tx, ty);
    vec2 e = vec2((ab.x * ab.x - ab.y * ab.y) * tx * tx * tx / ab.x,
                  (ab.y * ab.y - ab.x * ab.x) * ty * ty * ty / ab.y);
    vec2 r = xy - e, q = pa - e;
    vec2 t = clamp((q * length(r) / max(length(q), 1e-6) + e) / ab, 0.0, 1.0);
    float tl = max(length(t), 1e-6);
    tx = t.x / tl; ty = t.y / tl;
  }
  float d = length(pa - ab * vec2(tx, ty));
  return dot(pa / ab, pa / ab) < 1.0 ? -d : d;
}
float sdShape(vec2 q, vec2 b) {
  float mn = min(b.x, b.y);
  float r = min(uRadius, mn);
  if (uShape == 0) return sdRoundBox(q, b, vec4(r));
  if (uShape == 1) { float top = mn; return sdRoundBox(q, b, vec4(top, r, top, r)); }
  if (uShape == 2) return sdEllipse(q, b);
  return abs(sdEllipse(q, b)) - max(uRadius * 0.5, 0.004);
}

// ---------- Stile ----------
vec3 renderGlow(vec2 p) {
  float mn = min(uRes.x, uRes.y);
  vec2 b = uKeepRatio == 1 ? uSize : uSize * uRes / mn;
  b = max(b, vec2(0.01));
  vec2 pos = vec2(uPos.x * uRes.x, -uPos.y * uRes.y) / (0.5 * mn);
  vec2 q = rot(-uRotation) * (p - pos);
  float d = sdShape(q, b);

  vec2 dir = vec2(sin(uGradAngle), -cos(uGradAngle));
  float ext = abs(b.x * dir.x) + abs(b.y * dir.y);
  float t = 0.5 + dot(q, dir) / (2.0 * ext);

  // Randbereich: zur Randfarbe hin mischen und Chroma anheben (wie Lichtbrechung am Rand)
  float edge = exp(-abs(d) / max(uRimWidth, 1e-3));
  vec3 lab = mix(gradLab(t), uRimColor, clamp(uRimMix * edge, 0.0, 1.0));
  lab.yz *= 1.0 + uRimSat * edge;
  vec3 col = max(oklabToLinear(lab), 0.0);

  // Tiefe: das Innere wird zur gewählten Seite hin dunkler. Statt der SDF
  // (die bei Rechtecken diagonale Knicke hat) eine glatte Superellipse.
  vec2 qn = abs(q) / b;
  float n = uShape >= 2 ? 2.0 : 4.0;
  float se = pow(pow(qn.x, n) + pow(qn.y, n), 1.0 / n);
  float inner = smoothstep(0.0, max(uDepthSize, 1e-3), (1.0 - se) * min(b.x, b.y));
  float tt = clamp(t, 0.0, 1.0);
  float side = uDepthBias > 0.0 ? 1.0 - tt : tt;
  float w = mix(1.0, smoothstep(0.0, 1.0, side), abs(uDepthBias));
  float dark = clamp(uDepth * inner * w, 0.0, 1.0);
  col *= (1.0 - dark) * (1.0 - dark);
  col *= 1.0 + uRimGlow * edge;

  float inside = 1.0 - smoothstep(-uSoft, uSoft, d);
  float glow = uGlowStrength * exp(-max(d, 0.0) / max(uGlowRadius, 1e-3));
  float a = clamp(inside + (1.0 - inside) * glow, 0.0, 1.0);
  return mix(uBg, col, a);
}

vec3 renderMesh(vec2 p) {
  float mn = min(uRes.x, uRes.y);
  vec2 sp = p * uWarpScale + uSeedOff;
  vec2 pp = p + uWarp * vec2(fbm(sp), fbm(sp + vec2(5.2, 1.3)));
  vec3 acc = vec3(0.0);
  float ws = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= uPointCount) break;
    vec2 rel = uPoints[i];
    vec2 pt = vec2((rel.x - 0.5) * uRes.x, (0.5 - rel.y) * uRes.y) / (0.5 * mn);
    vec2 d = pp - pt;
    float w = pow(1.0 / (dot(d, d) + 0.02), uMeshSharp);
    acc += w * uPointCols[i];
    ws += w;
  }
  return max(oklabToLinear(acc / ws), 0.0);
}

float fbmSoft(vec2 p) {
  float s = 0.0, a = 0.6;
  mat2 m = mat2(1.5, 1.1, -1.1, 1.5);
  for (int i = 0; i < 3; i++) { s += a * gnoise(p); p = m * p; a *= 0.4; }
  return s;
}
// Weiches, domain-verzerrtes Höhenfeld – ergibt fließende Bahnen statt Zacken
float waveField(vec2 r) {
  vec2 q = vec2(r.x * uWaveFreq, r.y * uWaveFreq * 0.6) + uSeedOff;
  vec2 w = vec2(fbmSoft(q * 0.45), fbmSoft(q * 0.45 + vec2(3.1, 7.4)));
  return fbmSoft(q + 0.55 * w);
}
vec3 renderWaves(vec2 p) {
  vec2 r = rot(uWaveAngle) * p;
  float h = waveField(r);
  float e = 0.01;
  vec2 g = vec2(waveField(r + vec2(e, 0.0)) - h, waveField(r + vec2(0.0, e)) - h) / e;
  float t = 0.5 - r.y / (2.0 * uWaveSpread) + uWaveAmp * h * 1.6;

  // Seidiger Faltenwurf: Normale aus dem Höhenfeld, einfache Beleuchtung
  vec3 n = normalize(vec3(-g * uWaveAmp * 0.6, 1.0));
  vec3 l = normalize(vec3(-0.45, 0.55, 0.7));
  float diff = dot(n, l);
  float spec = pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 18.0);
  float shade = mix(1.0, 0.35 + 0.95 * diff, uWaveSheen) + spec * uWaveSheen * 0.5;

  vec3 col = max(oklabToLinear(gradLab(t)), 0.0) * max(shade, 0.0);
  float a = 1.0;
  if (uWaveFade > 0.001) a = smoothstep(0.0, uWaveFade, t) * (1.0 - smoothstep(1.0 - uWaveFade, 1.0, t));
  return mix(uBg, col, a);
}

void main() {
  vec2 pix = vec2(uTile.x + gl_FragCoord.x, uTile.y + uTile.w - gl_FragCoord.y);
  vec2 uv = pix / uRes;

  // Riffelglas: jede Rille zeigt einen gestauchten Ausschnitt des Bildes
  float fluteShade = 1.0;
  if (uFlutes > 0.5) {
    float f = fract(uv.x * uFlutes);
    uv.x += (f - 0.5) * uFluteStrength * 2.0 / uFlutes;
    fluteShade = 1.0 + 0.14 * uFluteStrength * cos((f - 0.2) * TAU);
  }

  float mn = min(uRes.x, uRes.y);
  vec2 pd = uv * uRes;
  vec2 p = vec2(pd.x - 0.5 * uRes.x, 0.5 * uRes.y - pd.y) / (0.5 * mn);

  vec3 col;
  if (uMode == 0) col = renderGlow(p);
  else if (uMode == 1) col = renderMesh(p);
  else col = renderWaves(p);
  col *= fluteShade;

  // Farbkorrektur in OKLab
  vec3 lab = linearToOklab(col);
  lab.yz = rot(uHue) * lab.yz * uSaturation;
  col = max(oklabToLinear(lab), 0.0) * uBrightness;
  vec3 s = linearToSrgb(col);
  s = (s - 0.5) * uContrast + 0.5;

  // Vignette
  float v = length((pix / uRes - 0.5) * 2.0) / 1.41421356;
  s *= 1.0 - uVignette * smoothstep(0.2, 1.0, v);

  // Filmkorn – Größe relativ zur Bildgröße, damit es in jeder Auflösung gleich wirkt
  if (uGrain > 0.0) {
    float cell = uGrainSize * mn / 1080.0;
    vec3 n;
    if (cell <= 1.0) {
      ivec2 ip = ivec2(floor(pix));
      n = vec3(rnd(ip, 11u) + rnd(ip, 23u));
      if (uGrainColor > 0.5) n = vec3(n.x, rnd(ip, 37u) + rnd(ip, 41u), rnd(ip, 53u) + rnd(ip, 67u));
    } else {
      vec2 gp = pix / cell;
      n = vec3(vnoise(gp, 11u) + vnoise(gp, 23u));
      if (uGrainColor > 0.5) n = vec3(n.x, vnoise(gp, 37u) + vnoise(gp, 41u), vnoise(gp, 53u) + vnoise(gp, 67u));
      n = (n - 1.0) * 1.7 + 1.0; // Interpolation glättet – Kontrast ausgleichen
    }
    s += (n - 1.0) * uGrain;
  }

  // Dithering gegen Banding bei 8 Bit pro Kanal
  ivec2 ip = ivec2(floor(pix));
  s += (rnd(ip, 91u) + rnd(ip, 137u) - 1.0) / 255.0;

  fragColor = vec4(clamp(s, 0.0, 1.0), 1.0);
}
`;
