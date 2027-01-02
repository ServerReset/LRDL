/* A pocket synth: one audio graph, drums made from scratch, and chord names. */
let ctx; let out; let noise;
/** audio() -> the shared AudioContext (call from a user gesture) */
export function audio() {
  if (!ctx) { ctx = new AudioContext(); const squash = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = .7; out.connect(squash).connect(ctx.destination); const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise = b; }
  if (ctx.state === "suspended") ctx.resume(); return ctx;
}
const env = (t, peak, len) => { const g = ctx.createGain(); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); g.connect(out); return g; };
const tone = (t, f0, f1, len, peak, type = "sine") => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * .5); o.connect(env(t, peak, len)); o.start(t); o.stop(t + len); };
const hiss = (t, len, peak, freq, kind = "highpass", q = .7) => { const s = ctx.createBufferSource(); s.buffer = noise; const f = ctx.createBiquadFilter(); f.type = kind; f.frequency.value = freq; f.Q.value = q; s.connect(f).connect(env(t, peak, len)); s.start(t, Math.random() * .5, len); };
export const DRUMS = {
  kick: (t) => { tone(t, 150, 44, .42, 1); hiss(t, .012, .25, 1200); }, snare: (t) => { tone(t, 220, 150, .14, .4, "triangle"); hiss(t, .2, .5, 1600); }, hat: (t) => hiss(t, .05, .28, 8200), open: (t) => hiss(t, .32, .24, 7600),
  clap: (t) => [0, .012, .026].forEach((d) => hiss(t + d, d ? .16 : .02, .42, 1500, "bandpass", 1.2)), tom: (t) => tone(t, 170, 82, .34, .7), rim: (t) => tone(t, 1700, 900, .04, .4, "square"), cowbell: (t) => { tone(t, 562, 560, .26, .16, "square"); tone(t, 845, 842, .22, .14, "square"); }, shaker: (t) => hiss(t, .09, .2, 5200, "bandpass", 1), bass: (t) => tone(t, 58, 55, .5, .7, "triangle"),
};
/** voice(midi, "keys") -> stop() */
const SOUNDS = { keys: { w: [["triangle", 1, .5], ["sine", 2, .16], ["sine", 3, .05]], a: .004, hold: .16, decay: 1.4, r: .22, cut: 5200 }, organ: { w: [["sine", 1, .3], ["sine", 2, .22], ["sine", 4, .12], ["sine", .5, .18]], a: .012, hold: .8, decay: .1, r: .08, cut: 7000 }, synth: { w: [["sawtooth", 1, .2], ["sawtooth", 1.006, .2], ["square", .5, .08]], a: .02, hold: .6, decay: .5, r: .35, cut: 1700 }, bells: { w: [["sine", 1, .42], ["sine", 2.76, .2], ["sine", 5.4, .08]], a: .002, hold: .02, decay: 2.4, r: 1.2, cut: 12000 } };
export const VOICES = Object.keys(SOUNDS);
export function voice(midi, kind = "keys") {
  const t = audio().currentTime; const s = SOUNDS[kind] || SOUNDS.keys; const f = 440 * 2 ** ((midi - 69) / 12); const g = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = Math.min(16000, s.cut + f); lp.connect(g).connect(out);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + s.a); g.gain.setTargetAtTime(.5 * s.hold, t + s.a, s.decay / 3);
  const os = s.w.map(([type, mul, v]) => { const o = ctx.createOscillator(); const q = ctx.createGain(); o.type = type; o.frequency.value = f * mul; q.gain.value = v; o.connect(q).connect(lp); o.start(t); return o; });
  return () => { const e = ctx.currentTime; g.gain.cancelAndHoldAtTime ? g.gain.cancelAndHoldAtTime(e) : g.gain.cancelScheduledValues(e); g.gain.setTargetAtTime(0, e, s.r / 3); os.forEach((o) => o.stop(e + s.r * 2)); };
}

const SHARP = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]; const FLAT = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
export const noteName = (m) => SHARP[((m % 12) + 12) % 12];
const CHORDS = { "4,7": "major", "3,7": "minor", "3,6": "diminished", "4,8": "augmented", "5,7": "sus four", "2,7": "sus two", 7: "power", "4,7,11": "major seven", "3,7,10": "minor seven", "4,7,10": "seven", "3,6,10": "half-diminished", "3,6,9": "diminished seven", "3,7,11": "minor major seven", "4,7,9": "six", "3,7,9": "minor six", "2,4,7": "add nine", "2,3,7": "minor add nine", "2,4,7,11": "major nine", "2,3,7,10": "minor nine", "2,4,7,10": "nine", "5,7,10": "seven sus four", "4,10": "seven", "3,10": "minor seven", "4,11": "major seven" };
const GAPS = ["octave", "minor second", "major second", "minor third", "major third", "fourth", "tritone", "fifth", "minor sixth", "major sixth", "minor seventh", "major seventh"];
/** chord([60,63,67]) -> {root:"C", kind:"minor", over, notes:["C","E♭","G"]}; the bass note wins ties */
export function chord(midis) {
  const all = [...midis].sort((a, b) => a - b); const pcs = [...new Set(all.map((m) => m % 12))]; if (!pcs.length) return null; const flats = (root, kind) => /minor|dim/.test(kind) ? [0, 2, 3, 5, 7, 10].includes(root) : [1, 3, 5, 8, 10].includes(root);
  for (const r of pcs) { const kind = CHORDS[pcs.filter((p) => p !== r).map((p) => (p - r + 12) % 12).sort((a, b) => a - b).join(",")]; if (kind) { const N = flats(r, kind) ? FLAT : SHARP; return { root: N[r], kind, over: r !== pcs[0] ? N[pcs[0]] : "", notes: pcs.map((p) => N[p]) }; } }
  const notes = pcs.map((p) => SHARP[p]); return { root: notes[0], kind: pcs.length === 2 ? GAPS[(pcs[1] - pcs[0] + 12) % 12] : pcs.length === 1 && all.length > 1 ? "octave" : "", over: "", notes, loose: pcs.length > 2 };
}
