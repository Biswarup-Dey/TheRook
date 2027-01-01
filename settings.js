(() => {
  const KEY = "therook-settings-v1";
  const defaults = { theme: "classic", siteTheme: "classic", coordinates: true, legalHints: true, lastMove: true, animations: true };
  const themes = ["classic", "emerald", "ocean", "purple", "sunset", "midnight"];
  const siteThemes = ["classic", "midnight", "ocean", "purple", "sunset"];
  let settings = { ...defaults };
  try { settings = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch (_) {}
  if (!themes.includes(settings.theme)) settings.theme = defaults.theme;
  if (!siteThemes.includes(settings.siteTheme)) settings.siteTheme = defaults.siteTheme;

  const apply = () => {
    document.body.dataset.rookTheme = settings.theme;
    document.body.dataset.rookSiteTheme = settings.siteTheme;
    document.body.classList.toggle("settings-no-coordinates", !settings.coordinates);
    document.body.classList.toggle("settings-no-legal-hints", !settings.legalHints);
    document.body.classList.toggle("settings-no-last-move", !settings.lastMove);
    document.body.classList.toggle("settings-no-animations", !settings.animations);
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (_) {}
  };
  apply();

  let modal = document.getElementById("settingsModal");
  let openButton = document.getElementById("settingsOpen");
  if (!openButton) {
    openButton = document.createElement("button");
    openButton.className = "settings-trigger settings-floating";
    openButton.id = "settingsOpen";
    openButton.type = "button";
    openButton.textContent = "⚙ SETTINGS";
    document.body.prepend(openButton);
  }
  if (!modal) {
    modal = document.createElement("div");
    modal.className = "settings-backdrop";
    modal.id = "settingsModal";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "settingsTitle");
    const dialog = document.createElement("section");
    dialog.className = "settings-dialog";
    const head = document.createElement("div");
    head.className = "settings-dialog-head";
    const title = document.createElement("h2");
    title.id = "settingsTitle";
    title.textContent = "SETTINGS";
    const close = document.createElement("button");
    close.className = "settings-close";
    close.id = "settingsClose";
    close.type = "button";
    close.setAttribute("aria-label", "Close settings");
    close.textContent = "×";
    head.append(title, close);
    dialog.append(head);
    const addSelect = (id, labelText, options) => {
      const label = document.createElement("label");
      label.className = "settings-theme-label";
      label.htmlFor = id;
      label.textContent = labelText;
      const select = document.createElement("select");
      select.className = "settings-theme-select";
      select.id = id;
      options.forEach(([value, text]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = text;
        select.append(option);
      });
      dialog.append(label, select);
    };
    addSelect("settingTheme", "BOARD & PIECE THEME", [["classic","Classic Green"],["emerald","Tournament Emerald"],["ocean","Ocean Blue"],["purple","Royal Purple"],["sunset","Sunset"],["midnight","Midnight"]]);
    const preview = document.createElement("div");
    preview.className = "settings-preview";
    preview.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 4; i++) preview.append(document.createElement("span"));
    dialog.append(preview);
    addSelect("settingSiteTheme", "WEBSITE THEME", [["classic","Classic Cream"],["midnight","Midnight"],["ocean","Ocean"],["purple","Royal Purple"],["sunset","Sunset"]]);
    const options = document.createElement("fieldset");
    options.className = "settings-options";
    [["settingCoordinates","Show board coordinates"],["settingLegalHints","Show legal-move hints"],["settingLastMove","Highlight the last move"],["settingAnimations","Enable animations"]].forEach(([id, text]) => {
      const label = document.createElement("label");
      label.className = "settings-option";
      const input = document.createElement("input");
      input.id = id;
      input.type = "checkbox";
      label.append(input, document.createTextNode(` ${text}`));
      options.append(label);
    });
    dialog.append(options);
    const reset = document.createElement("button");
    reset.className = "settings-reset";
    reset.id = "settingsReset";
    reset.type = "button";
    reset.textContent = "RESET SETTINGS";
    const help = document.createElement("p");
    help.className = "settings-help";
    help.textContent = "Settings are saved on this device and shared between TheRook pages.";
    dialog.append(reset, help);
    modal.append(dialog);
    document.body.append(modal);
  }
  const closeButton = document.getElementById("settingsClose");
  const theme = document.getElementById("settingTheme");
  let siteTheme = document.getElementById("settingSiteTheme");
  if (!siteTheme && theme) {
    const label = document.createElement("label");
    label.className = "settings-theme-label";
    label.htmlFor = "settingSiteTheme";
    label.textContent = "WEBSITE THEME";
    siteTheme = document.createElement("select");
    siteTheme.className = "settings-theme-select";
    siteTheme.id = "settingSiteTheme";
    [["classic","Classic Cream"],["midnight","Midnight"],["ocean","Ocean"],["purple","Royal Purple"],["sunset","Sunset"]].forEach(([value,text]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      siteTheme.append(option);
    });
    const preview = document.querySelector(".settings-preview");
    (preview || theme).insertAdjacentElement("afterend", label);
    label.insertAdjacentElement("afterend", siteTheme);
  }
  const fields = {
    coordinates: document.getElementById("settingCoordinates"),
    legalHints: document.getElementById("settingLegalHints"),
    lastMove: document.getElementById("settingLastMove"),
    animations: document.getElementById("settingAnimations")
  };
  if (!modal || !openButton || !closeButton || !theme) return;

  const sync = () => {
    theme.value = settings.theme;
    if (siteTheme) siteTheme.value = settings.siteTheme;
    Object.entries(fields).forEach(([key, input]) => { if (input) input.checked = !!settings[key]; });
  };
  const close = () => { modal.hidden = true; openButton.focus(); };
  const open = () => { sync(); modal.hidden = false; closeButton.focus(); };
  openButton.addEventListener("click", open);
  closeButton.addEventListener("click", close);
  modal.addEventListener("click", event => { if (event.target === modal) close(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !modal.hidden) close(); });
  theme.addEventListener("change", () => { settings.theme = themes.includes(theme.value) ? theme.value : defaults.theme; apply(); });
  if (siteTheme) siteTheme.addEventListener("change", () => { settings.siteTheme = siteThemes.includes(siteTheme.value) ? siteTheme.value : defaults.siteTheme; apply(); });
  Object.entries(fields).forEach(([key, input]) => {
    if (!input) return;
    input.addEventListener("change", () => { settings[key] = input.checked; apply(); });
  });
  const reset = document.getElementById("settingsReset");
  if (reset) reset.addEventListener("click", () => { settings = { ...defaults }; sync(); apply(); });
  sync();
})();
