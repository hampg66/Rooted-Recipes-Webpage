// the sample recipes and helpers that load the ones from the API

import {api} from "./common.js";

import pizzaImage from "./images/pizza.jpg";
import pastaImage from "./images/pasta.jpg";
import chickenImage from "./images/chicken.jpg";
import fishImage from "./images/fish.jpg";
import vegetarianImage from "./images/vegetarian.jpg";
import veganImage from "./images/vegan.jpg";
import dessertsImage from "./images/desserts.jpg";

export const categories = [
  {name: "Pizza", image: pizzaImage},
  {name: "Pasta", image: pastaImage},
  {name: "Chicken", image: chickenImage},
  {name: "Fish", image: fishImage},
  {name: "Vegetarian", image: vegetarianImage},
  {name: "Vegan", image: veganImage},
  {name: "Desserts", image: dessertsImage},
];

// puts a recipe from the API into the same shape as the sample recipes
function fromApi(r) {
  return {
    id: r.id,
    title: r.title,
    category: r.category,
    isPrivate: r.privacy === "private",
    isOwner: r.is_owner === true,
    description: r.description,
    prepMinutes: r.prep_time_minutes,
    cookMinutes: r.cook_time_minutes,
    servings: r.servings,
    image:
      r.thumbnail_url ||
      categories.find((c) => c.name === r.category)?.image ||
      "",
    ingredients: (r.ingredients ?? []).map((i) =>
      typeof i === "string"
        ? ["", i]
        : [[i.quantity, i.unit].filter(Boolean).join(" "), i.name ?? ""],
    ),
    instructions: (r.steps ?? []).map((s) =>
      typeof s === "string" ? s : (s.instruction ?? ""),
    ),
  };
}

// asks Cloudinary for a smaller copy of a picture
export function resized(url, width) {
  return url.replace(
    /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)/,
    `$1c_limit,w_${width},q_auto,f_auto/`,
  );
}

// ---------- Cache ----------
// the last recipes loaded, so going back to a page shows them straight away
export function cachedRecipes() {
  try {
    const recipes = JSON.parse(sessionStorage.getItem("recipes"));
    return Array.isArray(recipes) ? recipes : null;
  } catch {
    return null;
  }
}

function cacheRecipes(recipes) {
  // private recipes are left out so they can't appear after logging out
  const publicOnly = recipes.filter((r) => !r.isPrivate);
  try {
    sessionStorage.setItem("recipes", JSON.stringify(publicOnly));
  } catch {
    // sessionStorage might be blocked
  }
}

// call after changing a recipe
export function clearRecipeCache() {
  try {
    sessionStorage.removeItem("recipes");
  } catch {
    // sessionStorage might be blocked
  }
}

// recipes saved in the database
export async function fetchRecipes() {
  try {
    const {ok, status, body} = await api("/api/recipes");
    if (ok && Array.isArray(body)) {
      const recipes = body.map(fromApi);
      cacheRecipes(recipes);
      return recipes;
    }
    console.error("Could not load recipes, status", status);
  } catch (error) {
    console.error("Could not load recipes:", error);
  }
  return null;
}

export async function fetchRecipe(id) {
  const {ok, status, body} = await api(
    `/api/recipes/${encodeURIComponent(id)}`,
  );
  if (status === 404) return null;
  if (!ok || !body) throw new Error(`Could not load recipe, status ${status}`);
  return fromApi(body);
}
