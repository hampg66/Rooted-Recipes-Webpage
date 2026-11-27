// Public profile page. Logged-in users only.
// TODO: save through the API once profile routes exist; for now it is kept in localStorage.
import {requireLogin, setupTheme} from "./common.js";

setupTheme();
requireLogin();

const form = document.getElementById("profile-form");
const picInput = document.getElementById("pic-input");
const picCircle = document.getElementById("pic-circle");
const message = document.getElementById("message");

let profile;
try {
  profile = JSON.parse(localStorage.getItem("profile")) || {};
} catch {
  profile = {};
}

form.elements.username.value = profile.username || "";
form.elements.name.value = profile.name || "";
form.elements.bio.value = profile.bio || "";
form.elements.food.value = profile.food || "";

function showPicture(src) {
  picCircle.style.backgroundImage = `url(${src})`;
  picCircle.textContent = "";
}

if (profile.picture) {
  showPicture(profile.picture);
}

picInput.addEventListener("change", () => {
  const file = picInput.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    profile.picture = reader.result;
    showPicture(reader.result);
  };
  reader.readAsDataURL(file);
});

form.addEventListener("submit", (e) => {
  e.preventDefault();

  profile.username = form.elements.username.value;
  profile.name = form.elements.name.value;
  profile.bio = form.elements.bio.value;
  profile.food = form.elements.food.value;

  try {
    localStorage.setItem("profile", JSON.stringify(profile));
    message.textContent = "Profile updated!";
  } catch {
    message.textContent = "Picture is too big, try a smaller one.";
  }
});
