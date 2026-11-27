const categories = [
<<<<<<< HEAD
  { name: "Pizza", image: "src/images/pizza.jpg" },
  { name: "Pasta", image: "src/images/pasta.jpg" },
  { name: "Chicken", image: "src/images/chicken.jpg" },
  { name: "Fish", image: "src/images/fish.jpg" },
  { name: "Vegetarian", image: "src/images/vegetarian.jpg" },
  { name: "Vegan", image: "src/images/vegan.jpg" },
  { name: "Desserts", image: "src/images/desserts.jpg" },
];

const recipes = [
  { id: 1, name: "Cheesy Spaghetti", category: "Pasta", image: "src/images/spaghetti.jpg" },
  { id: 2, name: "Crispy Sushi Roll", category: "Fish", image: "src/images/sushi.jpg" },
  { id: 3, name: "Chicken Wrap", category: "Chicken", image: "src/images/wrap.jpg" },
  { id: 4, name: "Chicken Korma", category: "Chicken", image: "src/images/korma.jpg" },
  { id: 5, name: "Salmon and Rice", category: "Fish", image: "src/images/salmon.jpg" },
  { id: 6, name: "Eclairs", category: "Desserts", image: "src/images/eclairs.jpg" },
  { id: 7, name: "Chickpea Salad", category: "Vegan", image: "src/images/chickpea.jpg" },
=======
  {name: "Pizza", image: "src/images/pizza.jpg"},
  {name: "Pasta", image: "src/images/pasta.jpg"},
  {name: "Beef", image: "src/images/beef.jpg"},
  {name: "Fish", image: "src/images/fish.jpg"},
  {name: "Vegetarian", image: "src/images/vegetarian.jpg"},
  {name: "Vegan", image: "src/images/vegan.jpg"},
  {name: "Desserts", image: "src/images/desserts.jpg"},
];

const recipes = [
  {
    id: 1,
    title: "Cheesy Spaghetti",
    category: "Pasta",
    image: "src/images/cheesy-spaghetti.jpg",
  },
  {
    id: 2,
    title: "Crispy Sushi Roll",
    category: "Fish",
    image: "src/images/sushi-roll.jpg",
  },
  {
    id: 3,
    title: "Chicken Wrap",
    category: "Beef",
    image: "src/images/chicken-wrap.jpg",
  },
  {
    id: 4,
    title: "Chicken Korma",
    category: "Vegetarian",
    image: "src/images/chicken-korma.jpg",
  },
  {
    id: 5,
    title: "Salmon and Rice",
    category: "Fish",
    image: "src/images/salmon-rice.jpg",
  },
>>>>>>> 5a163940a1fc1af55b43adfbfbee9e14b7687f90
];

let loggedIn = localStorage.getItem("loggedIn") === "true";
let likes = JSON.parse(localStorage.getItem("likes")) || [];
let favourites = JSON.parse(localStorage.getItem("favourites")) || [];
let searchText = "";
let selectedCategory = "";

const page = document.body.id;

if ((page === "likes" || page === "favourites") && !loggedIn) {
  alert("Please log in first");
  window.location.href = "index.html";
}

function updateHeader() {
  document.getElementById("login-btn").style.display = loggedIn ? "none" : "inline";

  const links = document.querySelectorAll(".logged-in-only");
  links.forEach((link) => {
    link.style.display = loggedIn ? "inline" : "none";
  });
}

document.getElementById("login-btn").addEventListener("click", openLogin);

document.getElementById("logout-btn").addEventListener("click", () => {
  loggedIn = false;
  localStorage.setItem("loggedIn", "false");
  window.location.href = "index.html";
});

document.getElementById("search").addEventListener("input", (e) => {
  searchText = e.target.value.toLowerCase();
  showRecipes();
});

const themeBtn = document.getElementById("theme-btn");
<<<<<<< HEAD
=======
const modal = document.getElementById("login-modal");
const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");
const signupModal = document.getElementById("signup-modal");
const signupForm = document.getElementById("signup-form");
const signupError = document.getElementById("signup-error");

// ---------- API ----------
async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, body };
}

function renderAuth() {
  loginBtn.textContent = state.loggedIn ? "Logout" : "Login";
}

// Restore the logged-in state from the session cookie on page load.
async function loadAccount() {
  try {
    const { ok, body } = await api("/api/account");
    state.loggedIn = ok && body?.role === "User";
  } catch {
    state.loggedIn = false;
  }
  renderAuth();
}

