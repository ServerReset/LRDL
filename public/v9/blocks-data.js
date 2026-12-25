/* LRDL v9 - Data, Spreadsheet, JSON, Hex & Archive Viewer Pack
   Registers 4 interactive data-inspection blocks (+ aliases) via register()
   and wires all behaviour via DS.addWirer(). Zero external dependencies. */

import { register } from "./blocks.js";
import { DS } from "./runtime.js";
import { esc, clsx, num, list, safeHref } from "./helpers.js";

/* ── shared utilities ──────────────────────────────────────────────── */

const formatBytes = (n) => {
  const bytes = Math.max(0, Number(n) || 0);
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2)} ${units[i]}`;
};

const downloadBlob = (content, filename, mime) => {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const unescapeInline = (str) => {
  const s = String(str ?? "");
  if (s.includes("\n")) return s;
  return s.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").replace(/\\t/g, "\t");
};

const attachDrop = (root, onFile) => {
  let depth = 0;
  const setOver = (on) => root.classList.toggle("is-dragover", on);
  root.addEventListener("dragenter", (e) => {
    e.preventDefault();
    depth++;
    setOver(true);
  });
  root.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  });
  root.addEventListener("dragleave", () => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) setOver(false);
  });
  root.addEventListener("drop", (e) => {
    e.preventDefault();
    depth = 0;
    setOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) onFile(file);
  });
};

const isLikelyText = (bytes) => {
  const len = Math.min(bytes.length, 512);
  if (len === 0) return true;
  let bad = 0;
  for (let i = 0; i < len; i++) {
    const b = bytes[i];
    if (b === 0) return false;
    if (b < 7 || (b > 14 && b < 32 && b !== 27)) bad++;
  }
  return bad / len < 0.12;
};

/* ══════════════════════════════════════════════════════════════════════
   1. SPREADSHEET / CSV VIEWER
   ══════════════════════════════════════════════════════════════════════ */

const colLetter = (idx) => {
  let s = "";
  let n = idx;
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
};

const colIndex = (letters) => {
  let n = 0;
  const up = letters.toUpperCase();
  for (let i = 0; i < up.length; i++) n = n * 26 + (up.charCodeAt(i) - 64);
  return n - 1;
};

const detectDelimiter = (text) => {
  const first = (text.split(/\r?\n/).find((l) => l.trim().length > 0)) || "";
  const count = (ch) => {
    let inQ = false;
    let c = 0;
    for (let i = 0; i < first.length; i++) {
      const k = first[i];
      if (k === '"') inQ = !inQ;
      else if (!inQ && k === ch) c++;
    }
    return c;
  };
  const tabs = count("\t");
  const commas = count(",");
  const semis = count(";");
  if (tabs > commas && tabs >= semis && tabs > 0) return "\t";
  if (semis > commas && semis > 0) return ";";
  return ",";
};

/* RFC-4180 compliant CSV/TSV parser */
const parseDelimited = (input, explicitDelim = "") => {
  const text = String(input ?? "").replace(/^\uFEFF/, "");
  if (!text.trim()) return { headers: ["Col A"], rows: [] };
  const delim = explicitDelim || detectDelimiter(text);
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"' && field.length === 0) {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  while (rows.length > 1 && rows[rows.length - 1].every((c) => c === "")) rows.pop();

  const maxCols = Math.max(1, ...rows.map((r) => r.length));
  const norm = rows.map((r) => {
    const copy = r.slice();
    while (copy.length < maxCols) copy.push("");
    return copy;
  });
  const headers = norm[0].map((h, i) => (h.trim() ? h.trim() : `Col ${colLetter(i)}`));
  return { headers, rows: norm.slice(1) };
};

const toCsvString = (headers, rows) => {
  const quote = (v) => {
    const s = String(v ?? "");
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(quote).join(","), ...rows.map((r) => r.map(quote).join(","))].join("\r\n");
};

/* Safe recursive-descent formula evaluator (=SUM(B1:B3), =AVG(...), =B1*C1, etc.) */
const createEvaluator = (rows) => {
  const cache = new Map();
  const visiting = new Set();

  const parseNum = (v) => {
    if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
    const s = String(v ?? "").trim().replace(/[$,%\s]/g, "");
    if (!s) return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  };

  const getCellNum = (r, c) => {
    if (r < 0 || r >= rows.length || c < 0 || c >= (rows[r]?.length || 0)) return 0;
    const val = evaluateCell(r, c);
    const n = parseNum(val);
    return Number.isFinite(n) ? n : 0;
  };

  const expandRange = (a, b) => {
    const m1 = a.match(/^([A-Z]+)(\d+)$/i);
    const m2 = b.match(/^([A-Z]+)(\d+)$/i);
    if (!m1 || !m2) return [];
    const c1 = colIndex(m1[1]);
    const r1 = Math.max(0, Number(m1[2]) - 1);
    const c2 = colIndex(m2[1]);
    const r2 = Math.max(0, Number(m2[2]) - 1);
    const rMin = Math.min(r1, r2), rMax = Math.max(r1, r2);
    const cMin = Math.min(c1, c2), cMax = Math.max(c1, c2);
    const out = [];
    for (let r = rMin; r <= rMax; r++) {
      for (let c = cMin; c <= cMax; c++) {
        if (r >= 0 && r < rows.length && c >= 0 && c < (rows[r]?.length || 0)) {
          const val = evaluateCell(r, c);
          const n = parseNum(val);
          if (Number.isFinite(n)) out.push(n);
        }
      }
    }
    return out;
  };

  const evalExpr = (expr) => {
    /* Replace range functions first: SUM, AVG, AVERAGE, MIN, MAX, COUNT */
    let resolved = expr.replace(
      /\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\s*\(([^()]*)\)/gi,
      (_, fnName, argStr) => {
        const fn = fnName.toUpperCase();
        const nums = [];
        argStr.split(",").map((s) => s.trim()).filter(Boolean).forEach((part) => {
          if (part.includes(":")) {
            const [a, b] = part.split(":").map((x) => x.trim());
            nums.push(...expandRange(a, b));
          } else if (/^[A-Z]+\d+$/i.test(part)) {
            const m = part.match(/^([A-Z]+)(\d+)$/i);
            const r = Number(m[2]) - 1;
            const c = colIndex(m[1]);
            const v = parseNum(evaluateCell(r, c));
            if (Number.isFinite(v)) nums.push(v);
          } else {
            const v = Number(part);
            if (Number.isFinite(v)) nums.push(v);
          }
        });
        if (fn === "COUNT") return String(nums.length);
        if (!nums.length) return "0";
        if (fn === "SUM") return String(nums.reduce((a, b) => a + b, 0));
        if (fn === "AVG" || fn === "AVERAGE") return String(nums.reduce((a, b) => a + b, 0) / nums.length);
        if (fn === "MIN") return String(Math.min(...nums));
        if (fn === "MAX") return String(Math.max(...nums));
        return "0";
      }
    );

    /* Replace single cell references like B2 */
    resolved = resolved.replace(/\b([A-Z]+)(\d+)\b/gi, (_, col, rowStr) => {
      return String(getCellNum(Number(rowStr) - 1, colIndex(col)));
    });

    /* Tokenize arithmetic expression */
    const tokens = [];
    let i = 0;
    while (i < resolved.length) {
      const ch = resolved[i];
      if (/\s/.test(ch)) { i++; continue; }
      if ("+-*/()".includes(ch)) { tokens.push(ch); i++; continue; }
      const numMatch = resolved.slice(i).match(/^\d+(?:\.\d+)?/);
      if (numMatch) { tokens.push(Number(numMatch[0])); i += numMatch[0].length; continue; }
      throw new Error("Syntax");
    }

    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseAdd = () => {
      let left = parseMul();
      while (peek() === "+" || peek() === "-") {
        const op = consume();
        const right = parseMul();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    };
    const parseMul = () => {
      let left = parseUnary();
      while (peek() === "*" || peek() === "/") {
        const op = consume();
        const right = parseUnary();
        left = op === "*" ? left * right : (right === 0 ? NaN : left / right);
      }
      return left;
    };
    const parseUnary = () => {
      if (peek() === "-") { consume(); return -parseUnary(); }
      if (peek() === "+") { consume(); return parseUnary(); }
      return parsePrimary();
    };
    const parsePrimary = () => {
      if (peek() === "(") {
        consume();
        const val = parseAdd();
        if (peek() === ")") consume();
        return val;
      }
      const tok = consume();
      if (typeof tok === "number") return tok;
      throw new Error("Token");
    };

    const result = parseAdd();
    if (!Number.isFinite(result)) return "#ERR";
    return Number.isInteger(result) ? String(result) : String(Number(result.toFixed(4)));
  };

  const evaluateCell = (r, c) => {
    const key = `${r}:${c}`;
    if (cache.has(key)) return cache.get(key);
    const raw = String(rows[r]?.[c] ?? "");
    if (!raw.trim().startsWith("=")) {
      cache.set(key, raw);
      return raw;
    }
    if (visiting.has(key)) return "#CYCLE";
    visiting.add(key);
    let out = "#ERR";
    try {
      out = evalExpr(raw.trim().slice(1));
    } catch {
      out = "#ERR";
    }
    visiting.delete(key);
    cache.set(key, out);
    return out;
  };

  return { evaluateCell, parseNum };
};

const DEFAULT_CSV = [
  "Item,Qty,Price,Total",
  "Paper,120,4.5,=B1*C1",
  "Ink,40,18,=B2*C2",
  "Binding,60,9,=B3*C3",
  "Summary,=SUM(B1:B3),=AVG(C1:C3),=SUM(D1:D3)",
].join("\n");

const renderSpreadsheetBlock = (o, body) => {
  const title = o.title || "Spreadsheet";
  const src = o.src ? safeHref(o.src, "") : "";
  const rawInline = o.csv || o.tsv || o.data || (body ? body.trim() : "");
  const inlineText = rawInline ? unescapeInline(rawInline) : "";
  const delim = o.delimiter || (o.tsv ? "\t" : "");
  const readonly = o.readonly === "true" || o.readonly === "";
  return `<section class="${clsx(o, "dv-card dv-sheet")}" data-dv-sheet`
    + (src ? ` data-src="${esc(src)}"` : "")
    + (delim ? ` data-delim="${esc(delim)}"` : "")
    + (readonly ? ` data-readonly="true"` : "")
    + ` aria-label="${esc(title)}">`
    + `<header class="dv-head">`
    + `<div class="dv-title-group"><span class="dv-badge" data-tone="mint">CSV</span><h3 class="dv-title">${esc(title)}</h3><span class="dv-status" data-dv-status></span></div>`
    + `<div class="dv-tools">`
    + `<label class="dv-search"><span class="sr-only">Filter rows</span><input type="search" placeholder="Filter cells…" data-dv-search></label>`
    + (!readonly ? `<button class="dv-btn" type="button" data-dv-add-row title="Add a new row">+ Row</button>` : "")
    + `<button class="dv-btn" type="button" data-dv-exp-csv>Export CSV</button>`
    + `<button class="dv-btn" type="button" data-dv-exp-json>Export JSON</button>`
    + `<label class="dv-btn dv-btn-file">Open File<input type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" hidden data-dv-file></label>`
    + `</div>`
    + `</header>`
    + `<div class="dv-drop-hint" aria-hidden="true">Drop .csv or .tsv file to load</div>`
    + `<div class="dv-sheet-wrap" tabindex="0"><table class="dv-table" data-dv-table></table></div>`
    + `<footer class="dv-foot" data-dv-foot aria-live="polite"></footer>`
    + `<template data-dv-seed>${esc(inlineText)}</template>`
    + `</section>`;
};

