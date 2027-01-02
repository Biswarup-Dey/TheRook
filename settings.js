(() => {
  const KEY = "therook-settings-v1";
  const defaults = { theme: "classic", siteTheme: "classic", coordinates: true, legalHints: true, lastMove: true, animations: true };
  const sharedSitePalette = {
    "--ink": "#171323", "--paper": "#fff8d7", "--yellow": "#f3edb8", "--header-bg": "#171323", "--header-text": "#fff8d7",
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
    "--success-overlay": "#267d48aa", "--danger-overlay": "#b52b45aa", "--warning-overlay": "#e9912b55", "--info-overlay": "#20aaa355"
  };
  const WEBSITE_PALETTES = {
    classic: { ...sharedSitePalette },
    midnight: {
      ...sharedSitePalette,
      "--ink": "#b9c1ca", "--paper": "#202833", "--yellow": "#171d27", "--header-bg": "#111720", "--header-text": "#aeb8c3",
      "--pink": "#bd7897", "--blue": "#7eafb9", "--green": "#9baa80", "--purple": "#a49abb",
      "--surface": "#252f3a", "--surface-soft": "#2b3540", "--surface-muted": "#27313c", "--surface-cool": "#25353c",
      "--line": "#515d69", "--line-muted": "#3d4853", "--muted": "#929eaa", "--muted-strong": "#aeb8c3",
      "--success": "#9baa80", "--success-soft": "#30392f", "--danger": "#c17b83", "--danger-soft": "#3a2b32", "--warning": "#c4a16b", "--warning-soft": "#39332b",
      "--info": "#7eafb9", "--info-soft": "#26363d", "--neutral": "#a49abb", "--neutral-soft": "#322f3b", "--focus": "#7eafb9",
      "--review-book": "#9f8b76", "--review-blunder": "#c47c82", "--review-miss": "#bd9a68", "--review-mistake": "#b7a36c",
      "--review-neutral": "#89929a", "--review-good": "#8ca77e", "--review-great": "#7d9eae", "--review-brilliant": "#78aaa4",
      "--review-best": "#849f76", "--review-excellent": "#91a876", "--review-inaccuracy": "#bd9969",
      "--review-book-wash": "#9f8b7644", "--review-blunder-wash": "#c47c8244", "--review-miss-wash": "#bd9a6844",
      "--review-mistake-wash": "#b7a36c44", "--review-neutral-wash": "#89929a33", "--review-good-wash": "#8ca77e44",
      "--review-great-wash": "#7d9eae44", "--review-brilliant-wash": "#78aaa444", "--review-best-wash": "#849f7644",
      "--review-excellent-wash": "#91a87644", "--review-inaccuracy-wash": "#bd996944",
      "--shadow-weak": "#00000018", "--shadow-soft": "#00000022", "--shadow-medium": "#00000055", "--shadow-strong": "#00000088",
      "--paper-overlay": "rgba(185,193,202,.18)",
      "--pattern-dot": "rgba(185,193,202,.10)", "--pattern-dot-strong": "rgba(185,193,202,.16)", "--overlay": "rgba(4,8,13,.78)",
      "--success-overlay": "#71875c99", "--danger-overlay": "#a7606a99", "--warning-overlay": "#a6875599", "--info-overlay": "#5c899399"
    },
    ocean: {
      ...sharedSitePalette,
      "--ink": "#c2d9d6", "--paper": "#153d48", "--yellow": "#0b2c36", "--header-bg": "#07232c", "--header-text": "#b3d0cf",
      "--pink": "#e58e78", "--blue": "#77c3c6", "--green": "#94c69c", "--purple": "#a4a2c8",
      "--surface": "#19444e", "--surface-soft": "#20505a", "--surface-muted": "#1b4852", "--surface-cool": "#1c5158",
      "--line": "#52777b", "--line-muted": "#3d6269", "--muted": "#91b1b1", "--muted-strong": "#aec9c6",
      "--success": "#94c69c", "--success-soft": "#244b43", "--danger": "#e58e78", "--danger-soft": "#51353d", "--warning": "#d2ae75", "--warning-soft": "#4c4436",
      "--info": "#77c3c6", "--info-soft": "#204b55", "--neutral": "#aaa4c8", "--neutral-soft": "#343d54", "--focus": "#77c3c6",
      "--review-book": "#ae9b78", "--review-blunder": "#df827c", "--review-miss": "#d5a66d", "--review-mistake": "#cdbb72",
      "--review-neutral": "#8da6a6", "--review-good": "#8ebd91", "--review-great": "#80b2ba", "--review-brilliant": "#72c1b6",
      "--review-best": "#83b88b", "--review-excellent": "#91bd83", "--review-inaccuracy": "#d1a66d",
      "--review-book-wash": "#ae9b7844", "--review-blunder-wash": "#df827c44", "--review-miss-wash": "#d5a66d44",
      "--review-mistake-wash": "#cdbb7244", "--review-neutral-wash": "#8da6a633", "--review-good-wash": "#8ebd9144",
      "--review-great-wash": "#80b2ba44", "--review-brilliant-wash": "#72c1b644", "--review-best-wash": "#83b88b44",
      "--review-excellent-wash": "#91bd8344", "--review-inaccuracy-wash": "#d1a66d44",
      "--shadow-weak": "#031b2018", "--shadow-soft": "#031b2022", "--shadow-medium": "#031b2055", "--shadow-strong": "#031b2088",
      "--paper-overlay": "rgba(194,217,214,.16)", "--pattern-dot": "rgba(194,217,214,.12)", "--pattern-dot-strong": "rgba(194,217,214,.2)", "--overlay": "rgba(3,20,27,.8)",
      "--success-overlay": "#62987599", "--danger-overlay": "#c56e6c99", "--warning-overlay": "#ac8a5a99", "--info-overlay": "#4b9ba199"
    },
    purple: {
      ...sharedSitePalette,
      "--ink": "#2c2140", "--paper": "#f6f1fc", "--yellow": "#e8e0f5", "--pink": "#d95f9c", "--blue": "#75cfe0", "--green": "#83b974", "--purple": "#9d83d1",
      "--surface": "#fffaff", "--surface-soft": "#e7def3", "--surface-muted": "#eee5ff", "--surface-cool": "#e9f8ff",
      "--line": "#b5a3d2", "--line-muted": "#c8b9df", "--muted": "#665b75", "--muted-strong": "#493d5b",
      "--success": "#3b7041", "--success-soft": "#d8f0d7", "--danger": "#a52c61", "--danger-soft": "#ffdfeb", "--warning": "#9c6a1c", "--warning-soft": "#ffe9bd",
      "--info": "#5e91b2", "--info-soft": "#d8e8f2", "--neutral": "#6549a1", "--neutral-soft": "#e7def3", "--focus": "#7653a8",
      "--pattern-dot": "rgba(44,33,64,.22)", "--pattern-dot-strong": "rgba(44,33,64,.4)", "--overlay": "rgba(23,19,35,.72)"
    },
    sunset: {
      ...sharedSitePalette,
      "--ink": "#e4cfc5", "--paper": "#422d45", "--yellow": "#2c2136", "--header-bg": "#201629", "--header-text": "#dec6c2",
      "--pink": "#df817c", "--blue": "#86b4c1", "--green": "#a5ae7e", "--purple": "#c08eae",
      "--surface": "#4b354c", "--surface-soft": "#594052", "--surface-muted": "#50394d", "--surface-cool": "#3a354b",
      "--line": "#806174", "--line-muted": "#674d64", "--muted": "#b09aa8", "--muted-strong": "#cbb4ba",
      "--success": "#a5ae7e", "--success-soft": "#3e4539", "--danger": "#df817c", "--danger-soft": "#543744", "--warning": "#d2a078", "--warning-soft": "#4d3b40",
      "--info": "#86b4c1", "--info-soft": "#35404e", "--neutral": "#c08eae", "--neutral-soft": "#49394e", "--focus": "#c08eae",
      "--review-book": "#b29a7c", "--review-blunder": "#d7797d", "--review-miss": "#d6a06d", "--review-mistake": "#cbb875",
      "--review-neutral": "#a0929e", "--review-good": "#9fa981", "--review-great": "#84a8b3", "--review-brilliant": "#8cb2a4",
      "--review-best": "#9aa97d", "--review-excellent": "#9fac78", "--review-inaccuracy": "#d0a06c",
      "--review-book-wash": "#b29a7c44", "--review-blunder-wash": "#d7797d44", "--review-miss-wash": "#d6a06d44",
      "--review-mistake-wash": "#cbb87544", "--review-neutral-wash": "#a0929e33", "--review-good-wash": "#9fa98144",
      "--review-great-wash": "#84a8b344", "--review-brilliant-wash": "#8cb2a444", "--review-best-wash": "#9aa97d44",
      "--review-excellent-wash": "#9fac7844", "--review-inaccuracy-wash": "#d0a06c44",
      "--shadow-weak": "#1a102018", "--shadow-soft": "#1a102022", "--shadow-medium": "#1a102055", "--shadow-strong": "#1a102088",
      "--paper-overlay": "rgba(228,207,197,.16)", "--pattern-dot": "rgba(228,207,197,.12)", "--pattern-dot-strong": "rgba(228,207,197,.2)", "--overlay": "rgba(14,8,19,.8)",
      "--success-overlay": "#77835e99", "--danger-overlay": "#bd686d99", "--warning-overlay": "#b58b6299", "--info-overlay": "#648c9a99"
    }
  };
  const BOARD_PALETTES = {
    classic: { light: "#f7edcf", dark: "#527d68", white: "#fffdf2", black: "#24202c", edge: "#171323", coordinate: "#171323", selected: "#f7df59", legal: "#17132355", capture: "#17132366", last: "#f5e65b77", evalDark: "#292535", evalLight: "#fff8d7", seam: "#17132322", shadow: "#17132355" },
    emerald: { light: "#eef0d2", dark: "#769656", white: "#ffffff", black: "#263321", edge: "#1b2a18", coordinate: "#1b2a18", selected: "#f7df59", legal: "#1b2a1855", capture: "#1b2a1866", last: "#f5e65b77", evalDark: "#263321", evalLight: "#eef0d2", seam: "#1b2a1822", shadow: "#1b2a1855" },
    ocean: { light: "#b2d5d0", dark: "#357d7a", white: "#d7e8dc", black: "#183c43", edge: "#0d2e36", coordinate: "#d7e8dc", selected: "#e7bd70", legal: "#0d2e3655", capture: "#0d2e3666", last: "#e7bd7077", evalDark: "#183c43", evalLight: "#b2d5d0", seam: "#0d2e3622", shadow: "#0d2e3655" },
    purple: { light: "#eee5ff", dark: "#8064a8", white: "#fffaff", black: "#281b3b", edge: "#21152f", coordinate: "#fffaff", selected: "#c8a6ed", legal: "#21152f55", capture: "#21152f66", last: "#c8a6ed77", evalDark: "#281b3b", evalLight: "#eee5ff", seam: "#21152f22", shadow: "#21152f55" },
    sunset: { light: "#dec2a2", dark: "#865c70", white: "#f1d9c2", black: "#372337", edge: "#241629", coordinate: "#f1d9c2", selected: "#d79a75", legal: "#24162955", capture: "#24162966", last: "#d79a7577", evalDark: "#372337", evalLight: "#dec2a2", seam: "#24162922", shadow: "#24162955" },
    midnight: { light: "#858f9b", dark: "#3d4652", white: "#c6ced7", black: "#161c24", edge: "#10151c", coordinate: "#c6ced7", selected: "#b7a875", legal: "#10151c66", capture: "#10151c88", last: "#b7a87577", evalDark: "#161c24", evalLight: "#858f9b", seam: "#10151c33", shadow: "#10151c66" }
  };
  const WEBSITE_THEME_LABELS = { classic: "Classic Cream", midnight: "Midnight", ocean: "Ocean", purple: "Royal Purple", sunset: "Sunset" };
  const BOARD_THEME_LABELS = { classic: "Classic Green", emerald: "Tournament Emerald", ocean: "Ocean Blue", purple: "Royal Purple", sunset: "Sunset", midnight: "Midnight" };
  window.TheRookThemeCatalog = { website: WEBSITE_PALETTES, board: BOARD_PALETTES, websiteLabels: WEBSITE_THEME_LABELS, boardLabels: BOARD_THEME_LABELS };
  window.dispatchEvent(new Event("therook-theme-catalog-ready"));
  const themes = Object.keys(BOARD_PALETTES);
  const siteThemes = Object.keys(WEBSITE_PALETTES);
  let settings = { ...defaults };
  try { settings = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch (_) {}
  if (!themes.includes(settings.theme)) settings.theme = defaults.theme;
  if (!siteThemes.includes(settings.siteTheme)) settings.siteTheme = defaults.siteTheme;

  const apply = () => {
    document.body.dataset.rookTheme = settings.theme;
    document.body.dataset.rookSiteTheme = settings.siteTheme;
    document.documentElement.style.colorScheme = "only light";
    Object.entries(WEBSITE_PALETTES[settings.siteTheme]).forEach(([property, color]) => {
      document.documentElement.style.setProperty(property, color);
    });
    const browserThemeColor = document.querySelector('meta[name="theme-color"]');
    if (browserThemeColor) browserThemeColor.content = WEBSITE_PALETTES[settings.siteTheme]["--yellow"];
    const boardPalette = BOARD_PALETTES[settings.theme];
    Object.entries({ "--preview-light": boardPalette.light, "--preview-dark": boardPalette.dark, "--piece-white": boardPalette.white, "--piece-black": boardPalette.black, "--piece-edge": boardPalette.edge, "--board-edge": boardPalette.edge, "--board-coordinate": boardPalette.coordinate, "--board-selected": boardPalette.selected, "--board-legal": boardPalette.legal, "--board-capture": boardPalette.capture, "--board-last": boardPalette.last, "--board-eval-dark": boardPalette.evalDark, "--board-eval-light": boardPalette.evalLight, "--board-square-seam": boardPalette.seam, "--board-piece-shadow": boardPalette.shadow }).forEach(([property, color]) => {
      document.documentElement.style.setProperty(property, color);
    });
    document.body.classList.toggle("settings-no-coordinates", !settings.coordinates);
    document.body.classList.toggle("settings-no-legal-hints", !settings.legalHints);
    document.body.classList.toggle("settings-no-last-move", !settings.lastMove);
    document.body.classList.toggle("settings-no-animations", !settings.animations);
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (_) {}
  };
  apply();
  let themeSyncClientPromise;
  let themeSyncRevision = 0;
  async function syncThemePreferences() {
    const revision = ++themeSyncRevision;
    try {
      if (!localStorage.getItem("sb-gztecqttasakdareljqa-auth-token")) return;
      const client = await (themeSyncClientPromise ||= import("https://esm.sh/@supabase/supabase-js@2").then(({ createClient }) =>
        createClient("https://gztecqttasakdareljqa.supabase.co", "sb_publishable_RHF-JXy9EkEwsutVJVhfIw_fZNUHDSN")));
      const { data: { session } } = await client.auth.getSession();
      if (!session?.user?.id || revision !== themeSyncRevision) return;
      const { data: saved, error: readError } = await client.from("player_profiles")
        .select("board_theme,site_theme").eq("user_id", session.user.id).maybeSingle();
      if (readError || revision !== themeSyncRevision) return;
      if (saved?.board_theme === settings.theme && saved?.site_theme === settings.siteTheme) return;
      const { error } = await client.from("player_profiles").upsert({
        user_id: session.user.id,
        board_theme: settings.theme,
        site_theme: settings.siteTheme
      });
      if (error) console.warn("Theme preference sync failed:", error.message);
      if (revision !== themeSyncRevision) syncThemePreferences();
    } catch (error) {
      console.warn("Theme preference sync unavailable:", error?.message || error);
    }
  }
  syncThemePreferences();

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
    addSelect("settingTheme", "BOARD & PIECE THEME", Object.entries(BOARD_THEME_LABELS));
    const preview = document.createElement("div");
    preview.className = "settings-preview";
    preview.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 4; i++) preview.append(document.createElement("span"));
    dialog.append(preview);
    addSelect("settingSiteTheme", "WEBSITE THEME", Object.entries(WEBSITE_THEME_LABELS));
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
  theme.addEventListener("change", () => { settings.theme = themes.includes(theme.value) ? theme.value : defaults.theme; apply(); syncThemePreferences(); });
  if (siteTheme) siteTheme.addEventListener("change", () => { settings.siteTheme = siteThemes.includes(siteTheme.value) ? siteTheme.value : defaults.siteTheme; apply(); syncThemePreferences(); });
  Object.entries(fields).forEach(([key, input]) => {
    if (!input) return;
    input.addEventListener("change", () => { settings[key] = input.checked; apply(); });
  });
  const reset = document.getElementById("settingsReset");
  if (reset) reset.addEventListener("click", () => { settings = { ...defaults }; sync(); apply(); syncThemePreferences(); });
  sync();
})();
