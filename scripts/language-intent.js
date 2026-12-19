// Match the browser's hover hint for keyboard users without fetching every link they tab past.
if (HTMLScriptElement.supports?.("speculationrules")) {
  document.querySelector(".language-menu").addEventListener("focusin", event => {
    const link = event.target;
    if (!link.matches("a[hreflang]:not([aria-current]):focus-visible")) return;
    const timer = setTimeout(() => {
      const network = navigator.connection;
      if (document.hidden || !navigator.onLine || network?.saveData ||
          (network?.downlink > 0 && network.downlink <= 2) ||
          ["slow-2g", "2g", "3g"].includes(network?.effectiveType)) return;
      if (link.matches(":focus-visible")) link.dataset.prefetch = "";
    }, 250);
    link.addEventListener("blur", () => {
      clearTimeout(timer);
      delete link.dataset.prefetch;
    }, {once:true});
  });
}
