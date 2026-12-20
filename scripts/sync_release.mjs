#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";

const repo = "ch6vip/novel-sound";
const headers = { Accept: "application/vnd.github+json", "User-Agent": "fq-landing" };
if (process.env.GITHUB_TOKEN) {
  headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
}

const response = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=15`, {
  headers,
  signal: AbortSignal.timeout(20000),
});
if (!response.ok) throw new Error(`GitHub releases request failed: ${response.status}`);

const allReleases = await response.json();
if (!Array.isArray(allReleases) || !allReleases.length) {
  throw new Error("GitHub releases list is empty.");
}

function formatDateCN(iso) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function formatSizeMB(bytes) {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function classifyAsset(asset) {
  const name = asset.name;
  if (!Number.isSafeInteger(asset.size) || asset.size <= 0) return null;
  if (/\.sha256$|^SHA256SUMS$|^VALIDATION\.md$|verification-report\.json$/i.test(name)) return null;

  const base = {
    file: name,
    size: formatSizeMB(asset.size),
    url: asset.browser_download_url,
  };

  if (/arm64-v8a.*\.apk$/i.test(name)) {
    return { ...base, id: "android", group: "android", title: "什锦铺 Android", compat: "Android 7.0+ · ARM64", note: "主流手机、平板与墨水屏默认选此包，更新可直接覆盖安装", primary: true };
  }
  if (/armeabi-v7a.*\.apk$/i.test(name)) {
    return { ...base, id: "android32", group: "android", title: "什锦铺 Android 32 位", compat: "老旧 32 位设备备用 · armeabi-v7a", note: "", primary: false };
  }
  if (/\.apk$/i.test(name)) {
    return { ...base, id: "android", group: "android", title: "什锦铺 Android 通用包", compat: "Android 7.0+ · APK", note: "", primary: true };
  }
  if (/windows.*\.zip$/i.test(name)) {
    return { ...base, id: "windows", group: "windows", title: "什锦铺 for Windows", compat: "Windows 10 / 11 (x64) · 免安装 ZIP", note: "右键全部解压到独立文件夹，双击 fqapp.exe 启动", docUrl: "https://github.com/ch6vip/novel-sound/blob/master/WINDOWS.md", primary: true };
  }
  if (/macos-arm64/i.test(name)) {
    return { ...base, id: "macos-arm64", group: "macos", title: "什锦铺 for macOS (Apple Silicon)", compat: "macOS · M 系列芯片", note: "实验性桌面构建，如遇未签名提示请在系统设置中允许运行", primary: true };
  }
  if (/macos-x64/i.test(name)) {
    return { ...base, id: "macos-x64", group: "macos", title: "什锦铺 for macOS (Intel)", compat: "macOS · Intel x64", note: "", primary: false };
  }
  if (/linux-arch/i.test(name)) {
    return { ...base, id: "linux-arch", group: "linux", title: "什锦铺 for Arch Linux", compat: "Arch Linux · x86_64 pkg.tar.zst", note: "", primary: false };
  }
  if (/linux/i.test(name)) {
    return { ...base, id: "linux", group: "linux", title: "什锦铺 for Linux", compat: "Linux · x86_64 tar.zst", note: "", primary: false };
  }
  if (/\.ipa$/i.test(name)) {
    return { ...base, id: "ios", group: "ios", title: "什锦铺 iOS (未签名)", compat: "iOS · 未签名 IPA（需自签安装）", note: "", primary: false };
  }
  return null;
}

const latestStable = allReleases.find((r) => !r.draft && !r.prerelease && /^v\d+\.\d+\.\d+$/.test(r.tag_name));
if (!latestStable) {
  throw new Error("Could not find a valid stable release matching vX.Y.Z.");
}

const files = {
  android: "app-arm64-v8a-release.apk",
  android32: "app-armeabi-v7a-release.apk",
  windows: `fqapp-windows-${latestStable.tag_name}.zip`,
};
const downloads = {};
const sizes = {};
for (const [platform, name] of Object.entries(files)) {
  const asset = latestStable.assets.find((item) => item.name === name);
  if (!asset) throw new Error(`Release ${latestStable.tag_name} is missing ${name}`);
  if (!Number.isSafeInteger(asset.size) || asset.size <= 0) {
    throw new Error(`Release asset has an invalid size: ${name}`);
  }
  downloads[platform] = asset.browser_download_url;
  sizes[platform] = formatSizeMB(asset.size);
}

const published = new Date(latestStable.published_at);
if (!latestStable.published_at || Number.isNaN(published.getTime())) {
  throw new Error("Release publication date is missing or invalid.");
}
const releaseDate = formatDateCN(latestStable.published_at);

/* Build structured releases manifest (latest stable first, optional preview, then recent stable versions) */
const manifestEntries = [];
const seenTags = new Set();

function addManifestEntry(rel, { isLatest = false } = {}) {
  if (!rel || rel.draft || seenTags.has(rel.tag_name)) return;
  const packages = (rel.assets || []).map(classifyAsset).filter(Boolean);
  if (!packages.length) return;
  seenTags.add(rel.tag_name);
  const shaAsset = (rel.assets || []).find((a) => /^SHA256SUMS$/i.test(a.name));
  manifestEntries.push({
    tag: rel.tag_name,
    name: (rel.name || rel.tag_name).replace(/^fqapp\b/i, "什锦铺"),
    latest: isLatest,
    prerelease: Boolean(rel.prerelease),
    date: formatDateCN(rel.published_at),
    publishedAt: rel.published_at,
    url: rel.html_url,
    sha256Url: shaAsset ? shaAsset.browser_download_url : null,
    packages,
  });
}

addManifestEntry(latestStable, { isLatest: true });
const previewRelease = allReleases.find((r) => !r.draft && r.prerelease && r.tag_name === "preview");
if (previewRelease) addManifestEntry(previewRelease);
for (const rel of allReleases) {
  if (manifestEntries.length >= 10) break;
  if (!rel.draft && !rel.prerelease && /^v\d+\.\d+\.\d+$/.test(rel.tag_name)) {
    addManifestEntry(rel);
  }
}

const dataDir = new URL("../assets/data/", import.meta.url);
await mkdir(dataDir, { recursive: true });
const manifestPath = new URL("../assets/data/releases.json", import.meta.url);
await writeFile(
  manifestPath,
  `${JSON.stringify({ repo, latestTag: latestStable.tag_name, releases: manifestEntries }, null, 2)}\n`
);

/* Update static HTML fallback pages */
function escapeAttribute(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
}

const targetFiles = ["index.html", "download.html"];
const loaded = await Promise.all(
  targetFiles.map(async (name) => {
    const url = new URL(`../${name}`, import.meta.url);
    return { name, url, html: await readFile(url, "utf8") };
  })
);

const combined = loaded.map((item) => item.html).join("\n");
const requiredMarkers = [
  "data-version",
  'id="app-schema"',
  "data-windows-file",
  "data-release",
  "data-release-date",
  ...Object.keys(downloads).map((platform) => `data-download="${platform}"`),
  ...Object.keys(sizes).map((platform) => `data-size="${platform}"`),
];
for (const marker of requiredMarkers) {
  if (!combined.includes(marker)) throw new Error(`Site HTML is missing release field: ${marker}`);
}

function updateHtml(html) {
  let next = html;
  next = next.replace(/(<(?:span|code|strong)\b[^>]*\bdata-version[^>]*>)[^<]*(<\/[^>]+>)/g,
    (_, open, close) => `${open}${latestStable.tag_name}${close}`);
  next = next.replace(/(<a\b[^>]*\bdata-download="([^"]+)"[^>]*\bhref=")[^"]*(")/g,
    (_, open, platform, close) => {
      if (!downloads[platform]) throw new Error(`Unknown download platform: ${platform}`);
      return open + escapeAttribute(downloads[platform]) + close;
    });
  next = next.replace(/(<a\b[^>]*\bdata-release\b[^>]*\bhref=")[^"]*(")/g,
    (_, open, close) => open + escapeAttribute(latestStable.html_url) + close);
  next = next.replace(/(<code\b[^>]*\bdata-windows-file[^>]*>)[^<]*(<\/code>)/g,
    (_, open, close) => open + files.windows + close);
  next = next.replace(/(<(?:span|li)\b[^>]*\bdata-size="([^"]+)"[^>]*>)[^<]*(<\/[^>]+>)/g,
    (_, open, platform, close) => {
      if (!sizes[platform]) throw new Error(`Unknown package size: ${platform}`);
      return open + sizes[platform] + close;
    });
  next = next.replace(/(<time\b[^>]*\bdata-release-date\b[^>]*\bdatetime=")[^"]*("[^>]*>)[^<]*(<\/time>)/g,
    (_, open, middle, close) => open + published.toISOString() + middle + releaseDate + close);
  next = next.replace(/(<script\b[^>]*\bid="app-schema"[^>]*>)[\s\S]*?(<\/script>)/,
    (block, open, close) => {
      const schema = JSON.parse(block.slice(open.length, -close.length));
      schema.softwareVersion = latestStable.tag_name.slice(1);
      schema.downloadUrl = latestStable.html_url;
      return `${open}\n${JSON.stringify(schema, null, 2)}\n${close}`;
    });
  return next;
}

for (const item of loaded) {
  const updated = updateHtml(item.html);
  if (updated !== item.html) {
    await writeFile(item.url, updated);
  }
}

console.log(`Synced ${latestStable.tag_name} across ${targetFiles.join(", ")} and wrote ${manifestEntries.length} releases to assets/data/releases.json.`);
