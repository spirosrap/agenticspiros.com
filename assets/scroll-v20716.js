(() => {
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.altKey || event.shiftKey || !motion.matches) return;
    const link = event.target.closest('a[href^="#"]:not([target],[download])');
    const target = link && document.getElementById(link.hash.slice(1));
    if (!target?.matches("section, body")) return;

    // Let the mobile browser settle its toolbar along with the top anchor.
    if (target.id === "top" && matchMedia("(pointer: coarse)").matches) return;

    // Let native fragment navigation resolve :target, focus, history and
    // scroll padding. Animate to that position before the next paint.
    event.preventDefault();
    const begin = performance.now();
    const start = scrollY;
    location.assign(link.hash);
    const distance = scrollY - start;
    if (Math.abs(distance) < 2) return;

    const duration = Math.min(200, 10 * Math.sqrt(Math.abs(distance)));
    const controller = new AbortController();
    const stop = () => controller.abort();
    for (const type of ["pointerdown", "touchstart", "wheel", "keydown", "pagehide", "popstate"]) {
      window.addEventListener(type, stop, {passive:true, signal:controller.signal});
    }

    function tick() {
      if (controller.signal.aborted) return;
      const t = motion.matches ? Math.min(1, (performance.now() - begin) / duration) : 1;
      scrollTo(0, start + distance * t * t * (3 - 2 * t));
      if (t < 1) requestAnimationFrame(tick);
      else stop();
    }
    tick();
  });
})();
