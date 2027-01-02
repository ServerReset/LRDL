/* LRDL v9 — Universal Domain Catalog Factory
   Registers 1,080 uniquely named, domain-tailored interactive components
   across 27 website domains (40 components per domain) using shared LRDL
   primitives (DS.ui, DS.anim, DS.fx, DS.haptic) and 12 interactive archetypes.
   Exposes window.LRDL_CATALOG and the searchable <catalog-browser> block. */

import { esc } from "./helpers.js";
import { DS } from "./runtime.js";
import { blocks, render as renderBlock } from "./blocks.js";

const { define } = DS.component;
const { btn, badge, setLabel, bindCopy } = DS.ui;

/* 27 website domains: [id, label, tone, 40 domain-specific suffixes] */
const DOMAINS = [
  ["ecom", "E-Commerce", "sun", [
    "cart-drawer", "sku-picker", "promo-code", "order-track", "wishlist-btn",
    "size-guide", "bundle-save", "flash-deal", "restock-alert", "gift-wrap",
    "return-label", "price-drop", "stock-meter", "bulk-tier", "shipping-est",
    "store-pickup", "loyalty-pts", "referral-box", "review-sum", "qa-prompt",
    "swatch-row", "compare-tray", "upsell-bar", "backorder-note", "tax-exempt",
    "cod-check", "warranty-opt", "express-pay", "order-note", "split-ship",
    "invoice-dl", "refund-step", "drop-timer", "vip-unlock", "bag-count",
    "filter-sort", "category-nav", "brand-story", "curbside-go", "reorder-one",
  ]],
  ["fintech", "Fintech", "mint", [
    "wire-status", "ach-verify", "card-freeze", "pin-reset", "spend-limit",
    "fx-quote", "iban-copy", "routing-box", "kyc-step", "deposit-chk",
    "bill-split", "auto-save", "roundup-tgl", "apy-card", "credit-bar",
    "dispute-btn", "stmt-export", "tax-vault", "loan-calc", "escrow-bar",
    "payout-eta", "fee-break", "vault-goal", "sub-audit", "merchant-id",
    "charge-note", "budget-ring", "cashflow-kpi", "networth-box", "div-yield",
    "margin-warn", "risk-score", "bond-ladder", "sweep-tgl", "payroll-run",
    "invoice-pay", "tip-jar", "receipt-ocr", "multi-ccy", "fraud-alert",
  ]],
  ["saas", "SaaS & B2B", "sky", [
    "seat-meter", "sso-toggle", "api-key-row", "webhook-log", "audit-trail",
    "role-matrix", "plan-switch", "usage-cap", "trial-banner", "invite-team",
    "org-picker", "env-switch", "sla-badge", "uptime-kpi", "changelog-pt",
    "feature-flag", "export-csv", "import-map", "billing-addr", "dunning-warn",
    "tenant-id", "domain-dns", "ip-allow", "scim-sync", "backup-snap",
    "quota-bar", "support-pin", "sandbox-tgl", "cron-status", "rate-limit",
    "region-pick", "token-scope", "oauth-app", "data-region", "retention-set",
    "mfa-enforce", "impersonate", "health-chk", "onboard-chk", "nps-pulse",
  ]],
  ["travel", "Travel", "sun", [
    "seat-map", "bag-adder", "gate-alert", "delay-banner", "checkin-step",
    "miles-kpi", "visa-check", "hotel-rate", "room-upgrade", "late-chkout",
    "airport-eta", "terminal-nav", "lounge-pass", "car-pickup", "fuel-policy",
    "rail-ticket", "ferry-deck", "tour-slot", "guide-tip", "weather-dest",
    "currency-tip", "pack-list", "doc-vault", "travel-ins", "refund-rule",
    "layover-gap", "wifi-plan", "sim-bundle", "shuttle-book", "group-fare",
    "pet-policy", "meal-pref", "wheelchair", "loyalty-id", "booking-ref",
    "pnr-copy", "price-lock", "multi-city", "eco-offset", "trip-share",
  ]],
  ["health", "Healthcare", "mint", [
    "appt-slot", "rx-refill", "lab-status", "vital-bpm", "dose-remind",
    "tele-join", "copay-est", "ins-verify", "allergy-tag", "triage-step",
    "symptom-chk", "clinic-wait", "doctor-rate", "care-plan", "vaccine-log",
    "portal-pin", "record-dl", "referral-req", "fasting-note", "intake-form",
    "bed-status", "er-queue", "blood-type", "donor-badge", "sleep-score",
    "water-goal", "mood-check", "pain-scale", "rehab-rep", "diet-filter",
    "macro-kpi", "step-streak", "med-sync", "chart-note", "hipaa-ack",
    "nurse-call", "imaging-eta", "test-prep", "follow-up", "billing-sum",
  ]],
  ["edu", "Education", "sky", [
    "course-prog", "quiz-score", "flash-deck", "streak-kpi", "grade-calc",
    "assign-due", "rubric-row", "peer-review", "office-hour", "syllabus-dl",
    "lecture-bm", "note-pin", "study-timer", "gpa-meter", "cohort-pick",
    "cert-copy", "badge-earn", "lab-submit", "code-grader", "hint-reveal",
    "module-lock", "reading-eta", "vocab-flip", "poll-live", "qa-upvote",
    "tutor-book", "scholarship", "tuition-bar", "enroll-step", "waitlist-go",
    "drop-warn", "credit-sum", "thesis-chk", "cite-copy", "exam-check",
    "honor-ack", "audio-speed", "caption-tgl", "mentor-msg", "alumni-join",
  ]],
  ["food", "Food & Delivery", "sun", [
    "menu-filter", "spice-level", "combo-deal", "driver-eta", "prep-step",
    "tip-picker", "allergy-warn", "macro-badge", "table-hold", "waitlist-num",
    "qr-menu", "happy-hour", "cater-quote", "diet-chip", "addon-row",
    "crust-pick", "drink-size", "napkin-tgl", "gate-code", "photo-proof",
    "reorder-fav", "stamp-card", "gift-credit", "chef-note", "pair-drink",
    "cal-count", "vegan-tag", "gf-badge", "heat-check", "cutlery-opt",
    "group-order", "bill-even", "split-item", "coupon-box", "loyalty-cup",
    "store-hours", "zone-check", "bulk-box", "coffee-sub", "rate-dish",
  ]],
  ["media", "Streaming", "mint", [
    "quality-pick", "sub-lang", "skip-intro", "next-ep", "watch-prog",
    "queue-add", "hdr-toggle", "audio-track", "cast-btn", "clip-share",
    "time-copy", "spoiler-tag", "age-rating", "series-step", "binge-timer",
    "offline-dl", "data-saver", "autoplay-tgl", "mini-player", "like-ratio",
    "director-id", "cast-filter", "genre-chip", "season-pick", "recap-btn",
    "live-badge", "viewer-kpi", "bitrate-kpi", "buffer-note", "drm-status",
    "ad-tier", "family-pin", "profile-kid", "history-clr", "thumb-rate",
    "trivia-pop", "chapter-nav", "speed-dial", "sleep-stop", "premiere-at",
  ]],
  ["gaming", "Gaming", "sky", [
    "lobby-code", "ping-kpi", "fps-meter", "patch-note", "loot-drop",
    "rank-tier", "xp-bar", "quest-chk", "guild-inv", "party-ready",
    "loadout-set", "map-veto", "ban-pick", "match-hist", "kda-stat",
    "streak-win", "season-end", "battle-pass", "skin-prev", "emote-wheel",
    "voice-mute", "cross-play", "server-reg", "queue-eta", "tourney-br",
    "seed-copy", "replay-dl", "clip-vote", "coach-tip", "duo-finder",
    "clan-tag", "trophy-row", "boss-phase", "co-op-sync", "save-slot",
    "mod-toggle", "shader-opt", "ctrl-remap", "ach-unlock", "live-scrim",
  ]],
  ["social", "Social", "sun", [
    "follow-tgl", "repost-btn", "bookmark-id", "mute-word", "block-warn",
    "poll-card", "story-ring", "thread-step", "reply-gate", "verify-tag",
    "handle-copy", "qr-profile", "bio-link", "mood-pill", "online-dot",
    "dm-request", "group-join", "event-rsvp", "photo-alt", "tag-filter",
    "trend-rank", "boost-post", "report-btn", "digest-opt", "archive-tgl",
    "close-fren", "pin-post", "draft-cnt", "sched-post", "mention-id",
    "streak-day", "badge-mod", "karma-kpi", "reach-kpi", "share-ext",
    "invite-qr", "topic-sub", "feed-mode", "notif-mute", "data-zip",
  ]],
  ["devtools", "DevTools", "mint", [
    "pr-status", "ci-runner", "sha-copy", "branch-pick", "diff-stat",
    "deploy-env", "rollback-go", "log-filter", "trace-id", "err-rate",
    "p95-latency", "pod-count", "cpu-quota", "mem-bar", "secret-mask",
    "ssh-key", "cli-cmd", "sdk-ver", "pkg-size", "tree-shake",
    "bundle-kpi", "lint-warn", "test-pass", "cov-meter", "mock-toggle",
    "proxy-url", "cors-rule", "graphql-id", "schema-chk", "mig-step",
    "seed-db", "cache-clr", "cdn-purge", "dns-record", "tls-expiry",
    "webhook-try", "token-ttl", "rate-kpi", "issue-vote", "release-tag",
  ]],
  ["iot", "Smart Home", "sky", [
    "temp-dial", "light-dim", "scene-pick", "lock-status", "cam-motion",
    "door-chime", "alarm-arm", "water-leak", "smoke-test", "plug-power",
    "kwh-meter", "solar-flow", "grid-export", "blind-pos", "fan-speed",
    "hvac-mode", "air-aqi", "humid-bar", "uv-index", "sprinkler",
    "garage-btn", "wifi-mesh", "hub-uptime", "fw-update", "batt-level",
    "zigbee-id", "mqtt-topic", "cron-scene", "geo-fence", "away-mode",
    "guest-pin", "night-dim", "sleep-fan", "plant-wet", "pet-feeder",
    "vac-zone", "oven-timer", "fridge-tmp", "meter-rst", "energy-tip",
  ]],
  ["ev", "EV & Mobility", "sun", [
    "soc-gauge", "range-kpi", "plug-lock", "charge-eta", "kw-speed",
    "tariff-opt", "precond-on", "route-stop", "stall-free", "kwh-cost",
    "trip-kwh", "tire-psi", "brake-chk", "sentry-arm", "trunk-btn",
    "frunk-btn", "cabin-temp", "seat-heat", "valet-pin", "key-card",
    "vin-copy", "ota-update", "reg-renew", "park-pin", "toll-pass",
    "bike-dock", "scooter-qr", "helm-chk", "fleet-id", "eco-score",
    "regen-lvl", "tow-mode", "camp-mode", "dog-mode", "wash-mode",
    "service-et", "warranty-m", "tire-rot", "wiper-chk", "wash-fluid",
  ]],
  ["realestate", "Real Estate", "mint", [
    "mtg-calc", "hoa-fee", "tax-est", "down-pay", "apr-rate",
    "sqft-kpi", "bed-bath", "lot-size", "year-built", "walk-score",
    "school-rt", "tour-book", "open-house", "offer-step", "escrow-id",
    "inspect-ok", "appraise-v", "comps-row", "rent-yield", "cap-rate",
    "lease-term", "deposit-am", "pet-fee", "park-spot", "laundry-tg",
    "util-incl", "ev-ready", "fiber-chk", "noise-lvl", "sun-angle",
    "floor-plan", "mls-copy", "agent-call", "saved-home", "price-hist",
    "drop-watch", "move-date", "key-hand", "deed-copy", "lien-check",
  ]],
  ["events", "Events", "sky", [
    "ticket-qty", "vip-badge", "gate-scan", "seat-zone", "agenda-row",
    "speaker-id", "room-cap", "live-poll", "qa-queue", "swag-size",
    "badge-prn", "wifi-ssid", "map-booth", "sponsor-lg", "early-bird",
    "promo-use", "group-disc", "refund-cut", "wait-join", "rsvp-btn",
    "ical-add", "stream-url", "replay-key", "cert-issue", "feedback-s",
    "check-in", "wrist-band", "food-pref", "shuttle-et", "hotel-blk",
    "press-kit", "photo-wall", "hash-copy", "stage-now", "next-talk",
    "break-tim", "after-pty", "lost-found", "med-tent", "safety-ok",
  ]],
  ["support", "Support", "sun", [
    "ticket-id", "sla-timer", "prio-chip", "assign-agt", "macro-pick",
    "csat-rate", "reopen-btn", "merge-tkt", "escalate-g", "status-dot",
    "queue-pos", "wait-est", "bot-handoff", "kb-suggest", "snip-copy",
    "attach-ok", "screen-shr", "call-back", "chat-xfer", "note-priv",
    "tag-issue", "bug-link", "jira-copy", "refund-apr", "rma-label",
    "vip-flag", "lang-route", "tz-badge", "shift-hand", "deflect-kp",
    "frt-kpi", "art-kpi", "backlog-ct", "snooze-tkt", "spam-mark",
    "auto-close", "survey-snd", "voice-log", "transcr-dl", "help-vote",
  ]],
  ["hr", "HR & People", "mint", [
    "pto-bal", "leave-req", "shift-swap", "pay-stub", "w2-copy",
    "benefit-en", "plan-tier", "hsa-kpi", "match-401k", "review-due",
    "okr-prog", "kudos-send", "anniv-note", "bday-card", "org-node",
    "desk-book", "badge-req", "laptop-set", "onboard-st", "offboard-c",
    "cand-stage", "intv-slot", "score-card", "offer-sign", "bg-check",
    "ref-call", "job-share", "refer-bon", "visa-track", "equip-stip",
    "expense-ok", "per-diem", "mileage-lg", "policy-ack", "harass-trn",
    "anon-pulse", "town-hall", "mentor-mat", "skill-tag", "alumni-dir",
  ]],
  ["legal", "Legal", "sky", [
    "nda-sign", "dpa-ack", "tos-ver", "clause-id", "redline-ct",
    "matter-num", "docket-eta", "filing-fee", "trust-bal", "retainer-k",
    "bill-hr", "conflict-c", "kyc-doc", "notary-pin", "apostille",
    "patent-id", "tm-class", "copyright", "license-sp", "gdpr-req",
    "ccpa-opt", "cookie-law", "audit-log", "hold-flag", "witness-ok",
    "depo-slot", "exhibit-no", "brief-due", "appeal-win", "settle-est",
    "escrow-rel", "sig-verify", "hash-proof", "seal-badge", "counsel-id",
    "juris-pick", "statute-yr", "cite-blue", "redact-tgl", "vault-exp",
  ]],
  ["logistics", "Logistics", "sun", [
    "waybill-id", "bol-copy", "dock-door", "pallet-cnt", "weight-kpi",
    "cube-util", "hazmat-tag", "cold-chain", "seal-num", "customs-hs",
    "duty-est", "broker-id", "port-eta", "vessel-pos", "berth-slot",
    "rail-car", "chassis-id", "driver-log", "hos-left", "fuel-surch",
    "detention", "lumper-fee", "pod-photo", "sign-recv", "claim-file",
    "damage-tag", "short-ship", "cross-dock", "sort-lane", "pick-wave",
    "pack-slip", "zone-rate", "dim-weight", "label-zpl", "manifest-c",
    "route-opt", "stop-seq", "drop-win", "return-rma", "yard-check",
  ]],
  ["sports", "Sports", "mint", [
    "live-score", "clock-qtr", "down-dist", "win-prob", "shot-chart",
    "roster-row", "injury-tag", "draft-pick", "trade-rum", "standings",
    "playoff-br", "seed-num", "mvp-vote", "fantasy-pt", "waiver-pri",
    "lineup-lck", "odds-line", "over-under", "box-score", "stat-lead",
    "streak-hot", "ref-call", "var-review", "yellow-crd", "pen-box",
    "pit-stop", "lap-delta", "pole-pos", "sector-tim", "tire-comp",
    "wind-gust", "tee-time", "par-score", "cut-line", "pace-split",
    "bib-copy", "chip-time", "medal-cnt", "tv-channel", "highlight",
  ]],
  ["weather", "Weather", "sky", [
    "temp-now", "feels-like", "uv-risk", "aqi-badge", "wind-vec",
    "gust-kpi", "humid-pct", "dew-point", "press-hpa", "vis-miles",
    "rain-prob", "snow-in", "ice-warn", "hail-alert", "storm-cat",
    "tides-next", "swell-ft", "water-tmp", "sunrise-at", "sunset-at",
    "moon-phase", "golden-hr", "pollen-cnt", "mold-level", "wildfire",
    "smoke-pm", "freeze-adv", "heat-index", "radar-loop", "sat-cloud",
    "jet-stream", "alert-zone", "unit-toggle", "station-id", "elev-ft",
    "soil-tmp", "evap-rate", "frost-date", "monsoon-et", "climate-an",
  ]],
  ["news", "News", "sun", [
    "breaking-b", "read-time", "paywall-ct", "gift-art", "audio-read",
    "byline-id", "correc-log", "fact-check", "source-cnt", "bias-meter",
    "topic-pin", "digest-am", "brief-pm", "edition-pk", "ticker-mk",
    "poll-snap", "exit-poll", "vote-tally", "live-blog", "update-at",
    "archive-yr", "print-pdf", "cite-copy", "reprint-ok", "tip-line",
    "pgp-copy", "errata-row", "op-ed-tag", "letter-ed", "photo-cred",
    "caption-tg", "series-idx", "quiz-news", "xword-hint", "recipe-sv",
    "obits-row", "classified", "local-zip", "weather-sb", "stock-bar",
  ]],
  ["music", "Music & Audio", "mint", [
    "bpm-tap", "key-sig", "stem-mute", "eq-preset", "bass-boost",
    "loop-ab", "queue-next", "lyrics-syn", "chord-flip", "tempo-sldr",
    "pitch-shft", "sleep-tmr", "crossfade", "lossless-t", "dac-status",
    "album-art", "liner-note", "credit-row", "isrc-copy", "vinyl-pre",
    "merch-drop", "tour-date", "presale-cd", "fan-club", "tip-artist",
    "split-roy", "playlist-c", "blend-inv", "radio-seed", "skip-limit",
    "pod-chap", "show-note", "sponsor-ad", "rss-copy", "speed-15x",
    "trim-sil", "loud-norm", "mono-tgl", "mic-gain", "rec-arm",
  ]],
  ["fitness", "Fitness", "sky", [
    "rep-count", "set-timer", "rest-ring", "one-rm-clc", "pr-badge",
    "pace-calc", "zone-hr", "vo2-kpi", "cal-burn", "step-ring",
    "move-goal", "stand-hr", "streak-wk", "coach-cue", "form-check",
    "plate-calc", "bar-wt", "rpe-scale", "superset-t", "wod-timer",
    "amrap-cnt", "emom-beep", "tabata-go", "split-log", "cadence-sp",
    "power-ftp", "elev-gain", "route-gpx", "shoe-miles", "swim-pace",
    "stroke-rt", "yoga-pose", "breath-478", "stretch-tm", "sore-map",
    "water-cup", "protein-g", "weigh-in", "tape-meas", "habit-chk",
  ]],
  ["nonprofit", "Nonprofit", "sun", [
    "donate-amt", "match-gift", "goal-bar", "donor-cnt", "impact-kpi",
    "tax-deduct", "receipt-id", "pledge-stp", "vol-shift", "hour-log",
    "waiver-ack", "team-fund", "peer-share", "tribute-nm", "memorial-t",
    "grant-due", "rfp-status", "audit-pdf", "form-990", "board-vote",
    "quorum-chk", "chapter-id", "drive-goal", "coat-count", "meal-tally",
    "tree-plant", "co2-saved", "well-built", "book-sent", "pet-adopt",
    "foster-app", "shelter-ct", "sponsor-ch", "monthly-tg", "ach-give",
    "stock-gift", "daf-grant", "legacy-pln", "annual-rpt", "thank-note",
  ]],
  ["analytics", "Analytics", "mint", [
    "kpi-delta", "funnel-stp", "cohort-ret", "dau-mau", "arr-kpi",
    "mrr-churn", "ltv-cac", "arpu-stat", "bounce-rt", "session-et",
    "conv-rate", "ab-winner", "p-val-chk", "sample-n", "mde-calc",
    "heat-zone", "scroll-dep", "click-map", "utm-build", "ref-source",
    "sql-copy", "csv-export", "sched-rpt", "alert-anom", "thresh-set",
    "gran-pick", "compare-p", "tz-switch", "seg-filter", "tag-slice",
    "goal-line", "forecast-b", "outlier-fg", "null-rate", "fresh-lag",
    "row-count", "query-ms", "cache-hit", "dash-share", "embed-code",
  ]],
  ["crypto", "Web3 & Markets", "sky", [
    "gas-gwei", "block-num", "tx-copy", "ens-name", "slippage",
    "price-imp", "swap-quote", "lp-share", "apr-farm", "tvl-kpi",
    "mcap-stat", "vol-24h", "dom-pct", "fear-greed", "funding-rt",
    "oi-meter", "liq-level", "pnl-card", "entry-avg", "tp-sl-set",
    "limit-ord", "depth-bar", "spread-bps", "nonce-num", "chain-pick",
    "rpc-ping", "bridge-eta", "claim-rew", "stake-lock", "unstake-tm",
    "vote-prop", "quorum-pct", "multisig-n", "audit-badg", "rug-check",
    "mint-qty", "floor-eth", "rarity-rk", "wallet-con", "rev-perm",
  ]],
];

