import { Renderer, buildUniforms, renderFull } from './renderer.js';
import { DEFAULTS, PALETTES, LOOKS, FORMATS, CATEGORIES, CONTROLS } from './presets.js';
import { sampleStops, oklabToHex, randomPalette, rng } from './color.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const clone = (o) => JSON.parse(JSON.stringify(o));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HEX = /^#[0-9a-f]{6}$/i;

// ---------- Zustand ----------
let state = loadFromHash() ?? clone(DEFAULTS);
let selStop = 0;

const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* privater Modus o. Ä. */ }
  },
};

const isTouch = matchMedia('(pointer: coarse)').matches;
const fmt = Object.assign(
  {
    cat: 'screen',
    idx: { desktop: 2, mobile: 0, tablet: 0, other: 0 },
    custom: { w: 3000, h: 2000 },
    rotated: false,
    scale: 1,
    type: 'image/png',
    quality: 0.94,
  },
  store.get('nachgluehen-format', {}),
);

// ---------- Vorschau ----------
const canvas = $('#preview');
const ambient = $('#ambient').getContext('2d');
let renderer = null;
try {
  renderer = new Renderer(canvas, { preserveDrawingBuffer: true });
} catch (err) {
  canvas.hidden = true;
  const fb = $('#fallback');
  fb.hidden = false;
  fb.textContent = `Dein Browser unterstützt kein WebGL2 – ohne das kann hier leider nichts gerendert werden. (${err.message})`;
}

let frame = 0;
function requestRender() {
  if (frame || !renderer) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    renderer.setUniforms(buildUniforms(state));
    renderer.draw(canvas.width, canvas.height);
    ambient.drawImage(canvas, 0, 0, 48, 48);
  });
}

function layoutPreview() {
  const box = $('#preview-wrap').getBoundingClientRect();
  const { w, h } = outputSize();
  const ar = w / h;
  let cw = box.width;
  let ch = cw / ar;
  if (ch > box.height) { ch = box.height; cw = ch * ar; }
  canvas.style.width = `${Math.floor(cw)}px`;
  canvas.style.height = `${Math.floor(ch)}px`;
  // Vorschau in Displayauflösung, aber gedeckelt – der Export rendert separat in voller Größe
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const k = Math.min(dpr, 1800 / Math.max(cw, ch));
  canvas.width = Math.max(1, Math.round(cw * k));
  canvas.height = Math.max(1, Math.round(ch * k));
  requestRender();
}
new ResizeObserver(layoutPreview).observe($('#preview-wrap'));

