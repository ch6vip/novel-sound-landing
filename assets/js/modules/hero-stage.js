/* Interactive 5-screen real phone inspector with keyboard, touch swipe & theme sync */

import { getTheme, onThemeChange } from "./theme.js";

const ORDER = ["light", "reader", "shelf", "dark", "eink"];

const SCREENS = {
  light: {
    src: "assets/img/home-light.webp",
    srcset: "assets/img/home-light-300.webp 300w, assets/img/home-light.webp 600w",
    alt: "浅色外观的什锦铺首页：排行榜、推荐流与经典封面书架",
    caption: "白天浅色 · 排行榜与经典书架清晰利落",
  },
  reader: {
    src: "assets/img/reader.webp",
    srcset: "",
    alt: "什锦铺正文阅读界面实拍",
    caption: "正文阅读 · 支持导入 TXT / EPUB 与段评互动",
  },
  shelf: {
    src: "assets/img/shelf.webp",
    srcset: "",
    alt: "什锦铺本地封面书架与阅读进度角标",
    caption: "封面书架 · 小说、听书、短剧、漫画统一留痕",
  },
  dark: {
    src: "assets/img/home-dark.webp",
    srcset: "assets/img/home-dark-300.webp 300w, assets/img/home-dark.webp 600w",
    alt: "深色外观的什锦铺首页界面",
    caption: "深夜深色 · 柔和低眩光，支持 OLED 纯黑",
  },
  eink: {
    src: "assets/img/home-eink.webp",
    srcset: "assets/img/home-eink-300.webp 300w, assets/img/home-eink.webp 600w",
    alt: "墨水屏纯黑白外观的什锦铺首页界面",
    caption: "墨水屏 · 纯黑白零动画，翻页防残影",
  },
};

export function initHeroStage() {
  const stage = document.getElementById("hero-stage");
  if (!stage) return;

  const buttons = Array.from(stage.querySelectorAll("[data-stage-btn]"));
  const img = document.getElementById("hero-stage-img");
  const captionEl = document.getElementById("hero-stage-caption");
  const navGroup = stage.querySelector(".inspector-tabs");
  const phoneBox = document.getElementById("hero-stage-phone");
  if (!buttons.length || !img) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let currentKey = "light";
  let userPicked = false;
  let fadeAnim = null;

  function selectScreen(key, { focusButton = false } = {}) {
    const data = SCREENS[key];
    if (!data) return;

    const changed = currentKey !== key;
    currentKey = key;
    stage.setAttribute("data-stage-mode", key);

    if (fadeAnim) fadeAnim.cancel();
    if (data.srcset) img.setAttribute("srcset", data.srcset);
    else img.removeAttribute("srcset");
    img.src = data.src;
    img.alt = data.alt;

    if (captionEl) captionEl.textContent = data.caption;

    buttons.forEach((btn) => {
      const active = btn.getAttribute("data-stage-btn") === key;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      if (active && focusButton) btn.focus();
    });

    if (changed && !reducedMotion.matches && typeof img.animate === "function") {
      fadeAnim = img.animate([{ opacity: 0.45 }, { opacity: 1 }], {
        duration: 200,
        easing: "ease-out",
      });
    }
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      userPicked = true;
      const key = btn.getAttribute("data-stage-btn");
      if (key) selectScreen(key);
    });
  });

  if (navGroup) {
    navGroup.addEventListener("keydown", (event) => {
      const idx = ORDER.indexOf(currentKey);
      if (idx === -1) return;
      let nextIdx = null;
      if (event.key === "ArrowRight") nextIdx = (idx + 1) % ORDER.length;
      else if (event.key === "ArrowLeft") nextIdx = (idx + ORDER.length - 1) % ORDER.length;
      else if (event.key === "Home") nextIdx = 0;
      else if (event.key === "End") nextIdx = ORDER.length - 1;
      if (nextIdx === null) return;
      event.preventDefault();
      userPicked = true;
      selectScreen(ORDER[nextIdx], { focusButton: true });
    });
  }

  if (phoneBox) {
    let startX = 0;
    let startY = 0;

    phoneBox.addEventListener(
      "touchstart",
      (event) => {
        if (event.touches.length !== 1) return;
        startX = event.touches[0].clientX;
        startY = event.touches[0].clientY;
      },
      { passive: true }
    );

    phoneBox.addEventListener(
      "touchend",
      (event) => {
        if (!event.changedTouches.length) return;
        const dx = event.changedTouches[0].clientX - startX;
        const dy = event.changedTouches[0].clientY - startY;
        if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy)) return;
        userPicked = true;
        const idx = ORDER.indexOf(currentKey);
        const nextIdx = dx < 0 ? (idx + 1) % ORDER.length : (idx + ORDER.length - 1) % ORDER.length;
        selectScreen(ORDER[nextIdx]);
      },
      { passive: true }
    );
  }

  if (getTheme() === "dark") selectScreen("dark");
  else selectScreen("light");

  onThemeChange((theme) => {
    if (!userPicked || currentKey === "light" || currentKey === "dark") {
      selectScreen(theme === "dark" ? "dark" : "light");
    }
  });
}
