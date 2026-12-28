// Case study motion, kept to three quiet moves:
//   [data-split]   title words rise in on load
//   [data-expand]  hero grows from the column to full bleed (sets --p)
//   [data-rise]    fades up once on entering
// With reduced motion, only the static layout is used.

(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.querySelectorAll("video[autoplay]").forEach((v) => {
      v.autoplay = false;
      v.pause();
    });
    return;
  }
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

// studio baagh — the image row (.cs-slider): arrows, mouse drag, counter.
// It is a normal scroll area, so swipe, trackpad and arrow keys work without this.
document.querySelectorAll(".cs-slider").forEach((row) => {
  const track = row.querySelector(".cs-track");
  const count = row.querySelector(".cs-count");
  const bar = row.querySelector(".cs-bar i");
  const items = [...track.children];
  const pad = (n) => String(n).padStart(2, "0");

  const buttons = [...row.querySelectorAll("[data-dir]")];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const max = () => track.scrollWidth - track.clientWidth;
  // Where the row rests with each image at the left margin
  const stops = () => items.map((el) => Math.min(max(), el.offsetLeft - items[0].offsetLeft));

  const current = () => {
    if (track.scrollLeft >= max() - 2) return items.length - 1;
    const at = stops().map((x) => Math.abs(x - track.scrollLeft));
    return at.indexOf(Math.min(...at));
  };

  const update = () => {
    const p = max() > 0 ? Math.min(1, Math.max(0, track.scrollLeft / max())) : 0;
    bar.style.transform = `translateX(${(p * (100 - 30)) / 0.3}%)`;
    count.textContent = `${pad(current() + 1)} / ${pad(items.length)}`;
    buttons[0].disabled = track.scrollLeft <= 2;
    buttons[1].disabled = track.scrollLeft >= max() - 2;
  };
  track.addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  update();

  buttons.forEach((button) => button.addEventListener("click", () => {
    const x = track.scrollLeft;
    const left = Number(button.dataset.dir) > 0
      ? stops().find((s) => s > x + 8) ?? max()
      : stops().reverse().find((s) => s < x - 8) ?? 0;
    track.scrollTo({ left, behavior: calm.matches ? "auto" : "smooth" });
  }));

  let startX = null;
  let startLeft = 0;
  track.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    startX = e.clientX;
    startLeft = track.scrollLeft;
    track.setPointerCapture(e.pointerId);
    track.classList.add("is-dragging");
  });
  track.addEventListener("pointermove", (e) => {
    if (startX !== null) track.scrollLeft = startLeft - (e.clientX - startX);
  });
  const end = () => {
    startX = null;
    track.classList.remove("is-dragging");
  };
  track.addEventListener("pointerup", end);
  track.addEventListener("pointercancel", end);
});

// The switcher: each caption shows its image for 7 seconds, then the next one
// takes over. The orange line is the timer (its CSS animation ends the turn).
// A click jumps to that caption and restarts the clock. It waits while off
// screen or in keyboard use, and with reduced motion it only moves on click.
document.querySelectorAll(".cs-switcher").forEach((box) => {
  const tabs = [...box.querySelectorAll(".cs-tabs button")];
  const pics = [...box.querySelectorAll(".cs-stage figure")];
  const show = (i) => {
    tabs.forEach((t) => t.classList.remove("is-on"));
    void box.offsetWidth; // restarts the line, even on the same caption
    tabs.forEach((t, k) => {
      t.classList.toggle("is-on", k === i);
      t.setAttribute("aria-pressed", k === i);
      pics[k].classList.toggle("is-on", k === i);
    });
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => show(i));
    tab.addEventListener("animationend", () => show((i + 1) % tabs.length));
  });

  if (tabs.length < 2 || !("IntersectionObserver" in window)) return;
  box.classList.add("is-timed");
  new IntersectionObserver(([e]) => box.classList.toggle("is-playing", e.isIntersecting), { threshold: 0.35 }).observe(box);
});
