/* Community tools: Lightbox image/QR viewer & QQ group number copy */

import { showToast } from "./toast.js";

function initLightbox() {
  const dialog = document.getElementById("lightbox-dialog");
  const dialogImg = document.getElementById("lightbox-img");
  const dialogTitle = document.getElementById("lightbox-title");
  const closeBtn = document.getElementById("lightbox-close");
  const triggers = Array.from(document.querySelectorAll("[data-lightbox-src]"));

  if (!dialog || !dialogImg || !triggers.length) return;

  triggers.forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const src = trigger.getAttribute("data-lightbox-src");
      const title = trigger.getAttribute("data-lightbox-title") || "预览图片";
      const innerImg = trigger.querySelector("img");
      if (!src) return;

      if (typeof dialog.showModal !== "function") {
        window.open(src, "_blank", "noopener");
        return;
      }

      dialogImg.src = src;
      dialogImg.alt = innerImg ? innerImg.alt : title;
      if (dialogTitle) dialogTitle.textContent = title;
      dialog.showModal();
    });
  });

  if (closeBtn) {
    closeBtn.addEventListener("click", () => dialog.close());
  }

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

function legacyCopy(text) {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();

  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  document.body.removeChild(area);
  return ok;
}

function initCopyQq() {
  const copyBtn = document.getElementById("copy-qq");
  const qqNumber = document.getElementById("qq-number");
  if (!copyBtn || !qqNumber) return;

  let labelTimer = null;

  copyBtn.addEventListener("click", () => {
    const text = qqNumber.textContent.trim();
    const onSuccess = () => {
      showToast(`QQ 群号 ${text} 已复制`);
      const label = copyBtn.querySelector("span");
      if (label) {
        window.clearTimeout(labelTimer);
        label.textContent = "已复制";
        labelTimer = window.setTimeout(() => {
          label.textContent = "复制群号";
        }, 1600);
      }
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(onSuccess, () => {
        if (legacyCopy(text)) onSuccess();
        else showToast("复制失败，请手动选中群号复制");
      });
    } else if (legacyCopy(text)) {
      onSuccess();
    } else {
      showToast("复制失败，请手动选中群号复制");
    }
  });
}

export function initCommunity() {
  initLightbox();
  initCopyQq();
}
