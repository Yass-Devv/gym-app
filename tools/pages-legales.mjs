// Après « npm run build » : pages publiques demandées par l'App Store et Google Play (confidentialité, suppression de
// compte, aide…), lisibles sans ouvrir l'appli. Mêmes textes que dans l'appli : src/data/legal.json.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const root = new URL("../", import.meta.url);
const envFile = new URL(".env.production", root);
if (existsSync(envFile)) process.loadEnvFile(envFile);
const contact = process.env.REACT_APP_CONTACT_EMAIL || "";
const out = new URL(`${(process.env.BUILD_PATH || "build").replace(/\/+$/, "")}/`, root);

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const link = (url, label) => `<a href="${esc(url)}">${esc(label)}</a>`;
const docs = JSON.parse(readFileSync(new URL("src/data/legal.json", root), "utf8"));

for (const d of Object.values(docs)) {
  const body = d.parts.filter((p) => contact || !p.needsContact).map((p) => {
    const text = esc(p.text).replace("{contact}", link(`mailto:${contact}`, contact));
    return `<h2>${esc(p.title)}</h2>\n<p>${text}</p>` + (p.links || []).map(([l, u]) => `\n<p>${link(u, l)}</p>`).join("");
  }).join("\n");
  const nav = Object.values(docs).filter((o) => o !== d).map((o) => link(`/${o.page}`, o.title)).join(" · ");
  writeFileSync(new URL(d.page, out), `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0b0b0b">
<title>${esc(d.title)} · YASS-GYM</title>
<link rel="icon" type="image/png" href="/favicon.png">
<style>
body{margin:0;background:#0b0b0b;color:#ece8df;font:16px/1.6 system-ui,sans-serif}
main{max-width:680px;margin:0 auto;padding:32px 20px 64px}
h1{font-size:34px;line-height:1.1;margin:24px 0}
h2{font-size:15px;color:#ff6a00;margin:28px 0 4px}
p{margin:4px 0}a{color:inherit}nav{margin-top:40px;border-top:1px solid #333;padding-top:16px;font-size:14px}
</style>
</head>
<body>
<main>
<a href="/">YASS-GYM</a>
<h1>${esc(d.title)}</h1>
${body}
<nav>${nav}</nav>
</main>
</body>
</html>
`);
}
console.log(`Pages publiques : ${Object.values(docs).map((d) => d.page).join(", ")}`);
