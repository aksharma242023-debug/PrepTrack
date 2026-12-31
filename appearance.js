// Runs in the head before the first stylesheet. This file never loads a workspace.
(() => {
  const key = "preptrack.appearance";
  const modes = ["light", "dark", "system"];
  const palettes = ["olive", "graphite", "lavender", "ocean", "amber"];
  const defaults = { mode: "light", palette: "olive" };
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  const root = document.documentElement;
  let panel;

  function readPreferences() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (modes.includes(saved?.mode) && palettes.includes(saved?.palette)) {
        return { mode: saved.mode, palette: saved.palette };
      }
    } catch {
      // Private browsing or unreadable preferences should never block startup.
    }
    return defaults;
  }

  let preferences = readPreferences();

  function apply() {
    const { mode, palette } = preferences;
    root.dataset.theme = mode === "system" ? (system.matches ? "dark" : "light") : mode;
    root.dataset.palette = palette;
    if (!panel) return;

    for (const radio of panel.querySelectorAll("input")) {
      radio.checked = preferences[radio.name] === radio.value;
    }
    // A tab icon is a separate SVG document. Copy the shared paths and their colours.
    const colors = getComputedStyle(root);
    const surface = colors.getPropertyValue("--sidebar").trim();
    const mark = document.getElementById("pt-mark");
    const paint = ["--mark-base", "--mark-ink", "--mark-flash"]
      .map(name => name + ":" + colors.getPropertyValue(name)).join(";");
    const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1060 1060" style="${paint}">${mark.outerHTML}</svg>`;
    document.getElementById("tab-icon").href = "data:image/svg+xml," + encodeURIComponent(icon);
    document.querySelector('meta[name="theme-color"]').content = surface;
  }

  function choose(next) {
    preferences = next;
    apply();
    const status = document.getElementById("appearance-status");
    try {
      localStorage.setItem(key, JSON.stringify(preferences));
      status.textContent = "";
    } catch {
      status.textContent = "Appearance changed for this page only. Browser storage is unavailable.";
    }
  }

  apply();
  system.addEventListener("change", () => {
    if (preferences.mode === "system") apply();
  });
  document.addEventListener("DOMContentLoaded", () => {
    panel = document.getElementById("appearance");
    panel.addEventListener("change", ({ target }) => {
      choose({ ...preferences, [target.name]: target.value });
    });
    document.getElementById("reset-appearance").addEventListener("click", () => choose(defaults));
    apply();
  });
})();
