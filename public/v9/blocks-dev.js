/* LRDL v9 - Developer, Code, Diagram, GeoJSON Map & Font Studio Pack
   Registers 4 rich one-line blocks via register() and wires interactive
   behaviour via DS.addWirer(). Zero external dependencies. */

import { register } from "./blocks.js";
import { DS } from "./runtime.js";
import { esc, clsx, num, list, safeHref } from "./helpers.js";
import { downloadText } from "./kit.js";

/* ── Shared utilities ─────────────────────────────────────────────────── */

let devUid = 0;
const nextId = (p) => `${p}-${(++devUid).toString(36)}`;

const unescapeInline = (s) => String(s ?? "")
  .replace(/\\n/g, "\n")
  .replace(/\\t/g, "  ");

const triggerDownload = (filename, content, mime = "text/plain;charset=utf-8") => {
  downloadText(content, filename, mime);
};

const copyToClipboard = (text, label = "Copied") => {
  if (typeof DS.copy === "function") {
    DS.copy(text);
    DS.toast?.(label);
    return;
  }
  navigator.clipboard?.writeText(text).then(() => DS.toast?.(label)).catch(() => {});
};

/* ═══════════════════════════════════════════════════════════════════════
   1. CODE STUDIO
   ═══════════════════════════════════════════════════════════════════════ */

const EXT_LANG = {
  html: "html", htm: "html", svg: "html", xml: "html",
  css: "css", scss: "css",
  js: "js", mjs: "js", cjs: "js", ts: "js", jsx: "js", tsx: "js",
  json: "json",
  py: "py",
  sh: "sh", bash: "sh", zsh: "sh",
};

const inferLang = (name, fallback = "html") => {
  const ext = String(name || "").split(".").pop().toLowerCase();
  return EXT_LANG[ext] || String(fallback || "html").toLowerCase();
};

const parseCodeFiles = (o, body) => {
  const defaultLang = String(o.lang || "html").toLowerCase();
  if (o.files) {
    const chunks = String(o.files).split(/(?:,|;)(?=\s*[^,;|]+\|)/);
    const parsed = chunks.map((chunk) => {
      const idx = chunk.indexOf("|");
      if (idx === -1) return null;
      const name = chunk.slice(0, idx).trim();
      const code = unescapeInline(chunk.slice(idx + 1));
      return { name: name || `snippet.${defaultLang}`, lang: inferLang(name, defaultLang), code };
    }).filter(Boolean);
    if (parsed.length) return parsed;
  }
  const code = unescapeInline(o.code ?? body ?? "");
  const ext = defaultLang === "javascript" ? "js" : defaultLang === "python" ? "py" : defaultLang;
  return [{ name: o.file || `index.${ext}`, lang: inferLang(ext, defaultLang), code }];
};

const highlightSegment = (raw, query) => {
  if (!query) return esc(raw);
  const q = query.toLowerCase();
  const lower = raw.toLowerCase();
  let out = "";
  let pos = 0;
  let idx;
  while ((idx = lower.indexOf(q, pos)) !== -1) {
    out += esc(raw.slice(pos, idx));
    out += `<mark class="cs-match">${esc(raw.slice(idx, idx + query.length))}</mark>`;
    pos = idx + query.length;
  }
  return out + esc(raw.slice(pos));
};

const countMatches = (code, query) => {
  if (!query) return 0;
  const hay = code.toLowerCase();
  const needle = query.toLowerCase();
  let count = 0;
  let pos = 0;
  while ((pos = hay.indexOf(needle, pos)) !== -1) {
    count++;
    pos += needle.length;
  }
  return count;
};

