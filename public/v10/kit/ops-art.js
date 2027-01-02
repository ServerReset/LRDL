/* The drawn parts of the ops family: a car, a porch, a reading corner.
   House style: flat tones, ink outlines. State is set through CSS variables
   and data attributes on the svg, never by redrawing. */
import { raw } from "../core/element.js";
const ink = 'stroke="var(--art-ink)" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
const thin = 'fill="none" stroke="var(--art-ink)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';

/* ── the car: a nobody-in-particular crossover. --c is charge 0..1. The body
   is the battery gauge: paint fills from tail to nose between x 36 and 612 ── */
const BODY = "M40 170C32 152 32 126 42 110L60 62C67 42 86 32 122 29C196 22 300 22 352 31C380 36 398 48 424 78L436 86C500 89 562 98 590 114C608 124 614 142 612 162C611 176 602 184 588 184H548A50 50 0 0 0 448 184H202A50 50 0 0 0 102 184H62C48 184 43 180 40 170Z";
const wheel = (x) => `<g class="lr-ev-wheel"><circle cx="${x}" cy="186" r="38" fill="var(--art-ink)"/><circle cx="${x}" cy="186" r="25" fill="var(--art-paper)"/>${[0, 72, 144, 216, 288].map((a) => `<path d="M${x - 5} 184L${x - 3} 163H${x + 3}L${x + 5} 184Z" fill="var(--art-ink)" transform="rotate(${a} ${x} 186)"/>`).join("")}<circle cx="${x}" cy="186" r="6.5" fill="var(--art-paper)" ${thin}/></g>`;
export const car = (id) => raw(`<svg class="lr-ev-art" viewBox="-76 8 712 226" aria-hidden="true">
<defs><clipPath id="${id}-b"><path d="${BODY}"/></clipPath><clipPath id="${id}-w"><path d="M90 86L100 58C104 47 116 44 140 43L256 40L260 88H92ZM276 40C318 40 344 42 360 53C372 61 384 72 396 86H280Z"/></clipPath></defs>
<path d="M-70 224.500H630" fill="none" stroke="var(--line-c)" stroke-width="3.500" stroke-linecap="round"/>
<g class="lr-ev-post"><path class="lr-ev-cable" d="M-34 104C0 104-14 196 24 196S50 131 82 128" fill="none" stroke="var(--line-c)" stroke-width="7" stroke-linecap="round"/><path class="lr-ev-flow" d="M-34 104C0 104-14 196 24 196S50 131 82 128" fill="none" stroke="var(--sun)" stroke-width="3.500" stroke-linecap="round" stroke-dasharray=".1 13"/><path d="M-66 223V86q0-14 14-14h8q14 0 14 14V223Z" fill="var(--art-paper)" ${ink}/><rect class="lr-ev-lamp" x="-57" y="86" width="18" height="24" rx="6" fill="var(--mint)" ${thin}/></g>
<path d="${BODY}" fill="var(--lr-ev-empty)"/>
<g clip-path="url(#${id}-b)"><g class="lr-ev-fill"><rect x="-560" y="10" width="596" height="190" fill="var(--tone)"/><path class="lr-ev-wave" d="M30 0h8q12 12 0 24t0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24h-8Z" fill="var(--tone)"/></g><path d="M20 166H620V200H20Z" fill="var(--art-ink)" opacity=".16"/></g>
<path d="${BODY}" fill="none" ${ink}/>
<path class="lr-ev-glass" d="M90 86L100 58C104 47 116 44 140 43L256 40L260 88H92ZM276 40C318 40 344 42 360 53C372 61 384 72 396 86H280Z" ${ink}/>
<g class="lr-ev-air" clip-path="url(#${id}-w)" fill="none" stroke="var(--art-paper)" stroke-width="5" stroke-linecap="round"><path d="M84 62q12-9 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0"/><path d="M76 76q12-9 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0"/></g>
<path d="M268 92L272 166M414 92C430 120 430 144 426 166M224 108h24M372 108h24M150 24H300" ${thin}/>
<path d="M562 117C580 119 594 124 600 133L570 131Q562 126 562 117Z" fill="var(--art-paper)" ${thin}/><path d="M44 106H70V119H38Z" fill="var(--bad)" ${thin}/>
<path d="M590 158H608" ${thin}/><circle class="lr-ev-port" cx="86" cy="128" r="7" fill="var(--art-paper)" ${thin}/>
${wheel(152)}${wheel(498)}</svg>`);

