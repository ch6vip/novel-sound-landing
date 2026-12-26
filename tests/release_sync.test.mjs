import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);
const android = ["app-arm64-v8a-release.apk", "app-armeabi-v7a-release.apk"];
const windows = "fqapp-windows-v9.8.7.zip";

function release(tag, files) {
  const url = "https://github.com/ch6vip/novel-sound/releases";
  return {
    tag_name: tag,
    prerelease: tag === "preview",
    published_at: "2026-10-01T03:04:05Z",
    html_url: url + "/tag/" + tag,
    assets: files.map((name, i) => ({
      name,
      size: (10 + i) * 1000000,
      browser_download_url: url + "/download/" + tag + "/" + name,
    })),
  };
}

function setupSync(t) {
  const cwd = mkdtempSync(join(tmpdir(), "landing-sync-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const file of ["scripts", "index.html", "download.html", "sponsor.html", "assets", "favicon.ico"]) {
    cpSync(new URL(file, root), join(cwd, file), { recursive: true });
  }
  const read = (name) => readFileSync(join(cwd, name), "utf8");
  const run = (...args) => execFileSync(process.execPath, args, { cwd, stdio: "pipe" });
  const check = () => run("scripts/verify.mjs");
  function sync(releases) {
    writeFileSync(join(cwd, "fixture.mjs"),
      `globalThis.fetch = async () => Response.json(${JSON.stringify(releases)});`);
    run("--import", "./fixture.mjs", "scripts/sync_release.mjs");
    check();
    return read("download.html");
  }

  return { cwd, read, check, sync };
}

test("同步新版本、撤回可选包、重新发布均更新静态页面，校验拒绝过期信息", (t) => {
  const { cwd, read, check, sync } = setupSync(t);
  const required = [...android, windows];
  const stable = release("v9.8.7", [...required, "fqapp-macos-arm64.zip", "fqapp-macos-x64.zip"]);
  const preview = release("preview", [
    "fqapp-ios-v9.8.7-unsigned.ipa", "fqapp-linux-v9.8.7.tar.zst", "fqapp-linux-arch-v9.8.7.pkg.tar.zst",
  ]);
  const html = sync([preview, stable]);
  assert.match(read("index.html"), /"softwareVersion": "9\.8\.7"/);
  assert.match(html, /data-release-page[^>]*\/tag\/v9\.8\.7"[^>]*>查看 <span data-version>v9\.8\.7<\/span>/);
  for (const asset of [...stable.assets, ...preview.assets]) {
    assert.ok(html.includes(`href="${asset.browser_download_url}"`), asset.name);
    assert.ok(html.includes(`<code>${asset.name}</code>`), asset.name);
  }
  assert.match(html, /data-asset="macos-x64"[^>]*>[\s\S]*?class="file-size">14\.0 MB/);
  assert.equal(sync([preview, stable]), html);

  const partial = sync([release("v9.8.7", required)]);
  assert.doesNotMatch(partial, /\/download\/preview\/|fqapp-(?:macos|linux|ios)/);
  for (const id of ["macos-arm64", "macos-x64", "linux", "linux-arch", "ios"]) {
    assert.ok(partial.includes(`data-asset="${id}" hidden>`));
  }
  assert.equal(sync([preview, stable]), html);

  for (const text of ["<code>fqapp-windows-v9.8.7.zip", preview.assets[0].browser_download_url, "14.0 MB"]) {
    writeFileSync(join(cwd, "download.html"), html.replace(text, text + "old"));
    assert.throws(check, /stale release data/);
  }
});

test("Windows 便携包可按通道独立发布和撤回，标准包始终是默认包", (t) => {
  const { read, sync } = setupSync(t);
  const portable = "fqapp-windows-portable-v9.8.7.zip";
  // The preview release lists the portable ZIP ahead of the standard ZIP.
  const files = (includePortable) => includePortable ? [portable, windows] : [windows];
  const url = (source, name) => source.assets.find((a) => a.name === name).browser_download_url;
  for (const [stableHasPortable, previewHasPortable] of [[true, false], [true, true], [false, true], [false, false]]) {
    const stable = release("v9.8.7", [...android, ...files(stableHasPortable)]);
    const preview = release("preview", files(previewHasPortable));
    const html = sync([preview, stable]);
    const { releases } = JSON.parse(read("assets/data/releases.json"));
    for (const [source, hasPortable] of [[stable, stableHasPortable], [preview, previewHasPortable]]) {
      const packages = releases.find((r) => r.tag === source.tag_name).packages.filter((p) => p.group === "windows");
      assert.equal(packages.length, hasPortable ? 2 : 1);
      const standard = packages.find((p) => p.id === "windows");
      assert.equal(standard.file, windows);
      assert.equal(standard.primary, true);
      assert.equal(standard.url, url(source, windows));
      if (hasPortable) {
        const optional = packages.find((p) => p.id === "windows-portable");
        assert.equal(optional.file, portable);
        assert.equal(optional.primary, false);
        assert.equal(optional.url, url(source, portable));
      }
    }
    assert.ok(html.includes(`<code data-windows-file>${windows}</code>`));
    assert.ok(html.includes(`href="${url(stable, windows)}"`));
    if (stableHasPortable) {
      assert.ok(html.includes(`data-asset="windows-portable" href="${url(stable, portable)}"`));
      assert.ok(html.includes(`<code>${portable}</code>`));
    } else {
      assert.ok(html.includes('data-asset="windows-portable" hidden>'));
      assert.ok(!html.includes(portable));
    }
  }
});
