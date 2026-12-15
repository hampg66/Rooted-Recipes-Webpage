// used by index.html, likes.html and favourites.html
import {cachedRecipes, categories, fetchRecipes, resized} from "./data.js";
import {
  api,
  hideBrokenImages,
  isLoggedIn,
  logout,
  renderHeader,
  requireLogin,
  setupTheme,
  wasLoggedIn,
} from "./common.js";

// which page we're on, set with data-page on <body>
const page = document.body.dataset.page ?? "home";

// ---------- State ----------
const state = {
  recipes: cachedRecipes(), // null until loaded
  loggedIn: wasLoggedIn(),
  search: new URLSearchParams(window.location.search).get("search") ?? "",
  category: null,
  liked: new Set(),
  saved: new Set(),
  savedLoaded: false,
};

// ---------- Icons ----------
const heartIcon = `<svg viewBox="0 0 24 24" stroke-width="2"><path d="M12 21s-7.5-4.6-10-9.3C.4 8.4 2.3 4 6.4 4c2.3 0 3.9 1.3 5.6 3.3C13.7 5.3 15.3 4 17.6 4c4.1 0 6 4.4 4.4 7.7C19.5 16.4 12 21 12 21z"/></svg>`;
const bookmarkIcon = `<svg viewBox="0 0 24 24" stroke-width="2"><path d="M6 2h12v20l-6-5-6 5z"/></svg>`;

// ---------- Elements ----------
// categories and the login/sign-up popups are only on the home page
const categoryList = document.getElementById("categories");
const recipeGrid = document.getElementById("recipes");
const noResults = document.getElementById("no-results");
const noResultsText = noResults.textContent;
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