/* ── the porch: what a doorbell camera sees. --night 0..1 dims it, hour
   moves the sun, data-who puts somebody on the path ─────────────────── */
const win = (x, y, w = 26, h = 30) => `<rect class="lr-cam-win" x="${x}" y="${y}" width="${w}" height="${h}" rx="5" ${ink}/>`;
const tree = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-6 0V-46H6V0Z" fill="var(--rust)" ${ink}/><g class="lr-cam-tree"><path d="M0-132C34-132 46-106 40-88C60-74 50-38 22-38H-22C-50-38-60-74-40-88C-46-106-34-132 0-132Z" fill="var(--${c})" ${ink}/></g></g>`;
const WHO = {
  person: `<path d="M-22 0L-15-66H15L22 0H5L0-40L-5 0Z" fill="var(--plum)" ${ink}/><path d="M-26-62Q-28-122 0-122T26-62L24-50H-24Z" fill="var(--rust)" ${ink}/><path d="M-24-100Q-42-82-34-52M24-100Q42-82 34-52" fill="none" stroke="var(--art-ink)" stroke-width="12" stroke-linecap="round"/><path d="M-24-100Q-42-82-34-52M24-100Q42-82 34-52" fill="none" stroke="var(--rust)" stroke-width="6" stroke-linecap="round"/><circle cx="0" cy="-142" r="19" fill="var(--pink)" ${ink}/><path d="M-20-144Q-20-166 0-166T20-144Q0-154-20-144Z" fill="var(--art-ink)" ${ink}/>`,
  parcel: `<path d="M-40 0V-52H40V0Z" fill="var(--sun)" ${ink}/><path d="M-9-52H9V-30H-9Z" fill="var(--art-paper)" ${thin}/><path d="M16-14h14M16-22h14" ${thin}/>`,
  cat: `<path class="lr-cam-tail" d="M26-10Q50-14 44-42" fill="none" stroke="var(--art-ink)" stroke-width="9" stroke-linecap="round"/><path d="M-24 0Q-30-40 0-42T28 0Z" fill="var(--art-ink)" ${ink}/><path d="M-26-46L-24-72L-10-60H6L20-72L22-46Q20-30-2-30T-26-46Z" fill="var(--art-ink)" ${ink}/><circle cx="-10" cy="-48" r="4" fill="var(--sun)"/><circle cx="8" cy="-48" r="4" fill="var(--sun)"/>`,
  car: `<g transform="scale(.42) translate(-300 -224)"><path d="${BODY}" fill="var(--sky)" stroke="var(--art-ink)" stroke-width="8"/><path d="M90 86L100 58C104 47 116 44 140 43L256 40L260 88H92ZM276 40C318 40 344 42 360 53C372 61 384 72 396 86H280Z" fill="var(--art-paper)" stroke="var(--art-ink)" stroke-width="7"/><circle cx="152" cy="186" r="38" fill="var(--art-ink)"/><circle cx="498" cy="186" r="38" fill="var(--art-ink)"/><circle cx="152" cy="186" r="16" fill="var(--art-paper)"/><circle cx="498" cy="186" r="16" fill="var(--art-paper)"/></g>`,
};
const SPOT = { person: [330, 318, 1.05], parcel: [250, 330, 1], cat: [418, 334, .95], car: [150, 236, 1] };
export const porch = () => raw(`<svg class="lr-cam-art" viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<rect width="640" height="260" class="lr-cam-sky"/><g class="lr-cam-stars" fill="var(--art-paper)">${[[60, 40], [140, 84], [210, 30], [300, 66], [392, 28], [470, 74], [556, 36], [604, 92]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.600"/>`).join("")}</g>
<circle class="lr-cam-orb" r="25" ${ink}/>
<path d="M-10 212Q120 166 270 198T650 176V270H-10Z" fill="var(--teal)" ${ink}/>
<g><path d="M66 222V136L138 84L210 136V222Z" fill="var(--pink)" ${ink}/><path d="M50 146L138 80L226 146" fill="none" stroke="var(--art-ink)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>${win(88, 146)}${win(162, 146)}<path d="M126 222V184q0-12 12-12t12 12V222Z" fill="var(--teal)" ${ink}/></g>
<g><path d="M440 222V122H590V222Z" fill="var(--sun)" ${ink}/><path d="M426 124H604L580 90H450Z" fill="var(--rust)" ${ink}/>${win(458, 142)}${win(502, 142)}${win(546, 142)}<path d="M500 222V190h30V222Z" fill="var(--plum)" ${ink}/></g>
${tree(290, 226, .95, "mint")}${tree(384, 224, .74, "mint")}
<path d="M-10 222H650V262H-10Z" fill="color-mix(in oklab, var(--art-ink) 44%, var(--art-paper))" ${ink}/><path d="M10 242H630" fill="none" stroke="var(--art-paper)" stroke-width="4" stroke-dasharray="26 22"/>
<path d="M-10 262H650V410H-10Z" fill="var(--mint)" ${ink}/><path d="M262 262H360L450 410H190Z" fill="color-mix(in oklab, var(--sun) 32%, var(--art-paper))" ${ink}/><path d="M247 290H377M228 326H399M208 364H422" ${thin}/>
${tree(60, 386, 1.15, "teal")}
${Object.entries(WHO).map(([k, v]) => `<g class="lr-cam-who" data-is="${k}"><g transform="translate(${SPOT[k][0]} ${SPOT[k][1]}) scale(${SPOT[k][2]})">${v}</g></g>`).join("")}
<rect class="lr-cam-dark" width="640" height="400" fill="var(--art-ink)"/>
<g class="lr-cam-glow" fill="var(--sun)"><path d="M604 24L430 410H650V24Z" opacity=".3"/></g>
<path d="M-10-10H650V14H-10Z M600-10H650V410H600Z" fill="var(--art-paper)" ${ink}/><path class="lr-cam-lamp" d="M588 20h28l8 30h-44Z" ${ink}/>
</svg>`);
export const sunAt = (h) => { const day = Math.max(0, Math.min(1, (Math.sin(((h - 6.5) / 24) * 2 * Math.PI) + .22) * 2.2)); const up = h >= 6 && h < 19; const k = up ? (h - 6) / 13 : ((h + 24 - 19) % 24) / 11; return { night: +(1 - day).toFixed(3), dusk: +Math.max(0, 1 - Math.abs(day - .45) * 2.4).toFixed(3), up, x: Math.round(40 + k * 530), y: Math.round(150 - Math.sin(k * Math.PI) * 104) }; };

/* ── the reading corner: everything in it is lit by --lamp at --b ────── */
export const nook = () => raw(`<svg class="lr-nook" viewBox="-160 0 590 300" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
<rect x="-400" y="-400" width="1220" height="648" class="lr-nook-wall"/><rect x="-400" y="248" width="1220" height="60" class="lr-nook-floor"/><path d="M-400 248H820" ${ink}/>
<g class="lr-nook-lit"><path d="M292 96L196 300H448L352 96Z" class="lr-nook-cone"/><ellipse cx="310" cy="270" rx="118" ry="17" class="lr-nook-pool"/></g>
<g class="lr-nook-things"><path d="M132 246V176q0-44 42-44h28q42 0 42 44V246Z" fill="var(--teal)" ${ink}/><path d="M112 206q0-20 18-20t18 20v10h80v-10q0-20 18-20t18 20V252q0 10-10 10H122q-10 0-10-10Z" fill="var(--teal)" ${ink}/><path d="M148 216h80v18h-80Z" fill="var(--sun)" ${ink}/><path d="M128 262v14M248 262v14" ${ink}/>
<path d="M296 232h70M308 232l-6 44M354 232l6 44" ${ink}/><path d="M300 222h46v10h-46ZM306 212h42v10h-42Z" fill="var(--pink)" ${ink}/>
<path d="M170 214q-4-28 26-28 30 0 28 26 0 4-4 4h-46q-4 0-4-2Z" fill="var(--art-ink)" ${ink}/><path d="M171 200l2-20 11 9ZM192 188l6-15 5 14Z" fill="var(--art-ink)" ${ink}/><path d="M222 208q16 2 14 18" fill="none" stroke="var(--art-ink)" stroke-width="7" stroke-linecap="round"/></g>
<path d="M392 276V70q0-34-36-34-34 0-34 26" fill="none" stroke="var(--art-ink)" stroke-width="7" stroke-linecap="round"/><path d="M366 278h50" stroke="var(--art-ink)" stroke-width="8" stroke-linecap="round"/><path class="lr-nook-shade" d="M300 66h44l16 32q2 5-4 5h-68q-6 0-4-5Z" ${ink}/>
</svg>`);
