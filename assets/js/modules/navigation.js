/* Sticky header elevation & accessible mobile drawer */

export function initNavigation() {
  const header = document.getElementById("site-header");
  const navToggle = document.getElementById("nav-toggle");
  const nav = document.getElementById("site-nav");

  let lastScrolled = null;
  function syncHeader() {
    if (!header) return;
    const scrolled = (window.scrollY || window.pageYOffset || 0) > 8;
    if (scrolled !== lastScrolled) {
      header.classList.toggle("is-scrolled", scrolled);
      lastScrolled = scrolled;
    }
  }

  syncHeader();
  window.addEventListener("scroll", syncHeader, { passive: true });

  function setNavOpen(open) {
    if (!navToggle) return;
    document.body.classList.toggle("nav-open", open);
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    navToggle.setAttribute("aria-label", open ? "关闭菜单" : "打开菜单");
  }

  if (navToggle && nav) {
    navToggle.addEventListener("click", () => {
      setNavOpen(!document.body.classList.contains("nav-open"));
    });

    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setNavOpen(false));
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && document.body.classList.contains("nav-open")) {
        setNavOpen(false);
        navToggle.focus();
      }
    });

    document.addEventListener("click", (event) => {
      if (!document.body.classList.contains("nav-open")) return;
      if (nav.contains(event.target) || navToggle.contains(event.target)) return;
      setNavOpen(false);
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 820) setNavOpen(false);
    });
  }
}
