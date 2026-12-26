#!/usr/bin/env node
/**
 * Zero-dependency 3-page contract and static integrity checker for fq-landing.
 * Verifies all 3 HTML pages (index, download, sponsor), shared navigation,
 * release sync markers, product content, site-meta blocks,
 * local asset references, duplicate IDs, CSS assets, and JS syntax.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { renderReleasePage } from "./release_pages.mjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const errors = [];

function assert(condition, message) {
  if (!condition) errors.push(message);
}

async function collectFiles(dir, extensions) {
  const entries = await readdir(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await collectFiles(full, extensions)));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

const PAGES = ["index.html", "download.html", "sponsor.html"];
const pageContents = new Map();

function checkLocalRef(ref, sourceLabel) {
  if (!ref || /^(?:https?:|mailto:|tel:|data:|#)/.test(ref)) return;
  const clean = ref.split(/[?#]/)[0];
  if (!clean) return;
  const full = resolve(root, clean);
  assert(existsSync(full), `Missing asset/page referenced in ${sourceLabel}: ${clean}`);
}

let totalIds = 0;

for (const pageName of PAGES) {
  const fullPath = join(root, pageName);
  assert(existsSync(fullPath), `Missing page: ${pageName}`);
  if (!existsSync(fullPath)) continue;

  const html = await readFile(fullPath, "utf8");
  pageContents.set(pageName, html);

  /* site-meta block in every page */
  assert(/<!-- site-meta:start -->[\s\S]*?<!-- site-meta:end -->/.test(html), `site-meta block missing in ${pageName}`);

  /* Shared 3-page navigation contract */
  const navMatch = html.match(/<nav class="(?:main-nav|site-nav)"[^>]*>([\s\S]*?)<\/nav>/);
  assert(Boolean(navMatch), `Primary nav missing in ${pageName}`);
  if (navMatch) {
    const navHrefs = [...navMatch[1].matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    assert(navHrefs.includes("download.html"), `Primary nav missing download.html in ${pageName}`);
    assert(navHrefs.includes("sponsor.html"), `Primary nav missing sponsor.html in ${pageName}`);
    const hasHome = navHrefs.some((h) => h === "index.html" || h === "./" || h.startsWith("index.html#") || h.startsWith("#"));
    assert(hasHome, `Primary nav missing home link in ${pageName}`);
  }

  /* Per-page duplicate ID check */
  const seenIds = new Set();
  for (const match of html.matchAll(/\bid="([^"]+)"/g)) {
    const id = match[1];
    assert(!seenIds.has(id), `Duplicate HTML id in ${pageName}: #${id}`);
    seenIds.add(id);
  }
  totalIds += seenIds.size;

  /* Local links, images, scripts, stylesheets, lightbox targets */
  for (const match of html.matchAll(/\b(?:src|href|data-lightbox-src)="([^"]+)"/g)) {
    checkLocalRef(match[1], pageName);
  }
  for (const match of html.matchAll(/\bsrcset="([^"]+)"/g)) {
    for (const part of match[1].split(",")) {
      const url = part.trim().split(/\s+/)[0];
      checkLocalRef(url, `${pageName} srcset`);
    }
  }
}

/* 1. sync_release.mjs contract checks across release pages */
const releasePages = ["index.html", "download.html"];
const combinedReleaseHtml = releasePages.map((p) => pageContents.get(p) || "").join("\n");

const requiredMarkers = [
  "data-version",
  'id="app-schema"',
  "data-windows-file",
  "data-release",
  "data-release-date",
  'data-download="android"',
  'data-download="android32"',
  'data-download="windows"',
  'data-size="android"',
  'data-size="android32"',
  'data-size="windows"',
];
for (const marker of requiredMarkers) {
  assert(combinedReleaseHtml.includes(marker), `Release pages missing required marker: ${marker}`);
}

const regexContracts = [
  { name: "data-version element", re: /<(?:span|code|strong)\b[^>]*\bdata-version[^>]*>[^<]*<\/[^>]+>/g, min: 3 },
  { name: "data-download android", re: /<a\b[^>]*\bdata-download="android"[^>]*\bhref="[^"]+"/g, min: 2 },
  { name: "data-download android32", re: /<a\b[^>]*\bdata-download="android32"[^>]*\bhref="[^"]+"/g, min: 1 },
  { name: "data-download windows", re: /<a\b[^>]*\bdata-download="windows"[^>]*\bhref="[^"]+"/g, min: 1 },
  { name: "data-release link", re: /<a\b[^>]*\bdata-release\b[^>]*\bhref="[^"]+"/g, min: 1 },
  { name: "data-windows-file", re: /<code\b[^>]*\bdata-windows-file[^>]*>[^<]*<\/code>/g, min: 1 },
  { name: "data-size android", re: /<(?:span|li)\b[^>]*\bdata-size="android"[^>]*>[^<]*<\/[^>]+>/g, min: 1 },
  { name: "data-size android32", re: /<(?:span|li)\b[^>]*\bdata-size="android32"[^>]*>[^<]*<\/[^>]+>/g, min: 1 },
  { name: "data-size windows", re: /<(?:span|li)\b[^>]*\bdata-size="windows"[^>]*>[^<]*<\/[^>]+>/g, min: 1 },
  { name: "data-release-date time", re: /<time\b[^>]*\bdata-release-date\b[^>]*\bdatetime="[^"]+"[^>]*>[^<]*<\/time>/g, min: 1 },
];
for (const { name, re, min } of regexContracts) {
  const matches = combinedReleaseHtml.match(re) || [];
  assert(matches.length >= min, `sync_release regex contract failed for ${name}: got ${matches.length}, expected >= ${min}`);
}

