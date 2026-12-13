/* Unified Feature Stage (4 interactive tabs) + Audiobook micro-console */

const SPEEDS = ["1.0x", "1.25x", "1.5x", "2.0x"];
const TIMERS = ["15 分钟定时", "30 分钟定时", "60 分钟定时", "播完本章停"];

function initFeatureTabs() {
  const stage = document.getElementById("feature-stage");
  if (!stage) return;

  const tablist = stage.querySelector('[role="tablist"]');
  const tabs = Array.from(stage.querySelectorAll("[data-scene-tab]"));
  const panels = Array.from(stage.querySelectorAll("[data-scene-panel]"));
  const activeDescEl = document.getElementById("feature-active-desc");
  if (!tabs.length || !panels.length) return;

  function syncActiveDesc(activeTab) {
    if (!activeDescEl || !activeTab) return;
    const desc = activeTab.querySelector(".ftab-copy span");
    if (desc && desc.textContent) {
      activeDescEl.textContent = desc.textContent.trim();
    }
  }

  function activate(key, focusTab = false) {
    let currentTab = null;
    tabs.forEach((tab) => {
      const active = tab.getAttribute("data-scene-tab") === key;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.tabIndex = active ? 0 : -1;
      if (active) {
        currentTab = tab;
        if (focusTab) tab.focus();
      }
    });

    syncActiveDesc(currentTab);

    panels.forEach((panel) => {
      const active = panel.getAttribute("data-scene-panel") === key;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });
  }

  syncActiveDesc(tabs.find((t) => t.classList.contains("is-active")) || tabs[0]);

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const key = tab.getAttribute("data-scene-tab");
      if (key) activate(key, false);
    });
  });

  if (tablist) {
    tablist.addEventListener("keydown", (event) => {
      const current = tabs.findIndex((t) => t.classList.contains("is-active"));
      if (current === -1) return;

      let next = null;
      if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (current + 1) % tabs.length;
      else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (current - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;

      if (next === null) return;
      event.preventDefault();
      const targetKey = tabs[next].getAttribute("data-scene-tab");
      if (targetKey) activate(targetKey, true);
    });
  }
}

function initAudioConsole() {
  const consoleEl = document.getElementById("audio-console");
  const playBtn = document.getElementById("audio-play-toggle");
  const statusEl = document.getElementById("audio-status");
  const speedBtn = document.getElementById("audio-speed-btn");
  const timerBtn = document.getElementById("audio-timer-btn");

  if (!consoleEl) return;

  let playing = consoleEl.classList.contains("is-playing");
  let speedIndex = 1;
  let timerIndex = 1;

  if (playBtn) {
    playBtn.addEventListener("click", () => {
      playing = !playing;
      consoleEl.classList.toggle("is-playing", playing);
      playBtn.setAttribute("aria-pressed", playing ? "true" : "false");
      playBtn.setAttribute("aria-label", playing ? "暂停听书演示" : "开始听书演示");
      if (statusEl) {
        statusEl.textContent = playing
          ? "系统朗读与真人有声书 · 锁屏不断"
          : "已暂停 · 进度自动记住";
      }
    });
  }

  if (speedBtn) {
    speedBtn.addEventListener("click", () => {
      speedIndex = (speedIndex + 1) % SPEEDS.length;
      speedBtn.textContent = SPEEDS[speedIndex];
    });
  }

  if (timerBtn) {
    timerBtn.addEventListener("click", () => {
      timerIndex = (timerIndex + 1) % TIMERS.length;
      timerBtn.textContent = TIMERS[timerIndex];
    });
  }
}

export function initScenes() {
  initFeatureTabs();
  initAudioConsole();
}
