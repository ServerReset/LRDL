/* Touch feedback. The only file that vibrates or clicks.
   feel("tap") - feel("error", el). Components never do it themselves for
   plain presses: every [role=button]/button/link-button press ticks here. */
const PATTERNS = {
  tick: 4, tap: 8, select: 10, toggle: 12, drop: [14, 18, 6], open: [8, 24, 12], close: [12, 20, 6],
  success: [10, 30, 16], warn: [18, 28, 18], error: [24, 30, 24, 30, 24], heavy: 20,
};
/* [frequency, ms, gain] for the optional sound channel */
const TONES = { tick: [1900, 8, .02], tap: [900, 18, .04], select: [1100, 20, .04], toggle: [700, 26, .05], drop: [240, 50, .08], open: [620, 40, .04], close: [420, 40, .04], success: [1320, 90, .05], warn: [330, 90, .05], error: [180, 140, .07], heavy: [150, 60, .09] };
const root = document.documentElement;
let audio = null;
let iosSwitch = null;
let last = 0;

const click = (kind) => {
  try {
    audio ||= new AudioContext();
    const [f, ms, g] = TONES[kind] || TONES.tap;
    const o = audio.createOscillator(); const a = audio.createGain(); const t = audio.currentTime;
    o.type = "triangle"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .6, t + ms / 1000);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + ms / 1000);
    o.connect(a).connect(audio.destination); o.start(t); o.stop(t + ms / 1000);
  } catch { /* audio unavailable */ }
};
/* iOS has no vibrate(); toggling a native switch gives one system tick */
const iosTick = () => {
  if (!iosSwitch) {
    iosSwitch = document.createElement("label");
    iosSwitch.setAttribute("aria-hidden", "true"); iosSwitch.style.display = "none";
    iosSwitch.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    document.head.append(iosSwitch);
  }
  iosSwitch.click();
};
export function feel(kind = "tap") {
  const now = performance.now();
  if (kind === "tick" && now - last < 24) return;
  last = now;
  if (root.dataset.sound === "on") click(kind);
  if (root.dataset.haptics === "off" || !navigator.userActivation?.hasBeenActive) return;
  if (navigator.vibrate) navigator.vibrate(PATTERNS[kind] ?? PATTERNS.tap);
  else if (/iP(hone|ad)/.test(navigator.userAgent)) iosTick();
}
/* one global press tick. data-feel="toggle" picks a pattern, "none" opts out */
document.addEventListener("click", (e) => {
  const t = e.target.closest?.("button,[role=button],[role=tab],[role=menuitem],[role=option],a.lr-btn,summary,[data-feel]");
  if (!t || t.disabled || t.getAttribute("aria-disabled") === "true") return;
  const k = t.closest("[data-feel]")?.dataset.feel || "tap";
  if (k !== "none") feel(k);
});
document.addEventListener("change", (e) => { if (e.target.matches?.("input[type=checkbox],input[type=radio],select")) feel("toggle"); });
