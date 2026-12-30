const intro = document.getElementById("intro");
const menu = document.getElementById("menu");
const continueButton = document.getElementById("continueBtn");

function showMenu() {
  intro.classList.add("done");
  menu.classList.add("visible");
  document.body.style.overflow = "auto";
}

function replayIntro() {
  intro.classList.remove("play", "done");
  menu.classList.remove("visible");
  document.body.style.overflow = "hidden";

  void intro.offsetWidth;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => intro.classList.add("play"));
  });
}

function isReturningToMenu(event) {
  if (event.persisted) return true;

  const navigation = performance.getEntriesByType("navigation")[0];
  if (navigation?.type === "back_forward") return true;
  if (navigation?.type === "reload") return false;

  try {
    const previousPage = new URL(document.referrer);
    return previousPage.origin === location.origin &&
      (previousPage.pathname !== location.pathname || previousPage.search !== location.search);
  } catch {
    return false;
  }
}

continueButton.addEventListener("click", showMenu);
window.addEventListener("pageshow", event => {
  if (isReturningToMenu(event)) showMenu();
  else replayIntro();
});
