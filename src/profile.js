if (localStorage.getItem("loggedIn") !== "true") {
  alert("Please log in first");
  window.location.href = "index.html";
}

if (localStorage.getItem("darkMode") === "true") {
  document.body.classList.add("dark");
}

const form = document.getElementById("profile-form");
const picInput = document.getElementById("pic-input");
const picCircle = document.getElementById("pic-circle");
const message = document.getElementById("message");

let profile = JSON.parse(localStorage.getItem("profile")) || {};


form.elements.username.value = profile.username || "";
form.elements.name.value = profile.name || "";
form.elements.bio.value = profile.bio || "";
form.elements.food.value = profile.food || "";

if (profile.picture) {
  showPicture(profile.picture);
}

function showPicture(src) {
  picCircle.style.backgroundImage = `url(${src})`;
  picCircle.textContent = "";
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
