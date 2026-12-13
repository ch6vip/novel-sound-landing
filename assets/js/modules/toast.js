/* Shared accessible toast notification */

let toastTimer = null;

export function showToast(message, durationMs = 2200) {
  const toast = document.getElementById("toast");
  if (!toast || !message) return;

  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, durationMs);
}