const ARCHETYPES = [
  "metric", "toggle", "action", "stepper", "copy", "rating",
  "counter", "filter", "checklist", "alert", "search", "quote",
];

const WORD_MAP = {
  sku: "SKU", kpi: "KPI", api: "API", qr: "QR", id: "ID", sso: "SSO", sla: "SLA",
  dns: "DNS", tls: "TLS", cdn: "CDN", pto: "PTO", rma: "RMA", nda: "NDA", dpa: "DPA",
  tos: "ToS", gdpr: "GDPR", ccpa: "CCPA", aqi: "AQI", uv: "UV", ev: "EV", bpm: "BPM",
  fps: "FPS", xp: "XP", kda: "KDA", tvl: "TVL", mcap: "Market Cap", arr: "ARR", mrr: "MRR",
  ltv: "LTV", cac: "CAC", arpu: "ARPU", dau: "DAU", mau: "MAU", pnr: "PNR", ach: "ACH",
  kyc: "KYC", iban: "IBAN", fx: "FX", apy: "APY", apr: "APR", hoa: "HOA", mls: "MLS",
  mtg: "Mortgage", btn: "Button", chk: "Check", est: "Estimate", dl: "Download",
  tgl: "Toggle", cnt: "Count", sum: "Summary", opt: "Option", ver: "Version",
  pkg: "Package", mem: "Memory", cpu: "CPU", eta: "ETA", amt: "Amount", bal: "Balance",
  pct: "Percent", qtr: "Quarter", rfp: "RFP", pdf: "PDF", csv: "CSV", sql: "SQL",
  ssh: "SSH", cli: "CLI", sdk: "SDK", cors: "CORS", scim: "SCIM", mfa: "MFA",
  ip: "IP", oauth: "OAuth", hdr: "HDR", drm: "DRM", wifi: "Wi-Fi", hvac: "HVAC",
  fw: "Firmware", kwh: "kWh", soc: "SoC", vin: "VIN", ota: "OTA", gpx: "GPX",
  vod: "VOD", wod: "WOD", amrap: "AMRAP", emom: "EMOM", rpe: "RPE", vo2: "VO2",
  faq: "FAQ", qa: "Q&A", nps: "NPS", csat: "CSAT", frt: "FRT", art: "ART",
  hr: "HR", okr: "OKR", w2: "W-2", hsa: "HSA", daf: "DAF", isrc: "ISRC",
  rss: "RSS", eq: "EQ", dac: "DAC", pgp: "PGP", mvp: "MVP", var: "VAR",
  bol: "BOL", hos: "HOS", pod: "POD", zpl: "ZPL", ens: "ENS", lp: "LP",
  oi: "OI", pnl: "PnL", tp: "TP", sl: "SL", rpc: "RPC", eth: "ETH", gwei: "Gwei",
  bps: "bps", utc: "UTC", tz: "TZ", url: "URL", ui: "UI", ux: "UX",
};

