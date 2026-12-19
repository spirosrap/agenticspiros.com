// Once per initial view, race a stalled image against its smallest same-theme source.
// A partially downloaded AVIF can have dimensions long before it is ready.
const hero = document.querySelector(".hero-scene img");
const heroReady = () => hero.complete && hero.naturalWidth > 0;
if (hero && !heroReady() && !lightArt) {
  const pending = () => hero.isConnected && !heroReady() &&
    !document.hidden && matchMedia("(max-width: 760px)").matches === mobile && hero.getBoundingClientRect().bottom > 0;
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
  // Count from the preload, not the point at which the HTML reaches the picture.
  const budget = connection?.downlink > 2 && connection.rtt <= 200 ? 600 : 1000;
  const elapsed = performance.now() - preloadStarted;
  const timer = setTimeout(recover, Math.max(0, budget - elapsed));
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
