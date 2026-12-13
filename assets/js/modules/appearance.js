/* Strictly scoped 3-mode Appearance Showcase with ARIA keyboard nav */

import { getTheme, onThemeChange } from "./theme.js";

const APPEARANCE_DATA = {
  light: {
    src: "assets/img/home-light.webp",
    alt: "浅色外观的什锦铺首页界面",
    title: "亮堂干净，白天一眼看清封面",
    desc: "纯净底色配珊瑚红点缀，排行榜、推荐流和封面书架清清楚楚。支持跟随系统日夜自动切换，应用内还可在「经典主题」与极简「档案主题」之间随时切换。",
    points: [
      "高对比封面网格，进度小红标一目了然",
      "排行榜与推荐流层次利落，户外也不发灰",
      "支持跟随系统日夜自动切换，不用手动调",
    ],
  },
  dark: {
    src: "assets/img/home-dark.webp",
    alt: "深色外观的什锦铺首页界面",
    title: "关灯窝在被窝里，柔和不晃眼",
    desc: "深灰底色配低刺眼文字，夜里刷书、看榜都轻松很多。OLED 屏幕手机还可开启纯黑模式，观感更沉也顺带省电。",
    points: [
      "深色界面大幅降低夜间屏幕刺眼感",
      "封面、文字与卡片依然保持清晰对比",
      "提供 OLED 纯黑选项，深夜阅读更省电",
    ],
  },
  eink: {
    src: "assets/img/home-eink.webp",
    alt: "墨水屏纯黑白外观的什锦铺首页界面",
    title: "纯黑白、无动画，像真纸一样利落",
    desc: "专为墨水屏设备打磨的纯黑白模式：去掉毛玻璃与花哨过渡动画，减少灰阶闪烁与残影，在电纸书上特别跟手。",
    points: [
      "纯白底色配纯黑字体，告别灰蒙蒙",
      "关闭毛玻璃与过渡动画，翻页干脆利落",
      "有效减少墨水屏残影，长时间阅读更轻松",
    ],
  },
};

export function initAppearanceShowcase() {
  const tablist = document.getElementById("appearance-tablist");
  const tabs = Array.from(document.querySelectorAll("[data-appearance-tab]"));
  const stage = document.getElementById("appearance-stage");
  const img = document.getElementById("appearance-img");
  const panel = document.getElementById("appearance-panel");
  const title = document.getElementById("appearance-title");
  const desc = document.getElementById("appearance-desc");
  const pointsEl = document.getElementById("appearance-points");

  if (!tabs.length || !img) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let fadeAnim = null;
  let userSelected = false;

  function selectMode(key, focusTab = false) {
    const data = APPEARANCE_DATA[key];
    if (!data) return;

    if (fadeAnim) fadeAnim.cancel();
    const changed = img.getAttribute("src") !== data.src;

    tabs.forEach((tab) => {
      const active = tab.getAttribute("data-appearance-tab") === key;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.tabIndex = active ? 0 : -1;
      if (active && focusTab) tab.focus();
    });

    if (stage) stage.setAttribute("data-preview-mode", key);

    img.srcset = `${data.src.replace(".webp", "-300.webp")} 300w, ${data.src} 600w`;
    img.src = data.src;
    img.alt = data.alt;

    if (title) title.textContent = data.title;
    if (desc) desc.textContent = data.desc;

    if (pointsEl) {
      pointsEl.replaceChildren(
        ...data.points.map((text) => {
          const li = document.createElement("li");
          li.textContent = text;
          return li;
        })
      );
    }

    const activeTab = tabs.find((t) => t.getAttribute("data-appearance-tab") === key);
    if (activeTab && panel) {
      panel.setAttribute("aria-labelledby", activeTab.id);
    }

    if (changed && !reducedMotion.matches && typeof img.animate === "function") {
      fadeAnim = img.animate([{ opacity: 0.45 }, { opacity: 1 }], {
        duration: 220,
        easing: "ease-out",
      });
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      userSelected = true;
      const key = tab.getAttribute("data-appearance-tab");
      if (key) selectMode(key, false);
    });
  });

  if (tablist) {
    tablist.addEventListener("keydown", (event) => {
      const current = tabs.findIndex((t) => t.classList.contains("is-active"));
      if (current === -1) return;

      let next = null;
      if (event.key === "ArrowRight") next = (current + 1) % tabs.length;
      else if (event.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;

      if (next === null) return;
      event.preventDefault();
      userSelected = true;
      const targetKey = tabs[next].getAttribute("data-appearance-tab");
      if (targetKey) selectMode(targetKey, true);
    });
  }

  if (getTheme() === "dark") selectMode("dark", false);
  onThemeChange((theme) => {
    if (!userSelected) selectMode(theme === "dark" ? "dark" : "light", false);
  });
}