// ---------- URL-Hash (teilbarer Link, keine Speicherung auf einem Server) ----------
function encodeState(s) {
  const diff = {};
  for (const k of Object.keys(DEFAULTS)) {
    if (JSON.stringify(s[k]) !== JSON.stringify(DEFAULTS[k])) diff[k] = s[k];
  }
  const bytes = new TextEncoder().encode(JSON.stringify(diff));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function sanitize(raw) {
  const s = clone(DEFAULTS);
  if (!raw || typeof raw !== 'object') return s;
  for (const k of Object.keys(DEFAULTS)) {
    const def = DEFAULTS[k];
    const v = raw[k];
    if (v === undefined) continue;
    if (typeof def === 'number' && Number.isFinite(+v)) {
      const c = CONTROLS.find((x) => x.key === k);
      s[k] = c ? clamp(+v, c.min, c.max) : +v;
    } else if (typeof def === 'boolean') s[k] = !!v;
    else if ((k === 'bg' || k === 'rimColor') && HEX.test(v)) s[k] = v.toLowerCase();
    else if (k === 'mode' && ['glow', 'mesh', 'waves'].includes(v)) s[k] = v;
    else if (k === 'shape' && ['rect', 'arch', 'ellipse', 'ring'].includes(v)) s[k] = v;
    else if (k === 'stops' && Array.isArray(v)) {
      const stops = v.filter((x) => x && HEX.test(x.c) && Number.isFinite(+x.p)).slice(0, 8)
        .map((x) => ({ c: x.c.toLowerCase(), p: clamp(+x.p, 0, 1) }));
      if (stops.length >= 2) s.stops = stops;
    }
  }
  s.seed = Math.round(clamp(s.seed, 0, 999999));
  s.points = Math.round(s.points);
  return s;
}

function loadFromHash() {
  const h = location.hash.slice(1);
  if (!h) return null;
  try {
    const b64 = h.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return sanitize(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}

// Link in einen bereits geöffneten Tab eingefügt (replaceState löst dieses Ereignis nicht aus)
window.addEventListener('hashchange', () => {
  clearTimeout(hashTimer);
  const next = location.hash.length > 1 ? loadFromHash() : clone(DEFAULTS);
  if (!next) return toast('Der Link enthält keine gültigen Einstellungen.');
  state = next;
  selStop = 0;
  syncAll();
});

let hashTimer = 0;
function saveHash() {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    const enc = encodeState(state);
    history.replaceState(null, '', enc === 'e30' ? location.pathname : `#${enc}`);
  }, 250);
}

function changed() {
  requestRender();
  saveHash();
  updateHints();
}

// ---------- Regler ----------
const ctrlEls = new Map();

function setFill(input) {
  const p = ((input.value - input.min) / (input.max - input.min)) * 100;
  input.style.setProperty('--fill', `${p}%`);
}

function buildControls() {
  for (const c of CONTROLS) {
    const wrap = document.createElement('div');
    wrap.className = 'ctrl';
    const id = `c-${c.key}`;
    wrap.innerHTML = `<label for="${id}"></label><output for="${id}"></output>
      <input type="range" id="${id}" min="${c.min}" max="${c.max}" step="${c.step}">`;
    wrap.querySelector('label').textContent = c.label;
    const input = wrap.querySelector('input');
    const out = wrap.querySelector('output');
    const sync = () => {
      out.textContent = c.fmt(+input.value);
      setFill(input);
    };
    input.addEventListener('input', () => {
      state[c.key] = +input.value;
      sync();
      changed();
    });
    // Doppelklick setzt auf den Standardwert zurück
    wrap.addEventListener('dblclick', () => {
      state[c.key] = DEFAULTS[c.key];
      input.value = state[c.key];
      sync();
      changed();
    });
    $(`.controls[data-group="${c.group}"]`).append(wrap);
    ctrlEls.set(c.key, { c, wrap, input, sync });
  }
}

function syncControls() {
  for (const { c, wrap, input, sync } of ctrlEls.values()) {
    input.value = state[c.key];
    sync();
    let visible = !c.modes || c.modes.includes(state.mode);
    if (c.key === 'radius') {
      visible &&= state.shape !== 'ellipse';
      wrap.querySelector('label').textContent = state.shape === 'ring' ? c.labelRing : c.label;
    }
    wrap.hidden = !visible;
  }
}

function syncAll() {
  $$('#modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === state.mode));
  $$('#shapes button').forEach((b) => b.classList.toggle('on', b.dataset.shape === state.shape));
  $$('[data-modes]').forEach((el) => { el.hidden = !el.dataset.modes.split(' ').includes(state.mode); });
  $('#shape-title').textContent = { glow: 'Form', mesh: 'Mesh', waves: 'Wellen' }[state.mode];
  $('#fx-no').textContent = state.mode === 'glow' ? '06' : '05';
  $('#keep-ratio').checked = state.keepRatio;
  $('#grain-color').checked = state.grainColor;
  $('#seed').value = state.seed;
  $('#bg-color').value = state.bg;
  $('#bg-swatch').style.background = state.bg;
  $('#rim-color').value = state.rimColor;
  $('#rim-swatch').style.background = state.rimColor;
  selStop = clamp(selStop, 0, state.stops.length - 1);
  syncControls();
  syncGradient();
  changed();
}

// ---------- Verlaufseditor ----------
const supportsOklab = CSS.supports('background-image', 'linear-gradient(in oklab, red, blue)');

function cssGradient(stops, angle = '90deg') {
  const list = [...stops].sort((a, b) => a.p - b.p).map((s) => `${s.c} ${(s.p * 100).toFixed(1)}%`).join(', ');
  return `linear-gradient(${angle}${supportsOklab ? ' in oklab' : ''}, ${list})`;
}

function syncGradient() {
  const root = document.documentElement.style;
  root.setProperty('--grad-h', cssGradient(state.stops));
  root.setProperty('--grad-d', cssGradient(state.stops, '120deg'));
  const sorted = [...state.stops].sort((a, b) => a.p - b.p);
  root.setProperty('--accent', oklabToHex(sampleStops(sorted, 0.5)));

  const handles = $('#gbar-handles');
  handles.replaceChildren(
    ...state.stops.map((s, i) => {
      const h = document.createElement('button');
      h.type = 'button';
      h.className = `handle${i === selStop ? ' sel' : ''}`;
      h.style.left = `${s.p * 100}%`;
      h.style.setProperty('--c', s.c);
      h.setAttribute('aria-label', `Farbstopp ${i + 1}: ${s.c} bei ${Math.round(s.p * 100)} %`);
      h.innerHTML = '<i></i>';
      h.addEventListener('pointerdown', (e) => startDrag(e, i));
      h.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: -0.01, ArrowRight: 0.01 }[e.key];
        if (d) {
          e.preventDefault();
          state.stops[i].p = clamp(+(state.stops[i].p + d * (e.shiftKey ? 5 : 1)).toFixed(3), 0, 1);
          syncGradient();
          changed();
          $$('.handle')[i]?.focus();
        }
      });
      return h;
    }),
  );
  const st = state.stops[selStop];
  $('#stop-color').value = st.c;
  $('#stop-swatch').style.background = st.c;
  if (document.activeElement !== $('#stop-hex')) $('#stop-hex').value = st.c;
  $('#stop-pos').textContent = `Position ${Math.round(st.p * 100)} %`;
  $('#btn-stop-del').disabled = state.stops.length <= 2;
}