function showLoginError(message) {
  loginError.textContent = message;
  loginError.hidden = !message;
}
>>>>>>> 5a163940a1fc1af55b43adfbfbee9e14b7687f90

if (localStorage.getItem("darkMode") === "true") {
  document.body.classList.add("dark");
  themeBtn.textContent = "☀️";
}

<<<<<<< HEAD
themeBtn.addEventListener("click", () => {
  document.body.classList.toggle("dark");
  const isDark = document.body.classList.contains("dark");
  themeBtn.textContent = isDark ? "☀️" : "🌙";
  localStorage.setItem("darkMode", isDark);
});

function openLogin() {
  const popup = document.getElementById("login-popup");
  if (popup) {
    popup.style.display = "flex";
=======
function renderRecipes() {
  const term = state.search.toLowerCase();
  const visible = recipes.filter(
    (r) =>
      r.title.toLowerCase().includes(term) &&
      (!state.category || r.category === state.category),
  );

  recipeGrid.innerHTML = visible
    .map(
      (r) => `
      <article class="card" data-id="${r.id}">
        <img src="${r.image}" alt="${r.title}" />
        <button class="icon-btn bookmark ${state.saved.has(r.id) ? "on" : ""}" data-action="save" aria-label="Save recipe">${bookmarkIcon}</button>
        <button class="icon-btn heart ${state.liked.has(r.id) ? "on" : ""}" data-action="like" aria-label="Like recipe">${heartIcon}</button>
        <h3>${r.title}</h3>
      </article>`,
    )
    .join("");

  noResults.hidden = visible.length > 0;
}

// ---------- Modal ----------
function openModal() {
  modal.hidden = false;
}

function closeModal() {
  modal.hidden = true;
  loginForm.reset();
  showLoginError("");
}

// ---------- Events ----------
categoryList.addEventListener("click", (e) => {
  const btn = e.target.closest(".category");
  if (!btn) return;
  const name = btn.dataset.category;
  state.category = state.category === name ? null : name; // click again to clear
  renderCategories();
  renderRecipes();
});

searchInput.addEventListener("input", (e) => {
  state.search = e.target.value;
  renderRecipes();
});

recipeGrid.addEventListener("click", (e) => {
  const card = e.target.closest(".card");
  if (!card) return;
  const id = Number(card.dataset.id);
  const action = e.target.closest(".icon-btn")?.dataset.action;

  if (!action) {
    // TODO: link to the recipe detail page (slide 4 in Figma)
    console.log("Open recipe", id);
    return;
  }

  if (!state.loggedIn) {
    openModal();
    return;
  }

  const set = action === "like" ? state.liked : state.saved;
  if (set.has(id)) set.delete(id);
  else set.add(id);
  renderRecipes();
});

loginBtn.addEventListener("click", async () => {
  if (state.loggedIn) {
    try {
      await api("/api/logout", { method: "POST" });
    } catch {
      // Network failure: still clear local state; the cookie expires server-side.
    }
    state.loggedIn = false;
    renderAuth();
>>>>>>> 5a163940a1fc1af55b43adfbfbee9e14b7687f90
  } else {
    window.location.href = "index.html";
  }
}

const loginForm = document.getElementById("login-form");

<<<<<<< HEAD
if (loginForm) {
  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    loggedIn = true;
    localStorage.setItem("loggedIn", "true");
    document.getElementById("login-popup").style.display = "none";
    loginForm.reset();
    updateHeader();
  });

  document.getElementById("close-popup").addEventListener("click", () => {
    document.getElementById("login-popup").style.display = "none";
  });
}

function showCategories() {
  const box = document.getElementById("categories");
  if (!box) return;
=======
// Returns an error message, or null on success (state is updated on success).
async function login(identifier, password) {
  try {
    const { ok, status, body } = await api("/api/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    });
    if (!ok) {
      return status === 401
        ? "Incorrect username/email or password."
        : (body?.error ?? "Login failed. Please try again.");
    }
  } catch {
    return "Could not reach the server. Please try again later.";
  }
  state.loggedIn = true;
  renderAuth();
  return null;
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  showLoginError("");
  const { identifier, password } = Object.fromEntries(new FormData(loginForm));

  const error = await login(identifier, password);
  if (error) {
    showLoginError(error);
    return;
  }
  closeModal();
});

// ---------- Sign-up ----------
function showSignupError(message) {
  signupError.textContent = message;
  signupError.hidden = !message;
}

function openSignup() {
  closeModal();
  signupModal.hidden = false;
}

function closeSignup() {
  signupModal.hidden = true;
  signupForm.reset();
  showSignupError("");
}

document.getElementById("create-account").addEventListener("click", openSignup);

document.getElementById("back-to-login").addEventListener("click", () => {
  closeSignup();
  openModal();
});

signupModal.addEventListener("click", (e) => {
  if (e.target === signupModal || e.target.closest(".modal-close")) {
    closeSignup();
  }
});

signupForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  showSignupError("");
  const { username, email, password, confirm } = Object.fromEntries(
    new FormData(signupForm),
  );

  if (password !== confirm) {
    showSignupError("Passwords do not match.");
    return;
  }

  try {
    const { ok, status, body } = await api("/api/users", {
      method: "POST",
      body: JSON.stringify({ username, email, password }),
    });
    if (!ok) {
      showSignupError(
        status === 409
          ? "That username or email is already in use."
          : (body?.error ?? "Could not create the account."),
      );
      return;
    }
  } catch {
    showSignupError("Could not reach the server. Please try again later.");
    return;
  }

  // Account created: log the new user straight in.
  const error = await login(username, password);
  if (error) {
    showSignupError(`Account created, but automatic login failed. ${error}`);
    return;
  }
  closeSignup();
});

