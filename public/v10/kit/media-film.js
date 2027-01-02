/* A short printed film for a video with no file: one day in a harbour, drawn
   entirely from the playhead, so it can be scrubbed like any other. */
import { html, raw } from "../core/element.js";
const P = 'stroke="var(--art-ink)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';
const wave = (y, a, fill) => `<path data-f="wave" fill="${fill}" ${P} d="M-80 ${y}${`q20 ${-a} 40 0t40 0`.repeat(8)}V240H-80Z"/>`;
const gull = '<path data-f="gull" fill="none" stroke="var(--art-ink)" stroke-width="2.5" stroke-linecap="round"/>';
export const CUES = [[0, "The harbour wakes up before you do."], [7, "First boat out. It is not in a hurry."], [15, "Noon. Everyone pretends to be busy."], [24, "The tide goes home. So does the boat."], [33, "The lighthouse starts its one job."], [41, "Goodnight, harbour."]];
export const LENGTH = 48;
const stars = Array.from({ length: 22 }, (_, i) => `<circle cx="${(i * 73) % 396 + 2}" cy="${(i * 41) % 96 + 6}" r="${1 + (i % 3) * .6}" fill="var(--art-paper)"/>`).join("");
export const film = (label) => html`<svg class="lr-film" viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label}"><rect data-f="sky" width="400" height="225"/>${raw(`
  <g data-f="stars">${stars}</g><g data-f="sun"><circle r="25" fill="var(--sun)" ${P}/></g><g data-f="moon"><circle r="18" fill="var(--art-paper)" ${P}/><circle cx="-5" cy="-4" r="3" fill="none" ${P}/><circle cx="6" cy="5" r="2" fill="none" ${P}/></g>
  <g data-f="cloud" fill="var(--art-paper)" ${P}><path d="M0 24h74a13 13 0 0 0-5-25a19 19 0 0 0-35-7a16 16 0 0 0-26 11A11 11 0 0 0 0 24Z"/></g><g data-f="cloud" fill="var(--art-paper)" ${P}><path d="M0 18h54a10 10 0 0 0-4-19a15 15 0 0 0-27-4a12 12 0 0 0-18 8A8 8 0 0 0 0 18Z"/></g>
  ${gull.repeat(3)}
  <path d="M-5 150Q60 96 130 138T260 132T410 150V230H-5Z" fill="var(--plum)" ${P}/>
  <path data-f="beam" d="M328 88L-60 20V150Z" fill="var(--sun)"/><path d="M288 168Q330 138 405 146V230H288Z" fill="var(--mint)" ${P}/><path d="M317 152L321 100H335L339 152Z" fill="var(--art-paper)" ${P}/><path d="M319.500 120H336.500L338 136H318Z" fill="var(--rust)"/><path d="M317 152L321 100H335L339 152Z" fill="none" ${P}/><rect x="320" y="84" width="16" height="16" fill="var(--sun)" ${P}/><path d="M317 84L328 73L339 84Z" fill="var(--rust)" ${P}/>
  ${wave(168, 8, "var(--sky)")}<g data-f="boat"><path d="M-2 0V-52" ${P}/><path d="M2-50Q34-34 30-8H2Z" fill="var(--art-paper)" ${P}/><path d="M-6-44Q-24-26-22-8H-6Z" fill="var(--rust)" ${P}/><path d="M-32 0H36Q30 20 18 20H-16Q-28 20-32 0Z" fill="var(--rust)" ${P}/></g>${wave(186, 9, "var(--teal)")}${wave(206, 10, "var(--sky)")}<rect data-f="dusk" width="400" height="225" fill="var(--art-ink)"/>`)}</svg>`;
const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** shoot(svg, t, d): pose every layer for second t of d */
export function shoot(svg, t, d) {
  const all = (n) => svg.querySelectorAll(`[data-f=${n}]`); const k = d ? t / d : 0; const night = ease((k - .58) / .16); const dawn = 1 - ease(k / .18); const gold = Math.max(dawn * .8, ease((k - .44) / .1) * (1 - night));
  const put = (n, v, i = 0) => all(n)[i].setAttribute("transform", v); const fade = (n, o) => all(n)[0].setAttribute("opacity", o.toFixed(3));
  all("sky")[0].style.fill = `color-mix(in oklab, color-mix(in oklab, var(--sky) 62%, var(--art-paper)), var(--pink) ${(gold * 78).toFixed(1)}%)`; if (night) all("sky")[0].style.fill = `color-mix(in oklab, color-mix(in oklab, var(--pink) 78%, var(--sky)), color-mix(in oklab, var(--plum) 46%, var(--art-ink)) ${(night * 100).toFixed(1)}%)`;
  const a = Math.PI * (.06 + (k / .66) * .94); put("sun", `translate(${200 - Math.cos(a) * 190} ${158 - Math.sin(a) * 118})`); const m = Math.PI * Math.max(0, (k - .56) / .7); put("moon", `translate(${170 - Math.cos(m) * 150} ${165 - Math.sin(m) * 118})`);
  fade("stars", night); fade("dusk", night * .3); fade("beam", night * (.28 + .22 * Math.sin(t * 1.4))); put("beam", `rotate(${Math.sin(t * .7) * 16} 328 92)`);
  all("wave").forEach((w, i) => w.setAttribute("transform", `translate(${((t * (5 + i * 4)) % 80) * (i % 2 ? 1 : -1) + (i % 2 ? 0 : 40)} ${Math.sin(t * 1.1 + i) * 2})`));
  put("cloud", `translate(${((t * 4 + 40) % 520) - 90} 34)`); put("cloud", `translate(${((t * 2.6 + 260) % 500) - 80} 62)`, 1);
  const out = k < .5 ? ease((k - .04) / .46) : 1 - ease((k - .52) / .4); put("boat", `translate(${60 + out * 190} ${167 + Math.sin(t * 1.6) * 2.5}) rotate(${Math.sin(t * 1.3) * 3.5}) scale(${k > .5 ? -1 : 1} 1)`);
  all("gull").forEach((g, i) => { const f = Math.sin(t * 6 + i * 2) * 4; g.setAttribute("d", `M-9 ${-f}Q-4 -5 0 0Q4 -5 9 ${-f}`); g.setAttribute("transform", `translate(${((t * (13 + i * 3) + i * 55 + 60) % 460) - 30} ${58 + i * 13 + Math.sin(t + i) * 5})`); g.setAttribute("opacity", (1 - night).toFixed(2)); });
}
