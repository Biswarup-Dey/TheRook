(() => {
  const KEY = "therook-settings-v1";
  const defaults = { theme: "classic", coordinates: true, legalHints: true, lastMove: true, animations: true };
  const themes = ["classic", "emerald", "ocean", "purple", "sunset", "midnight"];
  let settings = { ...defaults };
  try { settings = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch (_) {}
  if (!themes.includes(settings.theme)) settings.theme = defaults.theme;

  const apply = () => {
    document.body.dataset.rookTheme = settings.theme;
    document.body.classList.toggle("settings-no-coordinates", !settings.coordinates);
    document.body.classList.toggle("settings-no-legal-hints", !settings.legalHints);
    document.body.classList.toggle("settings-no-last-move", !settings.lastMove);
    document.body.classList.toggle("settings-no-animations", !settings.animations);
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (_) {}
  };
  apply();

  const modal = document.getElementById("settingsModal");
  const openButton = document.getElementById("settingsOpen");
  const closeButton = document.getElementById("settingsClose");
  const theme = document.getElementById("settingTheme");
  const fields = {
    coordinates: document.getElementById("settingCoordinates"),
    legalHints: document.getElementById("settingLegalHints"),
    lastMove: document.getElementById("settingLastMove"),
    animations: document.getElementById("settingAnimations")
  };
  if (!modal || !openButton || !closeButton || !theme) return;

  const sync = () => {
    theme.value = settings.theme;
    Object.entries(fields).forEach(([key, input]) => { if (input) input.checked = !!settings[key]; });
  };
  const close = () => { modal.hidden = true; openButton.focus(); };
  const open = () => { sync(); modal.hidden = false; closeButton.focus(); };
  openButton.addEventListener("click", open);
  closeButton.addEventListener("click", close);
  modal.addEventListener("click", event => { if (event.target === modal) close(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !modal.hidden) close(); });
  theme.addEventListener("change", () => { settings.theme = themes.includes(theme.value) ? theme.value : defaults.theme; apply(); });
  Object.entries(fields).forEach(([key, input]) => {
    if (!input) return;
    input.addEventListener("change", () => { settings[key] = input.checked; apply(); });
  });
  const reset = document.getElementById("settingsReset");
  if (reset) reset.addEventListener("click", () => { settings = { ...defaults }; sync(); apply(); });
  sync();
})();