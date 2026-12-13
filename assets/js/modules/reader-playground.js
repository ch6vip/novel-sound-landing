/* Tranquil Reader Workbench: 6 paper swatches, font family, size & line-height */

import { getTheme, onThemeChange } from "./theme.js";

const FONT_SIZES = [16, 18, 20, 22];

export function initReaderPlayground() {
  const stage = document.getElementById("reader-demo");
  if (!stage) return;

  const metaEl = document.getElementById("demo-meta");
  const sizeLabel = document.getElementById("demo-size-label");
  const sizeDownBtn = document.getElementById("demo-size-down");
  const sizeUpBtn = document.getElementById("demo-size-up");
  const swatches = Array.from(stage.querySelectorAll(".swatch-dot"));
  const fontBtns = Array.from(stage.querySelectorAll("[data-demo-font]"));
  const lhBtns = Array.from(stage.querySelectorAll("[data-demo-lh]"));

  let sizeIndex = 1;
  let userPickedSwatch = false;

  function applySwatch(btn) {
    const bg = btn.getAttribute("data-bg");
    const ink = btn.getAttribute("data-ink");
    const name = btn.getAttribute("data-name");
    if (!bg || !ink) return;

    stage.style.setProperty("--demo-bg", bg);
    stage.style.setProperty("--demo-ink", ink);
    stage.setAttribute("data-demo-dark", bg.toLowerCase() === "#151618" ? "true" : "false");

    if (metaEl && name) {
      metaEl.textContent = `${name} · ${bg.toUpperCase()}`;
    }

    swatches.forEach((swatch) => {
      const active = swatch === btn;
      swatch.classList.toggle("is-active", active);
      swatch.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function syncWithTheme(theme) {
    if (userPickedSwatch) return;
    const targetName = theme === "dark" ? "夜间" : "米白";
    const match = swatches.find((s) => s.getAttribute("data-name") === targetName);
    if (match) applySwatch(match);
  }

  swatches.forEach((btn) => {
    btn.addEventListener("click", () => {
      userPickedSwatch = true;
      applySwatch(btn);
    });
  });

  const initialSwatch = swatches.find((s) => s.classList.contains("is-active"));
  if (initialSwatch) applySwatch(initialSwatch);
  syncWithTheme(getTheme());
  onThemeChange(syncWithTheme);

  const initialFont = fontBtns.find((b) => b.classList.contains("is-active"));
  if (initialFont) {
    const mode = initialFont.getAttribute("data-demo-font");
    stage.style.setProperty("--demo-font", mode === "serif" ? "var(--font-serif)" : "var(--font-sans)");
  }

  fontBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-demo-font");
      stage.style.setProperty(
        "--demo-font",
        mode === "serif" ? "var(--font-serif)" : "var(--font-sans)"
      );
      fontBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
    });
  });

  lhBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const lh = btn.getAttribute("data-demo-lh");
      if (!lh) return;
      stage.style.setProperty("--demo-lh", lh);
      lhBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
    });
  });

  function syncFontSize() {
    const px = FONT_SIZES[sizeIndex];
    stage.style.setProperty("--demo-size", `${px}px`);
    if (sizeLabel) sizeLabel.textContent = `${px}px`;
    if (sizeDownBtn) sizeDownBtn.disabled = sizeIndex === 0;
    if (sizeUpBtn) sizeUpBtn.disabled = sizeIndex === FONT_SIZES.length - 1;
  }

  if (sizeDownBtn && sizeUpBtn) {
    syncFontSize();
    sizeDownBtn.addEventListener("click", () => {
      if (sizeIndex > 0) {
        sizeIndex -= 1;
        syncFontSize();
      }
    });
    sizeUpBtn.addEventListener("click", () => {
      if (sizeIndex < FONT_SIZES.length - 1) {
        sizeIndex += 1;
        syncFontSize();
      }
    });
  }
}
