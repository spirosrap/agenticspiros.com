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

const themeButton = document.querySelector(".theme-toggle");

function labelThemeButton() {
  const next = document.documentElement.dataset.theme === "day" ? "dusk" : "day";
  themeButton.setAttribute("aria-label", themeButton.dataset[next]);
  themeButton.title = themeButton.dataset[next];
}

themeButton.hidden = false;
labelThemeButton();
function changeTheme() {
  const root = document.documentElement;
  const next = root.dataset.theme === "day" ? "dusk" : "day";
  const picture = document.getElementById(next).content.cloneNode(true);
  document.querySelector(".hero-scene picture").replaceWith(picture);
  root.dataset.theme = next;
  labelThemeButton();
  try { localStorage.setItem("portfolio-theme", next); } catch {}
}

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
    // The screenshots can be above the fold on desktop. Let the skyline
    // finish first, but never wait indefinitely for a stalled request.
    covers.forEach(cover => cover.classList.add("pending"));
    const skyline = document.querySelector(".hero-scene img");
    const observe = () => {
      clearTimeout(deadline);
      skyline?.removeEventListener("load", observe);
      for (const cover of covers) {
        if (cover.classList.contains("pending")) gallery.observe(cover);
      }
    };
    const deadline = setTimeout(observe, 1500);
    if (!skyline || (skyline.complete && skyline.naturalWidth)) observe();
    else skyline.addEventListener("load", observe, {once:true});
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

(() => {
  const links = document.querySelector('#contact .contact-links');
  if (!links || !('IntersectionObserver' in window)) return;
  const allowed = matchMedia('(min-width:1200px) and (prefers-reduced-motion:no-preference)');
  function finish() {
    links.dataset.flight = 'done';
    allowed.removeEventListener('change', finish);
    links.removeEventListener('animationend', onEnd);
  }
  function onEnd(event) {
    if (event.animationName === 'flight') finish();
  }
  // The dotted line ends 40px above the row of buttons.
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    if (!allowed.matches) return finish();
    allowed.addEventListener('change', finish);
    links.addEventListener('animationend', onEnd);
    links.dataset.flight = 'flying';
  }, {rootMargin:'0px 0px 40px'});
  links.dataset.flight = 'waiting';
  observer.observe(links);
})();

