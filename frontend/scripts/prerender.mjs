import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const SITE = "https://www.bixndt.com";
const template = readFileSync("dist/index.html", "utf8");
const pages = JSON.parse(readFileSync("src/components/seoPages.json", "utf8"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// Optional: SEO_API_URL=https://your-api/api adds every service, equipment, project and course.
const api = process.env.SEO_API_URL;
const SECTIONS = { services: "ManageServices", equipment: "ManageEquipment", "completed-projects": "ManageProjects", training: "ManageTraining" };
if (api) {
  for (const [route, file] of Object.entries(SECTIONS)) {
    try {
      const endpoint = readFileSync(`src/admin/${file}.jsx`, "utf8").match(/endpoint: "([^"]+)"/)[1];
      const { data } = await (await fetch(`${api}${endpoint}?limit=100`)).json();
      for (const item of data) {
        const text = item.shortDescription || item.courseDescription || item.description || pages[`/${route}`][1];
        pages[`/${route}/${item.slug}`] = [item.title || item.name, text.replace(/\*\*|~~|^(## |- |\d+\. )/gm, "").replace(/\s+/g, " ").slice(0, 160)];
      }
    } catch (error) {
      console.warn(`SEO: skipped ${route}: ${error.message}`);
    }
  }
}

for (const [path, [title, description]] of Object.entries(pages)) {
  const url = SITE + path;
  const full = esc(`${title} | BIX`);
  const crumbs = [["Home", SITE + "/"], ...(path === "/" ? [] : [[title, url]])].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item }));
  const ld = JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: crumbs }).replace(/</g, "\\u003c");
  let html = template.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${full}</title>`);
  const set = (attr, value) => {
    html = html.replace(new RegExp(`(${attr}"\\s+(?:content|href)=")[^"]*`), (_, start) => start + esc(value));
  };
  set('name="description', description);
  set('rel="canonical', url);
  set('property="og:url', url);
  set('property="og:title', `${title} | BIX`);
  set('property="og:description', description);
  set('name="twitter:title', `${title} | BIX`);
  set('name="twitter:description', description);
  html = html.replace("</head>", () => `<script type="application/ld+json">${ld}</script>\n</head>`);
  const dir = `dist${path === "/" ? "" : path}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, html);
}
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(pages).map((p) => `<url><loc>${SITE}${p}</loc></url>`).join("\n")}\n</urlset>\n`);
console.log(`SEO: wrote ${Object.keys(pages).length} pages`);