function posFromEvent(e) {
  const r = $('#gbar-handles').getBoundingClientRect();
  return clamp((e.clientX - r.left) / r.width, 0, 1);
}

function startDrag(e, i) {
  e.preventDefault();
  e.stopPropagation();
  selStop = i;
  const el = e.currentTarget;
  el.setPointerCapture(e.pointerId);
  syncGradient();
  const move = (ev) => {
    state.stops[i].p = +posFromEvent(ev).toFixed(3);
    syncGradient();
    changed();
  };
  const up = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

$('#gbar').addEventListener('pointerdown', (e) => {
  if (e.target.closest('.handle')) return;
  if (state.stops.length >= 8) return toast('Maximal 8 Farbstopps.');
  const p = +posFromEvent(e).toFixed(3);
  const sorted = [...state.stops].sort((a, b) => a.p - b.p);
  state.stops.push({ c: oklabToHex(sampleStops(sorted, p)), p });
  selStop = state.stops.length - 1;
  syncGradient();
  changed();
});

$('#stop-color').addEventListener('input', (e) => {
  state.stops[selStop].c = e.target.value;
  syncGradient();
  changed();
});
$('#stop-hex').addEventListener('input', (e) => {
  let v = e.target.value.trim();
  if (!v.startsWith('#')) v = `#${v}`;
  if (HEX.test(v)) {
    state.stops[selStop].c = v.toLowerCase();
    syncGradient();
    changed();
  }
});
$('#stop-hex').addEventListener('blur', syncGradient);
$('#btn-stop-del').addEventListener('click', () => {
  if (state.stops.length <= 2) return;
  state.stops.splice(selStop, 1);
  selStop = Math.max(0, selStop - 1);
  syncGradient();
  changed();
});
$('#btn-reverse').addEventListener('click', () => {
  state.stops.forEach((s) => { s.p = +(1 - s.p).toFixed(3); });
  syncGradient();
  changed();
});
$('#btn-spread').addEventListener('click', () => {
  state.stops.sort((a, b) => a.p - b.p).forEach((s, i, arr) => { s.p = +(i / (arr.length - 1)).toFixed(3); });
  selStop = 0;
  syncGradient();
  changed();
});
$('#btn-colors').addEventListener('click', () => {
  state.stops = randomPalette(rng((Math.random() * 1e9) | 0), { darkStart: state.mode !== 'mesh' });
  selStop = 0;
  syncGradient();
  changed();
});
$('#bg-color').addEventListener('input', (e) => {
  state.bg = e.target.value;
  $('#bg-swatch').style.background = state.bg;
  changed();
});

$('#rim-color').addEventListener('input', (e) => {
  state.rimColor = e.target.value;
  $('#rim-swatch').style.background = state.rimColor;
  changed();
});

function buildPalettes() {
  $('#palettes').replaceChildren(
    ...PALETTES.map((pal) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'palette';
      b.title = pal.name;
      b.setAttribute('aria-label', `Palette ${pal.name}`);
      b.style.background = cssGradient(pal.stops);
      b.addEventListener('click', () => {
        state.stops = clone(pal.stops);
        selStop = 0;
        syncGradient();
        changed();
      });
      return b;
    }),
  );
}

