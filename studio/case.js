// Case study motion, kept to three quiet moves:
//   [data-split]   title words rise in on load
//   [data-expand]  hero grows from the column to full bleed (sets --p)
//   [data-rise]    fades up once on entering
// With reduced motion, only the static layout is used.

(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const $$ = (s) => [...document.querySelectorAll(s)];

  // Title: word masks. Keeps inline elements (like <em>) intact.
  $$("[data-split]").forEach((el) => {
    el.setAttribute("aria-label", el.textContent.trim());
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 1) return walk(child);
        if (child.nodeType !== 3) return;
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.append(part);
          const w = document.createElement("span");
          w.className = "w";
          w.setAttribute("aria-hidden", "true");
          const inner = document.createElement("span");
          inner.style.setProperty("--i", i++);
          inner.textContent = part;
          w.append(inner);
          frag.append(w);
        });
        child.replaceWith(frag);
      });
    };
    walk(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("is-split")));
  });

  // Rise on enter
  if ("IntersectionObserver" in window) {
    document.documentElement.classList.add("has-motion");
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-in");
        io.unobserve(e.target);
      }),
      { rootMargin: "0px 0px -10% 0px" }
    );
    $$("[data-rise]").forEach((el) => io.observe(el));
  }

  // Hero: 0 while its top is low on screen, 1 once it reaches the top
  const expands = $$("[data-expand]");
  if (!expands.length) return;
  let queued = false;
  const frame = () => {
    queued = false;
    const vh = innerHeight;
    expands.forEach((el) => {
      const top = el.getBoundingClientRect().top;
      el.style.setProperty("--p", Math.min(1, Math.max(0, 1 - top / (vh * 0.75))).toFixed(4));
    });
  };
  const request = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(frame);
  };
  frame();
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", request);
})();
