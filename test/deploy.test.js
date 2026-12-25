import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pub = join(root, "public");

// The deployable static site must live entirely under public/. The Pages
// workflow uploads `public`, so anything referenced by index.html must be
// there — and the nested tanstack-app/ source tree must NOT be in public/.
test("deployable files all present in public/", () => {
  for (const f of ["index.html", "app.js", "styles.css", "404.html"]) {
    const p = join(pub, f);
    assert.ok(statSync(p).isFile(), `public/${f} must exist`);
  }
});

test("public/ contains only the static site (no source tree or VCS)", () => {
  const entries = readdirSync(pub, { withFileTypes: true });
  const names = new Set(entries.map((e) => e.name));
  for (const banned of [".git", ".github", "tanstack-app", "node_modules", "src"]) {
    assert.ok(!names.has(banned), `public/ must not contain ${banned}/`);
  }
});

// Every href="#anchor" in the page must resolve to a real id (in-page nav).
test("all in-page anchors resolve to a real id", () => {
  const html = readFileSync(join(pub, "index.html"), "utf8");
  const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const hrefs = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  assert.ok(hrefs.length > 0, "expected at least one in-page anchor");
  for (const h of hrefs) {
    assert.ok(ids.has(h), `href="#${h}" has no matching id`);
  }
});

// Local asset references (stylesheet, script) must point into public/.
test("index.html local assets resolve to files in public/", () => {
  const html = readFileSync(join(pub, "index.html"), "utf8");
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  const local = refs.filter(
    (r) =>
      !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(r) && // skip http/https/mailto/tel/data
      !r.startsWith("#") &&
      !r.startsWith("/")
  );
  assert.ok(local.length > 0, "expected at least one local asset reference");
  for (const r of local) {
    const clean = r.split("?")[0].split("#")[0];
    const p = join(pub, clean);
    assert.ok(statSync(p).isFile(), `local asset "${r}" missing from public/`);
  }
});

// app.js must be a module-free, browser-safe script with no syntax errors.
test("app.js parses without syntax errors", () => {
  const src = readFileSync(join(pub, "app.js"), "utf8");
  // Wrap in a function so top-level `document` references don't execute.
  new Function(src);
  assert.ok(src.length > 0, "app.js should not be empty");
});

// 404.html is the GitHub Pages fallback for unknown paths. It must be a valid
// standalone page that sends visitors back to the site.
test("404.html is a valid redirect-to-home fallback", () => {
  const html = readFileSync(join(pub, "404.html"), "utf8");
  assert.ok(/<!DOCTYPE html>/i.test(html), "404.html must declare a doctype");
  assert.ok(/<html/i.test(html), "404.html must have an html element");
  // Either a meta-refresh redirect, a JS redirect, or a visible link home.
  const redirectsHome =
    /http-equiv=["']refresh["'][^>]*url=\.?\/?["']?/i.test(html) ||
    /location\.(replace|href)\s*=\s*["']\.?\/?["']/i.test(html) ||
    /href=["']\.?\/?["']/i.test(html);
  assert.ok(redirectsHome, "404.html must redirect or link back to the site root");
});

// 404.html must be well-formed, point its canonical link at the real site root,
// and tell crawlers not to index the fallback page.
test("404.html is well-formed with canonical link and robots noindex in order", () => {
  const html = readFileSync(join(pub, "404.html"), "utf8");
  const canonical = '<link rel="canonical" href="https://billyx86.github.io/personal-portfolio/">';

  const doctypeMatch = html.match(/<!DOCTYPE html>/);
  assert.ok(doctypeMatch, "404.html must declare <!DOCTYPE html>");

  const htmlLangMatch = html.match(/<html\s+lang="en">/);
  assert.ok(htmlLangMatch, '404.html must have <html lang="en">');

  const headMatch = html.match(/<head>/);
  assert.ok(headMatch, "404.html must have a <head> element");

  assert.ok(
    /<meta\s+[^>]*name=["']viewport["'][^>]*content=["']width=device-width,\s*initial-scale=1["'][^>]*>/i.test(html),
    "404.html must declare a responsive viewport meta tag"
  );

  const titleMatch = html.match(/<title>[^<]+<\/title>/);
  assert.ok(titleMatch, "404.html must have a non-empty <title>");

  const canonicalIndex = html.indexOf(canonical);
  assert.notEqual(canonicalIndex, -1, `404.html must contain exact canonical link: ${canonical}`);

  const robotsMatch = html.match(
    /<meta\s+[^>]*name=["']robots["'][^>]*content="noindex"[^>]*>|<meta\s+[^>]*content="noindex"[^>]*name=["']robots["'][^>]*>/i
  );
  assert.ok(robotsMatch, '404.html must declare a robots meta tag with content="noindex"');

  const bodyAnchorMatch = html.match(/<body[^>]*>[\s\S]*?<a\s+[^>]*href=["']\.?\/["'][^>]*>[\s\S]*?<\/body>/i);
  assert.ok(bodyAnchorMatch, "404.html must have a <body> with an anchor back to the site root");

  const positions = [
    ["<!DOCTYPE html>", doctypeMatch.index],
    ['<html lang="en">', htmlLangMatch.index],
    ["<head>", headMatch.index],
    ["<title>", titleMatch.index],
    ["canonical link", canonicalIndex],
    ['robots content="noindex"', robotsMatch.index],
    ["<body> with root anchor", bodyAnchorMatch.index],
  ];
  for (let i = 1; i < positions.length; i++) {
    const [prevLabel, prevPos] = positions[i - 1];
    const [currLabel, currPos] = positions[i];
    assert.ok(
      prevPos < currPos,
      `404.html must place ${prevLabel} before ${currLabel}`
    );
  }
});

// Social preview metadata (Open Graph + Twitter) must be declared in <head>
// and og:image must resolve to an existing file in public/.
test("index.html declares Open Graph & Twitter tags and og:image exists in public/", () => {
  const html = readFileSync(join(pub, "index.html"), "utf8");
  const headMatch = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  assert.ok(headMatch, "index.html must have a <head> section");
  const head = headMatch[1];

  const getMetaContent = (attr, key) => {
    const pattern = new RegExp(
      `<meta\\s+[^>]*${attr}=["']${key}["'][^>]*content=["']([^"']+)["'][^>]*>|<meta\\s+[^>]*content=["']([^"']+)["'][^>]*${attr}=["']${key}["'][^>]*>`,
      "i"
    );
    const m = head.match(pattern);
    return m ? (m[1] ?? m[2]) : null;
  };

  for (const prop of ["og:title", "og:description", "og:type", "og:url", "og:image"]) {
    const val = getMetaContent("property", prop);
    assert.ok(val && val.trim().length > 0, `<head> must declare meta property="${prop}"`);
  }

  const twitterCard = getMetaContent("name", "twitter:card");
  assert.ok(twitterCard && twitterCard.trim().length > 0, '<head> must declare meta name="twitter:card"');

  const ogImage = getMetaContent("property", "og:image");
  const pagesBase = "https://billyx86.github.io/personal-portfolio/";
  assert.ok(/^https:\/\//i.test(ogImage), `og:image must be an absolute https:// URL, got "${ogImage}"`);
  assert.ok(
    ogImage.startsWith(pagesBase),
    `og:image must start with Pages base "${pagesBase}", got "${ogImage}"`
  );
  const relPath = ogImage.slice(pagesBase.length).split("?")[0].split("#")[0];
  assert.ok(relPath.length > 0, "og:image must point to a file path under public/");
  const assetPath = join(pub, relPath);
  assert.ok(statSync(assetPath).isFile(), `og:image asset "${relPath}" missing from public/`);
});
