const intro = document.getElementById("intro");
const menu = document.getElementById("menu");
const continueButton = document.getElementById("continueBtn");
const INTRO_KEY = "therookIntroSeen";

function hasSeenIntro() {
  try { return sessionStorage.getItem(INTRO_KEY) === "yes"; }
  catch { return false; }
}

function showMenu() {
  intro.classList.add("done");
  menu.classList.add("visible");
  document.body.style.overflow = "auto";
}

function replayIntro() {
  if (hasSeenIntro()) {
    showMenu();
    return;
  }

  try { sessionStorage.setItem(INTRO_KEY, "yes"); } catch {}
  intro.classList.remove("play", "done");
  menu.classList.remove("visible");
  document.body.style.overflow = "hidden";

  void intro.offsetWidth;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => intro.classList.add("play"));
  });
}

continueButton.addEventListener("click", showMenu);
window.addEventListener("pageshow", event => {
  if (event.persisted || hasSeenIntro()) showMenu();
  else replayIntro();
});
