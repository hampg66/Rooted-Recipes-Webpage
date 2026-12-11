// add recipe page, also edits one
// TODO: upload the picture functionality
import {api, requireLogin, setupTheme} from "./common.js";
import {categories, clearRecipeCache, resized} from "./data.js";

setupTheme();

// set when editing a recipe, null when adding
const editId = new URLSearchParams(window.location.search).get("id");

const form = document.getElementById("recipe-form");
const picInput = document.getElementById("pic-input");
const picBox = document.getElementById("pic-box");
const message = document.getElementById("message");

for (const {name} of categories) form.elements.category.add(new Option(name));

picInput.addEventListener("change", () => {
  const file = picInput.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    picBox.style.backgroundImage = `url(${reader.result})`;
    picBox.textContent = "";
  };
  reader.readAsDataURL(file);
});

// ---------- Editing ----------
// the recipe's ingredients before editing
const originalIngredients = new Map();

function ingredientLine(i) {
  if (typeof i === "string") return i;
  return [i.quantity, i.unit, i.name].filter(Boolean).join(" ");
}

function fillForm(recipe) {
  const fields = form.elements;
  for (const i of recipe.ingredients) {
    originalIngredients.set(ingredientLine(i), i);
  }

  const {category} = recipe;
  if (category && !categories.some((c) => c.name === category)) {
    fields.category.add(new Option(category));
  }

  fields.title.value = recipe.title;
  fields.description.value = recipe.description;
  fields.category.value = category ?? "";
  fields.privacy.value = recipe.privacy;
  fields.prep.value = recipe.prep_time_minutes || "";
  fields.cook.value = recipe.cook_time_minutes || "";
  fields.servings.value = recipe.servings;
  fields.ingredients.value = recipe.ingredients.map(ingredientLine).join("\n");
  fields.instructions.value = recipe.steps
    .map((s) => (typeof s === "string" ? s : s.instruction))
    .join("\n");

  if (recipe.thumbnail_url) {
    picBox.style.backgroundImage = `url(${JSON.stringify(resized(recipe.thumbnail_url, 600))})`;
  }
}

function disableButtons(disabled) {
  form.querySelectorAll("button[type=submit]").forEach((b) => {
    b.disabled = disabled;
  });
}

async function startEditing() {
  const recipePage = `recipe.html?id=${encodeURIComponent(editId)}`;
  document.title = "Edit Recipe - Rooted Recipes";
  document.getElementById("page-heading").textContent = "Edit Recipe";
  document.getElementById("back-link").href = recipePage;
  document.getElementById("privacy-field").hidden = false;
  document.getElementById("private-btn").remove();
  document.getElementById("public-btn").textContent = "Save Changes";
  picInput.disabled = true; // TODO: allow changing the picture
  picBox.textContent = "";
  disableButtons(true);

  if (!(await requireLogin())) return;
  try {
    const {ok, status, body} = await api(
      `/api/recipes/${encodeURIComponent(editId)}`,
    );
    if (status === 404 || (ok && !body?.is_owner)) {
      message.textContent = "You can only edit your own recipes.";
      return;
    }
    if (!ok) throw new Error(`status ${status}`);
    fillForm(body);
    disableButtons(false);
  } catch (error) {
    console.error("Could not load recipe:", error);
    message.textContent = "Could not load this recipe. Please try again later.";
  } finally {
    delete document.documentElement.dataset.loading;
  }
}

// ---------- Saving ----------
// one ingredient or step per line
function toLines(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

// returns an error message, or null if worked
async function saveRecipe(recipe) {
  try {
    const path = editId
      ? `/api/recipes/${encodeURIComponent(editId)}`
      : "/api/recipes";
    const {ok, status, body} = await api(path, {
      method: editId ? "PUT" : "POST",
      body: JSON.stringify(recipe),
    });
    if (ok) return null;
    if (status === 401) return "Please log in again to save your recipe.";
    return body?.error ?? "Could not save the recipe. Please try again.";
  } catch {
    return "Could not reach the server. Please try again later.";
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  // adding has a button for each, editing has menu
  const privacy = editId ? form.elements.privacy.value : e.submitter.value;
  const fields = form.elements;
  const hasPicture = picInput.files.length > 0;

  // stop a second click from saving twice
  disableButtons(true);
  message.textContent = "Saving...";

  const error = await saveRecipe({
    title: fields.title.value.trim(),
    description: fields.description.value.trim(),
    category: fields.category.value || null,
    privacy,
    prep_time_minutes: Number(fields.prep.value) || 0,
    cook_time_minutes: Number(fields.cook.value) || 0,
    servings: Number(fields.servings.value) || 1,
    ingredients: toLines(fields.ingredients.value).map(
      (line) => originalIngredients.get(line) ?? {name: line},
    ),
    steps: toLines(fields.instructions.value).map((instruction) => ({
      instruction,
    })),
  });

  disableButtons(false);
  if (error) {
    message.textContent = error; // keep what was typed
    return;
  }

  clearRecipeCache();
  if (editId) {
    window.location.href = `recipe.html?id=${encodeURIComponent(editId)}`;
    return;
  }

  message.textContent =
    privacy === "public" ? "Recipe added publicly!" : "Recipe added privately!";
  if (hasPicture) message.textContent += " Pictures can't be saved yet.";
  form.reset();
  picBox.style.backgroundImage = "";
  picBox.textContent = "Add image";
});

if (editId) startEditing();
else requireLogin();
