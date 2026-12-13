/* Pure omarea-style platform tabs + stacked release rows + Home OS & mirror sync */

import { showToast } from "./toast.js";

const MIRROR_KEY = "fq-landing-mirror";
export const PROXY_PREFIX = "https://gh-proxy.com/";

const PLATFORM_HEADINGS = {
  android: "ARM 64 · 正式版",
  windows: "Windows x64 · 正式版",
  macos: "macOS · 实验性构建",
  linux: "Linux / Arch",
  ios: "iOS",
};

const INITIAL_VISIBLE_VERSIONS = 3;

function readSavedMirror() {
  try {
    const saved = localStorage.getItem(MIRROR_KEY);
    if (saved === "proxy" || saved === "github") return saved;
  } catch {
    // Ignore storage read errors.
  }
  return "proxy";
}

function saveMirror(mode) {
  try {
    localStorage.setItem(MIRROR_KEY, mode);
  } catch {
    // Ignore storage write errors.
  }
}

function detectOS() {
  const ua = navigator.userAgent || "";
  const plat = navigator.userAgentData && navigator.userAgentData.platform;
  if (plat === "Android" || /Android/i.test(ua)) return "android";
  if (plat === "Windows" || /Windows NT/i.test(ua)) return "windows";
  if (plat === "macOS" || /Macintosh|Mac OS X/i.test(ua)) return "macos";
  if (plat === "Linux" || /Linux/i.test(ua)) return "linux";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  return "android";
}

function bindDownloadLinks(scope = document) {
  const dlLinks = Array.from(scope.querySelectorAll("a[data-download]"));
  if (!dlLinks.length) return;

  const savedMode = readSavedMirror();

  dlLinks.forEach((link) => {
    const origin = link.getAttribute("data-origin-href") || link.getAttribute("href");
    if (!origin) return;
    link.setAttribute("data-origin-href", origin);

    if (link.hasAttribute("data-download-proxy")) {
      link.setAttribute("href", `${PROXY_PREFIX}${origin}`);
      link.addEventListener("click", () => {
        saveMirror("proxy");
        showToast("已通过国内加速开始下载，并记住该线路");
      });
      return;
    }

    if (link.hasAttribute("data-download-direct")) {
      link.setAttribute("href", origin);
      link.addEventListener("click", () => {
        saveMirror("github");
        showToast("已通过 GitHub 官方直链开始下载，并记住该线路");
      });
      return;
    }

    link.setAttribute("href", savedMode === "proxy" ? `${PROXY_PREFIX}${origin}` : origin);
  });
}

function initGuideDialog() {
  const dialog = document.getElementById("guide-dialog");
  const titleEl = document.getElementById("guide-dialog-title");
  const closeBtn = document.getElementById("guide-dialog-close");
  const androidBody = document.getElementById("guide-android-content");
  const windowsBody = document.getElementById("guide-windows-content");
  if (!dialog) return;

  function openGuide(kind) {
    if (androidBody) androidBody.hidden = kind !== "android";
    if (windowsBody) windowsBody.hidden = kind !== "windows";
    if (titleEl) {
      titleEl.textContent = kind === "windows" ? "Windows 解压启动说明" : "Android 安装步骤";
    }
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    }
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-guide-open]");
    if (!trigger) return;
    const kind = trigger.getAttribute("data-guide-open");
    if (kind) openGuide(kind);
  });

  if (closeBtn) {
    closeBtn.addEventListener("click", () => dialog.close());
  }

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

function makePillLink(text, href, opts = {}) {
  const a = document.createElement("a");
  a.className = "om-pill";
  a.textContent = text;
  a.setAttribute("href", href);
  if (opts.platform) a.setAttribute("data-download", opts.platform);
  if (opts.proxy) a.setAttribute("data-download-proxy", "true");
  if (opts.direct) a.setAttribute("data-download-direct", "true");
  return a;
}

function makeGuideButton(text, kind) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "om-pill";
  btn.textContent = text;
  btn.setAttribute("data-guide-open", kind);
  return btn;
}

