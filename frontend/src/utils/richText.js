const esc = (s) => s.replace(/&lt;/g, "<").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/~~(.+?)~~/g, "<em>$1</em>");

// All user text is escaped first, so only the tags added here can appear.
export function toHtml(text = "") {
  let html = "", list = "";
  for (const line of text.split("\n")) {
    const type = line.startsWith("- ") ? "ul" : /^\d+\. /.test(line) ? "ol" : "";
    if (list !== type) html += (list ? `</${list}>` : "") + (type ? `<${type}>` : "");
    list = type;
    if (type) html += `<li>${inline(line.replace(/^(- |\d+\. )/, ""))}</li>`;
    else if (line.startsWith("## ")) html += `<h3>${inline(line.slice(3))}</h3>`;
    else if (line.trim()) html += `<p>${inline(line)}</p>`;
  }
  return html + (list ? `</${list}>` : "");
}
export const plainText = (t = "") => t.replace(/\*\*|~~|^(## |- |\d+\. )/gm, "");

export function fromDom(root) {
  const walk = (node, i = 0) => {
    if (node.nodeType === 3) return node.textContent.replace(/\u00a0/g, " ");
    const tag = node.nodeName;
    const inner = [...node.childNodes].map(walk).join("");
    const wrap = (m) => (inner.trim() ? m + inner + m : inner);
    if (tag === "B" || tag === "STRONG") return wrap("**");
    if (tag === "I" || tag === "EM") return wrap("~~");
    if (tag === "BR") return "\n";
    if (tag === "LI") return `\n${node.parentNode.nodeName === "OL" ? `${i + 1}.` : "-"} ${inner.trim()}`;
    if (/^H\d$/.test(tag)) return `\n## ${inner}\n`;
    if (["P", "DIV", "UL", "OL"].includes(tag)) return `\n${inner}\n`;
    return inner;
  };
  return [...root.childNodes].map(walk).join("").replace(/\n{2,}/g, "\n").trim();
}
