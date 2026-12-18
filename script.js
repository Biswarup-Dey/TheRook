const intro = document.getElementById("intro");
const menu = document.getElementById("menu");
const continueButton = document.getElementById("continueBtn");

continueButton.addEventListener("click", () => {
  intro.classList.add("done");
  menu.classList.add("visible");
  document.body.style.overflow = "auto";
});