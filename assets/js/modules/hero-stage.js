/* Interactive 3-device hero pedestal */

import { getTheme, onThemeChange } from "./theme.js";

const ORDER = ["dark", "light", "eink"];

export function initHeroStage() {
  const stage = document.getElementById("hero-stage");
  if (!stage) return;

  const phones = Array.from(stage.querySelectorAll("[data-stage-item]"));
  const buttons = Array.from(stage.querySelectorAll("[data-stage-btn]"));
  if (!phones.length) return;

  function focusMode(centerKey) {
    const centerIndex = ORDER.indexOf(centerKey);
    if (centerIndex === -1) return;

    const leftKey = ORDER[(centerIndex + 2) % ORDER.length];
    const rightKey = ORDER[(centerIndex + 1) % ORDER.length];

    phones.forEach((phone) => {
      const key = phone.getAttribute("data-stage-item");
      let slot = "right";
      if (key === centerKey) slot = "center";
      else if (key === leftKey) slot = "left";
      else if (key === rightKey) slot = "right";

      phone.setAttribute("data-slot", slot);
      phone.setAttribute("aria-pressed", slot === "center" ? "true" : "false");
    });

    buttons.forEach((btn) => {
      const active = btn.getAttribute("data-stage-btn") === centerKey;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  phones.forEach((phone) => {
    phone.addEventListener("click", () => {
      const key = phone.getAttribute("data-stage-item");
      if (key) focusMode(key);
    });
  });

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-stage-btn");
      if (key) focusMode(key);
    });
  });

  if (getTheme() === "dark") focusMode("dark");
  onThemeChange((theme) => focusMode(theme === "dark" ? "dark" : "light"));
}
