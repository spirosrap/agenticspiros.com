// Race a stalled image against the alternate same-theme source.
// A partially downloaded AVIF can have dimensions long before it is ready.
const hero = document.querySelector(".hero-scene img");
const smallURL = () => new URL(sources[0].split(" ")[0], document.baseURI).href;
const heroReady = () => hero.complete && hero.naturalWidth > 0;
// Reuse a successful small image on a quick return instead of racing it
// against a new full-size request. Cache hits must not extend the hint.
if (hero && compactArt && !lightArt) {
  const remember = () => {
    if ((!slowStart && !recoveredArt) || !hero.isConnected || !heroReady()) return;
    const usedSmall = hero.currentSrc === smallURL();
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
    // A pending image may have no currentSrc. After an error, trust the actual selection.
    const backupArt = hero.currentSrc ? sources[hero.currentSrc === smallURL() ? 1 : 0] : alternateArt;
    const backup = new Image();
    backup.onload = function useBackup() {
      if (!pending(useBackup)) return;
      // The original preload can hold up window.load even after the source changes.
      preload.remove();
      recoveredArt = backupArt;
      source.srcset = backupArt;
    };
    // A network switch can interrupt both requests. Retry the alternate file only once.
    if (!retried) backup.onerror = () => {
      retried = true;
      setTimeout(recover, 400);
    };
    hero.addEventListener("load", () => { backup.srcset = ""; }, {once:true});
    backup.srcset = backupArt;
  };
  // Count from the preload, not the point at which the HTML reaches the picture.
  // Give a small primary a full second before racing it against a larger file.
  let budget = 1000;
  if (!smallFirst) {
    if (connection?.downlink >= 5 && connection.rtt <= 150) {
      // Reported RTT can be zero even on a slow route. Check the page response too.
      const wait = pageTiming?.responseStart - pageTiming?.requestStart;
      budget = compactArt && wait > 0 && wait <= 200 ? 300 : 450;
    } else if (connection?.downlink > 2 && connection.rtt <= 200) {
      budget = 600;
    }
  }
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
