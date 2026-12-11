// add recipe page, also edits one
// TODO: upload the picture functionality
import {api, requireLogin, setupTheme, showMessage} from "./common.js";
import {categories, clearRecipeCache, resized} from "./data.js";
import {uploadPicture} from "./upload.js";

setupTheme();

// set when editing a recipe, null when adding
const editId = new URLSearchParams(window.location.search).get("id");

const form = document.getElementById("recipe-form");
const picInput = document.getElementById("pic-input");
const picBox = document.getElementById("pic-box");

for (const {name} of categories) form.elements.category.add(new Option(name));

let newPicture;

function showPicture(src) {
  picBox.style.backgroundImage = src ? `url(${JSON.stringify(src)})` : "";
  picBox.textContent = src ? "" : "Add image";
}

picInput.addEventListener("change", () => {
  const file = picInput.files[0];
  if (!file) return;
  newPicture = file;
  showPicture(URL.createObjectURL(file));
  picInput.value = "";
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
    showPicture(resized(recipe.thumbnail_url, 600));
  }
}

function disableButtons(disabled) {
  picInput.disabled = disabled;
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
  disableButtons(true);

  if (!(await requireLogin())) return;
  try {
    const {ok, status, body} = await api(
      `/api/recipes/${encodeURIComponent(editId)}`,
    );
    if (status === 404 || (ok && !body?.is_owner)) {
      showMessage("You can only edit your own recipes.", true);
      return;
    }
    if (!ok) throw new Error(`status ${status}`);
    fillForm(body);
    disableButtons(false);
  } catch (error) {
    console.error("Could not load recipe:", error);
    showMessage("Could not load this recipe. Please try again later.", true);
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

  // stop a second click from saving twice
  disableButtons(true);
  showMessage("Saving...");

  try {
    if (newPicture instanceof File)
      newPicture = await uploadPicture(newPicture);
  } catch (error) {
    disableButtons(false);
    showMessage(error.message, true);
    return;
  }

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
    thumbnail_url: newPicture,
  });

  disableButtons(false);
  if (error) {
    showMessage(error, true); // keep what was typed
    return;
  }

  clearRecipeCache();
  if (editId) {
    window.location.href = `recipe.html?id=${encodeURIComponent(editId)}`;
    return;
  }

  const added =
    privacy === "public" ? "Recipe added publicly!" : "Recipe added privately!";
  showMessage(added);
  form.reset();
  newPicture = undefined;
  showPicture(null);
});

if (editId) startEditing();
else requireLogin();
