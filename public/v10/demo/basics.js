/* Each demo: {title, html, note?, wide?}. Keep every example one tag where possible. */
export default {
  title: "Basics", icon: "shapes", lead: "Buttons, chips, cards, people and page structure.",
  demos: [
    { title: "Buttons", html: `<lr-cluster><lr-button tone="accent" icon="rocket">Launch</lr-button><lr-button>Default</lr-button><lr-button tone="ink">Ink</lr-button><lr-button variant="soft" tone="sky">Soft</lr-button><lr-button variant="ghost" trail="arrow-right">Ghost</lr-button><lr-button variant="link" href="#x">Link</lr-button></lr-cluster>` },
    { title: "Button sizes and states", html: `<lr-cluster><lr-button size="sm">Small</lr-button><lr-button>Medium</lr-button><lr-button size="lg" tone="mint">Large</lr-button><lr-button icon="heart" aria="Like"></lr-button><lr-button loading tone="sun">Saving</lr-button><lr-button disabled>Disabled</lr-button><lr-button pressed="true" icon="pin">Toggle</lr-button></lr-cluster>` },
    { title: "Every tone", html: `<lr-cluster><lr-button tone="rust">Rust</lr-button><lr-button tone="sun">Sun</lr-button><lr-button tone="sky">Sky</lr-button><lr-button tone="mint">Mint</lr-button><lr-button tone="plum">Plum</lr-button><lr-button tone="pink">Pink</lr-button><lr-button tone="teal">Teal</lr-button><lr-button tone="bad">Bad</lr-button></lr-cluster>` },
    { title: "Attached buttons", html: `<lr-buttons attached><lr-button icon="align-left" aria="Left"></lr-button><lr-button icon="align-center" aria="Centre"></lr-button><lr-button icon="align-right" aria="Right"></lr-button></lr-buttons>` },
    { title: "Chips", html: `<lr-chips items="Draft; In review|sun; Shipped|mint|check; Blocked|bad; Design|plum|palette"></lr-chips>` },
    { title: "Single chips and icons", html: `<lr-cluster><lr-chip dot tone="mint">Online</lr-chip><lr-chip pressed="true">Filter</lr-chip><lr-chip pressed="false">Another</lr-chip><lr-chip fill="solid" tone="sun" icon="zap">New</lr-chip><lr-icon name="leaf" size="26"></lr-icon><lr-icon name="sun" tone="sun" tile size="40"></lr-icon></lr-cluster>` },
    { title: "Stack, split and divider", wide: true, html: `<lr-split ratio="2/1"><lr-stack gap="sm"><lr-card title="Two thirds" text="Columns stack on their own when there is no room."></lr-card><lr-divider label="or"></lr-divider><lr-card title="Stacked below"></lr-card></lr-stack><lr-card tone="teal" title="One third"></lr-card></lr-split>` },
    { title: "Avatars", html: `<lr-cluster><lr-avatar name="Ada Lovelace" size="lg" status="online"></lr-avatar><lr-avatar name="Grace Hopper" status="away"></lr-avatar><lr-avatar name="Alan Turing" size="sm" status="busy"></lr-avatar><lr-avatars items="Ada Lovelace; Grace Hopper; Alan Turing; Katherine Johnson; Linus T; Margaret Hamilton" max="4"></lr-avatars></lr-cluster>` },
    { title: "Card", html: `<lr-card title="Weekend in Kyoto" kicker="Travel" text="Four temples, two markets and the best matcha of your life." art="hills" action="Read it" tone="rust"></lr-card>` },
    { title: "Card fills", wide: true, html: `<lr-grid cols="4"><lr-card title="Plain" text="The default surface."></lr-card><lr-card tone="sun" title="Soft" text="A gentle tint."></lr-card><lr-card tone="mint" fill="solid" title="Solid" text="Full colour."></lr-card><lr-card tone="sky" fill="stripe" title="Stripe" text="A little louder."></lr-card></lr-grid>` },
    { title: "Linked card", html: `<lr-card href="#card" icon="sparkles" tone="plum" title="The whole card is the link" text="One target, one focus ring, still selectable text."></lr-card>` },
    { title: "Empty state", html: `<lr-empty icon="inbox" title="Inbox zero" text="Nothing needs you right now." action="Write something"></lr-empty>` },
    { title: "Artwork", html: `<lr-art kind="sea" alt="A printed sea at dusk"></lr-art>` },
    { title: "Code", html: `<lr-code code='&lt;script src="/lrdl/v10/lrdl.js">&lt;/script>'></lr-code>` },
  ],
};
