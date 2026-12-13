/* Clean Apple Light (default) / Dark theme manager persisted across pages */

const THEME_KEY = "fq-landing-theme";
const listeners = new Set();

function readSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage read errors.
  }
  return "light";
}

export function getTheme() {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

export function onThemeChange(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function applyTheme(theme, persist = false) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);

  document.querySelectorAll(".theme-toggle").forEach((btn) => {
    btn.setAttribute("aria-pressed", next === "dark" ? "true" : "false");
    btn.setAttribute("aria-label", next === "dark" ? "切换到浅色外观" : "切换到深色外观");
  });

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", next === "dark" ? "#000000" : "#FFFFFF");
  }

  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore storage write errors.
    }
  }

  listeners.forEach((fn) => fn(next));
}

export function initTheme() {
  applyTheme(readSavedTheme(), false);

  document.querySelectorAll(".theme-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = getTheme() === "dark" ? "light" : "dark";
      applyTheme(next, true);
    });
  });
}
