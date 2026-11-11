// Case study motion. One scroll loop drives everything:
//   [data-split]    title words rise in on load
//   [data-expand]   hero grows from the column to full bleed (sets --p)
//   [data-parallax] element drifts at a rate relative to the scroll
//   [data-words]    words light up as the line passes through the viewport
//   [data-count]    numbers count up when they come into view
//   [data-hscroll]  section pins and scrolls its track sideways
//   [data-rise]     fades up once on entering
// With reduced motion, only the static layout is used.

(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wide = matchMedia("(min-width: 901px)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const $$ = (s) => [...document.querySelectorAll(s)];

  // Split words into spans. Keeps inline elements (like <em>) intact.
  function splitWords(el, wrap) {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) return frag.append(part);
            frag.append(wrap(part, i++));
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) {
          walk(child);
        }
      });
    };
    walk(el);
    return i;
  }

  // Title: word masks
  $$("[data-split]").forEach((el) => {
    if (reduce) return;
    el.setAttribute("aria-label", el.textContent.trim());
    splitWords(el, (word, i) => {
      const w = document.createElement("span");
      w.className = "w";
      w.setAttribute("aria-hidden", "true");
      w.innerHTML = `<span style="--i:${i}"></span>`;
      w.firstChild.textContent = word;
      return w;
    });
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("is-split")));
  });

  // Statement: words that light up
  const lines = $$("[data-words]").map((el) => {
    const words = [];
    if (!reduce) {
      splitWords(el, (word) => {
        const s = document.createElement("span");
        s.className = "wd";
        s.textContent = word;
        words.push(s);
        return s;
      });
    }
    return { el, words };
  });

  // Rise on enter, and count-ups
  if (!reduce && "IntersectionObserver" in window) {
    root.classList.add("has-motion");
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-in");
        io.unobserve(e.target);
      }),
      { rootMargin: "0px 0px -12% 0px" }
    );
    $$("[data-rise]").forEach((el) => io.observe(el));

    const counter = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        counter.unobserve(e.target);
        const end = +e.target.dataset.count;
        const start = performance.now();
        const tick = (now) => {
          const t = clamp((now - start) / 1600);
          const eased = 1 - Math.pow(1 - t, 4);
          e.target.textContent = Math.round(end * eased);
          if (t < 1) requestAnimationFrame(tick);
        };
        e.target.textContent = "0";
        requestAnimationFrame(tick);
      }),
      { threshold: 0.6 }
    );
    $$("[data-count]").forEach((el) => counter.observe(el));
  }

  const progress = document.querySelector(".cs-progress");
  const expands = $$("[data-expand]");
  const drifters = $$("[data-parallax]").map((el) => ({ el, rate: +el.dataset.parallax }));
  const runs = $$("[data-hscroll]").map((el) => ({
    el,
    track: el.querySelector(".cs-hscroll-track"),
    distance: 0,
  }));

  // Size each sideways run: its height is the track overflow plus one screen
  function measure() {
    runs.forEach((r) => {
      if (!wide.matches || reduce) {
        r.el.style.height = "";
        r.track.style.transform = "";
        return;
      }
      r.distance = Math.max(0, r.track.scrollWidth - innerWidth);
      r.el.style.height = `${r.distance + innerHeight}px`;
    });
  }

  function frame() {
    const vh = innerHeight;
    const max = document.documentElement.scrollHeight - vh;
    if (progress) progress.style.setProperty("--read", max > 0 ? scrollY / max : 0);

    if (reduce) return;

    expands.forEach((el) => {
      const top = el.getBoundingClientRect().top;
      // 0 while the hero's top is low on screen, 1 once it reaches the top
      el.style.setProperty("--p", clamp(1 - top / (vh * 0.75)).toFixed(4));
    });

    drifters.forEach(({ el, rate }) => {
      const r = (el.parentElement || el).getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) return;
      const offset = (r.top + r.height / 2 - vh / 2) * rate;
      el.style.transform = `translate3d(0, ${(-offset).toFixed(1)}px, 0)`;
    });

    lines.forEach(({ el, words }) => {
      if (!words.length) return;
      const r = el.getBoundingClientRect();
      // Lights from when the line's top is at 85% of the screen to when its bottom reaches 45%
      const t = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.4));
      const lit = Math.round(t * words.length);
      words.forEach((w, i) => w.classList.toggle("is-lit", i < lit));
    });

    runs.forEach((r) => {
      if (!r.distance) return;
      const top = r.el.getBoundingClientRect().top;
      const x = clamp(-top / r.distance) * r.distance;
      r.track.style.transform = `translate3d(${-x.toFixed(1)}px, 0, 0)`;
    });
  }

  let queued = false;
  const request = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      frame();
    });
  };

  measure();
  frame();
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", () => {
    measure();
    request();
  });
  // Images change the track width once they load
  addEventListener("load", () => {
    measure();
    request();
  });
})();
