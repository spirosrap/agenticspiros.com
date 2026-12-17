const menu = document.querySelector(".language-menu");
const toggle = document.querySelector(".nav-toggle");
const links = document.querySelector(".nav-links");
const compact = matchMedia("(max-width: 999px)");
const phone = matchMedia("(max-width: 760px)");

if (location.protocol === "file:") {
  menu.querySelectorAll("a").forEach(link => {
    link.href = new URL("index.html", link.href).href;
  });
}

function closeNav() {
  toggle.setAttribute("aria-expanded", "false");
}

function adaptNav() {
  const nav = toggle.parentElement;
  const focused = document.activeElement;
  const changingMenu = toggle.hidden === compact.matches;
  if (changingMenu) {
    // Keep the disclosure and its links together in the visible Tab order.
    if (compact.matches) nav.append(toggle, links);
    else nav.prepend(toggle, links);
    toggle.hidden = !compact.matches;
    closeNav();
  }

  // Contact moves into the menu at a narrower breakpoint.
  if (focused.matches(".mobile-contact") && !phone.matches) {
    nav.querySelector(".nav-contact").focus({preventScroll:true});
  } else if (focused.matches(".nav-contact") && phone.matches) {
    toggle.focus({preventScroll:true});
  } else if (changingMenu && (focused === toggle || links.contains(focused))) {
    const desktop = focused === toggle ? links.querySelector("a") : focused;
    (compact.matches ? toggle : desktop).focus({preventScroll:true});
  }
}

adaptNav();
compact.addEventListener("change", adaptNav);
phone.addEventListener("change", adaptNav);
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

// Once per initial view, race a stalled image against its smallest same-theme source.
// A partially downloaded AVIF can have dimensions long before it is ready.
const hero = document.querySelector(".hero-scene img");
const heroReady = () => hero.complete && hero.naturalWidth > 0;
if (hero && !heroReady() && !lightArt) {
  const pending = () => hero.isConnected && !heroReady() &&
    !document.hidden && phone.matches === mobile && hero.getBoundingClientRect().bottom > 0;
  const recover = () => {
    clearTimeout(timer);
    hero.removeEventListener("error", recover);
    if (!pending()) return;
    const source = hero.parentElement.querySelector(mobile ? "source[type][media]" : "source[type]:not([media])");
    if (!source) return;
    const small = source.srcset.split(",")[0];
    if (hero.currentSrc === new URL(small.split(" ")[0], document.baseURI).href) return;
    const backup = new Image();
    backup.onload = () => {
      if (!pending()) return;
      // The original preload can hold up window.load even after the source changes.
      preload.remove();
      source.srcset = small;
    };
    hero.addEventListener("load", () => { backup.srcset = ""; }, {once:true});
    backup.srcset = small;
  };
  const timer = setTimeout(recover, 1000);
  // A failed preload can finish before this script runs.
  if (hero.complete) recover();
  else {
    hero.addEventListener("error", recover, {once:true});
    hero.addEventListener("load", () => {
      clearTimeout(timer);
      hero.removeEventListener("error", recover);
    }, {once:true});
  }
}

const themeButton = document.querySelector(".theme-toggle");

function labelThemeButton() {
  const next = document.documentElement.dataset.theme === "day" ? "dusk" : "day";
  themeButton.setAttribute("aria-label", themeButton.dataset[next]);
  themeButton.title = themeButton.dataset[next];
}

themeButton.hidden = false;
labelThemeButton();
themeButton.addEventListener("click", () => {
  const root = document.documentElement;
  const next = root.dataset.theme === "day" ? "dusk" : "day";
  const picture = document.getElementById(next).content.cloneNode(true);
  document.querySelector(".hero-scene picture").replaceWith(picture);
  root.dataset.theme = next;
  labelThemeButton();
  try { localStorage.setItem("portfolio-theme", next); } catch {}
});

function startClock() {
  const clock = document.querySelector(".local-time time");
  const localTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Athens", hour: "2-digit", minute: "2-digit"
  });
  let clockTimer;
  function showTime() {
    clearTimeout(clockTimer);
    if (document.hidden) return;
    const now = new Date();
    clock.dateTime = now.toISOString();
    clock.textContent = localTime.format(now);
    clockTimer = setTimeout(showTime, 60000 - now.getTime() % 60000);
  }
  document.addEventListener("visibilitychange", showTime);
  showTime();
}

