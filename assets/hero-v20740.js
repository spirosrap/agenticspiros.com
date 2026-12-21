// Race a stalled image against the alternate same-theme source.
// A partially downloaded AVIF can have dimensions long before it is ready.
const hero = document.querySelector(".hero-scene img");
const heroReady = () => hero.complete && hero.naturalWidth > 0;
// Reuse a successful small image on a quick return instead of racing it
// against a new full-size request. Cache hits must not extend the hint.
if (hero && compactArt && !lightArt) {
  const remember = () => {
    if ((!slowStart && !recoveredArt) || !hero.isConnected || !heroReady()) return;
    const small = (preferSmall ? preload.imageSrcset : alternateArt).split(" ")[0];
    const usedSmall = hero.currentSrc === new URL(small, document.baseURI).href;
    try {
      if (usedSmall) sessionStorage.setItem(artKey, Date.now() + 120000);
      else if (!usedSmall && preferSmall) sessionStorage.removeItem(artKey);
    } catch {}
  };
  if (heroReady()) remember();
  else hero.addEventListener("load", remember, {once:true});
}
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
    if (hero.currentSrc === new URL(alternateArt.split(" ")[0], document.baseURI).href) return;
    const backup = new Image();
    backup.onload = function useBackup() {
      if (!pending(useBackup)) return;
      // The original preload can hold up window.load even after the source changes.
      preload.remove();
      recoveredArt = alternateArt;
      source.srcset = alternateArt;
    };
    // A network switch can interrupt both requests. Retry the alternate file only once.
    if (!retried) backup.onerror = () => {
      retried = true;
      setTimeout(recover, 400);
    };
    hero.addEventListener("load", () => { backup.srcset = ""; }, {once:true});
    backup.srcset = alternateArt;
  };
  // Count from the preload, not the point at which the HTML reaches the picture.
  // On a slow start, give the smaller primary a head start before spending more bytes.
  const budget = preferSmall ? 1000 : connection?.downlink >= 5 && connection.rtt <= 150 ? 450 :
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
