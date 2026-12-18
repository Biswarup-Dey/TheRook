const intro = document.getElementById("intro");
const menu = document.getElementById("menu");
const continueButton = document.getElementById("continueBtn");

function replayIntro() {
  intro.classList.remove("play", "done");
  menu.classList.remove("visible");
  document.body.style.overflow = "hidden";

  // Force the browser to commit the reset styles before starting again.
  void intro.offsetWidth;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => intro.classList.add("play"));
  });
}

continueButton.addEventListener("click", () => {
  intro.classList.add("done");
  menu.classList.add("visible");
  document.body.style.overflow = "auto";
});

// Also restart when the browser restores this page from its back/forward cache.
window.addEventListener("pageshow", replayIntro);