function wireSpreadsheets(root) {
  root.querySelectorAll("[data-dv-sheet]").forEach((el) => {
    if (el.__dvSheet) return;
    el.__dvSheet = true;

    const table = el.querySelector("[data-dv-table]");
    const foot = el.querySelector("[data-dv-foot]");
    const status = el.querySelector("[data-dv-status]");
    const searchInput = el.querySelector("[data-dv-search]");
    const fileInput = el.querySelector("[data-dv-file]");
    const seedTpl = el.querySelector("[data-dv-seed]");
    const readonly = el.dataset.readonly === "true";

    const state = {
      headers: [],
      rows: [],
      sortCol: -1,
      sortDir: 0, /* 0 none, 1 asc, -1 desc */
      query: "",
      activeCol: -1,
      fileName: (el.querySelector(".dv-title")?.textContent || "spreadsheet").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    };

    const loadText = (text, label = "") => {
      const parsed = parseDelimited(text, el.dataset.delim || "");
      state.headers = parsed.headers;
      state.rows = parsed.rows;
      state.sortCol = -1;
      state.sortDir = 0;
      if (label && status) status.textContent = label;
      render();
    };

    const render = () => {
      const { evaluateCell, parseNum } = createEvaluator(state.rows);
      const q = state.query.trim().toLowerCase();

      /* Build indexed view so edits map back to original row index */
      let view = state.rows.map((row, rIdx) => ({
        rIdx,
        raw: row,
        vals: row.map((_, cIdx) => evaluateCell(rIdx, cIdx)),
      }));

      if (q) {
        view = view.filter((item) => item.vals.some((v) => String(v).toLowerCase().includes(q)));
      }

      if (state.sortCol >= 0 && state.sortDir !== 0) {
        const c = state.sortCol;
        const dir = state.sortDir;
        view.sort((a, b) => {
          const va = a.vals[c] ?? "";
          const vb = b.vals[c] ?? "";
          const na = parseNum(va);
          const nb = parseNum(vb);
          if (Number.isFinite(na) && Number.isFinite(nb)) return (na - nb) * dir;
          return String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: "base" }) * dir;
        });
      }

      const headCells = state.headers.map((h, cIdx) => {
        const sorted = state.sortCol === cIdx ? state.sortDir : 0;
        const ariaSort = sorted === 1 ? "ascending" : sorted === -1 ? "descending" : "none";
        const arrow = sorted === 1 ? "▲" : sorted === -1 ? "▼" : "⇅";
        return `<th scope="col" aria-sort="${ariaSort}">`
          + `<button type="button" class="dv-th-btn${sorted ? " is-sorted" : ""}" data-sort-col="${cIdx}">`
          + `<span class="dv-col-ref">${colLetter(cIdx)}</span>`
          + `<span class="dv-col-name">${esc(h)}</span>`
          + `<span class="dv-sort-ico" aria-hidden="true">${arrow}</span>`
          + `</button></th>`;
      }).join("");

      const bodyRows = view.length
        ? view.map((item) => {
          const cells = item.vals.map((val, cIdx) => {
            const raw = item.raw[cIdx] ?? "";
            const isFormula = String(raw).trim().startsWith("=");
            const isNum = Number.isFinite(parseNum(val));
            return `<td class="${isNum ? "is-num" : ""}${isFormula ? " is-formula" : ""}"`
              + ` data-r="${item.rIdx}" data-c="${cIdx}"`
              + (isFormula ? ` title="Formula: ${esc(raw)}"` : "")
              + `${readonly ? "" : ' tabindex="0" role="gridcell"'}>${esc(val)}</td>`;
          }).join("");
          return `<tr><th scope="row" class="dv-row-num">${item.rIdx + 1}</th>${cells}</tr>`;
        }).join("")
        : `<tr><td colspan="${state.headers.length + 1}" class="dv-empty">No matching rows</td></tr>`;

      table.innerHTML = `<thead><tr><th class="dv-corner" aria-label="Row number">#</th>${headCells}</tr></thead><tbody>${bodyRows}</tbody>`;

      /* Live footer summary */
      const numericCols = [];
      for (let c = 0; c < state.headers.length; c++) {
        const nums = view.map((item) => parseNum(item.vals[c])).filter((n) => Number.isFinite(n));
        if (nums.length > 0) {
          const sum = nums.reduce((a, b) => a + b, 0);
          numericCols.push({
            col: c,
            name: state.headers[c],
            count: nums.length,
            sum,
            avg: sum / nums.length,
            min: Math.min(...nums),
            max: Math.max(...nums),
          });
        }
      }

      const pick = numericCols.find((x) => x.col === state.activeCol) || numericCols[0];
      const fmt = (n) => (Number.isInteger(n) ? n.toLocaleString() : Number(n.toFixed(2)).toLocaleString());
      const statsHtml = pick
        ? `<div class="dv-stats">`
          + `<span class="dv-stat"><b>${esc(pick.name)}</b></span>`
          + `<span class="dv-stat">Sum <b>${esc(fmt(pick.sum))}</b></span>`
          + `<span class="dv-stat">Avg <b>${esc(fmt(pick.avg))}</b></span>`
          + `<span class="dv-stat">Min <b>${esc(fmt(pick.min))}</b></span>`
          + `<span class="dv-stat">Max <b>${esc(fmt(pick.max))}</b></span>`
          + `</div>`
        : `<div class="dv-stats"><span class="dv-stat">No numeric columns in view</span></div>`;

      foot.innerHTML = `<div class="dv-meta"><span><b>${view.length}</b> / ${state.rows.length} rows</span><span><b>${state.headers.length}</b> cols</span>${!readonly ? `<span class="dv-hint">Click any cell to edit · supports <code>=SUM(B1:B3)</code>, <code>=AVG(...)</code></span>` : ""}</div>${statsHtml}`;
    };

    const startEdit = (td) => {
      if (readonly || td.querySelector("input")) return;
      const r = Number(td.dataset.r);
      const c = Number(td.dataset.c);
      if (!Number.isInteger(r) || !Number.isInteger(c)) return;
      state.activeCol = c;
      const prevRaw = state.rows[r]?.[c] ?? "";
      const input = document.createElement("input");
      input.type = "text";
      input.className = "dv-cell-input";
      input.value = prevRaw;
      input.setAttribute("aria-label", `Edit ${colLetter(c)}${r + 1}`);
      td.textContent = "";
      td.classList.add("is-editing");
      td.appendChild(input);
      input.focus();
      input.select();

      let done = false;
      const finish = (commit) => {
        if (done) return;
        done = true;
        if (commit) state.rows[r][c] = input.value;
        render();
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); finish(true); }
        else if (e.key === "Escape") { e.preventDefault(); finish(false); }
      });
      input.addEventListener("blur", () => finish(true));
    };

    table.addEventListener("click", (e) => {
      const sortBtn = e.target.closest("[data-sort-col]");
      if (sortBtn) {
        const c = Number(sortBtn.dataset.sortCol);
        state.activeCol = c;
        if (state.sortCol !== c) { state.sortCol = c; state.sortDir = 1; }
        else if (state.sortDir === 1) state.sortDir = -1;
        else { state.sortCol = -1; state.sortDir = 0; }
        render();
        return;
      }
      const td = e.target.closest("td[data-r]");
      if (td) startEdit(td);
    });

    table.addEventListener("keydown", (e) => {
      const td = e.target.closest("td[data-r]");
      if (td && (e.key === "Enter" || e.key === "F2") && !td.querySelector("input")) {
        e.preventDefault();
        startEdit(td);
      }
    });

    searchInput?.addEventListener("input", () => {
      state.query = searchInput.value;
      render();
    });

    el.querySelector("[data-dv-add-row]")?.addEventListener("click", () => {
      state.rows.push(new Array(state.headers.length).fill(""));
      render();
    });

    el.querySelector("[data-dv-exp-csv]")?.addEventListener("click", () => {
      const { evaluateCell } = createEvaluator(state.rows);
      const evalRows = state.rows.map((r, rIdx) => r.map((_, cIdx) => evaluateCell(rIdx, cIdx)));
      downloadBlob(toCsvString(state.headers, evalRows), `${state.fileName}.csv`, "text/csv;charset=utf-8");
      DS.toast({ text: "Exported CSV", tone: "ok", ms: 1800 });
    });

    el.querySelector("[data-dv-exp-json]")?.addEventListener("click", () => {
      const { evaluateCell, parseNum } = createEvaluator(state.rows);
      const objects = state.rows.map((r, rIdx) => {
        const obj = {};
        state.headers.forEach((h, cIdx) => {
          const val = evaluateCell(rIdx, cIdx);
          const n = parseNum(val);
          obj[h] = val !== "" && Number.isFinite(n) && String(n) === val.trim() ? n : val;
        });
        return obj;
      });
      downloadBlob(JSON.stringify(objects, null, 2), `${state.fileName}.json`, "application/json;charset=utf-8");
      DS.toast({ text: "Exported JSON", tone: "ok", ms: 1800 });
    });

    const handleFile = (file) => {
      const reader = new FileReader();
      reader.onload = () => {
        state.fileName = file.name.replace(/\.[^.]+$/, "") || "spreadsheet";
        loadText(String(reader.result || ""), `${file.name} (${formatBytes(file.size)})`);
        DS.toast({ text: `Loaded ${file.name}`, tone: "ok", ms: 1800 });
      };
      reader.readAsText(file);
    };

    fileInput?.addEventListener("change", () => {
      if (fileInput.files?.[0]) handleFile(fileInput.files[0]);
      fileInput.value = "";
    });
    attachDrop(el, handleFile);

    /* Initial load */
    const seed = seedTpl?.content?.textContent || seedTpl?.textContent || "";
    if (el.dataset.src) {
      if (status) status.textContent = "Loading…";
      fetch(el.dataset.src)
        .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); })
        .then((txt) => loadText(txt, el.dataset.src.split("/").pop() || "Loaded"))
        .catch(() => {
          loadText(seed || DEFAULT_CSV, "Fallback sample");
        });
    } else {
      loadText(seed || DEFAULT_CSV);
    }
  });
}