// check if the user is already logged in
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
        <button class="category" data-category="${c.name}">
          <img src="${c.image}" alt="${c.name}" />
          <span>${c.name}</span>
        </button>
      </li>`,
    )
    .join("");
}

function showActiveCategory() {
  categoryList.querySelectorAll(".category").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.category === state.category);
  });
}

function escapeHtml(text) {
  const entities = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return String(text).replace(/[&<>"']/g, (c) => entities[c]);
}

// cards are kept and reused, so their pictures don't need to reload
const cards = new Map();

function getCard(r) {
  const content = `
    <a href="recipe.html?id=${encodeURIComponent(r.id)}" class="card-link">
      <img src="${escapeHtml(resized(r.image, 600))}" alt="${escapeHtml(r.title)}" />
      <h3>${r.isPrivate ? "🔒 " : ""}${escapeHtml(r.title)}</h3>
    </a>
    <button class="icon-btn bookmark" data-action="save" aria-label="Save recipe">${bookmarkIcon}</button>
    <button class="icon-btn heart" data-action="like" aria-label="Like recipe">${heartIcon}</button>`;

  let card = cards.get(r.id);
  if (card?.content !== content) {
    const el = document.createElement("article");
    el.className = "card";
    el.dataset.id = r.id;
    el.innerHTML = content;
    card = {el, content};
    cards.set(r.id, card);
  }

  card.el
    .querySelector(".bookmark")
    .classList.toggle("on", state.saved.has(r.id));
  card.el.querySelector(".heart").classList.toggle("on", state.liked.has(r.id));
  return card.el;
}

// grey boxes shown while the recipes are loading
function renderLoading() {
  if (page !== "home") return;
  recipeGrid.innerHTML = `<div class="card-loading"></div>`.repeat(8);
}

function renderRecipes() {
  if (!state.recipes || (page !== "home" && !state.savedLoaded)) {
    renderLoading();
    return;
  }

  const term = state.search.toLowerCase();
  const visible = state.recipes
    .filter(
      (r) =>
        r.title.toLowerCase().includes(term) &&
        (!state.category || r.category === state.category) &&
        (page !== "likes" || state.liked.has(r.id)) &&
        (page !== "favourites" || state.saved.has(r.id)),
    )
    .map(getCard);

  // leave the page alone if it already shows these cards
  const shown = [...recipeGrid.children];
  const changed =
    shown.length !== visible.length || shown.some((el, i) => el !== visible[i]);
  if (changed) recipeGrid.replaceChildren(...visible);

  noResults.hidden = visible.length > 0;
}

// ---------- Modal ----------
function openModal() {
  if (modal) modal.hidden = false;
  else window.location.href = "index.html"; // login popup is on the home page
}

function closeModal() {
  modal.hidden = true;
  loginForm.reset();
  showLoginError("");
}

// ---------- Likes and favourites ----------
let queue = Promise.resolve();
function inOrder(task) {
  queue = queue.then(task).catch(console.error);
  return queue;
}

function markSaved(kind, id, on) {
  const set = kind === "like" ? state.liked : state.saved;
  if (on) set.add(id);
  else set.delete(id);
  renderRecipes();
}

async function sendSaved(kind, id, on) {
  try {
    return await api(`/api/recipes/${encodeURIComponent(id)}/${kind}`, {
      method: on ? "PUT" : "DELETE",
      keepalive: true,
    });
  } catch {
    return {ok: false};
  }
}

const saving = new Set();

async function toggleSaved(kind, id) {
  const key = `${kind} ${id}`;
  if (saving.has(key)) return;
  saving.add(key);

  const on = !(kind === "like" ? state.liked : state.saved).has(id);
  markSaved(kind, id, on);

  await inOrder(async () => {
    const {ok, status} = await sendSaved(kind, id, on);
    if (!state.loggedIn) return; // logged out while saving
    markSaved(kind, id, ok ? on : !on);
    if (status === 401) {
      setLoggedIn(false);
      clearSaved();
      renderRecipes();
      openModal();
    } else if (!ok) {
      alert("Could not save your change. Please try again.");
    }
  });
  saving.delete(key);
}

function clearSaved() {
  state.liked = new Set();
  state.saved = new Set();
}

async function loadSaved() {
  try {
    const {ok, status, body} = await api("/api/saved");
    if (!ok) throw new Error(`status ${status}`);
    if (!state.loggedIn) return;
    state.liked = new Set(body.likes);
    state.saved = new Set(body.favourites);
  } catch (error) {
    console.error("Could not load likes and favourites:", error);
    if (page !== "home") {
      noResults.textContent =
        "Could not load your recipes. Please try again later.";
    }
  }
  state.savedLoaded = true;
  renderRecipes();
}

// ---------- Events ----------
categoryList?.addEventListener("click", (e) => {
  const btn = e.target.closest(".category");
  if (!btn) return;
  const name = btn.dataset.category;
  state.category = state.category === name ? null : name; // clicking again clears it
  showActiveCategory();
  renderRecipes();
});

searchInput.value = state.search;
searchInput.addEventListener("input", (e) => {
  state.search = e.target.value;
  renderRecipes();
});

recipeGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".icon-btn");
  if (!btn) return; // the card itself is a link
  const cardId = btn.closest(".card").dataset.id;
  const {id} = state.recipes.find((r) => String(r.id) === cardId);

  if (!state.loggedIn) {
    openModal();
    return;
  }

  toggleSaved(btn.dataset.action === "like" ? "like" : "favourite", id);
});

loginBtn.addEventListener("click", async () => {
  if (state.loggedIn) {
    await logout();
    setLoggedIn(false);
    clearSaved();
    loadRecipes(); // hides private recipes
    // likes/favourites need you to be logged in
    if (page !== "home") window.location.href = "index.html";
  } else {
    openModal();
  }
});

// returns an error message, or null if it worked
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
  loadRecipes(); // shows their private recipes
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

    // log them in straight after signing up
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

async function loadRecipes() {
  const recipes = await fetchRecipes();
  state.recipes = recipes ?? cachedRecipes() ?? [];
  noResults.textContent =
    recipes || state.recipes.length > 0
      ? noResultsText
      : "Could not load the recipes. Please try again later.";
  renderRecipes();
  if (state.loggedIn) await inOrder(loadSaved);
}

// likes and favourites previously saved here
try {
  localStorage.removeItem("likes");
  localStorage.removeItem("favourites");
} catch {
  // localStorage might be blocked
}

// Wait for the account before loading recipes
if (page === "home") {
  loadAccount().then(loadRecipes);
} else {
  requireLogin().then((ok) => {
    if (!ok) return;
    setLoggedIn(true);
    loadRecipes();
  });
}
