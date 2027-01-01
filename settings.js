(() => {
  const KEY = "therook-settings-v1";
  const defaults = { theme: "classic", siteTheme: "classic", coordinates: true, legalHints: true, lastMove: true, animations: true };
  const sharedSitePalette = {
    "--ink": "#171323", "--paper": "#fff8d7", "--yellow": "#f3edb8",
    "--pink": "#ff6da8", "--blue": "#70e8ff", "--green": "#a8ff72", "--purple": "#b99aff",
    "--surface": "#fffdf0", "--surface-soft": "#fff0b9", "--surface-muted": "#f1e8c7", "--surface-cool": "#e9f8ff",
    "--line": "#c9c394", "--line-muted": "#d2ca97", "--muted": "#5f695d", "--muted-strong": "#514b3b",
    "--success": "#287443", "--success-soft": "#d9f2d0", "--danger": "#b02d57", "--danger-soft": "#ffd9df",
    "--warning": "#9c6a1c", "--warning-soft": "#ffe4bd", "--info": "#126b9a", "--info-soft": "#d8e8f2",
    "--neutral": "#6549a1", "--neutral-soft": "#f1efdf", "--focus": "#7653a8",
    "--review-book": "#b29370", "--review-blunder": "#ed5365", "--review-miss": "#e7a33d", "--review-mistake": "#e9c34b",
    "--review-neutral": "#777777", "--review-good": "#65a95b", "--review-great": "#5e91b2", "--review-brilliant": "#37b8b1",
    "--review-best": "#3e9d54", "--review-excellent": "#75ad45", "--review-inaccuracy": "#e9a12b",
    "--review-book-wash": "#b2937055", "--review-blunder-wash": "#ed536555", "--review-miss-wash": "#e7a33d55",
    "--review-mistake-wash": "#e9c34b55", "--review-neutral-wash": "#77777744", "--review-good-wash": "#65a95b55",
    "--review-great-wash": "#5e91b255", "--review-brilliant-wash": "#37b8b155", "--review-best-wash": "#3e9d5455",
    "--review-excellent-wash": "#75ad4555", "--review-inaccuracy-wash": "#e9a12b55",
    "--shadow-weak": "#17132318", "--shadow-soft": "#17132322", "--shadow-medium": "#17132355", "--shadow-strong": "#17132388", "--paper-overlay": "rgba(255,255,255,.53)",
    "--pattern-dot": "rgba(23,19,35,.28)", "--pattern-dot-strong": "rgba(23,19,35,.48)", "--overlay": "rgba(23,19,35,.72)",
    "--success-overlay": "#267d48aa", "--danger-overlay": "#b52b45aa", "--warning-overlay": "#e9912b55", "--info-overlay": "#20aaa355",
    "--board-eval-dark": "#292535", "--board-eval-light": "#fff8d7"
  };
  const WEBSITE_PALETTES = {
    classic: { ...sharedSitePalette },
    midnight: {
      ...sharedSitePalette,
      "--ink": "#f8fafc", "--paper": "#1b2433", "--yellow": "#111827", "--pink": "#fb75b5", "--blue": "#67e8f9", "--green": "#a3e635", "--purple": "#c4b5fd",
      "--surface": "#202c3d", "--surface-soft": "#29384b", "--surface-muted": "#263448", "--surface-cool": "#17364a",
      "--line": "#64748b", "--line-muted": "#43536a", "--muted": "#bfccda", "--muted-strong": "#e0e8f0",
      "--success": "#a3e635", "--success-soft": "#263b31", "--danger": "#fb7185", "--danger-soft": "#422634", "--warning": "#fbbf24", "--warning-soft": "#44351f",
      "--info": "#67e8f9", "--info-soft": "#16374a", "--neutral": "#c4b5fd", "--neutral-soft": "#312b45", "--focus": "#67e8f9",
      "--shadow-weak": "#00000022", "--shadow-soft": "#00000033", "--shadow-medium": "#00000077", "--shadow-strong": "#000000aa",
      "--paper-overlay": "rgba(248,250,252,.53)",
      "--pattern-dot": "rgba(248,250,252,.14)", "--pattern-dot-strong": "rgba(248,250,252,.22)", "--overlay": "rgba(0,0,0,.78)",
      "--board-eval-dark": "#111827", "--board-eval-light": "#e5e7eb"
    },
    ocean: {
      ...sharedSitePalette,
      "--ink": "#123047", "--paper": "#eff8fb", "--yellow": "#d9edf4", "--pink": "#e77fa5", "--blue": "#4ec7df", "--green": "#79b88c", "--purple": "#8d7dc6",
      "--surface": "#f8fcff", "--surface-soft": "#d7edf4", "--surface-muted": "#d8e8f2", "--surface-cool": "#dff6ff",
      "--line": "#8bb8c5", "--line-muted": "#a9cbd4", "--muted": "#506b79", "--muted-strong": "#355666",
      "--success": "#287443", "--success-soft": "#d8f0d7", "--danger": "#b02d57", "--danger-soft": "#ffdfeb", "--warning": "#a86518", "--warning-soft": "#ffe4c7",
      "--info": "#126b9a", "--info-soft": "#d7f5ff", "--neutral": "#66558e", "--neutral-soft": "#e7def3", "--focus": "#126b9a",
      "--pattern-dot": "rgba(18,48,71,.22)", "--pattern-dot-strong": "rgba(18,48,71,.38)", "--overlay": "rgba(18,48,71,.72)",
      "--board-eval-dark": "#123047", "--board-eval-light": "#eff8fb"
    },
    purple: {
      ...sharedSitePalette,
      "--ink": "#2c2140", "--paper": "#f6f1fc", "--yellow": "#e8e0f5", "--pink": "#d95f9c", "--blue": "#75cfe0", "--green": "#83b974", "--purple": "#9d83d1",
      "--surface": "#fffaff", "--surface-soft": "#e7def3", "--surface-muted": "#eee5ff", "--surface-cool": "#e9f8ff",
      "--line": "#b5a3d2", "--line-muted": "#c8b9df", "--muted": "#665b75", "--muted-strong": "#493d5b",
      "--success": "#3b7041", "--success-soft": "#d8f0d7", "--danger": "#a52c61", "--danger-soft": "#ffdfeb", "--warning": "#9c6a1c", "--warning-soft": "#ffe9bd",
      "--info": "#5e91b2", "--info-soft": "#d8e8f2", "--neutral": "#6549a1", "--neutral-soft": "#e7def3", "--focus": "#7653a8",
      "--pattern-dot": "rgba(44,33,64,.22)", "--pattern-dot-strong": "rgba(44,33,64,.4)", "--overlay": "rgba(23,19,35,.72)",
      "--board-eval-dark": "#2c2140", "--board-eval-light": "#f6f1fc"
    },
    sunset: {
      ...sharedSitePalette,
      "--ink": "#472d2b", "--paper": "#fff4e8", "--yellow": "#f8e0cc", "--pink": "#e96f82", "--blue": "#52b8c9", "--green": "#8ab96f", "--purple": "#a886ca",
      "--surface": "#fff8ed", "--surface-soft": "#f6e3d5", "--surface-muted": "#f1dfcf", "--surface-cool": "#e9f8ff",
      "--line": "#cba998", "--line-muted": "#d9bdad", "--muted": "#725854", "--muted-strong": "#593c39",
      "--success": "#3b7041", "--success-soft": "#d8f0d7", "--danger": "#b02d57", "--danger-soft": "#ffd9df", "--warning": "#986016", "--warning-soft": "#ffe4bd",
      "--info": "#126b9a", "--info-soft": "#d8e8f2", "--neutral": "#6549a1", "--neutral-soft": "#e7def3", "--focus": "#9c294a",
      "--pattern-dot": "rgba(71,45,43,.22)", "--pattern-dot-strong": "rgba(71,45,43,.4)", "--overlay": "rgba(71,45,43,.72)",
      "--board-eval-dark": "#472d2b", "--board-eval-light": "#fff4e8"
    }
  };
  const BOARD_PALETTES = {
    classic: { light: "#f7edcf", dark: "#527d68", white: "#fffdf2", black: "#24202c", edge: "#171323", selected: "#f7df59", legal: "#17132355", capture: "#17132366", last: "#f5e65b77" },
    emerald: { light: "#eef0d2", dark: "#769656", white: "#ffffff", black: "#263321", edge: "#1b2a18", selected: "#f7df59", legal: "#1b2a1855", capture: "#1b2a1866", last: "#f5e65b77" },
    ocean: { light: "#dcecf5", dark: "#4b7895", white: "#f8fcff", black: "#182c3a", edge: "#102536", selected: "#8de5ff", legal: "#10253655", capture: "#10253666", last: "#8de5ff77" },
    purple: { light: "#eee5ff", dark: "#8064a8", white: "#fffaff", black: "#281b3b", edge: "#21152f", selected: "#c8a6ed", legal: "#21152f55", capture: "#21152f66", last: "#c8a6ed77" },
    sunset: { light: "#ffe4c7", dark: "#c56d58", white: "#fff8ed", black: "#43241f", edge: "#321b18", selected: "#ffdfb8", legal: "#321b1855", capture: "#321b1866", last: "#ffdfb877" },
    midnight: { light: "#aeb9c9", dark: "#39465e", white: "#f5f8ff", black: "#101725", edge: "#0b101a", selected: "#f4d35e", legal: "#0b101a66", capture: "#0b101a88", last: "#f4d35e77" }
  };
  const themes = Object.keys(BOARD_PALETTES);
  const siteThemes = Object.keys(WEBSITE_PALETTES);
  let settings = { ...defaults };
  try { settings = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch (_) {}
  if (!themes.includes(settings.theme)) settings.theme = defaults.theme;
  if (!siteThemes.includes(settings.siteTheme)) settings.siteTheme = defaults.siteTheme;

  const apply = () => {
    document.body.dataset.rookTheme = settings.theme;
    document.body.dataset.rookSiteTheme = settings.siteTheme;
    document.documentElement.style.colorScheme = settings.siteTheme === "midnight" ? "dark" : "light";
    Object.entries(WEBSITE_PALETTES[settings.siteTheme]).forEach(([property, color]) => {
      document.documentElement.style.setProperty(property, color);
    });
    const browserThemeColor = document.querySelector('meta[name="theme-color"]');
    if (browserThemeColor) browserThemeColor.content = WEBSITE_PALETTES[settings.siteTheme]["--yellow"];
    const boardPalette = BOARD_PALETTES[settings.theme];
    Object.entries({ "--preview-light": boardPalette.light, "--preview-dark": boardPalette.dark, "--piece-white": boardPalette.white, "--piece-black": boardPalette.black, "--piece-edge": boardPalette.edge, "--board-selected": boardPalette.selected, "--board-legal": boardPalette.legal, "--board-capture": boardPalette.capture, "--board-last": boardPalette.last }).forEach(([property, color]) => {
      document.documentElement.style.setProperty(property, color);
    });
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
