/* Which family file owns which tags (without the lr- prefix). The loader
   fetches a family the first time one of its tags appears. */
export const FAMILIES = {
  basics: ["button", "buttons", "icon", "chip", "chips", "card", "section", "hero", "grid", "stack", "cluster", "split", "divider", "avatar", "avatars", "empty", "text", "art", "code"],
  bar: ["bar", "settings", "theme-toggle", "palettes"],
  forms: ["form", "input", "select", "combobox", "tags", "checkbox", "checks", "radios", "switch", "segmented", "slider", "range", "stepper", "pin", "date", "daterange", "time", "color", "upload", "rating", "signature", "knob", "login"],
  nav: ["tabs", "breadcrumbs", "pager", "steps", "sidebar", "navbar", "toc", "menu", "context-menu", "dialog", "sheet", "popover", "tooltip", "command", "tour", "accordion", "tabbar", "alert", "progress", "spinner", "skeleton", "fab"],
  data: ["table", "chart", "stat", "stats", "meter", "gauge", "heatmap", "funnel", "kv", "tree", "timeline", "calendar", "gantt", "kanban", "json", "diff"],
  media: ["image", "gallery", "carousel", "lightbox", "compare", "video", "audio", "playlist", "map", "file", "qr", "stories", "podcast", "zoom"],
  social: ["chat", "comments", "post", "profile", "people", "notifications", "poll", "reactions", "call", "inbox", "prompt", "answer", "toolcall", "agent-plan", "voice"],
  commerce: ["product", "cart", "checkout", "pricing", "receipt", "order", "coupon", "reviews", "pay-card", "balance", "transactions", "transfer", "budget", "portfolio", "invoice", "recipe", "menu-item"],
  travel: ["flight", "boarding-pass", "seats", "stay", "itinerary", "trip-search", "ride", "weather", "event", "ticket", "booking", "opening-hours"],
  life: ["todo", "note", "pomodoro", "habits", "agenda", "mood", "rings", "workout", "sleep", "water", "meds", "macros", "pulse", "breathe", "goal", "streak"],
  play: ["quiz", "flashcards", "course", "leaderboard", "achievement", "xp", "scoreboard", "timer", "dice", "hand", "word-grid", "tictactoe", "bracket", "clues", "wheel", "memory", "phases"],
  ops: ["device", "thermostat", "light", "lock", "camera", "energy", "ev", "remote", "service", "uptime", "deploy", "host", "log", "terminal", "creds", "cron", "topology", "keymap"],
  marketing: ["marquee", "burst", "kinetic", "bento", "features", "logos", "testimonials", "cta", "countdown", "changelog", "newsletter", "footer", "team", "roadmap", "article", "cookies", "frame", "quote", "sticker"],
  tools: ["app-shell", "panes", "editor", "code-editor", "sketch", "image-editor", "calculator", "converter", "files", "sheet-grid", "nodes", "sequencer", "piano", "theme-builder", "setting-list", "window"],
  work: ["ticket-queue", "org-chart", "okr", "timesheet", "roster", "approvals", "contacts", "meeting", "deals", "sprint", "standup", "decision"],
  civic: ["departures", "parking", "parcel", "donate", "petition", "volunteer", "library", "floor-plan", "kitchen", "queue", "chargers", "split-bill"],
  home: ["plants", "pets", "shopping-list", "chores", "meal-plan", "subscriptions", "wardrobe", "car-log", "watchlist", "shelf", "birthdays", "packing"],
};
