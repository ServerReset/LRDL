const sun = "marker|sun|9|770,120 800,108 826,124 832,156 812,182 780,186 754,168 750,138 770,120; glow|sun|9|790,148 796,150; marker|sky|9|60,470 180,430 300,468 420,430 540,468 660,430 780,468 940,436; marker|sky|9|110,520 230,492 350,522 470,492 590,522 710,492 850,520; pen|ink|9|300,400,.8 330,446,.9 400,458,.9 520,458,.9 620,446,.9 660,396,.8 480,410,.7 300,400,.8; marker|rust|18|345,424 420,436 520,436 610,422; pen|ink|9|480,408,.9 482,300,.8 484,160,.6; pen|ink|4|484,168,.7 560,250,.8 620,372,.8 484,372,.6; glow|rust|9|510,250 540,300 575,345 510,345; pen|ink|4|474,196,.7 420,290,.8 376,372,.8 474,372,.6; pen|ink|4|180,170,.8 204,150,.9 222,172,.9 242,150,.9 268,168,.6; pen|ink|4|120,230,.8 138,214,.9 152,232,.9 168,214,.9 188,228,.6";
export default {
  title: "Tools", icon: "hammer", lead: "The parts behind studios, back offices and anything with a toolbar.",
  demos: [
    { title: "App shell", wide: true, html: `<lr-app-shell brand="Ledger" icon="book-open" nav="Today|sun; Inbox|inbox||12; Clients|users; Invoices|receipt||3; # Later; Reports|chart-column; Settings|settings" aside="Next up">
  <lr-button slot="actions" icon="plus" tone="accent" size="sm">New invoice</lr-button>
  <lr-stack view="Today"><lr-grid cols="3"><lr-card tone="sun" fill="solid" title="Three people owe you money" text="Two of them have read the reminder."></lr-card><lr-card title="Quarter closes Friday" text="Receipts are in the shoebox. So is a mint."></lr-card><lr-card title="Kenji Mori paid" text="£2,480, eleven days early. Frame it."></lr-card></lr-grid></lr-stack>
  <lr-empty view="Inbox" icon="mail-open" title="Twelve unread" text="They will keep."></lr-empty>
  <lr-stack slot="aside"><lr-text size="sm">Call the accountant before the accountant calls you.</lr-text><lr-chips items="10:30|sky; Bring biscuits|sun"></lr-chips></lr-stack>
</lr-app-shell>` },
    { title: "Editor", html: `<lr-editor name="post" value="&lt;h2&gt;Notes on a small boat&lt;/h2&gt;&lt;p&gt;Everything on a boat has &lt;strong&gt;two names&lt;/strong&gt; and is &lt;em&gt;slightly wet&lt;/em&gt;. Select a few words to see what this can do.&lt;/p&gt;&lt;blockquote&gt;A boat is a hole in the water you pour money into.&lt;/blockquote&gt;&lt;ul&gt;&lt;li&gt;Check the bilge&lt;/li&gt;&lt;li&gt;Check it again&lt;/li&gt;&lt;/ul&gt;"></lr-editor>` },
    { title: "An empty page", html: `<lr-editor tall="200"></lr-editor>` },
    { title: "Code editor", html: `<lr-code-editor title="tides.js" language="js">
// High water, give or take a duck
const PERIOD = 12.42;

export function nextTide(now, last) {
  const hours = (now - last) / 36e5;
  const left = PERIOD - (hours % PERIOD);
  if (left < 0.5) return "Move your shoes";
  return \`\${left.toFixed(1)} hours to go\`;
}
</lr-code-editor>` },
    { title: "Sketch", html: `<lr-sketch value="${sun}"></lr-sketch>` },
    { title: "Image editor", wide: true, html: `<lr-image-editor art="city" name="rooftops"></lr-image-editor>` },
    { title: "Calculator", html: `<lr-calculator value="0.1+0.2"></lr-calculator>` },
    { title: "Converter", html: `<lr-converter value="26.2" from="mi" to="km"></lr-converter>` },
    { title: "Currency", html: `<lr-converter kind="currency" value="250" from="USD" to="JPY"></lr-converter>` },
    { title: "Spreadsheet", html: `<lr-sheet-grid label="Trip budget" cells="Trip|Nights|Each|Total; Lisbon|3|$142|=B2*C2; Porto|2|$118.50|=B3*C3; Night train|1|$64|=B4*C4; Pastries|6|$1.30|=B5*C5; Total|=SUM(B2:B4)||=SUM(D2:D5); Over budget?|||=IF(D6>700, &quot;Skip a pastry&quot;, &quot;All good&quot;)"></lr-sheet-grid>` },
    { title: "Files", wide: true, html: `<lr-files title="Studio" quota="50 GB" items="Kyoto/Gate at dawn.jpg|8.4 MB|2026-11-02; Kyoto/Moss garden.jpg|6.1 MB|2026-11-03; Kyoto/Raw/; Contracts/Lease.pdf|420 KB|2026-03-14; Harbour.jpg|5.2 MB|2026-12-18; Lemon tree.png|3.8 MB|2026-10-09; Theme tune final FINAL.wav|48 MB|2026-12-20; Budget.xlsx|96 KB|2026-12-28; Talk to camera.mov|21.4 GB|2026-12-12; Old laptop.zip|13 GB|2026-06-01"></lr-files>` },
    { title: "Node graph", wide: true, html: `<lr-nodes label="Voice chain" nodes="Microphone|mic||voice|rust|48 kHz, mono; Tape loop|disc-3||left,right|sun|Side B, mostly hiss; Reverb|waves|in|wet,dry|sky|A tiled bathroom; Mixer|sliders-vertical|a,b,c|out|plum|Everything a bit louder; Speaker|speaker|in||mint|Neighbours home" links="Microphone>Reverb; Reverb.wet>Mixer.a; Reverb.dry>Mixer.b; Tape loop.left>Mixer.c; Mixer>Speaker"></lr-nodes>` },
    { title: "Sequencer", wide: true, html: `<lr-sequencer bpm="118" tracks="Kick|kick|x---x---x---x---; Snare|snare|----x-------x--x; Hat|hat|x-x-x-x-x-x-x-x-; Open hat|open|------x-------x-; Cowbell|cowbell|--x--x----x-----"></lr-sequencer>` },
    { title: "Piano", wide: true, html: `<lr-piano></lr-piano>` },
    { title: "Theme builder", wide: true, html: `<lr-theme-builder name="harbour"></lr-theme-builder>` },
    { title: "Settings", wide: true, html: `<lr-setting-list name="radio" items="# Sound; Volume|slider|65|0,100; Bass boost|switch|on||For people who live alone; Output|select|Kitchen|Kitchen,Bedroom,Whole house; # Mornings; Wake with radio|switch|on; Station|select|Jazz|Jazz,News,Shipping forecast; Snooze|slider|9|1,30; # The box; Name|text|Wireless; Updates|link|Up to date|#updates; Forget everything|action||"></lr-setting-list>` },
    { title: "Split panes", html: `<lr-panes sizes="38,62" height="320"><div label="Letters"><h3>Letters</h3><p>Dear sir, regarding the goose.</p></div><lr-panes split="col" sizes="62,38"><div label="Reply"><h3>Reply</h3><p>We were sorry to hear about your hat. The goose has been spoken to.</p></div><div label="Notes"><p class="lr-sub">Double-click a divider to even things out. Enter folds it away.</p></div></lr-panes></lr-panes>` },
    { title: "Windows", html: `<div><lr-window title="Read me" icon="file-text" w="330" h="250"><p>Drag me to an edge and I will take half the desk. Drag me to the top and I will take all of it.</p><p>Scroll, and the words slide under the glass.</p><lr-art kind="hills"></lr-art></lr-window><lr-window title="Clock" icon="clock" x="210" y="190" w="260" h="190"><p class="lr-num" size="xl">9:41</p></lr-window></div>` },
  ],
};
