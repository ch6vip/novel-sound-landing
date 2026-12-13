#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";

const input = process.argv[2];
if (!input) throw new Error("Usage: npm run site -- https://your-domain.example/path/");
const site = new URL(input);
if (site.protocol !== "https:" || site.href !== site.origin + site.pathname) {
  throw new Error("Provide the public HTTPS site URL without credentials, query or fragment.");
}
if (!site.pathname.endsWith("/")) site.pathname += "/";

const block = /<!-- site-meta:start -->[\s\S]*?<!-- site-meta:end -->/;
const escape = (value) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
const image = escape(new URL("assets/img/og.jpg", site).href);

const pages = ["index.html", "features.html", "download.html", "faq.html", "community.html"];

for (const name of pages) {
  const pageUrl = new URL(`../${name}`, import.meta.url);
  let html = await readFile(pageUrl, "utf8");
  if (!block.test(html)) throw new Error(`Site metadata block is missing from ${name}.`);

  const canonicalUrl = name === "index.html" ? site.href : new URL(name, site).href;
  const canonical = escape(canonicalUrl);

  html = html.replace(block, [
    "<!-- site-meta:start -->",
    `<link rel="canonical" href="${canonical}">`,
    `<meta property="og:url" content="${canonical}">`,
    `<meta property="og:image" content="${image}">`,
    `<meta name="twitter:image" content="${image}">`,
    "<!-- site-meta:end -->",
  ].join("\n"));

  await writeFile(pageUrl, html);
}

console.log(`Configured canonical URLs and share images across ${pages.length} pages: ${site.href}`);