const ARCH_RULES = [
  ["copy", /(^|-)(copy|id|code|key|sha|url|pin|iban|vin|mls|dns|ref|hash|ssid|isrc|rss|pgp|bol|bib|token|handle|invite|seed|trace|ssh|cmd|embed|cite)(-|$)/],
  ["alert", /(^|-)(alert|warn|err|notice|banner|delay|leak|smoke|ice|hail|storm|fraud|dispute|dunning|margin|drop-warn|wildfire|freeze|allergy|hazmat|damage)(-|$)/],
  ["counter", /(^|-)(cart|qty|cnt|count|seat|bag|rep|pallet|meal|coat|tree|well|book|cup|pod-count|party|ticket-qty|mint-qty|step-streak)(-|$)/],
  ["quote", /(^|-)(price|rate|cost|fee|quote|est|calc|plan|tier|pay|bill|loan|mtg|hoa|tax|down|retainer|duty|tariff|tuition|copay|donate|budget|spend|tip|bundle|deal|swap|limit-ord)(-|$)/],
  ["toggle", /(^|-)(tgl|toggle|mode|mute|lock|arm|freeze|auto|flag|save|sync|dark|pause|on|off|enforce|sandbox|lossless|cross|caption|mono|redact|roundup|sweep|away|night|camp|dog|wash|pet|napkin|cutlery|mod)(-|$)/],
  ["rating", /(^|-)(review|star|vote|nps|csat|rpe|feedback|mood|pain|rank|mvp|thumb|like-ratio|bias|eco-score|walk-score|risk-score|sleep-score|credit)(-|$)/],
  ["stepper", /(^|-)(step|track|prog|flow|phase|chain|stage|trail|due|eta|status|queue|prep|checkin|checkout|onboard|offboard|offer|refund|mig|funnel|series|round|shift)(-|$)/],
  ["filter", /(^|-)(filter|pick|sort|chip|reg|zone|level|size|lang|theme|tab|preset|season|genre|spice|crust|diet|gran|juris|chain|env|cohort|branch|edition|map-veto|ban-pick)(-|$)/],
  ["checklist", /(^|-)(chk|check|list|task|todo|quest|pack|intake|audit|verify|ack|waiver|policy|honor|exam|thesis|sign|form|consent|rubric|bg-check|rug-check|health|schema|hygiene|habit)(-|$)/],
  ["metric", /(^|-)(kpi|stat|score|num|pct|bal|meter|gauge|temp|bpm|fps|ping|latency|bar|util|volt|kwh|psi|aqi|uv|humid|dew|press|wind|gust|vis|swell|rain|snow|pollen|p95|cov|size|weight|cap|yield|pnl|tvl|mcap|vol|dom|spread|gas|nonce|arr|mrr|ltv|cac|arpu|dau|mau|reach|karma|streak|pts|miles|sqft|pace|power|elev|cal|protein|hours|rows|lag|hit)(-|$)/],
  ["search", /(^|-)(search|find|lookup|log|query|note|dir|nav|hist|archive|kb|source|transcript|glossary|index|guide|map|radar|browse|explore|inbox)(-|$)/],
];

