// studio baagh homepage: services, contact form, and the scroll effects.
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Services: a clip follows the cursor over each row, clicking opens the row
  const list = document.querySelector(".h-services > ul");
  const rows = [...list.children];
  const btn = (row) => row.querySelector("h3 button");
  const isOpen = (row) => btn(row).getAttribute("aria-expanded") === "true";
  let hovered = null;
  const show = () => rows.forEach((r) => {
    const clip = r.querySelector(".h-clip");
    const on = r === hovered || isOpen(r);
    r.classList.toggle("is-on", on);
    if (!on) clip.pause();
    else if (!calm) clip.play().catch(() => {});
  });

  // Beside the cursor, on whichever side has room, always inside the window
  const at = { x: 0, y: 0 };
  const to = { x: 0, y: 0 };
  let frame = 0;
  const place = () => {
    list.style.setProperty("--x", `${at.x.toFixed(1)}px`);
    list.style.setProperty("--y", `${at.y.toFixed(1)}px`);
  };
  const glide = () => {
    at.x += (to.x - at.x) * 0.18;
    at.y += (to.y - at.y) * 0.18;
    place();
    frame = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) > 0.5 ? requestAnimationFrame(glide) : 0;
  };
  const aim = (x, y, jump) => {
    const size = parseFloat(getComputedStyle(rows.find((r) => !isOpen(r)).querySelector(".h-clip")).width);
    const right = x + 28;
    to.x = right + size <= innerWidth - 16 ? right : Math.max(16, x - 28 - size);
    to.y = Math.max(80, Math.min(y - size / 2, innerHeight - size - 16));
    if (jump || calm) { Object.assign(at, to); place(); } else if (!frame) frame = requestAnimationFrame(glide);
  };

  rows.forEach((r) => {
    r.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      aim(e.clientX, e.clientY, !hovered);
      hovered = r;
      show();
    });
    btn(r).addEventListener("focus", () => {
      if (!btn(r).matches(":focus-visible")) return;
      const box = btn(r).getBoundingClientRect();
      aim(box.left + box.width / 2, box.top + box.height / 2, true);
      hovered = r;
      show();
    });
    btn(r).addEventListener("blur", () => { if (!list.matches(":hover")) { hovered = null; show(); } });
    btn(r).addEventListener("click", () => {
      const open = isOpen(r);
      rows.forEach((o) => btn(o).setAttribute("aria-expanded", o === r && !open));
      show();
    });
  });
  list.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") aim(e.clientX, e.clientY); });
  list.addEventListener("pointerleave", () => { hovered = null; show(); });
  // Fetch the clips just before the section arrives, so hover is instant
  new IntersectionObserver((entries, io) => {
    if (!entries[0].isIntersecting) return;
    if (!calm) rows.forEach((r) => { r.querySelector(".h-clip").preload = "auto"; });
    io.disconnect();
  }, { rootMargin: "600px" }).observe(list);

  // Copy the address
  document.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      b.textContent = "Copied";
      setTimeout(() => { b.textContent = "Copy"; }, 1800);
    } catch { location.href = `mailto:${b.dataset.copy}`; }
  }));

  // Contact form: posts to data-endpoint, or opens an email when there is none
  const form = document.querySelector(".h-form");
  const status = form.querySelector(".h-status");
  const { email, message } = form.elements;
  const check = (el) => {
    const ok = el.checkValidity() && el.value.trim() !== "";
    el.setAttribute("aria-invalid", !ok);
    document.getElementById(el.getAttribute("aria-describedby")).hidden = ok;
    return ok;
  };
  [email, message].forEach((el) => el.addEventListener("input", () => {
    if (el.getAttribute("aria-invalid") === "true") check(el);
  }));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const bad = [email, message].filter((el) => !check(el));
    if (bad.length) return bad[0].focus();
    const { endpoint, to } = form.dataset;
    if (!endpoint) {
      const body = `${message.value.trim()}\n\nReply to: ${email.value.trim()}`;
      location.href = `mailto:${to}?subject=${encodeURIComponent("A new project")}&body=${encodeURIComponent(body)}`;
      status.textContent = `Your email app should open with the message ready to send. If it doesn’t, write to ${to}.`;
      return;
    }
    const send = form.querySelector(".h-send");
    send.disabled = true;
    status.textContent = "Sending…";
    try {
      const res = await fetch(endpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(res.status);
      form.reset();
      status.textContent = "Thank you. We’ll get back to you soon.";
    } catch {
      status.textContent = `That didn’t send. Please try again, or write to ${to}.`;
    }
    send.disabled = false;
  });

  if (calm) {
    document.querySelectorAll("video[autoplay]").forEach((v) => { v.autoplay = false; v.pause(); });
    return;
  }

  // Work images uncover from the top, once
  document.documentElement.classList.add("has-motion");
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("is-seen");
    io.unobserve(e.target);
  }), { rootMargin: "0px 0px -12% 0px" });
  document.querySelectorAll(".h-tile").forEach((t) => io.observe(t));

  // Clients: every few seconds one logo, picked at random, gives way to one waiting
  const clients = document.querySelector(".h-clients ul");
  let last = -1;
  let inView = false;
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; }).observe(clients);
  setInterval(() => {
    if (!inView || document.hidden || clients.matches(":hover")) return;
    const all = [...clients.children];
    const shown = all.filter((li) => li.offsetParent);
    const next = all[shown.length];
    if (!next) return;
    let i;
    do { i = Math.floor(Math.random() * shown.length); } while (i === last);
    last = i;
    const old = shown[i];
    old.classList.add("is-away");
    setTimeout(() => {
      next.classList.add("is-away");
      old.replaceWith(next);
      clients.append(old); // back of the queue
      old.classList.remove("is-away");
      next.getBoundingClientRect(); // so the fade in runs
      next.classList.remove("is-away");
    }, 600);
  }, 2800);

  // Quote: split into words, then light them in step with the scroll
  const quote = document.querySelector("[data-light]");
  const walk = (node) => [...node.childNodes].forEach((c) => {
    if (c.nodeType === 1) return walk(c);
    const bits = document.createDocumentFragment();
    c.textContent.split(/(\s+)/).forEach((t) => {
      if (!t.trim()) return bits.append(t);
      const w = document.createElement("span");
      w.className = "wd";
      w.textContent = t;
      bits.append(w);
    });
    c.replaceWith(bits);
  });
  walk(quote);
  const words = [...quote.querySelectorAll(".wd")];
  let queued = false;
  const light = () => {
    queued = false;
    const { top, height } = quote.getBoundingClientRect();
    // Starts as the quote enters, done when its foot is two thirds up the window
    const p = (innerHeight * 0.85 - top) / (height + innerHeight * 0.2);
    words.forEach((w, i) => w.classList.toggle("is-lit", i / words.length < p));
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(light); } };
  light();
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
})();
