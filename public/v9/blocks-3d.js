/* LRDL v9 - Interactive 3D Model Viewer Pack
   Registers `model3d` (plus aliases `mesh-viewer`, `stl-viewer`, `obj-viewer`)
   via LRDL9.register() and lazy-loads vendored Three.js only when near viewport.
   Supports Binary/ASCII STL, Wavefront OBJ, ASCII PLY, procedural demos, and
   local drag-and-drop / file picker inspection. Zero external CDNs. */

import { register } from "./blocks.js";
import { DS } from "./runtime.js";
import { esc, clsx, num, safeHref } from "./helpers.js";

/* ── Lazy vendored Three.js loader ─────────────────────────────────────── */
let threePromise = null;
const loadThree = () => {
  if (!threePromise) {
    const url = new URL("../vendor/three/three.module.js", import.meta.url).href;
    threePromise = import(url).catch((err) => {
      threePromise = null;
      throw err;
    });
  }
  return threePromise;
};

/* ── Theme colour reader ───────────────────────────────────────────────── */
const readTokens = (el) => {
  const cs = getComputedStyle(el || document.documentElement);
  const pick = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
  return {
    mint: pick("--mint", "#8fe3b1"),
    ink: pick("--ink", "#1e1a15"),
    rust: pick("--rust", "#d65d3b"),
    paper: pick("--paper", "#fbf6ec"),
    sun: pick("--sun", "#f7c85c"),
  };
};

/* ── 3D Format Parsers (STL, OBJ, PLY) ─────────────────────────────────── */
function parseSTL(THREE, buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  /* Reliable binary vs ASCII check: binary STL is 84 + 50 * triCount bytes */
  let isBinary = false;
  if (bytes.byteLength >= 84) {
    const triCount = view.getUint32(80, true);
    if (84 + triCount * 50 === bytes.byteLength && triCount > 0) {
      isBinary = true;
    }
  }

  if (isBinary) {
    const triCount = view.getUint32(80, true);
    const positions = new Float32Array(triCount * 9);
    const normals = new Float32Array(triCount * 9);
    let offset = 84;
    let p = 0;
    for (let i = 0; i < triCount; i++) {
      const nx = view.getFloat32(offset, true);
      const ny = view.getFloat32(offset + 4, true);
      const nz = view.getFloat32(offset + 8, true);
      offset += 12;
      for (let v = 0; v < 3; v++) {
        positions[p] = view.getFloat32(offset, true);
        positions[p + 1] = view.getFloat32(offset + 4, true);
        positions[p + 2] = view.getFloat32(offset + 8, true);
        normals[p] = nx;
        normals[p + 1] = ny;
        normals[p + 2] = nz;
        offset += 12;
        p += 3;
      }
      offset += 2; /* attribute byte count */
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geo.computeVertexNormals();
    return geo;
  }

  /* ASCII STL */
  const text = new TextDecoder("utf-8").decode(bytes);
  const verts = [];
  const re = /vertex\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    verts.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
  }
  if (verts.length < 9) throw new Error("Empty or invalid STL file");
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

function parseOBJ(THREE, text) {
  const srcVerts = [];
  const srcNorms = [];
  const outPos = [];
  const outNorm = [];
  let hasAllNormals = true;

  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith("#")) continue;
    const parts = line.split(/\s+/);
    const head = parts[0];
    if (head === "v" && parts.length >= 4) {
      srcVerts.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
    } else if (head === "vn" && parts.length >= 4) {
      srcNorms.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
    } else if (head === "f" && parts.length >= 4) {
      const vCount = srcVerts.length / 3;
      const nCount = srcNorms.length / 3;
      const face = [];
      for (let j = 1; j < parts.length; j++) {
        const segs = parts[j].split("/");
        let vi = parseInt(segs[0], 10);
        if (Number.isNaN(vi)) continue;
        vi = vi < 0 ? vCount + vi : vi - 1;
        let ni = -1;
        if (segs.length >= 3 && segs[2]) {
          ni = parseInt(segs[2], 10);
          ni = ni < 0 ? nCount + ni : ni - 1;
        }
        face.push([vi, ni]);
      }
      /* Fan triangulation for triangles, quads, and n-gons */
      for (let j = 1; j < face.length - 1; j++) {
        const tri = [face[0], face[j], face[j + 1]];
        for (let k = 0; k < 3; k++) {
          const [vi, ni] = tri[k];
          const vo = vi * 3;
          if (vo < 0 || vo + 2 >= srcVerts.length) continue;
          outPos.push(srcVerts[vo], srcVerts[vo + 1], srcVerts[vo + 2]);
          if (ni >= 0 && ni * 3 + 2 < srcNorms.length) {
            const no = ni * 3;
            outNorm.push(srcNorms[no], srcNorms[no + 1], srcNorms[no + 2]);
          } else {
            hasAllNormals = false;
          }
        }
      }
    }
  }

  if (outPos.length < 9) throw new Error("No faces found in OBJ file");
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(outPos, 3));
  if (hasAllNormals && outNorm.length === outPos.length) {
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(outNorm, 3));
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

