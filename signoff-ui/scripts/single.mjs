// Turns dist-single/ into one file, dist-single/countersign.html, that opens from a folder: no server, no network.
// Script, styles (with the fonts as data inside them) and the icon all go into the HTML.

import { readFileSync, writeFileSync, rmSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "dist-single");
let html = readFileSync(join(dir, "index.html"), "utf8");
const local = (ref) => join(dir, ref.replace(/^\.?\//, ""));

// Stylesheets become <style>.
html = html.replace(/<link\b[^>]*rel="stylesheet"[^>]*>/g, (tag) => {
  const href = /href="([^"]+)"/.exec(tag)?.[1];
  if (!href) return tag;
  return `<style>${readFileSync(local(href), "utf8")}</style>`;
});

// The module script becomes an inline module script. "</script" inside it would end the tag early.
html = html.replace(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g, (_tag, src) => {
  const code = readFileSync(local(src), "utf8").replaceAll("</script", "<\\/script");
  return `<script type="module">${code}</script>`;
});

// The icon becomes a data URI.
html = html.replace(/(<link\b[^>]*rel="icon"[^>]*href=")([^"]+)(")/, (_all, before, href, after) => {
  const svg = readFileSync(local(href), "utf8");
  return `${before}data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}${after}`;
});

const left = [...html.matchAll(/(?:src|href)="(\.?\/[^"#]+)"/g)].map((m) => m[1]);
if (left.length > 0) {
  console.error("Still points at a file:", left.join(", "));
  process.exit(1);
}

const out = join(dir, "countersign.html");
writeFileSync(out, html);
for (const name of readdirSync(dir)) if (name !== "countersign.html") rmSync(join(dir, name), { recursive: true, force: true });
console.log(`${out}: ${(statSync(out).size / 1024).toFixed(0)} kB`);