/* 2. JSON-LD schema check in index.html */
const indexHtml = pageContents.get("index.html") || "";
const schemaMatch = indexHtml.match(/<script\b[^>]*\bid="app-schema"[^>]*>([\s\S]*?)<\/script>/);
assert(Boolean(schemaMatch), "JSON-LD #app-schema block missing in index.html");
if (schemaMatch) {
  try {
    const schema = JSON.parse(schemaMatch[1]);
    assert(/^\d+\.\d+\.\d+$/.test(schema.softwareVersion || ""), `Invalid softwareVersion in JSON-LD: ${schema.softwareVersion}`);
    assert(typeof schema.downloadUrl === "string" && schema.downloadUrl.startsWith("https://"), "Invalid downloadUrl in JSON-LD");
  } catch (err) {
    errors.push(`Invalid JSON in #app-schema: ${err.message}`);
  }
}

/* 3. Sponsor page contract: Afdian link and WeChat/Alipay QR present */
const sponsorHtml = pageContents.get("sponsor.html") || "";
assert(sponsorHtml.includes('href="https://afdian.com/a/ch6vip"'), "sponsor.html missing Afdian link https://afdian.com/a/ch6vip");
assert(sponsorHtml.includes('id="qr"') && sponsorHtml.includes('src="assets/img/support.webp"'), "sponsor.html missing QR section #qr or assets/img/support.webp");

/* 4. releases.json manifest integrity */
const manifestPath = join(root, "assets", "data", "releases.json");
assert(existsSync(manifestPath), "Missing release manifest: assets/data/releases.json");
if (existsSync(manifestPath)) {
  try {
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    assert(Array.isArray(manifest.releases) && manifest.releases.length >= 1, "releases.json must list a stable release");
    assert(typeof manifest.latestTag === "string" && /^v\d+\.\d+\.\d+$/.test(manifest.latestTag), `Invalid latestTag in releases.json: ${manifest.latestTag}`);
    for (const name of releasePages) {
      const html = pageContents.get(name);
      assert(html === renderReleasePage(html, manifest), name + " contains stale release data. Run npm run release.");
    }
    for (const rel of manifest.releases) {
      assert(typeof rel.tag === "string" && rel.tag.length > 0, "Release entry missing tag");
      assert(Array.isArray(rel.packages) && rel.packages.length > 0, `Release ${rel.tag} has no packages`);
      for (const pkg of rel.packages || []) {
        assert(typeof pkg.url === "string" && pkg.url.startsWith("https://"), `Invalid package URL in ${rel.tag}: ${pkg.file}`);
      }
    }
  } catch (err) {
    errors.push(`Invalid assets/data/releases.json: ${err.message}`);
  }
}

/* 5. Reader/hero content sample in index.html */
const demoMatch = indexHtml.match(/<p class="demo-text"[^>]*>(.*?)<\/p>/s) || indexHtml.match(/<figure class="reader-demo"[^>]*>/);
assert(Boolean(demoMatch), "index.html missing reader/hero showcase section");

/* 6. Three-page product content contract */
for (const term of ["legado", "Flutter", "Rust"]) {
  assert(indexHtml.includes(term), `index.html missing required product term: ${term}`);
}
for (const term of ["非官方第三方客户端", "番茄", "用户本人账号"]) {
  assert(indexHtml.includes(term), `index.html missing required disclaimer term: ${term}`);
}
assert((indexHtml.match(/<article class="cell">/g) || []).length >= 5, "index.html must list all five channels as cells");

const downloadHtml = pageContents.get("download.html") || "";
for (const platform of ["android", "windows", "macos", "linux", "ios"]) {
  assert(downloadHtml.includes(`data-platform="${platform}"`), `download.html missing platform tab: ${platform}`);
}
for (const id of ["android", "android32", "windows", "windows-portable", "macos-arm64", "macos-x64", "ios", "linux", "linux-arch"]) {
  assert(downloadHtml.includes(`data-asset="${id}"`), `download.html missing package row: ${id}`);
}
assert(!/<a\b[^>]*\bdata-asset="ios"[^>]*\bdata-download=/.test(downloadHtml), "iOS package row must not use data-download (sync_release contract)");

/* 6. CSS local asset references */
const cssFiles = await collectFiles(join(root, "assets", "css"), [".css"]);
assert(cssFiles.length > 0, "No CSS files found under assets/css");
for (const cssFile of cssFiles) {
  const css = await readFile(cssFile, "utf8");
  for (const match of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    const ref = match[1];
    if (/^(?:https?:|data:)/.test(ref)) continue;
    const full = resolve(dirname(cssFile), ref.split(/[?#]/)[0]);
    assert(existsSync(full), `Missing CSS asset in ${cssFile}: ${ref}`);
  }
}

/* 7. JS/MJS syntax checks */
const jsFiles = [
  ...(await collectFiles(join(root, "assets", "js"), [".js", ".mjs"])),
  ...(await collectFiles(join(root, "scripts"), [".js", ".mjs"])),
];
for (const jsFile of jsFiles) {
  try {
    execFileSync(process.execPath, ["--check", jsFile], { stdio: "pipe" });
  } catch (err) {
    errors.push(`Syntax error in ${jsFile}: ${err.stderr?.toString() || err.message}`);
  }
}

if (errors.length) {
  console.error("Contract verification FAILED:");
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log(`Contract verification passed (${PAGES.length} pages, ${cssFiles.length} CSS modules, ${jsFiles.length} JS/MJS files, ${totalIds} unique IDs).`);
