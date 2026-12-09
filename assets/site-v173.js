const languageMenu = document.querySelector(".language-menu");
const languageToggle = languageMenu.querySelector("summary");
const languageLinks = [...languageMenu.querySelectorAll("a")];
function syncLanguageLinks() {
  languageLinks.forEach(link => { link.hash = window.location.hash; });
}
syncLanguageLinks();
window.addEventListener("hashchange", syncLanguageLinks);
languageMenu.addEventListener("click", event => {
  const link = event.target.closest("a");
  if (!link) return;
  link.hash = window.location.hash;
  languageMenu.open = false;
  if (link.getAttribute("aria-current") === "page") languageToggle.focus();
});
languageMenu.addEventListener("keydown", event => {
  if (event.key !== "Escape" || !languageMenu.open) return;
  event.preventDefault();
  languageMenu.open = false;
  languageToggle.focus();
});
document.addEventListener("click", event => {
  if (languageMenu.open && !languageMenu.contains(event.target)) languageMenu.open = false;
});

const navigation = [...document.querySelectorAll('.site-nav a[href^="#"]')];
const sections = navigation.map(link => document.querySelector(link.hash));
if ("IntersectionObserver" in window) {
  document.documentElement.classList.add("js");
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.isIntersecting ? visible.add(entry.target.id) : visible.delete(entry.target.id));
    const active = sections.find(section => visible.has(section.id));
    navigation.forEach(link => {
      if (active && link.hash === "#" + active.id) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }, { rootMargin: "-20% 0px -45% 0px" });
  sections.forEach(section => observer.observe(section));
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-in");
      revealObserver.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll("[data-reveal]").forEach(element => revealObserver.observe(element));
}