/* ══════════════════════════════════════════════════════════════════════
   2. JSON VIEWER / EXPLORER
   ══════════════════════════════════════════════════════════════════════ */

const DEFAULT_JSON = {
  name: "LRDL",
  version: 9,
  codename: "Paperback",
  zeroDependencies: true,
  features: ["bar", "3d", "pdf", "spreadsheet", "json", "hex", "archive"],
  meta: { license: "MIT", author: null },
};

const jsonType = (v) => {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v;
};

const jsonPathSeg = (parent, key, isArr) => {
  if (isArr) return `${parent}[${key}]`;
  if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key)) return `${parent}.${key}`;
  return `${parent}[${JSON.stringify(key)}]`;
};

const renderJsonBlock = (o, body) => {
  const title = o.title || "JSON Explorer";
  const src = o.src ? safeHref(o.src, "") : "";
  const inlineData = o.data || (body ? body.trim() : "");
  const depth = num(o.depth, 4, 0, 20);
  return `<section class="${clsx(o, "dv-card dv-json")}" data-dv-json data-depth="${depth}"`
    + (src ? ` data-src="${esc(src)}"` : "")
    + ` aria-label="${esc(title)}">`
    + `<header class="dv-head">`
    + `<div class="dv-title-group"><span class="dv-badge" data-tone="sky">JSON</span><h3 class="dv-title">${esc(title)}</h3><span class="dv-status" data-dv-status></span></div>`
    + `<div class="dv-tools">`
    + `<label class="dv-search"><span class="sr-only">Search JSON</span><input type="search" placeholder="Search keys or values…" data-dv-search></label>`
    + `<span class="dv-match-pill" data-dv-matches aria-live="polite"></span>`
    + `<button class="dv-btn" type="button" data-dv-expand>Expand All</button>`
    + `<button class="dv-btn" type="button" data-dv-collapse>Collapse All</button>`
    + `<button class="dv-btn" type="button" data-dv-mode aria-pressed="false">Raw</button>`
    + `<button class="dv-btn" type="button" data-dv-copy>Copy JSON</button>`
    + `<label class="dv-btn dv-btn-file">Open JSON<input type="file" accept=".json,application/json" hidden data-dv-file></label>`
    + `</div>`
    + `</header>`
    + `<div class="dv-drop-hint" aria-hidden="true">Drop .json file to inspect</div>`
    + `<div class="dv-json-body" data-dv-tree></div>`
    + `<pre class="dv-json-raw" data-dv-raw hidden></pre>`
    + `<footer class="dv-foot dv-json-foot" data-dv-foot><span class="dv-path-label">JSONPath:</span><code class="dv-path-val" data-dv-path>$</code><span class="dv-hint">Click any node to copy its path</span></footer>`
    + `<template data-dv-seed>${esc(inlineData)}</template>`
    + `</section>`;
};

