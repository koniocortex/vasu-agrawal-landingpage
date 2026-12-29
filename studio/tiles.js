// studio baagh: work tiles, on the homepage and the Work page.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Work tiles fade and drift up once, after their image is ready to show
  document.documentElement.classList.add("has-motion");
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    const show = () => e.target.classList.add("is-seen");
    e.target.querySelector("img").decode().then(show, show);
  }), { rootMargin: "0px 0px -12% 0px" });
  document.querySelectorAll(".h-tile").forEach((t) => io.observe(t));
})();
