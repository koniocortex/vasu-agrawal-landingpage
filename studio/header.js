// Header: slides away while the page scrolls down. It returns on scrolling up,
// a moment after scrolling stops, and near the top of the page.
(() => {
  const header = document.querySelector(".site-header");
  const hide = (on) => header.classList.toggle("is-away", on);
  let last = scrollY;
  let rest = 0;
  addEventListener("scroll", () => {
    const y = Math.max(0, scrollY);
    clearTimeout(rest);
    rest = setTimeout(() => hide(false), 350);
    if (y < header.offsetHeight) hide(false);
    else if (Math.abs(y - last) < 4) return; // ignore a trembling finger
    else hide(y > last);
    last = y;
  }, { passive: true });
})();

// Menu: a full-screen dialog built from the header's own links, so each page
// keeps one list. Without script the links simply stay in the header.
(() => {
  const nav = document.querySelector(".site-header .nav");
  const button = (label, on) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "s-menu-btn";
    b.setAttribute("aria-label", label);
    b.innerHTML = '<span class="s-menu-word" aria-hidden="true"><span>Menu</span><span>Close</span></span><span class="s-menu-icon"><i></i><i></i></span>';
    b.addEventListener("click", on);
    return b;
  };

  const menu = document.createElement("dialog");
  menu.className = "s-menu";
  menu.setAttribute("aria-label", "Menu");
  menu.innerHTML = `
    <div class="nav wrap"></div>
    <ul class="s-menu-links wrap"></ul>
    <div class="s-menu-foot wrap">
      <ul><li>New Delhi</li><li>Goa</li><li>Hyderabad</li></ul>
      <p>
        <a href="mailto:hello@koniocortex.com">hello@koniocortex.com</a>
        <a href="https://www.linkedin.com/company/studio-baagh" target="_blank" rel="noopener">LinkedIn</a>
      </p>
    </div>`;

  nav.querySelectorAll(".nav-links a, .nav-cta").forEach((from, i) => {
    const a = document.createElement("a");
    a.href = from.getAttribute("href");
    if (from.hasAttribute("aria-current")) a.setAttribute("aria-current", "page");
    a.innerHTML = '<span class="s-menu-mask"><span></span></span>';
    a.querySelector(".s-menu-mask span").textContent = from.firstChild.textContent.trim();
    const li = document.createElement("li");
    li.style.setProperty("--i", i);
    li.append(a);
    menu.querySelector(".s-menu-links").append(li);
  });

  // The panel opens out of the button, and closes back into it
  let byKey = false;
  const open = button("Open menu", (e) => {
    const r = open.getBoundingClientRect();
    menu.style.setProperty("--ox", `${r.x + r.width / 2}px`);
    menu.style.setProperty("--oy", `${r.y + r.height / 2}px`);
    byKey = e.detail === 0;
    menu.showModal();
  });
  open.setAttribute("aria-haspopup", "dialog");
  const close = () => { if (menu.open) menu.close(); };
  const shut = button("Close menu", close);
  shut.autofocus = true;
  menu.querySelector(".nav").append(nav.querySelector(".s-logo").cloneNode(true), shut);
  nav.append(open);
  document.body.append(menu);

  // Leftover focus would keep the header in view while scrolling
  menu.addEventListener("close", () => { if (!byKey) open.blur(); });

  // A link within this page closes the menu, then jumps. A link to another
  // page leaves it open, so the old page doesn't flash before the new one.
  menu.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (a && a.hash && a.pathname === location.pathname) close();
  });
  addEventListener("pagehide", close);
})();