function parsePLY(THREE, text) {
  const lines = text.split(/\r?\n/);
  let lineIdx = 0;
  let vertexCount = 0;
  let faceCount = 0;
  let currentElem = "";
  let propIdx = 0;
  let xCol = 0;
  let yCol = 1;
  let zCol = 2;

  for (; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx].trim();
    if (!line) continue;
    if (line === "end_header") {
      lineIdx++;
      break;
    }
    const parts = line.split(/\s+/);
    if (parts[0] === "format" && parts[1] && !parts[1].startsWith("ascii")) {
      throw new Error("Binary PLY is not supported; use ASCII PLY, STL, or OBJ.");
    } else if (parts[0] === "element") {
      currentElem = parts[1];
      propIdx = 0;
      if (currentElem === "vertex") vertexCount = parseInt(parts[2], 10) || 0;
      else if (currentElem === "face") faceCount = parseInt(parts[2], 10) || 0;
    } else if (parts[0] === "property" && currentElem === "vertex" && parts[1] !== "list") {
      const name = parts[parts.length - 1];
      if (name === "x") xCol = propIdx;
      else if (name === "y") yCol = propIdx;
      else if (name === "z") zCol = propIdx;
      propIdx++;
    }
  }

  if (vertexCount <= 0) throw new Error("No vertices found in PLY file");

  const verts = new Float32Array(vertexCount * 3);
  let readVerts = 0;
  while (readVerts < vertexCount && lineIdx < lines.length) {
    const line = lines[lineIdx++].trim();
    if (!line) continue;
    const p = line.split(/\s+/);
    verts[readVerts * 3] = parseFloat(p[xCol]) || 0;
    verts[readVerts * 3 + 1] = parseFloat(p[yCol]) || 0;
    verts[readVerts * 3 + 2] = parseFloat(p[zCol]) || 0;
    readVerts++;
  }

  const outPos = [];
  let readFaces = 0;
  while (readFaces < faceCount && lineIdx < lines.length) {
    const line = lines[lineIdx++].trim();
    if (!line) continue;
    const p = line.split(/\s+/);
    const n = parseInt(p[0], 10) || 0;
    if (n >= 3 && p.length >= n + 1) {
      const idx = [];
      for (let k = 0; k < n; k++) idx.push(parseInt(p[k + 1], 10));
      for (let j = 1; j < n - 1; j++) {
        const tri = [idx[0], idx[j], idx[j + 1]];
        for (let k = 0; k < 3; k++) {
          const vo = tri[k] * 3;
          if (vo >= 0 && vo + 2 < verts.length) {
            outPos.push(verts[vo], verts[vo + 1], verts[vo + 2]);
          }
        }
      }
    }
    readFaces++;
  }

  if (outPos.length < 9) throw new Error("No faces found in ASCII PLY file");
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(outPos, 3));
  geo.computeVertexNormals();
  return geo;
}

function parseBufferByExt(THREE, buffer, ext) {
  const clean = String(ext || "").toLowerCase().replace(/^\./, "");
  if (clean === "stl") return parseSTL(THREE, buffer);
  const text = new TextDecoder("utf-8").decode(new Uint8Array(buffer));
  if (clean === "obj") return parseOBJ(THREE, text);
  if (clean === "ply") return parsePLY(THREE, text);
  /* Fallback sniff */
  const head = text.slice(0, 64).trim();
  if (head.startsWith("ply")) return parsePLY(THREE, text);
  if (/^(v\s|f\s|o\s|g\s|#)/m.test(head)) return parseOBJ(THREE, text);
  return parseSTL(THREE, buffer);
}

/* ── Procedural Demo Geometries ────────────────────────────────────────── */
function buildProceduralGeometry(THREE, kind) {
  const k = String(kind || "torus-knot").toLowerCase().trim();

  if (k === "geodesic" || k === "icosahedron") {
    return {
      geo: new THREE.IcosahedronGeometry(1.3, 2),
      label: "Geodesic Sphere",
    };
  }

  if (k === "gear" || k === "lathe") {
    const teeth = 14;
    const outerR = 1.25;
    const rootR = 0.98;
    const boreR = 0.36;
    const shape = new THREE.Shape();
    const step = (Math.PI * 2) / teeth;

    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.2;
      const a2 = a0 + step * 0.32;
      const a3 = a0 + step * 0.62;
      const a4 = a0 + step * 0.74;
      const p0x = Math.cos(a0) * rootR;
      const p0y = Math.sin(a0) * rootR;
      if (i === 0) shape.moveTo(p0x, p0y);
      else shape.lineTo(p0x, p0y);
      shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
      shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
      shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
    }
    shape.closePath();

    const hole = new THREE.Path();
    hole.absarc(0, 0, boreR, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 2,
      curveSegments: 16,
    });
    geo.rotateX(Math.PI / 2);
    return { geo, label: "Spur Gear" };
  }

  if (k === "helix") {
    class HelixCurve extends THREE.Curve {
      getPoint(t, optionalTarget = new THREE.Vector3()) {
        const turns = 3.2;
        const angle = t * Math.PI * 2 * turns;
        const radius = 0.85;
        const height = 2.4;
        return optionalTarget.set(
          Math.cos(angle) * radius,
          (t - 0.5) * height,
          Math.sin(angle) * radius,
        );
      }
    }
    const geo = new THREE.TubeGeometry(new HelixCurve(), 180, 0.16, 20, false);
    return { geo, label: "Helix Coil" };
  }

  if (k === "cube") {
    const s = 1.4;
    const r = 0.22;
    const half = s / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-half + r, -half);
    shape.lineTo(half - r, -half);
    shape.quadraticCurveTo(half, -half, half, -half + r);
    shape.lineTo(half, half - r);
    shape.quadraticCurveTo(half, half, half - r, half);
    shape.lineTo(-half + r, half);
    shape.quadraticCurveTo(-half, half, -half, half - r);
    shape.lineTo(-half, -half + r);
    shape.quadraticCurveTo(-half, -half, -half + r, -half);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: s - r * 2,
      bevelEnabled: true,
      bevelThickness: r,
      bevelSize: r,
      bevelSegments: 5,
      curveSegments: 12,
    });
    return { geo, label: "Beveled Cube" };
  }

  /* Default: torus-knot */
  return {
    geo: new THREE.TorusKnotGeometry(0.95, 0.3, 160, 28, 2, 3),
    label: "Torus Knot",
  };
}

