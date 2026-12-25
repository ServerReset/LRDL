/* LRDL v9 Studios & File-Format Viewers CDP test suite.
   Tests all 18+ new one-line studio components on /v9/index.html in headless Chrome.
   Run: node tests/v9studios.js */
const { spawn } = require("child_process");

const URL = process.env.URL || "http://127.0.0.1:8765/v9/index.html";
const PORT = 9924;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let fails = 0;
const P = (name, ok, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${!ok && detail !== undefined ? "  " + JSON.stringify(detail) : ""}`);
  if (!ok) fails++;
};

(async () => {
  const chrome = spawn("google-chrome", [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
    "--enable-unsafe-swiftshader",
    `--remote-debugging-port=${PORT}`, "--remote-allow-origins=*",
    "--user-data-dir=/tmp/v9studios_prof", "about:blank",
  ], { stdio: "ignore" });

  let list;
  for (let i = 0; i < 40; i++) {
    try { list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (list[0]) break; } catch {}
    await sleep(250);
  }
  const ws = new WebSocket(list.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });

  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
    if (d.method === "Runtime.exceptionThrown") errors.push("EXC: " + (d.params.exceptionDetails?.exception?.description || d.params.exceptionDetails?.text));
    if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") {
      const txt = d.params.args.map((a) => a.value ?? a.description ?? "").join(" ");
      errors.push("ERR: " + txt);
    }
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
    return r.result?.result?.value;
  };

  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: URL });
  await sleep(2500);

  P("all text/ldl scripts assembled", (await ev(`document.querySelectorAll('script[type="text/ldl"]').length`)) === 0);
  P("400+ blocks registered on LRDL9", (await ev(`Object.keys(window.LRDL9.blocks).length`)) >= 400);

  /* Scroll through the page so lazy IntersectionObserver viewers (3D, PDF) initialize */
  await ev(`(async () => {
    for (const s of document.querySelectorAll('main section')) {
      s.scrollIntoView({ behavior: 'instant' });
      await new Promise(r => setTimeout(r, 250));
    }
    window.scrollTo(0, 0);
  })()`);
  await sleep(1800);

  /* 1. 3D Viewer */
  const m3d = await ev(`(() => {
    const el = document.querySelector('[data-model3d]');
    const cv = el?.querySelector('canvas');
    return { exists: !!el, w: cv?.width || 0, h: cv?.height || 0 };
  })()`);
  P("3D viewer mounted with canvas", m3d.exists && m3d.w > 0 && m3d.h > 0, m3d);

  /* 2. PDF Viewer */
  const pdf = await ev(`(() => {
    const el = document.querySelector('[data-pdf-viewer]');
    const cv = el?.querySelector('canvas');
    return { exists: !!el, w: cv?.width || 0, h: cv?.height || 0, text: el?.innerText.slice(0, 120) || '' };
  })()`);
  P("PDF viewer mounted and rendered sample PDF", pdf.exists && pdf.w > 0 && pdf.h > 0, pdf);

  /* 3. Slide deck & Markdown Studio */
  P("slide-deck mounted", await ev(`!!document.querySelector('[data-slide-deck]')`));
  P("markdown-studio mounted with live preview", await ev(`(() => {
    const el = document.querySelector('[data-md-studio]');
    return !!el && el.innerText.includes('Paperback Notes');
  })()`));

  /* 4. Unified Media Component (Image + Video + Audio + SVG with page indicators) */
  const um = await ev(`(() => {
    const el = document.querySelector('#media [data-um-media]') || document.querySelector('[data-um-media][data-um-total="4"]');
    if (!el) return { ok: false };
    el.querySelector('[data-um-next]')?.click();
    return {
      ok: el.querySelectorAll('[data-um-slide]').length === 4 && el.querySelector('[data-um-count]')?.textContent.trim() === '2 / 4',
      slides: el.querySelectorAll('[data-um-slide]').length,
      count: el.querySelector('[data-um-count]')?.textContent.trim()
    };
  })()`);
  P("unified media component switches pages with indicators (2 / 4)", um.ok, um);
  P("unified media compare slider mounted", await ev(`(() => {
    const el = document.querySelector('#components .um-compare') || document.querySelector('.um-compare');
    const r = el?.querySelector('.cmp-range');
    if (!el || !r) return false;
    r.value = '72';
    r.dispatchEvent(new Event('input', { bubbles: true }));
    return getComputedStyle(el).getPropertyValue('--cut').trim() === '72%';
  })()`));

  /* 5. Data, JSON, Hex & Archive Viewers (inside unified data-viewer hub) */
  const sheet = await ev(`(() => {
    const el = document.querySelector('[data-dv-sheet]');
    return { exists: !!el, hasCalc: el?.innerText.includes('540') || false };
  })()`);
  P("spreadsheet mounted and evaluated =B1*C1 formula (120*4.5=540)", sheet.exists && sheet.hasCalc, sheet);

  P("json-viewer mounted with tree", await ev(`(() => {
    document.querySelector('[data-hub-tab="json"]')?.click();
    const el = document.querySelector('[data-dv-json]');
    return !!el && el.innerText.includes('Paperback');
  })()`));

  P("hex-viewer mounted with hex bytes", await ev(`(() => {
    document.querySelector('[data-hub-tab="hex"]')?.click();
    const el = document.querySelector('[data-dv-hex]');
    return !!el && el.innerText.includes('00000000');
  })()`));

  P("archive-viewer mounted with demo zip tree", await ev(`(() => {
    document.querySelector('[data-hub-tab="archive"]')?.click();
    const el = document.querySelector('[data-dv-arc]');
    return !!el && el.innerText.includes('lrdl');
  })()`));

  /* 6. Dev, Diagram, GeoJSON & Font Studios (inside unified dev-studio hub) */
  P("code-studio mounted with sandboxed preview iframe", await ev(`!!document.querySelector('[data-code-studio] iframe')`));
  P("diagram-viewer mounted with SVG nodes", await ev(`(() => {
    document.querySelector('[data-hub-tab="diagram"]')?.click();
    return document.querySelectorAll('[data-diagram-viewer] svg g, [data-diagram-viewer] svg rect').length >= 3;
  })()`));
  P("geojson-map mounted with SVG map", await ev(`(() => {
    document.querySelector('[data-hub-tab="map"]')?.click();
    return !!document.querySelector('[data-geojson-map] svg');
  })()`));
  P("font-studio mounted", await ev(`(() => {
    document.querySelector('[data-hub-tab="font"]')?.click();
    return !!document.querySelector('[data-font-studio]');
  })()`));

  /* 7. Workbench, Palette Studio, Motion Studio & Command Palette (inside unified design-lab hub) */
  const wb = await ev(`(() => {
    const el = document.querySelector('[data-file-workbench]');
    const btn = el?.querySelector('[data-wb-sample]');
    if (btn) btn.click();
    return { exists: !!el, clicked: !!btn };
  })()`);
  await sleep(500);
  P("file-workbench mounted and launches sample", wb.exists && wb.clicked, wb);
  P("palette-studio mounted with 10 palettes", await ev(`(() => {
    document.querySelector('[data-hub-tab="palette"]')?.click();
    return document.querySelectorAll('[data-palette-studio] [data-palette]').length >= 10;
  })()`));
  P("motion-studio mounted", await ev(`(() => {
    document.querySelector('[data-hub-tab="motion"]')?.click();
    return !!document.querySelector('[data-motion-studio]');
  })()`));
  P("command-palette mounted", await ev(`!!document.querySelector('[data-cmdk-open]')`));

  /* 8. Curved rainbow progress updates on scroll + no horizontal overflow */
  await ev(`window.scrollTo({ top: Math.floor(document.documentElement.scrollHeight / 2), behavior: 'instant' }); window.dispatchEvent(new Event('scroll'));`);
  await sleep(300);
  const rbW = await ev(`(() => {
    const el = document.querySelector('[data-bar-rainbow]');
    const m = (el?.style.transform || '').match(/scaleX\\(([\\d.]+)\\)/);
    return m ? parseFloat(m[1]) * 100 : parseFloat(el?.style.width || '0');
  })()`);
  P("curved rainbow progress bar advances on scroll", rbW > 20 && rbW < 95, { rbW });
  const ovf = await ev(`document.documentElement.scrollWidth <= window.innerWidth + 1`);
  P("no horizontal overflow at 1440px", ovf);

  /* 9. Device palette applies cleanly */
  await ev(`window.DS.prefs.set('palette', 'device')`);
  await sleep(200);
  P("device palette applies to html[data-palette]", (await ev(`document.documentElement.dataset.palette`)) === "device");
  await ev(`window.DS.prefs.reset()`);

  P("no uncaught console errors", errors.length === 0, errors);

  console.log(`FAILS ${fails}`);
  ws.close();
  chrome.kill();
  process.exit(fails ? 1 : 0);
})();
