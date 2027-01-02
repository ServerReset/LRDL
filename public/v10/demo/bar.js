const over = (kind, seed, bar) => `<div style="display:grid;position:relative"><lr-art kind="${kind}" seed="${seed}" ar="16/9"></lr-art><div style="position:absolute;inset:auto .9rem 1.1rem">${bar}</div></div>`;
export default {
  title: "The bar", icon: "panel-top", lead: "One line builds the site's navigation, contents and settings in a single piece of glass.",
  demos: [
    { title: "Glass pill", wide: true, html: over("city", "harbour", `<lr-bar inline brand="Harbour" mark="anchor" items="Today|#a|sun; Tides|#b|waves; Moorings|#c|ship; Map|#d|map; Contact|#e|phone"></lr-bar>`) },
    { title: "In a tight spot", html: over("shapes", "x", `<lr-bar inline brand="Paperback" items="New|#f|sparkles; Fiction|#g|book-open; Crime|#h|fingerprint; Poetry|#i|feather; Staff picks|#j|heart; Visit|#k|map-pin"></lr-bar>`) },
    { title: "Sun and moon", html: `<lr-theme-toggle></lr-theme-toggle>` },
    { title: "Paint chips", html: `<lr-palettes></lr-palettes>` },
    { title: "Settings, anywhere", html: `<lr-settings></lr-settings>` },
  ],
};
