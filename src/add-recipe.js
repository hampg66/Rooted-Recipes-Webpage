// add recipe page (must be logged in)
// TODO: upload the picture
import {api, requireLogin, setupTheme} from "./common.js";
import {categories} from "./data.js";

setupTheme();
requireLogin();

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
    const {ok, status, body} = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe),
    });
    if (ok) return null;
    if (status === 401) return "Please log in again to add a recipe.";
    return body?.error ?? "Could not save the recipe. Please try again.";
  } catch {
    return "Could not reach the server. Please try again later.";
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const privacy = e.submitter.value; // private or public
  const fields = form.elements;
  const hasPicture = picInput.files.length > 0;
  const buttons = form.querySelectorAll("button[type=submit]");

  // stop a second click from saving twice
  buttons.forEach((b) => (b.disabled = true));
  message.textContent = "Saving...";

  const error = await saveRecipe({
    title: fields.title.value.trim(),
    description: fields.description.value.trim(),
    category: fields.category.value || null,
    privacy,
    prep_time_minutes: Number(fields.prep.value) || 0,
    cook_time_minutes: Number(fields.cook.value) || 0,
    servings: Number(fields.servings.value) || 1,
    ingredients: toLines(fields.ingredients.value).map((name) => ({name})),
    steps: toLines(fields.instructions.value).map((instruction) => ({
      instruction,
    })),
  });

  buttons.forEach((b) => (b.disabled = false));
  if (error) {
    message.textContent = error; // keep what was typed
    return;
  }

  message.textContent =
    privacy === "public" ? "Recipe added publicly!" : "Recipe added privately!";
  if (hasPicture) message.textContent += " Pictures can't be saved yet.";
  form.reset();
  picBox.style.backgroundImage = "";
  picBox.textContent = "Add image";
});
