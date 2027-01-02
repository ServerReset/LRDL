/* Makes every piece of copy unreasonably long. Used by the gallery and the audit. */
const LONG = "Donaudampfschifffahrtsgesellschaftskapitänswitwe and an unreasonably long sentence that somebody will certainly type one day";
export function longer(root) {
  for (const el of root.querySelectorAll("*")) {
    for (const a of ["title", "label", "text", "name", "sub", "kicker", "lead"]) if (el.hasAttribute(a) && !(a === "name" && el.matches("lr-icon,input,lr-input,[type]"))) el.setAttribute(a, `${el.getAttribute(a)} ${LONG}`);
    if (el.hasAttribute("items") && !el.getAttribute("items").trim().startsWith("[")) el.setAttribute("items", el.getAttribute("items").split(";").map((r, i) => (i ? r : r.replace(/^([^|]*)/, `$1 ${LONG}`))).join(";"));
    for (const t of el.childNodes) if (t.nodeType === 3 && t.nodeValue.trim() && !["SCRIPT", "STYLE", "OPTION"].includes(el.tagName)) t.nodeValue += ` ${LONG}`;
  }
}