// Leave the main thread free to display the illustration before starting the clock.
function onClockLoad() {
  clearTimeout(clockStart);
  requestAnimationFrame(() => setTimeout(startClock, 0));
}
const clockStart = setTimeout(() => {
  window.removeEventListener("load", onClockLoad);
  startClock();
}, 500);
window.addEventListener("load", onClockLoad, {once:true});

const projects = document.querySelector(".projects");
const dialog = document.querySelector(".project-dialog");
const archive = document.querySelector(".earlier");
const cases = Array.from(projects.querySelectorAll(".project"));
const position = dialog.querySelector(".dialog-position");
let activeProject;
let opener;

function clearDialog() {
  if (!activeProject) return;
  activeProject.append(dialog.querySelector(".case-study"));
  activeProject = null;
}

function applyHash() {
  menu.querySelectorAll("a").forEach(link => { link.hash = location.hash; });
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches(".qa-sample")) target.open = true;
  if (target && archive.contains(target)) {
    archive.open = true;
    target.scrollIntoView();
  }
  if (!dialog.showModal) return;
  const project = target?.matches(".project") ? target : null;
  if (project === activeProject) return;
  if (!project && dialog.open) dialog.close();
  clearDialog();
  if (project) {
    activeProject = project;
    dialog.append(project.querySelector(".case-study"));
    dialog.setAttribute("aria-labelledby", project.id + "-title");
    position.textContent = (cases.indexOf(project) + 1) + " / " + cases.length;
    if (!dialog.open) {
      opener = project.querySelector(".preview");
      opener.focus({preventScroll:true});
      dialog.showModal();
    }
    dialog.scrollTop = 0;
  }
}

function showAdjacent(step) {
  const index = (cases.indexOf(activeProject) + step + cases.length) % cases.length;
  history.replaceState(null, "", "#" + cases[index].id);
  applyHash();
}

if (dialog.showModal) {
  dialog.querySelectorAll("[data-step]").forEach(button => {
    button.addEventListener("click", () => showAdjacent(Number(button.dataset.step)));
  });
  dialog.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    showAdjacent(event.key === "ArrowLeft" ? -1 : 1);
  });
  projects.classList.add("interactive");

  // Keep offscreen covers out of the initial download. Their picture elements
  // reserve space, so observing them doesn't depend on the images loading.
  if ("IntersectionObserver" in window && !location.hash) {
    const covers = projects.querySelectorAll(".preview-image");
    const gallery = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const cover = entry.target;
        gallery.unobserve(cover);
        // A font swap can push a barely visible cover below the fold.
        if (mobile && document.fonts?.status === "loading") {
          document.fonts.ready.then(() => {
            if (cover.classList.contains("pending")) gallery.observe(cover);
          });
        } else {
          cover.classList.remove("pending");
        }
      }
    });
    covers.forEach(cover => {
      cover.classList.add("pending");
      gallery.observe(cover);
    });
    // Let native lazy loading look ahead as soon as the visitor starts scrolling.
    window.addEventListener("scroll", () => {
      gallery.disconnect();
      covers.forEach(cover => cover.classList.remove("pending"));
    }, {once:true, passive:true});
  }

  projects.querySelectorAll(".preview").forEach(link => {
    link.setAttribute("aria-haspopup", "dialog");
    link.parentElement.removeAttribute("aria-labelledby");
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      history.pushState(null, "", "#" + link.parentElement.id);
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
    // The close event can arrive after the visitor has followed another link.
    if (location.hash !== "#" + activeProject.id) {
      applyHash();
      return;
    }
    clearDialog();
    history.replaceState(null, "", "#work");
    applyHash();
    // Native dialog focus restoration can precede this asynchronous close event.
    if (document.activeElement === document.body) opener.focus({preventScroll:true});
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
  }, {rootMargin:"-100px 0px -55% 0px"});
  sections.forEach(section => observer.observe(section));
}
