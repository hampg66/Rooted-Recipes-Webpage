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
  return [];
}

export async function fetchRecipe(id) {
  const sample = sampleRecipes.find((r) => String(r.id) === id);
  if (sample) return sample;

  const {ok, status, body} = await api(
    `/api/recipes/${encodeURIComponent(id)}`,
  );
  if (status === 404) return null;
  if (!ok || !body) throw new Error(`Could not load recipe, status ${status}`);
  return fromApi(body);
}

export const sampleRecipes = [
  {
    id: 1,
    title: "Cheesy Spaghetti",
    category: "Pasta",
    image: "src/images/spaghetti.jpg",
    ingredients: [
      ["12 ounces", "spaghetti noodles"],
      ["¼ cup", "butter"],
      ["3 tablespoons", "all-purpose flour"],
      ["2 cups", "milk"],
      ["2 teaspoons", "Dijon mustard"],
      ["2 ounces", "cream cheese"],
      ["2 cups", "sharp cheddar cheese (shredded)"],
      ["1 cup", "white cheddar cheese (shredded)"],
      ["Salt and black pepper", "to taste"],
    ],
    instructions: [
      "Boil the Pasta: Bring a large pot of salted water to a rolling boil. Add the spaghetti and cook until al dente (usually about 1-2 minutes less than the package instructions).",
      "Reserve Water: Before draining, scoop out about 1 cup of starchy pasta water, then drain the spaghetti.",
      "Make the Roux: In a large pan over medium heat, melt the butter, then whisk in the flour and cook for 1 minute.",
      "Make the Sauce: Slowly pour in the milk, whisking all the time, and let it come to a gentle simmer until it thickens.",
      "Melt the Cheeses: Turn the heat to low. Stir in the mustard and cream cheese, then gradually add the cheddar, stirring until the sauce is smooth.",
      "Combine: Add the cooked spaghetti into the cheese sauce. Toss well with tongs, adding extra pasta water a little at a time if the sauce is too thick.",
      "Season and Serve: Season with salt and pepper, garnish with parsley if desired, and serve right away.",
    ],
  },
  {
    id: 2,
    title: "Crispy Sushi Roll",
    category: "Fish",
    image: "src/images/sushi.jpg",
    ingredients: [
      ["2 cups", "sushi rice (cooked)"],
      ["3 tablespoons", "rice vinegar"],
      ["4 sheets", "nori"],
      ["200 grams", "salmon (sliced)"],
      ["1", "cucumber (cut into strips)"],
      ["1 cup", "panko breadcrumbs"],
      ["2", "eggs (beaten)"],
      ["Oil", "for frying"],
    ],
    instructions: [
      "Season the Rice: Mix the rice vinegar into the warm rice and let it cool.",
      "Fill the Nori: Spread a thin layer of rice over a nori sheet and add salmon and cucumber along one edge.",
      "Roll: Roll it up tightly using a bamboo mat.",
      "Coat: Dip each roll in beaten egg, then roll it in panko.",
      "Fry: Fry in hot oil for 2-3 minutes until golden.",
      "Slice and Serve: Cut into pieces and serve with soy sauce.",
    ],
  },
  {
    id: 3,
    title: "Chicken Wrap",
    category: "Chicken",
    image: "src/images/wrap.jpg",
    ingredients: [
      ["2", "chicken breasts"],
      ["4", "tortilla wraps"],
      ["1 teaspoon", "paprika"],
      ["1 cup", "lettuce (shredded)"],
      ["1", "tomato (diced)"],
      ["½ cup", "grated cheese"],
      ["3 tablespoons", "mayonnaise"],
    ],
    instructions: [
      "Season: Rub the chicken with paprika, salt and pepper.",
      "Cook: Pan fry for 6-7 minutes each side until cooked through, then slice.",
      "Warm the Wraps: Heat the tortillas in a dry pan for a few seconds.",
      "Fill: Spread mayonnaise, then add chicken, lettuce, tomato and cheese.",
      "Wrap and Serve: Fold in the sides, roll up tightly and cut in half.",
    ],
  },
  {
    id: 4,
    title: "Chicken Korma",
    category: "Chicken",
    image: "src/images/korma.jpg",
    ingredients: [
      ["500 grams", "chicken (diced)"],
      ["1", "onion (chopped)"],
      ["3 cloves", "garlic"],
      ["2 tablespoons", "korma paste"],
      ["200 ml", "coconut milk"],
      ["2 tablespoons", "ground almonds"],
      ["1 cup", "basmati rice"],
    ],
    instructions: [
      "Fry the Onion: Cook the onion and garlic in oil until soft.",
      "Add the Paste: Stir in the korma paste and cook for 1 minute.",
      "Cook the Chicken: Add the chicken and cook until sealed.",
      "Simmer: Pour in the coconut milk and almonds and simmer for 20 minutes.",
      "Serve: Serve with cooked basmati rice.",
    ],
  },
  {
    id: 5,
    title: "Salmon and Rice",
    category: "Fish",
    image: "src/images/salmon.jpg",
    ingredients: [
      ["2", "salmon fillets"],
      ["1 cup", "rice"],
      ["1 bunch", "asparagus"],
      ["2 tablespoons", "soy sauce"],
      ["1 tablespoon", "honey"],
      ["1", "lemon"],
    ],
    instructions: [
      "Cook the Rice: Cook the rice following the packet instructions.",
      "Make the Glaze: Mix the soy sauce and honey.",
      "Cook the Salmon: Brush the salmon with glaze and bake at 200°C for 12-15 minutes.",
      "Cook the Asparagus: Fry the asparagus in a little oil for 4-5 minutes.",
      "Serve: Plate everything up with a squeeze of lemon.",
    ],
  },
  {
    id: 6,
    title: "Eclairs",
    category: "Desserts",
    image: "src/images/eclairs.jpg",
    ingredients: [
      ["60 grams", "butter"],
      ["150 ml", "water"],
      ["75 grams", "plain flour"],
      ["2", "eggs"],
      ["300 ml", "double cream"],
      ["100 grams", "dark chocolate"],
    ],
    instructions: [
      "Make the Dough: Melt the butter in the water, bring to the boil, then beat in the flour.",
      "Add the Eggs: Let it cool a little, then beat in the eggs one at a time.",
      "Pipe and Bake: Pipe into long shapes and bake at 200°C for 20-25 minutes.",
      "Fill: Once cool, fill with whipped cream.",
      "Top: Dip the tops in melted chocolate and let them set.",
    ],
  },
  {
    id: 7,
    title: "Chickpea Salad",
    category: "Vegan",
    image: "src/images/chickpea.jpg",
    ingredients: [
      ["1 can", "chickpeas (drained)"],
      ["2 cups", "kale"],
      ["1", "carrot (grated)"],
      ["1", "avocado"],
      ["2 tablespoons", "olive oil"],
      ["1", "lemon (juiced)"],
    ],
    instructions: [
      "Roast the Chickpeas: Toss with oil and roast at 200°C for 20 minutes until crispy.",
      "Prepare the Veg: Massage the kale with a little oil and lemon juice.",
      "Build the Bowl: Add kale, carrot, sliced avocado and chickpeas.",
      "Dress and Serve: Drizzle with olive oil and lemon juice.",
    ],
  },
];