const TOKEN_PATTERNS = {
  html: /(&lt;!--[\s\S]*?--&gt;|<!--[\s\S]*?-->)|(<\/?[a-zA-Z][\w:-]*|\/>|>)|("[^"]*"|'[^']*')|(\b[a-zA-Z_:][\w:.-]*(?=\s*=))|(\b\d+(?:\.\d+)?\b)/g,
  css: /(\/\*[\s\S]*?\*\/)|("[^"]*"|'[^']*')|(@[a-zA-Z-]+|--[a-zA-Z0-9-]+)|(\b[a-zA-Z-]+(?=\s*:))|(\b\d+(?:\.\d+)?(?:px|em|rem|%|vh|vw|vmin|vmax|ch|s|ms|deg|fr)?\b)|([.#][a-zA-Z_-][\w-]*)/g,
  json: /("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*")|(\b(?:true|false|null)\b)|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/g,
  py: /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b(?:def|class|return|if|elif|else|for|while|in|not|and|or|is|import|from|as|with|try|except|finally|raise|pass|break|continue|lambda|yield|async|await|True|False|None|self|print)\b)|(\b\d+(?:\.\d+)?\b)|(\b[a-zA-Z_][\w]*(?=\s*\())/g,
  sh: /(#[^\n]*)|("(?:\\.|[^"\\])*"|'[^']*')|(\b(?:if|then|else|elif|fi|for|do|done|while|case|esac|function|export|local|return|echo|cd|ls|grep|awk|sed|curl|git|node|npm|python3)\b)|(\$[a-zA-Z_][\w]*|\$\{[^}]+\})|(\b\d+(?:\.\d+)?\b)/g,
  js: /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|(`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b(?:const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|class|extends|new|this|super|import|export|from|default|async|await|try|catch|finally|throw|typeof|instanceof|in|of|true|false|null|undefined|void|static|get|set)\b)|(\b(?:0x[\da-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b)|(\b[a-zA-Z_$][\w$]*(?=\s*\())/g,
};

const highlightCode = (code, lang, query = "") => {
  const key = lang === "htm" || lang === "xml" || lang === "svg" ? "html"
    : lang === "javascript" || lang === "ts" || lang === "jsx" || lang === "tsx" ? "js"
    : lang === "python" ? "py"
    : lang === "bash" || lang === "zsh" ? "sh"
    : TOKEN_PATTERNS[lang] ? lang : "js";
  const re = new RegExp(TOKEN_PATTERNS[key].source, "g");
  let out = "";
  let last = 0;
  let m;
  while ((m = re.exec(code)) !== null) {
    if (m.index > last) out += highlightSegment(code.slice(last, m.index), query);
    let cls = "";
    if (key === "html") {
      if (m[1]) cls = "cs-tok-com";
      else if (m[2]) cls = "cs-tok-tag";
      else if (m[3]) cls = "cs-tok-str";
      else if (m[4]) cls = "cs-tok-attr";
      else if (m[5]) cls = "cs-tok-num";
    } else if (key === "css") {
      if (m[1]) cls = "cs-tok-com";
      else if (m[2]) cls = "cs-tok-str";
      else if (m[3]) cls = "cs-tok-kw";
      else if (m[4]) cls = "cs-tok-attr";
      else if (m[5]) cls = "cs-tok-num";
      else if (m[6]) cls = "cs-tok-tag";
    } else if (key === "json") {
      if (m[1]) cls = "cs-tok-attr";
      else if (m[2]) cls = "cs-tok-str";
      else if (m[3]) cls = "cs-tok-kw";
      else if (m[4]) cls = "cs-tok-num";
    } else if (key === "sh") {
      if (m[1]) cls = "cs-tok-com";
      else if (m[2]) cls = "cs-tok-str";
      else if (m[3]) cls = "cs-tok-kw";
      else if (m[4]) cls = "cs-tok-attr";
      else if (m[5]) cls = "cs-tok-num";
    } else {
      if (m[1]) cls = "cs-tok-com";
      else if (m[2]) cls = "cs-tok-str";
      else if (m[3]) cls = "cs-tok-kw";
      else if (m[4]) cls = "cs-tok-num";
      else if (m[5]) cls = "cs-tok-fn";
    }
    const text = highlightSegment(m[0], query);
    out += cls ? `<span class="${cls}">${text}</span>` : text;
    last = re.lastIndex;
  }
  if (last < code.length) out += highlightSegment(code.slice(last), query);
  if (code.endsWith("\n")) out += " ";
  return out;
};

const buildPreviewDoc = (files) => {
  const htmlFile = files.find((f) => f.lang === "html");
  const cssCode = files.filter((f) => f.lang === "css").map((f) => f.code).join("\n");
  const jsCode = files.filter((f) => f.lang === "js").map((f) => f.code).join("\n");
  const baseStyle = `
    body { margin: 16px; font-family: system-ui, -apple-system, sans-serif; line-height: 1.5; }
    button { padding: 8px 14px; border-radius: 8px; border: 2px solid currentColor; background: transparent; cursor: pointer; font: 600 14px system-ui, sans-serif; }
    pre.cs-log { margin: 0 0 8px; padding: 8px 10px; border-radius: 6px; background: rgba(127,127,127,0.12); font: 13px/1.45 ui-monospace, monospace; white-space: pre-wrap; }
  `;
  if (htmlFile) {
    let html = htmlFile.code;
    const styleTag = `<style>${baseStyle}\n${cssCode}</style>`;
    const scriptTag = jsCode ? `<script>try{${jsCode}\n}catch(e){document.body.insertAdjacentHTML("beforeend","<pre class=cs-log>Error: "+String(e)+"</pre>")}<\/script>` : "";
    if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, `${styleTag}</head>`);
    else html = `${styleTag}${html}`;
    if (scriptTag) {
      if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, `${scriptTag}</body>`);
      else html += scriptTag;
    }
    return html;
  }
  if (jsCode) {
    return `<!doctype html><html><head><style>${baseStyle}</style></head><body><div id="out"></div><script>
      const out = document.getElementById("out");
      const show = (args) => {
        const pre = document.createElement("pre");
        pre.className = "cs-log";
        pre.textContent = args.map((a) => typeof a === "object" ? JSON.stringify(a, null, 2) : String(a)).join(" ");
        out.appendChild(pre);
      };
      console.log = (...a) => show(a);
      console.error = (...a) => show(["Error:", ...a]);
      try { ${jsCode} } catch (e) { show(["Error:", e.message]); }
    <\/script></body></html>`;
  }
  return `<!doctype html><html><head><style>${baseStyle}\n${cssCode}</style></head><body><div class="preview-sample"><h3>CSS Preview</h3><p>Edit styles to see live changes.</p><button type="button">Button</button></div></body></html>`;
};

const renderCodeStudio = (o, body) => {
  const id = nextId("cs");
  const files = parseCodeFiles(o, body);
  const canRun = String(o.run || "").toLowerCase() === "true" || o.run === "1";
  const title = o.title || "Code Studio";
  const tabsHtml = files.map((f, i) =>
    `<button type="button" class="cs-tab${i === 0 ? " is-active" : ""}" role="tab" aria-selected="${i === 0 ? "true" : "false"}" data-cs-tab="${i}">${esc(f.name)}</button>`
  ).join("");
  const payload = esc(JSON.stringify(files));

  return `<section class="${clsx(o, `dev-card cs-card${canRun ? " has-preview" : ""}`)}" data-code-studio data-cs-run="${canRun ? "true" : "false"}" data-cs-files="${payload}" aria-label="${esc(title)}">`
    + `<header class="dev-head">`
    + `<div class="dev-title-row"><span class="dev-badge">CODE</span><h3 class="dev-title">${esc(title)}</h3></div>`
    + `<div class="dev-acts">`
    + `<label class="cs-search-wrap" aria-label="Search in code">`
    + `<input type="search" class="cs-search" placeholder="Find…" data-cs-search autocomplete="off" spellcheck="false">`
    + `<span class="cs-match-count" data-cs-count aria-live="polite"></span>`
    + `</label>`
    + `<button type="button" class="dev-btn" data-cs-wrap aria-pressed="false" title="Toggle word wrap">Wrap</button>`
    + `<button type="button" class="dev-btn" data-cs-copy title="Copy active file">Copy</button>`
    + `<button type="button" class="dev-btn" data-cs-dl title="Download active file">Download</button>`
    + (canRun ? `<button type="button" class="dev-btn is-accent" data-cs-runbtn title="Run live preview">Run ▶</button>` : "")
    + `</div></header>`
    + `<div class="cs-tabs" role="tablist" aria-label="Files">${tabsHtml}<span class="cs-lang-pill" data-cs-lang>${esc(files[0].lang.toUpperCase())}</span></div>`
    + `<div class="cs-body">`
    + `<div class="cs-editor-pane">`
    + `<div class="cs-gutter" data-cs-gutter aria-hidden="true">1</div>`
    + `<div class="cs-stage" data-cs-stage>`
    + `<pre class="cs-highlight" aria-hidden="true"><code data-cs-code></code></pre>`
    + `<textarea class="cs-input" id="${id}" data-cs-input spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" aria-label="Code editor">${esc(files[0].code)}</textarea>`
    + `</div></div>`
    + (canRun
      ? `<div class="cs-preview-pane"><div class="cs-preview-bar"><span>Live Preview</span><span class="cs-sandbox-tag">sandbox</span></div><iframe class="cs-frame" data-cs-frame sandbox="allow-scripts" title="${esc(title)} live preview"></iframe></div>`
      : "")
    + `</div></section>`;
};

/* ═══════════════════════════════════════════════════════════════════════
   2. DIAGRAM VIEWER / FLOWCHART
   ═══════════════════════════════════════════════════════════════════════ */

const parseGraph = (o) => {
  const nodesMap = new Map();
  const edges = [];
  const ensure = (label) => {
    const clean = label.trim();
    if (!clean) return null;
    if (!nodesMap.has(clean)) nodesMap.set(clean, { id: clean, label: clean, in: [], out: [] });
    return nodesMap.get(clean);
  };
  if (o.nodes) {
    list(o.nodes).forEach(ensure);
  }
  const rawEdges = String(o.edges || "Input->Parser,Parser->AST,AST->HTML,HTML->Runtime,Runtime->Bar")
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  rawEdges.forEach((raw, idx) => {
    let edgeLabel = "";
    let pair = raw;
    const colonIdx = raw.indexOf(":");
    const pipeIdx = raw.indexOf("|");
    const splitIdx = pipeIdx !== -1 ? pipeIdx : colonIdx;
    if (splitIdx !== -1) {
      pair = raw.slice(0, splitIdx).trim();
      edgeLabel = raw.slice(splitIdx + 1).trim();
    }
    const parts = pair.split(/->|→|=>/).map((s) => s.trim()).filter(Boolean);
    for (let i = 0; i < parts.length - 1; i++) {
      const a = ensure(parts[i]);
      const b = ensure(parts[i + 1]);
      if (a && b) {
        const edge = { id: `e${idx}-${i}`, from: a.id, to: b.id, label: i === 0 ? edgeLabel : "" };
        edges.push(edge);
        a.out.push(b.id);
        b.in.push(a.id);
      }
    }
  });
  return { nodes: [...nodesMap.values()], edges };
};

const layoutGraph = (graph, dir = "LR") => {
  const nodes = graph.nodes.map((n) => ({ ...n, layer: 0, rank: 0, x: 0, y: 0, w: 120, h: 46 }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const inDeg = new Map(nodes.map((n) => [n.id, n.in.length]));
  const queue = nodes.filter((n) => n.in.length === 0).map((n) => n.id);
  const visited = new Set();
  const order = [];

  while (order.length < nodes.length) {
    if (!queue.length) {
      const next = nodes.find((n) => !visited.has(n.id));
      if (next) queue.push(next.id);
      else break;
    }
    const id = queue.shift();
    if (visited.has(id)) continue;
    visited.add(id);
    order.push(id);
    const node = byId.get(id);
    for (const targetId of node.out) {
      if (visited.has(targetId)) continue;
      const target = byId.get(targetId);
      if (target) target.layer = Math.max(target.layer, node.layer + 1);
      const deg = (inDeg.get(targetId) || 1) - 1;
      inDeg.set(targetId, deg);
      if (deg <= 0) queue.push(targetId);
    }
  }

  const layers = [];
  nodes.forEach((n) => {
    if (!layers[n.layer]) layers[n.layer] = [];
    layers[n.layer].push(n);
  });

  // Barycenter ordering to reduce edge crossings
  layers.forEach((layerNodes, lIdx) => {
    if (lIdx > 0) {
      const prevIdx = new Map(layers[lIdx - 1].map((n, i) => [n.id, i]));
      layerNodes.sort((a, b) => {
        const avg = (n) => {
          const ps = n.in.map((id) => prevIdx.get(id)).filter((v) => v !== undefined);
          return ps.length ? ps.reduce((s, v) => s + v, 0) / ps.length : 0;
        };
        return avg(a) - avg(b);
      });
    }
    layerNodes.forEach((n, r) => {
      n.rank = r;
      n.w = Math.max(116, Math.min(220, Math.round(n.label.length * 8.4 + 34)));
      n.h = 46;
    });
  });

  const pad = 44;
  const layerGap = dir === "LR" ? 76 : 64;
  const rankGap = dir === "LR" ? 28 : 34;

  let totalW = 0;
  let totalH = 0;

  if (dir === "LR") {
    const colWidths = layers.map((l) => Math.max(...l.map((n) => n.w), 120));
    const maxColH = Math.max(...layers.map((l) => l.length * 46 + Math.max(0, l.length - 1) * rankGap), 46);
    let cx = pad;
    layers.forEach((l, li) => {
      const colH = l.length * 46 + Math.max(0, l.length - 1) * rankGap;
      let cy = pad + (maxColH - colH) / 2;
      l.forEach((n) => {
        n.x = cx + (colWidths[li] - n.w) / 2;
        n.y = cy;
        cy += n.h + rankGap;
      });
      cx += colWidths[li] + layerGap;
    });
    totalW = Math.max(320, cx - layerGap + pad);
    totalH = Math.max(200, maxColH + pad * 2);
  } else {
    const maxRowW = Math.max(...layers.map((l) => l.reduce((s, n) => s + n.w, 0) + Math.max(0, l.length - 1) * rankGap), 120);
    let cy = pad;
    layers.forEach((l) => {
      const rowW = l.reduce((s, n) => s + n.w, 0) + Math.max(0, l.length - 1) * rankGap;
      let cx = pad + (maxRowW - rowW) / 2;
      l.forEach((n) => {
        n.x = cx;
        n.y = cy;
        cx += n.w + rankGap;
      });
      cy += 46 + layerGap;
    });
    totalW = Math.max(320, maxRowW + pad * 2);
    totalH = Math.max(220, cy - layerGap + pad);
  }

  return { nodes, byId, edges: graph.edges, width: totalW, height: totalH };
};

const renderDiagramSvg = (layout, dir, markerId) => {
  const { nodes, byId, edges, width, height } = layout;
  const edgeEls = edges.map((e) => {
    const s = byId.get(e.from);
    const t = byId.get(e.to);
    if (!s || !t) return "";
    let d;
    let mx;
    let my;
    if (dir === "LR") {
      const x1 = s.x + s.w;
      const y1 = s.y + s.h / 2;
      const x2 = t.x;
      const y2 = t.y + t.h / 2;
      if (x2 >= x1 - 4) {
        const dx = Math.max(32, (x2 - x1) * 0.52);
        d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
        mx = (x1 + x2) / 2;
        my = (y1 + y2) / 2 - 8;
      } else {
        const arc = Math.min(s.y, t.y) - 36;
        d = `M ${s.x + s.w / 2} ${s.y} C ${s.x + s.w / 2} ${arc}, ${t.x + t.w / 2} ${arc}, ${t.x + t.w / 2} ${t.y}`;
        mx = (s.x + t.x + s.w) / 2;
        my = arc - 6;
      }
    } else {
      const x1 = s.x + s.w / 2;
      const y1 = s.y + s.h;
      const x2 = t.x + t.w / 2;
      const y2 = t.y;
      if (y2 >= y1 - 4) {
        const dy = Math.max(28, (y2 - y1) * 0.52);
        d = `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`;
        mx = (x1 + x2) / 2 + 8;
        my = (y1 + y2) / 2;
      } else {
        const arc = Math.max(s.x + s.w, t.x + t.w) + 38;
        d = `M ${s.x + s.w} ${s.y + s.h / 2} C ${arc} ${s.y + s.h / 2}, ${arc} ${t.y + t.h / 2}, ${t.x + t.w} ${t.y + t.h / 2}`;
        mx = arc + 6;
        my = (s.y + t.y + s.h) / 2;
      }
    }
    return `<g class="dv-edge" data-from="${esc(e.from)}" data-to="${esc(e.to)}">`
      + `<path class="dv-edge-base" d="${d}" fill="none" marker-end="url(#${markerId})" />`
      + `<path class="dv-edge-flow" d="${d}" fill="none" />`
      + (e.label ? `<text class="dv-edge-lbl" x="${mx.toFixed(1)}" y="${my.toFixed(1)}" text-anchor="middle">${esc(e.label)}</text>` : "")
      + `</g>`;
  }).join("");

  const nodeEls = nodes.map((n, i) => {
    const tone = i === 0 ? "sun" : i === nodes.length - 1 ? "mint" : "paper";
    return `<g class="dv-node" data-node="${esc(n.id)}" data-tone="${tone}" tabindex="0" role="button" aria-label="Node ${esc(n.label)}">`
      + `<rect class="dv-node-shadow" x="${(n.x + 3).toFixed(1)}" y="${(n.y + 3).toFixed(1)}" width="${n.w}" height="${n.h}" rx="12" />`
      + `<rect class="dv-node-box" x="${n.x.toFixed(1)}" y="${n.y.toFixed(1)}" width="${n.w}" height="${n.h}" rx="12" />`
      + `<text class="dv-node-lbl" x="${(n.x + n.w / 2).toFixed(1)}" y="${(n.y + n.h / 2 + 5).toFixed(1)}" text-anchor="middle">${esc(n.label)}</text>`
      + `</g>`;
  }).join("");

  return `<svg class="dv-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Directed diagram">`
    + `<defs><marker id="${markerId}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="dv-arrow" d="M 0 1.5 L 9 5 L 0 8.5 z" /></marker></defs>`
    + `<g class="dv-vp" data-dv-vp>${edgeEls}${nodeEls}</g></svg>`;
};

const renderDiagramViewer = (o) => {
  const title = o.title || "Diagram";
  const dir = String(o.dir || o.direction || "LR").toUpperCase().startsWith("V") || String(o.dir || "").toUpperCase() === "TB" ? "TB" : "LR";
  const graph = parseGraph(o);
  const payload = esc(JSON.stringify(graph));

  return `<section class="${clsx(o, "dev-card dv-card")}" data-diagram-viewer data-dv-dir="${dir}" data-dv-graph="${payload}" aria-label="${esc(title)}">`
    + `<header class="dev-head">`
    + `<div class="dev-title-row"><span class="dev-badge">DIAGRAM</span><h3 class="dev-title">${esc(title)}</h3></div>`
    + `<div class="dev-acts">`
    + `<div class="dev-seg" role="group" aria-label="Layout direction">`
    + `<button type="button" class="dev-seg-btn${dir === "LR" ? " is-active" : ""}" data-dv-setdir="LR">Horizontal</button>`
    + `<button type="button" class="dev-seg-btn${dir === "TB" ? " is-active" : ""}" data-dv-setdir="TB">Vertical</button>`
    + `</div>`
    + `<button type="button" class="dev-btn" data-dv-zoom="in" title="Zoom in" aria-label="Zoom in">+</button>`
    + `<button type="button" class="dev-btn" data-dv-zoom="out" title="Zoom out" aria-label="Zoom out">−</button>`
    + `<button type="button" class="dev-btn" data-dv-zoom="reset" title="Reset view">Fit</button>`
    + `<button type="button" class="dev-btn is-accent" data-dv-export title="Export SVG">Export SVG</button>`
    + `</div></header>`
    + `<div class="dv-stage" data-dv-stage></div>`
    + `<footer class="dev-foot"><span data-dv-status>Click any node to trace upstream &amp; downstream · Drag to pan</span><span class="dv-meta">${graph.nodes.length} nodes · ${graph.edges.length} edges</span></footer>`
    + `</section>`;
};

/* ═══════════════════════════════════════════════════════════════════════
   3. GEOJSON MAP / GEO VIEWER
   ═══════════════════════════════════════════════════════════════════════ */

/* Simplified Natural-Earth-inspired continent polygons [lon, lat] */
const WORLD_LAND = [
  // North America
  [[-168,66],[-162,70],[-140,70],[-124,70],[-95,69],[-80,62],[-64,60],[-55,52],[-66,44],[-75,35],[-81,25],[-88,21],[-97,26],[-97,19],[-84,10],[-78,8],[-84,11],[-92,15],[-105,20],[-112,28],[-117,33],[-124,42],[-125,49],[-137,59],[-152,60],[-165,61],[-168,66]],
  // Greenland
  [[-52,60],[-42,60],[-34,68],[-20,74],[-20,82],[-48,82],[-66,76],[-54,68],[-52,60]],
  // South America
  [[-78,9],[-70,12],[-60,8],[-50,1],[-35,-6],[-38,-15],[-42,-23],[-52,-33],[-62,-40],[-67,-54],[-74,-52],[-73,-40],[-71,-30],[-71,-18],[-81,-5],[-78,2],[-78,9]],
  // Europe
  [[-9,37],[-9,43],[-2,43],[-4,48],[2,51],[8,54],[10,58],[5,61],[16,69],[28,71],[42,67],[58,69],[60,55],[46,48],[38,45],[28,41],[23,37],[16,40],[12,44],[5,43],[-5,36],[-9,37]],
  // UK & Ireland
  [[-6,50],[2,51],[1,55],[-3,58],[-6,57],[-5,53],[-6,50]],
  // Africa
  [[-17,15],[-13,28],[-6,36],[10,37],[15,32],[32,31],[43,12],[51,11],[41,-2],[40,-15],[33,-26],[20,-35],[14,-22],[12,-6],[9,4],[-8,5],[-17,15]],
  // Madagascar
  [[44,-25],[47,-25],[50,-14],[47,-13],[44,-20],[44,-25]],
  // Asia
  [[28,41],[40,42],[50,40],[55,50],[60,68],[85,73],[112,73],[140,72],[170,66],[162,56],[142,54],[136,44],[128,35],[121,31],[118,24],[108,20],[103,10],[100,14],[96,16],[90,22],[80,8],[72,21],[62,25],[56,26],[48,30],[36,36],[28,41]],
  // Japan
  [[130,31],[136,34],[141,38],[145,44],[141,44],[138,38],[132,34],[130,31]],
  // Indonesia / Borneo
  [[96,5],[105,-6],[115,-8],[125,-8],[118,-2],[106,-1],[96,5]],
  // Australia
  [[114,-22],[122,-17],[131,-12],[136,-12],[142,-11],[149,-20],[153,-28],[150,-37],[141,-38],[136,-35],[124,-34],[115,-34],[114,-22]],
  // New Zealand
  [[167,-46],[172,-43],[178,-37],[174,-36],[171,-41],[167,-46]],
  // Antarctica
  [[-180,-72],[-120,-74],[-60,-65],[0,-70],[60,-68],[120,-67],[180,-72],[180,-85],[-180,-85],[-180,-72]],
];

const GEO_W = 720;
const GEO_H = 380;

const projectGeo = (lon, lat, mode = "equirectangular") => {
  const x = ((lon + 180) / 360) * GEO_W;
  if (mode === "mercator") {
    const clamped = Math.max(-82, Math.min(82, lat));
    const rad = (clamped * Math.PI) / 180;
    const maxY = Math.log(Math.tan(Math.PI / 4 + (82 * Math.PI) / 360));
    const mercY = Math.log(Math.tan(Math.PI / 4 + rad / 2));
    const y = (0.5 - mercY / (2 * maxY)) * GEO_H;
    return [x, y];
  }
  const y = ((90 - lat) / 180) * GEO_H;
  return [x, y];
};

const unprojectGeo = (x, y, mode = "equirectangular") => {
  const lon = (x / GEO_W) * 360 - 180;
  let lat;
  if (mode === "mercator") {
    const maxY = Math.log(Math.tan(Math.PI / 4 + (82 * Math.PI) / 360));
    const mercY = (0.5 - y / GEO_H) * 2 * maxY;
    lat = ((2 * Math.atan(Math.exp(mercY)) - Math.PI / 2) * 180) / Math.PI;
  } else {
    lat = 90 - (y / GEO_H) * 180;
  }
  return [Math.max(-180, Math.min(180, lon)), Math.max(-90, Math.min(90, lat))];
};

const ringToPath = (ring, mode) => {
  if (!ring || !ring.length) return "";
  return ring.map(([lon, lat], i) => {
    const [x, y] = projectGeo(lon, lat, mode);
    return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
};

const parseGeoPoints = (raw) => {
  if (!raw) return [];
  return String(raw).split(/[,;]/).map((entry) => {
    const parts = entry.split("|").map((s) => s.trim());
    if (parts.length < 3) return null;
    const name = parts[0];
    const lat = Number(parts[1]);
    const lon = Number(parts[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return {
      type: "Feature",
      properties: { name, note: parts[3] || "" },
      geometry: { type: "Point", coordinates: [lon, lat] },
    };
  }).filter(Boolean);
};

const normalizeGeoJSON = (data) => {
  if (!data || typeof data !== "object") return [];
  if (data.type === "FeatureCollection" && Array.isArray(data.features)) return data.features;
  if (data.type === "Feature" && data.geometry) return [data];
  if (data.type && data.coordinates) return [{ type: "Feature", properties: {}, geometry: data }];
  return [];
};

const formatLatLon = (lat, lon) => {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lon).toFixed(2)}° ${ew}`;
};

const renderGeoMap = (o) => {
  const title = o.title || "GeoJSON Map";
  const proj = String(o.projection || "equirectangular").toLowerCase() === "mercator" ? "mercator" : "equirectangular";
  const features = parseGeoPoints(o.points);
  const src = o.src ? safeHref(o.src, "") : "";
  const id = nextId("gm");

  return `<section class="${clsx(o, "dev-card gm-card")}" data-geojson-map data-gm-proj="${proj}" data-gm-src="${esc(src)}" data-gm-features="${esc(JSON.stringify(features))}" aria-label="${esc(title)}">`
    + `<header class="dev-head">`
    + `<div class="dev-title-row"><span class="dev-badge">GEO</span><h3 class="dev-title">${esc(title)}</h3></div>`
    + `<div class="dev-acts">`
    + `<div class="dev-seg" role="group" aria-label="Map projection">`
    + `<button type="button" class="dev-seg-btn${proj === "equirectangular" ? " is-active" : ""}" data-gm-setproj="equirectangular">Equirect</button>`
    + `<button type="button" class="dev-seg-btn${proj === "mercator" ? " is-active" : ""}" data-gm-setproj="mercator">Mercator</button>`
    + `</div>`
    + `<button type="button" class="dev-btn" data-gm-zoom="in" aria-label="Zoom in">+</button>`
    + `<button type="button" class="dev-btn" data-gm-zoom="out" aria-label="Zoom out">−</button>`
    + `<button type="button" class="dev-btn" data-gm-zoom="reset">Reset</button>`
    + `<label class="dev-btn is-accent" for="${id}-file">Load GeoJSON<input id="${id}-file" type="file" accept=".geojson,.json,application/geo+json,application/json" hidden data-gm-file></label>`
    + `</div></header>`
    + `<div class="gm-stage" data-gm-stage>`
    + `<div class="gm-drop" data-gm-drop aria-hidden="true">Drop .geojson or .json file here</div>`
    + `<div class="gm-tooltip" data-gm-tip hidden role="status"></div>`
    + `</div>`
    + `<footer class="dev-foot"><span class="gm-coords" data-gm-coords>0.00° N, 0.00° E</span><span class="gm-meta" data-gm-meta>Drag to pan · Drop .geojson to overlay</span></footer>`
    + `</section>`;
};

/* ═══════════════════════════════════════════════════════════════════════
   4. FONT STUDIO
   ═══════════════════════════════════════════════════════════════════════ */

const GLYPH_GROUPS = [
  { label: "Uppercase", chars: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
  { label: "Lowercase", chars: "abcdefghijklmnopqrstuvwxyz" },
  { label: "Numerals", chars: "0123456789" },
  { label: "Punctuation & Symbols", chars: "!@#$%^&*()[]{}—–…«»©®™§¶±×÷≠≈∞" },
];

const WATERFALL_SIZES = [14, 18, 24, 32, 48, 64];

const renderFontStudio = (o) => {
  const id = nextId("fs");
  const title = o.title || "Font Studio";
  const sample = o.sample || "Sphinx of black quartz, judge my vow.";
  const size = num(o.size, 40, 14, 96);
  const weight = num(o.weight, 500, 100, 900);
  const leading = num(o.leading, 1.25, 0.9, 2.2);
  const tracking = num(o.tracking, 0, -0.06, 0.25);

  const glyphHtml = GLYPH_GROUPS.map((g) =>
    `<div class="fs-glyph-group"><span class="fs-glyph-heading">${esc(g.label)}</span><div class="fs-glyph-cells">`
    + [...g.chars].map((ch) => {
      const cp = "U+" + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
      return `<button type="button" class="fs-glyph-btn" data-fs-glyph="${esc(ch)}" data-fs-cp="${cp}" title="${esc(ch)} (${cp})">${esc(ch)}</button>`;
    }).join("")
    + `</div></div>`
  ).join("");

  const waterfallHtml = WATERFALL_SIZES.map((px) =>
    `<div class="fs-wf-row"><span class="fs-wf-size">${px}px</span><div class="fs-wf-line" data-fs-wf style="font-size:${px}px">${esc(sample)}</div></div>`
  ).join("");

  return `<section class="${clsx(o, "dev-card fs-card")}" data-font-studio style="--fs-size:${size}px;--fs-weight:${weight};--fs-leading:${leading};--fs-tracking:${tracking}em;--fs-family:var(--serif);" aria-label="${esc(title)}">`
    + `<header class="dev-head">`
    + `<div class="dev-title-row"><span class="dev-badge">TYPE</span><h3 class="dev-title">${esc(title)}</h3></div>`
    + `<div class="dev-acts">`
    + `<div class="dev-seg" role="tablist" aria-label="View mode">`
    + `<button type="button" class="dev-seg-btn is-active" role="tab" aria-selected="true" data-fs-view="specimen">Specimen</button>`
    + `<button type="button" class="dev-seg-btn" role="tab" aria-selected="false" data-fs-view="waterfall">Waterfall</button>`
    + `<button type="button" class="dev-seg-btn" role="tab" aria-selected="false" data-fs-view="glyphs">Glyph Grid</button>`
    + `</div>`
    + `<button type="button" class="dev-btn" data-fs-reset title="Reset sliders">Reset</button>`
    + `<label class="dev-btn is-accent" for="${id}-font">Upload Font<input id="${id}-font" type="file" accept=".woff2,.woff,.ttf,.otf" hidden data-fs-file></label>`
    + `</div></header>`
    + `<div class="fs-toolbar">`
    + `<div class="fs-families" role="group" aria-label="Font family" data-fs-families>`
    + `<button type="button" class="fs-fam-btn is-active" data-fs-fam="var(--serif)">Serif</button>`
    + `<button type="button" class="fs-fam-btn" data-fs-fam="var(--sans)">Sans</button>`
    + `<button type="button" class="fs-fam-btn" data-fs-fam="var(--mono)">Mono</button>`
    + `<button type="button" class="fs-fam-btn" data-fs-fam="var(--font-plain)">Plain</button>`
    + `</div>`
    + `<div class="fs-sliders">`
    + `<label class="fs-slider"><span>Size <b data-fs-val="size">${size}px</b></span><input type="range" min="14" max="96" step="1" value="${size}" data-fs-ctrl="size"></label>`
    + `<label class="fs-slider"><span>Weight <b data-fs-val="weight">${weight}</b></span><input type="range" min="100" max="900" step="50" value="${weight}" data-fs-ctrl="weight"></label>`
    + `<label class="fs-slider"><span>Line Height <b data-fs-val="leading">${leading.toFixed(2)}</b></span><input type="range" min="0.9" max="2.2" step="0.05" value="${leading}" data-fs-ctrl="leading"></label>`
    + `<label class="fs-slider"><span>Tracking <b data-fs-val="tracking">${tracking.toFixed(2)}em</b></span><input type="range" min="-0.06" max="0.25" step="0.01" value="${tracking}" data-fs-ctrl="tracking"></label>`
    + `</div></div>`
    + `<div class="fs-stage" data-fs-stage>`
    + `<div class="fs-drop" data-fs-drop aria-hidden="true">Drop .woff2, .ttf, or .otf font file to load live</div>`
    + `<div class="fs-pane is-active" data-fs-pane="specimen">`
    + `<div class="fs-specimen" contenteditable="true" spellcheck="false" data-fs-specimen aria-label="Editable type specimen">${esc(sample)}</div>`
    + `</div>`
    + `<div class="fs-pane" data-fs-pane="waterfall" hidden>${waterfallHtml}</div>`
    + `<div class="fs-pane" data-fs-pane="glyphs" hidden>`
    + `<div class="fs-glyph-layout">`
    + `<div class="fs-glyph-inspector" data-fs-inspector><div class="fs-glyph-big" data-fs-big>A</div><div class="fs-glyph-code" data-fs-cp-out>U+0041 · Click any glyph to copy</div></div>`
    + `<div class="fs-glyph-list">${glyphHtml}</div>`
    + `</div></div></div>`
    + `<footer class="dev-foot"><span data-fs-status>Click specimen to edit live · Drop .woff2 / .ttf / .otf to test local fonts</span><span class="fs-meta" data-fs-meta>Serif · ${size}px / ${weight}</span></footer>`
    + `</section>`;
};

/* ── Register blocks & aliases ────────────────────────────────────────── */

const devPack = {
  "code-studio": renderCodeStudio,
  "diagram-viewer": renderDiagramViewer,
  flowchart: renderDiagramViewer,
  "geojson-map": renderGeoMap,
  "geo-viewer": renderGeoMap,
  "font-studio": renderFontStudio,
};

register(devPack);

/* ═══════════════════════════════════════════════════════════════════════
   INTERACTIVE WIRERS
   ═══════════════════════════════════════════════════════════════════════ */

function wireCodeStudios(root) {
  root.querySelectorAll("[data-code-studio]").forEach((card) => {
    if (card.__devWired) return;
    card.__devWired = true;

    let files;
    try { files = JSON.parse(card.dataset.csFiles || "[]"); } catch { files = []; }
    if (!files.length) files = [{ name: "snippet.html", lang: "html", code: "" }];

    let activeIdx = 0;
    let query = "";
    let runTimer = null;

    const input = card.querySelector("[data-cs-input]");
    const codeEl = card.querySelector("[data-cs-code]");
    const gutter = card.querySelector("[data-cs-gutter]");
    const langPill = card.querySelector("[data-cs-lang]");
    const searchEl = card.querySelector("[data-cs-search]");
    const countEl = card.querySelector("[data-cs-count]");
    const frame = card.querySelector("[data-cs-frame]");
    const stage = card.querySelector("[data-cs-stage]");
    const canRun = card.dataset.csRun === "true";

    const syncHighlight = () => {
      const f = files[activeIdx];
      const text = f.code;
      codeEl.innerHTML = highlightCode(text, f.lang, query);
      const lines = text.split("\n").length;
      gutter.innerHTML = Array.from({ length: lines }, (_, i) => `<span>${i + 1}</span>`).join("");
      if (countEl) {
        const hits = countMatches(text, query);
        countEl.textContent = query ? `${hits}` : "";
        countEl.hidden = !query;
      }
      if (langPill) langPill.textContent = f.lang.toUpperCase();
    };

    const runPreview = () => {
      if (!canRun || !frame) return;
      frame.srcdoc = buildPreviewDoc(files);
    };

    const scheduleRun = () => {
      if (!canRun) return;
      clearTimeout(runTimer);
      runTimer = setTimeout(runPreview, 260);
    };

    input.addEventListener("input", () => {
      files[activeIdx].code = input.value;
      syncHighlight();
      scheduleRun();
    });

    input.addEventListener("scroll", () => {
      const pre = codeEl.parentElement;
      pre.scrollTop = input.scrollTop;
      pre.scrollLeft = input.scrollLeft;
      gutter.scrollTop = input.scrollTop;
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        const start = input.selectionStart;
        const end = input.selectionEnd;
        input.value = input.value.slice(0, start) + "  " + input.value.slice(end);
        input.selectionStart = input.selectionEnd = start + 2;
        files[activeIdx].code = input.value;
        syncHighlight();
        scheduleRun();
      }
    });

    card.querySelectorAll("[data-cs-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeIdx = Number(btn.dataset.csTab) || 0;
        card.querySelectorAll("[data-cs-tab]").forEach((b, i) => {
          b.classList.toggle("is-active", i === activeIdx);
          b.setAttribute("aria-selected", String(i === activeIdx));
        });
        input.value = files[activeIdx].code;
        input.scrollTop = 0;
        input.scrollLeft = 0;
        syncHighlight();
      });
    });

    searchEl?.addEventListener("input", () => {
      query = searchEl.value.trim();
      syncHighlight();
    });

    card.querySelector("[data-cs-wrap]")?.addEventListener("click", (e) => {
      const btn = e.currentTarget;
      const wrapped = btn.getAttribute("aria-pressed") !== "true";
      btn.setAttribute("aria-pressed", String(wrapped));
      btn.classList.toggle("is-active", wrapped);
      stage?.classList.toggle("is-wrap", wrapped);
    });

    card.querySelector("[data-cs-copy]")?.addEventListener("click", () => {
      copyToClipboard(files[activeIdx].code, `Copied ${files[activeIdx].name}`);
    });

    card.querySelector("[data-cs-dl]")?.addEventListener("click", () => {
      const f = files[activeIdx];
      triggerDownload(f.name, f.code);
      DS.toast?.(`Downloaded ${f.name}`);
    });

    card.querySelector("[data-cs-runbtn]")?.addEventListener("click", () => {
      runPreview();
      DS.toast?.("Preview updated");
    });

    syncHighlight();
    if (canRun) runPreview();
  });
}

function wireDiagramViewers(root) {
  root.querySelectorAll("[data-diagram-viewer]").forEach((card) => {
    if (card.__devWired) return;
    card.__devWired = true;

    let graph;
    try { graph = JSON.parse(card.dataset.dvGraph || '{"nodes":[],"edges":[]}'); } catch { graph = { nodes: [], edges: [] }; }

    let dir = card.dataset.dvDir || "LR";
    if (!card.dataset.dvExplicitDir && card.clientWidth > 0 && card.clientWidth < 540 && dir === "LR") {
      dir = "TB";
      card.querySelectorAll("[data-dv-setdir]").forEach((b) => b.classList.toggle("is-active", b.dataset.dvSetdir === "TB"));
    }
    let scale = 1;
    let tx = 0;
    let ty = 0;
    let selectedId = null;

    const stage = card.querySelector("[data-dv-stage]");
    const status = card.querySelector("[data-dv-status]");
    const markerId = nextId("dv-arr");

    const applyTransform = () => {
      const vp = stage.querySelector("[data-dv-vp]");
      if (vp) vp.setAttribute("transform", `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${scale.toFixed(3)})`);
    };

    const collectReachable = (startId, adj) => {
      const seen = new Set();
      const stack = [startId];
      while (stack.length) {
        const cur = stack.pop();
        for (const nxt of (adj.get(cur) || [])) {
          if (!seen.has(nxt)) { seen.add(nxt); stack.push(nxt); }
        }
      }
      return seen;
    };

    const updateHighlight = () => {
      const outAdj = new Map();
      const inAdj = new Map();
      graph.edges.forEach((e) => {
        if (!outAdj.has(e.from)) outAdj.set(e.from, []);
        if (!inAdj.has(e.to)) inAdj.set(e.to, []);
        outAdj.get(e.from).push(e.to);
        inAdj.get(e.to).push(e.from);
      });

      const nodes = stage.querySelectorAll(".dv-node");
      const edges = stage.querySelectorAll(".dv-edge");
      if (!selectedId) {
        nodes.forEach((el) => el.classList.remove("is-selected", "is-up", "is-down", "is-dim"));
        edges.forEach((el) => el.classList.remove("is-up", "is-down", "is-dim"));
        if (status) status.textContent = "Click any node to trace upstream & downstream · Drag to pan";
        return;
      }

      const up = collectReachable(selectedId, inAdj);
      const down = collectReachable(selectedId, outAdj);

      nodes.forEach((el) => {
        const id = el.dataset.node;
        el.classList.toggle("is-selected", id === selectedId);
        el.classList.toggle("is-up", up.has(id));
        el.classList.toggle("is-down", down.has(id));
        el.classList.toggle("is-dim", id !== selectedId && !up.has(id) && !down.has(id));
      });

      edges.forEach((el) => {
        const f = el.dataset.from;
        const t = el.dataset.to;
        const isUp = (up.has(f) || f === selectedId) && (up.has(t) || t === selectedId) && (up.has(f) && (up.has(t) || t === selectedId));
        const isDown = (down.has(t) || t === selectedId) && (down.has(f) || f === selectedId) && (down.has(t) && (down.has(f) || f === selectedId));
        el.classList.toggle("is-up", isUp);
        el.classList.toggle("is-down", isDown);
        el.classList.toggle("is-dim", !isUp && !isDown);
      });

      if (status) status.textContent = `${selectedId} · ${up.size} upstream · ${down.size} downstream`;
    };

    const draw = () => {
      const layout = layoutGraph(graph, dir);
      stage.innerHTML = renderDiagramSvg(layout, dir, markerId);
      scale = 1; tx = 0; ty = 0;
      applyTransform();
      updateHighlight();
    };

    // Pan & click delegation
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let origTx = 0;
    let origTy = 0;

    stage.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      origTx = tx;
      origTy = ty;
      stage.classList.add("is-dragging");
      stage.setPointerCapture?.(e.pointerId);
    });

    stage.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.hypot(dx, dy) > 4) moved = true;
      tx = origTx + dx;
      ty = origTy + dy;
      applyTransform();
    });

    const endDrag = () => {
      dragging = false;
      stage.classList.remove("is-dragging");
    };
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);

    stage.addEventListener("click", (e) => {
      if (moved) return;
      const nodeEl = e.target.closest(".dv-node");
      if (nodeEl) {
        const id = nodeEl.dataset.node;
        selectedId = selectedId === id ? null : id;
      } else {
        selectedId = null;
      }
      updateHighlight();
    });

    stage.addEventListener("keydown", (e) => {
      const nodeEl = e.target.closest(".dv-node");
      if (nodeEl && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        const id = nodeEl.dataset.node;
        selectedId = selectedId === id ? null : id;
        updateHighlight();
      }
    });

    stage.addEventListener("wheel", (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      scale = Math.max(0.4, Math.min(3, scale * factor));
      applyTransform();
    }, { passive: false });

    card.querySelectorAll("[data-dv-setdir]").forEach((btn) => {
      btn.addEventListener("click", () => {
        card.dataset.dvExplicitDir = "1";
        dir = btn.dataset.dvSetdir;
        card.querySelectorAll("[data-dv-setdir]").forEach((b) => b.classList.toggle("is-active", b === btn));
        draw();
      });
    });

    if (typeof ResizeObserver === "function") {
      let lastNarrow = card.clientWidth > 0 && card.clientWidth < 540;
      const ro = new ResizeObserver(() => {
        if (card.dataset.dvExplicitDir || !card.isConnected) return;
        const narrow = card.clientWidth > 0 && card.clientWidth < 540;
        if (narrow !== lastNarrow) {
          lastNarrow = narrow;
          const nextDir = narrow ? "TB" : (card.dataset.dvDir || "LR");
          if (nextDir !== dir) {
            dir = nextDir;
            card.querySelectorAll("[data-dv-setdir]").forEach((b) => b.classList.toggle("is-active", b.dataset.dvSetdir === dir));
            draw();
          }
        }
      });
      ro.observe(card);
    }

    card.querySelectorAll("[data-dv-zoom]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.dvZoom;
        if (act === "in") scale = Math.min(3, scale * 1.2);
        else if (act === "out") scale = Math.max(0.4, scale / 1.2);
        else { scale = 1; tx = 0; ty = 0; }
        applyTransform();
      });
    });

    card.querySelector("[data-dv-export]")?.addEventListener("click", () => {
      const svg = stage.querySelector("svg");
      if (!svg) return;
      const cs = getComputedStyle(card);
      const clone = svg.cloneNode(true);
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
      style.textContent = `
        .dv-node-box { fill: ${cs.getPropertyValue("--white").trim()}; stroke: ${cs.getPropertyValue("--ink").trim()}; stroke-width: 2; }
        .dv-node[data-tone="sun"] .dv-node-box { fill: ${cs.getPropertyValue("--sun").trim()}; }
        .dv-node[data-tone="mint"] .dv-node-box { fill: ${cs.getPropertyValue("--mint").trim()}; }
        .dv-node-shadow { fill: ${cs.getPropertyValue("--ink").trim()}; opacity: 0.9; }
        .dv-node-lbl { fill: ${cs.getPropertyValue("--ink").trim()}; font: 700 13px system-ui, sans-serif; }
        .dv-edge-base { stroke: ${cs.getPropertyValue("--ink").trim()}; stroke-width: 2; }
        .dv-edge-flow { display: none; }
        .dv-arrow { fill: ${cs.getPropertyValue("--ink").trim()}; }
        .dv-edge-lbl { fill: ${cs.getPropertyValue("--ink").trim()}; font: 600 11px system-ui, sans-serif; }
      `;
      clone.insertBefore(style, clone.firstChild);
      triggerDownload("diagram.svg", new XMLSerializer().serializeToString(clone), "image/svg+xml;charset=utf-8");
      DS.toast?.("Exported diagram.svg");
    });

    draw();
  });
}

function wireGeoMaps(root) {
  root.querySelectorAll("[data-geojson-map]").forEach((card) => {
    if (card.__devWired) return;
    card.__devWired = true;

    let proj = card.dataset.gmProj || "equirectangular";
    let features;
    try { features = JSON.parse(card.dataset.gmFeatures || "[]"); } catch { features = []; }
    let scale = 1;
    let tx = 0;
    let ty = 0;

    const stage = card.querySelector("[data-gm-stage]");
    const tip = card.querySelector("[data-gm-tip]");
    const coordsEl = card.querySelector("[data-gm-coords]");
    const metaEl = card.querySelector("[data-gm-meta]");
    const fileInput = card.querySelector("[data-gm-file]");

    const renderFeaturesSvg = () => {
      let shapes = "";
      let markers = "";

      const addPoint = (lon, lat, props, idx) => {
        const [x, y] = projectGeo(lon, lat, proj);
        const label = props?.name || props?.title || `Point ${idx + 1}`;
        markers += `<g class="gm-pin" data-gm-idx="${idx}" data-lon="${lon}" data-lat="${lat}" tabindex="0" role="button" aria-label="${esc(label)}">`
          + `<circle class="gm-pin-halo" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" />`
          + `<circle class="gm-pin-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" />`
          + `</g>`;
      };

      const renderGeom = (geom, props, idx) => {
        if (!geom) return;
        const t = geom.type;
        const c = geom.coordinates;
        if (t === "Point" && Array.isArray(c)) {
          addPoint(c[0], c[1], props, idx);
        } else if (t === "MultiPoint" && Array.isArray(c)) {
          c.forEach((pt) => addPoint(pt[0], pt[1], props, idx));
        } else if (t === "LineString" && Array.isArray(c)) {
          shapes += `<path class="gm-line" data-gm-idx="${idx}" d="${ringToPath(c, proj)}" vector-effect="non-scaling-stroke" />`;
        } else if (t === "MultiLineString" && Array.isArray(c)) {
          c.forEach((line) => { shapes += `<path class="gm-line" data-gm-idx="${idx}" d="${ringToPath(line, proj)}" vector-effect="non-scaling-stroke" />`; });
        } else if (t === "Polygon" && Array.isArray(c)) {
          const d = c.map((ring) => ringToPath(ring, proj) + " Z").join(" ");
          shapes += `<path class="gm-poly" data-gm-idx="${idx}" d="${d}" fill-rule="evenodd" vector-effect="non-scaling-stroke" />`;
        } else if (t === "MultiPolygon" && Array.isArray(c)) {
          c.forEach((poly) => {
            const d = poly.map((ring) => ringToPath(ring, proj) + " Z").join(" ");
            shapes += `<path class="gm-poly" data-gm-idx="${idx}" d="${d}" fill-rule="evenodd" vector-effect="non-scaling-stroke" />`;
          });
        } else if (t === "GeometryCollection" && Array.isArray(geom.geometries)) {
          geom.geometries.forEach((g) => renderGeom(g, props, idx));
        }
      };

      features.forEach((f, idx) => renderGeom(f.geometry, f.properties || {}, idx));
      return shapes + markers;
    };

    const draw = () => {
      // Graticule
      let grat = "";
      for (let lon = -150; lon <= 150; lon += 30) {
        const [x] = projectGeo(lon, 0, proj);
        grat += `<line class="gm-grat${lon === 0 ? " is-axis" : ""}" x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${GEO_H}" vector-effect="non-scaling-stroke" />`;
      }
      for (let lat = -60; lat <= 60; lat += 30) {
        const [, y] = projectGeo(0, lat, proj);
        grat += `<line class="gm-grat${lat === 0 ? " is-axis" : ""}" x1="0" y1="${y.toFixed(1)}" x2="${GEO_W}" y2="${y.toFixed(1)}" vector-effect="non-scaling-stroke" />`;
      }
      const land = WORLD_LAND.map((ring) => `<path class="gm-land" d="${ringToPath(ring, proj)} Z" vector-effect="non-scaling-stroke" />`).join("");
      const overlay = renderFeaturesSvg();

      const oldSvg = stage.querySelector("svg");
      if (oldSvg) oldSvg.remove();
      const wrap = document.createElement("div");
      wrap.innerHTML = `<svg class="gm-svg" viewBox="0 0 ${GEO_W} ${GEO_H}" role="img" aria-label="World GeoJSON map">`
        + `<rect class="gm-ocean" x="0" y="0" width="${GEO_W}" height="${GEO_H}" />`
        + `<g class="gm-vp" data-gm-vp>${grat}${land}${overlay}</g></svg>`;
      stage.prepend(wrap.firstElementChild);
      applyTransform();
      if (metaEl) {
        metaEl.textContent = `${features.length} feature${features.length === 1 ? "" : "s"} · ${proj === "mercator" ? "Mercator" : "Equirectangular"} · Drop .geojson`;
      }
    };

    const applyTransform = () => {
      const vp = stage.querySelector("[data-gm-vp]");
      if (vp) vp.setAttribute("transform", `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) scale(${scale.toFixed(3)})`);
    };

    const showTip = (idx, clientX, clientY, fallbackLon, fallbackLat) => {
      const f = features[idx];
      if (!f || !tip) return;
      const props = f.properties || {};
      const title = props.name || props.title || props.NAME || props.id || `Feature ${idx + 1}`;
      const extra = Object.entries(props)
        .filter(([k, v]) => !["name", "title", "NAME"].includes(k) && v !== "" && v != null)
        .slice(0, 4)
        .map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(String(v))}</b></div>`)
        .join("");
      const coordLine = Number.isFinite(fallbackLat) && Number.isFinite(fallbackLon)
        ? `<div class="gm-tip-coord">${esc(formatLatLon(fallbackLat, fallbackLon))}</div>`
        : "";
      tip.innerHTML = `<strong>${esc(title)}</strong>${coordLine}${extra ? `<div class="gm-tip-props">${extra}</div>` : ""}`;
      tip.hidden = false;
      const rect = stage.getBoundingClientRect();
      const x = Math.max(12, Math.min(rect.width - 180, clientX - rect.left + 12));
      const y = Math.max(12, Math.min(rect.height - 90, clientY - rect.top - 12));
      tip.style.left = `${x}px`;
      tip.style.top = `${y}px`;
    };

    // Pan & cursor lat/lon readout
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origTx = 0;
    let origTy = 0;

    const toSvgPoint = (e) => {
      const svg = stage.querySelector("svg");
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const sx = ((e.clientX - rect.left) / rect.width) * GEO_W;
      const sy = ((e.clientY - rect.top) / rect.height) * GEO_H;
      return [(sx - tx) / scale, (sy - ty) / scale];
    };

    stage.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origTx = tx;
      origTy = ty;
      stage.classList.add("is-dragging");
      stage.setPointerCapture?.(e.pointerId);
    });

    stage.addEventListener("pointermove", (e) => {
      const pt = toSvgPoint(e);
      if (pt && coordsEl) {
        const [lon, lat] = unprojectGeo(pt[0], pt[1], proj);
        coordsEl.textContent = formatLatLon(lat, lon);
      }
      if (dragging) {
        const svg = stage.querySelector("svg");
        const rect = svg?.getBoundingClientRect();
        const rx = rect?.width ? GEO_W / rect.width : 1;
        const ry = rect?.height ? GEO_H / rect.height : 1;
        tx = origTx + (e.clientX - startX) * rx;
        ty = origTy + (e.clientY - startY) * ry;
        applyTransform();
        return;
      }
      const hit = e.target.closest("[data-gm-idx]");
      if (hit) {
        showTip(Number(hit.dataset.gmIdx), e.clientX, e.clientY, Number(hit.dataset.lon), Number(hit.dataset.lat));
      } else if (tip && !tip.dataset.pinned) {
        tip.hidden = true;
      }
    });

    const endDrag = () => {
      dragging = false;
      stage.classList.remove("is-dragging");
    };
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);
    stage.addEventListener("pointerleave", () => { if (tip && !tip.dataset.pinned) tip.hidden = true; });

    stage.addEventListener("click", (e) => {
      const hit = e.target.closest("[data-gm-idx]");
      if (hit) {
        tip.dataset.pinned = "1";
        showTip(Number(hit.dataset.gmIdx), e.clientX, e.clientY, Number(hit.dataset.lon), Number(hit.dataset.lat));
      } else if (tip) {
        delete tip.dataset.pinned;
        tip.hidden = true;
      }
    });

    stage.addEventListener("wheel", (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.18 : 0.85;
      const next = Math.max(1, Math.min(10, scale * factor));
      const cx = GEO_W / 2;
      const cy = GEO_H / 2;
      tx = cx - ((cx - tx) / scale) * next;
      ty = cy - ((cy - ty) / scale) * next;
      scale = next;
      applyTransform();
    }, { passive: false });

    card.querySelectorAll("[data-gm-setproj]").forEach((btn) => {
      btn.addEventListener("click", () => {
        proj = btn.dataset.gmSetproj;
        card.querySelectorAll("[data-gm-setproj]").forEach((b) => b.classList.toggle("is-active", b === btn));
        draw();
      });
    });

    card.querySelectorAll("[data-gm-zoom]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.gmZoom;
        const cx = GEO_W / 2;
        const cy = GEO_H / 2;
        if (act === "reset") {
          scale = 1; tx = 0; ty = 0;
        } else {
          const next = act === "in" ? Math.min(10, scale * 1.4) : Math.max(1, scale / 1.4);
          tx = cx - ((cx - tx) / scale) * next;
          ty = cy - ((cy - ty) / scale) * next;
          scale = next;
        }
        applyTransform();
      });
    });

    const loadGeoText = (text, label) => {
      try {
        const parsed = JSON.parse(text);
        const loaded = normalizeGeoJSON(parsed);
        if (!loaded.length) {
          DS.toast?.("No GeoJSON features found");
          return;
        }
        features = loaded;
        scale = 1; tx = 0; ty = 0;
        draw();
        DS.toast?.(`Loaded ${loaded.length} GeoJSON feature${loaded.length === 1 ? "" : "s"}${label ? ` from ${label}` : ""}`);
      } catch {
        DS.toast?.("Invalid GeoJSON file");
      }
    };

    fileInput?.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      file.text().then((txt) => loadGeoText(txt, file.name));
      fileInput.value = "";
    });

    // Drag & drop .geojson/.json
    stage.addEventListener("dragover", (e) => {
      e.preventDefault();
      stage.classList.add("is-drop");
    });
    stage.addEventListener("dragleave", () => stage.classList.remove("is-drop"));
    stage.addEventListener("drop", (e) => {
      e.preventDefault();
      stage.classList.remove("is-drop");
      const file = e.dataTransfer?.files?.[0];
      if (file) file.text().then((txt) => loadGeoText(txt, file.name));
    });

    draw();

    // Optional remote GeoJSON src
    const src = card.dataset.gmSrc;
    if (src) {
      fetch(src)
        .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); })
        .then((txt) => loadGeoText(txt, src))
        .catch(() => { if (metaEl) metaEl.textContent = `Could not load ${src}`; });
    }
  });
}

function wireFontStudios(root) {
  root.querySelectorAll("[data-font-studio]").forEach((card) => {
    if (card.__devWired) return;
    card.__devWired = true;

    const specimen = card.querySelector("[data-fs-specimen]");
    const familiesWrap = card.querySelector("[data-fs-families]");
    const stage = card.querySelector("[data-fs-stage]");
    const metaEl = card.querySelector("[data-fs-meta]");
    const fileInput = card.querySelector("[data-fs-file]");
    const bigGlyph = card.querySelector("[data-fs-big]");
    const cpOut = card.querySelector("[data-fs-cp-out]");

    const defaults = {
      size: Number(card.querySelector('[data-fs-ctrl="size"]')?.value || 40),
      weight: Number(card.querySelector('[data-fs-ctrl="weight"]')?.value || 500),
      leading: Number(card.querySelector('[data-fs-ctrl="leading"]')?.value || 1.25),
      tracking: Number(card.querySelector('[data-fs-ctrl="tracking"]')?.value || 0),
    };
    const state = { ...defaults, familyName: "Serif" };

    const syncMeta = () => {
      if (metaEl) metaEl.textContent = `${state.familyName} · ${state.size}px / ${state.weight}`;
    };

    const setCtrl = (key, val) => {
      state[key] = Number(val);
      const out = card.querySelector(`[data-fs-val="${key}"]`);
      if (key === "size") {
        card.style.setProperty("--fs-size", `${state.size}px`);
        if (out) out.textContent = `${state.size}px`;
      } else if (key === "weight") {
        card.style.setProperty("--fs-weight", String(state.weight));
        if (out) out.textContent = String(state.weight);
      } else if (key === "leading") {
        card.style.setProperty("--fs-leading", String(state.leading));
        if (out) out.textContent = state.leading.toFixed(2);
      } else if (key === "tracking") {
        card.style.setProperty("--fs-tracking", `${state.tracking}em`);
        if (out) out.textContent = `${state.tracking.toFixed(2)}em`;
      }
      syncMeta();
    };

    card.querySelectorAll("[data-fs-ctrl]").forEach((slider) => {
      slider.addEventListener("input", () => setCtrl(slider.dataset.fsCtrl, slider.value));
    });

    const selectFamilyBtn = (btn) => {
      familiesWrap.querySelectorAll(".fs-fam-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
      card.style.setProperty("--fs-family", btn.dataset.fsFam);
      state.familyName = btn.textContent.trim();
      syncMeta();
    };

    familiesWrap?.addEventListener("click", (e) => {
      const btn = e.target.closest(".fs-fam-btn");
      if (btn) selectFamilyBtn(btn);
    });

    card.querySelectorAll("[data-fs-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const view = btn.dataset.fsView;
        card.querySelectorAll("[data-fs-view]").forEach((b) => {
          const on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-selected", String(on));
        });
        card.querySelectorAll("[data-fs-pane]").forEach((p) => {
          const on = p.dataset.fsPane === view;
          p.hidden = !on;
          p.classList.toggle("is-active", on);
        });
      });
    });

    // Keep waterfall text synced with specimen edits
    specimen?.addEventListener("input", () => {
      const text = specimen.textContent || "";
      card.querySelectorAll("[data-fs-wf]").forEach((el) => { el.textContent = text; });
    });

    // Glyph Grid hover & click-to-copy
    card.querySelectorAll("[data-fs-glyph]").forEach((btn) => {
      const show = () => {
        if (bigGlyph) bigGlyph.textContent = btn.dataset.fsGlyph;
        if (cpOut) cpOut.textContent = `${btn.dataset.fsCp} · Click to copy`;
      };
      btn.addEventListener("mouseenter", show);
      btn.addEventListener("focus", show);
      btn.addEventListener("click", () => {
        show();
        copyToClipboard(btn.dataset.fsGlyph, `Copied "${btn.dataset.fsGlyph}" (${btn.dataset.fsCp})`);
      });
    });

    // Reset sliders
    card.querySelector("[data-fs-reset]")?.addEventListener("click", () => {
      Object.entries(defaults).forEach(([k, v]) => {
        const el = card.querySelector(`[data-fs-ctrl="${k}"]`);
        if (el) el.value = String(v);
        setCtrl(k, v);
      });
    });

    // Load local .woff2 / .ttf / .otf via FontFace API
    const loadFontFile = async (file) => {
      if (!file) return;
      const cleanName = file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9 _-]/g, "").trim() || "CustomFont";
      const faceName = `LRDL_${cleanName}_${Date.now().toString(36)}`;
      try {
        const buf = await file.arrayBuffer();
        const face = new FontFace(faceName, buf);
        await face.load();
        document.fonts.add(face);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "fs-fam-btn";
        btn.dataset.fsFam = `"${faceName}", var(--sans)`;
        btn.textContent = cleanName;
        familiesWrap.appendChild(btn);
        selectFamilyBtn(btn);
        DS.toast?.(`Loaded font "${cleanName}"`);
      } catch {
        DS.toast?.(`Could not load font "${file.name}"`);
      }
    };

    fileInput?.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      if (file) loadFontFile(file);
      fileInput.value = "";
    });

    stage.addEventListener("dragover", (e) => {
      e.preventDefault();
      stage.classList.add("is-drop");
    });
    stage.addEventListener("dragleave", () => stage.classList.remove("is-drop"));
    stage.addEventListener("drop", (e) => {
      e.preventDefault();
      stage.classList.remove("is-drop");
      const file = e.dataTransfer?.files?.[0];
      if (file) loadFontFile(file);
    });
  });
}

DS.addWirer((root) => {
  wireCodeStudios(root);
  wireDiagramViewers(root);
  wireGeoMaps(root);
  wireFontStudios(root);
});

export { devPack };