// ---------- Stil, Form, Seed ----------
$$('#modes button').forEach((b) => b.addEventListener('click', () => {
  state.mode = b.dataset.mode;
  syncAll();
}));
$$('#shapes button').forEach((b) => b.addEventListener('click', () => {
  state.shape = b.dataset.shape;
  if ((state.shape === 'ellipse' || state.shape === 'ring') && !state.keepRatio && Math.abs(state.sizeX - state.sizeY) < 0.2) {
    // Kreis ist meist gewünscht, wenn Breite und Höhe ähnlich sind
    state.keepRatio = true;
    state.sizeX = state.sizeY = Math.min(state.sizeX, state.sizeY);
  }
  syncAll();
}));
$('#keep-ratio').addEventListener('change', (e) => {
  state.keepRatio = e.target.checked;
  changed();
});
$('#grain-color').addEventListener('change', (e) => {
  state.grainColor = e.target.checked;
  changed();
});
$('#seed').addEventListener('change', (e) => {
  state.seed = Math.round(clamp(+e.target.value || 0, 0, 999999));
  e.target.value = state.seed;
  changed();
});
$('#btn-seed').addEventListener('click', () => {
  state.seed = Math.floor(Math.random() * 999999);
  $('#seed').value = state.seed;
  changed();
});

