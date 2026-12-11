const menu = document.querySelector(".language-menu");
const toggle = document.querySelector(".nav-toggle");
const links = document.querySelector(".nav-links");
const compact = matchMedia("(max-width: 999px)");

function closeNav() {
  toggle.setAttribute("aria-expanded", "false");
}

function adaptNav() {
  toggle.hidden = !compact.matches;
  closeNav();
}

adaptNav();
compact.addEventListener("change", adaptNav);
toggle.addEventListener("click", () => {
  toggle.setAttribute("aria-expanded", toggle.getAttribute("aria-expanded") !== "true");
});
document.addEventListener("click", event => {
  if (!toggle.contains(event.target)) closeNav();
  if (!menu.contains(event.target) || event.target.closest("a")) menu.open = false;
});
document.addEventListener("focusin", event => {
  if (!toggle.contains(event.target) && !links.contains(event.target)) closeNav();
  if (!menu.contains(event.target)) menu.open = false;
});
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (menu.open) {
    menu.open = false;
    menu.querySelector("summary").focus();
  } else if (toggle.getAttribute("aria-expanded") === "true") {
    closeNav();
    toggle.focus();
  }
});

const projects = document.querySelector(".projects");
const dialog = document.querySelector(".project-dialog");
const archive = document.querySelector(".earlier");
let activeProject;

function clearDialog() {
  if (!activeProject) return;
  activeProject.append(dialog.querySelector(".case-study"));
  activeProject = null;
}

function applyHash() {
  menu.querySelectorAll("a").forEach(link => { link.hash = location.hash; });
  const target = document.getElementById(location.hash.slice(1));
  if (target && archive.contains(target)) {
    archive.open = true;
    target.scrollIntoView();
  }
  if (!dialog.showModal) return;
  const project = target?.matches(".project") ? target : null;
  if (project === activeProject) return;
  if (dialog.open) dialog.close();
  clearDialog();
  if (project) {
    activeProject = project;
    dialog.append(project.querySelector(".case-study"));
    dialog.setAttribute("aria-labelledby", project.id + "-title");
    dialog.showModal();
    dialog.scrollTop = 0;
  }
}

if (dialog.showModal) {
  projects.classList.add("interactive");

  // In the single-column gallery, warm both later previews as the second approaches.
  const nextProject = projects.querySelector(".project + .project");
  if (nextProject && "IntersectionObserver" in window) {
    const gallery = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      projects.classList.remove("defer-previews");
      gallery.disconnect();
    }, {rootMargin:"150px"});
    projects.classList.add("defer-previews");
    gallery.observe(nextProject);
  }

  projects.querySelectorAll(".preview").forEach(link => {
    link.setAttribute("aria-haspopup", "dialog");
    link.parentElement.removeAttribute("aria-labelledby");
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      history.pushState(null, "", link.hash);
      applyHash();
    });
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (dialog.open || !activeProject) return;
    const preview = activeProject.querySelector(".preview");
    clearDialog();
    history.replaceState(null, "", "#work");
    applyHash();
    preview.focus({preventScroll:true});
  });
}
window.addEventListener("hashchange", applyHash);
applyHash();

const anchors = Array.from(links.querySelectorAll("a:not(.mobile-contact)"));
const sections = anchors.map(a => document.querySelector(a.hash));
if ("IntersectionObserver" in window) {
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    const current = sections.find(section => visible.has(section));
    anchors.forEach(link => {
      if (current && link.hash === "#" + current.id) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }, {rootMargin:"-90px 0px -55% 0px"});
  sections.forEach(section => observer.observe(section));
}
