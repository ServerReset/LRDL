# three.js (vendored)

- Version: **0.187.0**, from `unpkg.com/three@0.187.0/build/`
- Files: `three.module.js` + `three.core.js` (the module build re-exports from
  the core file via a relative import - keep both), `LICENSE` (MIT)
- Used by: the v5 `lrdl-model` component. It is lazy-imported, only when a
  model is near the viewport, so pages without a model never pay for it.
- No CDN at runtime. To update: download both files from the same version.
