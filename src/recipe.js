const recipeDetails = {
  1: {
    name: "Cheesy Spaghetti",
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
  2: {
    name: "Crispy Sushi Roll",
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
  3: {
    name: "Chicken Wrap",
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
  4: {
    name: "Chicken Korma",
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
  5: {
    name: "Salmon and Rice",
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
  6: {
    name: "Eclairs",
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
  7: {
    name: "Chickpea Salad",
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
};

const id = new URLSearchParams(window.location.search).get("id");
const recipe = recipeDetails[id];

if (!recipe) {
  document.getElementById("recipe-name").textContent = "Recipe not found";
} else {
  document.title = recipe.name + " - Rooted Recipes";
  document.getElementById("recipe-name").textContent = recipe.name;

  const img = document.getElementById("recipe-img");
  img.src = recipe.image;
  img.alt = recipe.name;
  img.onerror = () => {
    img.style.visibility = "hidden";
  };

  const ingredientList = document.getElementById("ingredients");
  recipe.ingredients.forEach((item) => {
    ingredientList.innerHTML += `<li><b>${item[0]}</b> ${item[1]}</li>`;
  });

  const instructionList = document.getElementById("instructions");
  recipe.instructions.forEach((step) => {
    instructionList.innerHTML += `<li>${step}</li>`;
  });
}

const loggedIn = localStorage.getItem("loggedIn") === "true";

document.getElementById("login-btn").style.display = loggedIn ? "none" : "inline";
document.querySelectorAll(".logged-in-only").forEach((link) => {
  link.style.display = loggedIn ? "inline" : "none";
});

document.getElementById("login-btn").addEventListener("click", () => {
  window.location.href = "index.html";
});

document.getElementById("logout-btn").addEventListener("click", () => {
  localStorage.setItem("loggedIn", "false");
  window.location.href = "index.html";
});


const themeBtn = document.getElementById("theme-btn");

if (localStorage.getItem("darkMode") === "true") {
  document.body.classList.add("dark");
  themeBtn.textContent = "☀️";
}

themeBtn.addEventListener("click", () => {
  document.body.classList.toggle("dark");
  const isDark = document.body.classList.contains("dark");
  themeBtn.textContent = isDark ? "☀️" : "🌙";
  localStorage.setItem("darkMode", isDark);
});