function wireJsonViewers(root) {
  root.querySelectorAll("[data-dv-json]").forEach((el) => {
    if (el.__dvJson) return;
    el.__dvJson = true;

    const treeEl = el.querySelector("[data-dv-tree]");
    const rawEl = el.querySelector("[data-dv-raw]");
    const status = el.querySelector("[data-dv-status]");
    const matchPill = el.querySelector("[data-dv-matches]");
    const pathEl = el.querySelector("[data-dv-path]");
    const searchInput = el.querySelector("[data-dv-search]");
    const modeBtn = el.querySelector("[data-dv-mode]");
    const fileInput = el.querySelector("[data-dv-file]");
    const seedTpl = el.querySelector("[data-dv-seed]");
    const defaultDepth = Number(el.dataset.depth || 4);

    const state = {
      data: DEFAULT_JSON,
      rawMode: false,
      query: "",
      collapsed: new Set(),
      allContainers: [],
    };

    const collectContainers = (val, path, depth) => {
      const t = jsonType(val);
      if (t !== "object" && t !== "array") return;
      state.allContainers.push(path);
      if (depth >= defaultDepth) state.collapsed.add(path);
      const entries = t === "array" ? val.map((v, i) => [i, v]) : Object.entries(val);
      for (const [k, v] of entries) collectContainers(v, jsonPathSeg(path, k, t === "array"), depth + 1);
    };

    const loadData = (obj, label = "") => {
      state.data = obj;
      state.collapsed = new Set();
      state.allContainers = [];
      collectContainers(obj, "$", 0);
      if (status) status.textContent = label;
      render();
    };

    const showError = (msg) => {
      treeEl.innerHTML = `<div class="dv-error" role="alert">${esc(msg)}</div>`;
      rawEl.textContent = "";
    };

    const render = () => {
      const q = state.query.trim().toLowerCase();
      let matches = 0;

      /* Precompute ancestor expansion for search matches */
      const forceOpen = new Set();
      const matchedPaths = new Set();
      if (q) {
        const scan = (val, keyLabel, path, ancestors) => {
          const t = jsonType(val);
          const isContainer = t === "object" || t === "array";
          const valStr = isContainer ? "" : String(val);
          const hit = (keyLabel !== null && String(keyLabel).toLowerCase().includes(q))
            || (!isContainer && valStr.toLowerCase().includes(q));
          if (hit) {
            matches++;
            matchedPaths.add(path);
            ancestors.forEach((a) => forceOpen.add(a));
          }
          if (isContainer) {
            const nextAnc = [...ancestors, path];
            const entries = t === "array" ? val.map((v, i) => [i, v]) : Object.entries(val);
            for (const [k, v] of entries) {
              scan(v, k, jsonPathSeg(path, k, t === "array"), nextAnc);
            }
          }
        };
        scan(state.data, null, "$", []);
      }

      const buildNode = (val, keyLabel, path) => {
        const t = jsonType(val);
        const isHit = matchedPaths.has(path);
        const keyHtml = keyLabel !== null
          ? `<button type="button" class="dv-j-key" data-jpath="${esc(path)}">${esc(String(keyLabel))}</button><span class="dv-j-colon">:</span>`
          : "";
        const typeBadge = `<span class="dv-j-type" data-jtype="${t}">${t}</span>`;

        if (t === "object" || t === "array") {
          const entries = t === "array" ? val.map((v, i) => [i, v]) : Object.entries(val);
          const isCollapsed = state.collapsed.has(path) && !forceOpen.has(path);
          const openB = t === "array" ? "[" : "{";
          const closeB = t === "array" ? "]" : "}";
          const summary = t === "array" ? `${entries.length} item${entries.length === 1 ? "" : "s"}` : `${entries.length} key${entries.length === 1 ? "" : "s"}`;
          const childrenHtml = !isCollapsed && entries.length
            ? `<div class="dv-j-children">${entries.map(([k, v]) => buildNode(v, k, jsonPathSeg(path, k, t === "array"))).join("")}</div>`
            : "";

          return `<div class="dv-j-node${isHit ? " is-match" : ""}">`
            + `<div class="dv-j-row">`
            + `<button type="button" class="dv-j-toggle" data-jtoggle="${esc(path)}" aria-expanded="${String(!isCollapsed)}" aria-label="${isCollapsed ? "Expand" : "Collapse"} ${esc(path)}">${isCollapsed ? "▸" : "▾"}</button>`
            + keyHtml
            + `<button type="button" class="dv-j-val dv-j-branch" data-jpath="${esc(path)}">${openB}<span class="dv-j-count">${summary}</span>${isCollapsed || !entries.length ? closeB : ""}</button>`
            + typeBadge
            + `</div>`
            + childrenHtml
            + (!isCollapsed && entries.length ? `<div class="dv-j-close">${closeB}</div>` : "")
            + `</div>`;
        }

        const display = t === "string" ? JSON.stringify(val) : String(val);
        return `<div class="dv-j-node${isHit ? " is-match" : ""}">`
          + `<div class="dv-j-row">`
          + `<span class="dv-j-leaf-pad" aria-hidden="true"></span>`
          + keyHtml
          + `<button type="button" class="dv-j-val" data-jtype="${t}" data-jpath="${esc(path)}">${esc(display)}</button>`
          + typeBadge
          + `</div></div>`;
      };

      treeEl.innerHTML = buildNode(state.data, null, "$");
      rawEl.textContent = JSON.stringify(state.data, null, 2);
      treeEl.hidden = state.rawMode;
      rawEl.hidden = !state.rawMode;
      if (matchPill) {
        matchPill.textContent = q ? `${matches} match${matches === 1 ? "" : "es"}` : "";
        matchPill.hidden = !q;
      }
    };

    treeEl.addEventListener("click", (e) => {
      const toggle = e.target.closest("[data-jtoggle]");
      if (toggle) {
        const p = toggle.dataset.jtoggle;
        if (state.collapsed.has(p)) state.collapsed.delete(p);
        else state.collapsed.add(p);
        render();
        return;
      }
      const nodeBtn = e.target.closest("[data-jpath]");
      if (nodeBtn) {
        const p = nodeBtn.dataset.jpath;
        if (pathEl) pathEl.textContent = p;
        DS.copy(p);
      }
    });

    searchInput?.addEventListener("input", () => {
      state.query = searchInput.value;
      render();
    });

    el.querySelector("[data-dv-expand]")?.addEventListener("click", () => {
      state.collapsed.clear();
      render();
    });

    el.querySelector("[data-dv-collapse]")?.addEventListener("click", () => {
      state.collapsed = new Set(state.allContainers.filter((p) => p !== "$"));
      render();
    });

    modeBtn?.addEventListener("click", () => {
      state.rawMode = !state.rawMode;
      modeBtn.setAttribute("aria-pressed", String(state.rawMode));
      modeBtn.textContent = state.rawMode ? "Tree" : "Raw";
      render();
    });

    el.querySelector("[data-dv-copy]")?.addEventListener("click", () => {
      DS.copy(JSON.stringify(state.data, null, 2));
    });

    const handleFile = (file) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          loadData(parsed, `${file.name} (${formatBytes(file.size)})`);
          DS.toast({ text: `Loaded ${file.name}`, tone: "ok", ms: 1800 });
        } catch (err) {
          showError(`Invalid JSON in ${file.name}: ${err.message}`);
        }
      };
      reader.readAsText(file);
    };

    fileInput?.addEventListener("change", () => {
      if (fileInput.files?.[0]) handleFile(fileInput.files[0]);
      fileInput.value = "";
    });
    attachDrop(el, handleFile);

    /* Initial load */
    const seed = (seedTpl?.content?.textContent || seedTpl?.textContent || "").trim();
    if (el.dataset.src) {
      if (status) status.textContent = "Loading…";
      fetch(el.dataset.src)
        .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
        .then((obj) => loadData(obj, el.dataset.src.split("/").pop() || "Loaded"))
        .catch(() => {
          try { loadData(seed ? JSON.parse(seed) : DEFAULT_JSON, "Fallback sample"); }
          catch { loadData(DEFAULT_JSON, "Fallback sample"); }
        });
    } else if (seed) {
      try { loadData(JSON.parse(seed)); }
      catch (err) { showError(`Invalid inline JSON: ${err.message}`); }
    } else {
      loadData(DEFAULT_JSON);
    }
  });
}

