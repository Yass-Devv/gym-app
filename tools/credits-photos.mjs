// Génère src/data/credits.json : auteur et licence de chaque photo de Wikimedia Commons utilisée dans l'appli.
// À relancer après un changement de photos (src/data/foodImages.js, src/data/exercisePics.js) : node tools/credits-photos.mjs
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const files = new Set(["Würfelzucker -- 2018 -- 3564.jpg"]); // public/images/da/defi-sucre.jpg
for (const f of ["foodImages", "exercisePics"]) {
  for (const m of readFileSync(new URL(`src/data/${f}.js`, root), "utf8").matchAll(/"commons\/thumb\/\w+\/\w+\/([^/"]+)\//g)) {
    files.add(decodeURIComponent(m[1]).replace(/_/g, " "));
  }
}

const text = (html = "") => html.replace(/<(style|script)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " ")
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;|&#160;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/\s+/g, " ").trim();

const list = [...files];
const out = [];
for (let i = 0; i < list.length; i += 40) {
  const params = new URLSearchParams({
    action: "query", format: "json", formatversion: "2", prop: "imageinfo", iiprop: "extmetadata|url", redirects: "1",
    iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl|Credit",
    titles: list.slice(i, i + 40).map((t) => "File:" + t).join("|"),
  });
  const res = await fetch("https://commons.wikimedia.org/w/api.php", {
    method: "POST", body: params, headers: { "User-Agent": "credits-photos/1.0 (script)" },
  });
  if (!res.ok) throw new Error(`Commons a répondu ${res.status}`);
  for (const p of (await res.json()).query.pages) {
    const info = p.imageinfo?.[0];
    if (!info) { console.warn("Introuvable :", p.title); continue; }
    const m = info.extmetadata;
    out.push({
      title: p.title.replace(/^File:/, "").replace(/\.\w+$/, ""),
      author: text(m.Artist?.value).slice(0, 120) || text(m.Credit?.value).slice(0, 120) || "Auteur inconnu",
      license: m.LicenseShortName?.value || "", licenseUrl: m.LicenseUrl?.value || "", page: info.descriptionurl,
    });
  }
}
out.sort((a, b) => a.title.localeCompare(b.title, "fr"));
writeFileSync(new URL("src/data/credits.json", root), "[\n" + out.map((c) => JSON.stringify(c)).join(",\n") + "\n]\n");
const count = {};
for (const c of out) count[c.license] = (count[c.license] || 0) + 1;
console.log(out.length, "photos sur", list.length, count);