const pickArchetype = (slug, idx) => {
  for (const [arch, re] of ARCH_RULES) if (re.test(slug)) return arch;
  return ARCHETYPES[idx % 2 === 0 ? 2 : 0]; /* default cleanly to action / metric */
};

const titleize = (slug) => slug.split("-").map((w) => WORD_MAP[w] || (w.charAt(0).toUpperCase() + w.slice(1))).join(" ");

/* Registry metadata exposed for docs, search, and automated testing */
const CATALOG = [];

/* Archetype renderer & wirer — all ultra-thin over LRDL tokens + DS.ui/DS.fx/DS.haptic */
function renderArchetype(entry) {
  const { name, domainLabel, label, tone, arch, seed } = entry;
  const tid = `data-cat-${arch}`;
  const head = `<div class="cat-c-head"><span class="cat-c-dom" data-text-role="label">${esc(domainLabel)}</span><b class="cat-c-title" data-text-role="heading">${esc(label)}</b></div>`;
  let body = "";
  switch (arch) {
    case "metric": {
      const val = 12 + (seed * 37) % 880;
      const pct = ((seed % 19) + 2);
      body = `<div class="cat-c-row"><span class="cat-c-num" data-text-role="kpi" data-c-val>${val}</span>${badge(`+${pct}%`, { version: "pill", tone })}</div>
        <div class="cat-c-row">${btn("−1", { size: "sm", extra: "data-c-dec" })}${btn("+1", { size: "sm", kind: "primary", extra: "data-c-inc" })}${btn("Roll", { size: "sm", extra: "data-c-roll" })}</div>`;
      break;
    }
    case "toggle":
      body = `<div class="cat-c-row"><span class="cat-c-state" data-text-role="caption" data-c-state>${seed % 2 ? "Active" : "Paused"}</span>
        ${btn(seed % 2 ? "Pause" : "Enable", { size: "sm", kind: seed % 2 ? "ghost" : "primary", extra: `data-c-tgl aria-pressed="${seed % 2 ? "true" : "false"}"` })}</div>`;
      break;
    case "action":
      body = `<div class="cat-c-row">${badge("Ready", { version: "pill", tone, extra: "data-c-stat" })}
        ${btn(`Run ${label}`, { size: "sm", kind: "primary", extra: "data-c-go" })}</div>`;
      break;
    case "stepper": {
      const max = 4;
      const cur = (seed % max) + 1;
      body = `<div class="cat-c-row"><span class="cat-c-state" data-text-role="caption" data-c-step-lbl>Step ${cur} of ${max}</span></div>
        <div class="cat-c-bar" data-radius="pill"><span data-c-bar style="width:${(cur / max) * 100}%"></span></div>
        <div class="cat-c-row">${btn("Back", { size: "sm", extra: "data-c-prev" })}${btn("Next →", { size: "sm", kind: "primary", extra: "data-c-next" })}</div>`;
      break;
    }
    case "copy": {
      const token = `${entry.domain.toUpperCase()}-${String(1000 + seed * 13)}`;
      body = `<div class="cat-c-row"><code class="cat-c-code" data-text-role="mono" data-radius="auto">${esc(token)}</code>
        ${btn("Copy", { size: "sm", extra: `data-c-copy="${esc(token)}"` })}</div>`;
      break;
    }
    case "rating": {
      const cur = (seed % 5) + 1;
      body = `<div class="cat-c-row" role="group" aria-label="${esc(label)} rating">
        ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="cat-c-star${n <= cur ? " is-on" : ""}" data-c-star="${n}" aria-label="${n} star">★</button>`).join("")}
        <span class="cat-c-state" data-text-role="caption" data-c-rt>${cur}/5</span></div>`;
      break;
    }
    case "counter": {
      const n = (seed % 9) + 1;
      body = `<div class="cat-c-row">${btn("−", { size: "sm", extra: "data-c-dec" })}<span class="cat-c-num" data-text-role="kpi" data-c-cnt>${n}</span>${btn("+", { size: "sm", kind: "primary", extra: "data-c-inc" })}</div>`;
      break;
    }
    case "filter": {
      const opts = ["All", "Live", "Draft"];
      body = `<div class="cat-c-row">${opts.map((o, i) => `<button type="button" class="cat-c-chip${i === seed % 3 ? " is-on" : ""}" data-radius="pill" data-text-role="badge" data-c-chip>${o}</button>`).join("")}</div>`;
      break;
    }
    case "checklist": {
      body = `<div class="cat-c-list">
        <label class="cat-c-chk" data-text-role="caption"><input type="checkbox" ${seed % 2 ? "checked" : ""} data-c-cb><span>Verify ${esc(label.toLowerCase())}</span></label>
        <label class="cat-c-chk" data-text-role="caption"><input type="checkbox" data-c-cb><span>Confirm output</span></label>
        <span class="cat-c-state" data-text-role="caption" data-c-chk-sum>${seed % 2 ? "1" : "0"} / 2 done</span>
      </div>`;
      break;
    }
    case "alert":
      body = `<div class="cat-c-row"><span class="cat-c-msg" data-text-role="caption">${esc(label)} check queued for review.</span>
        ${btn("Ack", { size: "sm", kind: "primary", extra: "data-c-ack" })}</div>`;
      break;
    case "search":
      body = `<div class="cat-c-row"><input class="input cat-c-in" data-radius="auto" type="search" placeholder="Filter ${esc(domainLabel)}…" aria-label="Filter ${esc(label)}" data-c-q>
        <span class="cat-c-state" data-text-role="caption" data-c-qout>Ready</span></div>`;
      break;
    default: {
      const price = ((seed * 7) % 190) + 9;
      body = `<div class="cat-c-row"><span class="cat-c-num" data-text-role="kpi" data-c-price>$${price}</span>
        ${btn("Monthly", { size: "sm", extra: `data-c-mode data-base="${price}"` })}</div>`;
      break;
    }
  }
  return `<article class="cat-card" data-radius="lg" data-size="sm" data-stroke="std" data-cat-name="${esc(name)}" data-cat-tone="${esc(tone)}" ${tid}>${head}${body}</article>`;
}

function wireCatalogCard(host) {
  if (host.__catWired) return;
  host.__catWired = true;
  const valEl = host.querySelector("[data-c-val]");
  const dec = host.querySelector("[data-c-dec]");
  const inc = host.querySelector("[data-c-inc]");
  const roll = host.querySelector("[data-c-roll]");
  const cntEl = host.querySelector("[data-c-cnt]");
  if (valEl || cntEl) {
    const target = valEl || cntEl;
    const min = valEl ? 0 : 1;
    let curVal = parseInt(target.dataset.reelVal || target.textContent, 10) || 0;
    dec?.addEventListener("click", () => {
      curVal = Math.max(min, curVal - 1);
      setLabel(target, String(curVal), { duration: 150 });
      DS.haptic?.("tick", host);
    });
    inc?.addEventListener("click", () => {
      curVal = curVal + 1;
      setLabel(target, String(curVal), { duration: 150 });
      DS.haptic?.("tick", host);
    });
    roll?.addEventListener("click", () => {
      curVal = Math.floor(Math.random() * 900) + 10;
      setLabel(target, String(curVal), { duration: 200 });
      DS.haptic?.("tap", host);
    });
  }
  const tgl = host.querySelector("[data-c-tgl]");
  if (tgl) {
    const st = host.querySelector("[data-c-state]");
    tgl.addEventListener("click", () => {
      const on = tgl.getAttribute("aria-pressed") !== "true";
      tgl.setAttribute("aria-pressed", String(on));
      setLabel(tgl, on ? "Pause" : "Enable", { duration: 150 });
      if (st) setLabel(st, on ? "Active" : "Paused", { duration: 150 });
      DS.haptic?.("tick", host);
    });
  }
  const go = host.querySelector("[data-c-go]");
  if (go) {
    const stat = host.querySelector("[data-c-stat]");
    go.addEventListener("click", () => {
      if (stat) setLabel(stat, "Done!", { duration: 160 });
      DS.fx?.confetti?.(go, { count: 10 });
      DS.haptic?.("success", host);
    });
  }
  const prev = host.querySelector("[data-c-prev]");
  const next = host.querySelector("[data-c-next]");
  if (prev && next) {
    const lbl = host.querySelector("[data-c-step-lbl]");
    const bar = host.querySelector("[data-c-bar]");
    let cur = parseInt((lbl?.textContent || "").match(/\d+/)?.[0] || "1", 10);
    const upd = () => {
      if (lbl) setLabel(lbl, `Step ${cur} of 4`, { duration: 150 });
      if (bar) bar.style.width = `${(cur / 4) * 100}%`;
      DS.haptic?.("tick", host);
    };
    prev.addEventListener("click", () => { cur = Math.max(1, cur - 1); upd(); });
    next.addEventListener("click", () => { cur = Math.min(4, cur + 1); upd(); });
  }
  const copyBtn = host.querySelector("[data-c-copy]");
  if (copyBtn) bindCopy(copyBtn, () => copyBtn.dataset.cCopy, { label: "Copied!" });
  const stars = host.querySelectorAll("[data-c-star]");
  if (stars.length) {
    const rt = host.querySelector("[data-c-rt]");
    stars.forEach((s) => s.addEventListener("click", () => {
      const n = Number(s.dataset.cStar);
      stars.forEach((x) => x.classList.toggle("is-on", Number(x.dataset.cStar) <= n));
      if (rt) setLabel(rt, `${n}/5`, { duration: 140 });
      DS.haptic?.("tick", host);
    }));
  }
  const chips = host.querySelectorAll("[data-c-chip]");
  if (chips.length) {
    chips.forEach((c) => c.addEventListener("click", () => {
      chips.forEach((x) => x.classList.toggle("is-on", x === c));
      DS.haptic?.("tick", host);
    }));
  }
  const cbs = [...host.querySelectorAll("[data-c-cb]")];
  if (cbs.length) {
    const sum = host.querySelector("[data-c-chk-sum]");
    const upd = () => {
      const d = cbs.filter((c) => c.checked).length;
      if (sum) setLabel(sum, `${d} / ${cbs.length} done`, { duration: 140 });
      if (d === cbs.length) DS.fx?.confetti?.(host, { count: 10 });
    };
    cbs.forEach((c) => c.addEventListener("change", upd));
  }
  const ack = host.querySelector("[data-c-ack]");
  if (ack) {
    ack.addEventListener("click", () => {
      const msg = host.querySelector(".cat-c-msg");
      if (msg) setLabel(msg, "Acknowledged.", { duration: 140 });
      ack.disabled = true;
      DS.haptic?.("success", host);
    });
  }
  const q = host.querySelector("[data-c-q]");
  if (q) {
    const out = host.querySelector("[data-c-qout]");
    q.addEventListener("input", () => {
      if (out) out.textContent = q.value.trim() ? `${q.value.trim().length} ch` : "Ready";
    });
  }
  const mode = host.querySelector("[data-c-mode]");
  if (mode) {
    const pr = host.querySelector("[data-c-price]");
    const base = Number(mode.dataset.base) || 29;
    let yr = false;
    mode.addEventListener("click", () => {
      yr = !yr;
      setLabel(mode, yr ? "Yearly" : "Monthly", { duration: 150 });
      if (pr) setLabel(pr, `$${yr ? base * 10 : base}`, { duration: 180 });
      DS.haptic?.("tick", host);
    });
  }
}

/* Register all 1,080 domain components (render-only; one shared wirer handles all) */
let seed = 1;
for (const [domain, domainLabel, tone, suffixes] of DOMAINS) {
  suffixes.forEach((slug, idx) => {
    const name = `${domain}-${slug}`;
    const label = titleize(slug);
    const arch = pickArchetype(slug, idx);
    const entry = { name, domain, domainLabel, label, tone, arch, seed: seed++ };
    CATALOG.push(entry);
    define(name, {
      render: () => renderArchetype(entry),
    });
  });
}
DS.addWirer((root) => {
  root.querySelectorAll("[data-cat-name]").forEach(wireCatalogCard);
});

window.LRDL_CATALOG = CATALOG;

/* Searchable Catalog Browser component (capped per page so DOM stays ultra-fast) */
define("catalog-browser", {
  render: () => {
    const domChips = [["all", `All (${CATALOG.length})`], ...DOMAINS.map(([id, lbl]) => [id, lbl])];
    return `<section class="lrdl-catalog-ui" data-cat-browser>
      <div class="cat-top">
        <input class="input" type="search" placeholder="Search ${CATALOG.length.toLocaleString()}+ blocks…" aria-label="Search component catalog" data-cb-q>
        <span class="cat-cb-count" data-cb-count>${CATALOG.length} blocks</span>
      </div>
      <div class="cat-domains" role="tablist" aria-label="Filter by domain">
        ${domChips.map(([id, lbl], i) => `<button type="button" class="cat-c-chip${i === 0 ? " is-on" : ""}" data-cb-dom="${id}" aria-pressed="${i === 0 ? "true" : "false"}">${esc(lbl)}</button>`).join("")}
      </div>
      <div class="cat-grid" data-cb-grid></div>
      <div class="cluster">${btn("Show more", { size: "sm", extra: "data-cb-more" })}</div>
    </section>`;
  },
  wire: (root) => {
    root.querySelectorAll("[data-cat-browser]").forEach((host) => {
      if (host.__cbWired) return;
      host.__cbWired = true;
      const qIn = host.querySelector("[data-cb-q]");
      const countEl = host.querySelector("[data-cb-count]");
      const grid = host.querySelector("[data-cb-grid]");
      const moreBtn = host.querySelector("[data-cb-more]");
      const domBtns = [...host.querySelectorAll("[data-cb-dom]")];
      let activeDom = "all";
      let limit = 12;

      const draw = () => {
        const q = (qIn?.value || "").trim().toLowerCase();
        const matches = CATALOG.filter((e) =>
          (activeDom === "all" || e.domain === activeDom) &&
          (!q || e.name.includes(q) || e.label.toLowerCase().includes(q) || e.domainLabel.toLowerCase().includes(q) || e.arch.includes(q))
        );
        const slice = matches.slice(0, limit);
        if (countEl) setLabel(countEl, `${matches.length} blocks`, { duration: 150 });
        grid.innerHTML = slice.map((e) => {
          return blocks[e.name] ? renderBlock({ name: e.name, attrs: {}, children: [] }) : "";
        }).join("");
        grid.querySelectorAll("[data-cat-name]").forEach(wireCatalogCard);
        if (moreBtn) moreBtn.hidden = slice.length >= matches.length;
      };

      domBtns.forEach((b) => b.addEventListener("click", () => {
        activeDom = b.dataset.cbDom;
        limit = 12;
        domBtns.forEach((x) => {
          const on = x === b;
          x.classList.toggle("is-on", on);
          x.setAttribute("aria-pressed", String(on));
        });
        draw();
        DS.haptic?.("tick", host);
      }));
      qIn?.addEventListener("input", () => { limit = 12; draw(); });
      moreBtn?.addEventListener("click", () => { limit += 12; draw(); DS.haptic?.("tap", host); });
      draw();
    });
  },
});