function extractPreviewDetail(rel) {
  if (!rel || !rel.prerelease || !rel.name) return "";
  const m = rel.name.match(/[（(]([^）)]+)[）)]/);
  return m ? ` (${m[1]})` : "";
}

function buildVersionRows(rel, platform) {
  const pkgs = (rel.packages || []).filter((p) => p.group === platform);
  if (!pkgs.length) return [];

  const tagNote = rel.latest
    ? "最新正式版"
    : rel.prerelease
      ? `测试预览版${extractPreviewDetail(rel)}`
      : "历史版本";

  /* Multi-architecture platforms (macOS / Linux): emit one crisp row per arch so every arch has both proxy & direct links */
  const badgeKind = rel.latest ? "latest" : rel.prerelease ? "preview" : "history";

  if (platform === "macos" || platform === "linux") {
    return pkgs.map((pkg) => {
      const article = document.createElement("article");
      article.className = rel.latest ? "om-entry is-latest" : "om-entry";

      const head = document.createElement("div");
      head.className = "om-entry-head";

      const titleRow = document.createElement("div");
      titleRow.className = "om-entry-title-row";

      const archLabel =
        pkg.id === "macos-arm64"
          ? "Apple Silicon"
          : pkg.id === "macos-x64"
            ? "Intel x64"
            : pkg.id === "linux-arch"
              ? "Arch Linux"
              : "x86_64";

      const title = document.createElement("h3");
      title.className = "om-entry-name";
      title.textContent = `什锦铺 ${rel.tag} (${archLabel})`;
      titleRow.appendChild(title);

      const badge = document.createElement("span");
      badge.className = `om-badge om-badge-${badgeKind}`;
      badge.textContent = tagNote;
      titleRow.appendChild(badge);
      head.appendChild(titleRow);

      const meta = document.createElement("span");
      meta.className = "om-entry-meta";
      meta.textContent = `${pkg.compat} · ${pkg.size} · ${rel.date}`;
      head.appendChild(meta);
      article.appendChild(head);

      const pills = document.createElement("div");
      pills.className = "om-pills";
      pills.appendChild(makePillLink("国内加速", pkg.url, { platform: pkg.id, proxy: true }));
      pills.appendChild(makePillLink("GitHub 官方", pkg.url, { platform: pkg.id, direct: true }));
      pills.appendChild(makePillLink("更新日志", rel.url));
      if (rel.sha256Url) pills.appendChild(makePillLink("SHA256", rel.sha256Url));
      article.appendChild(pills);
      return article;
    });
  }

  const article = document.createElement("article");
  article.className = rel.latest ? "om-entry is-latest" : "om-entry";

  const head = document.createElement("div");
  head.className = "om-entry-head";

  const titleRow = document.createElement("div");
  titleRow.className = "om-entry-title-row";

  const title = document.createElement("h3");
  title.className = "om-entry-name";
  title.textContent = `什锦铺 ${rel.tag}`;
  titleRow.appendChild(title);

  const badge = document.createElement("span");
  badge.className = `om-badge om-badge-${badgeKind}`;
  badge.textContent = tagNote;
  titleRow.appendChild(badge);
  head.appendChild(titleRow);

  const primaryPkg = pkgs.find((p) => p.primary) || pkgs[0];
  const compatShort =
    platform === "android"
      ? `Android 7.0+ · ${primaryPkg.size}`
      : platform === "windows"
        ? `Windows 10 / 11 · ${primaryPkg.size}`
        : `${primaryPkg.compat} · ${primaryPkg.size}`;

  const meta = document.createElement("span");
  meta.className = "om-entry-meta";
  meta.textContent = `${compatShort} · ${rel.date}`;
  head.appendChild(meta);
  article.appendChild(head);

  const pills = document.createElement("div");
  pills.className = "om-pills";

  if (platform === "android") {
    const arm64 = pkgs.find((p) => p.id === "android") || pkgs[0];
    const arm32 = pkgs.find((p) => p.id === "android32");
    pills.appendChild(makePillLink("国内加速", arm64.url, { platform: "android", proxy: true }));
    pills.appendChild(makePillLink("GitHub 官方", arm64.url, { platform: "android", direct: true }));
    if (arm32) {
      const alt = makePillLink("32 位备用", arm32.url, { platform: "android32", proxy: true });
      alt.title = `老旧 32 位安卓设备备用包（${arm32.size}）`;
      pills.appendChild(alt);
    }
    pills.appendChild(makePillLink("更新日志", rel.url));
    pills.appendChild(makeGuideButton("文档", "android"));
  } else if (platform === "windows") {
    pills.appendChild(makePillLink("国内加速", primaryPkg.url, { platform: "windows", proxy: true }));
    pills.appendChild(makePillLink("GitHub 官方", primaryPkg.url, { platform: "windows", direct: true }));
    pills.appendChild(makePillLink("更新日志", rel.url));
    pills.appendChild(makePillLink("文档", "https://github.com/ch6vip/novel-sound/blob/master/WINDOWS.md"));
  } else {
    pills.appendChild(makePillLink("国内加速", primaryPkg.url, { platform: primaryPkg.id, proxy: true }));
    pills.appendChild(makePillLink("GitHub 官方", primaryPkg.url, { platform: primaryPkg.id, direct: true }));
    pills.appendChild(makePillLink("更新日志", rel.url));
  }

  if (rel.sha256Url) {
    pills.appendChild(makePillLink("SHA256", rel.sha256Url));
  }

  article.appendChild(pills);
  return [article];
}