/* ── Block Renderer ────────────────────────────────────────────────────── */
function renderModel3D(o) {
  const src = o.src ? safeHref(o.src, "") : "";
  const demo = o.demo || (src ? "" : "torus-knot");
  const title = o.title || (src ? src.split("/").pop() : "") || "3D Model";
  const height = Math.round(num(o.height, 440, 240, 960));
  const initShading = ["solid", "wireframe", "normals", "xray"].includes(o.shading) ? o.shading : "solid";
  const initLighting = ["studio", "warm", "dramatic"].includes(o.lighting) ? o.lighting : "studio";
  const initCam = ["iso", "front", "side", "top"].includes(o.camera) ? o.camera : "iso";
  const initSpin = String(o.spin || "").toLowerCase() === "true" || o.spin === "1";
  const initGrid = String(o.grid ?? "true").toLowerCase() !== "false";
  const initAxes = String(o.axes || "").toLowerCase() === "true" || o.axes === "1";

  const btn = (attrName, val, label, pressed = false, extra = "") =>
    `<button class="m3d-btn${extra ? ` ${extra}` : ""}" type="button" data-haptic="off" data-m3d-${attrName}="${esc(val)}" aria-pressed="${pressed ? "true" : "false"}">${esc(label)}</button>`;

  return `<figure class="${clsx(o, "m3d")}" data-model3d`
    + (src ? ` data-src="${esc(src)}"` : "")
    + (demo ? ` data-demo="${esc(demo)}"` : "")
    + ` data-title="${esc(title)}"`
    + ` data-shading="${esc(initShading)}"`
    + ` data-lighting="${esc(initLighting)}"`
    + ` data-camera="${esc(initCam)}"`
    + ` data-spin="${initSpin ? "true" : "false"}"`
    + ` data-grid="${initGrid ? "true" : "false"}"`
    + ` data-axes="${initAxes ? "true" : "false"}"`
    + ` style="--m3d-h:${height}px">`
    + `<div class="m3d-head">`
    + `<div class="m3d-title-wrap"><strong class="m3d-title" data-m3d-name>${esc(title)}</strong><span class="m3d-hint">Drag to orbit · Shift/Right-drag pan · Scroll zoom · Dbl-click reset</span></div>`
    + `<div class="m3d-head-acts">`
    + `<input class="m3d-file" type="file" accept=".stl,.obj,.ply" data-m3d-file aria-label="Open 3D model file">`
    + `<button class="m3d-btn m3d-btn-accent" type="button" data-haptic="off" data-m3d-open>Open file</button>`
    + `<button class="m3d-btn" type="button" data-haptic="off" data-m3d-shot title="Export PNG screenshot">PNG</button>`
    + `<button class="m3d-btn" type="button" data-haptic="off" data-m3d-fs aria-pressed="false" title="Toggle fullscreen">Fullscreen</button>`
    + `</div></div>`
    + `<div class="m3d-stage" data-m3d-stage>`
    + `<canvas class="m3d-canvas" data-m3d-canvas tabindex="0" role="img" aria-label="${esc(title)} interactive 3D viewport"></canvas>`
    + `<div class="m3d-sheen" aria-hidden="true"></div>`
    + `<div class="m3d-hud" data-m3d-hud aria-live="polite">`
    + `<span class="m3d-hud-name" data-m3d-hud-name>${esc(title)}</span>`
    + `<span class="m3d-hud-stat" data-m3d-hud-stats>Loading…</span>`
    + `<span class="m3d-hud-dim" data-m3d-hud-dims></span>`
    + `</div>`
    + `<div class="m3d-quick" data-m3d-quick>`
    + `<button class="m3d-btn m3d-qbtn" type="button" data-haptic="off" data-m3d-reset title="Reset view (R)" aria-label="Reset view">Reset</button>`
    + `<button class="m3d-btn m3d-qbtn" type="button" data-haptic="off" data-m3d-toggle="spin" aria-pressed="${initSpin ? "true" : "false"}" title="Toggle spin (Space)">Spin</button>`
    + `</div>`
    + `<div class="m3d-kbd-bar" aria-hidden="true"><kbd>1–4</kbd> View · <kbd>W</kbd> Wire · <kbd>R</kbd> Reset · <kbd>Space</kbd> Spin · <kbd>F</kbd> Full</div>`
    + `<div class="m3d-status" data-m3d-status>Loading 3D engine…</div>`
    + `<div class="m3d-drop" aria-hidden="true"><span>Drop .STL, .OBJ, or .PLY file to inspect</span></div>`
    + `</div>`
    + `<div class="m3d-bar" role="toolbar" aria-label="3D viewer controls">`
    + `<div class="m3d-group" role="group" aria-label="Camera presets">`
    + `<span class="m3d-glabel">View</span>`
    + btn("cam", "iso", "Iso", initCam === "iso")
    + btn("cam", "front", "Front", initCam === "front")
    + btn("cam", "side", "Side", initCam === "side")
    + btn("cam", "top", "Top", initCam === "top")
    + `</div>`
    + `<div class="m3d-group" role="group" aria-label="Shading mode">`
    + `<span class="m3d-glabel">Shade</span>`
    + btn("shade", "solid", "Solid", initShading === "solid")
    + btn("shade", "wireframe", "Wireframe", initShading === "wireframe")
    + btn("shade", "normals", "Normals", initShading === "normals")
    + btn("shade", "xray", "X-Ray", initShading === "xray")
    + `</div>`
    + `<div class="m3d-group" role="group" aria-label="Lighting preset">`
    + `<span class="m3d-glabel">Light</span>`
    + btn("light", "studio", "Studio", initLighting === "studio")
    + btn("light", "warm", "Warm", initLighting === "warm")
    + btn("light", "dramatic", "Dramatic", initLighting === "dramatic")
    + `</div>`
    + `<div class="m3d-group m3d-group-toggles" role="group" aria-label="Display toggles">`
    + btn("toggle", "spin", "Spin", initSpin)
    + btn("toggle", "grid", "Grid", initGrid)
    + btn("toggle", "axes", "Axes", initAxes)
    + `</div>`
    + `</div>`
    + (o.caption ? `<figcaption class="m3d-cap">${esc(o.caption)}</figcaption>` : "")
    + `</figure>`;
}

