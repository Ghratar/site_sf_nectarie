/**
 * Assembles the folder that Cloudflare Pages publishes: ./dist
 *
 * Usage:
 *   node tools/dist.mjs          (also runs at the end of `npm run build`)
 *
 * Cloudflare Pages runs this same command on every push and publishes
 * ./dist, so only the site's own files are public. Sources and tooling
 * (package.json, tools/, style.css, script.js, the original photos at
 * the project root) stay in the repository.
 *
 * What gets copied:
 *   - every *.html at the project root
 *   - the files in ROOT_FILES
 *   - the folders in DIRS, whole
 *
 * A new image, font or document placed in one of those folders is
 * published automatically. A new file at the project root has to be
 * added to ROOT_FILES. The script then checks that everything the pages
 * point to exists in ./dist and stops with an error if something is
 * missing, so a broken link fails the build instead of going live.
 *
 * No dependencies: Node built-ins only.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "dist");
const SITE = "https://atiaria.org/";

const ROOT_FILES = [
  "_headers",
  "robots.txt",
  "sitemap.xml",
  "site.webmanifest",
  "script.min.js",
  "favicon.ico",
  "favicon-32.png",
  "favicon-192.png",
  "favicon-512.png",
  "apple-touch-icon.png",
  "dove.png",       // <img> fallback for the hero logo
  "logo.png",       // not used by the pages; kept for links from outside the site
  "og-image.jpg"    // same: older share previews may still point here
];
const OPTIONAL_ROOT_FILES = ["_redirects"];
const DIRS = ["images", "fonts", "documente"];

function fail(lines) {
  console.error("\nBuild stopped:\n  " + [].concat(lines).join("\n  ") + "\n");
  process.exit(1);
}

/* ---------- copy ---------- */

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const htmlFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html"));
const missingSources = [];

for (const f of [...htmlFiles, ...ROOT_FILES]) {
  const src = path.join(ROOT, f);
  if (!fs.existsSync(src)) { missingSources.push(f); continue; }
  fs.copyFileSync(src, path.join(OUT, f));
}
for (const f of OPTIONAL_ROOT_FILES) {
  const src = path.join(ROOT, f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT, f));
}
for (const d of DIRS) {
  const src = path.join(ROOT, d);
  if (!fs.existsSync(src)) { missingSources.push(d + "/"); continue; }
  fs.cpSync(src, path.join(OUT, d), { recursive: true });
}
if (missingSources.length) {
  fail(missingSources.map((f) => `${f} is listed in tools/dist.mjs but does not exist.`));
}

/* ---------- inventory (exact names, so letter case counts as on the server) ---------- */

const published = new Set();
let totalBytes = 0;
(function walk(dir, prefix) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix + e.name;
    if (e.isDirectory()) walk(path.join(dir, e.name), rel + "/");
    else { published.add(rel); totalBytes += fs.statSync(path.join(dir, e.name)).size; }
  }
})(OUT, "");

/* ---------- check that every local reference is published ---------- */

const problems = [];

function check(ref, from) {
  let r = ref.trim();
  if (r.startsWith(SITE)) r = r.slice(SITE.length);
  else if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(r)) return;   // other sites, mailto:, tel:, data:, #anchor
  r = r.split("#")[0].split("?")[0].replace(/^\//, "");
  try { r = decodeURIComponent(r); } catch { /* keep as written */ }
  if (!r || r.endsWith("/")) r += "index.html";
  if (published.has(r)) return;
  if (!path.extname(r) && published.has(r + ".html")) return;  // /evenimente -> evenimente.html
  problems.push(`${from} points to "${ref}", which is not in the published folder.`);
}

for (const page of htmlFiles) {
  const html = fs.readFileSync(path.join(OUT, page), "utf8");
  for (const m of html.matchAll(/\s(?:href|src|poster)="([^"]*)"/g)) check(m[1], page);
  for (const m of html.matchAll(/\ssrcset="([^"]*)"/g)) {
    for (const part of m[1].split(",")) {
      const url = part.trim().split(/\s+/)[0];
      if (url) check(url, page);
    }
  }
  for (const m of html.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) check(m[1], page);
  // Absolute links to this site in meta tags and structured data (share image, logo).
  for (const m of html.matchAll(/"(https:\/\/atiaria\.org\/[^"]*)"/g)) check(m[1], page);
}

const js = fs.readFileSync(path.join(OUT, "script.min.js"), "utf8");
for (const m of js.matchAll(/["'`]([\w./-]+\.(?:png|jpe?g|webp|svg|ico|pdf|html))["'`]/g)) {
  check(m[1], "script.min.js");
}

try {
  const manifest = JSON.parse(fs.readFileSync(path.join(OUT, "site.webmanifest"), "utf8"));
  for (const icon of manifest.icons || []) check(icon.src, "site.webmanifest");
} catch (e) {
  problems.push("site.webmanifest could not be read: " + e.message);
}

for (const m of fs.readFileSync(path.join(OUT, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)) {
  check(m[1], "sitemap.xml");
}

if (problems.length) {
  fail([...new Set(problems)].concat(
    "",
    "Put the file in images/, fonts/ or documente/, or add it to ROOT_FILES in tools/dist.mjs."
  ));
}

console.log(
  `dist/ ready: ${published.size} files, ${(totalBytes / 1024 / 1024).toFixed(2)} MB, all local links resolve.`
);
