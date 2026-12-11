// recipe page, e.g. recipe.html?id=1
import {fetchRecipe} from "./data.js";
import {isLoggedIn, logout, renderHeader, setupTheme} from "./common.js";

const id = new URLSearchParams(window.location.search).get("id") ?? "";
const nameEl = document.getElementById("recipe-name");

// fills in a line of text. stays hidden if there's nothing to show
function showText(elementId, text) {
  const el = document.getElementById(elementId);
  el.textContent = text;
  el.hidden = !text;
}

function showRecipe(recipe) {
  document.title = `${recipe.title} - Rooted Recipes`;
  nameEl.textContent = recipe.title;

  const {prepMinutes, cookMinutes, servings} = recipe;
  showText("recipe-description", recipe.description ?? "");
  showText(
    "recipe-details",
    [
      prepMinutes && `Prep ${prepMinutes} min`,
      cookMinutes && `Cook ${cookMinutes} min`,
      servings && `Serves ${servings}`,
    ]
      .filter(Boolean)
      .join(" · "),
  );

  const img = document.getElementById("recipe-img");
  img.onerror = () => {
    img.style.visibility = "hidden";
  };
  img.src = recipe.image; // an empty src also fires onerror
  img.alt = recipe.title;

  // using textContent instead of innerHTML so the text can't inject HTML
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

async function loadRecipe() {
  nameEl.textContent = "Loading...";
  try {
    const recipe = id ? await fetchRecipe(id) : null;
    if (recipe) showRecipe(recipe);
    else nameEl.textContent = "Recipe not found";
  } catch (error) {
    console.error(error);
    nameEl.textContent = "Could not load this recipe. Please try again later.";
  }
}

// ---------- Header ----------
let loggedIn = false;
const loginBtn = document.getElementById("login-btn");

loginBtn.addEventListener("click", async () => {
  if (loggedIn) {
    await logout();
    // reload so a private recipe doesn't stay on screen
    window.location.reload();
  } else {
    window.location.href = "index.html"; // login popup is on the home page
  }
});

setupTheme();

async function start() {
  // one request at a time
  await loadRecipe();
  loggedIn = await isLoggedIn();
  renderHeader(loggedIn);
}
start();
