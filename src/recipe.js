// recipe page, e.g. recipe.html?id=1
import {loadComments, showCommentForm} from "./comments.js";
import {clearRecipeCache, fetchRecipe, resized} from "./data.js";
import {
  api,
  isLoggedIn,
  logout,
  renderHeader,
  setupTheme,
  wasLoggedIn,
} from "./common.js";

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

  document.getElementById("recipe-panel").classList.remove("loading");

  if (recipe.isOwner) {
    document.getElementById("edit-btn").href =
      `add-recipe.html?id=${encodeURIComponent(recipe.id)}`;
    document.getElementById("owner-actions").hidden = false;
  }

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
  img.src = resized(recipe.image, 1000); // an empty src also fires onerror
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
  try {
    const recipe = id ? await fetchRecipe(id) : null;
    if (recipe) showRecipe(recipe);
    else nameEl.textContent = "Recipe not found";
    return recipe;
  } catch (error) {
    console.error(error);
    nameEl.textContent = "Could not load this recipe. Please try again later.";
    return null;
  }
}

// ---------- Delete ----------
// returns an error message, or null if worked
async function deleteRecipe() {
  try {
    const {ok, status} = await api(`/api/recipes/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (ok) return null;
    if (status === 401) return "Please log in again to delete this recipe.";
    if (status === 404) return "This recipe has already been deleted.";
    return "Could not delete the recipe. Please try again.";
  } catch {
    return "Could not reach the server. Please try again later.";
  }
}

const deleteBtn = document.getElementById("delete-btn");
deleteBtn.addEventListener("click", async () => {
  if (!confirm(`Delete "${nameEl.textContent}"? This can't be undone.`)) return;

  deleteBtn.disabled = true;
  const error = await deleteRecipe();
  if (!error) {
    clearRecipeCache();
    window.location.href = "index.html";
    return;
  }
  deleteBtn.disabled = false;
  document.getElementById("owner-message").textContent = error;
});

// ---------- Search ----------
// searches from the home page
document.getElementById("search").addEventListener("keydown", (e) => {
  const term = e.target.value.trim();
  if (e.key !== "Enter" || !term) return;
  window.location.href = `index.html?search=${encodeURIComponent(term)}`;
});

// ---------- Header ----------
let loggedIn = wasLoggedIn();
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
  const recipe = await loadRecipe();
  loggedIn = await isLoggedIn();
  renderHeader(loggedIn);

  // the sample recipes can't currently be commented on
  if (typeof recipe?.id !== "string") return;
  showCommentForm(loggedIn);
  await loadComments(recipe.id);
}
start();