// ---------- Zufall ----------
function randomize() {
  const seed = Math.floor(Math.random() * 999999);
  const r = rng(seed);
  const between = (a, b) => +(a + r() * (b - a)).toFixed(3);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const s = { ...state, seed, stops: randomPalette(r, { darkStart: state.mode !== 'mesh' || r() < 0.4 }) };
  s.bg = r() < 0.75 ? '#000000' : oklabToHex([0.12, (r() - 0.5) * 0.06, (r() - 0.5) * 0.06]);

  if (s.mode === 'glow') {
    s.shape = pick(['rect', 'rect', 'rect', 'arch', 'ellipse', 'ring']);
    s.keepRatio = (s.shape === 'ellipse' || s.shape === 'ring') && r() < 0.7;
    if (s.keepRatio) {
      s.sizeX = s.sizeY = between(0.45, 0.85);
    } else {
      s.sizeX = between(0.45, 0.82);
      s.sizeY = between(0.5, 0.86);
    }
    s.radius = s.shape === 'ring' ? between(0.04, 0.2) : between(0.04, 0.35);
    s.posX = 0;
    s.posY = r() < 0.7 ? 0 : between(-0.12, 0.12);
    s.rotation = r() < 0.8 ? 0 : between(-30, 30);
    s.soft = between(0.025, 0.12);
    s.gradAngle = pick([0, 0, 0, 180, 90, -90, 45, -45, 135]);
    s.glowRadius = between(0.03, 0.22);
    s.glowStrength = between(0.3, 0.75);
    s.rimWidth = between(0.05, 0.25);
    s.rimColor = oklabToHex(sampleStops(s.stops, pick([0.85, 1, 1, 0.1])));
    s.rimMix = between(0, 0.7);
    s.rimSat = between(0, 1);
    s.rimGlow = between(0, 0.7);
    s.depth = s.shape === 'ring' ? between(0, 0.3) : between(0.3, 0.95);
    s.depthSize = between(0.3, 1.1);
    s.depthBias = between(-1, 1);
  } else if (s.mode === 'mesh') {
    s.points = 3 + Math.floor(r() * 5);
    s.meshSharp = between(1, 2.8);
    s.warp = between(0.1, 0.8);
    s.warpScale = between(0.6, 2);
  } else {
    s.waveAmp = between(0.3, 1);
    s.waveFreq = between(0.6, 1.8);
    s.waveAngle = Math.round(between(-35, 35));
    s.waveSpread = between(0.5, 1.3);
    s.waveSheen = between(0.2, 1);
    s.waveFade = r() < 0.4 ? 0 : between(0.15, 0.35);
  }
  state = s;
  selStop = 0;
  syncAll();
}

$('#btn-random').addEventListener('click', randomize);
$('#btn-reset').addEventListener('click', () => {
  state = clone(DEFAULTS);
  selStop = 0;
  syncAll();
  toast('Auf Ausgangszustand zurückgesetzt.');
});
$('#btn-link').addEventListener('click', async () => {
  clearTimeout(hashTimer);
  const enc = encodeState(state);
  history.replaceState(null, '', enc === 'e30' ? location.pathname : `#${enc}`);
  try {
    await navigator.clipboard.writeText(location.href);
    toast('Link mit allen Einstellungen kopiert.');
  } catch {
    toast('Kopieren nicht möglich – der Link steht in der Adressleiste.');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() !== 'r' || e.metaKey || e.ctrlKey || e.altKey) return;
  // In Textfeldern ist R ein Buchstabe, auf Reglern und Schaltern dagegen frei
  if (e.target.closest('input:not([type=range], [type=checkbox]), select, textarea, [contenteditable]')) return;
  randomize();
});

// ---------- Looks mit gerenderten Vorschaubildern ----------
function buildLooks() {
  const wrap = $('#looks');
  const btns = LOOKS.map((look) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'look';
    b.innerHTML = '<span></span>';
    b.querySelector('span').textContent = look.name;
    b.addEventListener('click', () => {
      state = sanitize({ ...clone(DEFAULTS), ...clone(look.state) });
      selStop = 0;
      syncAll();
    });
    return b;
  });
  wrap.replaceChildren(...btns);
  if (!renderer) return;

  // Nach dem ersten Bild rendern, damit der Seitenaufbau nicht blockiert
  setTimeout(() => {
    try {
      const c = document.createElement('canvas');
      c.width = 150;
      c.height = 200;
      const r = new Renderer(c, { preserveDrawingBuffer: true });
      LOOKS.forEach((look, i) => {
        r.setUniforms(buildUniforms(sanitize({ ...clone(DEFAULTS), ...clone(look.state) })));
        r.draw(150, 200);
        btns[i].style.backgroundImage = `url(${c.toDataURL('image/jpeg', 0.85)})`;
      });
      r.dispose();
    } catch { /* Vorschaubilder sind optional */ }
  }, 60);
}

// ---------- Format & Export ----------
const dpr = window.devicePixelRatio || 1;
const screenSize = () => ({
  name: 'Dieser Bildschirm',
  w: Math.round(screen.width * dpr),
  h: Math.round(screen.height * dpr),
});

