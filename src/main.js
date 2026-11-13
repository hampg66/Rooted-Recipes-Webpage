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
const createAccountBtn = document.getElementById("create-account");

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

loginBtn.addEventListener("click", () => {
  if (state.loggedIn) {
    state.loggedIn = false;
    loginBtn.textContent = "Login";
  } else {
    openModal();
  }
});

modal.addEventListener("click", (e) => {
  if (e.target === modal || e.target.closest(".modal-close")) closeModal();
});

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  // TODO: replace with a real call to your back end
  state.loggedIn = true;
  loginBtn.textContent = "Logout";
  closeModal();
});

if (createAccountBtn) {
  createAccountBtn.addEventListener("click", () => {
    // TODO: link to the sign-up page (issue #7)
    alert("Account creation coming soon!");
  });
}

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
    themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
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
  console.warn('No #theme-btn found – add the 🌙 button to index.html');
}

applyTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");

// ---------- Start ----------
renderCategories();
renderRecipes();