async function initPlatformCatalog(detectedOS) {
  const tabBar = document.getElementById("platform-tabs");
  const stableSection = document.getElementById("om-stable-section");
  const listEl = document.getElementById("om-version-list");
  const headingEl = document.getElementById("om-group-heading");
  const moreBtn = document.getElementById("om-more-btn");
  const previewSection = document.getElementById("om-preview-section");
  const previewListEl = document.getElementById("om-preview-list");
  if (!tabBar || !listEl) return;

  const tabs = Array.from(tabBar.querySelectorAll("[data-plat-tab]"));

  let manifest;
  try {
    const res = await fetch("assets/data/releases.json", { cache: "no-cache" });
    if (!res.ok) return;
    manifest = await res.json();
  } catch {
    return;
  }

  const releases = Array.isArray(manifest && manifest.releases) ? manifest.releases : [];
  if (!releases.length) return;

  let activePlatform = "android";
  let expanded = false;

  function render(platform, { updateUrl = false } = {}) {
    activePlatform = platform;
    const matching = releases.filter((rel) => (rel.packages || []).some((p) => p.group === platform));
    const stableReleases = matching.filter((rel) => !rel.prerelease);
    const previewReleases = matching.filter((rel) => rel.prerelease);

    tabs.forEach((tab) => {
      const active = tab.getAttribute("data-plat-tab") === platform;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.tabIndex = active ? 0 : -1;
    });

    /* Stable section */
    if (stableSection) {
      stableSection.hidden = stableReleases.length === 0;
    }

    if (headingEl) {
      headingEl.textContent = PLATFORM_HEADINGS[platform] || platform;
    }

    const visibleStable = expanded ? stableReleases : stableReleases.slice(0, INITIAL_VISIBLE_VERSIONS);
    const stableFrag = document.createDocumentFragment();
    visibleStable.forEach((rel) => {
      buildVersionRows(rel, platform).forEach((row) => stableFrag.appendChild(row));
    });
    listEl.replaceChildren(stableFrag);
    bindDownloadLinks(listEl);

    if (moreBtn) {
      const hasMore = stableReleases.length > INITIAL_VISIBLE_VERSIONS;
      moreBtn.hidden = !hasMore;
      if (hasMore) {
        moreBtn.textContent = expanded
          ? "收起更早版本"
          : `展开更早正式版本（共 ${stableReleases.length} 个）`;
      }
    }

    /* Separated Preview section */
    if (previewSection && previewListEl) {
      previewSection.hidden = previewReleases.length === 0;
      previewSection.style.borderTop = stableReleases.length === 0 ? "0" : "";
      previewSection.style.paddingTop = stableReleases.length === 0 ? "0" : "";

      const previewFrag = document.createDocumentFragment();
      previewReleases.forEach((rel) => {
        buildVersionRows(rel, platform).forEach((row) => previewFrag.appendChild(row));
      });
      previewListEl.replaceChildren(previewFrag);
      bindDownloadLinks(previewListEl);
    }

    if (updateUrl && window.history && typeof window.history.replaceState === "function") {
      const url = new URL(window.location.href);
      url.searchParams.set("platform", platform);
      window.history.replaceState(null, "", url.toString());
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      expanded = false;
      const plat = tab.getAttribute("data-plat-tab");
      if (plat) render(plat, { updateUrl: true });
    });
  });

  tabBar.addEventListener("keydown", (event) => {
    const current = tabs.findIndex((t) => t.classList.contains("is-active"));
    if (current === -1) return;
    let next = null;
    if (event.key === "ArrowRight") next = (current + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    expanded = false;
    const targetPlat = tabs[next].getAttribute("data-plat-tab");
    if (targetPlat) {
      render(targetPlat, { updateUrl: true });
      tabs[next].focus();
    }
  });

  if (moreBtn) {
    moreBtn.addEventListener("click", () => {
      expanded = !expanded;
      render(activePlatform, { updateUrl: false });
    });
  }

  const params = new URLSearchParams(window.location.search);
  const requested = params.get("platform");
  const validPlatforms = tabs.map((t) => t.getAttribute("data-plat-tab"));
  const initialPlatform =
    requested && validPlatforms.includes(requested)
      ? requested
      : validPlatforms.includes(detectedOS)
        ? detectedOS
        : "android";

  render(initialPlatform, { updateUrl: false });
}

