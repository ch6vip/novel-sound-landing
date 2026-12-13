/* FAQ single-open accordion, category filter, live keyword search, count & reset */

export function initFaq() {
  const items = Array.from(document.querySelectorAll(".faq-item"));
  if (!items.length) return;

  const filterBtns = Array.from(document.querySelectorAll("[data-faq-filter]"));
  const searchInput = document.getElementById("faq-search");
  const statusEl = document.getElementById("faq-status");
  const statusTextEl = document.getElementById("faq-status-text");
  const resetBtns = Array.from(document.querySelectorAll("[data-faq-reset]"));
  const emptyEl = document.getElementById("faq-empty");

  let activeTopic = "all";
  let query = "";

  items.forEach((item) => {
    item.addEventListener("toggle", () => {
      if (!item.open) return;
      items.forEach((other) => {
        if (other !== item) other.open = false;
      });
    });
  });

  function applyFilters() {
    const term = query.trim().toLowerCase();
    const isFiltered = activeTopic !== "all" || term.length > 0;
    let visibleCount = 0;

    items.forEach((item) => {
      const topicMatch = activeTopic === "all" || item.getAttribute("data-faq-topic") === activeTopic;
      const textMatch = !term || (item.textContent || "").toLowerCase().includes(term);
      const visible = topicMatch && textMatch;

      item.hidden = !visible;
      if (!visible) item.open = false;
      else visibleCount += 1;
    });

    if (statusEl && statusTextEl) {
      statusEl.hidden = !isFiltered;
      if (isFiltered) {
        statusTextEl.textContent = `已找到 ${visibleCount} / ${items.length} 条相关问题`;
      }
    }

    if (emptyEl) {
      emptyEl.hidden = visibleCount > 0;
    }
  }

  function resetFilters() {
    activeTopic = "all";
    query = "";
    if (searchInput) searchInput.value = "";
    filterBtns.forEach((btn) => {
      const active = btn.getAttribute("data-faq-filter") === "all";
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    applyFilters();
    if (searchInput) searchInput.focus();
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTopic = btn.getAttribute("data-faq-filter") || "all";
      filterBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", active ? "true" : "false");
      });
      applyFilters();
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      query = searchInput.value || "";
      applyFilters();
    });
  }

  resetBtns.forEach((btn) => {
    btn.addEventListener("click", resetFilters);
  });
}
