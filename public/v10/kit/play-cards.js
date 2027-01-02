/* A full deck, drawn. playingCard("QH") · "?" is the back. */
import { html, raw } from "../core/element.js";

const SUIT = {
  S: ["spades", "M50 6C60 26 90 42 90 64a20 20 0 0 1-34 14c1 9 4 13 9 17H35c5-4 8-8 9-17A20 20 0 0 1 10 64C10 42 40 26 50 6Z"],
  H: ["hearts", "M50 92C36 74 8 58 8 33A22 22 0 0 1 50 24 22 22 0 0 1 92 33C92 58 64 74 50 92Z"],
  D: ["diamonds", "M50 4C59 23 70 37 86 50 70 63 59 77 50 96 41 77 30 63 14 50 30 37 41 23 50 4Z"],
  C: ["clubs", "M50 7a21 21 0 0 1 17 33A21 21 0 1 1 56 72c1 11 4 17 10 22H34c6-5 9-11 10-22A21 21 0 1 1 33 40 21 21 0 0 1 50 7Z"],
};
const RANK = { A: "Ace", J: "Jack", Q: "Queen", K: "King" };
export const SUITS = ["S", "H", "C", "D"];
export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const DECK = SUITS.flatMap((s) => RANKS.map((r) => r + s));
/** parseCard("10♦") -> "10D", or null */
export const parseCard = (s) => { const m = String(s).trim().toUpperCase().replace("♠", "S").replace("♥", "H").replace("♦", "D").replace("♣", "C").match(/^(10|T|[2-9JQKA])([SHDC])$/); return m ? (m[1] === "T" ? "10" : m[1]) + m[2] : null; };
export const cardName = (c) => (c === "?" ? "Face-down card" : `${RANK[c.slice(0, -1)] || c.slice(0, -1)} of ${SUIT[c.at(-1)][0]}`);

const L = 74; const M = 125; const R = 176; const Y = { a: 74, b: 141, c: 209, d: 276, m: 175 };
const both = (...ys) => ys.flatMap((y) => [[L, y], [R, y]]);
const PIPS = { 2: [[M, Y.a], [M, Y.d]], 3: [[M, Y.a], [M, Y.m], [M, Y.d]], 4: both(Y.a, Y.d), 5: [...both(Y.a, Y.d), [M, Y.m]], 6: both(Y.a, Y.m, Y.d), 7: [...both(Y.a, Y.m, Y.d), [M, 124]], 8: [...both(Y.a, Y.m, Y.d), [M, 124], [M, 226]], 9: [...both(Y.a, Y.b, Y.c, Y.d), [M, Y.m]], 10: [...both(Y.a, Y.b, Y.c, Y.d), [M, 108], [M, 242]] };
const pip = (s, x, y, size, turn) => `<path class="lr-pc-suit" d="${SUIT[s][1]}" transform="translate(${x} ${y})${turn ? " rotate(180)" : ""} scale(${size / 100}) translate(-50 -50)"/>`;