// Track the same picture as image recovery, including responsive source changes.
function livingHarbour(scene) {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const dial = document.createElement("span");
  const sun = document.createElement("button");
  const stars = document.createElement("div");
  dial.className = "solar-dial";
  dial.hidden = true;
  sun.type = "button";
  sun.className = "solar-switch";
  sun.innerHTML = '<span aria-hidden="true" class="solar-ring">' + themeButton.innerHTML + '</span>';
  dial.append(sun);
  stars.className = "skyfield";
  stars.setAttribute("aria-hidden", "true");
  // Use the same sky on every visit and keep the stars clear of the text.
  let seed = 443;
  const rand = () => ((seed = Math.imul(16807, seed) >>> 0) / 4294967296);
  for (let i = 0; i < 56; i++) {
    const star = document.createElement("i");
    const right = i % 3 === 0;
    const x = right ? 85 + rand() * 15 : 31 + rand() * 44;
    const y = 3 + rand() * (right ? 22 : Math.min(34, 7 + (x - 31) * .8));
    star.style.cssText = `left:${x}%;top:${y}%;--glint:${rand() * .53 + .25};--offset:${-rand() * 4}s`;
    stars.append(star);
  }
  scene.append(stars, dial);
  const water = createWater(scene, reduced);
  let img, visible = false, changing = false;

  function fit() {
    if (!img.complete || !img.naturalWidth) {
      // Hiding the dial mid-swap would drop keyboard focus on the floor.
      if (img.complete && document.activeElement !== sun) dial.hidden = true;
      water();
      return;
    }
    const parent = scene.getBoundingClientRect();
    const box = img.getBoundingClientRect();
    const [px, py] = getComputedStyle(img).objectPosition.split(" ").map(parseFloat);
    const zoom = Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight);
    const w = img.naturalWidth * zoom, h = img.naturalHeight * zoom;
    const ox = (box.width - w) * px / 100, oy = (box.height - h) * py / 100;
    const phone = img.currentSrc.includes("mobile");
    const day = root.dataset.theme === "day";
    // Disk bounds in the original artwork: image width/height, x/y, disk width/height.
    const [iw, ih, x, y, dw, dh] = phone
      ? (day ? [768,392,345,55,154,146] : [768,442,289,135,132,130])
      : (day ? [1920,711,1152,101,282,268] : [1920,725,1134,223,218,214]);
    const width = dw * w / iw, height = dh * h / ih;
    const left = box.left - parent.left + ox + x * w / iw;
    const top = box.top - parent.top + oy + y * h / ih;
    const sky = stars.getBoundingClientRect();
    Object.assign(dial.style, {left:left+"px", top:top+"px", width:width+"px", height:height+"px"});
    if (!day) {
      stars.style.setProperty("--sun-radius", width / 2 + 12 + "px");
      stars.style.setProperty("--star-x", parent.left - sky.left + left + width / 2 + "px");
      stars.style.setProperty("--star-y", parent.top - sky.top + top + height / 2 + "px");
    }
    dial.hidden = left < 0 || left > parent.width || top + height < 32 ||
      (!phone && left + width / 2 < parent.width * .55);
    water(visible && !document.hidden ? {img, box, parent, w, h, ox, oy, phone, day} : null);
  }

  const sizes = new ResizeObserver(fit);
  function bind() {
    if (img) {
      sizes.unobserve(img);
      img.removeEventListener("load", fit);
      img.removeEventListener("error", fit);
    }
    sun.title = themeButton.title;
    sun.setAttribute("aria-label", sun.title);
    img = scene.querySelector("picture img");
    sizes.observe(img);
    img.addEventListener("load", fit);
    img.addEventListener("error", fit);
    fit();
  }
  bind();
  sizes.observe(scene);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    scene.classList.toggle("still", !visible);
    fit();
  }).observe(scene);
  reduced.addEventListener("change", fit);
  document.addEventListener("visibilitychange", fit);
  scene.addEventListener("pointermove", event => {
    if (reduced.matches || event.pointerType !== "mouse" || root.dataset.theme === "day") return;
    stars.style.setProperty("--dx", (event.clientX / innerWidth - .5) * 20 + "px");
    stars.style.setProperty("--dy", (event.clientY / innerHeight - .5) * 10 + "px");
  }, {passive:true});

  function switchScene() {
    changeTheme();
    bind();
  }
  function toggleScene() {
    if (changing) return;
    if (reduced.matches || !document.startViewTransition || dial.hidden || !visible) {
      switchScene();
      return;
    }
    const b = sun.firstElementChild.getBoundingClientRect();
    root.style.setProperty("--sun-x", b.left + b.width / 2 + "px");
    root.style.setProperty("--sun-y", b.top + b.height / 2 + "px");
    changing = true;
    const transition = document.startViewTransition(async () => {
      switchScene();
      // Do not hold the snapshot open for a slow or failed download.
      await Promise.race([img.decode().catch(() => {}), new Promise(done => setTimeout(done, 450))]);
      fit();
    });
    transition.finished.finally(() => { changing = false; });
  }
  sun.addEventListener("click", toggleScene);
  themeButton.addEventListener("click", toggleScene);
}

