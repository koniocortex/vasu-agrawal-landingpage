// Local preview: swap the layout of any section, or shuffle the whole page.
// The mix lives in the address, so a link to it can be copied and shared.
(() => {
  const slots = [...document.querySelectorAll("[data-slot]")];
  const url = new URL(location.href);
  const asked = (url.searchParams.get("mix") || "").split(",");
  const bleed = ["full", "pair"];
  const options = slots.map((s) => [...s.querySelectorAll(":scope > template")]);
  const mix = slots.map((s, i) =>
    options[i].some((t) => t.dataset.layout === asked[i]) ? asked[i] : s.dataset.default);

  const go = (next, at) => {
    url.searchParams.set("mix", next.join(","));
    url.hash = "";
    sessionStorage.setItem("preview-at", at);
    location.replace(url);
  };

  slots.forEach((slot, i) => {
    const chosen = options[i].find((t) => t.dataset.layout === mix[i]);
    const bar = document.createElement("div");
    bar.className = "pv-bar";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", `Layout for ${slot.dataset.title}`);
    options[i].forEach((t) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = t.dataset.name.replace(/^(Numbers|Quote), /, "");
      b.setAttribute("aria-pressed", t === chosen);
      b.addEventListener("click", () => go(mix.map((m, k) => (k === i ? t.dataset.layout : m)), i));
      bar.append(b);
    });
    const holder = document.createElement("div");
    holder.className = "pv-holder";
    holder.append(bar);
    slot.before(holder);
    slot.replaceWith(chosen.content.cloneNode(true));
  });

  const dock = document.createElement("div");
  dock.className = "pv-dock";
  dock.innerHTML = '<a href="./">Library</a><button type="button" data-do="shuffle">Shuffle</button><button type="button" data-do="reset">Reset</button><button type="button" data-do="copy">Copy this mix</button>';
  document.body.append(dock);
  dock.addEventListener("click", async (e) => {
    const act = e.target.dataset.do;
    if (act === "shuffle") {
      let last;
      const next = options.map((o, i) => {
        const all = o.map((t) => t.dataset.layout);
        const fresh = all.filter((l) => l !== last && !(bleed.includes(l) && bleed.includes(last)));
        const pool = fresh.filter((l) => l !== mix[i]);
        const from = pool.length ? pool : fresh.length ? fresh : all;
        last = from[Math.floor(Math.random() * from.length)];
        return last;
      });
      go(next, -1);
    }
    if (act === "reset") go(slots.map((s) => s.dataset.default), -1);
    if (act === "copy") {
      const text = `${window.PROJECT}: ${mix.join(", ")}`;
      try {
        await navigator.clipboard.writeText(text);
        e.target.textContent = "Copied";
        setTimeout(() => { e.target.textContent = "Copy this mix"; }, 1500);
      } catch { prompt("Copy this mix", text); }
    }
  });

  // Return to the section that was just changed
  const at = sessionStorage.getItem("preview-at");
  sessionStorage.removeItem("preview-at");
  if (at !== null && at >= 0) {
    history.scrollRestoration = "manual";
    addEventListener("load", () => {
      const y = document.querySelectorAll(".pv-holder")[at].getBoundingClientRect().top + scrollY;
      scrollTo({ top: y - 90, behavior: "instant" });
    });
  }
})();