/* courts: one half figure, turned to make the other. a, b: two robe colours */
const INK = 'stroke="var(--art-ink)" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
const FACE = `<path d="M104 84h42v34q0 22-21 22t-21-22Z" fill="var(--art-paper)" ${INK}/><path d="M114 103v4M136 103v4M125 105v10h-4" fill="none" ${INK}/>`;
const COURT = {
  K: (a, b, s) => `<path d="M52 176v-14q8-26 46-32h54q38 6 46 32v14Z" fill="${a}" ${INK}/><path d="M100 131h50l-25 45Z" fill="${b}" ${INK}/>${FACE}<path d="M102 108q-2 46 23 50 25-4 23-50-4 16-23 16t-23-16Z" fill="${b}" ${INK}/><path d="M118 131q7 4 14 0" fill="none" ${INK}/><path d="M97 86 90 46l19 14 16-22 16 22 19-14-7 40Z" fill="var(--sun)" ${INK}/><path d="M184 168V62M172 148h24" fill="none" ${INK}/>${pip(s, 74, 156, 24)}`,
  Q: (a, b, s) => `<path d="M90 92q0-34 35-34t35 34l8 50H82Z" fill="${b}" ${INK}/><path d="M52 176v-10q10-24 46-28h54q36 4 46 28v10Z" fill="${a}" ${INK}/><path d="M102 138q23 26 46 0l6 38H96Z" fill="var(--art-paper)" ${INK}/>${FACE}<path d="M119 127q6 5 12 0" fill="none" ${INK}/><path d="M99 84q4-18 26-18t26 18Z" fill="${b}" ${INK}/><path d="M98 68q0-16-4-20l17 8 14-16 14 16 17-8q-4 4-4 20-27-10-54 0Z" fill="var(--sun)" ${INK}/><path d="M178 168V112" fill="none" ${INK}/><circle cx="178" cy="100" r="13" fill="var(--pink)" ${INK}/>${pip(s, 74, 158, 24)}`,
  J: (a, b, s) => `<path d="M52 176v-12q8-24 46-30h54q38 6 46 30v12Z" fill="${a}" ${INK}/><path d="M84 176l16-42h50l16 42Z" fill="${b}" ${INK}/><path d="M96 88v34q0 12-10 14M154 88v34q0 12 10 14" fill="none" stroke="var(--art-ink)" stroke-width="15" stroke-linecap="round"/><path d="M96 88v34q0 12-10 14M154 88v34q0 12 10 14" fill="none" stroke="var(--sun)" stroke-width="8" stroke-linecap="round"/>${FACE}<path d="M118 127q7 3 13-1" fill="none" ${INK}/><path d="M88 86q-2-34 34-36 38 0 40 36Z" fill="${b}" ${INK}/><path d="M148 58q12-26 36-20-2 24-30 30Z" fill="var(--art-paper)" ${INK}/>${pip(s, 125, 158, 24)}`,
};
const BACK = (() => { let o = ""; for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) { const cx = 37 + x * 44; const cy = 43 + y * 44; o += `<circle cx="${cx}" cy="${cy}" r="16" fill="${(x + y) % 2 ? "var(--sun)" : "var(--art-paper)"}"/><path d="M${cx - 16} ${cy}a16 16 0 0 1 32 0Z" fill="var(--art-ink)" transform="rotate(${((x + y) % 4) * 90} ${cx} ${cy})"/>`; } return `<rect x="12" y="12" width="226" height="326" rx="20" fill="var(--back, var(--rust))"/>${o}`; })();

/** playingCard("7C") -> SVG, 250:350 */
export function playingCard(c) {
  const r = c.slice(0, -1); const s = c.at(-1); const red = s === "H" || s === "D";
  const corner = (turn) => `<g${turn ? ' transform="rotate(180 125 175)"' : ""}><text x="31" y="53" text-anchor="middle" font-size="${r === "10" ? 44 : 50}"${r === "10" ? ' letter-spacing="-4"' : ""}>${r}</text>${pip(s, 31, 77, 30)}</g>`;
  const [a, b] = { S: ["var(--sky)", "var(--plum)"], H: ["var(--rust)", "var(--pink)"], C: ["var(--mint)", "var(--teal)"], D: ["var(--plum)", "var(--rust)"] }[s] || [];
  const half = COURT[r]?.(a, b, s);
  const body = c === "?" ? BACK : r === "A" ? pip(s, 125, 175, 128) + corner() + corner(1) : half ? `<svg x="0" y="0" width="250" height="175.5" viewBox="0 0 250 175.5">${half}</svg><g transform="rotate(180 125 175)"><svg x="0" y="0" width="250" height="175.5" viewBox="0 0 250 175.5">${half}</svg></g>${corner()}${corner(1)}` : (PIPS[r] || []).map(([x, y]) => pip(s, x, y, 46, y > 176)).join("") + corner() + corner(1);
  return html`<svg class="lr-pc" viewBox="0 0 250 350" aria-hidden="true"${red ? raw(" data-red") : ""}><rect class="lr-pc-face" x="2" y="2" width="246" height="346" rx="26"/>${raw(body)}</svg>`;
}