// Hide broken images until the real files are added
document.addEventListener(
  "error",
  (e) => {
    if (e.target.tagName === "IMG") e.target.style.visibility = "hidden";
  },
  true,
);
>>>>>>> 5a163940a1fc1af55b43adfbfbee9e14b7687f90

  box.innerHTML = "";
  categories.forEach((cat) => {
    const selected = selectedCategory === cat.name ? "selected" : "";
    box.innerHTML += `
      <div class="category ${selected}" onclick="pickCategory('${cat.name}')">
        <div class="circle" style="background-image: url(${cat.image}); background-size: cover; background-position: center;"></div>
        <p>${cat.name}</p>
      </div>`;
  });
}

function pickCategory(name) {
 
  if (selectedCategory === name) {
    selectedCategory = "";
  } else {
    selectedCategory = name;
  }
  showCategories();
  showRecipes();
}

<<<<<<< HEAD
function showRecipes() {
  const box = document.getElementById("recipes");
  let list = recipes;

  if (page === "likes") list = list.filter((r) => likes.includes(r.id));
  if (page === "favourites") list = list.filter((r) => favourites.includes(r.id));
  if (selectedCategory) list = list.filter((r) => r.category === selectedCategory);
  if (searchText) list = list.filter((r) => r.name.toLowerCase().includes(searchText));

  box.innerHTML = "";

  if (list.length === 0) {
    box.innerHTML = "<p class='empty'>Nothing here yet.</p>";
    return;
  }

  list.forEach((recipe) => {
    const liked = likes.includes(recipe.id) ? "on" : "";
    const saved = favourites.includes(recipe.id) ? "on" : "";

    box.innerHTML += `
      <div class="card">
        <a href="recipe.html?id=${recipe.id}">
          <div class="card-pic" style="background-image: url(${recipe.image}); background-size: cover; background-position: center;"></div>
          <p>${recipe.name}</p>
        </a>
        <button class="save-btn ${saved}" onclick="toggleFavourite(${recipe.id})">&#9873;</button>
        <button class="like-btn ${liked}" onclick="toggleLike(${recipe.id})">&#9829;</button>
      </div>`;
  });
}

function toggleLike(id) {
  if (!loggedIn) {
    openLogin();
    return;
  }

  if (likes.includes(id)) {
    likes = likes.filter((x) => x !== id);
  } else {
    likes.push(id);
  }
  localStorage.setItem("likes", JSON.stringify(likes));
  showRecipes();
}

function toggleFavourite(id) {
  if (!loggedIn) {
    openLogin();
    return;
  }

  if (favourites.includes(id)) {
    favourites = favourites.filter((x) => x !== id);
  } else {
    favourites.push(id);
  }
  localStorage.setItem("favourites", JSON.stringify(favourites));
  showRecipes();
}

updateHeader();
showCategories();
showRecipes();
=======
// ---------- Start ----------
renderCategories();
renderRecipes();
loadAccount();
>>>>>>> 5a163940a1fc1af55b43adfbfbee9e14b7687f90
