const toggle = document.getElementById("navToggle");
const links = document.getElementById("navLinks");

const closeMenu = () => {
  if (!links || !toggle) return;
  links.classList.remove("open");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-label", "Open menu");
};

toggle?.addEventListener("click", () => {
  const open = links.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
});

links?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && links?.classList.contains("open")) {
    closeMenu();
    toggle?.focus();
  }
});

document.addEventListener("click", (event) => {
  if (!links?.classList.contains("open")) return;
  if (links.contains(event.target) || toggle?.contains(event.target)) return;
  closeMenu();
});

const rotator = document.getElementById("rotator");
const words = ["simple", "smooth", "stable", "modern"];

if (rotator && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  let index = 0;
  setInterval(() => {
    rotator.classList.add("out");
    setTimeout(() => {
      index = (index + 1) % words.length;
      rotator.textContent = words[index];
      rotator.classList.remove("out");
    }, 220);
  }, 2600);
}

const joinButtons = document.querySelectorAll("[data-join-soon]");
let joinTimer;
let joinHideTimer;

const showJoinNotice = () => {
  closeMenu();
  let toast = document.getElementById("joinToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "joinToast";
    toast.className = "join-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.textContent = "Freedm and Discord are coming soon. No invite is open yet.";
  toast.hidden = false;
  requestAnimationFrame(() => toast.classList.add("is-visible"));
  clearTimeout(joinTimer);
  clearTimeout(joinHideTimer);
  joinTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
    joinHideTimer = window.setTimeout(() => { toast.hidden = true; }, 220);
  }, 4500);
};

joinButtons.forEach((button) => button.addEventListener("click", showJoinNotice));
