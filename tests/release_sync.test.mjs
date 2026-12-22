import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";

const root = new URL("../", import.meta.url);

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

test("同步新版本、撤回可选包、重新发布均更新静态页面，校验拒绝过期信息", (t) => {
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

  const required = ["app-arm64-v8a-release.apk", "app-armeabi-v7a-release.apk", "fqapp-windows-v9.8.7.zip"];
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
