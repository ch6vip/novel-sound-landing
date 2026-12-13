/* 什锦铺 · Modular Landing Entry Point */

import { initTheme } from "./modules/theme.js";
import { initLucideIcons } from "./modules/icons.js";
import { initNavigation } from "./modules/navigation.js";
import { initHeroStage } from "./modules/hero-stage.js";
import { initScenes } from "./modules/scenes.js";
import { initReaderPlayground } from "./modules/reader-playground.js";
import { initAppearanceShowcase } from "./modules/appearance.js";
import { initDownloadHub } from "./modules/download.js";
import { initFaq } from "./modules/faq.js";
import { initCommunity } from "./modules/community.js";
import { initReveal } from "./modules/reveal.js";

const modules = [
  initLucideIcons,
  initTheme,
  initNavigation,
  initHeroStage,
  initScenes,
  initReaderPlayground,
  initAppearanceShowcase,
  initDownloadHub,
  initFaq,
  initCommunity,
  initReveal,
];

modules.forEach((setup) => {
  try {
    setup();
  } catch (error) {
    console.error(`[fq-landing] failed to initialize ${setup.name}:`, error);
  }
});