/* ══════════════════════════════════════════════════════════════════════
   3. HEX / BINARY VIEWER
   ══════════════════════════════════════════════════════════════════════ */

const parseHexString = (str) => {
  const clean = String(str ?? "").replace(/[^0-9a-fA-F]/g, "");
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
};

const DEFAULT_HEX_TEXT = "LRDL v9 binary inspector sample payload — click any byte to inspect offset, hex, binary, and little-endian integers.";

const renderHexBlock = (o, body) => {
  const title = o.title || "Hex Viewer";
  const src = o.src ? safeHref(o.src, "") : "";
  const text = o.text ? unescapeInline(o.text) : (body ? body.trim() : "");
  const hex = o.hex || "";
  const pageSize = Math.max(64, Math.min(4096, Math.round(num(o["page-size"], 512) / 16) * 16));

  return `<section class="${clsx(o, "dv-card dv-hex")}" data-dv-hex data-page-size="${pageSize}"`
    + (src ? ` data-src="${esc(src)}"` : "")
    + (hex ? ` data-hex="${esc(hex)}"` : "")
    + ` aria-label="${esc(title)}">`
    + `<header class="dv-head">`
    + `<div class="dv-title-group"><span class="dv-badge" data-tone="rust">HEX</span><h3 class="dv-title">${esc(title)}</h3><span class="dv-status" data-dv-status></span></div>`
    + `<div class="dv-tools">`
    + `<label class="dv-search"><span class="sr-only">Search bytes</span><input type="search" placeholder="Search ASCII or hex (e.g. 4c 52)…" data-dv-search></label>`
    + `<button class="dv-btn" type="button" data-dv-find-mode aria-pressed="false" title="Toggle ASCII or Hex search">ASCII</button>`
    + `<span class="dv-match-pill" data-dv-matches hidden></span>`
    + `<button class="dv-btn" type="button" data-dv-next-match hidden title="Next match">Next</button>`
    + `<label class="dv-btn dv-btn-file">Open Binary<input type="file" hidden data-dv-file></label>`
    + `</div>`
    + `</header>`
    + `<div class="dv-drop-hint" aria-hidden="true">Drop any binary file to inspect</div>`
    + `<div class="dv-hex-inspector" data-dv-inspector aria-live="polite"></div>`
    + `<div class="dv-hex-scroll" tabindex="0"><div class="dv-hex-grid" data-dv-grid></div></div>`
    + `<footer class="dv-foot dv-hex-foot">`
    + `<div class="dv-meta" data-dv-meta></div>`
    + `<div class="dv-pager">`
    + `<button class="dv-btn" type="button" data-dv-prev>← Prev</button>`
    + `<span class="dv-page-info" data-dv-page></span>`
    + `<button class="dv-btn" type="button" data-dv-next>Next →</button>`
    + `</div>`
    + `</footer>`
    + `<template data-dv-seed>${esc(text)}</template>`
    + `</section>`;
};

function wireHexViewers(root) {
  root.querySelectorAll("[data-dv-hex]").forEach((el) => {
    if (el.__dvHex) return;
    el.__dvHex = true;

    const gridEl = el.querySelector("[data-dv-grid]");
    const inspEl = el.querySelector("[data-dv-inspector]");
    const metaEl = el.querySelector("[data-dv-meta]");
    const pageEl = el.querySelector("[data-dv-page]");
    const status = el.querySelector("[data-dv-status]");
    const searchInput = el.querySelector("[data-dv-search]");
    const modeBtn = el.querySelector("[data-dv-find-mode]");
    const matchPill = el.querySelector("[data-dv-matches]");
    const nextMatchBtn = el.querySelector("[data-dv-next-match]");
    const prevBtn = el.querySelector("[data-dv-prev]");
    const nextBtn = el.querySelector("[data-dv-next]");
    const fileInput = el.querySelector("[data-dv-file]");
    const seedTpl = el.querySelector("[data-dv-seed]");
    const pageSize = Number(el.dataset.pageSize || 512);

    const state = {
      bytes: new Uint8Array(0),
      page: 0,
      selected: 0,
      hexSearch: false,
      query: "",
      matches: [],
      matchLen: 0,
      matchCursor: 0,
    };

    const hex2 = (b) => b.toString(16).padStart(2, "0").toUpperCase();
    const hex8 = (n) => n.toString(16).padStart(8, "0").toUpperCase();

    const updateInspector = () => {
      const len = state.bytes.length;
      if (!len) {
        inspEl.innerHTML = `<span class="dv-hint">Empty buffer</span>`;
        return;
      }
      const idx = Math.max(0, Math.min(len - 1, state.selected));
      const b = state.bytes[idx];
      const dv = new DataView(state.bytes.buffer, state.bytes.byteOffset, state.bytes.byteLength);
      const int8 = dv.getInt8(idx);
      const u16 = idx + 2 <= len ? dv.getUint16(idx, true) : "—";
      const u32 = idx + 4 <= len ? dv.getUint32(idx, true) : "—";
      const ch = b >= 32 && b <= 126 ? String.fromCharCode(b) : "·";

      inspEl.innerHTML = [
        ["Offset", `0x${hex8(idx)} (${idx})`],
        ["Hex", `0x${hex2(b)}`],
        ["Binary", b.toString(2).padStart(8, "0")],
        ["uint8", String(b)],
        ["int8", String(int8)],
        ["uint16 LE", String(u16)],
        ["uint32 LE", String(u32)],
        ["ASCII", ch],
      ].map(([k, v]) => `<div class="dv-insp-cell"><span>${k}</span><code>${esc(v)}</code></div>`).join("");
    };

    const runSearch = () => {
      const q = state.query.trim();
      state.matches = [];
      state.matchLen = 0;
      state.matchCursor = 0;
      if (!q) return;

      const needle = state.hexSearch ? parseHexString(q) : new TextEncoder().encode(q);
      if (!needle.length) return;
      state.matchLen = needle.length;
      const hay = state.bytes;
      const maxMatches = 2000;
      for (let i = 0; i <= hay.length - needle.length; i++) {
        let ok = true;
        for (let j = 0; j < needle.length; j++) {
          if (hay[i + j] !== needle[j]) { ok = false; break; }
        }
        if (ok) {
          state.matches.push(i);
          if (state.matches.length >= maxMatches) break;
        }
      }
      if (state.matches.length) {
        state.selected = state.matches[0];
        state.page = Math.floor(state.selected / pageSize);
      }
    };

    const render = () => {
      const total = state.bytes.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      state.page = Math.max(0, Math.min(totalPages - 1, state.page));
      const start = state.page * pageSize;
      const end = Math.min(total, start + pageSize);

      /* Build set of highlighted byte indices on current page */
      const hitSet = new Set();
      for (const m of state.matches) {
        if (m + state.matchLen <= start || m >= end) continue;
        for (let k = Math.max(start, m); k < Math.min(end, m + state.matchLen); k++) hitSet.add(k);
      }

      const rows = [];
      for (let off = start; off < end; off += 16) {
        let hexHtml = "";
        let ascHtml = "";
        for (let j = 0; j < 16; j++) {
          const idx = off + j;
          const gap = j === 8 ? " is-mid" : "";
          if (idx < end) {
            const b = state.bytes[idx];
            const sel = idx === state.selected ? " is-sel" : "";
            const hit = hitSet.has(idx) ? " is-hit" : "";
            const zero = b === 0 ? " is-zero" : "";
            const ch = b >= 32 && b <= 126 ? String.fromCharCode(b) : "·";
            hexHtml += `<button type="button" class="dv-hb${gap}${sel}${hit}${zero}" data-bidx="${idx}">${hex2(b)}</button>`;
            ascHtml += `<button type="button" class="dv-ac${sel}${hit}${b < 32 || b > 126 ? " is-np" : ""}" data-bidx="${idx}">${esc(ch)}</button>`;
          } else {
            hexHtml += `<span class="dv-hb is-pad${gap}">  </span>`;
            ascHtml += `<span class="dv-ac is-pad"> </span>`;
          }
        }
        rows.push(`<div class="dv-hex-row"><span class="dv-hex-off">${hex8(off)}</span><div class="dv-hex-bytes">${hexHtml}</div><div class="dv-hex-ascii">${ascHtml}</div></div>`);
      }

      gridEl.innerHTML = rows.length ? rows.join("") : `<div class="dv-empty">No bytes to display</div>`;
      updateInspector();

      if (metaEl) {
        metaEl.innerHTML = `<span><b>${formatBytes(total)}</b> (${total.toLocaleString()} bytes)</span>`
          + `<span>Showing <code>0x${hex8(start)}</code>–<code>0x${hex8(Math.max(start, end - 1))}</code></span>`;
      }
      if (pageEl) pageEl.textContent = `Page ${state.page + 1} / ${totalPages}`;
      if (prevBtn) prevBtn.disabled = state.page <= 0;
      if (nextBtn) nextBtn.disabled = state.page >= totalPages - 1;

      if (matchPill) {
        const hasQ = Boolean(state.query.trim());
        matchPill.hidden = !hasQ;
        matchPill.textContent = hasQ ? `${state.matches.length} match${state.matches.length === 1 ? "" : "es"}` : "";
      }
      if (nextMatchBtn) nextMatchBtn.hidden = state.matches.length <= 1;
    };

    const loadBytes = (u8, label = "") => {
      state.bytes = u8;
      state.page = 0;
      state.selected = 0;
      if (status) status.textContent = label;
      runSearch();
      render();
    };

    gridEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-bidx]");
      if (!btn) return;
      const idx = Number(btn.dataset.bidx);
      state.selected = idx;
      gridEl.querySelectorAll(".is-sel").forEach((n) => n.classList.remove("is-sel"));
      gridEl.querySelectorAll(`[data-bidx="${idx}"]`).forEach((n) => n.classList.add("is-sel"));
      updateInspector();
    });

    gridEl.addEventListener("pointerover", (e) => {
      const btn = e.target.closest("[data-bidx]");
      gridEl.querySelectorAll(".is-hover").forEach((n) => n.classList.remove("is-hover"));
      if (!btn) return;
      gridEl.querySelectorAll(`[data-bidx="${btn.dataset.bidx}"]`).forEach((n) => n.classList.add("is-hover"));
    });
    gridEl.addEventListener("pointerleave", () => {
      gridEl.querySelectorAll(".is-hover").forEach((n) => n.classList.remove("is-hover"));
    });

    searchInput?.addEventListener("input", () => {
      state.query = searchInput.value;
      runSearch();
      render();
    });

    modeBtn?.addEventListener("click", () => {
      state.hexSearch = !state.hexSearch;
      modeBtn.setAttribute("aria-pressed", String(state.hexSearch));
      modeBtn.textContent = state.hexSearch ? "Hex" : "ASCII";
      runSearch();
      render();
    });

    nextMatchBtn?.addEventListener("click", () => {
      if (!state.matches.length) return;
      state.matchCursor = (state.matchCursor + 1) % state.matches.length;
      state.selected = state.matches[state.matchCursor];
      state.page = Math.floor(state.selected / pageSize);
      render();
    });

    prevBtn?.addEventListener("click", () => { state.page--; render(); });
    nextBtn?.addEventListener("click", () => { state.page++; render(); });

    const handleFile = (file) => {
      const reader = new FileReader();
      reader.onload = () => {
        loadBytes(new Uint8Array(reader.result), `${file.name} (${formatBytes(file.size)})`);
        DS.toast({ text: `Inspecting ${file.name}`, tone: "ok", ms: 1800 });
      };
      reader.readAsArrayBuffer(file);
    };

    fileInput?.addEventListener("change", () => {
      if (fileInput.files?.[0]) handleFile(fileInput.files[0]);
      fileInput.value = "";
    });
    attachDrop(el, handleFile);

    /* Initial load */
    const seedText = seedTpl?.content?.textContent || seedTpl?.textContent || "";
    if (el.dataset.src) {
      if (status) status.textContent = "Loading…";
      fetch(el.dataset.src)
        .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); })
        .then((buf) => loadBytes(new Uint8Array(buf), el.dataset.src.split("/").pop() || "Loaded"))
        .catch(() => loadBytes(new TextEncoder().encode(seedText || DEFAULT_HEX_TEXT), "Fallback sample"));
    } else if (el.dataset.hex) {
      loadBytes(parseHexString(el.dataset.hex), "Hex payload");
    } else {
      loadBytes(new TextEncoder().encode(seedText || DEFAULT_HEX_TEXT));
    }
  });
}

