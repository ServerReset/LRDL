const KEYS = `# Base
Tab Q W E R T | Y U I O P Bsp
Esc/Ctrl A S D F G | H J K L ; '
Shift Z X C V B | N M , . / Ent
Gui Nav/Esc Spc | Spc Sym/Ent Alt
# Nav
__ .. Home ↑ End PgUp | 7 8 9 - = Del
__ .. ← ↓ → PgDn | 4 5 6 + * __
__ Undo Cut Copy Paste .. | 1 2 3 0 . __
__ __ __ | __ __ __
# Sym
~ ! @ # $ % | ^ & * ( ) __
__ _ - = + .. | [ ] { } : "
__ .. .. .. .. .. | < > \\ ? __ __
__ __ __ | __ __ __`;
const ANSI = `\` 1 2 3 4 5 6 7 8 9 0 - = Bksp:2
Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5
Caps:1.75 A S D F G H J K L ; ' Enter:2.25
Shift:2.25 Z X C V B N M , . / Shift:2.75
Ctrl:1.25 Gui:1.25 Alt:1.25 Space:6.25 Alt:1.25 Gui:1.25 Fn:1.25 Ctrl:1.25`;
const q = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const day = (n) => { const d = new Date(Date.now() - n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const LOG = ["info zigbee: Hallway motion, occupancy clear", "debug recorder: purged 412 old states", "info jellyfin: Direct play started on Living room TV", "warn smartd: /dev/sdc reallocated sectors 8, was 6", "info pihole: blocked 1,204 requests in the last hour", "error grab: download failed, upstream said 503, retrying in 30s", "info grab: retry worked, filed under Films", "debug mqtt: keepalive garage-door 41ms", "info proxmox: backup of vm/101 finished in 3m 12s, 14.2 GB", "warn bloo: car did not answer, asking again in 60s", "info bloo: Blue one 76%, plugged in, 11 kW"];
const CALM = [0, 1, 2, 4, 6, 7, 8, 10];
const lines = Array.from({ length: 10000 }, (_, i) => { const t = 21600 + i * 5; return `${[t / 3600, (t / 60) % 60, t % 60].map((x) => String(Math.floor(x)).padStart(2, "0")).join(":")} ${LOG[i % 611 < 2 || (i > 7200 && i < 7290 && i % 9 === 0) ? 5 : i % 1913 < 9 ? 3 : CALM[(i * 7 + (i >> 3)) % CALM.length]]}`; }).join("\n");
export default {
  title: "House and rack", icon: "house-plug", lead: "Lights, locks, two cars and the machines that run them.",
  demos: [
    { title: "Car", wide: true, html: `<lr-ev title="Blue one" tone="sky" value="76" limit="80" range="231" power="11" charging locked temp="68°" updated="${new Date(Date.now() - 24e4).toISOString()}" demo></lr-ev>` },
    { title: "Devices by room", wide: true, html: `<lr-device items="Ceiling|lamp|Living room|on|70|sun; Television|tv|Living room|on||plum|Playing Severance; Fan|fan|Living room|on|35|sky; Blinds|layers|Living room|off|0|teal; Counter|lightbulb|Kitchen|on|100|sun; Kettle|coffee|Kitchen|off; Dishwasher|droplets|Kitchen|on||mint|18 min left; Garage door|warehouse|Outside|off; Car charger|plug-zap|Outside|on||mint|11 kW; Sprinklers|sprout|Outside|offline"></lr-device>` },
    { title: "Thermostat, heating", html: `<lr-thermostat title="Upstairs" value="21.5" current="19" humidity="41"></lr-thermostat>` },
    { title: "Thermostat, auto", html: `<lr-thermostat title="Living room" mode="auto" unit="F" low="67" high="75" current="71"></lr-thermostat>` },
    { title: "Light", html: `<lr-light title="Reading corner" value="72" temp="2700" color scenes="Read|85|3600; Unwind|40|2200; Film|12||265"></lr-light>` },
    { title: "Camera", html: `<lr-camera title="Front door" now="19:42" items="08:12|person|Adi leaves, no coat; 11:40|parcel|Parcel, left in the sun; 14:05|cat|That cat again; 17:58|car|Blue one is home"></lr-camera>` },
    { title: "Lock", html: `<lr-lock title="Front door" state="locked" since="10:14 last night" auto="30" demo></lr-lock>` },
    { title: "Lock, being honest", html: `<lr-lock title="Garage side door" state="jammed" battery="14" demo></lr-lock>` },
    { title: "Energy", wide: true, html: `<lr-energy title="Right now" solar="6.4" battery="-2.1" level="64" home="1.3" car="1.8" price="0.34" sell="0.11" demo></lr-energy>` },
    { title: "Remote", html: `<lr-remote title="Living room TV" now="Severance, Who Is Alive?" playing volume="24" items="Moonfin|plum; Music Box|mint; YouTube|bad; just one!|sun"></lr-remote>` },
    { title: "Single device", html: `<lr-stack><lr-device title="Workshop lamp" icon="lamp-desk" on="on" value="45" tone="rust"></lr-device><lr-device></lr-device></lr-stack>` },
    { title: "Services", wide: true, html: `<lr-grid cols="3"><lr-service title="Moonfin" icon="clapperboard" status="online" url="https://lordreset.duckdns.org/" text="Films, shows and music from a box in the hallway." latency="42,38,51,44,40,61,48,39,44,41,46,43" user="household" pass="correct-horse-battery" steps="Open the app.; Enter the address.; Pick a profile, press play." reset></lr-service><lr-service title="Home Assistant" icon="house" tone="sky" status="online" url="https://homeofmine.duckdns.org/" text="Lights, climate, solar and two cars that answer to their names." latency="88,91,120,96,104,99,93,140,132,101,97,94" user="adi" pass="not-the-real-one"></lr-service><lr-service title="Grab" icon="download" status="down" url="https://grab.lordreset.duckdns.org/" text="Paste a link, get a file. Except today." latency="120,140,180,260,420,690,910"></lr-service></lr-grid>` },
    { title: "Uptime", wide: true, html: `<lr-uptime items="Moonfin; Home Assistant; Pi-hole; File Vault" incidents="${day(71)}|Moonfin|18|Disk swap; ${day(44)}|all|95|Power cut; ${day(20)}|File Vault|240|Forgot a certificate; ${day(9)}|Home Assistant|12|Update, then another update"></lr-uptime>` },
    { title: "Deploy, live", wide: true, html: `<lr-deploy branch="main" note="Tidy the haptics" demo items="Checkout|done|3|\x1b[2m$\x1b[0m git clone --depth 1\nHEAD is now at 4797e3d; Lint|done|9|\x1b[32m✓\x1b[0m 0 problems in 41 files; Test|done|48|\x1b[32m✓\x1b[0m bar.test.js\n\x1b[32m✓\x1b[0m ops.test.js\n\x1b[1m38 passed\x1b[0m in 47.8s; Build|done|21|dist/lrdl.js  \x1b[36m41.2 KB\x1b[0m; Ship|done|12|\x1b[32mLive\x1b[0m at lordreset.duckdns.org"></lr-deploy>` },
    { title: "Deploy, broken", html: `<lr-deploy branch="fix/door" note="Trust the lock" demo items="Lint|done|8; Test|failed|31|\x1b[32m✓\x1b[0m opens\n\x1b[31m✗ closes\x1b[0m\n  expected \x1b[32mlocked\x1b[0m, got \x1b[31mhopeful\x1b[0m\nexit 1; Ship|queued"></lr-deploy>` },
    { title: "Host", html: `<lr-host title="pve-1" note="Proxmox 8.2, up 61 days" cpu="34" ram="71" disk="58" temp="52" demo items="Home Assistant OS|running|4.2; Moonfin|running|11; Pi-hole|running|0.6; Grab|exited; File Vault|running|1.1"></lr-host>` },
    { title: "Host in trouble", html: `<lr-host title="pi-attic" note="Raspberry Pi 4, above the boiler" cpu="46" ram="62" disk="95" temp="87"></lr-host>` },
    { title: "Secrets", html: `<lr-creds title="Guest Wi-Fi" note="Visible for twelve seconds, then it forgets you asked." items="Network|Reset Lounge|plain; Password|bring-snacks-4417; Admin token|ghp_2f8Kq0vTzR61xLmNwY7sPbD4|secret"></lr-creds>` },
    { title: "Log", wide: true, html: `<lr-log title="Everything, everywhere" lines="${q(lines)}" demo></lr-log>` },
    { title: "Terminal", html: `<lr-terminal title="pve-1" prompt="root@pve-1" intro="Welcome back. Nothing is on fire.\n\x1b[1;32m ▲ pve-1 \x1b[0m  Proxmox 8.2\n   uptime  61 days\n   load    \x1b[32m0.34\x1b[0m 0.41 0.38\n   guests  4 up, \x1b[31m1 down\x1b[0m\n\x1b[2mTry pct, or help.\x1b[0m" rows="11" commands='{"uptime":"up 61 days, load \\u001b[32m0.34\\u001b[0m 0.41 0.38","ls":"\\u001b[34mbackups\\u001b[0m  \\u001b[34mmedia\\u001b[0m  notes.txt  \\u001b[32mfix-door.sh\\u001b[0m","pct":"101  haos     \\u001b[32mrunning\\u001b[0m\\n102  moonfin  \\u001b[32mrunning\\u001b[0m\\n104  grab     \\u001b[31mstopped\\u001b[0m"}'></lr-terminal>` },
    { title: "Schedule", html: `<lr-cron title="Nightly backup" value="30 3 * * 1-5"></lr-cron>` },
    { title: "Topology", wide: true, html: `<lr-topology title="The house network" root="isp" nodes="isp|Internet|internet|up|1.2 Gbps; gw|Gateway|router|up|10.0.0.1; sw|Rack switch|switch|up|16 ports; ap|Hallway Wi-Fi|ap|up|14 clients; pve1|pve-1|server|up|10.0.0.11; pve2|pve-2|server|up|10.0.0.12; nas|File Vault|nas|up|38 TB; pi|pi-attic|pi|down|last seen 02:10; ha|Home Assistant|house|up|vm/101; jf|Moonfin|tv|up|ct/102; c1|Blue one|car|up|on Wi-Fi; cam|Front door|camera|up|10.0.0.61" links="isp|gw|620; gw|sw|580; gw|ap|140; sw|pve1|300; sw|pve2|90; sw|nas|410; sw|pi|0; pve1|ha|12; pve1|jf|260; ap|c1|4; ap|cam|38; pve2|nas|120"></lr-topology>` },
    { title: "Keymap, split", wide: true, html: `<lr-keymap title="I'm Board" keys="${q(KEYS)}"></lr-keymap>` },
    { title: "Keymap, 60%", wide: true, html: `<lr-keymap title="The normal one" keys="${q(ANSI)}"></lr-keymap>` },
  ],
};
