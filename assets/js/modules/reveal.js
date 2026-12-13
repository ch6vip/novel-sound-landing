/* Progressive scroll reveal respecting reduced-motion preference */

export function initReveal() {
  const elements = Array.from(document.querySelectorAll(".reveal"));
  if (!elements.length || !("IntersectionObserver" in window)) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches) return;

  const viewportHeight = window.innerHeight || 800;
  const pending = [];

  elements.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top > viewportHeight * 0.94) {
      el.classList.add("will-reveal");
      pending.push(el);
    }
  });

  if (!pending.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        observer.unobserve(el);
        el.classList.remove("will-reveal");
        el.classList.add("is-shown");
      });
    },
    { rootMargin: "0px 0px -6% 0px", threshold: 0.05 }
  );

  pending.forEach((el) => observer.observe(el));
}