function baseSize() {
  if (fmt.cat === 'screen') return screenSize();
  if (fmt.cat === 'custom') return { name: 'Eigene Größe', ...fmt.custom };
  const list = FORMATS[fmt.cat];
  return list[clamp(fmt.idx[fmt.cat] ?? 0, 0, list.length - 1)];
}

function outputSize() {
  const b = baseSize();
  let w = b.w;
  let h = b.h;
  if (fmt.rotated) [w, h] = [h, w];
  return { name: b.name, w: Math.max(16, Math.round(w * fmt.scale)), h: Math.max(16, Math.round(h * fmt.scale)) };
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
function ratioLabel(w, h) {
  const g = gcd(w, h);
  const a = w / g;
  const b = h / g;
  if (a <= 32 && b <= 32) return `${a}:${b}`;
  return w >= h ? `${(w / h).toFixed(2)}:1` : `1:${(h / w).toFixed(2)}`;
}

function buildTabs() {
  $('#cat-tabs').replaceChildren(
    ...CATEGORIES.map((cat) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.textContent = cat.label;
      b.dataset.cat = cat.id;
      b.addEventListener('click', () => {
        fmt.cat = cat.id;
        fmt.rotated = false;
        syncFormat();
      });
      return b;
    }),
  );
}

function syncFormat() {
  $$('#cat-tabs button').forEach((b) => {
    b.classList.toggle('on', b.dataset.cat === fmt.cat);
    b.setAttribute('aria-selected', b.dataset.cat === fmt.cat);
  });
  const sel = $('#format-select');
  const custom = fmt.cat === 'custom';
  $('#format-select-wrap').hidden = custom;
  $('#custom-size').hidden = !custom;
  if (fmt.cat === 'screen') {
    const s = screenSize();
    sel.innerHTML = '';
    sel.append(new Option(`Dieser Bildschirm — ${s.w} × ${s.h}`, 0));
    sel.disabled = true;
  } else if (!custom) {
    sel.disabled = false;
    sel.replaceChildren(...FORMATS[fmt.cat].map((f, i) => new Option(`${f.name} — ${f.w} × ${f.h}`, i)));
    sel.value = fmt.idx[fmt.cat] ?? 0;
  } else {
    $('#custom-w').value = fmt.custom.w;
    $('#custom-h').value = fmt.custom.h;
  }
  $$('#scale-seg button').forEach((b) => b.classList.toggle('on', +b.dataset.v === fmt.scale));
  $$('#type-seg button').forEach((b) => b.classList.toggle('on', b.dataset.v === fmt.type));
  $('#quality-wrap').hidden = fmt.type === 'image/png';
  $('#quality').value = fmt.quality;
  $('#quality-out').textContent = Math.round(fmt.quality * 100);
  setFill($('#quality'));

  const { w, h } = outputSize();
  const portrait = h > w;
  const phoneLike = fmt.cat === 'mobile' || (fmt.cat === 'screen' && isTouch && Math.min(screen.width, screen.height) < 600);
  canvas.classList.toggle('is-phone', phoneLike && portrait);
  canvas.classList.toggle('is-tablet', (fmt.cat === 'tablet' || (fmt.cat === 'screen' && isTouch && !phoneLike)) && !phoneLike);
  const typeName = { 'image/png': 'PNG', 'image/jpeg': 'JPG', 'image/webp': 'WebP' }[fmt.type];
  $('#download-meta').textContent = `${typeName} · ${w}×${h} · ${ratioLabel(w, h)}`;
  store.set('nachgluehen-format', fmt);
  layoutPreview();
  updateHints();
}

function updateHints() {
  const { w, h } = outputSize();
  const mp = (w * h) / 1e6;
  const hints = [];
  if (mp > 16.7) hints.push(`${mp.toFixed(1)} MP – Safari auf iPhone/iPad kann so große Bilder evtl. nicht erzeugen.`);
  if (fmt.type === 'image/png' && state.grain > 0.04 && mp > 6) hints.push('Tipp: Mit Körnung werden PNGs sehr groß – JPG mit 95 % ist ein Bruchteil davon.');
  $('#format-hint').textContent = hints.join(' ');
}