/* ══════════════════════════════════════════════════════════════════════
   4. ARCHIVE / ZIP VIEWER (Pure-JS ZIP Central Directory Parser)
   ══════════════════════════════════════════════════════════════════════ */

const decodeDosDateTime = (date, time) => {
  const year = ((date >> 9) & 0x7f) + 1980;
  const month = String((date >> 5) & 0x0f).padStart(2, "0");
  const day = String(date & 0x1f).padStart(2, "0");
  const hour = String((time >> 11) & 0x1f).padStart(2, "0");
  const min = String((time >> 5) & 0x3f).padStart(2, "0");
  return `${year}-${month}-${day} ${hour}:${min}`;
};

const METHOD_NAMES = { 0: "Stored", 8: "Deflate", 9: "Deflate64", 12: "BZIP2", 14: "LZMA", 93: "Zstd" };

/* Pure-JS ZIP Central Directory parser */
function parseZip(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 22) throw new Error("File too small to be a valid ZIP archive.");

  /* Locate End of Central Directory (EOCD) signature 0x06054b50 */
  const minPos = Math.max(0, bytes.length - 65557);
  let eocdPos = -1;
  for (let i = bytes.length - 22; i >= minPos; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos < 0) throw new Error("ZIP End of Central Directory not found.");

  const cdCount = dv.getUint16(eocdPos + 10, true);
  const cdSize = dv.getUint32(eocdPos + 12, true);
  const cdOffset = dv.getUint32(eocdPos + 16, true);
  const decoder = new TextDecoder("utf-8", { fatal: false });
  const entries = [];

  let pos = cdOffset;
  const cdEnd = Math.min(bytes.length, cdOffset + cdSize);

  for (let idx = 0; idx < cdCount && pos + 46 <= cdEnd; idx++) {
    if (dv.getUint32(pos, true) !== 0x02014b50) break;
    const method = dv.getUint16(pos + 10, true);
    const modTime = dv.getUint16(pos + 12, true);
    const modDate = dv.getUint16(pos + 14, true);
    const crc32 = dv.getUint32(pos + 16, true);
    const compressedSize = dv.getUint32(pos + 20, true);
    const uncompressedSize = dv.getUint32(pos + 24, true);
    const nameLen = dv.getUint16(pos + 28, true);
    const extraLen = dv.getUint16(pos + 30, true);
    const commentLen = dv.getUint16(pos + 32, true);
    const localHeaderOffset = dv.getUint32(pos + 42, true);

    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    const isDir = name.endsWith("/");

    let rawSlice = null;
    if (!isDir && localHeaderOffset + 30 <= bytes.length && dv.getUint32(localHeaderOffset, true) === 0x04034b50) {
      const lhNameLen = dv.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = dv.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd <= bytes.length && compressedSize <= 512 * 1024) {
        rawSlice = bytes.subarray(dataStart, dataEnd);
      }
    }

    entries.push({
      name,
      isDir,
      method,
      methodName: METHOD_NAMES[method] || `Method ${method}`,
      compressedSize,
      uncompressedSize,
      crc32: crc32.toString(16).padStart(8, "0"),
      modified: decodeDosDateTime(modDate, modTime),
      rawSlice,
      text: null,
    });

    pos += 46 + nameLen + extraLen + commentLen;
  }

  return entries;
}

