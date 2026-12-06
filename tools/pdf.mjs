/**
 * Prints the plant table page to the PDF that the site offers for
 * download: plante-si-tratament.html -> documente/tabel-plante-citostatice.pdf
 *
 * Usage:
 *   npm run build && npm run pdf
 *
 * Run it whenever the table changes, then commit the PDF. It is not part
 * of `npm run build`, so the published file only changes when someone
 * regenerates it on purpose.
 *
 * The page's own print rules decide the layout (one A4 landscape sheet).
 * Chrome writes a tagged PDF and takes the language and the title from
 * the page, so the file reads correctly with a screen reader: Romanian
 * voice, a real document title, column and row headers on the table.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "plante-si-tratament.html");
const OUT = path.join(ROOT, "documente", "tabel-plante-citostatice.pdf");

const browser = await puppeteer.launch();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(SRC).href, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({
    path: OUT,
    format: "A4",
    landscape: true,
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true
  });
} finally {
  await browser.close();
}

console.log(`${path.relative(ROOT, OUT)}  ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
