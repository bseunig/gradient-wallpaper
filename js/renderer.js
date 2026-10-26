import { VERTEX, FRAGMENT } from './shader.js';
import { hexToOklab, hexToLinear, sampleStops, rng } from './color.js';

const MODES = { glow: 0, mesh: 1, waves: 2 };
const SHAPES = { rect: 0, arch: 1, ellipse: 2, ring: 3 };
const RAD = Math.PI / 180;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) || 'Shader-Fehler');
  }
  return sh;
}

// Verteilt Mesh-Punkte per "Best Candidate"-Verfahren: zufällig, aber ohne Klumpen.
function meshPoints(seed, count) {
  const rand = rng(seed * 7 + 3);
  const pts = [];
  for (let i = 0; i < count; i++) {
    let best = null;
    let bestD = -1;
    for (let k = 0; k < 12; k++) {
      const c = [0.06 + rand() * 0.88, 0.06 + rand() * 0.88];
      const d = pts.length ? Math.min(...pts.map((p) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2)) : 1;
      if (d > bestD) { bestD = d; best = c; }
    }
    pts.push(best);
  }
  return pts;
}

// Übersetzt den UI-Zustand in Shader-Uniforms.
export function buildUniforms(s) {
  const stops = [...s.stops].sort((a, b) => a.p - b.p).slice(0, 8);
  const stopLabs = new Float32Array(24);
  const stopPos = new Float32Array(8);
  stops.forEach((st, i) => {
    stopLabs.set(hexToOklab(st.c), i * 3);
    stopPos[i] = st.p;
  });

  const pts = meshPoints(s.seed, s.points);
  const pointPos = new Float32Array(16);
  const pointCols = new Float32Array(24);
  pts.forEach((p, i) => {
    pointPos.set(p, i * 2);
    // Farben gleichmäßig aus dem Verlauf, Reihenfolge durch den Seed gemischt
    pointCols.set(sampleStops(stops, s.points > 1 ? i / (s.points - 1) : 0), i * 3);
  });
  const shuffle = rng(s.seed * 13 + 1);
  for (let i = s.points - 1; i > 0; i--) {
    const j = Math.floor(shuffle() * (i + 1));
    for (let k = 0; k < 3; k++) {
      const t = pointCols[i * 3 + k];
      pointCols[i * 3 + k] = pointCols[j * 3 + k];
      pointCols[j * 3 + k] = t;
    }
  }

  const sr = rng(s.seed);
  return {
    uMode: ['1i', MODES[s.mode] ?? 0],
    uStops: ['3fv', stopLabs],
    uStopPos: ['1fv', stopPos],
    uStopCount: ['1i', stops.length],
    uBg: ['3fv', hexToLinear(s.bg)],
    uSeedOff: ['2fv', [sr() * 200 - 100, sr() * 200 - 100]],

    uShape: ['1i', SHAPES[s.shape] ?? 0],
    uSize: ['2fv', [s.sizeX, s.sizeY]],
    uPos: ['2fv', [s.posX, s.posY]],
    uKeepRatio: ['1i', s.keepRatio ? 1 : 0],
    uRadius: ['1f', s.radius],
    uRotation: ['1f', s.rotation * RAD],
    uSoft: ['1f', s.soft],
    uGlowRadius: ['1f', s.glowRadius],
    uGlowStrength: ['1f', s.glowStrength],
    uGradAngle: ['1f', s.gradAngle * RAD],
    uRimWidth: ['1f', s.rimWidth],
    uRimColor: ['3fv', hexToOklab(s.rimColor)],
    uRimMix: ['1f', s.rimMix],
    uRimSat: ['1f', s.rimSat],
    uRimGlow: ['1f', s.rimGlow],
    uDepth: ['1f', s.depth],
    uDepthSize: ['1f', s.depthSize],
    uDepthBias: ['1f', s.depthBias],

    uPoints: ['2fv', pointPos],
    uPointCols: ['3fv', pointCols],
    uPointCount: ['1i', s.points],
    uMeshSharp: ['1f', s.meshSharp],
    uWarp: ['1f', s.warp],
    uWarpScale: ['1f', s.warpScale],

    uWaveAmp: ['1f', s.waveAmp],
    uWaveFreq: ['1f', s.waveFreq],
    uWaveAngle: ['1f', s.waveAngle * RAD],
    uWaveSpread: ['1f', s.waveSpread],
    uWaveSheen: ['1f', s.waveSheen],
    uWaveFade: ['1f', s.waveFade],

    uGrain: ['1f', s.grain],
    uGrainSize: ['1f', s.grainSize],
    uGrainColor: ['1f', s.grainColor ? 1 : 0],
    uVignette: ['1f', s.vignette],
    uFlutes: ['1f', s.flutes],
    uFluteStrength: ['1f', s.fluteStrength],
    uBrightness: ['1f', s.brightness],
    uContrast: ['1f', s.contrast],
    uSaturation: ['1f', s.saturation],
    uHue: ['1f', s.hue * RAD],
  };
}

export class Renderer {
  constructor(canvas, { preserveDrawingBuffer = false } = {}) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer, premultipliedAlpha: false });
    if (!gl) throw new Error('WebGL2 wird von diesem Browser nicht unterstützt.');
    this.gl = gl;

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    this.prog = prog;
    gl.useProgram(prog);

    // Ein Dreieck, das den ganzen Viewport abdeckt
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.locs = new Map();
    this.maxSize = Math.min(...gl.getParameter(gl.MAX_VIEWPORT_DIMS), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  }

  loc(name) {
    if (!this.locs.has(name)) this.locs.set(name, this.gl.getUniformLocation(this.prog, name));
    return this.locs.get(name);
  }

  setUniforms(u) {
    const gl = this.gl;
    for (const [name, [type, value]] of Object.entries(u)) {
      const l = this.loc(name);
      if (l === null) continue;
      gl[`uniform${type}`](l, value);
    }
  }

  // Rendert eine Kachel (oder das ganze Bild) in die aktuelle Canvas-Größe.
  draw(width, height, tile = [0, 0, width, height]) {
    const gl = this.gl;
    gl.viewport(0, 0, tile[2], tile[3]);
    gl.uniform2f(this.loc('uRes'), width, height);
    gl.uniform4f(this.loc('uTile'), ...tile);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

// Rendert ein Bild in voller Auflösung, kachelweise, damit auch Formate
// über dem GPU-Limit (z. B. 8K auf Mobilgeräten) funktionieren.
export async function renderFull(state, width, height, onProgress) {
  const glCanvas = document.createElement('canvas');
  const r = new Renderer(glCanvas, { preserveDrawingBuffer: true });
  try {
    r.setUniforms(buildUniforms(state));
    const size = Math.min(2048, r.maxSize);
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d');
    if (!ctx) throw new Error('Canvas konnte nicht angelegt werden – Auflösung zu groß für diesen Browser?');
    const cols = Math.ceil(width / size);
    const rows = Math.ceil(height / size);
    let done = 0;
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const x = tx * size;
        const y = ty * size;
        const w = Math.min(size, width - x);
        const h = Math.min(size, height - y);
        if (glCanvas.width !== w) glCanvas.width = w;
        if (glCanvas.height !== h) glCanvas.height = h;
        r.draw(width, height, [x, y, w, h]);
        ctx.drawImage(glCanvas, x, y);
        onProgress?.(++done / (cols * rows));
        await nextFrame();
      }
    }
    return out;
  } finally {
    r.dispose();
  }
}
