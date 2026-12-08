# pdf.js (vendored)

The PDF engine behind `<lrdl-pdf>`: Mozilla's pdf.js, build 4.10.38,
Apache-2.0 (see `LICENSE`).

- `pdf.min.js` - the library, imported on first use by the v5 runtime.
- `pdf.worker.min.js` - the worker, set as `GlobalWorkerOptions.workerSrc`.

Both are served locally (`/lrdl/vendor/pdfjs/…`), never from a CDN. The `.mjs`
build was renamed to `.js` because the nginx vhost only maps `.js` to
`application/javascript`; the browser parses it as a module either way.
Standard fonts are taken from the system (`useSystemFonts: true`) instead of
shipping pdf.js's font data; CMaps for CJK documents can be added here later
under `cmaps/` if a document needs them.