$('#format-select').addEventListener('change', (e) => {
  fmt.idx[fmt.cat] = +e.target.value;
  syncFormat();
});
for (const id of ['custom-w', 'custom-h']) {
  $(`#${id}`).addEventListener('change', (e) => {
    const v = Math.round(clamp(+e.target.value || 0, 64, 16384));
    e.target.value = v;
    fmt.custom[id === 'custom-w' ? 'w' : 'h'] = v;
    syncFormat();
  });
}
$('#btn-rotate').addEventListener('click', () => {
  if (fmt.cat === 'custom') {
    fmt.custom = { w: fmt.custom.h, h: fmt.custom.w };
  } else {
    fmt.rotated = !fmt.rotated;
  }
  syncFormat();
});
$$('#scale-seg button').forEach((b) => b.addEventListener('click', () => {
  fmt.scale = +b.dataset.v;
  syncFormat();
}));
$$('#type-seg button').forEach((b) => b.addEventListener('click', () => {
  if (b.disabled) return;
  fmt.type = b.dataset.v;
  syncFormat();
}));
$('#quality').addEventListener('input', (e) => {
  fmt.quality = +e.target.value;
  $('#quality-out').textContent = Math.round(fmt.quality * 100);
  setFill(e.target);
  store.set('nachgluehen-format', fmt);
});

// Safari kann (Stand 2025) kein WebP aus einem Canvas erzeugen
(() => {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  if (!c.toDataURL('image/webp').startsWith('data:image/webp')) {
    const b = $('#type-seg [data-v="image/webp"]');
    b.disabled = true;
    b.title = 'Dieser Browser kann kein WebP erzeugen';
    b.style.opacity = 0.35;
    if (fmt.type === 'image/webp') fmt.type = 'image/png';
  }
})();

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

async function download() {
  if (!renderer) return toast('Ohne WebGL2 ist kein Export möglich.');
  const btn = $('#btn-download');
  const bar = $('#download-progress');
  const { w, h } = outputSize();
  if (w * h > 140e6) return toast('Das ist zu groß für den Browser (max. ca. 140 Megapixel).');
  btn.classList.add('busy');
  $('.download-title').textContent = 'Rendere …';
  bar.style.width = '0';
  let out;
  try {
    out = await renderFull(clone(state), w, h, (p) => { bar.style.width = `${p * 100}%`; });
    $('.download-title').textContent = 'Kodiere …';
    const blob = await new Promise((res, rej) => {
      out.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht kodiert werden – Auflösung zu groß?'))), fmt.type, fmt.quality);
    });
    const name = `nachgluehen-${state.mode}-${w}x${h}-${state.seed}.${EXT[blob.type] ?? 'png'}`;
    if (blob.type !== fmt.type) toast(`Dein Browser unterstützt ${EXT[fmt.type].toUpperCase()} nicht – als ${EXT[blob.type]?.toUpperCase()} gespeichert.`);

    // Auf Smartphones das Teilen-Menü anbieten (z. B. „In Fotos sichern“)
    const file = new File([blob], name, { type: blob.type });
    if (isTouch && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    toast(`${name} (${(blob.size / 1e6).toFixed(1)} MB) gespeichert.`);
  } catch (err) {
    toast(`Export fehlgeschlagen: ${err.message}`);
  } finally {
    if (out) { out.width = 0; out.height = 0; }
    btn.classList.remove('busy');
    $('.download-title').textContent = 'Herunterladen';
    bar.style.width = '0';
  }
}
$('#btn-download').addEventListener('click', download);

// ---------- Toast ----------
let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

// ---------- Start ----------
buildControls();
buildPalettes();
buildTabs();
buildLooks();
syncFormat();
syncAll();
