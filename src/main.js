//  Data
const categories = [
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
];

// ---------- State ----------
const state = {
  loggedIn: false,
  search: "",
  category: null,
  liked: new Set(),
  saved: new Set(),
};

// ---------- Icons ----------
const heartIcon = `<svg viewBox="0 0 24 24" stroke-width="2"><path d="M12 21s-7.5-4.6-10-9.3C.4 8.4 2.3 4 6.4 4c2.3 0 3.9 1.3 5.6 3.3C13.7 5.3 15.3 4 17.6 4c4.1 0 6 4.4 4.4 7.7C19.5 16.4 12 21 12 21z"/></svg>`;
const bookmarkIcon = `<svg viewBox="0 0 24 24" stroke-width="2"><path d="M6 2h12v20l-6-5-6 5z"/></svg>`;

// ---------- Elements ----------
const categoryList = document.getElementById("categories");
const recipeGrid = document.getElementById("recipes");
const noResults = document.getElementById("no-results");
const searchInput = document.getElementById("search");
const loginBtn = document.getElementById("login-btn");
const themeBtn = document.getElementById("theme-btn");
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
    headers: {"Content-Type": "application/json"},
    ...options,
  });
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  return {ok: res.ok, status: res.status, body};
}

function renderAuth() {
  loginBtn.textContent = state.loggedIn ? "Logout" : "Login";
}

// Restore the logged-in state from the session cookie on page load.
async function loadAccount() {
  try {
    const {ok, body} = await api("/api/account");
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

// ---------- Rendering ----------
function renderCategories() {
  categoryList.innerHTML = categories
    .map(
      (c) => `
      <li>
        <button class="category ${state.category === c.name ? "active" : ""}" data-category="${c.name}">
          <img src="${c.image}" alt="${c.name}" />
          <span>${c.name}</span>
        </button>
      </li>`,
    )
    .join("");
}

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
      await api("/api/logout", {method: "POST"});
    } catch {
      // Network failure: still clear local state; the cookie expires server-side.
    }
    state.loggedIn = false;
    renderAuth();
  } else {
    openModal();
  }
});

modal.addEventListener("click", (e) => {
  if (e.target === modal || e.target.closest(".modal-close")) closeModal();
});

// Returns an error message, or null on success (state is updated on success).
async function login(identifier, password) {
  try {
    const {ok, status, body} = await api("/api/login", {
      method: "POST",
      body: JSON.stringify({identifier, password}),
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
  const {identifier, password} = Object.fromEntries(new FormData(loginForm));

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
  const {username, email, password, confirm} = Object.fromEntries(
    new FormData(signupForm),
  );

  if (password !== confirm) {
    showSignupError("Passwords do not match.");
    return;
  }

  try {
    const {ok, status, body} = await api("/api/users", {
      method: "POST",
      body: JSON.stringify({username, email, password}),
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

// ---------- Dark / light mode ----------
function applyTheme(theme) {
  const dark = theme === "dark";
  if (dark) document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;

  if (themeBtn) {
    themeBtn.textContent = dark ? "☀️" : "🌙";
    themeBtn.setAttribute(
      "aria-label",
      dark ? "Switch to light mode" : "Switch to dark mode",
    );
  }

  try {
    localStorage.setItem("theme", theme);
  } catch {
    // storage blocked – theme just won't be remembered
  }
}

if (themeBtn) {
  themeBtn.addEventListener("click", () => {
    const isDark = document.documentElement.dataset.theme === "dark";
    applyTheme(isDark ? "light" : "dark");
  });
} else {
  console.warn("No #theme-btn found – add the 🌙 button to index.html");
}

applyTheme(
  document.documentElement.dataset.theme === "dark" ? "dark" : "light",
);

// ---------- Start ----------
renderCategories();
renderRecipes();
loadAccount();
