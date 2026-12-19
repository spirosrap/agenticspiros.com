// Race a stalled image against its smallest same-theme source.
// A partially downloaded AVIF can have dimensions long before it is ready.
const hero = document.querySelector(".hero-scene img");
const heroReady = () => hero.complete && hero.naturalWidth > 0;
if (hero && !heroReady() && !lightArt) {
  const pending = resume => {
    if (!hero.isConnected || heroReady() || matchMedia("(max-width: 760px)").matches !== mobile) return false;
    if (document.hidden) {
      document.addEventListener("visibilitychange", resume, {once:true});
      return false;
    }
    return hero.getBoundingClientRect().bottom > 0;
  };
  let retried = false;
  const recover = () => {
    clearTimeout(timer);
    hero.removeEventListener("error", recover);
    if (!pending(recover)) return;
    if (!navigator.onLine) {
      window.addEventListener("online", recover, {once:true});
      return;
    }
    const source = hero.parentElement.querySelector(mobile ? "source[type][media]" : "source[type]:not([media])");
    if (!source) return;
    const small = source.srcset.split(",")[0];
    if (hero.currentSrc === new URL(small.split(" ")[0], document.baseURI).href) return;
    const backup = new Image();
    backup.onload = function useBackup() {
      if (!pending(useBackup)) return;
      // The original preload can hold up window.load even after the source changes.
      preload.remove();
      source.srcset = small;
    };
    // A network switch can interrupt both requests. Retry the small file only once.
    if (!retried) backup.onerror = () => {
      retried = true;
      setTimeout(recover, 400);
    };
    hero.addEventListener("load", () => { backup.srcset = ""; }, {once:true});
    backup.srcset = small;
  };
  // Count from the preload, not the point at which the HTML reaches the picture.
  const budget = connection?.downlink >= 5 && connection.rtt <= 150 ? 450 :
    connection?.downlink > 2 && connection.rtt <= 200 ? 600 : 1000;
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
