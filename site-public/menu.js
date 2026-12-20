(() => {
  const button = document.querySelector(".menu-toggle");
  const nav = document.getElementById("menu-site");
  if (!button || !nav) return;

  const mobile = window.matchMedia("(max-width: 40rem)");
  const firstLink = nav.querySelector("a[href]");
  const expanded = () => button.getAttribute("aria-expanded") === "true";

  function setOpen(open) {
    button.setAttribute("aria-expanded", String(open));
    nav.hidden = mobile.matches && !open;
  }

  function resize() {
    const focusInNav = nav.contains(document.activeElement);
    const focusOnButton = document.activeElement === button;
    button.hidden = !mobile.matches;
    setOpen(false);
    if (mobile.matches && focusInNav) button.focus();
    if (!mobile.matches && focusOnButton) firstLink?.focus();
  }

  button.addEventListener("click", () => setOpen(!expanded()));
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !mobile.matches || !expanded()) return;
    setOpen(false);
    button.focus();
  });

  nav.addEventListener("click", (event) => {
    const link = event.target.closest("a[href^='#']");
    if (!link || !mobile.matches) return;
    setOpen(false);
    document.getElementById(link.hash.slice(1))?.focus({ preventScroll: true });
  });

  mobile.addEventListener("change", resize);
  resize();
})();