const DEMO_ARCHIVES = {
  lrdl: [
    { name: "lrdl-v9/", isDir: true, method: 0, methodName: "Stored", compressedSize: 0, uncompressedSize: 0, modified: "2026-12-24 12:00" },
    { name: "lrdl-v9/README.md", isDir: false, method: 0, methodName: "Stored", compressedSize: 382, uncompressedSize: 382, modified: "2026-12-24 12:00", text: "# LRDL v9 \"Paperback\"\n\nOne-line declarative UI language with zero external dependencies.\n\n## Included Packs\n- Core & Layout blocks\n- Design & Content pack\n- Data, Spreadsheet, JSON, Hex & Archive pack\n" },
    { name: "lrdl-v9/public/", isDir: true, method: 0, methodName: "Stored", compressedSize: 0, uncompressedSize: 0, modified: "2026-12-24 12:00" },
    { name: "lrdl-v9/public/lrdl.js", isDir: false, method: 8, methodName: "Deflate", compressedSize: 214, uncompressedSize: 439, modified: "2026-12-24 12:00", text: "import { DS } from \"./runtime.js\";\nimport { assemble } from \"./blocks.js\";\nimport \"./blocks-design.js\";\nimport \"./blocks-data.js\";\n\nDS.ready(() => {\n  assemble(document);\n  DS.wire(document);\n});\n" },
    { name: "lrdl-v9/public/tokens.css", isDir: false, method: 8, methodName: "Deflate", compressedSize: 4120, uncompressedSize: 20092, modified: "2026-12-24 12:00", text: ":root {\n  --pal-paper: #fbf6ec;\n  --pal-ink: #15130f;\n  --pal-accent: #e2552b;\n  --pal-sun: #ffc83d;\n  --pal-sky: #6fc3ff;\n  --pal-mint: #8fe3b1;\n}\n" },
    { name: "lrdl-v9/public/blocks-data.js", isDir: false, method: 8, methodName: "Deflate", compressedSize: 7840, uncompressedSize: 26410, modified: "2026-12-24 12:00", text: "// LRDL v9 Data Viewer Pack\n// Blocks: spreadsheet, json-viewer, hex-viewer, archive-viewer\n" },
    { name: "lrdl-v9/data/", isDir: true, method: 0, methodName: "Stored", compressedSize: 0, uncompressedSize: 0, modified: "2026-12-24 12:00" },
    { name: "lrdl-v9/data/metrics.csv", isDir: false, method: 0, methodName: "Stored", compressedSize: 128, uncompressedSize: 128, modified: "2026-12-24 12:00", text: "Quarter,Users,LatencyMs\nQ1,1420,42\nQ2,2890,38\nQ3,5120,31\nQ4,8450,27\n" },
    { name: "lrdl-v9/data/manifest.json", isDir: false, method: 0, methodName: "Stored", compressedSize: 196, uncompressedSize: 196, modified: "2026-12-24 12:00", text: "{\n  \"name\": \"lrdl-v9\",\n  \"version\": \"9.0.0\",\n  \"blocks\": [\"spreadsheet\", \"json-viewer\", \"hex-viewer\", \"archive-viewer\"]\n}\n" },
  ],
};

const buildArchiveTree = (entries) => {
  const root = { name: "", path: "", isDir: true, children: new Map(), entry: null };
  for (const entry of entries) {
    const parts = entry.name.split("/").filter(Boolean);
    let cur = root;
    let acc = "";
    parts.forEach((part, idx) => {
      const isLast = idx === parts.length - 1;
      const isDir = isLast ? entry.isDir : true;
      acc = acc ? `${acc}/${part}` : part;
      const key = isDir ? `${part}/` : part;
      if (!cur.children.has(key)) {
        cur.children.set(key, { name: part, path: isDir ? `${acc}/` : acc, isDir, children: new Map(), entry: null });
      }
      const node = cur.children.get(key);
      if (isLast) node.entry = entry;
      cur = node;
    });
  }
  return root;
};

const renderArchiveBlock = (o) => {
  const title = o.title || "Archive Viewer";
  const src = o.src ? safeHref(o.src, "") : "";
  const demo = o.demo || "lrdl";

  return `<section class="${clsx(o, "dv-card dv-arc")}" data-dv-arc data-demo="${esc(demo)}"`
    + (src ? ` data-src="${esc(src)}"` : "")
    + ` aria-label="${esc(title)}">`
    + `<header class="dv-head">`
    + `<div class="dv-title-group"><span class="dv-badge" data-tone="sun">ZIP</span><h3 class="dv-title">${esc(title)}</h3><span class="dv-status" data-dv-status></span></div>`
    + `<div class="dv-tools">`
    + `<label class="dv-search"><span class="sr-only">Filter archive entries</span><input type="search" placeholder="Filter files…" data-dv-search></label>`
    + `<label class="dv-btn dv-btn-file">Open ZIP<input type="file" accept=".zip,application/zip" hidden data-dv-file></label>`
    + `</div>`
    + `</header>`
    + `<div class="dv-drop-hint" aria-hidden="true">Drop any .zip archive to inspect</div>`
    + `<div class="dv-arc-layout">`
    + `<div class="dv-arc-tree" data-dv-tree role="tree" aria-label="Archive contents"></div>`
    + `<aside class="dv-arc-preview" data-dv-preview aria-live="polite"><div class="dv-empty">Select a file to inspect or preview text</div></aside>`
    + `</div>`
    + `<footer class="dv-foot" data-dv-foot></footer>`
    + `</section>`;
};

