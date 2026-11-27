// Recipe listing pages: home (index.html), likes.html and favourites.html.
import {categories, recipes} from "./data.js";
import {
  api,
  hideBrokenImages,
  isLoggedIn,
  loadSet,
  logout,
  renderHeader,
  requireLogin,
  saveSet,
  setupTheme,
} from "./common.js";

// "home", "likes" or "favourites" (from <body data-page>)
const page = document.body.dataset.page ?? "home";

// ---------- State ----------
const state = {
  loggedIn: false,
  search: "",
  category: null,
  liked: loadSet("likes"),
  saved: loadSet("favourites"),
};

// ---------- Icons ----------
const heartIcon = `<svg viewBox="0 0 24 24" stroke-width="2"><path d="M12 21s-7.5-4.6-10-9.3C.4 8.4 2.3 4 6.4 4c2.3 0 3.9 1.3 5.6 3.3C13.7 5.3 15.3 4 17.6 4c4.1 0 6 4.4 4.4 7.7C19.5 16.4 12 21 12 21z"/></svg>`;
const bookmarkIcon = `<svg viewBox="0 0 24 24" stroke-width="2"><path d="M6 2h12v20l-6-5-6 5z"/></svg>`;

// ---------- Elements ----------
// The categories and the login/sign-up modals only exist on the home page.
const categoryList = document.getElementById("categories");
const recipeGrid = document.getElementById("recipes");
const noResults = document.getElementById("no-results");
const searchInput = document.getElementById("search");
const loginBtn = document.getElementById("login-btn");
const modal = document.getElementById("login-modal");
const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");
const signupModal = document.getElementById("signup-modal");
const signupForm = document.getElementById("signup-form");
const signupError = document.getElementById("signup-error");

function setLoggedIn(loggedIn) {
  state.loggedIn = loggedIn;
  renderHeader(loggedIn);
}

// Restore the logged-in state from the session cookie on page load.
async function loadAccount() {
  setLoggedIn(await isLoggedIn());
}

function showLoginError(message) {
  loginError.textContent = message;
  loginError.hidden = !message;
}

// ---------- Rendering ----------
function renderCategories() {
  if (!categoryList) return;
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
      (!state.category || r.category === state.category) &&
      (page !== "likes" || state.liked.has(r.id)) &&
      (page !== "favourites" || state.saved.has(r.id)),
  );

  recipeGrid.innerHTML = visible
    .map(
      (r) => `
      <article class="card" data-id="${r.id}">
        <a href="recipe.html?id=${r.id}" class="card-link">
          <img src="${r.image}" alt="${r.title}" />
          <h3>${r.title}</h3>
        </a>
        <button class="icon-btn bookmark ${state.saved.has(r.id) ? "on" : ""}" data-action="save" aria-label="Save recipe">${bookmarkIcon}</button>
        <button class="icon-btn heart ${state.liked.has(r.id) ? "on" : ""}" data-action="like" aria-label="Like recipe">${heartIcon}</button>
      </article>`,
    )
    .join("");

  noResults.hidden = visible.length > 0;
}

// ---------- Modal ----------
function openModal() {
  if (modal) modal.hidden = false;
  else window.location.href = "index.html"; // log in from the home page
}

function closeModal() {
  modal.hidden = true;
  loginForm.reset();
  showLoginError("");
}

// ---------- Events ----------
categoryList?.addEventListener("click", (e) => {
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
  const btn = e.target.closest(".icon-btn");
  if (!btn) return; // the rest of the card is a link to the recipe page
  const id = Number(btn.closest(".card").dataset.id);

  if (!state.loggedIn) {
    openModal();
    return;
  }

  const like = btn.dataset.action === "like";
  const set = like ? state.liked : state.saved;
  if (set.has(id)) set.delete(id);
  else set.add(id);
  saveSet(like ? "likes" : "favourites", set);
  renderRecipes();
});

loginBtn.addEventListener("click", async () => {
  if (state.loggedIn) {
    await logout();
    setLoggedIn(false);
    // The likes and favourites pages are for logged-in users only
    if (page !== "home") window.location.href = "index.html";
  } else {
    openModal();
  }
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
  setLoggedIn(true);
  return null;
}

function setupLoginModal() {
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest(".modal-close")) closeModal();
  });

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
}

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

function setupSignupModal() {
  document
    .getElementById("create-account")
    .addEventListener("click", openSignup);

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
}

// ---------- Start ----------
hideBrokenImages();
setupTheme();
if (modal) setupLoginModal();
if (signupModal) setupSignupModal();
renderCategories();
renderRecipes();

if (page === "home") {
  loadAccount();
} else {
  requireLogin().then((ok) => ok && setLoggedIn(true));
}
