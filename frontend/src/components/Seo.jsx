import { useEffect } from "react";
import PAGES from "./seoPages.json";
const SITE = "https://www.bixndt.com";
export { PAGES };
const tag = (selector, create, attrs) => {
  let el = document.head.querySelector(selector);
  if (!el) el = document.head.appendChild(document.createElement(create));
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
};
export function useSeo(title, description, noindex) {
  useEffect(() => {
    if (!title) return;
    const full = `${title} | BIX`;
    const desc = String(description || PAGES["/"][1]).replace(/\*\*|^(## |- )/gm, "").replace(/\s+/g, " ").slice(0, 160);
    const url = SITE + window.location.pathname;
    document.title = full;
    const meta = (key, name, content) => tag(`meta[${key}="${name}"]`, "meta", { [key]: name, content });
    meta("name", "description", desc);
    meta("name", "robots", noindex ? "noindex" : "index, follow, max-image-preview:large");
    meta("property", "og:title", full);
    meta("property", "og:description", desc);
    meta("property", "og:url", url);
    meta("name", "twitter:title", full);
    meta("name", "twitter:description", desc);
    tag('link[rel="canonical"]', "link", { rel: "canonical", href: url });
  }, [title, description, noindex]);
}