function initHomePlatformStrip(detectedOS) {
  const tabBar = document.getElementById("home-plat-tabs");
  if (!tabBar) return;

  const tabs = Array.from(tabBar.querySelectorAll("[data-home-plat]"));
  const panels = Array.from(document.querySelectorAll("[data-home-plat-panel]"));
  if (!tabs.length || !panels.length) return;

  function activate(key, focusTab = false) {
    tabs.forEach((tab) => {
      const active = tab.getAttribute("data-home-plat") === key;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.tabIndex = active ? 0 : -1;
      if (active && focusTab) tab.focus();
    });
    panels.forEach((panel) => {
      panel.hidden = panel.getAttribute("data-home-plat-panel") !== key;
    });
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const key = tab.getAttribute("data-home-plat");
      if (key) activate(key);
    });
  });

  tabBar.addEventListener("keydown", (event) => {
    const current = tabs.findIndex((t) => t.classList.contains("is-active"));
    if (current === -1) return;
    let next = null;
    if (event.key === "ArrowRight") next = (current + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    const target = tabs[next].getAttribute("data-home-plat");
    if (target) activate(target, true);
  });

  const initial = detectedOS === "windows" ? "windows" : detectedOS === "macos" || detectedOS === "linux" || detectedOS === "ios" ? "other" : "android";
  activate(initial);
}

export function initDownloadHub() {
  const detectedOS = detectOS();
  const heroMirrorLink = document.getElementById("hero-mirror-link");
  const savedMode = readSavedMirror();

  bindDownloadLinks(document);
  initGuideDialog();

  if (detectedOS === "windows") {
    const heroAndroid = document.querySelector('[data-hero-os="android"]');
    const heroWin = document.querySelector('[data-hero-os="windows"]');
    if (heroAndroid && heroWin) {
      heroWin.classList.remove("btn-secondary");
      heroWin.classList.add("btn-primary");
      heroAndroid.classList.remove("btn-primary");
      heroAndroid.classList.add("btn-secondary");
      if (heroAndroid.parentNode && heroWin.parentNode === heroAndroid.parentNode) {
        heroAndroid.parentNode.insertBefore(heroWin, heroAndroid);
      }
    }
  }

  if (heroMirrorLink) {
    heroMirrorLink.textContent =
      savedMode === "proxy"
        ? "已开启国内加速 · 前往下载页选择平台与历史版本"
        : "直连 GitHub 官方 · 前往下载页选择平台与历史版本";
  }

  initHomePlatformStrip(detectedOS);
  initPlatformCatalog(detectedOS);
}
