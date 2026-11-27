// Recipe detail page (recipe.html?id=N).
import {recipes} from "./data.js";
import {isLoggedIn, logout, renderHeader, setupTheme} from "./common.js";

const id = Number(new URLSearchParams(window.location.search).get("id"));
const recipe = recipes.find((r) => r.id === id);
const nameEl = document.getElementById("recipe-name");

if (!recipe) {
  nameEl.textContent = "Recipe not found";
} else {
  document.title = `${recipe.title} - Rooted Recipes`;
  nameEl.textContent = recipe.title;

  const img = document.getElementById("recipe-img");
  img.src = recipe.image;
  img.alt = recipe.title;
  img.onerror = () => {
    img.style.visibility = "hidden";
  };

  // Built with textContent rather than innerHTML so recipe text is never parsed as HTML
  const ingredientList = document.getElementById("ingredients");
  for (const [amount, item] of recipe.ingredients) {
    const li = document.createElement("li");
    const b = document.createElement("b");
    b.textContent = amount;
    li.append(b, ` ${item}`);
    ingredientList.append(li);
  }

  const instructionList = document.getElementById("instructions");
  for (const step of recipe.instructions) {
    const li = document.createElement("li");
    li.textContent = step;
    instructionList.append(li);
  }
}

// ---------- Header ----------
let loggedIn = false;
const loginBtn = document.getElementById("login-btn");

loginBtn.addEventListener("click", async () => {
  if (loggedIn) {
    await logout();
    loggedIn = false;
    renderHeader(false);
  } else {
    window.location.href = "index.html"; // log in from the home page
  }
});

setupTheme();
isLoggedIn().then((ok) => {
  loggedIn = ok;
  renderHeader(ok);
});