function wireArchiveViewers(root) {
  root.querySelectorAll("[data-dv-arc]").forEach((el) => {
    if (el.__dvArc) return;
    el.__dvArc = true;

    const treeEl = el.querySelector("[data-dv-tree]");
    const prevEl = el.querySelector("[data-dv-preview]");
    const footEl = el.querySelector("[data-dv-foot]");
    const status = el.querySelector("[data-dv-status]");
    const searchInput = el.querySelector("[data-dv-search]");
    const fileInput = el.querySelector("[data-dv-file]");

    const state = {
      entries: [],
      collapsed: new Set(),
      query: "",
      selectedName: "",
    };

    const ratioBadge = (e) => {
      if (e.isDir) return `<span class="dv-ratio" data-tone="muted">DIR</span>`;
      if (e.method === 0 || e.uncompressedSize === 0) return `<span class="dv-ratio" data-tone="sky">Stored</span>`;
      const saved = Math.round((1 - e.compressedSize / e.uncompressedSize) * 100);
      const tone = saved >= 30 ? "mint" : saved > 0 ? "sun" : "muted";
      return `<span class="dv-ratio" data-tone="${tone}">${saved >= 0 ? `-${saved}%` : `+${Math.abs(saved)}%`}</span>`;
    };

    const showPreview = async (entry) => {
      state.selectedName = entry.name;
      treeEl.querySelectorAll(".is-selected").forEach((n) => n.classList.remove("is-selected"));
      treeEl.querySelectorAll(`[data-entry="${CSS.escape(entry.name)}"]`).forEach((n) => n.classList.add("is-selected"));

      const metaBar = `<div class="dv-prev-head">`
        + `<div class="dv-prev-meta"><strong>${esc(entry.name)}</strong>`
        + `<span>${formatBytes(entry.uncompressedSize)} → ${formatBytes(entry.compressedSize)} · ${esc(entry.methodName)}${entry.modified ? ` · ${esc(entry.modified)}` : ""}</span></div>`
        + `<button class="dv-btn" type="button" data-prev-copy>Copy</button>`
        + `</div>`;

      let text = entry.text;
      let note = "";

      if (text == null && entry.rawSlice) {
        if (entry.method === 0) {
          if (isLikelyText(entry.rawSlice)) text = new TextDecoder("utf-8").decode(entry.rawSlice);
          else note = "Binary stored entry (preview suppressed).";
        } else if (entry.method === 8 && typeof DecompressionStream === "function") {
          try {
            const ds = new DecompressionStream("deflate-raw");
            const buf = await new Response(new Blob([entry.rawSlice]).stream().pipeThrough(ds)).arrayBuffer();
            const u8 = new Uint8Array(buf);
            if (isLikelyText(u8)) text = new TextDecoder("utf-8").decode(u8);
            else note = "Binary compressed entry (preview suppressed).";
          } catch {
            note = `Compressed entry (${entry.methodName}) — stored entries & demo files preview directly.`;
          }
        } else {
          note = `Compressed entry (${entry.methodName}) — stored entries & demo files preview directly.`;
        }
      } else if (text == null) {
        note = entry.uncompressedSize > 512 * 1024
          ? "Entry exceeds 512 KB inline preview limit."
          : `No inline preview data available (${entry.methodName}).`;
      }

      prevEl.innerHTML = metaBar + (text != null
        ? `<pre class="dv-prev-code">${esc(text)}</pre>`
        : `<div class="dv-empty">${esc(note)}</div>`);

      const copyBtn = prevEl.querySelector("[data-prev-copy]");
      if (copyBtn) {
        if (text == null) copyBtn.hidden = true;
        else copyBtn.addEventListener("click", () => DS.copy(text));
      }
    };

    const render = () => {
      const q = state.query.trim().toLowerCase();
      const files = state.entries.filter((e) => !e.isDir);
      const dirs = state.entries.filter((e) => e.isDir);
      const totalUncomp = files.reduce((a, e) => a + (e.uncompressedSize || 0), 0);
      const totalComp = files.reduce((a, e) => a + (e.compressedSize || 0), 0);
      const savedPct = totalUncomp > 0 ? Math.round((1 - totalComp / totalUncomp) * 100) : 0;

      if (q) {
        const filtered = state.entries.filter((e) => e.name.toLowerCase().includes(q));
        treeEl.innerHTML = filtered.length
          ? filtered.map((e) => `<button type="button" class="dv-arc-row${e.name === state.selectedName ? " is-selected" : ""}" data-entry="${esc(e.name)}" ${e.isDir ? "disabled" : ""}>`
            + `<span class="dv-arc-ico" aria-hidden="true">${e.isDir ? "📁" : "📄"}</span>`
            + `<span class="dv-arc-name">${esc(e.name)}</span>`
            + `<span class="dv-arc-size">${e.isDir ? "—" : formatBytes(e.uncompressedSize)}</span>`
            + `<span class="dv-arc-csize">${e.isDir ? "" : formatBytes(e.compressedSize)}</span>`
            + ratioBadge(e)
            + `</button>`).join("")
          : `<div class="dv-empty">No files match "${esc(q)}"</div>`;
      } else {
        const tree = buildArchiveTree(state.entries);
        const renderNode = (node, depth) => {
          const kids = [...node.children.values()].sort((a, b) => (a.isDir === b.isDir ? a.name.localeCompare(b.name) : a.isDir ? -1 : 1));
          return kids.map((child) => {
            const pad = `--dv-depth:${depth}`;
            if (child.isDir) {
              const isCollapsed = state.collapsed.has(child.path);
              return `<div class="dv-arc-branch">`
                + `<button type="button" class="dv-arc-row is-dir" style="${pad}" data-dir="${esc(child.path)}" aria-expanded="${String(!isCollapsed)}">`
                + `<span class="dv-arc-caret" aria-hidden="true">${isCollapsed ? "▸" : "▾"}</span>`
                + `<span class="dv-arc-ico" aria-hidden="true">📁</span>`
                + `<span class="dv-arc-name">${esc(child.name)}/</span>`
                + `<span class="dv-arc-size">${child.children.size} item${child.children.size === 1 ? "" : "s"}</span>`
                + `<span class="dv-arc-csize"></span>`
                + `<span class="dv-ratio" data-tone="muted">DIR</span>`
                + `</button>`
                + (!isCollapsed ? `<div class="dv-arc-kids">${renderNode(child, depth + 1)}</div>` : "")
                + `</div>`;
            }
            const e = child.entry;
            return `<button type="button" class="dv-arc-row${e.name === state.selectedName ? " is-selected" : ""}" style="${pad}" data-entry="${esc(e.name)}">`
              + `<span class="dv-arc-caret" aria-hidden="true"></span>`
              + `<span class="dv-arc-ico" aria-hidden="true">📄</span>`
              + `<span class="dv-arc-name">${esc(child.name)}</span>`
              + `<span class="dv-arc-size">${formatBytes(e.uncompressedSize)}</span>`
              + `<span class="dv-arc-csize">${formatBytes(e.compressedSize)}</span>`
              + ratioBadge(e)
              + `</button>`;
          }).join("");
        };
        treeEl.innerHTML = `<div class="dv-arc-cols"><span>Name</span><span>Size</span><span>Packed</span><span>Ratio</span></div>`
          + (state.entries.length ? renderNode(tree, 0) : `<div class="dv-empty">Empty archive</div>`);
      }

      footEl.innerHTML = `<div class="dv-meta"><span><b>${files.length}</b> files</span><span><b>${dirs.length}</b> folders</span></div>`
        + `<div class="dv-stats">`
        + `<span class="dv-stat">Original <b>${formatBytes(totalUncomp)}</b></span>`
        + `<span class="dv-stat">Compressed <b>${formatBytes(totalComp)}</b></span>`
        + `<span class="dv-stat">Saved <b>${savedPct}%</b></span>`
        + `</div>`;
    };

    const loadEntries = (entries, label = "") => {
      state.entries = entries;
      state.collapsed.clear();
      state.selectedName = "";
      if (status) status.textContent = label;
      render();
      const firstFile = entries.find((e) => !e.isDir && (e.text != null || e.method === 0));
      if (firstFile) showPreview(firstFile);
      else prevEl.innerHTML = `<div class="dv-empty">Select a file to inspect or preview text</div>`;
    };

    treeEl.addEventListener("click", (e) => {
      const dirBtn = e.target.closest("[data-dir]");
      if (dirBtn) {
        const d = dirBtn.dataset.dir;
        if (state.collapsed.has(d)) state.collapsed.delete(d);
        else state.collapsed.add(d);
        render();
        return;
      }
      const fileBtn = e.target.closest("[data-entry]");
      if (fileBtn) {
        const entry = state.entries.find((x) => x.name === fileBtn.dataset.entry);
        if (entry && !entry.isDir) showPreview(entry);
      }
    });

    searchInput?.addEventListener("input", () => {
      state.query = searchInput.value;
      render();
    });

    const handleFile = (file) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const entries = parseZip(reader.result);
          loadEntries(entries, `${file.name} (${formatBytes(file.size)})`);
          DS.toast({ text: `Opened ${file.name} (${entries.length} entries)`, tone: "ok", ms: 2000 });
        } catch (err) {
          treeEl.innerHTML = `<div class="dv-error" role="alert">Could not parse ZIP: ${esc(err.message)}</div>`;
        }
      };
      reader.readAsArrayBuffer(file);
    };

    fileInput?.addEventListener("change", () => {
      if (fileInput.files?.[0]) handleFile(fileInput.files[0]);
      fileInput.value = "";
    });
    attachDrop(el, handleFile);

    /* Initial load */
    const demoKey = (el.dataset.demo || "lrdl").toLowerCase();
    const demoEntries = DEMO_ARCHIVES[demoKey] || DEMO_ARCHIVES.lrdl;
    if (el.dataset.src) {
      if (status) status.textContent = "Loading…";
      fetch(el.dataset.src)
        .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); })
        .then((buf) => loadEntries(parseZip(buf), el.dataset.src.split("/").pop() || "Loaded"))
        .catch(() => loadEntries(demoEntries, "Demo package"));
    } else {
      loadEntries(demoEntries, "Demo package");
    }
  });
}

/* ── register blocks & aliases ─────────────────────────────────────── */

const pack = {
  spreadsheet: renderSpreadsheetBlock,
  "csv-viewer": renderSpreadsheetBlock,
  "json-viewer": renderJsonBlock,
  "json-explorer": renderJsonBlock,
  "hex-viewer": renderHexBlock,
  "binary-viewer": renderHexBlock,
  "archive-viewer": renderArchiveBlock,
  "zip-viewer": renderArchiveBlock,
};

register(pack);

DS.addWirer((root) => {
  wireSpreadsheets(root);
  wireJsonViewers(root);
  wireHexViewers(root);
  wireArchiveViewers(root);
});

export { pack, parseDelimited, parseZip };