function createWater(scene, reduced) {
  const water = document.createElement('canvas');
  const still = document.createElement('canvas');
  const ctx = water.getContext('2d');
  const source = still.getContext('2d');
  if (!ctx || !source) return () => {};
  water.className = 'harbour-water';
  water.setAttribute('aria-hidden', 'true');
  water.style.cssText = 'position:absolute;z-index:-1;order:2;pointer-events:none;display:none';
  scene.append(water);

  let frame, wake, last = 0, scale, pad, day;
  const stop = () => {
    cancelAnimationFrame(frame);
    water.style.display = 'none';
    wake = null;
  };

  function paint(now) {
    frame = requestAnimationFrame(paint);
    if (now - last < 40) return;
    last = now;
    const t = now / 1000;
    const { width, height } = water;
    ctx.clearRect(0, 0, width, height);
    // Adjacent fine bands drift at different speeds. The shore stays still.
    const band = Math.max(1, Math.round(scale * 1.25));
    for (let y = 0; y < height; y += band) {
      const depth = y / height;
      const row = y / scale;
      const swell = Math.sin(t * 1.62 + row * .27) + .54 * Math.sin(row * 1.09 - t * 2.16);
      const dx = swell * scale * (1.25 + depth * 3.05);
      const dy = scale * Math.sin(t * 1.48 - row * .42) * (.28 + depth * .59);
      ctx.globalAlpha = .86 * Math.min(1, depth * 6);
      ctx.drawImage(still, pad + dx, pad + y + dy, width, band, 0, y, width, band);
    }
    if (!wake) return;
    const age = (now - wake.start) / 1400;
    if (age >= 1) {
      wake = null;
      return;
    }
    ctx.lineWidth = scale;
    ctx.strokeStyle = day ? '#167d90' : '#ffd396';
    for (let n = 0; n < 3; n++) {
      const r = (age - .11 * n) * 100 * scale;
      if (r <= 0) break;
      ctx.globalAlpha = .58 * (1 - age) ** 2;
      ctx.beginPath();
      ctx.ellipse(wake.x, wake.y, r, r * .18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function fit(art) {
    stop();
    if (!art || reduced.matches) return;
    const {img, box, parent, w, h, ox, oy, phone} = art;
    day = art.day;
    const x = phone ? 0 : Math.floor(box.width * .36);
    const y = Math.ceil(oy + h * (day ? .90 : .767));
    if (box.height - y < 8 || box.width < 1) return;
    const width = box.width - x, height = box.height - y;
    scale = Math.min(2, devicePixelRatio, 1500 / width);
    pad = Math.ceil(12 * scale);
    water.width = Math.ceil(width * scale);
    water.height = Math.ceil(height * scale);
    still.width = water.width + pad * 2;
    still.height = water.height + pad * 2;
    source.drawImage(img, pad + (ox - x) * scale, pad + (oy - y) * scale, w * scale, h * scale);
    // Follow the diagonal edge of the promenade, even when cover crops the image.
    if (!day) {
      const quay = (ox + w * (phone ? .40 : .60) - x) * scale;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(quay, 0);
      ctx.lineTo((ox + w - x) * scale, h * .085 * scale);
      ctx.lineTo(water.width, water.height);
      ctx.lineTo(0, water.height);
      ctx.clip();
    }
    Object.assign(water.style, {
      display: 'block', width: width + 'px', height: height + 'px',
      left: box.left - parent.left + x + 'px', top: box.top - parent.top + y + 'px',
      maskImage: phone ? 'none' : 'linear-gradient(to right,transparent,black 31%,black 95%,transparent)'
    });
    frame = requestAnimationFrame(paint);
  }

  function disturb(event) {
    if (water.style.display === 'none' || event.target.closest('a,button,summary')) return;
    const start = performance.now();
    if (event.type === 'pointermove' && (event.pointerType !== 'mouse' || (wake && start - wake.start < 850))) return;
    const rect = water.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    if (x > 0 && y > 0 && x < rect.width && y < rect.height) {
      wake = { x: x * scale, y: y * scale, start };
    }
  }

  scene.addEventListener("pointermove", disturb, {passive:true});
  scene.addEventListener("pointerdown", disturb, {passive:true});
  return fit;
}

if ("ResizeObserver" in window && "IntersectionObserver" in window) {
  livingHarbour(document.querySelector(".hero-scene"));
} else {
  themeButton.addEventListener("click", changeTheme);
}