const pack = {
  model3d: renderModel3D,
  "mesh-viewer": renderModel3D,
  "stl-viewer": renderModel3D,
  "obj-viewer": renderModel3D,
};

register(pack);

/* ── Viewer Instance Controller ────────────────────────────────────────── */
function mountViewer(fig) {
  const stage = fig.querySelector("[data-m3d-stage]");
  const canvas = fig.querySelector("[data-m3d-canvas]");
  const statusEl = fig.querySelector("[data-m3d-status]");
  const nameTitleEl = fig.querySelector("[data-m3d-name]");
  const hudNameEl = fig.querySelector("[data-m3d-hud-name]");
  const hudStatsEl = fig.querySelector("[data-m3d-hud-stats]");
  const hudDimsEl = fig.querySelector("[data-m3d-hud-dims]");
  const fileInput = fig.querySelector("[data-m3d-file]");

  if (!stage || !canvas) return;

  const setStatus = (msg, isError = false) => {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.hidden = !msg;
    statusEl.classList.toggle("is-error", isError);
  };

  setStatus("Loading 3D engine…");

  loadThree().then((THREE) => {
    if (!fig.isConnected) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      });
    } catch {
      setStatus("WebGL is unavailable in this browser.", true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 16 / 10, 0.05, 200);

    /* Lighting rig */
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.0);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.8);
    const rimLight = new THREE.DirectionalLight(0xffffff, 0.7);
    scene.add(hemiLight, keyLight, fillLight, rimLight);

    /* Model & helpers container */
    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    let activeMesh = null;
    let xrayOverlay = null;
    let gridHelper = null;
    let axesHelper = null;

    /* State */
    let shadingMode = fig.dataset.shading || "solid";
    let lightingMode = fig.dataset.lighting || "studio";
    let autoSpin = fig.dataset.spin === "true" && !DS.reduced();
    let showGrid = fig.dataset.grid !== "false";
    let showAxes = fig.dataset.axes === "true";
    let currentLabel = fig.dataset.title || "3D Model";
    let modelHalfY = 1;
    let modelRadius = 1.8;

    /* Orbit / pan / zoom state with inertia damping */
    const CAM_PRESETS = {
      iso: { theta: Math.PI * 0.25, phi: Math.PI * 0.34 },
      front: { theta: 0, phi: Math.PI * 0.5 },
      side: { theta: Math.PI * 0.5, phi: Math.PI * 0.5 },
      top: { theta: 0, phi: 0.03 },
    };

    const startPreset = CAM_PRESETS[fig.dataset.camera] || CAM_PRESETS.iso;
    let theta = startPreset.theta;
    let phi = startPreset.phi;
    let radius = 4.2;
    const target = new THREE.Vector3(0, 0, 0);

    let tTheta = theta;
    let tPhi = phi;
    let tRadius = radius;
    const tTarget = new THREE.Vector3(0, 0, 0);

    let visible = true;
    let rafId = 0;
    let dirty = true;
    let disposed = false;

    const clampPhi = (v) => Math.max(0.03, Math.min(Math.PI - 0.03, v));
    const clampRadius = (v) => Math.max(modelRadius * 0.45, Math.min(modelRadius * 12, v));

    /* Sync toggle button aria-pressed states */
    const syncButtons = () => {
      fig.querySelectorAll("[data-m3d-shade]").forEach((b) => {
        b.setAttribute("aria-pressed", String(b.dataset.m3dShade === shadingMode));
      });
      fig.querySelectorAll("[data-m3d-light]").forEach((b) => {
        b.setAttribute("aria-pressed", String(b.dataset.m3dLight === lightingMode));
      });
      const spinBtn = fig.querySelector('[data-m3d-toggle="spin"]');
      const gridBtn = fig.querySelector('[data-m3d-toggle="grid"]');
      const axesBtn = fig.querySelector('[data-m3d-toggle="axes"]');
      if (spinBtn) spinBtn.setAttribute("aria-pressed", String(autoSpin));
      if (gridBtn) gridBtn.setAttribute("aria-pressed", String(showGrid));
      if (axesBtn) axesBtn.setAttribute("aria-pressed", String(showAxes));
    };

    /* Apply lighting preset */
    const applyLighting = (preset) => {
      lightingMode = preset;
      if (preset === "warm") {
        hemiLight.color.setHex(0xfff1d6);
        hemiLight.groundColor.setHex(0x6b4f3a);
        hemiLight.intensity = 1.1;
        keyLight.color.setHex(0xffd296);
        keyLight.intensity = 2.6;
        keyLight.position.set(4, 6, 4);
        fillLight.color.setHex(0x9fc4e8);
        fillLight.intensity = 0.7;
        fillLight.position.set(-4, 2, -2);
        rimLight.color.setHex(0xffb56b);
        rimLight.intensity = 1.1;
        rimLight.position.set(-2, 4, -5);
      } else if (preset === "dramatic") {
        hemiLight.color.setHex(0xd8e2f0);
        hemiLight.groundColor.setHex(0x1b1a1f);
        hemiLight.intensity = 0.35;
        keyLight.color.setHex(0xffffff);
        keyLight.intensity = 3.2;
        keyLight.position.set(5, 3.5, 2.5);
        fillLight.color.setHex(0x526b99);
        fillLight.intensity = 0.35;
        fillLight.position.set(-5, -2, 3);
        rimLight.color.setHex(0xff8a5c);
        rimLight.intensity = 2.4;
        rimLight.position.set(-3, 5, -5);
      } else {
        /* studio */
        hemiLight.color.setHex(0xffffff);
        hemiLight.groundColor.setHex(0x7c766d);
        hemiLight.intensity = 1.15;
        keyLight.color.setHex(0xffffff);
        keyLight.intensity = 2.1;
        keyLight.position.set(4, 6, 5);
        fillLight.color.setHex(0xeef4ff);
        fillLight.intensity = 0.95;
        fillLight.position.set(-5, 3, 2);
        rimLight.color.setHex(0xffffff);
        rimLight.intensity = 0.85;
        rimLight.position.set(0, 4, -6);
      }
      syncButtons();
      requestDraw();
    };

    /* Build material for current shading mode & theme tokens */
    const createMaterial = () => {
      const tok = readTokens(fig);
      if (shadingMode === "normals") {
        return new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
      }
      if (shadingMode === "wireframe") {
        return new THREE.MeshStandardMaterial({
          color: new THREE.Color(tok.ink),
          emissive: new THREE.Color(tok.rust),
          emissiveIntensity: 0.2,
          roughness: 0.6,
          metalness: 0.1,
          wireframe: true,
        });
      }
      if (shadingMode === "xray") {
        return new THREE.MeshStandardMaterial({
          color: new THREE.Color(tok.mint),
          emissive: new THREE.Color(tok.rust),
          emissiveIntensity: 0.18,
          roughness: 0.25,
          metalness: 0.05,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
      }
      /* solid */
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(tok.mint),
        roughness: 0.42,
        metalness: 0.18,
        side: THREE.DoubleSide,
      });
    };

    const rebuildHelpers = () => {
      const tok = readTokens(fig);
      if (gridHelper) {
        scene.remove(gridHelper);
        gridHelper.geometry?.dispose?.();
        if (Array.isArray(gridHelper.material)) gridHelper.material.forEach((m) => m.dispose());
        else gridHelper.material?.dispose?.();
        gridHelper = null;
      }
      if (axesHelper) {
        scene.remove(axesHelper);
        axesHelper.geometry?.dispose?.();
        axesHelper.material?.dispose?.();
        axesHelper = null;
      }

      const gridSize = Math.max(4, Math.ceil(modelRadius * 3.2));
      const cCenter = new THREE.Color(tok.rust);
      const cGrid = new THREE.Color(tok.ink);
      gridHelper = new THREE.GridHelper(gridSize, 16, cCenter, cGrid);
      gridHelper.position.y = -modelHalfY - 0.02;
      if (gridHelper.material) {
        gridHelper.material.transparent = true;
        gridHelper.material.opacity = 0.28;
      }
      gridHelper.visible = showGrid;
      scene.add(gridHelper);

      axesHelper = new THREE.AxesHelper(modelRadius * 1.15);
      axesHelper.position.y = -modelHalfY;
      axesHelper.visible = showAxes;
      scene.add(axesHelper);
    };

    const applyShading = (mode) => {
      shadingMode = mode;
      if (activeMesh) {
        const oldMat = activeMesh.material;
        activeMesh.material = createMaterial();
        oldMat?.dispose?.();
      }
      if (xrayOverlay) {
        xrayOverlay.visible = shadingMode === "xray";
        const tok = readTokens(fig);
        xrayOverlay.material.color.set(tok.ink);
      }
      syncButtons();
      requestDraw();
    };

    const applyThemeColors = () => {
      if (disposed) return;
      applyShading(shadingMode);
      rebuildHelpers();
      requestDraw();
    };

    /* Set active geometry, normalize scale, center, update HUD */
    const setGeometry = (geo, label) => {
      /* Compute original bounds before normalizing */
      geo.computeBoundingBox();
      const rawBox = geo.boundingBox;
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);

      /* Center & normalize so largest dimension is ~2.4 units */
      const center = new THREE.Vector3();
      rawBox.getCenter(center);
      geo.translate(-center.x, -center.y, -center.z);

      const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z) || 1;
      const scale = 2.4 / maxDim;
      geo.scale(scale, scale, scale);
      geo.computeBoundingBox();
      geo.computeBoundingSphere();

      if (!geo.getAttribute("normal")) geo.computeVertexNormals();

      const normSize = new THREE.Vector3();
      geo.boundingBox.getSize(normSize);
      modelHalfY = normSize.y / 2;
      modelRadius = geo.boundingSphere?.radius || 1.5;

      /* Dispose old mesh */
      if (activeMesh) {
        modelGroup.remove(activeMesh);
        activeMesh.geometry?.dispose?.();
        activeMesh.material?.dispose?.();
        activeMesh = null;
      }
      if (xrayOverlay) {
        modelGroup.remove(xrayOverlay);
        xrayOverlay.material?.dispose?.();
        xrayOverlay = null;
      }

      const mat = createMaterial();
      activeMesh = new THREE.Mesh(geo, mat);
      modelGroup.add(activeMesh);

      const tok = readTokens(fig);
      const wireMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(tok.ink),
        wireframe: true,
        transparent: true,
        opacity: 0.22,
      });
      xrayOverlay = new THREE.Mesh(geo, wireMat);
      xrayOverlay.visible = shadingMode === "xray";
      modelGroup.add(xrayOverlay);

      rebuildHelpers();

      /* Update HUD */
      const posAttr = geo.getAttribute("position");
      const vertCount = posAttr ? posAttr.count : 0;
      const triCount = geo.index ? Math.round(geo.index.count / 3) : Math.round(vertCount / 3);
      currentLabel = label || currentLabel;
      if (nameTitleEl) nameTitleEl.textContent = currentLabel;
      if (hudNameEl) hudNameEl.textContent = currentLabel;
      if (hudStatsEl) hudStatsEl.textContent = `${vertCount.toLocaleString()} verts · ${triCount.toLocaleString()} tris`;
      if (hudDimsEl) {
        const f = (n) => (Math.abs(n) >= 100 ? n.toFixed(0) : n.toFixed(1));
        hudDimsEl.textContent = `${f(rawSize.x)} × ${f(rawSize.y)} × ${f(rawSize.z)}`;
      }
      canvas.setAttribute("aria-label", `${currentLabel}, ${triCount.toLocaleString()} triangles, interactive 3D viewport`);

      /* Fit camera */
      tRadius = clampRadius(modelRadius * 3.15);
      radius = tRadius;
      tTarget.set(0, 0, 0);
      target.set(0, 0, 0);
      camera.near = Math.max(0.01, modelRadius / 100);
      camera.far = Math.max(80, modelRadius * 40);
      camera.updateProjectionMatrix();

      setStatus("");
      requestDraw();
    };

    /* Camera preset transition */
    const setCameraPreset = (presetName, instant = false) => {
      const p = CAM_PRESETS[presetName] || CAM_PRESETS.iso;
      tTheta = p.theta;
      tPhi = clampPhi(p.phi);
      tRadius = clampRadius(modelRadius * 3.15);
      tTarget.set(0, 0, 0);
      if (instant || DS.reduced()) {
        theta = tTheta;
        phi = tPhi;
        radius = tRadius;
        target.copy(tTarget);
      }
      fig.querySelectorAll("[data-m3d-cam]").forEach((b) => {
        b.setAttribute("aria-pressed", String(b.dataset.m3dCam === presetName));
      });
      requestDraw();
    };

    const clearCamPresetHighlight = () => {
      fig.querySelectorAll("[data-m3d-cam]").forEach((b) => b.setAttribute("aria-pressed", "false"));
    };

    /* Render & animation loop */
    const updateSize = () => {
      if (disposed) return;
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      dirty = true;
    };

    const renderFrame = () => {
      const sinPhi = Math.sin(phi);
      camera.position.set(
        target.x + radius * sinPhi * Math.sin(theta),
        target.y + radius * Math.cos(phi),
        target.z + radius * sinPhi * Math.cos(theta),
      );
      camera.lookAt(target);
      renderer.render(scene, camera);
    };

    const tick = () => {
      rafId = 0;
      if (disposed || !visible) return;

      const reduced = DS.reduced();
      if (autoSpin && !reduced) {
        tTheta += 0.008;
      }

      const damp = reduced ? 1 : 0.16;
      const dTheta = tTheta - theta;
      const dPhi = tPhi - phi;
      const dRadius = tRadius - radius;
      const dTargetSq = target.distanceToSquared(tTarget);

      theta += dTheta * damp;
      phi += dPhi * damp;
      radius += dRadius * damp;
      target.lerp(tTarget, damp);

      renderFrame();
      dirty = false;

      const moving =
        (autoSpin && !reduced) ||
        Math.abs(dTheta) > 0.0004 ||
        Math.abs(dPhi) > 0.0004 ||
        Math.abs(dRadius) > 0.0004 ||
        dTargetSq > 0.000001;

      if (moving) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const requestDraw = () => {
      dirty = true;
      if (!rafId && visible && !disposed) {
        rafId = requestAnimationFrame(tick);
      }
    };

    /* Observers: ResizeObserver + IntersectionObserver + Theme MutationObserver */
    const ro = "ResizeObserver" in window ? new ResizeObserver(() => { updateSize(); requestDraw(); }) : null;
    ro?.observe(stage);

    const io = "IntersectionObserver" in window
      ? new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            visible = entry.isIntersecting;
            if (visible && (dirty || autoSpin)) requestDraw();
          });
        }, { threshold: 0 })
      : null;
    io?.observe(stage);

    const mo = new MutationObserver(() => applyThemeColors());
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-palette", "data-contrast", "data-invert"],
    });
    const unsubPrefs = DS.prefs?.onChange ? DS.prefs.onChange(() => applyThemeColors()) : null;

    /* Pointer controls: orbit, Shift/right-drag pan, pinch zoom, double-tap/dblclick reset, desktop sheen */
    const finePtr = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (finePtr()) {
      stage.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const r = stage.getBoundingClientRect();
        if (!r.width || !r.height) return;
        stage.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
        stage.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      }, { passive: true });
      fig.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const b = e.target.closest?.(".m3d-btn");
        if (!b) return;
        const r = b.getBoundingClientRect();
        if (!r.width || !r.height) return;
        b.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
        b.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      }, { passive: true });
    }

    const pointers = new Map();
    let mode = null; /* "orbit" | "pan" */
    let lastX = 0;
    let lastY = 0;
    let lastPinchDist = 0;
    let lastPinchMid = null;
    let pinchLimitHit = false;
    let downX = 0, downY = 0, downTime = 0, movedDuringTap = false;
    let lastTapTime = 0, lastTapX = 0, lastTapY = 0;

    const panByPixels = (dx, dy) => {
      camera.updateMatrixWorld();
      const h = stage.clientHeight || 400;
      const fovRad = (camera.fov * Math.PI) / 180;
      const worldPerPx = (2 * radius * Math.tan(fovRad / 2)) / h;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      tTarget.addScaledVector(right, -dx * worldPerPx);
      tTarget.addScaledVector(up, dy * worldPerPx);
    };

    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    canvas.addEventListener("pointerdown", (e) => {
      canvas.focus({ preventScroll: true });
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      if (pointers.size === 1) {
        mode = (e.button === 2 || e.shiftKey) ? "pan" : "orbit";
        lastX = e.clientX;
        lastY = e.clientY;
        downX = e.clientX;
        downY = e.clientY;
        downTime = performance.now();
        movedDuringTap = false;
      } else if (pointers.size === 2) {
        const pts = [...pointers.values()];
        lastPinchDist = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
        lastPinchMid = [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2];
        pinchLimitHit = false;
      }
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10) movedDuringTap = true;

      if (pointers.size === 2) {
        const pts = [...pointers.values()];
        const dist = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
        const mid = [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2];
        if (lastPinchDist > 0 && dist > 0) {
          const rawR = tRadius * (lastPinchDist / dist);
          const clampedR = clampRadius(rawR);
          if (rawR !== clampedR && !pinchLimitHit) {
            pinchLimitHit = true;
            DS.haptic?.("heavy");
          } else if (rawR === clampedR) {
            pinchLimitHit = false;
          }
          tRadius = clampedR;
        }
        if (lastPinchMid) {
          panByPixels(mid[0] - lastPinchMid[0], mid[1] - lastPinchMid[1]);
        }
        lastPinchDist = dist;
        lastPinchMid = mid;
        clearCamPresetHighlight();
        requestDraw();
        return;
      }

      if (!mode) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      if (mode === "pan") {
        panByPixels(dx, dy);
      } else {
        tTheta -= dx * 0.0085;
        tPhi = clampPhi(tPhi - dy * 0.0085);
      }
      clearCamPresetHighlight();
      requestDraw();
    });

    const endPointer = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size === 1) {
        const [rem] = pointers.values();
        lastX = rem[0];
        lastY = rem[1];
        lastPinchDist = 0;
        lastPinchMid = null;
        pinchLimitHit = false;
      } else if (pointers.size === 0) {
        lastPinchDist = 0;
        lastPinchMid = null;
        pinchLimitHit = false;
        mode = null;
        if (e.pointerType === "touch" && !movedDuringTap && performance.now() - downTime < 260) {
          const now = performance.now();
          if (now - lastTapTime < 280 && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 28) {
            setCameraPreset("iso");
            DS.haptic?.("snap");
            lastTapTime = 0;
          } else {
            lastTapTime = now;
            lastTapX = e.clientX;
            lastTapY = e.clientY;
          }
        }
      }
    };
    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", endPointer);

    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.1 : 0.9;
      tRadius = clampRadius(tRadius * factor);
      clearCamPresetHighlight();
      requestDraw();
    }, { passive: false });

    canvas.addEventListener("dblclick", () => {
      setCameraPreset("iso");
      DS.haptic?.("snap");
    });

    /* Keyboard shortcuts when canvas focused */
    canvas.addEventListener("keydown", (e) => {
      const k = e.key;
      if (k === "ArrowLeft") { e.preventDefault(); tTheta += 0.14; clearCamPresetHighlight(); requestDraw(); }
      else if (k === "ArrowRight") { e.preventDefault(); tTheta -= 0.14; clearCamPresetHighlight(); requestDraw(); }
      else if (k === "ArrowUp") { e.preventDefault(); tPhi = clampPhi(tPhi - 0.12); clearCamPresetHighlight(); requestDraw(); }
      else if (k === "ArrowDown") { e.preventDefault(); tPhi = clampPhi(tPhi + 0.12); clearCamPresetHighlight(); requestDraw(); }
      else if (k === "+" || k === "=") { e.preventDefault(); tRadius = clampRadius(tRadius * 0.88); clearCamPresetHighlight(); requestDraw(); }
      else if (k === "-" || k === "_") { e.preventDefault(); tRadius = clampRadius(tRadius * 1.12); clearCamPresetHighlight(); requestDraw(); }
      else if (k === "1") { e.preventDefault(); setCameraPreset("iso"); }
      else if (k === "2") { e.preventDefault(); setCameraPreset("front"); }
      else if (k === "3") { e.preventDefault(); setCameraPreset("side"); }
      else if (k === "4") { e.preventDefault(); setCameraPreset("top"); }
      else if (k === "r" || k === "R") { e.preventDefault(); setCameraPreset("iso"); }
      else if (k === "f" || k === "F") { e.preventDefault(); fig.querySelector("[data-m3d-fs]")?.click(); }
      else if (k === "w" || k === "W") {
        e.preventDefault();
        applyShading(shadingMode === "wireframe" ? "solid" : "wireframe");
      } else if (k === "g" || k === "G") {
        e.preventDefault();
        showGrid = !showGrid;
        if (gridHelper) gridHelper.visible = showGrid;
        syncButtons();
        requestDraw();
      } else if (k === " ") {
        e.preventDefault();
        autoSpin = !autoSpin;
        syncButtons();
        requestDraw();
      }
    });

    /* Toolbar button delegation with exact semantic haptics */
    fig.addEventListener("click", (e) => {
      const resetBtn = e.target.closest("[data-m3d-reset]");
      if (resetBtn) {
        setCameraPreset("iso");
        DS.haptic?.("snap", resetBtn);
        return;
      }
      const camBtn = e.target.closest("[data-m3d-cam]");
      if (camBtn) {
        setCameraPreset(camBtn.dataset.m3dCam);
        DS.haptic?.("select", camBtn);
        return;
      }
      const shadeBtn = e.target.closest("[data-m3d-shade]");
      if (shadeBtn) {
        applyShading(shadeBtn.dataset.m3dShade);
        DS.haptic?.("select", shadeBtn);
        return;
      }
      const lightBtn = e.target.closest("[data-m3d-light]");
      if (lightBtn) {
        applyLighting(lightBtn.dataset.m3dLight);
        DS.haptic?.("select", lightBtn);
        return;
      }
      const toggleBtn = e.target.closest("[data-m3d-toggle]");
      if (toggleBtn) {
        DS.haptic?.("toggle", toggleBtn);
        const which = toggleBtn.dataset.m3dToggle;
        if (which === "spin") {
          autoSpin = !autoSpin;
        } else if (which === "grid") {
          showGrid = !showGrid;
          if (gridHelper) gridHelper.visible = showGrid;
        } else if (which === "axes") {
          showAxes = !showAxes;
          if (axesHelper) axesHelper.visible = showAxes;
        }
        syncButtons();
        requestDraw();
        return;
      }
      if (e.target.closest("[data-m3d-open]")) {
        fileInput?.click();
        return;
      }
      if (e.target.closest("[data-m3d-shot]")) {
        renderFrame();
        try {
          const url = canvas.toDataURL("image/png");
          const a = document.createElement("a");
          a.href = url;
          const safeName = currentLabel.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-|-$/g, "") || "model";
          a.download = `${safeName}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          DS.toast?.({ text: "Screenshot saved", tone: "ok", ms: 2000 });
        } catch {
          DS.toast?.({ text: "Could not export screenshot", tone: "err", ms: 2400 });
        }
        return;
      }
      if (e.target.closest("[data-m3d-fs]")) {
        if (document.fullscreenElement === fig) {
          document.exitFullscreen?.();
        } else {
          fig.requestFullscreen?.().catch(() => {
            DS.toast?.({ text: "Fullscreen unavailable", ms: 2000 });
          });
        }
      }
    });

    const onFsChange = () => {
      const fsBtn = fig.querySelector("[data-m3d-fs]");
      const isFs = document.fullscreenElement === fig;
      if (fsBtn) fsBtn.setAttribute("aria-pressed", String(isFs));
      updateSize();
      requestDraw();
    };
    document.addEventListener("fullscreenchange", onFsChange);

    /* Local file load (input + drag-and-drop) */
    const loadLocalFile = (file) => {
      if (!file) return;
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      if (!["stl", "obj", "ply"].includes(ext)) {
        setStatus("Unsupported file type. Drop a .stl, .obj, or .ply file.", true);
        DS.toast?.({ text: "Supported formats: .stl, .obj, .ply", tone: "err", ms: 2600 });
        return;
      }
      setStatus(`Reading ${file.name}…`);
      file.arrayBuffer().then((buf) => {
        const geo = parseBufferByExt(THREE, buf, ext);
        setGeometry(geo, file.name);
        setCameraPreset("iso");
        DS.toast?.({ text: `Loaded ${file.name}`, tone: "ok", ms: 2000 });
      }).catch((err) => {
        setStatus(err?.message || "Could not parse 3D file.", true);
      });
    };

    fileInput?.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      if (file) loadLocalFile(file);
      fileInput.value = "";
    });

    let dragDepth = 0;
    stage.addEventListener("dragenter", (e) => {
      e.preventDefault();
      dragDepth++;
      stage.classList.add("is-dragover");
    });
    stage.addEventListener("dragover", (e) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    });
    stage.addEventListener("dragleave", (e) => {
      e.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) stage.classList.remove("is-dragover");
    });
    stage.addEventListener("drop", (e) => {
      e.preventDefault();
      dragDepth = 0;
      stage.classList.remove("is-dragover");
      const file = e.dataTransfer?.files?.[0];
      if (file) loadLocalFile(file);
    });

    /* Initial lighting, size, and model load */
    applyLighting(lightingMode);
    updateSize();
    syncButtons();

    const src = fig.dataset.src;
    if (src) {
      setStatus("Fetching model…");
      const ext = src.split("?")[0].split("#")[0].split(".").pop()?.toLowerCase() || "stl";
      fetch(src)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.arrayBuffer();
        })
        .then((buf) => {
          if (disposed) return;
          const geo = parseBufferByExt(THREE, buf, ext);
          setGeometry(geo, fig.dataset.title || src.split("/").pop());
        })
        .catch((err) => {
          if (disposed) return;
          setStatus(`Could not load model (${err?.message || "network error"}). Drop a local .stl, .obj, or .ply file to inspect.`, true);
        });
    } else {
      const { geo, label } = buildProceduralGeometry(THREE, fig.dataset.demo || "torus-knot");
      setGeometry(geo, fig.dataset.title || label);
    }

    /* Cleanup hook */
    fig.__m3dDispose = () => {
      if (disposed) return;
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      mo.disconnect();
      unsubPrefs?.();
      document.removeEventListener("fullscreenchange", onFsChange);
      if (activeMesh) {
        activeMesh.geometry?.dispose?.();
        activeMesh.material?.dispose?.();
      }
      if (xrayOverlay) xrayOverlay.material?.dispose?.();
      if (gridHelper) {
        gridHelper.geometry?.dispose?.();
        if (Array.isArray(gridHelper.material)) gridHelper.material.forEach((m) => m.dispose());
        else gridHelper.material?.dispose?.();
      }
      if (axesHelper) {
        axesHelper.geometry?.dispose?.();
        axesHelper.material?.dispose?.();
      }
      renderer.dispose();
    };
  }).catch(() => {
    setStatus("Could not load vendored 3D engine.", true);
  });
}

/* ── Wiring & pagehide cleanup ─────────────────────────────────────────── */
function wire3D(root = document) {
  root.querySelectorAll("[data-model3d]").forEach((fig) => {
    if (fig.__m3dWired) return;
    fig.__m3dWired = true;

    if ("IntersectionObserver" in window) {
      const bootIo = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          bootIo.disconnect();
          mountViewer(fig);
        }
      }, { rootMargin: "320px 0px" });
      bootIo.observe(fig);
    } else {
      mountViewer(fig);
    }
  });
}

DS.addWirer(wire3D);

window.addEventListener("pagehide", () => {
  document.querySelectorAll("[data-model3d]").forEach((fig) => fig.__m3dDispose?.());
});

export { pack, wire3D };
